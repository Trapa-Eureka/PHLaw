'use client'

import { Mail, Phone } from 'lucide-react'

interface Props {
  lawyerId: string
  email: string
  phone: string | null
}

export default function LawyerContactButtons({ lawyerId, email, phone }: Props) {
  async function handleInquiry() {
    // Fire-and-forget referral count
    fetch(`/api/lawyers/${lawyerId}/referral`, { method: 'POST' }).catch(() => {})
  }

  return (
    <div className="mt-5 space-y-2">
      <a
        href={`mailto:${email}?subject=Legal Inquiry via PH-Law`}
        onClick={handleInquiry}
        className="flex items-center justify-center gap-2 w-full py-2.5 rounded-xl bg-blue-600 text-white text-sm font-semibold hover:bg-blue-700 transition-colors"
      >
        <Mail className="w-4 h-4" /> Send Inquiry
      </a>
      {phone && (
        <a
          href={`tel:${phone}`}
          className="flex items-center justify-center gap-2 w-full py-2 rounded-xl border border-gray-200 text-gray-700 text-sm font-medium hover:border-blue-300 transition-colors"
        >
          <Phone className="w-4 h-4" /> {phone}
        </a>
      )}
    </div>
  )
}
