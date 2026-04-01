"use client";

import { useState, useCallback, useEffect, useRef } from "react";
import { Search, ChevronDown, Check } from "lucide-react";
import type { LawCategory } from "@/lib/supabase/types";

const CATEGORIES: { value: LawCategory | ""; label: string }[] = [
  { value: "", label: "All Categories" },
  { value: "constitution", label: "Constitution" },
  { value: "republic_act", label: "Republic Acts" },
  { value: "executive_order", label: "Executive Orders" },
  { value: "administrative_order", label: "Administrative Orders" },
  { value: "presidential_decree", label: "Presidential Decrees" },
  { value: "commonwealth_act", label: "Commonwealth Acts" },
  { value: "batas_pambansa", label: "Batas Pambansa" },
];

interface SearchBarProps {
  onSearch: (query: string, category: LawCategory | "") => void;
  loading?: boolean;
  initialQuery?: string;
}

export default function SearchBar({
  onSearch,
  loading,
  initialQuery = "",
}: SearchBarProps) {
  const [query, setQuery] = useState(initialQuery);
  const [category, setCategory] = useState<LawCategory | "">("");
  const [open, setOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setQuery(initialQuery);
  }, [initialQuery]);

  // 외부 클릭 시 드롭다운 닫기
  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const handleSubmit = useCallback(
    (e: React.FormEvent) => {
      e.preventDefault();
      if (query.trim().length >= 2) onSearch(query.trim(), category);
    },
    [query, category, onSearch],
  );

  const selectedLabel =
    CATEGORIES.find((c) => c.value === category)?.label ?? "All Categories";

  return (
    <form onSubmit={handleSubmit} className="w-full max-w-3xl mx-auto">
      <div className="flex flex-col sm:flex-row gap-2">
        {/* 검색 입력 */}
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 w-5 h-5" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search laws, cases, orders... (e.g. labor code, RA 11765)"
            className="w-full text-gray-900 placeholder-gray-400 pl-10 pr-4 py-3 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            minLength={2}
          />
        </div>

        {/* 커스텀 카테고리 드롭다운 */}
        <div ref={dropdownRef} className="relative">
          {/* 트리거 버튼 */}
          <button
            type="button"
            onClick={() => setOpen((v) => !v)}
            className="flex items-center justify-between gap-2 w-full sm:w-48 px-3 py-3 border border-gray-300 rounded-lg text-sm text-gray-900 bg-white hover:border-blue-400 focus:outline-none focus:ring-2 focus:ring-blue-500 transition-colors"
          >
            <span className="truncate">{selectedLabel}</span>
            <ChevronDown
              className={`w-4 h-4 text-gray-400 shrink-0 transition-transform duration-200 ${
                open ? "rotate-180" : "rotate-0"
              }`}
            />
          </button>

          {/* 드롭다운 목록 */}
          {open && (
            <ul className="absolute z-50 left-0 top-full mt-1 w-full sm:w-48 bg-white border border-gray-200 rounded-lg shadow-lg py-1 overflow-hidden">
              {CATEGORIES.map((c) => (
                <li key={c.value}>
                  <button
                    type="button"
                    onClick={() => {
                      setCategory(c.value);
                      setOpen(false);
                    }}
                    className={`flex items-center justify-between w-full px-3 py-2 text-sm text-left transition-colors ${
                      category === c.value
                        ? "bg-blue-50 text-blue-700 font-medium"
                        : "text-gray-700 hover:bg-gray-50"
                    }`}
                  >
                    <span>{c.label}</span>
                    {category === c.value && (
                      <Check className="w-3.5 h-3.5 text-blue-600 shrink-0" />
                    )}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>

        {/* 검색 버튼 */}
        <button
          type="submit"
          disabled={loading || query.trim().length < 2}
          className="px-6 py-3 bg-blue-600 text-white rounded-lg text-sm font-medium hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
        >
          {loading ? "Searching..." : "Search"}
        </button>
      </div>
    </form>
  );
}
