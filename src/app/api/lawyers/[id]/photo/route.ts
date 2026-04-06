import { NextRequest, NextResponse } from 'next/server'
import { createServiceClient } from '@/lib/supabase/server'
import { checkRateLimit, recordRateLimit, rateLimitResponse, type RateLimitConfig } from '@/lib/rateLimit'

const RATE_CFG: RateLimitConfig = { endpoint: 'lawyers_photo', limitAnon: 3, limitLoggedIn: 5 }

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id }  = await params
  const { url } = await req.json()

  if (!id || !url) return NextResponse.json({ error: 'Missing id or url' }, { status: 400 })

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
