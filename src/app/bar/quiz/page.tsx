'use client'

import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import Link from 'next/link'
import { useSearchParams } from 'next/navigation'
import { ArrowLeft, CheckCircle2, XCircle, ChevronRight, Trophy, Clock, RotateCcw, BookOpen } from 'lucide-react'
import {
  ALL_BAR_QUESTIONS,
  QUESTIONS_BY_SUBJECT,
  BAR_SUBJECTS,
} from '@/data/barQuestions'
import type { BarQuestion, BarSubject } from '@/data/barQuestions'

// ─── Helpers ─────────────────────────────────────────────────────────────────

function shuffle<T>(arr: T[]): T[] {
  const a = [...arr]
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]]
  }
  return a
}

function formatTime(seconds: number) {
  const m = Math.floor(seconds / 60)
  const s = seconds % 60
  return `${m}:${s.toString().padStart(2, '0')}`
}

const PASSING = 75 // percent

// ─── Score Screen ─────────────────────────────────────────────────────────────

function ScoreScreen({
  questions,
  answers,
  onRetry,
}: {
  questions: BarQuestion[]
  answers: Record<number, string>
  onRetry: () => void
}) {
  const total   = questions.length
  const correct = questions.filter((q, i) => answers[i] === q.answer).length
  const pct     = Math.round((correct / total) * 100)
  const passed  = pct >= PASSING

  // Per-subject breakdown
  const subjectStats: Record<string, { correct: number; total: number }> = {}
  questions.forEach((q, i) => {
    if (!subjectStats[q.subject]) subjectStats[q.subject] = { correct: 0, total: 0 }
    subjectStats[q.subject].total++
    if (answers[i] === q.answer) subjectStats[q.subject].correct++
  })

  return (
    <div className="min-h-screen bg-gray-50 flex flex-col">
      <header className="fixed top-0 left-0 right-0 z-50 bg-white border-b border-gray-200 px-4 py-4">
        <div className="max-w-3xl mx-auto flex items-center gap-3">
          <Link href="/" className="hover:opacity-75 transition-opacity">
            <h1 className="text-xl font-bold text-gray-900 leading-tight">PH-Law</h1>
            <p className="text-xs text-gray-500">Bar Exam Reviewer</p>
          </Link>
        </div>
      </header>

      <main className="max-w-3xl mx-auto px-4 pt-28 pb-16 w-full">
        <Link href="/bar" className="inline-flex items-center gap-1.5 text-sm text-gray-500 hover:text-blue-600 mb-6 transition-colors">
          <ArrowLeft className="w-4 h-4" /> Back to Bar Reviewer
        </Link>

        {/* Result card */}
        <div className={`rounded-2xl border p-8 mb-6 text-center ${passed ? 'bg-green-50 border-green-200' : 'bg-red-50 border-red-200'}`}>
          <div className={`inline-flex items-center justify-center w-16 h-16 rounded-full mb-4 ${passed ? 'bg-green-100' : 'bg-red-100'}`}>
            {passed
              ? <Trophy className="w-8 h-8 text-green-600" />
              : <XCircle className="w-8 h-8 text-red-500" />
            }
          </div>
          <p className={`text-5xl font-bold mb-2 ${passed ? 'text-green-700' : 'text-red-600'}`}>{pct}%</p>
          <p className={`text-lg font-semibold mb-1 ${passed ? 'text-green-800' : 'text-red-700'}`}>
            {passed ? '🎉 PASSED' : 'Not yet — keep reviewing'}
          </p>
          <p className="text-sm text-gray-500">{correct} correct out of {total} questions</p>
          {!passed && (
            <p className="text-xs text-red-600 mt-2">Passing score: {PASSING}% average, no subject below 50%</p>
          )}
        </div>

        {/* Subject breakdown */}
        {Object.keys(subjectStats).length > 1 && (
          <div className="bg-white rounded-xl border border-gray-200 p-5 mb-6">
            <h3 className="text-sm font-semibold text-gray-700 mb-4">Score by Subject</h3>
            <div className="space-y-3">
              {(Object.entries(subjectStats) as [BarSubject, { correct: number; total: number }][]).map(([subj, stat]) => {
                const meta   = BAR_SUBJECTS[subj]
                const spct   = Math.round((stat.correct / stat.total) * 100)
                const sfail  = spct < 50
                const spass  = spct >= PASSING
                return (
                  <div key={subj}>
                    <div className="flex items-center justify-between mb-1">
                      <span className="text-xs font-medium text-gray-600">
                        {meta.emoji} {meta.shortLabel}
                      </span>
                      <span className={`text-xs font-semibold ${sfail ? 'text-red-600' : spass ? 'text-green-600' : 'text-amber-600'}`}>
                        {stat.correct}/{stat.total} · {spct}%
                      </span>
                    </div>
                    <div className="w-full bg-gray-100 rounded-full h-1.5">
                      <div
                        className={`h-1.5 rounded-full transition-all ${sfail ? 'bg-red-400' : spass ? 'bg-green-500' : 'bg-amber-400'}`}
                        style={{ width: `${spct}%` }}
                      />
                    </div>
                  </div>
                )
              })}
            </div>
          </div>
        )}

        {/* Actions */}
        <div className="flex flex-col sm:flex-row gap-3">
          <button
            onClick={onRetry}
            className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-3 rounded-xl bg-blue-600 text-white text-sm font-semibold hover:bg-blue-700 transition-colors"
          >
            <RotateCcw className="w-4 h-4" /> Try Again
          </button>
          <Link
            href="/bar"
            className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-3 rounded-xl border border-gray-200 bg-white text-gray-700 text-sm font-medium hover:border-blue-300 transition-colors"
          >
            <BookOpen className="w-4 h-4" /> Choose Subject
          </Link>
        </div>
      </main>
    </div>
  )
}

