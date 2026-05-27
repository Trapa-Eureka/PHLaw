"use client";

import { useState, useCallback, useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import { Search, ChevronDown, Check, Scale, FileText, Building2, MapPin } from "lucide-react";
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

const TYPE_ICON: Record<string, React.ComponentType<{ className?: string }>> = {
  law: Scale,
  case: FileText,
  issuance: Building2,
  ordinance: MapPin,
};

const TYPE_LABEL: Record<string, string> = {
  law: "Law",
  case: "Case",
  issuance: "Issuance",
  ordinance: "Ordinance",
};

interface Suggestion {
  id: string;
  title: string;
  type: string;
  refNo: string | null;
  href: string;
}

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
  const router = useRouter();
  const [query, setQuery] = useState(initialQuery);
  const [category, setCategory] = useState<LawCategory | "">("");
  const [open, setOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);

  // Autocomplete state
  const [suggestions, setSuggestions] = useState<Suggestion[]>([]);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [activeIdx, setActiveIdx] = useState(-1);
  const suggestRef = useRef<HTMLDivElement>(null);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  // M18: 언마운트 시 타이머·진행 중 fetch 정리
  const fetchAbortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    setQuery(initialQuery);
  }, [initialQuery]);

  // 외부 클릭 시 드롭다운 닫기
  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
      if (suggestRef.current && !suggestRef.current.contains(e.target as Node)) {
        setShowSuggestions(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  // M18: 언마운트 시 미해제 타이머·fetch 정리
  useEffect(() => {
    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
      fetchAbortRef.current?.abort();
    };
  }, []);

  // Autocomplete fetch with debounce
  const fetchSuggestions = useCallback((q: string) => {
    if (debounceRef.current) clearTimeout(debounceRef.current);
    fetchAbortRef.current?.abort(); // 이전 진행 중 fetch 취소
    if (q.trim().length < 2) {
      setSuggestions([]);
      setShowSuggestions(false);
      return;
    }
    debounceRef.current = setTimeout(async () => {
      const controller = new AbortController();
      fetchAbortRef.current = controller;
      try {
        const res = await fetch(`/api/autocomplete?q=${encodeURIComponent(q.trim())}`, { signal: controller.signal });
        if (!res.ok) return;
        const data = await res.json();
        setSuggestions(data.suggestions ?? []);
        setShowSuggestions((data.suggestions ?? []).length > 0);
        setActiveIdx(-1);
      } catch (e) { if ((e as Error).name !== "AbortError") { /* ignore */ } }
    }, 250);
  }, []);

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = e.target.value;
    setQuery(val);
    fetchSuggestions(val);
  };

  const handleSuggestionClick = (s: Suggestion) => {
    setShowSuggestions(false);
    setQuery(s.title);
    router.push(s.href);
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (!showSuggestions || suggestions.length === 0) return;
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setActiveIdx((prev) => (prev < suggestions.length - 1 ? prev + 1 : 0));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setActiveIdx((prev) => (prev > 0 ? prev - 1 : suggestions.length - 1));
    } else if (e.key === "Enter" && activeIdx >= 0) {
      e.preventDefault();
      handleSuggestionClick(suggestions[activeIdx]);
    } else if (e.key === "Escape") {
      setShowSuggestions(false);
    }
  };

  const handleSubmit = useCallback(
    (e: React.FormEvent) => {
      e.preventDefault();
      setShowSuggestions(false);
      if (query.trim().length >= 2) onSearch(query.trim(), category);
    },
    [query, category, onSearch],
  );

  const selectedLabel =
    CATEGORIES.find((c) => c.value === category)?.label ?? "All Categories";

  return (
    <form onSubmit={handleSubmit} className="w-full max-w-3xl mx-auto">
      <div className="flex flex-col sm:flex-row gap-2">
        {/* 검색 입력 + 자동완성 */}
        <div className="relative flex-1" ref={suggestRef}>
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 w-5 h-5 z-10" />
          <input
            type="text"
            value={query}
            onChange={handleInputChange}
            onKeyDown={handleKeyDown}
            onFocus={() => suggestions.length > 0 && setShowSuggestions(true)}
            placeholder="Search laws, cases, orders... (e.g. labor code, RA 11765)"
            className="w-full text-gray-900 placeholder-gray-400 pl-10 pr-4 py-3 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            autoComplete="off"
            minLength={2}
          />

          {/* 자동완성 드롭다운 */}
          {showSuggestions && suggestions.length > 0 && (
            <div className="absolute z-50 left-0 top-full mt-1 w-full bg-white border border-gray-200 rounded-lg shadow-lg overflow-hidden">
              {suggestions.map((s, i) => {
                const Icon = TYPE_ICON[s.type] ?? FileText;
                return (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => handleSuggestionClick(s)}
                    className={`flex items-center gap-2.5 w-full px-3 py-2 text-left transition-colors ${
                      i === activeIdx ? "bg-blue-50" : "hover:bg-gray-50"
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5 text-gray-400 shrink-0" />
                    <div className="flex-1 min-w-0">
                      <p className="text-sm text-gray-800 truncate">{s.title}</p>
                      <p className="text-xs text-gray-400">
                        {TYPE_LABEL[s.type] ?? s.type}
                        {s.refNo && <span className="ml-1.5 font-mono">{s.refNo}</span>}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* 커스텀 카테고리 드롭다운 */}
        <div ref={dropdownRef} className="relative">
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
