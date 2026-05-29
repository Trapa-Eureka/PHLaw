import { NextRequest, NextResponse } from 'next/server'
import Anthropic from '@anthropic-ai/sdk'
import { createServiceClient, createClient } from '@/lib/supabase/server'
import { getClientIp, hashIp } from '@/lib/rateLimit'

const anthropic = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY })
const MAX_CHARS = 15_000

export interface ReadingGuideItem {
  order:   number
  section: string
  why:     string
}

export interface GlossaryItem {
  term:       string
  definition: string
}

export interface EnrichResult {
  docType:      string
  readingGuide: ReadingGuideItem[]
  glossary:     GlossaryItem[]
  keyQuestions: string[]
}

// ── JSON 정제: 모델이 생성한 malformed JSON 복구 ──────────────────────────────
function repairJson(raw: string): string {
  let s = raw

  // 1) 마크다운 코드 펜스 제거
  s = s.replace(/^```json\s*/i, '').replace(/^```\s*/i, '').replace(/```\s*$/i, '').trim()

  // 2) 첫 { ~ 마지막 } 추출
  const fb = s.indexOf('{'), lb = s.lastIndexOf('}')
  if (fb !== -1 && lb !== -1) s = s.slice(fb, lb + 1)

  // 3) JSON 문자열 내 리터럴 줄바꿈·탭 → 공백 (가장 흔한 실패 원인)
  s = s.replace(/"(?:[^"\\]|\\.)*"/g, m => m.replace(/[\n\r\t]/g, ' '))

  // 4) 배열/객체 내 누락된 쉼표 복구:
  //    } 또는 ] 또는 "값" 다음 줄에 { 또는 " 또는 [ 또는 숫자가 오면 쉼표 삽입
  s = s.replace(/([}\]"0-9true false null])(\s*\n\s*)([{["0-9a-zA-Z_])/g,
    (_, a, ws, b) => {
      // 이미 쉼표가 있으면 삽입 안 함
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

    // Verify the IP/user has done a main analysis today (abuse prevention)
    // 24시간 윈도우 사용 (자정 기준 대신) — 타임존 오차 방지
    const service   = createServiceClient()
    const since24h  = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString()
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

    const prompt = `You are a Philippine legal literacy expert helping a non-lawyer understand an official document.

DOCUMENT TYPE: ${docType}
DOCUMENT TEXT:
"""
${text}
"""

Provide plain-English guidance. Respond ONLY with minified valid JSON (no markdown, no extra text):
{"readingGuide":[{"order":1,"section":"Section name","why":"Why this matters"}],"glossary":[{"term":"Term","definition":"Plain-English meaning"}],"keyQuestions":["Critical question the reader must verify"]}

Rules:
- readingGuide: 3-5 items ordered by priority (most important first)
- glossary: 5-10 difficult legal/technical terms actually found IN this document
- keyQuestions: 3-5 critical questions the reader must answer themselves
- All in plain English, no jargon in explanations
- Be specific to this document's actual content
- Output ONLY the JSON object. No newlines inside string values. No trailing commas.`

    const msg = await anthropic.messages.create({
      model:      'claude-sonnet-4-5',
      max_tokens: 4096,
      messages:   [{ role: 'user', content: prompt }],
    })

    const raw   = (msg.content[0] as { type: string; text: string }).text.trim()
    const clean = repairJson(raw)

    let parsed: EnrichResult
    try {
      parsed = JSON.parse(clean) as EnrichResult
    } catch (parseErr) {
      // 실패 시 에러 위치 주변 context 출력 (디버깅용)
      const posMatch = (parseErr as SyntaxError).message.match(/position (\d+)/)
      if (posMatch) {
        const p = parseInt(posMatch[1])
        console.error('[enrich] JSON parse error at pos', p,
          '| context:', JSON.stringify(clean.slice(Math.max(0, p - 80), p + 80)))
      } else {
        console.error('[enrich] JSON raw:', raw.slice(0, 500))
      }
      throw parseErr
    }

    parsed.docType = docType
    if (!Array.isArray(parsed.readingGuide))  parsed.readingGuide  = []
    if (!Array.isArray(parsed.glossary))      parsed.glossary      = []
    if (!Array.isArray(parsed.keyQuestions))  parsed.keyQuestions  = []

    return NextResponse.json(parsed)
  } catch (err) {
    console.error('[/api/contract-review/enrich]', err)
    return NextResponse.json({ error: 'Enrichment failed' }, { status: 500 })
  }
}
