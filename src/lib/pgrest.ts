/**
 * PostgREST `.or()` 필터 인젝션 방어
 *
 * supabase-js의 `.or('col.ilike.%foo%,...')` 는 필터 문자열을 그대로 PostgREST에
 * 전달한다. 사용자 입력을 이스케이프 없이 보간하면 `,` `(` `)` 등 구조 문자로
 * 필터 조건을 추가·우회할 수 있다(필터 인젝션).
 *
 * 검색어에서 PostgREST 예약 구조 문자만 제거한다.
 * - `,` 조건 구분자 / `(` `)` 그룹·중첩 / `"` 값 인용 / `\` 이스케이프
 * - `.`(column.op.value 구분자)은 값 위치에서는 리터럴로 처리되며, 법령 검색어
 *   ("R.A.", "G.R." 등)에 흔히 쓰이므로 보존한다.
 */
export function sanitizeOrValue(s: string): string {
  return s.replace(/[,()\\"]/g, ' ').replace(/\s+/g, ' ').trim()
}
