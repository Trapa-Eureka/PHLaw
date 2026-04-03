import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { createServiceClient } from '@/lib/supabase/server'
import { FORM_TEMPLATES } from '@/data/formTemplates'

export async function POST(req: NextRequest) {
  try {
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

    // ── 5. 운영자 이메일 알림 ──────────────────────────────
    await sendAdminNotification({
      requestId: inserted.id,
      formType:  template.title,
      price:     template.price,
      gcashRef:  gcashRefClean,
      userEmail: user.email ?? '',
    })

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
  const resendKey  = process.env.RESEND_API_KEY
  const adminEmail = process.env.ADMIN_EMAIL ?? '1982gaya@gmail.com'
  const adminSecret = process.env.ADMIN_SECRET ?? ''
  const baseUrl    = process.env.NEXT_PUBLIC_BASE_URL ?? 'http://localhost:3000'

  if (!resendKey) {
    // Resend 키 없으면 콘솔 출력 (개발 환경)
    console.log(`[ADMIN ALERT] New payment:
  ID: ${requestId}
  Form: ${formType} (₱${price})
  GCash Ref: ${gcashRef}
  User: ${userEmail}
  Approve: ${baseUrl}/api/admin/approve?ref=${gcashRef}&secret=${adminSecret}`)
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
        to:      [adminEmail],
        subject: `[PH-Law] New Payment — ${formType}`,
        html: `
          <h2>New Payment Request</h2>
          <table>
            <tr><td><b>Form</b></td><td>${formType} (₱${price})</td></tr>
            <tr><td><b>User</b></td><td>${userEmail}</td></tr>
            <tr><td><b>GCash Ref</b></td><td>${gcashRef}</td></tr>
            <tr><td><b>Request ID</b></td><td>${requestId}</td></tr>
          </table>
          <p>Verify in GCash app, then click to approve:</p>
          <a href="${baseUrl}/api/admin/approve?ref=${gcashRef}&secret=${adminSecret}" style="background:#111;color:#fff;padding:10px 20px;border-radius:6px;text-decoration:none;display:inline-block;margin-top:12px;">
            ✅ Approve Payment
          </a>
        `,
      }),
    })
  } catch (e) {
    console.error('[sendAdminNotification] Resend error:', e)
  }
}
