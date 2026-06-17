import { NextRequest, NextResponse } from 'next/server'
import { createServiceClient } from '@/lib/supabase/server'
import { checkRateLimit, recordRateLimit, rateLimitResponse, type RateLimitConfig } from '@/lib/rateLimit'
import { sanitizeOrValue } from '@/lib/pgrest'

const RATE_CFG: RateLimitConfig = { endpoint: 'autocomplete', limitAnon: 100, limitLoggedIn: 200 }

export async function GET(req: NextRequest) {
  const q = req.nextUrl.searchParams.get('q')?.trim() ?? ''
  if (q.length < 2) return NextResponse.json({ suggestions: [] })

  // ── Rate Limit ──
  const rl = await checkRateLimit(req, RATE_CFG)
  if (!rl.allowed) return rateLimitResponse(rl)

  const supabase = createServiceClient()
  // PostgREST `.or()` 필터 인젝션 방어
  const pattern  = `%${sanitizeOrValue(q)}%`
  const limit    = 6

  const since = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString()

  const [laws, cases, issuances, ordinances, trendingRes] = await Promise.all([
    supabase
      .from('laws')
      .select('id, title, republic_act_no, category')
      .or(`title.ilike.${pattern},republic_act_no.ilike.${pattern},executive_order_no.ilike.${pattern}`)
      .limit(limit),
    supabase
      .from('jurisprudence')
      .select('id, title, gr_no')
      .or(`title.ilike.${pattern},gr_no.ilike.${pattern}`)
      .limit(limit),
    supabase
      .from('admin_issuances')
      .select('id, title, issuance_no')
      .or(`title.ilike.${pattern},issuance_no.ilike.${pattern}`)
      .limit(3),
    supabase
      .from('lgu_ordinances')
      .select('id, title, ordinance_no')
      .or(`title.ilike.${pattern},ordinance_no.ilike.${pattern}`)
      .limit(3),
    supabase
      .from('search_log')
      .select('query')
      .ilike('query', pattern)
      .gte('created_at', since)
      .limit(20),
  ])

  // 트렌딩 검색어 빈도 집계 → 상위 3개
  const trendingFreq: Record<string, number> = {}
  for (const row of trendingRes.data ?? []) {
    const key = row.query.toLowerCase().trim()
    trendingFreq[key] = (trendingFreq[key] ?? 0) + 1
  }
  const trendingTop = Object.entries(trendingFreq)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 3)
    .map(([query]) => query)

  type Suggestion = { id: string; title: string; type: string; refNo: string | null; href: string }
  const suggestions: Suggestion[] = []

  // 트렌딩 검색어를 맨 앞에 추가 (법령/판례 결과와 중복되지 않도록)
  for (const tq of trendingTop) {
    suggestions.push({
      id:    `trending-${tq}`,
      title: tq,
      type:  'trending',
      refNo: null,
      href:  `/?q=${encodeURIComponent(tq)}`,
    })
  }

  for (const l of laws.data ?? []) {
    suggestions.push({
      id: l.id, title: l.title, type: 'law',
      refNo: l.republic_act_no ?? null,
      href: `/law/${l.id}`,
    })
  }
  for (const c of cases.data ?? []) {
    suggestions.push({
      id: c.id, title: c.title, type: 'case',
      refNo: c.gr_no ?? null,
      href: `/case/${c.id}`,
    })
  }
  for (const a of issuances.data ?? []) {
    suggestions.push({
      id: a.id, title: a.title, type: 'issuance',
      refNo: a.issuance_no ?? null,
      href: `/issuance/${a.id}`,
    })
  }
  for (const o of ordinances.data ?? []) {
    suggestions.push({
      id: o.id, title: o.title, type: 'ordinance',
      refNo: o.ordinance_no ?? null,
      href: `/ordinance/${o.id}`,
    })
  }

  await recordRateLimit(RATE_CFG, rl)
  return NextResponse.json({ suggestions: suggestions.slice(0, 8) })
}
