'use client'

import { useEffect } from 'react'

interface Props {
  slot: string
  format?: 'auto' | 'fluid' | 'rectangle' | 'horizontal'
  className?: string
}

declare global {
  interface Window { adsbygoogle: unknown[] }
}

export default function AdUnit({ slot, format = 'auto', className = '' }: Props) {
  const clientId = process.env.NEXT_PUBLIC_ADSENSE_CLIENT

  useEffect(() => {
    if (!clientId || !slot) return
    try {
      (window.adsbygoogle = window.adsbygoogle || []).push({})
    } catch {}
  }, [clientId, slot])

  // Client ID 또는 Slot이 없으면 렌더링 안 함 (로컬 개발 / 미설정 시)
  if (!clientId || !slot) return null

  return (
    <div className={`overflow-hidden ${className}`}>
      <ins
        className="adsbygoogle"
        style={{ display: 'block' }}
        data-ad-client={clientId}
        data-ad-slot={slot}
        data-ad-format={format}
        data-full-width-responsive="true"
      />
    </div>
  )
}
