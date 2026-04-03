import Link from 'next/link'
import { ArrowLeft, Mail } from 'lucide-react'

export const metadata = {
  title: 'Contact — PH-Law',
  description: 'Contact PH-Law for suggestions, bug reports, or business inquiries.',
}

const CONTACTS = [
  {
    title: 'Site Suggestions',
    desc: "Have an idea to improve PH-Law? We'd love to hear it — feature requests, UX feedback, new law categories, or anything else.",
    email: '1982gaya@gmail.com',
    subject: 'PH-Law Site Suggestion',
  },
  {
    title: 'Bug Report',
    desc: 'Found a broken link, incorrect data, search issue, or any other problem? Please let us know so we can fix it.',
    email: '1982gaya@gmail.com',
    subject: 'PH-Law Bug Report',
  },
  {
    title: 'Business & Partnership',
    desc: 'Interested in advertising, API access, white-label licensing, law firm partnerships, or any other business collaboration?',
    email: '1982gaya@gmail.com',
    subject: 'PH-Law Business Inquiry',
  },
]

export default function ContactPage() {
  return (
    <div className="min-h-screen bg-gray-50">
      <header className="fixed top-0 left-0 right-0 z-50 bg-white border-b border-gray-200 px-4 py-4">
        <div className="max-w-3xl mx-auto flex items-center gap-3">
          <Link href="/" className="hover:opacity-75 transition-opacity">
            <h1 className="text-xl font-bold text-gray-900 leading-tight">PH-Law</h1>
            <p className="text-xs text-gray-500">Philippine Laws, Cases & Issuances</p>
          </Link>
        </div>
      </header>

      <div className="max-w-3xl mx-auto px-4 pt-32 pb-16">
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 text-sm text-gray-500 hover:text-blue-600 mb-8 transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to Search
        </Link>

        <h2 className="text-2xl font-bold text-gray-900 mb-2">Contact</h2>
        <p className="text-sm text-gray-500 mb-10">
          We read every message. Choose the appropriate category below.
        </p>

        <div className="flex flex-col gap-4">
          {CONTACTS.map((c) => (
            <div
              key={c.title}
              className="bg-white border border-gray-200 rounded-xl p-5 flex flex-col sm:flex-row sm:items-center gap-4"
            >
              <div className="flex-1 min-w-0">
                <p className="text-sm font-semibold text-gray-800 mb-1">{c.title}</p>
                <p className="text-xs text-gray-500 leading-relaxed">{c.desc}</p>
              </div>
              <a
                href={`mailto:${c.email}?subject=${encodeURIComponent(c.subject)}`}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-gray-900 text-white text-xs font-medium hover:bg-gray-700 transition-colors shrink-0"
              >
                <Mail className="w-3.5 h-3.5" />
                Send Email
              </a>
            </div>
          ))}
        </div>

        <p className="text-xs text-gray-400 mt-10 border-t border-gray-200 pt-6">
          All inquiries are sent to{' '}
          <span className="font-mono text-gray-500">1982gaya@gmail.com</span>.
          We aim to respond within 2–3 business days.
        </p>
      </div>
    </div>
  )
}
