/**
 * 법령 서식 템플릿 정의
 * AI 없이 템플릿 치환 방식으로 구현 → 나중에 Claude 맞춤 생성으로 업그레이드 가능
 */

export interface FormField {
  id: string
  label: string
  type: 'text' | 'number' | 'date' | 'textarea' | 'select'
  placeholder?: string
  required: boolean
  options?: string[]       // select 타입용
  hint?: string
}

export interface FormTemplate {
  id: string
  title: string
  titleFil?: string        // Filipino/Tagalog 제목
  description: string
  price: number            // PHP
  relatedLaw: string
  relatedLawSlug?: string  // /topic/[slug] 링크용
  category: 'property' | 'employment' | 'legal' | 'business'
  fields: FormField[]
}

export const FORM_TEMPLATES: FormTemplate[] = [
  {
    id: 'lease',
    title: 'Residential Lease Agreement',
    titleFil: 'Kasunduan sa Pag-upa ng Tirahan',
    description: 'Standard lease contract for residential property. Covers rent amount, duration, security deposit, and tenant obligations under RA 9653.',
    price: 149,
    relatedLaw: 'RA 9653 — Rent Control Act',
    relatedLawSlug: 'real-estate',
    category: 'property',
    fields: [
      { id: 'lessor_name',     label: 'Lessor (Owner) Full Name',    type: 'text',   placeholder: 'Juan Dela Cruz',          required: true },
      { id: 'lessor_address',  label: 'Lessor Address',              type: 'text',   placeholder: '123 Main St, Quezon City', required: true },
      { id: 'lessee_name',     label: 'Lessee (Tenant) Full Name',   type: 'text',   placeholder: 'Maria Santos',             required: true },
      { id: 'lessee_address',  label: 'Lessee Current Address',      type: 'text',   placeholder: '456 Side St, Manila',      required: true },
      { id: 'property_address',label: 'Property Address',            type: 'text',   placeholder: '789 Property St, Makati',  required: true },
      { id: 'monthly_rent',    label: 'Monthly Rent (₱)',            type: 'number', placeholder: '15000',                    required: true, hint: 'Rent ≤ ₱10,000/month is covered by Rent Control Act' },
      { id: 'deposit',         label: 'Security Deposit (₱)',        type: 'number', placeholder: '30000',                    required: true, hint: 'Typically 2 months rent' },
      { id: 'advance',         label: 'Advance Rent (₱)',            type: 'number', placeholder: '15000',                    required: true, hint: 'Typically 1 month advance' },
      { id: 'start_date',      label: 'Lease Start Date',            type: 'date',   required: true },
      { id: 'end_date',        label: 'Lease End Date',              type: 'date',   required: true },
      { id: 'payment_day',     label: 'Monthly Payment Due Day',     type: 'select', required: true, options: ['1st', '5th', '10th', '15th', '20th', '25th', 'Last day of month'] },
      { id: 'special_terms',   label: 'Special Terms / Conditions',  type: 'textarea', placeholder: 'e.g., No pets, no subletting...', required: false },
    ],
  },

  {
    id: 'employment',
    title: 'Employment Contract',
    titleFil: 'Kasunduan sa Trabaho',
    description: 'Standard employment contract compliant with the Labor Code of the Philippines. Covers position, salary, benefits, and termination conditions.',
    price: 199,
    relatedLaw: 'PD 442 — Labor Code of the Philippines',
    relatedLawSlug: 'civil-law',
    category: 'employment',
    fields: [
      { id: 'employer_name',    label: 'Employer / Company Name',     type: 'text',   placeholder: 'ABC Corporation',           required: true },
      { id: 'employer_address', label: 'Employer Address',            type: 'text',   placeholder: '123 Business Ave, BGC',     required: true },
      { id: 'employee_name',    label: 'Employee Full Name',          type: 'text',   placeholder: 'Juan Dela Cruz',            required: true },
      { id: 'employee_address', label: 'Employee Address',            type: 'text',   placeholder: '456 Residence St, Manila',  required: true },
      { id: 'position',         label: 'Job Position / Title',        type: 'text',   placeholder: 'Software Engineer',         required: true },
      { id: 'department',       label: 'Department',                  type: 'text',   placeholder: 'Information Technology',    required: false },
      { id: 'start_date',       label: 'Employment Start Date',       type: 'date',   required: true },
      { id: 'employment_type',  label: 'Employment Type',             type: 'select', required: true, options: ['Regular', 'Probationary (6 months)', 'Project-based', 'Seasonal', 'Fixed-term'] },
      { id: 'monthly_salary',   label: 'Monthly Basic Salary (₱)',    type: 'number', placeholder: '30000',                     required: true },
      { id: 'work_hours',       label: 'Work Hours per Day',          type: 'select', required: true, options: ['8 hours', '9 hours', '10 hours', 'Flexible'] },
      { id: 'work_days',        label: 'Work Days per Week',          type: 'select', required: true, options: ['Monday–Friday', 'Monday–Saturday', 'Shifting Schedule'] },
      { id: 'benefits',         label: 'Benefits (SSS, PhilHealth, Pag-IBIG included by default)', type: 'textarea', placeholder: 'HMO, rice allowance, transportation allowance...', required: false },
      { id: 'special_terms',    label: 'Special Terms / Conditions',  type: 'textarea', placeholder: 'Non-disclosure, non-compete clauses...', required: false },
    ],
  },

  {
    id: 'spa',
    title: 'Special Power of Attorney (SPA)',
    titleFil: 'Espesyal na Kapangyarihang Pangabogado',
    description: 'Authorizes another person to act on your behalf for specific transactions — real estate, banking, government transactions, or legal matters.',
    price: 199,
    relatedLaw: 'RA 386 — Civil Code, Arts. 1868–1932',
    relatedLawSlug: 'civil-law',
    category: 'legal',
    fields: [
      { id: 'principal_name',    label: 'Principal (Authorizing Person) Full Name', type: 'text', placeholder: 'Juan Dela Cruz',          required: true },
      { id: 'principal_address', label: 'Principal Address',                        type: 'text', placeholder: '123 Main St, Quezon City', required: true },
      { id: 'principal_id',      label: 'Principal ID Type & Number',               type: 'text', placeholder: 'Passport No. A12345678',    required: true },
      { id: 'attorney_name',     label: 'Attorney-in-Fact (Authorized Person) Full Name', type: 'text', placeholder: 'Maria Santos',      required: true },
      { id: 'attorney_address',  label: 'Attorney-in-Fact Address',                 type: 'text', placeholder: '456 Side St, Manila',      required: true },
      { id: 'attorney_id',       label: 'Attorney-in-Fact ID Type & Number',        type: 'text', placeholder: 'Driver\'s License No. B9876', required: true },
      { id: 'purpose',           label: 'Specific Purpose / Acts Authorized',       type: 'textarea', placeholder: 'To sell, transfer, and convey the property located at...', required: true, hint: 'Be as specific as possible' },
      { id: 'property_desc',     label: 'Property / Subject Description (if any)',  type: 'textarea', placeholder: 'TCT No. 12345, Lot 6, Block 7...', required: false },
      { id: 'expiry_date',       label: 'Validity / Expiry Date (leave blank for indefinite)', type: 'date', required: false },
      { id: 'notary_city',       label: 'City/Municipality where Notarized',        type: 'text', placeholder: 'Quezon City',               required: true },
    ],
  },

  {
    id: 'demand',
    title: 'Demand Letter',
    titleFil: 'Liham ng Pangangailangan',
    description: 'Formal demand letter for unpaid obligations, breach of contract, or property-related disputes. Required before filing most civil cases.',
    price: 149,
    relatedLaw: 'RA 386 — Civil Code (Obligations & Contracts)',
    relatedLawSlug: 'civil-law',
    category: 'legal',
    fields: [
      { id: 'sender_name',      label: 'Sender Full Name',             type: 'text',     placeholder: 'Juan Dela Cruz',            required: true },
      { id: 'sender_address',   label: 'Sender Address',               type: 'text',     placeholder: '123 Main St, Quezon City',  required: true },
      { id: 'recipient_name',   label: 'Recipient Full Name / Company',type: 'text',     placeholder: 'Maria Santos / ABC Corp',   required: true },
      { id: 'recipient_address',label: 'Recipient Address',            type: 'text',     placeholder: '456 Side St, Manila',       required: true },
      { id: 'demand_type',      label: 'Nature of Demand',             type: 'select',   required: true, options: ['Payment of Debt / Loan', 'Return of Property', 'Breach of Contract', 'Unpaid Rent', 'Refund', 'Other'] },
      { id: 'amount',           label: 'Amount Demanded (₱, if applicable)', type: 'number', placeholder: '50000', required: false },
      { id: 'background',       label: 'Background / Facts',           type: 'textarea', placeholder: 'On [date], I entered into an agreement with the recipient...', required: true },
      { id: 'demand_details',   label: 'Specific Demand / Action Required', type: 'textarea', placeholder: 'Pay the amount of ₱50,000 within 5 days...', required: true },
      { id: 'deadline_days',    label: 'Compliance Deadline (days)',   type: 'select',   required: true, options: ['3 days', '5 days', '7 days', '10 days', '15 days', '30 days'] },
      { id: 'date',             label: 'Date of Letter',               type: 'date',     required: true },
    ],
  },

  {
    id: 'deed-of-sale',
    title: 'Deed of Absolute Sale',
    titleFil: 'Kasulatan ng Ganap na Pagbebenta',
    description: 'Transfer ownership of personal property or vehicle. For real property, additional requirements apply (BIR, Registry of Deeds). Compliant with PD 1529.',
    price: 299,
    relatedLaw: 'PD 1529 — Property Registration Decree',
    relatedLawSlug: 'real-estate',
    category: 'property',
    fields: [
      { id: 'seller_name',      label: 'Seller Full Name',             type: 'text',     placeholder: 'Juan Dela Cruz',            required: true },
      { id: 'seller_address',   label: 'Seller Address',               type: 'text',     placeholder: '123 Main St, Quezon City',  required: true },
      { id: 'seller_id',        label: 'Seller ID Type & Number',      type: 'text',     placeholder: 'Passport No. A12345678',    required: true },
      { id: 'buyer_name',       label: 'Buyer Full Name',              type: 'text',     placeholder: 'Maria Santos',              required: true },
      { id: 'buyer_address',    label: 'Buyer Address',                type: 'text',     placeholder: '456 Side St, Manila',       required: true },
      { id: 'buyer_id',         label: 'Buyer ID Type & Number',       type: 'text',     placeholder: 'Driver\'s License No. B987',required: true },
      { id: 'property_type',    label: 'Type of Property',             type: 'select',   required: true, options: ['Real Property (Land/House)', 'Condominium Unit', 'Motor Vehicle', 'Personal Property / Chattel'] },
      { id: 'property_desc',    label: 'Property Description',         type: 'textarea', placeholder: 'TCT No. 12345, Lot 6, Block 7, located at...', required: true },
      { id: 'sale_price',       label: 'Purchase Price (₱)',           type: 'number',   placeholder: '5000000',                   required: true },
      { id: 'payment_terms',    label: 'Payment Terms',                type: 'select',   required: true, options: ['Full Cash Payment', 'Bank Financing', 'Installment (Maceda Law applies)', 'Partial Cash + Balance'] },
      { id: 'sale_date',        label: 'Date of Sale',                 type: 'date',     required: true },
      { id: 'special_terms',    label: 'Special Conditions / Warranties', type: 'textarea', placeholder: 'Seller warrants free from liens and encumbrances...', required: false },
    ],
  },

  // ── 신규 10종 ──────────────────────────────────────

  {
    id: 'affidavit-of-loss',
    title: 'Affidavit of Loss',
    titleFil: 'Sinumpaang Salaysay ng Pagkawala',
    description: 'Sworn statement for lost documents, IDs, or certificates. Required by government agencies, banks, and schools before issuing replacements.',
    price: 99,
    relatedLaw: 'Rules on Evidence, Rule 130',
    category: 'legal',
    fields: [
      { id: 'affiant_name',    label: 'Affiant (Your) Full Name',     type: 'text',     placeholder: 'Juan Dela Cruz',            required: true },
      { id: 'affiant_address', label: 'Affiant Address',              type: 'text',     placeholder: '123 Main St, Quezon City',  required: true },
      { id: 'affiant_id',      label: 'Valid ID Type & Number',       type: 'text',     placeholder: 'PhilID No. 1234-5678-9012', required: true },
      { id: 'lost_item',       label: 'Document / Item Lost',         type: 'text',     placeholder: "Driver's License, Passport, School ID...", required: true },
      { id: 'lost_details',    label: 'Description (serial no., issuer, etc.)', type: 'textarea', placeholder: "Driver's License No. N01-12-345678, issued by LTO...", required: true },
      { id: 'lost_date',       label: 'Approximate Date of Loss',     type: 'date',     required: true },
      { id: 'circumstances',   label: 'Circumstances of Loss',        type: 'textarea', placeholder: 'I discovered the loss on [date] when...', required: true },
      { id: 'purpose',         label: 'Purpose of Affidavit',         type: 'text',     placeholder: 'For replacement / issuance of new document', required: true },
      { id: 'notary_city',     label: 'City/Municipality where Notarized', type: 'text', placeholder: 'Quezon City',               required: true },
    ],
  },

  {
    id: 'promissory-note',
    title: 'Promissory Note',
    titleFil: 'Kasulatan ng Pangako sa Pagbabayad',
    description: 'Written promise to pay a specific sum. Enforceable under the Negotiable Instruments Law (Act No. 2031). Essential for personal loans.',
    price: 99,
    relatedLaw: 'Act No. 2031 — Negotiable Instruments Law',
    category: 'legal',
    fields: [
      { id: 'debtor_name',     label: 'Debtor (Borrower) Full Name',  type: 'text',     placeholder: 'Juan Dela Cruz',            required: true },
      { id: 'debtor_address',  label: 'Debtor Address',               type: 'text',     placeholder: '123 Main St, Quezon City',  required: true },
      { id: 'creditor_name',   label: 'Creditor (Lender) Full Name',  type: 'text',     placeholder: 'Maria Santos',              required: true },
      { id: 'creditor_address',label: 'Creditor Address',             type: 'text',     placeholder: '456 Side St, Manila',       required: true },
      { id: 'amount',          label: 'Principal Amount (₱)',         type: 'number',   placeholder: '100000',                    required: true },
      { id: 'interest_rate',   label: 'Annual Interest Rate (%)',     type: 'number',   placeholder: '6',                         required: false, hint: 'Leave blank if interest-free. Usurious rates (>12%) may be voided by courts.' },
      { id: 'issue_date',      label: 'Date of Issuance',             type: 'date',     required: true },
      { id: 'due_date',        label: 'Maturity / Due Date',          type: 'date',     required: true },
      { id: 'payment_schedule',label: 'Payment Schedule',             type: 'select',   required: true, options: ['Lump sum on due date', 'Monthly installments', 'Bi-monthly installments', 'Weekly installments'] },
      { id: 'notary_city',     label: 'City/Municipality where Notarized', type: 'text', placeholder: 'Quezon City',               required: true },
    ],
  },

  {
    id: 'nda',
    title: 'Non-Disclosure Agreement (NDA)',
    titleFil: 'Kasunduan sa Hindi Pagbubunyag',
    description: 'Confidentiality agreement to protect trade secrets, business plans, and proprietary information. Based on Civil Code obligations and IP Code (RA 8293).',
    price: 149,
    relatedLaw: 'RA 386 — Civil Code; RA 8293 — IP Code',
    category: 'business',
    fields: [
      { id: 'disclosing_name',    label: 'Disclosing Party Name',      type: 'text',     placeholder: 'ABC Corporation',           required: true },
      { id: 'disclosing_address', label: 'Disclosing Party Address',   type: 'text',     placeholder: '123 Business Ave, BGC',     required: true },
      { id: 'receiving_name',     label: 'Receiving Party Name',       type: 'text',     placeholder: 'Juan Dela Cruz',            required: true },
      { id: 'receiving_address',  label: 'Receiving Party Address',    type: 'text',     placeholder: '456 Side St, Manila',       required: true },
      { id: 'purpose',            label: 'Purpose of Disclosure',      type: 'textarea', placeholder: 'For evaluation of a potential business partnership...', required: true },
      { id: 'confidential_info',  label: 'Description of Confidential Information', type: 'textarea', placeholder: 'Business plans, financial data, client lists, source code, trade secrets...', required: true },
      { id: 'duration_years',     label: 'Confidentiality Period',     type: 'select',   required: true, options: ['1 year', '2 years', '3 years', '5 years', 'Indefinite'] },
      { id: 'governing_law',      label: 'Venue for Disputes',         type: 'text',     placeholder: 'Courts of Makati City',     required: true },
      { id: 'effective_date',     label: 'Effective Date',             type: 'date',     required: true },
    ],
  },

  {
    id: 'secretary-certificate',
    title: "Secretary's Certificate",
    titleFil: 'Sertipiko ng Kalihim ng Korporasyon',
    description: 'Corporate certification of board resolutions for bank transactions, government filings, and authorized signatories. Required under the Revised Corporation Code (RA 11232).',
    price: 149,
    relatedLaw: 'RA 11232 — Revised Corporation Code',
    category: 'business',
    fields: [
      { id: 'secretary_name',   label: "Corporate Secretary Full Name", type: 'text',    placeholder: 'Juan Dela Cruz',           required: true },
      { id: 'company_name',     label: 'Corporation / Company Name',    type: 'text',    placeholder: 'ABC Corporation',          required: true },
      { id: 'company_address',  label: 'Principal Office Address',      type: 'text',    placeholder: '123 Business Ave, BGC',    required: true },
      { id: 'sec_reg_no',       label: 'SEC Registration No.',          type: 'text',    placeholder: 'CS202512345',              required: true },
      { id: 'meeting_date',     label: 'Date of Board Meeting',         type: 'date',    required: true },
      { id: 'meeting_type',     label: 'Type of Meeting',               type: 'select',  required: true, options: ['Regular Board Meeting', 'Special Board Meeting', 'Annual Stockholders Meeting'] },
      { id: 'resolution',       label: 'Resolution Text',               type: 'textarea',placeholder: 'RESOLVED, that the Corporation is hereby authorized to open a bank account with...', required: true },
      { id: 'authorized_person',label: 'Authorized Person(s)',          type: 'textarea',placeholder: 'Mr./Ms. [Name], [Position]', required: true },
      { id: 'cert_date',        label: 'Date of Certificate',           type: 'date',    required: true },
      { id: 'notary_city',      label: 'City/Municipality where Notarized', type: 'text',placeholder: 'Makati City',              required: true },
    ],
  },

  {
    id: 'service-agreement',
    title: 'Service Agreement (Freelancer / Contractor)',
    titleFil: 'Kasunduan sa Serbisyo',
    description: 'Independent contractor agreement for freelancers and consultants. Clearly defines scope, payment, and IP ownership to avoid employer-employee disputes under the Labor Code.',
    price: 199,
    relatedLaw: 'RA 386 — Civil Code (Arts. 1642–1688)',
    category: 'business',
    fields: [
      { id: 'client_name',      label: 'Client / Company Name',         type: 'text',     placeholder: 'ABC Corporation',           required: true },
      { id: 'client_address',   label: 'Client Address',                type: 'text',     placeholder: '123 Business Ave, BGC',     required: true },
      { id: 'contractor_name',  label: 'Contractor / Freelancer Name',  type: 'text',     placeholder: 'Juan Dela Cruz',            required: true },
      { id: 'contractor_address',label:'Contractor Address',            type: 'text',     placeholder: '456 Side St, Manila',       required: true },
      { id: 'scope',            label: 'Scope of Services',             type: 'textarea', placeholder: 'Web development, content writing, graphic design...', required: true },
      { id: 'deliverables',     label: 'Deliverables / Milestones',     type: 'textarea', placeholder: '1. Wireframes — Week 1\n2. Prototype — Week 3...', required: true },
      { id: 'total_fee',        label: 'Total Service Fee (₱)',        type: 'number',   placeholder: '50000',                     required: true },
      { id: 'payment_terms',    label: 'Payment Terms',                 type: 'select',   required: true, options: ['Full upon completion', '50% upfront, 50% on completion', 'Monthly retainer', 'Per milestone'] },
      { id: 'start_date',       label: 'Start Date',                    type: 'date',     required: true },
      { id: 'end_date',         label: 'End Date',                      type: 'date',     required: true },
      { id: 'ip_ownership',     label: 'IP / Work Product Ownership',   type: 'select',   required: true, options: ['All IP transfers to Client upon full payment', 'Contractor retains IP, grants Client license', 'Joint ownership'] },
      { id: 'special_terms',    label: 'Special Terms / Conditions',    type: 'textarea', placeholder: 'Non-compete, revision limits...', required: false },
    ],
  },

  {
    id: 'board-resolution',
    title: 'Board Resolution',
    titleFil: 'Resolusyon ng Lupon ng mga Direktor',
    description: 'Formal resolution adopted by the Board of Directors authorizing specific corporate actions. Required for major transactions under RA 11232.',
    price: 149,
    relatedLaw: 'RA 11232 — Revised Corporation Code',
    category: 'business',
    fields: [
      { id: 'company_name',     label: 'Corporation Name',              type: 'text',     placeholder: 'ABC Corporation',           required: true },
      { id: 'company_address',  label: 'Principal Office Address',      type: 'text',     placeholder: '123 Business Ave, BGC',     required: true },
      { id: 'sec_reg_no',       label: 'SEC Registration No.',          type: 'text',     placeholder: 'CS202512345',               required: true },
      { id: 'meeting_date',     label: 'Date of Board Meeting',         type: 'date',     required: true },
      { id: 'meeting_type',     label: 'Type of Meeting',               type: 'select',   required: true, options: ['Regular Board Meeting', 'Special Board Meeting'] },
      { id: 'quorum_present',   label: 'Directors Present (names)',     type: 'textarea', placeholder: '1. Juan Dela Cruz (Chairman)\n2. Maria Santos\n3. Pedro Reyes', required: true },
      { id: 'resolution_title', label: 'Resolution Title / Subject',    type: 'text',     placeholder: 'Authorization to Open Bank Account', required: true },
      { id: 'resolution_body',  label: 'Resolution Text (RESOLVED, THAT...)', type: 'textarea', placeholder: 'RESOLVED, as it is hereby resolved, that the Corporation is authorized to...', required: true },
      { id: 'chairman_name',    label: 'Presiding Chairman Name',       type: 'text',     placeholder: 'Juan Dela Cruz',            required: true },
      { id: 'secretary_name',   label: 'Corporate Secretary Name',      type: 'text',     placeholder: 'Maria Santos',              required: true },
    ],
  },

  {
    id: 'commercial-lease',
    title: 'Commercial Lease Agreement',
    titleFil: 'Kasunduan sa Pag-upa ng Komersyal na Lugar',
    description: 'Lease contract for office spaces, retail shops, and commercial units. Covers fit-out, common area charges, and business use provisions.',
    price: 199,
    relatedLaw: 'RA 386 — Civil Code (Lease)',
    relatedLawSlug: 'real-estate',
    category: 'property',
    fields: [
      { id: 'lessor_name',      label: 'Lessor (Owner) Full Name',     type: 'text',     placeholder: 'ABC Realty Corp.',          required: true },
      { id: 'lessor_address',   label: 'Lessor Address',               type: 'text',     placeholder: '123 Main St, Makati City',  required: true },
      { id: 'lessee_name',      label: 'Lessee (Tenant) Full Name',    type: 'text',     placeholder: 'XYZ Trading Inc.',          required: true },
      { id: 'lessee_address',   label: 'Lessee Address',               type: 'text',     placeholder: '456 Side St, Manila',       required: true },
      { id: 'property_address', label: 'Property / Unit Address',      type: 'text',     placeholder: 'Unit 501, Tower A, 789 Bldg', required: true },
      { id: 'property_area',    label: 'Floor Area (sqm)',             type: 'number',   placeholder: '100',                       required: true },
      { id: 'monthly_rent',     label: 'Monthly Rent (₱)',            type: 'number',   placeholder: '50000',                     required: true },
      { id: 'escalation_rate',  label: 'Annual Escalation Rate (%)',   type: 'number',   placeholder: '5',                         required: true, hint: 'Typical commercial rate: 5–10% per year' },
      { id: 'cusa',             label: 'Common Use Service Area Dues (₱/month)', type: 'number', placeholder: '5000',             required: false, hint: 'CUSA / association dues if applicable' },
      { id: 'deposit',          label: 'Security Deposit (₱)',        type: 'number',   placeholder: '150000',                    required: true, hint: 'Typically 3 months rent' },
      { id: 'advance',          label: 'Advance Rent (₱)',            type: 'number',   placeholder: '50000',                     required: true },
      { id: 'start_date',       label: 'Lease Start Date',             type: 'date',     required: true },
      { id: 'end_date',         label: 'Lease End Date',               type: 'date',     required: true },
      { id: 'permitted_use',    label: 'Permitted Use',                type: 'text',     placeholder: 'General office / retail / restaurant', required: true },
      { id: 'special_terms',    label: 'Special Terms / Conditions',   type: 'textarea', placeholder: 'Fit-out period, signage rules, parking...', required: false },
    ],
  },

  {
    id: 'partnership-agreement',
    title: 'Partnership Agreement',
    titleFil: 'Kasunduan sa Pakikipagsosyo',
    description: 'Agreement between two or more persons to form a business partnership. Defines capital contributions, profit sharing, and management. Based on Civil Code Arts. 1767–1867.',
    price: 249,
    relatedLaw: 'RA 386 — Civil Code (Arts. 1767–1867)',
    category: 'business',
    fields: [
      { id: 'partnership_name', label: 'Partnership Name',              type: 'text',     placeholder: 'Dela Cruz & Santos Trading', required: true },
      { id: 'business_address', label: 'Principal Place of Business',   type: 'text',     placeholder: '123 Business Ave, Makati',   required: true },
      { id: 'business_purpose', label: 'Business Purpose / Nature',     type: 'textarea', placeholder: 'General trading and importation of...', required: true },
      { id: 'partner1_name',    label: 'Partner 1 Full Name',           type: 'text',     placeholder: 'Juan Dela Cruz',             required: true },
      { id: 'partner1_address', label: 'Partner 1 Address',             type: 'text',     placeholder: '456 Main St, Manila',        required: true },
      { id: 'partner1_capital', label: 'Partner 1 Capital (₱)',        type: 'number',   placeholder: '500000',                     required: true },
      { id: 'partner1_share',   label: 'Partner 1 Profit Share (%)',   type: 'number',   placeholder: '60',                         required: true },
      { id: 'partner2_name',    label: 'Partner 2 Full Name',           type: 'text',     placeholder: 'Maria Santos',               required: true },
      { id: 'partner2_address', label: 'Partner 2 Address',             type: 'text',     placeholder: '789 Side St, Quezon City',   required: true },
      { id: 'partner2_capital', label: 'Partner 2 Capital (₱)',        type: 'number',   placeholder: '500000',                     required: true },
      { id: 'partner2_share',   label: 'Partner 2 Profit Share (%)',   type: 'number',   placeholder: '40',                         required: true },
      { id: 'managing_partner', label: 'Managing Partner',              type: 'select',   required: true, options: ['Partner 1', 'Partner 2', 'Both (equal authority)'] },
      { id: 'partnership_term', label: 'Term of Partnership',           type: 'select',   required: true, options: ['5 years', '10 years', '20 years', 'Indefinite (at will)'] },
      { id: 'effective_date',   label: 'Effective Date',                type: 'date',     required: true },
    ],
  },

  {
    id: 'contract-to-sell',
    title: 'Contract to Sell',
    titleFil: 'Kasunduan sa Pagbebenta',
    description: 'Preliminary agreement for real property sale with installment payments. Ownership transfers only upon full payment. Buyer is protected under Maceda Law (RA 6552).',
    price: 299,
    relatedLaw: 'RA 6552 — Maceda Law; PD 957',
    relatedLawSlug: 'real-estate',
    category: 'property',
    fields: [
      { id: 'seller_name',      label: 'Seller / Developer Full Name', type: 'text',     placeholder: 'ABC Realty Corp.',          required: true },
      { id: 'seller_address',   label: 'Seller Address',               type: 'text',     placeholder: '123 Main St, Makati City',  required: true },
      { id: 'buyer_name',       label: 'Buyer Full Name',              type: 'text',     placeholder: 'Juan Dela Cruz',            required: true },
      { id: 'buyer_address',    label: 'Buyer Address',                type: 'text',     placeholder: '456 Side St, Manila',       required: true },
      { id: 'property_desc',    label: 'Property Description (TCT, Lot, Block)', type: 'textarea', placeholder: 'Lot 6, Block 7, Phase 2, XYZ Subdivision, TCT No. 12345', required: true },
      { id: 'total_price',      label: 'Total Selling Price (₱)',     type: 'number',   placeholder: '3000000',                   required: true },
      { id: 'downpayment',      label: 'Downpayment / Reservation (₱)', type: 'number', placeholder: '300000',                    required: true },
      { id: 'monthly_amort',    label: 'Monthly Amortization (₱)',    type: 'number',   placeholder: '25000',                     required: true },
      { id: 'amort_months',     label: 'Number of Monthly Payments',   type: 'number',   placeholder: '120',                       required: true },
      { id: 'start_date',       label: 'First Payment Date',           type: 'date',     required: true },
      { id: 'turnover_date',    label: 'Expected Turnover Date',       type: 'date',     required: false, hint: 'Date when property will be turned over' },
      { id: 'special_terms',    label: 'Special Conditions',            type: 'textarea', placeholder: 'Parking slot, appliance package...', required: false },
    ],
  },

  {
    id: 'barangay-complaint',
    title: 'Barangay Complaint (Lupon)',
    titleFil: 'Reklamo sa Barangay (Lupon Tagapamayapa)',
    description: 'Complaint form for the Barangay Justice System (Katarungang Pambarangay). Required before filing most civil/criminal cases in court under RA 7160.',
    price: 99,
    relatedLaw: 'RA 7160 — Local Government Code, Secs. 399–422',
    category: 'legal',
    fields: [
      { id: 'complainant_name',    label: 'Complainant Full Name',      type: 'text',     placeholder: 'Juan Dela Cruz',            required: true },
      { id: 'complainant_address', label: 'Complainant Address',        type: 'text',     placeholder: '123 Main St, Brgy. 123',   required: true },
      { id: 'respondent_name',     label: 'Respondent Full Name',       type: 'text',     placeholder: 'Pedro Reyes',               required: true },
      { id: 'respondent_address',  label: 'Respondent Address',         type: 'text',     placeholder: '456 Side St, Brgy. 123',   required: true },
      { id: 'barangay_name',       label: 'Barangay Name',              type: 'text',     placeholder: 'Barangay 123, Quezon City', required: true },
      { id: 'complaint_type',      label: 'Nature of Complaint',        type: 'select',   required: true, options: ['Unpaid Debt / Money Claim', 'Property Dispute', 'Noise / Disturbance', 'Physical Injury / Threats', 'Damage to Property', 'Boundary Dispute', 'Family Dispute', 'Other'] },
      { id: 'facts',               label: 'Statement of Facts / Narrative', type: 'textarea', placeholder: 'On [date], the respondent...', required: true },
      { id: 'relief_sought',       label: 'Relief / Action Sought',     type: 'textarea', placeholder: 'Payment of ₱50,000, cease and desist from...', required: true },
      { id: 'complaint_date',      label: 'Date of Complaint',          type: 'date',     required: true },
    ],
  },
]

export function getFormTemplate(id: string): FormTemplate | undefined {
  return FORM_TEMPLATES.find(t => t.id === id)
}
