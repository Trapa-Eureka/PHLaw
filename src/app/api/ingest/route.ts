import { NextRequest, NextResponse } from 'next/server'
import { createServiceClient } from '@/lib/supabase/server'
import type { LawCategory, DocumentFormat } from '@/lib/supabase/types'

// 크롤러가 수집한 데이터를 Supabase에 저장하는 엔드포인트
// POST /api/ingest  { type: 'law' | 'jurisprudence', data: {...} }

interface IngestLawPayload {
  type: 'law'
  data: {
    category: LawCategory
    title: string
    short_title?: string
    republic_act_no?: string
    executive_order_no?: string
    date_enacted?: string
    date_effective?: string
    source_url: string
    document_format: DocumentFormat
    raw_html?: string
    raw_text?: string
    markdown_content?: string
    language?: string
  }
}

interface IngestJurisprudencePayload {
  type: 'jurisprudence'
  data: {
    gr_no: string
    title: string
    date_promulgated?: string
    ponente?: string
    court_division?: string
    facts?: string
    issues?: string
    ruling?: string
    ratio?: string
    cited_laws?: string[]
    source_url: string
    markdown_content?: string
  }
}

type IngestPayload = IngestLawPayload | IngestJurisprudencePayload

export async function POST(request: NextRequest) {
  // 간단한 API Key 인증 (크롤러 서비스만 호출 가능)
  // H6: 환경변수 미설정 시 null !== undefined 우연히 차단되는 암묵적 동작 제거
  const ingestKey = process.env.INGEST_API_KEY
  const apiKey    = request.headers.get('x-api-key')
  if (!ingestKey || apiKey !== ingestKey) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  let payload: IngestPayload
  try {
    payload = await request.json()
  } catch {
    return NextResponse.json({ error: 'Invalid JSON' }, { status: 400 })
  }

  const supabase = createServiceClient()

  try {
    if (payload.type === 'law') {
      const { data, error } = await supabase
        .from('laws')
        .upsert(
          { ...payload.data, scraped_at: new Date().toISOString() },
          { onConflict: 'source_url', ignoreDuplicates: false }
        )
        .select('id')
        .single()

      if (error) throw error
      return NextResponse.json({ success: true, id: data.id })
    }

    if (payload.type === 'jurisprudence') {
      const { data, error } = await supabase
        .from('jurisprudence')
        .upsert(
          { ...payload.data, scraped_at: new Date().toISOString() },
          { onConflict: 'source_url', ignoreDuplicates: false }
        )
        .select('id')
        .single()

      if (error) throw error
      return NextResponse.json({ success: true, id: data.id })
    }

    return NextResponse.json({ error: 'Unknown type' }, { status: 400 })
  } catch (err) {
    console.error('Ingest error:', err)
    return NextResponse.json({ error: 'DB error', detail: String(err) }, { status: 500 })
  }
}
