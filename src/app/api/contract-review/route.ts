import { NextRequest, NextResponse } from 'next/server'
import Anthropic from '@anthropic-ai/sdk'
import mammoth from 'mammoth'
import { extractText as extractPdfText } from 'unpdf'
import { createServiceClient, createClient } from '@/lib/supabase/server'

const anthropic = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY })

const LIMIT_ANON     = 1   // 비회원: 1회/일
const LIMIT_LOGGEDIN = 3   // 회원:   3회/일

async function hashIp(ip: string): Promise<string> {
  const data = new TextEncoder().encode(ip + (process.env.ADMIN_SECRET ?? 'phlaw'))
  const hash = await crypto.subtle.digest('SHA-256', data)
  return Array.from(new Uint8Array(hash)).slice(0, 8).map(b => b.toString(16).padStart(2, '0')).join('')
}

const MAX_CHARS  = 15_000   // ~4k tokens — keep cost low
const MAX_BYTES  = 5 * 1024 * 1024   // 5 MB

export interface RiskItem {
  severity:       'high' | 'medium' | 'low'
  clause:         string   // short excerpt from the contract
  issue:          string   // what the problem is
  recommendation: string   // what to change / negotiate
}

export interface ReviewResult {
  summary:    string
  riskItems:  RiskItem[]
  overallRisk: 'high' | 'medium' | 'low'
  charCount:  number
  remaining?:  number
  limit?:      number
  isLoggedIn?: boolean
}

// ─── Text extraction ──────────────────────────────────────────────────────────

async function extractText(buffer: Buffer, mimeType: string, filename: string): Promise<string> {
  const ext = filename.split('.').pop()?.toLowerCase() ?? ''

  if (mimeType === 'application/pdf' || ext === 'pdf') {
    const { text } = await extractPdfText(new Uint8Array(buffer), { mergePages: true })
    return text ?? ''
  }

  if (
    mimeType === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' ||
    ext === 'docx'
  ) {
    const result = await mammoth.extractRawText({ buffer })
    return result.value
  }

  // Plain text / TXT
  return buffer.toString('utf-8')
}

// ─── Claude analysis ─────────────────────────────────────────────────────────

