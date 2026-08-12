"use client";

import { useState, useEffect, useRef } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  CheckCircle2,
  AlertTriangle,
  XCircle,
  Loader2,
  RotateCcw,
  ShieldCheck,
  LogIn,
  Info,
  ChevronRight,
  Scale,
  ChevronDown,
  Check,
} from "lucide-react";
import AiFeedback from "@/components/AiFeedback";
import type {
  ComplianceResult,
  ComplianceArea,
} from "@/app/api/compliance/route";

// ─── Static data ───────────────────────────────────────────────────────────────

const ENTITY_TYPES = [
  { value: "Sole Proprietorship", label: "Sole Proprietorship" },
  { value: "General Partnership", label: "General Partnership" },
  { value: "Domestic Corporation", label: "Domestic Corporation" },
  {
    value: "One Person Corporation (OPC)",
    label: "One Person Corporation (OPC)",
  },
  { value: "Foreign Branch Office", label: "Foreign Branch Office" },
  { value: "Foreign Subsidiary", label: "Foreign Subsidiary" },
  { value: "Joint Venture", label: "Joint Venture" },
];

const SECTORS = [
  { value: "Retail / E-commerce", label: "Retail / E-commerce" },
  { value: "Food & Beverage", label: "Food & Beverage" },
  { value: "Manufacturing", label: "Manufacturing" },
  {
    value: "Professional Services / IT / Consulting",
    label: "Professional Services / IT / Consulting",
  },
  { value: "Healthcare / Medical", label: "Healthcare / Medical" },
  { value: "Education / Training", label: "Education / Training" },
  { value: "Real Estate / Construction", label: "Real Estate / Construction" },
  { value: "Import / Export / Trading", label: "Import / Export / Trading" },
  { value: "Finance / Insurance", label: "Finance / Insurance" },
  { value: "Tourism / Hospitality", label: "Tourism / Hospitality" },
  {
    value: "Media / Advertising / Publishing",
    label: "Media / Advertising / Publishing",
  },
  { value: "Agriculture / Fishing", label: "Agriculture / Fishing" },
  { value: "Other", label: "Other" },
];

const OWNERSHIP = [
  { value: "100% Filipino-owned", label: "100% Filipino-owned" },
  {
    value: "60% Filipino / 40% Foreign (standard mixed)",
    label: "60% Filipino / 40% Foreign (standard mixed)",
  },
  {
    value: "Majority Filipino with some foreign equity",
    label: "Majority Filipino with some foreign equity",
  },
  { value: "40% Filipino / 60% Foreign", label: "40% Filipino / 60% Foreign" },
  { value: "Majority Foreign (>60%)", label: "Majority Foreign (>60%)" },
  { value: "100% Foreign-owned", label: "100% Foreign-owned" },
];

// ─── Sub-components ────────────────────────────────────────────────────────────

const STATUS_CONFIG = {
  compliant: {
    label: "Likely Compliant",
    bg: "bg-green-600",
    text: "text-white",
    icon: CheckCircle2,
    cardBg: "bg-green-50",
    cardBorder: "border-green-200",
  },
  review: {
    label: "Needs Review",
    bg: "bg-amber-500",
    text: "text-white",
    icon: AlertTriangle,
    cardBg: "bg-amber-50",
    cardBorder: "border-amber-200",
  },
  risk: {
    label: "Potential Issues",
    bg: "bg-red-600",
    text: "text-white",
    icon: XCircle,
    cardBg: "bg-red-50",
    cardBorder: "border-red-200",
  },
};

const AREA_CONFIG = {
  ok: {
    icon: CheckCircle2,
    color: "text-green-600",
    bg: "bg-green-50",
    border: "border-green-200",
    label: "OK",
  },
  warning: {
    icon: AlertTriangle,
    color: "text-amber-600",
    bg: "bg-amber-50",
    border: "border-amber-200",
    label: "Review",
  },
  issue: {
    icon: XCircle,
    color: "text-red-600",
    bg: "bg-red-50",
    border: "border-red-300",
    label: "Issue",
  },
};

