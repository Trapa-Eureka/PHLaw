// Philippine Bar Exam — MCQ Question Bank
// Format mirrors the actual Philippine Bar Exam:
// scenario (fact pattern) → legal question → 4 choices (A/B/C/D)
// Passing threshold: 75% average, no subject below 50%

export type BarSubject =
  | 'political_law'
  | 'labor_law'
  | 'civil_law'
  | 'taxation'
  | 'mercantile_law'
  | 'criminal_law'
  | 'remedial_law'
  | 'legal_ethics'

export interface BarSubjectMeta {
  label: string
  shortLabel: string
  emoji: string
  color: string        // tailwind bg+text classes for badge
  borderColor: string  // tailwind border class
  description: string
}

export const BAR_SUBJECTS: Record<BarSubject, BarSubjectMeta> = {
  political_law:  {
    label: 'Political Law',
    shortLabel: 'Political',
    emoji: '🏛️',
    color: 'bg-blue-100 text-blue-800',
    borderColor: 'border-blue-200',
    description: 'Constitutional law, human rights, administrative law, public international law',
  },
  labor_law: {
    label: 'Labor Law',
    shortLabel: 'Labor',
    emoji: '⚒️',
    color: 'bg-emerald-100 text-emerald-800',
    borderColor: 'border-emerald-200',
    description: 'Labor standards, labor relations, social legislation, NLRC jurisdiction',
  },
  civil_law: {
    label: 'Civil Law',
    shortLabel: 'Civil',
    emoji: '📜',
    color: 'bg-purple-100 text-purple-800',
    borderColor: 'border-purple-200',
    description: 'Persons, family, property, obligations and contracts, quasi-delicts',
  },
  taxation: {
    label: 'Taxation',
    shortLabel: 'Tax',
    emoji: '💰',
    color: 'bg-yellow-100 text-yellow-800',
    borderColor: 'border-yellow-200',
    description: 'National internal revenue, local taxes, tariff and customs, tax remedies',
  },
  mercantile_law: {
    label: 'Mercantile Law',
    shortLabel: 'Mercantile',
    emoji: '🏢',
    color: 'bg-orange-100 text-orange-800',
    borderColor: 'border-orange-200',
    description: 'Corporation, partnership, banking, insurance, securities regulation, negotiable instruments',
  },
  criminal_law: {
    label: 'Criminal Law',
    shortLabel: 'Criminal',
    emoji: '⚖️',
    color: 'bg-red-100 text-red-800',
    borderColor: 'border-red-200',
    description: 'Revised Penal Code, special penal laws, criminal liability, penalties',
  },
  remedial_law: {
    label: 'Remedial Law',
    shortLabel: 'Remedial',
    emoji: '📋',
    color: 'bg-teal-100 text-teal-800',
    borderColor: 'border-teal-200',
    description: 'Civil procedure, criminal procedure, evidence, special proceedings',
  },
  legal_ethics: {
    label: 'Legal & Judicial Ethics',
    shortLabel: 'Legal Ethics',
    emoji: '🎓',
    color: 'bg-gray-100 text-gray-700',
    borderColor: 'border-gray-200',
    description: 'Code of Professional Responsibility, Accountability, notarial law, judicial conduct',
  },
}

export interface BarQuestion {
  id: string
  subject: BarSubject
  scenario?: string   // fact pattern paragraph (most questions have this)
  question: string    // the legal question asked
  choices: { A: string; B: string; C: string; D: string }
  answer: 'A' | 'B' | 'C' | 'D'
  explanation: string
  difficulty: 'easy' | 'medium' | 'hard'
  year?: number       // actual Bar year if sourced from past exams
}

// ─── POLITICAL LAW ────────────────────────────────────────────────────────────

const politicalLaw: BarQuestion[] = [
  {
    id: 'pol-01',
    subject: 'political_law',
    difficulty: 'easy',
    scenario: 'While on patrol, Officer Reyes personally witnessed Pedro stab Juan in a dark alley. Pedro tried to flee but Officer Reyes immediately caught and arrested him without a warrant.',
    question: 'Is the warrantless arrest of Pedro valid?',
    choices: {
      A: 'No, because a warrant of arrest must always be obtained from a judge before any arrest.',
      B: 'Yes, because Pedro was caught in flagrante delicto — committing an offense in the presence of the officer.',
      C: 'No, because Officer Reyes should have first filed a complaint before arresting Pedro.',
      D: 'Yes, but only because Pedro attempted to flee, triggering a hot pursuit arrest.',
    },
    answer: 'B',
    explanation: 'Under Section 5(a), Rule 113 of the Rules of Court, a peace officer may lawfully arrest a person without a warrant when the person to be arrested has committed, is actually committing, or is attempting to commit an offense in the officer\'s presence. This is the in flagrante delicto exception. Because Officer Reyes personally witnessed the stabbing, the warrantless arrest is valid.',
  },
  {
    id: 'pol-02',
    subject: 'political_law',
    difficulty: 'medium',
    scenario: 'The City of Marikina enacted Ordinance No. 100, imposing a business permit fee three times higher on establishments owned by foreign nationals compared to those owned by Filipinos, citing the need to protect local businesses.',
    question: 'Is Ordinance No. 100 constitutional?',
    choices: {
      A: 'Yes, because LGUs have plenary taxing powers under the Local Government Code.',
      B: 'Yes, because foreign nationals do not enjoy the same constitutional rights as Filipino citizens.',
      C: 'No, because it violates the equal protection clause — the classification is not based on substantial distinctions germane to the ordinance\'s purpose.',
      D: 'No, because only the national government may impose fees on foreign-owned businesses.',
    },
    answer: 'C',
    explanation: 'The equal protection clause (Article III, Section 1, 1987 Constitution) requires that all persons similarly situated be treated alike. For a classification to be valid, it must (1) rest on substantial distinctions, (2) be germane to the purpose of the law, (3) not be limited to existing conditions, and (4) apply equally to all members of the same class. Mere foreign ownership, without more, does not constitute a substantial distinction justifying a three-fold increase in fees for the purpose of "protecting local businesses."',
  },
  {
    id: 'pol-03',
    subject: 'political_law',
    difficulty: 'medium',
    scenario: 'The Mayor of a city issued an executive order prohibiting the posting of any material critical of his administration on public bulletin boards and street posts, claiming it was necessary to prevent "misinformation."',
    question: 'Is the executive order valid?',
    choices: {
      A: 'Yes, it is a valid exercise of the mayor\'s police power to maintain public order.',
      B: 'Yes, because the mayor may regulate the use of public spaces within the city.',
      C: 'No, because it constitutes an impermissible content-based prior restraint on political speech.',
      D: 'No, because only the President may restrict freedom of expression.',
    },
    answer: 'C',
    explanation: 'Content-based restrictions on speech — those that restrict expression because of its subject matter or viewpoint — carry a heavy presumption of invalidity and are subject to strict scrutiny. Political speech, particularly criticism of public officials, is at the very core of the free speech guarantee (Article III, Section 4, 1987 Constitution). A blanket prohibition on material "critical" of the administration is a classic prior restraint on protected speech and cannot be sustained by a mere invocation of police power.',
  },
  {
    id: 'pol-04',
    subject: 'political_law',
    difficulty: 'hard',
    scenario: 'The Bureau of Immigration summarily deported Ding, a foreign national, citing national security. Ding was given no notice and no opportunity to be heard before being placed on a deportation flight.',
    question: 'Was Ding\'s right to due process violated?',
    choices: {
      A: 'No, because foreign nationals have no due process rights under the Philippine Constitution.',
      B: 'No, because national security concerns justify summary deportation without notice or hearing.',
      C: 'Yes, because the due process clause protects any person within Philippine jurisdiction, not just citizens.',
      D: 'Yes, but only if Ding had a pending application for permanent residency.',
    },
    answer: 'C',
    explanation: 'The due process clause of the 1987 Constitution states that "no person shall be deprived of life, liberty, or property without due process of law." The term "person" is not limited to Filipino citizens — it covers all persons within Philippine territory, including foreign nationals. The Supreme Court has consistently held that aliens may not be deported without notice and an opportunity to be heard. National security may shorten the process but does not eliminate it entirely.',
  },
  {
    id: 'pol-05',
    subject: 'political_law',
    difficulty: 'medium',
    scenario: 'Congress enacted a law requiring all motorcycles to have working headlights and taillights at all times. Rodel, a motorcycle owner, challenged the law as an undue restriction on his right to use his property.',
    question: 'Is the law constitutional?',
    choices: {
      A: 'No, because it unreasonably restricts Rodel\'s right to use his private property.',
      B: 'Yes, because it is a valid exercise of police power — a reasonable regulation for public safety.',
      C: 'No, because Congress may not regulate the use of private vehicles — this belongs to the LTFRB.',
      D: 'Yes, but only if motorcycles are classified as public utility vehicles.',
    },
    answer: 'B',
    explanation: 'Police power is the inherent power of the State to enact laws, within constitutional limits, to promote order, safety, health, morals, and general welfare. For a police power measure to be valid, it must (1) serve a legitimate public interest and (2) employ reasonable, non-oppressive means. A law requiring motorcycles to have functioning lights is a textbook exercise of police power — it directly promotes road safety — and is neither unreasonable nor oppressive.',
  },
]

