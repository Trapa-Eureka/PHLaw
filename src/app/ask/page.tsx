"use client";

import { useState, useRef, useEffect } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  Send,
  Scale,
  FileText,
  Lightbulb,
  AlertTriangle,
  LogIn,
  ImagePlus,
  X,
} from "lucide-react";
import AiFeedback from "@/components/AiFeedback";

type Citation = {
  type: "law" | "case" | "admin_issuance";
  id: string;
  title: string;
  refNo: string | null;
};

const MAX_IMAGES = 3;
const MAX_SIZE_MB = 4;
const ALLOWED_TYPES = ["image/jpeg", "image/png", "image/webp"] as const;
type AllowedType = (typeof ALLOWED_TYPES)[number];

type ImageFile = { file: File; preview: string };

function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve((reader.result as string).split(",")[1]);
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

const EXAMPLE_QUESTIONS = [
  "Can a landlord increase rent more than 7% per year?",
  "What are the grounds for annulment of marriage in the Philippines?",
  "How long can a foreigner stay in the Philippines without a visa?",
  "What is the minimum wage under Philippine labor law?",
  "Can a foreigner own land in the Philippines?",
  "What are the penalties for cyberlibel under RA 10175?",
];

export default function AskPage() {
  const [question, setQuestion] = useState("");
  const [answer, setAnswer] = useState("");
  const [answerRefId, setAnswerRefId] = useState<string | null>(null);
  const [citations, setCitations] = useState<Citation[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [asked, setAsked] = useState(false);
  const [remaining, setRemaining] = useState<number | null>(null);
  const [limit, setLimit] = useState<number>(10);
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [limitReached, setLimitReached] = useState(false);
  const [quotaLoading, setQuotaLoading] = useState(true);

  useEffect(() => {
    // M15: AbortController — 언마운트 후 setState 호출 방지
    const controller = new AbortController();
    fetch("/api/ask/quota", { cache: "no-store", signal: controller.signal })
      .then((r) => r.json())
      .then((data) => {
        if (data.remaining !== null) {
          setRemaining(data.remaining);
          setLimit(data.limit ?? 10);
          setIsLoggedIn(data.isLoggedIn ?? false);
          if (data.remaining === 0) setLimitReached(true);
        }
      })
      .catch((e) => {
        if (e.name !== "AbortError") console.error("[ask/quota]", e);
      })
      .finally(() => {
        if (!controller.signal.aborted) setQuotaLoading(false);
      });
    return () => controller.abort();
  }, []);

  const [images, setImages] = useState<ImageFile[]>([]);
  const [imageErrors, setImageErrors] = useState<string[]>([]);
  const fileInputRef = useRef<HTMLInputElement>(null);

  function handleImageAdd(files: FileList | null) {
    if (!files) return;
    const errors: string[] = [];
    const toAdd: ImageFile[] = [];

    for (const file of Array.from(files)) {
      if (images.length + toAdd.length >= MAX_IMAGES) {
        errors.push(`Maximum ${MAX_IMAGES} images allowed.`);
        break;
      }
      if (!ALLOWED_TYPES.includes(file.type as AllowedType)) {
        errors.push(
          `"${file.name}": Unsupported format. Please use JPG, PNG, or WEBP.`,
        );
        continue;
      }
      if (file.size > MAX_SIZE_MB * 1024 * 1024) {
        errors.push(`"${file.name}": Exceeds ${MAX_SIZE_MB}MB limit.`);
        continue;
      }
      toAdd.push({ file, preview: URL.createObjectURL(file) });
    }

    setImageErrors(errors);
    setImages((prev) => [...prev, ...toAdd]);
    if (fileInputRef.current) fileInputRef.current.value = "";
  }

  function handleImageRemove(idx: number) {
    setImages((prev) => {
      URL.revokeObjectURL(prev[idx].preview);
      return prev.filter((_, i) => i !== idx);
    });
    setImageErrors([]);
  }

  async function handleAsk() {
    if (!question.trim() || loading) return;
    setLoading(true);
    setError("");
    setAnswer("");
    setCitations([]);
    setAsked(true);
    setLimitReached(false);

    try {
      const imagePayload = await Promise.all(
        images.map(async (img) => ({
          data: await fileToBase64(img.file),
          mediaType: img.file.type as AllowedType,
        })),
      );

      const res = await fetch("/api/ask", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          question: question.trim(),
          images: imagePayload,
        }),
      });
      const data = await res.json();

      if (res.status === 429 && data.error === "daily_limit") {
        setLimitReached(true);
        setLimit(data.limit ?? 10);
        setIsLoggedIn(data.isLoggedIn ?? false);
        setRemaining(0);
      } else if (!res.ok) {
        setError(data.error ?? "Something went wrong.");
      } else {
        setAnswer(data.answer);
        setAnswerRefId(data.savedId ?? null);
        setCitations(data.citations ?? []);
        setRemaining(data.remaining ?? null);
        setLimit(data.limit ?? 10);
        setIsLoggedIn(data.isLoggedIn ?? false);
      }
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <header className="fixed top-0 left-0 right-0 z-50 bg-white border-b border-gray-200 px-4 py-4">
        <div className="max-w-3xl mx-auto flex items-center gap-3">
          <Link href="/" className="hover:opacity-75 transition-opacity">
            <h1 className="text-xl font-bold text-gray-900 leading-tight">
              PHLaw
            </h1>
            <p className="text-xs text-gray-500">
              Philippine Laws, Cases & Issuances
            </p>
          </Link>
        </div>
      </header>

      <div className="max-w-3xl mx-auto px-4 pt-32 pb-16">
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 text-sm text-gray-500 hover:text-blue-600 mb-6 transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to Search
        </Link>

        {/* 헤더 */}
        <div className="mb-8">
          <div className="flex items-center gap-3 mb-2">
            <Lightbulb className="w-6 h-6 text-amber-500" />
            <h2 className="text-2xl font-bold text-gray-900">Ask</h2>
            <span className="text-xs bg-amber-100 text-amber-700 px-2 py-0.5 rounded font-medium">
              Beta
            </span>
          </div>
          <p className="text-sm text-gray-500">
            Ask questions about Philippine law in plain English. Answers are
            based on laws and cases in the PHLaw database.
          </p>
        </div>

        {/* 면책 배너 */}
        <div className="flex items-start gap-2.5 bg-amber-50 border border-amber-200 rounded-lg px-4 py-3 mb-6">
          <AlertTriangle className="w-4 h-4 text-amber-500 shrink-0 mt-0.5" />
          <p className="text-xs text-amber-700 leading-relaxed">
            <strong>Not legal advice.</strong> AI answers are for general
            information only. For your specific situation, consult a licensed
            Philippine attorney.
            <br />
            <strong>PHLaw</strong> is an independent project and is not affiliated with or endorsed by
            any Philippine government agency, court, law firm, or bar organization.
          </p>
        </div>

        <div className="flex items-start gap-2.5 bg-amber-50 border border-amber-200 rounded-lg px-4 py-3 mb-6">
          <AlertTriangle className="w-4 h-4 text-amber-500 shrink-0 mt-0.5" />
          <p className="text-xs text-amber-700 leading-relaxed">
            Please do not submit names, addresses, phone numbers, license numbers,
            tax information, medical information, or confidential case details.
          </p>
        </div>

        {/* 일일 제한 도달 시 CTA */}
        {limitReached && (
          <div className="bg-blue-50 border border-blue-200 rounded-xl px-5 py-5 mb-6">
            <div className="flex items-center gap-2 mb-2">
              <LogIn className="w-4 h-4 text-blue-600" />
              <p className="text-sm font-semibold text-blue-800">
                {isLoggedIn
                  ? `You've used all ${limit} free questions today.`
                  : `You've used all ${limit} free questions today.`}
              </p>
            </div>
            <p className="text-xs text-blue-700 mb-4 leading-relaxed">
              {isLoggedIn
                ? "Your daily allowance resets at midnight. Come back tomorrow for more questions."
                : `Sign up for free to get ${LIMIT_LOGGEDIN} questions per day — more than 3× the free limit.`}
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

        {/* 질문 입력 */}
        <div className="bg-white rounded-xl border border-gray-200 p-4 mb-6">
          {/* Quota 배지 — 로딩 완료 후 & 횟수 정보 있을 때만 표시 */}
          {!quotaLoading && remaining !== null && !limitReached && (
            <div className="flex justify-end mb-3">
              <span
                className={`inline-flex items-center gap-1 text-xs font-medium px-2.5 py-1 rounded-full ${
                  remaining === 0
                    ? "bg-red-100 text-red-700"
                    : remaining === 1
                      ? "bg-amber-100 text-amber-700"
                      : "bg-gray-100 text-gray-500"
                }`}
              >
                <span className="w-1.5 h-1.5 rounded-full bg-current opacity-70" />
                {isLoggedIn
                  ? `${remaining} question${remaining !== 1 ? "s" : ""} left today`
                  : `${remaining} question${remaining !== 1 ? "s" : ""} left today · guest`}
              </span>
            </div>
          )}
          <textarea
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) handleAsk();
            }}
            placeholder="e.g., Can a landlord increase rent more than 7% per year?"
            className="w-full text-sm text-gray-900 placeholder-gray-400 resize-none border-none outline-none leading-relaxed"
            rows={3}
            maxLength={500}
          />

          {/* 이미지 미리보기 */}
          {images.length > 0 && (
            <div className="flex flex-wrap gap-2 mt-3 pt-3 border-t border-gray-100">
              {images.map((img, i) => (
                <div
                  key={`${img.file.name}-${i}`}
                  className="relative w-16 h-16 rounded-lg overflow-hidden border border-gray-200 shrink-0"
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={img.preview}
                    alt={img.file.name}
                    className="w-full h-full object-cover"
                  />
                  <button
                    type="button"
                    onClick={() => handleImageRemove(i)}
                    className="absolute top-0.5 right-0.5 w-4 h-4 bg-black/60 hover:bg-black/80 rounded-full flex items-center justify-center transition-colors"
                  >
                    <X className="w-2.5 h-2.5 text-white" />
                  </button>
                </div>
              ))}
            </div>
          )}

          {/* 이미지 에러 메시지 */}
          {imageErrors.length > 0 && (
            <div className="mt-2 space-y-0.5">
              {imageErrors.map((err, i) => (
                <p
                  key={`err-${i}-${err.slice(0, 15)}`}
                  className="text-xs text-red-500"
                >
                  {err}
                </p>
              ))}
            </div>
          )}

          <div className="flex items-center justify-between mt-3 pt-3 border-t border-gray-100">
            <div className="flex items-center gap-3">
              <span className="text-xs text-gray-400">
                {question.length}/500 · Cmd+Enter to send
              </span>
              {/* 이미지 업로드 버튼 */}
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                disabled={images.length >= MAX_IMAGES}
                className="inline-flex items-center gap-1 text-xs text-gray-400 hover:text-amber-600 disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
                title={`Attach image (max ${MAX_IMAGES}, ${MAX_SIZE_MB}MB, JPG/PNG/WEBP)`}
              >
                <ImagePlus className="w-4.5 h-4.5" />
                {images.length > 0 && (
                  <span>
                    {images.length}/{MAX_IMAGES}
                  </span>
                )}
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                multiple
                className="hidden"
                onChange={(e) => handleImageAdd(e.target.files)}
              />
            </div>
            <button
              onClick={handleAsk}
              disabled={!question.trim() || loading}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-gray-900 text-white text-xs font-medium hover:bg-gray-700 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
            >
              {loading ? (
                <div className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />
              ) : (
                <Send className="w-3.5 h-3.5" />
              )}
              {loading ? "Thinking…" : "Ask"}
            </button>
          </div>
        </div>

        {/* 예시 질문 */}
        {!asked && (
          <div>
            <p className="text-xs font-semibold text-gray-400 uppercase tracking-wide mb-3">
              Example Questions
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {EXAMPLE_QUESTIONS.map((q) => (
                <button
                  key={q}
                  onClick={() => setQuestion(q)}
                  className="text-left text-xs text-gray-600 bg-white border border-gray-200 rounded-lg px-3 py-2.5 hover:border-blue-300 hover:text-blue-700 transition-all leading-relaxed"
                >
                  {q}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* 로딩 */}
        {loading && (
          <div className="bg-white rounded-xl border border-gray-200 p-6 text-center">
            <div className="w-6 h-6 border-2 border-amber-500 border-t-transparent rounded-full animate-spin mx-auto mb-3" />
            <p className="text-sm text-gray-400">
              Searching Philippine laws and cases…
            </p>
          </div>
        )}

        {/* 에러 */}
        {error && (
          <div className="bg-red-50 border border-red-200 rounded-xl px-4 py-3">
            <p className="text-sm text-red-700">{error}</p>
          </div>
        )}

        {/* 답변 */}
        {answer && (
          <div className="space-y-4">
            <div className="bg-white rounded-xl border border-gray-200 p-6">
              <div className="flex items-center gap-2 mb-4">
                <Lightbulb className="w-4 h-4 text-amber-500" />
                <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide">
                  AI Answer
                </p>
              </div>
              <p className="text-sm text-gray-800 leading-relaxed whitespace-pre-wrap">
                {answer}
              </p>
              <AiFeedback feature="ask" refId={answerRefId} />
            </div>

            {/* 남은 횟수 표시 */}
            {remaining !== null && (
              <div
                className={`flex items-center justify-between rounded-lg px-4 py-2.5 text-xs ${
                  remaining === 0
                    ? "bg-orange-50 border border-orange-200 text-orange-700"
                    : remaining === 1
                      ? "bg-yellow-50 border border-yellow-200 text-yellow-700"
                      : "bg-gray-50 border border-gray-200 text-gray-500"
                }`}
              >
                <span>
                  {remaining === 0
                    ? `Today's free questions used up (${limit}/${limit})`
                    : `${remaining} free question${remaining !== 1 ? "s" : ""} remaining today`}
                </span>
                {!isLoggedIn && (
                  <Link
                    href="/signup"
                    className="font-medium underline underline-offset-2 hover:opacity-80 ml-3 shrink-0"
                  >
                    Sign up for {LIMIT_LOGGEDIN}/day →
                  </Link>
                )}
              </div>
            )}

            {/* 인용 법령/판례 */}
            {citations.length > 0 && (
              <div>
                <p className="text-xs font-semibold text-gray-400 uppercase tracking-wide mb-3">
                  Referenced in PHLaw
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {citations.map((c) => (
                    <Link
                      key={c.id}
                      href={c.type === "law" ? `/law/${c.id}` : `/case/${c.id}`}
                      className="flex items-start gap-2 bg-white border border-gray-200 rounded-lg px-3 py-2.5 hover:border-blue-300 hover:shadow-sm transition-all"
                    >
                      {c.type === "law" ? (
                        <Scale className="w-3.5 h-3.5 text-blue-500  shrink-0 mt-0.5" />
                      ) : (
                        <FileText className="w-3.5 h-3.5 text-green-500 shrink-0 mt-0.5" />
                      )}
                      <div className="min-w-0">
                        {c.refNo && (
                          <span
                            className={`inline-block text-xs font-mono font-medium mb-0.5 ${c.type === "law" ? "text-blue-700" : "text-green-700"}`}
                          >
                            {c.refNo}
                          </span>
                        )}
                        <p className="text-xs text-gray-700 leading-snug line-clamp-2">
                          {c.title}
                        </p>
                      </div>
                    </Link>
                  ))}
                </div>
              </div>
            )}

            {/* 다시 질문 */}
            <button
              onClick={() => {
                setAsked(false);
                setAnswer("");
                setCitations([]);
                setQuestion("");
                setRemaining(null);
                images.forEach((img) => URL.revokeObjectURL(img.preview));
                setImages([]);
                setImageErrors([]);
              }}
              className="text-xs text-gray-400 hover:text-blue-600 transition-colors"
            >
              ← Ask another question
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

const LIMIT_LOGGEDIN = 10;
