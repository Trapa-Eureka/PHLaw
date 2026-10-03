import { NextRequest, NextResponse } from 'next/server'
import { createServiceClient } from '@/lib/supabase/server'
import { embedQuery } from '@/lib/embed'
import type { LawCategory, SearchResult } from '@/lib/supabase/types'
import { checkRateLimit, recordRateLimit, rateLimitResponse, type RateLimitConfig } from '@/lib/rateLimit'
import { sanitizeOrValue } from '@/lib/pgrest'
import { prepareExternalAiText } from '@/lib/externalAi'

const RATE_CFG: RateLimitConfig = { endpoint: 'search', limitAnon: 30, limitLoggedIn: 100 }

const TEXT_LIMIT   = 50   // 텍스트 검색 최대 건수
const VECTOR_LIMIT = 30   // 벡터 검색 최대 건수
const RRF_K        = 60   // RRF 상수 (표준값)

// ─── RRF 유틸 ─────────────────────────────────────────────────

/**
 * Reciprocal Rank Fusion
 * 여러 랭킹 목록을 받아 각 id의 RRF 점수를 반환.
 * score = Σ 1 / (k + rank)
 */
function rrfMerge(
  rankings: { id: string; score: number }[][],
  k = RRF_K,
): Map<string, number> {
  const scores = new Map<string, number>()
  for (const ranking of rankings) {
    // 내림차순 정렬 후 rank 부여 (0-based)
    const sorted = [...ranking].sort((a, b) => b.score - a.score)
    sorted.forEach(({ id }, rank) => {
      scores.set(id, (scores.get(id) ?? 0) + 1 / (k + rank + 1))
    })
  }
  return scores
}

// ─── 스니펫 추출 ───────────────────────────────────────────────

function extractSnippet(text: string | null, query: string, maxLength = 200): string {
  if (!text) return ''
  const lower = text.toLowerCase()
  const idx   = lower.indexOf(query.toLowerCase())
  if (idx === -1) return text.slice(0, maxLength) + (text.length > maxLength ? '...' : '')
  const start = Math.max(0, idx - 60)
  const end   = Math.min(text.length, idx + query.length + 140)
  return (start > 0 ? '...' : '') + text.slice(start, end) + (end < text.length ? '...' : '')
}

// ─── API 핸들러 ────────────────────────────────────────────────

