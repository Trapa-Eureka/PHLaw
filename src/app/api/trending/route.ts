import { NextRequest, NextResponse } from 'next/server'
import { checkRateLimit, recordRateLimit, rateLimitResponse, type RateLimitConfig } from '@/lib/rateLimit'

const RATE_CFG: RateLimitConfig = { endpoint: 'trending', limitAnon: 20, limitLoggedIn: 40, windowHours: 1 }

export async function GET(req: NextRequest) {
  const rl = await checkRateLimit(req, RATE_CFG)
  if (!rl.allowed) return rateLimitResponse(rl)

  await recordRateLimit(RATE_CFG, rl)
  // 다른 사용자가 입력한 검색어는 개인정보가 섞일 수 있어 공개하지 않는다.
  return NextResponse.json({ trending: [] })
}
