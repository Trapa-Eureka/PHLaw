import { NextRequest, NextResponse } from 'next/server'
import Anthropic from '@anthropic-ai/sdk'
import { createServiceClient, createClient } from '@/lib/supabase/server'
import { checkRateLimit, recordRateLimit, rateLimitResponse, getClientIp, hashIp, type RateLimitConfig } from '@/lib/rateLimit'
import { prepareExternalAiLabel, prepareExternalAiText } from '@/lib/externalAi'

const anthropic = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY })

const RATE_CFG: RateLimitConfig = { endpoint: 'summarize', limitAnon: 5, limitLoggedIn: 15 }

const PROMPTS: Record<string, string> = {
  law: `You are a legal analyst specializing in Philippine law. Read the law below and write a concise 3–5 sentence summary covering:
1. Its main purpose and what it establishes or amends
2. Who it applies to (individuals, businesses, government bodies, etc.)
3. Key provisions, penalties, or effects

Write in clear English. Do not copy sentences verbatim from the source.`,

  jurisprudence: `You are a legal analyst specializing in Philippine jurisprudence. Read the Supreme Court case below and write a concise 3–5 sentence summary covering:
1. The core legal issue or question decided
2. The parties involved and the factual background (briefly)
3. The ruling and its legal significance or precedent

Write in clear English. Do not copy sentences verbatim from the source.`,
}

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url)
  const type = searchParams.get('type') // 'law' | 'jurisprudence' | 'admin_issuance'
  const id = searchParams.get('id')

  if (!id || !type) {
    return NextResponse.json({ error: 'Missing id or type' }, { status: 400 })
  }
  if (!process.env.ANTHROPIC_API_KEY) {
    return NextResponse.json({ error: 'ANTHROPIC_API_KEY not configured' }, { status: 503 })
  }

  // ── Rate Limit ──
  const rl = await checkRateLimit(request, RATE_CFG)
  if (!rl.allowed) return rateLimitResponse(rl)

  // ── 사용자 확인 ──
  const supabaseAuth = await createClient()
  const { data: { user } } = await supabaseAuth.auth.getUser()
  const rawIp  = getClientIp(request)
  const ipHash = await hashIp(rawIp)

  const supabase = createServiceClient()

  try {
    let title = ''
    let content = ''
    let cachedSummary: string | null = null

    if (type === 'jurisprudence') {
      // jurisprudence 테이블은 ruling, facts 컬럼 사용
      const { data, error } = await supabase
        .from('jurisprudence')
        .select('summary, title, ruling, facts')
        .eq('id', id)
        .single()

      if (error || !data) {
        console.error('jurisprudence fetch error:', error)
        return NextResponse.json({ error: 'Record not found' }, { status: 404 })
      }

      cachedSummary = data.summary ?? null
      title = data.title ?? ''
      content = prepareExternalAiText([data.facts, data.ruling].filter(Boolean).join('\n\n'), 5000)
    } else {
      // laws, admin_issuances 등 — raw_text / markdown_content 사용
      const { data, error } = await supabase
        .from('laws')
        .select('summary, title, raw_text, markdown_content')
        .eq('id', id)
        .single()

      if (error || !data) {
        console.error('laws fetch error:', error)
        return NextResponse.json({ error: 'Record not found' }, { status: 404 })
      }

      cachedSummary = data.summary ?? null
      title = data.title ?? ''
      content = prepareExternalAiText(data.markdown_content ?? data.raw_text, 5000)
    }

    // 캐시 히트
    if (cachedSummary) {
      // 요약 요청 로그 (캐시 히트)
      supabase.from('summarize_log').insert({
        user_id:   user?.id ?? null,
        ip_hash:   user ? null : ipHash,
        doc_type:  type,
        doc_id:    id,
        doc_title: title || null,
        cached:    true,
      }).then(({ error }) => { if (error) console.error('[summarize] log insert failed:', error) })

      return NextResponse.json({ summary: cachedSummary, cached: true })
    }

    if (!content.trim()) {
      return NextResponse.json({ error: 'No content available to summarize' }, { status: 422 })
    }

    // Claude로 요약 생성
    const promptType = type === 'jurisprudence' ? 'jurisprudence' : 'law'
    const message = await anthropic.messages.create({
      model: 'claude-haiku-4-5-20251001',
      max_tokens: 400,
      messages: [
        {
          role: 'user',
          content: `${PROMPTS[promptType]}\n\n---\nTitle: ${prepareExternalAiLabel(title, 200)}\n\n${content}`,
        },
      ],
    })

    const summary =
      message.content[0].type === 'text' ? message.content[0].text.trim() : ''

    if (!summary) {
      return NextResponse.json({ error: 'Empty response from AI' }, { status: 500 })
    }

    // DB 캐시 저장 (summary 컬럼이 없으면 조용히 무시)
    const table = type === 'jurisprudence' ? 'jurisprudence' : 'laws'
    const { error: updateErr } = await supabase.from(table).update({ summary }).eq('id', id)
    if (updateErr) {
      console.warn('summary cache save failed (migration may not be applied):', updateErr.message)
    }

    // 요약 요청 로그 (신규 생성)
    const { error: logErr } = await supabase.from('summarize_log').insert({
      user_id:   user?.id ?? null,
      ip_hash:   user ? null : ipHash,
      doc_type:  type,
      doc_id:    id,
      doc_title: title || null,
      cached:    false,
    })
    if (logErr) console.error('[summarize] log insert failed:', logErr)

    await recordRateLimit(RATE_CFG, rl)
    return NextResponse.json({ summary, cached: false })
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : String(err)
    console.error('Summarize API error:', msg)
    // Anthropic 크레딧 부족
    if (msg.includes('credit balance is too low')) {
      return NextResponse.json({ error: 'Insufficient API credits. Please top up at console.anthropic.com.' }, { status: 402 })
    }
    return NextResponse.json({ error: 'Failed to generate summary' }, { status: 500 })
  }
}
