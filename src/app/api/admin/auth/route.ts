import { NextRequest, NextResponse } from 'next/server'
import { checkRateLimit, recordRateLimit, rateLimitResponse, type RateLimitConfig } from '@/lib/rateLimit'
import { createAdminSessionToken } from '@/lib/adminSession'

const RATE_CFG: RateLimitConfig = { endpoint: 'admin_auth', limitAnon: 5, limitLoggedIn: 5, windowHours: 1 }

export async function POST(req: NextRequest) {
  // ── Rate Limit (브루트포스 방지: 1시간에 5회) ──
  const rl = await checkRateLimit(req, RATE_CFG)
  if (!rl.allowed) return rateLimitResponse(rl)

  const { secret } = await req.json()

  // 성공/실패 모두 카운트 (브루트포스 시도 자체를 제한)
  await recordRateLimit(RATE_CFG, rl)

  if (!secret || secret !== process.env.ADMIN_SECRET) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  // H2: ADMIN_SECRET 원문 대신 HMAC 서명 토큰을 쿠키에 저장
  //     쿠키 탈취 시에도 ADMIN_SECRET 노출 없음
  const sessionToken = createAdminSessionToken(process.env.ADMIN_SECRET!)
  const res = NextResponse.json({ ok: true })
  res.cookies.set('admin_session', sessionToken, {
    httpOnly: true,
    sameSite: 'lax',
    maxAge:   60 * 60 * 8,   // 8시간
    path:     '/',
    secure:   process.env.NODE_ENV === 'production',
  })
  return res
}
