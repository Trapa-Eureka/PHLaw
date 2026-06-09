/**
 * 서식 HTML 템플릿 — {{변수명}} 형식으로 formRenderer.renderTemplate()에서 치환
 * 모든 서식은 필리핀 법령 기준 표준 조항 포함
 */

import { formatDateLong, formatPeso, formatPesoWords, type FormValues } from '@/lib/formRenderer'

/**
 * XSS 방어: dangerouslySetInnerHTML 삽입 전 사용자 입력값의
 * HTML 특수문자를 엔티티로 이스케이프한다.
 * null / undefined 값은 그대로 보존해 ?? 폴백이 정상 동작하도록 한다.
 */
export function sanitizeFormValues(values: FormValues): FormValues {
  const result: Record<string, unknown> = {}
  for (const [k, v] of Object.entries(values)) {
    if (typeof v === 'string') {
      result[k] = v
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#x27;')
    } else {
      result[k] = v
    }
  }
  return result as FormValues
}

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

  <p><em>This demand is made pursuant to the provisions on Obligations and Contracts under Republic Act No. 386 (Civil Code of the Philippines), particularly Articles 1156–1304 on obligations and Articles 1305–1422 on contracts. Under Article 1169, those obliged to deliver or do something are in default from the time the obligee judicially or extrajudicially demands fulfillment.</em></p>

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

  <p>HEREBY GIVING AND GRANTING unto my said Attorney-in-Fact full power and authority to do and perform all and every act and thing whatsoever requisite and necessary to be done in and about the premises as fully, to all intents and purposes, as I might and could do if personally present, with full power of substitution and revocation, pursuant to Articles 1868 to 1932 of Republic Act No. 386 (Civil Code of the Philippines).</p>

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

  <div class="section-title">GOVERNING LAW</div>
  <p>This Deed is executed pursuant to Presidential Decree No. 1529 (Property Registration Decree) and the applicable provisions of Republic Act No. 386 (Civil Code of the Philippines) on Sales. The transfer of ownership and registration of this instrument shall comply with the requirements of the Registry of Deeds and the Bureau of Internal Revenue.</p>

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

// ── 신규 10종 빌더 ──────────────────────────────────

export function buildAffidavitOfLossHtml(values: FormValues): string {
  return `
<div class="doc-container">
  <div class="doc-title">AFFIDAVIT OF LOSS</div>
  <div class="doc-subtitle">Sinumpaang Salaysay ng Pagkawala</div>

  <p>REPUBLIC OF THE PHILIPPINES)<br/>CITY/MUNICIPALITY OF ${values.notary_city ?? '________________'}) S.S.</p>

  <p>I, <strong>${values.affiant_name ?? '[AFFIANT NAME]'}</strong>, of legal age, Filipino, with address at <strong>${values.affiant_address ?? '[ADDRESS]'}</strong>, identified by <strong>${values.affiant_id ?? '[ID]'}</strong>, after having been duly sworn in accordance with law, hereby depose and state that:</p>

  <ol>
    <li>I am the lawful owner/holder of the following document/item: <strong>${values.lost_item ?? '[ITEM]'}</strong>.</li>
    <li>Description: ${values.lost_details ?? '[DETAILS]'}</li>
    <li>On or about <strong>${formatDateLong(values.lost_date)}</strong>, I discovered that the above-described document/item was lost.</li>
    <li>The circumstances of the loss are as follows: ${values.circumstances ?? '[CIRCUMSTANCES]'}</li>
    <li>I exerted diligent efforts to search for and recover the said document/item but my efforts proved futile.</li>
    <li>The said document/item was not confiscated by any government authority or agency, nor was it used as collateral for any loan or obligation.</li>
    <li>I am executing this Affidavit to attest to the truthfulness of the foregoing statements and for the purpose of: <strong>${values.purpose ?? '[PURPOSE]'}</strong>.</li>
  </ol>

  <p><em>Legal Basis: This Affidavit is executed pursuant to the Rules on Evidence (Rule 130, Revised Rules of Court) and applicable administrative regulations requiring proof of loss for the issuance of replacement documents.</em></p>

  <p>IN WITNESS WHEREOF, I have hereunto set my hand this <strong>${formatDateLong(new Date().toISOString().split('T')[0])}</strong>, in <strong>${values.notary_city ?? '[CITY]'}</strong>, Philippines.</p>

  <div class="signature-section">
    <div class="sig-block" style="margin-top:48px;">
      <div class="sig-line" style="width:250px;"></div>
      <p><strong>${values.affiant_name ?? 'AFFIANT'}</strong></p>
      <p>Affiant</p>
    </div>

    <div class="notary-block">
      <p><strong>JURAT</strong></p>
      <p>SUBSCRIBED AND SWORN to before me this <strong>${formatDateLong(new Date().toISOString().split('T')[0])}</strong>, in <strong>${values.notary_city ?? '[CITY]'}</strong>, Philippines, affiant exhibiting to me his/her <strong>${values.affiant_id ?? '[ID]'}</strong>.</p>
      <div style="margin-top:48px;">
        <div class="sig-line" style="width:250px;"></div>
        <p>NOTARY PUBLIC</p>
        <p>Doc. No. _____; Page No. _____; Book No. _____; Series of _____.</p>
      </div>
    </div>
  </div>
</div>`
}

