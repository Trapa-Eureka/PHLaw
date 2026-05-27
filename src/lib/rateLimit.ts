import { createServiceClient, createClient } from '@/lib/supabase/server'
import { NextRequest, NextResponse } from 'next/server'

/**
 * Vercel 신뢰 헤더 우선, 폴백으로 x-forwarded-for 사용.
 * x-vercel-forwarded-for 는 Vercel이 덮어쓰므로 클라이언트 조작 불가.
 */
export function getClientIp(req: NextRequest): string {
  return req.headers.get('x-vercel-forwarded-for')?.split(',')[0]?.trim()
      ?? req.headers.get('x-forwarded-for')?.split(',')[0]?.trim()
      ?? req.headers.get('x-real-ip')
      ?? '0.0.0.0'
}

export async function hashIp(ip: string): Promise<string> {
  // M6: 하드코딩된 salt 'phlaw' 제거
  // IP_HASH_SALT 전용 env 우선 → ADMIN_SECRET 폴백
  // 둘 다 미설정 시 경고 (레인보우 테이블 공격 노출 방지)
  const salt = process.env.IP_HASH_SALT ?? process.env.ADMIN_SECRET
  if (!salt) {
    console.warn('[rateLimit] IP_HASH_SALT / ADMIN_SECRET not set — IP hashing is insecure. Set IP_HASH_SALT in .env')
  }
  const data = new TextEncoder().encode(ip + (salt ?? ''))
  const hash = await crypto.subtle.digest('SHA-256', data)
  return Array.from(new Uint8Array(hash)).slice(0, 8)
    .map(b => b.toString(16).padStart(2, '0')).join('')
}

export interface RateLimitConfig {
  endpoint:     string
  limitAnon:    number
  limitLoggedIn: number
  windowHours?: number   // default 24 (daily)
}

export interface RateLimitResult {
  allowed:    boolean
  remaining:  number
  limit:      number
  isLoggedIn: boolean
  userId:     string | null
  ipHash:     string
}

/**
 * 공통 Rate Limit 체크.
 * `api_rate_limit` 테이블 사용.
 * 초과 시 allowed=false 반환 — 호출 측에서 429 응답.
 */
export async function checkRateLimit(
  req: NextRequest,
  cfg: RateLimitConfig,
): Promise<RateLimitResult> {
  const supabaseAuth = await createClient()
  const { data: { user } } = await supabaseAuth.auth.getUser()

  const rawIp = getClientIp(req)
  const ipHash = await hashIp(rawIp)

  const limit      = user ? cfg.limitLoggedIn : cfg.limitAnon
  const windowMs   = (cfg.windowHours ?? 24) * 60 * 60 * 1000
  const windowStart = new Date(Date.now() - windowMs).toISOString()

  const service = createServiceClient()

  const countQuery = user
    ? service.from('api_rate_limit').select('*', { count: 'exact', head: true })
        .eq('endpoint', cfg.endpoint).eq('user_id', user.id)
        .gte('created_at', windowStart)
    : service.from('api_rate_limit').select('*', { count: 'exact', head: true })
        .eq('endpoint', cfg.endpoint).eq('ip_hash', ipHash)
        .gte('created_at', windowStart)

  const { count } = await countQuery
  const used = count ?? 0
  const remaining = Math.max(0, limit - used)

  return {
    allowed:    used < limit,
    remaining,
    limit,
    isLoggedIn: !!user,
    userId:     user?.id ?? null,
    ipHash,
  }
}

/** Rate Limit 사용 기록 저장 */
export async function recordRateLimit(
  cfg: RateLimitConfig,
  result: RateLimitResult,
) {
  const service = createServiceClient()
  const { error } = await service.from('api_rate_limit').insert({
    endpoint: cfg.endpoint,
    user_id:  result.userId ?? null,
    ip_hash:  result.userId ? null : result.ipHash,
  })
  if (error) console.error(`[rate-limit] ${cfg.endpoint} log failed:`, error)
}

/** 429 응답 생성 헬퍼 */
export function rateLimitResponse(result: RateLimitResult) {
  return NextResponse.json({
    error:      'daily_limit',
    remaining:  0,
    limit:      result.limit,
    isLoggedIn: result.isLoggedIn,
  }, { status: 429 })
}