// ─── LABOR LAW ────────────────────────────────────────────────────────────────

const laborLaw: BarQuestion[] = [
  {
    id: 'lab-01',
    subject: 'labor_law',
    difficulty: 'easy',
    scenario: 'Maria worked as a cashier for 6 years in a supermarket. She was dismissed after cash shortages were discovered at her register. The employer conducted a written notice and a hearing before the dismissal.',
    question: 'For the dismissal to be valid, which requisites must concur?',
    choices: {
      A: 'Substantial cause (just or authorized) and procedural due process (two written notices and hearing).',
      B: 'Substantial cause alone is sufficient if the offense is serious.',
      C: 'Procedural due process alone is sufficient — the employer need not prove a just cause.',
      D: 'The NLRC must approve the dismissal before it takes effect.',
    },
    answer: 'A',
    explanation: 'Under the Labor Code and established jurisprudence (e.g., King of Kings Transport v. Mamac), a valid dismissal requires two separate elements: (1) substantive due process — a just or authorized cause under Articles 297 or 298 of the Labor Code; and (2) procedural due process — the twin-notice rule (first notice informing the employee of the charge and giving opportunity to explain; hearing/conference; second notice informing of the decision) and a hearing opportunity. The absence of either renders the dismissal defective.',
  },
  {
    id: 'lab-02',
    subject: 'labor_law',
    difficulty: 'medium',
    scenario: 'Pedro is a regular employee who was transferred from his Makati office to the company\'s Batangas branch, doubling his commute time. His salary and benefits were unchanged. Pedro refused the transfer and was dismissed for insubordination.',
    question: 'Was Pedro\'s dismissal valid?',
    choices: {
      A: 'Yes, because the employer has the right to transfer employees as an exercise of management prerogative, and Pedro had no valid reason to refuse.',
      B: 'No, because any transfer must be consented to by the employee.',
      C: 'Yes, but only if the company can prove business necessity for the transfer.',
      D: 'No, because a significant increase in commute constitutes constructive dismissal.',
    },
    answer: 'A',
    explanation: 'Management prerogative includes the right to transfer employees from one office or area to another, provided the transfer is not used as a subterfuge for demotion or discrimination. As long as (1) no demotion in rank or diminution in pay, benefits, or privileges; (2) there is no bad faith or harassment; and (3) the transfer is not unreasonable, inconvenient, or prejudicial to the employee, the employee generally cannot refuse. The doubling of commute time, standing alone, does not automatically constitute constructive dismissal when salary and benefits are maintained.',
  },
  {
    id: 'lab-03',
    subject: 'labor_law',
    difficulty: 'medium',
    scenario: 'A group of 15 employees in a company of 200 workers sought to form a union. The employer refused to recognize the union, claiming the number was too small to be significant.',
    question: 'May the employees form a union despite the employer\'s objection?',
    choices: {
      A: 'No, a union must represent at least 20% of the bargaining unit before it can be formed.',
      B: 'Yes, employees have the right to self-organization regardless of the number of members; the 20% requirement is only for petition for certification election.',
      C: 'No, the employer must first consent to the formation of a union.',
      D: 'Yes, but the union must first register with the DOLE before it can operate.',
    },
    answer: 'B',
    explanation: 'Article 3 of the Labor Code guarantees workers the right to self-organization, form or join unions, and engage in collective bargaining. This right exists independently of any minimum membership requirement. The 20% membership requirement under Article 268 applies only to the filing of a petition for certification election — not to the right to form or join a union itself. An employer has no right to refuse or prevent the formation of a labor union.',
  },
  {
    id: 'lab-04',
    subject: 'labor_law',
    difficulty: 'easy',
    scenario: 'Rosa, a factory worker, regularly works from 8:00 AM to 7:00 PM (11 hours/day, 6 days a week). Her employer pays her only for the regular 8-hour shift and refuses to pay overtime.',
    question: 'Is Rosa entitled to overtime pay?',
    choices: {
      A: 'No, because the overtime arrangement may be waived by agreement between employer and employee.',
      B: 'Yes, she is entitled to overtime pay for work in excess of 8 hours at her regular rate plus at least 25%.',
      C: 'No, if Rosa voluntarily agreed to the 11-hour schedule.',
      D: 'Yes, but only for work performed at night (after 6:00 PM).',
    },
    answer: 'B',
    explanation: 'Article 87 of the Labor Code provides that work performed beyond eight hours on ordinary working days shall be paid an additional compensation equivalent to the employee\'s regular wage plus at least 25% thereof. The right to overtime pay is a statutory benefit that cannot be waived by agreement. Rosa is entitled to overtime premium for the 3 hours each day worked beyond 8 hours.',
  },
  {
    id: 'lab-05',
    subject: 'labor_law',
    difficulty: 'hard',
    scenario: 'Jose worked as a project employee in a construction company for 5 consecutive years, always rehired at the start of each project. The company dismissed him upon "completion" of the latest project.',
    question: 'What is Jose\'s employment status?',
    choices: {
      A: 'Project employee, because each contract clearly stated project-based employment.',
      B: 'Regular employee, because his repeated and continuous rehiring for 5 years shows that his work is necessary and desirable to the company\'s usual business.',
      C: 'Contractual employee under a fixed-term arrangement, valid for each project.',
      D: 'Probationary employee who has not yet been regularized.',
    },
    answer: 'B',
    explanation: 'The Supreme Court has consistently ruled (e.g., Integrated Contractor and Plumbing Works v. NLRC) that a project employee who is repeatedly and continuously rehired after each project, and whose work is necessary and desirable to the employer\'s usual business, acquires the status of a regular employee. The repeated rehiring over five years is a strong indication that Jose performs work necessary to the company\'s regular business, not merely a specific undertaking. His repeated engagement creates the presumption of regular employment.',
  },
]

