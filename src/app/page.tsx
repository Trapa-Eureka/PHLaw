'use client'

import { Suspense, useCallback, useEffect, useState } from 'react'
import { useRouter, useSearchParams } from 'next/navigation'
import Link from 'next/link'
import SearchBar from '@/components/SearchBar'
import SearchResultCard from '@/components/SearchResultCard'
import UpdatesFeed from '@/components/UpdatesFeed'
import Pagination from '@/components/Pagination'
import type { LawCategory, SearchResult } from '@/lib/supabase/types'

const QUICK_SEARCHES = [
  { label: 'Republic Acts', example: 'Republic Act', desc: 'RA series' },
  { label: 'Executive Orders', example: 'Executive Order', desc: 'EO series' },
  { label: 'Labor Code', example: 'labor standards', desc: 'PD 442' },
  { label: 'Jurisprudence', example: 'G.R. No.', desc: 'Supreme Court' },
]

const PER_PAGE = 7

function HomeContent() {
  const router = useRouter()
  const searchParams = useSearchParams()

  const urlQuery = searchParams.get('q') ?? ''
  const urlCategory = (searchParams.get('category') ?? '') as LawCategory | ''
  const urlPage = Math.max(1, parseInt(searchParams.get('page') ?? '1'))

  const [results, setResults] = useState<SearchResult[]>([])
  const [total, setTotal] = useState(0)
  const [loading, setLoading] = useState(false)
  const [searched, setSearched] = useState(false)

  const fetchResults = useCallback(async (query: string, category: LawCategory | '', page: number) => {
    if (!query || query.length < 2) return
    setLoading(true)
    setSearched(true)
    try {
      const params = new URLSearchParams({ q: query, per_page: String(PER_PAGE), page: String(page) })
      if (category) params.set('category', category)
      const res = await fetch(`/api/search?${params}`)
      const json = await res.json()
      if (res.ok) {
        setResults(json.results ?? [])
        setTotal(json.total ?? 0)
      } else {
        setResults([])
        setTotal(0)
      }
    } catch {
      setResults([])
      setTotal(0)
    } finally {
      setLoading(false)
    }
  }, [])

  // Sync from URL (handles browser back/forward)
  useEffect(() => {
    if (urlQuery) {
      fetchResults(urlQuery, urlCategory, urlPage)
    } else {
      setSearched(false)
      setResults([])
      setTotal(0)
    }
  }, [urlQuery, urlCategory, urlPage, fetchResults])

  const pushUrl = (query: string, category: LawCategory | '', page: number) => {
    const params = new URLSearchParams({ q: query })
    if (category) params.set('category', category)
    if (page > 1) params.set('page', String(page))
    router.push(`/?${params}`)
  }

  const handleSearch = (query: string, category: LawCategory | '') => {
    pushUrl(query, category, 1)
  }

  const handlePageChange = (page: number) => {
    pushUrl(urlQuery, urlCategory, page)
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const totalPages = Math.ceil(total / PER_PAGE)

  return (
    <div className="min-h-screen bg-gray-50">
      {/* 헤더 */}
      <header className="bg-white border-b border-gray-200 px-4 py-4">
        <div className="max-w-6xl mx-auto flex items-center gap-3">
          <Link href="/" className="hover:opacity-75 transition-opacity">
            <h1 className="text-xl font-bold text-gray-900 leading-tight">PH-Law</h1>
            <p className="text-xs text-gray-500">Philippine Laws, Cases & Issuances</p>
          </Link>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-4 py-8">
        {/* 검색창 */}
        <div className={`${!searched ? 'text-center mb-8' : 'mb-6'}`}>
          {!searched && (
            <>
              <h2 className="text-3xl font-bold text-gray-900 mb-2">Search Philippine Law</h2>
              <p className="text-gray-500 mb-6 text-sm">
                Constitutions · Republic Acts · Executive Orders · Jurisprudence · Administrative Issuances
              </p>
            </>
          )}
          <SearchBar onSearch={handleSearch} loading={loading} initialQuery={urlQuery} />
        </div>

        {/* 검색 전: 퀵버튼 + 업데이트 피드 2단 레이아웃 */}
        {!searched && (
          <div className="flex flex-col lg:flex-row gap-6 mt-8">
            {/* 좌: 퀵 검색 카드 */}
            <div className="flex-1">
              <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-3">Quick Search</p>
              <div className="grid grid-cols-2 gap-3">
                {QUICK_SEARCHES.map((item) => (
                  <button
                    key={item.label}
                    onClick={() => handleSearch(item.example, '')}
                    className="text-left p-3 border border-gray-200 rounded-lg bg-white hover:border-blue-300 hover:shadow-sm transition-all"
                  >
                    <p className="text-sm font-semibold text-gray-700">{item.label}</p>
                    <p className="text-xs text-gray-400 mt-0.5">{item.desc}</p>
                  </button>
                ))}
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
              <p className="text-sm text-gray-500 mb-4">
                {total > 0
                  ? `${total} result${total !== 1 ? 's' : ''} for "${urlQuery}"${totalPages > 1 ? ` — page ${urlPage} of ${totalPages}` : ''}`
                  : `No results found for "${urlQuery}"`}
              </p>
              <div className="flex flex-col gap-3">
                {results.map((r) => (
                  <SearchResultCard key={r.id} result={r} />
                ))}
              </div>
              {results.length === 0 && (
                <div className="text-center py-16 text-gray-400">
                  <p className="text-4xl mb-3">⚖️</p>
                  <p className="text-sm">No matching laws or cases found.</p>
                  <p className="text-xs mt-1">Try different keywords or broaden your search.</p>
                </div>
              )}
              <Pagination page={urlPage} totalPages={totalPages} onPageChange={handlePageChange} />
            </div>

            {/* 사이드: 최신 업데이트 */}
            <div className="lg:w-80 shrink-0">
              <UpdatesFeed />
            </div>
          </div>
        )}
      </main>
    </div>
  )
}

function HomeSkeleton() {
  return (
    <div className="min-h-screen bg-gray-50">
      <header className="bg-white border-b border-gray-200 px-4 py-4">
        <div className="max-w-6xl mx-auto">
          <div className="text-xl font-bold text-gray-900 leading-tight">PH-Law</div>
          <div className="text-xs text-gray-500">Philippine Laws, Cases & Issuances</div>
        </div>
      </header>
    </div>
  )
}

export default function Home() {
  return (
    <Suspense fallback={<HomeSkeleton />}>
      <HomeContent />
    </Suspense>
  )
}
