import { NextRequest, NextResponse } from 'next/server'
import { createServiceClient } from '@/lib/supabase/server'
import { FREE_LISTING_LIMIT } from '@/data/lawyerData'
import { checkRateLimit, recordRateLimit, rateLimitResponse, type RateLimitConfig } from '@/lib/rateLimit'

const RATE_CFG: RateLimitConfig = { endpoint: 'lawyers_register', limitAnon: 3, limitLoggedIn: 5 }

export async function POST(req: NextRequest) {
  try {
    // ── Rate Limit ──
    const rl = await checkRateLimit(req, RATE_CFG)
    if (!rl.allowed) return rateLimitResponse(rl)

    const body = await req.json()
    const { name, email, city, specializations } = body

    if (!name?.trim() || !email?.trim() || !city?.trim()) {
      return NextResponse.json({ error: 'Name, email, and city are required.' }, { status: 400 })
    }
    if (!Array.isArray(specializations) || specializations.length === 0) {
      return NextResponse.json({ error: 'Select at least one practice area.' }, { status: 400 })
    }

    // 필드 길이 제한 — DB 대용량 삽입 방지
    const FIELD_MAX: Record<string, number> = {
      name: 120, email: 200, city: 80, phone: 30,
      office_name: 150, address: 300, bio: 2000,
      law_school: 150, roll_number: 20, ibp_chapter: 100,
      website_url: 500, linkedin_url: 500, region: 100,
    }
    for (const [field, max] of Object.entries(FIELD_MAX)) {
      const val = body[field]
      if (val && typeof val === 'string' && val.trim().length > max) {
        return NextResponse.json({ error: `${field} is too long (max ${max} characters).` }, { status: 400 })
      }
    }
    if (specializations.length > 20) {
      return NextResponse.json({ error: 'Too many specializations (max 20).' }, { status: 400 })
    }

    const supabase = createServiceClient()

    // Check free spots
    const { count: freeCount } = await supabase
      .from('lawyers')
      .select('id', { count: 'exact', head: true })
      .eq('listing_type', 'free')

    const listing_type = (freeCount ?? 0) < FREE_LISTING_LIMIT ? 'free' : 'paid'

    // Check duplicate email
    const { data: existing } = await supabase
      .from('lawyers')
      .select('id')
      .eq('email', email.trim().toLowerCase())
      .single()

    if (existing) {
      return NextResponse.json({ error: 'This email is already registered.' }, { status: 409 })
    }

    const { error } = await supabase.from('lawyers').insert({
      name:             name.trim(),
      email:            email.trim().toLowerCase(),
      phone:            body.phone?.trim() || null,
      office_name:      body.office_name?.trim() || null,
      address:          body.address?.trim() || null,
      city:             city.trim(),
      region:           body.region?.trim() || null,
      specializations:  specializations,
      bio:              body.bio?.trim() || null,
      years_experience: body.years_experience ?? null,
      law_school:       body.law_school?.trim() || null,
      roll_number:      body.roll_number?.trim() || null,
      ibp_chapter:      body.ibp_chapter?.trim() || null,
      website_url:      body.website_url?.trim() || null,
      linkedin_url:     body.linkedin_url?.trim() || null,
      listing_type,
      is_active:        false, // requires admin approval
    })

    if (error) {
      console.error('Lawyer insert error:', error)
      return NextResponse.json({ error: 'Registration failed. Please try again.' }, { status: 500 })
    }

    await recordRateLimit(RATE_CFG, rl)
    return NextResponse.json({ message: 'Registration submitted successfully.', listing_type })
  } catch (err) {
    console.error('Lawyer register error:', err)
    return NextResponse.json({ error: 'Unexpected error.' }, { status: 500 })
  }
}
