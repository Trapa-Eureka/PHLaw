import { NextRequest, NextResponse } from 'next/server'
import { cookies } from 'next/headers'
import nodemailer from 'nodemailer'
import { createServiceClient } from '@/lib/supabase/server'
import { verifyAdminSessionToken } from '@/lib/adminSession'

const BASE_URL = (process.env.NEXT_PUBLIC_BASE_URL ?? 'https://ph-law.vercel.app').replace(/\/$/, '')

export async function POST(req: NextRequest) {
  // 인증: admin_session / x-admin-secret / CRON_SECRET
  const cookieStore   = await cookies()
  const sessionCookie = cookieStore.get('admin_session')?.value
  const adminSecret   = req.headers.get('x-admin-secret')   // C4: URL 쿼리 파라미터 폴백 제거 (서버 로그 노출 방지)
  const cronAuth      = req.headers.get('authorization')
  const cronSecret    = process.env.CRON_SECRET              // C2: undefined 일 때 'Bearer undefined' 우회 방지
  const validSession  = verifyAdminSessionToken(sessionCookie, process.env.ADMIN_SECRET)
  const validAdmin    = adminSecret    && adminSecret    === process.env.ADMIN_SECRET
  const validCron     = !!(cronSecret && cronAuth && cronAuth === `Bearer ${cronSecret}`)
  if (!validSession && !validAdmin && !validCron) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  try {
    const service = createServiceClient()
    const week = new Date(Date.now() - 7 * 86400000).toISOString()

    // ── 데이터 수집 (병렬) ──
    const [
      askWeek, contractWeek, complianceWeek, compareWeek, summarizeWeek,
      feedbackAll, topQuestions, topSectors, negFeedback,
    ] = await Promise.all([
      service.from('ask_history').select('*', { count: 'exact', head: true }).gte('created_at', week),
      service.from('contract_review_history').select('*', { count: 'exact', head: true }).gte('created_at', week),
      service.from('compliance_checks').select('*', { count: 'exact', head: true }).gte('created_at', week),
      service.from('compare_history').select('*', { count: 'exact', head: true }).gte('created_at', week),
      service.from('summarize_log').select('*', { count: 'exact', head: true }).gte('created_at', week),

      service.from('ai_feedback').select('feature, rating').gte('created_at', week),
      service.from('ask_history').select('question').gte('created_at', week).order('created_at', { ascending: false }).limit(50),
      service.from('compliance_checks').select('sector').gte('created_at', week),
      service.from('ai_feedback').select('feature, comment').eq('rating', -1).gte('created_at', week).order('created_at', { ascending: false }).limit(10),
    ])

    // ── 집계 ──
    const counts = {
      ask:        askWeek.count ?? 0,
      contract:   contractWeek.count ?? 0,
      compliance: complianceWeek.count ?? 0,
      compare:    compareWeek.count ?? 0,
      summarize:  summarizeWeek.count ?? 0,
    }
    const totalUsage = Object.values(counts).reduce((s, v) => s + v, 0)

    // Feedback
    type FbRow = { feature: string; rating: number }
    const fbRows = (feedbackAll.data ?? []) as FbRow[]
    const thumbsUp = fbRows.filter(f => f.rating === 1).length
    const thumbsDown = fbRows.filter(f => f.rating === -1).length

    // Top questions
    type QRow = { question: string }
    const qFreq: Record<string, number> = {}
    for (const q of (topQuestions.data ?? []) as QRow[]) {
      const key = q.question?.toLowerCase().trim()
      if (key) qFreq[key] = (qFreq[key] ?? 0) + 1
    }
    const topQ = Object.entries(qFreq).sort((a, b) => b[1] - a[1]).slice(0, 5)

    // Top sectors
    type SRow = { sector: string }
    const sFreq: Record<string, number> = {}
    for (const s of (topSectors.data ?? []) as SRow[]) {
      if (s.sector) sFreq[s.sector] = (sFreq[s.sector] ?? 0) + 1
    }
    const topS = Object.entries(sFreq).sort((a, b) => b[1] - a[1]).slice(0, 5)

    // Negative feedback
    type NfRow = { feature: string; comment: string | null }
    const negItems = (negFeedback.data ?? []) as NfRow[]

    // ── 이메일 HTML 생성 ──
    const weekLabel = `${new Date(week).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })} – ${new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}`

    const html = buildReportHtml({
      weekLabel,
      counts,
      totalUsage,
      thumbsUp,
      thumbsDown,
      topQ,
      topS,
      negItems,
    })

    // ── 이메일 발송 ──
    const adminEmail = process.env.GMAIL_USER
    if (!adminEmail || !process.env.GMAIL_APP_PASSWORD) {
      return NextResponse.json({ error: 'Email not configured' }, { status: 503 })
    }

    const transporter = nodemailer.createTransport({
      service: 'gmail',
      auth: { user: adminEmail, pass: process.env.GMAIL_APP_PASSWORD },
    })

    await transporter.sendMail({
      from:    `PH-Law Analytics <${adminEmail}>`,
      to:      adminEmail,
      subject: `[PH-Law] Weekly AI Report — ${weekLabel}`,
      html,
    })

    return NextResponse.json({ ok: true, totalUsage, weekLabel })

  } catch (err) {
    console.error('[weekly-report]', err)
    return NextResponse.json({ error: 'Failed to generate report' }, { status: 500 })
  }
}

// ── HTML builder ──

// M2: HTML 이스케이프 — DB의 사용자 질문/코멘트를 이메일 템플릿에 삽입 시 HTML 인젝션 방지
function escHtml(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#x27;')
}