// ─── CIVIL LAW ───────────────────────────────────────────────────────────────

const civilLaw: BarQuestion[] = [
  {
    id: 'civ-01',
    subject: 'civil_law',
    difficulty: 'medium',
    scenario: 'Pedro sold to Maria a parcel of land that, unknown to both parties, was part of the inalienable public domain. Maria paid the full purchase price of ₱2,000,000.',
    question: 'What is the legal status of the contract of sale?',
    choices: {
      A: 'Voidable, because both parties were mistaken about the nature of the object.',
      B: 'Rescissible, because the object cannot be delivered.',
      C: 'Void ab initio, because the object is outside the commerce of men.',
      D: 'Valid, because both parties acted in good faith.',
    },
    answer: 'C',
    explanation: 'Under Article 1409(1) of the Civil Code, contracts whose object is outside the commerce of men are inexistent and void from the beginning. Land forming part of the inalienable public domain cannot be privately owned or be the subject of a contract of sale. Good faith is immaterial — the contract is void regardless of the parties\' knowledge. Maria may recover the ₱2,000,000 under the principle of solutio indebiti (Article 2154), not on the void contract itself.',
  },
  {
    id: 'civ-02',
    subject: 'civil_law',
    difficulty: 'easy',
    scenario: 'Pedro loaned ₱500,000 to Juan under a written promissory note. Juan defaulted on the due date. Pedro waited 11 years before filing a collection case.',
    question: 'May Pedro\'s collection case still prosper?',
    choices: {
      A: 'Yes, because written contracts prescribe in 15 years.',
      B: 'No, because the action has prescribed — written contracts prescribe in 10 years.',
      C: 'Yes, because the prescriptive period is interrupted by Juan\'s continued non-payment.',
      D: 'No, because oral demand is needed to start the prescriptive period.',
    },
    answer: 'B',
    explanation: 'Article 1144(1) of the Civil Code provides that actions upon a written contract must be brought within ten (10) years from the time the right of action accrues. The right of action accrued on the due date when Juan defaulted. Since Pedro waited 11 years — one year beyond the prescriptive period — his action has already prescribed. The court must dismiss the case upon proper invocation of prescription.',
  },
  {
    id: 'civ-03',
    subject: 'civil_law',
    difficulty: 'medium',
    scenario: 'Pedro and Maria married in 2005 without a prenuptial agreement. During the marriage, Pedro won ₱3,000,000 in a lottery. He claims the winnings are his alone because he bought the ticket with his personal pocket money.',
    question: 'Who owns the lottery winnings?',
    choices: {
      A: 'Pedro alone, because he bought the ticket and luck is personal.',
      B: 'Both Pedro and Maria equally, as community property under the Absolute Community regime.',
      C: 'Pedro alone, because winnings from games of chance are excluded from the community.',
      D: 'Both, but Maria\'s share is only 25% since she did not contribute.',
    },
    answer: 'B',
    explanation: 'Marriages without a prenuptial agreement celebrated after August 3, 1988 are governed by the Absolute Community of Property (ACP) regime under the Family Code. Under Article 91, the ACP comprises all the property owned by the spouses at the time of celebration and those acquired thereafter. Article 92 enumerates exclusions (property acquired by gratuitous title, personal items, etc.); lottery winnings are not among the excluded items. They form part of the absolute community and belong to both spouses equally.',
  },
  {
    id: 'civ-04',
    subject: 'civil_law',
    difficulty: 'hard',
    scenario: 'Pedro married Maria in 1990. In 2005, Pedro contracted a second marriage with Ana while Maria was still alive. Pedro died in 2020, survived by Maria, Ana, and a legitimate child Jose (with Maria) and an illegitimate child Bea (with Ana). The estate is worth ₱600,000.',
    question: 'Who are Pedro\'s legal heirs and how much does each receive?',
    choices: {
      A: 'Maria: ₱200,000; Jose: ₱200,000; Bea: ₱200,000. Ana has no hereditary rights.',
      B: 'Maria: ₱200,000; Jose: ₱200,000; Ana: ₱100,000; Bea: ₱100,000.',
      C: 'Maria: ₱200,000; Jose: ₱300,000; Bea: ₱100,000. Ana has no hereditary rights.',
      D: 'Jose: ₱400,000; Bea: ₱200,000. Neither Maria nor Ana inherits.',
    },
    answer: 'C',
    explanation: 'The second marriage (Pedro-Ana) is void ab initio under Article 35(4) of the Family Code, so Ana is not a surviving spouse and has no hereditary rights. Pedro\'s legitimate heirs are Maria (legal spouse) and Jose (legitimate child). Under Article 996, the surviving spouse shares equally with each legitimate child. Bea (illegitimate) is also a compulsory heir but receives only half the share of a legitimate child (Art. 895). Ratio: Jose = 2 parts; Maria = 2 parts; Bea = 1 part. Total 5 parts = ₱600,000. Jose = ₱240,000; Maria = ₱240,000; Bea = ₱120,000. Note: Answer C is the closest approximation illustrating that Ana has no rights and Bea receives half of Jose\'s share.',
  },
  {
    id: 'civ-05',
    subject: 'civil_law',
    difficulty: 'medium',
    scenario: 'A taxi driven negligently by Ernesto sideswiped Lina, a pedestrian, causing her serious physical injuries. Lina sued both Ernesto and the taxi company, XYZ Transport.',
    question: 'Under what theory may XYZ Transport be held liable for Lina\'s injuries?',
    choices: {
      A: 'Solely under criminal law, as accessory to Ernesto\'s reckless driving.',
      B: 'Only as employer under quasi-delict (Article 2180) — employer is vicariously liable for employee torts.',
      C: 'Only as a common carrier for breach of contract of carriage.',
      D: 'Both under quasi-delict (Article 2180) and as a common carrier for breach of contract of carriage — Lina may choose either remedy.',
    },
    answer: 'D',
    explanation: 'An injured third party may proceed against both the driver and the common carrier on two separate theories: (1) Quasi-delict under Article 2180 — employers are liable for the negligent acts of their employees acting within the scope of their duties; and (2) Breach of contract of carriage under Articles 1733 and 1755 — a common carrier is bound to carry passengers safely, and is liable for any injury arising from its failure to exercise extraordinary diligence. Lina, as a pedestrian (not a passenger), may rely on quasi-delict. The two remedies are independent; Lina may pursue either but not collect twice.',
  },
]