export function buildPromissoryNoteHtml(values: FormValues): string {
  const amountWords = formatPesoWords(values.amount)
  const amountPeso  = formatPeso(values.amount)
  const interestStr = values.interest_rate && parseFloat(values.interest_rate) > 0
    ? `with interest at the rate of <strong>${values.interest_rate}%</strong> per annum`
    : '<strong>without interest</strong>'

  return `
<div class="doc-container">
  <div class="doc-title">PROMISSORY NOTE</div>
  <div class="doc-subtitle">Kasulatan ng Pangako sa Pagbabayad</div>

  <div style="text-align:right;margin-bottom:20px;">
    <p><strong>Amount: ${amountPeso}</strong></p>
    <p>${formatDateLong(values.issue_date)}</p>
  </div>

  <p>FOR VALUE RECEIVED, I/We, <strong>${values.debtor_name ?? '[DEBTOR NAME]'}</strong>, with address at <strong>${values.debtor_address ?? '[ADDRESS]'}</strong> (hereinafter "MAKER"), hereby promise to pay to the order of <strong>${values.creditor_name ?? '[CREDITOR NAME]'}</strong>, with address at <strong>${values.creditor_address ?? '[ADDRESS]'}</strong> (hereinafter "PAYEE"), the sum of <strong>${amountWords}</strong>, ${interestStr}.</p>

  <div class="section-title">PAYMENT TERMS</div>
  <p>Payment shall be made as follows: <strong>${values.payment_schedule ?? '[PAYMENT SCHEDULE]'}</strong>, commencing on <strong>${formatDateLong(values.issue_date)}</strong> until the maturity date of <strong>${formatDateLong(values.due_date)}</strong>.</p>

  <div class="section-title">DEFAULT</div>
  <p>In case of default in the payment of any installment when due, the entire balance shall become immediately due and demandable without need of further demand or notice.</p>
  <p>In case of judicial or extrajudicial proceedings to enforce payment, the MAKER agrees to pay an additional sum equivalent to <strong>25%</strong> of the total amount due as and for attorney's fees, plus costs of suit.</p>

  <p><em>Legal Basis: This Promissory Note is governed by Act No. 2031 (Negotiable Instruments Law) and the applicable provisions of Republic Act No. 386 (Civil Code of the Philippines) on Obligations and Contracts.</em></p>

  <div class="signature-section">
    <div class="sig-grid">
      <div class="sig-block">
        <div class="sig-line"></div>
        <p><strong>${values.debtor_name ?? 'MAKER'}</strong></p>
        <p>MAKER / DEBTOR</p>
      </div>
      <div class="sig-block">
        <div class="sig-line"></div>
        <p><strong>${values.creditor_name ?? 'PAYEE'}</strong></p>
        <p>PAYEE / CREDITOR</p>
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

export function buildNdaHtml(values: FormValues): string {
  return `
<div class="doc-container">
  <div class="doc-title">NON-DISCLOSURE AGREEMENT</div>
  <div class="doc-subtitle">Kasunduan sa Hindi Pagbubunyag</div>

  <p>This <strong>Non-Disclosure Agreement</strong> ("Agreement") is entered into on <strong>${formatDateLong(values.effective_date)}</strong>, by and between:</p>

  <div class="party-block">
    <p><strong>DISCLOSING PARTY:</strong> <strong>${values.disclosing_name ?? '[DISCLOSING PARTY]'}</strong>, with address at <strong>${values.disclosing_address ?? '[ADDRESS]'}</strong>; and</p>
    <p><strong>RECEIVING PARTY:</strong> <strong>${values.receiving_name ?? '[RECEIVING PARTY]'}</strong>, with address at <strong>${values.receiving_address ?? '[ADDRESS]'}</strong>.</p>
  </div>

  <div class="section-title">1. PURPOSE</div>
  <p>The Disclosing Party intends to disclose certain confidential information to the Receiving Party for the following purpose: ${values.purpose ?? '[PURPOSE]'}</p>

  <div class="section-title">2. DEFINITION OF CONFIDENTIAL INFORMATION</div>
  <p>"Confidential Information" shall include, but is not limited to: ${values.confidential_info ?? '[DESCRIPTION]'}</p>
  <p>Confidential Information does not include information that: (a) is publicly available through no fault of the Receiving Party; (b) was already known to the Receiving Party prior to disclosure; (c) was independently developed; or (d) was received from a third party without restriction.</p>

  <div class="section-title">3. OBLIGATIONS</div>
  <p>The Receiving Party agrees to:</p>
  <ul>
    <li>Hold the Confidential Information in strict confidence;</li>
    <li>Not disclose it to any third party without prior written consent;</li>
    <li>Use it solely for the stated purpose;</li>
    <li>Take reasonable measures to protect the confidentiality, at least as protective as those used for its own confidential information.</li>
  </ul>

  <div class="section-title">4. TERM</div>
  <p>This Agreement and the obligations herein shall remain in effect for <strong>${values.duration_years ?? '[DURATION]'}</strong> from the date of this Agreement.</p>

  <div class="section-title">5. REMEDIES</div>
  <p>The Receiving Party acknowledges that any breach may cause irreparable harm and that the Disclosing Party shall be entitled to seek injunctive relief in addition to other legal remedies.</p>

  <div class="section-title">6. GOVERNING LAW</div>
  <p>This Agreement shall be governed by the laws of the Republic of the Philippines, specifically Republic Act No. 386 (Civil Code — Obligations and Contracts) and Republic Act No. 8293 (Intellectual Property Code). Any dispute shall be submitted to the exclusive jurisdiction of the <strong>${values.governing_law ?? '[COURTS]'}</strong>.</p>

  <div class="signature-section">
    <p>IN WITNESS WHEREOF, the parties have executed this Agreement on the date first above written.</p>
    <div class="sig-grid">
      <div class="sig-block">
        <div class="sig-line"></div>
        <p><strong>${values.disclosing_name ?? 'DISCLOSING PARTY'}</strong></p>
        <p>Disclosing Party</p>
      </div>
      <div class="sig-block">
        <div class="sig-line"></div>
        <p><strong>${values.receiving_name ?? 'RECEIVING PARTY'}</strong></p>
        <p>Receiving Party</p>
      </div>
    </div>
  </div>
</div>`
}

export function buildSecretaryCertificateHtml(values: FormValues): string {
  return `
<div class="doc-container">
  <div class="doc-title">SECRETARY'S CERTIFICATE</div>
  <div class="doc-subtitle">Sertipiko ng Kalihim ng Korporasyon</div>

  <p>I, <strong>${values.secretary_name ?? '[SECRETARY NAME]'}</strong>, Filipino, of legal age, the duly elected and qualified Corporate Secretary of <strong>${values.company_name ?? '[COMPANY]'}</strong>, a corporation organized and existing under and by virtue of the laws of the Republic of the Philippines, with principal office at <strong>${values.company_address ?? '[ADDRESS]'}</strong>, SEC Registration No. <strong>${values.sec_reg_no ?? '[SEC REG NO.]'}</strong>, do hereby certify that:</p>

  <ol>
    <li>At a <strong>${values.meeting_type ?? '[MEETING TYPE]'}</strong> of the Board of Directors of the Corporation duly held on <strong>${formatDateLong(values.meeting_date)}</strong>, at which a quorum was present and acting throughout, the following resolution was unanimously approved:</li>
  </ol>

  <div class="numbered-item">
    <p>${values.resolution ?? '[RESOLUTION TEXT]'}</p>
  </div>

  <ol start="2">
    <li>The following person(s) is/are authorized to act on behalf of the Corporation pursuant to the above resolution:</li>
  </ol>

  <div class="numbered-item">
    <p>${values.authorized_person ?? '[AUTHORIZED PERSON(S)]'}</p>
  </div>

  <ol start="3">
    <li>The above resolution has not been revoked, amended, or modified in any manner and remains in full force and effect as of the date hereof.</li>
    <li>This certificate is being issued pursuant to Section 25 of Republic Act No. 11232 (Revised Corporation Code of the Philippines) for whatever legal purpose it may serve.</li>
  </ol>

  <p>IN WITNESS WHEREOF, I have hereunto set my hand and affixed the seal of the Corporation this <strong>${formatDateLong(values.cert_date)}</strong>.</p>

  <div class="signature-section">
    <div class="sig-block" style="margin-top:48px;">
      <div class="sig-line" style="width:250px;"></div>
      <p><strong>${values.secretary_name ?? 'CORPORATE SECRETARY'}</strong></p>
      <p>Corporate Secretary</p>
    </div>

    <div class="notary-block">
      <p><strong>ACKNOWLEDGMENT</strong></p>
      <p>REPUBLIC OF THE PHILIPPINES<br/>CITY/MUNICIPALITY OF ${values.notary_city ?? '________________'}</p>
      <p>BEFORE ME, personally appeared <strong>${values.secretary_name ?? '[NAME]'}</strong>, known to me to be the same person who executed the foregoing instrument and acknowledged the same as his/her free and voluntary act.</p>
      <div style="margin-top:48px;">
        <div class="sig-line" style="width:250px;"></div>
        <p>NOTARY PUBLIC</p>
        <p>Doc. No. _____; Page No. _____; Book No. _____; Series of _____.</p>
      </div>
    </div>
  </div>
</div>`
}

export function buildServiceAgreementHtml(values: FormValues): string {
  const feePeso  = formatPeso(values.total_fee)
  const feeWords = formatPesoWords(values.total_fee)

  return `
<div class="doc-container">
  <div class="doc-title">SERVICE AGREEMENT</div>
  <div class="doc-subtitle">Independent Contractor Agreement — Kasunduan sa Serbisyo</div>

  <p>This <strong>Service Agreement</strong> is entered into on <strong>${formatDateLong(values.start_date)}</strong>, by and between:</p>

  <div class="party-block">
    <p><strong>CLIENT:</strong> <strong>${values.client_name ?? '[CLIENT]'}</strong>, with address at <strong>${values.client_address ?? '[ADDRESS]'}</strong>; and</p>
    <p><strong>CONTRACTOR:</strong> <strong>${values.contractor_name ?? '[CONTRACTOR]'}</strong>, with address at <strong>${values.contractor_address ?? '[ADDRESS]'}</strong>.</p>
  </div>

  <div class="section-title">1. SCOPE OF SERVICES</div>
  <p>The CONTRACTOR agrees to perform the following services: ${values.scope ?? '[SCOPE]'}</p>

  <div class="section-title">2. DELIVERABLES AND TIMELINE</div>
  <p>${values.deliverables ?? '[DELIVERABLES]'}</p>
  <p>The engagement period is from <strong>${formatDateLong(values.start_date)}</strong> to <strong>${formatDateLong(values.end_date)}</strong>.</p>

  <div class="section-title">3. COMPENSATION</div>
  <p>The CLIENT shall pay the CONTRACTOR a total service fee of <strong>${feeWords}</strong>.</p>
  <p>Payment terms: <strong>${values.payment_terms ?? '[TERMS]'}</strong>.</p>

  <div class="section-title">4. INDEPENDENT CONTRACTOR STATUS</div>
  <p>The CONTRACTOR is an independent contractor and not an employee of the CLIENT. Nothing in this Agreement shall be construed as creating an employer-employee relationship. The CONTRACTOR is not entitled to statutory employment benefits under Presidential Decree No. 442 (Labor Code of the Philippines).</p>
  <p>The CONTRACTOR shall be responsible for his/her own income taxes pursuant to the National Internal Revenue Code (RA 8424, as amended by RA 10963 — TRAIN Law).</p>

  <div class="section-title">5. INTELLECTUAL PROPERTY</div>
  <p>${values.ip_ownership ?? '[IP OWNERSHIP]'}</p>

  <div class="section-title">6. CONFIDENTIALITY</div>
  <p>The CONTRACTOR agrees to keep confidential all proprietary information disclosed during the engagement, pursuant to the Civil Code (RA 386) and the Intellectual Property Code (RA 8293).</p>

  <div class="section-title">7. TERMINATION</div>
  <p>Either party may terminate this Agreement upon fifteen (15) days written notice. In case of termination, the CONTRACTOR shall be paid for services rendered up to the date of termination.</p>

  ${values.special_terms ? `<div class="section-title">8. SPECIAL TERMS</div><p>${values.special_terms}</p>` : ''}

  <div class="section-title">${values.special_terms ? '9' : '8'}. GOVERNING LAW</div>
  <p>This Agreement shall be governed by Republic Act No. 386 (Civil Code of the Philippines), specifically the provisions on Lease of Service (Arts. 1642–1688).</p>

  <div class="signature-section">
    <div class="sig-grid">
      <div class="sig-block">
        <div class="sig-line"></div>
        <p><strong>${values.client_name ?? 'CLIENT'}</strong></p>
        <p>CLIENT</p>
      </div>
      <div class="sig-block">
        <div class="sig-line"></div>
        <p><strong>${values.contractor_name ?? 'CONTRACTOR'}</strong></p>
        <p>CONTRACTOR</p>
      </div>
    </div>
  </div>
</div>`
}

export function buildBoardResolutionHtml(values: FormValues): string {
  return `
<div class="doc-container">
  <div class="doc-title">BOARD RESOLUTION</div>
  <div class="doc-subtitle">Resolusyon ng Lupon ng mga Direktor</div>

  <p><strong>${values.company_name ?? '[CORPORATION NAME]'}</strong></p>
  <p>Principal Office: ${values.company_address ?? '[ADDRESS]'}</p>
  <p>SEC Registration No.: ${values.sec_reg_no ?? '[SEC REG NO.]'}</p>

  <div class="section-title">MINUTES OF THE ${(values.meeting_type ?? 'BOARD MEETING').toUpperCase()}</div>
  <p>Held on <strong>${formatDateLong(values.meeting_date)}</strong> at the principal office of the Corporation.</p>

  <div class="section-title">DIRECTORS PRESENT</div>
  <div class="numbered-item">
    <p>${values.quorum_present ?? '[NAMES OF DIRECTORS PRESENT]'}</p>
  </div>
  <p>A quorum being present, the meeting was called to order by the Chairman, <strong>${values.chairman_name ?? '[CHAIRMAN]'}</strong>.</p>

  <div class="section-title">RESOLUTION: ${values.resolution_title ?? '[SUBJECT]'}</div>
  <p>Upon motion duly made, seconded, and unanimously carried, the following resolution was adopted:</p>
  <div class="numbered-item">
    <p>"<strong>${values.resolution_body ?? '[RESOLUTION TEXT]'}</strong>"</p>
  </div>

  <p>There being no other matters to discuss, the meeting was adjourned.</p>

  <p><em>This resolution is adopted pursuant to the Revised Corporation Code of the Philippines (Republic Act No. 11232), particularly Sections 24–25 on the powers and duties of the Board of Directors.</em></p>

  <div class="signature-section">
    <p>CERTIFIED CORRECT:</p>
    <div class="sig-grid">
      <div class="sig-block">
        <div class="sig-line"></div>
        <p><strong>${values.chairman_name ?? 'CHAIRMAN'}</strong></p>
        <p>Presiding Chairman</p>
      </div>
      <div class="sig-block">
        <div class="sig-line"></div>
        <p><strong>${values.secretary_name ?? 'CORPORATE SECRETARY'}</strong></p>
        <p>Corporate Secretary</p>
      </div>
    </div>
  </div>
</div>`
}

export function buildCommercialLeaseHtml(values: FormValues): string {
  const rentWords   = formatPesoWords(values.monthly_rent)
  const rentPeso    = formatPeso(values.monthly_rent)
  const depositPeso = formatPeso(values.deposit)
  const advancePeso = formatPeso(values.advance)

  return `
<div class="doc-container">
  <div class="doc-title">COMMERCIAL LEASE AGREEMENT</div>
  <div class="doc-subtitle">Kasunduan sa Pag-upa ng Komersyal na Lugar</div>

  <p>This <strong>Commercial Lease Agreement</strong> is entered into on <strong>${formatDateLong(new Date().toISOString().split('T')[0])}</strong>, by and between:</p>

  <div class="party-block">
    <p><strong>LESSOR:</strong> <strong>${values.lessor_name ?? '[LESSOR]'}</strong>, with address at <strong>${values.lessor_address ?? '[ADDRESS]'}</strong>; and</p>
    <p><strong>LESSEE:</strong> <strong>${values.lessee_name ?? '[LESSEE]'}</strong>, with address at <strong>${values.lessee_address ?? '[ADDRESS]'}</strong>.</p>
  </div>

  <div class="section-title">1. PREMISES</div>
  <p>The LESSOR leases to the LESSEE the commercial space located at <strong>${values.property_address ?? '[ADDRESS]'}</strong>, with a floor area of approximately <strong>${values.property_area ?? '[AREA]'} square meters</strong>.</p>

  <div class="section-title">2. TERM</div>
  <p>The lease shall commence on <strong>${formatDateLong(values.start_date)}</strong> and terminate on <strong>${formatDateLong(values.end_date)}</strong>.</p>

  <div class="section-title">3. RENT</div>
  <p>The monthly rent is <strong>${rentWords}</strong>, payable on or before the 5th of each month. An annual escalation rate of <strong>${values.escalation_rate ?? '5'}%</strong> shall apply.</p>
  ${values.cusa ? `<p>Common Use Service Area (CUSA) dues: <strong>${formatPeso(values.cusa)}</strong> per month, payable together with the rent.</p>` : ''}

  <div class="section-title">4. SECURITY DEPOSIT AND ADVANCE</div>
  <ul>
    <li>Security Deposit: <strong>${depositPeso}</strong>, refundable at lease end less deductions.</li>
    <li>Advance Rent: <strong>${advancePeso}</strong>, applied to the last month(s).</li>
  </ul>

  <div class="section-title">5. PERMITTED USE</div>
  <p>The Premises shall be used exclusively for: <strong>${values.permitted_use ?? '[PERMITTED USE]'}</strong>. The LESSEE shall not change the use without prior written consent.</p>

  <div class="section-title">6. MAINTENANCE AND REPAIRS</div>
  <p>The LESSEE shall maintain the interior of the Premises in good condition. Structural repairs remain the LESSOR's responsibility. Fit-out improvements require LESSOR's written approval.</p>

  <div class="section-title">7. ASSIGNMENT AND SUBLEASE</div>
  <p>The LESSEE shall not assign or sublease the Premises without the prior written consent of the LESSOR.</p>

  <div class="section-title">8. TERMINATION</div>
  <p>Either party may terminate with sixty (60) days written notice. The LESSOR may terminate immediately for non-payment of rent for two (2) consecutive months or breach of any material term.</p>

  ${values.special_terms ? `<div class="section-title">9. SPECIAL TERMS</div><p>${values.special_terms}</p>` : ''}

  <div class="section-title">${values.special_terms ? '10' : '9'}. GOVERNING LAW</div>
  <p>This Agreement is governed by the provisions on Lease under Republic Act No. 386 (Civil Code of the Philippines), Articles 1643–1688. The Rent Control Act (RA 9653) does not apply to commercial leases.</p>

  <div class="signature-section">
    <p>IN WITNESS WHEREOF:</p>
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
        <div class="sig-block"><div class="sig-line"></div><p>Witness</p></div>
        <div class="sig-block"><div class="sig-line"></div><p>Witness</p></div>
      </div>
    </div>
  </div>
</div>`
}

export function buildPartnershipAgreementHtml(values: FormValues): string {
  const capital1 = formatPesoWords(values.partner1_capital)
  const capital2 = formatPesoWords(values.partner2_capital)

  return `
<div class="doc-container">
  <div class="doc-title">PARTNERSHIP AGREEMENT</div>
  <div class="doc-subtitle">Kasunduan sa Pakikipagsosyo</div>

  <p>This <strong>Partnership Agreement</strong> is entered into on <strong>${formatDateLong(values.effective_date)}</strong>, by and between:</p>

  <div class="party-block">
    <p><strong>PARTNER 1:</strong> <strong>${values.partner1_name ?? '[PARTNER 1]'}</strong>, with address at <strong>${values.partner1_address ?? '[ADDRESS]'}</strong>; and</p>
    <p><strong>PARTNER 2:</strong> <strong>${values.partner2_name ?? '[PARTNER 2]'}</strong>, with address at <strong>${values.partner2_address ?? '[ADDRESS]'}</strong>.</p>
  </div>

  <div class="section-title">1. PARTNERSHIP NAME AND OFFICE</div>
  <p>The partnership shall operate under the name <strong>"${values.partnership_name ?? '[PARTNERSHIP NAME]'}"</strong>, with principal place of business at <strong>${values.business_address ?? '[ADDRESS]'}</strong>.</p>

  <div class="section-title">2. PURPOSE</div>
  <p>${values.business_purpose ?? '[BUSINESS PURPOSE]'}</p>

  <div class="section-title">3. CAPITAL CONTRIBUTIONS</div>
  <table class="id-table">
    <tr><th>Partner</th><th>Capital Contribution</th><th>Profit Share</th></tr>
    <tr><td>${values.partner1_name ?? 'Partner 1'}</td><td>${capital1}</td><td>${values.partner1_share ?? '50'}%</td></tr>
    <tr><td>${values.partner2_name ?? 'Partner 2'}</td><td>${capital2}</td><td>${values.partner2_share ?? '50'}%</td></tr>
  </table>

  <div class="section-title">4. MANAGEMENT</div>
  <p>The managing partner shall be: <strong>${values.managing_partner ?? '[MANAGING PARTNER]'}</strong>. Day-to-day operations shall be managed by the managing partner. Major decisions (exceeding ₱100,000 in value) require unanimous consent.</p>

  <div class="section-title">5. PROFIT AND LOSS SHARING</div>
  <p>Profits and losses shall be shared in proportion to each partner's profit share percentage as stated above.</p>

  <div class="section-title">6. TERM</div>
  <p>This partnership shall exist for a term of <strong>${values.partnership_term ?? '[TERM]'}</strong>, commencing from the date hereof, unless sooner dissolved.</p>

  <div class="section-title">7. WITHDRAWAL AND DISSOLUTION</div>
  <p>A partner may withdraw upon sixty (60) days written notice. Upon withdrawal or dissolution, the assets shall be liquidated, debts paid, and remaining assets distributed according to capital contributions and profit shares.</p>

  <div class="section-title">8. GOVERNING LAW</div>
  <p>This Agreement is governed by Republic Act No. 386 (Civil Code of the Philippines), Title IX — Partnership (Articles 1767–1867). The partnership shall be registered with the SEC and DTI as required by law.</p>

  <div class="signature-section">
    <div class="sig-grid">
      <div class="sig-block">
        <div class="sig-line"></div>
        <p><strong>${values.partner1_name ?? 'PARTNER 1'}</strong></p>
        <p>Partner 1</p>
      </div>
      <div class="sig-block">
        <div class="sig-line"></div>
        <p><strong>${values.partner2_name ?? 'PARTNER 2'}</strong></p>
        <p>Partner 2</p>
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

export function buildContractToSellHtml(values: FormValues): string {
  const totalWords    = formatPesoWords(values.total_price)
  const dpPeso        = formatPeso(values.downpayment)
  const amortPeso     = formatPeso(values.monthly_amort)

  return `
<div class="doc-container">
  <div class="doc-title">CONTRACT TO SELL</div>
  <div class="doc-subtitle">Kasunduan sa Pagbebenta</div>

  <p>KNOW ALL MEN BY THESE PRESENTS:</p>

  <p>This <strong>Contract to Sell</strong> is entered into by and between:</p>

  <div class="party-block">
    <p><strong>SELLER/DEVELOPER:</strong> <strong>${values.seller_name ?? '[SELLER]'}</strong>, with address at <strong>${values.seller_address ?? '[ADDRESS]'}</strong>; and</p>
    <p><strong>BUYER:</strong> <strong>${values.buyer_name ?? '[BUYER]'}</strong>, with address at <strong>${values.buyer_address ?? '[ADDRESS]'}</strong>.</p>
  </div>

  <div class="section-title">1. SUBJECT PROPERTY</div>
  <div class="property-block">
    <p>${values.property_desc ?? '[PROPERTY DESCRIPTION]'}</p>
  </div>

  <div class="section-title">2. TOTAL SELLING PRICE</div>
  <p>The total selling price is <strong>${totalWords}</strong>.</p>

  <div class="section-title">3. PAYMENT TERMS</div>
  <table class="id-table">
    <tr><th>Item</th><th>Amount</th></tr>
    <tr><td>Downpayment / Reservation</td><td>${dpPeso}</td></tr>
    <tr><td>Monthly Amortization</td><td>${amortPeso}</td></tr>
    <tr><td>Number of Payments</td><td>${values.amort_months ?? '[N]'} months</td></tr>
    <tr><td>First Payment Date</td><td>${formatDateLong(values.start_date)}</td></tr>
  </table>

  <div class="section-title">4. TRANSFER OF TITLE</div>
  <p><strong>Title and ownership shall remain with the SELLER until the total selling price is fully paid.</strong> Upon full payment, the SELLER shall execute the corresponding Deed of Absolute Sale and deliver the title to the BUYER.</p>

  <div class="section-title">5. DEFAULT</div>
  <p>In case of default in the payment of installments:</p>
  <ul>
    <li>If the BUYER has paid at least <strong>two (2) years</strong> of installments, the BUYER shall be entitled to a grace period of one (1) month for every year of paid installments, and a refund of 50% of total payments upon cancellation, pursuant to <strong>Republic Act No. 6552 (Maceda Law)</strong>.</li>
    <li>If less than two (2) years have been paid, the BUYER shall be given a grace period of sixty (60) days from the date of default. If not cured, the contract may be cancelled with refund of cash surrender value as provided by law.</li>
  </ul>

  ${values.turnover_date ? `<div class="section-title">6. TURNOVER</div><p>The property is expected to be turned over on or before <strong>${formatDateLong(values.turnover_date)}</strong>, subject to completion of construction (if applicable).</p>` : ''}

  ${values.special_terms ? `<div class="section-title">${values.turnover_date ? '7' : '6'}. SPECIAL CONDITIONS</div><p>${values.special_terms}</p>` : ''}

  <div class="section-title">${values.turnover_date && values.special_terms ? '8' : values.turnover_date || values.special_terms ? '7' : '6'}. GOVERNING LAW</div>
  <p>This Contract is governed by Republic Act No. 6552 (Maceda Law — Realty Installment Buyer Protection Act), Presidential Decree No. 957 (Subdivision and Condominium Buyer's Protective Decree), and the Civil Code of the Philippines (RA 386).</p>

  <div class="signature-section">
    <div class="sig-grid">
      <div class="sig-block">
        <div class="sig-line"></div>
        <p><strong>${values.seller_name ?? 'SELLER'}</strong></p>
        <p>SELLER / DEVELOPER</p>
      </div>
      <div class="sig-block">
        <div class="sig-line"></div>
        <p><strong>${values.buyer_name ?? 'BUYER'}</strong></p>
        <p>BUYER</p>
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

export function buildBarangayComplaintHtml(values: FormValues): string {
  return `
<div class="doc-container">
  <div class="doc-title">COMPLAINT</div>
  <div class="doc-subtitle">Katarungang Pambarangay — Lupon Tagapamayapa</div>

  <p style="text-align:center;"><strong>${values.barangay_name ?? '[BARANGAY NAME]'}</strong></p>
  <p style="text-align:center;">Office of the Lupon Tagapamayapa</p>

  <div style="margin:20px 0;border:1px solid #ccc;padding:16px;">
    <table style="width:100%;font-size:11pt;">
      <tr>
        <td style="width:45%;vertical-align:top;">
          <p><strong>${values.complainant_name ?? '[COMPLAINANT]'}</strong></p>
          <p style="font-size:10pt;color:#555;">Complainant</p>
        </td>
        <td style="width:10%;text-align:center;vertical-align:middle;">
          <p style="font-weight:bold;">— vs —</p>
        </td>
        <td style="width:45%;vertical-align:top;">
          <p><strong>${values.respondent_name ?? '[RESPONDENT]'}</strong></p>
          <p style="font-size:10pt;color:#555;">Respondent</p>
        </td>
      </tr>
    </table>
    <p style="text-align:center;font-size:10pt;color:#666;margin-top:8px;">For: <strong>${values.complaint_type ?? '[NATURE OF COMPLAINT]'}</strong></p>
  </div>

  <div class="section-title">COMPLAINT</div>

  <p>The undersigned complainant respectfully states that:</p>

  <p><strong>1. PARTIES</strong></p>
  <p>Complainant <strong>${values.complainant_name ?? '[NAME]'}</strong> is of legal age, Filipino, with address at <strong>${values.complainant_address ?? '[ADDRESS]'}</strong>.</p>
  <p>Respondent <strong>${values.respondent_name ?? '[NAME]'}</strong> is of legal age, with address at <strong>${values.respondent_address ?? '[ADDRESS]'}</strong>, and is a resident of the same barangay/city/municipality.</p>

  <p><strong>2. STATEMENT OF FACTS</strong></p>
  <p>${values.facts ?? '[FACTS]'}</p>

  <p><strong>3. RELIEF SOUGHT</strong></p>
  <p>${values.relief_sought ?? '[RELIEF]'}</p>

  <p><strong>4. LEGAL BASIS</strong></p>
  <p>This complaint is filed pursuant to <strong>Republic Act No. 7160 (Local Government Code of the Philippines), Sections 399–422</strong>, which mandates conciliation proceedings before the Lupon Tagapamayapa as a precondition for filing cases in court.</p>

  <p>RESPECTFULLY SUBMITTED this <strong>${formatDateLong(values.complaint_date)}</strong>.</p>

  <div class="signature-section">
    <div class="sig-block" style="margin-top:48px;">
      <div class="sig-line" style="width:250px;"></div>
      <p><strong>${values.complainant_name ?? 'COMPLAINANT'}</strong></p>
      <p>Complainant</p>
    </div>

    <div class="notary-block">
      <p><strong>RECEIVED BY:</strong></p>
      <table class="id-table">
        <tr><th>Received by (Lupon Secretary)</th><th>Date Received</th></tr>
        <tr><td>_________________________</td><td>_________________________</td></tr>
      </table>
    </div>
  </div>
</div>`
}

// ── 신규 15종 HTML 빌더 ───────────────────────────────────────────

export function buildAuthorizationLetterHtml(values: FormValues): string {
  return `
<div class="doc-container">
  <div class="sender-block">
    <p><strong>${values.authorizer_name ?? '[NAME]'}</strong></p>
    <p>${values.authorizer_address ?? '[ADDRESS]'}</p>
    <p>${formatDateLong(values.letter_date)}</p>
  </div>

  <div class="doc-title" style="font-size:14px;margin:20px 0 8px;">AUTHORIZATION LETTER</div>
  <div class="doc-subtitle">Liham ng Pahintulot</div>

  <p>To Whom It May Concern:</p>

  <p>I, <strong>${values.authorizer_name ?? '[NAME]'}</strong>, of legal age, Filipino, with address at <strong>${values.authorizer_address ?? '[ADDRESS]'}</strong>, and identified by <strong>${values.authorizer_id ?? '[ID]'}</strong>, hereby <strong>AUTHORIZE</strong> the following person to act on my behalf:</p>

  <div class="party-block">
    <p><strong>Name of Representative:</strong> ${values.representative_name ?? '[REPRESENTATIVE]'}</p>
    <p><strong>ID of Representative:</strong> ${values.representative_id ?? '[ID]'}</p>
  </div>

  <p><strong>Purpose / Specific Transaction:</strong></p>
  <div class="property-block"><p>${values.purpose ?? '[PURPOSE]'}</p></div>

  ${values.valid_until ? `<p>This authorization is valid until <strong>${formatDateLong(values.valid_until)}</strong>, unless revoked earlier in writing.</p>` : '<p>This authorization is for a <strong>one-time transaction</strong> only, unless extended in writing.</p>'}

  <p>Any action taken by my representative within the scope of this authorization shall be binding upon me.</p>

  <div class="signature-section">
    <p>Respectfully,</p>
    <div class="sig-block" style="margin-top:48px;text-align:left;">
      <div class="sig-line" style="width:250px;"></div>
      <p><strong>${values.authorizer_name ?? 'AUTHORIZING PERSON'}</strong></p>
      <p>ID: ${values.authorizer_id ?? '[ID NUMBER]'}</p>
    </div>
  </div>
</div>`
}

export function buildAffidavitOfSupportHtml(values: FormValues): string {
  const incomePeso = formatPeso(values.monthly_income)
  const supportPeso = values.support_amount ? formatPeso(values.support_amount) : null

  return `
<div class="doc-container">
  <div class="doc-title">AFFIDAVIT OF SUPPORT</div>
  <div class="doc-subtitle">Salaysay ng Suporta</div>

  <p>REPUBLIC OF THE PHILIPPINES)</p>
  <p>${values.notary_city ?? '[CITY]'}) S.S.</p>

  <p style="margin-top:16px;">I, <strong>${values.affiant_name ?? '[NAME]'}</strong>, of legal age, Filipino, with address at <strong>${values.affiant_address ?? '[ADDRESS]'}</strong>, identified by <strong>${values.affiant_id ?? '[ID]'}</strong>, after being duly sworn to in accordance with law, depose and say:</p>

  <p>1. That I am a <strong>${values.affiant_occupation ?? '[OCCUPATION]'}</strong>, with a monthly income of approximately <strong>${incomePeso}</strong>;</p>

  <p>2. That <strong>${values.beneficiary_name ?? '[BENEFICIARY]'}</strong> is my <strong>${values.relationship ?? '[RELATIONSHIP]'}</strong>;</p>

  <p>3. That I am willing and capable of providing financial support for the following purpose:</p>
  <div class="property-block"><p>${values.purpose ?? '[PURPOSE]'}</p></div>

  ${supportPeso ? `<p>4. That I commit to provide a monthly financial support of <strong>${supportPeso}</strong> or as needed;</p>` : ''}

  <p>${supportPeso ? '5' : '4'}. That I execute this affidavit to attest to the truth of the foregoing and to support the application of my ${values.relationship ?? '[RELATIONSHIP]'}, ${values.beneficiary_name ?? '[BENEFICIARY]'}.</p>

  <p>IN WITNESS WHEREOF, I have hereunto set my hand this <strong>${formatDateLong(new Date().toISOString().split('T')[0])}</strong> at <strong>${values.notary_city ?? '[CITY]'}</strong>, Philippines.</p>

  <div class="signature-section">
    <div class="sig-block" style="margin-top:48px;">
      <div class="sig-line" style="width:250px;"></div>
      <p><strong>${values.affiant_name ?? 'AFFIANT'}</strong></p>
    </div>
    <div class="notary-block">
      <p><strong>SUBSCRIBED AND SWORN TO</strong> before me this _____ day of __________, 20____, at ${values.notary_city ?? '[CITY]'}.</p>
      <div class="sig-grid">
        <div class="sig-block">
          <div class="sig-line"></div>
          <p>Notary Public</p>
          <p>PTR No.: _____________</p>
          <p>IBP No.: _____________</p>
        </div>
        <div class="sig-block">
          <p>Doc No.: _____</p>
          <p>Page No.: _____</p>
          <p>Book No.: _____</p>
          <p>Series of 20____.</p>
        </div>
      </div>
    </div>
  </div>
