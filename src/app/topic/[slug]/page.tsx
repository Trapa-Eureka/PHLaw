import { notFound } from 'next/navigation'
import Link from 'next/link'
import { ArrowLeft, ExternalLink, BookOpen, Scale, Info, CheckCircle } from 'lucide-react'
import { createServiceClient } from '@/lib/supabase/server'
import { embedQuery } from '@/lib/embed'
import { getTopicBySlug, TOPICS } from '@/data/topics'

export async function generateStaticParams() {
  return TOPICS.map(t => ({ slug: t.slug }))
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params
  const topic = getTopicBySlug(slug)
  return {
    title: topic
      ? `${topic.label} — Philippine Laws — PH-Law`
      : 'Topic — PH-Law',
    description: topic?.description,
  }
}

type MatchedCase = {
  id: string
  gr_no: string
  title: string
  date_promulgated: string | null
  similarity: number
}

type DbLaw = {
  id: string
  source_url: string
}

export default async function TopicPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params
  const topic = getTopicBySlug(slug)
  if (!topic) notFound()

  const { color } = topic

  // ── DB 법령 조회: source_url IN (...) — Cloudflare 1101 회피 ────────
  // ILIKE OR 다수 조건 대신 source_url 정확 매칭으로 단순화
  const lawUrls = topic.laws.map(l => l.lawphilUrl)
  let dbLawMap = new Map<string, string>() // source_url → law id

  // createServiceClient는 DB 설정이 없으면 던지므로 try 안에서 만든다(빌드가 죽지 않게).
  try {
    const { data } = await createServiceClient()
      .from('laws')
      .select('id, source_url')
      .in('source_url', lawUrls)

    if (data) {
      for (const row of data as DbLaw[]) {
        dbLawMap.set(row.source_url, row.id)
      }
    }
  } catch {
    // DB 조회 실패 시 전체 외부 링크로 폴백
  }

  const inDbCount = dbLawMap.size

  // ── 관련 판례 (pgvector 시맨틱 검색) ────────────────────────────────
  let relatedCases: MatchedCase[] = []
  try {
    const emb = await embedQuery(topic.jurisQuery)
    if (emb) {
      const { data } = await createServiceClient().rpc('match_jurisprudence', {
        query_embedding: `[${emb.join(',')}]`,
        match_count:     8,
        match_threshold: 0.15,
      })
      relatedCases = ((data ?? []) as MatchedCase[]).slice(0, 6)
    }
  } catch {
    // 임베딩 실패 시 판례 섹션 생략
  }

  return (
    <div className="min-h-screen bg-gray-50">
      {/* 헤더 */}
      <header className="fixed top-0 left-0 right-0 z-50 bg-white border-b border-gray-200 px-4 py-4">
        <div className="max-w-4xl mx-auto flex items-center gap-3">
          <Link href="/" className="hover:opacity-75 transition-opacity">
            <h1 className="text-xl font-bold text-gray-900 leading-tight">PH-Law</h1>
            <p className="text-xs text-gray-500">Philippine Laws, Cases & Issuances</p>
          </Link>
        </div>
      </header>

      <div className="max-w-4xl mx-auto px-4 py-8 pt-32">
        {/* 뒤로가기 */}
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 text-sm text-gray-500 hover:text-blue-600 mb-6 transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to Search
        </Link>

        {/* 토픽 헤더 카드 */}
        <div className={`rounded-xl border ${color.border} ${color.header} p-6 mb-6`}>
          <div className="flex items-start gap-4">
            <span className="text-4xl leading-none">{topic.emoji}</span>
            <div className="flex-1 min-w-0">
              <h1 className="text-2xl font-bold text-gray-900">{topic.label}</h1>
              <p className="text-sm text-gray-600 mt-1 leading-relaxed">{topic.description}</p>
            </div>
          </div>
        </div>

        {/* 안내 배너 */}
        {inDbCount < topic.laws.length && (
          <div className="flex items-start gap-2.5 bg-amber-50 border border-amber-200 rounded-lg px-4 py-3 mb-6">
            <Info className="w-4 h-4 text-amber-500 shrink-0 mt-0.5" />
            <p className="text-xs text-amber-700 leading-relaxed">
              {inDbCount > 0
                ? <>Laws marked <CheckCircle className="w-3 h-3 text-green-600 inline mx-0.5" /> are available in PH-Law for in-app reading. Others open the full text on <strong>LawPhil</strong> or <strong>Chan Robles</strong>.</>
                : <>These foundational laws have not yet been added to the PH-Law database. The links below open the full text on <strong>LawPhil.net</strong> or <strong>Chan Robles</strong>.</>
              }
            </p>
          </div>
        )}
        {inDbCount === topic.laws.length && (
          <div className="flex items-start gap-2.5 bg-green-50 border border-green-200 rounded-lg px-4 py-3 mb-6">
            <CheckCircle className="w-4 h-4 text-green-600 shrink-0 mt-0.5" />
            <p className="text-xs text-green-700 leading-relaxed">
              All laws in this topic are available in PH-Law for in-app reading and search.
            </p>
          </div>
        )}

        {/* 핵심 법령 목록 */}
        <section className="mb-8">
          <h2 className="text-sm font-semibold text-gray-500 uppercase tracking-wide mb-4 flex items-center gap-2">
            <BookOpen className="w-4 h-4" />
            Key Laws
            {inDbCount > 0 && (
              <span className="text-xs font-normal normal-case text-green-600">
                ({inDbCount}/{topic.laws.length} in PH-Law)
              </span>
            )}
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {topic.laws.map(law => {
              const lawId = dbLawMap.get(law.lawphilUrl)
              const isInDb = !!lawId

              const cardContent = (
                <div className="flex items-start justify-between gap-2">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-1.5 mb-2">
                      <span className={`inline-block px-2 py-0.5 rounded text-xs font-mono font-medium ${color.badge}`}>
                        {law.label}
                      </span>
                      {isInDb && (
                        <CheckCircle className="w-3.5 h-3.5 text-green-500 shrink-0" />
                      )}
                    </div>
                    <p className="text-sm font-semibold text-gray-800 leading-snug group-hover:text-gray-900">
                      {law.name}
                    </p>
                    <p className="text-xs text-gray-400 mt-1.5 leading-relaxed">{law.note}</p>
                  </div>
                  {isInDb
                    ? <ArrowLeft className="w-3.5 h-3.5 text-green-400 group-hover:text-green-600 shrink-0 mt-1 transition-colors rotate-180" />
                    : <ExternalLink className="w-3.5 h-3.5 text-gray-300 group-hover:text-gray-500 shrink-0 mt-1 transition-colors" />
                  }
                </div>
              )

              return isInDb ? (
                <Link
                  key={law.label}
                  href={`/law/${lawId}`}
                  className={`block p-4 rounded-lg border border-gray-200 bg-white hover:border-green-300 hover:shadow-sm transition-all group`}
                >
                  {cardContent}
                </Link>
              ) : (
                <a
                  key={law.label}
                  href={law.lawphilUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={`block p-4 rounded-lg border border-gray-200 bg-white ${color.hover} hover:shadow-sm transition-all group`}
                >
                  {cardContent}
                </a>
              )
            })}
          </div>
        </section>

        {/* 관련 판례 */}
        {relatedCases.length > 0 && (
          <section>
            <h2 className="text-sm font-semibold text-gray-500 uppercase tracking-wide mb-4 flex items-center gap-2">
              <Scale className="w-4 h-4" />
              Related Jurisprudence
              <span className="text-xs font-normal normal-case text-gray-400">(in PH-Law database)</span>
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {relatedCases.map(c => (
                <Link
                  key={c.id}
                  href={`/case/${c.id}`}
                  className="block p-3 rounded-lg border border-gray-200 bg-white hover:border-green-300 hover:shadow-sm transition-all"
                >
                  <span className="inline-block px-2 py-0.5 rounded text-xs font-mono font-medium bg-green-100 text-green-700 mb-2">
                    {c.gr_no}
                  </span>
                  <p className="text-xs font-semibold text-gray-800 leading-snug line-clamp-3">{c.title}</p>
                  {c.date_promulgated && (
                    <p className="text-xs text-gray-400 mt-1.5 font-mono">
                      {new Date(c.date_promulgated).getFullYear()}
                    </p>
                  )}
                </Link>
              ))}
            </div>
          </section>
        )}

        {relatedCases.length === 0 && (
          <section>
            <h2 className="text-sm font-semibold text-gray-500 uppercase tracking-wide mb-4 flex items-center gap-2">
              <Scale className="w-4 h-4" />
              Related Jurisprudence
            </h2>
            <p className="text-sm text-gray-400 bg-white rounded-lg border border-gray-200 p-6 text-center">
              No related cases found in the database yet.
            </p>
          </section>
        )}
      </div>
    </div>
  )
}
