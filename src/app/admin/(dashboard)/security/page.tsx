'use client'

import { useEffect, useState, useCallback } from 'react'
import {
  Shield, AlertTriangle, Bug, Search, Filter,
  ChevronLeft, ChevronRight, RefreshCw,
} from 'lucide-react'

// ── Types ────────────────────────────────────────────────────────────────────

type LogRow = {
  id: string
  ip: string | null
  country: string | null
  city: string | null
  region: string | null
  method: string | null
  path: string | null
  user_agent: string | null
  attack_type: string | null
  matched_rule: string | null
  severity: string | null
  blocked_at: string | null
}

type Stats7d = {
  total: number
  byType: Record<string, number>
  bySeverity: Record<string, number>
}

type ApiResponse = {
  logs: LogRow[]
  total: number
  page: number
  limit: number
  stats7d: Stats7d
}

// ── Helpers ───────────────────────────────────────────────────────────────────

const SEVERITY_STYLES: Record<string, string> = {
  critical: 'bg-red-100 text-red-700 border-red-200',
  high:     'bg-orange-100 text-orange-700 border-orange-200',
  medium:   'bg-yellow-100 text-yellow-700 border-yellow-200',
  low:      'bg-blue-100 text-blue-600 border-blue-200',
}

const ATTACK_LABELS: Record<string, string> = {
  sql_injection:  'SQL Injection',
  xss:            'XSS',
  path_traversal: 'Path Traversal',
  path_scan:      'Path Scan',
  bad_bot:        'Bad Bot',
}

function SeverityBadge({ sev }: { sev: string | null }) {
  const s = sev ?? 'unknown'
  const cls = SEVERITY_STYLES[s] ?? 'bg-gray-100 text-gray-600 border-gray-200'
  return (
    <span className={`text-xs font-semibold px-2 py-0.5 rounded border uppercase tracking-wide ${cls}`}>
      {s}
    </span>
  )
}

function fmt(dt: string | null) {
  if (!dt) return '—'
  return new Date(dt).toLocaleString('en-PH', {
    month: 'short', day: '2-digit',
    hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false,
  })
}

function fmtIp(ip: string | null) {
  if (!ip) return '—'
  if (ip === '::1' || ip === '127.0.0.1') return 'localhost'
  return ip
}

// ── Component ─────────────────────────────────────────────────────────────────