</div>`
}

export function buildAffidavitOfCohabitationHtml(values: FormValues): string {
  return `
<div class="doc-container">
  <div class="doc-title">JOINT AFFIDAVIT OF COHABITATION</div>
  <div class="doc-subtitle">Salaysay ng Pagsasama</div>

  <p>REPUBLIC OF THE PHILIPPINES)</p>
  <p>${values.notary_city ?? '[CITY]'}) S.S.</p>

  <p style="margin-top:16px;">We, <strong>${values.partner1_name ?? '[PARTNER 1]'}</strong>, of legal age, with address at <strong>${values.partner1_address ?? '[ADDRESS]'}</strong>, identified by <strong>${values.partner1_id ?? '[ID]'}</strong>; and <strong>${values.partner2_name ?? '[PARTNER 2]'}</strong>, of legal age, with address at <strong>${values.partner2_address ?? '[ADDRESS]'}</strong>, identified by <strong>${values.partner2_id ?? '[ID]'}</strong>, after being duly sworn to in accordance with law, jointly depose and say:</p>

  <p>1. That we are both of legal age, Filipinos, and not related to each other within the prohibited degrees of consanguinity or affinity under Philippine law;</p>

  <p>2. That we have been living together as husband and wife in a common-law relationship since <strong>${formatDateLong(values.cohabitation_since)}</strong>, at <strong>${values.common_address ?? '[COMMON ADDRESS]'}</strong>;</p>

  <p>3. That neither of us is married to any other person, and there is no legal impediment for us to marry each other;</p>

  <p>4. That we execute this Joint Affidavit of Cohabitation to attest to the truth of all the foregoing and to serve whatever legal purpose this may serve.</p>

  <p>IN WITNESS WHEREOF, we have hereunto set our hands this <strong>${formatDateLong(new Date().toISOString().split('T')[0])}</strong> at <strong>${values.notary_city ?? '[CITY]'}</strong>, Philippines.</p>

  <div class="signature-section">
    <div class="sig-grid">
      <div class="sig-block">
        <div class="sig-line"></div>
        <p><strong>${values.partner1_name ?? 'PARTNER 1'}</strong></p>
      </div>
      <div class="sig-block">
        <div class="sig-line"></div>
        <p><strong>${values.partner2_name ?? 'PARTNER 2'}</strong></p>
      </div>
    </div>
    <div class="notary-block">
      <p><strong>SUBSCRIBED AND SWORN TO</strong> before me this _____ day of __________, 20____, at ${values.notary_city ?? '[CITY]'}.</p>
      <div class="sig-grid">
        <div class="sig-block">
          <div class="sig-line"></div>
          <p>Notary Public</p>
          <p>PTR No.: _____________</p>
        </div>
        <div class="sig-block">
          <p>Doc No.: _____</p>
          <p>Page No.: _____</p>
          <p>Book No.: _____</p>
          <p>Series of 20____.</p>
        </div>
      </div>
    </div>
  </div>
