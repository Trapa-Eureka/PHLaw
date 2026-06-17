import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { createServiceClient } from '@/lib/supabase/server'
import { FORM_TEMPLATES } from '@/data/formTemplates'
import nodemailer from 'nodemailer'
import crypto from 'crypto'
import { checkRateLimit, recordRateLimit, rateLimitResponse, type RateLimitConfig } from '@/lib/rateLimit'

// C3: HMAC-SHA256 기반 승인 토큰 생성 — Raw ADMIN_SECRET을 URL에 노출하지 않음
// token = HMAC-SHA256(key=ADMIN_SECRET, data=gcashRef) → 64자 hex
// 각 GCash Ref마다 고유 토큰 생성 / DB 저장 불필요 / 서버에서 재계산으로 검증
function makeApproveToken(gcashRef: string, secret: string): string {
  return crypto.createHmac('sha256', secret).update(gcashRef).digest('hex')
}

/** 사용자 입력을 관리자 알림 이메일 HTML에 삽입하기 전 이스케이프 (HTML 인젝션 방지) */
function escHtml(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#x27;')
}

const RATE_CFG: RateLimitConfig = { endpoint: 'payment_submit', limitAnon: 0, limitLoggedIn: 5 }

export async function POST(req: NextRequest) {
  try {
    // ── Rate Limit ──
    const rl = await checkRateLimit(req, RATE_CFG)
    if (!rl.allowed) return rateLimitResponse(rl)

    // ── 1. 로그인 확인 ─────────────────────────────────────
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) {
      return NextResponse.json({ error: 'Login required.' }, { status: 401 })
    }

    // ── 2. 요청 파싱 ───────────────────────────────────────
    const { form_type, gcash_ref, form_data } = await req.json()

    if (!form_type || !gcash_ref) {
      return NextResponse.json({ error: 'Missing required fields.' }, { status: 400 })
    }

    const gcashRefClean = String(gcash_ref).trim().toUpperCase()
    if (gcashRefClean.length < 6) {
      return NextResponse.json({ error: 'Invalid GCash reference number.' }, { status: 400 })
    }

    const template = FORM_TEMPLATES.find(t => t.id === form_type)
    if (!template) {
      return NextResponse.json({ error: 'Invalid form type.' }, { status: 400 })
    }

    // ── 3. 중복 GCash 참조번호 확인 ───────────────────────
    const service = createServiceClient()
    const { data: existing } = await service
      .from('payment_requests')
      .select('id')
      .eq('gcash_ref', gcashRefClean)
      .single()

    if (existing) {
      return NextResponse.json(
        { error: 'This GCash reference number has already been submitted.' },
        { status: 409 }
      )
    }

    // ── 4. Supabase 저장 ───────────────────────────────────
    const { data: inserted, error: insertErr } = await service
      .from('payment_requests')
      .insert({
        user_id:   user.id,
        form_type,
        price:     template.price,
        gcash_ref: gcashRefClean,
        form_data: form_data ?? null,
        status:    'pending',
      })
      .select('id')
      .single()

    if (insertErr) {
      console.error('[payment/submit] insert error:', insertErr)
      return NextResponse.json({ error: 'Failed to save payment request.' }, { status: 500 })
    }

    // ── 5. 운영자 이메일 알림 (fire-and-forget — 응답 지연 방지) ─────
    sendAdminNotification({
      requestId: inserted.id,
      formType:  template.title,
      price:     template.price,
      gcashRef:  gcashRefClean,
      userEmail: user.email ?? '',
    }).catch(e => console.error('[payment/submit] notification error:', e))

    await recordRateLimit(RATE_CFG, rl)
    return NextResponse.json({ success: true, requestId: inserted.id })

  } catch (err) {
    console.error('[payment/submit]', err)
    return NextResponse.json({ error: 'Server error.' }, { status: 500 })
  }
}

async function sendAdminNotification({
  requestId, formType, price, gcashRef, userEmail,
}: {
  requestId: string
  formType: string
  price: number
  gcashRef: string
  userEmail: string
}) {
  const gmailUser     = process.env.GMAIL_USER
  const gmailPassword = process.env.GMAIL_APP_PASSWORD
  const adminEmail    = process.env.ADMIN_EMAIL ?? '1982gaya@gmail.com'
  const adminSecret   = process.env.ADMIN_SECRET ?? ''
  const baseUrl       = (process.env.NEXT_PUBLIC_BASE_URL ?? 'http://localhost:3000').replace(/\/$/, '')

  if (!gmailUser || !gmailPassword) {
    // C3: URL에 raw secret 대신 HMAC 토큰 사용
    const approveToken = adminSecret ? makeApproveToken(gcashRef, adminSecret) : '(secret-not-set)'
    console.log(`[ADMIN ALERT] New payment:
  ID: ${requestId}
  Form: ${formType} (₱${price})
  GCash Ref: ${gcashRef}
  User: ${userEmail}
  Approve: ${baseUrl}/api/admin/approve?ref=${gcashRef}&token=${approveToken}`)
    return
  }

  const transporter = nodemailer.createTransport({
    service: 'gmail',
    auth: {
      user: gmailUser,
      pass: gmailPassword,
    },
    connectionTimeout: 5000,
    greetingTimeout:   5000,
    socketTimeout:     10000,
  })

  try {
    await transporter.sendMail({
      from:    `"PH-Law" <${gmailUser}>`,
      to:      adminEmail,
      subject: `[PH-Law] 🔔 New Payment — ${formType} (₱${price})`,
      html: `
        <div style="font-family:sans-serif;max-width:480px;margin:0 auto">
          <h2 style="margin-bottom:16px">New Payment Request</h2>
          <table style="width:100%;border-collapse:collapse;margin-bottom:20px">
            <tr style="border-bottom:1px solid #eee"><td style="padding:8px 4px;color:#888;width:110px">Form</td><td style="padding:8px 4px"><b>${escHtml(formType)}</b> (₱${price})</td></tr>
            <tr style="border-bottom:1px solid #eee"><td style="padding:8px 4px;color:#888">User</td><td style="padding:8px 4px">${escHtml(userEmail)}</td></tr>
            <tr style="border-bottom:1px solid #eee"><td style="padding:8px 4px;color:#888">GCash Ref</td><td style="padding:8px 4px"><b>${escHtml(gcashRef)}</b></td></tr>
            <tr><td style="padding:8px 4px;color:#888">Request ID</td><td style="padding:8px 4px;font-size:12px;color:#aaa">${escHtml(requestId)}</td></tr>
          </table>
          <p style="margin-bottom:16px">GCash 앱에서 이체 확인 후 아래 버튼을 클릭하세요:</p>
          <a href="${baseUrl}/api/admin/approve?ref=${encodeURIComponent(gcashRef)}&token=${makeApproveToken(gcashRef, adminSecret)}"
             style="background:#111;color:#fff;padding:12px 24px;border-radius:6px;text-decoration:none;display:inline-block;font-weight:bold">
            ✅ Approve Payment
          </a>
          <p style="margin-top:24px;font-size:12px;color:#aaa">
            또는 <a href="${baseUrl}/admin/payments">어드민 대시보드</a>에서 직접 처리하세요.
          </p>
        </div>
      `,
    })
  } catch (e) {
    console.error('[sendAdminNotification] Gmail error:', e)
  }
}
