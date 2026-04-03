import { NextRequest, NextResponse } from 'next/server'
import Anthropic from '@anthropic-ai/sdk'
import { createServiceClient } from '@/lib/supabase/server'
import { embedQuery } from '@/lib/embed'

const anthropic = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY })

export async function POST(req: NextRequest) {
  try {
    const { question } = await req.json()
    if (!question || typeof question !== 'string' || question.trim().length < 5) {
      return NextResponse.json({ error: 'Question too short.' }, { status: 400 })
    }
    if (question.length > 500) {
      return NextResponse.json({ error: 'Question too long (max 500 characters).' }, { status: 400 })
    }

    const supabase = createServiceClient()

    // ── 1. RAG: 관련 법령 + 판례 검색 ─────────────────
    const emb = await embedQuery(question)
    let contextBlocks: string[] = []
    let citations: { type: string; id: string; title: string; refNo: string | null }[] = []

    if (emb) {
      const embStr = `[${emb.join(',')}]`

      const [lawsRes, casesRes] = await Promise.allSettled([
        supabase.rpc('match_laws', {
          query_embedding: embStr,
          match_count:     3,
          match_threshold: 0.3,
        }),
        supabase.rpc('match_jurisprudence', {
          query_embedding: embStr,
          match_count:     3,
          match_threshold: 0.3,
        }),
      ])

      // 법령 컨텍스트 — match_laws는 id/title/similarity만 반환하므로 raw_text 별도 조회
      const lawRows = lawsRes.status === 'fulfilled' ? (lawsRes.value.data ?? []) as { id: string; title: string; republic_act_no?: string; similarity: number }[] : []
      if (lawRows.length > 0) {
        const { data: lawDetails } = await supabase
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

      // 판례 컨텍스트
      const caseRows = casesRes.status === 'fulfilled' ? (casesRes.value.data ?? []) as { id: string; title: string; gr_no: string; similarity: number }[] : []
      for (const c of caseRows) {
        contextBlocks.push(`[CASE] ${c.gr_no} — ${c.title}`)
        citations.push({ type: 'case', id: c.id, title: c.title, refNo: c.gr_no })
      }
    }

    // ── 2. Claude Haiku 답변 생성 ──────────────────────
    const context = contextBlocks.length > 0
      ? `\n\nRelevant Philippine legal references:\n${contextBlocks.join('\n\n---\n')}`
      : ''

    const systemPrompt = `You are a Philippine legal information assistant for PH-Law.
Provide accurate, concise answers based on Philippine law.
Always note that this is for informational purposes only and not legal advice.
If asked about specific legal situations, recommend consulting a licensed Philippine attorney.
Keep answers under 300 words. Cite specific laws or cases when relevant.`

    const message = await anthropic.messages.create({
      model:      'claude-haiku-4-5-20251001',
      max_tokens: 500,
      system:     systemPrompt,
      messages: [{
        role:    'user',
        content: `Question: ${question}${context}`,
      }],
    })

    const answer = message.content[0].type === 'text' ? message.content[0].text : ''

    return NextResponse.json({
      answer,
      citations: citations.slice(0, 4),
      hasContext: contextBlocks.length > 0,
    })

  } catch (err) {
    console.error('[/api/ask]', err)
    return NextResponse.json({ error: 'Failed to generate answer.' }, { status: 500 })
  }
}
