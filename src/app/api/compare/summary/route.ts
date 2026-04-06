import { NextRequest, NextResponse } from 'next/server'
import Anthropic from '@anthropic-ai/sdk'
import { checkRateLimit, recordRateLimit, rateLimitResponse, type RateLimitConfig } from '@/lib/rateLimit'

const anthropic = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY })

const RATE_CFG: RateLimitConfig = { endpoint: 'compare_summary', limitAnon: 3, limitLoggedIn: 10 }

export async function POST(req: NextRequest) {
  try {
    // ── Rate Limit ──
    const rl = await checkRateLimit(req, RATE_CFG)
    if (!rl.allowed) return rateLimitResponse(rl)

    const { docA, docB } = await req.json() as {
      docA: { title: string; refNo: string | null; type: string; body: string | null }
      docB: { title: string; refNo: string | null; type: string; body: string | null }
    }

    if (!docA?.body || !docB?.body) {
      return NextResponse.json({ error: 'Full text required for both documents.' }, { status: 400 })
    }

    // 토큰 절약: 각 문서 최대 3,000자
    const snippetA = docA.body.slice(0, 3000)
    const snippetB = docB.body.slice(0, 3000)

    const labelA = `${docA.refNo ? docA.refNo + ' — ' : ''}${docA.title}`
    const labelB = `${docB.refNo ? docB.refNo + ' — ' : ''}${docB.title}`

    const prompt = `You are a Philippine legal analyst. Compare the following two legal documents and provide a concise, structured comparison.

DOCUMENT A: ${labelA}
---
${snippetA}

DOCUMENT B: ${labelB}
---
${snippetB}

Provide your comparison in the following JSON format (respond with JSON only, no markdown):
{
  "summary": "One sentence overview of what these two documents are and their relationship",
  "differences": [
    "Key difference 1 (be specific — mention which document does what)",
    "Key difference 2",
    "Key difference 3",
    "Key difference 4 (if applicable)",
    "Key difference 5 (if applicable)"
  ],
  "similarities": [
    "Key similarity 1",
    "Key similarity 2"
  ],
  "recommendation": "One sentence on which document is more relevant for what purpose, or how they work together"
}`

    const message = await anthropic.messages.create({
      model:      'claude-haiku-4-5-20251001',
      max_tokens: 800,
      messages: [{ role: 'user', content: prompt }],
    })

    const raw = message.content[0].type === 'text' ? message.content[0].text.trim() : ''

    // JSON 파싱
    const jsonMatch = raw.match(/\{[\s\S]*\}/)
    if (!jsonMatch) {
      return NextResponse.json({ error: 'Failed to parse AI response.' }, { status: 500 })
    }

    const result = JSON.parse(jsonMatch[0])
    await recordRateLimit(RATE_CFG, rl)
    return NextResponse.json(result)

  } catch (err) {
    console.error('[/api/compare/summary]', err)
    return NextResponse.json({ error: 'Failed to generate comparison.' }, { status: 500 })
  }
}
