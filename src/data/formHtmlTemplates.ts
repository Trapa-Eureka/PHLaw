/**
 * 서식 HTML 템플릿 — {{변수명}} 형식으로 formRenderer.renderTemplate()에서 치환
 * 모든 서식은 필리핀 법령 기준 표준 조항 포함
 */

import { formatDateLong, formatPeso, formatPesoWords, type FormValues } from '@/lib/formRenderer'

export function buildLeaseHtml(values: FormValues): string {
  const startDate  = formatDateLong(values.start_date)
  const endDate    = formatDateLong(values.end_date)
  const rentWords  = formatPesoWords(values.monthly_rent)
  const rentPeso   = formatPeso(values.monthly_rent)
  const depositWords = formatPesoWords(values.deposit)
  const depositPeso  = formatPeso(values.deposit)
  const advancePeso  = formatPeso(values.advance)

  return `
<div class="doc-container">
  <div class="doc-title">RESIDENTIAL LEASE AGREEMENT</div>
  <div class="doc-subtitle">Kasunduan sa Pag-upa ng Tirahan</div>

  <p>This <strong>Residential Lease Agreement</strong> (the "Agreement") is entered into this <strong>${formatDateLong(new Date().toISOString().split('T')[0])}</strong>, by and between:</p>

  <div class="party-block">
    <p><strong>LESSOR:</strong> <strong>${values.lessor_name ?? '[LESSOR NAME]'}</strong>, of legal age, Filipino, with address at <strong>${values.lessor_address ?? '[LESSOR ADDRESS]'}</strong> (hereinafter referred to as "LESSOR"); and</p>
    <p><strong>LESSEE:</strong> <strong>${values.lessee_name ?? '[LESSEE NAME]'}</strong>, of legal age, with address at <strong>${values.lessee_address ?? '[LESSEE ADDRESS]'}</strong> (hereinafter referred to as "LESSEE").</p>
  </div>

  <p>WITNESSETH, that for and in consideration of the following terms and conditions, the parties hereto agree as follows:</p>

  <div class="section-title">1. SUBJECT MATTER OF LEASE</div>
  <p>The LESSOR hereby leases to the LESSEE the residential property located at <strong>${values.property_address ?? '[PROPERTY ADDRESS]'}</strong> (the "Premises").</p>

  <div class="section-title">2. TERM OF LEASE</div>
  <p>The lease shall be for a period commencing on <strong>${startDate}</strong> and ending on <strong>${endDate}</strong>, unless sooner terminated in accordance with the terms hereof.</p>

  <div class="section-title">3. MONTHLY RENTAL</div>
  <p>The LESSEE agrees to pay the LESSOR a monthly rental of <strong>${rentWords}</strong> (${rentPeso}), payable on or before the <strong>${values.payment_day ?? '[PAYMENT DAY]'}</strong> of each month. Failure to pay on time shall subject the LESSEE to a penalty of two percent (2%) per month on the unpaid amount.</p>
  <p><em>Note: Pursuant to Republic Act No. 9653 (Rent Control Act of 2009), if the monthly rent does not exceed Ten Thousand Pesos (₱10,000.00), the annual increase is capped at seven percent (7%).</em></p>

  <div class="section-title">4. SECURITY DEPOSIT AND ADVANCE RENT</div>
  <p>Upon signing this Agreement, the LESSEE shall pay:</p>
  <ul>
    <li>Security Deposit: <strong>${depositWords}</strong> (${depositPeso}), refundable at the end of the lease term subject to deductions for unpaid rent, damages, and utility bills.</li>
    <li>Advance Rent: <strong>${advancePeso}</strong>, to be applied to the last month(s) of the lease.</li>
  </ul>

  <div class="section-title">5. USE OF PREMISES</div>
  <p>The Premises shall be used exclusively for residential purposes. The LESSEE shall not use the Premises for any illegal, immoral, or commercial purpose without the prior written consent of the LESSOR.</p>

  <div class="section-title">6. UTILITIES AND MAINTENANCE</div>
  <p>The LESSEE shall be responsible for the payment of all utilities including electricity, water, internet, and other services. The LESSEE shall maintain the Premises in good and tenantable condition and shall not make any alterations, additions, or improvements without the written consent of the LESSOR.</p>

  <div class="section-title">7. SUBLETTING</div>
  <p>The LESSEE shall not sublet the Premises or any part thereof without the prior written consent of the LESSOR.</p>

  <div class="section-title">8. TERMINATION</div>
  <p>Either party may terminate this Agreement upon thirty (30) days written notice to the other party. In case of violation of any term of this Agreement, the LESSOR may terminate the lease immediately upon written notice.</p>

  ${values.special_terms ? `<div class="section-title">9. SPECIAL TERMS AND CONDITIONS</div><p>${values.special_terms}</p>` : ''}

  <div class="section-title">${values.special_terms ? '10' : '9'}. GOVERNING LAW</div>
  <p>This Agreement shall be governed by and construed in accordance with the laws of the Republic of the Philippines, including but not limited to Republic Act No. 9653 (Rent Control Act of 2009) and Republic Act No. 386 (Civil Code of the Philippines).</p>

  <div class="signature-section">
    <p>IN WITNESS WHEREOF, the parties have hereunto set their hands this <strong>${formatDateLong(new Date().toISOString().split('T')[0])}</strong>.</p>
    <div class="sig-grid">
      <div class="sig-block">
        <div class="sig-line"></div>
        <p><strong>${values.lessor_name ?? 'LESSOR'}</strong></p>
        <p>LESSOR</p>
      </div>
      <div class="sig-block">
        <div class="sig-line"></div>
        <p><strong>${values.lessee_name ?? 'LESSEE'}</strong></p>
        <p>LESSEE</p>
      </div>
    </div>
    <div class="notary-block">
      <p>SIGNED IN THE PRESENCE OF:</p>
      <div class="sig-grid">
        <div class="sig-block">
          <div class="sig-line"></div>
          <p>Witness</p>
        </div>
        <div class="sig-block">
          <div class="sig-line"></div>
          <p>Witness</p>
        </div>
      </div>
    </div>
  </div>
</div>`
}

