'use client'

import { useState } from 'react'
import Link from 'next/link'
import { ExternalLink, Scale, FileText, Building2, MapPin, ChevronDown } from 'lucide-react'
import type { SearchResult } from '@/lib/supabase/types'

const TYPE_CONFIG = {
  law:            { icon: Scale,     label: 'Law',      color: 'bg-blue-100 text-blue-700'   },
  jurisprudence:  { icon: FileText,  label: 'Case',     color: 'bg-green-100 text-green-700' },
  admin_issuance: { icon: Building2, label: 'Issuance', color: 'bg-orange-100 text-orange-700' },
  lgu_ordinance:  { icon: MapPin,    label: 'Ordinance',color: 'bg-purple-100 text-purple-700' },
}

interface SearchResultCardProps {
  result: SearchResult
  compareChecked?: boolean
  onCompareToggle?: () => void
  compareA?: string
  compareAType?: string
}

function detailHref(result: SearchResult, compareA?: string, compareAType?: string): string | null {
  let base: string | null = null
  if (result.type === 'law')            base = `/law/${result.id}`
  else if (result.type === 'jurisprudence')  base = `/case/${result.id}`
  else if (result.type === 'lgu_ordinance')  base = `/ordinance/${result.id}`
  else if (result.type === 'admin_issuance') base = `/issuance/${result.id}`
  if (!base) return null
  if (compareA) return `${base}?compare_a=${compareA}&compare_type=${compareAType ?? 'law'}`
  return base
}

export default function SearchResultCard({ result, compareChecked, onCompareToggle, compareA, compareAType }: SearchResultCardProps) {
  const [open, setOpen]   = useState(false)
  const config            = TYPE_CONFIG[result.type]
  const Icon              = config.icon
  const hasSnippet        = !!result.snippet
  const href              = detailHref(result, compareA, compareAType)
  const showCompare       = onCompareToggle !== undefined && !compareA

  return (
    <div className={`border rounded-lg bg-white hover:border-blue-300 transition-colors ${compareChecked ? 'border-blue-400 ring-1 ring-blue-300' : 'border-gray-200'}`}>
      <div
        className={`flex items-start justify-between gap-3 px-4 py-3 ${hasSnippet ? 'cursor-pointer select-none' : ''}`}
        role={hasSnippet ? 'button' : undefined}
        tabIndex={hasSnippet ? 0 : undefined}
        aria-expanded={hasSnippet ? open : undefined}
        onClick={() => hasSnippet && setOpen((v) => !v)}
        onKeyDown={(e) => { if (hasSnippet && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); setOpen((v) => !v) } }}
      >
        {/* Compare 체크박스 */}
        {showCompare && (
          <div className="shrink-0 mt-0.5" onClick={(e) => { e.stopPropagation(); onCompareToggle() }}>
            <input
              type="checkbox"
              checked={!!compareChecked}
              onChange={onCompareToggle}
              onClick={(e) => e.stopPropagation()}
              className="w-3.5 h-3.5 rounded border-gray-300 text-blue-600 cursor-pointer"
              title="Select for comparison"
            />
          </div>
        )}

        <div className="flex-1 min-w-0">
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
          {href ? (
            <Link
              href={href}
              onClick={(e) => e.stopPropagation()}
              className="text-sm font-semibold text-gray-900 hover:text-blue-600 leading-snug transition-colors"
            >
              {result.title}
            </Link>
          ) : (
            <h3 className="text-sm font-semibold text-gray-900 leading-snug">
              {result.title}
            </h3>
          )}
        </div>

        <div className="flex items-center gap-1 shrink-0 mt-0.5">
          {hasSnippet && (
            <ChevronDown
              className={`w-4 h-4 text-gray-400 transition-transform duration-200 ${open ? 'rotate-180' : ''}`}
            />
          )}
          {result.source_url && (
            <a
              href={result.source_url}
              target="_blank"
              rel="noopener noreferrer"
              onClick={(e) => e.stopPropagation()}
              className="text-gray-400 hover:text-blue-600 transition-colors p-0.5"
              title="View source"
            >
              <ExternalLink className="w-4 h-4" />
            </a>
          )}
        </div>
      </div>

      {open && result.snippet && (
        <div className="px-4 pb-3 border-t border-gray-100">
          <p className="text-xs text-gray-600 leading-relaxed pt-2.5">{result.snippet}</p>
        </div>
      )}
    </div>
  )
}
