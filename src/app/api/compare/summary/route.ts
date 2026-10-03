import { NextRequest, NextResponse } from 'next/server'
import Anthropic from '@anthropic-ai/sdk'
import { createServiceClient, createClient } from '@/lib/supabase/server'
import { checkRateLimit, recordRateLimit, rateLimitResponse, getClientIp, hashIp, type RateLimitConfig } from '@/lib/rateLimit'
import { prepareExternalAiLabel, prepareExternalAiText } from '@/lib/externalAi'

const anthropic = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY })

const RATE_CFG: RateLimitConfig = { endpoint: 'compare_summary', limitAnon: 3, limitLoggedIn: 10 }

export async function POST(req: NextRequest) {
  try {
    // Body size limit: 두 법령 본문 포함 최대 512KB
    const contentLength = parseInt(req.headers.get('content-length') ?? '0', 10)
    if (contentLength > 512 * 1024) {
      return NextResponse.json({ error: 'Request payload too large (max 512KB)' }, { status: 413 })
    }

    // ── Rate Limit ──
    const rl = await checkRateLimit(req, RATE_CFG)
    if (!rl.allowed) return rateLimitResponse(rl)

    // ── 사용자 확인 ──
    const supabaseAuth = await createClient()
    const { data: { user } } = await supabaseAuth.auth.getUser()
    const rawIp  = getClientIp(req)
    const ipHash = await hashIp(rawIp)

    const { docA, docB } = await req.json() as {
      docA: { title: string; refNo: string | null; type: string; body: string | null }
      docB: { title: string; refNo: string | null; type: string; body: string | null }
    }

    if (!docA?.body || !docB?.body) {
      return NextResponse.json({ error: 'Full text required for both documents.' }, { status: 400 })
    }

    // 토큰 절약: 각 문서 최대 3,000자
    const snippetA = prepareExternalAiText(docA.body, 3000)
    const snippetB = prepareExternalAiText(docB.body, 3000)

    // M4: 프롬프트 인젝션 차단 — title/refNo 길이 제한 + 개행 제거
    // refNo: max 50자 / title: max 150자 (충분한 식별 정보 유지)
    const cap = (s: string | null | undefined, max: number) =>
      prepareExternalAiLabel(s, max)

    const labelA = `${cap(docA.refNo, 50) ? cap(docA.refNo, 50) + ' — ' : ''}${cap(docA.title, 150)}`
    const labelB = `${cap(docB.refNo, 50) ? cap(docB.refNo, 50) + ' — ' : ''}${cap(docB.title, 150)}`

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

    // ── 비교 이력 저장 ──
    const service = createServiceClient()
    const { error: histErr } = await service.from('compare_history').insert({
      user_id:     user?.id ?? null,
      ip_hash:     user ? null : ipHash,
      doc_a_type:  docA.type,
      doc_a_title: docA.title,
      doc_a_ref:   docA.refNo ?? null,
      doc_b_type:  docB.type,
      doc_b_title: docB.title,
      doc_b_ref:   docB.refNo ?? null,
      result,
    })
    if (histErr) console.error('[compare/summary] history save failed:', histErr)

    return NextResponse.json(result)

  } catch (err) {
    console.error('[/api/compare/summary]', err)
    return NextResponse.json({ error: 'Failed to generate comparison.' }, { status: 500 })
  }
}
