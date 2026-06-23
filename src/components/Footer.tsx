import Link from 'next/link'
import NewsletterSignup from './NewsletterSignup'

export default function Footer() {
  return (
    <footer className="border-t border-gray-200 bg-white mt-auto">
      {/* 뉴스레터 구독 */}
      <div className="border-b border-gray-100 bg-gray-50">
        <div className="max-w-6xl mx-auto px-4 py-4 flex flex-col sm:flex-row items-start sm:items-center gap-3">
          <div className="shrink-0">
            <p className="text-xs font-semibold text-gray-700">Weekly Legal Updates</p>
            <p className="text-xs text-gray-400">New laws, cases & issuances every Monday</p>
          </div>
          <div className="sm:ml-6 w-full sm:w-auto">
            <NewsletterSignup />
          </div>
        </div>
      </div>

      {/* 기존 링크 */}
      <div className="max-w-6xl mx-auto px-4 py-5 flex flex-col sm:flex-row items-center justify-between gap-3">
        <p className="text-xs text-gray-400">
          © {new Date().getFullYear()} PH-Law — Philippine Laws, Cases & Issuances
        </p>
        <div className="flex flex-wrap justify-center gap-x-5 gap-y-2">
          {/* 임시 숨김: Legal Literacy + Legal Dictionary (복구 시 주석 해제)
          <Link href="/learn"      className="text-xs text-gray-400 hover:text-gray-600 transition-colors">Legal Literacy</Link>
          <Link href="/dictionary" className="text-xs text-gray-400 hover:text-gray-600 transition-colors">Legal Dictionary</Link>
          */}
          {/* 임시 숨김: Legal Forms (복구 시 주석 해제)
          <Link href="/forms"      className="text-xs text-gray-400 hover:text-gray-600 transition-colors">Legal Forms</Link>
          */}
          <Link href="/how-to-use" className="text-xs text-gray-400 hover:text-gray-600 transition-colors">How to Use</Link>
          <Link href="/terms"      className="text-xs text-gray-400 hover:text-gray-600 transition-colors">Terms of Use</Link>
          <Link href="/privacy"    className="text-xs text-gray-400 hover:text-gray-600 transition-colors">Privacy Policy</Link>
          <Link href="/account"    className="text-xs text-gray-400 hover:text-gray-600 transition-colors">My Account</Link>
          <Link href="/contact"    className="text-xs text-gray-400 hover:text-gray-600 transition-colors">Contact</Link>
        </div>
      </div>
    </footer>
  )
}
