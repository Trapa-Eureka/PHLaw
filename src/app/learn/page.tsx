import Link from 'next/link'
import { ArrowLeft, BookOpen, ChevronRight, Clock } from 'lucide-react'
import type { Metadata } from 'next'

export const metadata: Metadata = {
  title: 'Legal Literacy — Learn to Read Philippine Legal Documents · PH-Law',
  description: 'Step-by-step guides to reading Philippine court decisions, laws, contracts, and BIR regulations. Free legal literacy resource.',
}

const GUIDES = [
  {
    slug: 'court-decision',
    emoji: '⚖️',
    title: 'How to Read a Court Decision',
    subtitle: 'Supreme Court Jurisprudence',
    description: 'Understand the anatomy of a Philippine Supreme Court decision — from the GR number and ponente to the ratio decidendi.',
    steps: ['GR No. & Caption', 'Ponente & Division', 'Facts', 'Issues', 'Ruling', 'Ratio Decidendi'],
    duration: '8 min read',
    color: {
      bg: 'bg-blue-50',
      border: 'border-blue-200',
      badge: 'bg-blue-100 text-blue-700',
      hover: 'hover:border-blue-400',
      text: 'text-blue-700',
    },
  },
  {
    slug: 'philippine-law',
    emoji: '📜',
    title: 'How to Read a Philippine Law',
    subtitle: 'Republic Acts & Statutes',
    description: 'Navigate the structure of a Republic Act — short title, policy declaration, definitions, operative provisions, penalties, and effectivity.',
    steps: ['Short Title', 'Declaration of Policy', 'Definitions', 'Operative Provisions', 'Penalties', 'Effectivity'],
    duration: '7 min read',
    color: {
      bg: 'bg-indigo-50',
      border: 'border-indigo-200',
      badge: 'bg-indigo-100 text-indigo-700',
      hover: 'hover:border-indigo-400',
      text: 'text-indigo-700',
    },
  },
  {
    slug: 'contract',
    emoji: '📝',
    title: 'How to Read a Contract',
    subtitle: 'Agreements & Legal Documents',
    description: 'Identify the key clauses in any Philippine contract — parties, obligations, payment terms, termination, and the red flags to watch out for.',
    steps: ['Parties & Recitals', 'Definitions', 'Obligations', 'Payment Terms', 'Termination', 'Red Flags'],
    duration: '10 min read',
    color: {
      bg: 'bg-emerald-50',
      border: 'border-emerald-200',
      badge: 'bg-emerald-100 text-emerald-700',
      hover: 'hover:border-emerald-400',
      text: 'text-emerald-700',
    },
  },
  {
    slug: 'bir-regulation',
    emoji: '🧾',
    title: 'How to Read a BIR Regulation',
    subtitle: 'Revenue Regulations & Circulars',
    description: 'Decode BIR revenue regulations — understand the difference between RR, RMO, and RMC, and know what applies to your business.',
    steps: ['Type of Issuance', 'Coverage', 'Definitions', 'Substantive Rules', 'Penalties', 'Effectivity Date'],
    duration: '6 min read',
    color: {
      bg: 'bg-amber-50',
      border: 'border-amber-200',
      badge: 'bg-amber-100 text-amber-700',
      hover: 'hover:border-amber-400',
      text: 'text-amber-700',
    },
  },
]

export default function LearnPage() {
  return (
    <div className="min-h-screen bg-gray-50">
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
        <div className="bg-white rounded-2xl border border-gray-200 p-6 mb-8">
          <div className="flex items-center gap-3 mb-3">
            <BookOpen className="w-6 h-6 text-blue-600" />
            <h2 className="text-2xl font-bold text-gray-900">Legal Literacy</h2>
          </div>
          <p className="text-sm text-gray-500 max-w-2xl">
            You don&apos;t need to be a lawyer to understand Philippine legal documents.
            These step-by-step guides teach you how to read the documents that matter —
            court decisions, laws, contracts, and tax regulations.
          </p>
          <p className="text-xs text-gray-400 mt-3 italic">
            ℹ️ These guides are for legal literacy purposes only and do not constitute legal advice.
            Consult a licensed attorney for specific legal matters.
          </p>
        </div>

        {/* Guide cards */}
        <div className="grid sm:grid-cols-2 gap-5 mb-10">
          {GUIDES.map(guide => (
            <Link
              key={guide.slug}
              href={`/learn/${guide.slug}`}
              className={`group block rounded-2xl border ${guide.color.border} ${guide.color.bg} p-6 ${guide.color.hover} transition-all hover:shadow-md`}
            >
              <div className="flex items-start justify-between gap-3 mb-4">
                <div>
                  <span className="text-3xl">{guide.emoji}</span>
                </div>
                <span className={`text-xs px-2 py-1 rounded-full font-medium ${guide.color.badge}`}>
                  <Clock className="w-3 h-3 inline mr-1" />{guide.duration}
                </span>
              </div>
              <h3 className="text-base font-bold text-gray-900 mb-1">{guide.title}</h3>
              <p className={`text-xs font-semibold mb-2 ${guide.color.text}`}>{guide.subtitle}</p>
              <p className="text-sm text-gray-600 leading-relaxed mb-4">{guide.description}</p>

              {/* Step preview */}
              <div className="flex flex-wrap gap-1.5 mb-4">
                {guide.steps.map((step, i) => (
                  <span key={step} className="text-xs bg-white bg-opacity-70 border border-gray-200 px-2 py-0.5 rounded-full text-gray-600">
                    {i + 1}. {step}
                  </span>
                ))}
              </div>

              <div className={`flex items-center gap-1 text-xs font-semibold ${guide.color.text} group-hover:gap-2 transition-all`}>
                Start reading guide
                <ChevronRight className="w-3.5 h-3.5" />
              </div>
            </Link>
          ))}
        </div>

        {/* CTA row */}
        <div className="grid sm:grid-cols-2 gap-4">
          <Link
            href="/dictionary"
            className="flex items-center gap-4 bg-white rounded-xl border border-gray-200 p-4 hover:border-blue-300 hover:shadow-sm transition-all group"
          >
            <span className="text-2xl">📖</span>
            <div>
              <p className="text-sm font-semibold text-gray-800 group-hover:text-blue-700 transition-colors">Legal Dictionary</p>
              <p className="text-xs text-gray-400">Plain-English definitions of 60+ Philippine legal terms</p>
            </div>
            <ChevronRight className="w-4 h-4 text-gray-300 group-hover:text-blue-400 ml-auto shrink-0 transition-colors" />
          </Link>
          <Link
            href="/bar"
            className="flex items-center gap-4 bg-white rounded-xl border border-gray-200 p-4 hover:border-blue-300 hover:shadow-sm transition-all group"
          >
            <span className="text-2xl">🎓</span>
            <div>
              <p className="text-sm font-semibold text-gray-800 group-hover:text-blue-700 transition-colors">Bar Exam Practice</p>
              <p className="text-xs text-gray-400">MCQ reviewer · 8 subjects · Free</p>
            </div>
            <ChevronRight className="w-4 h-4 text-gray-300 group-hover:text-blue-400 ml-auto shrink-0 transition-colors" />
          </Link>
        </div>
      </main>
    </div>
  )
}
