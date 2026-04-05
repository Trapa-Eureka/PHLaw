import { notFound } from 'next/navigation'
import Link from 'next/link'
import { ArrowLeft, MapPin, Phone, Globe, Mail, CheckCircle, Star, Scale, GraduationCap, Briefcase, ExternalLink } from 'lucide-react'
import { createServiceClient } from '@/lib/supabase/server'
import { specColor } from '@/data/lawyerData'
import type { Lawyer } from '@/lib/supabase/types'
import type { Metadata } from 'next'

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { id } = await params
  const supabase = createServiceClient()
  const { data } = await supabase.from('lawyers').select('name, city, specializations, office_name').eq('id', id).single()
  const baseUrl  = (process.env.NEXT_PUBLIC_BASE_URL ?? 'https://ph-law.vercel.app').replace(/\/$/, '')
  if (!data) return { title: 'Lawyer — PH-Law' }
  const title = `${data.name}${data.office_name ? ` — ${data.office_name}` : ''} | PH-Law`
  const desc  = `${data.name}, Philippine attorney in ${data.city}. Specializes in: ${(data.specializations as string[]).join(', ')}.`
  return {
    title,
    description: desc,
    openGraph: { title, description: desc, url: `${baseUrl}/lawyers/${id}`, siteName: 'PH-Law', type: 'profile' },
  }
}

