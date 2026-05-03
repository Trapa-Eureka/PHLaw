// Supabase 테이블 타입 정의 (schema.sql 기반)

export type LawCategory =
  | 'constitution'
  | 'republic_act'
  | 'executive_order'
  | 'administrative_order'
  | 'presidential_decree'
  | 'commonwealth_act'
  | 'batas_pambansa'
  | 'other'

export type LawStatus = 'active' | 'amended' | 'repealed' | 'superseded'

export type ChunkType = 'article' | 'section' | 'subsection' | 'provision' | 'preamble' | 'full_text'

export type IssuanceType = 'DAO' | 'MC' | 'JMC' | 'CO' | 'DO' | 'SO' | 'other'

export type LguType = 'province' | 'city' | 'municipality' | 'barangay'

export type DocumentFormat = 'html' | 'pdf' | 'docx' | 'scanned_pdf'

export interface Law {
  id: string
  category: LawCategory
  title: string
  short_title: string | null
  republic_act_no: string | null
  executive_order_no: string | null
  other_ref_no: string | null
  date_enacted: string | null
  date_effective: string | null
  date_signed: string | null
  status: LawStatus
  amended_by: string[] | null
  repealed_by: string | null
  source_url: string
  document_format: DocumentFormat
  raw_html: string | null
  raw_text: string | null
  markdown_content: string | null
  language: string
  scraped_at: string | null
  created_at: string
  updated_at: string
}

export interface LawChunk {
  id: string
  law_id: string
  chunk_type: ChunkType
  article_no: string | null
  section_no: string | null
  title: string | null
  content: string
  token_count: number | null
  embedding: number[] | null
  created_at: string
}

export interface Jurisprudence {
  id: string
  gr_no: string
  title: string
  date_promulgated: string | null
  ponente: string | null
  court_division: string | null
  court_type: 'SC' | 'CA' | null        // 'SC' = Supreme Court, 'CA' = Court of Appeals
  per_curiam: boolean
  facts: string | null
  issues: string | null
  ruling: string | null
  ratio: string | null
  cited_laws: string[] | null
  related_law_ids: string[] | null
  counsel_petitioner: string[] | null   // 청구인측 변호사/법무법인
  counsel_respondent: string[] | null   // 피청구인측 변호사/법무법인
  source_url: string
  markdown_content: string | null
  raw_text: string | null
  embedding: number[] | null
  scraped_at: string | null
  created_at: string
  updated_at: string
}

export interface AdminIssuance {
  id: string
  issuing_agency: string
  issuance_type: IssuanceType
  issuance_no: string | null
  title: string
  date_issued: string | null
  date_effective: string | null
  parent_law_id: string | null
  subject_tags: string[] | null
  source_url: string
  document_format: DocumentFormat
  markdown_content: string | null
  embedding: number[] | null
  scraped_at: string | null
  created_at: string
  updated_at: string
}

export interface LguOrdinance {
  id: string
  lgu_name: string
  lgu_type: LguType
  region: string | null
  province: string | null
  ordinance_no: string | null
  title: string
  date_enacted: string | null
  date_effective: string | null
  subject_tags: string[] | null
  source_url: string
  document_format: DocumentFormat
  markdown_content: string | null
  embedding: number[] | null
  scraped_at: string | null
  created_at: string
  updated_at: string
}

export interface CrawlLog {
  id: string
  source_name: string
  source_url: string | null
  status: 'success' | 'failed' | 'skipped'
  records_added: number
  records_updated: number
  error_message: string | null
  started_at: string
  finished_at: string | null
}

export type LawyerListingType = 'free' | 'paid'

export interface Lawyer {
  id: string
  name: string
  email: string
  phone: string | null
  office_name: string | null
  address: string | null
  city: string
  region: string | null
  specializations: string[]
  bio: string | null
  years_experience: number | null
  law_school: string | null
  roll_number: string | null
  ibp_chapter: string | null
  is_active: boolean
  is_verified: boolean
  is_featured: boolean
  listing_type: LawyerListingType
  website_url: string | null
  linkedin_url: string | null
  profile_photo_url: string | null
  referral_count: number
  profile_views: number
  submitted_at: string
  approved_at: string | null
  created_at: string
  updated_at: string
}

export type ReferenceMaterialCategory =
  | 'sc_opinion'
  | 'rules_of_court'
  | 'codal'
  | 'textbook'
  | 'bar_reviewer'
  | 'case_digest'
  | 'admin_issuance'

export interface ReferenceMaterial {
  id: string
  title: string
  author: string | null
  law_subject: string | null
  category: ReferenceMaterialCategory
  source_type: 'public_domain' | 'reference'
  chunk_index: number
  content: string | null           // public_domain만 전문 저장
  content_snippet: string | null   // 최대 300자 발췌 (모든 유형)
  embedding: number[] | null
  source_file: string | null
  created_at: string
}

// 검색 결과 타입
export interface SearchResult {
  type: 'law' | 'jurisprudence' | 'admin_issuance' | 'lgu_ordinance'
  id: string
  title: string
  category?: LawCategory
  ref_no?: string
  date?: string
  snippet: string
  source_url: string
  similarity?: number
}
