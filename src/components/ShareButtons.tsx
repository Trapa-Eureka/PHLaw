'use client'

import { useState, useEffect, useRef } from 'react'
import { Copy, Check } from 'lucide-react'

interface Props {
  url: string
  title: string
}

export default function ShareButtons({ url, title }: Props) {
  const [copied, setCopied] = useState(false)
  // setTimeout ref — 언마운트 후 setCopied 호출 방지
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  useEffect(() => () => { if (timerRef.current) clearTimeout(timerRef.current) }, [])

  // const shareTitle = `${title} — PH-Law`
  // const appId = process.env.NEXT_PUBLIC_FACEBOOK_APP_ID

  // const fbUrl = appId
  //   ? `https://www.facebook.com/dialog/share?app_id=${appId}&display=touch&href=${encodeURIComponent(url)}&redirect_uri=${encodeURIComponent(url)}`
  //   : `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(url)}`

  // const twUrl = `https://twitter.com/intent/tweet?text=${encodeURIComponent(shareTitle)}&url=${encodeURIComponent(url)}`

  function handleCopy() {
    navigator.clipboard.writeText(url).then(() => {
      setCopied(true)
      if (timerRef.current) clearTimeout(timerRef.current)
      timerRef.current = setTimeout(() => setCopied(false), 2000)
    })
  }

  return (
    <div className="flex items-center gap-3">
      <span className="text-xs text-gray-400">Share:</span>

      {/* <button
        onClick={() => {
          const isMobile = /Android|iPhone|iPad|iPod/i.test(navigator.userAgent)
          if (isMobile) {
            window.location.href = fbUrl
          } else {
            window.open(fbUrl, '_blank', 'noopener,noreferrer')
          }
        }}
        className="text-xs text-gray-400 hover:text-blue-600 transition-colors font-medium"
      >
        Facebook
      </button> */}

      {/* <a
        href={twUrl}
        target="_blank"
        rel="noopener noreferrer"
        className="text-xs text-gray-400 hover:text-sky-500 transition-colors font-medium"
      >
        X (Twitter)
      </a> */}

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
