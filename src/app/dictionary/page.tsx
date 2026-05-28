'use client'

import { useState, useMemo } from 'react'
import Link from 'next/link'
import { ArrowLeft, BookOpen, Search } from 'lucide-react'

// ─── Dictionary Data ──────────────────────────────────────────────────────────

export type DictCategory =
  | 'Constitutional'
  | 'Civil Law'
  | 'Criminal Law'
  | 'Corporate'
  | 'Labor'
  | 'Tax'
  | 'Property'
  | 'Procedure'

interface Term {
  term: string
  definition: string
  category: DictCategory
  related?: string    // related search on PH-Law
}

const DICT_TERMS: Term[] = [
  // Constitutional
  { term: 'Due Process', category: 'Constitutional', definition: 'The constitutional guarantee that no person shall be deprived of life, liberty, or property without due process of law. Includes substantive (fair laws) and procedural (fair procedures) components.', related: 'due process' },
  { term: 'Equal Protection', category: 'Constitutional', definition: 'Constitutional guarantee that no person or class of persons shall be denied the same protection of the laws enjoyed by other persons in like circumstances.', related: 'equal protection' },
  { term: 'Bill of Rights', category: 'Constitutional', definition: 'Article III of the 1987 Philippine Constitution enumerating the fundamental rights of individuals against government action, including speech, religion, privacy, and due process rights.' },
  { term: 'Habeas Corpus', category: 'Constitutional', definition: 'A writ requiring a person under arrest to be brought before a court to secure their release unless lawful grounds for detention can be shown. Protects against illegal detention.' },
  { term: 'Certiorari', category: 'Constitutional', definition: 'A special civil action filed with the Supreme Court or Court of Appeals to correct grave abuse of discretion amounting to lack or excess of jurisdiction by a lower court or tribunal.', related: 'certiorari' },
  { term: 'Mandamus', category: 'Constitutional', definition: 'A writ issued by a court commanding a government official, agency, or lower court to perform a ministerial duty required by law.' },
  { term: 'Prohibition', category: 'Constitutional', definition: 'A writ that commands a lower court or tribunal to desist from further proceedings in an action when it is acting without or in excess of its jurisdiction.' },
  { term: 'En Banc', category: 'Constitutional', definition: 'A session of a court (usually the Supreme Court) in which all justices sit together to hear a case, as opposed to a smaller panel or division.' },

  // Civil Law
  { term: 'Obligation', category: 'Civil Law', definition: 'A juridical necessity to give, to do, or not to do. Under the Civil Code, obligations arise from law, contracts, quasi-contracts, delicts, and quasi-delicts.', related: 'obligation' },
  { term: 'Contract', category: 'Civil Law', definition: 'A meeting of minds between two persons whereby one binds himself to give something or to render some service to another. Requires consent, object, and cause.', related: 'contract' },
  { term: 'Prescription', category: 'Civil Law', definition: 'The acquisition of ownership or extinguishment of obligations through the lapse of time fixed by law. Acquisitive prescription (ownership) vs. extinctive prescription (actions).', related: 'prescription' },
  { term: 'Quasi-delict', category: 'Civil Law', definition: 'An act or omission causing damage to another through fault or negligence, without any pre-existing contractual relation between the parties. Gives rise to civil liability under Art. 2176 of the Civil Code.', related: 'quasi-delict' },
  { term: 'Damages', category: 'Civil Law', definition: 'Monetary compensation awarded for a legal wrong. Types: actual/compensatory, moral, nominal, temperate, liquidated, and exemplary/corrective damages.', related: 'damages' },
  { term: 'Estoppel', category: 'Civil Law', definition: 'A principle that prevents a person from asserting a position inconsistent with one previously taken, when another person has detrimentally relied on the earlier position.', related: 'estoppel' },
  { term: 'Laches', category: 'Civil Law', definition: 'Failure to assert a right within a reasonable time, leading to a presumption of abandonment. An equitable defense against stale claims.' },
  { term: 'Rescission', category: 'Civil Law', definition: 'The cancellation of a contract which restores the parties to their original positions, as if the contract was never made. Available for lesion, fraud, or certain defects.' },
  { term: 'Annulment', category: 'Civil Law', definition: 'A judicial declaration that a marriage is void or voidable. Grounds include lack of parental consent (ages 18–21), insanity, fraud, force, or incurable impotency.', related: 'annulment' },
  { term: 'Legal Separation', category: 'Civil Law', definition: 'A court decree separating spouses from bed and board without dissolving the marriage bond. Allows division of property but neither spouse may remarry.', related: 'legal separation' },

  // Criminal Law
  { term: 'Information', category: 'Criminal Law', definition: 'A formal written accusation filed by a public prosecutor charging a person with an offense. It is the instrument by which criminal prosecution is commenced in court.', related: 'information' },
  { term: 'Arraignment', category: 'Criminal Law', definition: 'The stage in criminal proceedings where the accused is formally read the charge and asked to enter a plea of guilty or not guilty before the court.', related: 'arraignment' },
  { term: 'Bail', category: 'Criminal Law', definition: 'Security given for the release of a person in custody to guarantee their appearance at trial. May be denied for offenses punishable by reclusion perpetua when evidence of guilt is strong.', related: 'bail' },
  { term: 'Plea Bargaining', category: 'Criminal Law', definition: 'An agreement in a criminal case between the prosecutor and the accused, whereby the accused pleads guilty to a lesser charge in exchange for a reduced sentence.', related: 'plea bargain' },
  { term: 'Probation', category: 'Criminal Law', definition: 'A disposition where a convicted offender, instead of imprisonment, is released subject to conditions set by the court. Available if the penalty imposed does not exceed 6 years.', related: 'probation' },
  { term: 'Recidivism', category: 'Criminal Law', definition: 'An aggravating circumstance where the accused, at the time of the trial, has been previously convicted by final judgment of another crime embraced in the same title of the Revised Penal Code.', related: 'recidivism' },
  { term: 'Mitigating Circumstance', category: 'Criminal Law', definition: 'Factors that do not excuse a crime but lower the gravity of the offense for purposes of imposing a reduced penalty. Examples: minority, voluntary surrender, passion or obfuscation.', related: 'mitigating' },
  { term: 'Reclusion Perpetua', category: 'Criminal Law', definition: 'A Philippine penalty of imprisonment for a fixed period of 20 years and 1 day to 40 years, with the accessory penalties provided by law. Distinct from life imprisonment.' },
  { term: 'Preliminary Investigation', category: 'Criminal Law', definition: 'An inquiry conducted by a prosecutor to determine if there is sufficient ground to engender a well-founded belief that a crime has been committed and the respondent is probably guilty.', related: 'preliminary investigation' },

  // Corporate
  { term: 'Articles of Incorporation', category: 'Corporate', definition: 'The primary document filed with the SEC to incorporate a company, containing its name, purpose, principal office, term, authorized capital stock, incorporators, and directors.', related: 'articles of incorporation' },
  { term: 'By-Laws', category: 'Corporate', definition: 'Internal rules governing the management of a corporation, including meeting procedures, officer duties, voting rights, and other operational matters. Filed with and approved by the SEC.', related: 'by-laws' },
  { term: 'Quorum', category: 'Corporate', definition: 'The minimum number of shareholders or directors who must be present at a meeting for business to be validly transacted. For corporations, a majority of the outstanding capital stock or board members.', related: 'quorum' },
  { term: 'Proxy', category: 'Corporate', definition: 'Written authorization given by a stockholder to another person (the proxy) to vote shares at a stockholders\' meeting. Must be in writing and filed before the meeting.', related: 'proxy' },
  { term: 'One-Person Corporation (OPC)', category: 'Corporate', definition: 'A corporation with a single stockholder, introduced under the Revised Corporation Code (RA 11232). The single stockholder acts as the sole director and president.', related: 'one person corporation' },
  { term: 'Stock Corporation', category: 'Corporate', definition: 'A corporation that has a capital stock divided into shares and is authorized to distribute dividends to shareholders based on their shareholdings.', related: 'stock corporation' },
  { term: 'Derivative Suit', category: 'Corporate', definition: 'A lawsuit filed by a stockholder on behalf of the corporation against directors or officers for acts prejudicial to the corporation, when the corporation itself refuses to act.', related: 'derivative suit' },
  { term: 'SEC (Securities and Exchange Commission)', category: 'Corporate', definition: 'The Philippine government agency that regulates corporations, partnerships, and the capital market. Handles registration, reporting, and enforcement of the Corporation Code and Securities Regulation Code.' },

  // Labor
  { term: 'Security of Tenure', category: 'Labor', definition: 'A constitutional right of employees to remain in employment unless dismissed for a just or authorized cause and with due process. Dismissal without cause is illegal and entitles the employee to reinstatement and back wages.', related: 'security of tenure' },
  { term: 'Constructive Dismissal', category: 'Labor', definition: 'An involuntary resignation resulting from the employer\'s act of making continued employment impossible, unreasonable, or unlikely. Treated legally the same as illegal dismissal.', related: 'constructive dismissal' },
  { term: '13th Month Pay', category: 'Labor', definition: 'Mandatory pay equivalent to 1/12 of an employee\'s total basic salary earned during the calendar year. Required by PD 851 for all rank-and-file employees. Must be paid on or before December 24.', related: '13th month pay' },
  { term: 'NLRC (National Labor Relations Commission)', category: 'Labor', definition: 'A quasi-judicial body attached to the DOLE that adjudicates labor disputes including illegal dismissal, money claims, unfair labor practices, and strikes.', related: 'NLRC' },
  { term: 'CBA (Collective Bargaining Agreement)', category: 'Labor', definition: 'A contract between an employer and the recognized collective bargaining agent (union) governing wages, benefits, and working conditions. Typically valid for 5 years.', related: 'collective bargaining' },
  { term: 'DOLE (Department of Labor and Employment)', category: 'Labor', definition: 'The executive agency responsible for policy-making, programming, and servicing to promote gainful employment and regulate labor relations in the Philippines.' },
  { term: 'Regular Employee', category: 'Labor', definition: 'An employee who has been engaged to perform activities usually necessary or desirable in the usual business of the employer, or who has completed the probationary period (not exceeding 6 months).', related: 'regular employee' },
  { term: 'Just Cause', category: 'Labor', definition: 'Grounds for dismissal attributable to the employee\'s fault or negligence under Art. 297 of the Labor Code: serious misconduct, willful disobedience, gross neglect, fraud, commission of a crime, or analogous causes.', related: 'just cause' },

  // Tax
  { term: 'BIR (Bureau of Internal Revenue)', category: 'Tax', definition: 'The Philippine government agency under the Department of Finance responsible for assessing and collecting all national internal revenue taxes, fees, and charges.' },
  { term: 'VAT (Value-Added Tax)', category: 'Tax', definition: 'A 12% tax on the sale, barter, exchange, or lease of goods or properties and services in the Philippines. Businesses with annual gross sales exceeding ₱3 million are required to register as VAT taxpayers.', related: 'VAT' },
  { term: 'Withholding Tax', category: 'Tax', definition: 'A tax deducted at source by the payor before remitting payment to the payee. Covers compensation income (withholding tax on compensation) and passive income (final withholding tax).', related: 'withholding tax' },
  { term: 'Revenue Regulation (RR)', category: 'Tax', definition: 'An issuance signed by the Secretary of Finance upon recommendation of the Commissioner of Internal Revenue that specifies, prescribes, or defines rules and regulations for the effective enforcement of tax laws.', related: 'revenue regulation' },
  { term: 'Assessment Notice', category: 'Tax', definition: 'A formal demand letter from the BIR requiring payment of deficiency taxes. Must be preceded by a Preliminary Assessment Notice (PAN) and can be protested within 30 days.', related: 'assessment notice' },
  { term: 'Tax Credit Certificate (TCC)', category: 'Tax', definition: 'A document issued by the BIR or BOC evidencing the amount of tax credit due a taxpayer, which can be applied against future tax liabilities or converted to a tax refund.', related: 'tax credit' },
  { term: 'Estate Tax', category: 'Tax', definition: 'A tax on the transmission of the net estate of a deceased person to their heirs. Under TRAIN (RA 10963), the rate is a flat 6% on the net estate exceeding ₱5 million.', related: 'estate tax' },

  // Property
  { term: 'Torrens System', category: 'Property', definition: 'The Philippine system of land registration introduced by Act 496, where a certificate of title (TCT/OCT) is conclusive evidence of ownership. Based on the Australian system introduced by Sir Robert Torrens.', related: 'torrens' },
  { term: 'TCT (Transfer Certificate of Title)', category: 'Property', definition: 'A certificate issued by the Register of Deeds evidencing ownership of registered land. Issued upon transfer of ownership from a previous registered owner.', related: 'TCT' },
  { term: 'Eminent Domain', category: 'Property', definition: 'The right of the State to take private property for public use upon payment of just compensation. A constitutional power that cannot be surrendered but must comply with due process.', related: 'eminent domain' },
  { term: 'Easement', category: 'Property', definition: 'A real right constituted on another\'s property for the benefit of another estate (praedial) or person (personal), imposing on the owner a duty to allow certain use or abstain from certain acts.', related: 'easement' },
  { term: 'Lis Pendens', category: 'Property', definition: 'A notice registered against a title in the Registry of Deeds warning that there is pending litigation involving the property, alerting potential buyers or mortgagees.', related: 'lis pendens' },
  { term: 'Encumbrance', category: 'Property', definition: 'Any lien, mortgage, easement, restriction, or other claim on real property that limits the owner\'s use or transferability. Annotated on the title in the Registry of Deeds.' },

  // Procedure
  { term: 'Jurisdiction', category: 'Procedure', definition: 'The authority of a court to hear and decide a case. Encompasses jurisdiction over the subject matter (type of case), territory (geographic area), and person (parties before the court).', related: 'jurisdiction' },
  { term: 'Summons', category: 'Procedure', definition: 'A writ directing the sheriff to notify the defendant that a civil action has been filed against them, and to serve a copy of the complaint requiring them to answer within the prescribed period.', related: 'summons' },
  { term: 'Demurrer to Evidence', category: 'Procedure', definition: 'A motion filed by the defendant after the plaintiff has rested its case, arguing that the evidence presented is insufficient to support a judgment in plaintiff\'s favor.', related: 'demurrer' },
  { term: 'Writ of Execution', category: 'Procedure', definition: 'A court order directing the sheriff to enforce a final and executory judgment, such as by seizing and selling the debtor\'s property to satisfy a money judgment.', related: 'writ of execution' },
  { term: 'Res Judicata', category: 'Procedure', definition: 'A doctrine preventing relitigation of matters already decided by a final judgment. Requires identity of parties, subject matter, and cause of action between the prior and current cases.', related: 'res judicata' },
  { term: 'Forum Non Conveniens', category: 'Procedure', definition: 'A discretionary power that allows a court to decline to exercise its jurisdiction over a case when another court or forum is more convenient or appropriate for the dispute.' },
  { term: 'Interpleader', category: 'Procedure', definition: 'A special civil action where a person who holds property or money claimed by two or more parties files suit to compel them to litigate their claims against each other rather than against the stakeholder.', related: 'interpleader' },
]

