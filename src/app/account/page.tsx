import { redirect } from 'next/navigation'
import Link from 'next/link'
import { ArrowLeft, FileText, Clock, CheckCircle, XCircle, LogOut, ShieldCheck, AlertTriangle, ChevronRight, Lightbulb, ScrollText, BookOpen, GraduationCap } from 'lucide-react'
import { createClient } from '@/lib/supabase/server'
import { createServiceClient } from '@/lib/supabase/server'
import { FORM_TEMPLATES } from '@/data/formTemplates'
import { HTML_BUILDERS } from '@/data/formHtmlTemplates'
import DownloadButton from '@/components/DownloadButton'
import type { FormValues } from '@/lib/formRenderer'

export const metadata = { title: 'My Account — PH-Law' }

type ContractReviewHistory = {
  id:         string
  filename:   string
  result:     { overallRisk: 'high' | 'medium' | 'low'; summary: string; riskItems: { severity: string }[] }
  created_at: string
}

const RISK_CONFIG = {
  high:   { label: 'High Risk',   color: 'bg-red-100 text-red-700',    icon: XCircle },
  medium: { label: 'Medium Risk', color: 'bg-amber-100 text-amber-700', icon: AlertTriangle },
  low:    { label: 'Low Risk',    color: 'bg-green-100 text-green-700', icon: CheckCircle },
}

type AskHistory = {
  id:         string
  question:   string
  answer:     string
  citations:  { type: string; id: string; title: string; refNo: string | null }[]
  created_at: string
}

type ComplianceCheck = {
  id:          string
  entity_type: string
  sector:      string
  ownership:   string
  concern:     string | null
  result:      { status: 'compliant' | 'review' | 'risk'; summary: string }
  created_at:  string
}

const COMPLIANCE_STATUS = {
  compliant: { label: 'Compliant',     color: 'bg-green-100 text-green-700',  icon: CheckCircle },
  review:    { label: 'Needs Review',  color: 'bg-amber-100 text-amber-700',  icon: AlertTriangle },
  risk:      { label: 'Risk Detected', color: 'bg-red-100 text-red-700',      icon: XCircle },
}

type PaymentRequest = {
  id: string
  form_type: string
  price: number
  gcash_ref: string
  form_data: FormValues | null
  status: 'pending' | 'approved' | 'rejected'
  created_at: string
  approved_at: string | null
}

type LearningRecord = {
  id:                    string
  doc_filename:          string | null
  doc_type:              string | null
  overall_risk:          string | null
  quiz_score:            number | null
  quiz_total:            number | null
  key_questions_total:   number | null
  key_questions_checked: number | null
  created_at:            string
}

const STATUS_CONFIG = {
  pending:  { label: 'Pending Review',  color: 'bg-amber-100 text-amber-700',  icon: Clock },
  approved: { label: 'Approved',        color: 'bg-green-100 text-green-700',  icon: CheckCircle },
  rejected: { label: 'Rejected',        color: 'bg-red-100 text-red-700',      icon: XCircle },
}

function formatDate(d: string) {
  return new Date(d).toLocaleDateString('en-PH', {
    year: 'numeric', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit',
  })
}

