import { MetadataRoute } from 'next'
import { createServiceClient } from '@/lib/supabase/server'

const BASE_URL = process.env.NEXT_PUBLIC_BASE_URL ?? 'https://ph-law.vercel.app'

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const supabase = createServiceClient()

  const [{ data: laws }, { data: cases }, { data: issuances }, { data: ordinances }] = await Promise.all([
    supabase.from('laws').select('id, updated_at').order('updated_at', { ascending: false }).limit(500),
    supabase.from('jurisprudence').select('id, updated_at').order('updated_at', { ascending: false }).limit(500),
    supabase.from('admin_issuances').select('id, updated_at').order('updated_at', { ascending: false }).limit(200),
    supabase.from('lgu_ordinances').select('id, updated_at').order('updated_at', { ascending: false }).limit(200),
  ])

  const staticRoutes: MetadataRoute.Sitemap = [
    { url: BASE_URL, lastModified: new Date(), changeFrequency: 'daily', priority: 1 },
  ]

  const lawRoutes: MetadataRoute.Sitemap = (laws ?? []).map(l => ({
    url: `${BASE_URL}/law/${l.id}`,
    lastModified: l.updated_at ? new Date(l.updated_at) : new Date(),
    changeFrequency: 'monthly',
    priority: 0.8,
  }))

  const caseRoutes: MetadataRoute.Sitemap = (cases ?? []).map(c => ({
    url: `${BASE_URL}/case/${c.id}`,
    lastModified: c.updated_at ? new Date(c.updated_at) : new Date(),
    changeFrequency: 'monthly',
    priority: 0.7,
  }))

  const issuanceRoutes: MetadataRoute.Sitemap = (issuances ?? []).map(i => ({
    url: `${BASE_URL}/issuance/${i.id}`,
    lastModified: i.updated_at ? new Date(i.updated_at) : new Date(),
    changeFrequency: 'monthly',
    priority: 0.6,
  }))

  const ordinanceRoutes: MetadataRoute.Sitemap = (ordinances ?? []).map(o => ({
    url: `${BASE_URL}/ordinance/${o.id}`,
    lastModified: o.updated_at ? new Date(o.updated_at) : new Date(),
    changeFrequency: 'monthly',
    priority: 0.6,
  }))

  return [...staticRoutes, ...lawRoutes, ...caseRoutes, ...issuanceRoutes, ...ordinanceRoutes]
}
