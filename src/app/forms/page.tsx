import Link from 'next/link'
import { ArrowLeft, FileText, ArrowRight } from 'lucide-react'
import { FORM_TEMPLATES } from '@/data/formTemplates'

export const metadata = {
  title: 'Legal Forms — PH-Law',
  description: 'Download Philippine legal forms: lease agreements, employment contracts, SPA, demand letters, and deeds of sale.',
}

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
        <div className="mb-8">
          <div className="flex items-center gap-3 mb-2">
            <FileText className="w-6 h-6 text-gray-700" />
            <h2 className="text-2xl font-bold text-gray-900">Legal Forms</h2>
          </div>
          <p className="text-sm text-gray-500 leading-relaxed">
            Philippine-compliant legal document templates. Fill in the details, preview, and download as PDF.
            All forms are based on current Philippine law.
          </p>
        </div>

        {/* 안내 배너 */}
        <div className="bg-amber-50 border border-amber-200 rounded-lg px-4 py-3 mb-8">
          <p className="text-xs text-amber-700 leading-relaxed">
            <strong>Disclaimer:</strong> These templates are for general reference only and do not constitute legal advice.
            For complex transactions, consult a licensed Philippine attorney. Documents may require notarization to be legally binding.
          </p>
        </div>

        {/* 서식 그리드 */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {FORM_TEMPLATES.map(template => (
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
                <span className="text-xs text-gray-400 font-mono">{template.relatedLaw}</span>
                <ArrowRight className="w-3.5 h-3.5 text-gray-300 group-hover:text-blue-500 transition-colors" />
              </div>
            </Link>
          ))}
        </div>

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
