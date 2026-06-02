import { ImageResponse } from 'next/og'

export const alt         = 'PH-Law — Philippine Laws, Cases & Issuances'
export const size        = { width: 1200, height: 630 }
export const contentType = 'image/png'

export default function OGImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width:          '100%',
          height:         '100%',
          display:        'flex',
          flexDirection:  'column',
          justifyContent: 'center',
          alignItems:     'flex-start',
          background:     '#1E3A5F',
          padding:        '80px 90px',
          position:       'relative',
        }}
      >
        {/* Left accent stripe */}
        <div
          style={{
            display:         'flex',
            position:        'absolute',
            top:             0,
            left:            0,
            width:           '8px',
            height:          '100%',
            background:      '#2563EB',
          }}
        />

        {/* Badges row */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '32px' }}>
          <div
            style={{
              display:         'flex',
              background:      '#2563EB',
              color:           '#ffffff',
              fontSize:        '18px',
              fontWeight:      700,
              padding:         '6px 18px',
              borderRadius:    '6px',
              letterSpacing:   '0.05em',
            }}
          >
            PH-LAW
          </div>
          <div
            style={{
              display:      'flex',
              background:   'rgba(255,255,255,0.12)',
              color:        '#93C5FD',
              fontSize:     '16px',
              fontWeight:   500,
              padding:      '5px 14px',
              borderRadius: '6px',
            }}
          >
            ph-law.vercel.app
          </div>
        </div>

        {/* Title line 1 */}
        <div
          style={{
            display:       'flex',
            color:         '#FFFFFF',
            fontSize:      '64px',
            fontWeight:    800,
            lineHeight:    1.1,
            letterSpacing: '-0.02em',
          }}
        >
          Philippine Laws, Cases &amp; Issuances
        </div>

        {/* Subtitle */}
        <div
          style={{
            display:    'flex',
            color:      '#93C5FD',
            fontSize:   '26px',
            fontWeight: 400,
            lineHeight: 1.5,
            maxWidth:   '900px',
            marginTop:  '20px',
          }}
        >
          Search and analyze Philippine laws, executive orders, Supreme Court jurisprudence, and LGU ordinances — powered by AI.
        </div>

        {/* Feature pills */}
        <div style={{ display: 'flex', gap: '12px', marginTop: '48px' }}>
          {['Law Search', 'AI Q&A', 'Document Review', 'Compliance Checker', 'Legal Forms'].map((label) => (
            <div
              key={label}
              style={{
                display:      'flex',
                background:   'rgba(37,99,235,0.35)',
                border:       '1px solid rgba(147,197,253,0.3)',
                color:        '#BFDBFE',
                fontSize:     '18px',
                fontWeight:   500,
                padding:      '8px 20px',
                borderRadius: '100px',
              }}
            >
              {label}
            </div>
          ))}
        </div>
      </div>
    ),
    { ...size },
  )
}
