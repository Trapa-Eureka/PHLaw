import { NextRequest, NextResponse } from 'next/server'
import { cookies } from 'next/headers'
import nodemailer from 'nodemailer'
import { createServiceClient } from '@/lib/supabase/server'
import { verifyAdminSessionToken } from '@/lib/adminSession'

const BASE_URL = (process.env.NEXT_PUBLIC_BASE_URL ?? 'https://ph-law.vercel.app').replace(/\/$/, '')

// M3: HTML 이스케이프 — DB의 법령/판례 제목을 이메일 템플릿에 삽입 시 HTML 인젝션 방지
function escHtml(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#x27;')
}

// ── 이메일 HTML 생성 ──────────────────────────────────────────────

function buildEmailHtml(params: {
  laws:      { id: string; title: string; republic_act_no: string | null; category: string }[]
  cases:     { id: string; title: string; gr_no: string }[]
  issuances: { id: string; title: string; issuance_type: string; issuing_agency: string }[]
  weekLabel: string
  unsubscribeUrl: string
}): string {
  const { laws, cases, issuances, weekLabel, unsubscribeUrl } = params

  const lawRows = laws.map(l => `
    <tr>
      <td style="padding:8px 0;border-bottom:1px solid #f3f4f6;">
        <a href="${BASE_URL}/law/${l.id}" style="color:#1d4ed8;text-decoration:none;font-size:13px;font-weight:600;">
          ${escHtml(l.title)}
        </a>
        ${l.republic_act_no ? `<span style="margin-left:8px;font-size:11px;color:#6b7280;font-family:monospace;">${escHtml(l.republic_act_no)}</span>` : ''}
        <br/><span style="font-size:11px;color:#9ca3af;">${escHtml(l.category.replace(/_/g, ' ').toUpperCase())}</span>
      </td>
    </tr>`).join('')

  const caseRows = cases.map(c => `
    <tr>
      <td style="padding:8px 0;border-bottom:1px solid #f3f4f6;">
        <a href="${BASE_URL}/case/${c.id}" style="color:#1d4ed8;text-decoration:none;font-size:13px;font-weight:600;">
          ${escHtml(c.title)}
        </a>
        <br/><span style="font-size:11px;color:#9ca3af;font-family:monospace;">${escHtml(c.gr_no)}</span>
      </td>
    </tr>`).join('')

  const issuanceRows = issuances.map(a => `
    <tr>
      <td style="padding:8px 0;border-bottom:1px solid #f3f4f6;">
        <a href="${BASE_URL}/issuance/${a.id}" style="color:#1d4ed8;text-decoration:none;font-size:13px;font-weight:600;">
          ${escHtml(a.title)}
        </a>
        <br/><span style="font-size:11px;color:#9ca3af;">${escHtml(a.issuance_type)} · ${escHtml(a.issuing_agency)}</span>
      </td>
    </tr>`).join('')

  const hasContent = laws.length > 0 || cases.length > 0 || issuances.length > 0

  return `<!DOCTYPE html>
<html lang="en">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>
<body style="margin:0;padding:0;background:#f9fafb;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;">

<table width="100%" cellpadding="0" cellspacing="0" style="background:#f9fafb;padding:32px 16px;">
<tr><td align="center">
<table width="100%" style="max-width:600px;background:#ffffff;border-radius:12px;border:1px solid #e5e7eb;overflow:hidden;">

  <!-- 헤더 -->
  <tr>
    <td style="background:#1d4ed8;padding:24px 32px;">
      <p style="margin:0;font-size:22px;font-weight:700;color:#ffffff;">PH-Law</p>
      <p style="margin:4px 0 0;font-size:12px;color:#bfdbfe;">Philippine Laws, Cases & Issuances</p>
    </td>
  </tr>

  <!-- 제목 -->
  <tr>
    <td style="padding:24px 32px 8px;">
      <p style="margin:0;font-size:18px;font-weight:700;color:#111827;">Weekly Legal Update</p>
      <p style="margin:4px 0 0;font-size:13px;color:#6b7280;">${weekLabel}</p>
    </td>
  </tr>

  <!-- 본문 -->
  <tr>
    <td style="padding:16px 32px 24px;">

      ${!hasContent ? `
      <p style="color:#6b7280;font-size:14px;">No new items were added this week. Check back next week!</p>
      ` : ''}

      ${laws.length > 0 ? `
      <p style="margin:16px 0 8px;font-size:12px;font-weight:700;text-transform:uppercase;letter-spacing:0.5px;color:#374151;border-bottom:2px solid #dbeafe;padding-bottom:6px;">
        📜 New Laws & Statutes (${laws.length})
      </p>
      <table width="100%" cellpadding="0" cellspacing="0">${lawRows}</table>
      ` : ''}

      ${cases.length > 0 ? `
      <p style="margin:20px 0 8px;font-size:12px;font-weight:700;text-transform:uppercase;letter-spacing:0.5px;color:#374151;border-bottom:2px solid #dcfce7;padding-bottom:6px;">
        ⚖️ New Supreme Court Cases (${cases.length})
      </p>
      <table width="100%" cellpadding="0" cellspacing="0">${caseRows}</table>
      ` : ''}

      ${issuances.length > 0 ? `
      <p style="margin:20px 0 8px;font-size:12px;font-weight:700;text-transform:uppercase;letter-spacing:0.5px;color:#374151;border-bottom:2px solid #ffedd5;padding-bottom:6px;">
        🏛 New Administrative Issuances (${issuances.length})
      </p>
      <table width="100%" cellpadding="0" cellspacing="0">${issuanceRows}</table>
      ` : ''}

      <div style="margin-top:28px;padding:16px;background:#eff6ff;border-radius:8px;border:1px solid #dbeafe;">
        <p style="margin:0;font-size:13px;color:#1e40af;">
          🔍 <strong>Search all Philippine laws, cases & issuances</strong> at
          <a href="${BASE_URL}" style="color:#1d4ed8;">${BASE_URL.replace('https://', '')}</a>
        </p>
      </div>

    </td>
  </tr>

  <!-- 푸터 -->
  <tr>
    <td style="padding:16px 32px;background:#f9fafb;border-top:1px solid #e5e7eb;">
      <p style="margin:0;font-size:11px;color:#9ca3af;line-height:1.6;">
        You are receiving this email because you subscribed to the PH-Law weekly newsletter.<br/>
        <a href="${unsubscribeUrl}" style="color:#6b7280;">Unsubscribe</a>
        &nbsp;·&nbsp;
        <a href="${BASE_URL}" style="color:#6b7280;">Visit PH-Law</a>
      </p>
    </td>
  </tr>

</table>
</td></tr>
</table>
</body></html>`
}