export function buildDemandHtml(values: FormValues): string {
  const letterDate = formatDateLong(values.date)
  const amountStr  = values.amount ? formatPesoWords(values.amount) : null

  return `
<div class="doc-container">
  <div class="sender-block">
    <p><strong>${values.sender_name ?? '[SENDER NAME]'}</strong></p>
    <p>${values.sender_address ?? '[SENDER ADDRESS]'}</p>
    <p>${letterDate}</p>
  </div>

  <div class="recipient-block">
    <p><strong>${values.recipient_name ?? '[RECIPIENT NAME]'}</strong></p>
    <p>${values.recipient_address ?? '[RECIPIENT ADDRESS]'}</p>
  </div>

  <div class="salutation">Dear ${values.recipient_name ?? 'Sir/Madam'},</div>

  <div class="doc-title" style="font-size:14px;margin:16px 0 12px;">DEMAND LETTER</div>

  <p>${values.background ?? '[BACKGROUND OF THE DEMAND]'}</p>

  <p>In view of the foregoing, we hereby <strong>DEMAND</strong> that you ${values.demand_details ?? '[SPECIFIC DEMAND]'}${amountStr ? `, specifically the sum of ${amountStr},` : ''} within <strong>${values.deadline_days ?? '[X] days'}</strong> from receipt of this letter.</p>

  <p>Failure on your part to comply with this demand within the period stated shall constrain us to file the appropriate legal action against you in the proper courts of law to protect our rights and interests, without further notice.</p>

  <p>We trust that you will give this matter your immediate and favorable attention.</p>

  <div class="signature-section">
    <p>Very truly yours,</p>
    <div class="sig-block" style="margin-top:48px;">
      <div class="sig-line" style="width:220px;"></div>
      <p><strong>${values.sender_name ?? '[SENDER NAME]'}</strong></p>
    </div>
  </div>

  <div class="receipt-block">
    <p style="font-size:10px;color:#666;">RECEIVED BY: _____________________________ DATE: ______________ SIGNATURE: _____________</p>
  </div>
</div>`
}

