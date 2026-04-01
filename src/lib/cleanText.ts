/**
 * 법령/판례 텍스트 정제 유틸리티
 *
 * 필리핀 판례(LawPhil)에서 HTML 스크레이핑 시 발생하는 각주 잔해 문자 제거.
 * 허용 문자: 출력 가능 ASCII + 줄바꿈/탭 + 필리핀어/스페인어 발음부호 (à á â ã ä å 등)
 */

// 제거 대상: 출력 불가 제어문자 + 각주 잔해 유니코드 범위들
//   U+0080–U+009F  C1 제어문자
//   U+00AA, U+00BA  서수 지시자 (ª º)
//   U+00B0–U+00B3, U+00B9  도/제곱 기호, 위첨자 숫자
//   U+02B0–U+02FF  간격 변경 문자
//   U+1D00–U+1DFF  음성학 확장 (Latin Small Capital 등 각주 앵커)
//   U+2000–U+206F  일반 구두점 (특수 공백, 인쇄 부호)
//   U+2070–U+209F  위첨자/아래첨자
//   U+FFF0–U+FFFF  특수 목적 문자 (U+FFFD 대체 문자 포함)
const JUNK_RE = /[\u0080-\u009F\u00AA\u00BA\u00B0-\u00B3\u00B9\u02B0-\u02FF\u1D00-\u1DFF\u2000-\u206F\u2070-\u209F\uFFF0-\uFFFF]+/g

// 단독 각주 번호 줄 (숫자만 있는 줄)
const FOOTNOTE_LINE_RE = /^\s*\d{1,3}\s*$/gm

// 3줄 이상 연속 빈 줄 → 2줄로 압축
const EXCESS_BLANK_RE = /\n{3,}/g

export function cleanLegalText(text: string | null | undefined): string {
  if (!text) return ''
  return text
    .replace(JUNK_RE, '')                  // 각주 잔해 + 특수문자 제거
    .replace(FOOTNOTE_LINE_RE, '')         // 각주 번호 단독 줄 제거
    .replace(EXCESS_BLANK_RE, '\n\n')      // 과도한 빈 줄 정리
    .trim()
}