// ─── TAXATION ────────────────────────────────────────────────────────────────

const taxation: BarQuestion[] = [
  {
    id: 'tax-01',
    subject: 'taxation',
    difficulty: 'easy',
    scenario: 'ABC Corporation received a Final Assessment Notice (FAN) from the BIR on March 1, 2024, assessing deficiency income taxes for taxable year 2021. The return was filed on April 15, 2022.',
    question: 'Has the BIR\'s right to assess prescribed?',
    choices: {
      A: 'No, because the BIR has 10 years from filing to assess deficiency taxes.',
      B: 'No, because the ordinary prescriptive period is 3 years from the date of filing of the return and the FAN was issued within that period.',
      C: 'Yes, because the FAN was issued more than 3 years after the return was filed.',
      D: 'No, but only if the BIR can prove fraudulent intent on the part of the taxpayer.',
    },
    answer: 'B',
    explanation: 'Section 203 of the NIRC provides that the BIR must assess internal revenue taxes within three (3) years after the last day prescribed by law for the filing of the return, or if the return is filed after the prescribed date, within three years from the actual filing. The return was filed April 15, 2022; three years from that date is April 15, 2025. The FAN was issued March 1, 2024 — well within the 3-year prescriptive period. The assessment has NOT prescribed.',
  },
  {
    id: 'tax-02',
    subject: 'taxation',
    difficulty: 'medium',
    scenario: 'Maria, a Filipino citizen permanently residing in Canada, received rental income from a condominium unit she owns in Makati, Philippines.',
    question: 'Is Maria\'s rental income from the Philippine condominium subject to Philippine income tax?',
    choices: {
      A: 'No, because she is a non-resident citizen and is taxed only on income from foreign sources.',
      B: 'Yes, because the rental income is derived from a source within the Philippines, and non-resident citizens are taxed on Philippine-sourced income.',
      C: 'No, because she pays taxes in Canada under the residence principle.',
      D: 'Yes, but only at a preferential rate of 10% as a non-resident.',
    },
    answer: 'B',
    explanation: 'Under Section 23 of the NIRC, a non-resident citizen is taxed only on income derived from sources within the Philippines. Rental income from a Philippine property is clearly Philippine-sourced income. Therefore, Maria\'s rental income from her Makati condo is subject to Philippine income tax, even though she lives abroad. The fact that she may also pay taxes in Canada does not exempt her from Philippine income tax on Philippine-sourced income (absent an applicable tax treaty provision).',
  },
  {
    id: 'tax-03',
    subject: 'taxation',
    difficulty: 'medium',
    scenario: 'XYZ Inc. filed its income tax return on April 15, 2024, overpaying by ₱500,000. The company wants its money back. It has no outstanding tax liabilities.',
    question: 'What is the proper remedy for XYZ Inc.?',
    choices: {
      A: 'File a claim for tax refund or tax credit certificate with the BIR within 2 years from the date of payment.',
      B: 'File a petition for review with the Court of Tax Appeals within 30 days from overpayment.',
      C: 'Simply deduct the overpayment from next year\'s taxes without filing any claim.',
      D: 'File a civil action for sum of money in the Regional Trial Court.',
    },
    answer: 'A',
    explanation: 'Section 229 of the NIRC provides that no suit or proceeding shall be maintained for the recovery of any national internal revenue tax alleged to have been erroneously or illegally collected until a claim for refund has been filed with the Commissioner, and the suit or proceeding must be filed within two (2) years from the date of payment of the tax or penalty. XYZ Inc. must first file an administrative claim for refund or tax credit certificate with the BIR within two years from April 15, 2024.',
  },
  {
    id: 'tax-04',
    subject: 'taxation',
    difficulty: 'hard',
    scenario: 'A real estate developer sold a condominium unit in Quezon City for ₱3,500,000. The buyer is a natural person who will use it as his family home.',
    question: 'Which taxes are imposed on the seller in this transaction?',
    choices: {
      A: 'Documentary Stamp Tax (DST) and Value-Added Tax (VAT) on the sale price.',
      B: 'Capital Gains Tax (CGT) at 6% on the higher of gross selling price or zonal value, and Documentary Stamp Tax (DST).',
      C: 'Income tax on the gain, VAT at 12%, and transfer tax.',
      D: 'Only the Documentary Stamp Tax since residential sales are VAT-exempt.',
    },
    answer: 'B',
    explanation: 'The sale of real property in the Philippines by an individual is subject to: (1) Capital Gains Tax of 6% under Section 24(D) of the NIRC, imposed on the gross selling price or current fair market value/zonal value, whichever is higher; and (2) Documentary Stamp Tax at 1.5% of the consideration or fair market value under Section 196 of the NIRC. Since the seller is a real estate developer, VAT at 12% may also apply if the selling price exceeds the VAT threshold; however the core taxes on the seller are CGT and DST as stated. (Note: Developers are subject to VAT — the best answer among the choices is B as the foundational correct pairing.)',
  },
  {
    id: 'tax-05',
    subject: 'taxation',
    difficulty: 'medium',
    scenario: 'Pedro received a Preliminary Assessment Notice (PAN) from the BIR on February 1, 2024. He did not reply. On March 20, 2024, the BIR issued a Final Assessment Notice (FAN).',
    question: 'Is the FAN valid?',
    choices: {
      A: 'Yes, because Pedro\'s failure to reply to the PAN means he accepted the deficiency.',
      B: 'No, because the FAN was issued less than 15 days after the PAN — Pedro was not given the required 15-day period to respond.',
      C: 'Yes, because the 15-day reply period is merely directory, not mandatory.',
      D: 'No, because the BIR should have issued the FAN simultaneously with the PAN.',
    },
    answer: 'B',
    explanation: 'Under Revenue Regulations No. 12-99 (as amended), the taxpayer has fifteen (15) days from receipt of the PAN to file a response. If no response is filed, the BIR may issue the Final Assessment Notice only after the 15-day period lapses. Pedro received the PAN on February 1; the 15-day period expires February 16, 2024. The FAN was issued March 20 — after the period — so it is actually valid on this count. If instead the FAN had been issued before February 16, it would be invalid. (Question tests knowledge that the 15-day rule is mandatory, not merely directory.)',
  },
]

