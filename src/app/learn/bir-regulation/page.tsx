import Link from 'next/link'
import { ArrowLeft, ChevronRight } from 'lucide-react'
import type { Metadata } from 'next'

export const metadata: Metadata = {
  title: 'How to Read a BIR Regulation — PH-Law',
  description: 'Understand BIR revenue regulations, memorandum orders, and circulars — what type applies to you, how to find the rules, and what happens if you miss them.',
}

function StepCard({ number, title, description, example, tip }: {
  number: number; title: string; description: string; example?: string; tip?: string
}) {
  return (
    <div className="bg-white rounded-xl border border-gray-200 p-5">
      <div className="flex items-start gap-4">
        <div className="w-8 h-8 rounded-full bg-amber-500 text-white text-sm font-bold flex items-center justify-center shrink-0">
          {number}
        </div>
        <div className="flex-1 min-w-0">
          <h3 className="text-sm font-bold text-gray-900 mb-1.5">{title}</h3>
          <p className="text-sm text-gray-600 leading-relaxed">{description}</p>
          {example && (
            <div className="mt-3 bg-gray-50 rounded-lg p-3 border-l-4 border-amber-300">
              <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-1">Example</p>
              <p className="text-xs text-gray-700 font-mono leading-relaxed">{example}</p>
            </div>
          )}
          {tip && (
            <div className="mt-3 bg-blue-50 rounded-lg p-3">
              <p className="text-xs text-blue-800"><strong>💡 Tip:</strong> {tip}</p>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

const ISSUANCE_TYPES = [
  { abbr: 'RR',  name: 'Revenue Regulation',         who: 'Secretary of Finance, upon BIR recommendation', purpose: 'Implements tax law; creates binding rules with the force of law', bindingOn: 'All taxpayers and BIR officers' },
  { abbr: 'RMO', name: 'Revenue Memorandum Order',   who: 'BIR Commissioner', purpose: 'Prescribes policies and procedures for BIR officers', bindingOn: 'BIR officers primarily; may affect taxpayers' },
  { abbr: 'RMC', name: 'Revenue Memorandum Circular', who: 'BIR Commissioner', purpose: 'Clarifies tax laws or BIR positions; amplifies existing rules', bindingOn: 'All taxpayers (when implementing tax law)' },
  { abbr: 'RR',  name: 'Revenue Ruling',              who: 'BIR Commissioner', purpose: 'Rules on the tax treatment of a specific factual situation (upon request)', bindingOn: 'The taxpayer who requested it; persuasive for others' },
]

export default function BirRegulationGuidePage() {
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
          <span className="text-gray-700">BIR Regulation</span>
        </div>

        <div className="bg-amber-50 rounded-2xl border border-amber-200 p-6 mb-8">
          <p className="text-3xl mb-3">🧾</p>
          <h2 className="text-2xl font-bold text-gray-900 mb-2">How to Read a BIR Regulation</h2>
          <p className="text-sm text-amber-700 font-medium mb-3">Revenue Regulations & Circulars · ~6 min read</p>
          <p className="text-sm text-gray-600 leading-relaxed">
            The Bureau of Internal Revenue (BIR) issues dozens of regulations, orders, and circulars every year.
            Not all of them are equally binding — and not all of them apply to your business.
            This guide helps you figure out what type of issuance you&apos;re reading and what it means for you.
          </p>
        </div>

        {/* Types table */}
        <div className="bg-white rounded-xl border border-gray-200 p-5 mb-6 overflow-x-auto">
          <h3 className="text-sm font-bold text-gray-700 mb-4">Types of BIR Issuances</h3>
          <div className="space-y-3">
            {ISSUANCE_TYPES.map(({ abbr, name, who, purpose, bindingOn }, idx) => (
              <div key={`${abbr}-${idx}`} className="border border-gray-100 rounded-lg p-3">
                <div className="flex items-center gap-2 mb-1.5">
                  <span className="text-xs font-bold bg-amber-100 text-amber-700 px-2 py-0.5 rounded">{abbr}</span>
                  <span className="text-xs font-semibold text-gray-800">{name}</span>
                </div>
                <p className="text-xs text-gray-500"><strong>Issued by:</strong> {who}</p>
                <p className="text-xs text-gray-500 mt-0.5"><strong>Purpose:</strong> {purpose}</p>
                <p className="text-xs text-gray-500 mt-0.5"><strong>Binding on:</strong> {bindingOn}</p>
              </div>
            ))}
          </div>
          <p className="text-xs text-gray-400 mt-3">
            * Note: &quot;RR&quot; is used for both Revenue Regulation (highest authority) and Revenue Ruling (taxpayer-specific). Context determines which it is.
          </p>
        </div>

        <div className="space-y-4 mb-8">
          <StepCard
            number={1}
            title="Identify the Type of Issuance"
            description="Before reading anything else, check what type of BIR issuance you have. A Revenue Regulation has the full force of law; a Revenue Memorandum Circular is guidance. The header will show: 'REVENUE REGULATIONS No. XX-20XX' or 'REVENUE MEMORANDUM CIRCULAR No. XX-20XX.'"
            example={'REVENUE REGULATIONS No. 7-2024\nIssued by: Department of Finance / Bureau of Internal Revenue\nDate: March 15, 2024'}
            tip="Revenue Regulations require the signature of the Secretary of Finance, not just the BIR Commissioner. If only the Commissioner signed, it's an RMO or RMC."
          />
          <StepCard
            number={2}
            title="Read the Subject Line"
            description="Every BIR issuance has a subject line summarizing what it covers. This is your quick filter — does it apply to your type of business, tax type, or transaction? Don't read the whole document if the subject line tells you it doesn't apply."
            example={'SUBJECT: Prescribing the Policies and Guidelines in the Implementation of the Ease of Paying Taxes Act (Republic Act No. 11976)'}
          />
          <StepCard
            number={3}
            title="Check the Coverage / Scope"
            description="Who does this regulation apply to? Many BIR regulations specifically define the taxpayers covered — VAT-registered entities, withholding agents, specific industries, or all taxpayers. If you are not within the coverage, the regulation does not apply."
            example={'SECTION 2. Coverage. – These Regulations shall apply to all VAT-registered persons whose gross sales or receipts for the immediately preceding taxable year do not exceed ₱3,000,000.00.'}
            tip="'All withholding agents' is broad — includes any employer or business that makes payments subject to withholding. Check if you are a withholding agent for the specific payment type."
          />
          <StepCard
            number={4}
            title="Definition of Terms"
            description="Like laws, BIR regulations define key terms. These definitions are critical — a common word like 'gross receipts' or 'employee' can have a specific tax meaning different from its ordinary usage. Always check definitions before reading the rules."
          />
          <StepCard
            number={5}
            title="Substantive Rules (What You Must Do)"
            description="The operative provisions specify compliance obligations: new forms to use, filing deadlines, computation methods, new tax rates, documentation requirements, or registration procedures. These are the sections your accountant or bookkeeper needs to implement."
            tip="Look for phrases like 'shall file,' 'shall withhold,' 'shall register,' or 'shall maintain.' These are mandatory obligations, not guidelines."
          />
          <StepCard
            number={6}
            title="Penalties for Non-Compliance"
            description="BIR regulations typically specify penalties for non-compliance — civil (surcharges and interest) and sometimes criminal (imprisonment). A 25% surcharge applies to failure to file; a 50% surcharge applies to fraud. Interest accrues at 12% per annum on unpaid taxes."
            example={'SECTION 9. Penalty Provisions. – Any violation of these Regulations shall be subject to penalties prescribed under Sections 254 and 255 of the NIRC, as amended.'}
          />
          <StepCard
            number={7}
            title="Effectivity Date"
            description="When does the regulation take effect? BIR regulations typically take effect 15 days after publication. Some regulations have retroactive effect — particularly those that clarify existing law. Check if there are transition rules for existing arrangements."
            example={'SECTION 10. Effectivity. – These Regulations shall take effect fifteen (15) days after publication in any newspaper of general circulation.'}
            tip="If a regulation affects your current practice, note the effectivity date carefully. You may need to make system or process changes before that date."
          />
        </div>

        {/* Practical Tips */}
        <div className="bg-white rounded-xl border border-gray-200 p-5 mb-6">
          <h3 className="text-sm font-bold text-gray-700 mb-4">Practical Tips for BIR Compliance</h3>
          <div className="space-y-3">
            {[
              { icon: '📅', tip: 'Subscribe to BIR email alerts at bir.gov.ph to be notified of new issuances.' },
              { icon: '🔍', tip: 'Search for the RA or code section number in PH-Law to find both the law and related BIR regulations.' },
              { icon: '📞', tip: 'For borderline situations, file a written request for a BIR Ruling to get the BIR\'s official position on your specific facts.' },
              { icon: '⚖️', tip: 'BIR regulations cannot override the NIRC. If a regulation contradicts the tax code, courts can invalidate it.' },
              { icon: '🗂️', tip: 'Keep a compliance calendar. Many BIR obligations have strict monthly, quarterly, or annual deadlines with no grace period.' },
            ].map(({ icon, tip }) => (
              <div key={tip.slice(0, 30)} className="flex gap-3 text-sm">
                <span className="shrink-0">{icon}</span>
                <span className="text-gray-600 leading-relaxed">{tip}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="bg-amber-50 border border-amber-200 rounded-xl p-5 flex flex-col sm:flex-row items-start sm:items-center gap-4 mb-6">
          <div>
            <p className="text-sm font-semibold text-amber-900">Search BIR Regulations on PH-Law</p>
            <p className="text-xs text-amber-700 mt-0.5">Find Revenue Regulations, RMOs, and RMCs in the PH-Law database.</p>
          </div>
          <Link
            href="/?q=revenue+regulation&type=admin_issuance"
            className="shrink-0 text-xs bg-amber-600 hover:bg-amber-700 text-white font-semibold px-4 py-2 rounded-lg transition-colors"
          >
            Browse BIR Issuances →
          </Link>
        </div>

        <div className="flex items-center justify-between">
          <Link href="/learn/contract" className="inline-flex items-center gap-1.5 text-sm text-gray-500 hover:text-blue-600 transition-colors">
            <ArrowLeft className="w-4 h-4" />
            Previous: Contract
          </Link>
          <Link href="/learn" className="inline-flex items-center gap-1.5 text-sm text-blue-600 hover:text-blue-700 transition-colors">
            All Guides
            <ChevronRight className="w-4 h-4" />
          </Link>
        </div>
      </main>
    </div>
  )
}
