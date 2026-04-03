import { NextRequest, NextResponse } from 'next/server'

export async function POST(req: NextRequest) {
  const res = NextResponse.redirect(new URL('/admin', req.nextUrl.origin), { status: 303 })
  res.cookies.set('admin_session', '', {
    httpOnly: true,
    sameSite: 'lax',
    maxAge:   0,
    path:     '/',
  })
  return res
}
