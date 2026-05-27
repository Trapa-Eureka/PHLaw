import { notFound, redirect } from 'next/navigation'
import Link from 'next/link'
import { ArrowLeft, ScrollText, AlertTriangle, CheckCircle, XCircle, ShieldAlert } from 'lucide-react'
import { createClient, createServiceClient } from '@/lib/supabase/server'
import type { ReviewResult, RiskItem } from '@/app/api/contract-review/route'

// ─── Config ───────────────────────────────────────────────────────────────────

const OVERALL_CONFIG = {
  high:   { label: 'High Risk',   text: 'text-red-700',   bg: 'bg-red-50',   border: 'border-red-200',   icon: XCircle },
  medium: { label: 'Medium Risk', text: 'text-amber-700', bg: 'bg-amber-50', border: 'border-amber-200', icon: AlertTriangle },
  low:    { label: 'Low Risk',    text: 'text-green-700', bg: 'bg-green-50', border: 'border-green-200', icon: CheckCircle },
}

const SEVERITY_CONFIG = {
  high:   { label: 'High',   color: 'bg-red-100 text-red-700 border-red-200',     dot: 'bg-red-500' },
  medium: { label: 'Medium', color: 'bg-amber-100 text-amber-700 border-amber-200', dot: 'bg-amber-500' },
  low:    { label: 'Low',    color: 'bg-gray-100 text-gray-600 border-gray-200',   dot: 'bg-gray-400' },
}

function RiskCard({ item, index }: { item: RiskItem; index: number }) {
  const cfg = SEVERITY_CONFIG[item.severity] ?? SEVERITY_CONFIG.low
  return (
    <div className="bg-white rounded-xl border border-gray-200 p-5">
      <div className="flex items-center gap-2 mb-3">
        <span className="text-xs font-semibold text-gray-400">Issue #{index + 1}</span>
        <span className={`inline-flex items-center gap-1 text-xs font-medium px-2 py-0.5 rounded border ${cfg.color}`}>
          <span className={`w-1.5 h-1.5 rounded-full ${cfg.dot}`} />
          {cfg.label} Risk
        </span>
      </div>
      {item.clause && (
        <blockquote className="border-l-2 border-gray-300 pl-3 mb-3 text-xs text-gray-500 italic leading-relaxed line-clamp-3">
          &ldquo;{item.clause}&rdquo;
        </blockquote>
      )}
      <div className="space-y-2">
        <div>
          <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-0.5">Issue</p>
          <p className="text-sm text-gray-700 leading-relaxed">{item.issue}</p>
        </div>
        <div>
          <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-0.5">Recommendation</p>
          <p className="text-sm text-gray-600 leading-relaxed">{item.recommendation}</p>
        </div>
      </div>
    </div>
  )
}

function formatDate(d: string) {
  return new Date(d).toLocaleDateString('en-PH', {
    year: 'numeric', month: 'short', day: 'numeric',
    hour: '2-digit', minute: '2-digit',
  })
}

// ─── Page ─────────────────────────────────────────────────────────────────────

type Row = {
  id:         string
  user_id:    string
  filename:   string
  result:     ReviewResult
  created_at: string
}

export default async function ContractReviewHistoryPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { id } = await params

  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect(`/login?next=/contract-review/history/${id}`)

  const service = createServiceClient()
  const { data: row } = await service
    .from('contract_review_history')
    .select('id, user_id, filename, result, created_at')
    .eq('id', id)
    .single() as { data: Row | null }

  if (!row || row.user_id !== user.id) notFound()

  const result  = row.result
  const cfg     = OVERALL_CONFIG[result.overallRisk] ?? OVERALL_CONFIG.low
  const { icon: StatusIcon } = cfg

  const highCount   = result.riskItems.filter(r => r.severity === 'high').length
  const mediumCount = result.riskItems.filter(r => r.severity === 'medium').length
  const lowCount    = result.riskItems.filter(r => r.severity === 'low').length

  return (
    <div className="min-h-screen bg-gray-50">
      <header className="fixed top-0 left-0 right-0 z-50 bg-white border-b border-gray-200 px-4 py-4">
        <div className="max-w-2xl mx-auto">
          <Link href="/" className="hover:opacity-75 transition-opacity">
            <h1 className="text-xl font-bold text-gray-900 leading-tight">PH-Law</h1>
            <p className="text-xs text-gray-500">Philippine Laws, Cases & Issuances</p>
          </Link>
        </div>
      </header>

      <div className="max-w-2xl mx-auto px-4 pt-28 pb-16">
        <Link
          href="/account"
          className="inline-flex items-center gap-1.5 text-sm text-gray-500 hover:text-blue-600 mb-6 transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to My Account
        </Link>

        {/* 헤더 */}
        <div className="flex items-center gap-2 mb-5">
          <ScrollText className="w-5 h-5 text-purple-600" />
          <div>
            <h2 className="text-lg font-bold text-gray-900">Contract Review</h2>
            <p className="text-xs text-gray-400">{formatDate(row.created_at)}</p>
          </div>
        </div>

        {/* 파일명 */}
        <div className="bg-white border border-gray-200 rounded-xl px-4 py-3 mb-4 flex items-center gap-2">
          <ScrollText className="w-4 h-4 text-gray-400 shrink-0" />
          <span className="text-sm text-gray-700 font-medium truncate">{row.filename}</span>
        </div>

        <div className="space-y-4">
          {/* Overall risk */}
          <div className={`rounded-xl p-5 ${cfg.bg} border ${cfg.border}`}>
            <div className="flex items-center gap-3 mb-3">
              <div className={`${cfg.bg} border ${cfg.border} rounded-lg px-3 py-1.5 flex items-center gap-2`}>
                <StatusIcon className={`w-4 h-4 ${cfg.text}`} />
                <span className={`text-sm font-bold ${cfg.text}`}>{cfg.label}</span>
              </div>
              <div className="flex items-center gap-2 text-xs text-gray-500 ml-auto">
                {highCount > 0 && <span className="text-red-600 font-medium">{highCount} high</span>}
                {mediumCount > 0 && <span className="text-amber-600 font-medium">{mediumCount} medium</span>}
                {lowCount > 0 && <span className="text-gray-400">{lowCount} low</span>}
              </div>
            </div>
            <p className="text-sm text-gray-700 leading-relaxed">{result.summary}</p>
          </div>

          {/* Risk items */}
          {result.riskItems.length > 0 && (
            <div>
              <h2 className="text-sm font-semibold text-gray-700 mb-2 flex items-center gap-1.5">
                <ShieldAlert className="w-4 h-4 text-red-500" />
                Risk Items ({result.riskItems.length})
              </h2>
              <div className="space-y-3">
                {result.riskItems.map((item, i) => (
                  <RiskCard key={`${item.clause?.slice(0, 30) ?? i}-${item.severity}`} item={item} index={i} />
                ))}
              </div>
            </div>
          )}

          {/* CTA */}
          <Link
            href="/contract-review"
            className="w-full flex items-center justify-center gap-2 py-3 rounded-xl border border-gray-200 bg-white text-sm text-gray-600 hover:border-purple-300 hover:text-purple-700 transition-colors"
          >
            <ScrollText className="w-4 h-4" />
            Review another contract
          </Link>
        </div>
      </div>
    </div>
  )
}
