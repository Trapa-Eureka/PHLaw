import { ImageResponse } from 'next/og'

export const runtime = 'edge'
export const alt     = 'PH-Law — Philippine Laws, Cases & Issuances'
export const size    = { width: 1200, height: 630 }
export const contentType = 'image/png'

export default function OGImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width:           '100%',
          height:          '100%',
          display:         'flex',
          flexDirection:   'column',
          justifyContent:  'center',
          alignItems:      'flex-start',
          backgroundColor: '#1E3A5F',
          padding:         '80px 90px',
          position:        'relative',
        }}
      >
        {/* Background accent stripe */}
        <div
          style={{
            position:        'absolute',
            top:             0,
            left:            0,
            width:           '8px',
            height:          '100%',
            backgroundColor: '#2563EB',
          }}
        />

        {/* Top label */}
        <div
          style={{
            display:         'flex',
            alignItems:      'center',
            gap:             '10px',
            marginBottom:    '32px',
          }}
        >
          <div
            style={{
              backgroundColor: '#2563EB',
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
              backgroundColor: 'rgba(255,255,255,0.12)',
              color:           '#93C5FD',
              fontSize:        '16px',
              fontWeight:      500,
              padding:         '5px 14px',
              borderRadius:    '6px',
            }}
          >
            ph-law.vercel.app
          </div>
        </div>

        {/* Main title */}
        <div
          style={{
            color:        '#FFFFFF',
            fontSize:     '64px',
            fontWeight:   800,
            lineHeight:   1.1,
            marginBottom: '20px',
            letterSpacing: '-0.02em',
          }}
        >
          Philippine Laws,
          <br />
          Cases &amp; Issuances
        </div>

        {/* Subtitle */}
        <div
          style={{
            color:      '#93C5FD',
            fontSize:   '26px',
            fontWeight: 400,
            lineHeight: 1.5,
            maxWidth:   '780px',
          }}
        >
          Search and analyze Philippine laws, executive orders,
          Supreme Court jurisprudence, and LGU ordinances — powered by AI.
        </div>

        {/* Bottom feature pills */}
        <div
          style={{
            display:      'flex',
            gap:          '12px',
            marginTop:    '48px',
            flexWrap:     'wrap',
          }}
        >
          {['Law Search', 'AI Legal Assistant', 'Document Review', 'Compliance Checker', 'Legal Forms'].map((label) => (
            <div
              key={label}
              style={{
                backgroundColor: 'rgba(37,99,235,0.35)',
                border:          '1px solid rgba(147,197,253,0.3)',
                color:           '#BFDBFE',
                fontSize:        '18px',
                fontWeight:      500,
                padding:         '8px 20px',
                borderRadius:    '100px',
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