function AreaCard({ area }: { area: ComplianceArea }) {
  const cfg = AREA_CONFIG[area.status as keyof typeof AREA_CONFIG] ?? AREA_CONFIG.warning;
  const Icon = cfg.icon;
  return (
    <div className={`rounded-lg border ${cfg.border} ${cfg.bg} p-4`}>
      <div className="flex items-start gap-3">
        <Icon className={`w-4 h-4 mt-0.5 shrink-0 ${cfg.color}`} />
        <div className="min-w-0">
          <div className="flex items-center gap-2 mb-1 flex-wrap">
            <span className="text-sm font-semibold text-gray-800">
              {area.area}
            </span>
            <span
              className={`text-xs px-1.5 py-0.5 rounded font-medium ${cfg.color} ${cfg.bg} border ${cfg.border}`}
            >
              {cfg.label}
            </span>
          </div>
          <p className="text-sm text-gray-600 leading-relaxed">
            {area.details}
          </p>
        </div>
      </div>
    </div>
  );
}

// ─── Main page ─────────────────────────────────────────────────────────────────

export default function CompliancePage() {
  const [entityType, setEntityType] = useState("");
  const [sector, setSector] = useState("");
  const [ownership, setOwnership] = useState("");
  const [concern, setConcern] = useState("");

  const [openDropdown, setOpenDropdown] = useState<"entity" | "sector" | "ownership" | null>(null);
  const entityRef   = useRef<HTMLDivElement>(null);
  const sectorRef   = useRef<HTMLDivElement>(null);
  const ownershipRef = useRef<HTMLDivElement>(null);

  // 외부 클릭 시 드롭다운 닫기
  useEffect(() => {
    function handleClick(e: MouseEvent) {
      const target = e.target as Node;
      if (
        !entityRef.current?.contains(target) &&
        !sectorRef.current?.contains(target) &&
        !ownershipRef.current?.contains(target)
      ) {
        setOpenDropdown(null);
      }
    }
    document.addEventListener("mousedown", handleClick);
    return () => document.removeEventListener("mousedown", handleClick);
  }, []);

  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<ComplianceResult | null>(null);
  const [resultRefId, setResultRefId] = useState<string | null>(null);
  const [error, setError] = useState("");

  const [remaining, setRemaining] = useState<number | null>(null);
  const [limit, setLimit] = useState<number>(1);
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [limitReached, setLimitReached] = useState(false);
  const [quotaLoading, setQuotaLoading] = useState(true);

  useEffect(() => {
    // M17: AbortController — 언마운트 후 setState 호출 방지
    const controller = new AbortController();
    fetch("/api/compliance/quota", { cache: "no-store", signal: controller.signal })
      .then((r) => r.json())
      .then((data) => {
        if (data.remaining !== null) {
          setRemaining(data.remaining);
          setLimit(data.limit ?? 1);
          setIsLoggedIn(data.isLoggedIn ?? false);
          if (data.remaining === 0) setLimitReached(true);
        }
      })
      .catch((e) => { if (e.name !== "AbortError") console.error("[compliance/quota]", e); })
      .finally(() => { if (!controller.signal.aborted) setQuotaLoading(false); });
    return () => controller.abort();
  }, []);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!entityType || !sector || !ownership) {
      setError("Please fill in all required fields.");
      return;
    }

    setLoading(true);
    setError("");
    setResult(null);

    try {
      const res = await fetch("/api/compliance", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ entityType, sector, ownership, concern }),
      });

      const data = await res.json();

      if (!res.ok) {
        if (data.error === "daily_limit") {
          setLimitReached(true);
          setRemaining(0);
          setLimit(data.limit ?? limit);
          setIsLoggedIn(data.isLoggedIn ?? isLoggedIn);
          setError("");
          return;
        }
        throw new Error(data.error ?? "Analysis failed.");
      }

      setResult(data as ComplianceResult);
      setResultRefId(data.savedId ?? null);
      if (data.remaining !== undefined) {
        setRemaining(data.remaining);
        setIsLoggedIn(data.isLoggedIn ?? false);
      }
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Analysis failed. Please try again.",
      );
    } finally {
      setLoading(false);
    }
  }

  function handleReset() {
    setResult(null);
    setError("");
    setEntityType("");
    setSector("");
    setOwnership("");
    setConcern("");
  }

  const statusCfg = result ? STATUS_CONFIG[result.status] : null;
  const StatusIcon = statusCfg?.icon ?? CheckCircle2;

  // ── Quota badge ──
  const quotaBadge = (() => {
    if (quotaLoading) return null;
    if (remaining === null) return null;
    const color =
      remaining === 0
        ? "bg-red-100 text-red-700"
        : remaining === 1
          ? "bg-amber-100 text-amber-700"
          : "bg-green-100 text-green-700";
    const label = isLoggedIn
      ? `${remaining} check${remaining !== 1 ? "s" : ""} left today`
      : `${remaining} check left today · guest`;
    return (
      <span
        className={`inline-flex items-center gap-1 text-xs font-medium px-2.5 py-1 rounded-full ${color}`}
      >
        <span className="w-1.5 h-1.5 rounded-full bg-current opacity-70" />
        {label}
      </span>
    );
  })();

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="max-w-2xl mx-auto px-4 py-8">
        {/* Back */}
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 text-sm text-gray-500 hover:text-gray-700 mb-6 transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to Search
        </Link>

        {/* Header */}
        <div className="flex items-center gap-3 mb-2">
          <div className="w-9 h-9 rounded-lg bg-emerald-100 flex items-center justify-center shrink-0">
            <ShieldCheck className="w-5 h-5 text-emerald-600" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-gray-900 flex items-center gap-2">
              Compliance Checker
              <span className="text-xs font-medium bg-amber-100 text-amber-700 px-2 py-0.5 rounded">
                Beta
              </span>
            </h1>
            <p className="text-sm text-gray-500">
              Is your business legally compliant in the Philippines?
            </p>
          </div>
        </div>

        <p className="text-sm text-gray-500 mb-5 ml-12">
          Enter your business details and get an AI-powered compliance
          assessment under Philippine law — covering the Revised Corporation
          Code, Foreign Investments Act, FINL, Labor Code, and more.
        </p>

        {/* Disclaimer */}
        <div className="flex items-start gap-2 bg-amber-50 border border-amber-200 rounded-lg p-3 mb-6 text-sm text-amber-800">
          <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-amber-500" />
          <span>
            <strong>Not legal advice.</strong> This AI assessment is for
            informational purposes only. Always consult a licensed Philippine
            attorney before making business decisions.
          </span>
        </div>

        {/* ── Limit reached banner ── */}
        {limitReached && (
          <div className="bg-blue-50 border border-blue-200 rounded-xl p-5 mb-6 text-center">
            <p className="font-semibold text-blue-900 mb-1">
              {isLoggedIn
                ? "Daily limit reached (3 checks/day)"
                : "Daily limit reached (1 check/day)"}
            </p>
            <p className="text-sm text-blue-700 mb-4">
              {isLoggedIn
                ? "You've used all your compliance checks for today. Come back tomorrow."
                : "Sign up for free to get 3 checks per day."}
            </p>
            {!isLoggedIn && (
              <Link
                href="/auth/signup"
                className="inline-flex items-center gap-2 bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold px-4 py-2 rounded-lg transition-colors"
              >
                <LogIn className="w-4 h-4" />
                Sign up — 3 free checks/day
              </Link>
            )}
          </div>
        )}

        {/* ── Results ── */}
        {result && statusCfg && (
          <div className="space-y-4 mb-6">
            {/* Overall status */}
            <div
              className={`rounded-xl p-5 ${statusCfg.cardBg} border ${statusCfg.cardBorder}`}
            >
              <div className="flex items-center gap-3 mb-3">
                <div
                  className={`${statusCfg.bg} rounded-lg px-3 py-1.5 flex items-center gap-2`}
                >
                  <StatusIcon className={`w-4 h-4 ${statusCfg.text}`} />
                  <span className={`text-sm font-bold ${statusCfg.text}`}>
                    {statusCfg.label}
                  </span>
                </div>
                {remaining !== null && (
                  <span className="text-xs text-gray-500 ml-auto">
                    {remaining} check{remaining !== 1 ? "s" : ""} left today
                  </span>
                )}
              </div>
              <p className="text-sm text-gray-700 leading-relaxed">
                {result.summary}
              </p>
              <AiFeedback feature="compliance" refId={resultRefId} />
            </div>

            {/* Compliance areas */}
            {result.areas.length > 0 && (
              <div>
                <h2 className="text-sm font-semibold text-gray-700 mb-2 flex items-center gap-1.5">
                  <Scale className="w-4 h-4" />
                  Compliance Areas ({result.areas.length})
                </h2>
                <div className="space-y-2">
                  {result.areas.map((area) => (
                    <AreaCard key={area.area} area={area} />
                  ))}
                </div>
              </div>
            )}

            {/* Recommendations */}
            {result.recommendations.length > 0 && (
              <div className="bg-white border border-gray-200 rounded-xl p-5">
                <h2 className="text-sm font-semibold text-gray-700 mb-3 flex items-center gap-1.5">
                  <ChevronRight className="w-4 h-4 text-emerald-600" />
                  Recommended Steps
                </h2>
                <ol className="space-y-2">
                  {result.recommendations.map((rec, i) => (
                    <li
                      key={`rec-${i}-${rec.slice(0, 20)}`}
                      className="flex items-start gap-2.5 text-sm text-gray-600"
                    >
                      <span className="w-5 h-5 rounded-full bg-emerald-100 text-emerald-700 font-bold text-xs flex items-center justify-center shrink-0 mt-0.5">
                        {i + 1}
                      </span>
                      {rec}
                    </li>
                  ))}
                </ol>
              </div>
            )}

            {/* Key laws */}
            {result.keyLaws.length > 0 && (
              <div>
                <h2 className="text-sm font-semibold text-gray-700 mb-2 flex items-center gap-1.5">
                  <Info className="w-4 h-4" />
                  Applicable Laws & Regulations
                </h2>
                <div className="flex flex-wrap gap-2">
                  {result.keyLaws.map((law) =>
                    law.id ? (
                      <Link
                        key={law.id}
                        href={`/law/${law.id}`}
                        className="text-xs bg-blue-100 text-blue-800 border border-blue-300 px-2.5 py-1 rounded-full font-medium hover:bg-blue-200 hover:border-blue-400 transition-colors"
                      >
                        {law.text} ↗
                      </Link>
                    ) : (
                      <span
                        key={law.text}
                        className="text-xs bg-gray-50 text-gray-400 border border-gray-200 px-2.5 py-1 rounded-full"
                      >
                        {law.text}
                      </span>
                    )
                  )}
                </div>
              </div>
            )}

            {/* 변호사 디렉토리 임시 숨김 — 재오픈 시 아래 블록 주석 해제.
            <div className="bg-blue-50 border border-blue-200 rounded-xl p-4 flex items-center justify-between gap-4">
              <div>
                <p className="text-sm font-semibold text-blue-900">
                  Need legal advice?
                </p>
                <p className="text-xs text-blue-700 mt-0.5">
                  Connect with a licensed Philippine attorney through our Lawyer
                  Directory.
                </p>
              </div>
              <Link
                href="/lawyers"
                className="shrink-0 text-xs bg-blue-600 hover:bg-blue-700 text-white font-semibold px-3 py-1.5 rounded-lg transition-colors"
              >
                Find a Lawyer →
              </Link>
            </div>
            */}

            {/* Check another */}
            {!limitReached && (
              <button
                onClick={handleReset}
                className="w-full flex items-center justify-center gap-2 py-2.5 text-sm font-medium text-gray-600 hover:text-gray-900 border border-gray-200 rounded-lg hover:bg-gray-50 transition-all"
              >
                <RotateCcw className="w-4 h-4" />
                Check another scenario
              </button>
            )}
          </div>
        )}

        {/* ── Form ── */}
        {!result && !limitReached && (
          <div className="bg-white border border-gray-200 rounded-xl shadow-sm">
            {/* Card header with quota */}
            <div className="flex items-center justify-between px-5 pt-5 pb-0">
              <p className="text-sm font-semibold text-gray-700">
                Business Details
              </p>
              {quotaBadge}
            </div>

            <form onSubmit={handleSubmit} className="p-5 space-y-4">
              {/* Entity type */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Business Entity Type <span className="text-red-500">*</span>
                </label>
                <div ref={entityRef} className="relative">
                  <button
                    type="button"
                    onClick={() => setOpenDropdown(openDropdown === "entity" ? null : "entity")}
                    className={`flex items-center justify-between w-full px-3 py-2 border rounded-lg text-sm bg-white transition-colors ${
                      openDropdown === "entity"
                        ? "border-emerald-500 ring-2 ring-emerald-500"
                        : "border-gray-300 hover:border-emerald-400"
                    } ${entityType ? "text-gray-900" : "text-gray-400"}`}
                  >
                    <span className="truncate">{entityType || "Select entity type…"}</span>
                    <ChevronDown className={`w-4 h-4 text-gray-400 shrink-0 transition-transform duration-200 ${openDropdown === "entity" ? "rotate-180" : ""}`} />
                  </button>
                  {openDropdown === "entity" && (
                    <ul className="absolute z-50 left-0 top-full mt-1 w-full bg-white border border-gray-200 rounded-lg shadow-lg py-1 max-h-60 overflow-y-auto">
                      {ENTITY_TYPES.map((t) => (
                        <li key={t.value}>
                          <button
                            type="button"
                            onClick={() => { setEntityType(t.value); setOpenDropdown(null); }}
                            className={`flex items-center justify-between w-full px-3 py-2 text-sm text-left transition-colors ${
                              entityType === t.value ? "bg-blue-50 text-blue-700 font-medium" : "text-gray-700 hover:bg-gray-50"
                            }`}
                          >
                            <span>{t.label}</span>
                            {entityType === t.value && <Check className="w-3.5 h-3.5 text-blue-600 shrink-0" />}
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </div>

              {/* Sector */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Business Sector / Industry <span className="text-red-500">*</span>
                </label>
                <div ref={sectorRef} className="relative">
                  <button
                    type="button"
                    onClick={() => setOpenDropdown(openDropdown === "sector" ? null : "sector")}
                    className={`flex items-center justify-between w-full px-3 py-2 border rounded-lg text-sm bg-white transition-colors ${
                      openDropdown === "sector"
                        ? "border-emerald-500 ring-2 ring-emerald-500"
                        : "border-gray-300 hover:border-emerald-400"
                    } ${sector ? "text-gray-900" : "text-gray-400"}`}
                  >
                    <span className="truncate">{sector || "Select sector…"}</span>
                    <ChevronDown className={`w-4 h-4 text-gray-400 shrink-0 transition-transform duration-200 ${openDropdown === "sector" ? "rotate-180" : ""}`} />
                  </button>
                  {openDropdown === "sector" && (
                    <ul className="absolute z-50 left-0 top-full mt-1 w-full bg-white border border-gray-200 rounded-lg shadow-lg py-1 max-h-60 overflow-y-auto">
                      {SECTORS.map((s) => (
                        <li key={s.value}>
                          <button
                            type="button"
                            onClick={() => { setSector(s.value); setOpenDropdown(null); }}
                            className={`flex items-center justify-between w-full px-3 py-2 text-sm text-left transition-colors ${
                              sector === s.value ? "bg-blue-50 text-blue-700 font-medium" : "text-gray-700 hover:bg-gray-50"
                            }`}
                          >
                            <span>{s.label}</span>
                            {sector === s.value && <Check className="w-3.5 h-3.5 text-blue-600 shrink-0" />}
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </div>

              {/* Ownership */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Ownership Structure <span className="text-red-500">*</span>
                </label>
                <div ref={ownershipRef} className="relative">
                  <button
                    type="button"
                    onClick={() => setOpenDropdown(openDropdown === "ownership" ? null : "ownership")}
                    className={`flex items-center justify-between w-full px-3 py-2 border rounded-lg text-sm bg-white transition-colors ${
                      openDropdown === "ownership"
                        ? "border-emerald-500 ring-2 ring-emerald-500"
                        : "border-gray-300 hover:border-emerald-400"
                    } ${ownership ? "text-gray-900" : "text-gray-400"}`}
                  >
                    <span className="truncate">{ownership || "Select ownership structure…"}</span>
                    <ChevronDown className={`w-4 h-4 text-gray-400 shrink-0 transition-transform duration-200 ${openDropdown === "ownership" ? "rotate-180" : ""}`} />
                  </button>
                  {openDropdown === "ownership" && (
                    <ul className="absolute z-50 left-0 top-full mt-1 w-full bg-white border border-gray-200 rounded-lg shadow-lg py-1 max-h-60 overflow-y-auto">
                      {OWNERSHIP.map((o) => (
                        <li key={o.value}>
                          <button
                            type="button"
                            onClick={() => { setOwnership(o.value); setOpenDropdown(null); }}
                            className={`flex items-center justify-between w-full px-3 py-2 text-sm text-left transition-colors ${
                              ownership === o.value ? "bg-blue-50 text-blue-700 font-medium" : "text-gray-700 hover:bg-gray-50"
                            }`}
                          >
                            <span>{o.label}</span>
                            {ownership === o.value && <Check className="w-3.5 h-3.5 text-blue-600 shrink-0" />}
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </div>

              {/* Concern */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Specific Concern or Question
                  <span className="text-gray-400 font-normal ml-1">
                    (optional)
                  </span>
                </label>
                <textarea
                  value={concern}
                  onChange={(e) => setConcern(e.target.value.slice(0, 400))}
                  placeholder="e.g., We plan to hire foreign nationals as key officers. Is this allowed? Or: Do we need FDA approval for our product line?"
                  rows={3}
                  className="w-full border border-gray-300 text-gray-900 placeholder-gray-400 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-transparent resize-none"
                />
                <p className="text-xs text-gray-400 mt-1 text-right">
                  {concern.length}/400
                </p>
              </div>

              {/* Error */}
              {error && (
                <div className="flex items-start gap-2 bg-red-50 border border-red-200 rounded-lg p-3 text-sm text-red-700">
                  <XCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  {error}
                </div>
              )}

              {/* Submit */}
              <button
                type="submit"
                disabled={loading || !entityType || !sector || !ownership}
                className="w-full flex items-center justify-center gap-2 bg-emerald-600 hover:bg-emerald-700 disabled:bg-gray-300 disabled:cursor-not-allowed text-white font-semibold py-2.5 rounded-lg transition-colors text-sm"
              >
                {loading ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    Analyzing Philippine compliance requirements…
                  </>
                ) : (
                  <>
                    <ShieldCheck className="w-4 h-4" />
                    Check Compliance
                  </>
                )}
              </button>
            </form>
          </div>
        )}

        {/* Example scenarios */}
        {!result && !loading && !limitReached && (
          <div className="mt-5">
            <p className="text-xs font-semibold text-gray-400 uppercase tracking-wide mb-2">
              Example scenarios
            </p>
            <div className="flex flex-wrap gap-2">
              {[
                {
                  e: "Foreign Subsidiary",
                  s: "Retail / E-commerce",
                  o: "100% Foreign-owned",
                  c: "Can a 100% foreign-owned company operate a retail store in the Philippines?",
                },
                {
                  e: "Domestic Corporation",
                  s: "Professional Services / IT / Consulting",
                  o: "60% Filipino / 40% Foreign (standard mixed)",
                  c: "What are the minimum paid-up capital requirements?",
                },
                {
                  e: "Sole Proprietorship",
                  s: "Food & Beverage",
                  o: "100% Filipino-owned",
                  c: "What permits are required to open a small restaurant?",
                },
              ].map((ex) => (
                <button
                  key={ex.e}
                  onClick={() => {
                    setEntityType(ex.e);
                    setSector(ex.s);
                    setOwnership(ex.o);
                    setConcern(ex.c);
                  }}
                  className="text-xs bg-white border border-gray-200 hover:border-emerald-300 hover:text-emerald-700 text-gray-600 px-3 py-1.5 rounded-full transition-colors text-left"
                >
                  {ex.s} · {ex.e}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
