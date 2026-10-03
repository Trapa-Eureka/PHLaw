import { NextRequest, NextResponse } from 'next/server'
import Anthropic from '@anthropic-ai/sdk'
import mammoth from 'mammoth'
import { extractText as extractPdfText } from 'unpdf'
import { createServiceClient, createClient } from '@/lib/supabase/server'
import { getClientIp, hashIp } from '@/lib/rateLimit'
import { prepareExternalAiText } from '@/lib/externalAi'

const anthropic = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY })

const LIMIT_ANON     = 3   // 비회원: 3회/일
const LIMIT_LOGGEDIN = 5   // 회원:   5회/일

const MAX_CHARS  = 15_000   // ~4k tokens — keep cost low
const MAX_BYTES  = 10 * 1024 * 1024   // 10 MB (이미지 지원으로 확대)

// ZIP 폭탄 방어: 압축 해제 후 총 크기 및 파일 수 상한
const ZIP_MAX_UNCOMPRESSED = 50 * 1024 * 1024   // 50 MB
const ZIP_MAX_FILES        = 200

/**
 * ZIP 계열 파일(ODT, PPTX, EPUB, HWPX, Pages) 로드 전 안전 검사.
 * JSZip의 중앙 디렉토리(Central Directory)를 읽어 압축 해제 크기를 확인.
 * 실제 압축 해제(decompression)는 이 함수에서 발생하지 않으므로 ZIP 폭탄 안전.
 */
async function safeLoadZip(buffer: Buffer): Promise<import('jszip')> {
  const JSZip = (await import('jszip')).default
  const zip = await JSZip.loadAsync(buffer)

  const files = Object.values(zip.files).filter(f => !f.dir)
  if (files.length > ZIP_MAX_FILES) {
    throw new Error(`Archive contains too many files (${files.length}). Maximum allowed: ${ZIP_MAX_FILES}.`)
  }

  let totalUncompressed = 0
  for (const file of files) {
    // JSZip이 중앙 디렉토리에서 읽은 미압축 크기 (실제 압축 해제 전)
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const uncompressedSize: number = (file as any)._data?.uncompressedSize ?? 0
    totalUncompressed += uncompressedSize
    if (totalUncompressed > ZIP_MAX_UNCOMPRESSED) {
      throw new Error(`Archive uncompressed content exceeds ${ZIP_MAX_UNCOMPRESSED / 1024 / 1024}MB limit. Possible ZIP bomb detected.`)
    }
  }

  return zip
}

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
  charCount:  number       // -1 = image analysis (OCR)
  extractedText?: string   // returned to client for enrich/quiz calls
  remaining?:  number
  limit?:      number
  isLoggedIn?: boolean
}

// ─── Supported file types ─────────────────────────────────────────────────────

const ACCEPTED_EXTS = new Set([
  // Documents
  'pdf', 'docx', 'doc', 'rtf', 'odt', 'txt', 'md', 'html', 'htm',
  // Data / markup
  'xml', 'csv', 'svg',
  // Images (Claude Vision OCR)
  'jpg', 'jpeg', 'png', 'gif', 'webp', 'tif', 'tiff', 'bmp', 'heic', 'heif',
  // Spreadsheets
  'xlsx', 'xls',
  // Presentations
  'pptx', 'ppt',
  // Others
  'epub', 'hwp', 'hwpx', 'pages',
])

const ACCEPTED_MIMES = new Set([
  'application/pdf',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/msword',
  'application/rtf', 'text/rtf', 'text/richtext',
  'application/vnd.oasis.opendocument.text',
  'text/plain', 'text/markdown', 'text/html', 'text/xml', 'text/csv',
  'application/xml',
  'image/jpeg', 'image/png', 'image/gif', 'image/webp',
  'image/tiff', 'image/bmp', 'image/heic', 'image/heif', 'image/svg+xml',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  'application/vnd.ms-excel',
  'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  'application/vnd.ms-powerpoint',
  'application/epub+zip',
  'application/x-hwp', 'application/haansofthwp',
  'application/vnd.apple.pages',
  'application/octet-stream', // 일부 브라우저에서 알 수 없는 확장자에 사용
])

