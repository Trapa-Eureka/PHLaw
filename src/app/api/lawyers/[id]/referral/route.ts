import { NextResponse } from 'next/server'
import { createServiceClient } from '@/lib/supabase/server'

export async function POST(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  if (!id) return NextResponse.json({ error: 'Missing id' }, { status: 400 })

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

  return NextResponse.json({ ok: true })
}
