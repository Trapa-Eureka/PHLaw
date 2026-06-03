"use client";

import Link from "next/link";
import { useState } from "react";
import { ArrowLeft, FileText, ArrowRight, Lock } from "lucide-react";
import { FORM_TEMPLATES } from "@/data/formTemplates";

// ── 결제 활성화 플래그 ────────────────────────────────────────────────────
// 사업자 등록 완료 후 true 로 변경하면 전체 결제 흐름 활성화
const PAYMENT_ENABLED = false;

const TABS = [
  { key: "all", label: "All" },
  { key: "legal", label: "Legal" },
  { key: "business", label: "Business" },
  { key: "property", label: "Property" },
  { key: "employment", label: "Employment" },
] as const;

type TabKey = (typeof TABS)[number]["key"];

const CATEGORY_LABEL: Record<string, string> = {
  property: "Property",
  employment: "Employment",
  legal: "Legal",
  business: "Business",
};

const CATEGORY_COLOR: Record<string, string> = {
  property: "bg-emerald-100 text-emerald-700",
  employment: "bg-blue-100 text-blue-700",
  legal: "bg-violet-100 text-violet-700",
  business: "bg-orange-100 text-orange-700",
};

export default function FormsPage() {
  const [activeTab, setActiveTab] = useState<TabKey>("all");

  const filtered =
    activeTab === "all"
      ? FORM_TEMPLATES
      : FORM_TEMPLATES.filter((t) => t.category === activeTab);

  // 탭별 개수
  const counts = TABS.reduce<Record<string, number>>((acc, tab) => {
    acc[tab.key] =
      tab.key === "all"
        ? FORM_TEMPLATES.length
        : FORM_TEMPLATES.filter((t) => t.category === tab.key).length;
    return acc;
  }, {});

  return (
    <div className="min-h-screen bg-gray-50">
      <header className="fixed top-0 left-0 right-0 z-50 bg-white border-b border-gray-200 px-4 py-4">
        <div className="max-w-4xl mx-auto flex items-center gap-3">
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

      <div className="max-w-4xl mx-auto px-4 pt-32 pb-16">
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 text-sm text-gray-500 hover:text-blue-600 mb-6 transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to Search
        </Link>

        {/* 헤더 */}
        <div className="mb-6">
          <div className="flex items-center gap-3 mb-2">
            <FileText className="w-6 h-6 text-gray-700" />
            <h2 className="text-2xl font-bold text-gray-900">Legal Forms</h2>
          </div>
          <p className="text-sm text-gray-500 leading-relaxed">
            Philippine-compliant legal document templates. Fill in the details,
            preview, and download as PDF. All forms are based on current
            Philippine law.
          </p>
        </div>

        {/* 카테고리 탭 */}
        <div className="flex gap-1 mb-6 bg-gray-100 rounded-xl p-1 overflow-x-auto">
          {TABS.map((tab) => (
            <button
              key={tab.key}
              onClick={() => setActiveTab(tab.key)}
              className={`shrink-0 flex items-center gap-1.5 px-4 py-2 rounded-lg text-sm font-medium transition-all ${
                activeTab === tab.key
                  ? "bg-white text-gray-900 shadow-sm"
                  : "text-gray-500 hover:text-gray-700"
              }`}
            >
              {tab.label}
              <span
                className={`text-xs px-1.5 py-0.5 rounded-full ${
                  activeTab === tab.key
                    ? "bg-blue-100 text-blue-700"
                    : "bg-gray-200 text-gray-500"
                }`}
              >
                {counts[tab.key]}
              </span>
            </button>
          ))}
        </div>

        {/* Coming Soon 배너 — PAYMENT_ENABLED=false 일 때만 표시 */}
        {!PAYMENT_ENABLED && (
          <div className="bg-blue-50 border border-blue-200 rounded-xl px-5 py-4 mb-5 flex items-start gap-3">
            <Lock className="w-5 h-5 text-blue-500 shrink-0 mt-0.5" />
            <div>
              <p className="text-sm font-semibold text-blue-800 mb-0.5">
                Legal Forms — Coming Soon
              </p>
              <p className="text-xs text-blue-600 leading-relaxed">
                Document purchasing will be soon. You can browse the available
                templates below — purchasing will open shortly.
              </p>
            </div>
          </div>
        )}

        {/* 안내 배너 */}
        <div className="bg-amber-50 border border-amber-200 rounded-lg px-4 py-3 mb-6">
          <p className="text-xs text-amber-700 leading-relaxed">
            <strong>Disclaimer:</strong> These templates are for general
            reference only and do not constitute legal advice. For complex
            transactions, consult a licensed Philippine attorney. Documents may
            require notarization to be legally binding.
          </p>
        </div>

        {/* 서식 그리드 */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {filtered.map((template) => {
            const cardContent = (
              <>
                <div className="flex items-start justify-between gap-2 mb-3">
                  <span
                    className={`inline-block px-2 py-0.5 rounded text-xs font-medium ${CATEGORY_COLOR[template.category]}`}
                  >
                    {CATEGORY_LABEL[template.category]}
                  </span>
                  <div className="flex items-center gap-1.5">
                    <span className="text-sm font-bold text-gray-900">
                      ₱{template.price}
                    </span>
                    {!PAYMENT_ENABLED && (
                      <span className="text-xs font-medium text-blue-600 bg-blue-50 border border-blue-200 px-1.5 py-0.5 rounded">
                        Coming Soon
                      </span>
                    )}
                  </div>
                </div>

                <h3
                  className={`text-sm font-semibold mb-1 leading-snug ${
                    PAYMENT_ENABLED
                      ? "text-gray-900 group-hover:text-blue-700 transition-colors"
                      : "text-gray-500"
                  }`}
                >
                  {template.title}
                </h3>
                {template.titleFil && (
                  <p className="text-xs text-gray-400 mb-2 italic">
                    {template.titleFil}
                  </p>
                )}
                <p className="text-xs text-gray-400 leading-relaxed mb-3 line-clamp-2">
                  {template.description}
                </p>

                <div className="flex items-center justify-between">
                  <span className="text-xs text-gray-300 font-mono truncate mr-2">
                    {template.relatedLaw}
                  </span>
                  {PAYMENT_ENABLED ? (
                    <ArrowRight className="w-3.5 h-3.5 shrink-0 text-gray-300 group-hover:text-blue-500 transition-colors" />
                  ) : (
                    <Lock className="w-3.5 h-3.5 shrink-0 text-gray-300" />
                  )}
                </div>
              </>
            );

            return PAYMENT_ENABLED ? (
              <Link
                key={template.id}
                href={`/forms/${template.id}`}
                className="group block bg-white rounded-xl border border-gray-200 p-5 hover:border-blue-300 hover:shadow-sm transition-all"
              >
                {cardContent}
              </Link>
            ) : (
              <div
                key={template.id}
                className="block bg-white rounded-xl border border-gray-200 p-5 opacity-60 cursor-not-allowed select-none"
              >
                {cardContent}
              </div>
            );
          })}
        </div>

        {filtered.length === 0 && (
          <p className="text-sm text-gray-400 text-center py-16">
            No forms in this category yet.
          </p>
        )}

        {/* 하단 안내 */}
        <p className="text-xs text-gray-400 text-center mt-10">
          Need a form not listed here?{" "}
          <Link href="/contact" className="text-blue-500 hover:underline">
            Contact us
          </Link>{" "}
          and we&apos;ll add it.
        </p>
      </div>
    </div>
  );
}
