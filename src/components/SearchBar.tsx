'use client'

import { useState, useCallback, useEffect } from 'react'
import { Search } from 'lucide-react'
import type { LawCategory } from '@/lib/supabase/types'

const CATEGORIES: { value: LawCategory | ''; label: string }[] = [
  { value: '', label: 'All Categories' },
  { value: 'constitution', label: 'Constitution' },
  { value: 'republic_act', label: 'Republic Acts' },
  { value: 'executive_order', label: 'Executive Orders' },
  { value: 'administrative_order', label: 'Administrative Orders' },
  { value: 'presidential_decree', label: 'Presidential Decrees' },
  { value: 'commonwealth_act', label: 'Commonwealth Acts' },
  { value: 'batas_pambansa', label: 'Batas Pambansa' },
]

interface SearchBarProps {
  onSearch: (query: string, category: LawCategory | '') => void
  loading?: boolean
  initialQuery?: string
}

export default function SearchBar({ onSearch, loading, initialQuery = '' }: SearchBarProps) {
  const [query, setQuery] = useState(initialQuery)
  const [category, setCategory] = useState<LawCategory | ''>('')

  useEffect(() => {
    setQuery(initialQuery)
  }, [initialQuery])

  const handleSubmit = useCallback(
    (e: React.FormEvent) => {
      e.preventDefault()
      if (query.trim().length >= 2) onSearch(query.trim(), category)
    },
    [query, category, onSearch]
  )

  return (
    <form onSubmit={handleSubmit} className="w-full max-w-3xl mx-auto">
      <div className="flex flex-col sm:flex-row gap-2">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 w-5 h-5" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search laws, cases, orders... (e.g. labor code, RA 11765)"
            className="w-full pl-10 pr-4 py-3 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            minLength={2}
          />
        </div>
        <select
          value={category}
          onChange={(e) => setCategory(e.target.value as LawCategory | '')}
          className="px-3 py-3 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white"
        >
          {CATEGORIES.map((c) => (
            <option key={c.value} value={c.value}>
              {c.label}
            </option>
          ))}
        </select>
        <button
          type="submit"
          disabled={loading || query.trim().length < 2}
          className="px-6 py-3 bg-blue-600 text-white rounded-lg text-sm font-medium hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
        >
          {loading ? 'Searching...' : 'Search'}
        </button>
      </div>
    </form>
  )
}
