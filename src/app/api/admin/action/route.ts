import { NextRequest, NextResponse } from 'next/server'
import { cookies } from 'next/headers'
import { createServiceClient } from '@/lib/supabase/server'
import { verifyAdminSessionToken } from '@/lib/adminSession'

// HTML 이스케이프 — DB 값을 이메일 HTML 템플릿에 삽입 시 XSS 방지
function escHtml(s: string): string {
  return String(s)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#x27;')
}

export async function POST(req: NextRequest) {
  // ── 어드민 세션 확인 ──────────────────────────────────────
  const cookieStore = await cookies()
  const session = cookieStore.get('admin_session')?.value
  if (!verifyAdminSessionToken(session, process.env.ADMIN_SECRET)) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  // H8: 잘못된 body 전송 시 JSON 파싱 실패 → 500 크래시 방지
  let id: string, action: string
  try {
    const body = await req.json()
    id     = body.id
    action = body.action
  } catch {
    return NextResponse.json({ error: 'Invalid request body' }, { status: 400 })
  }
  if (!id || !['approve', 'reject'].includes(action)) {
    return NextResponse.json({ error: 'Invalid request' }, { status: 400 })
  }

  const service = createServiceClient()

  // ── 결제 요청 조회 ─────────────────────────────────────────
  const { data: payment, error: fetchErr } = await service
    .from('payment_requests')
    .select('id, user_id, form_type, price, status, gcash_ref')
    .eq('id', id)
    .single()

  if (fetchErr || !payment) {
    return NextResponse.json({ error: 'Payment not found' }, { status: 404 })
  }

  if (payment.status !== 'pending') {
    return NextResponse.json({ error: `Already ${payment.status}` }, { status: 409 })
  }

  // ── 상태 업데이트 ──────────────────────────────────────────
  const updateData =
    action === 'approve'
      ? { status: 'approved', approved_at: new Date().toISOString() }
      : { status: 'rejected' }

  const { error: updateErr } = await service
    .from('payment_requests')
    .update(updateData)
    .eq('id', id)

  if (updateErr) {
    return NextResponse.json({ error: updateErr.message }, { status: 500 })
  }

  // ── 승인 시 사용자 이메일 발송 ─────────────────────────────
  if (action === 'approve') {
    const { data: { user } } = await service.auth.admin.getUserById(payment.user_id)
    const userEmail = user?.email ?? null
    if (userEmail) {
      await sendApprovalEmail({ userEmail, formType: payment.form_type, price: payment.price, requestId: payment.id })
    }
  }

  return NextResponse.json({ ok: true })
}

async function sendApprovalEmail({
  userEmail, formType, price, requestId,
}: {
  userEmail: string
  formType: string
  price: number
  requestId: string
}) {
  const resendKey = process.env.RESEND_API_KEY
  const baseUrl   = process.env.NEXT_PUBLIC_BASE_URL ?? 'http://localhost:3100'

  if (!resendKey) {
    console.log(`[APPROVE] ${userEmail} — ${formType} ₱${price} approved. ${baseUrl}/account`)
    return
  }

  try {
    await fetch('https://api.resend.com/emails', {
      method:  'POST',
      headers: { 'Authorization': `Bearer ${resendKey}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        from:    'PH-Law <noreply@ph-law.vercel.app>',
        to:      [userEmail],
        subject: `Your document is ready — ${formType}`,
        html: `
          <h2>Your document is ready!</h2>
          <p>Your payment for <b>${escHtml(formType)} (₱${escHtml(String(price))})</b> has been verified and approved.</p>
          <a href="${escHtml(baseUrl)}/account" style="background:#111;color:#fff;padding:10px 20px;border-radius:6px;text-decoration:none;display:inline-block;margin-top:12px;">
            Go to My Account →
          </a>
          <p style="color:#888;font-size:12px;margin-top:24px;">
            Request ID: ${escHtml(requestId)}<br>
            Questions? Contact <a href="mailto:1982gaya@gmail.com">1982gaya@gmail.com</a>
          </p>
        `,
      }),
    })
  } catch (e) {
    console.error('[sendApprovalEmail]', e)
  }
}
