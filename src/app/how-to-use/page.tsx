import Link from 'next/link'
import { ArrowLeft } from 'lucide-react'

export const metadata = {
  title: 'How to Use — PH-Law',
  description: 'Learn how to search and navigate PH-Law — Philippine legal research platform.',
}

export default function HowToUsePage() {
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
          className="inline-flex items-center gap-1.5 text-sm text-gray-500 hover:text-blue-600 mb-8 transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to Search
        </Link>

        <h2 className="text-2xl font-bold text-gray-900 mb-2">How to Use PH-Law</h2>
        <p className="text-sm text-gray-500 mb-10">A guide to searching and navigating Philippine legal materials.</p>

        {/* Search */}
        <section className="mb-10">
          <h3 className="text-base font-semibold text-gray-800 mb-3 border-b border-gray-200 pb-2">Search</h3>
          <p className="text-sm text-gray-600 mb-4">
            Type any keyword, law name, law number, GR number, or legal concept into the search bar.
            Results are ranked using a hybrid of full-text and AI-powered semantic search — natural language works.
          </p>

          <div className="bg-white border border-gray-200 rounded-lg p-4 mb-4">
            <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-3">Search Examples</p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {[
                ['Law name', 'TRAIN Law, CREATE Act, Maceda Law'],
                ['Law number', 'RA 8424, PD 1529, EO 209, CA 613'],
                ['GR number', 'G.R. No. 192935, GR 117174'],
                ['Legal concept', 'tenant eviction grounds'],
                ['Natural language', 'rights of arrested person'],
                ['Tax regulation', 'Revenue Regulation withholding tax'],
              ].map(([label, example]) => (
                <div key={label} className="flex flex-col gap-0.5">
                  <span className="text-xs font-medium text-gray-400">{label}</span>
                  <span className="text-xs text-gray-700 font-mono bg-gray-50 rounded px-2 py-1">{example}</span>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* By Type */}
        <section className="mb-10">
          <h3 className="text-base font-semibold text-gray-800 mb-3 border-b border-gray-200 pb-2">By Type</h3>
          <p className="text-sm text-gray-600 mb-3">Click any button on the homepage to browse by document category.</p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {[
              ['Republic Acts', 'Laws enacted by Congress — RA series'],
              ['Executive Orders', 'Presidential executive orders — EO series'],
              ['Presidential Decrees', 'Marcos-era decrees — PD series'],
              ['Jurisprudence', 'Supreme Court decisions and resolutions'],
              ['LGU Ordinances', 'Local government laws'],
              ['BIR Regulations', 'Revenue Regulations & Memorandum Circulars'],
              ['Commonwealth Acts', 'Pre-independence laws — CA series (pre-1946)'],
            ].map(([type, desc]) => (
              <div key={type} className="bg-white border border-gray-200 rounded-lg p-3">
                <p className="text-sm font-semibold text-gray-700">{type}</p>
                <p className="text-xs text-gray-400 mt-0.5">{desc}</p>
              </div>
            ))}
          </div>
        </section>

        {/* By Topic */}
        <section className="mb-10">
          <h3 className="text-base font-semibold text-gray-800 mb-3 border-b border-gray-200 pb-2">By Topic</h3>
          <p className="text-sm text-gray-600 mb-3">
            Browse curated collections of laws organized by legal subject area. Each topic page shows key laws and AI-matched related Supreme Court cases.
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {[
              ['🏛️ Constitutional Law', '1987 Constitution, Bill of Rights'],
              ['👨‍👩‍👧 Civil Law', 'Civil Code, Family Code, Anti-VAWC'],
              ['⚖️ Criminal Law', 'Revised Penal Code, Cybercrime, Dangerous Drugs'],
              ['🏠 Real Estate', 'Property Registration, Condominium, Rent Control'],
              ['✈️ Immigration', 'Immigration Act, Balikbayan, Dual Citizenship'],
              ['💼 Foreign Business', 'Foreign Investments Act, Corporation Code, PEZA'],
            ].map(([topic, desc]) => (
              <div key={topic} className="bg-white border border-gray-200 rounded-lg p-3">
                <p className="text-sm font-semibold text-gray-700">{topic}</p>
                <p className="text-xs text-gray-400 mt-0.5">{desc}</p>
              </div>
            ))}
          </div>
        </section>

        {/* Compare */}
        <section className="mb-10">
          <h3 className="text-base font-semibold text-gray-800 mb-3 border-b border-gray-200 pb-2">Compare Feature</h3>
          <ol className="list-decimal list-inside text-sm text-gray-600 space-y-1">
            <li>Search for any topic and get results</li>
            <li>Check the box on 2 result cards</li>
            <li>Click <strong>Compare Selected ↗</strong> to view them side by side in a new tab</li>
          </ol>
        </section>

        {/* Database Coverage */}
        <section className="mb-10">
          <h3 className="text-base font-semibold text-gray-800 mb-3 border-b border-gray-200 pb-2">Database Coverage</h3>
          <div className="bg-white border border-gray-200 rounded-lg overflow-hidden">
            <table className="w-full text-sm">
              <thead className="bg-gray-50">
                <tr>
                  <th className="text-left px-4 py-2 text-xs font-semibold text-gray-500">Category</th>
                  <th className="text-left px-4 py-2 text-xs font-semibold text-gray-500">Coverage</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {[
                  ['Republic Acts', '2024–2025 + key historical laws'],
                  ['Executive Orders', '2024–2025'],
                  ['Presidential Decrees', '2024–2025 + key PDs'],
                  ['Commonwealth Acts', 'CA 108, CA 613'],
                  ['Jurisprudence', '1996–present (SC E-Library)'],
                  ['BIR Issuances', 'RR & RMC 2024–2025'],
                  ['LGU Ordinances', 'Valenzuela, Davao, Marikina'],
                ].map(([cat, cov]) => (
                  <tr key={cat}>
                    <td className="px-4 py-2 text-gray-700 font-medium">{cat}</td>
                    <td className="px-4 py-2 text-gray-500">{cov}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        {/* Tips */}
        <section className="mb-10">
          <h3 className="text-base font-semibold text-gray-800 mb-3 border-b border-gray-200 pb-2">Search Tips</h3>
          <ul className="space-y-2 text-sm text-gray-600">
            <li className="flex gap-2"><span className="text-blue-500 shrink-0">→</span> <span><strong>Natural language works:</strong> "landlord cannot enter without consent" finds relevant laws even without exact wording.</span></li>
            <li className="flex gap-2"><span className="text-blue-500 shrink-0">→</span> <span><strong>Law numbers for exact retrieval:</strong> typing <code className="bg-gray-100 px-1 rounded text-xs">RA 9262</code> returns the Anti-VAWC Act directly.</span></li>
            <li className="flex gap-2"><span className="text-blue-500 shrink-0">→</span> <span><strong>Broader terms for exploration:</strong> try <code className="bg-gray-100 px-1 rounded text-xs">employment</code> rather than a full phrase to discover multiple related laws.</span></li>
            <li className="flex gap-2"><span className="text-blue-500 shrink-0">→</span> <span><strong>Use By Topic for research:</strong> comprehensive browsing of a legal area is faster than keyword-by-keyword searching.</span></li>
          </ul>
        </section>

        <p className="text-xs text-gray-400 border-t border-gray-200 pt-6">
          The information available on this platform is updated periodically. Database coverage, search results, and content may change over time as new data is collected and indexed.
        </p>
      </div>
    </div>
  )
}
