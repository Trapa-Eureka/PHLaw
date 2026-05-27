import { cookies } from 'next/headers'
import { redirect } from 'next/navigation'
import { createServiceClient } from '@/lib/supabase/server'
import AdminPaymentsClient from './AdminPaymentsClient'
import { verifyAdminSessionToken } from '@/lib/adminSession'

export const metadata = { title: 'Admin — Payments' }

type PaymentRow = {
  id: string
  user_id: string
  form_type: string
  price: number
  gcash_ref: string
  status: string
  created_at: string
  approved_at: string | null
  profiles: { email: string | null; full_name: string | null } | null
}

export default async function AdminPaymentsPage() {
  // ── 어드민 세션 확인 ────────────────────────────────────
  const cookieStore = await cookies()
  const session = cookieStore.get('admin_session')?.value
  // admin_session 쿠키가 path='/'로 설정되어 있어야 /api/* 요청에도 전송됨

  if (!verifyAdminSessionToken(session, process.env.ADMIN_SECRET)) {
    redirect('/admin/login')
  }

  // ── 결제 요청 + 유저 정보 조회 ─────────────────────────
  const service = createServiceClient()
  // Step 1: payment_requests 조회 (profiles 조인 없이)
  const { data: raw, error: rawErr } = await service
    .from('payment_requests')
    .select('id, user_id, form_type, price, gcash_ref, status, created_at, approved_at')
    .order('created_at', { ascending: false })

  if (rawErr) console.error('[AdminPayments] query error:', rawErr.message)

  const rows = raw ?? []

  // Step 2: 유니크 user_id 목록으로 profiles 별도 조회
  const userIds = [...new Set(rows.map(r => r.user_id))]
  const profileMap: Record<string, { email: string | null; full_name: string | null }> = {}

  if (userIds.length > 0) {
    const { data: profileRows } = await service
      .from('profiles')
      .select('id, email, full_name')
      .in('id', userIds)

    for (const p of profileRows ?? []) {
      profileMap[p.id] = { email: p.email, full_name: p.full_name }
    }
  }

  const payments: PaymentRow[] = rows.map(r => ({
    ...r,
    profiles: profileMap[r.user_id] ?? null,
  }))

  const pendingCount  = (payments ?? []).filter(p => p.status === 'pending').length
  const approvedCount = (payments ?? []).filter(p => p.status === 'approved').length
  const rejectedCount = (payments ?? []).filter(p => p.status === 'rejected').length

  return (
    <AdminPaymentsClient
      payments={(payments ?? []) as PaymentRow[]}
      pendingCount={pendingCount}
      approvedCount={approvedCount}
      rejectedCount={rejectedCount}
    />
  )
}
