// DB 값이 배열이 아니라 문자열(또는 JSON 배열 문자열)로 저장된 경우에도 배열로 읽는다.
export function toStringList(value: unknown): string[] {
  if (Array.isArray(value)) return value.filter((v): v is string => typeof v === 'string' && v.trim() !== '')
  if (typeof value !== 'string' || !value.trim()) return []
  try {
    const parsed: unknown = JSON.parse(value)
    if (Array.isArray(parsed)) return toStringList(parsed)
  } catch {
    // 일반 문자열
  }
  return [value]
}