function buildReportHtml(p: {
  weekLabel: string
  counts: Record<string, number>
  totalUsage: number
  thumbsUp: number
  thumbsDown: number
  topQ: [string, number][]
  topS: [string, number][]
  negItems: { feature: string; comment: string | null }[]
}): string {
  const { weekLabel, counts, totalUsage, thumbsUp, thumbsDown, topQ, topS, negItems } = p
  const satPct = (thumbsUp + thumbsDown) > 0 ? Math.round(100 * thumbsUp / (thumbsUp + thumbsDown)) : 0

  const usageRows = Object.entries(counts)
    .map(([k, v]) => `<tr><td style="padding:6px 0;font-size:13px;color:#374151;border-bottom:1px solid #f3f4f6;">${k.charAt(0).toUpperCase() + k.slice(1)}</td><td style="text-align:right;font-weight:700;color:#1d4ed8;">${v}</td></tr>`)
    .join('')

  const questionRows = topQ.length > 0
    ? topQ.map(([q, c], i) => `<tr><td style="padding:4px 0;font-size:12px;color:#374151;border-bottom:1px solid #f9fafb;">${i + 1}. ${escHtml(q)}</td><td style="text-align:right;font-size:12px;color:#6b7280;">${c}x</td></tr>`).join('')
    : '<tr><td style="font-size:12px;color:#9ca3af;" colspan="2">No questions this week</td></tr>'

  const sectorRows = topS.length > 0
    ? topS.map(([s, c], i) => `<tr><td style="padding:4px 0;font-size:12px;color:#374151;border-bottom:1px solid #f9fafb;">${i + 1}. ${escHtml(s)}</td><td style="text-align:right;font-size:12px;color:#6b7280;">${c}x</td></tr>`).join('')
    : '<tr><td style="font-size:12px;color:#9ca3af;" colspan="2">No compliance checks this week</td></tr>'

  const negRows = negItems.length > 0
    ? negItems.map(n => `<li style="margin-bottom:4px;font-size:12px;color:#374151;"><strong>${escHtml(n.feature)}</strong>: ${escHtml(n.comment || '(no comment)')}</li>`).join('')
    : '<li style="font-size:12px;color:#9ca3af;">No negative feedback this week</li>'

  // Vercel Cron은 GET 요청을 보냄 → POST 위임
  // (newsletter/send 와 동일 패턴)

  return `<!DOCTYPE html><html><head><meta charset="utf-8"/></head><body style="margin:0;padding:0;background:#f9fafb;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;">
<table width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="padding:24px 16px;">
<table width="600" cellpadding="0" cellspacing="0" style="background:#fff;border-radius:12px;border:1px solid #e5e7eb;overflow:hidden;">

  <!-- Header -->
  <tr><td style="padding:24px 32px;background:linear-gradient(135deg,#1e40af,#3b82f6);color:#fff;">
    <h1 style="margin:0;font-size:18px;">PH-Law Weekly AI Report</h1>
    <p style="margin:4px 0 0;font-size:13px;opacity:0.85;">${weekLabel}</p>
  </td></tr>

  <!-- Summary -->
  <tr><td style="padding:24px 32px;">
    <table width="100%" style="margin-bottom:16px;">
      <tr>
        <td style="text-align:center;padding:12px;background:#eff6ff;border-radius:8px;">
          <p style="margin:0;font-size:24px;font-weight:700;color:#1d4ed8;">${totalUsage}</p>
          <p style="margin:4px 0 0;font-size:11px;color:#6b7280;">Total AI Requests</p>
        </td>
        <td width="12"></td>
        <td style="text-align:center;padding:12px;background:#f0fdf4;border-radius:8px;">
          <p style="margin:0;font-size:24px;font-weight:700;color:#16a34a;">${satPct}%</p>
          <p style="margin:4px 0 0;font-size:11px;color:#6b7280;">Satisfaction (${thumbsUp} up / ${thumbsDown} down)</p>
        </td>
      </tr>
    </table>

    <h3 style="margin:0 0 8px;font-size:13px;color:#374151;">Usage by Feature</h3>
    <table width="100%" cellpadding="4" cellspacing="0">${usageRows}</table>
  </td></tr>

  <!-- Top Questions -->
  <tr><td style="padding:0 32px 24px;">
    <h3 style="margin:0 0 8px;font-size:13px;color:#374151;">Top Questions (Ask AI)</h3>
    <table width="100%" cellpadding="4" cellspacing="0">${questionRows}</table>
  </td></tr>

  <!-- Top Sectors -->
  <tr><td style="padding:0 32px 24px;">
    <h3 style="margin:0 0 8px;font-size:13px;color:#374151;">Top Business Sectors (Compliance)</h3>
    <table width="100%" cellpadding="4" cellspacing="0">${sectorRows}</table>
  </td></tr>

  <!-- Negative Feedback -->
  <tr><td style="padding:0 32px 24px;">
    <h3 style="margin:0 0 8px;font-size:13px;color:#374151;">Negative Feedback</h3>
    <ul style="margin:0;padding-left:16px;">${negRows}</ul>
  </td></tr>

  <!-- Footer -->
  <tr><td style="padding:16px 32px;background:#f9fafb;border-top:1px solid #e5e7eb;">
    <p style="margin:0;font-size:11px;color:#9ca3af;">
      <a href="${BASE_URL}/admin/analytics" style="color:#6b7280;">View full dashboard</a>
      &nbsp;·&nbsp; Auto-generated by PH-Law
    </p>
  </td></tr>

</table>
</td></tr></table></body></html>`
}

// Vercel Cron은 GET 요청을 전송 — POST 로 위임
export async function GET(req: NextRequest) {
  return POST(req)
}
