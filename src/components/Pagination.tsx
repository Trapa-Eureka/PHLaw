'use client'

import { ChevronLeft, ChevronRight } from 'lucide-react'

interface PaginationProps {
  page: number
  totalPages: number
  onPageChange: (page: number) => void
}

export default function Pagination({ page, totalPages, onPageChange }: PaginationProps) {
  if (totalPages <= 1) return null

  // 표시할 페이지 번호 목록 (최대 5개)
  const getPageNumbers = () => {
    const delta = 2
    const range: number[] = []
    const start = Math.max(1, page - delta)
    const end = Math.min(totalPages, page + delta)
    for (let i = start; i <= end; i++) range.push(i)

    if (range[0] > 1) {
      range.unshift(-1) // 앞 생략 (...)
      range.unshift(1)
    }
    if (range[range.length - 1] < totalPages) {
      range.push(-2) // 뒤 생략 (...)
      range.push(totalPages)
    }
    return range
  }

  return (
    <div className="flex items-center justify-center gap-1 mt-4">
      {/* 이전 */}
      <button
        onClick={() => onPageChange(page - 1)}
        disabled={page <= 1}
        className="flex items-center gap-0.5 px-2 py-1.5 rounded text-xs text-gray-600 hover:bg-gray-100 disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
      >
        <ChevronLeft className="w-3.5 h-3.5" />
        Prev
      </button>

      {/* 페이지 번호 */}
      {getPageNumbers().map((p, i) =>
        p < 0 ? (
          <span key={`ellipsis-${i}`} className="px-1 text-xs text-gray-400">…</span>
        ) : (
          <button
            key={p}
            onClick={() => onPageChange(p)}
            className={`w-7 h-7 rounded text-xs font-medium transition-colors ${
              p === page
                ? 'bg-blue-600 text-white'
                : 'text-gray-600 hover:bg-gray-100'
            }`}
          >
            {p}
          </button>
        )
      )}

      {/* 다음 */}
      <button
        onClick={() => onPageChange(page + 1)}
        disabled={page >= totalPages}
        className="flex items-center gap-0.5 px-2 py-1.5 rounded text-xs text-gray-600 hover:bg-gray-100 disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
      >
        Next
        <ChevronRight className="w-3.5 h-3.5" />
      </button>
    </div>
  )
}
