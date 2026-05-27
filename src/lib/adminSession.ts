import crypto from 'crypto'

/**
 * H2: 서명된 관리자 세션 토큰
 *
 * ADMIN_SECRET 원문을 쿠키에 저장하면, 쿠키 탈취 시 시크릿 자체가 노출됨.
 * 대신 HMAC-SHA256 서명 토큰을 발급:
 *   format: {rand_hex32}.{hmac_sha256_hex64}
 *   검증 시 timingSafeEqual로 타이밍 공격 방지
 */

/**
 * 서명된 세션 토큰 생성
 * auth/route.ts 에서 로그인 성공 시 호출
 */
export function createAdminSessionToken(secret: string): string {
  const rand = crypto.randomBytes(16).toString('hex')                          // 32 hex chars
  const mac  = crypto.createHmac('sha256', secret).update(rand).digest('hex') // 64 hex chars
  return `${rand}.${mac}`
}

/**
 * 세션 토큰 검증
 * admin 보호 라우트에서 호출
 */
export function verifyAdminSessionToken(
  token: string | null | undefined,
  secret: string | undefined,
): boolean {
  if (!token || !secret) return false
  const dotIdx = token.indexOf('.')
  if (dotIdx !== 32) return false          // rand 는 항상 32자
  const rand = token.slice(0, 32)
  const mac  = token.slice(33)
  if (mac.length !== 64) return false      // HMAC hex 는 항상 64자
  const expected = crypto.createHmac('sha256', secret).update(rand).digest('hex')
  try {
    return crypto.timingSafeEqual(Buffer.from(mac), Buffer.from(expected))
  } catch {
    return false
  }
}
