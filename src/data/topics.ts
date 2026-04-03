/**
 * By Topic 큐레이션 설정
 * 각 토픽에 해당하는 핵심 필리핀 법령 목록 정의.
 * DB에 해당 법령이 있으면 내부 링크, 없으면 LawPhil 외부 링크로 폴백.
 */

export interface CuratedLaw {
  label: string        // 표시용 법령 번호: "RA 386", "Act 3815"
  name: string         // 정식 법령명
  titleKeyword: string // DB title ILIKE 검색 키워드 (유일하게 식별 가능한 문자열)
  note: string         // 한 줄 설명
  lawphilUrl: string   // DB에 없을 때 LawPhil 폴백 URL
}

export interface TopicColor {
  badge: string   // 배지 bg + text 클래스
  border: string  // 테두리 클래스
  accent: string  // 강조 텍스트 클래스
  header: string  // 헤더 배경 클래스
  hover: string   // 카드 hover 테두리 클래스
}

export interface TopicConfig {
  slug: string
  label: string
  emoji: string
  description: string
  color: TopicColor
  laws: CuratedLaw[]
  jurisQuery: string // 관련 판례 pgvector 검색용 쿼리
}

export const TOPICS: TopicConfig[] = [
  {
    slug: 'civil-law',
    label: 'Civil Law',
    emoji: '⚖️',
    description: 'Obligations, contracts, property rights, family relations and succession',
    color: {
      badge:  'bg-blue-100 text-blue-700',
      border: 'border-blue-200',
      accent: 'text-blue-600',
      header: 'bg-blue-50',
      hover:  'hover:border-blue-300',
    },
    laws: [
      {
        label:        'RA 386',
        name:         'Civil Code of the Philippines',
        titleKeyword: 'Civil Code of the Philippines',
        note:         'Obligations, contracts, property, family & succession',
        lawphilUrl:   'https://www.chanrobles.com/civilcodeofthephilippines.htm',
      },
      {
        label:        'EO 209',
        name:         'Family Code of the Philippines',
        titleKeyword: 'Family Code',
        note:         'Marriage, annulment, adoption, property of spouses',
        lawphilUrl:   'https://lawphil.net/executive/execord/eo1987/eo_209_1987.html',
      },
      {
        label:        'RA 9262',
        name:         'Anti-Violence Against Women and Their Children Act',
        titleKeyword: 'Anti-Violence Against Women',
        note:         'Protection orders and criminal sanctions — domestic violence',
        lawphilUrl:   'https://lawphil.net/statutes/repacts/ra2004/ra_9262_2004.html',
      },
      {
        label:        'RA 386 (Book IV)',
        name:         'Law on Obligations and Contracts',
        titleKeyword: 'Obligations and Contracts',
        note:         'Core civil law: offer, acceptance, breach, damages',
        lawphilUrl:   'https://www.chanrobles.com/civilcodeofthephilippines.htm',
      },
    ],
    jurisQuery: 'obligations contracts damages breach liability civil action annulment marriage',
  },

  {
    slug: 'criminal-law',
    label: 'Criminal Law',
    emoji: '🔒',
    description: 'Crimes, penalties and special penal laws under Philippine law',
    color: {
      badge:  'bg-red-100 text-red-700',
      border: 'border-red-200',
      accent: 'text-red-600',
      header: 'bg-red-50',
      hover:  'hover:border-red-300',
    },
    laws: [
      {
        label:        'Act 3815',
        name:         'Revised Penal Code',
        titleKeyword: 'Revised Penal Code',
        note:         'Crimes, felonies and penalties — foundational criminal statute',
        lawphilUrl:   'https://www.chanrobles.com/revisedpenalcodeofthephilippines.htm',
      },
      {
        label:        'RA 10951',
        name:         'Act Adjusting Penalties — Revised Penal Code',
        titleKeyword: 'Adjusting the Amount or Value',
        note:         '2017 update adjusting fine & penalty thresholds in the RPC',
        lawphilUrl:   'https://lawphil.net/statutes/repacts/ra2017/ra_10951_2017.html',
      },
      {
        label:        'RA 10175',
        name:         'Cybercrime Prevention Act of 2012',
        titleKeyword: 'Cybercrime Prevention',
        note:         'Online libel, hacking, identity theft, cyber-sex offenses',
        lawphilUrl:   'https://lawphil.net/statutes/repacts/ra2012/ra_10175_2012.html',
      },
      {
        label:        'RA 9346',
        name:         'Anti-Death Penalty Law',
        titleKeyword: 'Anti-Death Penalty',
        note:         'Abolishes death penalty; replaces with reclusion perpetua',
        lawphilUrl:   'https://lawphil.net/statutes/repacts/ra2006/ra_9346_2006.html',
      },
      {
        label:        'RA 9165',
        name:         'Comprehensive Dangerous Drugs Act',
        titleKeyword: 'Dangerous Drugs Act',
        note:         'Drug offenses, penalties, rehabilitation',
        lawphilUrl:   'https://lawphil.net/statutes/repacts/ra2002/ra_9165_2002.html',
      },
    ],
    jurisQuery: 'revised penal code crime felony penalty accused conviction',
  },

  {
    slug: 'real-estate',
    label: 'Real Estate',
    emoji: '🏠',
    description: 'Land ownership, titling, condo purchase, rent control and property transactions',
    color: {
      badge:  'bg-emerald-100 text-emerald-700',
      border: 'border-emerald-200',
      accent: 'text-emerald-600',
      header: 'bg-emerald-50',
      hover:  'hover:border-emerald-300',
    },
    laws: [
      {
        label:        'PD 1529',
        name:         'Property Registration Decree',
        titleKeyword: 'Property Registration Decree',
        note:         'Land titling system — TCT, OCT, registration procedures',
        lawphilUrl:   'https://lawphil.net/statutes/presdecs/pd1978/pd_1529_1978.html',
      },
      {
        label:        'RA 4726',
        name:         'Condominium Act',
        titleKeyword: 'Condominium Act',
        note:         'Condo ownership — foreigners may own up to 40% of a project',
        lawphilUrl:   'https://lawphil.net/statutes/repacts/ra1966/ra_4726_1966.html',
      },
      {
        label:        'RA 9653',
        name:         'Rent Control Act of 2009',
        titleKeyword: 'Rent Control',
        note:         'Rent ≤ ₱10,000/month — annual increase capped at 7%',
        lawphilUrl:   'https://lawphil.net/statutes/repacts/ra2009/ra_9653_2009.html',
      },
      {
        label:        'RA 6552',
        name:         'Maceda Law — Realty Installment Buyer Protection',
        titleKeyword: 'Maceda',
        note:         'Protects buyers of installment property — refund rights after 2 years',
        lawphilUrl:   'https://lawphil.net/statutes/repacts/ra1972/ra_6552_1972.html',
      },
      {
        label:        'RA 7652',
        name:         "Investors' Lease Act",
        titleKeyword: "Investors' Lease",
        note:         'Foreigners may lease land up to 50 + 25 years for business',
        lawphilUrl:   'https://lawphil.net/statutes/repacts/ra1993/ra_7652_1993.html',
      },
      {
        label:        'PD 957',
        name:         "Subdivision and Condominium Buyers' Protective Decree",
        titleKeyword: 'Subdivision and Condominium Buyers',
        note:         'Developer obligations, buyer complaints, license to sell',
        lawphilUrl:   'https://lawphil.net/statutes/presdecs/pd1976/pd_957_1976.html',
      },
    ],
    jurisQuery: 'property land title registration condominium lease rent ejectment',
  },

  {
    slug: 'immigration',
    label: 'Immigration / Visa',
    emoji: '✈️',
    description: 'Visa categories, entry, stay, ACR registration and residency for foreigners',
    color: {
      badge:  'bg-violet-100 text-violet-700',
      border: 'border-violet-200',
      accent: 'text-violet-600',
      header: 'bg-violet-50',
      hover:  'hover:border-violet-300',
    },
    laws: [
      {
        label:        'CA 613',
        name:         'Philippine Immigration Act of 1940',
        titleKeyword: 'Immigration Act',
        note:         'Entry, visa types, deportation, alien registration — foundational immigration law',
        lawphilUrl:   'https://www.chanrobles.com/philippineimmigrationact1940.htm',
      },
      {
        label:        'RA 6768',
        name:         'Balikbayan Program Act',
        titleKeyword: 'Balikbayan',
        note:         '1-year visa-free stay for Filipino spouses and former citizens',
        lawphilUrl:   'https://lawphil.net/statutes/repacts/ra1989/ra_6768_1989.html',
      },
      {
        label:        'RA 9225',
        name:         'Citizenship Retention and Re-acquisition Act',
        titleKeyword: 'Citizenship Retention',
        note:         'Dual citizenship — Filipinos who became foreign nationals',
        lawphilUrl:   'https://lawphil.net/statutes/repacts/ra2003/ra_9225_2003.html',
      },
      {
        label:        'RA 7919',
        name:         'Philippine Retirement Authority Act',
        titleKeyword: 'Retirement Authority',
        note:         'Legal basis for SRRV (Special Resident Retiree Visa)',
        lawphilUrl:   'https://lawphil.net/statutes/repacts/ra1995/ra_7919_1995.html',
      },
    ],
    jurisQuery: 'alien deportation immigration bureau visa overstaying foreign national citizenship',
  },

  {
    slug: 'tax',
    label: 'Tax Laws',
    emoji: '💰',
    description: 'Income tax, VAT, corporate tax, estate tax and tax reform legislation',
    color: {
      badge:  'bg-amber-100 text-amber-700',
      border: 'border-amber-200',
      accent: 'text-amber-600',
      header: 'bg-amber-50',
      hover:  'hover:border-amber-300',
    },
    laws: [
      {
        label:        'RA 8424',
        name:         'National Internal Revenue Code (NIRC)',
        titleKeyword: 'National Internal Revenue',
        note:         'Master tax statute — income, VAT, estate, excise, DST',
        lawphilUrl:   'https://lawphil.net/statutes/repacts/ra1997/ra_8424_1997.html',
      },
      {
        label:        'RA 10963',
        name:         'Tax Reform for Acceleration and Inclusion (TRAIN)',
        titleKeyword: 'Tax Reform for Acceleration',
        note:         '2018 reform — new income brackets, VAT coverage changes',
        lawphilUrl:   'https://lawphil.net/statutes/repacts/ra2017/ra_10963_2017.html',
      },
      {
        label:        'RA 11534',
        name:         'Corporate Recovery and Tax Incentives for Enterprises (CREATE)',
        titleKeyword: 'Corporate Recovery and Tax Incentives',
        note:         'Corporate tax cut from 30% → 25%; unified incentives',
        lawphilUrl:   'https://lawphil.net/statutes/repacts/ra2021/ra_11534_2021.html',
      },
      {
        label:        'RA 11976',
        name:         'Ease of Paying Taxes Act',
        titleKeyword: 'Ease of Paying Taxes',
        note:         '2024 — simplified filing, lower penalties, digital payments',
        lawphilUrl:   'https://lawphil.net/statutes/repacts/ra2024/ra_11976_2024.html',
      },
      {
        label:        'RA 12066',
        name:         'CREATE MORE Act',
        titleKeyword: 'CREATE MORE',
        note:         '2024 — enhanced investment incentives for strategic sectors',
        lawphilUrl:   'https://lawphil.net/statutes/repacts/ra2024/ra_12066_2024.html',
      },
    ],
    jurisQuery: 'income tax VAT BIR revenue assessment deficiency',
  },

  {
    slug: 'foreign-business',
    label: 'Foreign Business',
    emoji: '🏢',
    description: 'Foreign investment rules, company registration, PEZA and anti-dummy restrictions',
    color: {
      badge:  'bg-orange-100 text-orange-700',
      border: 'border-orange-200',
      accent: 'text-orange-600',
      header: 'bg-orange-50',
      hover:  'hover:border-orange-300',
    },
    laws: [
      {
        label:        'RA 11647',
        name:         'Foreign Investments Act (FIA — as amended)',
        titleKeyword: 'Foreign Investments Act',
        note:         '100% ownership rules, negative list, minimum capital requirements',
        lawphilUrl:   'https://lawphil.net/statutes/repacts/ra2022/ra_11647_2022.html',
      },
      {
        label:        'RA 11232',
        name:         'Revised Corporation Code of the Philippines',
        titleKeyword: 'Revised Corporation Code',
        note:         'Company formation, OPC (one-person corp), corporate governance',
        lawphilUrl:   'https://lawphil.net/statutes/repacts/ra2019/ra_11232_2019.html',
      },
      {
        label:        'CA 108',
        name:         'Anti-Dummy Law',
        titleKeyword: 'Anti-Dummy',
        note:         'Criminal prohibition on using Filipino nominees to circumvent ownership limits',
        lawphilUrl:   'https://lawphil.net/statutes/comacts/ca_108_1936.html',
      },
      {
        label:        'RA 7916',
        name:         'Special Economic Zone Act (PEZA Law)',
        titleKeyword: 'Special Economic Zone',
        note:         'PEZA registration — income tax holiday, 5% GIT option',
        lawphilUrl:   'https://lawphil.net/statutes/repacts/ra1995/ra_7916_1995.html',
      },
      {
        label:        'RA 11595',
        name:         'Retail Trade Liberalization Act',
        titleKeyword: 'Retail Trade Liberalization',
        note:         'Lowered minimum capital for foreign retail businesses',
        lawphilUrl:   'https://lawphil.net/statutes/repacts/ra2021/ra_11595_2021.html',
      },
    ],
    jurisQuery: 'corporation SEC registration foreign equity stockholder board directors business permit',
  },
]

export function getTopicBySlug(slug: string): TopicConfig | undefined {
  return TOPICS.find(t => t.slug === slug)
}
