import { NextRequest, NextResponse } from 'next/server'
import Anthropic from '@anthropic-ai/sdk'
import { createServiceClient, createClient } from '@/lib/supabase/server'
import { embedQuery } from '@/lib/embed'
import { getClientIp, hashIp } from '@/lib/rateLimit'
import { prepareExternalAiText } from '@/lib/externalAi'

const anthropic = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY })

const LIMIT_ANON     = 2
const LIMIT_LOGGEDIN = 3

export interface ComplianceArea {
  area:    string
  status:  'ok' | 'warning' | 'issue'
  details: string
}

export interface KeyLaw {
  text: string        // Claude가 반환한 원문 (e.g. "RA 11232 — Revised Corporation Code")
  id:   string | null // laws 테이블 UUID, DB에 없으면 null
}

export interface ComplianceResult {
  status:          'compliant' | 'review' | 'risk'
  summary:         string
  areas:           ComplianceArea[]
  recommendations: string[]
  keyLaws:         KeyLaw[]
  remaining?:      number
  limit?:          number
  isLoggedIn?:     boolean
}

// Claude 응답용 내부 타입 (keyLaws는 string[])
interface ClaudeResult {
  status:          'compliant' | 'review' | 'risk'
  summary:         string
  areas:           ComplianceArea[]
  recommendations: string[]
  keyLaws:         string[]
}

// DB 저장 형식 추출 (e.g. "RA 11232 — ...", "PD 442 — ..." → "RA 11232", "PD 442")
// targeted_spider / lawphil_spider 모두 "PREFIX NUMBER" 형식으로 저장
function extractRefKey(text: string): string | null {
  const m = text.match(/\b(R\.?A\.?|P\.?D\.?|E\.?O\.?|C\.?A\.?|B\.?P\.?)\s*(\d{2,5})\b/i)
  if (!m) return null
  const prefix = m[1].replace(/\./g, '').toUpperCase()
  return `${prefix} ${m[2]}`
}

// ─── Structured output via tool use ──────────────────────────────────────────
// 모델이 자유 텍스트 JSON 대신 tool 입력(파싱된 객체)으로 반환하므로 JSON.parse·정규식
// 복구가 불필요하고, 문자열 내 미이스케이프 문자로 응답이 깨지지 않는다.
const COMPLIANCE_TOOL_NAME = 'submit_compliance_assessment'

const COMPLIANCE_TOOL: Anthropic.Tool = {
  name: COMPLIANCE_TOOL_NAME,
  description: 'Submit the Philippine business compliance assessment.',
  input_schema: {
    type: 'object',
    properties: {
      status:  { type: 'string', enum: ['compliant', 'review', 'risk'], description: 'Overall assessment' },
      summary: { type: 'string', description: '2-3 sentence overall assessment' },
      areas: {
        type: 'array',
        items: {
          type: 'object',
          properties: {
            area:    { type: 'string', description: 'Area name (e.g. Foreign Ownership / FINL, Corporate Registration)' },
            status:  { type: 'string', enum: ['ok', 'warning', 'issue'] },
            details: { type: 'string', description: 'Specific requirement or concern under Philippine law' },
          },
          required: ['area', 'status', 'details'],
        },
      },
      recommendations: { type: 'array', items: { type: 'string' }, description: 'Concrete Philippine compliance steps' },
      keyLaws:         { type: 'array', items: { type: 'string' }, description: 'Cited laws, e.g. "RA 11232 — Revised Corporation Code"' },
    },
    required: ['status', 'summary', 'areas', 'recommendations', 'keyLaws'],
  },
}

// ─── Route handler ────────────────────────────────────────────────────────────