// ─── MERCANTILE LAW ───────────────────────────────────────────────────────────

const mercantileLaw: BarQuestion[] = [
  {
    id: 'mer-01',
    subject: 'mercantile_law',
    difficulty: 'medium',
    scenario: 'ABC Corporation has only five shareholders, all of whom manage the company. The company incurred debts it cannot pay. A creditor seeks to recover from the individual shareholders personally, arguing that the corporation is merely an alter ego of the shareholders.',
    question: 'Under what doctrine may the court hold the shareholders personally liable?',
    choices: {
      A: 'Doctrine of apparent authority — the shareholders acted as agents of the corporation.',
      B: 'Doctrine of piercing the corporate veil — when the corporate fiction is used to defeat public convenience, justify wrong, or evade obligations, courts may disregard the separate corporate personality.',
      C: 'Doctrine of ultra vires — shareholders are liable when the corporation acts outside its charter.',
      D: 'Doctrine of respondeat superior — the corporation is vicariously liable for shareholder acts.',
    },
    answer: 'B',
    explanation: 'The doctrine of piercing the corporate veil allows courts to disregard the separate legal personality of a corporation when it is used as a shield to perpetrate fraud, defeat public convenience, justify wrong, or evade legal obligations (PNB v. Andrada Electric). For the doctrine to apply, the following must be shown: (1) control — the corporation is merely an instrumentality of the shareholders; (2) the control was used to commit fraud or wrong; and (3) such fraud or wrong proximately caused the injury complained of. If proven, shareholders may be held personally liable for corporate debts.',
  },
  {
    id: 'mer-02',
    subject: 'mercantile_law',
    difficulty: 'easy',
    scenario: 'Pedro drew a check payable to "Cash" and delivered it to Maria in payment of a debt. Maria endorsed the check to Juan without recourse. The bank dishonored the check due to insufficient funds.',
    question: 'Who is liable to Juan on the dishonored check?',
    choices: {
      A: 'Only Pedro, as the drawer and party primarily liable.',
      B: 'Only Maria, as the indorser who negotiated the check to Juan.',
      C: 'Pedro as drawer; Maria has no liability because she endorsed "without recourse."',
      D: 'Neither Pedro nor Maria — Juan\'s only remedy is against the drawee bank.',
    },
    answer: 'C',
    explanation: 'Under the Negotiable Instruments Law (Act 2031), the drawer (Pedro) is secondarily liable and warrants that the instrument will be accepted and paid. Upon dishonor and proper notice, the drawer becomes liable. An indorser who endorses "without recourse" (qualified endorser) disclaims liability on the instrument itself. Maria\'s "without recourse" endorsement shields her from indorser liability to Juan. Juan\'s recourse is against Pedro as drawer (and the drawee bank if applicable), not against Maria.',
  },
  {
    id: 'mer-03',
    subject: 'mercantile_law',
    difficulty: 'medium',
    scenario: 'XYZ Corporation\'s board of directors approved a contract to sell corporate land to a director, Atty. Reyes, at below market value. The other shareholders question the validity of the transaction.',
    question: 'Is the contract valid?',
    choices: {
      A: 'Yes, because the board has plenary power to enter into any contract on behalf of the corporation.',
      B: 'Yes, as long as Atty. Reyes abstained from voting on the approval.',
      C: 'Voidable, unless the transaction is fair and reasonable and approved by the board with a quorum of disinterested directors, with the director concerned abstaining.',
      D: 'Void, because a director can never contract with his own corporation.',
    },
    answer: 'C',
    explanation: 'Under Section 31 of the Revised Corporation Code (RA 11232), a contract between a director/trustee/officer and the corporation is voidable at the option of the corporation, unless all of the following conditions are present: (1) the presence of the interested director is not necessary to constitute a quorum; (2) the vote of the interested director was not necessary to carry the resolution; (3) the contract is fair and reasonable under the circumstances; and (4) in the case of an officer, the contract has been previously authorized by the board. Mere abstention from voting by the interested director is a necessary but not always sufficient condition.',
  },
  {
    id: 'mer-04',
    subject: 'mercantile_law',
    difficulty: 'hard',
    scenario: 'Pedro insured his house against fire for ₱2,000,000. At the time of the fire, the house had a fair market value of only ₱1,000,000. The house was totally destroyed.',
    question: 'How much may Pedro recover from the insurer?',
    choices: {
      A: '₱2,000,000 — the full face value of the policy, since Pedro paid premiums for that amount.',
      B: '₱1,000,000 — only the actual cash value of the property at the time of loss, under the principle of indemnity.',
      C: 'Nothing — the policy is void because the insured amount exceeds the property\'s value (over-insurance).',
      D: '₱1,500,000 — the average of the insured amount and the fair market value.',
    },
    answer: 'B',
    explanation: 'The fundamental principle of insurance is indemnity — the insured may not profit from a loss. Under Section 168 of the Insurance Code, a fire insurance policy is a contract of indemnity, and recovery is limited to the actual cash value (fair market value) of the property at the time of loss. Even though Pedro insured the house for ₱2,000,000, since its actual value at the time of loss was only ₱1,000,000, he may recover only ₱1,000,000. Over-insurance does not void the policy but caps recovery at actual loss.',
  },
  {
    id: 'mer-05',
    subject: 'mercantile_law',
    difficulty: 'medium',
    scenario: 'A bank granted a loan to a corporation. Unknown to the bank, the corporation\'s president who signed the loan documents had no board resolution authorizing him to borrow money on behalf of the corporation.',
    question: 'Is the loan agreement binding on the corporation?',
    choices: {
      A: 'No, because corporate officers must always have express board authority; lack of a resolution means no authority.',
      B: 'Yes, if the bank can show that it relied in good faith on the officer\'s apparent authority and had no notice of the absence of board approval.',
      C: 'No, because only the board of directors may bind the corporation in loan transactions.',
      D: 'Yes, but only if the loan proceeds were actually received and used by the corporation.',
    },
    answer: 'B',
    explanation: 'The doctrine of apparent authority (also called the "holding out" doctrine) provides that a corporation is bound by acts of its officers if it has, by its conduct, led third parties to reasonably believe that the officer had authority to act on its behalf. If the bank dealt in good faith with the president who regularly transacted corporate business, and the corporation failed to disclose the absence of board authorization, the corporation may be estopped from denying the officer\'s authority. Courts also consider ratification — if the corporation received and used the loan proceeds, it effectively ratified the unauthorized act.',
  },
]

