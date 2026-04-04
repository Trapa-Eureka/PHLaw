import Link from 'next/link'
import { ArrowLeft } from 'lucide-react'

export const metadata = {
  title: 'Terms of Use — PH-Law',
  description: 'Terms of Use and Privacy information for PH-Law, the Philippine legal research platform.',
}

const sections = [
  {
    id: '1',
    title: '1. Acceptance of Terms',
    body: 'By accessing or using PH-Law ("the Platform"), you agree to be bound by these Terms of Use. If you do not agree, please discontinue use of the Platform.',
  },
  {
    id: '2',
    title: '2. Description of Service',
    body: 'PH-Law is an online legal research platform that aggregates publicly available Philippine legal materials, including Republic Acts, Executive Orders, Presidential Decrees, Commonwealth Acts, Supreme Court decisions, administrative issuances (BIR), and local government ordinances. Content is sourced from official and publicly accessible Philippine legal repositories including LawPhil, SC E-Library, the Official Gazette, Chan Robles Law Library, and government agency websites.',
  },
  {
    id: '3',
    title: '3. Not Legal Advice',
    highlight: true,
    body: 'The content on PH-Law is provided for informational and research purposes only and does not constitute legal advice. Nothing on this Platform should be construed as legal advice or legal opinion tailored to your specific situation, a substitute for consultation with a licensed attorney, an official interpretation of any Philippine law or court ruling, or a guarantee of any legal outcome. For any specific legal matter, consult a qualified attorney licensed to practice in the Philippines.',
  },
  {
    id: '4',
    title: '4. Accuracy and Completeness',
    body: 'PH-Law makes no warranty, express or implied, as to the completeness, accuracy, or timeliness of any content. Laws may be amended, repealed, or superseded after collection. Always verify the current official text of any law or ruling directly through official government sources (Official Gazette, SC E-Library, relevant agency websites).',
  },
  {
    id: '5',
    title: '5. Document Templates',
    body: 'PH-Law offers 15 downloadable legal document templates based on Philippine law (including residential and commercial leases, employment contracts, deeds of sale, powers of attorney, NDAs, board resolutions, and more). These templates are provided as general starting points only, are not tailored to your specific legal situation, may not reflect the most current legal requirements, and should be reviewed by a licensed Philippine attorney before signing or use. They do not create an attorney-client relationship. PH-Law expressly disclaims all liability arising from reliance on any template document.',
  },
  {
    id: '6',
    title: '6. Limitation of Liability',
    body: 'To the fullest extent permitted by law, PH-Law and its operators shall not be liable for errors, omissions, or inaccuracies in content; loss or damage arising from reliance on information found on this Platform; direct, indirect, incidental, or consequential damages; or interruption or unavailability of the Platform. Your use of PH-Law is entirely at your own risk.',
  },
  {
    id: '7',
    title: '7. Intellectual Property',
    body: 'The compilation, organization, search indexing, and presentation of content on PH-Law is the intellectual property of the Platform\'s operators. Individual legal texts (statutes, court decisions, issuances) are public domain documents of the Philippine government. You may view, print, and save content for personal non-commercial research. Systematic scraping, bulk downloading, or redistribution without prior written permission is prohibited.',
  },
  {
    id: '8',
    title: '8. Third-Party Links',
    body: 'This Platform contains links to external websites (LawPhil, Chan Robles, Official Gazette, SC E-Library, etc.). PH-Law is not responsible for the content, accuracy, or availability of these external sites.',
  },
  {
    id: '9',
    title: '9. Privacy and Data',
    subsections: [
      {
        title: 'User Accounts',
        body: 'PH-Law requires registration to purchase legal form templates. We collect your email address, name (optional), and securely hashed password. Google OAuth sign-in is also supported. For full details, see our Privacy Policy.',
      },
      {
        title: 'Server Logs',
        body: 'Standard server logs (IP addresses, browser type, pages visited, timestamps) are generated automatically. This data is used solely for security, error monitoring, and aggregate analytics. It is not sold or shared with third parties for marketing purposes.',
      },
      {
        title: 'Search Query Processing',
        body: 'Search queries are transmitted to third-party AI services (Voyage AI) for semantic search embedding. Queries are not permanently stored by PH-Law or linked to individual users.',
      },
      {
        title: 'Compliance',
        body: 'PH-Law processes data in accordance with the Republic of the Philippines Data Privacy Act of 2012 (RA 10173). Users in the European Economic Area should note that server log data (including IP addresses) constitutes personal data under the GDPR.',
      },
    ],
  },
  {
    id: '10',
    title: '10. Prohibited Uses',
    body: 'You agree not to use PH-Law to engage in any unlawful activity, systematically scrape or harvest content, interfere with the Platform\'s operation, or attempt unauthorized access to any part of the Platform or its infrastructure.',
  },
  {
    id: '11',
    title: '11. Modifications',
    body: 'PH-Law reserves the right to modify, suspend, or discontinue any part of the Platform at any time. These Terms may be updated periodically. Continued use after any modification constitutes acceptance of the revised Terms.',
  },
  {
    id: '12',
    title: '12. Governing Law',
    body: 'These Terms are governed by the laws of the Republic of the Philippines. Any dispute arising from these Terms or your use of the Platform shall be subject to the jurisdiction of the appropriate Philippine courts.',
  },
]

export default function TermsPage() {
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

        <h2 className="text-2xl font-bold text-gray-900 mb-1">Terms of Use</h2>
        <p className="text-xs text-gray-400 mb-10">Effective Date: April 2026</p>

        <div className="space-y-8">
          {sections.map((s) => (
            <section key={s.id}>
              <h3 className={`text-sm font-semibold mb-2 ${s.highlight ? 'text-red-700' : 'text-gray-800'}`}>
                {s.title}
              </h3>
              {s.highlight && (
                <div className="bg-red-50 border border-red-200 rounded-lg px-4 py-3 mb-2">
                  <p className="text-sm text-red-800 leading-relaxed">{s.body}</p>
                </div>
              )}
              {!s.highlight && s.body && (
                <p className="text-sm text-gray-600 leading-relaxed">{s.body}</p>
              )}
              {s.subsections && (
                <div className="space-y-3 mt-2">
                  {s.subsections.map((sub) => (
                    <div key={sub.title}>
                      <p className="text-xs font-semibold text-gray-500 mb-1">{sub.title}</p>
                      <p className="text-sm text-gray-600 leading-relaxed">{sub.body}</p>
                    </div>
                  ))}
                </div>
              )}
            </section>
          ))}
        </div>

        <p className="text-xs text-gray-400 border-t border-gray-200 pt-6 mt-10">
          These Terms of Use are updated periodically to reflect changes in the Platform's features and applicable law.
        </p>
      </div>
    </div>
  )
}
