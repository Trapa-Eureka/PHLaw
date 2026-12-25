import { NextRequest, NextResponse } from 'next/server'
import { createServiceClient, createClient } from '@/lib/supabase/server'
import { getClientIp, hashIp } from '@/lib/rateLimit'
import { CONTRACT_DAILY_LIMIT } from '@/lib/contractUsage'

export async function GET(req: NextRequest) {
  try {
    const supabaseAuth = await createClient()
    const { data: { user } } = await supabaseAuth.auth.getUser()

    const rawIp  = getClientIp(req)
    const ipHash = await hashIp(rawIp)
    const limit  = user ? CONTRACT_DAILY_LIMIT.loggedIn : CONTRACT_DAILY_LIMIT.anon

    const todayStart = new Date()
    todayStart.setHours(0, 0, 0, 0)

    const service = createServiceClient()

    const countQuery = user
      ? service.from('contract_review_log').select('*', { count: 'exact', head: true }).eq('user_id', user.id).gte('created_at', todayStart.toISOString())
      : service.from('contract_review_log').select('*', { count: 'exact', head: true }).eq('ip_hash', ipHash).gte('created_at', todayStart.toISOString())

    const { count } = await countQuery
    const usedCount = count ?? 0
    const remaining = Math.max(0, limit - usedCount)

    return NextResponse.json(
      { remaining, limit, isLoggedIn: !!user },
      { headers: { 'Cache-Control': 'no-store' } },
    )
  } catch {
    // quota 조회 실패 시 기본값 반환 (페이지 동작에 영향 없도록)
    return NextResponse.json(
      { remaining: null, limit: null, isLoggedIn: false },
      { headers: { 'Cache-Control': 'no-store' } },
    )
  }
}