const CATEGORIES: { key: DictCategory; emoji: string; color: string; count: number }[] = [
  { key: 'Constitutional', emoji: '🏛️', color: 'bg-blue-100 text-blue-700 border-blue-200',    count: DICT_TERMS.filter(t => t.category === 'Constitutional').length },
  { key: 'Civil Law',      emoji: '⚖️', color: 'bg-indigo-100 text-indigo-700 border-indigo-200', count: DICT_TERMS.filter(t => t.category === 'Civil Law').length },
  { key: 'Criminal Law',   emoji: '🔒', color: 'bg-red-100 text-red-700 border-red-200',         count: DICT_TERMS.filter(t => t.category === 'Criminal Law').length },
  { key: 'Corporate',      emoji: '🏢', color: 'bg-orange-100 text-orange-700 border-orange-200', count: DICT_TERMS.filter(t => t.category === 'Corporate').length },
  { key: 'Labor',          emoji: '👷', color: 'bg-green-100 text-green-700 border-green-200',   count: DICT_TERMS.filter(t => t.category === 'Labor').length },
  { key: 'Tax',            emoji: '💰', color: 'bg-amber-100 text-amber-700 border-amber-200',   count: DICT_TERMS.filter(t => t.category === 'Tax').length },
  { key: 'Property',       emoji: '🏠', color: 'bg-emerald-100 text-emerald-700 border-emerald-200', count: DICT_TERMS.filter(t => t.category === 'Property').length },
  { key: 'Procedure',      emoji: '📋', color: 'bg-purple-100 text-purple-700 border-purple-200', count: DICT_TERMS.filter(t => t.category === 'Procedure').length },
]

