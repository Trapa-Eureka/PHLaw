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

  const fbWebUrl = appId
    ? `https://www.facebook.com/dialog/share?app_id=${appId}&href=${encodeURIComponent(url)}&display=touch`
    : `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(url)}`

  const twUrl = `https://twitter.com/intent/tweet?text=${encodeURIComponent(shareTitle)}&url=${encodeURIComponent(url)}`

  function handleFacebook() {
    const ua = navigator.userAgent

    if (/Android/i.test(ua) && appId) {
      // Android: Intent URL → FB 앱 직접 실행, 미설치 시 브라우저 폴백
      const intentUrl =
        `intent://www.facebook.com/dialog/share` +
        `?app_id=${appId}&href=${encodeURIComponent(url)}` +
        `#Intent;scheme=https;package=com.facebook.katana` +
        `;fallbackUrl=${encodeURIComponent(fbWebUrl)};end`
      window.location.href = intentUrl
    } else {
      // iOS: Universal Links가 FB 앱 자동 처리
      // Desktop: 브라우저에서 공유 다이얼로그 오픈
      window.open(fbWebUrl, '_blank', 'noopener,noreferrer')
    }
  }

  function handleCopy() {
    navigator.clipboard.writeText(url).then(() => {
      setCopied(true)
      setTimeout(() => setCopied(false), 2000)
    })
  }

  return (
    <div className="flex items-center gap-3">
      <span className="text-xs text-gray-400">Share:</span>

      <button
        onClick={handleFacebook}
        className="text-xs text-gray-400 hover:text-blue-600 transition-colors font-medium"
      >
        Facebook
      </button>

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
