import { NextResponse } from 'next/server'
import { cookies } from 'next/headers'
import { createServiceClient } from '@/lib/supabase/server'
import { verifyAdminSessionToken } from '@/lib/adminSession'

async function isAdmin() {
  const jar    = await cookies()
  const cookie = jar.get('admin_session')
  return verifyAdminSessionToken(cookie?.value, process.env.ADMIN_SECRET)
}

export async function GET() {
  if (!(await isAdmin())) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }
  const supabase = createServiceClient()
  const { data: lawyers, error } = await supabase
    .from('lawyers')
    .select('*')
    .order('submitted_at', { ascending: false })

  if (error) return NextResponse.json({ error: 'Failed to fetch.' }, { status: 500 })
  return NextResponse.json({ lawyers: lawyers ?? [] })
}

export async function POST(req: Request) {
  if (!(await isAdmin())) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }
  const { id, action } = await req.json()
  if (!id || !action) return NextResponse.json({ error: 'Missing id or action.' }, { status: 400 })

  const supabase = createServiceClient()

  let update: Record<string, unknown> = {}
  let message = ''

  if (action === 'approve') {
    update  = { is_active: true, approved_at: new Date().toISOString() }
    message = 'Lawyer approved and listed.'
  } else if (action === 'reject') {
    update  = { is_active: false }
    message = 'Lawyer deactivated.'
  } else if (action === 'feature') {
    update  = { is_featured: true }
    message = 'Lawyer marked as featured.'
  } else if (action === 'unfeature') {
    update  = { is_featured: false }
    message = 'Lawyer unfeatured.'
  } else {
    return NextResponse.json({ error: 'Invalid action.' }, { status: 400 })
  }

  const { error } = await supabase.from('lawyers').update(update).eq('id', id)
  if (error) return NextResponse.json({ error: 'Update failed.' }, { status: 500 })

  return NextResponse.json({ message })
}
