import Link from 'next/link'
import { ArrowLeft, Search, BookOpen, GitCompare, Sparkles, FileText, User, Lightbulb } from 'lucide-react'

export const metadata = {
  title: 'How to Use — PH-Law',
  description: 'Learn how to search, compare, ask AI, and download legal forms on PH-Law — Philippine legal research platform.',
}

function SectionHeader({ icon: Icon, title }: { icon: React.ComponentType<{ className?: string }>; title: string }) {
  return (
    <div className="flex items-center gap-2 mb-3 border-b border-gray-200 pb-2">
      <Icon className="w-4 h-4 text-gray-400" />
      <h3 className="text-base font-semibold text-gray-800">{title}</h3>
    </div>
  )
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
        <p className="text-sm text-gray-500 mb-10">A guide to searching, comparing, and downloading Philippine legal materials.</p>

        {/* ── Search ───────────────────────────────────────── */}
        <section className="mb-10">
          <SectionHeader icon={Search} title="Search" />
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
          <ul className="space-y-1.5 text-sm text-gray-600 mb-4">
            <li className="flex gap-2"><span className="text-blue-500 shrink-0">→</span><span><strong>Natural language works:</strong> "landlord cannot enter without consent" finds relevant laws even without exact wording.</span></li>
            <li className="flex gap-2"><span className="text-blue-500 shrink-0">→</span><span><strong>Exact retrieval:</strong> <code className="bg-gray-100 px-1 rounded text-xs">RA 9262</code> returns the Anti-VAWC Act directly.</span></li>
            <li className="flex gap-2"><span className="text-blue-500 shrink-0">→</span><span><strong>Broader terms:</strong> try <code className="bg-gray-100 px-1 rounded text-xs">employment</code> to discover multiple related laws and cases.</span></li>
          </ul>
          <div className="bg-blue-50 border border-blue-200 rounded-lg p-3">
            <p className="text-xs font-semibold text-blue-700 mb-1">Autocomplete</p>
            <p className="text-xs text-blue-800">As you type, matching law names and case titles appear in a dropdown. Use arrow keys to navigate, Enter to jump directly to a document, Escape to close.</p>
          </div>
        </section>

        {/* ── By Type ──────────────────────────────────────── */}
        <section className="mb-10">
          <SectionHeader icon={BookOpen} title="Browse by Type & Topic" />
          <p className="text-sm text-gray-600 mb-3">Click any button on the homepage to browse by document category.</p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 mb-5">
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

          <p className="text-sm text-gray-600 mb-3">
            <strong>By Topic</strong> — curated collections organized by legal subject area. Each topic page shows key laws and AI-matched related Supreme Court cases.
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

        {/* ── TL;DR ────────────────────────────────────────── */}
        <section className="mb-10">
          <SectionHeader icon={Lightbulb} title="Law Detail Page Features" />
          <p className="text-sm text-gray-600 mb-3">
            Every law and case detail page shows an automatic <strong>TL;DR</strong> summary at the top — so you can quickly assess relevance before reading the full text.
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-4">
            <div className="bg-blue-50 border border-blue-200 rounded-lg p-3">
              <p className="text-xs font-semibold text-blue-700 mb-1">For Laws</p>
              <p className="text-xs text-blue-800">Extracts the WHEREAS clause — the legislative intent and purpose of the law.</p>
            </div>
            <div className="bg-green-50 border border-green-200 rounded-lg p-3">
              <p className="text-xs font-semibold text-green-700 mb-1">For Cases</p>
              <p className="text-xs text-green-800">Extracts the WHEREFORE ruling — the Supreme Court's actual decision and order.</p>
            </div>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="bg-white border border-gray-200 rounded-lg p-3">
              <p className="text-xs font-semibold text-gray-700 mb-1">Amendment Timeline</p>
              <p className="text-xs text-gray-500">Visual vertical timeline showing a law's legislative history — enactment (blue), amendments (yellow), repeal (red), in force (green).</p>
            </div>
            <div className="bg-white border border-gray-200 rounded-lg p-3">
              <p className="text-xs font-semibold text-gray-700 mb-1">Citation Network</p>
              <p className="text-xs text-gray-500">"Cases Citing This Law" — reverse-lookup of Supreme Court decisions that cited the law. Up to 10 most recent cases, each linking to the full decision.</p>
            </div>
          </div>
        </section>

        {/* ── Compare ──────────────────────────────────────── */}
        <section className="mb-10">
          <SectionHeader icon={GitCompare} title="Compare Feature" />
          <p className="text-sm text-gray-600 mb-3">Compare any two laws, cases, or issuances side by side.</p>
          <div className="bg-white border border-gray-200 rounded-lg p-4 mb-4">
            <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-2">How to start a comparison</p>
            <ol className="list-decimal list-inside text-sm text-gray-600 space-y-1">
              <li>Open any law or case detail page and click the <strong>Compare</strong> button (top area)</li>
              <li>Search for a second document and click its <strong>Compare</strong> button — or check 2 boxes in search results and click <strong>Compare Selected ↗</strong></li>
            </ol>
          </div>

          <div className="bg-purple-50 border border-purple-200 rounded-lg p-4">
            <div className="flex items-center gap-2 mb-2">
              <Sparkles className="w-4 h-4 text-purple-600" />
              <p className="text-xs font-semibold text-purple-700 uppercase tracking-wide">AI Comparison Summary</p>
            </div>
            <p className="text-sm text-gray-700 mb-3">
              Once two documents are loaded, click the <strong>AI Comparison Summary</strong> panel at the top of the Compare page to instantly get:
            </p>
            <ul className="space-y-1 text-sm text-gray-600">
              <li className="flex gap-2"><span className="text-purple-500 shrink-0">→</span><span><strong>One-line overview</strong> of the relationship between the two documents</span></li>
              <li className="flex gap-2"><span className="text-purple-500 shrink-0">→</span><span><strong>Key Differences</strong> — specific numbered list (e.g. which document changed a tax rate, added an exemption)</span></li>
              <li className="flex gap-2"><span className="text-purple-500 shrink-0">→</span><span><strong>Similarities</strong> — what both documents share</span></li>
              <li className="flex gap-2"><span className="text-purple-500 shrink-0">→</span><span><strong>Recommendation</strong> — which document applies to which situation</span></li>
            </ul>
            <p className="text-xs text-gray-400 mt-3">Takes 3–5 seconds. Especially useful for comparing a law with its amendment.</p>
          </div>
        </section>

        {/* ── AI Q&A — 임시 숨김 (/ask 비활성). 복구 시 아래 section 주석 해제 ──
        <section className="mb-10">
          <SectionHeader icon={Sparkles} title="AI Legal Q&A" />
          <p className="text-sm text-gray-600 mb-3">
            Go to <Link href="/ask" className="text-blue-600 hover:underline">/ask</Link> and type a legal question in plain English.
            The AI searches PH-Law's database for relevant laws and cases, then generates a concise, grounded answer with citation links.
          </p>
          <div className="bg-white border border-gray-200 rounded-lg p-4 mb-3">
            <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-2">Example Questions</p>
            <ul className="space-y-1 text-xs text-gray-600">
              {[
                'Can my landlord evict me without a court order?',
                'What are the requirements for a valid employment dismissal?',
                'Is a verbal contract enforceable in the Philippines?',
                'What taxes does a freelancer need to pay?',
              ].map(q => (
                <li key={q} className="font-mono bg-gray-50 rounded px-2 py-1">"{q}"</li>
              ))}
            </ul>
          </div>
          <p className="text-xs text-gray-400">For informational purposes only — not legal advice. Consult a licensed Philippine attorney for specific matters.</p>
        </section>
        ── */}

        {/* ── Legal Forms ──────────────────────────────────── */}
        <section className="mb-10">
          <SectionHeader icon={FileText} title="Legal Forms" />
          <p className="text-sm text-gray-600 mb-4">
            Go to <Link href="/forms" className="text-blue-600 hover:underline">/forms</Link> to purchase downloadable legal document templates based on Philippine law.
          </p>
          <div className="bg-white border border-gray-200 rounded-lg overflow-hidden mb-4">
            <table className="w-full text-sm">
              <thead className="bg-gray-50">
                <tr>
                  <th className="text-left px-4 py-2 text-xs font-semibold text-gray-500">Category</th>
                  <th className="text-left px-4 py-2 text-xs font-semibold text-gray-500">Form</th>
                  <th className="text-left px-4 py-2 text-xs font-semibold text-gray-500">Price</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {[
                  ['Property', 'Residential Lease Agreement', '₱149'],
                  ['Property', 'Commercial Lease Agreement', '₱199'],
                  ['Property', 'Deed of Absolute Sale', '₱299'],
                  ['Property', 'Contract to Sell', '₱299'],
                  ['Employment', 'Employment Contract', '₱199'],
                  ['Employment', 'Service Agreement (Freelancer)', '₱199'],
                  ['Legal', 'Special Power of Attorney', '₱199'],
                  ['Legal', 'Demand Letter', '₱149'],
                  ['Legal', 'Affidavit of Loss', '₱99'],
                  ['Legal', 'Promissory Note', '₱99'],
                  ['Legal', 'Barangay Complaint', '₱99'],
                  ['Business', 'NDA', '₱149'],
                  ['Business', "Secretary's Certificate", '₱149'],
                  ['Business', 'Board Resolution', '₱149'],
                  ['Business', 'Partnership Agreement', '₱249'],
                ].map(([cat, form, price]) => (
                  <tr key={form}>
                    <td className="px-4 py-2 text-gray-400 text-xs">{cat}</td>
                    <td className="px-4 py-2 text-gray-700">{form}</td>
                    <td className="px-4 py-2 text-gray-500 font-mono">{price}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="bg-white border border-gray-200 rounded-lg p-4">
            <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-2">How to Get a Form</p>
            <ol className="list-decimal list-inside text-sm text-gray-600 space-y-1">
              <li>Select a form from <Link href="/forms" className="text-blue-600 hover:underline">/forms</Link></li>
              <li>Fill in your details (names, addresses, amounts, dates)</li>
              <li>Preview the generated document</li>
              <li>Pay via GCash and submit the reference number</li>
              <li>Download as <strong>PDF</strong> or <strong>Word (.doc)</strong> once approved — usually within a few hours</li>
            </ol>
          </div>
        </section>

        {/* ── My Account ───────────────────────────────────── */}
        <section className="mb-10">
          <SectionHeader icon={User} title="My Account" />
          <p className="text-sm text-gray-600 mb-3">
            <Link href="/signup" className="text-blue-600 hover:underline">Sign up</Link> (free) with email or Google to access your account at <Link href="/account" className="text-blue-600 hover:underline">/account</Link>.
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {[
              ['Purchase History', 'All your form purchases with status (Pending / Approved / Rejected)'],
              ['Downloads', 'PDF and Word download buttons for approved purchases'],
              ['Status Tracking', 'See when your payment was submitted and approved'],
            ].map(([title, desc]) => (
              <div key={title} className="bg-white border border-gray-200 rounded-lg p-3">
                <p className="text-sm font-semibold text-gray-700 mb-1">{title}</p>
                <p className="text-xs text-gray-400">{desc}</p>
              </div>
            ))}
          </div>
        </section>

        {/* ── DB Coverage ──────────────────────────────────── */}
        <section className="mb-10">
          <SectionHeader icon={BookOpen} title="Database Coverage" />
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
                  ['Jurisprudence', '1996–present (SC E-Library, ~30,000 cases target)'],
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

        <p className="text-xs text-gray-400 border-t border-gray-200 pt-6">
          PH-Law is updated periodically. Legal forms and AI Q&A are for informational purposes only and do not constitute legal advice.
          See also: <Link href="/terms" className="text-blue-500 hover:underline">Terms of Use</Link> · <Link href="/privacy" className="text-blue-500 hover:underline">Privacy Policy</Link>
        </p>
      </div>
    </div>
  )
}
