import { notFound } from 'next/navigation'
import Link from 'next/link'
import { ExternalLink, ArrowLeft, FileText, Calendar, Globe, AlertTriangle, History, GitCompare, Lightbulb, Bookmark } from 'lucide-react'
import { createServiceClient } from '@/lib/supabase/server'
import { cleanLegalText } from '@/lib/cleanText'
import { extractLawSummary } from '@/lib/extractSummary'
import { toStringList } from '@/lib/string-list'
import type { Law, LawChunk } from '@/lib/supabase/types'
import ShareButtons from '@/components/ShareButtons'
import AdUnit from '@/components/AdUnit'

// ─── 메타데이터 ────────────────────────────────────────
export async function generateMetadata({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const supabase = createServiceClient()
  const { data } = await supabase.from('laws').select('title, short_title').eq('id', id).single()
  const baseUrl   = (process.env.NEXT_PUBLIC_BASE_URL ?? 'https://ph-law.vercel.app').replace(/\/$/, '')
  const title     = data?.title ?? 'Law Detail — PH-Law'
  const desc      = data?.short_title
    ? `"${data.short_title}" — Philippine law. Free legal research on PH-Law.`
    : 'Philippine law — Free legal research on PH-Law.'
  return {
    title,
    openGraph: {
      title:       `${title} — PH-Law`,
      description: desc,
      url:         `${baseUrl}/law/${id}`,
      siteName:    'PH-Law',
      type:        'article',
    },
    twitter: {
      card:        'summary',
      title:       `${title} — PH-Law`,
      description: desc,
    },
  }
}

// ─── 헬퍼 ─────────────────────────────────────────────

const CATEGORY_LABEL: Record<string, string> = {
  constitution:         'Constitution',
  republic_act:         'Republic Act',
  executive_order:      'Executive Order',
  administrative_order: 'Administrative Order',
  presidential_decree:  'Presidential Decree',
  commonwealth_act:     'Commonwealth Act',
  batas_pambansa:       'Batas Pambansa',
  other:                'Other',
}

const STATUS_COLOR: Record<string, string> = {
  active:     'bg-green-100 text-green-700',
  amended:    'bg-yellow-100 text-yellow-700',
  repealed:   'bg-red-100 text-red-700',
  superseded: 'bg-gray-100 text-gray-600',
}

function formatDate(d: string | null) {
  if (!d) return null
  return new Date(d).toLocaleDateString('en-PH', { year: 'numeric', month: 'long', day: 'numeric' })
}

function toEmbStr(emb: unknown): string | null {
  if (!emb) return null
  if (typeof emb === 'string') return emb
  if (Array.isArray(emb)) return `[${(emb as number[]).join(',')}]`
  return null
}

// ─── 서브 컴포넌트 ─────────────────────────────────────

function ChunkBlock({ chunk }: { chunk: LawChunk }) {
  const heading =
    chunk.chunk_type === 'preamble' ? 'Preamble' :
    chunk.chunk_type === 'article'  ? (chunk.title ?? `Article ${chunk.article_no ?? ''}`) :
    chunk.chunk_type === 'section'  ? (chunk.title ?? `Section ${chunk.section_no ?? ''}`) :
    chunk.title ?? null

  return (
    <div className="mb-6">
      {heading && (
        <h3 className="text-sm font-semibold text-gray-700 mb-2 uppercase tracking-wide">
          {heading}
        </h3>
      )}
      <p className="text-sm text-gray-800 leading-relaxed whitespace-pre-wrap">
        {cleanLegalText(chunk.content)}
      </p>
    </div>
  )
}

function PlainContent({ text }: { text: string }) {
  return (
    <div className="text-sm text-gray-800 leading-relaxed whitespace-pre-wrap font-mono bg-gray-50 rounded-lg p-4 max-h-[70vh] overflow-y-auto">
      {cleanLegalText(text)}
    </div>
  )
}

function RelatedCard({ href, label, labelColor, title, meta }: {
  href: string
  label: string
  labelColor: string
  title: string
  meta?: string
}) {
  return (
    <Link
      href={href}
      className="block p-3 rounded-lg border border-gray-200 bg-white hover:border-blue-300 hover:shadow-sm transition-all"
    >
      <span className={`inline-block px-2 py-0.5 rounded text-xs font-medium mb-1.5 ${labelColor}`}>
        {label}
      </span>
      <p className="text-xs font-semibold text-gray-800 leading-snug line-clamp-2">{title}</p>
      {meta && <p className="text-xs text-gray-400 mt-1 font-mono">{meta}</p>}
    </Link>
  )
}

// ─── 페이지 ───────────────────────────────────────────

type MatchedCase = { id: string; gr_no: string; title: string; date_promulgated: string | null; similarity: number }

export default async function LawDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>
  searchParams: Promise<{ compare_a?: string; compare_type?: string }>
}) {
  const { id } = await params
  const { compare_a, compare_type } = await searchParams
  const supabase = createServiceClient()

  const [{ data: law, error }, { data: chunks }] = await Promise.all([
    supabase.from('laws').select('*').eq('id', id).single(),
    supabase
      .from('law_chunks')
      .select('id, chunk_type, article_no, section_no, title, content')
      .eq('law_id', id)
      .order('created_at', { ascending: true }),
  ])

  if (error || !law) notFound()

  const l = law as Law
  const lawChunks = (chunks ?? []) as LawChunk[]
  const refNo = l.republic_act_no ?? l.executive_order_no ?? l.other_ref_no

  // ── 관련 판례 (pgvector) ──────────────────────────
  const emb = toEmbStr((law as Law & { embedding?: unknown }).embedding)
  let relatedCases: MatchedCase[] = []

  if (emb) {
    const { data: rc } = await supabase.rpc('match_jurisprudence', {
      query_embedding: emb,
      match_count: 4,
      match_threshold: 0.5,
    })
    relatedCases = ((rc ?? []) as MatchedCase[]).slice(0, 3)
  }

  // ── 이 법을 인용한 판례 (역방향 인용) ──────────────
  type CitingCase = { id: string; title: string; gr_no: string; date_promulgated: string | null }
  let citingCases: CitingCase[] = []

  // republic_act_no에서 숫자만 추출 → cited_laws 배열에서 contains 검색
  const raNum = (l.republic_act_no ?? '').match(/\d+/)?.[0]
  if (raNum) {
    const { data: citing } = await supabase
      .from('jurisprudence')
      .select('id, title, gr_no, date_promulgated')
      .contains('cited_laws', [raNum])
      .order('date_promulgated', { ascending: false })
      .limit(10)
    citingCases = (citing ?? []) as CitingCase[]
  }

  // ── 개정 이력 ────────────────────────────────────
  const amendedBy = toStringList(l.amended_by)
  const hasHistory = amendedBy.length > 0 || !!l.repealed_by

  // ── TL;DR 요약 ────────────────────────────────────
  const tldr = extractLawSummary(l.raw_text ?? l.markdown_content)

  // ── SNS 공유 URL ──────────────────────────────────
  const baseUrl   = (process.env.NEXT_PUBLIC_BASE_URL ?? 'https://ph-law.vercel.app').replace(/\/$/, '')
  const pageUrl   = `${baseUrl}/law/${id}`
  const shareText = l.short_title ?? l.title

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="max-w-4xl mx-auto px-4 py-8">

        {/* 뒤로가기 */}
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 text-sm text-gray-500 hover:text-blue-600 mb-6 transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to Search
        </Link>

        {/* 폐지/개정 경고 배너 */}
        {l.status === 'repealed' && (
          <div className="flex items-start gap-2 bg-red-50 border border-red-200 rounded-lg px-4 py-3 mb-6 text-sm text-red-700">
            <AlertTriangle className="w-4 h-4 mt-0.5 shrink-0" />
            <span>This law has been <strong>repealed</strong>{l.repealed_by ? ` by ${l.repealed_by}` : ''}. It may no longer be in force.</span>
          </div>
        )}
        {l.status === 'amended' && (
          <div className="flex items-start gap-2 bg-yellow-50 border border-yellow-200 rounded-lg px-4 py-3 mb-6 text-sm text-yellow-700">
            <AlertTriangle className="w-4 h-4 mt-0.5 shrink-0" />
            <span>This law has been <strong>amended</strong>. Some provisions may have changed.</span>
          </div>
        )}

        {/* 헤더 카드 */}
        <div className="bg-white rounded-xl border border-gray-200 p-6 mb-6">
          <div className="flex flex-wrap gap-2 mb-3">
            <span className="px-2.5 py-1 rounded-full text-xs font-medium bg-blue-100 text-blue-700">
              {CATEGORY_LABEL[l.category] ?? l.category}
            </span>
            <span className={`px-2.5 py-1 rounded-full text-xs font-medium ${STATUS_COLOR[l.status] ?? 'bg-gray-100 text-gray-600'}`}>
              {l.status.toUpperCase()}
            </span>
            {refNo && (
              <span className="px-2.5 py-1 rounded-full text-xs font-mono bg-gray-100 text-gray-600">
                {refNo}
              </span>
            )}
          </div>

          <h1 className="text-xl font-bold text-gray-900 leading-snug mb-4">{l.title}</h1>
          {l.short_title && (
            <p className="text-sm text-gray-500 italic mb-4">"{l.short_title}"</p>
          )}

          {/* 날짜 & 메타 */}
          <div className="flex flex-wrap gap-4 text-xs text-gray-500">
            {l.date_enacted && (
              <span className="flex items-center gap-1">
                <Calendar className="w-3.5 h-3.5" />
                Enacted: {formatDate(l.date_enacted)}
              </span>
            )}
            {l.date_signed && (
              <span className="flex items-center gap-1">
                <Calendar className="w-3.5 h-3.5" />
                Signed: {formatDate(l.date_signed)}
              </span>
            )}
            {l.date_effective && (
              <span className="flex items-center gap-1">
                <Calendar className="w-3.5 h-3.5" />
                Effective: {formatDate(l.date_effective)}
              </span>
            )}
            <span className="flex items-center gap-1">
              <Globe className="w-3.5 h-3.5" />
              {l.language.toUpperCase()}
            </span>
            <span className="flex items-center gap-1">
              <FileText className="w-3.5 h-3.5" />
              {l.document_format.toUpperCase()}
            </span>
          </div>

          {/* Compare 버튼 */}
          <div className="mt-4 pt-4 border-t border-gray-100">
            <div className="flex items-center justify-between mb-3">
              <a
                href={l.source_url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 text-sm text-blue-600 hover:text-blue-700 transition-colors"
              >
                <ExternalLink className="w-4 h-4" />
                View Original Source
              </a>
              {compare_a ? (
                <Link
                  href={`/compare?a=${compare_a}&type_a=${compare_type ?? 'law'}&b=${id}&type_b=law`}
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-white bg-blue-600 hover:bg-blue-700 rounded-lg px-3 py-1.5 transition-all"
                >
                  <GitCompare className="w-3.5 h-3.5" />
                  Select as Document B
                </Link>
              ) : (
                <Link
                  href={`/compare?a=${id}&type_a=law`}
                  className="inline-flex items-center gap-1.5 text-xs text-gray-500 hover:text-blue-600 border border-gray-200 hover:border-blue-300 rounded-lg px-3 py-1.5 transition-all"
                >
                  <GitCompare className="w-3.5 h-3.5" />
                  Compare
                </Link>
              )}
            </div>
            {/* SNS 공유 */}
            <ShareButtons url={pageUrl} title={shareText} />
          </div>
        </div>

        {/* TL;DR 요약 카드 */}
        {tldr && (
          <div className="bg-blue-50 border border-blue-200 rounded-xl px-5 py-4 mb-6 flex items-start gap-3">
            <Lightbulb className="w-4 h-4 text-blue-500 shrink-0 mt-0.5" />
            <div>
              <p className="text-xs font-semibold text-blue-700 mb-1 uppercase tracking-wide">TL;DR — Key Purpose</p>
              <p className="text-sm text-blue-900 leading-relaxed">{tldr}</p>
            </div>
          </div>
        )}

        {/* 광고 */}
        <AdUnit
          slot={process.env.NEXT_PUBLIC_ADSENSE_SLOT_DETAIL ?? ''}
          format="auto"
          className="mb-6 rounded-xl border border-gray-100 bg-white px-2 py-1 min-h-[90px]"
        />

        {/* 개정 타임라인 */}
        {hasHistory && (
          <div className="bg-white rounded-xl border border-gray-200 p-6 mb-6">
            <h2 className="text-base font-semibold text-gray-800 mb-5 flex items-center gap-2">
              <History className="w-4 h-4 text-yellow-500" />
              Amendment Timeline
            </h2>
            <div className="relative pl-6 border-l-2 border-gray-200 space-y-5">
              {/* 원본 제정 */}
              <div className="relative">
                <div className="absolute -left-[25px] top-0.5 w-3 h-3 rounded-full bg-blue-500 ring-2 ring-white" />
                <p className="text-xs font-bold uppercase tracking-wide text-blue-600 mb-0.5">Enacted</p>
                <p className="text-sm text-gray-800 font-medium">{l.title}</p>
                {l.date_enacted && <p className="text-xs text-gray-400 mt-0.5">{formatDate(l.date_enacted)}</p>}
              </div>

              {/* 개정 이력 */}
              {amendedBy.map((a) => (
                <div key={a} className="relative">
                  <div className="absolute -left-[25px] top-0.5 w-3 h-3 rounded-full bg-yellow-400 ring-2 ring-white" />
                  <p className="text-xs font-bold uppercase tracking-wide text-yellow-600 mb-0.5">Amended</p>
                  <p className="text-sm text-gray-700">{a}</p>
                </div>
              ))}

              {/* 폐지 */}
              {l.repealed_by && (
                <div className="relative">
                  <div className="absolute -left-[25px] top-0.5 w-3 h-3 rounded-full bg-red-500 ring-2 ring-white" />
                  <p className="text-xs font-bold uppercase tracking-wide text-red-600 mb-0.5">Repealed</p>
                  <p className="text-sm text-gray-700">{l.repealed_by}</p>
                </div>
              )}

              {/* 현재 상태 */}
              {l.status === 'active' && (
                <div className="relative">
                  <div className="absolute -left-[25px] top-0.5 w-3 h-3 rounded-full bg-green-500 ring-2 ring-white" />
                  <p className="text-xs font-bold uppercase tracking-wide text-green-600">Currently in force</p>
                </div>
              )}
            </div>
          </div>
        )}

        {/* 본문 */}
        <div className="bg-white rounded-xl border border-gray-200 p-6 mb-6">
          <h2 className="text-base font-semibold text-gray-800 mb-5 flex items-center gap-2">
            <FileText className="w-4 h-4 text-blue-500" />
            {lawChunks.length > 0 ? `Full Text (${lawChunks.length} sections)` : 'Full Text'}
          </h2>

          {lawChunks.length > 0 ? (
            <div className="divide-y divide-gray-100">
              {lawChunks.map((chunk) => (
                <div key={chunk.id} className="py-4 first:pt-0">
                  <ChunkBlock chunk={chunk} />
                </div>
              ))}
            </div>
          ) : l.markdown_content ? (
            <PlainContent text={l.markdown_content} />
          ) : l.raw_text ? (
            <PlainContent text={l.raw_text} />
          ) : (
            <p className="text-sm text-gray-400 text-center py-8">
              Full text not yet available. Visit the original source.
            </p>
          )}
        </div>

        {/* 이 법을 인용한 판례 (역방향 인용) */}
        {citingCases.length > 0 && (
          <div className="bg-white rounded-xl border border-gray-200 p-6 mb-6">
            <h2 className="text-base font-semibold text-gray-800 mb-4 flex items-center gap-2">
              <Bookmark className="w-4 h-4 text-green-500" />
              Cases Citing This Law
              <span className="text-xs font-normal text-gray-400 ml-1">({citingCases.length})</span>
            </h2>
            <div className="space-y-2">
              {citingCases.map(cc => (
                <Link
                  key={cc.id}
                  href={`/case/${cc.id}`}
                  className="flex items-center justify-between gap-3 px-3 py-2.5 rounded-lg border border-gray-100 hover:border-green-300 hover:bg-green-50/50 transition-all group"
                >
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium text-gray-800 group-hover:text-green-700 truncate transition-colors">
                      {cc.title}
                    </p>
                  </div>
                  <div className="text-right shrink-0">
                    <p className="text-xs font-mono text-gray-500">{cc.gr_no}</p>
                    {cc.date_promulgated && (
                      <p className="text-xs text-gray-400">{cc.date_promulgated.slice(0, 10)}</p>
                    )}
                  </div>
                </Link>
              ))}
            </div>
          </div>
        )}

        {/* 관련 판례 (시맨틱) */}
        {relatedCases.length > 0 && (
          <div className="mb-6">
            <h2 className="text-sm font-semibold text-gray-500 uppercase tracking-wide mb-3">Related Cases</h2>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {relatedCases.map(rc => (
                <RelatedCard
                  key={rc.id}
                  href={`/case/${rc.id}`}
                  label="Case"
                  labelColor="bg-green-100 text-green-700"
                  title={rc.title}
                  meta={rc.gr_no}
                />
              ))}
            </div>
          </div>
        )}

      </div>
    </div>
  )
}
