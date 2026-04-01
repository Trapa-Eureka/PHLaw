import { notFound } from 'next/navigation'
import Link from 'next/link'
import { ExternalLink, ArrowLeft, FileText, Calendar, Globe } from 'lucide-react'
import { createServiceClient } from '@/lib/supabase/server'
import { cleanLegalText } from '@/lib/cleanText'
import type { Law, LawChunk } from '@/lib/supabase/types'

// ─── 메타데이터 ────────────────────────────────────────
export async function generateMetadata({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const supabase = createServiceClient()
  const { data } = await supabase.from('laws').select('title').eq('id', id).single()
  return { title: data?.title ?? 'Law Detail — PH-Law' }
}

// ─── 헬퍼 ─────────────────────────────────────────────

const CATEGORY_LABEL: Record<string, string> = {
  constitution:       'Constitution',
  republic_act:       'Republic Act',
  executive_order:    'Executive Order',
  administrative_order: 'Administrative Order',
  presidential_decree: 'Presidential Decree',
  commonwealth_act:   'Commonwealth Act',
  batas_pambansa:     'Batas Pambansa',
  other:              'Other',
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

// ─── 청크 렌더러 ───────────────────────────────────────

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

// ─── 본문 폴백 렌더러 ──────────────────────────────────

function PlainContent({ text }: { text: string }) {
  return (
    <div className="text-sm text-gray-800 leading-relaxed whitespace-pre-wrap font-mono bg-gray-50 rounded-lg p-4 max-h-[70vh] overflow-y-auto">
      {cleanLegalText(text)}
    </div>
  )
}

// ─── 페이지 ───────────────────────────────────────────

export default async function LawDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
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

          {/* 원문 링크 */}
          <div className="mt-4 pt-4 border-t border-gray-100">
            <a
              href={l.source_url}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 text-sm text-blue-600 hover:text-blue-700 transition-colors"
            >
              <ExternalLink className="w-4 h-4" />
              View Original Source
            </a>
          </div>
        </div>

        {/* 본문 */}
        <div className="bg-white rounded-xl border border-gray-200 p-6">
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

      </div>
    </div>
  )
}