// Claude Vision 지원 미디어 타입
const CLAUDE_VISION_MEDIA: Record<string, 'image/jpeg' | 'image/png' | 'image/gif' | 'image/webp'> = {
  jpg: 'image/jpeg', jpeg: 'image/jpeg',
  png: 'image/png',
  gif: 'image/gif',
  webp: 'image/webp',
}

const IMAGE_EXTS = new Set(['jpg', 'jpeg', 'png', 'gif', 'webp', 'tif', 'tiff', 'bmp', 'heic', 'heif'])

// ─── RTF → plain text ────────────────────────────────────────────────────────

function stripRtf(rtf: string): string {
  let depth = 0
  let result = ''
  let i = 0

  while (i < rtf.length) {
    const ch = rtf[i]

    if (ch === '{') { depth++; i++; continue }
    if (ch === '}') { depth--; i++; continue }

    // Skip groups deeper than 1 that are metadata (fonttbl, colortbl, stylesheet, etc.)
    if (ch === '\\') {
      // Control word
      let word = '\\'
      i++
      while (i < rtf.length && /[a-zA-Z]/.test(rtf[i])) { word += rtf[i]; i++ }
      // Numeric parameter
      let param = ''
      while (i < rtf.length && /[-0-9]/.test(rtf[i])) { param += rtf[i]; i++ }
      // Space delimiter
      if (i < rtf.length && rtf[i] === ' ') i++

      // Convert known control words to text
      if (word === '\\par' || word === '\\line') result += '\n'
      else if (word === '\\tab') result += '\t'
      else if (word === "\\'" && i + 1 < rtf.length) {
        const hex = rtf.substring(i, i + 2)
        result += String.fromCharCode(parseInt(hex, 16))
        i += 2
      }
      continue
    }

    // Plain text character
    if (depth <= 1) result += ch
    i++
  }

  return result.replace(/\r\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim()
}

// ─── HTML tag stripping ──────────────────────────────────────────────────────

function stripHtmlTags(html: string): string {
  return html
    .replace(/<script[\s\S]*?<\/script>/gi, '')
    .replace(/<style[\s\S]*?<\/style>/gi, '')
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/?(p|div|h[1-6]|li|tr|blockquote|section|article)[^>]*>/gi, '\n')
    .replace(/<[^>]*>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/\s+/g, ' ')
    .replace(/\n\s*\n/g, '\n')
    .trim()
}

// ─── ExcelJS 셀 값 → 문자열 변환 ────────────────────────────────────────────

function excelCellToString(v: unknown): string {
  if (v == null) return ''
  if (typeof v !== 'object') return String(v)
  // RichText: { richText: [{text: string}] }
  if ('richText' in (v as object)) {
    return ((v as { richText: { text: string }[] }).richText ?? []).map(r => r.text).join('')
  }
  // Hyperlink: { text: string, hyperlink: string }
  if ('text' in (v as object)) return String((v as { text: unknown }).text)
  // Formula result: { formula: string, result: unknown }
  if ('result' in (v as object)) return String((v as { result: unknown }).result)
  return String(v)
}

// ─── Text extraction (documents) ─────────────────────────────────────────────