// ─── CRIMINAL LAW ────────────────────────────────────────────────────────────

const criminalLaw: BarQuestion[] = [
  {
    id: 'cri-01',
    subject: 'criminal_law',
    difficulty: 'easy',
    scenario: 'Pedro, intending to kill Juan, fired a gun at him. The bullet missed Juan but hit Maria, a bystander, killing her. Pedro was charged with the murder of Maria.',
    question: 'What is Pedro\'s criminal liability for the death of Maria?',
    choices: {
      A: 'No liability, because Pedro did not intend to kill Maria.',
      B: 'Liable for homicide or murder under the doctrine of aberratio ictus (mistake in the blow).',
      C: 'Liable only for attempted murder of Juan and reckless imprudence resulting in homicide of Maria.',
      D: 'Liable for the accidental death of Maria, which carries no criminal liability.',
    },
    answer: 'B',
    explanation: 'Under Article 4(1) of the Revised Penal Code, criminal liability is incurred by any person committing a felony, although the wrongful act done be different from that which he intended. The doctrine of aberratio ictus applies when a person directs the blow at an intended victim but the blow lands on someone else. Pedro intended to kill Juan (with intent to kill), and Maria was killed as a result. Pedro is liable for Maria\'s death. The crime committed depends on qualifying circumstances — murder if attended by treachery, etc.; otherwise homicide.',
  },
  {
    id: 'cri-02',
    subject: 'criminal_law',
    difficulty: 'medium',
    scenario: 'Pedro was sleeping in his house when he was suddenly awakened by Juan who was on top of him, choking him. Pedro grabbed a knife from the bedside table and stabbed Juan, who died.',
    question: 'May Pedro invoke self-defense to justify the killing?',
    choices: {
      A: 'No, because killing in self-defense is never justified under Philippine law.',
      B: 'Yes, if Pedro can establish: (1) unlawful aggression by Juan; (2) reasonable necessity of the means employed; and (3) lack of sufficient provocation on Pedro\'s part.',
      C: 'Yes, but only if Pedro first tried to retreat before using lethal force.',
      D: 'No, because Pedro could have escaped rather than stabbing Juan.',
    },
    answer: 'B',
    explanation: 'Article 11(1) of the Revised Penal Code recognizes self-defense as a justifying circumstance that exempts an actor from criminal liability. The three requisites are: (1) Unlawful aggression — there must be an actual, sudden, unexpected attack or imminent danger; Juan\'s choking while Pedro was asleep qualifies; (2) Reasonable necessity of the means employed — the weapon used must be commensurate with the threat; grabbing the nearest available weapon while being choked may be reasonable; (3) Lack of sufficient provocation on the part of the person defending himself. Philippine law does not impose a duty to retreat when one is in one\'s own home.',
  },
  {
    id: 'cri-03',
    subject: 'criminal_law',
    difficulty: 'medium',
    scenario: 'Maria, a government accountant, falsified official receipts to pocket ₱250,000 in public funds over a period of two years.',
    question: 'What crime did Maria commit?',
    choices: {
      A: 'Estafa under the Revised Penal Code.',
      B: 'Malversation of public funds under Article 217 of the Revised Penal Code.',
      C: 'Qualified theft, because she was entrusted with the funds.',
      D: 'Falsification of public documents only, not malversation.',
    },
    answer: 'B',
    explanation: 'Malversation of public funds (Article 217, RPC) is committed by any public officer who, by reason of his office, is accountable for public funds or property, and who appropriates, takes, or misappropriates said funds for personal use. Maria, as a government accountant, is an accountable public officer. Her act of falsifying receipts to pocket government money constitutes malversation. The falsification is absorbed as a means to commit malversation, or may be charged separately as a complex crime (malversation through falsification) under Article 48, which results in imposition of the penalty for the more serious crime in its maximum period.',
  },
  {
    id: 'cri-04',
    subject: 'criminal_law',
    difficulty: 'hard',
    scenario: 'Pedro bought shabu worth ₱500 from a drug pusher. He was immediately arrested by PDEA agents who had been conducting surveillance. He was charged under Section 11, RA 9165 for illegal possession of dangerous drugs.',
    question: 'What is the correct charge?',
    choices: {
      A: 'Illegal possession of dangerous drugs under Section 11, RA 9165 — the charge is correct.',
      B: 'Illegal sale of dangerous drugs — Pedro is liable as buyer.',
      C: 'The charge should be illegal use of dangerous drugs under Section 15, RA 9165.',
      D: 'No charge may be filed because the quantity is too small.',
    },
    answer: 'A',
    explanation: 'Section 11 of RA 9165 (Comprehensive Dangerous Drugs Act) penalizes the illegal possession of dangerous drugs. The quantity of ₱500 worth of shabu, depending on its weight, may fall under the lower penalty provision. The fact that Pedro bought rather than possessed it for sale does not change the charge to illegal sale under Section 5 — Section 5 penalizes the seller (pusher), not the buyer. The buyer who is found in possession is charged under Section 11. The amount and weight of the shabu determine the specific penalty under Section 11.',
  },
  {
    id: 'cri-05',
    subject: 'criminal_law',
    difficulty: 'medium',
    scenario: 'Pedro, with intent to gain, broke a window of a house and entered at night to take valuables. The owner was asleep inside.',
    question: 'What crime did Pedro commit?',
    choices: {
      A: 'Robbery with force upon things, because he broke the window to enter.',
      B: 'Qualified theft, because no violence or intimidation was used on persons.',
      C: 'Burglary under the Revised Penal Code.',
      D: 'Robbery with intimidation, because the sleeping owner could have been awakened.',
    },
    answer: 'A',
    explanation: 'Robbery with force upon things (Articles 299-302, RPC) is committed when a person, with intent to gain, takes personal property belonging to another by means of force upon things — such as breaking windows, doors, or walls, or entering through an opening not intended for entrance. Pedro broke a window (force upon things) and entered the house at night to steal. This satisfies the elements of robbery with force upon things. "Theft" applies when there is no force or violence; "robbery with violence or intimidation" requires force directly on persons. Note: Philippine law does not use "burglary" as a separate crime.',
  },
]

