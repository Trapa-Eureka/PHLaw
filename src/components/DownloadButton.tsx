'use client'

import { useState } from 'react'
import { Download, FileText, ChevronDown } from 'lucide-react'
import { HTML_BUILDERS, PRINT_CSS } from '@/data/formHtmlTemplates'
import { FORM_TEMPLATES } from '@/data/formTemplates'
import type { FormValues } from '@/lib/formRenderer'

const WORD_CSS = `
  * { box-sizing: border-box; margin: 0; padding: 0; }

  body {
    font-family: Georgia, 'Times New Roman', serif;
    font-size: 12pt;
    line-height: 1.7;
    color: #111;
  }

  .page {
    width: 21cm;
    margin: 0 auto;
    padding: 25mm 20mm;
  }

  .doc-title {
    text-align: center;
    font-size: 16pt;
    font-weight: bold;
    text-transform: uppercase;
    letter-spacing: 1px;
    margin-bottom: 4pt;
  }

  .doc-subtitle {
    text-align: center;
    font-size: 10pt;
    color: #555;
    font-style: italic;
    margin-bottom: 24pt;
  }

  .party-block {
    background: #f9f9f9;
    border-left: 3pt solid #333;
    padding: 12pt 16pt;
    margin: 16pt 0;
  }
  .party-block p { margin-bottom: 8pt; }
  .party-block p:last-child { margin-bottom: 0; }

  .section-title {
    font-weight: bold;
    font-size: 11pt;
    text-transform: uppercase;
    letter-spacing: 0.5px;
    margin: 20pt 0 8pt;
    border-bottom: 1pt solid #ddd;
    padding-bottom: 4pt;
  }

  p { margin-bottom: 10pt; }
  ul { margin: 8pt 0 10pt 24pt; }
  ul li { margin-bottom: 4pt; }

  .signature-section { margin-top: 40pt; }

  /* CSS Grid는 Word에서 미지원 → display:table 방식으로 대체 */
  .sig-grid {
    display: table;
    width: 100%;
    margin: 32pt 0;
    border-spacing: 40pt 0;
  }
  .sig-block {
    display: table-cell;
    width: 50%;
    text-align: center;
    vertical-align: bottom;
    padding: 0 10pt;
  }
  .sig-block p { margin-bottom: 0; font-size: 10pt; }

  .sig-line {
    display: block;
    border-bottom: 1.5pt solid #333;
    margin-bottom: 8pt;
    height: 36pt;
  }

  .notary-block {
    margin-top: 32pt;
    padding-top: 20pt;
    border-top: 1pt dashed #ccc;
  }

  .property-block {
    background: #f9f9f9;
    border: 1pt solid #ddd;
    padding: 12pt 16pt;
    margin: 12pt 0;
  }
  .property-block p { margin-bottom: 4pt; }

  .sender-block    { margin-bottom: 24pt; }
  .sender-block p  { margin-bottom: 2pt; }
  .recipient-block { margin-bottom: 20pt; }
  .recipient-block p { margin-bottom: 2pt; }
  .salutation      { margin-bottom: 12pt; }

  .numbered-item {
    background: #f0f0f0;
    padding: 12pt 16pt;
    margin: 12pt 0;
  }

  .receipt-block {
    margin-top: 32pt;
    border-top: 1pt solid #ccc;
    padding-top: 12pt;
  }

  .id-table { width: 100%; border-collapse: collapse; margin: 12pt 0; font-size: 10pt; }
  .id-table th, .id-table td { border: 1pt solid #ccc; padding: 6pt 10pt; text-align: left; }
  .id-table th { background: #f0f0f0; font-weight: bold; }
`

export default function DownloadButton({
  formType,
  formData,
}: {
  formType: string
  formData: FormValues
}) {
  const [open, setOpen] = useState(false)

  const builder = HTML_BUILDERS[formType]
  if (!builder) return null

  const docHtml  = builder(formData)
  const template = FORM_TEMPLATES.find(t => t.id === formType)
  const fileName = template?.title ?? formType

  function handlePdf() {
    setOpen(false)
    const win = window.open('', '_blank')
    if (!win) return
    win.document.write(`<!DOCTYPE html>
<html>
<head><meta charset="utf-8"><title>${fileName}</title><style>${PRINT_CSS}</style></head>
<body>
  <div class="page-wrapper">${docHtml}</div>
  <script>window.onload = function() { window.print(); }<\/script>
</body>
</html>`)
    win.document.close()
  }

  function handleWord() {
    setOpen(false)
    const html = `<!DOCTYPE html>
<html xmlns:o="urn:schemas-microsoft-com:office:office"
      xmlns:w="urn:schemas-microsoft-com:office:word"
      xmlns="http://www.w3.org/TR/REC-html40">
<head>
  <meta charset="utf-8">
  <title>${fileName}</title>
  <!--[if gte mso 9]>
  <xml><w:WordDocument><w:View>Print</w:View><w:Zoom>100</w:Zoom></w:WordDocument></xml>
  <![endif]-->
  <style>${WORD_CSS}</style>
</head>
<body>
  <div class="page">${docHtml}</div>
</body>
</html>`

    const blob = new Blob([html], { type: 'application/msword' })
    const url  = URL.createObjectURL(blob)
    const a    = document.createElement('a')
    a.href     = url
    a.download = `${fileName.replace(/\s+/g, '_')}.doc`
    a.click()
    URL.revokeObjectURL(url)
  }

  return (
    <div className="relative shrink-0">
      <div className="inline-flex rounded-lg overflow-hidden border border-green-600">
        {/* 기본 버튼: PDF */}
        <button
          onClick={handlePdf}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-green-600 text-white text-xs font-medium hover:bg-green-700 transition-colors"
        >
          <Download className="w-3.5 h-3.5" />
          Download PDF
        </button>
        {/* 드롭다운 토글 */}
        <button
          onClick={() => setOpen(v => !v)}
          className="px-1.5 bg-green-600 text-white hover:bg-green-700 transition-colors border-l border-green-500"
          aria-label="More download options"
        >
          <ChevronDown className={`w-3.5 h-3.5 transition-transform ${open ? 'rotate-180' : ''}`} />
        </button>
      </div>

      {/* 드롭다운 메뉴 */}
      {open && (
        <>
          <div className="fixed inset-0 z-10" onClick={() => setOpen(false)} />
          <div className="absolute right-0 mt-1 z-20 bg-white border border-gray-200 rounded-lg shadow-lg py-1 min-w-[160px]">
            <button
              onClick={handlePdf}
              className="w-full flex items-center gap-2 px-3 py-2 text-xs text-gray-700 hover:bg-gray-50 transition-colors"
            >
              <Download className="w-3.5 h-3.5 text-green-600" />
              Download as PDF
            </button>
            <button
              onClick={handleWord}
              className="w-full flex items-center gap-2 px-3 py-2 text-xs text-gray-700 hover:bg-gray-50 transition-colors"
            >
              <FileText className="w-3.5 h-3.5 text-blue-600" />
              Download as Word (.doc)
            </button>
          </div>
        </>
      )}
    </div>
  )
}
