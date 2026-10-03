import { notFound } from 'next/navigation'
import Link from 'next/link'
import { ExternalLink, ArrowLeft, FileText, Calendar, User, Scale, Lightbulb, GitCompare } from 'lucide-react'
import { createServiceClient } from '@/lib/supabase/server'
import { cleanLegalText } from '@/lib/cleanText'
import { extractCaseRuling } from '@/lib/extractSummary'
import { redactLegalText } from '@/lib/redactLegalText'
import type { Jurisprudence } from '@/lib/supabase/types'
import ShareButtons from '@/components/ShareButtons'
import AdUnit from '@/components/AdUnit'

// ─── 메타데이터 ────────────────────────────────────────
export async function generateMetadata({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const supabase = createServiceClient()
  const { data } = await supabase.from('jurisprudence').select('title, gr_no, ponente').eq('id', id).single()
  const baseUrl = (process.env.NEXT_PUBLIC_BASE_URL ?? 'https://ph-law.vercel.app').replace(/\/$/, '')
  const title   = data?.title ?? 'Case Detail — PH-Law'
  const desc    = data?.gr_no
    ? `${data.gr_no}${data.ponente ? ` — ${data.ponente}, J.` : ''} — Philippine Supreme Court case on PH-Law.`
    : 'Philippine Supreme Court case — Free legal research on PH-Law.'
  return {
    title,
    openGraph: {
      title:       `${title} — PH-Law`,
      description: desc,
      url:         `${baseUrl}/case/${id}`,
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

function Section({ label, content }: { label: string; content: string | null }) {
  if (!content) return null
  return (
    <div className="mb-6">
      <h3 className="text-xs font-bold uppercase tracking-widest text-blue-600 mb-3 pb-1 border-b border-blue-100">
        {label}
      </h3>
      <p className="text-sm text-gray-800 leading-relaxed whitespace-pre-wrap">{redactLegalText(content)}</p>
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

type MatchedLaw  = { id: string; title: string; category: string; republic_act_no: string | null; date_enacted: string | null; similarity: number }
type MatchedCase = { id: string; gr_no: string; title: string; date_promulgated: string | null; similarity: number }

export default async function CaseDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>
  searchParams: Promise<{ compare_a?: string; compare_type?: string }>
}) {
  const { id } = await params
  const { compare_a, compare_type } = await searchParams
  const supabase = createServiceClient()

  const { data, error } = await supabase
    .from('jurisprudence')
    .select('id, gr_no, title, date_promulgated, ponente, court_division, per_curiam, facts, issues, ruling, ratio, cited_laws, source_url, markdown_content, embedding')
    .eq('id', id)
    .single()

  if (error || !data) notFound()

  const c = data as Jurisprudence
  const hasStructured = c.facts || c.issues || c.ruling || c.ratio
  const tldr = extractCaseRuling(c.ruling)
  const citedLaws     = c.cited_laws ?? []
  const emb           = toEmbStr(c.embedding)

  // ── 인용 법령 링크 조회 ─────────────────────────────
  const citedLawMap = new Map<string, { id: string; title: string }>()
  if (citedLaws.length > 0) {
    const orFilter = citedLaws
      .map(n => `republic_act_no.ilike.%${n.trim()}%`)
      .join(',')
    const { data: matchedLaws } = await supabase
      .from('laws')
      .select('id, title, republic_act_no')
      .or(orFilter)

    matchedLaws?.forEach(law => {
      const nums: string[] = (law.republic_act_no ?? '').match(/\d+/g) ?? []
      nums.forEach(num => {
        citedLaws.forEach(cl => {
          if (cl.trim() === num) {
            citedLawMap.set(cl.trim(), { id: law.id, title: law.title })
          }
        })
      })
    })
  }

  // ── 관련 법령/판례 (pgvector) ──────────────────────
  let relatedLaws:  MatchedLaw[]  = []
  let relatedCases: MatchedCase[] = []

  if (emb) {
    const [{ data: rl }, { data: rc }] = await Promise.all([
      supabase.rpc('match_laws', { query_embedding: emb, match_count: 4, match_threshold: 0.5 }),
      supabase.rpc('match_jurisprudence', { query_embedding: emb, match_count: 5, match_threshold: 0.5 }),
    ])
    relatedLaws  = ((rl ?? []) as MatchedLaw[]).slice(0, 3)
    relatedCases = ((rc ?? []) as MatchedCase[]).filter(r => r.id !== id).slice(0, 3)
  }

  // ── SNS 공유 URL ──────────────────────────────────
  const baseUrl = (process.env.NEXT_PUBLIC_BASE_URL ?? 'https://ph-law.vercel.app').replace(/\/$/, '')
  const pageUrl = `${baseUrl}/case/${id}`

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

        {/* 헤더 카드 */}
        <div className="bg-white rounded-xl border border-gray-200 p-6 mb-6">
          <div className="flex flex-wrap gap-2 mb-3">
            <span className="px-2.5 py-1 rounded-full text-xs font-medium bg-green-100 text-green-700 flex items-center gap-1">
              <Scale className="w-3 h-3" />
              Jurisprudence
            </span>
            <span className="px-2.5 py-1 rounded-full text-xs font-mono bg-gray-100 text-gray-600">
              {c.gr_no}
            </span>
            {c.per_curiam && (
              <span className="px-2.5 py-1 rounded-full text-xs bg-purple-100 text-purple-700">
                Per Curiam
              </span>
            )}
          </div>

          <h1 className="text-xl font-bold text-gray-900 leading-snug mb-4">{c.title}</h1>

          {/* 메타 */}
          <div className="flex flex-wrap gap-4 text-xs text-gray-500">
            {c.date_promulgated && (
              <span className="flex items-center gap-1">
                <Calendar className="w-3.5 h-3.5" />
                {formatDate(c.date_promulgated)}
              </span>
            )}
            {c.ponente && (
              <span className="flex items-center gap-1">
                <User className="w-3.5 h-3.5" />
                {c.ponente}
              </span>
            )}
            {c.court_division && (
              <span className="flex items-center gap-1">
                <Scale className="w-3.5 h-3.5" />
                {c.court_division}
              </span>
            )}
          </div>

          {/* 인용 법령 — 링크 연결 */}
          {citedLaws.length > 0 && (
            <div className="mt-4 pt-4 border-t border-gray-100">
              <p className="text-xs text-gray-500 mb-1.5 font-medium">Cited Laws</p>
              <div className="flex flex-wrap gap-1.5">
                {citedLaws.map((raNum) => {
                  const lawData = citedLawMap.get(raNum.trim())
                  return lawData ? (
                    <Link
                      key={lawData.id}
                      href={`/law/${lawData.id}`}
                      className="px-2 py-0.5 rounded text-xs bg-blue-100 text-blue-700 font-mono hover:bg-blue-200 transition-colors"
                      title={lawData.title}
                    >
                      RA {raNum}
                    </Link>
                  ) : (
                    <span key={raNum} className="px-2 py-0.5 rounded text-xs bg-blue-50 text-blue-600 font-mono">
                      RA {raNum}
                    </span>
                  )
                })}
              </div>
            </div>
          )}

          {/* 원문 링크 + Compare 버튼 */}
          <div className="mt-4 pt-4 border-t border-gray-100 flex items-center justify-between">
            <a
              href={c.source_url}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 text-sm text-blue-600 hover:text-blue-700 transition-colors"
            >
              <ExternalLink className="w-4 h-4" />
              View Original Source
            </a>
            {compare_a ? (
              <Link
                href={`/compare?a=${compare_a}&type_a=${compare_type ?? 'law'}&b=${id}&type_b=jurisprudence`}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-white bg-blue-600 hover:bg-blue-700 rounded-lg px-3 py-1.5 transition-all"
              >
                <GitCompare className="w-3.5 h-3.5" />
                Select as Document B
              </Link>
            ) : (
              <Link
                href={`/compare?a=${id}&type_a=jurisprudence`}
                className="inline-flex items-center gap-1.5 text-xs text-gray-500 hover:text-blue-600 border border-gray-200 hover:border-blue-300 rounded-lg px-3 py-1.5 transition-all"
              >
                <GitCompare className="w-3.5 h-3.5" />
                Compare
              </Link>
            )}
          </div>
          {/* SNS 공유 */}
          <div className="mt-3">
            <ShareButtons url={pageUrl} title={c.gr_no} />
          </div>
        </div>

        {/* TL;DR 판결 요약 카드 */}
        {tldr && (
          <div className="bg-green-50 border border-green-200 rounded-xl px-5 py-4 mb-6 flex items-start gap-3">
            <Lightbulb className="w-4 h-4 text-green-600 shrink-0 mt-0.5" />
            <div>
              <p className="text-xs font-semibold text-green-700 mb-1 uppercase tracking-wide">TL;DR — Ruling</p>
              <p className="text-sm text-green-900 leading-relaxed">{tldr}</p>
            </div>
          </div>
        )}

        {/* 광고 */}
        <AdUnit
          slot={process.env.NEXT_PUBLIC_ADSENSE_SLOT_DETAIL ?? ''}
          format="auto"
          className="mb-6 rounded-xl border border-gray-100 bg-white px-2 py-1 min-h-[90px]"
        />

        {/* 본문 */}
        <div className="bg-white rounded-xl border border-gray-200 p-6 mb-6">
          <h2 className="text-base font-semibold text-gray-800 mb-5 flex items-center gap-2">
            <FileText className="w-4 h-4 text-green-500" />
            Decision
          </h2>

          {hasStructured ? (
            <>
              <Section label="Facts"           content={cleanLegalText(c.facts)} />
              <Section label="Issues"          content={cleanLegalText(c.issues)} />
              <Section label="Ruling"          content={cleanLegalText(c.ruling)} />
              <Section label="Ratio Decidendi" content={cleanLegalText(c.ratio)} />
            </>
          ) : c.markdown_content ? (
            <div className="text-sm text-gray-800 leading-relaxed whitespace-pre-wrap font-mono bg-gray-50 rounded-lg p-4 max-h-[70vh] overflow-y-auto">
              {redactLegalText(cleanLegalText(c.markdown_content).slice(0, 4000))}
              {c.markdown_content.length > 4000 && ' … Additional text is available at the original source.'}
            </div>
          ) : (
            <p className="text-sm text-gray-400 text-center py-8">
              Full text not yet available. Visit the original source.
            </p>
          )}
        </div>

        {/* 관련 법령 */}
        {relatedLaws.length > 0 && (
          <div className="mb-6">
            <h2 className="text-sm font-semibold text-gray-500 uppercase tracking-wide mb-3">Related Laws</h2>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {relatedLaws.map(law => (
                <RelatedCard
                  key={law.id}
                  href={`/law/${law.id}`}
                  label={law.category.replace(/_/g, ' ')}
                  labelColor="bg-blue-100 text-blue-700"
                  title={law.title}
                  meta={law.republic_act_no ?? (law.date_enacted ? law.date_enacted.slice(0, 4) : undefined) ?? undefined}
                />
              ))}
            </div>
          </div>
        )}

        {/* 관련 판례 */}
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