</div>`
}

export function buildWaiverOfRightsHtml(values: FormValues): string {
  return `
<div class="doc-container">
  <div class="doc-title">WAIVER OF RIGHTS</div>
  <div class="doc-subtitle">Pagtalikod sa Karapatan</div>

  <p>REPUBLIC OF THE PHILIPPINES)</p>
  <p>${values.notary_city ?? '[CITY]'}) S.S.</p>

  <p style="margin-top:16px;">KNOW ALL MEN BY THESE PRESENTS:</p>

  <p>I, <strong>${values.waiver_name ?? '[NAME]'}</strong>, of legal age, Filipino, with address at <strong>${values.waiver_address ?? '[ADDRESS]'}</strong>, identified by <strong>${values.waiver_id ?? '[ID]'}</strong> (hereinafter "WAIVING PARTY"), hereby freely and voluntarily execute this <strong>WAIVER OF RIGHTS</strong> in favor of <strong>${values.beneficiary_name ?? '[BENEFICIARY]'}</strong>.</p>

  <div class="section-title">1. RIGHTS WAIVED</div>
  <p>The WAIVING PARTY hereby waives, relinquishes, and quitclaims all rights, interests, and claims over the following:</p>
  <div class="property-block"><p>${values.subject_description ?? '[DESCRIPTION OF SUBJECT MATTER]'}</p></div>
  <p><em>Nature of rights waived: <strong>${values.waiver_type ?? '[TYPE]'}</strong></em></p>

  <div class="section-title">2. CONSIDERATION</div>
  <p>${values.consideration ?? '[CONSIDERATION]'}</p>

  <div class="section-title">3. LEGAL BASIS</div>
  <p>This waiver is executed pursuant to Article 6 of the Civil Code of the Philippines (Republic Act No. 386), which provides that rights may be waived unless the waiver is contrary to law, public order, public policy, morals, or good customs, or prejudicial to a third person with a right recognized by law.</p>

  <div class="section-title">4. VOLUNTARINESS</div>
  <p>The WAIVING PARTY declares that this waiver is made freely, voluntarily, and with full understanding of its legal consequences, without any threat, intimidation, or undue influence.</p>

  <p>IN WITNESS WHEREOF, I have hereunto set my hand this <strong>${formatDateLong(new Date().toISOString().split('T')[0])}</strong> at <strong>${values.notary_city ?? '[CITY]'}</strong>, Philippines.</p>

  <div class="signature-section">
    <div class="sig-block" style="margin-top:48px;">
      <div class="sig-line" style="width:250px;"></div>
      <p><strong>${values.waiver_name ?? 'WAIVING PARTY'}</strong></p>
    </div>
    <div class="notary-block">
      <p><strong>SUBSCRIBED AND SWORN TO</strong> before me this _____ day of __________, 20____, at ${values.notary_city ?? '[CITY]'}.</p>
      <div class="sig-grid">
        <div class="sig-block"><div class="sig-line"></div><p>Notary Public</p></div>
        <div class="sig-block"><p>Doc No.: _____</p><p>Page No.: _____</p><p>Book No.: _____</p></div>
      </div>
    </div>
  </div>