async function analyzeContract(text: string): Promise<ReviewResult> {
  const truncated = text.slice(0, MAX_CHARS)

  const prompt = `You are a Philippine contract law expert. Review the following contract text and identify risky, unfair, or problematic clauses under Philippine law (Civil Code, Labor Code, Consumer Act RA 7394, etc.).

CONTRACT TEXT:
"""
${truncated}
"""

Respond with ONLY a valid JSON object in this exact format (no markdown, no explanation outside JSON):
{
  "summary": "2-3 sentence overall assessment of this contract",
  "overallRisk": "high" | "medium" | "low",
  "riskItems": [
    {
      "severity": "high" | "medium" | "low",
      "clause": "exact short quote from the contract (max 150 chars)",
      "issue": "what is problematic about this clause under Philippine law",
      "recommendation": "what the reviewing party should negotiate or change"
    }
  ]
}

Rules:
- Identify 3 to 10 risk items. Focus on the most important ones.
- severity "high" = clause that could cause significant financial/legal harm
- severity "medium" = clause that is unfair but not immediately dangerous
- severity "low" = clause worth noting but not critical
- Be specific to Philippine law where applicable
- If the text is not a contract, set overallRisk to "low" and riskItems to [] and note it in summary`

  const msg = await anthropic.messages.create({
    model:      'claude-sonnet-4-6',
    max_tokens: 4096,
    messages:   [{ role: 'user', content: prompt }],
  })

  const raw = (msg.content[0] as { type: string; text: string }).text.trim()

  // 1) 마크다운 코드 펜스 제거
  let clean = raw
    .replace(/^```json\s*/i, '')
    .replace(/^```\s*/i, '')
    .replace(/```\s*$/i, '')
    .trim()

  // 2) JSON 블록 앞뒤에 설명 텍스트가 붙은 경우 — 첫 { 부터 마지막 } 까지 추출
  const firstBrace = clean.indexOf('{')
  const lastBrace  = clean.lastIndexOf('}')
  if (firstBrace !== -1 && lastBrace !== -1 && lastBrace > firstBrace) {
    clean = clean.slice(firstBrace, lastBrace + 1)
  }

  // 3) JSON.parse 실패 시 상세 오류 로깅
  let parsed: Omit<ReviewResult, 'charCount'>
  try {
    parsed = JSON.parse(clean) as Omit<ReviewResult, 'charCount'>
  } catch (parseErr) {
    console.error('JSON parse failed. Raw response:\n', raw)
    throw parseErr   // 상위 catch 에서 SyntaxError 로 처리
  }

  // 4) 필수 필드 기본값 보장
  if (!parsed.summary)     parsed.summary     = 'Unable to generate summary.'
  if (!parsed.overallRisk) parsed.overallRisk = 'low'
  if (!Array.isArray(parsed.riskItems)) parsed.riskItems = []

  return { ...parsed, charCount: text.length }
}

// ─── Route handler ────────────────────────────────────────────────────────────

export async function POST(req: NextRequest) {
  try {
    // ── 사용자 확인 + 일일 제한 체크 ──
    const supabaseAuth = await createClient()
    const { data: { user } } = await supabaseAuth.auth.getUser()

    const rawIp  = req.headers.get('x-forwarded-for')?.split(',')[0]?.trim()
                ?? req.headers.get('x-real-ip')
                ?? '0.0.0.0'
    const ipHash = await hashIp(rawIp)
    const limit  = user ? LIMIT_LOGGEDIN : LIMIT_ANON

    const todayStart = new Date()
    todayStart.setHours(0, 0, 0, 0)

    const service = createServiceClient()

    const countQuery = user
      ? service.from('contract_review_log').select('*', { count: 'exact', head: true }).eq('user_id', user.id).gte('created_at', todayStart.toISOString())
      : service.from('contract_review_log').select('*', { count: 'exact', head: true }).eq('ip_hash', ipHash).gte('created_at', todayStart.toISOString())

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

    const formData = await req.formData()
    const file = formData.get('file') as File | null

    if (!file) {
      return NextResponse.json({ error: 'No file uploaded.' }, { status: 400 })
    }

    const allowedTypes = [
      'application/pdf',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      'text/plain',
    ]
    const ext = file.name.split('.').pop()?.toLowerCase() ?? ''
    const allowedExts = ['pdf', 'docx', 'txt']

    if (!allowedTypes.includes(file.type) && !allowedExts.includes(ext)) {
      return NextResponse.json({ error: 'Unsupported file type. Please upload PDF, DOCX, or TXT.' }, { status: 400 })
    }

    if (file.size > MAX_BYTES) {
      return NextResponse.json({ error: 'File too large. Maximum size is 5 MB.' }, { status: 400 })
    }

    let buffer: Buffer
    let text: string
    try {
      buffer = Buffer.from(await file.arrayBuffer())
      text   = await extractText(buffer, file.type, file.name)
    } catch (extractErr) {
      console.error('[contract-review] text extraction failed:', extractErr)
      return NextResponse.json({ error: 'Failed to read the file. It may be corrupted or password-protected.' }, { status: 422 })
    }

    if (!text.trim() || text.trim().length < 50) {
      return NextResponse.json({ error: 'Could not extract text from the file. The document may be a scanned image.' }, { status: 422 })
    }

    let result: ReviewResult
    try {
      result = await analyzeContract(text)
    } catch (aiErr) {
      console.error('[contract-review] AI analysis failed:', aiErr)
      if (aiErr instanceof SyntaxError) {
        return NextResponse.json({ error: 'AI response parsing failed. Please try again.' }, { status: 500 })
      }
      return NextResponse.json({ error: 'AI analysis failed. Please try again.' }, { status: 500 })
    }

    // 사용 기록 저장 (await — 실패 시 로그만 남기고 결과는 반환)
    const { error: logErr } = await service.from('contract_review_log').insert({
      user_id: user?.id ?? null,
      ip_hash: user ? null : ipHash,
    })
    if (logErr) console.error('[contract-review] log insert failed:', logErr)

    // 로그인 유저 히스토리 저장
    let savedId: string | null = null
    if (user) {
      const { data: saved, error: histErr } = await service
        .from('contract_review_history')
        .insert({
          user_id:  user.id,
          filename: file.name,
          result,
        })
        .select('id')
        .single()
      if (histErr) console.error('[contract-review] history save failed:', histErr)
      else savedId = saved?.id ?? null
    }

    const remaining = limit - usedCount - 1

    return NextResponse.json({ ...result, remaining, limit, isLoggedIn: !!user, savedId })

  } catch (err) {
    console.error('[contract-review] unexpected error:', err)
    return NextResponse.json({ error: 'Analysis failed. Please try again.' }, { status: 500 })
  }
}
