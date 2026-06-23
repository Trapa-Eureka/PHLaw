"use client";

import { Fragment, Suspense, useCallback, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Link from "next/link";
import SearchBar from "@/components/SearchBar";
import SearchResultCard from "@/components/SearchResultCard";
import UpdatesFeed from "@/components/UpdatesFeed";
import Pagination from "@/components/Pagination";
import AdUnit from "@/components/AdUnit";
import FeedbackWelcomeModal from "@/components/FeedbackWelcomeModal";
import { GitCompare } from "lucide-react";
import type { LawCategory, SearchResult } from "@/lib/supabase/types";
import { TOPICS } from "@/data/topics";

// By Type: docType + category 조합으로 정확한 문서 유형만 반환
const QUICK_SEARCHES: {
  label: string;
  example: string;
  desc: string;
  docType: string;
  category: LawCategory | "";
}[] = [
  {
    label: "Republic Acts",
    example: "Republic Act",
    desc: "RA series",
    docType: "law",
    category: "republic_act",
  },
  {
    label: "Executive Orders",
    example: "Executive Order",
    desc: "EO series",
    docType: "law",
    category: "executive_order",
  },
  {
    label: "Presidential Decrees",
    example: "Presidential Decree",
    desc: "PD series",
    docType: "law",
    category: "presidential_decree",
  },
  {
    label: "Jurisprudence",
    example: "ruling doctrine",
    desc: "Supreme Court",
    docType: "jurisprudence",
    category: "",
  },
  {
    label: "LGU Ordinances",
    example: "city ordinance",
    desc: "City & Province laws",
    docType: "lgu_ordinance",
    category: "",
  },
  {
    label: "BIR Regulations",
    example: "revenue regulation",
    desc: "Tax issuances",
    docType: "admin_issuance",
    category: "",
  },
  {
    label: "Commonwealth Acts",
    example: "Commonwealth Act",
    desc: "CA series (pre-1946)",
    docType: "law",
    category: "commonwealth_act",
  },
];

const PER_PAGE = 7;

function HomeContent() {
  const router = useRouter();
  const searchParams = useSearchParams();

  const urlQuery = searchParams.get("q") ?? "";
  const urlCategory = (searchParams.get("category") ?? "") as LawCategory | "";
  const urlType = searchParams.get("type") ?? "";
  const urlPage = Math.max(1, parseInt(searchParams.get("page") ?? "1"));
  const compareA = searchParams.get("compare_a") ?? "";
  const compareAType = searchParams.get("compare_type") ?? "law";

  // 전체 결과를 한 번에 받아서 클라이언트에서 페이지네이션
  // → Voyage AI 임베딩 성공/실패에 따른 total 불일치 방지
  const [allResults, setAllResults] = useState<SearchResult[]>([]);
  const [loading, setLoading] = useState(false);
  const [searched, setSearched] = useState(false);
  const [compareItems, setCompareItems] = useState<SearchResult[]>([]);

  const fetchResults = useCallback(
    async (query: string, category: LawCategory | "", type: string) => {
      if (!query || query.length < 2) return;
      setLoading(true);
      setSearched(true);
      try {
        // per_page=200 으로 한 번에 전체 수집 (API 최대치)
        const params = new URLSearchParams({
          q: query,
          per_page: "200",
          page: "1",
        });
        if (category) params.set("category", category);
        if (type) params.set("type", type);
        const res = await fetch(`/api/search?${params}`);
        const json = await res.json();
        setAllResults(res.ok ? (json.results ?? []) : []);
      } catch {
        setAllResults([]);
      } finally {
        setLoading(false);
      }
    },
    [],
  );

  // query / category / type 변경 시에만 재검색 (page 변경은 클라이언트 처리)
  useEffect(() => {
    if (urlQuery) {
      fetchResults(urlQuery, urlCategory, urlType);
    } else {
      setSearched(false);
      setAllResults([]);
    }
  }, [urlQuery, urlCategory, urlType, fetchResults]);

  const pushUrl = (
    query: string,
    category: LawCategory | "",
    type: string,
    page: number,
  ) => {
    const params = new URLSearchParams({ q: query });
    if (category) params.set("category", category);
    if (type) params.set("type", type);
    if (page > 1) params.set("page", String(page));
    if (compareA) params.set("compare_a", compareA);
    if (compareAType && compareA) params.set("compare_type", compareAType);
    router.push(`/?${params}`);
  };

  const handleSearch = (query: string, category: LawCategory | "") => {
    // type 필터는 검색어 변경 시 초기화 (이전 Quick Search type이 남아있는 버그 방지)
    pushUrl(query, category, "", 1);
  };

  const handleSearchWithType = (query: string, type: string) => {
    pushUrl(query, "", type, 1);
  };

  // By Type 전용: docType(=type) + category 동시 필터 → 정확한 문서 유형만 반환
  const handleSearchByType = (
    example: string,
    docType: string,
    category: LawCategory | "",
  ) => {
    pushUrl(example, category, docType, 1);
  };

  const handlePageChange = (page: number) => {
    pushUrl(urlQuery, urlCategory, urlType, page);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleCompareToggle = (result: SearchResult) => {
    setCompareItems((prev) => {
      if (prev.find((r) => r.id === result.id))
        return prev.filter((r) => r.id !== result.id);
      if (prev.length >= 2) return prev;
      return [...prev, result];
    });
  };

  // 검색어가 바뀌면 비교 선택 초기화
  useEffect(() => {
    setCompareItems([]);
  }, [urlQuery]);

  // 클라이언트 페이지네이션
  const total = allResults.length;
  const totalPages = Math.ceil(total / PER_PAGE);
  const start = (urlPage - 1) * PER_PAGE;
  const results = allResults.slice(start, start + PER_PAGE);

  return (
    <div className="min-h-screen bg-gray-50">
      {/* 첫 접속 시 자동 노출되는 피드백 안내 팝업 */}
      <FeedbackWelcomeModal />

      {/* 헤더 */}
      <header className="fixed top-0 left-0 right-0 z-50 bg-white border-b border-gray-200 px-4 py-4">
        <div className="max-w-6xl mx-auto flex items-center gap-3">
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

      <main className="max-w-6xl mx-auto px-4 py-8 pt-32">
        {/* Compare 모드 배너 */}
        {compareA && (
          <div className="mb-4 flex items-center justify-between gap-3 bg-blue-50 border border-blue-200 rounded-lg px-4 py-2.5">
            <div className="flex items-center gap-2">
              <GitCompare className="w-4 h-4 text-blue-600 shrink-0" />
              <span className="text-sm text-blue-800 font-medium">
                Compare mode — search for a second document and click its title
                to select it.
              </span>
            </div>
            <Link
              href="/"
              className="text-xs text-blue-500 hover:text-blue-700 underline shrink-0"
            >
              Cancel
            </Link>
          </div>
        )}

        {/* 검색창 */}
        <div className={`${!searched ? "text-center mb-8" : "mb-6"}`}>
          {!searched && !compareA && (
            <>
              <h2 className="text-3xl font-bold text-gray-900 mb-2">
                Search Philippine Law
              </h2>
              <p className="text-gray-500 mb-6 text-sm">
                Constitutions · Republic Acts · Executive Orders · Jurisprudence
                · Administrative Issuances · LGU Ordinances
              </p>
            </>
          )}
          <SearchBar
            onSearch={handleSearch}
            loading={loading}
            initialQuery={urlQuery}
          />
        </div>

        {/* 검색 전: Guided Reading Path strip — 임시 숨김 (/learn 비활성, 복구 시 아래 블록 주석 해제)
        {!searched && !compareA && (
          <div className="mt-5 mb-1">
            <p className="text-xs font-semibold text-gray-400 uppercase tracking-wide mb-2.5 text-center">
              New to Philippine Law? Start here
            </p>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {[
                { emoji: '⚖️', label: 'Read a Court Decision', href: '/learn/court-decision' },
                { emoji: '📜', label: 'Read a Philippine Law',  href: '/learn/philippine-law' },
                { emoji: '📝', label: 'Read a Contract',        href: '/learn/contract' },
                { emoji: '🧾', label: 'Read a BIR Regulation',  href: '/learn/bir-regulation' },
              ].map(g => (
                <Link
                  key={g.href}
                  href={g.href}
                  className="flex items-center gap-2 px-3 py-2 bg-white border border-gray-200 rounded-lg text-xs text-gray-600 hover:border-blue-300 hover:text-blue-700 hover:shadow-sm transition-all"
                >
                  <span>{g.emoji}</span>
                  <span className="font-medium leading-tight">{g.label}</span>
                </Link>
              ))}
            </div>
          </div>
        )}
        */}

        {/* 검색 전: 퀵버튼 + 업데이트 피드 */}
        {!searched && (
          <div className="flex flex-col lg:flex-row gap-6 mt-8">
            {/* 좌: 퀵 검색 카드 */}
            <div className="flex-1 space-y-5">
              {/* By Type — category + docType 필터로 정확한 유형만 반환 */}
              <div>
                <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-3">
                  By Type
                </p>
                <div className="grid grid-cols-2 gap-3">
                  {QUICK_SEARCHES.map((item) => (
                    <button
                      key={item.label}
                      onClick={() =>
                        handleSearchByType(
                          item.example,
                          item.docType,
                          item.category,
                        )
                      }
                      className="text-left p-3 border border-gray-200 rounded-lg bg-white hover:border-blue-300 hover:shadow-sm transition-all cursor-pointer"
                    >
                      <p className="text-sm font-semibold text-gray-700">
                        {item.label}
                      </p>
                      <p className="text-xs text-gray-400 mt-0.5">
                        {item.desc}
                      </p>
                    </button>
                  ))}
                </div>
              </div>

              {/* Legal Assistant 섹션 — 임시 전체 숨김 (Ask / Contract Review / Compliance / Legal Dictionary 모두 비활성). 복구 시 아래 div 주석 해제.
              <div>
                <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-3">
                  Legal Assistant
                </p>
                <div className="flex flex-col gap-2">
                  <Link
                    href="/ask"
                    className="flex items-center justify-between p-3 border border-gray-200 rounded-lg bg-white hover:border-amber-300 hover:shadow-sm transition-all group"
                  >
                    <div>
                      <p className="text-sm font-semibold text-gray-700 group-hover:text-amber-700 transition-colors">
                        Ask
                      </p>
                      <p className="text-xs text-gray-400 mt-0.5">
                        Ask questions about Philippine law in plain English
                      </p>
                    </div>
                    <span className="text-xs bg-amber-100 text-amber-700 px-2 py-0.5 rounded font-medium shrink-0">
                      Beta
                    </span>
                  </Link>
                  <Link
                    href="/contract-review"
                    className="flex items-center justify-between p-3 border border-gray-200 rounded-lg bg-white hover:border-red-300 hover:shadow-sm transition-all group"
                  >
                    <div>
                      <p className="text-sm font-semibold text-gray-700 group-hover:text-red-700 transition-colors">
                        Contract Review
                      </p>
                      <p className="text-xs text-gray-400 mt-0.5">
                        Upload PDF/DOCX, AI flags risky clauses
                      </p>
                    </div>
                    <span className="text-xs bg-amber-100 text-amber-700 px-2 py-0.5 rounded font-medium shrink-0">
                      Beta
                    </span>
                  </Link>
                  <Link
                    href="/compliance"
                    className="flex items-center justify-between p-3 border border-gray-200 rounded-lg bg-white hover:border-emerald-300 hover:shadow-sm transition-all group"
                  >
                    <div>
                      <p className="text-sm font-semibold text-gray-700 group-hover:text-emerald-700 transition-colors">
                        Compliance Checker
                      </p>
                      <p className="text-xs text-gray-400 mt-0.5">
                        Is your business legal? AI checks PH compliance
                      </p>
                    </div>
                    <span className="text-xs bg-amber-100 text-amber-700 px-2 py-0.5 rounded font-medium shrink-0">
                      Beta
                    </span>
                  </Link>
                  <Link
                    href="/dictionary"
                    className="flex items-center justify-between p-3 border border-gray-200 rounded-lg bg-white hover:border-blue-300 hover:shadow-sm transition-all group"
                  >
                    <div>
                      <p className="text-sm font-semibold text-gray-700 group-hover:text-blue-700 transition-colors">
                        Legal Dictionary
                      </p>
                      <p className="text-xs text-gray-400 mt-0.5">
                        Plain-English definitions of 60+ Philippine legal terms
                      </p>
                    </div>
                    <span className="text-xs bg-blue-100 text-blue-700 px-2 py-0.5 rounded font-medium shrink-0">
                      Free
                    </span>
                  </Link>
                </div>
              </div>
              */}

              {/* Legal Literacy — 임시 숨김 (/learn 비활성, 복구 시 아래 div 주석 해제)
              <div>
                <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-3">
                  Legal Literacy
                </p>
                <div className="grid grid-cols-2 gap-2">
                  {[
                    { emoji: '⚖️', label: 'How to Read a Court Decision', href: '/learn/court-decision', color: 'hover:border-blue-300' },
                    { emoji: '📜', label: 'How to Read a Philippine Law',  href: '/learn/philippine-law', color: 'hover:border-indigo-300' },
                    { emoji: '📝', label: 'How to Read a Contract',        href: '/learn/contract',       color: 'hover:border-emerald-300' },
                    { emoji: '🧾', label: 'How to Read a BIR Regulation',  href: '/learn/bir-regulation', color: 'hover:border-amber-300' },
                  ].map(g => (
                    <Link
                      key={g.href}
                      href={g.href}
                      className={`p-3 border border-gray-200 rounded-lg bg-white ${g.color} hover:shadow-sm transition-all`}
                    >
                      <p className="text-base mb-1">{g.emoji}</p>
                      <p className="text-xs font-semibold text-gray-700 leading-snug">{g.label}</p>
                    </Link>
                  ))}
                </div>
                <Link
                  href="/learn"
                  className="flex items-center justify-between p-3 border border-gray-200 rounded-lg bg-white hover:border-blue-300 hover:shadow-sm transition-all group mt-2"
                >
                  <div>
                    <p className="text-sm font-semibold text-gray-700 group-hover:text-blue-700 transition-colors">
                      📚 All Reading Guides
                    </p>
                    <p className="text-xs text-gray-400 mt-0.5">
                      Learn to read PH legal documents step by step
                    </p>
                  </div>
                  <span className="text-xs text-blue-500 font-medium shrink-0">
                    View all →
                  </span>
                </Link>
              </div>
              */}

              {/* Lawyer Directory — 임시 숨김 (복구 시 아래 div 주석 해제)
              <div>
                <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-3">
                  Lawyer Directory
                </p>
                <Link
                  href="/lawyers"
                  className="flex items-center justify-between p-3 border border-gray-200 rounded-lg bg-white hover:border-blue-300 hover:shadow-sm transition-all group"
                >
                  <div>
                    <p className="text-sm font-semibold text-gray-700 group-hover:text-blue-700 transition-colors">
                      ⚖️ Find a Lawyer
                    </p>
                    <p className="text-xs text-gray-400 mt-0.5">
                      Philippine attorneys · by practice area & city
                    </p>
                  </div>
                  <span className="text-xs text-blue-500 font-medium shrink-0">
                    View all →
                  </span>
                </Link>
              </div>
              */}

              {/* Bar Exam Reviewer — 임시 숨김 (복구 시 아래 div 주석 해제)
              <div>
                <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-3">
                  Bar Exam Reviewer
                </p>
                <Link
                  href="/bar"
                  className="flex items-center justify-between p-3 border border-gray-200 rounded-lg bg-white hover:border-blue-300 hover:shadow-sm transition-all group"
                >
                  <div>
                    <p className="text-sm font-semibold text-gray-700 group-hover:text-blue-700 transition-colors">
                      🎓 Bar Exam Practice
                    </p>
                    <p className="text-xs text-gray-400 mt-0.5">
                      Scenario-based MCQ · 8 subjects · Free reviewer
                    </p>
                  </div>
                  <span className="text-xs bg-blue-100 text-blue-700 px-2 py-0.5 rounded font-medium shrink-0">
                    Free
                  </span>
                </Link>
              </div>
              */}

              {/* Legal Forms — 임시 숨김 (복구 시 아래 div 주석 해제)
              <div>
                <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-3">
                  Legal Forms
                </p>
                <Link
                  href="/forms"
                  className="flex items-center justify-between p-3 border border-gray-200 rounded-lg bg-white hover:border-blue-300 hover:shadow-sm transition-all group"
                >
                  <div>
                    <p className="text-sm font-semibold text-gray-700 group-hover:text-blue-700 transition-colors">
                      📄 Document Templates
                    </p>
                    <p className="text-xs text-gray-400 mt-0.5">
                      Lease, SPA, Contracts, Demand Letters — from ₱149
                    </p>
                  </div>
                  <span className="text-xs text-blue-500 font-medium shrink-0">
                    View all →
                  </span>
                </Link>
              </div>
              */}

              {/* By Topic — 큐레이션된 전용 토픽 페이지로 이동 */}
              <div>
                <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-3">
                  By Topic
                </p>
                <div className="grid grid-cols-2 gap-3">
                  {TOPICS.map((topic) => (
                    <Link
                      key={topic.slug}
                      href={`/topic/${topic.slug}`}
                      className="text-left p-3 border border-gray-200 rounded-lg bg-white hover:border-purple-300 hover:shadow-sm transition-all"
                    >
                      <p className="text-sm font-semibold text-gray-700">
                        <span className="mr-1.5">{topic.emoji}</span>
                        {topic.label}
                      </p>
                      <p className="text-xs text-gray-400 mt-0.5 line-clamp-1">
                        {topic.description}
                      </p>
                    </Link>
                  ))}
                </div>
              </div>
            </div>

            {/* 우: 최신 업데이트 피드 */}
            <div className="lg:w-96">
              <UpdatesFeed />
            </div>
          </div>
        )}

        {/* 로딩 */}
        {loading && (
          <div className="flex justify-center py-16">
            <div className="w-6 h-6 border-2 border-blue-600 border-t-transparent rounded-full animate-spin" />
          </div>
        )}

        {/* 검색 결과 */}
        {!loading && searched && (
          <div className="flex flex-col lg:flex-row gap-6">
            <div className="flex-1">
              {/* type 필터 배지 표시 */}
              {urlType && (
                <div className="flex items-center gap-2 mb-3">
                  <span className="text-xs bg-blue-50 text-blue-700 border border-blue-200 rounded px-2 py-0.5 font-medium">
                    {urlType === "lgu_ordinance" && "LGU Ordinances only"}
                    {urlType === "admin_issuance" && "Admin Issuances only"}
                    {urlType === "law" && "Laws only"}
                    {urlType === "jurisprudence" && "Cases only"}
                  </span>
                  <button
                    onClick={() => handleSearchWithType(urlQuery, "")}
                    className="text-xs text-gray-400 hover:text-gray-600 underline"
                  >
                    show all
                  </button>
                </div>
              )}

              <div className="flex items-center justify-between mb-4">
                <p className="text-sm text-gray-500">
                  {total > 0
                    ? `${total} result${total !== 1 ? "s" : ""} for "${urlQuery}"${totalPages > 1 ? ` — page ${urlPage} of ${totalPages}` : ""}`
                    : `No results found for "${urlQuery}"`}
                </p>
                {compareItems.length === 2 && (
                  <a
                    href={`/compare?a=${compareItems[0].id}&type_a=${compareItems[0].type}&b=${compareItems[1].id}&type_b=${compareItems[1].type}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-blue-600 text-white hover:bg-blue-700 transition-colors"
                  >
                    <GitCompare className="w-3.5 h-3.5" />
                    Compare Selected ↗
                  </a>
                )}
                {compareItems.length === 1 && (
                  <span className="text-xs text-gray-400">
                    Select 1 more to compare
                  </span>
                )}
              </div>
              <div className="flex flex-col gap-3">
                {results.map((r, i) => (
                  <Fragment key={r.id}>
                    <SearchResultCard
                      result={r}
                      compareChecked={compareItems.some((c) => c.id === r.id)}
                      onCompareToggle={() => handleCompareToggle(r)}
                      compareA={compareA || undefined}
                      compareAType={compareAType || undefined}
                    />
                    {i === 2 && (
                      <AdUnit
                        slot={process.env.NEXT_PUBLIC_ADSENSE_SLOT_SEARCH ?? ""}
                        format="auto"
                        className="rounded-xl border border-gray-100 bg-white px-2 py-1 min-h-[90px]"
                      />
                    )}
                  </Fragment>
                ))}
              </div>
              {results.length === 0 && (
                <div className="text-center py-16 text-gray-400">
                  <p className="text-4xl mb-3">⚖️</p>
                  <p className="text-sm">No matching laws or cases found.</p>
                  <p className="text-xs mt-1">
                    Try different keywords or broaden your search.
                  </p>
                </div>
              )}
              <Pagination
                page={urlPage}
                totalPages={totalPages}
                onPageChange={handlePageChange}
              />
            </div>

            {/* 사이드: 최신 업데이트 */}
            <div className="lg:w-80 shrink-0">
              <UpdatesFeed />
            </div>
          </div>
        )}
      </main>
    </div>
  );
}

function HomeSkeleton() {
  return (
    <div className="min-h-screen bg-gray-50">
      <header className="fixed top-0 left-0 right-0 z-50 bg-white border-b border-gray-200 px-4 py-4">
        <div className="max-w-6xl mx-auto">
          <div className="text-xl font-bold text-gray-900 leading-tight">
            PH-Law
          </div>
          <div className="text-xs text-gray-500">
            Philippine Laws, Cases & Issuances
          </div>
        </div>
      </header>
    </div>
  );
}

export default function Home() {
  return (
    <Suspense fallback={<HomeSkeleton />}>
      <HomeContent />
    </Suspense>
  );
}
