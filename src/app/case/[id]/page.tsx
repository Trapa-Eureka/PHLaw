import { notFound } from 'next/navigation'
import Link from 'next/link'
import { ExternalLink, ArrowLeft, FileText, Calendar, User, Scale } from 'lucide-react'
import { createServiceClient } from '@/lib/supabase/server'
import { cleanLegalText } from '@/lib/cleanText'
import type { Jurisprudence } from '@/lib/supabase/types'

// ─── 메타데이터 ────────────────────────────────────────
export async function generateMetadata({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const supabase = createServiceClient()
  const { data } = await supabase.from('jurisprudence').select('title').eq('id', id).single()
  return { title: data?.title ?? 'Case Detail — PH-Law' }
}

// ─── 헬퍼 ─────────────────────────────────────────────

function formatDate(d: string | null) {
  if (!d) return null
  return new Date(d).toLocaleDateString('en-PH', { year: 'numeric', month: 'long', day: 'numeric' })
}

// ─── 섹션 카드 ─────────────────────────────────────────

function Section({ label, content }: { label: string; content: string | null }) {
  if (!content) return null
  return (
    <div className="mb-6">
      <h3 className="text-xs font-bold uppercase tracking-widest text-blue-600 mb-3 pb-1 border-b border-blue-100">
        {label}
      </h3>
      <p className="text-sm text-gray-800 leading-relaxed whitespace-pre-wrap">{content}</p>
    </div>
  )
}

// ─── 페이지 ───────────────────────────────────────────

export default async function CaseDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const supabase = createServiceClient()

  const { data, error } = await supabase
    .from('jurisprudence')
    .select('*')
    .eq('id', id)
    .single()

  if (error || !data) notFound()

  const c = data as Jurisprudence
  const hasStructured = c.facts || c.issues || c.ruling || c.ratio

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

          {/* 인용 법령 */}
          {c.cited_laws && c.cited_laws.length > 0 && (
            <div className="mt-4 pt-4 border-t border-gray-100">
              <p className="text-xs text-gray-500 mb-1.5 font-medium">Cited Laws</p>
              <div className="flex flex-wrap gap-1.5">
                {c.cited_laws.map((law, i) => (
                  <span key={i} className="px-2 py-0.5 rounded text-xs bg-blue-50 text-blue-700 font-mono">
                    {law}
                  </span>
                ))}
              </div>
            </div>
          )}

          {/* 원문 링크 */}
          <div className="mt-4 pt-4 border-t border-gray-100">
            <a
              href={c.source_url}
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
              {cleanLegalText(c.markdown_content)}
            </div>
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
