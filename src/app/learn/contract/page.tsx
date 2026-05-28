import Link from 'next/link'
import { ArrowLeft, ChevronRight } from 'lucide-react'
import type { Metadata } from 'next'

export const metadata: Metadata = {
  title: 'How to Read a Contract — PH-Law',
  description: 'A step-by-step guide to reading Philippine contracts — parties, obligations, payment terms, termination clauses, and red flags to watch out for.',
}

function StepCard({ number, title, description, example, tip }: {
  number: number; title: string; description: string; example?: string; tip?: string
}) {
  return (
    <div className="bg-white rounded-xl border border-gray-200 p-5">
      <div className="flex items-start gap-4">
        <div className="w-8 h-8 rounded-full bg-emerald-600 text-white text-sm font-bold flex items-center justify-center shrink-0">
          {number}
        </div>
        <div className="flex-1 min-w-0">
          <h3 className="text-sm font-bold text-gray-900 mb-1.5">{title}</h3>
          <p className="text-sm text-gray-600 leading-relaxed">{description}</p>
          {example && (
            <div className="mt-3 bg-gray-50 rounded-lg p-3 border-l-4 border-emerald-300">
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

const RED_FLAGS = [
  {
    flag: 'One-Sided Liability Clause',
    detail: 'One party limits its liability to zero or near-zero while the other bears full risk. Look for "in no event shall [Party A] be liable for any damages whatsoever."',
  },
  {
    flag: 'Automatic Renewal Without Notice',
    detail: 'The contract renews automatically unless one party gives 30–90 days notice. Easy to miss, especially for SaaS or services contracts.',
  },
  {
    flag: 'Unilateral Modification Rights',
    detail: 'One party can change contract terms at will with or without notice. Common in service agreements but can dramatically shift the deal.',
  },
  {
    flag: 'Perpetual or Overly Broad IP Assignment',
    detail: 'All work product, even pre-existing IP, is assigned to the other party. Check for carve-outs for background IP.',
  },
  {
    flag: 'Foreign Governing Law in a PH Transaction',
    detail: 'Requiring disputes to be resolved under foreign law or in foreign courts makes enforcement practically impossible for Philippine parties.',
  },
  {
    flag: 'Missing Dispute Resolution Clause',
    detail: 'No clause on how disputes are resolved means default court litigation in Philippine courts — often slow and expensive.',
  },
]

export default function ContractGuidePage() {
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
          <span className="text-gray-700">Contract</span>
        </div>

        <div className="bg-emerald-50 rounded-2xl border border-emerald-200 p-6 mb-8">
          <p className="text-3xl mb-3">📝</p>
          <h2 className="text-2xl font-bold text-gray-900 mb-2">How to Read a Contract</h2>
          <p className="text-sm text-emerald-700 font-medium mb-3">Agreements & Legal Documents · ~10 min read</p>
          <p className="text-sm text-gray-600 leading-relaxed">
            A contract is a legally binding promise. Under Philippine law, once you sign,
            you are bound by all its terms — even the ones in small print. This guide walks you
            through the key sections of any contract and the red flags that could cost you.
          </p>
        </div>

        {/* Civil Code note */}
        <div className="bg-white rounded-xl border border-gray-200 p-5 mb-6">
          <h3 className="text-sm font-bold text-gray-700 mb-2">Philippine Contract Law Basics</h3>
          <p className="text-sm text-gray-600 leading-relaxed">
            Under the Civil Code (RA 386), a valid contract requires three essential elements:
            <strong> consent</strong> (agreement of the parties),
            <strong> object</strong> (the thing or service being contracted), and
            <strong> cause</strong> (the consideration or reason for the contract).
            Contracts with illegal object or cause are void from the beginning.
          </p>
        </div>

        <div className="space-y-4 mb-8">
          <StepCard
            number={1}
            title="Parties & Recitals"
            description="The opening section identifies who is entering the contract and their legal capacity. Recitals (starting with 'WHEREAS') provide context — why the parties are entering the contract. They are not operative provisions, but courts use them to interpret ambiguous terms."
            example={'This CONTRACT is entered into by and between:\nXYZ CORPORATION, a Philippine corporation duly organized...\n— hereinafter referred to as the "Service Provider" —\nand\nJUAN DELA CRUZ, Filipino, of legal age...\n— hereinafter referred to as the "Client" —'}
            tip="Check that the parties are who they say they are. A corporation must be duly registered with the SEC. Verify the signatory has authority to bind the corporation (look for a board resolution or Secretary's Certificate)."
          />
          <StepCard
            number={2}
            title="Definition of Terms"
            description="Many contracts define specific terms to control their meaning throughout the document. These contractual definitions take priority over dictionary meanings — read them carefully before reading the rest of the contract."
            tip="Pay attention to defined terms when they appear capitalized in the body of the contract (e.g., 'Confidential Information', 'Services', 'Deliverables'). Always trace them back to their definition."
          />
          <StepCard
            number={3}
            title="Obligations of Each Party"
            description="The heart of the contract — what each party promises to do or refrain from doing. Look for: specific deliverables and deadlines, quality standards, reporting requirements, and approval processes. Vague obligations lead to disputes."
            tip="If an obligation says 'shall use best efforts' vs. 'shall deliver,' the difference is significant. 'Best efforts' is harder to enforce than a concrete delivery obligation."
          />
          <StepCard
            number={4}
            title="Payment Terms & Consideration"
            description="The amount, schedule, currency, and method of payment. Also look for: invoicing procedures, late payment penalties, payment upon milestone completion vs. calendar dates, and any conditions precedent to payment."
            example={'Payment of ₱500,000.00 shall be made within thirty (30) days from receipt of invoice. Late payments shall bear interest at 12% per annum computed from the due date.'}
            tip="Under Philippine law, the legal interest rate for loans and forbearance is 6% per annum (BSP Circular 799). Contractual rates higher than this are valid but must be expressly agreed upon."
          />
          <StepCard
            number={5}
            title="Term & Termination"
            description="How long the contract lasts and how either party can end it. Distinguish between: termination for cause (due to breach), termination for convenience (without fault), and automatic expiry. Check required notice periods for each."
            example={'This Agreement shall be for a period of one (1) year from the Effectivity Date and shall automatically renew for successive one-year terms unless either party provides sixty (60) days written notice of non-renewal.'}
            tip="Termination for convenience clauses favor the party that can invoke them. If only one party has this right, negotiate for mutual termination for convenience."
          />
          <StepCard
            number={6}
            title="Liability, Indemnification & Warranties"
            description="These clauses allocate risk between the parties. Indemnification requires one party to compensate the other for specified losses. Warranties are promises about the quality or condition of goods/services. Limitation of liability caps the total exposure."
            tip="Philippine courts can void unconscionable limitation of liability clauses under the principle that contracts contrary to morals, good customs, or public policy are null and void (Civil Code Art. 1306)."
          />
          <StepCard
            number={7}
            title="Dispute Resolution"
            description="How disputes will be resolved — through Philippine courts (which court has jurisdiction?), mediation, or arbitration (under RA 9285, the ADR Act). Arbitration is generally faster and more confidential than court litigation."
            example={'Any dispute arising from this Agreement shall be submitted to arbitration under the Rules of the Philippine Dispute Resolution Center, Inc. (PDRCI), before a sole arbitrator.'}
            tip="If the contract specifies venue (e.g., 'courts of Makati City'), it doesn't necessarily mean only Makati courts have jurisdiction — Philippine courts apply the rules of venue strictly only when stated as 'exclusive.'"
          />
          <StepCard
            number={8}
            title="Governing Law"
            description="Specifies which country's laws govern the contract. For Philippine transactions, Philippine law should govern. If a foreign law is specified, Philippine courts may still apply Philippine public policy rules — some Philippine rights cannot be waived by contract."
            tip="Under Philippine law, certain rights cannot be contracted away regardless of governing law: labor rights, consumer protection rights, and constitutional guarantees."
          />
        </div>

        {/* Red Flags */}
        <div className="bg-red-50 rounded-xl border border-red-200 p-5 mb-6">
          <h3 className="text-sm font-bold text-red-800 mb-4">🚩 Red Flags to Watch For</h3>
          <div className="space-y-3">
            {RED_FLAGS.map(({ flag, detail }) => (
              <div key={flag} className="flex gap-3">
                <span className="text-red-400 shrink-0 mt-0.5">⚠</span>
                <div>
                  <p className="text-xs font-bold text-red-800">{flag}</p>
                  <p className="text-xs text-red-700 leading-relaxed mt-0.5">{detail}</p>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* AI Contract Review CTA */}
        <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-5 flex flex-col sm:flex-row items-start sm:items-center gap-4 mb-6">
          <div>
            <p className="text-sm font-semibold text-emerald-900">Let AI review your contract</p>
            <p className="text-xs text-emerald-700 mt-0.5">Upload a PDF or DOCX — our AI flags risky clauses under Philippine law.</p>
          </div>
          <Link
            href="/contract-review"
            className="shrink-0 text-xs bg-emerald-600 hover:bg-emerald-700 text-white font-semibold px-4 py-2 rounded-lg transition-colors"
          >
            AI Contract Review →
          </Link>
        </div>

        <div className="flex items-center justify-between">
          <Link href="/learn/philippine-law" className="inline-flex items-center gap-1.5 text-sm text-gray-500 hover:text-blue-600 transition-colors">
            <ArrowLeft className="w-4 h-4" />
            Previous: Philippine Law
          </Link>
          <Link href="/learn/bir-regulation" className="inline-flex items-center gap-1.5 text-sm text-amber-600 hover:text-amber-700 transition-colors">
            Next: How to Read a BIR Regulation
            <ChevronRight className="w-4 h-4" />
          </Link>
        </div>
      </main>
    </div>
  )
}
