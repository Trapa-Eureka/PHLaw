"use client";

import { useRef, useState, useEffect } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  Upload,
  FileText,
  AlertTriangle,
  CheckCircle,
  Info,
  Loader2,
  X,
  RotateCcw,
  ShieldAlert,
  Download,
  LogIn,
} from "lucide-react";
import type { ReviewResult, RiskItem } from "@/app/api/contract-review/route";
import AiFeedback from "@/components/AiFeedback";

// ─── Helpers ─────────────────────────────────────────────────────────────────

const SEVERITY_CONFIG = {
  high: {
    label: "High Risk",
    bg: "bg-red-50",
    border: "border-red-300",
    badge: "bg-red-100 text-red-700",
    icon: AlertTriangle,
    iconColor: "text-red-500",
  },
  medium: {
    label: "Medium Risk",
    bg: "bg-amber-50",
    border: "border-amber-300",
    badge: "bg-amber-100 text-amber-700",
    icon: AlertTriangle,
    iconColor: "text-amber-500",
  },
  low: {
    label: "Low Risk",
    bg: "bg-blue-50",
    border: "border-blue-200",
    badge: "bg-blue-100 text-blue-700",
    icon: Info,
    iconColor: "text-blue-500",
  },
};

const OVERALL_CONFIG = {
  high: { label: "High Risk", bg: "bg-red-600", text: "text-white" },
  medium: { label: "Medium Risk", bg: "bg-amber-500", text: "text-white" },
  low: { label: "Low Risk", bg: "bg-green-600", text: "text-white" },
};

