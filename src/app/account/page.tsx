import { redirect } from 'next/navigation'
import Link from 'next/link'
import { ArrowLeft, FileText, Clock, CheckCircle, XCircle, LogOut } from 'lucide-react'
import { createClient } from '@/lib/supabase/server'
import { createServiceClient } from '@/lib/supabase/server'
import { FORM_TEMPLATES } from '@/data/formTemplates'
import { HTML_BUILDERS } from '@/data/formHtmlTemplates'
import DownloadButton from '@/components/DownloadButton'
import type { FormValues } from '@/lib/formRenderer'

export const metadata = { title: 'My Account — PH-Law' }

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
  const { data: payments } = await service
    .from('payment_requests')
    .select('id, form_type, price, gcash_ref, form_data, status, created_at, approved_at')
    .eq('user_id', user.id)
    .order('created_at', { ascending: false })

  const paymentList = (payments ?? []) as PaymentRequest[]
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

