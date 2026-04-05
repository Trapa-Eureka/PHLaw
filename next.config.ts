import type { NextConfig } from 'next'
import withPWA from '@ducanh2912/next-pwa'

const nextConfig: NextConfig = {
  // dev(Turbopack)와 build(webpack) 공존 — 빈 설정으로 경고 해제
  turbopack: {},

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
  workboxOptions: {
    disableDevLogs: true,
  },
})(nextConfig)
