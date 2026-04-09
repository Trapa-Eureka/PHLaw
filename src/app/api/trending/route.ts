import { NextResponse } from 'next/server'
import { createServiceClient } from '@/lib/supabase/server'

// 최근 7일 인기 검색어 TOP 10
export async function GET() {
  try {
    const supabase = createServiceClient()
    const since = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString()

    const { data, error } = await supabase
      .from('search_log')
      .select('query')
      .gte('created_at', since)
      .not('query', 'is', null)

    if (error) throw error

    // 빈도 집계
    const freq: Record<string, number> = {}
    for (const row of data ?? []) {
      const key = row.query.toLowerCase().trim()
      if (key.length >= 2) freq[key] = (freq[key] ?? 0) + 1
    }

    const trending = Object.entries(freq)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 10)
      .map(([query, count]) => ({ query, count }))

    return NextResponse.json({ trending })
  } catch (err) {
    console.error('[/api/trending]', err)
    return NextResponse.json({ trending: [] })
  }
}
