import { NextRequest, NextResponse } from 'next/server'
import { createServiceClient } from '@/lib/supabase/server'

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url)
  const limit = Math.min(parseInt(searchParams.get('limit') ?? '20'), 50)
  const type = searchParams.get('type') // 'new' | 'updated' | null(전체)

  const supabase = createServiceClient()

  const recordType = searchParams.get('record_type') // 'law' | 'jurisprudence' | 'admin_issuance' | null

  try {
    let query = supabase
      .from('law_updates')
      .select('id, record_type, record_id, update_type, title, ref_no, source_url, change_summary, detected_at')
      .order('detected_at', { ascending: false })
      .limit(limit)

    if (type)       query = query.eq('update_type', type)
    if (recordType) query = query.eq('record_type', recordType)

    const { data, error } = await query
    if (error) throw error

    return NextResponse.json({ updates: data ?? [], count: data?.length ?? 0 })
  } catch (err) {
    console.error('Updates API error:', err)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