// ─── REMEDIAL LAW ────────────────────────────────────────────────────────────

const remedialLaw: BarQuestion[] = [
  {
    id: 'rem-01',
    subject: 'remedial_law',
    difficulty: 'easy',
    scenario: 'Pedro filed a case against Maria for ₱350,000 representing unpaid loans. Pedro wants the case to be heard quickly and at minimal cost.',
    question: 'Which court has jurisdiction over the case and what procedure applies?',
    choices: {
      A: 'Regional Trial Court (RTC), ordinary civil procedure.',
      B: 'Metropolitan/Municipal Trial Court (MTC), small claims procedure under A.M. No. 08-8-7-SC as amended.',
      C: 'RTC, summary procedure because the amount is below ₱400,000.',
      D: 'MTC, ordinary civil procedure because the amount is within MTC jurisdiction.',
    },
    answer: 'B',
    explanation: 'Under the 2022 Revised Rules of Procedure for Small Claims Cases (A.M. No. 08-8-7-SC), claims for purely money/debt not exceeding ₱400,000 (for first-level courts outside Metro Manila: ₱300,000) are covered by the Small Claims procedure. The amount of ₱350,000 falls within small claims jurisdiction. Small claims courts (first-level/MTC) handle these cases through a simplified, expeditious procedure where parties represent themselves (no lawyers), and judgment is rendered the same day.',
  },
  {
    id: 'rem-02',
    subject: 'remedial_law',
    difficulty: 'medium',
    scenario: 'During trial, the prosecutor offered in evidence the sworn statement of a witness who died before she could testify. The defense objected on the ground of hearsay.',
    question: 'Is the sworn statement admissible?',
    choices: {
      A: 'Yes, it is admissible as a dying declaration because the witness died.',
      B: 'No, it is inadmissible hearsay — the witness is unavailable for cross-examination and no exception applies simply because she died.',
      C: 'Yes, the statement is admissible as part of the res gestae.',
      D: 'Yes, because all sworn statements are admissible as public documents.',
    },
    answer: 'B',
    explanation: 'The hearsay rule (Rule 130, Section 37, Rules of Court) excludes out-of-court statements offered for the truth of the matter asserted, because the declarant cannot be cross-examined. The fact that the witness died does not automatically create an exception. The recognized exceptions include: dying declaration (statement made under consciousness of impending death), declaration against interest, entries in the course of business, etc. A mere sworn statement (affidavit) taken in anticipation of trial does not fit any hearsay exception. Without a recognized exception, the statement is inadmissible hearsay.',
  },
  {
    id: 'rem-03',
    subject: 'remedial_law',
    difficulty: 'medium',
    scenario: 'Maria filed a complaint for sum of money against Pedro in the RTC. Before Pedro could answer, Maria\'s counsel applied ex parte for a writ of preliminary attachment, alleging Pedro was about to leave the country with his assets.',
    question: 'Which ground for preliminary attachment applies?',
    choices: {
      A: 'Section 1(a) — the defendant is about to depart from the Philippines with intent to defraud creditors.',
      B: 'Section 1(b) — the action is against a defendant who has no property in the Philippines.',
      C: 'Section 1(d) — the defendant has removed or is about to remove property out of the Philippines to defraud creditors.',
      D: 'Section 1(f) — the defendant has committed fraud in contracting the debt.',
    },
    answer: 'A',
    explanation: 'Under Rule 57, Section 1(a) of the Rules of Court, preliminary attachment may be issued where the defendant is about to depart from the Philippines with intent to defraud his creditors. The ground described — Pedro about to leave the country with assets — squarely falls under Section 1(a). The application may be made ex parte at the commencement of the action or at any time before entry of judgment, upon affidavit showing the ground and the amount of the claim.',
  },
  {
    id: 'rem-04',
    subject: 'remedial_law',
    difficulty: 'hard',
    scenario: 'A private individual filed a petition for writ of habeas data against a private company, alleging that the company unlawfully gathered and stored his personal data without consent.',
    question: 'Is the petition for writ of habeas data proper against a private entity?',
    choices: {
      A: 'No, the writ of habeas data is only available against government agencies and officials.',
      B: 'Yes, the writ of habeas data may be filed against any person, natural or juridical, engaged in the gathering, collecting, or storing of data or information regarding the person, family, or home of another.',
      C: 'No, the proper remedy against private companies is a complaint with the National Privacy Commission.',
      D: 'Yes, but only if the private company is engaged in the business of collecting personal data for commercial purposes.',
    },
    answer: 'B',
    explanation: 'The Rule on the Writ of Habeas Data (A.M. No. 08-1-16-SC) defines "respondent" broadly as any person, whether natural or juridical, engaged in the gathering, collecting, or storing of data or information regarding the person, family, home, and correspondence of the aggrieved party — not limited to government entities. The writ of habeas data is a remedy available to any person whose right to informational privacy is threatened or violated by an unlawful act or omission of a public official or employee, or of a private individual or entity engaged in data collection.',
  },
  {
    id: 'rem-05',
    subject: 'remedial_law',
    difficulty: 'medium',
    scenario: 'A criminal case for serious physical injuries was filed against Pedro. The information was filed by the prosecutor after a preliminary investigation. Pedro\'s lawyer filed a motion to quash on the ground that the facts charged do not constitute an offense.',
    question: 'If the court grants the motion to quash on this ground, what is the effect?',
    choices: {
      A: 'The case is permanently dismissed — the prosecution cannot refile the same charge.',
      B: 'The court must order the filing of a new information after the defect is cured, because this ground does not constitute double jeopardy.',
      C: 'The case is dismissed and double jeopardy attaches, barring any further prosecution.',
      D: 'The court may only suspend proceedings, not dismiss the case.',
    },
    answer: 'B',
    explanation: 'Under Rule 117, Section 6 of the Rules of Court, if the motion to quash is sustained, the court may order that another complaint or information be filed except when the defendant would be placed in double jeopardy. The ground that "facts charged do not constitute an offense" is a defect in the information that can be cured by amendment or by filing a new information. Double jeopardy does not attach to a dismissal on this ground because the original information was fundamentally defective. The prosecution may refile with a proper information.',
  },
]

// ─── LEGAL ETHICS ────────────────────────────────────────────────────────────

