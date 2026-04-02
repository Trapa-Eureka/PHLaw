import { notFound } from 'next/navigation'
import Link from 'next/link'
import { ExternalLink, ArrowLeft, FileText, Calendar, Building2 } from 'lucide-react'
import { createServiceClient } from '@/lib/supabase/server'
import type { AdminIssuance } from '@/lib/supabase/types'

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const supabase = createServiceClient()
  const { data } = await supabase.from('admin_issuances').select('title').eq('id', id).single()
  return { title: data?.title ?? 'Issuance Detail — PH-Law' }
}

function formatDate(d: string | null) {
  if (!d) return null
  return new Date(d).toLocaleDateString('en-PH', { year: 'numeric', month: 'long', day: 'numeric' })
}

export default async function IssuanceDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const supabase = createServiceClient()

  const { data, error } = await supabase
    .from('admin_issuances')
    .select('*')
    .eq('id', id)
    .single()

  if (error || !data) notFound()

  const a = data as AdminIssuance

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
            <span className="px-2.5 py-1 rounded-full text-xs font-medium bg-orange-100 text-orange-700 flex items-center gap-1">
              <Building2 className="w-3 h-3" />
              {a.issuance_type}
            </span>
            {a.issuance_no && (
              <span className="px-2.5 py-1 rounded-full text-xs font-mono bg-gray-100 text-gray-600">
                {a.issuance_no}
              </span>
            )}
            {a.document_format && (
              <span className="px-2.5 py-1 rounded-full text-xs font-mono bg-gray-100 text-gray-600 uppercase">
                {a.document_format}
              </span>
            )}
          </div>

          <h1 className="text-xl font-bold text-gray-900 leading-snug mb-4">{a.title}</h1>

          {/* 발행 기관 & 날짜 */}
          <div className="flex flex-wrap gap-4 text-xs text-gray-500 mb-4">
            <span className="flex items-center gap-1">
              <Building2 className="w-3.5 h-3.5" />
              {a.issuing_agency}
            </span>
            {a.date_issued && (
              <span className="flex items-center gap-1">
                <Calendar className="w-3.5 h-3.5" />
                Issued: {formatDate(a.date_issued)}
              </span>
            )}
            {a.date_effective && (
              <span className="flex items-center gap-1">
                <Calendar className="w-3.5 h-3.5" />
                Effective: {formatDate(a.date_effective)}
              </span>
            )}
          </div>

          {/* 태그 */}
          {a.subject_tags && a.subject_tags.length > 0 && (
            <div className="flex flex-wrap gap-1.5 mb-4">
              {a.subject_tags.map((tag) => (
                <span key={tag} className="px-2 py-0.5 rounded text-xs bg-orange-50 text-orange-600 border border-orange-100">
                  {tag}
                </span>
              ))}
            </div>
          )}

          {/* 원문 링크 */}
          <div className="pt-4 border-t border-gray-100">
            <a
              href={a.source_url}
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
            <FileText className="w-4 h-4 text-orange-500" />
            Full Text
          </h2>

          {a.markdown_content ? (
            <div className="text-sm text-gray-800 leading-relaxed whitespace-pre-wrap">
              {a.markdown_content}
            </div>
          ) : (
            <div className="text-center py-10">
              <p className="text-sm text-gray-400 mb-3">Full text not yet available.</p>
              <a
                href={a.source_url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 text-sm text-blue-600 hover:text-blue-700"
              >
                <ExternalLink className="w-4 h-4" />
                Visit Original Source
              </a>
            </div>
          )}
        </div>

      </div>
    </div>
  )
}
