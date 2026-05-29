import { NextRequest, NextResponse } from 'next/server'
import { createServiceClient, createClient } from '@/lib/supabase/server'

export async function POST(req: NextRequest) {
  try {
    const supabaseAuth = await createClient()
    const { data: { user } } = await supabaseAuth.auth.getUser()
    if (!user) return NextResponse.json({ error: 'Login required' }, { status: 401 })

    const body = await req.json()
    const {
      doc_filename, doc_type, overall_risk,
      quiz_score, quiz_total,
      key_questions_total, key_questions_checked,
      weak_topics,
    } = body

    const service = createServiceClient()
    const { error } = await service.from('document_learning_records').insert({
      user_id:               user.id,
      doc_filename:          doc_filename   ?? null,
      doc_type:              doc_type       ?? null,
      overall_risk:          overall_risk   ?? null,
      quiz_score:            typeof quiz_score  === 'number' ? quiz_score  : null,
      quiz_total:            typeof quiz_total  === 'number' ? quiz_total  : null,
      key_questions_total:   typeof key_questions_total   === 'number' ? key_questions_total   : null,
      key_questions_checked: typeof key_questions_checked === 'number' ? key_questions_checked : null,
      weak_topics:           Array.isArray(weak_topics) ? weak_topics : null,
    })
    if (error) { console.error('[/api/learning-record POST]', error); return NextResponse.json({ error: 'Save failed' }, { status: 500 }) }

    return NextResponse.json({ success: true })
  } catch (err) {
    console.error('[/api/learning-record]', err)
    return NextResponse.json({ error: 'Unexpected error' }, { status: 500 })
  }
}

export async function GET() {
  try {
    const supabaseAuth = await createClient()
    const { data: { user } } = await supabaseAuth.auth.getUser()
    if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

    const service = createServiceClient()
    const { data, error } = await service
      .from('document_learning_records')
      .select('*')
      .eq('user_id', user.id)
      .order('created_at', { ascending: false })
      .limit(50)
    if (error) { console.error('[/api/learning-record GET]', error); return NextResponse.json({ error: 'Fetch failed' }, { status: 500 }) }

    return NextResponse.json({ records: data ?? [] })
  } catch (err) {
    console.error('[/api/learning-record GET]', err)
    return NextResponse.json({ error: 'Unexpected error' }, { status: 500 })
  }
}
