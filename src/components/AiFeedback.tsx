'use client'

import { useState } from 'react'
import { ThumbsUp, ThumbsDown } from 'lucide-react'

interface AiFeedbackProps {
  feature: 'ask' | 'contract_review' | 'compliance' | 'compare' | 'summarize'
  refId?: string | null
}

export default function AiFeedback({ feature, refId }: AiFeedbackProps) {
  const [sent, setSent]       = useState<1 | -1 | null>(null)
  const [showComment, setShowComment] = useState(false)
  const [comment, setComment] = useState('')
  const [loading, setLoading] = useState(false)

  async function submit(rating: 1 | -1) {
    if (sent) return
    setLoading(true)
    try {
      await fetch('/api/feedback', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ feature, refId: refId ?? undefined, rating, comment: comment || undefined }),
      })
      setSent(rating)
      setShowComment(false)
    } catch { /* silent */ }
    setLoading(false)
  }

  if (sent) {
    return (
      <div className="flex items-center gap-2 text-sm text-gray-500 mt-2">
        {sent === 1 ? <ThumbsUp size={14} className="text-green-500" /> : <ThumbsDown size={14} className="text-red-400" />}
        <span>Thank you for your feedback!</span>
      </div>
    )
  }

  return (
    <div className="mt-3">
      <div className="flex items-center gap-3">
        <span className="text-xs text-gray-400">Was this helpful?</span>
        <button
          onClick={() => submit(1)}
          disabled={loading}
          className="flex items-center gap-1 text-xs text-gray-500 hover:text-green-600 transition-colors disabled:opacity-50"
        >
          <ThumbsUp size={14} /> Yes
        </button>
        <button
          onClick={() => { setShowComment(true) }}
          disabled={loading}
          className="flex items-center gap-1 text-xs text-gray-500 hover:text-red-500 transition-colors disabled:opacity-50"
        >
          <ThumbsDown size={14} /> No
        </button>
      </div>

      {showComment && (
        <div className="mt-2 flex gap-2">
          <input
            type="text"
            value={comment}
            onChange={(e) => setComment(e.target.value)}
            placeholder="What could be improved? (optional)"
            maxLength={500}
            className="flex-1 text-xs border border-gray-200 rounded-lg px-3 py-1.5 focus:outline-none focus:ring-1 focus:ring-blue-300"
          />
          <button
            onClick={() => submit(-1)}
            disabled={loading}
            className="text-xs bg-gray-100 hover:bg-gray-200 text-gray-700 px-3 py-1.5 rounded-lg transition-colors disabled:opacity-50"
          >
            Send
          </button>
        </div>
      )}
    </div>
  )
}
