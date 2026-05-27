'use client'

import { useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { ArrowLeft, CheckCircle, XCircle, Clock, MapPin, Star } from 'lucide-react'
import { specColor } from '@/data/lawyerData'
import type { Lawyer } from '@/lib/supabase/types'

type Tab = 'pending' | 'active' | 'all'

export default function AdminLawyersPage() {
  const [lawyers,  setLawyers]  = useState<Lawyer[]>([])
  const [loading,  setLoading]  = useState(true)
  const [tab,      setTab]      = useState<Tab>('pending')
  const [acting,   setActing]   = useState<string | null>(null)
  const [msg,      setMsg]      = useState('')
  const [error,    setError]    = useState('')
  const msgTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  useEffect(() => () => { if (msgTimerRef.current) clearTimeout(msgTimerRef.current) }, [])

  async function fetchLawyers() {
    setLoading(true)
    setError('')
    try {
      const res = await fetch('/api/admin/lawyers')
      if (!res.ok) throw new Error(`Server error (${res.status})`)
      const json = await res.json()
      setLawyers(json.lawyers ?? [])
    } catch (e) {
      // H10: fetch 실패 시 로딩 스피너 미해제 방지 + 오류 표시
      setError(e instanceof Error ? e.message : 'Failed to load data.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { fetchLawyers() }, [])

  async function handleAction(id: string, action: 'approve' | 'reject' | 'feature' | 'unfeature') {
    setActing(id)
    const res  = await fetch('/api/admin/lawyers', {
      method:  'POST',
      headers: { 'Content-Type': 'application/json' },
      body:    JSON.stringify({ id, action }),
    })
    const json = await res.json()
    if (res.ok) {
      setMsg(json.message ?? 'Done.')
      await fetchLawyers()
    } else {
      setMsg(json.error ?? 'Error.')
    }
    setActing(null)
    if (msgTimerRef.current) clearTimeout(msgTimerRef.current)
    msgTimerRef.current = setTimeout(() => setMsg(''), 3000)
  }

  const filtered = lawyers.filter(l => {
    if (tab === 'pending') return !l.is_active
    if (tab === 'active')  return l.is_active
    return true
  })

  const pendingCount = lawyers.filter(l => !l.is_active).length

  return (
    <div className="min-h-screen bg-gray-100">
      <header className="bg-white border-b border-gray-200 px-4 py-4">
        <div className="max-w-5xl mx-auto flex items-center justify-between">
          <div>
            <h1 className="text-base font-bold text-gray-900">Admin — Lawyer Directory</h1>
            <p className="text-xs text-gray-400 mt-0.5">{lawyers.length} total · {pendingCount} pending</p>
          </div>
          <Link href="/admin/payments" className="text-xs text-gray-500 hover:text-blue-600 flex items-center gap-1">
            <ArrowLeft className="w-3.5 h-3.5" /> Payments
          </Link>
        </div>
      </header>

      <main className="max-w-5xl mx-auto px-4 py-6">
        {msg && (
          <div className="mb-4 px-4 py-2.5 rounded-lg bg-green-50 border border-green-200 text-sm text-green-700">
            {msg}
          </div>
        )}
        {/* H10: 에러 메시지 표시 */}
        {error && (
          <div className="mb-4 px-4 py-2.5 rounded-lg bg-red-50 border border-red-200 text-sm text-red-700">
            {error}
          </div>
        )}

        {/* Tabs */}
        <div className="flex gap-1 mb-4 bg-gray-200 rounded-lg p-1 w-fit">
          {(['pending', 'active', 'all'] as Tab[]).map(t => (
            <button
              key={t}
              onClick={() => setTab(t)}
              className={`px-3 py-1.5 rounded-md text-xs font-medium capitalize transition-colors ${
                tab === t ? 'bg-white text-gray-900 shadow-sm' : 'text-gray-500 hover:text-gray-700'
              }`}
            >
              {t}{t === 'pending' && pendingCount > 0 && (
                <span className="ml-1.5 bg-red-100 text-red-600 text-xs px-1.5 py-0.5 rounded-full">{pendingCount}</span>
              )}
            </button>
          ))}
        </div>

        {loading ? (
          <div className="flex justify-center py-12">
            <div className="w-6 h-6 border-2 border-blue-500 border-t-transparent rounded-full animate-spin" />
          </div>
        ) : filtered.length === 0 ? (
          <div className="text-center py-12 text-sm text-gray-400">
            No lawyers in this category.
          </div>
        ) : (
          <div className="space-y-3">
            {filtered.map(l => (
              <div key={l.id} className="bg-white rounded-xl border border-gray-200 p-4">
                <div className="flex items-start gap-4">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <p className="text-sm font-semibold text-gray-900">{l.name}</p>
                      <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${
                        l.is_active ? 'bg-green-100 text-green-700' : 'bg-yellow-100 text-yellow-700'
                      }`}>
                        {l.is_active ? 'Active' : 'Pending'}
                      </span>
                      <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${
                        l.listing_type === 'free' ? 'bg-blue-100 text-blue-700' : 'bg-purple-100 text-purple-700'
                      }`}>
                        {l.listing_type}
                      </span>
                      {l.is_featured && (
                        <span className="inline-flex items-center gap-0.5 text-xs text-amber-600">
                          <Star className="w-3 h-3 fill-amber-400" /> Featured
                        </span>
                      )}
                    </div>

                    {l.office_name && <p className="text-xs text-gray-500 mt-0.5">{l.office_name}</p>}

                    <div className="flex items-center gap-1 text-xs text-gray-400 mt-1">
                      <MapPin className="w-3 h-3" />{l.city}
                      <span className="ml-2">· {l.email}</span>
                      {l.phone && <span className="ml-2">· {l.phone}</span>}
                    </div>

                    <div className="flex flex-wrap gap-1.5 mt-2">
                      {l.specializations.map(s => (
                        <span key={s} className={`px-2 py-0.5 rounded-full text-xs font-medium ${specColor(s)}`}>{s}</span>
                      ))}
                    </div>

                    {l.roll_number && (
                      <p className="text-xs text-gray-400 mt-1.5">IBP Roll No. {l.roll_number} · {l.ibp_chapter ?? '—'} Chapter</p>
                    )}

                    <div className="flex items-center gap-1 text-xs text-gray-400 mt-1">
                      <Clock className="w-3 h-3" />
                      Submitted: {new Date(l.submitted_at).toLocaleDateString('en-PH', { year: 'numeric', month: 'short', day: 'numeric' })}
                    </div>
                  </div>

                  {/* Action buttons */}
                  <div className="flex flex-col gap-2 shrink-0">
                    {!l.is_active ? (
                      <>
                        <button
                          onClick={() => handleAction(l.id, 'approve')}
                          disabled={acting === l.id}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-green-600 text-white text-xs font-medium hover:bg-green-700 disabled:opacity-50 transition-colors"
                        >
                          <CheckCircle className="w-3.5 h-3.5" /> Approve
                        </button>
                        <button
                          onClick={() => handleAction(l.id, 'reject')}
                          disabled={acting === l.id}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-red-300 text-red-600 text-xs font-medium hover:bg-red-50 disabled:opacity-50 transition-colors"
                        >
                          <XCircle className="w-3.5 h-3.5" /> Reject
                        </button>
                      </>
                    ) : (
                      <>
                        <button
                          onClick={() => handleAction(l.id, l.is_featured ? 'unfeature' : 'feature')}
                          disabled={acting === l.id}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-amber-300 text-amber-700 text-xs font-medium hover:bg-amber-50 disabled:opacity-50 transition-colors"
                        >
                          <Star className="w-3.5 h-3.5" /> {l.is_featured ? 'Unfeature' : 'Feature'}
                        </button>
                        <button
                          onClick={() => handleAction(l.id, 'reject')}
                          disabled={acting === l.id}
                          className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-gray-200 text-gray-500 text-xs font-medium hover:bg-gray-50 disabled:opacity-50 transition-colors"
                        >
                          <XCircle className="w-3.5 h-3.5" /> Deactivate
                        </button>
                      </>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </main>
    </div>
  )
}
