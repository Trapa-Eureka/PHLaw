// 로그인 뒤 이동할 next 값은 이 사이트의 경로만 허용한다. 그 외에는 '/'.
const BASE = 'http://internal.invalid'

export function safeNextPath(raw: string | null | undefined): string {
  if (!raw?.startsWith('/')) return '/'
  try {
    // 브라우저와 같은 방식으로 해석한다('\'는 '/'로, 탭·개행은 제거).
    const url = new URL(raw, BASE)
    // '/..//host' 는 정규화하면 '//host'(프로토콜 상대 URL)가 된다.
    if (url.origin !== BASE || url.pathname.startsWith('//')) return '/'
    return url.pathname + url.search + url.hash
  } catch {
    return '/'
  }
}