export default async function AccountPage() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()

  if (!user) redirect('/login?next=/account')

  const service = createServiceClient()
  const [
    { data: payments },
    { data: complianceHistory },
    { data: askHistoryData },
    { data: contractHistory },
    { data: learningData },
  ] = await Promise.all([
    service
      .from('payment_requests')
      .select('id, form_type, price, gcash_ref, form_data, status, created_at, approved_at')
      .eq('user_id', user.id)
      .order('created_at', { ascending: false }),
    service
      .from('compliance_checks')
      .select('id, entity_type, sector, ownership, concern, result, created_at')
      .eq('user_id', user.id)
      .order('created_at', { ascending: false })
      .limit(20),
    service
      .from('ask_history')
      .select('id, question, answer, citations, created_at')
      .eq('user_id', user.id)
      .order('created_at', { ascending: false })
      .limit(20),
    service
      .from('contract_review_history')
      .select('id, filename, result, created_at')
      .eq('user_id', user.id)
      .order('created_at', { ascending: false })
      .limit(20),
    service
      .from('document_learning_records')
      .select('id, doc_filename, doc_type, overall_risk, quiz_score, quiz_total, key_questions_total, key_questions_checked, created_at')
      .eq('user_id', user.id)
      .order('created_at', { ascending: false })
      .limit(20),
  ])

  const paymentList           = (payments         ?? []) as PaymentRequest[]
  const complianceChecks      = (complianceHistory ?? []) as ComplianceCheck[]
  const askHistory            = (askHistoryData    ?? []) as AskHistory[]
  const contractReviewHistory = (contractHistory   ?? []) as ContractReviewHistory[]
  const learningRecords       = (learningData      ?? []) as LearningRecord[]
  const userName = (user.user_metadata?.full_name as string) ?? user.email?.split('@')[0] ?? 'User'

  return (
    <div className="min-h-screen bg-gray-50">
      <header className="fixed top-0 left-0 right-0 z-50 bg-white border-b border-gray-200 px-4 py-4">
        <div className="max-w-4xl mx-auto flex items-center justify-between gap-3">
          <Link href="/" className="hover:opacity-75 transition-opacity">
            <h1 className="text-xl font-bold text-gray-900 leading-tight">PH-Law</h1>
            <p className="text-xs text-gray-500">Philippine Laws, Cases & Issuances</p>
          </Link>
          <form action="/api/auth/logout" method="POST">
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 text-xs text-gray-400 hover:text-gray-600 transition-colors"
            >
              <LogOut className="w-3.5 h-3.5" />
              Log out
            </button>
          </form>
        </div>
      </header>

      <div className="max-w-4xl mx-auto px-4 pt-32 pb-16">
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 text-sm text-gray-500 hover:text-blue-600 mb-6 transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to Search
        </Link>

        {/* 프로필 헤더 */}
        <div className="bg-white rounded-xl border border-gray-200 p-6 mb-6">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-lg font-bold text-gray-900">{userName}</h2>
              <p className="text-sm text-gray-500">{user.email}</p>
            </div>
            <div className="w-12 h-12 rounded-full bg-gray-100 flex items-center justify-center">
              <span className="text-lg font-bold text-gray-500">
                {userName.charAt(0).toUpperCase()}
              </span>
            </div>
          </div>
        </div>

        {/* Learning Activity 요약 */}
        <div className="bg-gradient-to-r from-blue-50 to-indigo-50 rounded-xl border border-blue-100 p-5 mb-6">
          <h3 className="text-sm font-bold text-blue-800 mb-4 flex items-center gap-2">
            <BookOpen className="w-4 h-4" />
            Your Learning Activity
          </h3>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-4">
            <div className="bg-white rounded-lg p-3 text-center border border-blue-100">
              <p className="text-2xl font-bold text-blue-700">{askHistory.length}</p>
              <p className="text-xs text-gray-500 mt-0.5">Questions Asked</p>
            </div>
            <div className="bg-white rounded-lg p-3 text-center border border-purple-100">
              <p className="text-2xl font-bold text-purple-700">{contractReviewHistory.length}</p>
              <p className="text-xs text-gray-500 mt-0.5">Docs Reviewed</p>
            </div>
            <div className="bg-white rounded-lg p-3 text-center border border-emerald-100">
              <p className="text-2xl font-bold text-emerald-700">{complianceChecks.length}</p>
              <p className="text-xs text-gray-500 mt-0.5">Compliance Checks</p>
            </div>
            <div className="bg-white rounded-lg p-3 text-center border border-amber-100">
              <p className="text-2xl font-bold text-amber-600">{paymentList.length}</p>
              <p className="text-xs text-gray-500 mt-0.5">Forms Purchased</p>
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <Link
              href="/learn"
              className="inline-flex items-center gap-1.5 text-xs bg-white border border-blue-200 text-blue-700 hover:bg-blue-50 px-3 py-1.5 rounded-lg font-medium transition-colors"
            >
              <BookOpen className="w-3 h-3" />
              Legal Literacy Guides
            </Link>
            <Link
              href="/dictionary"
              className="inline-flex items-center gap-1.5 text-xs bg-white border border-blue-200 text-blue-700 hover:bg-blue-50 px-3 py-1.5 rounded-lg font-medium transition-colors"
            >
              📖 Legal Dictionary
            </Link>
            <Link
              href="/bar"
              className="inline-flex items-center gap-1.5 text-xs bg-white border border-blue-200 text-blue-700 hover:bg-blue-50 px-3 py-1.5 rounded-lg font-medium transition-colors"
            >
              <GraduationCap className="w-3 h-3" />
              Bar Exam Practice
            </Link>
          </div>
        </div>

        {/* Ask AI 이력 */}
        <section className="mb-8">
          <h3 className="text-sm font-semibold text-gray-500 uppercase tracking-wide mb-4 flex items-center gap-2">
            <Lightbulb className="w-4 h-4" />
            Ask AI History
          </h3>

          {askHistory.length === 0 ? (
            <div className="bg-white rounded-xl border border-gray-200 p-8 text-center">
              <Lightbulb className="w-8 h-8 text-gray-300 mx-auto mb-3" />
              <p className="text-sm text-gray-400 mb-4">No questions asked yet.</p>
              {/* 임시 숨김: /ask (복구 시 주석 해제)
              <Link href="/ask" className="inline-flex items-center gap-1.5 text-sm text-blue-600 hover:underline">
                Ask a legal question →
              </Link>
              */}
            </div>
          ) : (
            <div className="space-y-3">
              {askHistory.map(h => (
                <Link
                  key={h.id}
                  href={`/ask/history/${h.id}`}
                  className="block bg-white rounded-xl border border-gray-200 p-5 hover:border-blue-300 hover:shadow-sm transition-all group"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-semibold text-gray-900 line-clamp-2 mb-1">
                        {h.question}
                      </p>
                      <p className="text-xs text-gray-400 line-clamp-2 leading-relaxed">
                        {h.answer}
                      </p>
                      <p className="text-xs text-gray-300 mt-1.5">{formatDate(h.created_at)}</p>
                    </div>
                    <ChevronRight className="w-4 h-4 text-gray-300 group-hover:text-blue-500 flex-shrink-0 mt-1 transition-colors" />
                  </div>
                </Link>
              ))}
            </div>
          )}
        </section>

        {/* Contract Review 이력 */}
        <section className="mb-8">
          <h3 className="text-sm font-semibold text-gray-500 uppercase tracking-wide mb-4 flex items-center gap-2">
            <ScrollText className="w-4 h-4" />
            Contract Review History
          </h3>

          {contractReviewHistory.length === 0 ? (
            <div className="bg-white rounded-xl border border-gray-200 p-8 text-center">
              <ScrollText className="w-8 h-8 text-gray-300 mx-auto mb-3" />
              <p className="text-sm text-gray-400 mb-4">No contracts reviewed yet.</p>
              <Link href="/contract-review" className="inline-flex items-center gap-1.5 text-sm text-blue-600 hover:underline">
                Review a contract →
              </Link>
            </div>
          ) : (
            <div className="space-y-3">
              {contractReviewHistory.map(c => {
                const cfg  = RISK_CONFIG[c.result.overallRisk] ?? RISK_CONFIG.low
                const Icon = cfg.icon
                const highCount = c.result.riskItems.filter(r => r.severity === 'high').length
                return (
                  <Link
                    key={c.id}
                    href={`/contract-review/history/${c.id}`}
                    className="block bg-white rounded-xl border border-gray-200 p-5 hover:border-blue-300 hover:shadow-sm transition-all group"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 mb-1.5">
                          <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-xs font-medium ${cfg.color}`}>
                            <Icon className="w-3 h-3" />
                            {cfg.label}
                          </span>
                          {highCount > 0 && (
                            <span className="text-xs text-red-600 font-medium">{highCount} high risk</span>
                          )}
                          <span className="text-xs text-gray-400 ml-auto">{formatDate(c.created_at)}</span>
                        </div>
                        <p className="text-sm font-semibold text-gray-900 truncate">{c.filename}</p>
                        <p className="text-xs text-gray-400 mt-0.5 line-clamp-2">{c.result.summary}</p>
                      </div>
                      <ChevronRight className="w-4 h-4 text-gray-300 group-hover:text-blue-500 flex-shrink-0 mt-1 transition-colors" />
                    </div>
                  </Link>
                )
              })}
            </div>
          )}
        </section>

        {/* Document Learning Records */}
        <section className="mb-8">
          <h3 className="text-sm font-semibold text-gray-500 uppercase tracking-wide mb-4 flex items-center gap-2">
            <GraduationCap className="w-4 h-4" />
            Document Learning Records
          </h3>
          {learningRecords.length === 0 ? (
            <div className="bg-white rounded-xl border border-gray-200 p-8 text-center">
              <GraduationCap className="w-8 h-8 text-gray-300 mx-auto mb-3" />
              <p className="text-sm text-gray-400 mb-4">No learning records yet.</p>
              <Link href="/contract-review" className="inline-flex items-center gap-1.5 text-sm text-blue-600 hover:underline">
                Analyze a document &amp; take the quiz →
              </Link>
            </div>
          ) : (
            <div className="space-y-3">
              {learningRecords.map(r => {
                const pct = r.quiz_total ? Math.round(((r.quiz_score ?? 0) / r.quiz_total) * 100) : null
                const scoreColor = pct === null ? 'text-gray-400' : pct >= 80 ? 'text-green-600' : pct >= 60 ? 'text-amber-600' : 'text-red-500'
                return (
                  <div key={r.id} className="bg-white rounded-xl border border-gray-200 p-5">
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 mb-1.5 flex-wrap">
                          {r.doc_type && (
                            <span className="text-xs bg-indigo-100 text-indigo-700 px-2 py-0.5 rounded font-medium">{r.doc_type}</span>
                          )}
                          {r.overall_risk && (
                            <span className={`text-xs px-2 py-0.5 rounded font-medium ${
                              r.overall_risk === 'high'   ? 'bg-red-100 text-red-700' :
                              r.overall_risk === 'medium' ? 'bg-amber-100 text-amber-700' :
                                                            'bg-green-100 text-green-700'
                            }`}>{r.overall_risk} risk</span>
                          )}
                          <span className="text-xs text-gray-400 ml-auto">{formatDate(r.created_at)}</span>
                        </div>
                        <p className="text-sm font-semibold text-gray-900 truncate">{r.doc_filename ?? 'Untitled document'}</p>
                        <div className="flex items-center gap-4 mt-1.5">
                          {pct !== null && (
                            <span className={`text-xs font-semibold ${scoreColor}`}>
                              Quiz: {r.quiz_score}/{r.quiz_total} ({pct}%)
                            </span>
                          )}
                          {r.key_questions_total != null && r.key_questions_total > 0 && (
                            <span className="text-xs text-gray-400">
                              Questions: {r.key_questions_checked ?? 0}/{r.key_questions_total} verified
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </section>

        {/* Compliance Check 이력 */}
        <section className="mb-8">
          <h3 className="text-sm font-semibold text-gray-500 uppercase tracking-wide mb-4 flex items-center gap-2">
            <ShieldCheck className="w-4 h-4" />
            Compliance Check History
          </h3>

          {complianceChecks.length === 0 ? (
            <div className="bg-white rounded-xl border border-gray-200 p-8 text-center">
              <ShieldCheck className="w-8 h-8 text-gray-300 mx-auto mb-3" />
              <p className="text-sm text-gray-400 mb-4">No compliance checks yet.</p>
              <Link href="/compliance" className="inline-flex items-center gap-1.5 text-sm text-blue-600 hover:underline">
                Run a Compliance Check →
              </Link>
            </div>
          ) : (
            <div className="space-y-3">
              {complianceChecks.map(c => {
                const cfg  = COMPLIANCE_STATUS[c.result.status] ?? COMPLIANCE_STATUS.review
                const Icon = cfg.icon
                return (
                  <Link
                    key={c.id}
                    href={`/compliance/history/${c.id}`}
                    className="block bg-white rounded-xl border border-gray-200 p-5 hover:border-blue-300 hover:shadow-sm transition-all group"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 mb-1.5">
                          <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-xs font-medium ${cfg.color}`}>
                            <Icon className="w-3 h-3" />
                            {cfg.label}
                          </span>
                          <span className="text-xs text-gray-400">{formatDate(c.created_at)}</span>
                        </div>
                        <p className="text-sm font-semibold text-gray-900 truncate">
                          {c.entity_type} · {c.sector}
                        </p>
                        <p className="text-xs text-gray-500 mt-0.5 truncate">{c.ownership}</p>
                        {c.concern && (
                          <p className="text-xs text-gray-400 mt-1 truncate italic">{c.concern}</p>
                        )}
                      </div>
                      <ChevronRight className="w-4 h-4 text-gray-300 group-hover:text-blue-500 flex-shrink-0 mt-1 transition-colors" />
                    </div>
                  </Link>
                )
              })}
            </div>
          )}
        </section>

        {/* 결제 이력 */}
        <section>
          <h3 className="text-sm font-semibold text-gray-500 uppercase tracking-wide mb-4 flex items-center gap-2">
            <FileText className="w-4 h-4" />
            Purchase History
          </h3>

          {paymentList.length === 0 ? (
            <div className="bg-white rounded-xl border border-gray-200 p-8 text-center">
              <FileText className="w-8 h-8 text-gray-300 mx-auto mb-3" />
              <p className="text-sm text-gray-400 mb-4">No purchases yet.</p>
              <Link
                href="/forms"
                className="inline-flex items-center gap-1.5 text-sm text-blue-600 hover:underline"
              >
                Browse Legal Forms →
              </Link>
            </div>
          ) : (
            <div className="space-y-3">
              {paymentList.map(p => {
                const template = FORM_TEMPLATES.find(t => t.id === p.form_type)
                const cfg      = STATUS_CONFIG[p.status] ?? STATUS_CONFIG.pending
                const Icon     = cfg.icon

                return (
                  <div
                    key={p.id}
                    className="bg-white rounded-xl border border-gray-200 p-5"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 mb-1">
                          <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-xs font-medium ${cfg.color}`}>
                            <Icon className="w-3 h-3" />
                            {cfg.label}
                          </span>
                          <span className="text-xs text-gray-400 font-mono">{p.gcash_ref}</span>
                        </div>
                        <p className="text-sm font-semibold text-gray-900">
                          {template?.title ?? p.form_type}
                        </p>
                        <p className="text-xs text-gray-400 mt-0.5">
                          ₱{p.price} · Submitted {formatDate(p.created_at)}
                          {p.approved_at && ` · Approved ${formatDate(p.approved_at)}`}
                        </p>
                      </div>

                      {/* 다운로드 버튼 — 승인된 경우만 */}
                      {p.status === 'approved' && p.form_data && HTML_BUILDERS[p.form_type] && (
                        <DownloadButton formType={p.form_type} formData={p.form_data} />
                      )}
                    </div>

                    {/* 대기 중 안내 */}
                    {p.status === 'pending' && (
                      <p className="text-xs text-amber-600 mt-3 bg-amber-50 rounded px-3 py-2 leading-relaxed">
                        We're verifying your GCash payment. This usually takes a few hours during business hours.
                        You'll receive an email once approved.
                      </p>
                    )}
                    {p.status === 'rejected' && (
                      <p className="text-xs text-red-600 mt-3 bg-red-50 rounded px-3 py-2 leading-relaxed">
                        Payment could not be verified. Please contact us at{' '}
                        <a href="mailto:1982gaya@gmail.com" className="underline">1982gaya@gmail.com</a>{' '}
                        with your GCash screenshot.
                      </p>
                    )}
                  </div>
                )
              })}
            </div>
          )}
        </section>

        {/* 추가 구매 유도 */}
        {paymentList.length > 0 && (
          <div className="mt-6 text-center">
            <Link href="/forms" className="text-sm text-blue-600 hover:underline">
              Browse more legal forms →
            </Link>
          </div>
        )}
      </div>
    </div>
  )
}

