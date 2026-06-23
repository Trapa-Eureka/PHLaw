import { NextRequest, NextResponse } from 'next/server'
import { createServerClient } from '@supabase/ssr'

// ─────────────────────────────────────────────
// 1. 공격 패턴 정의
// ─────────────────────────────────────────────

// 알려진 공격 경로 (스캐너가 자동으로 탐색하는 경로)
const MALICIOUS_PATHS = [
  // 환경변수 / 설정 파일
  '/.env', '/.env.local', '/.env.production', '/.env.backup',
  '/config.php', '/config.yml', '/config.json', '/.git/config',
  '/composer.json', '/package.json.bak',
  // 관리자 경로 (외부 CMS/DB 툴만 차단, /admin은 자체 어드민 페이지이므로 제외)
  '/administrator', '/wp-admin', '/wp-login.php',
  '/phpmyadmin', '/pma', '/adminer', '/dbadmin',
  // CMS / 프레임워크 탐지
  '/wp-content', '/wp-includes', '/xmlrpc.php',
  '/joomla', '/drupal', '/magento',
  // 서버 정보
  '/server-status', '/server-info', '/.htaccess', '/.htpasswd',
  '/web.config', '/nginx.conf', '/apache.conf',
  // 백업 / 덤프 파일
  '/backup', '/dump.sql', '/database.sql', '/db.sql',
  '/backup.zip', '/www.zip', '/site.tar.gz',
  // 쉘 / 웹쉘
  '/shell.php', '/cmd.php', '/c99.php', '/r57.php',
  '/webshell', '/backdoor',
  // 기타 취약점 탐색
  '/actuator', '/actuator/health', '/actuator/env',  // Spring Boot
  '/.aws/credentials', '/.ssh/id_rsa',
  '/etc/passwd', '/proc/self/environ',
]

