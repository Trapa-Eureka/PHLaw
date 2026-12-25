import { createServiceClient } from '@/lib/supabase/server'

export const CONTRACT_DAILY_LIMIT = { anon: 3, loggedIn: 5 } as const

// 분석 1건당 enrich/quiz 를 각각 호출할 수 있는 횟수 (1회 + 실패 시 재시도 1회)
const FOLLOW_UP_PER_ANALYSIS = 2

type Owner = { userId: string | null; ipHash: string }

async function countRows(table: string, owner: Owner, since: string, endpoint?: string): Promise<number> {
  const base = createServiceClient().from(table).select('*', { count: 'exact', head: true })
  const owned = owner.userId ? base.eq('user_id', owner.userId) : base.eq('ip_hash', owner.ipHash)
  const { count, error } = await (endpoint ? owned.eq('endpoint', endpoint) : owned).gte('created_at', since)
  if (error || count === null) throw new Error(`[usage] ${table} count failed: ${error?.message}`)
  return count
}

/**
 * AI 호출 전에 사용 기록을 먼저 남긴다. 기록한 뒤에 다시 세므로 병렬 요청도 한도를 넘지 못한다.
 * 대신 마지막 자리를 동시에 다투면 모두 거절되고 기록이 남을 수 있다(비용 쪽으로 안전해서 감수).
 * 조회나 기록이 실패하면 throw — 셀 수 없으면 AI 를 부르지 않는다.
 */
async function reserve(table: string, owner: Owner, since: string, limit: number, endpoint?: string) {
  // 이미 한도를 넘었으면 기록을 더 쌓지 않는다.
  if (await countRows(table, owner, since, endpoint) >= limit) return false

  const { error } = await createServiceClient().from(table).insert({
    ...(endpoint ? { endpoint } : {}),
    user_id: owner.userId,
    ip_hash: owner.userId ? null : owner.ipHash,
  })
  if (error) throw new Error(`[usage] ${table} insert failed: ${error.message}`)

  return await countRows(table, owner, since, endpoint) <= limit
}

function todayStart(): string {
  const date = new Date()
  date.setHours(0, 0, 0, 0)
  return date.toISOString()
}

const last24h = () => new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString()

const dailyLimit = (owner: Owner) => owner.userId ? CONTRACT_DAILY_LIMIT.loggedIn : CONTRACT_DAILY_LIMIT.anon

export const countAnalysesToday = (owner: Owner) => countRows('contract_review_log', owner, todayStart())

export const reserveAnalysis = (owner: Owner) =>
  reserve('contract_review_log', owner, todayStart(), dailyLimit(owner))

export const countRecentAnalyses = (owner: Owner) => countRows('contract_review_log', owner, last24h())

/** enrich/quiz 용. analyses 는 countRecentAnalyses 의 결과. */
export function reserveFollowUp(owner: Owner, endpoint: 'contract_enrich' | 'contract_quiz', analyses: number) {
  // 24시간에는 날짜가 두 번 걸칠 수 있다. 거절된 병렬 요청의 기록으로 한도가 부풀지 않게 상한을 둔다.
  const counted = Math.min(analyses, dailyLimit(owner) * 2)
  return reserve('api_rate_limit', owner, last24h(), counted * FOLLOW_UP_PER_ANALYSIS, endpoint)
}
