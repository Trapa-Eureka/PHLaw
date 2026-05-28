import { NextRequest, NextResponse } from 'next/server'
import { cookies } from 'next/headers'
import { createServiceClient } from '@/lib/supabase/server'
import { verifyAdminSessionToken } from '@/lib/adminSession'

export async function GET(req: NextRequest) {
  // ── 어드민 인증 ──
  const cookieStore = await cookies()
  const session = cookieStore.get('admin_session')?.value
  if (!verifyAdminSessionToken(session, process.env.ADMIN_SECRET)) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const service = createServiceClient()
  const url = req.nextUrl

  // 페이지네이션
  const page  = Math.max(1, parseInt(url.searchParams.get('page') ?? '1', 10))
  const limit = 50
  const from  = (page - 1) * limit
  const to    = from + limit - 1

  // 필터
  const filterType = url.searchParams.get('type')    // 공격 유형
  const filterSev  = url.searchParams.get('severity') // 심각도

  const week = new Date(Date.now() - 7 * 86400000).toISOString()

  // 최근 공격 로그 (최신순)
  let query = service
    .from('security_logs')
    .select('id, ip, country, city, region, method, path, user_agent, attack_type, matched_rule, severity, blocked_at', { count: 'exact' })
    .order('blocked_at', { ascending: false })
    .range(from, to)

  if (filterType) query = query.eq('attack_type', filterType)
  if (filterSev)  query = query.eq('severity', filterSev)

  // 요약 통계 (최근 7일)
  const [logsResult, statsResult] = await Promise.all([
    query,
    service
      .from('security_logs')
      .select('attack_type, severity')
      .gte('blocked_at', week),
  ])

  if (logsResult.error) {
    console.error('[/api/admin/security]', logsResult.error)
    return NextResponse.json({ error: 'DB error' }, { status: 500 })
  }

  // 유형별 집계 (최근 7일)
  const byType: Record<string, number> = {}
  const bySeverity: Record<string, number> = {}
  for (const r of statsResult.data ?? []) {
    byType[r.attack_type]   = (byType[r.attack_type]   ?? 0) + 1
    bySeverity[r.severity ?? 'unknown'] = (bySeverity[r.severity ?? 'unknown'] ?? 0) + 1
  }

  return NextResponse.json({
    logs:       logsResult.data ?? [],
    total:      logsResult.count ?? 0,
    page,
    limit,
    stats7d: {
      total:      (statsResult.data ?? []).length,
      byType,
      bySeverity,
    },
  })
}