export function buildSpaHtml(values: FormValues): string {
  return `
<div class="doc-container">
  <div class="doc-title">SPECIAL POWER OF ATTORNEY</div>
  <div class="doc-subtitle">Espesyal na Kapangyarihang Pangabogado</div>

  <p>KNOW ALL MEN BY THESE PRESENTS:</p>

  <p>I, <strong>${values.principal_name ?? '[PRINCIPAL NAME]'}</strong>, of legal age, with address at <strong>${values.principal_address ?? '[PRINCIPAL ADDRESS]'}</strong>, identified by <strong>${values.principal_id ?? '[ID TYPE & NUMBER]'}</strong> (hereinafter referred to as the "PRINCIPAL"), do hereby name, constitute, and appoint:</p>

  <p><strong>${values.attorney_name ?? '[ATTORNEY-IN-FACT NAME]'}</strong>, of legal age, with address at <strong>${values.attorney_address ?? '[ATTORNEY ADDRESS]'}</strong>, identified by <strong>${values.attorney_id ?? '[ID TYPE & NUMBER]'}</strong> (hereinafter referred to as the "ATTORNEY-IN-FACT"),</p>

  <p>to be my true and lawful attorney-in-fact, for me and in my name, place, and stead, to do and perform the following acts and things:</p>

  <div class="numbered-item">
    <p>${values.purpose ?? '[SPECIFIC ACTS AUTHORIZED]'}</p>
  </div>

  ${values.property_desc ? `<p>With respect to the following property: <strong>${values.property_desc}</strong></p>` : ''}

  <p>HEREBY GIVING AND GRANTING unto my said Attorney-in-Fact full power and authority to do and perform all and every act and thing whatsoever requisite and necessary to be done in and about the premises as fully, to all intents and purposes, as I might and could do if personally present, with full power of substitution and revocation.</p>

  ${values.expiry_date
    ? `<p>This Special Power of Attorney shall be valid until <strong>${formatDateLong(values.expiry_date)}</strong>, unless sooner revoked in writing.</p>`
    : `<p>This Special Power of Attorney shall remain in full force and effect until revoked in writing by the PRINCIPAL.</p>`
  }

  <div class="signature-section">
    <p>IN WITNESS WHEREOF, I have hereunto set my hand this <strong>${formatDateLong(new Date().toISOString().split('T')[0])}</strong>, in <strong>${values.notary_city ?? '[CITY]'}</strong>, Philippines.</p>
    <div class="sig-block" style="margin-top:48px;">
      <div class="sig-line" style="width:250px;"></div>
      <p><strong>${values.principal_name ?? 'PRINCIPAL'}</strong></p>
      <p>PRINCIPAL</p>
    </div>

    <div class="notary-block">
      <p>SIGNED IN THE PRESENCE OF:</p>
      <div class="sig-grid">
        <div class="sig-block"><div class="sig-line"></div><p>Witness</p></div>
        <div class="sig-block"><div class="sig-line"></div><p>Witness</p></div>
      </div>
    </div>

    <div class="notary-block">
      <p><strong>ACKNOWLEDGMENT</strong></p>
      <p>REPUBLIC OF THE PHILIPPINES<br/>CITY/MUNICIPALITY OF ${values.notary_city ?? '________________'}</p>
      <p>BEFORE ME, a Notary Public for and in the City/Municipality of ${values.notary_city ?? '________________'}, personally appeared:</p>
      <table class="id-table">
        <tr><th>Name</th><th>ID Type & Number</th></tr>
        <tr><td>${values.principal_name ?? '[NAME]'}</td><td>${values.principal_id ?? '[ID]'}</td></tr>
      </table>
      <p>known to me and known to be the same person who executed the foregoing instrument and acknowledged to me that the same is his/her free and voluntary act and deed.</p>
      <p>WITNESS MY HAND AND SEAL on the date and at the place first above written.</p>
      <div style="margin-top:48px;">
        <div class="sig-line" style="width:250px;"></div>
        <p>NOTARY PUBLIC</p>
        <p>Doc. No. _____; Page No. _____; Book No. _____; Series of _____.</p>
      </div>
    </div>
  </div>
</div>`
}

