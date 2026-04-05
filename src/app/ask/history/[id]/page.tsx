import { notFound, redirect } from 'next/navigation'
import Link from 'next/link'
import { ArrowLeft, Lightbulb, Scale, FileText, AlertTriangle } from 'lucide-react'
import { createClient, createServiceClient } from '@/lib/supabase/server'

type Citation = { type: string; id: string; title: string; refNo: string | null }

type Row = {
  id:         string
  user_id:    string
  question:   string
  answer:     string
  citations:  Citation[]
  created_at: string
}

function formatDate(d: string) {
  return new Date(d).toLocaleDateString('en-PH', {
    year: 'numeric', month: 'short', day: 'numeric',
    hour: '2-digit', minute: '2-digit',
  })
}

export default async function AskHistoryPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { id } = await params

  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect(`/login?next=/ask/history/${id}`)

  const service = createServiceClient()
  const { data: row } = await service
    .from('ask_history')
    .select('id, user_id, question, answer, citations, created_at')
    .eq('id', id)
    .single() as { data: Row | null }

  if (!row || row.user_id !== user.id) notFound()

  return (
    <div className="min-h-screen bg-gray-50">
      <header className="fixed top-0 left-0 right-0 z-50 bg-white border-b border-gray-200 px-4 py-4">
        <div className="max-w-3xl mx-auto">
          <Link href="/" className="hover:opacity-75 transition-opacity">
            <h1 className="text-xl font-bold text-gray-900 leading-tight">PH-Law</h1>
            <p className="text-xs text-gray-500">Philippine Laws, Cases & Issuances</p>
          </Link>
        </div>
      </header>

      <div className="max-w-3xl mx-auto px-4 pt-28 pb-16">
        <Link
          href="/account"
          className="inline-flex items-center gap-1.5 text-sm text-gray-500 hover:text-blue-600 mb-6 transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to My Account
        </Link>

        {/* 헤더 */}
        <div className="flex items-center gap-2 mb-5">
          <Lightbulb className="w-5 h-5 text-amber-500" />
          <div>
            <h2 className="text-lg font-bold text-gray-900">Ask AI</h2>
            <p className="text-xs text-gray-400">{formatDate(row.created_at)}</p>
          </div>
        </div>

        {/* 면책 배너 */}
        <div className="flex items-start gap-2.5 bg-amber-50 border border-amber-200 rounded-lg px-4 py-3 mb-5">
          <AlertTriangle className="w-4 h-4 text-amber-500 shrink-0 mt-0.5" />
          <p className="text-xs text-amber-700 leading-relaxed">
            <strong>Not legal advice.</strong> AI answers are for general information only.
            For your specific situation, consult a licensed Philippine attorney.
          </p>
        </div>

        <div className="space-y-4">
          {/* 질문 */}
          <div className="bg-white rounded-xl border border-gray-200 p-5">
            <p className="text-xs font-semibold text-gray-400 uppercase tracking-wide mb-2">Question</p>
            <p className="text-sm text-gray-900 leading-relaxed">{row.question}</p>
          </div>

          {/* 답변 */}
          <div className="bg-white rounded-xl border border-gray-200 p-5">
            <div className="flex items-center gap-2 mb-3">
              <Lightbulb className="w-4 h-4 text-amber-500" />
              <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide">AI Answer</p>
            </div>
            <p className="text-sm text-gray-800 leading-relaxed whitespace-pre-wrap">{row.answer}</p>
          </div>

          {/* 인용 법령/판례 */}
          {row.citations.length > 0 && (
            <div>
              <p className="text-xs font-semibold text-gray-400 uppercase tracking-wide mb-3">
                Referenced in PH-Law
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {row.citations.map((c, i) => (
                  <Link
                    key={i}
                    href={c.type === 'law' ? `/law/${c.id}` : `/case/${c.id}`}
                    className="flex items-start gap-2 bg-white border border-gray-200 rounded-lg px-3 py-2.5 hover:border-blue-300 hover:shadow-sm transition-all"
                  >
                    {c.type === 'law'
                      ? <Scale    className="w-3.5 h-3.5 text-blue-500  shrink-0 mt-0.5" />
                      : <FileText className="w-3.5 h-3.5 text-green-500 shrink-0 mt-0.5" />
                    }
                    <div className="min-w-0">
                      {c.refNo && (
                        <span className={`inline-block text-xs font-mono font-medium mb-0.5 ${
                          c.type === 'law' ? 'text-blue-700' : 'text-green-700'
                        }`}>
                          {c.refNo}
                        </span>
                      )}
                      <p className="text-xs text-gray-700 leading-snug line-clamp-2">{c.title}</p>
                    </div>
                  </Link>
                ))}
              </div>
            </div>
          )}

          {/* 다시 질문 */}
          <Link
            href="/ask"
            className="w-full flex items-center justify-center gap-2 py-3 rounded-xl border border-gray-200 bg-white text-sm text-gray-600 hover:border-amber-300 hover:text-amber-700 transition-colors"
          >
            <Lightbulb className="w-4 h-4" />
            Ask another question
          </Link>
        </div>
      </div>
    </div>
  )
}
