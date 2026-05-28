import { NextRequest, NextResponse } from 'next/server'
import { createServiceClient } from '@/lib/supabase/server'
import { checkRateLimit, recordRateLimit, rateLimitResponse, type RateLimitConfig } from '@/lib/rateLimit'

const RATE_CFG: RateLimitConfig = { endpoint: 'compare_related', limitAnon: 30, limitLoggedIn: 60, windowHours: 1 }

export async function GET(req: NextRequest) {
  const rl = await checkRateLimit(req, RATE_CFG)
  if (!rl.allowed) return rateLimitResponse(rl)

  const ref = req.nextUrl.searchParams.get('ref')
  if (!ref || ref.length > 100) {
    return NextResponse.json({ pairs: [] })
  }

  const service = createServiceClient()

  // ref가 doc_a_ref 또는 doc_b_ref에 포함된 비교 이력 검색
  const [resA, resB] = await Promise.all([
    service
      .from('compare_history')
      .select('doc_a_ref, doc_a_title, doc_a_type, doc_b_ref, doc_b_title, doc_b_type')
      .eq('doc_a_ref', ref)
      .order('created_at', { ascending: false })
      .limit(10),
    service
      .from('compare_history')
      .select('doc_a_ref, doc_a_title, doc_a_type, doc_b_ref, doc_b_title, doc_b_type')
      .eq('doc_b_ref', ref)
      .order('created_at', { ascending: false })
      .limit(10),
  ])

  // M10: Supabase 오류 무시 방지 — 에러 로깅 (UI는 graceful degradation 유지)
  if (resA.error || resB.error) {
    console.error('[compare/related] Supabase query failed:', resA.error ?? resB.error)
  }

  type Row = {
    doc_a_ref: string | null; doc_a_title: string; doc_a_type: string
    doc_b_ref: string | null; doc_b_title: string; doc_b_type: string
  }

  const all = [...(resA.data ?? []) as Row[], ...(resB.data ?? []) as Row[]]

  // 중복 제거 (같은 쌍은 한 번만)
  const seen = new Set<string>()
  const unique: Row[] = []
  for (const r of all) {
    const key = `${r.doc_a_ref ?? r.doc_a_title}||${r.doc_b_ref ?? r.doc_b_title}`
    const reverseKey = `${r.doc_b_ref ?? r.doc_b_title}||${r.doc_a_ref ?? r.doc_a_title}`
    // 현재 비교와 동일한 쌍 제외
    if (seen.has(key) || seen.has(reverseKey)) continue
    seen.add(key)
    unique.push(r)
  }

  await recordRateLimit(RATE_CFG, rl)
  return NextResponse.json({ pairs: unique.slice(0, 5) })
}