function RiskBadge({ severity }: { severity: RiskItem["severity"] }) {
  const cfg = SEVERITY_CONFIG[severity];
  return (
    <span
      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-semibold ${cfg.badge}`}
    >
      <cfg.icon className="w-3 h-3" />
      {cfg.label}
    </span>
  );
}

function RiskCard({ item, index }: { item: RiskItem; index: number }) {
  const cfg = SEVERITY_CONFIG[item.severity];
  return (
    <div className={`rounded-xl border ${cfg.border} ${cfg.bg} p-4`}>
      <div className="flex items-start justify-between gap-3 mb-3">
        <span className="text-xs font-semibold text-gray-500">
          Issue #{index + 1}
        </span>
        <RiskBadge severity={item.severity} />
      </div>

      {/* Clause excerpt */}
      <blockquote className="border-l-4 border-gray-300 pl-3 mb-3">
        <p className="text-xs text-gray-600 italic leading-relaxed">
          &ldquo;{item.clause}&rdquo;
        </p>
      </blockquote>

      {/* Issue */}
      <div className="mb-2">
        <p className="text-xs font-semibold text-gray-700 mb-1">⚠ Issue</p>
        <p className="text-sm text-gray-800 leading-relaxed">{item.issue}</p>
      </div>

      {/* Recommendation */}
      <div className="mt-3 pt-3 border-t border-gray-200/70">
        <p className="text-xs font-semibold text-gray-700 mb-1">
          ✓ Recommendation
        </p>
        <p className="text-sm text-gray-700 leading-relaxed">
          {item.recommendation}
        </p>
      </div>
    </div>
  );
}

// ─── PDF download ─────────────────────────────────────────────────────────────

function bufToBase64(buf: ArrayBuffer): string {
  const bytes = new Uint8Array(buf)
  let bin = ''
  for (let i = 0; i < bytes.byteLength; i++) bin += String.fromCharCode(bytes[i])
  return btoa(bin)
}

async function downloadPDF(result: ReviewResult, filename: string) {
  const { jsPDF } = await import("jspdf");
  const doc = new jsPDF({ unit: "mm", format: "a4" });

  // ── Noto Sans 폰트 등록 ──
  const [regBuf, boldBuf] = await Promise.all([
    fetch('/fonts/NotoSans-Regular.ttf').then(r => r.arrayBuffer()),
    fetch('/fonts/NotoSans-Bold.ttf').then(r => r.arrayBuffer()),
  ])
  doc.addFileToVFS('NotoSans-Regular.ttf', bufToBase64(regBuf))
  doc.addFileToVFS('NotoSans-Bold.ttf',    bufToBase64(boldBuf))
  doc.addFont('NotoSans-Regular.ttf', 'NotoSans', 'normal', 'Identity-H')
  doc.addFont('NotoSans-Bold.ttf',    'NotoSans', 'bold',   'Identity-H')
  const FONT = 'NotoSans'

  const PAGE_W = 210
  const PAGE_H = 297
  const MARGIN = 18
  const CONTENT = PAGE_W - MARGIN * 2
  let y = MARGIN

  function newPage() { doc.addPage(); y = MARGIN }
  function checkPage(needed = 10) { if (y + needed > PAGE_H - MARGIN) newPage() }

  // ── 폰트 헬퍼 ──
  const F = (w: 'normal'|'bold') => doc.setFont(FONT, w)

  // ── Header bar ──
  doc.setFillColor(37, 99, 235)
  doc.rect(0, 0, PAGE_W, 14, "F")
  F('bold'); doc.setFontSize(10); doc.setTextColor(255,255,255)
  doc.text("PH-Law · AI Contract Review Report", MARGIN, 9.5)
  F('normal'); doc.setFontSize(8)
  doc.text(new Date().toLocaleDateString("en-PH",{year:"numeric",month:"long",day:"numeric"}), PAGE_W-MARGIN, 9.5, {align:"right"})
  y = 22

  // ── File info ──
  F('normal'); doc.setFontSize(8); doc.setTextColor(107,114,128)
  const charInfo = result.charCount >= 0
    ? `${result.charCount.toLocaleString()} characters analyzed`
    : 'Image analyzed (OCR)'
  doc.text(`File: ${filename}  ·  ${charInfo}`, MARGIN, y)
  y += 8

  // ── Overall Risk 박스 (동적 높이) ──
  const RISK_BG: Record<string,[number,number,number]> = { high:[220,38,38], medium:[217,119,6], low:[22,163,74] }
  F('normal'); doc.setFontSize(9)
  const summaryLines = doc.splitTextToSize(result.summary, CONTENT - 12) as string[]
  const summaryBoxH  = 13 + summaryLines.length * 5 + 4
  doc.setFillColor(...RISK_BG[result.overallRisk])
  doc.roundedRect(MARGIN, y, CONTENT, summaryBoxH, 3, 3, "F")
  F('bold'); doc.setFontSize(11); doc.setTextColor(255,255,255)
  doc.text("OVERALL RISK: " + result.overallRisk.toUpperCase(), MARGIN + 5, y + 8)
  F('normal'); doc.setFontSize(9)
  summaryLines.forEach((line,i) => doc.text(line, MARGIN+5, y+14+i*5))
  y += summaryBoxH + 6

  // ── 카드 색상 정의 ──
  const CARD_BG:     Record<string,[number,number,number]> = { high:[254,242,242], medium:[255,251,235], low:[239,246,255] }
  const CARD_BORDER: Record<string,[number,number,number]> = { high:[252,165,165], medium:[252,211,77],  low:[191,219,254] }
  const BADGE_BG:    Record<string,[number,number,number]> = { high:[254,226,226], medium:[254,243,199], low:[219,234,254] }
  const BADGE_TEXT:  Record<string,[number,number,number]> = { high:[185,28,28],   medium:[180,100,0],   low:[29,78,216]  }

  const LINE_H = 4.8   // Noto Sans 기준 line-height
  const TXT_W  = CONTENT - 14  // 카드 내 유효 텍스트 너비

  // ── 아이콘 도형 헬퍼 (Unicode 폰트 인코딩 우회) ──────────────────────
  function drawWarnTriangle(cx: number, cy: number, sz: number, rgb: [number,number,number]) {
    const h = sz * 0.82
    doc.setFillColor(...rgb)
    doc.triangle(cx - sz/2, cy + h/2, cx, cy - h/2, cx + sz/2, cy + h/2, 'F')
  }
  function drawCheckmark(cx: number, cy: number, sz: number, rgb: [number,number,number]) {
    doc.setDrawColor(...rgb)
    doc.setLineWidth(0.7)
    doc.line(cx - sz*0.42, cy + sz*0.15, cx - sz*0.05, cy + sz*0.42)
    doc.line(cx - sz*0.05, cy + sz*0.42, cx + sz*0.44, cy - sz*0.22)
    doc.setLineWidth(0.2)
  }
  function drawInfoCircle(cx: number, cy: number, sz: number, rgb: [number,number,number]) {
    doc.setFillColor(...rgb)
    doc.circle(cx, cy, sz / 2, 'F')
  }

  // 카드 높이 사전 계산 (렌더링과 동일한 폰트/너비 사용)
  function calcCardH(item: RiskItem): number {
    F('normal'); doc.setFontSize(8.5)
    const cN = (doc.splitTextToSize(`\u201C${item.clause}\u201D`, TXT_W) as string[]).length
    const iN = (doc.splitTextToSize(item.issue,               TXT_W) as string[]).length
    const rN = (doc.splitTextToSize(item.recommendation,      TXT_W) as string[]).length
    return 11 + 3 + cN*LINE_H + 5   // header + clause gap + clause
         + 5  + iN*LINE_H + 3       // issue label + text
         + 6                         // divider
         + 5  + rN*LINE_H + 6       // rec label + text + bottom pad
  }

  // ── Flagged Clauses ──
  const sorted = [...result.riskItems].sort((a,b)=>({high:0,medium:1,low:2}[a.severity]-{high:0,medium:1,low:2}[b.severity]))

  if (sorted.length > 0) {
    checkPage(12)
    F('bold'); doc.setFontSize(10); doc.setTextColor(31,41,55)
    doc.text(`Flagged Clauses (${sorted.length})`, MARGIN, y)
    y += 7

    sorted.forEach((item, idx) => {
      const cardH = calcCardH(item)
      if (y + cardH > PAGE_H - MARGIN) newPage()
      const yCard = y

      // 카드 배경 + 테두리
      doc.setFillColor(...CARD_BG[item.severity])
      doc.roundedRect(MARGIN, yCard, CONTENT, cardH, 2, 2, "F")
      doc.setDrawColor(...CARD_BORDER[item.severity])
      doc.setLineWidth(0.4)
      doc.roundedRect(MARGIN, yCard, CONTENT, cardH, 2, 2, "S")
      doc.setLineWidth(0.2)

      // ── 헤더: Issue # ──
      F('bold'); doc.setFontSize(7.5); doc.setTextColor(107,114,128)
      doc.text(`Issue #${idx+1}`, MARGIN+4, y+7)

      // ── 배지: 도형 아이콘 + 텍스트 분리 렌더링 ──
      const sevLabel = item.severity === 'high' ? 'High Risk' : item.severity === 'medium' ? 'Medium Risk' : 'Low Risk'
      const icoSz  = 2.4          // 아이콘 크기 (mm)
      const icoGap = 1.5          // 아이콘 ↔ 텍스트 간격
      const bPadH  = 3.5
      F('bold'); doc.setFontSize(7.5)
      const bW  = bPadH + icoSz + icoGap + doc.getTextWidth(sevLabel) + bPadH
      const bX  = MARGIN + CONTENT - bW - 3
      const bY  = y + 2
      const bH  = 7

      doc.setFillColor(...BADGE_BG[item.severity])
      doc.roundedRect(bX, bY, bW, bH, 1.8, 1.8, "F")

      // 아이콘 (삼각형 경고 or 원 정보)
      const icoCX = bX + bPadH + icoSz / 2
      const icoCY = bY + bH / 2
      if (item.severity === 'low') {
        drawInfoCircle(icoCX, icoCY, icoSz, BADGE_TEXT[item.severity])
      } else {
        drawWarnTriangle(icoCX, icoCY, icoSz, BADGE_TEXT[item.severity])
      }

      // 텍스트
      doc.setTextColor(...BADGE_TEXT[item.severity])
      doc.text(sevLabel, bX + bPadH + icoSz + icoGap, bY + bH * 0.65)
      y += 11

      // ── Clause (blockquote: 왼쪽 수직선 + 이탤릭) ──
      y += 3   // Issue #/배지 영역과 인용문구 사이 여백
      F('normal'); doc.setFontSize(8.5)
      const clauseLines = doc.splitTextToSize(`\u201C${item.clause}\u201D`, TXT_W) as string[]
      // 수직선: 8.5pt 폰트의 시각적 상단(baseline - cap height ≈ 2.5mm)에 맞춤
      doc.setDrawColor(209,213,219)
      doc.setLineWidth(1.2)
      doc.line(MARGIN+5, y - 2.5, MARGIN+5, y + clauseLines.length * LINE_H - 1.5)
      doc.setLineWidth(0.2)
      doc.setTextColor(75,85,99)
      // clause 텍스트는 수직선 오른쪽 4mm에서 시작
      clauseLines.forEach(line => { doc.text(line, MARGIN+10, y); y += LINE_H })
      y += 5

      // ── Issue 라벨 (삼각형 경고 아이콘 + 텍스트) ──
      F('bold'); doc.setFontSize(7.5); doc.setTextColor(55,65,81)
      drawWarnTriangle(MARGIN + 5.2, y - 1.0, 2.4, [55, 65, 81])
      doc.text('Issue', MARGIN + 8.2, y)
      y += 5
      F('normal'); doc.setFontSize(8.5); doc.setTextColor(31,41,55)
      const issueLines = doc.splitTextToSize(item.issue, TXT_W) as string[]
      issueLines.forEach(line => { doc.text(line, MARGIN+4, y); y += LINE_H })
      y += 3

      // ── 구분선 ──
      doc.setDrawColor(229,231,235); doc.setLineWidth(0.3)
      doc.line(MARGIN+3, y, MARGIN+CONTENT-3, y)
      y += 6

      // ── Recommendation 라벨 (체크마크 아이콘 + 텍스트) ──
      F('bold'); doc.setFontSize(7.5); doc.setTextColor(55,65,81)
      drawCheckmark(MARGIN + 5.2, y - 1.0, 2.4, [55, 65, 81])
      doc.text('Recommendation', MARGIN + 8.2, y)
      y += 5
      F('normal'); doc.setFontSize(8.5); doc.setTextColor(55,65,81)
      const recLines = doc.splitTextToSize(item.recommendation, TXT_W) as string[]
      recLines.forEach(line => { doc.text(line, MARGIN+4, y); y += LINE_H })

      y = yCard + cardH + 4
    })
  } else {
    doc.setFillColor(240,253,244)
    doc.roundedRect(MARGIN, y, CONTENT, 14, 2, 2, "F")
    F('normal'); doc.setFontSize(9); doc.setTextColor(22,163,74)
    doc.text("No major risk items were identified.", MARGIN+5, y+9)
    y += 20
  }

  // ── Disclaimer ──
  checkPage(22); y += 4
  F('normal'); doc.setFontSize(8.5)
  const disc = "This AI review is for informational purposes only and does not constitute legal advice. Always consult a licensed Philippine attorney for important contracts."
  const discLines = doc.splitTextToSize(disc, CONTENT-10) as string[]
  const discH = 10 + discLines.length * 4.5
  doc.setFillColor(255,251,235)
  doc.roundedRect(MARGIN, y, CONTENT, discH, 2, 2, "F")
  F('bold'); doc.setFontSize(7.5); doc.setTextColor(146,64,14)
  doc.text("Disclaimer:", MARGIN+4, y+6)
  F('normal')
  discLines.forEach((line,i) => doc.text(line, MARGIN+4, y+11+i*4.5))
  y += discH + 4

  // ── Footer (전 페이지) ──
  const totalPages = (doc as unknown as {internal:{getNumberOfPages:()=>number}}).internal.getNumberOfPages()
  for (let p = 1; p <= totalPages; p++) {
    doc.setPage(p)
    F('normal'); doc.setFontSize(7); doc.setTextColor(156,163,175)
    doc.text(`Generated by PH-Law (ph-law.vercel.app)  ·  Page ${p} of ${totalPages}`, PAGE_W/2, PAGE_H-8, {align:"center"})
  }

  const safeName = filename.replace(/\.[^.]+$/,'').replace(/[^a-z0-9_-]/gi,'_').slice(0,40)
  doc.save(`ph-law-contract-review_${safeName}.pdf`)
}

