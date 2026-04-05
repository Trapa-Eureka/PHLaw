import { NextResponse } from 'next/server'
import Anthropic from '@anthropic-ai/sdk'
import mammoth from 'mammoth'
// eslint-disable-next-line @typescript-eslint/no-require-imports
const pdfParse = require('pdf-parse') as (buf: Buffer) => Promise<{ text: string }>

const anthropic = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY })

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
}

// ─── Text extraction ──────────────────────────────────────────────────────────

async function extractText(buffer: Buffer, mimeType: string, filename: string): Promise<string> {
  const ext = filename.split('.').pop()?.toLowerCase() ?? ''

  if (mimeType === 'application/pdf' || ext === 'pdf') {
    const data = await pdfParse(buffer)
    return data.text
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
    model:      'claude-haiku-4-5-20251001',
    max_tokens: 2048,
    messages:   [{ role: 'user', content: prompt }],
  })

  const raw = (msg.content[0] as { type: string; text: string }).text.trim()

  // Strip markdown code fences if present
  const clean = raw.replace(/^```json\s*/i, '').replace(/^```\s*/i, '').replace(/```\s*$/i, '').trim()

  const parsed = JSON.parse(clean) as Omit<ReviewResult, 'charCount'>
  return { ...parsed, charCount: text.length }
}

// ─── Route handler ────────────────────────────────────────────────────────────

export async function POST(req: Request) {
  try {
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

    const buffer = Buffer.from(await file.arrayBuffer())
    const text   = await extractText(buffer, file.type, file.name)

    if (!text.trim() || text.trim().length < 50) {
      return NextResponse.json({ error: 'Could not extract text from the file. The document may be a scanned image.' }, { status: 422 })
    }

    const result = await analyzeContract(text)
    return NextResponse.json(result)

  } catch (err) {
    console.error('Contract review error:', err)
    if (err instanceof SyntaxError) {
      return NextResponse.json({ error: 'AI response parsing failed. Please try again.' }, { status: 500 })
    }
    return NextResponse.json({ error: 'Analysis failed. Please try again.' }, { status: 500 })
  }
}
