import Link from 'next/link'
import { ArrowLeft, ChevronRight } from 'lucide-react'
import type { Metadata } from 'next'

export const metadata: Metadata = {
  title: 'How to Read a Philippine Law (Republic Act) — PH-Law',
  description: 'Step-by-step guide to reading Philippine Republic Acts — short title, policy declaration, definitions, operative provisions, penalties, and effectivity.',
}

function StepCard({ number, title, description, example, tip }: {
  number: number; title: string; description: string; example?: string; tip?: string
}) {
  return (
    <div className="bg-white rounded-xl border border-gray-200 p-5">
      <div className="flex items-start gap-4">
        <div className="w-8 h-8 rounded-full bg-indigo-600 text-white text-sm font-bold flex items-center justify-center shrink-0">
          {number}
        </div>
        <div className="flex-1 min-w-0">
          <h3 className="text-sm font-bold text-gray-900 mb-1.5">{title}</h3>
          <p className="text-sm text-gray-600 leading-relaxed">{description}</p>
          {example && (
            <div className="mt-3 bg-gray-50 rounded-lg p-3 border-l-4 border-indigo-300">
              <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-1">Example</p>
              <p className="text-xs text-gray-700 font-mono leading-relaxed">{example}</p>
            </div>
          )}
          {tip && (
            <div className="mt-3 bg-amber-50 rounded-lg p-3">
              <p className="text-xs text-amber-800"><strong>💡 Tip:</strong> {tip}</p>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

export default function PhilippineLawGuidePage() {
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

      <main className="max-w-3xl mx-auto px-4 pt-28 pb-16">
        <div className="flex items-center gap-2 mb-6 text-sm text-gray-500">
          <Link href="/" className="hover:text-blue-600 transition-colors">Home</Link>
          <ChevronRight className="w-3.5 h-3.5" />
          <Link href="/learn" className="hover:text-blue-600 transition-colors">Legal Literacy</Link>
          <ChevronRight className="w-3.5 h-3.5" />
          <span className="text-gray-700">Philippine Law</span>
        </div>

        <div className="bg-indigo-50 rounded-2xl border border-indigo-200 p-6 mb-8">
          <p className="text-3xl mb-3">📜</p>
          <h2 className="text-2xl font-bold text-gray-900 mb-2">How to Read a Philippine Law</h2>
          <p className="text-sm text-indigo-700 font-medium mb-3">Republic Acts & Statutes · ~7 min read</p>
          <p className="text-sm text-gray-600 leading-relaxed">
            Philippine laws follow a standardized structure. Knowing the pattern helps you jump straight
            to what matters — whether you&apos;re checking if a law applies to you, looking for penalties,
            or understanding how a right is protected.
          </p>
        </div>

        {/* Types overview */}
        <div className="bg-white rounded-xl border border-gray-200 p-5 mb-6">
          <h3 className="text-sm font-bold text-gray-700 mb-3">Types of Philippine Legislation</h3>
          <div className="space-y-2">
            {[
              { abbr: 'RA',  label: 'Republic Act',       desc: 'Law passed by Congress — main source of modern Philippine legislation' },
              { abbr: 'PD',  label: 'Presidential Decree', desc: 'Laws enacted by President Marcos during Martial Law (1972–1986) — still in force unless repealed' },
              { abbr: 'EO',  label: 'Executive Order',     desc: 'Directives issued by the President managing the executive branch or exercising delegated legislative power' },
              { abbr: 'CA',  label: 'Commonwealth Act',    desc: 'Laws passed during the Commonwealth period (1935–1946) — still in force (e.g., CA 613 Immigration Act)' },
            ].map(({ abbr, label, desc }) => (
              <div key={abbr} className="flex gap-3 items-start">
                <span className="shrink-0 w-9 text-center text-xs font-bold bg-indigo-100 text-indigo-700 rounded px-1 py-0.5">{abbr}</span>
                <div>
                  <span className="text-xs font-semibold text-gray-700">{label}</span>
                  <span className="text-xs text-gray-500"> — {desc}</span>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="space-y-4 mb-8">
          <StepCard
            number={1}
            title="Short Title (Section 1)"
            description="Almost every law begins with a short title — a concise name by which the law is commonly known. This is the name most people use in everyday conversation and legal documents."
            example={'SECTION 1. Short Title. — This Act shall be known as the "Data Privacy Act of 2012."'}
            tip="When someone refers to the 'Data Privacy Act,' they mean RA 10173. Knowing both the RA number and the short title is important for research."
          />
          <StepCard
            number={2}
            title="Declaration of Policy (Section 2)"
            description="This section states the purpose and intent of the law — why Congress enacted it. Courts use this section to interpret ambiguous provisions. A broad policy declaration can expand the law's reach; a narrow one limits it."
            example={'SECTION 2. Declaration of Policy. — It is the policy of the State to protect the fundamental human right of privacy...'}
            tip="If you're unsure what a provision means, read the policy declaration first. It tells you what problem the law was designed to solve."
          />
          <StepCard
            number={3}
            title="Definition of Terms"
            description="Philippine laws typically define key terms before the main provisions. These definitions control how terms are interpreted throughout the entire law — even if the common meaning is different."
            example={'SECTION 3. Definition of Terms. — (a) \"Personal information\" refers to any information whether recorded in a material form or not...'}
            tip="Always check if a term is defined in the law before relying on the dictionary meaning. Legal definitions frequently differ from common usage."
          />
          <StepCard
            number={4}
            title="Operative Provisions (Main Sections)"
            description="The core of the law — the actual rights created, duties imposed, prohibitions enacted, and procedures established. These sections are usually numbered sequentially. Look for: who is covered (scope), what is required or prohibited, and any exceptions or exemptions."
            tip="For employment laws, look for 'Coverage' or 'Applicability' sections early on — many laws exclude certain industries, company sizes, or employee classifications."
          />
          <StepCard
            number={5}
            title="Penalties Section"
            description="Describes the consequences for violating the law — criminal penalties (imprisonment, fines), administrative sanctions, or civil liability. Note whether violations are punishable per offense or per day."
            example={'SECTION 36. Penalties. — (a) Unauthorized Processing. — Any person found guilty shall be penalized by imprisonment ranging from one (1) year to three (3) years...'}
            tip="Check if penalties are directed at the corporation, individual officers, or both. Many business laws impose personal liability on responsible officers."
          />
          <StepCard
            number={6}
            title="Effectivity Clause"
            description="States when the law takes effect — typically 15 days after publication in the Official Gazette or a newspaper of general circulation, unless the law itself specifies a different date. IRRs (Implementing Rules) typically take effect 30 days after publication."
            example={"SECTION 56. Effectivity. — This Act shall take effect fifteen (15) days after its complete publication in at least two (2) newspapers of general circulation."}
          />
        </div>

        {/* IRR note */}
        <div className="bg-amber-50 border border-amber-200 rounded-xl p-5 mb-6">
          <h3 className="text-sm font-bold text-amber-800 mb-2">⚠️ Don&apos;t forget the IRR</h3>
          <p className="text-sm text-amber-700 leading-relaxed">
            Most major Philippine laws delegate detailed rules to an <strong>Implementing Rules and Regulations (IRR)</strong>
            issued by the responsible agency. The law sets the framework; the IRR fills in the operational details.
            Always search for both the RA <em>and</em> its IRR when researching compliance requirements.
          </p>
        </div>

        <div className="bg-indigo-50 border border-indigo-200 rounded-xl p-5 flex flex-col sm:flex-row items-start sm:items-center gap-4 mb-6">
          <div>
            <p className="text-sm font-semibold text-indigo-900">Try it — search for a Republic Act</p>
            <p className="text-xs text-indigo-700 mt-0.5">Apply this guide to a real Philippine law in the PH-Law database.</p>
          </div>
          <Link
            href="/?q=Republic+Act&type=law"
            className="shrink-0 text-xs bg-indigo-600 hover:bg-indigo-700 text-white font-semibold px-4 py-2 rounded-lg transition-colors"
          >
            Browse Laws →
          </Link>
        </div>

        <div className="flex items-center justify-between">
          <Link href="/learn/court-decision" className="inline-flex items-center gap-1.5 text-sm text-gray-500 hover:text-blue-600 transition-colors">
            <ArrowLeft className="w-4 h-4" />
            Previous: Court Decision
          </Link>
          <Link href="/learn/contract" className="inline-flex items-center gap-1.5 text-sm text-emerald-600 hover:text-emerald-700 transition-colors">
            Next: How to Read a Contract
            <ChevronRight className="w-4 h-4" />
          </Link>
        </div>
      </main>
    </div>
  )
}
