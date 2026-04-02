'use client'

import { useState } from 'react'
import { Sparkles, Loader2, ChevronDown } from 'lucide-react'

interface SummarizeButtonProps {
  id: string
  type: 'law' | 'jurisprudence'
  initialSummary?: string | null
}

export default function SummarizeButton({ id, type, initialSummary }: SummarizeButtonProps) {
  const [summary, setSummary]   = useState<string | null>(initialSummary ?? null)
  const [open, setOpen]         = useState(!!initialSummary)
  const [loading, setLoading]   = useState(false)
  const [error, setError]       = useState<string | null>(null)

  const handleClick = async () => {
    // 이미 요약 있으면 토글만
    if (summary) {
      setOpen((v) => !v)
      return
    }
    setLoading(true)
    setError(null)
    try {
      const res  = await fetch(`/api/summarize?type=${type}&id=${id}`)
      const json = await res.json()
      if (!res.ok) throw new Error(json.error ?? 'Failed')
      setSummary(json.summary)
      setOpen(true)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to generate summary')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="mt-4 pt-4 border-t border-gray-100">
      <button
        onClick={handleClick}
        disabled={loading}
        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm font-medium bg-yellow-50 text-yellow-700 border border-yellow-200 hover:bg-yellow-100 transition-colors disabled:opacity-60"
      >
        {loading ? (
          <Loader2 className="w-3.5 h-3.5 animate-spin" />
        ) : (
          <Sparkles className="w-3.5 h-3.5" />
        )}
        {loading ? 'Summarizing…' : summary ? 'AI Summary' : 'Summarize with AI'}
        {summary && !loading && (
          <ChevronDown className={`w-3.5 h-3.5 transition-transform duration-200 ${open ? 'rotate-180' : ''}`} />
        )}
      </button>

      {error && (
        <p className="mt-2 text-xs text-red-500">{error}</p>
      )}

      {open && summary && (
        <div className="mt-3 p-3 rounded-lg bg-yellow-50 border border-yellow-100">
          <p className="text-xs text-yellow-800 leading-relaxed">{summary}</p>
        </div>
      )}
    </div>
  )
}
