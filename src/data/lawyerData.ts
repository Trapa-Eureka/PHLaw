// Philippine lawyer directory — shared constants

export const SPECIALIZATIONS = [
  'Criminal Law',
  'Civil Law',
  'Family Law & Annulment',
  'Labor & Employment',
  'Corporate & Business Law',
  'Real Estate & Property',
  'Immigration & Visa',
  'Tax & Revenue Law',
  'Intellectual Property',
  'Administrative Law',
  'Environmental Law',
  'Banking & Finance',
  'Other',
] as const

export type Specialization = typeof SPECIALIZATIONS[number]

export const PH_CITIES = [
  // NCR
  'Makati',
  'BGC / Taguig',
  'Quezon City',
  'Manila',
  'Pasig',
  'Mandaluyong',
  'Parañaque',
  'Pasay',
  // Visayas
  'Cebu City',
  'Iloilo City',
  'Bacolod City',
  // Mindanao
  'Davao City',
  'Cagayan de Oro',
  'Zamboanga City',
  // Luzon (outside NCR)
  'Angeles / Pampanga',
  'Batangas City',
  'Baguio City',
  'Naga City',
  'Legazpi City',
  'Other',
] as const

export type PhCity = typeof PH_CITIES[number]

// Specialization color map for badges
export const SPEC_COLORS: Record<string, string> = {
  'Criminal Law':              'bg-red-100 text-red-700',
  'Civil Law':                 'bg-purple-100 text-purple-700',
  'Family Law & Annulment':    'bg-pink-100 text-pink-700',
  'Labor & Employment':        'bg-emerald-100 text-emerald-700',
  'Corporate & Business Law':  'bg-blue-100 text-blue-700',
  'Real Estate & Property':    'bg-orange-100 text-orange-700',
  'Immigration & Visa':        'bg-teal-100 text-teal-700',
  'Tax & Revenue Law':         'bg-yellow-100 text-yellow-700',
  'Intellectual Property':     'bg-indigo-100 text-indigo-700',
  'Administrative Law':        'bg-gray-100 text-gray-700',
  'Environmental Law':         'bg-green-100 text-green-700',
  'Banking & Finance':         'bg-cyan-100 text-cyan-700',
  'Other':                     'bg-gray-100 text-gray-500',
}

export function specColor(spec: string): string {
  return SPEC_COLORS[spec] ?? 'bg-gray-100 text-gray-600'
}

export const FREE_LISTING_LIMIT = 10