// ─── Quiz Content ─────────────────────────────────────────────────────────────

function QuizContent() {
  const searchParams = useSearchParams()
  const subjectParam = searchParams.get('subject') as BarSubject | null
  const modeParam    = searchParams.get('mode') // 'quick' = 10 questions

  const [started,   setStarted]   = useState(false)
  const [qIdx,      setQIdx]      = useState(0)
  const [selected,  setSelected]  = useState<string | null>(null)
  const [revealed,  setRevealed]  = useState(false)
  const [answers,   setAnswers]   = useState<Record<number, string>>({})
  const [finished,  setFinished]  = useState(false)
  const [elapsed,   setElapsed]   = useState(0)
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null)

  // Build question set
  const questions = useMemo<BarQuestion[]>(() => {
    const pool = subjectParam
      ? (QUESTIONS_BY_SUBJECT[subjectParam] ?? ALL_BAR_QUESTIONS)
      : ALL_BAR_QUESTIONS
    const shuffled = shuffle(pool)
    return modeParam === 'quick' ? shuffled.slice(0, 10) : shuffled
  }, [subjectParam, modeParam])

  const q = questions[qIdx]
  const total = questions.length

  // Timer
  useEffect(() => {
    if (started && !finished) {
      timerRef.current = setInterval(() => setElapsed(e => e + 1), 1000)
    }
    return () => { if (timerRef.current) clearInterval(timerRef.current) }
  }, [started, finished])

  const handleStart = useCallback(() => {
    setStarted(true)
    setElapsed(0)
  }, [])

  const handleSelect = (choice: string) => {
    if (revealed) return
    setSelected(choice)
  }

  const handleSubmit = () => {
    if (!selected || revealed) return
    setRevealed(true)
    setAnswers(prev => ({ ...prev, [qIdx]: selected }))
  }

  const handleNext = () => {
    if (qIdx + 1 >= total) {
      setFinished(true)
      if (timerRef.current) clearInterval(timerRef.current)
    } else {
      setQIdx(i => i + 1)
      setSelected(null)
      setRevealed(false)
    }
  }

  const handleRetry = () => {
    setStarted(false)
    setQIdx(0)
    setSelected(null)
    setRevealed(false)
    setAnswers({})
    setFinished(false)
    setElapsed(0)
  }

  if (finished) {
    return <ScoreScreen questions={questions} answers={answers} onRetry={handleRetry} />
  }

  const meta = subjectParam ? BAR_SUBJECTS[subjectParam] : null
  const progress = Math.round((qIdx / total) * 100)
  const correct  = Object.entries(answers).filter(([i, a]) => questions[+i]?.answer === a).length

  // ── Start screen ──────────────────────────────────────────────────────────
  if (!started) {
    return (
      <div className="min-h-screen bg-gray-50">
        <header className="fixed top-0 left-0 right-0 z-50 bg-white border-b border-gray-200 px-4 py-4">
          <div className="max-w-3xl mx-auto flex items-center gap-3">
            <Link href="/" className="hover:opacity-75 transition-opacity">
              <h1 className="text-xl font-bold text-gray-900 leading-tight">PH-Law</h1>
              <p className="text-xs text-gray-500">Bar Exam Reviewer</p>
            </Link>
          </div>
        </header>
        <main className="max-w-3xl mx-auto px-4 pt-28 pb-16">
          <Link href="/bar" className="inline-flex items-center gap-1.5 text-sm text-gray-500 hover:text-blue-600 mb-6 transition-colors">
            <ArrowLeft className="w-4 h-4" /> Back
          </Link>
          <div className="bg-white rounded-2xl border border-gray-200 p-8 text-center">
            {meta && (
              <div className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-full text-sm font-medium mb-4 ${meta.color}`}>
                {meta.emoji} {meta.label}
              </div>
            )}
            <h2 className="text-2xl font-bold text-gray-900 mb-2">
              {modeParam === 'quick' ? 'Quick Quiz' : meta ? `${meta.label} Quiz` : 'Full Mock Exam'}
            </h2>
            <p className="text-sm text-gray-500 mb-6">
              {total} scenario-based MCQ questions · Passing: {PASSING}% average
            </p>
            <div className="flex flex-col sm:flex-row gap-3 justify-center items-center text-xs text-gray-500 mb-8">
              <span className="flex items-center gap-1"><BookOpen className="w-3.5 h-3.5" />{total} questions</span>
              <span className="flex items-center gap-1"><Clock className="w-3.5 h-3.5" />~{total} minutes</span>
              <span className="flex items-center gap-1"><Trophy className="w-3.5 h-3.5" />Pass at {PASSING}%</span>
            </div>
            <button
              onClick={handleStart}
              className="inline-flex items-center gap-2 px-8 py-3.5 rounded-xl bg-blue-600 text-white font-semibold hover:bg-blue-700 transition-colors shadow-sm text-sm"
            >
              Begin Quiz <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </main>
      </div>
    )
  }

  // ── Quiz screen ────────────────────────────────────────────────────────────
  const CHOICE_KEYS: Array<'A' | 'B' | 'C' | 'D'> = ['A', 'B', 'C', 'D']

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Sticky header with progress */}
      <header className="fixed top-0 left-0 right-0 z-50 bg-white border-b border-gray-200 px-4 py-3">
        <div className="max-w-3xl mx-auto">
          <div className="flex items-center justify-between mb-2">
            <div className="flex items-center gap-2">
              <Link href="/bar" className="text-gray-400 hover:text-gray-600 transition-colors">
                <ArrowLeft className="w-4 h-4" />
              </Link>
              <span className="text-sm font-medium text-gray-700">
                {meta ? `${meta.emoji} ${meta.shortLabel}` : '📚 All Subjects'}
              </span>
            </div>
            <div className="flex items-center gap-3 text-xs text-gray-500">
              <span className="flex items-center gap-1">
                <CheckCircle2 className="w-3.5 h-3.5 text-green-500" />
                {correct}
              </span>
              <span className="flex items-center gap-1">
                <Clock className="w-3.5 h-3.5" />
                {formatTime(elapsed)}
              </span>
              <span className="font-medium text-gray-700">{qIdx + 1}/{total}</span>
            </div>
          </div>
          {/* Progress bar */}
          <div className="w-full bg-gray-100 rounded-full h-1.5">
            <div
              className="bg-blue-500 h-1.5 rounded-full transition-all duration-300"
              style={{ width: `${progress}%` }}
            />
          </div>
        </div>
      </header>

      <main className="max-w-3xl mx-auto px-4 pt-28 pb-16">
        {/* Subject + difficulty badge */}
        <div className="flex items-center gap-2 mb-4">
          <span className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-medium ${BAR_SUBJECTS[q.subject].color}`}>
            {BAR_SUBJECTS[q.subject].emoji} {BAR_SUBJECTS[q.subject].shortLabel}
          </span>
          <span className={`inline-flex items-center px-2 py-0.5 rounded text-xs font-medium ${
            q.difficulty === 'easy'   ? 'bg-green-50 text-green-600' :
            q.difficulty === 'medium' ? 'bg-yellow-50 text-yellow-600' :
                                        'bg-red-50 text-red-600'
          }`}>
            {q.difficulty.charAt(0).toUpperCase() + q.difficulty.slice(1)}
          </span>
        </div>

        {/* Scenario box */}
        {q.scenario && (
          <div className="bg-gray-100 rounded-xl px-5 py-4 mb-5 border border-gray-200">
            <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-2">Facts</p>
            <p className="text-sm text-gray-800 leading-relaxed">{q.scenario}</p>
          </div>
        )}

        {/* Question */}
        <div className="bg-white rounded-xl border border-gray-200 p-5 mb-4">
          <p className="text-base font-semibold text-gray-900 leading-snug">{q.question}</p>
        </div>

        {/* Choices */}
        <div className="space-y-3 mb-6">
          {CHOICE_KEYS.map(key => {
            const text       = q.choices[key]
            const isSelected = selected === key
            const isCorrect  = key === q.answer
            const isWrong    = revealed && isSelected && !isCorrect

            let bg = 'bg-white border-gray-200 hover:border-blue-300 cursor-pointer'
            if (revealed) {
              if (isCorrect)  bg = 'bg-green-50 border-green-400 cursor-default'
              else if (isWrong) bg = 'bg-red-50 border-red-300 cursor-default'
              else              bg = 'bg-white border-gray-200 opacity-60 cursor-default'
            } else if (isSelected) {
              bg = 'bg-blue-50 border-blue-400 cursor-pointer'
            }

            return (
              <button
                key={key}
                onClick={() => handleSelect(key)}
                disabled={revealed}
                className={`w-full flex items-start gap-3 p-4 rounded-xl border text-left transition-all ${bg}`}
              >
                <span className={`shrink-0 w-6 h-6 rounded-full border-2 flex items-center justify-center text-xs font-bold mt-0.5 transition-colors ${
                  revealed && isCorrect  ? 'border-green-500 bg-green-500 text-white' :
                  revealed && isWrong   ? 'border-red-400   bg-red-400   text-white' :
                  isSelected             ? 'border-blue-500  bg-blue-500  text-white' :
                                           'border-gray-300  text-gray-500'
                }`}>
                  {key}
                </span>
                <span className="text-sm text-gray-800 leading-relaxed">{text}</span>
                {revealed && isCorrect && (
                  <CheckCircle2 className="w-4 h-4 text-green-500 shrink-0 mt-0.5 ml-auto" />
                )}
                {revealed && isWrong && (
                  <XCircle className="w-4 h-4 text-red-400 shrink-0 mt-0.5 ml-auto" />
                )}
              </button>
            )
          })}
        </div>

        {/* Submit / explanation */}
        {!revealed ? (
          <button
            onClick={handleSubmit}
            disabled={!selected}
            className="w-full py-3.5 rounded-xl bg-gray-900 text-white text-sm font-semibold hover:bg-gray-700 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
          >
            Submit Answer
          </button>
        ) : (
          <>
            {/* Explanation */}
            <div className="bg-blue-50 border border-blue-200 rounded-xl px-5 py-4 mb-4">
              <p className="text-xs font-semibold text-blue-700 uppercase tracking-wide mb-2">Explanation</p>
              <p className="text-sm text-blue-900 leading-relaxed">{q.explanation}</p>
            </div>
            {/* Next button */}
            <button
              onClick={handleNext}
              className="w-full py-3.5 rounded-xl bg-blue-600 text-white text-sm font-semibold hover:bg-blue-700 transition-colors flex items-center justify-center gap-2"
            >
              {qIdx + 1 >= total ? (
                <>See Results <Trophy className="w-4 h-4" /></>
              ) : (
                <>Next Question <ChevronRight className="w-4 h-4" /></>
              )}
            </button>
          </>
        )}
      </main>
    </div>
  )
}

// ─── Page export ──────────────────────────────────────────────────────────────

export default function QuizPage() {
  return (
    <Suspense fallback={
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="w-6 h-6 border-2 border-blue-500 border-t-transparent rounded-full animate-spin" />
      </div>
    }>
      <QuizContent />
    </Suspense>
  )
}
