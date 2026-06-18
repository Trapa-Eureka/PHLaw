import type { NextConfig } from 'next'
import withPWA from '@ducanh2912/next-pwa'

const nextConfig: NextConfig = {
  // dev(Turbopack)와 build(webpack) 공존 — 빈 설정으로 경고 해제
  turbopack: {},

  // ── H1: HTTP 보안 헤더 ──────────────────────────────────────────────────────
  async headers() {
    return [
      {
        source: '/(.*)',
        headers: [
          // 클릭재킹 방지
          { key: 'X-Frame-Options',        value: 'SAMEORIGIN' },
          // MIME 스니핑 방지
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          // Referer 정보 최소화
          { key: 'Referrer-Policy',        value: 'strict-origin-when-cross-origin' },
          // 불필요한 브라우저 API 비활성화
          { key: 'Permissions-Policy',     value: 'camera=(), microphone=(), geolocation=(), payment=()' },
          // DNS 프리패치 허용 (성능)
          { key: 'X-DNS-Prefetch-Control', value: 'on' },
          // HSTS: 브라우저가 HTTPS-only 정책을 2년간 캐시 (프로토콜 다운그레이드 방지)
          { key: 'Strict-Transport-Security', value: 'max-age=63072000; includeSubDomains' },
          // CSP: Next.js 인라인 스크립트 + Tailwind 인라인 스타일 + Google AdSense 허용
          // unsafe-inline/unsafe-eval: Next.js App Router 하이드레이션에 필요
          {
            key: 'Content-Security-Policy',
            value: [
              "default-src 'self'",
              "script-src 'self' 'unsafe-inline' 'unsafe-eval' https://pagead2.googlesyndication.com https://googleads.g.doubleclick.net https://www.googletagservices.com https://adservice.google.com https://*.adtrafficquality.google",
              // 서식(법률 문서) 템플릿이 Google Fonts(IM Fell English, Source Serif)를 @import 로 사용
              "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
              "img-src 'self' data: blob: https:",
              // fonts.googleapis.com/gstatic.com: 서식 폰트 + PWA 서비스워커(workbox) 폰트 캐싱 fetch 허용
              "connect-src 'self' https://*.supabase.co wss://*.supabase.co https://pagead2.googlesyndication.com https://googleads.g.doubleclick.net https://*.adtrafficquality.google https://fonts.googleapis.com https://fonts.gstatic.com",
              "font-src 'self' data: https://fonts.gstatic.com",
              "frame-src 'self' https://googleads.g.doubleclick.net https://tpc.googlesyndication.com https://*.adtrafficquality.google https://www.google.com",
              "frame-ancestors 'self'",
              "base-uri 'self'",
              "form-action 'self'",
              "object-src 'none'",
            ].join('; '),
          },
        ],
      },
    ]
  },

  // 프로덕션 빌드: console.* 전체 제거 (error는 유지)
  compiler: {
    removeConsole: process.env.NODE_ENV === 'production'
      ? { exclude: ['error'] }
      : false,
  },

  // 소스맵 비활성화 (프로덕션 — 브라우저에서 원본 코드 노출 차단)
  productionBrowserSourceMaps: false,

  webpack: (config, { dev, isServer }) => {
    // 클라이언트 프로덕션 빌드에만 난독화 적용
    if (!dev && !isServer) {
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      const WebpackObfuscator = require('webpack-obfuscator')
      config.plugins.push(
        new WebpackObfuscator(
          {
            rotateStringArray: true,
            stringArray: true,
            stringArrayThreshold: 0.5,
            identifierNamesGenerator: 'hexadecimal',
            renameGlobals: false,      // Next.js 전역 변수 깨짐 방지
            selfDefending: false,      // 번들 크기 최적화
            disableConsoleOutput: true,
            deadCodeInjection: false,  // 번들 크기 최적화
          },
          // Next.js 프레임워크 내부 번들 제외 (깨짐 방지)
          ['**/node_modules/**', '**/framework-*.js', '**/webpack-*.js']
        )
      )
    }
    return config
  },
}

export default withPWA({
  dest:                        'public',
  disable:                     process.env.NODE_ENV === 'development',
  register:                    true,
  cacheOnFrontEndNav:          true,
  aggressiveFrontEndNavCaching: true,
  reloadOnOnline:              true,
  // E: 동적 API(/api/*)는 서비스워커 캐싱에서 제외 — 검색/자동완성이 SW를 경유하며
  //    생기던 오버헤드·스테일 제거. 기본 'apis' 캐시 항목을 NetworkOnly로 덮어쓴다.
  extendDefaultRuntimeCaching: true,
  workboxOptions: {
    disableDevLogs: true,
    runtimeCaching: [
      {
        urlPattern: ({ sameOrigin, url }: { sameOrigin: boolean; url: URL }) =>
          sameOrigin && url.pathname.startsWith('/api/'),
        handler: 'NetworkOnly',
        options: { cacheName: 'apis' },
      },
    ],
  },
})(nextConfig)
