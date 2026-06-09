import { NextRequest, NextResponse } from 'next/server'
import { cookies } from 'next/headers'
import { createServiceClient } from '@/lib/supabase/server'
import { checkRateLimit, recordRateLimit, rateLimitResponse, type RateLimitConfig } from '@/lib/rateLimit'
import { verifyAdminSessionToken } from '@/lib/adminSession'

const RATE_CFG: RateLimitConfig = { endpoint: 'lawyers_photo', limitAnon: 3, limitLoggedIn: 5 }

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  // ── IDOR 방어: 어드민 세션 필수 ─────────────────────────────
  // 변호사 프로필 사진 교체는 관리자만 허용.
  // UI의 editable 여부와 무관하게 API 레벨에서 직접 검증한다.
  const cookieStore = await cookies()
  const session = cookieStore.get('admin_session')?.value
  if (!verifyAdminSessionToken(session, process.env.ADMIN_SECRET)) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const { id }  = await params
  const { url } = await req.json()

  if (!id || !url) return NextResponse.json({ error: 'Missing id or url' }, { status: 400 })

  // H7: URL 검증 — javascript:/data:/http: 등 악성 URL 차단, HTTPS만 허용
  let parsedUrl: URL
  try { parsedUrl = new URL(url) } catch {
    return NextResponse.json({ error: 'Invalid URL format.' }, { status: 400 })
  }
  if (parsedUrl.protocol !== 'https:') {
    return NextResponse.json({ error: 'Only HTTPS URLs are allowed.' }, { status: 400 })
  }

  // ── Rate Limit ──
  const rl = await checkRateLimit(req, RATE_CFG)
  if (!rl.allowed) return rateLimitResponse(rl)

  const supabase = createServiceClient()
  const { error } = await supabase
    .from('lawyers')
    .update({ profile_photo_url: url })
    .eq('id', id)

  if (error) return NextResponse.json({ error: 'Update failed' }, { status: 500 })

  await recordRateLimit(RATE_CFG, rl)
  return NextResponse.json({ ok: true })
}
