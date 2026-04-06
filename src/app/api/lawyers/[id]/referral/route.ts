import { NextRequest, NextResponse } from 'next/server'
import { createServiceClient } from '@/lib/supabase/server'
import { checkRateLimit, recordRateLimit, rateLimitResponse, type RateLimitConfig } from '@/lib/rateLimit'

const RATE_CFG: RateLimitConfig = { endpoint: 'lawyers_referral', limitAnon: 10, limitLoggedIn: 20 }

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  if (!id) return NextResponse.json({ error: 'Missing id' }, { status: 400 })

  // ── Rate Limit ──
  const rl = await checkRateLimit(req, RATE_CFG)
  if (!rl.allowed) return rateLimitResponse(rl)

  const supabase = createServiceClient()

  const { data } = await supabase
    .from('lawyers')
    .select('referral_count')
    .eq('id', id)
    .single()

  if (data) {
    await supabase
      .from('lawyers')
      .update({ referral_count: (data.referral_count ?? 0) + 1 })
      .eq('id', id)
  }

  await recordRateLimit(RATE_CFG, rl)
  return NextResponse.json({ ok: true })
}