export async function POST(req: NextRequest) {
  try {
    // Body size limit: 텍스트 전용 입력 최대 64KB
    const contentLength = parseInt(req.headers.get('content-length') ?? '0', 10)
    if (contentLength > 64 * 1024) {
      return NextResponse.json({ error: 'Request payload too large (max 64KB)' }, { status: 413 })
    }

    // ── Rate limit check ──
    const supabaseAuth = await createClient()
    const { data: { user } } = await supabaseAuth.auth.getUser()

    const rawIp  = getClientIp(req)
    const ipHash = await hashIp(rawIp)
    const limit  = user ? LIMIT_LOGGEDIN : LIMIT_ANON

    const service = createServiceClient()

    const todayStart = new Date()
    todayStart.setHours(0, 0, 0, 0)

    const countQuery = user
      ? service.from('compliance_check_log').select('*', { count: 'exact', head: true }).eq('user_id', user.id).gte('created_at', todayStart.toISOString())
      : service.from('compliance_check_log').select('*', { count: 'exact', head: true }).eq('ip_hash', ipHash).gte('created_at', todayStart.toISOString())

    const { count } = await countQuery
    const usedCount = count ?? 0

    if (usedCount >= limit) {
      return NextResponse.json({
        error:      'daily_limit',
        remaining:  0,
        limit,
        isLoggedIn: !!user,
      }, { status: 429 })
    }

    // ── Parse input ──
    const body = await req.json() as {
      entityType: string
      sector:     string
      ownership:  string
      concern:    string
    }
    const { entityType, sector, ownership, concern } = body

    if (!entityType || !sector || !ownership) {
      return NextResponse.json({ error: 'Missing required fields.' }, { status: 400 })
    }

    // M5: 프롬프트 인젝션 차단 — 사용자 입력 길이 제한 + 개행 제거
    // entityType/sector/ownership: max 100자 / concern: max 500자
    const capInput = (s: string | null | undefined, max: number) =>
      String(s ?? '').slice(0, max).replace(/[\r\n]+/g, ' ').trim()

    const safeEntityType = prepareExternalAiText(capInput(entityType, 100), 100)
    const safeSector     = prepareExternalAiText(capInput(sector, 100), 100)
    const safeOwnership  = prepareExternalAiText(capInput(ownership, 100), 100)
    const safeConcern    = prepareExternalAiText(capInput(concern, 500), 500)

    // ── RAG: relevant Philippine laws ──
    const ragQuery = `${safeEntityType} ${safeSector} Philippines business compliance ${safeOwnership} foreign investment corporate registration`
    let ragContext = ''

    try {
      const emb = await embedQuery(ragQuery)
      if (emb) {
        const embStr = `[${emb.join(',')}]`
        const { data: lawRows } = await service.rpc('match_laws', {
          query_embedding: embStr,
          match_count:     5,
          match_threshold: 0.28,
        }) as { data: { id: string; title: string; similarity: number }[] | null }

        if (lawRows && lawRows.length > 0) {
          const ids = lawRows.slice(0, 4).map(l => l.id)
          const { data: fullLaws } = await service
            .from('laws')
            .select('title, short_title, republic_act_no, raw_text')
            .in('id', ids) as { data: { title: string; short_title: string | null; republic_act_no: string | null; raw_text: string | null }[] | null }

          if (fullLaws) {
            ragContext = fullLaws.map(l => {
              const label = l.republic_act_no ? `RA ${l.republic_act_no} — ${l.short_title ?? l.title}` : (l.short_title ?? l.title)
              const snippet = prepareExternalAiText(l.raw_text, 600)
              return `[LAW: ${label}]\n${snippet}`
            }).join('\n\n')
          }
        }
      }
    } catch (ragErr) {
      console.error('[compliance] RAG failed (continuing without context):', ragErr)
    }

    // ── Claude analysis ──
    const prompt = `You are a Philippine business law expert specializing in corporate compliance, foreign investment regulations, and business registration.

Business Profile:
- Entity Type: ${safeEntityType}
- Business Sector: ${safeSector}
- Ownership Structure: ${safeOwnership}
- Specific Concern: ${safeConcern || 'General compliance check'}

${ragContext ? `RELEVANT PHILIPPINE LAWS:\n${ragContext}\n\n` : ''}Assess compliance for this Philippine business scenario. Apply: Revised Corporation Code (RA 11232), Foreign Investments Act (RA 7042 as amended by RA 8179), current Foreign Investment Negative List (FINL), Anti-Dummy Law, Retail Trade Liberalization Act (RA 11595), Labor Code (PD 442), NIRC/BIR regulations, Local Government Code (RA 7160), and any relevant industry-specific laws.

Report your assessment by calling the ${COMPLIANCE_TOOL_NAME} tool.

Rules:
- "status" at the top level must be exactly one of: compliant, review, or risk (no other values)
- "status" inside each area object must be exactly one of: ok, warning, or issue (no other values)
- 3–6 areas most relevant to this specific scenario
- risk = clear legal barrier (FINL restriction, ownership cap exceeded, prohibited activity)
- review = likely compliant but professional review strongly recommended
- compliant = standard requirements apply, no red flags identified
- If any foreign ownership is involved, ALWAYS assess against the Foreign Investment Negative List (FINL)
- Recommendations must be concrete Philippine compliance steps (registration, permits, capitalization)
- keyLaws: cite actual RA numbers or Presidential Decree numbers`

    const msg = await anthropic.messages.create({
      model:       'claude-sonnet-4-6',
      max_tokens:  4096,
      tools:       [COMPLIANCE_TOOL],
      tool_choice: { type: 'tool', name: COMPLIANCE_TOOL_NAME },
      messages:    [{ role: 'user', content: prompt }],
    })

    // 강제된 tool_choice → tool 입력(파싱된 객체)을 그대로 사용. JSON.parse 불필요.
    const block = msg.content.find(
      (b): b is Anthropic.ToolUseBlock => b.type === 'tool_use' && b.name === COMPLIANCE_TOOL_NAME,
    )
    if (!block) throw new Error('AI response did not include a compliance tool call')

    const claude = block.input as ClaudeResult

    // Defaults
    if (!claude.summary)                       claude.summary         = 'Unable to generate compliance assessment.'
    if (!['compliant','review','risk'].includes(claude.status)) claude.status = 'review'
    if (!Array.isArray(claude.areas))          claude.areas           = []
    if (!Array.isArray(claude.recommendations)) claude.recommendations = []
    if (!Array.isArray(claude.keyLaws))        claude.keyLaws         = []

    // Normalize area statuses — guard against Claude returning unexpected values
    claude.areas = claude.areas.map(a => ({
      ...a,
      status: (['ok','warning','issue'] as const).includes(a.status as 'ok'|'warning'|'issue')
        ? a.status
        : 'warning' as const,
    }))

    // ── keyLaws 링크 enrichment: RA 번호 추출 → laws 테이블 단건 조회 ──
    const rawLaws: string[] = claude.keyLaws
    let keyLaws: KeyLaw[] = rawLaws.map(text => ({ text, id: null }))

    try {
      const refKeys = rawLaws.map(extractRefKey).filter((n): n is string => n !== null)
      if (refKeys.length > 0) {
        const { data: matches } = await service
          .from('laws')
          .select('id, republic_act_no')
          .in('republic_act_no', refKeys) as { data: { id: string; republic_act_no: string }[] | null }

        if (matches && matches.length > 0) {
          const refToId: Record<string, string> = Object.fromEntries(
            matches.map(m => [m.republic_act_no, m.id])
          )
          keyLaws = rawLaws.map(text => ({
            text,
            id: refToId[extractRefKey(text) ?? ''] ?? null,
          }))
        }
      }
    } catch (linkErr) {
      console.error('[compliance] keyLaws link lookup failed (continuing):', linkErr)
    }

    const parsed: Omit<ComplianceResult, 'remaining' | 'limit' | 'isLoggedIn'> = {
      ...claude,
      keyLaws,
    }

    // Log usage
    const { error: logErr } = await service.from('compliance_check_log').insert({
      user_id: user?.id ?? null,
      ip_hash: user ? null : ipHash,
    })
    if (logErr) console.error('[compliance] log insert failed:', logErr)

    // Save full result for logged-in users (history)
    let savedId: string | null = null
    if (user) {
      const { data: saved, error: saveErr } = await service
        .from('compliance_checks')
        .insert({
          user_id:     user.id,
          entity_type: safeEntityType,
          sector:      safeSector,
          ownership:   safeOwnership,
          concern:     safeConcern,
          result:      parsed,
        })
        .select('id')
        .single()
      if (saveErr) console.error('[compliance] history save failed:', saveErr)
      else savedId = saved?.id ?? null
    }

    const remaining = limit - usedCount - 1

    return NextResponse.json({ ...parsed, remaining, limit, isLoggedIn: !!user, savedId })

  } catch (err) {
    console.error('[compliance] unexpected error:', err)
    if (err instanceof SyntaxError) {
      return NextResponse.json({ error: 'AI response parsing failed. Please try again.' }, { status: 500 })
    }
    return NextResponse.json({ error: 'Analysis failed. Please try again.' }, { status: 500 })
  }
}