// ── 메인 핸들러 ──────────────────────────────────────────────────

export async function POST(req: NextRequest) {
  // 인증: admin_session 쿠키 (대시보드) / x-admin-secret 헤더 (curl) / CRON_SECRET (Vercel Cron)
  const cookieStore   = await cookies()
  const sessionCookie = cookieStore.get('admin_session')?.value
  const adminSecret   = req.headers.get('x-admin-secret') ?? req.nextUrl.searchParams.get('secret')
  const cronAuth      = req.headers.get('authorization')
  const cronSecret    = process.env.CRON_SECRET   // undefined 일 때 'Bearer undefined' 우회 방지
  const validSession  = verifyAdminSessionToken(sessionCookie, process.env.ADMIN_SECRET)
  const validAdmin    = adminSecret    && adminSecret    === process.env.ADMIN_SECRET
  const validCron     = !!(cronSecret && cronAuth && cronAuth === `Bearer ${cronSecret}`)
  if (!validSession && !validAdmin && !validCron) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  try {
    const service = createServiceClient()

    // ── 지난 7일 신규 항목 수집 ──────────────────────────────
    const since = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString()

    const [lawsRes, casesRes, issuancesRes, subsRes] = await Promise.all([
      service
        .from('laws')
        .select('id, title, republic_act_no, category')
        .gte('created_at', since)
        .order('created_at', { ascending: false })
        .limit(20),
      service
        .from('jurisprudence')
        .select('id, title, gr_no')
        .gte('created_at', since)
        .order('created_at', { ascending: false })
        .limit(20),
      service
        .from('admin_issuances')
        .select('id, title, issuance_type, issuing_agency')
        .gte('created_at', since)
        .order('created_at', { ascending: false })
        .limit(20),
      service
        .from('newsletter_subscribers')
        .select('email, unsubscribe_token')
        .eq('is_active', true),
    ])

    const laws      = (lawsRes.data ?? [])      as { id: string; title: string; republic_act_no: string | null; category: string }[]
    const cases     = (casesRes.data ?? [])     as { id: string; title: string; gr_no: string }[]
    const issuances = (issuancesRes.data ?? []) as { id: string; title: string; issuance_type: string; issuing_agency: string }[]
    const subs      = (subsRes.data ?? [])      as { email: string; unsubscribe_token: string }[]

    if (subs.length === 0) {
      return NextResponse.json({ message: 'No subscribers.', sent: 0 })
    }

    // ── 주간 라벨 ────────────────────────────────────────────
    const now   = new Date()
    const start = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000)
    const fmt   = (d: Date) => d.toLocaleDateString('en-PH', { month: 'long', day: 'numeric', year: 'numeric' })
    const weekLabel = `${fmt(start)} – ${fmt(now)}`

    // ── Gmail 트랜스포터 ──────────────────────────────────────
    const transporter = nodemailer.createTransport({
      service: 'gmail',
      auth: {
        user: process.env.GMAIL_USER,
        pass: process.env.GMAIL_APP_PASSWORD,
      },
      connectionTimeout: 5000,
      greetingTimeout:   5000,
      socketTimeout:     10000,
    })

    // ── 구독자별 발송 (M12: 순차→배치 병렬 — Vercel 60초 제한 대응) ─────
    // 10개씩 동시 발송: ~1.5s/건 × 10 = ~15s/배치 → 구독자 240명까지 60초 내 처리
    let sent = 0
    let failed = 0
    const BATCH_SIZE = 10
    const totalItems = laws.length + cases.length + issuances.length

    for (let i = 0; i < subs.length; i += BATCH_SIZE) {
      const batch = subs.slice(i, i + BATCH_SIZE)
      const results = await Promise.allSettled(
        batch.map(sub => {
          const unsubUrl = `${BASE_URL}/api/newsletter/unsubscribe?token=${sub.unsubscribe_token}`
          const html = buildEmailHtml({ laws, cases, issuances, weekLabel, unsubscribeUrl: unsubUrl })
          return transporter.sendMail({
            from:    `"PH-Law Weekly" <${process.env.GMAIL_USER}>`,
            to:      sub.email,
            subject: `PH-Law Weekly: ${totalItems} new items — ${weekLabel}`,
            html,
          })
        })
      )
      for (const r of results) {
        if (r.status === 'fulfilled') sent++
        else failed++
      }
    }

    return NextResponse.json({
      message: 'Newsletter sent.',
      sent,
      failed,
      items: { laws: laws.length, cases: cases.length, issuances: issuances.length },
    })

  } catch (err) {
    console.error('[newsletter/send]', err)
    return NextResponse.json({ error: 'Failed to send newsletter.' }, { status: 500 })
  }
}

// Vercel Cron에서 GET으로도 호출 가능
export async function GET(req: NextRequest) {
  return POST(req)
}