export function buildEmploymentHtml(values: FormValues): string {
  const startDate    = formatDateLong(values.start_date)
  const salaryWords  = formatPesoWords(values.monthly_salary)
  const salaryPeso   = formatPeso(values.monthly_salary)

  return `
<div class="doc-container">
  <div class="doc-title">EMPLOYMENT CONTRACT</div>
  <div class="doc-subtitle">Kasunduan sa Trabaho</div>

  <p>This <strong>Employment Contract</strong> is entered into on <strong>${formatDateLong(new Date().toISOString().split('T')[0])}</strong>, by and between:</p>

  <div class="party-block">
    <p><strong>EMPLOYER:</strong> <strong>${values.employer_name ?? '[EMPLOYER NAME]'}</strong>, with principal office at <strong>${values.employer_address ?? '[EMPLOYER ADDRESS]'}</strong> (hereinafter referred to as "EMPLOYER"); and</p>
    <p><strong>EMPLOYEE:</strong> <strong>${values.employee_name ?? '[EMPLOYEE NAME]'}</strong>, of legal age, with address at <strong>${values.employee_address ?? '[EMPLOYEE ADDRESS]'}</strong> (hereinafter referred to as "EMPLOYEE").</p>
  </div>

  <div class="section-title">1. POSITION AND DUTIES</div>
  <p>The EMPLOYER hereby employs the EMPLOYEE as <strong>${values.position ?? '[POSITION]'}</strong>${values.department ? ` in the <strong>${values.department}</strong> Department` : ''}. The EMPLOYEE agrees to perform all duties assigned to the position diligently and in accordance with the EMPLOYER's policies.</p>

  <div class="section-title">2. EMPLOYMENT TYPE AND PERIOD</div>
  <p>This employment shall be on a <strong>${values.employment_type ?? '[EMPLOYMENT TYPE]'}</strong> basis, commencing on <strong>${startDate}</strong>.${values.employment_type?.toLowerCase().includes('probationary')
    ? ' The EMPLOYEE shall undergo a probationary period of six (6) months, during which the EMPLOYER shall evaluate performance based on reasonable standards communicated at the time of engagement.'
    : ''
  }</p>

  <div class="section-title">3. COMPENSATION</div>
  <p>The EMPLOYEE shall receive a monthly basic salary of <strong>${salaryWords}</strong> (${salaryPeso}), payable bi-monthly (15th and last day of each month) via bank transfer or as mutually agreed.</p>
  <p>The EMPLOYEE shall be entitled to the statutory minimum benefits as required by law, including:</p>
  <ul>
    <li>13th Month Pay (Presidential Decree No. 851)</li>
    <li>SSS, PhilHealth, and Pag-IBIG contributions (employer's share)</li>
    <li>Service Incentive Leave (5 days per year after one year of service)</li>
  </ul>
  ${values.benefits ? `<p>Additional benefits: ${values.benefits}</p>` : ''}

  <div class="section-title">4. WORKING HOURS</div>
  <p>The EMPLOYEE shall render <strong>${values.work_hours ?? '8 hours'}</strong> per day, <strong>${values.work_days ?? 'Monday–Friday'}</strong>, in accordance with the Labor Code of the Philippines. Overtime work shall be compensated at the applicable rates under the Labor Code.</p>

  <div class="section-title">5. TERMINATION</div>
  <p>This contract may be terminated:</p>
  <ul>
    <li>By the EMPLOYER for just or authorized causes as provided under the Labor Code of the Philippines (PD 442);</li>
    <li>By the EMPLOYEE upon thirty (30) days written notice to the EMPLOYER; or</li>
    <li>By mutual agreement of both parties.</li>
  </ul>

  ${values.special_terms ? `<div class="section-title">6. SPECIAL TERMS AND CONDITIONS</div><p>${values.special_terms}</p>` : ''}

  <div class="section-title">${values.special_terms ? '7' : '6'}. GOVERNING LAW</div>
  <p>This Contract shall be governed by Presidential Decree No. 442 (Labor Code of the Philippines) and other applicable laws and regulations.</p>

  <div class="signature-section">
    <p>IN WITNESS WHEREOF, the parties have signed this Agreement on the date first above written.</p>
    <div class="sig-grid">
      <div class="sig-block">
        <div class="sig-line"></div>
        <p><strong>${values.employer_name ?? 'EMPLOYER'}</strong></p>
        <p>EMPLOYER / AUTHORIZED REPRESENTATIVE</p>
      </div>
      <div class="sig-block">
        <div class="sig-line"></div>
        <p><strong>${values.employee_name ?? 'EMPLOYEE'}</strong></p>
        <p>EMPLOYEE</p>
      </div>
    </div>
  </div>
</div>`
}

