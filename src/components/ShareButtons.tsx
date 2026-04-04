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

  // Facebook 공식 Share Dialog (유일하게 지원되는 방식)
  // display=touch → 모바일 최적화
  // redirect_uri → 공유 완료 후 원래 페이지로 복귀
  const fbUrl = appId
    ? `https://www.facebook.com/dialog/share?app_id=${appId}&display=touch&href=${encodeURIComponent(url)}&redirect_uri=${encodeURIComponent(url)}`
    : `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(url)}`

  const twUrl = `https://twitter.com/intent/tweet?text=${encodeURIComponent(shareTitle)}&url=${encodeURIComponent(url)}`

  function handleFacebook() {
    const isMobile = /Android|iPhone|iPad|iPod/i.test(navigator.userAgent)

    if (isMobile) {
      // window.location.href → iOS Universal Links / Android App Links 트리거
      // → FB 앱이 설치되어 있으면 앱의 Feed 공유 화면이 열림
      // → 미설치 시 모바일 브라우저에서 공유 다이얼로그 표시
      window.location.href = fbUrl
    } else {
      // PC: 새 창에서 공유 다이얼로그
      window.open(fbUrl, '_blank', 'noopener,noreferrer')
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
