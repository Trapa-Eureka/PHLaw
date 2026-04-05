import { NextRequest, NextResponse } from 'next/server'
import Anthropic from '@anthropic-ai/sdk'
import { createServiceClient, createClient } from '@/lib/supabase/server'
import { embedQuery } from '@/lib/embed'

const anthropic = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY })

const LIMIT_ANON     = 3
const LIMIT_LOGGEDIN = 10

async function hashIp(ip: string): Promise<string> {
  const data = new TextEncoder().encode(ip + (process.env.ADMIN_SECRET ?? 'phlaw'))
  const hash = await crypto.subtle.digest('SHA-256', data)
  return Array.from(new Uint8Array(hash)).slice(0, 8).map(b => b.toString(16).padStart(2, '0')).join('')
}

type ImageBlock = { data: string; mediaType: 'image/jpeg' | 'image/png' | 'image/webp' }

export async function POST(req: NextRequest) {
  try {
    const body = await req.json()
    const { question, images } = body as { question: string; images?: ImageBlock[] }

    if (!question || typeof question !== 'string' || question.trim().length < 5) {
      return NextResponse.json({ error: 'Question too short.' }, { status: 400 })
    }
    if (question.length > 500) {
      return NextResponse.json({ error: 'Question too long (max 500 characters).' }, { status: 400 })
    }

    const imageBlocks: ImageBlock[] = (Array.isArray(images) ? images : []).slice(0, 3)

    // ── 0. 사용자 확인 + 일일 제한 체크 ─────────────────
    const supabaseAuth = await createClient()
    const { data: { user } } = await supabaseAuth.auth.getUser()

    const rawIp  = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim()
                ?? req.headers.get('x-real-ip')
                ?? '0.0.0.0'
    const ipHash = await hashIp(rawIp)
    const limit  = user ? LIMIT_LOGGEDIN : LIMIT_ANON

    const todayStart = new Date()
    todayStart.setHours(0, 0, 0, 0)

    const service = createServiceClient()

    const countQuery = user
      ? service.from('ask_log').select('*', { count: 'exact', head: true }).eq('user_id', user.id).gte('created_at', todayStart.toISOString())
      : service.from('ask_log').select('*', { count: 'exact', head: true }).eq('ip_hash', ipHash).gte('created_at', todayStart.toISOString())

    const { count } = await countQuery
    const usedCount = count ?? 0

    if (usedCount >= limit) {
      return NextResponse.json({
        error:      'daily_limit',
        remaining:  0,
        limit,
        isLoggedIn: !!user,
      }, { status: 429 })
    }

    // ── 1. RAG: 관련 법령 + 판례 검색 ─────────────────
    const emb = await embedQuery(question)
    const contextBlocks: string[] = []
    const citations: { type: string; id: string; title: string; refNo: string | null }[] = []

    if (emb) {
      const embStr = `[${emb.join(',')}]`

      const [lawsRes, casesRes] = await Promise.allSettled([
        service.rpc('match_laws', {
          query_embedding: embStr,
          match_count:     3,
          match_threshold: 0.3,
        }),
        service.rpc('match_jurisprudence', {
          query_embedding: embStr,
          match_count:     3,
          match_threshold: 0.3,
        }),
      ])

      const lawRows = lawsRes.status === 'fulfilled' ? (lawsRes.value.data ?? []) as { id: string; title: string; republic_act_no?: string; similarity: number }[] : []
      if (lawRows.length > 0) {
        const { data: lawDetails } = await service
          .from('laws')
          .select('id, title, republic_act_no, raw_text')
          .in('id', lawRows.map(l => l.id))
        for (const law of (lawDetails ?? []) as { id: string; title: string; republic_act_no: string | null; raw_text: string | null }[]) {
          const snippet = (law.raw_text ?? '').slice(0, 800).replace(/\s+/g, ' ')
          if (snippet.length > 50) {
            contextBlocks.push(`[LAW] ${law.title}\n${snippet}`)
            citations.push({ type: 'law', id: law.id, title: law.title, refNo: law.republic_act_no })
          }
        }
      }

      const caseRows = casesRes.status === 'fulfilled' ? (casesRes.value.data ?? []) as { id: string; title: string; gr_no: string; similarity: number }[] : []
      for (const c of caseRows) {
        contextBlocks.push(`[CASE] ${c.gr_no} — ${c.title}`)
        citations.push({ type: 'case', id: c.id, title: c.title, refNo: c.gr_no })
      }
    }

    // ── 2. Claude 답변 생성 (이미지 있으면 vision 포함) ──
    const context = contextBlocks.length > 0
      ? `\n\nRelevant Philippine legal references:\n${contextBlocks.join('\n\n---\n')}`
      : ''

    const systemPrompt = `You are a Philippine legal information assistant for PH-Law.
Provide accurate, concise answers based on Philippine law.
Always note that this is for informational purposes only and not legal advice.
If asked about specific legal situations, recommend consulting a licensed Philippine attorney.
Keep answers under 300 words. Cite specific laws or cases when relevant.`

    // 이미지가 있으면 content 배열로 구성 (vision), 없으면 텍스트만
    type SdkMediaType = 'image/jpeg' | 'image/png' | 'image/gif' | 'image/webp'

    const userContent: Anthropic.MessageParam['content'] = [
      ...imageBlocks.map(img => ({
        type: 'image' as const,
        source: {
          type:       'base64'              as const,
          media_type: img.mediaType         as SdkMediaType,
          data:       img.data,
        },
      })),
      { type: 'text' as const, text: `Question: ${question}${context}` },
    ]

    const message = await anthropic.messages.create({
      model:      'claude-haiku-4-5-20251001',
      max_tokens: 500,
      system:     systemPrompt,
      messages: [{ role: 'user', content: userContent }],
    })

    const answer = message.content[0].type === 'text' ? message.content[0].text : ''

    // ── 3. 사용 기록 저장 (awaited — fire-and-forget는 서버리스에서 미실행)
    const { error: logErr } = await service.from('ask_log').insert({
      user_id: user?.id ?? null,
      ip_hash: user ? null : ipHash,
    })
    if (logErr) console.error('[/api/ask] log insert failed:', logErr)

    // 로그인 유저 히스토리 저장
    let savedId: string | null = null
    if (user) {
      const { data: saved, error: histErr } = await service
        .from('ask_history')
        .insert({
          user_id:  user.id,
          question: question.trim(),
          answer,
          citations: citations.slice(0, 4),
        })
        .select('id')
        .single()
      if (histErr) console.error('[/api/ask] history save failed:', histErr)
      else savedId = saved?.id ?? null
    }

    const remaining = limit - usedCount - 1

    return NextResponse.json({
      answer,
      citations:  citations.slice(0, 4),
      hasContext: contextBlocks.length > 0,
      remaining,
      limit,
      isLoggedIn: !!user,
      savedId,
    })

  } catch (err) {
    console.error('[/api/ask]', err)
    return NextResponse.json({ error: 'Failed to generate answer.' }, { status: 500 })
  }
}
