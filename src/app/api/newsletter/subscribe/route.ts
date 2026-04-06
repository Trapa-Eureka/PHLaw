import { NextRequest, NextResponse } from 'next/server'
import { createServiceClient } from '@/lib/supabase/server'
import { checkRateLimit, recordRateLimit, rateLimitResponse, type RateLimitConfig } from '@/lib/rateLimit'

const RATE_CFG: RateLimitConfig = { endpoint: 'newsletter_subscribe', limitAnon: 3, limitLoggedIn: 5 }

export async function POST(req: NextRequest) {
  try {
    // ── Rate Limit ──
    const rl = await checkRateLimit(req, RATE_CFG)
    if (!rl.allowed) return rateLimitResponse(rl)

    const { email } = await req.json()
    if (!email || typeof email !== 'string') {
      return NextResponse.json({ error: 'Email is required.' }, { status: 400 })
    }
    const normalized = email.trim().toLowerCase()
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalized)) {
      return NextResponse.json({ error: 'Invalid email address.' }, { status: 400 })
    }

    const service = createServiceClient()

    // 이미 구독 중인지 확인
    const { data: existing } = await service
      .from('newsletter_subscribers')
      .select('id, is_active')
      .eq('email', normalized)
      .single()

    if (existing) {
      if (existing.is_active) {
        return NextResponse.json({ message: 'already_subscribed' })
      }
      // 재구독
      await service
        .from('newsletter_subscribers')
        .update({ is_active: true })
        .eq('id', existing.id)
      await recordRateLimit(RATE_CFG, rl)
      return NextResponse.json({ message: 'resubscribed' })
    }

    // 신규 구독
    const { error } = await service
      .from('newsletter_subscribers')
      .insert({ email: normalized })

    if (error) throw error

    await recordRateLimit(RATE_CFG, rl)
    return NextResponse.json({ message: 'subscribed' })
  } catch (err) {
    console.error('[newsletter/subscribe]', err)
    return NextResponse.json({ error: 'Failed to subscribe.' }, { status: 500 })
  }
}
