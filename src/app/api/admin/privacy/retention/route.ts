import { NextRequest, NextResponse } from 'next/server'
import { createServiceClient } from '@/lib/supabase/server'

/** Daily retention job. Vercel Cron must send CRON_SECRET. */
export async function GET(req: NextRequest) {
  const expected = process.env.CRON_SECRET
  const authorization = req.headers.get('authorization')
  if (!expected || authorization !== `Bearer ${expected}`) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const service = createServiceClient()
  const { error } = await service.rpc('purge_expired_privacy_data')
  if (error) {
    console.error('[privacy/retention] purge failed:', error)
    return NextResponse.json({ error: 'Retention purge failed' }, { status: 500 })
  }

  return NextResponse.json({ ok: true })
}
