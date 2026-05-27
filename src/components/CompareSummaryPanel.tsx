'use client'

import { useState, useEffect, useRef } from 'react'
import { Sparkles, ChevronDown, ChevronUp } from 'lucide-react'
import AiFeedback from '@/components/AiFeedback'

interface DocInfo {
  title: string
  refNo: string | null
  type: string
  body: string | null
}

interface SummaryResult {
  summary: string
  differences: string[]
  similarities: string[]
  recommendation: string
}

export default function CompareSummaryPanel({
  docA,
  docB,
}: {
  docA: DocInfo
  docB: DocInfo
}) {
  const [result, setResult]   = useState<SummaryResult | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError]     = useState('')
  const [open, setOpen]       = useState(false)
  const [fetched, setFetched] = useState(false)
  // M20: 버튼 트리거 fetch — 언마운트 시 진행 중 요청 취소
  const abortRef = useRef<AbortController | null>(null)
  useEffect(() => { return () => { abortRef.current?.abort() } }, [])

  async function fetchSummary() {
    if (fetched) { setOpen(v => !v); return }
    abortRef.current?.abort()
    const controller = new AbortController()
    abortRef.current = controller
    setLoading(true)
    setOpen(true)
    setError('')
    try {
      const res = await fetch('/api/compare/summary', {
        method:  'POST',
        headers: { 'Content-Type': 'application/json' },
        body:    JSON.stringify({ docA, docB }),
        signal:  controller.signal,
      })
      const json = await res.json()
      if (!res.ok) {
        setError(json.error ?? 'Failed to generate comparison.')
      } else {
        setResult(json)
        setFetched(true)
      }
    } catch (e) {
      if ((e as Error).name !== 'AbortError') setError('Network error. Please try again.')
    } finally {
      if (!controller.signal.aborted) setLoading(false)
    }
  }

  return (
    <div className="bg-white border border-purple-200 rounded-xl mb-6 overflow-hidden">
      {/* 헤더 버튼 */}
      <button
        onClick={fetchSummary}
        disabled={loading}
        className="w-full flex items-center justify-between gap-3 px-5 py-4 hover:bg-purple-50 transition-colors"
      >
        <div className="flex items-center gap-2.5">
          <Sparkles className="w-4 h-4 text-purple-600 shrink-0" />
          <div className="text-left">
            <p className="text-sm font-semibold text-gray-900">AI Comparison Summary</p>
            <p className="text-xs text-gray-500">
              {fetched ? 'Key differences and similarities explained by AI' : 'Click to generate an AI-powered comparison of these two documents'}
            </p>
          </div>
        </div>
        <div className="shrink-0 flex items-center gap-2">
          {loading && (
            <div className="w-4 h-4 border-2 border-purple-400 border-t-transparent rounded-full animate-spin" />
          )}
          {!loading && (open
            ? <ChevronUp className="w-4 h-4 text-gray-400" />
            : <ChevronDown className="w-4 h-4 text-gray-400" />
          )}
        </div>
      </button>

      {/* 결과 패널 */}
      {open && (
        <div className="border-t border-purple-100 px-5 py-4">
          {loading && (
            <div className="flex items-center gap-2 text-sm text-gray-400 py-2">
              <div className="w-4 h-4 border-2 border-purple-400 border-t-transparent rounded-full animate-spin" />
              Analyzing both documents…
            </div>
          )}

          {error && (
            <p className="text-sm text-red-600 bg-red-50 rounded-lg px-3 py-2">{error}</p>
          )}

          {result && !loading && (
            <div className="space-y-4">
              {/* 한 줄 요약 */}
              <p className="text-sm text-gray-700 leading-relaxed italic border-l-2 border-purple-300 pl-3">
                {result.summary}
              </p>

              {/* 차이점 */}
              {result.differences?.length > 0 && (
                <div>
                  <h4 className="text-xs font-bold text-gray-500 uppercase tracking-wide mb-2">Key Differences</h4>
                  <ul className="space-y-1.5">
                    {result.differences.map((d, i) => (
                      <li key={`diff-${i}-${d.slice(0, 20)}`} className="flex items-start gap-2 text-sm text-gray-700">
                        <span className="mt-0.5 w-4 h-4 rounded-full bg-red-100 text-red-600 text-xs font-bold flex items-center justify-center shrink-0">{i + 1}</span>
                        {d}
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {/* 공통점 */}
              {result.similarities?.length > 0 && (
                <div>
                  <h4 className="text-xs font-bold text-gray-500 uppercase tracking-wide mb-2">Similarities</h4>
                  <ul className="space-y-1.5">
                    {result.similarities.map((s, i) => (
                      <li key={`sim-${i}-${s.slice(0, 20)}`} className="flex items-start gap-2 text-sm text-gray-700">
                        <span className="mt-1 w-1.5 h-1.5 rounded-full bg-green-400 shrink-0" />
                        {s}
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {/* 권장 */}
              {result.recommendation && (
                <div className="bg-purple-50 rounded-lg px-3 py-2.5">
                  <p className="text-xs font-semibold text-purple-700 mb-1">Recommendation</p>
                  <p className="text-sm text-purple-900 leading-relaxed">{result.recommendation}</p>
                </div>
              )}

              <AiFeedback feature="compare" />

              <p className="text-xs text-gray-400">
                Generated by Claude AI based on available document text. For authoritative interpretation, consult a licensed Philippine attorney.
              </p>
            </div>
          )}
        </div>
      )}
    </div>
  )
}
