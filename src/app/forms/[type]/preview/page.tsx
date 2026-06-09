"use client";

import { use, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  AlertTriangle,
  CheckCircle,
  Send,
  User,
  Lock,
} from "lucide-react";

const PAYMENT_ENABLED = false
import { FORM_TEMPLATES } from "@/data/formTemplates";
import { HTML_BUILDERS, PRINT_CSS, sanitizeFormValues } from "@/data/formHtmlTemplates";
import { createClient } from "@/lib/supabase/client";
import type { User as SupabaseUser } from "@supabase/supabase-js";
import type { FormValues } from "@/lib/formRenderer";

type Step = "auth-check" | "payment" | "submitted";

export default function FormPreviewPage({
  params,
  searchParams,
}: {
  params: Promise<{ type: string }>;
  searchParams: Promise<{ data?: string }>;
}) {
  const { type } = use(params);
  const { data } = use(searchParams);

  const router = useRouter();
  const template = FORM_TEMPLATES.find((t) => t.id === type);
  const builder = HTML_BUILDERS[type];

  // 결제 비활성화 안전망 — URL 직접 접근 차단
  if (!PAYMENT_ENABLED) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center px-4">
        <div className="bg-white rounded-2xl border border-blue-200 p-8 text-center max-w-sm w-full">
          <div className="w-12 h-12 bg-blue-50 rounded-full flex items-center justify-center mx-auto mb-4">
            <Lock className="w-6 h-6 text-blue-500" />
          </div>
          <h2 className="text-lg font-bold text-gray-900 mb-2">Coming Soon</h2>
          <p className="text-sm text-gray-500 leading-relaxed mb-5">
            Document purchasing is not yet available.
            Business registration is in progress — this will open shortly.
          </p>
          <Link
            href="/forms"
            className="inline-flex items-center gap-2 bg-blue-600 text-white text-sm font-semibold px-5 py-2.5 rounded-xl hover:bg-blue-700 transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            Back to Forms
          </Link>
        </div>
      </div>
    );
  }

  const [user, setUser] = useState<SupabaseUser | null>(null);
  const [step, setStep] = useState<Step>("auth-check");
  const [docHtml, setDocHtml] = useState("");
  const [gcashRef, setGcashRef] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  // ── 로그인 체크 ──────────────────────────────────────
  useEffect(() => {
    // M24: mounted 플래그 — 언마운트 후 setState/router.push 호출 방지
    // (Supabase auth API는 AbortSignal 미지원)
    let mounted = true;
    const supabase = createClient();
    supabase.auth.getUser().then(({ data: { user: u } }) => {
      if (!mounted) return;
      if (!u) {
        // 비로그인 → 로그인 페이지로 (현재 URL을 next로 보존)
        const current = `/forms/${type}/preview${data ? `?data=${data}` : ""}`;
        router.push(`/login?next=${encodeURIComponent(current)}`);
        return;
      }
      setUser(u);
      setStep("payment");
    });
    return () => { mounted = false; };
  }, [type, data, router]);

  // ── 문서 HTML 빌드 ────────────────────────────────────
  useEffect(() => {
    if (!data || !builder) return;
    try {
      const rawValues: FormValues = JSON.parse(decodeURIComponent(data));
      // XSS: HTML 삽입 전 모든 사용자 입력값 이스케이프
      const values = sanitizeFormValues(rawValues);
      setDocHtml(builder(values));
    } catch {
      setDocHtml("<p>Error rendering document preview.</p>");
    }
  }, [data, builder]);

  // ── 결제 제출 ─────────────────────────────────────────
  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!gcashRef.trim() || loading) return;
    setError("");
    setLoading(true);

    try {
      const formData = data ? JSON.parse(decodeURIComponent(data)) : null;
      const res = await fetch("/api/payment/submit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          form_type: type,
          gcash_ref: gcashRef.trim(),
          form_data: formData,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error ?? "Submission failed.");
      } else {
        setStep("submitted");
      }
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  if (!template || !builder) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <p className="text-gray-500 mb-4">Template not found.</p>
          <Link href="/forms" className="text-blue-600 hover:underline text-sm">
            ← Back to Forms
          </Link>
        </div>
      </div>
    );
  }

  // 로그인 확인 중
  if (step === "auth-check") {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="w-6 h-6 border-2 border-blue-600 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  // 결제 제출 완료
  if (step === "submitted") {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center px-4">
        <div className="max-w-sm w-full bg-white rounded-xl border border-gray-200 p-8 text-center">
          <CheckCircle className="w-12 h-12 text-green-500 mx-auto mb-4" />
          <h2 className="text-lg font-bold text-gray-900 mb-2">
            Payment Submitted!
          </h2>
          <p className="text-sm text-gray-500 leading-relaxed mb-6">
            We've received your GCash reference number and will verify your
            payment. You'll get an email once it's approved — usually within a
            few hours.
          </p>
          <Link
            href="/account"
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-gray-900 text-white text-sm font-medium hover:bg-gray-700 transition-colors"
          >
            View My Account →
          </Link>
          <p className="text-xs text-gray-400 mt-4">
            Questions?{" "}
            <a
              href="mailto:1982gaya@gmail.com"
              className="text-blue-500 hover:underline"
            >
              Contact us
            </a>
          </p>
        </div>
      </div>
    );
  }

  return (
    <>
      <style>{PRINT_CSS}</style>

      <div className="min-h-screen bg-gray-50">
        <header className="fixed top-0 left-0 right-0 z-50 bg-white border-b border-gray-200 px-4 py-4">
          <div className="max-w-4xl mx-auto flex items-center justify-between gap-3">
            <Link href="/" className="hover:opacity-75 transition-opacity">
              <h1 className="text-xl font-bold text-gray-900 leading-tight">
                PH-Law
              </h1>
              <p className="text-xs text-gray-500">
                Philippine Laws, Cases & Issuances
              </p>
            </Link>
            {user && (
              <div className="flex items-center gap-1.5 text-xs text-gray-500">
                <User className="w-3.5 h-3.5" />
                {user.email}
              </div>
            )}
          </div>
        </header>

        <div className="max-w-4xl mx-auto px-4 pt-32 pb-16">
          <Link
            href={`/forms/${type}`}
            className="inline-flex items-center gap-1.5 text-sm text-gray-500 hover:text-blue-600 mb-6 transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            Edit Details
          </Link>

          <div className="flex flex-col lg:flex-row gap-6">
            {/* 좌: 결제 패널 */}
            <div className="lg:w-80 shrink-0">
              <div className="bg-white rounded-xl border border-gray-200 p-5 sticky top-28">
                <h2 className="text-sm font-bold text-gray-900 mb-0.5">
                  {template.title}
                </h2>
                <p className="text-xs text-gray-400 mb-4">
                  {template.relatedLaw}
                </p>

                <div className="text-2xl font-bold text-gray-900 mb-4">
                  ₱{template.price}
                </div>

                {/* 면책 */}
                <div className="flex items-start gap-2 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2.5 mb-5">
                  <AlertTriangle className="w-3.5 h-3.5 text-amber-500 shrink-0 mt-0.5" />
                  <p className="text-xs text-amber-700 leading-relaxed">
                    Template only. Have it reviewed by a licensed attorney
                    before signing.
                  </p>
                </div>

                {/* GCash 결제 안내 */}
                <div className="border border-gray-200 rounded-lg p-4 mb-4">
                  <p className="text-xs font-semibold text-gray-700 mb-3">
                    Payment via GCash
                  </p>
                  <ol className="text-xs text-gray-500 space-y-1.5 list-decimal list-inside mb-4">
                    <li>Open GCash → Send Money</li>
                    <li>
                      Number:{" "}
                      <span className="font-mono font-semibold text-gray-800">
                        0969-170-8122
                      </span>
                    </li>
                    <li>
                      Amount: <strong>₱{template.price}</strong>
                    </li>
                    <li>
                      Note:{" "}
                      <span className="font-mono text-xs bg-gray-100 px-1 rounded">
                        PHLAW-{type.toUpperCase()}
                      </span>
                    </li>
                    <li>Enter the reference number below</li>
                  </ol>
                  <p className="text-xs text-gray-400">
                    GCash number will be shown here after setup.
                  </p>
                </div>

                {/* GCash 참조번호 입력 */}
                <form onSubmit={handleSubmit} className="space-y-3">
                  {error && (
                    <div className="flex items-start gap-2 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
                      <AlertTriangle className="w-3.5 h-3.5 text-red-500 shrink-0 mt-0.5" />
                      <p className="text-xs text-red-700">{error}</p>
                    </div>
                  )}
                  <div>
                    <label className="block text-xs font-medium text-gray-700 mb-1">
                      GCash Reference No.{" "}
                      <span className="text-red-500">*</span>
                    </label>
                    <input
                      type="text"
                      value={gcashRef}
                      onChange={(e) =>
                        setGcashRef(e.target.value.toUpperCase())
                      }
                      placeholder="e.g. 1234567890"
                      required
                      minLength={6}
                      className="w-full px-3 py-2 text-sm border border-gray-200 rounded-lg outline-none focus:border-blue-400 font-mono transition-colors"
                    />
                    <p className="text-xs text-gray-400 mt-1">
                      Found in GCash → Transaction History
                    </p>
                  </div>

                  <button
                    type="submit"
                    disabled={loading || !gcashRef.trim()}
                    className="w-full inline-flex items-center justify-center gap-2 py-2.5 rounded-lg bg-blue-600 text-white text-sm font-medium hover:bg-blue-700 disabled:opacity-50 transition-colors"
                  >
                    {loading ? (
                      <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                    ) : (
                      <Send className="w-4 h-4" />
                    )}
                    {loading ? "Submitting…" : "Submit Payment"}
                  </button>
                </form>

                <p className="text-xs text-gray-400 text-center mt-4 leading-relaxed">
                  After verification (a few hours), you'll receive an email and
                  can download from{" "}
                  <Link
                    href="/account"
                    className="text-blue-500 hover:underline"
                  >
                    My Account
                  </Link>
                  .
                </p>
              </div>
            </div>

            {/* 우: 문서 미리보기 (흐림) */}
            <div className="flex-1 min-w-0">
              <p className="text-xs text-gray-400 mb-3 text-center">
                Document preview — blurred until payment is verified
              </p>
              <div className="relative rounded-xl overflow-hidden border border-gray-200 pointer-events-none select-none">
                <div className="absolute inset-0 bg-white/75 backdrop-blur-sm z-10 flex items-center justify-center">
                  <p className="text-sm font-medium text-gray-500 bg-white border border-gray-200 rounded-lg px-4 py-2">
                    Complete payment to download
                  </p>
                </div>
                <div
                  className="page-wrapper"
                  dangerouslySetInnerHTML={{ __html: docHtml }}
                />
              </div>
            </div>
          </div>
        </div>
      </div>
    </>
  );
}
