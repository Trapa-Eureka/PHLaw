import { NextRequest, NextResponse } from 'next/server'
import { createServiceClient } from '@/lib/supabase/server'
import crypto from 'crypto'

// M1: HTML 이스케이프 — 사용자 입력을 HTML 응답에 직접 삽입 시 XSS 방지
function escHtml(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#x27;')
}

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url)
  const ref   = searchParams.get('ref')?.trim().toUpperCase()
  const token = searchParams.get('token')   // C3: raw secret 대신 HMAC 토큰 수신

  // ── C3: HMAC-SHA256 토큰 검증 ───────────────────────────
  // token = HMAC-SHA256(key=ADMIN_SECRET, data=ref) — payment/submit 에서 생성
  // timingSafeEqual 로 타이밍 공격 방지
  const adminSecret = process.env.ADMIN_SECRET
  if (!adminSecret || !token || !ref) {
    return new NextResponse('Unauthorized', { status: 401 })
  }
  const expectedToken = crypto.createHmac('sha256', adminSecret).update(ref).digest('hex')
  const isValid =
    token.length === 64 &&
    crypto.timingSafeEqual(Buffer.from(token), Buffer.from(expectedToken))
  if (!isValid) {
    return new NextResponse('Unauthorized', { status: 401 })
  }

  if (!ref) {
    return new NextResponse('Missing ref parameter', { status: 400 })
  }

  const service = createServiceClient()

  // ── 결제 요청 조회 ─────────────────────────────────────
  const { data: payment, error: fetchErr } = await service
    .from('payment_requests')
    .select('id, user_id, form_type, price, status')
    .eq('gcash_ref', ref)
    .single()

  if (fetchErr || !payment) {
    return new NextResponse(`Payment not found for ref: ${ref}`, { status: 404 })
  }

  if (payment.status === 'approved') {
    return new NextResponse(`Already approved (ID: ${payment.id})`, { status: 200 })
  }

  // ── 승인 처리 ──────────────────────────────────────────
  const { error: updateErr } = await service
    .from('payment_requests')
    .update({ status: 'approved', approved_at: new Date().toISOString() })
    .eq('id', payment.id)

  if (updateErr) {
    return new NextResponse(`Update failed: ${updateErr.message}`, { status: 500 })
  }

  // ── 사용자 이메일 조회 ─────────────────────────────────
  // H5: getUserById 실패(삭제된 유저 등) 시 비구조화 할당 크래시 방지
  let userEmail: string | null = null
  try {
    const { data } = await service.auth.admin.getUserById(payment.user_id)
    userEmail = data?.user?.email ?? null
  } catch { /* 유저 조회 실패 시 이메일 없이 진행 */ }

  // ── 사용자 승인 알림 이메일 발송 ──────────────────────
  if (userEmail) {
    await sendUserApprovalEmail({
      userEmail,
      formType:  payment.form_type,
      price:     payment.price,
      requestId: payment.id,
    })
  }

  // ── 간단한 HTML 응답 (운영자용) ─────────────────────────
  return new NextResponse(`
    <!DOCTYPE html>
    <html>
    <head><meta charset="utf-8"><title>Payment Approved</title></head>
    <body style="font-family:sans-serif;max-width:480px;margin:60px auto;text-align:center;">
      <h2 style="color:#16a34a;">✅ Payment Approved</h2>
      <p><b>GCash Ref:</b> ${escHtml(ref)}</p>
      <p><b>User:</b> ${escHtml(userEmail ?? 'Unknown')}</p>
      <p><b>Form:</b> ${escHtml(payment.form_type)} (₱${Number(payment.price).toFixed(2)})</p>
      <p style="color:#666;margin-top:20px;">User has been notified by email.</p>
    </body>
    </html>
  `, { status: 200, headers: { 'Content-Type': 'text/html' } })
}

async function sendUserApprovalEmail({
  userEmail, formType, price, requestId,
}: {
  userEmail: string
  formType: string
  price: number
  requestId: string
}) {
  const resendKey = process.env.RESEND_API_KEY
  const baseUrl   = (process.env.NEXT_PUBLIC_BASE_URL ?? 'http://localhost:3000').replace(/\/$/, '')

  if (!resendKey) {
    console.log(`[USER APPROVAL] ${userEmail} — ${formType} approved. Account: ${baseUrl}/account`)
    return
  }

  try {
    await fetch('https://api.resend.com/emails', {
      method:  'POST',
      headers: {
        'Authorization': `Bearer ${resendKey}`,
        'Content-Type':  'application/json',
      },
      body: JSON.stringify({
        from:    'PH-Law <noreply@ph-law.vercel.app>',
        to:      [userEmail],
        subject: `Your document is ready — ${formType}`,
        html: `
          <h2>Your document is ready! 🎉</h2>
          <p>Your payment for <b>${formType} (₱${price})</b> has been verified and approved.</p>
          <p>Log in to your PH-Law account to download your document:</p>
          <a href="${baseUrl}/account" style="background:#111;color:#fff;padding:10px 20px;border-radius:6px;text-decoration:none;display:inline-block;margin-top:12px;">
            Go to My Account →
          </a>
          <p style="color:#888;font-size:12px;margin-top:24px;">
            Request ID: ${requestId}<br>
            If you have questions, reply to this email or contact <a href="mailto:1982gaya@gmail.com">1982gaya@gmail.com</a>.
          </p>
        `,
      }),
    })
  } catch (e) {
    console.error('[sendUserApprovalEmail] Resend error:', e)
  }
}
