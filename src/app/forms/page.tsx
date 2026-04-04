'use client'

import Link from 'next/link'
import { useState } from 'react'
import { ArrowLeft, FileText, ArrowRight } from 'lucide-react'
import { FORM_TEMPLATES } from '@/data/formTemplates'

const TABS = [
  { key: 'all',        label: 'All' },
  { key: 'legal',      label: 'Legal' },
  { key: 'business',   label: 'Business' },
  { key: 'property',   label: 'Property' },
  { key: 'employment', label: 'Employment' },
] as const

type TabKey = (typeof TABS)[number]['key']

const CATEGORY_LABEL: Record<string, string> = {
  property:   'Property',
  employment: 'Employment',
  legal:      'Legal',
  business:   'Business',
}

const CATEGORY_COLOR: Record<string, string> = {
  property:   'bg-emerald-100 text-emerald-700',
  employment: 'bg-blue-100 text-blue-700',
  legal:      'bg-violet-100 text-violet-700',
  business:   'bg-orange-100 text-orange-700',
}

export default function FormsPage() {
  const [activeTab, setActiveTab] = useState<TabKey>('all')

  const filtered = activeTab === 'all'
    ? FORM_TEMPLATES
    : FORM_TEMPLATES.filter(t => t.category === activeTab)

  // 탭별 개수
  const counts = TABS.reduce<Record<string, number>>((acc, tab) => {
    acc[tab.key] = tab.key === 'all'
      ? FORM_TEMPLATES.length
      : FORM_TEMPLATES.filter(t => t.category === tab.key).length
    return acc
  }, {})

  return (
    <div className="min-h-screen bg-gray-50">
      <header className="fixed top-0 left-0 right-0 z-50 bg-white border-b border-gray-200 px-4 py-4">
        <div className="max-w-4xl mx-auto flex items-center gap-3">
          <Link href="/" className="hover:opacity-75 transition-opacity">
            <h1 className="text-xl font-bold text-gray-900 leading-tight">PH-Law</h1>
            <p className="text-xs text-gray-500">Philippine Laws, Cases & Issuances</p>
          </Link>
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

        {/* 헤더 */}
        <div className="mb-6">
          <div className="flex items-center gap-3 mb-2">
            <FileText className="w-6 h-6 text-gray-700" />
            <h2 className="text-2xl font-bold text-gray-900">Legal Forms</h2>
          </div>
          <p className="text-sm text-gray-500 leading-relaxed">
            Philippine-compliant legal document templates. Fill in the details, preview, and download as PDF.
            All forms are based on current Philippine law.
          </p>
        </div>

        {/* 카테고리 탭 */}
        <div className="flex gap-1 mb-6 bg-gray-100 rounded-xl p-1 overflow-x-auto">
          {TABS.map(tab => (
            <button
              key={tab.key}
              onClick={() => setActiveTab(tab.key)}
              className={`flex-shrink-0 flex items-center gap-1.5 px-4 py-2 rounded-lg text-sm font-medium transition-all ${
                activeTab === tab.key
                  ? 'bg-white text-gray-900 shadow-sm'
                  : 'text-gray-500 hover:text-gray-700'
              }`}
            >
              {tab.label}
              <span className={`text-xs px-1.5 py-0.5 rounded-full ${
                activeTab === tab.key
                  ? 'bg-blue-100 text-blue-700'
                  : 'bg-gray-200 text-gray-500'
              }`}>
                {counts[tab.key]}
              </span>
            </button>
          ))}
        </div>

        {/* 안내 배너 */}
        <div className="bg-amber-50 border border-amber-200 rounded-lg px-4 py-3 mb-6">
          <p className="text-xs text-amber-700 leading-relaxed">
            <strong>Disclaimer:</strong> These templates are for general reference only and do not constitute legal advice.
            For complex transactions, consult a licensed Philippine attorney. Documents may require notarization to be legally binding.
          </p>
        </div>

        {/* 서식 그리드 */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {filtered.map(template => (
            <Link
              key={template.id}
              href={`/forms/${template.id}`}
              className="group block bg-white rounded-xl border border-gray-200 p-5 hover:border-blue-300 hover:shadow-sm transition-all"
            >
              <div className="flex items-start justify-between gap-2 mb-3">
                <span className={`inline-block px-2 py-0.5 rounded text-xs font-medium ${CATEGORY_COLOR[template.category]}`}>
                  {CATEGORY_LABEL[template.category]}
                </span>
                <span className="text-sm font-bold text-gray-900">₱{template.price}</span>
              </div>

              <h3 className="text-sm font-semibold text-gray-900 mb-1 group-hover:text-blue-700 transition-colors leading-snug">
                {template.title}
              </h3>
              {template.titleFil && (
                <p className="text-xs text-gray-400 mb-2 italic">{template.titleFil}</p>
              )}
              <p className="text-xs text-gray-500 leading-relaxed mb-3 line-clamp-2">
                {template.description}
              </p>

              <div className="flex items-center justify-between">
                <span className="text-xs text-gray-400 font-mono truncate mr-2">{template.relatedLaw}</span>
                <ArrowRight className="w-3.5 h-3.5 shrink-0 text-gray-300 group-hover:text-blue-500 transition-colors" />
              </div>
            </Link>
          ))}
        </div>

        {filtered.length === 0 && (
          <p className="text-sm text-gray-400 text-center py-16">No forms in this category yet.</p>
        )}

        {/* 하단 안내 */}
        <p className="text-xs text-gray-400 text-center mt-10">
          Need a form not listed here?{' '}
          <Link href="/contact" className="text-blue-500 hover:underline">Contact us</Link>
          {' '}and we'll add it.
        </p>
      </div>
    </div>
  )
}