export default async function LawyerProfilePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const supabase = createServiceClient()
  const { data, error } = await supabase
    .from('lawyers')
    .select('*')
    .eq('id', id)
    .eq('is_active', true)
    .single()

  if (error || !data) notFound()

  const l = data as Lawyer

  // Increment profile views (fire-and-forget)
  supabase.from('lawyers').update({ profile_views: l.profile_views + 1 }).eq('id', id).then(() => {})

  return (
    <div className="min-h-screen bg-gray-50">
      <header className="fixed top-0 left-0 right-0 z-50 bg-white border-b border-gray-200 px-4 py-4">
        <div className="max-w-4xl mx-auto flex items-center gap-3">
          <Link href="/" className="hover:opacity-75 transition-opacity">
            <h1 className="text-xl font-bold text-gray-900 leading-tight">PH-Law</h1>
            <p className="text-xs text-gray-500">Philippine Laws, Cases & Issuances</p>
          </Link>
        </div>
      </header>

      <main className="max-w-4xl mx-auto px-4 pt-28 pb-16">
        <Link href="/lawyers" className="inline-flex items-center gap-1.5 text-sm text-gray-500 hover:text-blue-600 mb-6 transition-colors">
          <ArrowLeft className="w-4 h-4" /> Lawyer Directory
        </Link>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">

          {/* ── Left: Profile card ── */}
          <div className="lg:col-span-1 space-y-4">
            <div className="bg-white rounded-xl border border-gray-200 p-6 text-center">
              {/* Avatar */}
              <div className="w-20 h-20 rounded-full bg-blue-100 flex items-center justify-center text-3xl font-bold text-blue-600 mx-auto mb-4 overflow-hidden">
                {l.profile_photo_url
                  ? <img src={l.profile_photo_url} alt={l.name} className="w-full h-full object-cover" />
                  : l.name.charAt(0).toUpperCase()
                }
              </div>

              <h1 className="text-lg font-bold text-gray-900 leading-snug">{l.name}</h1>

              {l.office_name && (
                <p className="text-sm text-gray-500 mt-1">{l.office_name}</p>
              )}

              <div className="flex items-center justify-center gap-2 mt-2 flex-wrap">
                {l.is_verified && (
                  <span className="inline-flex items-center gap-1 text-xs text-blue-600 font-medium">
                    <CheckCircle className="w-3.5 h-3.5" /> IBP Verified
                  </span>
                )}
                {l.is_featured && (
                  <span className="inline-flex items-center gap-1 text-xs text-amber-600 font-medium">
                    <Star className="w-3.5 h-3.5 fill-amber-400" /> Featured
                  </span>
                )}
              </div>

              {/* Location */}
              <div className="flex items-center justify-center gap-1 mt-3 text-xs text-gray-400">
                <MapPin className="w-3.5 h-3.5" />
                <span>{l.city}{l.region ? `, ${l.region}` : ''}</span>
              </div>

              {/* Contact buttons */}
              <div className="mt-5 space-y-2">
                {l.email && (
                  <a
                    href={`mailto:${l.email}?subject=Legal Inquiry via PH-Law`}
                    onClick={async () => {
                      // Fire referral count increment
                      await fetch(`/api/lawyers/${l.id}/referral`, { method: 'POST' })
                    }}
                    className="flex items-center justify-center gap-2 w-full py-2.5 rounded-xl bg-blue-600 text-white text-sm font-semibold hover:bg-blue-700 transition-colors"
                  >
                    <Mail className="w-4 h-4" /> Send Inquiry
                  </a>
                )}
                {l.phone && (
                  <a
                    href={`tel:${l.phone}`}
                    className="flex items-center justify-center gap-2 w-full py-2 rounded-xl border border-gray-200 text-gray-700 text-sm font-medium hover:border-blue-300 transition-colors"
                  >
                    <Phone className="w-4 h-4" /> {l.phone}
                  </a>
                )}
              </div>

              {/* External links */}
              {(l.website_url || l.linkedin_url) && (
                <div className="mt-4 pt-4 border-t border-gray-100 flex justify-center gap-3">
                  {l.website_url && (
                    <a href={l.website_url} target="_blank" rel="noopener noreferrer"
                      className="text-gray-400 hover:text-blue-600 transition-colors" title="Website">
                      <Globe className="w-4 h-4" />
                    </a>
                  )}
                  {l.linkedin_url && (
                    <a href={l.linkedin_url} target="_blank" rel="noopener noreferrer"
                      className="text-gray-400 hover:text-blue-600 transition-colors text-xs font-medium" title="LinkedIn">
                      in
                    </a>
                  )}
                </div>
              )}
            </div>

            {/* Quick stats */}
            <div className="bg-white rounded-xl border border-gray-200 p-4 space-y-2">
              {l.years_experience && (
                <div className="flex items-center gap-2 text-xs text-gray-600">
                  <Briefcase className="w-3.5 h-3.5 text-gray-400 shrink-0" />
                  <span>{l.years_experience} years of experience</span>
                </div>
              )}
              {l.law_school && (
                <div className="flex items-center gap-2 text-xs text-gray-600">
                  <GraduationCap className="w-3.5 h-3.5 text-gray-400 shrink-0" />
                  <span>{l.law_school}</span>
                </div>
              )}
              {l.ibp_chapter && (
                <div className="flex items-center gap-2 text-xs text-gray-600">
                  <Scale className="w-3.5 h-3.5 text-gray-400 shrink-0" />
                  <span>IBP – {l.ibp_chapter} Chapter</span>
                </div>
              )}
              {l.roll_number && (
                <div className="flex items-center gap-2 text-xs text-gray-600">
                  <CheckCircle className="w-3.5 h-3.5 text-gray-400 shrink-0" />
                  <span>Roll No. {l.roll_number}</span>
                </div>
              )}
            </div>
          </div>

          {/* ── Right: Details ── */}
          <div className="lg:col-span-2 space-y-5">

            {/* Bio */}
            {l.bio && (
              <div className="bg-white rounded-xl border border-gray-200 p-5">
                <h2 className="text-xs font-bold uppercase tracking-widest text-blue-600 mb-3">About</h2>
                <p className="text-sm text-gray-700 leading-relaxed whitespace-pre-wrap">{l.bio}</p>
              </div>
            )}

            {/* Specializations */}
            <div className="bg-white rounded-xl border border-gray-200 p-5">
              <h2 className="text-xs font-bold uppercase tracking-widest text-blue-600 mb-3">Practice Areas</h2>
              <div className="flex flex-wrap gap-2">
                {l.specializations.map(s => (
                  <Link
                    key={s}
                    href={`/lawyers?spec=${encodeURIComponent(s)}`}
                    className={`px-3 py-1.5 rounded-full text-xs font-medium transition-opacity hover:opacity-80 ${specColor(s)}`}
                  >
                    {s}
                  </Link>
                ))}
              </div>
            </div>

            {/* Office address */}
            {l.address && (
              <div className="bg-white rounded-xl border border-gray-200 p-5">
                <h2 className="text-xs font-bold uppercase tracking-widest text-blue-600 mb-3">Office Address</h2>
                <p className="text-sm text-gray-700">{l.address}</p>
                <p className="text-xs text-gray-400 mt-1">{l.city}{l.region ? `, ${l.region}` : ''}, Philippines</p>
              </div>
            )}

            {/* Disclaimer */}
            <div className="bg-amber-50 border border-amber-100 rounded-xl px-4 py-3">
              <p className="text-xs text-amber-700 leading-relaxed">
                <strong>Disclaimer:</strong> PH-Law does not endorse or guarantee the services of any listed attorney.
                This directory is for informational purposes only. Always verify a lawyer's credentials with the
                Integrated Bar of the Philippines (IBP) before engaging their services.
              </p>
            </div>

            {/* Back to search */}
            <div className="flex items-center gap-3">
              <Link href="/lawyers" className="text-xs text-gray-400 hover:text-blue-600 transition-colors flex items-center gap-1">
                <ArrowLeft className="w-3.5 h-3.5" /> Back to all lawyers
              </Link>
              <span className="text-gray-200">·</span>
              <a href={`mailto:${l.email}?subject=Legal Inquiry via PH-Law`}
                className="text-xs text-blue-600 hover:text-blue-700 transition-colors flex items-center gap-1">
                <ExternalLink className="w-3.5 h-3.5" /> Send inquiry
              </a>
            </div>
          </div>
        </div>
      </main>
    </div>
  )
}
