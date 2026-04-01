import { NextRequest, NextResponse } from 'next/server'

export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl

  // 정적 파일, Next.js 내부 경로, API 제외
  if (
    pathname.startsWith('/_next') ||
    pathname.startsWith('/api') ||
    pathname.startsWith('/favicon') ||
    /\.\w+$/.test(pathname)
  ) {
    return NextResponse.next()
  }

  // IP 추출
  const ip =
    request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ??
    request.headers.get('x-real-ip') ??
    'unknown'

  // 1순위: Vercel이 프로덕션에서 자동 주입하는 헤더
  const country = request.headers.get('x-vercel-ip-country')
  const city    = request.headers.get('x-vercel-ip-city')
      ? decodeURIComponent(request.headers.get('x-vercel-ip-city')!)
      : null
  const region  = request.headers.get('x-vercel-ip-country-region')

  const payload: Record<string, string | null> = {
    ip,
    country,
    city,
    region,
    path:       pathname,
    user_agent: request.headers.get('user-agent') ?? null,
    referer:    request.headers.get('referer')    ?? null,
  }

  // 2순위: Vercel 헤더가 없으면(로컬 개발) ip-api.com으로 조회
  if (!country && ip !== 'unknown' && ip !== '::1' && ip !== '127.0.0.1') {
    resolveGeoAndLog(ip, payload).catch(() => {})
  } else {
    logVisit(payload).catch(() => {})
  }

  return NextResponse.next()
}

async function resolveGeoAndLog(ip: string, payload: Record<string, string | null>) {
  try {
    const res  = await fetch(`http://ip-api.com/json/${ip}?fields=country,countryCode,city,regionName`, {
      signal: AbortSignal.timeout(3000),
    })
    if (res.ok) {
      const geo = await res.json()
      payload.country = geo.countryCode ?? null
      payload.city    = geo.city        ?? null
      payload.region  = geo.regionName  ?? null
    }
  } catch {
    // geo 조회 실패해도 나머지 데이터는 저장
  }
  await logVisit(payload)
}

async function logVisit(data: Record<string, string | null>) {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
  const serviceKey  = process.env.SUPABASE_SERVICE_ROLE_KEY
  if (!supabaseUrl || !serviceKey) return

  await fetch(`${supabaseUrl}/rest/v1/visitor_logs`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      apikey:         serviceKey,
      Authorization:  `Bearer ${serviceKey}`,
      Prefer:         'return=minimal',
    },
    body: JSON.stringify(data),
  })
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico).*)'],
}
