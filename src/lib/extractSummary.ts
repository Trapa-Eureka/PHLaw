/**
 * 법령/판례 텍스트에서 핵심 요약 추출 — AI 없이 정규식으로 구현
 * 나중에 Claude 요약으로 교체 가능하도록 함수 인터페이스 유지
 */

/**
 * 법령 텍스트에서 목적/요약 추출
 * 추출 순서: WHEREAS절 → Be it enacted 직후 → 첫 의미 있는 단락
 */
export function extractLawSummary(text: string | null): string | null {
  if (!text || text.trim().length < 50) return null

  // 1. WHEREAS 절 (법령 제정 이유 — 가장 명확한 요약)
  const whereases = text.match(/WHEREAS[^;.!]+[;.!]/gi)
  if (whereases && whereases.length > 0) {
    const summary = whereases
      .slice(0, 2)
      .map(w => w.trim().replace(/\s+/g, ' '))
      .join(' ')
    if (summary.length > 40) return trimToSentence(summary, 500)
  }

  // 2. "It is hereby declared" — 선언적 정책 조항
  const declared = text.match(/it is hereby declared[^.]+\./i)
  if (declared?.[0]) return trimToSentence(declared[0].trim(), 400)

  // 3. "The State" 로 시작하는 선언 조항
  const stateDecl = text.match(/The State (?:recognizes|declares|affirms|promotes)[^.]+\./i)
  if (stateDecl?.[0]) return trimToSentence(stateDecl[0].trim(), 400)

  // 4. Section 1 또는 Section 2 첫 문장 (법령 제목/목적 조항)
  const sec1 = text.match(/Section\s+[12][.\s-]+([A-Z][^.]{40,}\.)/i)
  if (sec1?.[1]) return trimToSentence(sec1[1].trim(), 400)

  // 5. 첫 번째 긴 단락 (100자 이상)
  const lines = text.split('\n').map(l => l.trim()).filter(l => l.length > 100)
  if (lines[0]) return trimToSentence(lines[0], 400)

  return null
}

/**
 * 판례 텍스트에서 판결 요약 추출
 * 추출 순서: WHEREFORE절 → Ruling 섹션 → 결론 문장
 */
export function extractCaseRuling(text: string | null): string | null {
  if (!text || text.trim().length < 50) return null

  // 1. WHEREFORE 절 — 대법원 판결 표준 결론부
  const wherefore = text.match(/WHEREFORE[^.]*(?:\.[^.]*){0,3}\./i)
  if (wherefore?.[0] && wherefore[0].length > 30) {
    return trimToSentence(wherefore[0].trim().replace(/\s+/g, ' '), 500)
  }

  // 2. "IN VIEW OF THE FOREGOING" — 또 다른 결론 형식
  const inView = text.match(/IN VIEW OF THE FOREGOING[^.]*(?:\.[^.]*){0,2}\./i)
  if (inView?.[0]) return trimToSentence(inView[0].trim(), 500)

  // 3. "The petition is" / "The appeal is" — 간결한 결론
  const petition = text.match(/The (?:petition|appeal|case) (?:is|are|was|were)[^.]+\./i)
  if (petition?.[0]) return trimToSentence(petition[0].trim(), 400)

  // 4. "We hold" / "We rule" / "We find"
  const weHold = text.match(/We (?:hold|rule|find|affirm|reverse|modify)[^.]+\./i)
  if (weHold?.[0]) return trimToSentence(weHold[0].trim(), 400)

  return null
}

/**
 * 판례 Facts 섹션 추출 (사건 배경)
 */
export function extractCaseFacts(text: string | null): string | null {
  if (!text) return null

  // "The Facts" 또는 "FACTS" 섹션 이후 첫 단락
  const factsSection = text.match(/(?:THE\s+)?FACTS?\s*\n+([^\n]{80,})/i)
  if (factsSection?.[1]) return trimToSentence(factsSection[1].trim(), 400)

  // "The case stemmed from" / "This case arose from"
  const stemmed = text.match(/(?:This case|The case) (?:stemmed|arose|originat)[^.]+\./i)
  if (stemmed?.[0]) return trimToSentence(stemmed[0].trim(), 400)

  return null
}

function trimToSentence(text: string, maxLen: number): string {
  if (text.length <= maxLen) return text
  const cut = text.slice(0, maxLen)
  const lastPeriod = cut.lastIndexOf('.')
  return lastPeriod > maxLen * 0.6 ? cut.slice(0, lastPeriod + 1) : cut + '…'
}
