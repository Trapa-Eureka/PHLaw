import Link from 'next/link'
import { ArrowLeft } from 'lucide-react'

export const metadata = {
  title: 'Privacy Policy — PHLaw',
  description: 'Privacy Policy for PHLaw, the Philippine legal research platform.',
}

const sections = [
  {
    id: '1',
    title: '1. Overview',
    body: 'PHLaw ("the Platform") is an independent personal legal-information and legal-research project. This Privacy Policy explains what information we collect, why we process it, which service providers may receive it, how long it may be retained, and your rights regarding your personal data. PHLaw is not affiliated with or endorsed by any Philippine government agency, court, law firm, or bar organization.',
  },
  {
    id: '2',
    title: '2. Information We Collect',
    subsections: [
      {
        title: 'Account Information',
        body: 'When you register, we collect your email address, full name (optional), and a securely hashed password. If you sign in via Google OAuth, we receive your name and email address from Google.',
      },
      {
        title: 'Payment Records',
        body: 'When you purchase a legal form template (one of 30 available types), we collect your GCash reference number, the form type requested, and the transaction amount. We do not collect or store credit card or full GCash account credentials.',
      },
      {
        title: 'Usage and Security Data',
        body: 'Standard server and security logs may include an IP address, an IP-derived hash, browser or device information, pages visited, timestamps, and request metadata. For anonymous Ask usage limits, PHLaw stores only the minimum information needed to count requests: an IP-derived hash and timestamp. The original IP address is not stored in the Ask usage record.',
      },
      {
        title: 'Ask Questions and Uploaded Content',
        body: 'Questions submitted through Ask are processed to retrieve relevant legal materials and generate an AI-assisted summary. Before external AI processing, text is length-limited and common email addresses, phone numbers, addresses, and identification numbers are masked where detected. Anonymous Ask questions and answers are not saved to PHLaw\'s Ask history. Registered users may have their question, answer, and cited references saved to their account history. Uploaded images may be transmitted as supplied to the AI provider because image redaction cannot be guaranteed automatically. Please remove confidential, privileged, or unnecessary personal information before submitting any text or image, including names, addresses, phone numbers, license numbers, tax information, medical information, signatures, or case details.',
      },
      {
        title: 'Newsletter Subscription',
        body: 'If you subscribe to the PHLaw weekly newsletter, we collect your email address. This is used solely to send you weekly legal updates. You may unsubscribe at any time using the link included in every newsletter email. Subscriber data is stored in Supabase and is never shared with third parties for marketing purposes.',
      },
    ],
  },
  {
    id: '3',
    title: '3. How We Use Your Information',
    subsections: [
      {
        title: 'Account Management',
        body: 'Your email and name are used to authenticate your account and identify your payment history.',
      },
      {
        title: 'Payment Processing',
        body: 'GCash reference numbers are used solely to verify manual payments and deliver purchased legal form documents to your account.',
      },
      {
        title: 'Transactional Emails',
        body: 'We use your email address to send payment confirmations, document delivery notifications, and account-related messages. We do not send unsolicited marketing emails.',
      },
      {
        title: 'Security',
        body: 'Server log data (including IP addresses) is used to detect and prevent unauthorized access and abuse of the Platform.',
      },
      {
        title: 'Legal-information Search and AI Assistance',
        body: 'We process submitted questions and related search data to retrieve Philippine legal materials, classify the general topic of a request, generate AI-assisted summaries, display citations, enforce usage limits, prevent abuse, improve reliability, and respond to support or privacy requests. External AI requests are limited to the fields needed for the requested feature and are not intentionally accompanied by account identifiers, IP addresses, authentication tokens, or unrelated request metadata. PHLaw does not use Ask questions to provide legal representation or individualized legal advice.',
      },
    ],
  },
  {
    id: '4',
    title: '4. Data Sharing and Third Parties',
    subsections: [
      {
        title: 'Supabase',
        body: 'User accounts, payment records, registered-user Ask history, usage records, and session data are stored in Supabase (PostgreSQL), hosted on AWS infrastructure. Supabase processes data on our behalf under its applicable terms and privacy documentation.',
      },
      {
        title: 'Voyage AI',
        body: 'Sanitized, length-limited search text may be sent to Voyage AI to generate vector embeddings for semantic search. Account identifiers, IP addresses, authentication tokens, and unrelated request metadata are not sent as part of the embedding request. Voyage AI handles submitted data under its applicable terms and privacy documentation; PHLaw does not make a broader retention or deletion guarantee on Voyage AI\'s behalf.',
      },
      {
        title: 'Anthropic',
        body: 'Sanitized questions, selected and length-limited legal-reference excerpts, and—when the feature requires it—uploaded images are sent to Anthropic\'s API (Claude model) to generate an AI-assisted response. Contract text, enrichment text, quiz text, comparison excerpts, and compliance fields are similarly length-limited and masked where detectable. Uploaded images are not automatically anonymized, so users must remove sensitive information before upload. Account identifiers, IP addresses, authentication tokens, and unrelated request metadata are not included in the AI prompt. Anthropic processes submitted data under its applicable terms and privacy documentation.',
      },
      {
        title: 'Laya',
        body: 'PHLaw may use Laya to classify the general intent and legal domain of an Ask request before search. Only a sanitized, length-limited question and classification schema are sent; account identifiers, IP addresses, authentication tokens, images, retrieved legal text, and unrelated request metadata are not sent to Laya. In the local development configuration, Laya runs on the project\'s own local server. If Laya is hosted remotely for production, the relevant sanitized request may be processed by that hosting environment under its applicable terms.',
      },
      {
        title: 'Vercel',
        body: 'The Platform may be hosted and executed through Vercel. Vercel may process technical request data, logs, and security information as necessary to provide hosting, networking, and abuse-prevention services.',
      },
      {
        title: 'Resend',
        body: 'Transactional emails (payment confirmations, document delivery) are sent via Resend. Recipient email addresses are shared with Resend solely for delivery purposes.',
      },
      {
        title: 'Google AdSense',
        body: 'PHLaw uses Google AdSense to display advertisements. Google AdSense uses cookies to serve ads based on your prior visits to this website or other websites. Google\'s use of advertising cookies enables it and its partners to serve ads based on your visit to PHLaw and/or other sites on the Internet. You may opt out of personalized advertising by visiting Google\'s Ads Settings at https://adssettings.google.com. For more information, see Google\'s Privacy Policy at https://policies.google.com/privacy.',
      },
      {
        title: 'No Sale of Data',
        body: 'We do not sell, rent, or trade your personal information to any third party for marketing or advertising purposes.',
      },
    ],
  },
  {
    id: '5',
    title: '5. Data Retention',
    body: 'PHLaw applies the following operational retention periods: anonymous quota and API rate-limit records are deleted after 30 days; security and visitor logs after 90 days; summary request logs after 90 days; AI feedback after 365 days; anonymous comparison history after 30 days; and registered-user Ask, contract-review, compliance, comparison, and learning history after 730 days. These periods are enforced by a daily Vercel Cron job calling the Supabase retention function. Payment records are retained for up to five (5) years where needed for accounting, payment disputes, fraud prevention, or legal obligations; the account link is removed when a deletion request is completed where the schema allows it. Account credentials and newsletter data are retained until account closure, unsubscribe, or a valid deletion request. We do not intentionally retain these categories indefinitely.',
  },
  {
    id: '6',
    title: '6. Cookies and Session Storage',
    body: 'PHLaw uses the following types of cookies: (1) Session cookies — HTTP-only cookies to maintain your authenticated login session; (2) Advertising cookies — Google AdSense sets cookies to serve relevant advertisements. You can manage or disable advertising cookies via Google\'s Ads Settings or your browser\'s cookie settings. Disabling advertising cookies will not affect your ability to use the core features of PHLaw.',
  },
  {
    id: '7',
    title: '7. Your Rights',
    body: 'Under the Republic of the Philippines Data Privacy Act of 2012 (RA 10173), you have the right to be informed of how your data is processed; access a copy of your personal data held by us; correct inaccurate or outdated personal data; object to or restrict certain processing; and request erasure of your personal data, subject to legal retention requirements. To exercise these rights, contact us at 1982gaya@gmail.com using the subject “PHLaw Privacy Request” and include enough information for us to identify the relevant account or request. We may ask for reasonable verification before acting. We aim to acknowledge a request within five (5) business days and will explain any refusal or legally required retention.',
    highlight: false,
  },
  {
    id: '8',
    title: '8. Data Security',
    body: 'We implement HTTPS encryption in transit, bcrypt-based password hashing through the authentication provider, HTTP-only and SameSite session cookies, signed administrator sessions, timing-safe secret comparison, IP-hash-based rate limiting, request-size limits, prompt/input length limits, external-AI data minimization, Supabase Row-Level Security (RLS), service-role separation, restricted administrator access, and security-event logging. Operationally, administrator access is reviewed, secrets are kept in environment variables rather than source code, dependencies and deployments are checked before release, and retention cleanup is monitored. No internet service can guarantee absolute security; suspected incidents should be reported to 1982gaya@gmail.com.',
  },
  {
    id: '9',
    title: '9. Children\'s Privacy',
    body: 'PHLaw is not directed to individuals under the age of 18. We do not knowingly collect personal information from minors. If you believe a minor has provided us with personal data, please contact us at 1982gaya@gmail.com.',
  },
  {
    id: '10',
    title: '10. Changes to This Policy',
    body: 'We may update this Privacy Policy from time to time to reflect changes in our practices or applicable law. The updated policy will be posted on this page with a revised effective date. Continued use of the Platform after any update constitutes your acceptance of the revised policy.',
  },
  {
    id: '11',
    title: '11. Governing Law',
    body: 'This Privacy Policy is governed by the Republic of the Philippines Data Privacy Act of 2012 (RA 10173) and its implementing rules and regulations. For users in other jurisdictions (including the European Economic Area), please note that data may be processed outside your jurisdiction.',
  },
  {
    id: '12',
    title: '12. Contact',
    body: 'For privacy questions, access/correction requests, deletion requests, or complaints, please contact: 1982gaya@gmail.com. Use the subject “PHLaw Privacy Request” and identify the account or data involved without sending passwords or unnecessary sensitive information. We aim to acknowledge requests within five (5) business days. Deletion operations are performed by an authorized administrator through the protected privacy deletion API, followed by a verification query and an audit record; legally required payment records may be retained in minimized or de-linked form.',
  },
]

export default function PrivacyPage() {
  return (
    <div className="min-h-screen bg-gray-50">
      <header className="fixed top-0 left-0 right-0 z-50 bg-white border-b border-gray-200 px-4 py-4">
        <div className="max-w-3xl mx-auto flex items-center gap-3">
          <Link href="/" className="hover:opacity-75 transition-opacity">
            <h1 className="text-xl font-bold text-gray-900 leading-tight">PHLaw</h1>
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

        <h2 className="text-2xl font-bold text-gray-900 mb-1">Privacy Policy</h2>
        <p className="text-xs text-gray-400 mb-10">Effective Date: October 2026</p>

        <div className="space-y-8">
          {sections.map((s) => (
            <section key={s.id}>
              <h3 className="text-sm font-semibold text-gray-800 mb-2">{s.title}</h3>
              {s.body && (
                <p className="text-sm text-gray-600 leading-relaxed">{s.body}</p>
              )}
              {'subsections' in s && s.subsections && (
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
          Also see our{' '}
          <Link href="/terms" className="text-blue-500 hover:underline">Terms of Use</Link>.
          This Privacy Policy is updated periodically to reflect changes in the Platform&apos;s features and applicable law.
        </p>
      </div>
    </div>
  )
}
