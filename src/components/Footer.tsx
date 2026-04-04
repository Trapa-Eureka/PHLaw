import Link from 'next/link'

export default function Footer() {
  return (
    <footer className="border-t border-gray-200 bg-white mt-auto">
      <div className="max-w-6xl mx-auto px-4 py-5 flex flex-col sm:flex-row items-center justify-between gap-3">
        <p className="text-xs text-gray-400">
          © {new Date().getFullYear()} PH-Law — Philippine Laws, Cases & Issuances
        </p>
        <div className="flex flex-wrap justify-center gap-x-5 gap-y-2">
          <Link
            href="/forms"
            className="text-xs text-gray-400 hover:text-gray-600 transition-colors"
          >
            Legal Forms
          </Link>
          <Link
            href="/how-to-use"
            className="text-xs text-gray-400 hover:text-gray-600 transition-colors"
          >
            How to Use
          </Link>
          <Link
            href="/terms"
            className="text-xs text-gray-400 hover:text-gray-600 transition-colors"
          >
            Terms of Use
          </Link>
          <Link
            href="/privacy"
            className="text-xs text-gray-400 hover:text-gray-600 transition-colors"
          >
            Privacy Policy
          </Link>
          <Link
            href="/account"
            className="text-xs text-gray-400 hover:text-gray-600 transition-colors"
          >
            My Account
          </Link>
          <Link
            href="/contact"
            className="text-xs text-gray-400 hover:text-gray-600 transition-colors"
          >
            Contact
          </Link>
        </div>
      </div>
    </footer>
  )
}
