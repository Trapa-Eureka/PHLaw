import { NextRequest, NextResponse } from 'next/server'
import Anthropic from '@anthropic-ai/sdk'
import { createServiceClient, createClient } from '@/lib/supabase/server'
import { getClientIp, hashIp } from '@/lib/rateLimit'
import { prepareExternalAiLabel, prepareExternalAiText } from '@/lib/externalAi'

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

// ── Structured output via tool use ───────────────────────────────────────────
// 모델이 tool 입력으로 구조화 데이터를 반환하므로 JSON.parse / 정규식 복구가 불필요하다.
const ENRICH_TOOL_NAME = 'submit_enrichment'

const ENRICH_TOOL: Anthropic.Tool = {
  name: ENRICH_TOOL_NAME,
  description: 'Submit plain-English reading guidance for the document.',
  input_schema: {
    type: 'object',
    properties: {
      readingGuide: {
        type: 'array',
        items: {
          type: 'object',
          properties: {
            order:   { type: 'integer', description: 'Priority order, 1 = most important' },
            section: { type: 'string', description: 'Section name' },
            why:     { type: 'string', description: 'Why this section matters, in plain English' },
          },
          required: ['order', 'section', 'why'],
        },
      },
      glossary: {
        type: 'array',
        items: {
          type: 'object',
          properties: {
            term:       { type: 'string' },
            definition: { type: 'string', description: 'Plain-English meaning' },
          },
          required: ['term', 'definition'],
        },
      },
      keyQuestions: { type: 'array', items: { type: 'string' } },
    },
    required: ['readingGuide', 'glossary', 'keyQuestions'],
  },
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
    const text    = prepareExternalAiText((body.text as string) ?? '', MAX_CHARS)
    const docType = prepareExternalAiLabel((body.docType as string) ?? 'Official Document', 100)
    if (text.length < 50) return NextResponse.json({ error: 'Text too short' }, { status: 400 })

    const prompt = `You are a Philippine legal literacy expert helping a non-lawyer understand an official document.

DOCUMENT TYPE: ${docType}
DOCUMENT TEXT:
"""
${text}
"""

Provide plain-English guidance by calling the ${ENRICH_TOOL_NAME} tool.

Rules:
- readingGuide: 3-5 items ordered by priority (most important first)
- glossary: 5-10 difficult legal/technical terms actually found IN this document
- keyQuestions: 3-5 critical questions the reader must answer themselves
- All in plain English, no jargon in explanations
- Be specific to this document's actual content`

    const msg = await anthropic.messages.create({
      model:       'claude-sonnet-4-5',
      max_tokens:  4096,
      tools:       [ENRICH_TOOL],
      tool_choice: { type: 'tool', name: ENRICH_TOOL_NAME },
      messages:    [{ role: 'user', content: prompt }],
    })

    const block = msg.content.find(
      (b): b is Anthropic.ToolUseBlock => b.type === 'tool_use' && b.name === ENRICH_TOOL_NAME,
    )
    if (!block) throw new Error('AI response did not include enrichment tool call')
    const input = block.input as Partial<EnrichResult>

    const parsed: EnrichResult = {
      docType,
      readingGuide: Array.isArray(input.readingGuide) ? input.readingGuide : [],
      glossary:     Array.isArray(input.glossary)     ? input.glossary     : [],
      keyQuestions: Array.isArray(input.keyQuestions) ? input.keyQuestions : [],
    }

    return NextResponse.json(parsed)
  } catch (err) {
    console.error('[/api/contract-review/enrich]', err)
    return NextResponse.json({ error: 'Enrichment failed' }, { status: 500 })
  }
}
