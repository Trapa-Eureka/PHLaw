'use client'

import { useRef, useState } from 'react'
import { Camera, Loader2, X } from 'lucide-react'
import { createClient } from '@/lib/supabase/client'

interface Props {
  currentUrl: string | null
  name: string                         // used for avatar fallback letter
  onUpload: (url: string | null) => void
}

const BUCKET    = 'lawyer-photos'
const MAX_BYTES = 2 * 1024 * 1024     // 2 MB

export default function LawyerPhotoUpload({ currentUrl, name, onUpload }: Props) {
  const inputRef             = useRef<HTMLInputElement>(null)
  const [preview, setPreview]= useState<string | null>(currentUrl)
  const [loading, setLoading]= useState(false)
  const [error,   setError]  = useState('')

  async function handleFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    if (!inputRef.current) return
    inputRef.current.value = ''           // allow re-selecting same file

    if (!file) return
    if (!file.type.startsWith('image/')) {
      setError('Please select an image file (JPG, PNG, WEBP).')
      return
    }
    if (file.size > MAX_BYTES) {
      setError('Image must be under 2 MB.')
      return
    }

    setError('')
    setLoading(true)

    // Local preview while uploading
    const objectUrl = URL.createObjectURL(file)
    setPreview(objectUrl)

    try {
      const supabase  = createClient()
      const ext       = file.name.split('.').pop() ?? 'jpg'
      const filename  = `${crypto.randomUUID()}.${ext}`

      const { error: uploadErr } = await supabase.storage
        .from(BUCKET)
        .upload(filename, file, { upsert: false, contentType: file.type })

      if (uploadErr) {
        setError('Upload failed: ' + uploadErr.message)
        setPreview(currentUrl)
        onUpload(null)
        return
      }

      const { data } = supabase.storage.from(BUCKET).getPublicUrl(filename)
      setPreview(data.publicUrl)
      onUpload(data.publicUrl)
    } catch {
      setError('Upload failed. Please try again.')
      setPreview(currentUrl)
      onUpload(null)
    } finally {
      setLoading(false)
      URL.revokeObjectURL(objectUrl)
    }
  }

  function handleRemove() {
    setPreview(null)
    onUpload(null)
    setError('')
  }

  const initials = name.trim().charAt(0).toUpperCase() || '?'

  return (
    <div className="flex flex-col items-center gap-3">
      {/* Photo circle */}
      <div className="relative group">
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          className="w-24 h-24 rounded-full overflow-hidden bg-blue-100 flex items-center justify-center text-3xl font-bold text-blue-600 border-2 border-dashed border-blue-200 hover:border-blue-400 transition-colors focus:outline-none"
          title="Click to upload photo"
        >
          {loading ? (
            <Loader2 className="w-6 h-6 text-blue-400 animate-spin" />
          ) : preview ? (
            <img
              src={preview}
              alt="Profile"
              className="w-full h-full object-cover"
            />
          ) : (
            initials
          )}
        </button>

        {/* Camera overlay */}
        {!loading && (
          <div
            onClick={() => inputRef.current?.click()}
            className="absolute inset-0 rounded-full bg-black/30 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity cursor-pointer"
          >
            <Camera className="w-5 h-5 text-white" />
          </div>
        )}

        {/* Remove button */}
        {preview && !loading && (
          <button
            type="button"
            onClick={handleRemove}
            className="absolute -top-1 -right-1 w-5 h-5 bg-red-500 text-white rounded-full flex items-center justify-center hover:bg-red-600 transition-colors"
            title="Remove photo"
          >
            <X className="w-3 h-3" />
          </button>
        )}
      </div>

      {/* Label */}
      <div className="text-center">
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          className="text-xs text-blue-600 hover:text-blue-700 font-medium transition-colors"
        >
          {preview ? 'Change photo' : 'Upload photo'}
        </button>
        <p className="text-xs text-gray-400 mt-0.5">JPG · PNG · WEBP · max 2MB</p>
      </div>

      {error && (
        <p className="text-xs text-red-600 text-center max-w-[180px]">{error}</p>
      )}

      {/* Hidden file input */}
      <input
        ref={inputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        className="hidden"
        onChange={handleFile}
      />
    </div>
  )
}