export function buildDeedOfSaleHtml(values: FormValues): string {
  const saleDate   = formatDateLong(values.sale_date)
  const priceWords = formatPesoWords(values.sale_price)
  const pricePeso  = formatPeso(values.sale_price)

  return `
<div class="doc-container">
  <div class="doc-title">DEED OF ABSOLUTE SALE</div>
  <div class="doc-subtitle">Kasulatan ng Ganap na Pagbebenta</div>

  <p>KNOW ALL MEN BY THESE PRESENTS:</p>

  <p>I/We, <strong>${values.seller_name ?? '[SELLER NAME]'}</strong>, of legal age, with address at <strong>${values.seller_address ?? '[SELLER ADDRESS]'}</strong>, identified by <strong>${values.seller_id ?? '[ID]'}</strong> (hereinafter referred to as the "VENDOR/SELLER"),</p>

  <p>for and in consideration of the sum of <strong>${priceWords}</strong> (${pricePeso}), Philippine Currency, paid by <strong>${values.buyer_name ?? '[BUYER NAME]'}</strong>, of legal age, with address at <strong>${values.buyer_address ?? '[BUYER ADDRESS]'}</strong>, identified by <strong>${values.buyer_id ?? '[ID]'}</strong> (hereinafter referred to as the "VENDEE/BUYER"),</p>

  <p>the receipt of which is hereby acknowledged by the VENDOR, the VENDOR hereby <strong>SELLS, TRANSFERS, and CONVEYS</strong> absolutely and unconditionally unto the VENDEE, the VENDEE's heirs and assigns, the following property:</p>

  <div class="property-block">
    <p><strong>PROPERTY DESCRIPTION:</strong></p>
    <p>${values.property_desc ?? '[PROPERTY DESCRIPTION]'}</p>
    <p><strong>Type:</strong> ${values.property_type ?? '[TYPE]'}</p>
  </div>

  <div class="section-title">TERMS OF PAYMENT</div>
  <p>${values.payment_terms ?? '[PAYMENT TERMS]'}</p>
  ${values.payment_terms?.toLowerCase().includes('maceda') || values.payment_terms?.toLowerCase().includes('installment')
    ? '<p><em>Note: Pursuant to Republic Act No. 6552 (Maceda Law), the VENDEE is entitled to rights and protections as a real property installment buyer.</em></p>'
    : ''
  }

  <div class="section-title">WARRANTIES</div>
  <p>The VENDOR warrants that:</p>
  <ul>
    <li>He/She is the lawful owner of the above-described property;</li>
    <li>The property is free from all liens, encumbrances, claims, and adverse claims of any nature whatsoever;</li>
    <li>He/She has full authority and legal capacity to execute this Deed;</li>
    <li>He/She will defend the title of the VENDEE against any claims of third parties.</li>
  </ul>

  ${values.special_terms ? `<div class="section-title">SPECIAL CONDITIONS</div><p>${values.special_terms}</p>` : ''}

  <p>This Deed is executed on <strong>${saleDate}</strong> in the Philippines.</p>

  <div class="signature-section">
    <div class="sig-grid">
      <div class="sig-block">
        <div class="sig-line"></div>
        <p><strong>${values.seller_name ?? 'VENDOR'}</strong></p>
        <p>VENDOR / SELLER</p>
      </div>
      <div class="sig-block">
        <div class="sig-line"></div>
        <p><strong>${values.buyer_name ?? 'VENDEE'}</strong></p>
        <p>VENDEE / BUYER</p>
      </div>
    </div>
    <div class="notary-block">
      <p>SIGNED IN THE PRESENCE OF:</p>
      <div class="sig-grid">
        <div class="sig-block"><div class="sig-line"></div><p>Witness</p></div>
        <div class="sig-block"><div class="sig-line"></div><p>Witness</p></div>
      </div>
    </div>
  </div>
</div>`
}

