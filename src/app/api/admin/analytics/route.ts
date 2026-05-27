import { NextRequest, NextResponse } from 'next/server'
import { cookies } from 'next/headers'
import { createServiceClient } from '@/lib/supabase/server'
import { verifyAdminSessionToken } from '@/lib/adminSession'

export async function GET(req: NextRequest) {
  // ── 어드민 인증 ──
  const cookieStore = await cookies()
  const session = cookieStore.get('admin_session')?.value
  if (!verifyAdminSessionToken(session, process.env.ADMIN_SECRET)) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const service = createServiceClient()
  const now = new Date()
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate()).toISOString()
  const week  = new Date(now.getTime() - 7 * 86400000).toISOString()
  const month = new Date(now.getTime() - 30 * 86400000).toISOString()

  // 모든 쿼리를 병렬 실행
  const [
    askTotal, askWeek, askToday,
    contractTotal, contractWeek,
    complianceTotal, complianceWeek,
    compareTotal, compareWeek,
    summarizeTotal, summarizeWeek,
    feedbackAll,
    topQuestions,
    topLaws,
    topComparePairs,
    topSectors,
  ] = await Promise.all([
    // Ask AI
    service.from('ask_history').select('*', { count: 'exact', head: true }),
    service.from('ask_history').select('*', { count: 'exact', head: true }).gte('created_at', week),
    service.from('ask_history').select('*', { count: 'exact', head: true }).gte('created_at', today),

    // Contract Review
    service.from('contract_review_history').select('*', { count: 'exact', head: true }),
    service.from('contract_review_history').select('*', { count: 'exact', head: true }).gte('created_at', week),

    // Compliance
    service.from('compliance_checks').select('*', { count: 'exact', head: true }),
    service.from('compliance_checks').select('*', { count: 'exact', head: true }).gte('created_at', week),

    // Compare
    service.from('compare_history').select('*', { count: 'exact', head: true }),
    service.from('compare_history').select('*', { count: 'exact', head: true }).gte('created_at', week),

    // Summarize
    service.from('summarize_log').select('*', { count: 'exact', head: true }),
    service.from('summarize_log').select('*', { count: 'exact', head: true }).gte('created_at', week),

    // Feedback
    service.from('ai_feedback').select('feature, rating'),

    // Top questions (recent 100)
    service.from('ask_history').select('question').order('created_at', { ascending: false }).limit(100),

    // Top summarized laws
    service.from('summarize_log').select('doc_id, doc_title, doc_type').order('created_at', { ascending: false }).limit(200),

    // Top compare pairs
    service.from('compare_history').select('doc_a_ref, doc_a_title, doc_b_ref, doc_b_title').order('created_at', { ascending: false }).limit(100),

    // Top sectors (compliance)
    service.from('compliance_checks').select('sector, entity_type').order('created_at', { ascending: false }).limit(200),
  ])

  // ── 집계 ──

  // Feedback by feature
  type FeedbackRow = { feature: string; rating: number }
  const feedbackRows = (feedbackAll.data ?? []) as FeedbackRow[]
  const feedbackByFeature: Record<string, { up: number; down: number }> = {}
  for (const f of feedbackRows) {
    if (!feedbackByFeature[f.feature]) feedbackByFeature[f.feature] = { up: 0, down: 0 }
    if (f.rating === 1) feedbackByFeature[f.feature].up++
    else feedbackByFeature[f.feature].down++
  }

  // Top questions frequency
  type QuestionRow = { question: string }
  const questionFreq: Record<string, number> = {}
  for (const q of (topQuestions.data ?? []) as QuestionRow[]) {
    const key = q.question?.toLowerCase().trim()
    if (key) questionFreq[key] = (questionFreq[key] ?? 0) + 1
  }
  const topQuestionsList = Object.entries(questionFreq)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 10)
    .map(([q, count]) => ({ question: q, count }))

  // Top summarized docs
  type SumRow = { doc_id: string; doc_title: string | null; doc_type: string }
  const docFreq: Record<string, { title: string; type: string; count: number }> = {}
  for (const s of (topLaws.data ?? []) as SumRow[]) {
    if (!docFreq[s.doc_id]) docFreq[s.doc_id] = { title: s.doc_title ?? '', type: s.doc_type, count: 0 }
    docFreq[s.doc_id].count++
  }
  const topDocsList = Object.entries(docFreq)
    .sort((a, b) => b[1].count - a[1].count)
    .slice(0, 10)
    .map(([id, d]) => ({ id, title: d.title, type: d.type, count: d.count }))

  // Top compare pairs
  type CompRow = { doc_a_ref: string | null; doc_a_title: string; doc_b_ref: string | null; doc_b_title: string }
  const pairFreq: Record<string, { a: string; b: string; count: number }> = {}
  for (const c of (topComparePairs.data ?? []) as CompRow[]) {
    const key = `${c.doc_a_ref ?? c.doc_a_title}||${c.doc_b_ref ?? c.doc_b_title}`
    if (!pairFreq[key]) pairFreq[key] = { a: c.doc_a_ref ?? c.doc_a_title, b: c.doc_b_ref ?? c.doc_b_title, count: 0 }
    pairFreq[key].count++
  }
  const topPairsList = Object.entries(pairFreq)
    .sort((a, b) => b[1].count - a[1].count)
    .slice(0, 10)
    .map(([, p]) => p)

  // Top sectors
  type SectorRow = { sector: string; entity_type: string }
  const sectorFreq: Record<string, number> = {}
  for (const s of (topSectors.data ?? []) as SectorRow[]) {
    if (s.sector) sectorFreq[s.sector] = (sectorFreq[s.sector] ?? 0) + 1
  }
  const topSectorsList = Object.entries(sectorFreq)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 10)
    .map(([sector, count]) => ({ sector, count }))

  return NextResponse.json({
    usage: {
      ask:        { total: askTotal.count ?? 0, week: askWeek.count ?? 0, today: askToday.count ?? 0 },
      contract:   { total: contractTotal.count ?? 0, week: contractWeek.count ?? 0 },
      compliance: { total: complianceTotal.count ?? 0, week: complianceWeek.count ?? 0 },
      compare:    { total: compareTotal.count ?? 0, week: compareWeek.count ?? 0 },
      summarize:  { total: summarizeTotal.count ?? 0, week: summarizeWeek.count ?? 0 },
    },
    feedback: feedbackByFeature,
    topQuestions: topQuestionsList,
    topDocs: topDocsList,
    topPairs: topPairsList,
    topSectors: topSectorsList,
  })
}
