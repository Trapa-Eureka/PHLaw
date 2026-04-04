import { notFound } from 'next/navigation'
import Link from 'next/link'
import { ExternalLink, ArrowLeft, FileText, Calendar, MapPin } from 'lucide-react'
import { createServiceClient } from '@/lib/supabase/server'
import { cleanLegalText } from '@/lib/cleanText'
import type { LguOrdinance } from '@/lib/supabase/types'
import ShareButtons from '@/components/ShareButtons'

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const supabase = createServiceClient()
  const { data } = await supabase.from('lgu_ordinances').select('title, lgu_name').eq('id', id).single()
  const baseUrl = (process.env.NEXT_PUBLIC_BASE_URL ?? 'https://ph-law.vercel.app').replace(/\/$/, '')
  const title   = data?.title ?? 'Ordinance Detail — PH-Law'
  const desc    = data?.lgu_name
    ? `${data.lgu_name} ordinance — Free legal research on PH-Law.`
    : 'LGU Ordinance — Free legal research on PH-Law.'
  return {
    title,
    openGraph: {
      title:       `${title} — PH-Law`,
      description: desc,
      url:         `${baseUrl}/ordinance/${id}`,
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

function formatDate(d: string | null) {
  if (!d) return null
  return new Date(d).toLocaleDateString('en-PH', { year: 'numeric', month: 'long', day: 'numeric' })
}

const LGU_TYPE_LABEL: Record<string, string> = {
  city:         'City',
  municipality: 'Municipality',
  province:     'Province',
  barangay:     'Barangay',
}

export default async function OrdinanceDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const supabase = createServiceClient()

  const { data, error } = await supabase
    .from('lgu_ordinances')
    .select('*')
    .eq('id', id)
    .single()

  if (error || !data) notFound()

  const o = data as LguOrdinance
  const baseUrl = (process.env.NEXT_PUBLIC_BASE_URL ?? 'https://ph-law.vercel.app').replace(/\/$/, '')
  const pageUrl = `${baseUrl}/ordinance/${id}`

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
            <span className="px-2.5 py-1 rounded-full text-xs font-medium bg-purple-100 text-purple-700 flex items-center gap-1">
              <MapPin className="w-3 h-3" />
              {LGU_TYPE_LABEL[o.lgu_type] ?? o.lgu_type} Ordinance
            </span>
            {o.ordinance_no && (
              <span className="px-2.5 py-1 rounded-full text-xs font-mono bg-gray-100 text-gray-600">
                {o.ordinance_no}
              </span>
            )}
            {o.document_format && (
              <span className="px-2.5 py-1 rounded-full text-xs font-mono bg-gray-100 text-gray-600 uppercase">
                {o.document_format}
              </span>
            )}
          </div>

          <h1 className="text-xl font-bold text-gray-900 leading-snug mb-4">{o.title}</h1>

          {/* 지역 정보 */}
          <div className="flex flex-wrap gap-4 text-xs text-gray-500 mb-4">
            <span className="flex items-center gap-1">
              <MapPin className="w-3.5 h-3.5" />
              {[o.lgu_name, o.province, o.region].filter(Boolean).join(' · ')}
            </span>
            {o.date_enacted && (
              <span className="flex items-center gap-1">
                <Calendar className="w-3.5 h-3.5" />
                Enacted: {formatDate(o.date_enacted)}
              </span>
            )}
            {o.date_effective && (
              <span className="flex items-center gap-1">
                <Calendar className="w-3.5 h-3.5" />
                Effective: {formatDate(o.date_effective)}
              </span>
            )}
          </div>

          {/* 원문 링크 + 공유 */}
          <div className="pt-4 border-t border-gray-100 flex items-center justify-between">
            <a
              href={o.source_url}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 text-sm text-blue-600 hover:text-blue-700 transition-colors"
            >
              <ExternalLink className="w-4 h-4" />
              View Original Source
            </a>
          </div>
          <div className="mt-3">
            <ShareButtons url={pageUrl} title={o.title} />
          </div>
        </div>

        {/* 본문 */}
        <div className="bg-white rounded-xl border border-gray-200 p-6">
          <h2 className="text-base font-semibold text-gray-800 mb-5 flex items-center gap-2">
            <FileText className="w-4 h-4 text-purple-500" />
            Full Text
          </h2>

          {o.markdown_content ? (
            <div className="text-sm text-gray-800 leading-relaxed whitespace-pre-wrap font-mono bg-gray-50 rounded-lg p-4 max-h-[70vh] overflow-y-auto">
              {cleanLegalText(o.markdown_content)}
            </div>
          ) : (
            <div className="text-center py-10">
              <p className="text-sm text-gray-400 mb-3">Full text not yet available.</p>
              <a
                href={o.source_url}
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