async function extractText(buffer: Buffer, mimeType: string, filename: string): Promise<string> {
  const ext = filename.split('.').pop()?.toLowerCase() ?? ''

  // ── PDF ──
  if (mimeType === 'application/pdf' || ext === 'pdf') {
    const { text } = await extractPdfText(new Uint8Array(buffer), { mergePages: true })
    return text ?? ''
  }

  // ── DOCX ──
  if (
    mimeType === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' ||
    ext === 'docx'
  ) {
    const result = await mammoth.extractRawText({ buffer })
    return result.value
  }

  // ── DOC (legacy Word) ──
  if (mimeType === 'application/msword' || ext === 'doc') {
    const WordExtractor = (await import('word-extractor')).default
    const extractor = new WordExtractor()
    const doc = await extractor.extract(buffer)
    return doc.getBody()
  }

  // ── RTF ──
  if (mimeType === 'application/rtf' || mimeType === 'text/rtf' || mimeType === 'text/richtext' || ext === 'rtf') {
    return stripRtf(buffer.toString('utf-8'))
  }

  // ── ODT (OpenDocument — ZIP-based) ──
  if (mimeType === 'application/vnd.oasis.opendocument.text' || ext === 'odt') {
    const zip = await safeLoadZip(buffer)
    const contentXml = await zip.file('content.xml')?.async('string')
    if (!contentXml) return ''
    return stripHtmlTags(contentXml)
  }

  // ── HTML / HTM ──
  if (mimeType === 'text/html' || ext === 'html' || ext === 'htm') {
    return stripHtmlTags(buffer.toString('utf-8'))
  }

  // ── Markdown ──
  if (mimeType === 'text/markdown' || ext === 'md') {
    return buffer.toString('utf-8')
  }

  // ── XML ──
  if (mimeType === 'application/xml' || mimeType === 'text/xml' || ext === 'xml') {
    return stripHtmlTags(buffer.toString('utf-8'))
  }

  // ── CSV ──
  if (mimeType === 'text/csv' || ext === 'csv') {
    return buffer.toString('utf-8')
  }

  // ── SVG (XML-based vector) ──
  if (mimeType === 'image/svg+xml' || ext === 'svg') {
    return stripHtmlTags(buffer.toString('utf-8'))
  }

  // ── XLSX / XLS — H3: xlsx(CVE-2023-30533) → exceljs 교체 ──
  if (
    mimeType === 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' ||
    mimeType === 'application/vnd.ms-excel' ||
    ext === 'xlsx' || ext === 'xls'
  ) {
    const ExcelJS = (await import('exceljs')).default
    const wb = new ExcelJS.Workbook()
    // exceljs는 xls(legacy binary)를 직접 지원하지 않으므로 xlsx 파서로 시도
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    await wb.xlsx.load(buffer as any)
    const rows: string[] = []
    wb.eachSheet(ws => {
      ws.eachRow(row => {
        // row.values[0]은 항상 undefined (1-based) → slice(1)
        const cells = (row.values as unknown[]).slice(1)
        rows.push(cells.map(v => excelCellToString(v)).join(','))
      })
    })
    return rows.join('\n')
  }

  // ── PPTX (ZIP-based) ──
  if (
    mimeType === 'application/vnd.openxmlformats-officedocument.presentationml.presentation' ||
    ext === 'pptx'
  ) {
    const zip = await safeLoadZip(buffer)
    const texts: string[] = []
    const slideFiles = Object.keys(zip.files)
      .filter(p => /^ppt\/slides\/slide\d+\.xml$/.test(p))
      .sort((a, b) => {
        const na = parseInt(a.match(/slide(\d+)/)?.[1] ?? '0')
        const nb = parseInt(b.match(/slide(\d+)/)?.[1] ?? '0')
        return na - nb
      })
    for (const path of slideFiles) {
      const xml = await zip.files[path].async('string')
      const text = stripHtmlTags(xml)
      if (text) texts.push(text)
    }
    return texts.join('\n\n')
  }

  // ── PPT (legacy binary — best-effort text extraction) ──
  if (mimeType === 'application/vnd.ms-powerpoint' || ext === 'ppt') {
    // Extract readable Unicode (UTF-16LE) text runs from binary
    const texts: string[] = []
    // Try UTF-16LE extraction (PowerPoint stores text as UTF-16LE)
    for (let i = 0; i < buffer.length - 1; i += 2) {
      let run = ''
      let j = i
      while (j < buffer.length - 1) {
        const code = buffer.readUInt16LE(j)
        if (code >= 0x20 && code < 0xFFFE) {
          run += String.fromCharCode(code)
          j += 2
        } else {
          break
        }
      }
      if (run.length >= 8) {
        texts.push(run)
        i = j // skip past this run
      }
    }
    // Also try ASCII extraction
    const ascii = buffer.toString('latin1')
    const asciiMatches = ascii.match(/[\x20-\x7E]{15,}/g) ?? []
    // Combine and deduplicate
    const combined = [...texts, ...asciiMatches]
    return combined.join(' ').replace(/\s+/g, ' ').trim()
  }

  // ── EPUB (ZIP-based eBook) ──
  if (mimeType === 'application/epub+zip' || ext === 'epub') {
    const zip = await safeLoadZip(buffer)
    const texts: string[] = []
    const htmlFiles = Object.keys(zip.files)
      .filter(p => /\.(xhtml|html|htm)$/i.test(p))
      .sort()
    for (const path of htmlFiles) {
      const html = await zip.files[path].async('string')
      const text = stripHtmlTags(html)
      if (text.length > 20) texts.push(text)
    }
    return texts.join('\n\n')
  }

  // ── HWPX (Korean WP — ZIP/XML-based) ──
  if (ext === 'hwpx') {
    const zip = await safeLoadZip(buffer)
    const texts: string[] = []
    const sectionFiles = Object.keys(zip.files)
      .filter(p => /Contents\/section\d*\.xml$/i.test(p) || p.includes('section') && p.endsWith('.xml'))
      .sort()
    for (const path of sectionFiles) {
      const xml = await zip.files[path].async('string')
      const text = stripHtmlTags(xml)
      if (text.length > 5) texts.push(text)
    }
    return texts.join('\n\n')
  }

  // ── HWP (Korean WP — binary OLE2, best-effort) ──
  if (ext === 'hwp') {
    // HWP uses compressed OLE2 compound format.
    // Best-effort: extract Korean/English text strings from the binary.
    const raw = buffer.toString('utf-8', 0, Math.min(buffer.length, 2 * 1024 * 1024))
    const matches = raw.match(/[가-힯a-zA-Z0-9\s,.!?();:'"()\-]{8,}/g) ?? []
    if (matches.length > 0) return matches.join(' ')
    // Fallback: try UTF-16LE
    const texts: string[] = []
    for (let i = 0; i < buffer.length - 1; i += 2) {
      let run = ''
      let j = i
      while (j < buffer.length - 1) {
        const code = buffer.readUInt16LE(j)
        if ((code >= 0x20 && code < 0x7F) || (code >= 0xAC00 && code <= 0xD7AF)) {
          run += String.fromCharCode(code)
          j += 2
        } else break
      }
      if (run.length >= 5) { texts.push(run); i = j }
    }
    return texts.join(' ').replace(/\s+/g, ' ').trim()
  }

  // ── Apple Pages (ZIP-based, best-effort) ──
  if (ext === 'pages') {
    try {
      const zip = await safeLoadZip(buffer)
      const texts: string[] = []
      // Modern .pages: look for Index/Document.iwa (protobuf) — hard to parse
      // Try preview.pdf if available
      const previewPdf = zip.file('QuickLook/Preview.pdf')
      if (previewPdf) {
        const pdfBuf = await previewPdf.async('nodebuffer')
        const { text } = await extractPdfText(new Uint8Array(pdfBuf), { mergePages: true })
        if (text && text.length > 20) return text
      }
      // Fallback: try any XML files
      for (const [path, file] of Object.entries(zip.files)) {
        if (file.dir) continue
        if (path.endsWith('.xml') || path.endsWith('.html')) {
          try {
            const content = await file.async('string')
            const text = stripHtmlTags(content)
            if (text.length > 20) texts.push(text)
          } catch { /* skip binary */ }
        }
      }
      return texts.join('\n\n')
    } catch {
      return ''
    }
  }

  // ── Fallback: plain text ──
  return buffer.toString('utf-8')
}

// ─── Image → Claude Vision (OCR + analysis in one call) ─────────────────────

async function convertImageForVision(buffer: Buffer, ext: string): Promise<{ data: string; mediaType: 'image/jpeg' | 'image/png' | 'image/gif' | 'image/webp' }> {
  // Claude Vision natively supports: JPEG, PNG, GIF, WebP
  const nativeType = CLAUDE_VISION_MEDIA[ext]
  if (nativeType) {
    return { data: buffer.toString('base64'), mediaType: nativeType }
  }

  // TIFF, BMP, HEIC → convert to PNG via sharp (if available)
  try {
    const sharp = (await import('sharp')).default
    const pngBuffer = await sharp(buffer).png().toBuffer()
    return { data: pngBuffer.toString('base64'), mediaType: 'image/png' }
  } catch {
    throw new Error(
      `Cannot process .${ext.toUpperCase()} images directly. Please convert to JPEG, PNG, or WebP and upload again.`
    )
  }
}

async function analyzeContractImage(buffer: Buffer, ext: string): Promise<ReviewResult> {
  const { data, mediaType } = await convertImageForVision(buffer, ext)

  const prompt = `You are a Philippine contract law expert. The image above contains a contract or legal document.

STEP 1: Extract ALL readable text from the image (OCR).
STEP 2: Analyze the extracted text for risky, unfair, or problematic clauses under Philippine law (Civil Code, Labor Code, Consumer Act RA 7394, etc.).

Report your analysis by calling the ${REVIEW_TOOL_NAME} tool.

Rules:
- Identify 3 to 10 risk items. Focus on the most important ones.
- severity "high" = clause that could cause significant financial/legal harm
- severity "medium" = clause that is unfair but not immediately dangerous
- severity "low" = clause worth noting but not critical
- Be specific to Philippine law where applicable
- Put only the necessary readable text in extractedText (up to 8000 chars). Do not reproduce personal names, addresses, phone numbers, email addresses, account numbers, passport/license/TIN numbers, signatures, or other unnecessary identifiers.
- If the image is unreadable or not a contract, set overallRisk to "low", riskItems to [], extractedText to "", and explain in summary.`

  const msg = await anthropic.messages.create({
    model:       'claude-sonnet-4-6',
    max_tokens:  6000,   // extractedText(~8000 chars) 포함으로 증가
    tools:       [IMAGE_REVIEW_TOOL],
    tool_choice: { type: 'tool', name: REVIEW_TOOL_NAME },
    messages:    [{
      role: 'user',
      content: [
        {
          type: 'image',
          source: { type: 'base64', media_type: mediaType, data },
        },
        { type: 'text', text: prompt },
      ],
    }],
  })

  const parsed = extractReview(msg)
  return { ...parsed, charCount: -1 }  // -1 = image OCR analysis
}

// ─── Structured output via tool use ──────────────────────────────────────────
// 모델이 자유 텍스트로 JSON을 생성하지 않고 tool 입력(파싱된 객체)으로 반환하게 하여,
// extractedText 안의 미이스케이프 따옴표(예: ("Agreement"))로 JSON이 깨지던 문제를
// 원천 차단한다. SDK가 tool 입력을 파싱해 주므로 JSON.parse 단계 자체가 사라진다.
const REVIEW_TOOL_NAME = 'submit_contract_review'

const RISK_ITEMS_SCHEMA = {
  type: 'array',
  items: {
    type: 'object',
    properties: {
      severity:       { type: 'string', enum: ['high', 'medium', 'low'] },
      clause:         { type: 'string', description: 'Exact short quote from the contract (max ~150 chars)' },
      issue:          { type: 'string', description: 'What is problematic about this clause under Philippine law' },
      recommendation: { type: 'string', description: 'What the reviewing party should negotiate or change' },
    },
    required: ['severity', 'clause', 'issue', 'recommendation'],
  },
}

function buildReviewTool(withExtractedText: boolean): Anthropic.Tool {
  const properties: Record<string, unknown> = {
    summary:     { type: 'string', description: '2-3 sentence overall assessment of this contract' },
    overallRisk: { type: 'string', enum: ['high', 'medium', 'low'] },
    riskItems:   RISK_ITEMS_SCHEMA,
  }
  if (withExtractedText) {
    properties.extractedText = { type: 'string', description: "Full text OCR'd from the image (up to 8000 chars)" }
  }
  return {
    name: REVIEW_TOOL_NAME,
    description: 'Submit the structured contract risk review.',
    input_schema: { type: 'object', properties, required: ['summary', 'overallRisk', 'riskItems'] },
  }
}

const TEXT_REVIEW_TOOL  = buildReviewTool(false)
const IMAGE_REVIEW_TOOL = buildReviewTool(true)

const RISK_LEVELS = ['high', 'medium', 'low'] as const
type RiskLevel = typeof RISK_LEVELS[number]

// 강제된 tool_choice 응답에서 tool 입력을 꺼내 안전한 기본값과 함께 정규화한다.
function extractReview(msg: Anthropic.Message): Omit<ReviewResult, 'charCount'> {
  const block = msg.content.find(
    (b): b is Anthropic.ToolUseBlock => b.type === 'tool_use' && b.name === REVIEW_TOOL_NAME,
  )
  if (!block) throw new Error('AI response did not include a contract review tool call')

  const input = block.input as {
    summary?: unknown; overallRisk?: unknown; riskItems?: unknown; extractedText?: unknown
  }
  return {
    summary:       typeof input.summary === 'string' && input.summary ? input.summary : 'Unable to generate summary.',
    overallRisk:   RISK_LEVELS.includes(input.overallRisk as RiskLevel) ? (input.overallRisk as RiskLevel) : 'low',
    riskItems:     Array.isArray(input.riskItems) ? (input.riskItems as RiskItem[]) : [],
    extractedText: typeof input.extractedText === 'string' ? input.extractedText : undefined,
  }
}

// ─── Claude text analysis ────────────────────────────────────────────────────

async function analyzeContract(text: string): Promise<ReviewResult> {
  const truncated = prepareExternalAiText(text, MAX_CHARS)

  const prompt = `You are a Philippine contract law expert. Review the following contract text and identify risky, unfair, or problematic clauses under Philippine law (Civil Code, Labor Code, Consumer Act RA 7394, etc.).

CONTRACT TEXT:
"""
${truncated}
"""

Report your analysis by calling the ${REVIEW_TOOL_NAME} tool.

Rules:
- Identify 3 to 10 risk items. Focus on the most important ones.
- severity "high" = clause that could cause significant financial/legal harm
- severity "medium" = clause that is unfair but not immediately dangerous
- severity "low" = clause worth noting but not critical
- Be specific to Philippine law where applicable
- If the text is not a contract, set overallRisk to "low" and riskItems to [] and note it in summary.`

  const msg = await anthropic.messages.create({
    model:       'claude-sonnet-4-6',
    max_tokens:  4096,
    tools:       [TEXT_REVIEW_TOOL],
    tool_choice: { type: 'tool', name: REVIEW_TOOL_NAME },
    messages:    [{ role: 'user', content: prompt }],
  })

  const parsed = extractReview(msg)
  return { ...parsed, charCount: text.length }
}

// ─── Route handler ────────────────────────────────────────────────────────────

export async function POST(req: NextRequest) {
  try {
    // ── 사용자 확인 + 일일 제한 체크 ──
    const supabaseAuth = await createClient()
    const { data: { user } } = await supabaseAuth.auth.getUser()

    const rawIp  = getClientIp(req)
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

    const ext = file.name.split('.').pop()?.toLowerCase() ?? ''

    if (!ACCEPTED_MIMES.has(file.type) && !ACCEPTED_EXTS.has(ext)) {
      return NextResponse.json({
        error: `Unsupported file type (.${ext}). Supported: PDF, DOCX, DOC, RTF, ODT, TXT, MD, HTML, images (JPG/PNG/GIF/WebP/TIFF/BMP/HEIC), XLSX, XLS, PPTX, PPT, EPUB, CSV, XML, SVG, HWP, HWPX, Pages.`,
      }, { status: 400 })
    }

    if (file.size > MAX_BYTES) {
      return NextResponse.json({ error: 'File too large. Maximum size is 10 MB.' }, { status: 400 })
    }

    const buffer = Buffer.from(await file.arrayBuffer())
    let result: ReviewResult
    // docText: 텍스트 문서에서 추출한 원문 (이미지는 빈 문자열)
    // else 블록 스코프를 벗어나도 안전하게 전달하기 위해 여기서 선언
    let docText = ''

    // ── Image files → Claude Vision OCR + analysis ──
    if (IMAGE_EXTS.has(ext)) {
      try {
        result  = await analyzeContractImage(buffer, ext)
        // OCR로 추출한 텍스트를 enrich/quiz에 전달 (이미지도 enrichment 지원)
        docText = prepareExternalAiText(result.extractedText, MAX_CHARS)
      } catch (imgErr) {
        console.error('[contract-review] image analysis failed:', imgErr)
        const msg = imgErr instanceof Error ? imgErr.message : 'Image analysis failed.'
        return NextResponse.json({ error: msg }, { status: 422 })
      }
    } else {
      // ── Document files → text extraction + analysis ──
      let text: string
      try {
        text = await extractText(buffer, file.type, file.name)
      } catch (extractErr) {
        console.error('[contract-review] text extraction failed:', extractErr)
        return NextResponse.json({ error: 'Failed to read the file. It may be corrupted or password-protected.' }, { status: 422 })
      }

      if (!text.trim() || text.trim().length < 50) {
        return NextResponse.json({
          error: 'Could not extract enough text from the file. The document may be empty, a scanned image (try uploading as JPG/PNG), or in an unsupported encoding.',
        }, { status: 422 })
      }

      try {
        result  = await analyzeContract(text)
        docText = prepareExternalAiText(text, MAX_CHARS)   // enrich/quiz에 전달할 마스킹된 텍스트
      } catch (aiErr) {
        console.error('[contract-review] AI analysis failed:', aiErr)
        if (aiErr instanceof SyntaxError) {
          return NextResponse.json({ error: 'AI response parsing failed. Please try again.' }, { status: 500 })
        }
        return NextResponse.json({ error: 'AI analysis failed. Please try again.' }, { status: 500 })
      }
    }

    // 사용 기록 저장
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
          // 파일명에 포함될 수 있는 이름·사건번호 등 개인정보를 저장하지 않는다.
          filename: `document.${ext || 'file'}`,
          // OCR 원문과 계약서의 불필요한 개인정보는 계정 히스토리에 보관하지 않는다.
          result: (() => {
            const historyResult = { ...result }
            delete historyResult.extractedText
            return historyResult
          })(),
        })
        .select('id')
        .single()
      if (histErr) console.error('[contract-review] history save failed:', histErr)
      else savedId = saved?.id ?? null
    }

    const remaining    = limit - usedCount - 1
    const extractedText = docText || undefined   // 외부 전송·후속 기능용 마스킹 텍스트

    return NextResponse.json({ ...result, remaining, limit, isLoggedIn: !!user, savedId, extractedText })

  } catch (err) {
    console.error('[contract-review] unexpected error:', err)
    return NextResponse.json({ error: 'Analysis failed. Please try again.' }, { status: 500 })
  }
}
