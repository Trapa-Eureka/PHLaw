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

  // M8: Read-then-increment 경쟁 조건 → DB 레벨 원자적 증가 (RPC)
  // 필요 마이그레이션: CREATE FUNCTION increment_referral_count(row_id uuid) ...
  const { error: rpcErr } = await supabase.rpc('increment_referral_count', { row_id: id })
  if (rpcErr) {
    console.error('[lawyers/referral] increment_referral_count RPC failed:', rpcErr.message)
    // RPC 미설치 시 폴백: read-then-write (race condition 있지만 기능은 유지)
    const { data } = await supabase
      .from('lawyers').select('referral_count').eq('id', id).single()
    if (data) {
      await supabase
        .from('lawyers')
        .update({ referral_count: (data.referral_count ?? 0) + 1 })
        .eq('id', id)
    }
  }

  await recordRateLimit(RATE_CFG, rl)
  return NextResponse.json({ ok: true })
}
