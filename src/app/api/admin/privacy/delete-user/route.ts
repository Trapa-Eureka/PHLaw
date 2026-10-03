import { NextRequest, NextResponse } from 'next/server'
import { createServiceClient } from '@/lib/supabase/server'
import { verifyAdminSessionToken } from '@/lib/adminSession'

/** Admin-only account and personal-data deletion endpoint. */
export async function POST(req: NextRequest) {
  const session = req.cookies.get('admin_session')?.value
  if (!verifyAdminSessionToken(session, process.env.ADMIN_SECRET)) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const body = await req.json().catch(() => ({})) as { userId?: string; confirm?: boolean }
  if (!body.confirm || !body.userId || !/^[0-9a-f-]{36}$/i.test(body.userId)) {
    return NextResponse.json({ error: 'userId and confirm=true are required' }, { status: 400 })
  }

  const service = createServiceClient()
  const { data: target, error: targetError } = await service.auth.admin.getUserById(body.userId)
  if (targetError || !target.user) {
    return NextResponse.json({ error: 'User not found' }, { status: 404 })
  }

  const { error: deleteDataError } = await service.rpc('delete_user_personal_data', {
    target_user_id: body.userId,
  })
  if (deleteDataError) {
    console.error('[privacy/delete-user] data deletion failed:', deleteDataError)
    return NextResponse.json({ error: 'Personal data deletion failed' }, { status: 500 })
  }

  if (target.user.email) {
    const { error: newsletterError } = await service
      .from('newsletter_subscribers')
      .delete()
      .eq('email', target.user.email)
    if (newsletterError) console.warn('[privacy/delete-user] newsletter cleanup skipped:', newsletterError.message)
  }

  const { error: authError } = await service.auth.admin.deleteUser(body.userId)
  if (authError) {
    console.error('[privacy/delete-user] auth deletion failed:', authError)
    return NextResponse.json({ error: 'Account deletion failed after data cleanup' }, { status: 500 })
  }

  return NextResponse.json({ ok: true, deletedUserId: body.userId })
}
