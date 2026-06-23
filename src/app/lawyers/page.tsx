'use client'

import { Suspense, useEffect, useState } from 'react'
import Link from 'next/link'
import { useRouter, useSearchParams } from 'next/navigation'
import { ArrowLeft, Search, MapPin, Scale, ChevronRight, UserPlus, CheckCircle, Star } from 'lucide-react'
import { SPECIALIZATIONS, PH_CITIES, specColor, FREE_LISTING_LIMIT } from '@/data/lawyerData'
import type { Lawyer } from '@/lib/supabase/types'

// ─── Lawyer card ─────────────────────────────────────────────────────────────

function LawyerCard({ lawyer }: { lawyer: Lawyer }) {
  return (
    <Link
      href={`/lawyers/${lawyer.id}`}
      className="block bg-white rounded-xl border border-gray-200 p-5 hover:border-blue-300 hover:shadow-sm transition-all group"
    >
      <div className="flex items-start gap-4">
        {/* Avatar */}
        <div className="w-12 h-12 rounded-full bg-blue-100 flex items-center justify-center text-lg font-bold text-blue-600 shrink-0">
          {lawyer.profile_photo_url
            ? <img src={lawyer.profile_photo_url} alt={lawyer.name} className="w-12 h-12 rounded-full object-cover" />
            : lawyer.name.charAt(0).toUpperCase()
          }
        </div>

        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <h3 className="text-sm font-semibold text-gray-900 group-hover:text-blue-700 transition-colors">
              {lawyer.name}
            </h3>
            {lawyer.is_verified && (
              <span className="inline-flex items-center gap-0.5 text-xs text-blue-600 font-medium">
                <CheckCircle className="w-3 h-3" /> Admin-reviewed
              </span>
            )}
            {lawyer.is_featured && (
              <span className="inline-flex items-center gap-0.5 text-xs text-amber-600 font-medium">
                <Star className="w-3 h-3 fill-amber-400" /> Featured
              </span>
            )}
          </div>

          {lawyer.office_name && (
            <p className="text-xs text-gray-500 mt-0.5">{lawyer.office_name}</p>
          )}

          <div className="flex items-center gap-1 mt-1 text-xs text-gray-400">
            <MapPin className="w-3 h-3 shrink-0" />
            <span>{lawyer.city}{lawyer.region ? `, ${lawyer.region}` : ''}</span>
            {lawyer.years_experience && (
              <span className="ml-2">· {lawyer.years_experience} yrs exp.</span>
            )}
          </div>

          {/* Specializations */}
          <div className="flex flex-wrap gap-1.5 mt-2.5">
            {lawyer.specializations.slice(0, 3).map(s => (
              <span key={s} className={`px-2 py-0.5 rounded-full text-xs font-medium ${specColor(s)}`}>
                {s}
              </span>
            ))}
            {lawyer.specializations.length > 3 && (
              <span className="px-2 py-0.5 rounded-full text-xs text-gray-400 bg-gray-100">
                +{lawyer.specializations.length - 3} more
              </span>
            )}
          </div>
        </div>

        <ChevronRight className="w-4 h-4 text-gray-300 group-hover:text-blue-400 transition-colors shrink-0 mt-1" />
      </div>

      {lawyer.bio && (
        <p className="text-xs text-gray-500 mt-3 line-clamp-2 leading-relaxed border-t border-gray-100 pt-3">
          {lawyer.bio}
        </p>
      )}
    </Link>
  )
}

// ─── Main content ─────────────────────────────────────────────────────────────

