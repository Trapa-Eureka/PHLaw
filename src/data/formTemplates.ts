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
]

export function getFormTemplate(id: string): FormTemplate | undefined {
  return FORM_TEMPLATES.find(t => t.id === id)
}
