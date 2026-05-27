'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { GitCompare } from 'lucide-react'

interface RelatedPair {
  doc_a_ref: string | null
  doc_a_title: string
  doc_a_type: string
  doc_b_ref: string | null
  doc_b_title: string
  doc_b_type: string
}

export default function RelatedComparisons({
  currentRefA,
  currentRefB,
}: {
  currentRefA: string | null
  currentRefB: string | null
}) {
  const [pairs, setPairs] = useState<RelatedPair[]>([])

  useEffect(() => {
    if (!currentRefA && !currentRefB) return

    // M19: AbortController — 언마운트 후 setPairs 호출 방지
    const controller = new AbortController()
    const params = new URLSearchParams()
    if (currentRefA) params.set('ref', currentRefA)
    else if (currentRefB) params.set('ref', currentRefB)

    fetch(`/api/compare/related?${params}`, { signal: controller.signal })
      .then(r => r.ok ? r.json() : null)
      .then(data => {
        if (data?.pairs) setPairs(data.pairs)
      })
      .catch((e) => { if (e.name !== 'AbortError') console.error('[RelatedComparisons]', e) })

    return () => controller.abort()
  }, [currentRefA, currentRefB])

  if (pairs.length === 0) return null

  return (
    <div className="mt-8 bg-white rounded-xl border border-gray-200 p-5">
      <h3 className="text-sm font-semibold text-gray-700 mb-3 flex items-center gap-2">
        <GitCompare className="w-4 h-4 text-purple-500" />
        Others Also Compared
      </h3>
      <div className="space-y-2">
        {pairs.map((p) => {
          const href = `/compare?a=${encodeURIComponent(p.doc_a_ref ?? p.doc_a_title)}&type_a=${p.doc_a_type}&b=${encodeURIComponent(p.doc_b_ref ?? p.doc_b_title)}&type_b=${p.doc_b_type}`
          return (
            <Link
              key={`${p.doc_a_ref ?? p.doc_a_title}||${p.doc_b_ref ?? p.doc_b_title}`}
              href={href}
              className="flex items-center gap-3 text-sm bg-gray-50 hover:bg-purple-50 rounded-lg px-3 py-2 transition-colors"
            >
              <span className="text-gray-700 flex-1 truncate">{p.doc_a_ref ?? p.doc_a_title}</span>
              <span className="text-xs text-gray-400 shrink-0">vs</span>
              <span className="text-gray-700 flex-1 truncate">{p.doc_b_ref ?? p.doc_b_title}</span>
            </Link>
          )
        })}
      </div>
    </div>
  )
}