</div>`
}

export function buildAffidavitOfUndertakingHtml(values: FormValues): string {
  return `
<div class="doc-container">
  <div class="doc-title">AFFIDAVIT OF UNDERTAKING</div>
  <div class="doc-subtitle">Salaysay ng Pangako</div>

  <p>REPUBLIC OF THE PHILIPPINES)</p>
  <p>${values.notary_city ?? '[CITY]'}) S.S.</p>

  <p style="margin-top:16px;">I, <strong>${values.affiant_name ?? '[NAME]'}</strong>, of legal age, Filipino, with address at <strong>${values.affiant_address ?? '[ADDRESS]'}</strong>, identified by <strong>${values.affiant_id ?? '[ID]'}</strong>, after being duly sworn to in accordance with law, depose and say:</p>

  <p>1. That I am executing this Affidavit of Undertaking in connection with: <strong>${values.undertaking_purpose ?? '[PURPOSE]'}</strong>;</p>

  <p>2. That I hereby freely and voluntarily <strong>UNDERTAKE</strong> and commit to perform the following obligations:</p>
  <div class="property-block"><p>${values.obligations ?? '[OBLIGATIONS]'}</p></div>

  ${values.deadline ? `<p>3. That I shall comply with the foregoing obligations on or before <strong>${formatDateLong(values.deadline)}</strong>;</p>` : ''}

  <p>${values.deadline ? '4' : '3'}. That I understand that failure to comply with this undertaking may result in administrative, civil, or criminal liability as provided by law;</p>

  <p>${values.deadline ? '5' : '4'}. That I execute this affidavit to attest to the truth of the foregoing and to give full effect to my undertaking.</p>

  <p>IN WITNESS WHEREOF, I have hereunto set my hand this <strong>${formatDateLong(new Date().toISOString().split('T')[0])}</strong> at <strong>${values.notary_city ?? '[CITY]'}</strong>, Philippines.</p>

  <div class="signature-section">
    <div class="sig-block" style="margin-top:48px;">
      <div class="sig-line" style="width:250px;"></div>
      <p><strong>${values.affiant_name ?? 'AFFIANT'}</strong></p>
    </div>
    <div class="notary-block">
      <p><strong>SUBSCRIBED AND SWORN TO</strong> before me this _____ day of __________, 20____, at ${values.notary_city ?? '[CITY]'}.</p>
      <div class="sig-grid">
        <div class="sig-block"><div class="sig-line"></div><p>Notary Public</p></div>
        <div class="sig-block"><p>Doc No.: _____</p><p>Page No.: _____</p><p>Book No.: _____</p></div>
      </div>
    </div>
  </div>
</div>`
}

export function buildLoanAgreementHtml(values: FormValues): string {
  const principalWords = formatPesoWords(values.loan_amount)
  const principalPeso  = formatPeso(values.loan_amount)

  return `
<div class="doc-container">
  <div class="doc-title">LOAN AGREEMENT</div>
  <div class="doc-subtitle">Kasunduan sa Utang</div>

  <p>This <strong>Loan Agreement</strong> is entered into on <strong>${formatDateLong(values.loan_date)}</strong>, by and between:</p>

  <div class="party-block">
    <p><strong>LENDER:</strong> <strong>${values.lender_name ?? '[LENDER]'}</strong>, with address at <strong>${values.lender_address ?? '[ADDRESS]'}</strong>; and</p>
    <p><strong>BORROWER:</strong> <strong>${values.borrower_name ?? '[BORROWER]'}</strong>, with address at <strong>${values.borrower_address ?? '[ADDRESS]'}</strong>.</p>
  </div>

  <div class="section-title">1. PRINCIPAL AMOUNT</div>
  <p>The LENDER agrees to lend and the BORROWER agrees to borrow the sum of <strong>${principalWords}</strong> (${principalPeso}) (the "Loan").</p>

  <div class="section-title">2. INTEREST</div>
  <p>The Loan shall bear interest at the rate of <strong>${values.interest_rate ?? '[RATE]'}% per month</strong> on the outstanding principal balance, computed from the date of loan until fully paid.</p>

  <div class="section-title">3. TERM AND PAYMENT</div>
  <p>The Loan shall be for a term of <strong>${values.loan_term ?? '[TERM]'}</strong>, payable on a <strong>${values.payment_schedule ?? '[SCHEDULE]'}</strong> basis. The full amount including accrued interest shall be due and payable on or before <strong>${formatDateLong(values.due_date)}</strong>.</p>

  ${values.collateral ? `<div class="section-title">4. COLLATERAL / SECURITY</div><p>As security for the faithful performance of this Agreement, the BORROWER pledges the following: <strong>${values.collateral}</strong>. The LENDER shall have the right to foreclose or enforce such security upon default.</p>` : ''}

  <div class="section-title">${values.collateral ? '5' : '4'}. DEFAULT</div>
  <p>In the event the BORROWER fails to pay any installment when due, the entire outstanding balance shall immediately become due and payable. The BORROWER shall also pay collection costs, attorney's fees, and other expenses incurred by the LENDER.</p>

  <div class="section-title">${values.collateral ? '6' : '5'}. GOVERNING LAW</div>
  <p>This Agreement is governed by the Civil Code of the Philippines (RA 386), Articles 1933–1961 on Mutuum, and Act No. 2655 (Usury Law) as amended.</p>

  <div class="signature-section">
    <p>IN WITNESS WHEREOF, the parties have signed this Agreement on the date first written above.</p>
    <div class="sig-grid">
      <div class="sig-block">
        <div class="sig-line"></div>
        <p><strong>${values.lender_name ?? 'LENDER'}</strong></p>
        <p>LENDER</p>
      </div>
      <div class="sig-block">
        <div class="sig-line"></div>
        <p><strong>${values.borrower_name ?? 'BORROWER'}</strong></p>
        <p>BORROWER</p>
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

