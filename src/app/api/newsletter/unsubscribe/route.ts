import { NextRequest, NextResponse } from 'next/server'
import { createServiceClient } from '@/lib/supabase/server'

export async function GET(req: NextRequest) {
  const token = req.nextUrl.searchParams.get('token')
  if (!token) {
    return new NextResponse('Invalid unsubscribe link.', { status: 400 })
  }

  const service = createServiceClient()
  const { error } = await service
    .from('newsletter_subscribers')
    .update({ is_active: false })
    .eq('unsubscribe_token', token)

  if (error) {
    return new NextResponse('Failed to unsubscribe. Please try again.', { status: 500 })
  }

  return new NextResponse(
    `<!DOCTYPE html>
    <html><head><meta charset="utf-8"><title>Unsubscribed — PH-Law</title>
    <style>body{font-family:sans-serif;text-align:center;padding:80px 20px;color:#374151;}
    h1{font-size:24px;margin-bottom:12px;}p{color:#6b7280;}a{color:#2563eb;}</style>
    </head><body>
    <h1>You've been unsubscribed.</h1>
    <p>You will no longer receive the PH-Law weekly newsletter.</p>
    <p style="margin-top:24px;"><a href="https://ph-law.vercel.app">Return to PH-Law →</a></p>
    </body></html>`,
    { headers: { 'Content-Type': 'text/html' } }
  )
}
