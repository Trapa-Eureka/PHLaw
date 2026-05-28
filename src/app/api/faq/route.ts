import { NextRequest, NextResponse } from 'next/server'
import { createServiceClient } from '@/lib/supabase/server'
import { checkRateLimit, recordRateLimit, rateLimitResponse, type RateLimitConfig } from '@/lib/rateLimit'

export const revalidate = 3600 // 1시간 캐시

const RATE_CFG: RateLimitConfig = { endpoint: 'faq', limitAnon: 20, limitLoggedIn: 40, windowHours: 1 }

type AskRow = { question: string; answer: string; citations: unknown }

export async function GET(req: NextRequest) {
  const rl = await checkRateLimit(req, RATE_CFG)
  if (!rl.allowed) return rateLimitResponse(rl)

  try {
    const supabase = createServiceClient()

    // 최근 500건에서 인기 질문 추출
    const { data, error } = await supabase
      .from('ask_history')
      .select('question, answer, citations')
      .order('created_at', { ascending: false })
      .limit(500)

    if (error) throw error

    // 질문 정규화 + 빈도 집계
    const freq: Record<string, { count: number; answer: string; citations: unknown }> = {}
    for (const row of (data ?? []) as AskRow[]) {
      if (!row.question || !row.answer) continue
      const key = row.question.toLowerCase().trim()
      if (!freq[key]) {
        freq[key] = { count: 0, answer: row.answer, citations: row.citations }
      }
      freq[key].count++
    }

    // 상위 10개 FAQ
    const faqs = Object.entries(freq)
      .sort((a, b) => b[1].count - a[1].count)
      .slice(0, 10)
      .map(([question, { count, answer, citations }]) => ({
        question,
        answer,
        citations,
        count,
      }))

    await recordRateLimit(RATE_CFG, rl)
    return NextResponse.json({ faqs })
  } catch (err) {
    console.error('[/api/faq]', err)
    return NextResponse.json({ faqs: [] })
  }
}
