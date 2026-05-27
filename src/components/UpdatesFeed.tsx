"use client";

import { useEffect, useState } from "react";
import { ExternalLink, Sparkles, ChevronDown } from "lucide-react";
import Pagination from "@/components/Pagination";

interface LawUpdate {
  id: string;
  record_type: string;
  update_type: "new" | "updated";
  title: string;
  ref_no: string | null;
  source_url: string | null;
  change_summary: string | null;
  detected_at: string;
}

const TYPE_LABEL: Record<string, string> = {
  law: "Law",
  jurisprudence: "Case",
  admin_issuance: "Issuance",
  lgu_ordinance: "Ordinance",
};

const PAGE_SIZE = 5;

function UpdateItem({
  u,
  formatDate,
}: {
  u: LawUpdate;
  formatDate: (iso: string) => string;
}) {
  const [open, setOpen] = useState(false);
  const hasDetail = !!u.change_summary;

  return (
    <div className="rounded-lg border border-gray-100 bg-white hover:border-blue-200 transition-colors">
      <div
        className={`flex items-start gap-2 p-2.5 ${hasDetail ? "cursor-pointer select-none" : ""}`}
        onClick={() => hasDetail && setOpen((v) => !v)}
      >
        <span
          className={`shrink-0 mt-0.5 px-1.5 py-0.5 rounded text-[10px] font-bold uppercase ${
            u.update_type === "new"
              ? "bg-green-100 text-green-700"
              : "bg-orange-100 text-orange-700"
          }`}
        >
          {u.update_type}
        </span>

        <div className="flex-1 min-w-0">
          <p className="text-xs font-medium text-gray-800 leading-tight line-clamp-2">
            {u.title}
          </p>
          <div className="flex items-center gap-2 mt-0.5">
            {u.ref_no && (
              <span className="text-[10px] text-gray-400 font-mono">
                {u.ref_no}
              </span>
            )}
            <span className="text-[10px] text-gray-300">
              {TYPE_LABEL[u.record_type] ?? u.record_type}
            </span>
            <span className="text-[10px] text-gray-400">
              {formatDate(u.detected_at)}
            </span>
          </div>
        </div>

        <div className="flex items-center gap-0.5 shrink-0 mt-0.5">
          {hasDetail && (
            <ChevronDown
              className={`w-3.5 h-3.5 text-gray-300 transition-transform duration-200 ${open ? "rotate-180" : ""}`}
            />
          )}
          {u.source_url && (
            <a
              href={u.source_url}
              target="_blank"
              rel="noopener noreferrer"
              onClick={(e) => e.stopPropagation()}
              className="text-gray-300 hover:text-blue-500 transition-colors p-0.5"
            >
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
          )}
        </div>
      </div>

      {/* 아코디언: change_summary */}
      {open && u.change_summary && (
        <div className="px-2.5 pb-2.5 border-t border-gray-100">
          <p className="text-[10px] text-orange-600 leading-relaxed pt-2">
            {u.change_summary}
          </p>
        </div>
      )}
    </div>
  );
}

type CategoryFilter = "all" | "law" | "jurisprudence" | "admin_issuance" | "lgu_ordinance";
type UpdateFilter = "all" | "new" | "updated";

const CATEGORY_TABS: { value: CategoryFilter; label: string }[] = [
  { value: "all", label: "All" },
  { value: "law", label: "Law" },
  { value: "jurisprudence", label: "Case" },
  { value: "admin_issuance", label: "Issuance" },
  { value: "lgu_ordinance", label: "Ordinance" },
];

export default function UpdatesFeed() {
  const [updates, setUpdates] = useState<LawUpdate[]>([]);
  const [loading, setLoading] = useState(true);
  const [category, setCategory] = useState<CategoryFilter>("all");
  const [filter, setFilter] = useState<UpdateFilter>("all");
  const [page, setPage] = useState(1);

  // M21: AbortController — 탭 전환 시 이전 fetch 취소 + 언마운트 후 setState 방지
  const fetchUpdates = async (cat: CategoryFilter, type: UpdateFilter, signal?: AbortSignal) => {
    setLoading(true);
    try {
      const params = new URLSearchParams({ limit: "50" });
      if (type !== "all") params.set("type", type);
      if (cat !== "all") params.set("record_type", cat);
      const res = await fetch(`/api/updates?${params}`, { signal });
      const json = await res.json();
      setUpdates(json.updates ?? []);
    } catch (e) {
      if ((e as Error).name !== "AbortError") console.error(e);
    } finally {
      if (!signal?.aborted) setLoading(false);
    }
  };

  useEffect(() => {
    const controller = new AbortController();
    setPage(1);
    fetchUpdates(category, filter, controller.signal);
    return () => controller.abort();
  }, [category, filter]);

  const totalPages = Math.ceil(updates.length / PAGE_SIZE);
  const pageUpdates = updates.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  const formatDate = (iso: string) =>
    new Date(iso).toLocaleDateString("en-PH", {
      year: "numeric",
      month: "short",
      day: "numeric",
    });

  return (
    <div className="w-full">
      {/* 헤더 */}
      <div className="flex items-center justify-between mb-2">
        <h2 className="text-sm font-semibold text-gray-700 flex items-center gap-1.5">
          <Sparkles className="w-4 h-4 text-yellow-500" />
          Recent Updates
        </h2>
        {/* New / Updated 필터 */}
        <div className="flex gap-1">
          {(["all", "new", "updated"] as const).map((t) => (
            <button
              key={t}
              onClick={() => setFilter(t)}
              className={`px-2 py-0.5 rounded text-xs font-medium transition-colors ${
                filter === t
                  ? "bg-blue-600 text-white"
                  : "bg-gray-100 text-gray-600 hover:bg-gray-200"
              }`}
            >
              {t === "all" ? "All" : t === "new" ? "🆕 New" : "✏️ Updated"}
            </button>
          ))}
        </div>
      </div>

      {/* 카테고리 탭 */}
      <div className="flex mb-3 border-b border-gray-100 pb-2">
        {CATEGORY_TABS.map((tab) => (
          <button
            key={tab.value}
            onClick={() => setCategory(tab.value)}
            className={`w-full px-2.5 py-2 rounded-t text-xs font-medium transition-colors ${
              category === tab.value
                ? "bg-blue-50 text-blue-700 border border-blue-200 border-b-0"
                : "text-gray-500 hover:text-gray-700 border-blue-200 border-b"
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="flex justify-center py-6">
          <div className="w-5 h-5 border-2 border-blue-500 border-t-transparent rounded-full animate-spin" />
        </div>
      ) : updates.length === 0 ? (
        <p className="text-xs text-gray-400 text-center py-6">
          No updates yet. Run the crawler to populate data.
        </p>
      ) : (
        <div className="flex flex-col gap-2">
          {pageUpdates.map((u) => (
            <UpdateItem key={u.id} u={u} formatDate={formatDate} />
          ))}
          <Pagination
            page={page}
            totalPages={totalPages}
            onPageChange={setPage}
          />
        </div>
      )}
    </div>
  );
}