function LawyersContent() {
  const router = useRouter()
  const searchParams = useSearchParams()

  const urlSpec = searchParams.get('spec') ?? ''
  const urlCity = searchParams.get('city') ?? ''
  const urlQ    = searchParams.get('q') ?? ''

  const [lawyers,  setLawyers]  = useState<Lawyer[]>([])
  const [loading,  setLoading]  = useState(false)
  const [total,    setTotal]    = useState(0)
  const [freeUsed, setFreeUsed] = useState(0)
  const [q,        setQ]        = useState(urlQ)
  const [error,    setError]    = useState<string | null>(null)

  const freeLeft = Math.max(0, FREE_LISTING_LIMIT - freeUsed)

  async function fetchLawyers(spec: string, city: string, query: string) {
    setLoading(true)
    setError(null)
    try {
      const p = new URLSearchParams()
      if (spec)  p.set('spec', spec)
      if (city)  p.set('city', city)
      if (query) p.set('q', query)
      const res = await fetch(`/api/lawyers?${p}`)
      if (!res.ok) throw new Error(`Server error (${res.status})`)
      const json = await res.json()
      setLawyers(json.lawyers ?? [])
      setTotal(json.total ?? 0)
      setFreeUsed(json.free_used ?? 0)
    } catch (e) {
      // H9: fetch 에러 무시 방지 — 사용자에게 오류 표시
      setError(e instanceof Error ? e.message : 'Failed to load lawyers. Please try again.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchLawyers(urlSpec, urlCity, urlQ)
  }, [urlSpec, urlCity, urlQ])

  function pushUrl(spec: string, city: string, query: string) {
    const p = new URLSearchParams()
    if (spec)  p.set('spec', spec)
    if (city)  p.set('city', city)
    if (query) p.set('q', query)
    router.push(`/lawyers${p.toString() ? `?${p}` : ''}`)
  }

  function handleSearch(e: React.FormEvent) {
    e.preventDefault()
    pushUrl(urlSpec, urlCity, q)
  }

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <header className="fixed top-0 left-0 right-0 z-50 bg-white border-b border-gray-200 px-4 py-4">
        <div className="max-w-5xl mx-auto flex items-center gap-3">
          <Link href="/" className="hover:opacity-75 transition-opacity">
            <h1 className="text-xl font-bold text-gray-900 leading-tight">PH-Law</h1>
            <p className="text-xs text-gray-500">Philippine Laws, Cases & Issuances</p>
          </Link>
        </div>
      </header>

      <main className="max-w-5xl mx-auto px-4 pt-28 pb-16">
        <Link href="/" className="inline-flex items-center gap-1.5 text-sm text-gray-500 hover:text-blue-600 mb-6 transition-colors">
          <ArrowLeft className="w-4 h-4" /> Back to Search
        </Link>

        {/* Hero */}
        <div className="bg-white rounded-2xl border border-gray-200 p-6 mb-6">
          <div className="flex flex-col sm:flex-row sm:items-start gap-4">
            <div className="flex-1">
              <div className="flex items-center gap-2 mb-1">
                <Scale className="w-5 h-5 text-blue-600" />
                <h2 className="text-2xl font-bold text-gray-900">Lawyer Directory</h2>
              </div>
              <p className="text-sm text-gray-500">
                Find Philippine attorneys by practice area and city. Listings are compiled
                from public records and self-submitted profiles and are <strong>not independently
                verified</strong> — always confirm a lawyer&apos;s IBP membership and standing with the
                Integrated Bar of the Philippines (IBP) before engaging.
              </p>
            </div>
            <Link
              href="/lawyers/register"
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-blue-600 text-white text-sm font-semibold hover:bg-blue-700 transition-colors shrink-0 whitespace-nowrap"
            >
              <UserPlus className="w-4 h-4" />
              List Your Practice
              {freeLeft > 0 && (
                <span className="bg-blue-500 text-white text-xs px-1.5 py-0.5 rounded-full font-medium">
                  {freeLeft} free
                </span>
              )}
            </Link>
          </div>

          {/* Search bar */}
          <form onSubmit={handleSearch} className="mt-5 flex gap-2">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
              <input
                type="text"
                value={q}
                onChange={e => setQ(e.target.value)}
                placeholder="Search by name or law firm…"
                className="w-full pl-9 pr-4 py-2.5 text-sm border border-gray-200 rounded-xl outline-none focus:border-blue-400 transition-colors"
              />
            </div>
            <button
              type="submit"
              className="px-4 py-2.5 rounded-xl bg-gray-900 text-white text-sm font-medium hover:bg-gray-700 transition-colors"
            >
              Search
            </button>
          </form>

          {/* Filters */}
          <div className="mt-3 flex flex-wrap gap-2">
            {/* Specialization filter */}
            <select
              value={urlSpec}
              onChange={e => pushUrl(e.target.value, urlCity, urlQ)}
              className="text-xs border border-gray-200 rounded-lg px-3 py-1.5 bg-white text-gray-700 outline-none focus:border-blue-400 transition-colors"
            >
              <option value="">All Practice Areas</option>
              {SPECIALIZATIONS.map(s => (
                <option key={s} value={s}>{s}</option>
              ))}
            </select>

            {/* City filter */}
            <select
              value={urlCity}
              onChange={e => pushUrl(urlSpec, e.target.value, urlQ)}
              className="text-xs border border-gray-200 rounded-lg px-3 py-1.5 bg-white text-gray-700 outline-none focus:border-blue-400 transition-colors"
            >
              <option value="">All Cities</option>
              {PH_CITIES.map(c => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>

            {/* Active filters clear */}
            {(urlSpec || urlCity || urlQ) && (
              <button
                onClick={() => { setQ(''); pushUrl('', '', '') }}
                className="text-xs text-gray-400 hover:text-gray-600 underline"
              >
                Clear filters
              </button>
            )}
          </div>
        </div>

        {/* Active filter badges */}
        {(urlSpec || urlCity) && (
          <div className="flex flex-wrap gap-2 mb-4">
            {urlSpec && (
              <span className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-medium ${specColor(urlSpec)}`}>
                {urlSpec}
                <button onClick={() => pushUrl('', urlCity, urlQ)} className="ml-0.5 hover:opacity-70">×</button>
              </span>
            )}
            {urlCity && (
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-medium bg-gray-100 text-gray-700">
                <MapPin className="w-3 h-3" />{urlCity}
                <button onClick={() => pushUrl(urlSpec, '', urlQ)} className="ml-0.5 hover:opacity-70">×</button>
              </span>
            )}
          </div>
        )}

        {/* H9: 에러 메시지 표시 */}
        {error && (
          <div className="mb-4 px-4 py-3 rounded-xl bg-red-50 border border-red-200 text-sm text-red-700">
            {error}
          </div>
        )}

        {/* Results */}
        {loading ? (
          <div className="flex justify-center py-16">
            <div className="w-6 h-6 border-2 border-blue-500 border-t-transparent rounded-full animate-spin" />
          </div>
        ) : lawyers.length > 0 ? (
          <>
            <p className="text-xs text-gray-400 mb-4">{total} lawyer{total !== 1 ? 's' : ''} found</p>
            <div className="flex flex-col gap-3">
              {lawyers.map(l => <LawyerCard key={l.id} lawyer={l} />)}
            </div>
          </>
        ) : (
          <div className="text-center py-16">
            <Scale className="w-10 h-10 text-gray-200 mx-auto mb-3" />
            <p className="text-sm text-gray-500 mb-1">No lawyers listed yet.</p>
            <p className="text-xs text-gray-400 mb-6">Be among the first {FREE_LISTING_LIMIT} attorneys to list for free.</p>
            <Link
              href="/lawyers/register"
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-blue-600 text-white text-sm font-semibold hover:bg-blue-700 transition-colors"
            >
              <UserPlus className="w-4 h-4" /> Register Now — Free
            </Link>
          </div>
        )}

        {/* Free listing CTA banner */}
        {freeLeft > 0 && lawyers.length > 0 && (
          <div className="mt-8 bg-blue-50 border border-blue-200 rounded-xl px-5 py-4 flex flex-col sm:flex-row items-start sm:items-center gap-3">
            <div className="flex-1">
              <p className="text-sm font-semibold text-blue-800">
                🎉 {freeLeft} free listing{freeLeft !== 1 ? 's' : ''} remaining
              </p>
              <p className="text-xs text-blue-600 mt-0.5">
                The first {FREE_LISTING_LIMIT} attorneys to register get a free permanent listing. After that, listings will be ₱999–₱2,999/month.
              </p>
            </div>
            <Link
              href="/lawyers/register"
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-blue-600 text-white text-xs font-semibold hover:bg-blue-700 transition-colors shrink-0"
            >
              <UserPlus className="w-3.5 h-3.5" /> Claim Free Listing
            </Link>
          </div>
        )}
      </main>
    </div>
  )
}

export default function LawyersPage() {
  return (
    <Suspense fallback={
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="w-6 h-6 border-2 border-blue-500 border-t-transparent rounded-full animate-spin" />
      </div>
    }>
      <LawyersContent />
    </Suspense>
  )
}