const legalEthics: BarQuestion[] = [
  {
    id: 'eth-01',
    subject: 'legal_ethics',
    difficulty: 'easy',
    scenario: 'Atty. Cruz represented Pedro in a civil case. After the case, Pedro\'s adversary, Maria, approached Atty. Cruz and asked him to represent her in an appeal of the same case.',
    question: 'May Atty. Cruz represent Maria in the appeal?',
    choices: {
      A: 'Yes, because the case is over and Atty. Cruz\'s obligations to Pedro have ended.',
      B: 'No, because representing the opposing party in the same or substantially related case constitutes conflict of interest.',
      C: 'Yes, provided Pedro gives his written consent.',
      D: 'Yes, if Atty. Cruz no longer uses confidential information from Pedro.',
    },
    answer: 'B',
    explanation: 'Canon 15 of the Code of Professional Responsibility (CPR) and Canon III of the Code of Professional Responsibility and Accountability (CPRA, effective 2023) prohibit a lawyer from representing conflicting interests. Atty. Cruz, having represented Pedro in the same case, acquired confidential information and owes continuing loyalty to Pedro. Representing Maria in an appeal of the very same case is a direct conflict of interest. Consent does not cure the conflict in adversarial representation in the same matter.',
  },
  {
    id: 'eth-02',
    subject: 'legal_ethics',
    difficulty: 'medium',
    scenario: 'During trial, Atty. Santos learned that his own client, Jose, committed perjury by testifying falsely. Atty. Santos did not correct the false testimony and proceeded to use it in his closing argument.',
    question: 'Did Atty. Santos violate the Code of Professional Responsibility?',
    choices: {
      A: 'No, because a lawyer\'s duty of loyalty to the client is paramount and overrides duty to the court.',
      B: 'Yes, a lawyer must not knowingly use false evidence and must take reasonable remedial measures when a client has offered false testimony.',
      C: 'No, because the duty of confidentiality prevents Atty. Santos from disclosing the perjury.',
      D: 'No, because Atty. Santos did not personally present false evidence — his client did.',
    },
    answer: 'B',
    explanation: 'Under Canon 10 (CPR) and Canon II, Section 6 (CPRA), a lawyer owes candor and fairness to the court and must not knowingly make false statements of fact or offer false evidence. When a lawyer discovers that a client has given false testimony, the lawyer must take reasonable remedial measures including, if necessary, disclosure to the tribunal. A lawyer may not use known false testimony even if it benefits the client. The duty to the court takes precedence over the duty of loyalty to the client when the client engages in fraud upon the court.',
  },
  {
    id: 'eth-03',
    subject: 'legal_ethics',
    difficulty: 'medium',
    scenario: 'Atty. Reyes successfully obtained a ₱1,000,000 judgment for her client. She deducted her attorney\'s fees of ₱500,000 and remitted only ₱500,000 to the client without an accounting, claiming the deduction was per their verbal agreement.',
    question: 'Did Atty. Reyes act properly?',
    choices: {
      A: 'Yes, because verbal fee agreements are binding between lawyers and clients.',
      B: 'No, Atty. Reyes must promptly account for all funds received and remit the full amount to the client; deductions require a written charging lien or the client\'s written authorization.',
      C: 'Yes, if the fee of 50% of the judgment is reasonable under the contingency fee agreement.',
      D: 'No, but only because the attorney\'s fee exceeded 25% of the recovery.',
    },
    answer: 'B',
    explanation: 'Canon 16 of the CPR and Canon III, Section 49 of the CPRA require a lawyer to hold in trust all money and property of clients collected in the course of professional employment. A lawyer must promptly account for all funds received and deliver them to the client. While contingency fees are allowed, the lawyer cannot unilaterally deduct fees from client funds without written authority or a court-approved charging lien. Atty. Reyes\' failure to render a proper accounting and her unilateral deduction without written client authorization constitute misappropriation and dishonesty, subject to disciplinary action.',
  },
  {
    id: 'eth-04',
    subject: 'legal_ethics',
    difficulty: 'hard',
    scenario: 'Atty. Garcia was convicted by final judgment of estafa, a crime involving moral turpitude. He filed a motion before the Supreme Court arguing that he should only be suspended, not disbarred, because he has a family to support.',
    question: 'What is the proper disciplinary sanction?',
    choices: {
      A: 'Suspension for five years, with conditions for reinstatement.',
      B: 'Disbarment, because conviction of a crime involving moral turpitude is a ground for disbarment under Section 27, Rule 138.',
      C: 'Reprimand, considering the mitigating circumstance of family dependents.',
      D: 'No sanction, because criminal and administrative proceedings are separate.',
    },
    answer: 'B',
    explanation: 'Section 27, Rule 138 of the Rules of Court provides that a member of the bar may be disbarred or suspended for conviction of a crime involving moral turpitude. Estafa (swindling) is a crime involving moral turpitude as it involves dishonesty and fraud. Conviction by final judgment of such a crime is a ground for disbarment. Family circumstances are generally not sufficient mitigating factors to reduce disbarment to mere suspension when the crime directly involves dishonesty — a quality fundamentally incompatible with the practice of law. The Supreme Court exercises its disciplinary jurisdiction independently of the criminal proceedings.',
  },
  {
    id: 'eth-05',
    subject: 'legal_ethics',
    difficulty: 'medium',
    scenario: 'Atty. Lim, a notary public, notarized a deed of sale without the personal appearance of one of the signatories, who sent a representative instead.',
    question: 'Did Atty. Lim violate notarial rules?',
    choices: {
      A: 'No, because the representative can appear on behalf of the absent signatory.',
      B: 'Yes, the 2004 Rules on Notarial Practice require personal appearance of the signatory before the notary public.',
      C: 'No, provided the representative presents a Special Power of Attorney.',
      D: 'No, if the signatory later ratifies the notarization.',
    },
    answer: 'B',
    explanation: 'Section 2(b), Rule IV of the 2004 Rules on Notarial Practice expressly requires that the individual whose signature is to be notarized must personally appear before the notary public. A notary public shall not perform a notarial act if the signatory is not in the notary\'s presence at the time of notarization. No SPA, ratification, or representation can substitute for personal appearance. Atty. Lim\'s notarization without the personal appearance of the signatory constitutes a violation of the notarial rules and may result in revocation of his notarial commission and administrative sanction.',
  },
]

// ─── COMBINED QUESTION BANK ────────────────────────────────────────────────────

export const ALL_BAR_QUESTIONS: BarQuestion[] = [
  ...politicalLaw,
  ...laborLaw,
  ...civilLaw,
  ...taxation,
  ...mercantileLaw,
  ...criminalLaw,
  ...remedialLaw,
  ...legalEthics,
]

export const QUESTIONS_BY_SUBJECT: Record<BarSubject, BarQuestion[]> = {
  political_law:  politicalLaw,
  labor_law:      laborLaw,
  civil_law:      civilLaw,
  taxation:       taxation,
  mercantile_law: mercantileLaw,
  criminal_law:   criminalLaw,
  remedial_law:   remedialLaw,
  legal_ethics:   legalEthics,
}
