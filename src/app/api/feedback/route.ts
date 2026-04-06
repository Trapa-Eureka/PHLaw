import { NextRequest, NextResponse } from 'next/server'
import { createServiceClient, createClient } from '@/lib/supabase/server'
import { getClientIp, hashIp } from '@/lib/rateLimit'

const VALID_FEATURES = ['ask', 'contract_review', 'compliance', 'compare', 'summarize']

export async function POST(req: NextRequest) {
  try {
    const { feature, refId, rating, comment } = await req.json() as {
      feature: string
      refId?: string
      rating: number
      comment?: string
    }

    if (!feature || !VALID_FEATURES.includes(feature)) {
      return NextResponse.json({ error: 'Invalid feature' }, { status: 400 })
    }
    if (rating !== 1 && rating !== -1) {
      return NextResponse.json({ error: 'Rating must be 1 or -1' }, { status: 400 })
    }

    const supabaseAuth = await createClient()
    const { data: { user } } = await supabaseAuth.auth.getUser()

    const rawIp  = getClientIp(req)
    const ipHash = await hashIp(rawIp)

    const service = createServiceClient()

    const { error } = await service.from('ai_feedback').insert({
      user_id: user?.id ?? null,
      ip_hash: user ? null : ipHash,
      feature,
      ref_id:  refId ?? null,
      rating,
      comment: comment?.slice(0, 500) ?? null,
    })

    if (error) {
      console.error('[feedback] insert failed:', error)
      return NextResponse.json({ error: 'Failed to save feedback' }, { status: 500 })
    }

    return NextResponse.json({ ok: true })
  } catch (err) {
    console.error('[feedback] unexpected error:', err)
    return NextResponse.json({ error: 'Failed to save feedback' }, { status: 500 })
  }
}