// SQL 인젝션 패턴
const SQL_INJECTION_PATTERNS = [
  /(\bunion\b.{0,20}\bselect\b)/i,
  /(\bselect\b.{0,20}\bfrom\b)/i,
  /(\bdrop\b.{0,20}\btable\b)/i,
  /(\binsert\b.{0,20}\binto\b)/i,
  /(\bdelete\b.{0,20}\bfrom\b)/i,
  /(';|';--|';\s*--)/,
  /(\bor\b\s+['"]?\d+['"]?\s*=\s*['"]?\d)/i,
  /(1\s*=\s*1|'1'\s*=\s*'1')/,
  /(\bexec\b|\bexecute\b).{0,10}\(/i,
  /(xp_cmdshell|sp_executesql)/i,
]

// XSS 패턴
const XSS_PATTERNS = [
  /<script[\s>]/i,
  /javascript\s*:/i,
  /on\w+\s*=\s*["']?\s*(alert|confirm|prompt|eval)\s*\(/i,
  /<iframe/i,
  /document\.(cookie|write|location)/i,
  /eval\s*\(/i,
]

// 경로 탐색 (Path Traversal)
const PATH_TRAVERSAL_PATTERNS = [
  /\.\.\//,
  /\.\.%2f/i,
  /%2e%2e%2f/i,
  /%252e%252e/i,
  /\/etc\/passwd/i,
  /\/proc\/self/i,
]

// 악성 스캐너 / 봇 User-Agent
const BAD_BOTS = [
  'sqlmap', 'nikto', 'nmap', 'masscan', 'zgrab',
  'dirbuster', 'gobuster', 'wfuzz', 'ffuf', 'nuclei',
  'acunetix', 'nessus', 'openvas', 'w3af', 'skipfish',
  'havij', 'pangolin', 'jsql', 'bbscan',
  'python-requests/2.', 'go-http-client/1.',  // 스캐너가 자주 쓰는 기본 UA
  // curl/wget 제거: 정상 개발 툴도 차단되는 false-positive 위험
  // 실제 공격자는 UA를 변경하므로 보안 효과 낮음
]

// ─────────────────────────────────────────────
// 2. 감지 함수
// ─────────────────────────────────────────────

type DetectResult = { blocked: true; type: string; rule: string } | { blocked: false }

// 공격 유형 → 심각도 분류
function classifySeverity(attackType: string): 'critical' | 'high' | 'medium' | 'low' {
  if (attackType === 'sql_injection' || attackType === 'xss') return 'critical'
  if (attackType === 'path_traversal')                        return 'high'
  if (attackType === 'path_scan')                             return 'medium'
  return 'low' // bad_bot, 기타
}

function detectAttack(pathname: string, search: string, userAgent: string): DetectResult {
  const fullPath = pathname.toLowerCase()
  // H4: 잘못된 URL 인코딩(%zz 등) → URIError → 미들웨어 전체 크래시 방지
  let query = ''
  try { query = decodeURIComponent(search).toLowerCase() }
  catch { query = search.toLowerCase() }
  const ua = userAgent.toLowerCase()

  // 경로 스캔
  for (const p of MALICIOUS_PATHS) {
    if (fullPath === p || fullPath.startsWith(p + '/') || fullPath.startsWith(p + '.')) {
      return { blocked: true, type: 'path_scan', rule: p }
    }
  }

  // 경로 탐색
  for (const re of PATH_TRAVERSAL_PATTERNS) {
    if (re.test(fullPath) || re.test(query)) {
      return { blocked: true, type: 'path_traversal', rule: re.source }
    }
  }

  // SQL 인젝션 (쿼리스트링만 검사)
  if (query) {
    for (const re of SQL_INJECTION_PATTERNS) {
      if (re.test(query)) {
        return { blocked: true, type: 'sql_injection', rule: re.source }
      }
    }

    // XSS (쿼리스트링만 검사)
    for (const re of XSS_PATTERNS) {
      if (re.test(query)) {
        return { blocked: true, type: 'xss', rule: re.source }
      }
    }
  }

  // 악성 봇 UA
  for (const bot of BAD_BOTS) {
    if (ua.includes(bot)) {
      return { blocked: true, type: 'bad_bot', rule: bot }
    }
  }

  return { blocked: false }
}

// ─────────────────────────────────────────────
// 3. 프록시 핸들러
// ─────────────────────────────────────────────

type GeoInfo = { country?: string; city?: string; region?: string }

// ─────────────────────────────────────────────
// 유지보수(공사중) 모드 — 자기완결형 503 페이지
// 외부 리소스(폰트/이미지/JS) 의존 없음 → 어떤 상태에서도 렌더 보장
// ─────────────────────────────────────────────
const MAINTENANCE_HTML = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>PH-Law — Maintenance</title>
<style>
  *{box-sizing:border-box;margin:0;padding:0}
  body{min-height:100vh;display:flex;align-items:center;justify-content:center;background:#f9fafb;color:#111827;font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,Helvetica,Arial,sans-serif;padding:24px}
  .card{max-width:480px;width:100%;text-align:center;background:#fff;border:1px solid #e5e7eb;border-radius:16px;padding:48px 32px;box-shadow:0 1px 3px rgba(0,0,0,.05)}
  .badge{display:inline-flex;align-items:center;gap:8px;font-size:13px;font-weight:600;color:#1e3a5f;background:#eef2f7;padding:6px 12px;border-radius:999px;margin-bottom:20px}
  h1{font-size:22px;font-weight:700;margin-bottom:12px}
  p{font-size:15px;line-height:1.6;color:#4b5563}
  .brand{margin-top:28px;font-size:13px;color:#9ca3af}
</style>
</head>
<body>
  <div class="card">
    <div class="badge">⚙️ Scheduled Maintenance</div>
    <h1>We&rsquo;ll be back soon</h1>
    <p>We&rsquo;re making some improvements and will be back soon. Thank you for your patience.</p>
    <div class="brand">PH-Law &mdash; Philippine Laws, Cases &amp; Issuances</div>
  </div>
</body>
</html>`

// ── 임시 숨김 기능 (재오픈 결정 전까지 비활성) ───────────────────────────────
// 유지 코어(검색/법령·판례 열람/Dictionary/Literacy/Bar/Newsletter/Terms·Privacy·Contact)만 남기고
// Lawyer Directory / Contract Review / Compliance / Legal Forms / Ask / FAQ 를 라우트 레벨에서 차단.
// 페이지 → 홈 리다이렉트, API → 404. 두 배열을 비우면 즉시 전체 복구.
const HIDDEN_PAGE_PREFIXES = ['/lawyers', '/contract-review', '/compliance', '/forms', '/ask', '/faq', '/bar', '/dictionary', '/learn']
const HIDDEN_API_PREFIXES  = ['/api/lawyers', '/api/contract-review', '/api/compliance', '/api/ask']

export async function proxy(request: NextRequest) {
  // ── 유지보수 모드 (Vercel 환경변수 MAINTENANCE=1) ──────────────
  // 켜면 모든 요청에 503 공사중 페이지 반환, 끄면(미설정/그 외 값) 정상.
  // env만 바꿔 재배포하면 즉시 on/off — 코드 변경 불필요.
  // no-store: 503을 캐시하지 않으므로 토글 해제 시 즉시 정상 복귀.
  if (process.env.MAINTENANCE === '1') {
    return new NextResponse(MAINTENANCE_HTML, {
      status: 503,
      headers: {
        'Content-Type':  'text/html; charset=utf-8',
        'Retry-After':   '3600',
        'Cache-Control': 'no-store, must-revalidate',
      },
    })
  }

  const { pathname, search } = request.nextUrl

  // 정적 파일, Next.js 내부 경로 제외 (API는 공격 감지 포함)
  if (
    pathname.startsWith('/_next') ||
    pathname.startsWith('/favicon') ||
    /\.\w+$/.test(pathname)
  ) {
    return NextResponse.next()
  }

  // ── 임시 숨김 라우트 차단 (페이지 → 홈, API → 404) ──
  if (HIDDEN_PAGE_PREFIXES.some(p => pathname === p || pathname.startsWith(p + '/'))) {
    return NextResponse.redirect(new URL('/', request.url))
  }
  if (HIDDEN_API_PREFIXES.some(p => pathname === p || pathname.startsWith(p + '/'))) {
    return NextResponse.json({ error: 'This feature is temporarily unavailable.' }, { status: 404 })
  }

  // ── /account 인증 보호 ───────────────────────────────
  if (pathname.startsWith('/account')) {
    let proxyResponse = NextResponse.next({ request })

    const supabase = createServerClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
      {
        cookies: {
          getAll() { return request.cookies.getAll() },
          setAll(cookiesToSet) {
            cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value))
            proxyResponse = NextResponse.next({ request })
            cookiesToSet.forEach(({ name, value, options }) =>
              proxyResponse.cookies.set(name, value, options)
            )
          },
        },
      }
    )

    const { data: { user } } = await supabase.auth.getUser()

    if (!user) {
      const url = request.nextUrl.clone()
      url.pathname = '/login'
      url.searchParams.set('next', pathname + search)
      return NextResponse.redirect(url)
    }

    return proxyResponse
  }

  const userAgent = request.headers.get('user-agent') ?? ''
  const detect    = detectAttack(pathname, search, userAgent)

  // IP 추출 (Vercel 신뢰 헤더 우선)
  const ip =
    request.headers.get('x-vercel-forwarded-for')?.split(',')[0]?.trim() ??
    request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ??
    request.headers.get('x-real-ip') ??
    'unknown'

  // Vercel geo 헤더
  const country = request.headers.get('x-vercel-ip-country')
  const city    = request.headers.get('x-vercel-ip-city')
    ? decodeURIComponent(request.headers.get('x-vercel-ip-city')!)
    : null
  const region  = request.headers.get('x-vercel-ip-country-region')

  if (detect.blocked) {
    // 공격 감지 → 로그 기록 후 404 반환
    const secPayload: Record<string, string | null> = {
      ip,
      country,
      city,
      region,
      path:         pathname + search,
      method:       request.method,
      user_agent:   userAgent,
      attack_type:  detect.type,
      matched_rule: detect.rule,
      severity:     classifySeverity(detect.type),
    }

    // Vercel geo 헤더가 없는 환경(로컬/자체 서버)에서도 지오 정보 보완
    if (!country && ip !== 'unknown' && ip !== '::1' && ip !== '127.0.0.1') {
      resolveGeoAndLogSecurity(ip, secPayload).catch(() => {})
    } else {
      logSecurity(secPayload).catch(() => {})
    }

    return NextResponse.rewrite(new URL('/not-found', request.url), { status: 404 })
  }

  // 정상 요청 → 방문자 로그
  const payload: Record<string, string | null> = {
    ip,
    country,
    city,
    region,
    path:       pathname,
    user_agent: userAgent,
    referer:    request.headers.get('referer') ?? null,
  }

  if (!country && ip !== 'unknown' && ip !== '::1' && ip !== '127.0.0.1') {
    resolveGeoAndLog(ip, payload).catch(() => {})
  } else {
    logVisit(payload).catch(() => {})
  }

  return NextResponse.next()
}

// ─────────────────────────────────────────────
// 4. Supabase 로그 저장
// ─────────────────────────────────────────────

async function logSecurity(data: Record<string, string | null>) {
  await supabaseInsert('security_logs', data)
}

async function logVisit(data: Record<string, string | null>) {
  await supabaseInsert('visitor_logs', data)
}

async function resolveGeo(ip: string): Promise<GeoInfo> {
  try {
    const res = await fetch(
      `http://ip-api.com/json/${ip}?fields=countryCode,city,regionName`,
      { signal: AbortSignal.timeout(3000) }
    )
    if (res.ok) {
      const geo = await res.json()
      return {
        country: geo.countryCode ?? null,
        city:    geo.city        ?? null,
        region:  geo.regionName  ?? null,
      }
    }
  } catch { /* geo 실패 시 빈 객체 반환 */ }
  return {}
}

async function resolveGeoAndLog(ip: string, payload: Record<string, string | null>) {
  const geo = await resolveGeo(ip)
  payload.country = geo.country ?? null
  payload.city    = geo.city    ?? null
  payload.region  = geo.region  ?? null
  await logVisit(payload)
}

async function resolveGeoAndLogSecurity(ip: string, payload: Record<string, string | null>) {
  const geo = await resolveGeo(ip)
  payload.country = geo.country ?? null
  payload.city    = geo.city    ?? null
  payload.region  = geo.region  ?? null
  await logSecurity(payload)
}

async function supabaseInsert(table: string, data: Record<string, string | null>) {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL
  const serviceKey  = process.env.SUPABASE_SERVICE_ROLE_KEY
  if (!supabaseUrl || !serviceKey) return

  await fetch(`${supabaseUrl}/rest/v1/${table}`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      apikey:        serviceKey,
      Authorization: `Bearer ${serviceKey}`,
      Prefer:        'return=minimal',
    },
    body: JSON.stringify(data),
  })
}

export const config = {
  matcher: ['/((?!_next/static|_next/image|favicon.ico).*)'],
}
