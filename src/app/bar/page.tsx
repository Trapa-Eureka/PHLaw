import Link from 'next/link'
import { ArrowLeft, BookOpen, Trophy, Clock, ChevronRight, GraduationCap } from 'lucide-react'
import type { Metadata } from 'next'
import { BAR_SUBJECTS, ALL_BAR_QUESTIONS, QUESTIONS_BY_SUBJECT } from '@/data/barQuestions'
import type { BarSubject } from '@/data/barQuestions'

export const metadata: Metadata = {
  title: 'Philippine Bar Exam Reviewer — PH-Law',
  description: 'Practice for the Philippine Bar Examination with scenario-based MCQ questions covering all 8 subjects. Free bar review tool.',
}

const PASSING_SCORE = 75

export default function BarPage() {
  const subjects = Object.entries(BAR_SUBJECTS) as [BarSubject, typeof BAR_SUBJECTS[BarSubject]][]
  const totalQuestions = ALL_BAR_QUESTIONS.length

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <header className="fixed top-0 left-0 right-0 z-50 bg-white border-b border-gray-200 px-4 py-4">
        <div className="max-w-5xl mx-auto flex items-center gap-3">
          <Link href="/" className="hover:opacity-75 transition-opacity">
            <h1 className="text-xl font-bold text-gray-900 leading-tight">PH-Law</h1>
            <p className="text-xs text-gray-500">Philippine Laws, Cases & Issuances</p>
          </Link>
        </div>
      </header>

      <main className="max-w-5xl mx-auto px-4 pt-28 pb-16">
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 text-sm text-gray-500 hover:text-blue-600 mb-6 transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to Search
        </Link>

        {/* Hero */}
        <div className="bg-white rounded-2xl border border-gray-200 p-6 mb-6">
          <div className="flex flex-col sm:flex-row sm:items-center gap-4">
            <div className="flex-1">
              <div className="flex items-center gap-2 mb-2">
                <GraduationCap className="w-6 h-6 text-blue-600" />
                <h2 className="text-2xl font-bold text-gray-900">Bar Exam Reviewer</h2>
              </div>
              <p className="text-sm text-gray-500 mb-4">
                Practice with scenario-based multiple choice questions matching the format of the Philippine Bar Examination.
                Passing threshold: <strong>{PASSING_SCORE}% average</strong>, no subject below 50%.
              </p>
              <div className="flex flex-wrap gap-3 text-xs text-gray-500">
                <span className="flex items-center gap-1">
                  <BookOpen className="w-3.5 h-3.5" />
                  {totalQuestions} questions · 8 subjects
                </span>
                <span className="flex items-center gap-1">
                  <Clock className="w-3.5 h-3.5" />
                  ~1 minute per question
                </span>
                <span className="flex items-center gap-1">
                  <Trophy className="w-3.5 h-3.5" />
                  Passing: {PASSING_SCORE}%
                </span>
              </div>
            </div>
            <div className="flex flex-col gap-2 shrink-0">
              <Link
                href="/bar/quiz"
                className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-blue-600 text-white text-sm font-semibold hover:bg-blue-700 transition-colors shadow-sm"
              >
                Start Full Mock Exam
                <ChevronRight className="w-4 h-4" />
              </Link>
              <Link
                href="/bar/quiz?mode=quick"
                className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl border border-gray-200 bg-white text-gray-700 text-sm font-medium hover:border-blue-300 transition-colors"
              >
                Quick Quiz (10 questions)
              </Link>
            </div>
          </div>
        </div>

        {/* Info strip */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mb-8">
          <div className="bg-blue-50 border border-blue-100 rounded-xl px-4 py-3">
            <p className="text-xs font-semibold text-blue-700 uppercase tracking-wide mb-1">Format</p>
            <p className="text-sm text-blue-900">Scenario-based MCQ · 4 choices (A/B/C/D) — identical to actual Bar Exam format</p>
          </div>
          <div className="bg-green-50 border border-green-100 rounded-xl px-4 py-3">
            <p className="text-xs font-semibold text-green-700 uppercase tracking-wide mb-1">Explanations</p>
            <p className="text-sm text-green-900">Every question includes a detailed legal explanation citing applicable laws and jurisprudence</p>
          </div>
          <div className="bg-amber-50 border border-amber-100 rounded-xl px-4 py-3">
            <p className="text-xs font-semibold text-amber-700 uppercase tracking-wide mb-1">Score Breakdown</p>
            <p className="text-sm text-amber-900">After each session, see your score per subject and overall pass/fail result</p>
          </div>
        </div>

        {/* Subject cards */}
        <h3 className="text-sm font-semibold text-gray-500 uppercase tracking-wide mb-4">Practice by Subject</h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-10">
          {subjects.map(([key, meta]) => {
            const count = QUESTIONS_BY_SUBJECT[key].length
            return (
              <Link
                key={key}
                href={`/bar/quiz?subject=${key}`}
                className={`group flex items-center gap-4 p-4 bg-white rounded-xl border ${meta.borderColor} hover:shadow-md transition-all`}
              >
                <div className={`w-11 h-11 rounded-xl flex items-center justify-center text-xl shrink-0 ${meta.color}`}>
                  {meta.emoji}
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-semibold text-gray-800 leading-snug">{meta.label}</p>
                  <p className="text-xs text-gray-400 mt-0.5 line-clamp-1">{meta.description}</p>
                </div>
                <div className="text-right shrink-0">
                  <p className="text-lg font-bold text-gray-700">{count}</p>
                  <p className="text-xs text-gray-400">questions</p>
                </div>
                <ChevronRight className="w-4 h-4 text-gray-300 group-hover:text-blue-400 transition-colors shrink-0" />
              </Link>
            )
          })}
        </div>

        {/* Bar exam schedule note */}
        <div className="bg-gray-50 border border-gray-200 rounded-xl px-5 py-4 text-sm text-gray-600 leading-relaxed">
          <p className="font-semibold text-gray-700 mb-1">About the Philippine Bar Examination</p>
          <p>
            The Philippine Bar Exam is administered annually by the Supreme Court, typically in November.
            It covers <strong>8 subjects</strong> and requires a general weighted average of at least <strong>75%</strong>,
            with no subject scoring below <strong>50%</strong>. Since 2011, the exam has used a multiple-choice format
            with scenario-based questions testing both knowledge and application of law.
          </p>
        </div>
      </main>
    </div>
  )
}
