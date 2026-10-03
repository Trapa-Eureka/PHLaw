import { NextRequest, NextResponse } from 'next/server'
import { checkRateLimit, recordRateLimit, rateLimitResponse, type RateLimitConfig } from '@/lib/rateLimit'

export const revalidate = 3600 // 1시간 캐시

const RATE_CFG: RateLimitConfig = { endpoint: 'faq', limitAnon: 20, limitLoggedIn: 40, windowHours: 1 }

export async function GET(req: NextRequest) {
  const rl = await checkRateLimit(req, RATE_CFG)
  if (!rl.allowed) return rateLimitResponse(rl)

  try {
    await recordRateLimit(RATE_CFG, rl)
    // 사용자 질문/답변을 자동으로 공개 FAQ로 게시하지 않는다.
    // FAQ는 향후 관리자 검토를 거친 별도 콘텐츠로 제공한다.
    return NextResponse.json({ faqs: [] })
  } catch (err) {
    console.error('[/api/faq]', err)
    return NextResponse.json({ faqs: [] })
  }
}
