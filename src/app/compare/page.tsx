import { notFound } from 'next/navigation'
import Link from 'next/link'
import { ArrowLeft, ExternalLink, Scale, FileText, Building2, MapPin } from 'lucide-react'
import { createServiceClient } from '@/lib/supabase/server'
import { cleanLegalText } from '@/lib/cleanText'
import CompareSummaryPanel from '@/components/CompareSummaryPanel'
import RelatedComparisons from '@/components/RelatedComparisons'

// ─── 메타데이터 ─────────────────────────────────────────
export const metadata = { title: 'Compare — PH-Law' }

// ─── 타입 ───────────────────────────────────────────────

type DocType = 'law' | 'jurisprudence' | 'admin_issuance' | 'lgu_ordinance'

interface DocData {
  id: string
  type: DocType
  title: string
  refNo: string | null
  date: string | null
  sourceUrl: string
  body: string | null
  meta: Record<string, string | null>
}

// ─── 헬퍼 ───────────────────────────────────────────────

const TYPE_CONFIG: Record<DocType, { label: string; color: string; icon: React.ComponentType<{ className?: string }> }> = {
  law:            { label: 'Law',      color: 'bg-blue-100 text-blue-700',    icon: Scale     },
  jurisprudence:  { label: 'Case',     color: 'bg-green-100 text-green-700',  icon: FileText  },
  admin_issuance: { label: 'Issuance', color: 'bg-orange-100 text-orange-700',icon: Building2 },
  lgu_ordinance:  { label: 'Ordinance',color: 'bg-purple-100 text-purple-700',icon: MapPin    },
}

function detailHref(id: string, type: DocType) {
  if (type === 'law')            return `/law/${id}`
  if (type === 'jurisprudence')  return `/case/${id}`
  if (type === 'lgu_ordinance')  return `/ordinance/${id}`
  if (type === 'admin_issuance') return `/issuance/${id}`
  return '/'
}

async function fetchDoc(supabase: ReturnType<typeof import('@/lib/supabase/server').createServiceClient>, id: string, type: DocType): Promise<DocData | null> {
  if (type === 'law') {
    const { data } = await supabase.from('laws').select('id,title,republic_act_no,executive_order_no,date_enacted,source_url,markdown_content,raw_text,category,status').eq('id', id).single()
    if (!data) return null
    return {
      id: data.id, type,
      title: data.title,
      refNo: data.republic_act_no ?? data.executive_order_no,
      date: data.date_enacted,
      sourceUrl: data.source_url,
      body: data.markdown_content ?? data.raw_text,
      meta: { Category: data.category, Status: data.status },
    }
  }
  if (type === 'jurisprudence') {
    const { data } = await supabase.from('jurisprudence').select('id,title,gr_no,date_promulgated,source_url,ruling,markdown_content,ponente,court_division').eq('id', id).single()
    if (!data) return null
    return {
      id: data.id, type,
      title: data.title,
      refNo: data.gr_no,
      date: data.date_promulgated,
      sourceUrl: data.source_url,
      body: data.ruling ?? data.markdown_content,
      meta: { Ponente: data.ponente, Division: data.court_division },
    }
  }
  if (type === 'admin_issuance') {
    const { data } = await supabase.from('admin_issuances').select('id,title,issuance_no,date_issued,source_url,markdown_content,issuing_agency,issuance_type').eq('id', id).single()
    if (!data) return null
    return {
      id: data.id, type,
      title: data.title,
      refNo: data.issuance_no,
      date: data.date_issued,
      sourceUrl: data.source_url,
      body: data.markdown_content,
      meta: { Agency: data.issuing_agency, Type: data.issuance_type },
    }
  }
  if (type === 'lgu_ordinance') {
    const { data } = await supabase.from('lgu_ordinances').select('id,title,ordinance_no,date_enacted,source_url,markdown_content,lgu_name,lgu_type,region').eq('id', id).single()
    if (!data) return null
    return {
      id: data.id, type,
      title: data.title,
      refNo: data.ordinance_no,
      date: data.date_enacted,
      sourceUrl: data.source_url,
      body: data.markdown_content,
      meta: { LGU: data.lgu_name, Type: data.lgu_type, Region: data.region },
    }
  }
  return null
}

// ─── 문서 패널 ──────────────────────────────────────────

