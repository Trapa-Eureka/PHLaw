import { NextRequest, NextResponse } from 'next/server'
import { createServiceClient } from '@/lib/supabase/server'
import { checkRateLimit, recordRateLimit, rateLimitResponse, type RateLimitConfig } from '@/lib/rateLimit'
import { sanitizeOrValue } from '@/lib/pgrest'

const RATE_CFG: RateLimitConfig = { endpoint: 'lawyers_list', limitAnon: 60, limitLoggedIn: 120 }

export async function GET(req: NextRequest) {
  // ── Rate Limit ──
  const rl = await checkRateLimit(req, RATE_CFG)
  if (!rl.allowed) return rateLimitResponse(rl)
  const { searchParams } = new URL(req.url)
  const spec  = searchParams.get('spec')?.trim() ?? ''
  const city  = searchParams.get('city')?.trim() ?? ''
  const q     = searchParams.get('q')?.trim() ?? ''

  const supabase = createServiceClient()

  let query = supabase
    .from('lawyers')
    .select('*')
    .eq('is_active', true)
    .order('is_featured', { ascending: false })
    .order('listing_type', { ascending: true }) // 'free' < 'paid' alphabetically — reverse not needed; featured first is enough
    .order('created_at', { ascending: true })

  if (spec) query = query.contains('specializations', [spec])
  if (city) query = query.eq('city', city)
  if (q)    { const oq = sanitizeOrValue(q); query = query.or(`name.ilike.%${oq}%,office_name.ilike.%${oq}%`) }

  const { data: lawyers, error } = await query

  if (error) {
    return NextResponse.json({ error: 'Failed to fetch lawyers.' }, { status: 500 })
  }

  // Count free used (for the "X free spots remaining" banner)
  const { count: freeUsed } = await supabase
    .from('lawyers')
    .select('id', { count: 'exact', head: true })
    .eq('listing_type', 'free')

  await recordRateLimit(RATE_CFG, rl)
  return NextResponse.json({
    lawyers:  lawyers ?? [],
    total:    (lawyers ?? []).length,
    free_used: freeUsed ?? 0,
  })
}
