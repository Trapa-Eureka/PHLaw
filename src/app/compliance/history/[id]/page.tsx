import { notFound, redirect } from 'next/navigation'
import Link from 'next/link'
import {
  ArrowLeft, CheckCircle2, AlertTriangle, XCircle,
  ShieldCheck, Scale, Info, ChevronRight,
} from 'lucide-react'
import { createClient, createServiceClient } from '@/lib/supabase/server'
import type { ComplianceResult, ComplianceArea } from '@/app/api/compliance/route'

// ─── Config (mirrors compliance/page.tsx) ────────────────────────────────────

const STATUS_CONFIG = {
  compliant: {
    label: 'Compliant', Icon: CheckCircle2,
    text: 'text-green-700', bg: 'bg-green-100',
    cardBg: 'bg-green-50', cardBorder: 'border-green-200',
  },
  review: {
    label: 'Needs Review', Icon: AlertTriangle,
    text: 'text-amber-700', bg: 'bg-amber-100',
    cardBg: 'bg-amber-50', cardBorder: 'border-amber-200',
  },
  risk: {
    label: 'Risk Detected', Icon: XCircle,
    text: 'text-red-700', bg: 'bg-red-100',
    cardBg: 'bg-red-50', cardBorder: 'border-red-200',
  },
}

const AREA_CONFIG = {
  ok:      { Icon: CheckCircle2, color: 'text-green-600', bg: 'bg-green-50',  border: 'border-green-200', label: 'OK' },
  warning: { Icon: AlertTriangle, color: 'text-amber-600', bg: 'bg-amber-50', border: 'border-amber-200', label: 'Review' },
  issue:   { Icon: XCircle,      color: 'text-red-600',   bg: 'bg-red-50',   border: 'border-red-300',   label: 'Issue' },
}

