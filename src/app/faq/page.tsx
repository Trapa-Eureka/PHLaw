import { createServiceClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'
import Link from 'next/link'

export const revalidate = 3600

type Citation = { type: string; id: string; title: string; refNo: string | null }
type FAQ = { question: string; answer: string; citations: Citation[]; count: number }

async function getFaqs(): Promise<FAQ[]> {
  try {
    const supabase = createServiceClient()
    const { data } = await supabase
      .from('ask_history')
      .select('question, answer, citations')
      .order('created_at', { ascending: false })
      .limit(500)

    const freq: Record<string, { count: number; answer: string; citations: Citation[] }> = {}
    for (const row of data ?? []) {
      if (!row.question || !row.answer) continue
      const key = row.question.toLowerCase().trim()
      if (!freq[key]) freq[key] = { count: 0, answer: row.answer, citations: row.citations ?? [] }
      freq[key].count++
    }

    return Object.entries(freq)
      .sort((a, b) => b[1].count - a[1].count)
      .slice(0, 10)
      .map(([question, { count, answer, citations }]) => ({ question, answer, citations, count }))
  } catch {
    return []
  }
}

export default async function FaqPage() {
  // ── 임시 숨김 (AI 답변 공개 재게시 차단) — 이 redirect 줄만 제거하면 복구 ──
  redirect('/')
  const faqs = await getFaqs()

  return (
    <main className="max-w-3xl mx-auto px-4 py-10">
      <h1 className="text-2xl font-bold text-gray-900 mb-2">Frequently Asked Questions</h1>
      <p className="text-gray-500 text-sm mb-8">
        Based on questions most commonly asked by our users.
      </p>

      {faqs.length > 0 && (
        <div className="flex items-start gap-2.5 bg-amber-50 border border-amber-200 rounded-lg px-4 py-3 mb-6">
          <span className="text-amber-500 shrink-0 mt-0.5">⚠</span>
          <p className="text-xs text-amber-700 leading-relaxed">
            <strong>Not legal advice.</strong> These answers are AI-generated for general
            information only and are not endorsed or verified by PH-Law. Laws change and AI
            can be inaccurate — for your specific situation, consult a licensed Philippine
            attorney and verify against official sources.
          </p>
        </div>
      )}

      {faqs.length === 0 ? (
        <p className="text-gray-400">No FAQs yet. Start by asking a question on the{' '}
          <Link href="/ask" className="text-blue-600 underline">Ask AI</Link> page.
        </p>
      ) : (
        <div className="space-y-6">
          {faqs.map((faq) => (
            <details key={faq.question.slice(0, 40)} className="group border border-gray-200 rounded-lg overflow-hidden">
              <summary className="flex items-center justify-between px-5 py-4 cursor-pointer bg-white hover:bg-gray-50 list-none">
                <span className="font-medium text-gray-800 pr-4">{faq.question}</span>
                <span className="text-gray-400 group-open:rotate-180 transition-transform shrink-0">▼</span>
              </summary>
              <div className="px-5 py-4 bg-gray-50 border-t border-gray-100">
                <p className="text-gray-700 text-sm leading-relaxed whitespace-pre-line">{faq.answer}</p>
                {faq.citations?.length > 0 && (
                  <div className="mt-3 flex flex-wrap gap-2">
                    {faq.citations.map((c, j) => (
                      <Link
                        key={j}
                        href={`/${c.type === 'law' ? 'law' : c.type === 'case' ? 'case' : c.type === 'issuance' ? 'issuance' : 'ordinance'}/${c.id}`}
                        className="text-xs bg-blue-50 text-blue-700 border border-blue-200 rounded px-2 py-1 hover:bg-blue-100"
                      >
                        {c.refNo ?? c.title}
                      </Link>
                    ))}
                  </div>
                )}
              </div>
            </details>
          ))}
        </div>
      )}

      <div className="mt-10 pt-6 border-t border-gray-100 text-center">
        <Link
          href="/ask"
          className="inline-block bg-blue-600 text-white px-6 py-2.5 rounded-lg text-sm font-medium hover:bg-blue-700"
        >
          Ask Your Own Question
        </Link>
      </div>
    </main>
  )
}
