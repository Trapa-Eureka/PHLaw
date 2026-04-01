'use client'

import { useEffect, useState } from 'react'
import { ExternalLink, Sparkles, RefreshCw } from 'lucide-react'

interface LawUpdate {
  id: string
  record_type: string
  update_type: 'new' | 'updated'
  title: string
  ref_no: string | null
  source_url: string | null
  change_summary: string | null
  detected_at: string
}

const TYPE_LABEL: Record<string, string> = {
  law: 'Law',
  jurisprudence: 'Case',
  admin_issuance: 'Issuance',
}

export default function UpdatesFeed() {
  const [updates, setUpdates] = useState<LawUpdate[]>([])
  const [loading, setLoading] = useState(true)
  const [filter, setFilter] = useState<'all' | 'new' | 'updated'>('all')

  const fetchUpdates = async (type: typeof filter) => {
    setLoading(true)
    try {
      const params = new URLSearchParams({ limit: '15' })
      if (type !== 'all') params.set('type', type)
      const res = await fetch(`/api/updates?${params}`)
      const json = await res.json()
      setUpdates(json.updates ?? [])
    } catch (e) {
      console.error(e)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { fetchUpdates(filter) }, [filter])

  const formatDate = (iso: string) =>
    new Date(iso).toLocaleDateString('en-PH', { year: 'numeric', month: 'short', day: 'numeric' })

  return (
    <div className="w-full">
      {/* 헤더 */}
      <div className="flex items-center justify-between mb-3">
        <h2 className="text-sm font-semibold text-gray-700 flex items-center gap-1.5">
          <Sparkles className="w-4 h-4 text-yellow-500" />
          Recent Updates
        </h2>
        <div className="flex gap-1">
          {(['all', 'new', 'updated'] as const).map((t) => (
            <button
              key={t}
              onClick={() => setFilter(t)}
              className={`px-2 py-0.5 rounded text-xs font-medium transition-colors ${
                filter === t
                  ? 'bg-blue-600 text-white'
                  : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
              }`}
            >
              {t === 'all' ? 'All' : t === 'new' ? '🆕 New' : '✏️ Updated'}
            </button>
          ))}
        </div>
      </div>

      {/* 목록 */}
      {loading ? (
        <div className="flex justify-center py-6">
          <div className="w-5 h-5 border-2 border-blue-500 border-t-transparent rounded-full animate-spin" />
        </div>
      ) : updates.length === 0 ? (
        <p className="text-xs text-gray-400 text-center py-6">
          No updates yet. Run the crawler to populate data.
        </p>
      ) : (
        <div className="flex flex-col gap-2">
          {updates.map((u) => (
            <div key={u.id} className="flex items-start gap-2 p-2.5 rounded-lg border border-gray-100 bg-white hover:border-blue-200 transition-colors">
              {/* 뱃지 */}
              <span className={`shrink-0 mt-0.5 px-1.5 py-0.5 rounded text-[10px] font-bold uppercase ${
                u.update_type === 'new'
                  ? 'bg-green-100 text-green-700'
                  : 'bg-orange-100 text-orange-700'
              }`}>
                {u.update_type}
              </span>

              <div className="flex-1 min-w-0">
                <p className="text-xs font-medium text-gray-800 leading-tight line-clamp-2">
                  {u.title}
                </p>
                <div className="flex items-center gap-2 mt-0.5">
                  {u.ref_no && (
                    <span className="text-[10px] text-gray-400 font-mono">{u.ref_no}</span>
                  )}
                  <span className="text-[10px] text-gray-300">
                    {TYPE_LABEL[u.record_type] ?? u.record_type}
                  </span>
                  <span className="text-[10px] text-gray-400">{formatDate(u.detected_at)}</span>
                </div>
                {u.change_summary && (
                  <p className="text-[10px] text-orange-600 mt-0.5">{u.change_summary}</p>
                )}
              </div>

              {u.source_url && (
                <a href={u.source_url} target="_blank" rel="noopener noreferrer"
                   className="shrink-0 text-gray-300 hover:text-blue-500 transition-colors mt-0.5">
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
