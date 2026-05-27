'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { CheckCircle, XCircle, Clock, RefreshCw, Mail, Loader2 } from 'lucide-react'

type PaymentRow = {
  id: string
  user_id: string
  form_type: string
  price: number
  gcash_ref: string
  status: string
  created_at: string
  approved_at: string | null
  profiles: { email: string | null; full_name: string | null } | null
}

type Filter = 'all' | 'pending' | 'approved' | 'rejected'

const FORM_LABELS: Record<string, string> = {
  lease:          'Contract of Lease',
  employment:     'Employment Contract',
  spa:            'Special Power of Attorney',
  demand:         'Demand Letter',
  'deed-of-sale': 'Deed of Sale',
}

export default function AdminPaymentsClient({
  payments: initialPayments,
  pendingCount,
  approvedCount,
  rejectedCount,
}: {
  payments: PaymentRow[]
  pendingCount: number
  approvedCount: number
  rejectedCount: number
}) {
  const router = useRouter()
  const [payments, setPayments] = useState<PaymentRow[]>(initialPayments)
  const [filter, setFilter]     = useState<Filter>('all')
  const [loading, setLoading]   = useState<string | null>(null)
  const [refreshing, setRefreshing] = useState(false)

  // 뉴스레터 발송 상태
  const [nlStatus,  setNlStatus]  = useState<'idle' | 'sending' | 'done' | 'error'>('idle')
  const [nlResult,  setNlResult]  = useState<{ sent: number; failed: number; items: { laws: number; cases: number; issuances: number } } | null>(null)

  async function handleSendNewsletter() {
    if (!confirm('Send weekly newsletter to all subscribers now?')) return
    setNlStatus('sending')
    setNlResult(null)
    try {
      const res  = await fetch('/api/newsletter/send', { method: 'POST' })
      const data = await res.json()
      if (res.ok) {
        setNlStatus('done')
        setNlResult(data)
      } else {
        setNlStatus('error')
      }
    } catch {
      setNlStatus('error')
    }
  }

  async function handleRefresh() {
    setRefreshing(true)
    router.refresh()
    // router.refresh()가 Server Component 재실행 + props 갱신 처리
    // window.location.reload() 제거: Next.js 클라이언트 네비게이션 우회 방지
    setTimeout(() => setRefreshing(false), 1000)
  }

  const visible = filter === 'all'
    ? payments
    : payments.filter(p => p.status === filter)

  async function handleApprove(p: PaymentRow) {
    setLoading(p.id)
    try {
      const res = await fetch('/api/admin/action', {
        method:  'POST',
        headers: { 'Content-Type': 'application/json' },
        body:    JSON.stringify({ id: p.id, action: 'approve' }),
      })
      if (res.ok) {
        setPayments(prev =>
          prev.map(r => r.id === p.id
            ? { ...r, status: 'approved', approved_at: new Date().toISOString() }
            : r
          )
        )
      } else {
        const j = await res.json()
        alert(j.error ?? 'Failed to approve')
      }
    } catch {
      alert('Network error')
    } finally {
      setLoading(null)
    }
  }

  async function handleReject(p: PaymentRow) {
    if (!confirm(`Reject payment from ${p.profiles?.email ?? p.user_id}?`)) return
    setLoading(p.id)
    try {
      const res = await fetch('/api/admin/action', {
        method:  'POST',
        headers: { 'Content-Type': 'application/json' },
        body:    JSON.stringify({ id: p.id, action: 'reject' }),
      })
      if (res.ok) {
        setPayments(prev =>
          prev.map(r => r.id === p.id ? { ...r, status: 'rejected' } : r)
        )
      } else {
        const j = await res.json()
        alert(j.error ?? 'Failed to reject')
      }
    } catch {
      alert('Network error')
    } finally {
      setLoading(null)
    }
  }

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <header className="bg-white border-b border-gray-200 px-6 py-4">
        <div className="max-w-5xl mx-auto flex items-center justify-between">
          <div>
            <h1 className="text-lg font-bold text-gray-900">PH-Law Admin</h1>
            <p className="text-xs text-gray-500">Payment Management</p>
          </div>
          <div className="flex items-center gap-3">
            <button
              onClick={handleSendNewsletter}
              disabled={nlStatus === 'sending'}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-blue-600 hover:bg-blue-700 rounded-lg transition-colors disabled:opacity-50"
            >
              {nlStatus === 'sending'
                ? <Loader2 className="w-3.5 h-3.5 animate-spin" />
                : <Mail className="w-3.5 h-3.5" />
              }
              {nlStatus === 'sending' ? 'Sending…' : 'Send Newsletter'}
            </button>
            <button
              onClick={handleRefresh}
              disabled={refreshing}
              className="inline-flex items-center gap-1.5 text-xs text-gray-500 hover:text-gray-900 transition-colors disabled:opacity-50"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? 'animate-spin' : ''}`} />
              Refresh
            </button>
            <form action="/api/admin/logout" method="POST">
              <button
                type="submit"
                className="text-xs text-gray-400 hover:text-gray-700 transition-colors"
              >
                Logout
              </button>
            </form>
          </div>
        </div>
      </header>

      <div className="max-w-5xl mx-auto px-4 py-8">

        {/* 뉴스레터 발송 결과 */}
        {nlStatus === 'done' && nlResult && (
          <div className="flex items-center justify-between bg-green-50 border border-green-200 rounded-lg px-4 py-3 mb-5 text-xs text-green-800">
            <span>
              ✅ Newsletter sent to <strong>{nlResult.sent}</strong> subscriber{nlResult.sent !== 1 ? 's' : ''}
              {nlResult.failed > 0 && ` (${nlResult.failed} failed)`}
              &nbsp;—&nbsp;
              Laws: {nlResult.items.laws} · Cases: {nlResult.items.cases} · Issuances: {nlResult.items.issuances}
            </span>
            <button onClick={() => setNlStatus('idle')} className="text-green-600 hover:text-green-900 ml-4">✕</button>
          </div>
        )}
        {nlStatus === 'error' && (
          <div className="flex items-center justify-between bg-red-50 border border-red-200 rounded-lg px-4 py-3 mb-5 text-xs text-red-800">
            <span>❌ Failed to send newsletter. Please try again.</span>
            <button onClick={() => setNlStatus('idle')} className="text-red-600 hover:text-red-900 ml-4">✕</button>
          </div>
        )}

        {/* Stats */}
        <div className="grid grid-cols-3 gap-4 mb-6">
          <StatCard label="Pending"  count={payments.filter(p => p.status === 'pending').length}  color="amber" />
          <StatCard label="Approved" count={payments.filter(p => p.status === 'approved').length} color="green" />
          <StatCard label="Rejected" count={payments.filter(p => p.status === 'rejected').length} color="red" />
        </div>

        {/* Filter tabs */}
        <div className="flex gap-1 mb-4 bg-white border border-gray-200 rounded-lg p-1 w-fit">
          {(['all', 'pending', 'approved', 'rejected'] as Filter[]).map(f => (
            <button
              key={f}
              onClick={() => setFilter(f)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors capitalize ${
                filter === f
                  ? 'bg-gray-900 text-white'
                  : 'text-gray-500 hover:text-gray-900'
              }`}
            >
              {f === 'all' ? `All (${payments.length})` : f}
            </button>
          ))}
        </div>

        {/* Table */}
        <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
          {visible.length === 0 ? (
            <div className="py-12 text-center text-sm text-gray-400">
              No payments found.
            </div>
          ) : (
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-gray-100 bg-gray-50 text-xs text-gray-500 uppercase tracking-wide">
                  <th className="text-left px-4 py-3 font-medium">User</th>
                  <th className="text-left px-4 py-3 font-medium">Form</th>
                  <th className="text-left px-4 py-3 font-medium">GCash Ref</th>
                  <th className="text-left px-4 py-3 font-medium">Amount</th>
                  <th className="text-left px-4 py-3 font-medium">Date</th>
                  <th className="text-left px-4 py-3 font-medium">Status</th>
                  <th className="text-left px-4 py-3 font-medium">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-50">
                {visible.map(p => (
                  <tr key={p.id} className="hover:bg-gray-50 transition-colors">
                    <td className="px-4 py-3">
                      <p className="font-medium text-gray-900 text-xs truncate max-w-[160px]">
                        {p.profiles?.full_name ?? '—'}
                      </p>
                      <p className="text-gray-400 text-xs truncate max-w-[160px]">
                        {p.profiles?.email ?? p.user_id.slice(0, 8) + '…'}
                      </p>
                    </td>
                    <td className="px-4 py-3">
                      <span className="text-xs text-gray-700">
                        {FORM_LABELS[p.form_type] ?? p.form_type}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <span className="font-mono text-xs bg-gray-100 px-1.5 py-0.5 rounded text-gray-700">
                        {p.gcash_ref}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-xs text-gray-700 font-medium">
                      ₱{p.price.toLocaleString()}
                    </td>
                    <td className="px-4 py-3 text-xs text-gray-400">
                      {new Date(p.created_at).toLocaleDateString('en-PH', {
                        month: 'short', day: 'numeric', year: 'numeric',
                      })}
                    </td>
                    <td className="px-4 py-3">
                      <StatusBadge status={p.status} />
                    </td>
                    <td className="px-4 py-3">
                      {p.status === 'pending' && (
                        <div className="flex items-center gap-2">
                          <button
                            onClick={() => handleApprove(p)}
                            disabled={loading === p.id}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-green-600 text-white text-xs font-medium hover:bg-green-700 disabled:opacity-50 transition-colors"
                          >
                            {loading === p.id
                              ? <RefreshCw className="w-3 h-3 animate-spin" />
                              : <CheckCircle className="w-3 h-3" />
                            }
                            Approve
                          </button>
                          <button
                            onClick={() => handleReject(p)}
                            disabled={loading === p.id}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-red-100 text-red-700 text-xs font-medium hover:bg-red-200 disabled:opacity-50 transition-colors"
                          >
                            <XCircle className="w-3 h-3" />
                            Reject
                          </button>
                        </div>
                      )}
                      {p.status !== 'pending' && (
                        <span className="text-xs text-gray-400">—</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </div>
  )
}

function StatCard({ label, count, color }: { label: string; count: number; color: 'amber' | 'green' | 'red' }) {
  const colors = {
    amber: 'bg-amber-50 border-amber-200 text-amber-700',
    green: 'bg-green-50 border-green-200 text-green-700',
    red:   'bg-red-50 border-red-200 text-red-700',
  }
  const numColors = {
    amber: 'text-amber-900',
    green: 'text-green-900',
    red:   'text-red-900',
  }
  return (
    <div className={`rounded-xl border px-4 py-4 ${colors[color]}`}>
      <p className="text-xs font-medium">{label}</p>
      <p className={`text-2xl font-bold mt-1 ${numColors[color]}`}>{count}</p>
    </div>
  )
}

function StatusBadge({ status }: { status: string }) {
  if (status === 'approved') {
    return (
      <span className="inline-flex items-center gap-1 text-xs font-medium text-green-700 bg-green-50 border border-green-200 rounded-full px-2 py-0.5">
        <CheckCircle className="w-3 h-3" /> Approved
      </span>
    )
  }
  if (status === 'rejected') {
    return (
      <span className="inline-flex items-center gap-1 text-xs font-medium text-red-700 bg-red-50 border border-red-200 rounded-full px-2 py-0.5">
        <XCircle className="w-3 h-3" /> Rejected
      </span>
    )
  }
  return (
    <span className="inline-flex items-center gap-1 text-xs font-medium text-amber-700 bg-amber-50 border border-amber-200 rounded-full px-2 py-0.5">
      <Clock className="w-3 h-3" /> Pending
    </span>
  )
}
