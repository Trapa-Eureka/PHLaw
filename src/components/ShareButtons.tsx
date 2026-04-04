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
  const appId = process.env.NEXT_PUBLIC_FACEBOOK_APP_ID

  const fbWebUrl = appId
    ? `https://www.facebook.com/dialog/share?app_id=${appId}&href=${encodeURIComponent(url)}&display=touch`
    : `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(url)}`

  const twUrl = `https://twitter.com/intent/tweet?text=${encodeURIComponent(shareTitle)}&url=${encodeURIComponent(url)}`

  function handleFacebook() {
    const isMobile = /Android|iPhone|iPad|iPod/i.test(navigator.userAgent)

    if (!isMobile) {
      window.open(fbWebUrl, '_blank', 'noopener,noreferrer')
      return
    }

    // 모바일: fb:// 딥링크로 FB 앱 직접 오픈
    // 앱이 열리면 페이지가 hidden 상태로 바뀌므로 폴백 취소
    // 앱이 없으면 1500ms 후 웹 브라우저로 폴백
    let fallbackTimer: ReturnType<typeof setTimeout>

    const onVisibilityChange = () => {
      if (document.hidden) {
        clearTimeout(fallbackTimer)
        document.removeEventListener('visibilitychange', onVisibilityChange)
      }
    }

    document.addEventListener('visibilitychange', onVisibilityChange)

    fallbackTimer = setTimeout(() => {
      document.removeEventListener('visibilitychange', onVisibilityChange)
      window.open(fbWebUrl, '_blank', 'noopener,noreferrer')
    }, 1500)

    // fb:// 딥링크 실행 (iOS · Android 공통)
    window.location.href = `fb://share?href=${encodeURIComponent(url)}`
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