export async function GET(request: NextRequest) {
  // ── Rate Limit ──
  const rl = await checkRateLimit(request, RATE_CFG)
  if (!rl.allowed) return rateLimitResponse(rl)

  const { searchParams } = new URL(request.url)
  const query    = searchParams.get('q')?.trim()
  const category = searchParams.get('category') as LawCategory | null
  const type     = searchParams.get('type')   // law | jurisprudence | lgu_ordinance | all
  // M7: parseInt('abc') → NaN → slice(NaN,NaN) → 빈 결과 무음 반환 방지
  const rawPerPage = parseInt(searchParams.get('per_page') ?? '7')
  const rawPage    = parseInt(searchParams.get('page') ?? '1')
  const perPage    = Math.min(Number.isNaN(rawPerPage) ? 7  : rawPerPage, 200)
  const page       = Math.max(1, Number.isNaN(rawPage)  ? 1 : rawPage)

  if (!query || query.length < 2) {
    return NextResponse.json({ error: 'Query must be at least 2 characters' }, { status: 400 })
  }
  // DB 과부하 방지: 비정상적으로 긴 쿼리 차단 (ilike × 4 필터 스트레스 방지)
  if (query.length > 500) {
    return NextResponse.json({ error: 'Query too long (max 500 characters)' }, { status: 400 })
  }

  const supabase = createServiceClient()

  // PostgREST `.or()` 필터 인젝션 방어 — 구조 문자 제거된 값만 필터에 사용
  const orQuery = sanitizeOrValue(query)

  // 검색 대상 문서 유형 (type 필터)
  const wantLaw   = !type || type === 'all' || type === 'law'
  const wantCase  = !type || type === 'all' || type === 'jurisprudence'
  const wantIssue = !type || type === 'all' || type === 'admin_issuance'
  const wantLgu   = !type || type === 'all' || type === 'lgu_ordinance'

  // 결과 맵: id → SearchResult (중복 방지)
  const resultMap = new Map<string, SearchResult>()

  // 랭킹 목록 (RRF 입력용)
  const textRankings:   { id: string; score: number }[] = []
  const vectorRankings: { id: string; score: number }[] = []

  try {

    // ── A. 모든 DB 쿼리 병렬 실행 (직렬 sum → 병렬 max) ────────────
    // 임베딩(외부 API)과 텍스트 검색 4종을 동시에 시작 (텍스트는 임베딩 불필요),
    // 벡터 검색 4종은 임베딩 완료 직후 동시 실행.
    const empty = Promise.resolve({ data: null })
    // Voyage에는 개인정보를 마스킹하고 길이를 제한한 검색어만 전송한다.
    const embeddingPromise = embedQuery(prepareExternalAiText(query, 500))

    // 텍스트 검색 (임베딩과 동시 진행)
    const lawTextP = wantLaw
      ? (() => {
          let q = supabase
            .from('laws')
            .select('id, category, title, short_title, republic_act_no, executive_order_no, date_enacted, source_url, markdown_content, raw_text')
            .or(`title.ilike.%${orQuery}%,republic_act_no.ilike.%${orQuery}%,markdown_content.ilike.%${orQuery}%,raw_text.ilike.%${orQuery}%`)
            .limit(TEXT_LIMIT)
          if (category) q = q.eq('category', category)
          return q
        })()
      : empty
    const caseTextP = wantCase
      ? supabase
          .from('jurisprudence')
          .select('id, gr_no, title, date_promulgated, ruling, source_url')
          .or(`title.ilike.%${orQuery}%,ruling.ilike.%${orQuery}%,facts.ilike.%${orQuery}%`)
          .limit(TEXT_LIMIT)
      : empty
    const issueTextP = wantIssue
      ? supabase
          .from('admin_issuances')
          .select('id, issuing_agency, issuance_type, issuance_no, title, date_issued, source_url, markdown_content')
          .or(`title.ilike.%${orQuery}%,markdown_content.ilike.%${orQuery}%`)
          .limit(Math.floor(TEXT_LIMIT / 2))
      : empty
    const lguTextP = wantLgu
      ? supabase
          .from('lgu_ordinances')
          .select('id, lgu_name, lgu_type, region, ordinance_no, title, date_enacted, source_url, markdown_content')
          .or(`title.ilike.%${orQuery}%,ordinance_no.ilike.%${orQuery}%,lgu_name.ilike.%${orQuery}%,markdown_content.ilike.%${orQuery}%`)
          .limit(Math.floor(TEXT_LIMIT / 2))
      : empty

    const textGroup = Promise.all([lawTextP, caseTextP, issueTextP, lguTextP])

    // 벡터 검색 (임베딩 완료 후 4종 동시)
    const vectorGroup = embeddingPromise.then((embedding) => {
      if (!embedding) return Promise.all([empty, empty, empty, empty])
      const embStr = `[${embedding.join(',')}]`
      const vec = (fn: string) =>
        supabase.rpc(fn, { query_embedding: embStr, match_count: VECTOR_LIMIT, match_threshold: 0.3 })
      return Promise.all([
        wantLaw   ? vec('match_laws')            : empty,
        wantCase  ? vec('match_jurisprudence')   : empty,
        wantIssue ? vec('match_admin_issuances') : empty,
        wantLgu   ? vec('match_lgu_ordinances')  : empty,
      ])
    })

    const [
      [lawsTextRes, casesTextRes, issuancesTextRes, lguTextRes],
      [lawsVecRes,  casesVecRes,  issuancesVecRes,  lguVecRes],
    ] = await Promise.all([textGroup, vectorGroup])

    // ── 처리: 원본과 동일한 순서로 resultMap/랭킹 구성 (중복 방지 의미 보존) ──

    // 1. 법령 (텍스트 → 벡터)
    lawsTextRes.data?.forEach((law: { id: string; category: string; title: string; republic_act_no: string | null; executive_order_no: string | null; date_enacted: string | null; source_url: string; markdown_content: string | null; raw_text: string | null }, rank: number) => {
      const content = law.markdown_content ?? law.raw_text
      resultMap.set(law.id, {
        type: 'law', id: law.id, title: law.title,
        category: law.category as LawCategory,
        ref_no: law.republic_act_no ?? law.executive_order_no ?? undefined,
        date: law.date_enacted ?? undefined,
        snippet: extractSnippet(content, query),
        source_url: law.source_url,
      })
      textRankings.push({ id: law.id, score: TEXT_LIMIT - rank })
    })
    lawsVecRes.data?.forEach((law: { id: string; title: string; category: string; republic_act_no: string | null; executive_order_no: string | null; date_enacted: string | null; source_url: string; markdown_content: string | null; raw_text: string | null; similarity: number }) => {
      if (!resultMap.has(law.id)) {
        const content = law.markdown_content ?? law.raw_text
        resultMap.set(law.id, {
          type: 'law', id: law.id, title: law.title,
          category: law.category as LawCategory,
          ref_no: law.republic_act_no ?? law.executive_order_no ?? undefined,
          date: law.date_enacted ?? undefined,
          snippet: extractSnippet(content, query),
          source_url: law.source_url,
        })
      }
      vectorRankings.push({ id: law.id, score: law.similarity })
    })

    // 2. 판례 (텍스트 → 벡터)
    casesTextRes.data?.forEach((c: { id: string; gr_no: string; title: string; date_promulgated: string | null; ruling: string | null; source_url: string }, rank: number) => {
      resultMap.set(c.id, {
        type: 'jurisprudence', id: c.id, title: c.title,
        ref_no: c.gr_no,
        date: c.date_promulgated ?? undefined,
        snippet: extractSnippet(c.ruling, query),
        source_url: c.source_url,
      })
      textRankings.push({ id: c.id, score: TEXT_LIMIT - rank })
    })
    casesVecRes.data?.forEach((c: { id: string; gr_no: string; title: string; date_promulgated: string | null; ruling: string | null; source_url: string; similarity: number }) => {
      if (!resultMap.has(c.id)) {
        resultMap.set(c.id, {
          type: 'jurisprudence', id: c.id, title: c.title,
          ref_no: c.gr_no,
          date: c.date_promulgated ?? undefined,
          snippet: extractSnippet(c.ruling, query),
          source_url: c.source_url,
        })
      }
      vectorRankings.push({ id: c.id, score: c.similarity })
    })

    // 3. 행정규칙 (텍스트 → 벡터)
    issuancesTextRes.data?.forEach((item: { id: string; issuing_agency: string; issuance_no: string | null; title: string; date_issued: string | null; source_url: string; markdown_content: string | null }, rank: number) => {
      resultMap.set(item.id, {
        type: 'admin_issuance', id: item.id,
        title: `[${item.issuing_agency}] ${item.title}`,
        ref_no: item.issuance_no ?? undefined,
        date: item.date_issued ?? undefined,
        snippet: extractSnippet(item.markdown_content, query),
        source_url: item.source_url,
      })
      textRankings.push({ id: item.id, score: TEXT_LIMIT - rank })
    })
    issuancesVecRes.data?.forEach((item: { id: string; issuing_agency: string; issuance_no: string | null; title: string; date_issued: string | null; source_url: string; markdown_content: string | null; similarity: number }) => {
      if (!resultMap.has(item.id)) {
        resultMap.set(item.id, {
          type: 'admin_issuance', id: item.id,
          title: `[${item.issuing_agency}] ${item.title}`,
          ref_no: item.issuance_no ?? undefined,
          date: item.date_issued ?? undefined,
          snippet: extractSnippet(item.markdown_content, query),
          source_url: item.source_url,
        })
      }
      vectorRankings.push({ id: item.id, score: item.similarity })
    })

    // 4. 자치법규 (텍스트 → 벡터)
    lguTextRes.data?.forEach((item: { id: string; lgu_name: string; ordinance_no: string | null; title: string; date_enacted: string | null; source_url: string; markdown_content: string | null }, rank: number) => {
      resultMap.set(item.id, {
        type: 'lgu_ordinance', id: item.id,
        title: `[${item.lgu_name}] ${item.title}`,
        ref_no: item.ordinance_no ?? undefined,
        date: item.date_enacted ?? undefined,
        snippet: extractSnippet(item.markdown_content, query),
        source_url: item.source_url,
      })
      textRankings.push({ id: item.id, score: TEXT_LIMIT - rank })
    })
    lguVecRes.data?.forEach((item: { id: string; lgu_name: string; ordinance_no: string | null; title: string; date_enacted: string | null; source_url: string; markdown_content: string | null; similarity: number }) => {
      if (!resultMap.has(item.id)) {
        resultMap.set(item.id, {
          type: 'lgu_ordinance', id: item.id,
          title: `[${item.lgu_name}] ${item.title}`,
          ref_no: item.ordinance_no ?? undefined,
          date: item.date_enacted ?? undefined,
          snippet: extractSnippet(item.markdown_content, query),
          source_url: item.source_url,
        })
      }
      vectorRankings.push({ id: item.id, score: item.similarity })
    })

    // ── 5. RRF 병합 및 정렬 ───────────────────────────────────

    let finalResults: SearchResult[]

    if (vectorRankings.length > 0) {
      // 텍스트 + 벡터 두 랭킹을 RRF로 병합
      const rrfScores = rrfMerge([textRankings, vectorRankings])
      finalResults = [...resultMap.values()].sort((a, b) => {
        const sa = rrfScores.get(a.id) ?? 0
        const sb = rrfScores.get(b.id) ?? 0
        return sb - sa
      })
    } else {
      // 임베딩 실패 시 텍스트 순서 그대로
      finalResults = [...resultMap.values()]
    }

    const total      = finalResults.length
    const start      = (page - 1) * perPage
    const pageResults = finalResults.slice(start, start + perPage)

    await recordRateLimit(RATE_CFG, rl)

    // 검색 쿼리 로깅 (비동기 — 응답 속도에 영향 없음)
    void Promise.resolve(supabase.from('search_log').insert({
      query,
      doc_type:     type ?? null,
      result_count: total,
    })).catch(() => {})

    return NextResponse.json({
      results:    pageResults,
      total,
      page,
      per_page:   perPage,
      query,
      mode:       vectorRankings.length > 0 ? 'hybrid' : 'text',
    })

  } catch (err) {
    console.error('Search API error:', err)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