function DocPanel({ doc }: { doc: DocData }) {
  const cfg  = TYPE_CONFIG[doc.type]
  const Icon = cfg.icon
  const href = detailHref(doc.id, doc.type)

  return (
    <div className="flex-1 min-w-0 bg-white rounded-xl border border-gray-200 overflow-hidden">
      {/* 헤더 */}
      <div className="p-5 border-b border-gray-100">
        <div className="flex flex-wrap gap-2 mb-3">
          <span className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-medium ${cfg.color}`}>
            <Icon className="w-3 h-3" />
            {cfg.label}
          </span>
          {doc.refNo && (
            <span className="px-2.5 py-1 rounded-full text-xs font-mono bg-gray-100 text-gray-600">
              {doc.refNo}
            </span>
          )}
        </div>

        <Link href={href} className="block text-base font-bold text-gray-900 hover:text-blue-600 leading-snug mb-3 transition-colors">
          {doc.title}
        </Link>

        {/* 메타 */}
        <dl className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-gray-500">
          {doc.date && <div><dt className="inline">Date: </dt><dd className="inline">{doc.date.slice(0, 10)}</dd></div>}
          {Object.entries(doc.meta).filter(([, v]) => v).map(([k, v]) => (
            <div key={k}><dt className="inline">{k}: </dt><dd className="inline">{v}</dd></div>
          ))}
        </dl>

        <a
          href={doc.sourceUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1 mt-3 text-xs text-blue-600 hover:text-blue-700"
        >
          <ExternalLink className="w-3 h-3" />
          View Original
        </a>
      </div>

      {/* 본문 */}
      <div className="p-5">
        {doc.body ? (
          <div className="text-xs text-gray-700 leading-relaxed whitespace-pre-wrap font-mono bg-gray-50 rounded-lg p-4 max-h-[60vh] overflow-y-auto">
            {cleanLegalText(doc.body.slice(0, 15000))}
          </div>
        ) : (
          <p className="text-xs text-gray-400 text-center py-8">
            Full text not available. <a href={doc.sourceUrl} target="_blank" rel="noopener noreferrer" className="text-blue-500 hover:underline">View original source.</a>
          </p>
        )}
      </div>
    </div>
  )
}

// ─── 페이지 ─────────────────────────────────────────────

export default async function ComparePage({
  searchParams,
}: {
  searchParams: Promise<{ a?: string; type_a?: string; b?: string; type_b?: string }>
}) {
  const { a, type_a, b, type_b } = await searchParams

  const VALID_TYPES: DocType[] = ['law', 'jurisprudence', 'admin_issuance', 'lgu_ordinance']
  const typeA = VALID_TYPES.includes(type_a as DocType) ? (type_a as DocType) : 'law'
  const typeB = VALID_TYPES.includes(type_b as DocType) ? (type_b as DocType) : 'law'

  const supabase = createServiceClient()

  // a만 있고 b가 없는 경우 — "두 번째 문서 선택" 안내 페이지
  if (a && !b) {
    const docA = await fetchDoc(supabase, a, typeA)
    return (
      <div className="min-h-screen bg-gray-50">
        <div className="max-w-4xl mx-auto px-4 py-8">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-sm text-gray-500 hover:text-blue-600 mb-6 transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            Back to Search
          </Link>

          <h1 className="text-xl font-bold text-gray-900 mb-2">Compare Documents</h1>
          <p className="text-sm text-gray-500 mb-8">Select a second document to compare with.</p>

          {/* 선택된 첫 번째 문서 */}
          {docA && (
            <div className="bg-blue-50 border border-blue-200 rounded-xl p-4 mb-6">
              <p className="text-xs font-semibold text-blue-600 uppercase tracking-wide mb-1">Document A (selected)</p>
              <p className="text-sm font-semibold text-blue-900">{docA.title}</p>
              {docA.refNo && <p className="text-xs text-blue-600 font-mono mt-0.5">{docA.refNo}</p>}
            </div>
          )}

          <div className="bg-white border border-dashed border-gray-300 rounded-xl p-8 text-center">
            <p className="text-sm text-gray-500 mb-2">
              Search for the second document. On its detail page, a <strong>"Select as Document B"</strong> button will appear automatically.
            </p>
            <p className="text-xs text-gray-400 mb-5">
              Go to any law or case page — the Compare button will complete the pair.
            </p>
            <Link
              href={`/?compare_a=${a}&compare_type=${typeA}`}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-gray-900 text-white text-sm font-medium hover:bg-gray-700 transition-colors"
            >
              Search for second document →
            </Link>
          </div>
        </div>
      </div>
    )
  }

  if (!a || !b) notFound()

  const [docA, docB] = await Promise.all([
    fetchDoc(supabase, a, typeA),
    fetchDoc(supabase, b, typeB),
  ])

  if (!docA || !docB) notFound()

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="max-w-7xl mx-auto px-4 py-8">

        {/* 뒤로가기 */}
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 text-sm text-gray-500 hover:text-blue-600 mb-6 transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to Search
        </Link>

        <h1 className="text-xl font-bold text-gray-900 mb-6">Compare Documents</h1>

        {/* AI 비교 요약 패널 */}
        <CompareSummaryPanel
          docA={{ title: docA.title, refNo: docA.refNo, type: docA.type, body: docA.body }}
          docB={{ title: docB.title, refNo: docB.refNo, type: docB.type, body: docB.body }}
        />

        {/* 두 패널 나란히 */}
        <div className="flex flex-col lg:flex-row gap-6">
          <DocPanel doc={docA} />
          <div className="hidden lg:flex items-center">
            <div className="w-px h-full bg-gray-200" />
          </div>
          <DocPanel doc={docB} />
        </div>

        {/* Related Comparisons */}
        <RelatedComparisons currentRefA={docA.refNo} currentRefB={docB.refNo} />

      </div>
    </div>
  )
}