function AreaCard({ area }: { area: ComplianceArea }) {
  const cfg = AREA_CONFIG[area.status as keyof typeof AREA_CONFIG] ?? AREA_CONFIG.warning
  const { Icon } = cfg
  return (
    <div className={`rounded-lg border ${cfg.border} ${cfg.bg} p-4`}>
      <div className="flex items-start gap-3">
        <Icon className={`w-4 h-4 mt-0.5 shrink-0 ${cfg.color}`} />
        <div className="min-w-0">
          <div className="flex items-center gap-2 mb-1 flex-wrap">
            <span className="text-sm font-semibold text-gray-800">{area.area}</span>
            <span className={`text-xs px-1.5 py-0.5 rounded font-medium ${cfg.color} ${cfg.bg} border ${cfg.border}`}>
              {cfg.label}
            </span>
          </div>
          <p className="text-sm text-gray-600 leading-relaxed">{area.details}</p>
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
  id: string
  entity_type: string
  sector: string
  ownership: string
  concern: string | null
  result: ComplianceResult
  created_at: string
  user_id: string
}

export default async function ComplianceHistoryPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { id } = await params

  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect(`/login?next=/compliance/history/${id}`)

  const service = createServiceClient()
  const { data: row } = await service
    .from('compliance_checks')
    .select('id, user_id, entity_type, sector, ownership, concern, result, created_at')
    .eq('id', id)
    .single() as { data: Row | null }

  if (!row || row.user_id !== user.id) notFound()

  const result = row.result
  const statusCfg = STATUS_CONFIG[result.status] ?? STATUS_CONFIG.review
  const { Icon: StatusIcon } = statusCfg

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

        {/* Header */}
        <div className="flex items-center gap-2 mb-5">
          <ShieldCheck className="w-5 h-5 text-emerald-600" />
          <div>
            <h2 className="text-lg font-bold text-gray-900">Compliance Check</h2>
            <p className="text-xs text-gray-400">{formatDate(row.created_at)}</p>
          </div>
        </div>

        {/* Input summary */}
        <div className="bg-white border border-gray-200 rounded-xl p-4 mb-4 text-sm text-gray-600 space-y-1">
          <p><span className="font-medium text-gray-800">Entity:</span> {row.entity_type}</p>
          <p><span className="font-medium text-gray-800">Sector:</span> {row.sector}</p>
          <p><span className="font-medium text-gray-800">Ownership:</span> {row.ownership}</p>
          {row.concern && (
            <p><span className="font-medium text-gray-800">Concern:</span> {row.concern}</p>
          )}
        </div>

        <div className="space-y-4">
          {/* Overall status */}
          <div className={`rounded-xl p-5 ${statusCfg.cardBg} border ${statusCfg.cardBorder}`}>
            <div className="flex items-center gap-3 mb-3">
              <div className={`${statusCfg.bg} rounded-lg px-3 py-1.5 flex items-center gap-2`}>
                <StatusIcon className={`w-4 h-4 ${statusCfg.text}`} />
                <span className={`text-sm font-bold ${statusCfg.text}`}>{statusCfg.label}</span>
              </div>
            </div>
            <p className="text-sm text-gray-700 leading-relaxed">{result.summary}</p>
          </div>

          {/* Compliance areas */}
          {result.areas.length > 0 && (
            <div>
              <h2 className="text-sm font-semibold text-gray-700 mb-2 flex items-center gap-1.5">
                <Scale className="w-4 h-4" />
                Compliance Areas ({result.areas.length})
              </h2>
              <div className="space-y-2">
                {result.areas.map((area) => (
                  <AreaCard key={area.area} area={area} />
                ))}
              </div>
            </div>
          )}

          {/* Recommendations */}
          {result.recommendations.length > 0 && (
            <div className="bg-white border border-gray-200 rounded-xl p-5">
              <h2 className="text-sm font-semibold text-gray-700 mb-3 flex items-center gap-1.5">
                <ChevronRight className="w-4 h-4 text-emerald-600" />
                Recommended Steps
              </h2>
              <ol className="space-y-2">
                {result.recommendations.map((rec, i) => (
                  <li key={`rec-${i}-${rec.slice(0, 20)}`} className="flex items-start gap-2.5 text-sm text-gray-600">
                    <span className="w-5 h-5 rounded-full bg-emerald-100 text-emerald-700 font-bold text-xs flex items-center justify-center shrink-0 mt-0.5">
                      {i + 1}
                    </span>
                    {rec}
                  </li>
                ))}
              </ol>
            </div>
          )}

          {/* Key laws */}
          {result.keyLaws.length > 0 && (
            <div>
              <h2 className="text-sm font-semibold text-gray-700 mb-2 flex items-center gap-1.5">
                <Info className="w-4 h-4" />
                Applicable Laws & Regulations
              </h2>
              <div className="flex flex-wrap gap-2">
                {result.keyLaws.map((law) =>
                  law.id ? (
                    <Link
                      key={law.id}
                      href={`/law/${law.id}`}
                      className="text-xs bg-blue-100 text-blue-800 border border-blue-300 px-2.5 py-1 rounded-full font-medium hover:bg-blue-200 hover:border-blue-400 transition-colors"
                    >
                      {law.text} ↗
                    </Link>
                  ) : (
                    <span
                      key={law.text}
                      className="text-xs bg-gray-50 text-gray-400 border border-gray-200 px-2.5 py-1 rounded-full"
                    >
                      {law.text}
                    </span>
                  )
                )}
              </div>
            </div>
          )}

          {/* 변호사 디렉토리 임시 숨김 — 재오픈 시 아래 블록 주석 해제.
          <div className="bg-blue-50 border border-blue-200 rounded-xl p-4 flex items-center justify-between gap-4">
            <div>
              <p className="text-sm font-semibold text-blue-900">Need legal advice?</p>
              <p className="text-xs text-blue-700 mt-0.5">
                Connect with a licensed Philippine attorney through our Lawyer Directory.
              </p>
            </div>
            <Link
              href="/lawyers"
              className="shrink-0 text-xs bg-blue-600 hover:bg-blue-700 text-white font-semibold px-3 py-1.5 rounded-lg transition-colors"
            >
              Find a Lawyer →
            </Link>
          </div>
          */}

          <Link
            href="/compliance"
            className="w-full flex items-center justify-center gap-2 py-3 rounded-xl border border-gray-200 bg-white text-sm text-gray-600 hover:border-emerald-300 hover:text-emerald-700 transition-colors"
          >
            <ShieldCheck className="w-4 h-4" />
            Run another compliance check
          </Link>
        </div>
      </div>
    </div>
  )
}
