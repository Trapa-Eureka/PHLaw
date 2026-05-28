import Link from 'next/link'
import { ArrowLeft, ChevronRight } from 'lucide-react'
import type { Metadata } from 'next'

export const metadata: Metadata = {
  title: 'How to Read a Philippine Court Decision — PH-Law',
  description: 'A step-by-step guide to understanding the anatomy of a Philippine Supreme Court decision — GR number, ponente, facts, issues, ruling, and ratio decidendi.',
}

function StepCard({ number, title, description, example, tip }: {
  number: number; title: string; description: string; example?: string; tip?: string
}) {
  return (
    <div className="bg-white rounded-xl border border-gray-200 p-5">
      <div className="flex items-start gap-4">
        <div className="w-8 h-8 rounded-full bg-blue-600 text-white text-sm font-bold flex items-center justify-center shrink-0">
          {number}
        </div>
        <div className="flex-1 min-w-0">
          <h3 className="text-sm font-bold text-gray-900 mb-1.5">{title}</h3>
          <p className="text-sm text-gray-600 leading-relaxed">{description}</p>
          {example && (
            <div className="mt-3 bg-gray-50 rounded-lg p-3 border-l-4 border-blue-300">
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

export default function CourtDecisionGuidePage() {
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
          <span className="text-gray-700">Court Decision</span>
        </div>

        {/* Hero */}
        <div className="bg-blue-50 rounded-2xl border border-blue-200 p-6 mb-8">
          <p className="text-3xl mb-3">⚖️</p>
          <h2 className="text-2xl font-bold text-gray-900 mb-2">How to Read a Philippine Court Decision</h2>
          <p className="text-sm text-blue-700 font-medium mb-3">Supreme Court Jurisprudence · ~8 min read</p>
          <p className="text-sm text-gray-600 leading-relaxed">
            Philippine Supreme Court decisions follow a predictable structure. Once you know where to look,
            you can quickly find what matters — who won, why they won, and what legal principle the court established.
          </p>
        </div>

        {/* Overview box */}
        <div className="bg-white rounded-xl border border-gray-200 p-5 mb-6">
          <h3 className="text-sm font-bold text-gray-700 mb-3 uppercase tracking-wide">Anatomy of a Decision</h3>
          <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
            {['GR No.', 'Ponente', 'Facts', 'Issues', 'Ruling', 'Ratio'].map((s, i) => (
              <div key={s} className="text-center">
                <div className="w-8 h-8 rounded-full bg-blue-100 text-blue-700 text-xs font-bold flex items-center justify-center mx-auto mb-1">
                  {i + 1}
                </div>
                <p className="text-xs text-gray-600">{s}</p>
              </div>
            ))}
          </div>
        </div>

        {/* Steps */}
        <div className="space-y-4 mb-8">
          <StepCard
            number={1}
            title="GR Number & Caption"
            description="The GR (General Register) number is the unique identifier for each Supreme Court case. The caption shows the case title — typically 'Petitioner vs. Respondent'. Always note the GR number when citing a case; it's the most reliable identifier."
            example="G.R. No. 274549 — PEOPLE OF THE PHILIPPINES vs. XXX, ACCUSED-APPELLANT"
            tip="In PH-Law, you can search directly by GR number (e.g., 'GR 274549') to find the exact decision."
          />
          <StepCard
            number={2}
            title="Ponente & Date Promulgated"
            description="The ponente is the justice assigned to write the decision. The date promulgated is when the decision was officially released. En banc decisions are written by the full court; division decisions are by 5-member divisions."
            example="Ponente: HERNANDO, J.  |  Promulgated: May 15, 2026  |  Division: Second Division"
            tip="Per curiam decisions (no named ponente) are typically landmark rulings or administrative matters."
          />
          <StepCard
            number={3}
            title="Facts of the Case"
            description="This section narrates what happened — the background, the events leading to the dispute, and the procedural history (how the case moved through lower courts). Read this carefully: the outcome often hinges on specific factual details."
            tip="Courts are bound by the factual findings of trial courts unless there is clear error. The Supreme Court is primarily a court of law, not fact."
          />
          <StepCard
            number={4}
            title="Issues Presented"
            description="The court frames the legal questions it must resolve. These are usually phrased as: 'Whether or not [X] is valid/constitutional/applicable.' The number of issues determines how many sub-rulings follow."
            example="I. Whether the lower court erred in finding the accused guilty beyond reasonable doubt.\nII. Whether the penalty imposed was proper."
          />
          <StepCard
            number={5}
            title="The Ruling (Holding)"
            description="The operative part of the decision — what the court actually decided. Look for 'WHEREFORE' or 'FOR THESE REASONS' near the end of the decision. This is the binding part that the parties must follow."
            example="WHEREFORE, the appeal is DISMISSED. The Decision of the Court of Appeals is AFFIRMED with MODIFICATION..."
            tip="Only the dispositive portion (the 'WHEREFORE' paragraph) is technically binding on the parties. Everything else is the court's reasoning."
          />
          <StepCard
            number={6}
            title="Ratio Decidendi (Legal Reasoning)"
            description="The ratio decidendi is the legal principle or reasoning that compelled the court's decision. This is the part that creates precedent (stare decisis). It's different from obiter dictum — statements made in passing that aren't binding."
            tip="When lawyers cite a case, they're almost always referring to the ratio — the 'why' behind the ruling. This is the most important part for legal research."
          />
        </div>

        {/* Key Vocabulary */}
        <div className="bg-white rounded-xl border border-gray-200 p-5 mb-6">
          <h3 className="text-sm font-bold text-gray-700 mb-4">Key Vocabulary</h3>
          <div className="space-y-3">
            {[
              { term: 'Stare Decisis', def: 'Doctrine requiring courts to follow precedents established in prior decisions with similar facts.' },
              { term: 'Obiter Dictum', def: 'Statements in a decision that are not essential to the ruling — persuasive but not binding precedent.' },
              { term: 'Per Curiam', def: 'A decision issued in the name of the full court without identifying the specific authoring justice.' },
              { term: 'Petition for Review on Certiorari', def: 'The usual vehicle for bringing a case to the Supreme Court — challenges questions of law, not fact.' },
              { term: 'Dissenting Opinion', def: 'A separate opinion by one or more justices who disagree with the majority ruling.' },
            ].map(({ term, def }) => (
              <div key={term} className="flex gap-3">
                <span className="shrink-0 text-xs font-bold text-blue-700 w-40 pt-0.5">{term}</span>
                <span className="text-xs text-gray-600 leading-relaxed">{def}</span>
              </div>
            ))}
          </div>
        </div>

        {/* CTA */}
        <div className="bg-blue-50 border border-blue-200 rounded-xl p-5 flex flex-col sm:flex-row items-start sm:items-center gap-4">
          <div>
            <p className="text-sm font-semibold text-blue-900">Try it now — search for a real case</p>
            <p className="text-xs text-blue-700 mt-0.5">Apply what you learned by reading an actual Supreme Court decision on PH-Law.</p>
          </div>
          <Link
            href="/?q=ruling+doctrine&type=jurisprudence"
            className="shrink-0 text-xs bg-blue-600 hover:bg-blue-700 text-white font-semibold px-4 py-2 rounded-lg transition-colors"
          >
            Browse Cases →
          </Link>
        </div>

        <div className="mt-6 flex items-center justify-between">
          <Link href="/learn" className="inline-flex items-center gap-1.5 text-sm text-gray-500 hover:text-blue-600 transition-colors">
            <ArrowLeft className="w-4 h-4" />
            All Guides
          </Link>
          <Link href="/learn/philippine-law" className="inline-flex items-center gap-1.5 text-sm text-indigo-600 hover:text-indigo-700 transition-colors">
            Next: How to Read a Philippine Law
            <ChevronRight className="w-4 h-4" />
          </Link>
        </div>
      </main>
    </div>
  )
}
