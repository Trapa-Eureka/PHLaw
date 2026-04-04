'use client'

import { useState } from 'react'
import Link from 'next/link'
import { ArrowLeft, Send, Scale, FileText, Lightbulb, AlertTriangle, LogIn } from 'lucide-react'

type Citation = { type: 'law' | 'case'; id: string; title: string; refNo: string | null }

const EXAMPLE_QUESTIONS = [
  "Can a landlord increase rent more than 7% per year?",
  "What are the grounds for annulment of marriage in the Philippines?",
  "How long can a foreigner stay in the Philippines without a visa?",
  "What is the minimum wage under Philippine labor law?",
  "Can a foreigner own land in the Philippines?",
  "What are the penalties for cyberlibel under RA 10175?",
]

export default function AskPage() {
  const [question, setQuestion]   = useState('')
  const [answer, setAnswer]       = useState('')
  const [citations, setCitations] = useState<Citation[]>([])
  const [loading, setLoading]     = useState(false)
  const [error, setError]         = useState('')
  const [asked, setAsked]         = useState(false)
  const [remaining, setRemaining] = useState<number | null>(null)
  const [limit, setLimit]         = useState<number>(3)
  const [isLoggedIn, setIsLoggedIn] = useState(false)
  const [limitReached, setLimitReached] = useState(false)

  async function handleAsk() {
    if (!question.trim() || loading) return
    setLoading(true)
    setError('')
    setAnswer('')
    setCitations([])
    setAsked(true)
    setLimitReached(false)

    try {
      const res  = await fetch('/api/ask', {
        method:  'POST',
        headers: { 'Content-Type': 'application/json' },
        body:    JSON.stringify({ question: question.trim() }),
      })
      const data = await res.json()

      if (res.status === 429 && data.error === 'daily_limit') {
        setLimitReached(true)
        setLimit(data.limit ?? 3)
        setIsLoggedIn(data.isLoggedIn ?? false)
        setRemaining(0)
      } else if (!res.ok) {
        setError(data.error ?? 'Something went wrong.')
      } else {
        setAnswer(data.answer)
        setCitations(data.citations ?? [])
        setRemaining(data.remaining ?? null)
        setLimit(data.limit ?? 3)
        setIsLoggedIn(data.isLoggedIn ?? false)
      }
    } catch {
      setError('Network error. Please try again.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <header className="fixed top-0 left-0 right-0 z-50 bg-white border-b border-gray-200 px-4 py-4">
        <div className="max-w-3xl mx-auto flex items-center gap-3">
          <Link href="/" className="hover:opacity-75 transition-opacity">
            <h1 className="text-xl font-bold text-gray-900 leading-tight">PH-Law</h1>
            <p className="text-xs text-gray-500">Philippine Laws, Cases & Issuances</p>
          </Link>
        </div>
      </header>

      <div className="max-w-3xl mx-auto px-4 pt-32 pb-16">
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 text-sm text-gray-500 hover:text-blue-600 mb-6 transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to Search
        </Link>

        {/* 헤더 */}
        <div className="mb-8">
          <div className="flex items-center gap-3 mb-2">
            <Lightbulb className="w-6 h-6 text-amber-500" />
            <h2 className="text-2xl font-bold text-gray-900">Ask AI</h2>
            <span className="text-xs bg-amber-100 text-amber-700 px-2 py-0.5 rounded font-medium">Beta</span>
          </div>
          <p className="text-sm text-gray-500">
            Ask questions about Philippine law in plain English. Answers are based on laws and cases in the PH-Law database.
          </p>
        </div>

        {/* 면책 배너 */}
        <div className="flex items-start gap-2.5 bg-amber-50 border border-amber-200 rounded-lg px-4 py-3 mb-6">
          <AlertTriangle className="w-4 h-4 text-amber-500 shrink-0 mt-0.5" />
          <p className="text-xs text-amber-700 leading-relaxed">
            <strong>Not legal advice.</strong> AI answers are for general information only. For your specific situation, consult a licensed Philippine attorney.
          </p>
        </div>

        {/* 일일 제한 도달 시 CTA */}
        {limitReached && (
          <div className="bg-blue-50 border border-blue-200 rounded-xl px-5 py-5 mb-6">
            <div className="flex items-center gap-2 mb-2">
              <LogIn className="w-4 h-4 text-blue-600" />
              <p className="text-sm font-semibold text-blue-800">
                {isLoggedIn
                  ? `You've used all ${limit} free questions today.`
                  : `You've used all ${limit} free questions today.`}
              </p>
            </div>
            <p className="text-xs text-blue-700 mb-4 leading-relaxed">
              {isLoggedIn
                ? 'Your daily allowance resets at midnight. Come back tomorrow for more questions.'
                : `Sign up for free to get ${LIMIT_LOGGEDIN} questions per day — more than 3× the free limit.`}
            </p>
            {!isLoggedIn && (
              <div className="flex gap-2">
                <Link
                  href="/signup"
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-blue-600 text-white text-xs font-medium hover:bg-blue-700 transition-colors"
                >
                  <LogIn className="w-3.5 h-3.5" />
                  Sign up — it&apos;s free
                </Link>
                <Link
                  href="/login"
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-blue-300 text-blue-700 text-xs font-medium hover:bg-blue-100 transition-colors"
                >
                  Log in
                </Link>
              </div>
            )}
          </div>
        )}

        {/* 질문 입력 */}
        <div className="bg-white rounded-xl border border-gray-200 p-4 mb-6">
          <textarea
            value={question}
            onChange={e => setQuestion(e.target.value)}
            onKeyDown={e => { if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) handleAsk() }}
            placeholder="e.g., Can a landlord increase rent more than 7% per year?"
            className="w-full text-sm text-gray-900 placeholder-gray-400 resize-none border-none outline-none leading-relaxed"
            rows={3}
            maxLength={500}
          />
          <div className="flex items-center justify-between mt-3 pt-3 border-t border-gray-100">
            <span className="text-xs text-gray-400">{question.length}/500 · Cmd+Enter to send</span>
            <button
              onClick={handleAsk}
              disabled={!question.trim() || loading}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-gray-900 text-white text-xs font-medium hover:bg-gray-700 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
            >
              {loading ? (
                <div className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />
              ) : (
                <Send className="w-3.5 h-3.5" />
              )}
              {loading ? 'Thinking…' : 'Ask'}
            </button>
          </div>
        </div>

        {/* 예시 질문 */}
        {!asked && (
          <div>
            <p className="text-xs font-semibold text-gray-400 uppercase tracking-wide mb-3">Example Questions</p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {EXAMPLE_QUESTIONS.map(q => (
                <button
                  key={q}
                  onClick={() => setQuestion(q)}
                  className="text-left text-xs text-gray-600 bg-white border border-gray-200 rounded-lg px-3 py-2.5 hover:border-blue-300 hover:text-blue-700 transition-all leading-relaxed"
                >
                  {q}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* 로딩 */}
        {loading && (
          <div className="bg-white rounded-xl border border-gray-200 p-6 text-center">
            <div className="w-6 h-6 border-2 border-amber-500 border-t-transparent rounded-full animate-spin mx-auto mb-3" />
            <p className="text-sm text-gray-400">Searching Philippine laws and cases…</p>
          </div>
        )}

        {/* 에러 */}
        {error && (
          <div className="bg-red-50 border border-red-200 rounded-xl px-4 py-3">
            <p className="text-sm text-red-700">{error}</p>
          </div>
        )}

        {/* 답변 */}
        {answer && (
          <div className="space-y-4">
            <div className="bg-white rounded-xl border border-gray-200 p-6">
              <div className="flex items-center gap-2 mb-4">
                <Lightbulb className="w-4 h-4 text-amber-500" />
                <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide">AI Answer</p>
              </div>
              <p className="text-sm text-gray-800 leading-relaxed whitespace-pre-wrap">{answer}</p>
            </div>

            {/* 남은 횟수 표시 */}
            {remaining !== null && (
              <div className={`flex items-center justify-between rounded-lg px-4 py-2.5 text-xs ${
                remaining === 0
                  ? 'bg-orange-50 border border-orange-200 text-orange-700'
                  : remaining === 1
                    ? 'bg-yellow-50 border border-yellow-200 text-yellow-700'
                    : 'bg-gray-50 border border-gray-200 text-gray-500'
              }`}>
                <span>
                  {remaining === 0
                    ? `Today's free questions used up (${limit}/${limit})`
                    : `${remaining} free question${remaining !== 1 ? 's' : ''} remaining today`}
                </span>
                {!isLoggedIn && (
                  <Link href="/signup" className="font-medium underline underline-offset-2 hover:opacity-80 ml-3 shrink-0">
                    Sign up for {LIMIT_LOGGEDIN}/day →
                  </Link>
                )}
              </div>
            )}

            {/* 인용 법령/판례 */}
            {citations.length > 0 && (
              <div>
                <p className="text-xs font-semibold text-gray-400 uppercase tracking-wide mb-3">Referenced in PH-Law</p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {citations.map(c => (
                    <Link
                      key={c.id}
                      href={c.type === 'law' ? `/law/${c.id}` : `/case/${c.id}`}
                      className="flex items-start gap-2 bg-white border border-gray-200 rounded-lg px-3 py-2.5 hover:border-blue-300 hover:shadow-sm transition-all"
                    >
                      {c.type === 'law'
                        ? <Scale    className="w-3.5 h-3.5 text-blue-500  shrink-0 mt-0.5" />
                        : <FileText className="w-3.5 h-3.5 text-green-500 shrink-0 mt-0.5" />
                      }
                      <div className="min-w-0">
                        {c.refNo && (
                          <span className={`inline-block text-xs font-mono font-medium mb-0.5 ${c.type === 'law' ? 'text-blue-700' : 'text-green-700'}`}>
                            {c.refNo}
                          </span>
                        )}
                        <p className="text-xs text-gray-700 leading-snug line-clamp-2">{c.title}</p>
                      </div>
                    </Link>
                  ))}
                </div>
              </div>
            )}

            {/* 다시 질문 */}
            <button
              onClick={() => { setAsked(false); setAnswer(''); setCitations([]); setQuestion(''); setRemaining(null) }}
              className="text-xs text-gray-400 hover:text-blue-600 transition-colors"
            >
              ← Ask another question
            </button>
          </div>
        )}
      </div>
    </div>
  )
}

const LIMIT_LOGGEDIN = 10
