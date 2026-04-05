'use client'

import { useState } from 'react'
import { Camera, Loader2 } from 'lucide-react'
import { createClient } from '@/lib/supabase/client'

const BUCKET    = 'lawyer-photos'
const MAX_BYTES = 2 * 1024 * 1024

interface Props {
  lawyerId: string
  currentUrl: string | null
  name: string
  editable?: boolean   // only shown when the lawyer views their own profile (future auth integration)
}

export default function LawyerProfilePhoto({ lawyerId, currentUrl, name, editable = false }: Props) {
  const [url,     setUrl]     = useState<string | null>(currentUrl)
  const [loading, setLoading] = useState(false)
  const [error,   setError]   = useState('')

  const initials = name.trim().charAt(0).toUpperCase() || '?'

  if (!editable) {
    return (
      <div className="w-20 h-20 rounded-full bg-blue-100 flex items-center justify-center text-3xl font-bold text-blue-600 mx-auto mb-4 overflow-hidden">
        {url
          ? <img src={url} alt={name} className="w-full h-full object-cover" />
          : initials
        }
      </div>
    )
  }

  async function handleFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return

    if (!file.type.startsWith('image/')) { setError('Image files only.'); return }
    if (file.size > MAX_BYTES) { setError('Max 2 MB.'); return }

    setError('')
    setLoading(true)
    const preview = URL.createObjectURL(file)
    setUrl(preview)

    try {
      const supabase = createClient()
      const ext      = file.name.split('.').pop() ?? 'jpg'
      const filename = `${crypto.randomUUID()}.${ext}`

      const { error: upErr } = await supabase.storage
        .from(BUCKET)
        .upload(filename, file, { upsert: false, contentType: file.type })

      if (upErr) { setError('Upload failed.'); setUrl(currentUrl); return }

      const { data } = supabase.storage.from(BUCKET).getPublicUrl(filename)
      setUrl(data.publicUrl)

      // Persist to DB
      await fetch(`/api/lawyers/${lawyerId}/photo`, {
        method:  'POST',
        headers: { 'Content-Type': 'application/json' },
        body:    JSON.stringify({ url: data.publicUrl }),
      })
    } catch {
      setError('Upload failed.')
      setUrl(currentUrl)
    } finally {
      setLoading(false)
      URL.revokeObjectURL(preview)
    }
  }

  return (
    <div className="relative group mx-auto w-20 h-20 mb-4">
      <div className="w-20 h-20 rounded-full bg-blue-100 flex items-center justify-center text-3xl font-bold text-blue-600 overflow-hidden">
        {loading
          ? <Loader2 className="w-6 h-6 text-blue-400 animate-spin" />
          : url
            ? <img src={url} alt={name} className="w-full h-full object-cover" />
            : initials
        }
      </div>
      <label className="absolute inset-0 rounded-full bg-black/30 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity cursor-pointer">
        <Camera className="w-5 h-5 text-white" />
        <input
          type="file"
          accept="image/jpeg,image/png,image/webp"
          className="hidden"
          onChange={handleFile}
        />
      </label>
      {error && (
        <p className="absolute -bottom-5 left-1/2 -translate-x-1/2 text-xs text-red-500 whitespace-nowrap">{error}</p>
      )}
    </div>
  )
}
