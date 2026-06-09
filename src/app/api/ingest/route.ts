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

// Mass Assignment 방어: 허용 필드만 추출해 DB에 삽입
// 타입스크립트 인터페이스는 런타임에 제거되므로 런타임 화이트리스트가 별도로 필요하다
const LAW_ALLOWED = new Set([
  'category', 'title', 'short_title', 'republic_act_no', 'executive_order_no',
  'date_enacted', 'date_effective', 'source_url', 'document_format',
  'raw_html', 'raw_text', 'markdown_content', 'language',
])
const JURIS_ALLOWED = new Set([
  'gr_no', 'title', 'date_promulgated', 'ponente', 'court_division',
  'facts', 'issues', 'ruling', 'ratio', 'cited_laws', 'source_url', 'markdown_content',
])

function pickAllowed(
  data: Record<string, unknown>,
  allowed: Set<string>,
): Record<string, unknown> {
  return Object.fromEntries(Object.entries(data).filter(([k]) => allowed.has(k)))
}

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
          { ...pickAllowed(payload.data as Record<string, unknown>, LAW_ALLOWED), scraped_at: new Date().toISOString() },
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
          { ...pickAllowed(payload.data as Record<string, unknown>, JURIS_ALLOWED), scraped_at: new Date().toISOString() },
          { onConflict: 'source_url', ignoreDuplicates: false }
        )
        .select('id')
        .single()

      if (error) throw error
      return NextResponse.json({ success: true, id: data.id })
    }

    return NextResponse.json({ error: 'Unknown type' }, { status: 400 })
  } catch (err) {
    // 내부 DB 오류 상세는 서버 로그에만 기록 — 응답에 노출 금지
    console.error('Ingest error:', err)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
