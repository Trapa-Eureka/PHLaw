'use client'

import { useState } from 'react'
import { Download, Printer } from 'lucide-react'
import { HTML_BUILDERS, PRINT_CSS } from '@/data/formHtmlTemplates'
import type { FormValues } from '@/lib/formRenderer'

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

  const docHtml = builder(formData)

  function handlePrint() {
    const win = window.open('', '_blank')
    if (!win) return
    win.document.write(`
      <!DOCTYPE html>
      <html>
      <head>
        <meta charset="utf-8">
        <title>PH-Law Document</title>
        <style>${PRINT_CSS}</style>
      </head>
      <body>
        <div class="page-wrapper">${docHtml}</div>
        <script>window.onload = function() { window.print(); }<\/script>
      </body>
      </html>
    `)
    win.document.close()
  }

  return (
    <button
      onClick={handlePrint}
      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-green-600 text-white text-xs font-medium hover:bg-green-700 transition-colors shrink-0"
    >
      <Download className="w-3.5 h-3.5" />
      Download PDF
    </button>
  )
}
