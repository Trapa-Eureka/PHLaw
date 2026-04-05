import { NextRequest, NextResponse } from 'next/server'
import { createServiceClient, createClient } from '@/lib/supabase/server'

const LIMIT_ANON     = 1
const LIMIT_LOGGEDIN = 3

async function hashIp(ip: string): Promise<string> {
  const data = new TextEncoder().encode(ip + (process.env.ADMIN_SECRET ?? 'phlaw'))
  const hash = await crypto.subtle.digest('SHA-256', data)
  return Array.from(new Uint8Array(hash)).slice(0, 8).map(b => b.toString(16).padStart(2, '0')).join('')
}

export async function GET(req: NextRequest) {
  try {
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
