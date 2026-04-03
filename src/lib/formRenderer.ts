/**
 * 서식 템플릿 렌더러 — AI 없이 순수 코드로 변수 치환
 * 나중에 Claude 맞춤 생성으로 교체 시 이 인터페이스만 교체
 */

export type FormValues = Record<string, string>

/**
 * {{변수명}} 형식의 플레이스홀더를 사용자 입력값으로 치환
 */
export function renderTemplate(template: string, values: FormValues): string {
  return template.replace(/\{\{(\w+)\}\}/g, (_, key) => {
    const val = values[key]
    return val && val.trim() ? val.trim() : `[${key.toUpperCase()}]`
  })
}

/**
 * 날짜 문자열을 영문 형식으로 포맷
 * "2026-04-03" → "April 3, 2026"
 */
export function formatDateLong(dateStr: string): string {
  if (!dateStr) return '[DATE]'
  try {
    return new Date(dateStr).toLocaleDateString('en-PH', {
      year: 'numeric', month: 'long', day: 'numeric',
    })
  } catch {
    return dateStr
  }
}

/**
 * 숫자를 필리핀 페소 형식으로 포맷
 * 15000 → "₱15,000.00"
 */
export function formatPeso(amount: string | number): string {
  const n = typeof amount === 'string' ? parseFloat(amount.replace(/,/g, '')) : amount
  if (isNaN(n)) return '[AMOUNT]'
  return '₱' + n.toLocaleString('en-PH', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
}

/**
 * 숫자를 영문 금액 표기로 변환 (간이 버전)
 * 15000 → "FIFTEEN THOUSAND PESOS (₱15,000.00)"
 */
export function formatPesoWords(amount: string | number): string {
  const n = typeof amount === 'string' ? parseFloat(amount.replace(/,/g, '')) : amount
  if (isNaN(n)) return '[AMOUNT IN WORDS]'
  const words = numberToWords(Math.floor(n))
  return `${words.toUpperCase()} PESOS (${formatPeso(n)})`
}

// ── 숫자 → 영어 단어 변환 (최대 수백만) ─────────────────

const ones = ['', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine',
              'Ten', 'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen',
              'Sixteen', 'Seventeen', 'Eighteen', 'Nineteen']
const tens = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety']

function numberToWords(n: number): string {
  if (n === 0) return 'Zero'
  if (n < 0) return 'Minus ' + numberToWords(-n)

  let result = ''
  if (n >= 1_000_000) {
    result += numberToWords(Math.floor(n / 1_000_000)) + ' Million '
    n %= 1_000_000
  }
  if (n >= 1_000) {
    result += numberToWords(Math.floor(n / 1_000)) + ' Thousand '
    n %= 1_000
  }
  if (n >= 100) {
    result += ones[Math.floor(n / 100)] + ' Hundred '
    n %= 100
  }
  if (n >= 20) {
    result += tens[Math.floor(n / 10)] + (n % 10 !== 0 ? ' ' + ones[n % 10] : '')
  } else {
    result += ones[n]
  }
  return result.trim()
}
