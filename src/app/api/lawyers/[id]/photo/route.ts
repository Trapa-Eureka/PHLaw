import { NextResponse } from 'next/server'
import { createServiceClient } from '@/lib/supabase/server'

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id }  = await params
  const { url } = await req.json()

  if (!id || !url) return NextResponse.json({ error: 'Missing id or url' }, { status: 400 })

  const supabase = createServiceClient()
  const { error } = await supabase
    .from('lawyers')
    .update({ profile_photo_url: url })
    .eq('id', id)

  if (error) return NextResponse.json({ error: 'Update failed' }, { status: 500 })
  return NextResponse.json({ ok: true })
}