export function buildMemorandumOfAgreementHtml(values: FormValues): string {
  return `
<div class="doc-container">
  <div class="doc-title">MEMORANDUM OF AGREEMENT</div>
  <div class="doc-subtitle">Memorandum ng Kasunduan</div>

  <p>This <strong>Memorandum of Agreement</strong> (the "MOA") is entered into on <strong>${formatDateLong(values.effective_date)}</strong>, by and between:</p>

  <div class="party-block">
    <p><strong>PARTY 1:</strong> <strong>${values.party1_name ?? '[PARTY 1]'}</strong>, with address at <strong>${values.party1_address ?? '[ADDRESS]'}</strong>, represented by <strong>${values.party1_rep ?? '[REPRESENTATIVE]'}</strong>; and</p>
    <p><strong>PARTY 2:</strong> <strong>${values.party2_name ?? '[PARTY 2]'}</strong>, with address at <strong>${values.party2_address ?? '[ADDRESS]'}</strong>, represented by <strong>${values.party2_rep ?? '[REPRESENTATIVE]'}</strong>.</p>
  </div>

  <div class="section-title">1. PURPOSE AND BACKGROUND</div>
  <p>${values.purpose ?? '[PURPOSE]'}</p>

  <div class="section-title">2. OBLIGATIONS OF PARTY 1</div>
  <p>${values.party1_obligations ?? '[PARTY 1 OBLIGATIONS]'}</p>

  <div class="section-title">3. OBLIGATIONS OF PARTY 2</div>
  <p>${values.party2_obligations ?? '[PARTY 2 OBLIGATIONS]'}</p>

  <div class="section-title">4. TERM</div>
  <p>This MOA shall be effective on <strong>${formatDateLong(values.effective_date)}</strong>${values.expiry_date ? ` and shall expire on <strong>${formatDateLong(values.expiry_date)}</strong>` : ', and shall remain effective until terminated by either party upon thirty (30) days written notice'}.</p>

  <div class="section-title">5. CONFIDENTIALITY</div>
  <p>The parties agree to keep confidential all proprietary or sensitive information shared in connection with this MOA, both during and after its term.</p>

  <div class="section-title">6. AMENDMENTS</div>
  <p>This MOA may only be amended by a written instrument signed by authorized representatives of both parties.</p>

  <div class="section-title">7. GOVERNING LAW</div>
  <p>This MOA is governed by the laws of the Republic of the Philippines. Any dispute shall be resolved through amicable settlement, and failing that, through appropriate legal proceedings.</p>

  <div class="signature-section">
    <p>IN WITNESS WHEREOF, the authorized representatives of the parties have signed this MOA on the date first written above.</p>
    <div class="sig-grid">
      <div class="sig-block">
        <div class="sig-line"></div>
        <p><strong>${values.party1_rep ?? 'PARTY 1 REPRESENTATIVE'}</strong></p>
        <p>${values.party1_name ?? 'PARTY 1'}</p>
      </div>
      <div class="sig-block">
        <div class="sig-line"></div>
        <p><strong>${values.party2_rep ?? 'PARTY 2 REPRESENTATIVE'}</strong></p>
        <p>${values.party2_name ?? 'PARTY 2'}</p>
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

export function buildIndependentContractorHtml(values: FormValues): string {
  const feePeso = formatPeso(values.project_fee)

  return `
<div class="doc-container">
  <div class="doc-title">INDEPENDENT CONTRACTOR AGREEMENT</div>
  <div class="doc-subtitle">Kasunduan ng Independyenteng Kontratista</div>

  <p>This <strong>Independent Contractor Agreement</strong> is entered into on <strong>${formatDateLong(values.start_date)}</strong>, by and between:</p>

  <div class="party-block">
    <p><strong>CLIENT:</strong> <strong>${values.client_name ?? '[CLIENT]'}</strong>, with address at <strong>${values.client_address ?? '[ADDRESS]'}</strong> (hereinafter "CLIENT"); and</p>
    <p><strong>CONTRACTOR:</strong> <strong>${values.contractor_name ?? '[CONTRACTOR]'}</strong>, with address at <strong>${values.contractor_address ?? '[ADDRESS]'}</strong> (hereinafter "CONTRACTOR").</p>
  </div>

  <div class="section-title">1. INDEPENDENT CONTRACTOR STATUS</div>
  <p>The CONTRACTOR is engaged as an <strong>independent contractor</strong> and not as an employee of the CLIENT. The CONTRACTOR shall have control over the manner and method of performing the work. No employer-employee relationship exists between the parties.</p>

  <div class="section-title">2. SCOPE OF SERVICES</div>
  <p>${values.services ?? '[SERVICES]'}</p>

  <div class="section-title">3. PROJECT TIMELINE</div>
  <p>The project shall commence on <strong>${formatDateLong(values.start_date)}</strong> and shall be completed by <strong>${formatDateLong(values.end_date)}</strong>.</p>

  <div class="section-title">4. COMPENSATION</div>
  <p>The CLIENT shall pay the CONTRACTOR a total project fee of <strong>${feePeso}</strong>, payable on the following terms: <strong>${values.payment_terms ?? '[PAYMENT TERMS]'}</strong>.</p>

  <div class="section-title">5. INTELLECTUAL PROPERTY</div>
  <p>${values.ip_ownership === 'All IP belongs to Client upon full payment' ? `All work product, deliverables, and intellectual property created under this Agreement shall be the exclusive property of the CLIENT upon full payment of the project fee. The CONTRACTOR hereby assigns all rights thereto to the CLIENT.` : values.ip_ownership === 'Contractor retains IP; Client gets license' ? `The CONTRACTOR retains all intellectual property rights in the work product. The CLIENT is granted a non-exclusive, perpetual license to use the deliverables for internal purposes.` : `Intellectual property rights in the work product shall be owned jointly by the CLIENT and CONTRACTOR in equal shares.`}</p>

  <div class="section-title">6. TAXES</div>
  <p>The CONTRACTOR shall be solely responsible for all taxes (including income tax and business tax) arising from payments under this Agreement. The CLIENT shall withhold creditable withholding tax (CWT) as required by BIR regulations.</p>

  ${values.special_terms ? `<div class="section-title">7. SPECIAL TERMS</div><p>${values.special_terms}</p>` : ''}

  <div class="section-title">${values.special_terms ? '8' : '7'}. GOVERNING LAW</div>
  <p>This Agreement is governed by Republic Act No. 386 (Civil Code of the Philippines) and DOLE Department Order No. 174, Series of 2017.</p>

  <div class="signature-section">
    <div class="sig-grid">
      <div class="sig-block">
        <div class="sig-line"></div>
        <p><strong>${values.client_name ?? 'CLIENT'}</strong></p>
        <p>CLIENT</p>
      </div>
      <div class="sig-block">
        <div class="sig-line"></div>
        <p><strong>${values.contractor_name ?? 'CONTRACTOR'}</strong></p>
        <p>CONTRACTOR</p>
      </div>
    </div>
  </div>
</div>`
}

export function buildJointVentureHtml(values: FormValues): string {
  return `
<div class="doc-container">
  <div class="doc-title">JOINT VENTURE AGREEMENT</div>
  <div class="doc-subtitle">Kasunduan sa Pinagsamang Negosyo</div>

  <p>This <strong>Joint Venture Agreement</strong> is entered into on <strong>${formatDateLong(values.effective_date)}</strong>, by and between:</p>

  <div class="party-block">
    <p><strong>PARTY 1:</strong> <strong>${values.party1_name ?? '[PARTY 1]'}</strong>, with address at <strong>${values.party1_address ?? '[ADDRESS]'}</strong>; and</p>
    <p><strong>PARTY 2:</strong> <strong>${values.party2_name ?? '[PARTY 2]'}</strong>, with address at <strong>${values.party2_address ?? '[ADDRESS]'}</strong>.</p>
  </div>

  <div class="section-title">1. NAME AND PURPOSE</div>
  <p>The parties agree to form a joint venture to be known as <strong>"${values.jv_name ?? '[JV NAME]'}"</strong> for the following purpose:</p>
  <div class="property-block"><p>${values.business_purpose ?? '[PURPOSE]'}</p></div>

  <div class="section-title">2. CONTRIBUTIONS</div>
  <table class="id-table">
    <tr><th>Party</th><th>Contribution</th><th>Profit/Loss Share</th></tr>
    <tr><td>${values.party1_name ?? 'Party 1'}</td><td>${values.party1_contribution ?? '[CONTRIBUTION]'}</td><td>${values.party1_share ?? '50'}%</td></tr>
    <tr><td>${values.party2_name ?? 'Party 2'}</td><td>${values.party2_contribution ?? '[CONTRIBUTION]'}</td><td>${values.party2_share ?? '50'}%</td></tr>
  </table>

  <div class="section-title">3. TERM</div>
  <p>This Joint Venture shall continue for <strong>${values.duration ?? '[DURATION]'}</strong> from the effective date, unless earlier terminated by mutual written agreement or upon completion of the venture's purpose.</p>

  <div class="section-title">4. MANAGEMENT</div>
  <p>Day-to-day management decisions shall be made jointly by both parties. Major financial decisions (exceeding the equivalent of 5% of total venture capital) shall require unanimous written consent.</p>

  <div class="section-title">5. PROFIT AND LOSS DISTRIBUTION</div>
  <p>Net profits and losses shall be distributed in proportion to each party's share as stated in Section 2, after payment of all venture expenses and obligations.</p>

  <div class="section-title">6. GOVERNING LAW</div>
  <p>This Agreement is governed by the Civil Code of the Philippines (Arts. 1767–1867) and the Revised Corporation Code (RA 11232).</p>

  <div class="signature-section">
    <div class="sig-grid">
      <div class="sig-block">
        <div class="sig-line"></div>
        <p><strong>${values.party1_name ?? 'PARTY 1'}</strong></p>
      </div>
      <div class="sig-block">
        <div class="sig-line"></div>
        <p><strong>${values.party2_name ?? 'PARTY 2'}</strong></p>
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

export function buildResignationLetterHtml(values: FormValues): string {
  return `
<div class="doc-container">
  <div class="sender-block">
    <p><strong>${values.employee_name ?? '[EMPLOYEE NAME]'}</strong></p>
    <p>${values.position ?? '[POSITION]'}</p>
    <p>${formatDateLong(values.letter_date)}</p>
  </div>

  <div class="recipient-block">
    <p><strong>${values.supervisor_name ?? '[SUPERVISOR NAME]'}</strong></p>
    <p>${values.employer_name ?? '[COMPANY NAME]'}</p>
  </div>

  <p>Dear ${values.supervisor_name ?? 'Sir/Madam'},</p>

  <p>I, <strong>${values.employee_name ?? '[NAME]'}</strong>, currently holding the position of <strong>${values.position ?? '[POSITION]'}</strong> at <strong>${values.employer_name ?? '[COMPANY]'}</strong>, hereby tender my formal resignation from my position, effective <strong>${formatDateLong(values.last_day)}</strong>.</p>

  ${values.reason && values.reason !== 'Prefer not to state' ? `<p>My reason for resignation is: <strong>${values.reason}</strong>.</p>` : ''}

  ${values.personal_note ? `<p>${values.personal_note}</p>` : ''}

  <p>In compliance with Article 300 of the Labor Code of the Philippines (PD 442), I am providing the required thirty (30) days advance notice. I commit to fulfilling all my responsibilities and assisting in the smooth transition of my duties until my last working day.</p>

  <p>I would like to express my sincere gratitude for the opportunities for professional growth and development that ${values.employer_name ?? 'the company'} has provided me during my tenure.</p>

  <p>Respectfully yours,</p>

  <div class="signature-section">
    <div class="sig-block" style="margin-top:48px;text-align:left;">
      <div class="sig-line" style="width:250px;"></div>
      <p><strong>${values.employee_name ?? 'EMPLOYEE'}</strong></p>
      <p>${values.position ?? '[POSITION]'}</p>
    </div>
  </div>
</div>`
}

export function buildJobOfferLetterHtml(values: FormValues): string {
  const salaryPeso = formatPeso(values.monthly_salary)

  return `
<div class="doc-container">
  <div class="sender-block">
    <p><strong>${values.employer_name ?? '[COMPANY NAME]'}</strong></p>
    <p>${values.employer_address ?? '[ADDRESS]'}</p>
    <p>${formatDateLong(new Date().toISOString().split('T')[0])}</p>
  </div>

  <div class="recipient-block">
    <p><strong>${values.candidate_name ?? '[CANDIDATE NAME]'}</strong></p>
    <p>${values.candidate_address ?? '[ADDRESS]'}</p>
  </div>

  <p>Dear <strong>${values.candidate_name ?? 'Applicant'}</strong>,</p>

  <div class="doc-title" style="font-size:14px;margin:16px 0 12px;">JOB OFFER LETTER</div>

  <p>We are pleased to offer you the position of <strong>${values.position ?? '[POSITION]'}</strong>${values.department ? ` in the <strong>${values.department}</strong> department` : ''} at <strong>${values.employer_name ?? '[COMPANY]'}</strong>, subject to the following terms and conditions:</p>

  <table class="id-table" style="margin:16px 0;">
    <tr><th>Item</th><th>Details</th></tr>
    <tr><td>Position</td><td><strong>${values.position ?? '[POSITION]'}</strong></td></tr>
    ${values.department ? `<tr><td>Department</td><td>${values.department}</td></tr>` : ''}
    <tr><td>Employment Type</td><td>${values.employment_type ?? '[TYPE]'}</td></tr>
    <tr><td>Monthly Basic Salary</td><td><strong>${salaryPeso}</strong></td></tr>
    <tr><td>Start Date</td><td>${formatDateLong(values.start_date)}</td></tr>
    <tr><td>Offer Valid Until</td><td>${formatDateLong(values.acceptance_deadline)}</td></tr>
  </table>

  ${values.benefits ? `<p><strong>Benefits:</strong> ${values.benefits}</p>` : ''}
  ${values.special_conditions ? `<p><strong>Conditions:</strong> ${values.special_conditions}</p>` : ''}

  <p>By law, the following mandatory benefits are included: SSS, PhilHealth, Pag-IBIG contributions (both employee and employer shares), 13th month pay, and service incentive leave as provided under the Labor Code of the Philippines (PD 442).</p>

  <p>This offer is contingent upon satisfactory completion of all pre-employment requirements. Please confirm your acceptance by signing below and returning one copy to us on or before <strong>${formatDateLong(values.acceptance_deadline)}</strong>.</p>

  <p>We look forward to having you as part of the team.</p>

  <div class="signature-section">
    <p>Sincerely,</p>
    <div class="sig-block" style="margin-top:48px;text-align:left;">
      <div class="sig-line" style="width:250px;"></div>
      <p>Authorized Representative</p>
      <p>${values.employer_name ?? '[COMPANY]'}</p>
    </div>
    <div style="margin-top:32px;border-top:1px dashed #ccc;padding-top:20px;">
      <p><strong>ACCEPTANCE:</strong> I hereby accept the offer of employment described above.</p>
      <div class="sig-block" style="margin-top:32px;text-align:left;">
        <div class="sig-line" style="width:250px;"></div>
        <p><strong>${values.candidate_name ?? 'CANDIDATE'}</strong></p>
        <p>Date: _______________________</p>
      </div>
    </div>
  </div>
</div>`
}

export function buildNonCompeteHtml(values: FormValues): string {
  return `
<div class="doc-container">
  <div class="doc-title">NON-COMPETE AGREEMENT</div>
  <div class="doc-subtitle">Kasunduan sa Hindi Pakikipagkumpitensya</div>

  <p>This <strong>Non-Compete Agreement</strong> is entered into on <strong>${formatDateLong(values.effective_date)}</strong>, by and between:</p>

  <div class="party-block">
    <p><strong>EMPLOYER:</strong> <strong>${values.employer_name ?? '[EMPLOYER]'}</strong>, with address at <strong>${values.employer_address ?? '[ADDRESS]'}</strong>; and</p>
    <p><strong>EMPLOYEE/CONTRACTOR:</strong> <strong>${values.employee_name ?? '[EMPLOYEE]'}</strong>, holding the position of <strong>${values.position ?? '[POSITION]'}</strong>.</p>
  </div>

  <div class="section-title">1. NON-COMPETE OBLIGATION</div>
  <p>During employment and for a period of <strong>${values.restricted_period ?? '[PERIOD]'}</strong> after the termination of employment (for any reason), the EMPLOYEE/CONTRACTOR shall not, directly or indirectly:</p>
  <div class="property-block"><p>${values.restricted_activities ?? '[RESTRICTED ACTIVITIES]'}</p></div>

  <div class="section-title">2. GEOGRAPHIC SCOPE</div>
  <p>This restriction applies within: <strong>${values.restricted_area ?? '[AREA]'}</strong>.</p>

  <div class="section-title">3. CONSIDERATION</div>
  <p>In consideration for signing this Agreement, the EMPLOYER provides: <strong>${values.consideration ?? '[CONSIDERATION]'}</strong>.</p>

  <div class="section-title">4. REASONABLENESS</div>
  <p>The parties agree that the restrictions herein are reasonable and necessary to protect the legitimate business interests of the EMPLOYER, including trade secrets, client relationships, and confidential information.</p>

  <div class="section-title">5. GOVERNING LAW</div>
  <p>This Agreement is governed by the Labor Code of the Philippines (PD 442), the Civil Code (Art. 1306 — freedom to contract), and Republic Act No. 8293 (IP Code). Courts may modify unreasonable restrictions to make them enforceable.</p>

  <div class="signature-section">
    <div class="sig-grid">
      <div class="sig-block">
        <div class="sig-line"></div>
        <p><strong>${values.employer_name ?? 'EMPLOYER'}</strong></p>
        <p>EMPLOYER</p>
      </div>
      <div class="sig-block">
        <div class="sig-line"></div>
        <p><strong>${values.employee_name ?? 'EMPLOYEE'}</strong></p>
        <p>EMPLOYEE / CONTRACTOR</p>
      </div>
    </div>
  </div>
</div>`
}

export function buildDeedOfDonationHtml(values: FormValues): string {
  const valuePeso = formatPeso(values.property_value)
  const valueWords = formatPesoWords(values.property_value)

  return `
<div class="doc-container">
  <div class="doc-title">DEED OF DONATION</div>
  <div class="doc-subtitle">Kasulatan ng Donasyon</div>

  <p>KNOW ALL MEN BY THESE PRESENTS:</p>

  <p>This <strong>Deed of Donation</strong> is executed this <strong>${formatDateLong(values.effective_date)}</strong>, at <strong>${values.notary_city ?? '[CITY]'}</strong>, Philippines, by and between:</p>

  <div class="party-block">
    <p><strong>DONOR:</strong> <strong>${values.donor_name ?? '[DONOR]'}</strong>, of legal age, Filipino, with address at <strong>${values.donor_address ?? '[ADDRESS]'}</strong>, identified by <strong>${values.donor_id ?? '[ID]'}</strong>; and</p>
    <p><strong>DONEE:</strong> <strong>${values.donee_name ?? '[DONEE]'}</strong>, of legal age, with address at <strong>${values.donee_address ?? '[ADDRESS]'}</strong>, who is the DONOR'S <strong>${values.relationship ?? '[RELATIONSHIP]'}</strong>.</p>
  </div>

  <div class="section-title">1. DONATION</div>
  <p>The DONOR hereby gives, transfers, and conveys by way of donation unto the DONEE, the following:</p>
  <div class="property-block"><p>${values.property_desc ?? '[PROPERTY DESCRIPTION]'}</p></div>
  <p><em>Type of property: ${values.donation_type ?? '[TYPE]'}</em><br/>
  <em>Estimated value: <strong>${valueWords}</strong> (${valuePeso})</em></p>

  <div class="section-title">2. ACCEPTANCE</div>
  <p>The DONEE hereby accepts and acknowledges receipt of this donation and expresses gratitude for the generosity of the DONOR.</p>

  <div class="section-title">3. DONOR'S TAX</div>
  <p>The DONOR acknowledges that this donation is subject to <strong>Donor's Tax at the rate of six percent (6%)</strong> of the net gift value, pursuant to Section 98 of the National Internal Revenue Code as amended by the TRAIN Law (RA 10963). The DONOR shall be responsible for filing and paying the applicable donor's tax with the Bureau of Internal Revenue within thirty (30) days from the date of the donation.</p>

  <div class="section-title">4. GOVERNING LAW</div>
  <p>This Deed is governed by Republic Act No. 386 (Civil Code of the Philippines), Articles 725–773 (Donations).</p>

  <div class="signature-section">
    <p>IN WITNESS WHEREOF, the parties have signed this Deed at <strong>${values.notary_city ?? '[CITY]'}</strong>, Philippines, on the date first written above.</p>
    <div class="sig-grid">
      <div class="sig-block">
        <div class="sig-line"></div>
        <p><strong>${values.donor_name ?? 'DONOR'}</strong></p>
        <p>DONOR</p>
      </div>
      <div class="sig-block">
        <div class="sig-line"></div>
        <p><strong>${values.donee_name ?? 'DONEE'}</strong></p>
        <p>DONEE</p>
      </div>
    </div>
    <div class="notary-block">
      <p><strong>SUBSCRIBED AND SWORN TO</strong> before me this _____ day of __________, 20____, at ${values.notary_city ?? '[CITY]'}.</p>
      <div class="sig-grid">
        <div class="sig-block"><div class="sig-line"></div><p>Notary Public</p></div>
        <div class="sig-block"><p>Doc No.: _____</p><p>Page No.: _____</p><p>Book No.: _____</p></div>
      </div>
    </div>
  </div>
</div>`
}

export function buildLeaseWithOptionHtml(values: FormValues): string {
  const rentPeso     = formatPeso(values.monthly_rent)
  const purchasePeso = formatPesoWords(values.purchase_price)
  const optionPeso   = formatPeso(values.option_fee)

  return `
<div class="doc-container">
  <div class="doc-title">LEASE WITH OPTION TO PURCHASE</div>
  <div class="doc-subtitle">Upa na may Opsyon sa Pagbili</div>

  <p>This <strong>Lease with Option to Purchase Agreement</strong> is entered into this <strong>${formatDateLong(values.lease_start)}</strong>, by and between:</p>

  <div class="party-block">
    <p><strong>LESSOR/VENDOR:</strong> <strong>${values.lessor_name ?? '[LESSOR]'}</strong>, with address at <strong>${values.lessor_address ?? '[ADDRESS]'}</strong>; and</p>
    <p><strong>LESSEE/VENDEE:</strong> <strong>${values.lessee_name ?? '[LESSEE]'}</strong>, with address at <strong>${values.lessee_address ?? '[ADDRESS]'}</strong>.</p>
  </div>

  <div class="section-title">1. SUBJECT PROPERTY</div>
  <p><strong>${values.property_address ?? '[PROPERTY ADDRESS]'}</strong></p>
  <div class="property-block"><p>${values.property_desc ?? '[PROPERTY DESCRIPTION]'}</p></div>

  <div class="section-title">2. LEASE TERMS</div>
  <p>Monthly Rental: <strong>${rentPeso}</strong>, payable in advance on the first day of each month.</p>
  <p>Lease commences on <strong>${formatDateLong(values.lease_start)}</strong>.</p>

  <div class="section-title">3. OPTION TO PURCHASE</div>
  <p>The LESSOR hereby grants the LESSEE an exclusive option to purchase the Property at an agreed price of <strong>${purchasePeso}</strong>, exercisable at any time on or before <strong>${formatDateLong(values.option_expiry)}</strong>.</p>
  <p>To secure this option, the LESSEE shall pay a non-refundable <strong>Option Fee of ${optionPeso}</strong>. This amount shall be credited to the purchase price if the option is exercised.</p>

  <div class="section-title">4. RENTAL CREDIT</div>
  <p><strong>${values.rent_credit ?? '50'}%</strong> of each monthly rental payment shall be credited toward the purchase price if the option to purchase is exercised.</p>

  <div class="section-title">5. EXPIRATION OF OPTION</div>
  <p>If the LESSEE does not exercise the option on or before the expiry date, the option shall expire and be of no further force or effect. The Option Fee and any rental credits shall be forfeited.</p>

  <div class="section-title">6. GOVERNING LAW</div>
  <p>This Agreement is governed by Civil Code Articles 1479 (option to buy), 1643–1688 (lease), and Presidential Decree No. 1529 (Property Registration Decree).</p>

  <div class="signature-section">
    <div class="sig-grid">
      <div class="sig-block">
        <div class="sig-line"></div>
        <p><strong>${values.lessor_name ?? 'LESSOR'}</strong></p>
        <p>LESSOR / VENDOR</p>
      </div>
      <div class="sig-block">
        <div class="sig-line"></div>
        <p><strong>${values.lessee_name ?? 'LESSEE'}</strong></p>
        <p>LESSEE / VENDEE</p>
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

export function buildUsufructAgreementHtml(values: FormValues): string {
  return `
<div class="doc-container">
  <div class="doc-title">USUFRUCT AGREEMENT</div>
  <div class="doc-subtitle">Kasunduan sa Usufructo</div>

  <p>KNOW ALL MEN BY THESE PRESENTS:</p>

  <p>This <strong>Usufruct Agreement</strong> is entered into this <strong>${formatDateLong(values.start_date)}</strong>, at <strong>${values.notary_city ?? '[CITY]'}</strong>, Philippines, by and between:</p>

  <div class="party-block">
    <p><strong>NAKED OWNER:</strong> <strong>${values.owner_name ?? '[OWNER]'}</strong>, with address at <strong>${values.owner_address ?? '[ADDRESS]'}</strong>; and</p>
    <p><strong>USUFRUCTUARY:</strong> <strong>${values.usufructuary_name ?? '[USUFRUCTUARY]'}</strong>, with address at <strong>${values.usufructuary_address ?? '[ADDRESS]'}</strong>, who is the OWNER'S <strong>${values.relationship ?? '[RELATIONSHIP]'}</strong>.</p>
  </div>

  <div class="section-title">1. SUBJECT OF USUFRUCT</div>
  <div class="property-block"><p>${values.property_desc ?? '[PROPERTY DESCRIPTION]'}</p></div>

  <div class="section-title">2. GRANT OF USUFRUCT</div>
  <p>The NAKED OWNER hereby grants to the USUFRUCTUARY the right to use and enjoy the above-described property — including the right to collect all natural, industrial, and civil fruits — for a period of <strong>${values.usufruct_term ?? '[TERM]'}</strong>, commencing on <strong>${formatDateLong(values.start_date)}</strong>.</p>

  <div class="section-title">3. CONSIDERATION</div>
  <p>${values.consideration ? values.consideration : 'This usufruct is granted free of charge (gratuitous), as an act of liberality by the NAKED OWNER.'}</p>

  <div class="section-title">4. OBLIGATIONS OF USUFRUCTUARY</div>
  <p>${values.obligations ? values.obligations : 'The USUFRUCTUARY shall: (a) take care of the property with the diligence of a good father of a family; (b) pay real property taxes during the period of usufruct; (c) not make any structural alterations without the written consent of the NAKED OWNER; (d) return the property in the same condition upon termination of usufruct.'}</p>

  <div class="section-title">5. TERMINATION</div>
  <p>This usufruct shall terminate upon: (a) expiration of the term; (b) death of the usufructuary (if personal usufruct); (c) merger of ownership and usufruct in one person; (d) rescission pursuant to Article 612 of the Civil Code.</p>

  <div class="section-title">6. GOVERNING LAW</div>
  <p>This Agreement is governed by Republic Act No. 386 (Civil Code of the Philippines), Articles 562–612 (Usufruct).</p>

  <div class="signature-section">
    <p>IN WITNESS WHEREOF, the parties have signed at <strong>${values.notary_city ?? '[CITY]'}</strong>, on the date first written above.</p>
    <div class="sig-grid">
      <div class="sig-block">
        <div class="sig-line"></div>
        <p><strong>${values.owner_name ?? 'NAKED OWNER'}</strong></p>
        <p>NAKED OWNER</p>
      </div>
      <div class="sig-block">
        <div class="sig-line"></div>
        <p><strong>${values.usufructuary_name ?? 'USUFRUCTUARY'}</strong></p>
        <p>USUFRUCTUARY</p>
      </div>
    </div>
    <div class="notary-block">
      <p><strong>SUBSCRIBED AND SWORN TO</strong> before me this _____ day of __________, 20____, at ${values.notary_city ?? '[CITY]'}.</p>
      <div class="sig-grid">
        <div class="sig-block"><div class="sig-line"></div><p>Notary Public</p></div>
        <div class="sig-block"><p>Doc No.: _____</p><p>Page No.: _____</p><p>Book No.: _____</p></div>
      </div>
    </div>
  </div>
</div>`
}

// 서식 ID → 빌더 함수 매핑
export const HTML_BUILDERS: Record<string, (values: FormValues) => string> = {
  'lease':                   buildLeaseHtml,
  'employment':              buildEmploymentHtml,
  'spa':                     buildSpaHtml,
  'demand':                  buildDemandHtml,
  'deed-of-sale':            buildDeedOfSaleHtml,
  'affidavit-of-loss':       buildAffidavitOfLossHtml,
  'promissory-note':         buildPromissoryNoteHtml,
  'nda':                     buildNdaHtml,
  'secretary-certificate':   buildSecretaryCertificateHtml,
  'service-agreement':       buildServiceAgreementHtml,
  'board-resolution':        buildBoardResolutionHtml,
  'commercial-lease':        buildCommercialLeaseHtml,
  'partnership-agreement':   buildPartnershipAgreementHtml,
  'contract-to-sell':        buildContractToSellHtml,
  'barangay-complaint':      buildBarangayComplaintHtml,
  // 신규 15종
  'authorization-letter':    buildAuthorizationLetterHtml,
  'affidavit-of-support':    buildAffidavitOfSupportHtml,
  'affidavit-of-cohabitation': buildAffidavitOfCohabitationHtml,
  'waiver-of-rights':        buildWaiverOfRightsHtml,
  'affidavit-of-undertaking': buildAffidavitOfUndertakingHtml,
  'loan-agreement':          buildLoanAgreementHtml,
  'memorandum-of-agreement': buildMemorandumOfAgreementHtml,
  'independent-contractor':  buildIndependentContractorHtml,
  'joint-venture':           buildJointVentureHtml,
  'resignation-letter':      buildResignationLetterHtml,
  'job-offer-letter':        buildJobOfferLetterHtml,
  'non-compete':             buildNonCompeteHtml,
  'deed-of-donation':        buildDeedOfDonationHtml,
  'lease-with-option':       buildLeaseWithOptionHtml,
  'usufruct-agreement':      buildUsufructAgreementHtml,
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
