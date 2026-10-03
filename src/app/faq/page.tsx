export const revalidate = 3600

export default function FaqPage() {
  return (
    <main className="max-w-3xl mx-auto px-4 py-10">
      <h1 className="text-2xl font-bold text-gray-900 mb-2">FAQ (Currently Unavailable)</h1>
      <p className="text-gray-500 text-sm mb-8">
        This page is currently unavailable while FAQ content is being reviewed.
      </p>
      <div className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-4 text-sm leading-relaxed text-amber-900">
        PHLaw does not automatically publish user questions or AI-generated answers as legal
        guidance. Any future FAQ entry will be separately reviewed, dated, and accompanied by
        links to the relevant official sources. This page is not legal advice and does not replace
        a licensed Philippine attorney.
      </div>
    </main>
  )
}
