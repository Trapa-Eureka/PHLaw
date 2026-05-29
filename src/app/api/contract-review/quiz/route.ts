import { NextRequest, NextResponse } from 'next/server'
import Anthropic from '@anthropic-ai/sdk'
import { createServiceClient, createClient } from '@/lib/supabase/server'
import { getClientIp, hashIp } from '@/lib/rateLimit'

const anthropic = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY })
const MAX_CHARS = 10_000

export interface QuizQuestion {
  question:     string
  options:      string[]
  correctIndex: number
  explanation:  string
}

// ── JSON 정제 (enrich와 동일 로직) ──────────────────────────────────────────
function repairJson(raw: string): string {
  let s = raw
  s = s.replace(/^```json\s*/i, '').replace(/^```\s*/i, '').replace(/```\s*$/i, '').trim()
  const fb = s.indexOf('{'), lb = s.lastIndexOf('}')
  if (fb !== -1 && lb !== -1) s = s.slice(fb, lb + 1)
  s = s.replace(/"(?:[^"\\]|\\.)*"/g, m => m.replace(/[\n\r\t]/g, ' '))
  s = s.replace(/([}\]"0-9true false null])(\s*\n\s*)([{["0-9a-zA-Z_])/g,
    (_, a, ws, b) => {
      if (a.endsWith(',')) return a + ws + b
      return a + ',' + ws + b
    }
  )
  return s
}

export async function POST(req: NextRequest) {
  try {
    const supabaseAuth = await createClient()
    const { data: { user } } = await supabaseAuth.auth.getUser()
    const rawIp  = getClientIp(req)
    const ipHash = await hashIp(rawIp)

    const service  = createServiceClient()
    const since24h = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString()
    const countQ = user
      ? service.from('contract_review_log').select('*', { count: 'exact', head: true }).eq('user_id', user.id).gte('created_at', since24h)
      : service.from('contract_review_log').select('*', { count: 'exact', head: true }).eq('ip_hash', ipHash).gte('created_at', since24h)
    const { count } = await countQ
    if (!count || count === 0) {
      return NextResponse.json({ error: 'No analysis found today' }, { status: 403 })
    }

    const body    = await req.json()
    const text    = ((body.text as string) ?? '').slice(0, MAX_CHARS)
    const docType = (body.docType as string) ?? 'Official Document'
    if (text.length < 50) return NextResponse.json({ error: 'Text too short' }, { status: 400 })

    const prompt = `You are creating a comprehension quiz for a ${docType}.

DOCUMENT TEXT:
"""
${text}
"""

Create exactly 5 multiple-choice questions testing understanding of this document's actual content.

Respond ONLY with minified valid JSON (no markdown, no extra text):
{"quiz":[{"question":"Question text","options":["A","B","C","D"],"correctIndex":0,"explanation":"Why correct"}]}

Rules:
- Exactly 5 questions, each with exactly 4 options
- correctIndex is 0–3
- Questions test real comprehension of rights, obligations, terms, deadlines
- Explanations reference the specific clause where possible
- Mix difficulty: 2 straightforward, 2 moderate, 1 nuanced
- Output ONLY the JSON object. No newlines inside string values. No trailing commas.`

    const msg = await anthropic.messages.create({
      model:      'claude-sonnet-4-5',
      max_tokens: 4096,
      messages:   [{ role: 'user', content: prompt }],
    })

    const raw   = (msg.content[0] as { type: string; text: string }).text.trim()
    const clean = repairJson(raw)

    let parsed: { quiz: QuizQuestion[] }
    try {
      parsed = JSON.parse(clean) as { quiz: QuizQuestion[] }
    } catch (parseErr) {
      const posMatch = (parseErr as SyntaxError).message.match(/position (\d+)/)
      if (posMatch) {
        const p = parseInt(posMatch[1])
        console.error('[quiz] JSON parse error at pos', p,
          '| context:', JSON.stringify(clean.slice(Math.max(0, p - 80), p + 80)))
      } else {
        console.error('[quiz] JSON raw:', raw.slice(0, 500))
      }
      throw parseErr
    }

    if (!Array.isArray(parsed.quiz)) parsed.quiz = []

    return NextResponse.json(parsed)
  } catch (err) {
    console.error('[/api/contract-review/quiz]', err)
    return NextResponse.json({ error: 'Quiz generation failed' }, { status: 500 })
  }
}