export default function DictionaryPage() {
  const [query, setQuery]     = useState('')
  const [active, setActive]   = useState<DictCategory | 'All'>('All')

  const filtered = useMemo(() => {
    return DICT_TERMS.filter(t => {
      const matchCat = active === 'All' || t.category === active
      const q = query.trim().toLowerCase()
      const matchQ  = !q || t.term.toLowerCase().includes(q) || t.definition.toLowerCase().includes(q)
      return matchCat && matchQ
    }).sort((a, b) => a.term.localeCompare(b.term))
  }, [query, active])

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
        <div className="bg-white rounded-2xl border border-gray-200 p-6 mb-6">
          <div className="flex items-center gap-3 mb-3">
            <BookOpen className="w-6 h-6 text-blue-600" />
            <h2 className="text-2xl font-bold text-gray-900">Legal Dictionary</h2>
          </div>
          <p className="text-sm text-gray-500 mb-5">
            Plain-English definitions of {DICT_TERMS.length} Philippine legal terms — organized by area of law.
            Click any term to search related laws and cases on PH-Law.
          </p>

          {/* Search */}
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
            <input
              type="text"
              value={query}
              onChange={e => setQuery(e.target.value)}
              placeholder="Search terms... (e.g. bail, contract, VAT)"
              className="w-full pl-9 pr-4 py-2.5 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            />
          </div>
        </div>

        {/* Category pills */}
        <div className="flex flex-wrap gap-2 mb-6">
          <button
            onClick={() => setActive('All')}
            className={`px-3 py-1.5 rounded-full text-xs font-medium border transition-colors ${
              active === 'All'
                ? 'bg-blue-600 text-white border-blue-600'
                : 'bg-white text-gray-600 border-gray-200 hover:border-blue-300'
            }`}
          >
            All ({DICT_TERMS.length})
          </button>
          {CATEGORIES.map(cat => (
            <button
              key={cat.key}
              onClick={() => setActive(cat.key)}
              className={`px-3 py-1.5 rounded-full text-xs font-medium border transition-colors ${
                active === cat.key
                  ? 'bg-blue-600 text-white border-blue-600'
                  : `bg-white text-gray-600 border-gray-200 hover:border-blue-300`
              }`}
            >
              {cat.emoji} {cat.key} ({cat.count})
            </button>
          ))}
        </div>

        {/* Results count */}
        <p className="text-xs text-gray-400 mb-4">
          {filtered.length} term{filtered.length !== 1 ? 's' : ''}
          {query ? ` matching "${query}"` : ''}
          {active !== 'All' ? ` in ${active}` : ''}
        </p>

        {/* Terms */}
        {filtered.length === 0 ? (
          <div className="text-center py-16">
            <p className="text-3xl mb-3">📖</p>
            <p className="text-sm text-gray-400">No terms found. Try different keywords.</p>
          </div>
        ) : (
          <div className="space-y-3">
            {filtered.map(t => {
              const catMeta = CATEGORIES.find(c => c.key === t.category)
              return (
                <div key={t.term} className="bg-white rounded-xl border border-gray-200 p-5 hover:border-blue-200 transition-colors">
                  <div className="flex items-start justify-between gap-3 mb-2">
                    <h3 className="text-sm font-bold text-gray-900">{t.term}</h3>
                    <span className={`shrink-0 text-xs px-2 py-0.5 rounded-full border font-medium ${catMeta?.color ?? 'bg-gray-100 text-gray-500 border-gray-200'}`}>
                      {catMeta?.emoji} {t.category}
                    </span>
                  </div>
                  <p className="text-sm text-gray-600 leading-relaxed">{t.definition}</p>
                  {t.related && (
                    <Link
                      href={`/?q=${encodeURIComponent(t.related)}`}
                      className="inline-flex items-center gap-1 mt-3 text-xs text-blue-600 hover:underline"
                    >
                      Search &ldquo;{t.related}&rdquo; in PH-Law →
                    </Link>
                  )}
                </div>
              )
            })}
          </div>
        )}
      </main>
    </div>
  )
}
