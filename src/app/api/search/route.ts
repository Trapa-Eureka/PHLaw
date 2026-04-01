import { NextRequest, NextResponse } from 'next/server'
import { createServiceClient } from '@/lib/supabase/server'
import type { LawCategory, SearchResult } from '@/lib/supabase/types'

const INTERNAL_LIMIT = 100 // max rows fetched per table

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url)
  const query = searchParams.get('q')?.trim()
  const category = searchParams.get('category') as LawCategory | null
  const type = searchParams.get('type') // law | jurisprudence | all
  const perPage = Math.min(parseInt(searchParams.get('per_page') ?? '7'), 50)
  const page = Math.max(1, parseInt(searchParams.get('page') ?? '1'))

  if (!query || query.length < 2) {
    return NextResponse.json({ error: 'Query must be at least 2 characters' }, { status: 400 })
  }

  const supabase = createServiceClient()
  const results: SearchResult[] = []

  try {
    // --- 1. 법령 키워드 검색 ---
    if (!type || type === 'all' || type === 'law') {
      let lawQuery = supabase
        .from('laws')
        .select('id, category, title, short_title, republic_act_no, executive_order_no, date_enacted, source_url, markdown_content, raw_text')
        .or(`title.ilike.%${query}%,republic_act_no.ilike.%${query}%,markdown_content.ilike.%${query}%,raw_text.ilike.%${query}%`)
        .limit(INTERNAL_LIMIT)

      if (category) lawQuery = lawQuery.eq('category', category)

      const { data: laws, error } = await lawQuery
      if (error) console.error('law search error:', error)

      laws?.forEach((law) => {
        // markdown_content 우선, 없으면 raw_text 사용
        const contentForSnippet = law.markdown_content ?? law.raw_text
        const snippet = extractSnippet(contentForSnippet, query)
        results.push({
          type: 'law',
          id: law.id,
          title: law.title,
          category: law.category,
          ref_no: law.republic_act_no ?? law.executive_order_no ?? undefined,
          date: law.date_enacted ?? undefined,
          snippet,
          source_url: law.source_url,
        })
      })
    }

    // --- 2. 판례 키워드 검색 ---
    if (!type || type === 'all' || type === 'jurisprudence') {
      const { data: cases, error } = await supabase
        .from('jurisprudence')
        .select('id, gr_no, title, date_promulgated, ruling, source_url')
        .or(`title.ilike.%${query}%,ruling.ilike.%${query}%,facts.ilike.%${query}%`)
        .limit(INTERNAL_LIMIT)

      if (error) console.error('jurisprudence search error:', error)

      cases?.forEach((c) => {
        results.push({
          type: 'jurisprudence',
          id: c.id,
          title: c.title,
          ref_no: c.gr_no,
          date: c.date_promulgated ?? undefined,
          snippet: extractSnippet(c.ruling, query),
          source_url: c.source_url,
        })
      })
    }

    // --- 3. 행정규칙 키워드 검색 ---
    if (!type || type === 'all') {
      const { data: issuances, error } = await supabase
        .from('admin_issuances')
        .select('id, issuing_agency, issuance_type, issuance_no, title, date_issued, source_url, markdown_content')
        .or(`title.ilike.%${query}%,markdown_content.ilike.%${query}%`)
        .limit(Math.floor(INTERNAL_LIMIT / 2))

      if (error) console.error('admin issuances search error:', error)

      issuances?.forEach((item) => {
        results.push({
          type: 'admin_issuance',
          id: item.id,
          title: `[${item.issuing_agency}] ${item.title}`,
          ref_no: item.issuance_no ?? undefined,
          date: item.date_issued ?? undefined,
          snippet: extractSnippet(item.markdown_content, query),
          source_url: item.source_url,
        })
      })
    }

    const total = results.length
    const start = (page - 1) * perPage
    const pageResults = results.slice(start, start + perPage)
    return NextResponse.json({ results: pageResults, total, page, per_page: perPage, query })
  } catch (err) {
    console.error('Search API error:', err)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}

function extractSnippet(text: string | null, query: string, maxLength = 200): string {
  if (!text) return ''
  const lower = text.toLowerCase()
  const idx = lower.indexOf(query.toLowerCase())
  if (idx === -1) return text.slice(0, maxLength) + (text.length > maxLength ? '...' : '')
  const start = Math.max(0, idx - 60)
  const end = Math.min(text.length, idx + query.length + 140)
  return (start > 0 ? '...' : '') + text.slice(start, end) + (end < text.length ? '...' : '')
}
