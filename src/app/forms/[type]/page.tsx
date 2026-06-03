"use client";

import { useState, use } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, ChevronRight, AlertTriangle, Lock } from "lucide-react";
import { FORM_TEMPLATES } from "@/data/formTemplates";
import type { FormField } from "@/data/formTemplates";

// forms/page.tsx 와 동일한 플래그 — 한 곳에서만 관리하려면 lib/config.ts 로 분리 가능
const PAYMENT_ENABLED = false

export default function FormInputPage({
  params,
}: {
  params: Promise<{ type: string }>;
}) {
  const { type } = use(params);
  const router = useRouter();
  const template = FORM_TEMPLATES.find((t) => t.id === type);

  const [values, setValues] = useState<Record<string, string>>({});
  const [errors, setErrors] = useState<Record<string, string>>({});

  if (!template) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center">
          <p className="text-gray-500 mb-4">Form template not found.</p>
          <Link href="/forms" className="text-blue-600 hover:underline text-sm">
            ← Back to Forms
          </Link>
        </div>
      </div>
    );
  }

  // 결제 비활성화 상태 — Coming Soon 화면
  if (!PAYMENT_ENABLED) {
    return (
      <div className="min-h-screen bg-gray-50">
        <div className="max-w-2xl mx-auto px-4 pt-20 pb-16">
          <Link
            href="/forms"
            className="inline-flex items-center gap-1.5 text-sm text-gray-500 hover:text-blue-600 mb-8 transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            Back to Forms
          </Link>

          <div className="bg-white rounded-2xl border border-blue-200 p-8 text-center">
            <div className="w-14 h-14 bg-blue-50 rounded-full flex items-center justify-center mx-auto mb-5">
              <Lock className="w-7 h-7 text-blue-500" />
            </div>
            <h2 className="text-xl font-bold text-gray-900 mb-2">Coming Soon</h2>
            <p className="text-sm text-gray-500 mb-1 font-medium">{template.title}</p>
            {template.titleFil && (
              <p className="text-xs text-gray-400 italic mb-4">{template.titleFil}</p>
            )}
            <p className="text-sm text-gray-500 leading-relaxed mb-6 max-w-sm mx-auto">
              Document purchasing will be available once business registration is complete.
              This template will open for purchase shortly.
            </p>
            <Link
              href="/forms"
              className="inline-flex items-center gap-2 bg-blue-600 text-white text-sm font-semibold px-5 py-2.5 rounded-xl hover:bg-blue-700 transition-colors"
            >
              <ArrowLeft className="w-4 h-4" />
              Browse All Templates
            </Link>
          </div>
        </div>
      </div>
    );
  }

  function handleChange(fieldId: string, value: string) {
    setValues((prev) => ({ ...prev, [fieldId]: value }));
    if (errors[fieldId])
      setErrors((prev) => {
        const n = { ...prev };
        delete n[fieldId];
        return n;
      });
  }

  function validate(): boolean {
    const newErrors: Record<string, string> = {};
    for (const field of template!.fields) {
      if (field.required && (!values[field.id] || !values[field.id].trim())) {
        newErrors[field.id] = "This field is required.";
      }
    }
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  }

  function handlePreview() {
    if (!validate()) {
      const firstError = document.querySelector("[data-error]");
      firstError?.scrollIntoView({ behavior: "smooth", block: "center" });
      return;
    }
    const encoded = encodeURIComponent(JSON.stringify(values));
    router.push(`/forms/${type}/preview?data=${encoded}`);
  }

  return (
    <div className="min-h-screen bg-gray-50">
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

      <div className="max-w-3xl mx-auto px-4 pt-32 pb-16">
        {/* 브레드크럼 */}
        <div className="flex items-center gap-1.5 text-sm text-gray-400 mb-6">
          <Link href="/forms" className="hover:text-blue-600 transition-colors">
            Legal Forms
          </Link>
          <ChevronRight className="w-3.5 h-3.5" />
          <span className="text-gray-700">{template.title}</span>
        </div>

        {/* 헤더 */}
        <div className="mb-6">
          <div className="flex items-center justify-between mb-1">
            <h2 className="text-xl font-bold text-gray-900">
              {template.title}
            </h2>
            <span className="text-sm font-bold text-gray-900">
              ₱{template.price}
            </span>
          </div>
          <p className="text-xs text-gray-500">{template.relatedLaw}</p>
        </div>

        {/* 면책 */}
        <div className="flex items-start gap-2 bg-amber-50 border border-amber-200 rounded-lg px-4 py-3 mb-8">
          <AlertTriangle className="w-4 h-4 text-amber-500 shrink-0 mt-0.5" />
          <p className="text-xs text-amber-700 leading-relaxed">
            Fill in all fields accurately. The generated document is a template
            — have it reviewed by a licensed attorney before signing.
          </p>
        </div>

        {/* 폼 필드 */}
        <div className="space-y-5">
          {template.fields.map((field: FormField) => (
            <div
              key={field.id}
              data-error={errors[field.id] ? "true" : undefined}
            >
              <label className="block text-sm font-medium text-gray-700 mb-1">
                {field.label}
                {field.required && <span className="text-red-500 ml-1">*</span>}
              </label>

              {field.hint && (
                <p className="text-xs text-gray-400 mb-1.5">{field.hint}</p>
              )}

              {field.type === "textarea" ? (
                <textarea
                  value={values[field.id] ?? ""}
                  onChange={(e) => handleChange(field.id, e.target.value)}
                  placeholder={field.placeholder}
                  rows={3}
                  className={`w-full px-3 py-2 text-sm border rounded-lg outline-none transition-colors resize-none text-gray-900 placeholder-gray-400
                    ${
                      errors[field.id]
                        ? "border-red-300 focus:border-red-500 bg-red-50"
                        : "border-gray-200 focus:border-blue-400 bg-white"
                    }`}
                />
              ) : field.type === "select" ? (
                <select
                  value={values[field.id] ?? ""}
                  onChange={(e) => handleChange(field.id, e.target.value)}
                  className={`w-full px-3 py-2 text-sm border rounded-lg outline-none transition-colors text-gray-900 placeholder-gray-400
                    ${
                      errors[field.id]
                        ? "border-red-300 focus:border-red-500 bg-red-50"
                        : "border-gray-200 focus:border-blue-400 bg-white"
                    }`}
                >
                  <option value="">— Select —</option>
                  {field.options?.map((opt) => (
                    <option key={opt} value={opt}>
                      {opt}
                    </option>
                  ))}
                </select>
              ) : (
                <input
                  type={field.type}
                  value={values[field.id] ?? ""}
                  onChange={(e) => handleChange(field.id, e.target.value)}
                  placeholder={field.placeholder}
                  className={`w-full px-3 py-2 text-sm border rounded-lg outline-none transition-colors text-gray-900 placeholder-gray-400
                    ${
                      errors[field.id]
                        ? "border-red-300 focus:border-red-500 bg-red-50"
                        : "border-gray-200 focus:border-blue-400 bg-white"
                    }`}
                />
              )}

              {errors[field.id] && (
                <p className="text-xs text-red-500 mt-1">{errors[field.id]}</p>
              )}
            </div>
          ))}
        </div>

        {/* 미리보기 버튼 */}
        <div className="mt-10 flex items-center justify-between">
          <Link
            href="/forms"
            className="inline-flex items-center gap-1.5 text-sm text-gray-400 hover:text-gray-600 transition-colors"
          >
            <ArrowLeft className="w-4 h-4" />
            Back
          </Link>
          <button
            onClick={handlePreview}
            className="inline-flex items-center gap-2 px-6 py-2.5 rounded-lg bg-gray-900 text-white text-sm font-medium hover:bg-gray-700 transition-colors"
          >
            Preview Document
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );
}