// 서식 ID → 빌더 함수 매핑
export const HTML_BUILDERS: Record<string, (values: FormValues) => string> = {
  'lease':       buildLeaseHtml,
  'employment':  buildEmploymentHtml,
  'spa':         buildSpaHtml,
  'demand':      buildDemandHtml,
  'deed-of-sale':buildDeedOfSaleHtml,
}

// 공통 인쇄 CSS
export const PRINT_CSS = `
  @import url('https://fonts.googleapis.com/css2?family=IM+Fell+English&family=Source+Serif+4:ital,wght@0,400;0,600;1,400&display=swap');

  * { box-sizing: border-box; margin: 0; padding: 0; }

  body {
    font-family: 'Source Serif 4', Georgia, serif;
    font-size: 12pt;
    line-height: 1.7;
    color: #111;
    background: #f5f5f5;
  }

  .page-wrapper {
    max-width: 210mm;
    margin: 32px auto;
    background: #fff;
    padding: 25mm 20mm;
    box-shadow: 0 2px 20px rgba(0,0,0,0.12);
    border-radius: 4px;
  }

  .doc-container { }

  .doc-title {
    text-align: center;
    font-size: 16pt;
    font-weight: 700;
    text-transform: uppercase;
    letter-spacing: 1px;
    margin-bottom: 4px;
  }

  .doc-subtitle {
    text-align: center;
    font-size: 10pt;
    color: #555;
    font-style: italic;
    margin-bottom: 24px;
  }

  .party-block {
    background: #f9f9f9;
    border-left: 3px solid #333;
    padding: 12px 16px;
    margin: 16px 0;
  }

  .party-block p { margin-bottom: 8px; }
  .party-block p:last-child { margin-bottom: 0; }

  .section-title {
    font-weight: 700;
    font-size: 11pt;
    text-transform: uppercase;
    letter-spacing: 0.5px;
    margin: 20px 0 8px;
    border-bottom: 1px solid #ddd;
    padding-bottom: 4px;
  }

  p { margin-bottom: 10px; }

  ul { margin: 8px 0 10px 24px; }
  ul li { margin-bottom: 4px; }

  .signature-section { margin-top: 40px; }

  .sig-grid {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 48px;
    margin: 32px 0;
  }

  .sig-block { text-align: center; }
  .sig-block p { margin-bottom: 0; font-size: 10pt; }

  .sig-line {
    border-bottom: 1.5px solid #333;
    margin-bottom: 8px;
    min-width: 180px;
  }

  .notary-block {
    margin-top: 32px;
    padding-top: 20px;
    border-top: 1px dashed #ccc;
  }

  .property-block {
    background: #f9f9f9;
    border: 1px solid #ddd;
    padding: 12px 16px;
    margin: 12px 0;
    border-radius: 4px;
  }

  .property-block p { margin-bottom: 4px; }

  .sender-block { margin-bottom: 24px; }
  .sender-block p { margin-bottom: 2px; }

  .recipient-block { margin-bottom: 20px; }
  .recipient-block p { margin-bottom: 2px; }

  .salutation { margin-bottom: 12px; }

  .numbered-item {
    background: #f0f0f0;
    border-radius: 4px;
    padding: 12px 16px;
    margin: 12px 0;
  }

  .receipt-block { margin-top: 32px; border-top: 1px solid #ccc; padding-top: 12px; }

  .id-table { width: 100%; border-collapse: collapse; margin: 12px 0; font-size: 10pt; }
  .id-table th, .id-table td { border: 1px solid #ccc; padding: 6px 10px; text-align: left; }
  .id-table th { background: #f0f0f0; }

  @media print {
    body { background: white; font-size: 11pt; }
    .page-wrapper {
      max-width: none;
      margin: 0;
      padding: 15mm 15mm;
      box-shadow: none;
      border-radius: 0;
    }
    .no-print { display: none !important; }
    @page { size: A4; margin: 15mm; }
  }
`
