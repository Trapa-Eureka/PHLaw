"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { X, Send } from "lucide-react";

/**
 * 메인 페이지 접속 시 자동으로 뜨는 피드백 안내 팝업.
 *
 * 노출 규칙:
 * - 기본적으로 접속(새로고침 포함)할 때마다 노출
 * - "Don't show again today" 체크 후 닫으면 12시간 동안 숨김 (localStorage 타임스탬프)
 */

const HIDE_UNTIL_KEY = "ph_feedback_hide_until"; // localStorage — 이 시각(ms)까지 숨김
const HIDE_DURATION_MS = 12 * 60 * 60 * 1000;    // 12시간

export default function FeedbackWelcomeModal() {
  const [open, setOpen] = useState(false);
  const [dontShowToday, setDontShowToday] = useState(false);

  // 마운트 시 노출 여부 판단 — 12시간 숨김 기간이 아니면 매번 노출
  useEffect(() => {
    try {
      const hideUntil = Number(localStorage.getItem(HIDE_UNTIL_KEY) ?? 0);
      if (hideUntil && Date.now() < hideUntil) return; // 숨김 기간 내
    } catch {
      // 스토리지 접근 불가(프라이빗 모드 등) — 그냥 노출
    }
    const t = setTimeout(() => setOpen(true), 450); // 살짝 지연 후 부드럽게 등장
    return () => clearTimeout(t);
  }, []);

  // 열려 있는 동안 배경 스크롤 잠금 + ESC 닫기
  useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = prev;
      window.removeEventListener("keydown", onKey);
    };
  }, [open]);

  function close() {
    setOpen(false);
  }

  // 체크하는 즉시 12시간 숨김 저장 후 자동으로 닫기
  function handleDontShowToday() {
    setDontShowToday(true);
    try {
      localStorage.setItem(HIDE_UNTIL_KEY, String(Date.now() + HIDE_DURATION_MS));
    } catch {
      /* 스토리지 접근 불가 시 무시 */
    }
    setOpen(false);
  }

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center px-4 bg-gray-900/50 backdrop-blur-sm animate-[fadeIn_150ms_ease-out]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="feedback-welcome-title"
      onClick={close}
    >
      <div
        className="relative w-full max-w-md bg-white rounded-2xl shadow-2xl ring-1 ring-black/5 p-6 sm:p-7 animate-[popIn_200ms_cubic-bezier(0.16,1,0.3,1)]"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          onClick={close}
          aria-label="Close"
          className="absolute top-3.5 right-3.5 grid place-items-center w-8 h-8 rounded-full text-gray-400 hover:text-gray-600 hover:bg-gray-100 transition-colors"
        >
          <X className="w-[18px] h-[18px]" />
        </button>

        {/* 헤더 */}
        <div className="mb-4">
          <h2
            id="feedback-welcome-title"
            className="text-lg font-bold text-gray-900 leading-tight"
          >
            Feedback Welcome
          </h2>
          <p className="text-xs text-gray-400 mt-0.5">
            We&apos;d love to hear from you
          </p>
        </div>

        <p className="text-sm text-gray-600 leading-relaxed">
          Have suggestions, feature requests, or issues to report? Reach out
          anytime — your input shapes PH-Law.
        </p>

        {/* CTA — Contact 페이지 버튼 */}
        <Link
          href="/contact"
          onClick={close}
          className="mt-4 flex items-center justify-center gap-2 w-full py-2.5 rounded-xl bg-blue-600 text-white text-sm font-semibold hover:bg-blue-700 active:bg-blue-800 transition-colors"
        >
          <Send className="w-4 h-4" />
          Go to Contact page
        </Link>

        <p className="text-xs text-gray-400 text-center mt-2.5">
          or email{" "}
          <a
            href="mailto:1982gaya@gmail.com"
            className="text-blue-600 hover:text-blue-700 underline underline-offset-2"
          >
            1982gaya@gmail.com
          </a>
        </p>

        {/* 12시간 숨김 옵션 */}
        <div className="border-t border-gray-100 mt-5 pt-4">
          <label className="flex items-center gap-2.5 text-sm text-gray-500 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={dontShowToday}
              onChange={(e) => {
                if (e.target.checked) handleDontShowToday();
              }}
              className="w-4 h-4 rounded border-gray-300 text-blue-600 focus:ring-blue-500 focus:ring-offset-0 cursor-pointer"
            />
            Don&apos;t show again today
            <span className="text-xs text-gray-400">(hides for 12 hours)</span>
          </label>
        </div>
      </div>
    </div>
  );
}
