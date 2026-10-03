import { prepareExternalAiText } from '@/lib/externalAi'

/**
 * 서버 사이드 Voyage AI 쿼리 임베딩
 * input_type: "query" — 검색 쿼리용 (문서 저장 시는 "document")
 */

const VOYAGE_API_URL = 'https://api.voyageai.com/v1/embeddings'
const VOYAGE_MODEL   = 'voyage-law-2'

export async function embedQuery(text: string): Promise<number[] | null> {
  const apiKey = process.env.VOYAGE_API_KEY
  if (!apiKey) {
    console.warn('VOYAGE_API_KEY not set — skipping semantic search')
    return null
  }

  try {
    const safeText = prepareExternalAiText(text, 1000)
    if (!safeText) return null

    const res = await fetch(VOYAGE_API_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization:  `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        input:      [safeText],
        model:      VOYAGE_MODEL,
        input_type: 'query',
      }),
      signal: AbortSignal.timeout(8000),
    })

    if (!res.ok) {
      console.error(`Voyage AI error: ${res.status}`)
      return null
    }

    const json = await res.json()
    return json.data?.[0]?.embedding ?? null
  } catch (e) {
    console.error('embedQuery failed:', e)
    return null
  }
}
