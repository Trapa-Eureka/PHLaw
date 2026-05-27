'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import {
  ArrowLeft, BarChart3, MessageSquare, FileSearch, ShieldCheck,
  GitCompare, BookOpen, ThumbsUp, ThumbsDown, TrendingUp, Loader2,
} from 'lucide-react'
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Cell,
} from 'recharts'

interface UsageData {
  ask:        { total: number; week: number; today: number }
  contract:   { total: number; week: number }
  compliance: { total: number; week: number }
  compare:    { total: number; week: number }
  summarize:  { total: number; week: number }
}

interface FeedbackData {
  [feature: string]: { up: number; down: number }
}

interface AnalyticsData {
  usage: UsageData
  feedback: FeedbackData
  topQuestions: { question: string; count: number }[]
  topDocs: { id: string; title: string; type: string; count: number }[]
  topPairs: { a: string; b: string; count: number }[]
  topSectors: { sector: string; count: number }[]
}

const COLORS = ['#3b82f6', '#8b5cf6', '#f59e0b', '#10b981', '#ef4444', '#ec4899', '#06b6d4', '#84cc16']

export default function AdminAnalyticsPage() {
  const [data, setData]       = useState<AnalyticsData | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError]     = useState('')

  useEffect(() => {
    // M23: AbortController — 언마운트 후 setState 호출 방지
    const controller = new AbortController()
    fetch('/api/admin/analytics', { signal: controller.signal })
      .then(r => {
        if (r.status === 401) throw new Error('Unauthorized')
        return r.json()
      })
      .then(setData)
      .catch(e => { if (e.name !== 'AbortError') setError(e.message) })
      .finally(() => { if (!controller.signal.aborted) setLoading(false) })
    return () => controller.abort()
  }, [])

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <Loader2 className="w-6 h-6 animate-spin text-gray-400" />
      </div>
    )
  }

  if (error === 'Unauthorized') {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <p className="text-gray-500 mb-2">Admin session required.</p>
          <Link href="/admin" className="text-blue-600 underline text-sm">Go to login</Link>
        </div>
      </div>
    )
  }

  if (!data) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <p className="text-red-500">{error || 'Failed to load analytics'}</p>
      </div>
    )
  }

  const { usage, feedback, topQuestions, topDocs, topPairs, topSectors } = data

  const usageChart = [
    { name: 'Ask AI',       total: usage.ask.total,        week: usage.ask.week },
    { name: 'Contract',     total: usage.contract.total,   week: usage.contract.week },
    { name: 'Compliance',   total: usage.compliance.total, week: usage.compliance.week },
    { name: 'Compare',      total: usage.compare.total,    week: usage.compare.week },
    { name: 'Summarize',    total: usage.summarize.total,  week: usage.summarize.week },
  ]

  const feedbackFeatures = Object.entries(feedback)
  const totalFeedback = feedbackFeatures.reduce((s, [, f]) => s + f.up + f.down, 0)

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="max-w-6xl mx-auto px-4 py-8">
        {/* Header */}
        <div className="flex items-center gap-3 mb-8">
          <Link href="/admin" className="p-2 hover:bg-gray-100 rounded-lg">
            <ArrowLeft className="w-4 h-4 text-gray-500" />
          </Link>
          <BarChart3 className="w-5 h-5 text-blue-600" />
          <h1 className="text-xl font-bold text-gray-900">AI Analytics Dashboard</h1>
        </div>

        {/* Usage Overview Cards */}
        <div className="grid grid-cols-2 md:grid-cols-5 gap-3 mb-8">
          <UsageCard icon={<MessageSquare className="w-4 h-4" />} label="Ask AI" total={usage.ask.total} week={usage.ask.week} today={usage.ask.today} color="blue" />
          <UsageCard icon={<FileSearch className="w-4 h-4" />} label="Contract" total={usage.contract.total} week={usage.contract.week} color="purple" />
          <UsageCard icon={<ShieldCheck className="w-4 h-4" />} label="Compliance" total={usage.compliance.total} week={usage.compliance.week} color="amber" />
          <UsageCard icon={<GitCompare className="w-4 h-4" />} label="Compare" total={usage.compare.total} week={usage.compare.week} color="green" />
          <UsageCard icon={<BookOpen className="w-4 h-4" />} label="Summarize" total={usage.summarize.total} week={usage.summarize.week} color="rose" />
        </div>

        {/* Chart: Total vs This Week */}
        <div className="bg-white rounded-xl border border-gray-200 p-5 mb-8">
          <h2 className="text-sm font-semibold text-gray-700 mb-4 flex items-center gap-2">
            <TrendingUp className="w-4 h-4" /> Usage — Total vs This Week
          </h2>
          <ResponsiveContainer width="100%" height={250}>
            <BarChart data={usageChart} barGap={4}>
              <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
              <XAxis dataKey="name" tick={{ fontSize: 12, fill: '#6b7280' }} />
              <YAxis tick={{ fontSize: 12, fill: '#6b7280' }} />
              <Tooltip contentStyle={{ fontSize: 12 }} />
              <Bar dataKey="total" name="Total" fill="#93c5fd" radius={[4, 4, 0, 0]} />
              <Bar dataKey="week" name="This Week" fill="#3b82f6" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>

        <div className="grid md:grid-cols-2 gap-6 mb-8">
          {/* Feedback Summary */}
          <div className="bg-white rounded-xl border border-gray-200 p-5">
            <h2 className="text-sm font-semibold text-gray-700 mb-4 flex items-center gap-2">
              <ThumbsUp className="w-4 h-4" /> User Feedback ({totalFeedback} total)
            </h2>
            {feedbackFeatures.length === 0 ? (
              <p className="text-sm text-gray-400">No feedback data yet.</p>
            ) : (
              <div className="space-y-3">
                {feedbackFeatures.map(([feature, fb]) => {
                  const total = fb.up + fb.down
                  const pct = total > 0 ? Math.round(100 * fb.up / total) : 0
                  return (
                    <div key={feature}>
                      <div className="flex items-center justify-between text-sm mb-1">
                        <span className="text-gray-700 capitalize">{feature.replace('_', ' ')}</span>
                        <span className="text-gray-500 text-xs">
                          <ThumbsUp className="w-3 h-3 inline text-green-500" /> {fb.up}
                          {' '}
                          <ThumbsDown className="w-3 h-3 inline text-red-400" /> {fb.down}
                          {' '}({pct}% positive)
                        </span>
                      </div>
                      <div className="w-full h-2 bg-gray-100 rounded-full overflow-hidden">
                        <div className="h-full bg-green-400 rounded-full" style={{ width: `${pct}%` }} />
                      </div>
                    </div>
                  )
                })}
              </div>
            )}
          </div>

          {/* Top Sectors (Compliance) */}
          <div className="bg-white rounded-xl border border-gray-200 p-5">
            <h2 className="text-sm font-semibold text-gray-700 mb-4 flex items-center gap-2">
              <ShieldCheck className="w-4 h-4" /> Top Business Sectors (Compliance)
            </h2>
            {topSectors.length === 0 ? (
              <p className="text-sm text-gray-400">No compliance data yet.</p>
            ) : (
              <ResponsiveContainer width="100%" height={200}>
                <BarChart data={topSectors} layout="vertical">
                  <CartesianGrid strokeDasharray="3 3" stroke="#f0f0f0" />
                  <XAxis type="number" tick={{ fontSize: 11, fill: '#6b7280' }} />
                  <YAxis dataKey="sector" type="category" tick={{ fontSize: 11, fill: '#6b7280' }} width={120} />
                  <Tooltip contentStyle={{ fontSize: 12 }} />
                  <Bar dataKey="count" radius={[0, 4, 4, 0]}>
                    {topSectors.map((_, i) => <Cell key={i} fill={COLORS[i % COLORS.length]} />)}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>

        <div className="grid md:grid-cols-2 gap-6 mb-8">
          {/* Top Questions */}
          <div className="bg-white rounded-xl border border-gray-200 p-5">
            <h2 className="text-sm font-semibold text-gray-700 mb-4 flex items-center gap-2">
              <MessageSquare className="w-4 h-4" /> Top Questions (Ask AI)
            </h2>
            {topQuestions.length === 0 ? (
              <p className="text-sm text-gray-400">No question data yet.</p>
            ) : (
              <ol className="space-y-2">
                {topQuestions.map((q, i) => (
                  <li key={q.question.slice(0, 40)} className="flex items-start gap-2 text-sm">
                    <span className="text-xs text-gray-400 font-mono mt-0.5 shrink-0 w-5 text-right">{i + 1}.</span>
                    <span className="text-gray-700 flex-1 line-clamp-2">{q.question}</span>
                    <span className="text-xs text-gray-400 shrink-0 bg-gray-100 px-1.5 py-0.5 rounded">{q.count}x</span>
                  </li>
                ))}
              </ol>
            )}
          </div>

          {/* Top Summarized Docs */}
          <div className="bg-white rounded-xl border border-gray-200 p-5">
            <h2 className="text-sm font-semibold text-gray-700 mb-4 flex items-center gap-2">
              <BookOpen className="w-4 h-4" /> Most Summarized Documents
            </h2>
            {topDocs.length === 0 ? (
              <p className="text-sm text-gray-400">No summarize data yet.</p>
            ) : (
              <ol className="space-y-2">
                {topDocs.map((d, i) => (
                  <li key={d.id ?? `doc-${i}`} className="flex items-start gap-2 text-sm">
                    <span className="text-xs text-gray-400 font-mono mt-0.5 shrink-0 w-5 text-right">{i + 1}.</span>
                    <span className="text-gray-700 flex-1 line-clamp-1">{d.title || d.id}</span>
                    <span className="text-xs text-gray-400 shrink-0 bg-gray-100 px-1.5 py-0.5 rounded">{d.count}x</span>
                  </li>
                ))}
              </ol>
            )}
          </div>
        </div>

        {/* Top Compare Pairs */}
        <div className="bg-white rounded-xl border border-gray-200 p-5 mb-8">
          <h2 className="text-sm font-semibold text-gray-700 mb-4 flex items-center gap-2">
            <GitCompare className="w-4 h-4" /> Most Compared Document Pairs
          </h2>
          {topPairs.length === 0 ? (
            <p className="text-sm text-gray-400">No compare data yet.</p>
          ) : (
            <div className="space-y-2">
              {topPairs.map((p, i) => (
                <div key={`${p.a}||${p.b}`} className="flex items-center gap-3 text-sm bg-gray-50 rounded-lg px-3 py-2">
                  <span className="text-xs text-gray-400 font-mono shrink-0 w-5 text-right">{i + 1}.</span>
                  <span className="text-gray-700 flex-1 truncate">{p.a}</span>
                  <span className="text-xs text-gray-400">vs</span>
                  <span className="text-gray-700 flex-1 truncate">{p.b}</span>
                  <span className="text-xs text-gray-400 shrink-0 bg-gray-200 px-1.5 py-0.5 rounded">{p.count}x</span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

// ── Sub-components ──

function UsageCard({ icon, label, total, week, today, color }: {
  icon: React.ReactNode; label: string; total: number; week: number; today?: number
  color: 'blue' | 'purple' | 'amber' | 'green' | 'rose'
}) {
  const bg: Record<string, string> = {
    blue: 'bg-blue-50 border-blue-200', purple: 'bg-purple-50 border-purple-200',
    amber: 'bg-amber-50 border-amber-200', green: 'bg-green-50 border-green-200',
    rose: 'bg-rose-50 border-rose-200',
  }
  const text: Record<string, string> = {
    blue: 'text-blue-700', purple: 'text-purple-700', amber: 'text-amber-700',
    green: 'text-green-700', rose: 'text-rose-700',
  }
  return (
    <div className={`rounded-xl border p-4 ${bg[color]}`}>
      <div className={`flex items-center gap-1.5 mb-2 ${text[color]}`}>
        {icon}
        <span className="text-xs font-semibold">{label}</span>
      </div>
      <p className={`text-2xl font-bold ${text[color]}`}>{total.toLocaleString()}</p>
      <div className="flex gap-3 mt-1">
        <span className="text-xs text-gray-500">Week: {week}</span>
        {today !== undefined && <span className="text-xs text-gray-500">Today: {today}</span>}
      </div>
    </div>
  )
}
