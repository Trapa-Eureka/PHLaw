import { NextRequest, NextResponse } from 'next/server'
import Anthropic from '@anthropic-ai/sdk'
import { createServiceClient, createClient } from '@/lib/supabase/server'
import { getClientIp, hashIp } from '@/lib/rateLimit'
import { prepareExternalAiLabel, prepareExternalAiText } from '@/lib/externalAi'

const anthropic = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY })
const MAX_CHARS = 10_000

export interface QuizQuestion {
  question:     string
  options:      string[]
  correctIndex: number
  explanation:  string
}

// ── Structured output via tool use ───────────────────────────────────────────
const QUIZ_TOOL_NAME = 'submit_quiz'

const QUIZ_TOOL: Anthropic.Tool = {
  name: QUIZ_TOOL_NAME,
  description: 'Submit a 5-question multiple-choice comprehension quiz.',
  input_schema: {
    type: 'object',
    properties: {
      quiz: {
        type: 'array',
        items: {
          type: 'object',
          properties: {
            question:     { type: 'string' },
            options:      { type: 'array', items: { type: 'string' }, description: 'Exactly 4 answer options' },
            correctIndex: { type: 'integer', description: 'Index (0-3) of the correct option' },
            explanation:  { type: 'string', description: 'Why the correct answer is correct' },
          },
          required: ['question', 'options', 'correctIndex', 'explanation'],
        },
      },
    },
    required: ['quiz'],
  },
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
    const text    = prepareExternalAiText((body.text as string) ?? '', MAX_CHARS)
    const docType = prepareExternalAiLabel((body.docType as string) ?? 'Official Document', 100)
    if (text.length < 50) return NextResponse.json({ error: 'Text too short' }, { status: 400 })

    const prompt = `You are creating a comprehension quiz for a ${docType}.

DOCUMENT TEXT:
"""
${text}
"""

Create exactly 5 multiple-choice questions testing understanding of this document's actual content, then submit them by calling the ${QUIZ_TOOL_NAME} tool.

Rules:
- Exactly 5 questions, each with exactly 4 options
- correctIndex is 0–3
- Questions test real comprehension of rights, obligations, terms, deadlines
- Explanations reference the specific clause where possible
- Mix difficulty: 2 straightforward, 2 moderate, 1 nuanced`

    const msg = await anthropic.messages.create({
      model:       'claude-sonnet-4-5',
      max_tokens:  4096,
      tools:       [QUIZ_TOOL],
      tool_choice: { type: 'tool', name: QUIZ_TOOL_NAME },
      messages:    [{ role: 'user', content: prompt }],
    })

    const block = msg.content.find(
      (b): b is Anthropic.ToolUseBlock => b.type === 'tool_use' && b.name === QUIZ_TOOL_NAME,
    )
    if (!block) throw new Error('AI response did not include quiz tool call')
    const input = block.input as { quiz?: QuizQuestion[] }

    const parsed = { quiz: Array.isArray(input.quiz) ? input.quiz : [] }

    return NextResponse.json(parsed)
  } catch (err) {
    console.error('[/api/contract-review/quiz]', err)
    return NextResponse.json({ error: 'Quiz generation failed' }, { status: 500 })
  }
}
