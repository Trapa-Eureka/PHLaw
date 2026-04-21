import { NextRequest, NextResponse } from 'next/server'
import Anthropic from '@anthropic-ai/sdk'
import { createServiceClient, createClient } from '@/lib/supabase/server'
import { embedQuery } from '@/lib/embed'
import { getClientIp, hashIp } from '@/lib/rateLimit'

const anthropic = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY })

const LIMIT_ANON     = 3
const LIMIT_LOGGEDIN = 10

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

    const rawIp  = getClientIp(req)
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
        // 피드백 기반 재랭킹: 긍정 피드백이 많은 법령을 우선
        const lawIds = lawRows.map(l => l.id)
        const { data: fbScores } = await service
          .from('law_feedback_scores')
          .select('law_id, score')
          .in('law_id', lawIds)
        const fbMap: Record<string, number> = {}
        for (const fb of fbScores ?? []) fbMap[fb.law_id] = Number(fb.score)

        const rerankedLaws = [...lawRows].sort((a, b) => {
          const scoreA = a.similarity + (fbMap[a.id] ?? 0) * 0.05
          const scoreB = b.similarity + (fbMap[b.id] ?? 0) * 0.05
          return scoreB - scoreA
        })

        const { data: lawDetails } = await service
          .from('laws')
          .select('id, title, republic_act_no, raw_text')
          .in('id', rerankedLaws.map(l => l.id))
        // reranked 순서 유지
        const lawDetailMap = Object.fromEntries((lawDetails ?? []).map((l: { id: string; title: string; republic_act_no: string | null; raw_text: string | null }) => [l.id, l]))
        for (const row of rerankedLaws) {
          const law = lawDetailMap[row.id]
          if (!law) continue
          const snippet = (law.raw_text ?? '').slice(0, 2000).replace(/\s+/g, ' ')
          if (snippet.length > 50) {
            contextBlocks.push(`[LAW] ${law.title}\n${snippet}`)
            citations.push({ type: 'law', id: law.id, title: law.title, refNo: law.republic_act_no })
          }
        }
      }

      const caseRows = casesRes.status === 'fulfilled' ? (casesRes.value.data ?? []) as { id: string; title: string; gr_no: string; similarity: number }[] : []
      if (caseRows.length > 0) {
        const { data: caseDetails } = await service
          .from('jurisprudence')
          .select('id, gr_no, title, raw_text')
          .in('id', caseRows.map(c => c.id))
        const caseDetailMap = Object.fromEntries((caseDetails ?? []).map((c: { id: string; gr_no: string; title: string; raw_text: string | null }) => [c.id, c]))
        for (const row of caseRows) {
          const c = caseDetailMap[row.id]
          if (!c) continue
          const snippet = (c.raw_text ?? '').slice(0, 2000).replace(/\s+/g, ' ')
          const caseContext = snippet.length > 50
            ? `[CASE] ${c.gr_no} — ${c.title}\n${snippet}`
            : `[CASE] ${c.gr_no} — ${c.title}`
          contextBlocks.push(caseContext)
          citations.push({ type: 'case', id: c.id, title: c.title, refNo: c.gr_no })
        }
      }
    }

    // ── 2. Claude 답변 생성 (이미지 있으면 vision 포함) ──
    const context = contextBlocks.length > 0
      ? `\n\nRelevant Philippine legal references:\n${contextBlocks.join('\n\n---\n')}`
      : ''

    const systemPrompt = `You are a Philippine legal information assistant for PH-Law.

Answer accurately and thoroughly based on the Philippine legal references provided.
- If the provided context contains the specific law or case being asked about, base your answer primarily on that context and cite it explicitly.
- If the specific case or law is NOT in the provided context, clearly state: "This specific case/law is not currently in the PH-Law database." Then answer based on your general knowledge of Philippine law, labeling it as such.
- Never fabricate case names, GR numbers, or statutory provisions.
- Cite the GR number and year for cases, and the RA/PD/EO number for laws.
- Always note that this is for informational purposes only and not legal advice.
- If asked about specific legal situations, recommend consulting a licensed Philippine attorney.`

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
      model:      'claude-sonnet-4-6',
      max_tokens: 1200,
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

    // 히스토리 저장 (로그인 + 비로그인 모두 수집)
    let savedId: string | null = null
    const { data: saved, error: histErr } = await service
      .from('ask_history')
      .insert({
        user_id:   user?.id ?? null,
        ip_hash:   user ? null : ipHash,
        question:  question.trim(),
        answer,
        citations: citations.slice(0, 4),
      })
      .select('id')
      .single()
    if (histErr) console.error('[/api/ask] history save failed:', histErr)
    else savedId = saved?.id ?? null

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
