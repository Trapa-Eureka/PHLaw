import { NextRequest, NextResponse } from 'next/server'
import { checkRateLimit, recordRateLimit, rateLimitResponse, type RateLimitConfig } from '@/lib/rateLimit'

const RATE_CFG: RateLimitConfig = { endpoint: 'compare_related', limitAnon: 30, limitLoggedIn: 60, windowHours: 1 }

export async function GET(req: NextRequest) {
  const rl = await checkRateLimit(req, RATE_CFG)
  if (!rl.allowed) return rateLimitResponse(rl)

  await recordRateLimit(RATE_CFG, rl)
  // 다른 사용자의 비교 이력을 공개 추천으로 재사용하지 않는다.
  return NextResponse.json({ pairs: [] })

}