export default function SecurityPage() {
  const [data, setData]           = useState<ApiResponse | null>(null)
  const [loading, setLoading]     = useState(true)
  const [page, setPage]           = useState(1)
  const [filterType, setFilterType] = useState('')
  const [filterSev, setFilterSev] = useState('')

  const fetchData = useCallback(async () => {
    setLoading(true)
    try {
      const params = new URLSearchParams({ page: String(page) })
      if (filterType) params.set('type', filterType)
      if (filterSev)  params.set('severity', filterSev)
      const res = await fetch(`/api/admin/security?${params}`)
      if (res.ok) setData(await res.json())
    } finally {
      setLoading(false)
    }
  }, [page, filterType, filterSev])

  useEffect(() => { fetchData() }, [fetchData])

  const totalPages = data ? Math.ceil(data.total / data.limit) : 1

  // ── Stats bar ──
  const stats = data?.stats7d
  const statCards = [
    { label: 'Total (7d)',  value: stats?.total ?? '—',              color: 'text-gray-800' },
    { label: 'Critical',    value: stats?.bySeverity?.critical ?? 0, color: 'text-red-600' },
    { label: 'High',        value: stats?.bySeverity?.high ?? 0,     color: 'text-orange-500' },
    { label: 'SQL Inject',  value: stats?.byType?.sql_injection ?? 0, color: 'text-purple-600' },
    { label: 'XSS',         value: stats?.byType?.xss ?? 0,          color: 'text-pink-600' },
    { label: 'Path Scan',   value: stats?.byType?.path_scan ?? 0,    color: 'text-yellow-600' },
    { label: 'Bad Bot',     value: stats?.byType?.bad_bot ?? 0,      color: 'text-blue-500' },
  ]

  return (
    <div className="p-6 space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Shield className="w-5 h-5 text-red-600" />
          <h1 className="text-xl font-bold text-gray-900">Security Logs</h1>
          <span className="text-xs text-gray-400 font-normal ml-1">공격 감지 기록</span>
        </div>
        <button
          onClick={fetchData}
          disabled={loading}
          className="flex items-center gap-1.5 text-xs text-gray-500 hover:text-gray-800 border border-gray-200 rounded px-2.5 py-1.5 hover:bg-gray-50 transition-colors"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
          Refresh
        </button>
      </div>

      {/* Stats bar */}
      <div className="grid grid-cols-4 sm:grid-cols-7 gap-3">
        {statCards.map(s => (
          <div key={s.label} className="bg-white border border-gray-200 rounded-lg px-3 py-2.5 text-center">
            <p className={`text-xl font-bold ${s.color}`}>{s.value}</p>
            <p className="text-xs text-gray-400 mt-0.5">{s.label}</p>
          </div>
        ))}
      </div>

      {/* Filters */}
      <div className="flex flex-wrap gap-3 items-center bg-white border border-gray-200 rounded-lg p-3">
        <Filter className="w-4 h-4 text-gray-400 shrink-0" />
        <div className="flex items-center gap-1.5">
          <label className="text-xs text-gray-500">Attack type</label>
          <select
            value={filterType}
            onChange={e => { setFilterType(e.target.value); setPage(1) }}
            className="text-xs border border-gray-200 rounded px-2 py-1 bg-white text-gray-700 focus:outline-none focus:border-blue-400"
          >
            <option value="">All types</option>
            {Object.entries(ATTACK_LABELS).map(([v, l]) => (
              <option key={v} value={v}>{l}</option>
            ))}
          </select>
        </div>
        <div className="flex items-center gap-1.5">
          <label className="text-xs text-gray-500">Severity</label>
          <select
            value={filterSev}
            onChange={e => { setFilterSev(e.target.value); setPage(1) }}
            className="text-xs border border-gray-200 rounded px-2 py-1 bg-white text-gray-700 focus:outline-none focus:border-blue-400"
          >
            <option value="">All</option>
            <option value="critical">Critical</option>
            <option value="high">High</option>
            <option value="medium">Medium</option>
            <option value="low">Low</option>
          </select>
        </div>
        {(filterType || filterSev) && (
          <button
            onClick={() => { setFilterType(''); setFilterSev(''); setPage(1) }}
            className="text-xs text-blue-600 hover:underline"
          >
            Clear filters
          </button>
        )}
        <span className="ml-auto text-xs text-gray-400">
          {loading ? 'Loading…' : `${data?.total ?? 0} total events`}
        </span>
      </div>

      {/* Table */}
      <div className="bg-white border border-gray-200 rounded-lg overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-gray-50 border-b border-gray-200">
              <tr>
                {['Time', 'IP', 'Geo', 'Method', 'Attack Type', 'Severity', 'Path', 'Rule'].map(h => (
                  <th key={h} className="px-3 py-2.5 text-left text-xs font-semibold text-gray-500 whitespace-nowrap">
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {loading ? (
                <tr>
                  <td colSpan={8} className="px-4 py-8 text-center text-sm text-gray-400">
                    Loading…
                  </td>
                </tr>
              ) : !data?.logs.length ? (
                <tr>
                  <td colSpan={8} className="px-4 py-8 text-center text-sm text-gray-400">
                    <div className="flex flex-col items-center gap-2">
                      <Shield className="w-8 h-8 text-green-400" />
                      <span>No attacks detected — all clear!</span>
                    </div>
                  </td>
                </tr>
              ) : (
                data.logs.map(row => (
                  <tr key={row.id} className="hover:bg-gray-50 transition-colors">
                    <td className="px-3 py-2 text-xs text-gray-500 whitespace-nowrap">
                      {fmt(row.blocked_at)}
                    </td>
                    <td className="px-3 py-2 text-xs font-mono text-gray-700 whitespace-nowrap">
                      {fmtIp(row.ip)}
                      {(row.ip === '::1' || row.ip === '127.0.0.1') && (
                        <span className="ml-1 text-gray-400 font-sans text-[10px]">(dev)</span>
                      )}
                    </td>
                    <td className="px-3 py-2 text-xs text-gray-500 whitespace-nowrap">
                      {[row.country, row.city].filter(Boolean).join(' / ') || '—'}
                      {row.region && (
                        <span className="text-gray-400 ml-1">({row.region})</span>
                      )}
                    </td>
                    <td className="px-3 py-2 text-xs font-mono text-gray-600">
                      {row.method ?? 'GET'}
                    </td>
                    <td className="px-3 py-2 text-xs whitespace-nowrap">
                      <span className="flex items-center gap-1">
                        {(row.attack_type === 'sql_injection' || row.attack_type === 'xss') && (
                          <AlertTriangle className="w-3 h-3 text-red-500 shrink-0" />
                        )}
                        {row.attack_type === 'bad_bot' && (
                          <Bug className="w-3 h-3 text-blue-400 shrink-0" />
                        )}
                        {row.attack_type === 'path_scan' && (
                          <Search className="w-3 h-3 text-yellow-500 shrink-0" />
                        )}
                        {ATTACK_LABELS[row.attack_type ?? ''] ?? row.attack_type ?? '—'}
                      </span>
                    </td>
                    <td className="px-3 py-2">
                      <SeverityBadge sev={row.severity} />
                    </td>
                    <td className="px-3 py-2 text-xs text-gray-600 max-w-xs truncate" title={row.path ?? ''}>
                      {row.path ?? '—'}
                    </td>
                    <td className="px-3 py-2 text-xs font-mono text-gray-400 max-w-[180px] truncate" title={row.matched_rule ?? ''}>
                      {row.matched_rule ?? '—'}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        {totalPages > 1 && (
          <div className="border-t border-gray-200 px-4 py-3 flex items-center justify-between">
            <span className="text-xs text-gray-500">
              Page {page} of {totalPages}
            </span>
            <div className="flex gap-2">
              <button
                onClick={() => setPage(p => Math.max(1, p - 1))}
                disabled={page <= 1}
                className="p-1.5 rounded border border-gray-200 text-gray-500 hover:bg-gray-50 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>
              <button
                onClick={() => setPage(p => Math.min(totalPages, p + 1))}
                disabled={page >= totalPages}
                className="p-1.5 rounded border border-gray-200 text-gray-500 hover:bg-gray-50 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
