import { createServiceClient } from '@/lib/supabase/server'
import Link from 'next/link'
import { Users, CreditCard, Scale, BarChart3, Clock, CheckCircle, XCircle, ThumbsUp, ThumbsDown } from 'lucide-react'

export const metadata = { title: 'Admin Dashboard — PH-Law' }

function StatCard({
  label,
  value,
  sub,
  color = 'blue',
}: {
  label: string
  value: number | string
  sub?: string
  color?: 'blue' | 'green' | 'yellow' | 'red' | 'purple' | 'gray'
}) {
  const colors = {
    blue:   'bg-blue-50 text-blue-700',
    green:  'bg-green-50 text-green-700',
    yellow: 'bg-yellow-50 text-yellow-700',
    red:    'bg-red-50 text-red-700',
    purple: 'bg-purple-50 text-purple-700',
    gray:   'bg-gray-50 text-gray-700',
  }
  return (
    <div className={`rounded-xl p-4 ${colors[color]}`}>
      <p className="text-xs font-medium opacity-70">{label}</p>
      <p className="text-2xl font-bold mt-1">{value}</p>
      {sub && <p className="text-xs opacity-60 mt-0.5">{sub}</p>}
    </div>
  )
}

export default async function AdminDashboardPage() {
  const service = createServiceClient()

  const now   = new Date()
  const week  = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000).toISOString()
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate()).toISOString()

  const [
    { count: totalMembers },
    { count: weekMembers },
    { count: todayMembers },
    { count: pendingPayments },
    { count: approvedPayments },
    { count: rejectedPayments },
    { count: weekPayments },
    { count: pendingLawyers },
    { count: activeLawyers },
    { count: askWeek },
    { count: contractWeek },
    { count: complianceWeek },
    { count: thumbsUp },
    { count: thumbsDown },
    { data: recentPayments },
  ] = await Promise.all([
    service.from('profiles').select('*', { count: 'exact', head: true }),
    service.from('profiles').select('*', { count: 'exact', head: true }).gte('created_at', week),
    service.from('profiles').select('*', { count: 'exact', head: true }).gte('created_at', today),
    service.from('payment_requests').select('*', { count: 'exact', head: true }).eq('status', 'pending'),
    service.from('payment_requests').select('*', { count: 'exact', head: true }).eq('status', 'approved'),
    service.from('payment_requests').select('*', { count: 'exact', head: true }).eq('status', 'rejected'),
    service.from('payment_requests').select('*', { count: 'exact', head: true }).gte('created_at', week),
    service.from('lawyers').select('*', { count: 'exact', head: true }).eq('is_active', false),
    service.from('lawyers').select('*', { count: 'exact', head: true }).eq('is_active', true),
    service.from('ask_history').select('*', { count: 'exact', head: true }).gte('created_at', week),
    service.from('contract_review_history').select('*', { count: 'exact', head: true }).gte('created_at', week),
    service.from('compliance_checks').select('*', { count: 'exact', head: true }).gte('created_at', week),
    service.from('ai_feedback').select('*', { count: 'exact', head: true }).eq('rating', 1).gte('created_at', week),
    service.from('ai_feedback').select('*', { count: 'exact', head: true }).eq('rating', -1).gte('created_at', week),
    service.from('payment_requests')
      .select('id, form_type, price, status, gcash_ref, created_at')
      .order('created_at', { ascending: false })
      .limit(5),
  ])

  const totalFeedback = (thumbsUp ?? 0) + (thumbsDown ?? 0)
  const satisfaction  = totalFeedback > 0 ? Math.round(((thumbsUp ?? 0) / totalFeedback) * 100) : null

  const statusBadge = (status: string) => {
    if (status === 'approved') return 'bg-green-100 text-green-700'
    if (status === 'rejected') return 'bg-red-100 text-red-700'
    return 'bg-yellow-100 text-yellow-700'
  }

  return (
    <div className="p-6 max-w-6xl mx-auto space-y-8">
      <div>
        <h1 className="text-xl font-bold text-gray-900">Dashboard</h1>
        <p className="text-sm text-gray-500 mt-0.5">Overview of PH-Law activity</p>
      </div>

      {/* Members */}
      <section>
        <div className="flex items-center gap-2 mb-3">
          <Users className="w-4 h-4 text-gray-400" />
          <h2 className="text-sm font-semibold text-gray-700">Members</h2>
        </div>
        <div className="grid grid-cols-3 gap-3">
          <StatCard label="Total Members"  value={totalMembers  ?? 0} color="blue" />
          <StatCard label="New This Week"  value={weekMembers   ?? 0} color="green" />
          <StatCard label="New Today"      value={todayMembers  ?? 0} color="purple" />
        </div>
      </section>

      {/* Payments */}
      <section>
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2">
            <CreditCard className="w-4 h-4 text-gray-400" />
            <h2 className="text-sm font-semibold text-gray-700">Payments</h2>
          </div>
          <Link href="/admin/payments" className="text-xs text-blue-600 hover:underline">View all</Link>
        </div>
        <div className="grid grid-cols-4 gap-3 mb-4">
          <StatCard label="Pending"     value={pendingPayments  ?? 0} color="yellow" />
          <StatCard label="Approved"    value={approvedPayments ?? 0} color="green" />
          <StatCard label="Rejected"    value={rejectedPayments ?? 0} color="red" />
          <StatCard label="This Week"   value={weekPayments     ?? 0} color="blue" />
        </div>

        {/* Recent payments table */}
        {(recentPayments ?? []).length > 0 && (
          <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
            <table className="w-full text-xs">
              <thead className="bg-gray-50 border-b border-gray-100">
                <tr>
                  <th className="text-left px-4 py-2.5 text-gray-500 font-medium">Form</th>
                  <th className="text-left px-4 py-2.5 text-gray-500 font-medium">GCash Ref</th>
                  <th className="text-right px-4 py-2.5 text-gray-500 font-medium">Price</th>
                  <th className="text-left px-4 py-2.5 text-gray-500 font-medium">Status</th>
                  <th className="text-left px-4 py-2.5 text-gray-500 font-medium">Date</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-50">
                {(recentPayments ?? []).map((p) => (
                  <tr key={p.id} className="hover:bg-gray-50">
                    <td className="px-4 py-2.5 text-gray-700 font-medium">{p.form_type}</td>
                    <td className="px-4 py-2.5 text-gray-500 font-mono">{p.gcash_ref}</td>
                    <td className="px-4 py-2.5 text-gray-700 text-right">₱{p.price}</td>
                    <td className="px-4 py-2.5">
                      <span className={`px-2 py-0.5 rounded-full font-medium ${statusBadge(p.status)}`}>
                        {p.status}
                      </span>
                    </td>
                    <td className="px-4 py-2.5 text-gray-400">
                      {new Date(p.created_at).toLocaleDateString('en-PH', { month: 'short', day: 'numeric' })}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Lawyers */}
      <section>
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2">
            <Scale className="w-4 h-4 text-gray-400" />
            <h2 className="text-sm font-semibold text-gray-700">Lawyers</h2>
          </div>
          <Link href="/admin/lawyers" className="text-xs text-blue-600 hover:underline">View all</Link>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <StatCard label="Pending Approval" value={pendingLawyers ?? 0} color="yellow" />
          <StatCard label="Active Listings"  value={activeLawyers  ?? 0} color="green" />
        </div>
      </section>

      {/* AI Usage */}
      <section>
        <div className="flex items-center justify-between mb-3">
          <div className="flex items-center gap-2">
            <BarChart3 className="w-4 h-4 text-gray-400" />
            <h2 className="text-sm font-semibold text-gray-700">AI Usage This Week</h2>
          </div>
          <Link href="/admin/analytics" className="text-xs text-blue-600 hover:underline">Full analytics</Link>
        </div>
        <div className="grid grid-cols-3 gap-3 mb-3">
          <StatCard label="Ask AI"          value={askWeek      ?? 0} color="blue" />
          <StatCard label="Contract Review" value={contractWeek ?? 0} color="purple" />
          <StatCard label="Compliance"      value={complianceWeek ?? 0} color="green" />
        </div>
        {satisfaction !== null && (
          <div className="bg-white rounded-xl border border-gray-200 p-4 flex items-center gap-4">
            <div className="flex items-center gap-2 text-green-600">
              <ThumbsUp className="w-4 h-4" />
              <span className="text-sm font-semibold">{thumbsUp ?? 0}</span>
            </div>
            <div className="flex items-center gap-2 text-red-500">
              <ThumbsDown className="w-4 h-4" />
              <span className="text-sm font-semibold">{thumbsDown ?? 0}</span>
            </div>
            <div className="flex-1 bg-gray-100 rounded-full h-2">
              <div
                className="bg-green-500 h-2 rounded-full transition-all"
                style={{ width: `${satisfaction}%` }}
              />
            </div>
            <span className="text-sm font-semibold text-gray-700">{satisfaction}% satisfied</span>
          </div>
        )}
      </section>

      {/* Quick Actions */}
      <section>
        <h2 className="text-sm font-semibold text-gray-700 mb-3">Quick Actions</h2>
        <div className="grid grid-cols-3 gap-3">
          <Link
            href="/admin/payments"
            className="flex items-center gap-3 bg-white rounded-xl border border-gray-200 p-4 hover:border-blue-300 hover:bg-blue-50 transition-colors group"
          >
            <CreditCard className="w-5 h-5 text-gray-400 group-hover:text-blue-600" />
            <div>
              <p className="text-sm font-medium text-gray-900">Review Payments</p>
              {(pendingPayments ?? 0) > 0 && (
                <p className="text-xs text-yellow-600">{pendingPayments} pending</p>
              )}
            </div>
          </Link>
          <Link
            href="/admin/lawyers"
            className="flex items-center gap-3 bg-white rounded-xl border border-gray-200 p-4 hover:border-blue-300 hover:bg-blue-50 transition-colors group"
          >
            <Scale className="w-5 h-5 text-gray-400 group-hover:text-blue-600" />
            <div>
              <p className="text-sm font-medium text-gray-900">Approve Lawyers</p>
              {(pendingLawyers ?? 0) > 0 && (
                <p className="text-xs text-yellow-600">{pendingLawyers} pending</p>
              )}
            </div>
          </Link>
          <Link
            href="/admin/analytics"
            className="flex items-center gap-3 bg-white rounded-xl border border-gray-200 p-4 hover:border-blue-300 hover:bg-blue-50 transition-colors group"
          >
            <BarChart3 className="w-5 h-5 text-gray-400 group-hover:text-blue-600" />
            <div>
              <p className="text-sm font-medium text-gray-900">View Analytics</p>
              <p className="text-xs text-gray-400">Usage & feedback</p>
            </div>
          </Link>
        </div>
      </section>
    </div>
  )
}
