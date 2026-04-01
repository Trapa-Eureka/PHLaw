'use client'

import { ExternalLink, Scale, FileText, Building2, MapPin } from 'lucide-react'
import type { SearchResult } from '@/lib/supabase/types'

const TYPE_CONFIG = {
  law: { icon: Scale, label: 'Law', color: 'bg-blue-100 text-blue-700' },
  jurisprudence: { icon: FileText, label: 'Case', color: 'bg-green-100 text-green-700' },
  admin_issuance: { icon: Building2, label: 'Issuance', color: 'bg-orange-100 text-orange-700' },
  lgu_ordinance: { icon: MapPin, label: 'Ordinance', color: 'bg-purple-100 text-purple-700' },
}

interface SearchResultCardProps {
  result: SearchResult
}

export default function SearchResultCard({ result }: SearchResultCardProps) {
  const config = TYPE_CONFIG[result.type]
  const Icon = config.icon

  return (
    <div className="border border-gray-200 rounded-lg p-4 hover:border-blue-300 hover:shadow-sm transition-all bg-white">
      <div className="flex items-start justify-between gap-3">
        <div className="flex-1 min-w-0">
          {/* 뱃지 + 참조번호 */}
          <div className="flex items-center gap-2 mb-1 flex-wrap">
            <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-xs font-medium ${config.color}`}>
              <Icon className="w-3 h-3" />
              {config.label}
            </span>
            {result.ref_no && (
              <span className="text-xs text-gray-500 font-mono">{result.ref_no}</span>
            )}
            {result.date && (
              <span className="text-xs text-gray-400">{result.date}</span>
            )}
          </div>

          {/* 제목 */}
          <h3 className="text-sm font-semibold text-gray-900 leading-snug mb-1 line-clamp-2">
            {result.title}
          </h3>

          {/* 스니펫 */}
          {result.snippet && (
            <p className="text-xs text-gray-600 leading-relaxed line-clamp-3">
              {result.snippet}
            </p>
          )}
        </div>

        {/* 외부 링크 */}
        <a
          href={result.source_url}
          target="_blank"
          rel="noopener noreferrer"
          className="shrink-0 text-gray-400 hover:text-blue-600 transition-colors mt-0.5"
          title="View source"
        >
          <ExternalLink className="w-4 h-4" />
        </a>
      </div>
    </div>
  )
}
