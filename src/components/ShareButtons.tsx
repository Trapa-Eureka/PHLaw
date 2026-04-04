'use client'

import { useState } from 'react'
import { Copy, Check } from 'lucide-react'

interface Props {
  url: string
  title: string
}

export default function ShareButtons({ url, title }: Props) {
  const [copied, setCopied] = useState(false)

  const shareTitle = `${title} — PH-Law`
  const appId      = process.env.NEXT_PUBLIC_FACEBOOK_APP_ID

  // App ID 있으면 dialog/share (모바일 앱에서 공유 다이얼로그 정상 동작)
  // 없으면 sharer.php 폴백 (PC에서만 정상 동작)
  const fbUrl = appId
    ? `https://www.facebook.com/dialog/share?app_id=${appId}&href=${encodeURIComponent(url)}&display=touch`
    : `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(url)}`

  const twUrl = `https://twitter.com/intent/tweet?text=${encodeURIComponent(shareTitle)}&url=${encodeURIComponent(url)}`

  function handleCopy() {
    navigator.clipboard.writeText(url).then(() => {
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    })
  }

  return (
    <div className="flex items-center gap-3">
      <span className="text-xs text-gray-400">Share:</span>

      <a
        href={fbUrl}
        target="_blank"
        rel="noopener noreferrer"
        className="text-xs text-gray-400 hover:text-blue-600 transition-colors font-medium"
      >
        Facebook
      </a>

      <a
        href={twUrl}
        target="_blank"
        rel="noopener noreferrer"
        className="text-xs text-gray-400 hover:text-sky-500 transition-colors font-medium"
      >
        X (Twitter)
      </a>

      <button
        onClick={handleCopy}
        className="inline-flex items-center gap-1 text-xs text-gray-400 hover:text-gray-600 transition-colors font-medium"
        title="Copy link"
      >
        {copied ? (
          <>
            <Check className="w-3 h-3 text-green-500" />
            <span className="text-green-500">Copied!</span>
          </>
        ) : (
          <>
            <Copy className="w-3 h-3" />
            Copy
          </>
        )}
      </button>
    </div>
  )
}