// ─── Main page ────────────────────────────────────────────────────────────────

export default function ContractReviewPage() {
  const inputRef = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [dragging, setDragging] = useState(false);
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<ReviewResult | null>(null);
  const [resultRefId, setResultRefId] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [remaining, setRemaining] = useState<number | null>(null);
  const [limit, setLimit] = useState<number>(1);
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [limitReached, setLimitReached] = useState(false);
  const [quotaLoading, setQuotaLoading] = useState(true);

  useEffect(() => {
    // M16: AbortController — 언마운트 후 setState 호출 방지
    const controller = new AbortController()
    fetch('/api/contract-review/quota', { cache: 'no-store', signal: controller.signal })
      .then(r => r.json())
      .then(data => {
        if (data.remaining !== null) {
          setRemaining(data.remaining)
          setLimit(data.limit ?? 1)
          setIsLoggedIn(data.isLoggedIn ?? false)
          if (data.remaining === 0) setLimitReached(true)
        }
      })
      .catch((e) => { if (e.name !== 'AbortError') console.error('[contract-review/quota]', e) })
      .finally(() => { if (!controller.signal.aborted) setQuotaLoading(false) })
    return () => controller.abort()
  }, [])

  const ALLOWED_EXTS = new Set([
    // Documents
    "pdf", "docx", "doc", "rtf", "odt", "txt", "md", "html", "htm",
    // Data / markup
    "xml", "csv", "svg",
    // Images (OCR)
    "jpg", "jpeg", "png", "gif", "webp", "tif", "tiff", "bmp", "heic", "heif",
    // Spreadsheets
    "xlsx", "xls",
    // Presentations
    "pptx", "ppt",
    // Others
    "epub", "hwp", "hwpx", "pages",
  ]);

  function handleFileSelect(selected: File) {
    const ext = selected.name.split(".").pop()?.toLowerCase() ?? "";
    if (!ALLOWED_EXTS.has(ext)) {
      setError("Unsupported file type. Supported: PDF, DOCX, DOC, RTF, TXT, images, spreadsheets, and more.");
      return;
    }
    if (selected.size > 10 * 1024 * 1024) {
      setError("File too large. Maximum size is 10 MB.");
      return;
    }
    setFile(selected);
    setError("");
    setResult(null);
  }

  function handleDrop(e: React.DragEvent) {
    e.preventDefault();
    setDragging(false);
    const dropped = e.dataTransfer.files[0];
    if (dropped) handleFileSelect(dropped);
  }

  async function handleAnalyze() {
    if (!file) return;
    setLoading(true);
    setError("");
    setResult(null);
    setLimitReached(false);

    try {
      const fd = new FormData();
      fd.append("file", file);

      const res = await fetch("/api/contract-review", {
        method: "POST",
        body: fd,
      });
      const json = await res.json();

      if (res.status === 429 && json.error === "daily_limit") {
        setLimitReached(true);
        setLimit(json.limit ?? 1);
        setIsLoggedIn(json.isLoggedIn ?? false);
        setRemaining(0);
      } else if (!res.ok) {
        setError(json.error ?? "Analysis failed. Please try again.");
      } else {
        setResult(json as ReviewResult);
        setResultRefId(json.savedId ?? null);
        setRemaining(json.remaining ?? null);
        setLimit(json.limit ?? 1);
        setIsLoggedIn(json.isLoggedIn ?? false);
      }
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  function handleReset() {
    setFile(null);
    setResult(null);
    setError("");
    setLimitReached(false);
    if (inputRef.current) inputRef.current.value = "";
  }

  const highCount =
    result?.riskItems.filter((i) => i.severity === "high").length ?? 0;
  const mediumCount =
    result?.riskItems.filter((i) => i.severity === "medium").length ?? 0;
  const lowCount =
    result?.riskItems.filter((i) => i.severity === "low").length ?? 0;

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <header className="fixed top-0 left-0 right-0 z-50 bg-white border-b border-gray-200 px-4 py-4">
        <div className="max-w-3xl mx-auto flex items-center gap-3">
          <Link href="/" className="hover:opacity-75 transition-opacity">
            <h1 className="text-xl font-bold text-gray-900 leading-tight">
              PH-Law
            </h1>
            <p className="text-xs text-gray-500">
              Philippine Laws, Cases & Issuances
            </p>
          </Link>
        </div>
      </header>

      <main className="max-w-3xl mx-auto px-4 pt-28 pb-16">
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 text-sm text-gray-500 hover:text-blue-600 mb-6 transition-colors"
        >
          <ArrowLeft className="w-4 h-4" /> Back to Search
        </Link>

        {/* Hero */}
        <div className="mb-6">
          <div className="flex items-center gap-2 mb-1">
            <ShieldAlert className="w-5 h-5 text-blue-600" />
            <h2 className="text-2xl font-bold text-gray-900">
              AI Contract Review
            </h2>
            <span className="text-xs bg-blue-100 text-blue-700 px-2 py-0.5 rounded font-medium">
              Beta
            </span>
          </div>
          <p className="text-sm text-gray-500">
            Upload a Philippine contract (lease, employment, service agreement,
            etc.) and get an AI-powered review identifying risky or unfair
            clauses under Philippine law.
          </p>
        </div>

        {/* Disclaimer */}
        <div className="flex items-start gap-2 bg-amber-50 border border-amber-200 rounded-xl px-4 py-3 mb-6">
          <AlertTriangle className="w-4 h-4 text-amber-500 shrink-0 mt-0.5" />
          <p className="text-xs text-amber-700 leading-relaxed">
            <strong>Not legal advice.</strong> This AI review is for
            informational purposes only. For important contracts, always consult
            a licensed Philippine attorney.
          </p>
        </div>

        {/* 일일 한도 초과 배너 */}
        {limitReached && (
          <div className="bg-blue-50 border border-blue-200 rounded-xl px-5 py-5 mb-6">
            <div className="flex items-center gap-2 mb-2">
              <LogIn className="w-4 h-4 text-blue-600" />
              <p className="text-sm font-semibold text-blue-800">
                {isLoggedIn
                  ? `You've used all ${limit} reviews today.`
                  : `You've used your ${limit} free review today.`}
              </p>
            </div>
            <p className="text-xs text-blue-700 mb-4 leading-relaxed">
              {isLoggedIn
                ? "Your daily allowance resets at midnight. Come back tomorrow to review more contracts."
                : `Sign up for free to get ${3} reviews per day — 3× the guest limit.`}
            </p>
            {!isLoggedIn && (
              <div className="flex gap-2">
                <Link
                  href="/signup"
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-blue-600 text-white text-xs font-medium hover:bg-blue-700 transition-colors"
                >
                  <LogIn className="w-3.5 h-3.5" />
                  Sign up — it&apos;s free
                </Link>
                <Link
                  href="/login"
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-blue-300 text-blue-700 text-xs font-medium hover:bg-blue-100 transition-colors"
                >
                  Log in
                </Link>
              </div>
            )}
          </div>
        )}

        {/* Upload area */}
        {!result && !limitReached && (
          <div className="bg-white rounded-xl border border-gray-200 p-6 mb-5">

            {/* 잔여 횟수 배지 — 업로드 화면 상단 */}
            {!quotaLoading && remaining !== null && (
              <div className="flex items-center justify-end mb-4">
                <span className={`inline-flex items-center gap-1.5 text-xs font-medium px-2.5 py-1 rounded-full ${
                  remaining === 0
                    ? 'bg-red-50 text-red-600'
                    : remaining === 1
                    ? 'bg-amber-50 text-amber-600'
                    : 'bg-green-50 text-green-600'
                }`}>
                  <span className={`w-1.5 h-1.5 rounded-full ${
                    remaining === 0 ? 'bg-red-400' : remaining === 1 ? 'bg-amber-400' : 'bg-green-400'
                  }`} />
                  {remaining === 0
                    ? 'No reviews left today'
                    : `${remaining} review${remaining === 1 ? '' : 's'} left today`}
                  {!isLoggedIn && remaining > 0 && (
                    <span className="text-gray-400 font-normal ml-0.5">· guest</span>
                  )}
                </span>
              </div>
            )}

            {!file ? (
              /* Drop zone */
              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  setDragging(true);
                }}
                onDragLeave={() => setDragging(false)}
                onDrop={handleDrop}
                onClick={() => inputRef.current?.click()}
                className={`border-2 border-dashed rounded-xl px-6 py-12 flex flex-col items-center cursor-pointer transition-colors ${
                  dragging
                    ? "border-blue-400 bg-blue-50"
                    : "border-gray-300 hover:border-blue-400 hover:bg-gray-50"
                }`}
              >
                <Upload
                  className={`w-10 h-10 mb-3 ${dragging ? "text-blue-500" : "text-gray-300"}`}
                />
                <p className="text-sm font-semibold text-gray-700 mb-1">
                  Drop your contract here, or{" "}
                  <span className="text-blue-600">click to browse</span>
                </p>
                <p className="text-xs text-gray-400">
                  30+ formats · PDF · DOCX · DOC · Images · more · max 10 MB
                </p>
                <input
                  ref={inputRef}
                  type="file"
                  accept=".pdf,.docx,.doc,.rtf,.odt,.txt,.md,.html,.htm,.xml,.csv,.svg,.jpg,.jpeg,.png,.gif,.webp,.tif,.tiff,.bmp,.heic,.heif,.xlsx,.xls,.pptx,.ppt,.epub,.hwp,.hwpx,.pages"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) handleFileSelect(f);
                  }}
                />
              </div>
            ) : (
              /* File selected */
              <div className="flex items-center gap-4">
                <div className="w-12 h-12 bg-blue-100 rounded-xl flex items-center justify-center shrink-0">
                  <FileText className="w-6 h-6 text-blue-600" />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-semibold text-gray-800 truncate">
                    {file.name}
                  </p>
                  <p className="text-xs text-gray-400">
                    {(file.size / 1024).toFixed(1)} KB
                  </p>
                </div>
                <button
                  onClick={handleReset}
                  className="text-gray-400 hover:text-gray-600 transition-colors"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            )}

            {error && (
              <p className="mt-3 text-sm text-red-600 flex items-center gap-1">
                <AlertTriangle className="w-4 h-4 shrink-0" /> {error}
              </p>
            )}

            {/* Supported formats */}
            <div className="mt-4 pt-4 border-t border-gray-100 grid grid-cols-2 sm:grid-cols-4 gap-3">
              {[
                { label: "Documents", exts: "pdf, docx, doc, rtf, odt, txt, md, html" },
                { label: "Images", exts: "jpg, png, gif, webp, tiff, bmp, heic" },
                { label: "Data", exts: "xlsx, xls, csv, xml, svg" },
                { label: "Others", exts: "pptx, ppt, epub, hwp, hwpx, pages" },
              ].map((cat) => (
                <div key={cat.label} className="text-center">
                  <span className="block text-xs font-semibold text-gray-600 mb-0.5">
                    {cat.label}
                  </span>
                  <span className="text-[10px] text-gray-400 leading-relaxed">
                    {cat.exts}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Analyze button */}
        {file && !result && !limitReached && (
          <button
            onClick={handleAnalyze}
            disabled={loading}
            className="w-full py-3.5 rounded-xl bg-blue-600 text-white text-sm font-semibold hover:bg-blue-700 disabled:opacity-60 disabled:cursor-not-allowed transition-colors flex items-center justify-center gap-2 mb-8"
          >
            {loading ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                Analyzing contract… (this may take 15–30 seconds)
              </>
            ) : (
              <>
                <ShieldAlert className="w-4 h-4" />
                Analyze Contract
              </>
            )}
          </button>
        )}

        {/* Results */}
        {result && (
          <div className="space-y-5">
            {/* Overall verdict */}
            <div
              className={`rounded-2xl p-5 ${OVERALL_CONFIG[result.overallRisk].bg}`}
            >
              <div className="flex items-center justify-between mb-3">
                <div className="flex items-center gap-2">
                  <ShieldAlert className="w-5 h-5 text-white" />
                  <span className="text-white font-bold text-base">
                    Overall Assessment
                  </span>
                </div>
                <span className="text-white font-bold text-lg uppercase tracking-wide">
                  {OVERALL_CONFIG[result.overallRisk].label}
                </span>
              </div>
              <p className="text-white/90 text-sm leading-relaxed">
                {result.summary}
              </p>

              {/* Counts */}
              <div className="flex gap-4 mt-4">
                {highCount > 0 && (
                  <span className="bg-white/20 text-white text-xs font-semibold px-2.5 py-1 rounded-full">
                    🔴 {highCount} High
                  </span>
                )}
                {mediumCount > 0 && (
                  <span className="bg-white/20 text-white text-xs font-semibold px-2.5 py-1 rounded-full">
                    🟡 {mediumCount} Medium
                  </span>
                )}
                {lowCount > 0 && (
                  <span className="bg-white/20 text-white text-xs font-semibold px-2.5 py-1 rounded-full">
                    🔵 {lowCount} Low
                  </span>
                )}
                {result.riskItems.length === 0 && (
                  <span className="bg-white/20 text-white text-xs font-semibold px-2.5 py-1 rounded-full">
                    ✅ No issues found
                  </span>
                )}
              </div>
            </div>

            {/* Feedback */}
            <div className="bg-white rounded-xl border border-gray-200 px-4 py-3">
              <AiFeedback feature="contract_review" refId={resultRefId} />
            </div>

            {/* Download button */}
            <button
              onClick={() => downloadPDF(result, file?.name ?? "contract")}
              className="w-full py-2.5 rounded-xl border border-gray-200 bg-white text-sm font-semibold text-gray-700 hover:bg-gray-50 hover:border-gray-300 transition-colors flex items-center justify-center gap-2"
            >
              <Download className="w-4 h-4 text-gray-500" />
              Download Review Report (PDF)
            </button>

            {/* Risk items — sorted: high → medium → low */}
            {result.riskItems.length > 0 && (
              <div>
                <h3 className="text-sm font-semibold text-gray-700 mb-3">
                  Flagged Clauses ({result.riskItems.length})
                </h3>
                <div className="space-y-3">
                  {[...result.riskItems]
                    .sort((a, b) => {
                      const order = { high: 0, medium: 1, low: 2 };
                      return order[a.severity] - order[b.severity];
                    })
                    .map((item, i) => (
                      <RiskCard key={`${item.clause?.slice(0, 30) ?? i}-${item.severity}`} item={item} index={i} />
                    ))}
                </div>
              </div>
            )}

            {/* No issues */}
            {result.riskItems.length === 0 && (
              <div className="flex items-center gap-3 bg-green-50 border border-green-200 rounded-xl px-5 py-4">
                <CheckCircle className="w-5 h-5 text-green-600 shrink-0" />
                <p className="text-sm text-green-800">
                  No major risk items were identified. The contract appears
                  generally balanced. Always have a licensed attorney review
                  before signing.
                </p>
              </div>
            )}

            {/* File info + reset */}
            <div className="flex items-center justify-between pt-2 border-t border-gray-100 text-xs text-gray-400">
              <span className="flex items-center gap-1 flex-wrap gap-y-1">
                <span className="flex items-center gap-1">
                  <FileText className="w-3.5 h-3.5" />
                  {file?.name} · {result.charCount >= 0
                    ? `${result.charCount.toLocaleString()} characters analyzed`
                    : 'Image analyzed (OCR)'}
                </span>
                {remaining !== null && (
                  <span className={`ml-2 px-2 py-0.5 rounded-full font-medium ${
                    remaining === 0
                      ? 'bg-red-50 text-red-500'
                      : remaining === 1
                      ? 'bg-amber-50 text-amber-500'
                      : 'bg-green-50 text-green-600'
                  }`}>
                    {remaining === 0 ? 'No reviews left today' : `${remaining} review${remaining === 1 ? '' : 's'} left today`}
                  </span>
                )}
              </span>
              <button
                onClick={handleReset}
                className="inline-flex items-center gap-1 text-gray-400 hover:text-blue-600 transition-colors shrink-0"
              >
                <RotateCcw className="w-3.5 h-3.5" /> Review another
              </button>
            </div>

            {/* CTA — consult a lawyer */}
            <div className="bg-blue-50 border border-blue-200 rounded-xl px-5 py-4 flex items-start gap-3">
              <Info className="w-4 h-4 text-blue-600 shrink-0 mt-0.5" />
              <div>
                <p className="text-sm font-semibold text-blue-800 mb-1">
                  Need a lawyer to review this contract?
                </p>
                <p className="text-xs text-blue-700 mb-2">
                  Connect with a licensed Philippine attorney through our Lawyer
                  Directory.
                </p>
                <Link
                  href="/lawyers"
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-blue-600 text-white text-xs font-semibold hover:bg-blue-700 transition-colors"
                >
                  Find a Lawyer →
                </Link>
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
