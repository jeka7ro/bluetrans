/**
 * ANAF RO e-Factura (CIUS-RO UBL 2.1) XML generator & RO e-Transport (UIT) helper.
 * Produces valid UBL 2.1 Invoice XML ready for SPV / ANAF upload or ERP export.
 */

export interface EFacturaInput {
  invoiceNo: string;
  issueDateIso?: string;
  dueDateIso?: string;
  supplierName?: string;
  supplierVat?: string;
  supplierCity?: string;
  supplierAddress?: string;
  supplierRegCom?: string;
  customerName: string;
  customerVat?: string;
  customerCountry?: string;
  tripRef: string;
  route: string;
  trailerId: string;
  uitCode?: string;
  revenueEur: number;
  groupageBonusEur?: number;
}

function escapeXml(raw: string): string {
  return String(raw || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function formatRoIsoDate(date: Date): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Europe/Bucharest',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(date);
}

export function buildRoEFacturaUblXml(input: EFacturaInput): string {
  const nowDate = (input.issueDateIso || formatRoIsoDate(new Date())).slice(0, 10);
  const baseDateMs = input.issueDateIso
    ? Date.parse(`${nowDate}T12:00:00Z`)
    : Date.now();
  const defaultDueDate = formatRoIsoDate(
    new Date((Number.isFinite(baseDateMs) ? baseDateMs : Date.now()) + 30 * 24 * 60 * 60 * 1000)
  );
  const dueDate = (input.dueDateIso || defaultDueDate).slice(0, 10);

  const supplierName = input.supplierName?.trim() || 'BLUE TRANS SPEDITION SRL';
  const supplierVat = input.supplierVat?.trim() || 'RO31894510';
  const supplierCity = input.supplierCity?.trim() || 'ORADEA';
  const supplierAddress = input.supplierAddress?.trim() || 'Calea Borsului Nr. 45';
  const supplierRegCom = input.supplierRegCom?.trim() || '';

  const customerVat = (input.customerVat || '').trim().toUpperCase();
  const rawCountry = (input.customerCountry || '').trim().toUpperCase();
  const isDomesticRo = rawCountry === 'RO' || customerVat.startsWith('RO');
  const vatPrefix = /^[A-Z]{2}/.test(customerVat) ? customerVat.slice(0, 2) : '';
  const customerCountryCode = isDomesticRo
    ? 'RO'
    : (/^[A-Z]{2}$/.test(rawCountry) ? rawCountry : '') || vatPrefix || 'DE';

  const baseAmount = +Number(input.revenueEur || 0).toFixed(2);
  const bonusAmount = +Number(input.groupageBonusEur || 0).toFixed(2);
  const hasBonusLine = Number.isFinite(bonusAmount) && bonusAmount > 0;
  const subtotal = +(baseAmount + (hasBonusLine ? bonusAmount : 0)).toFixed(2);
  const vatRate = isDomesticRo ? 19 : 0;
  const vatAmount = isDomesticRo ? +(subtotal * 0.19).toFixed(2) : 0;
  const taxInclusive = +(subtotal + vatAmount).toFixed(2);

  const taxCategoryId = isDomesticRo ? 'S' : 'AE';
  const netStr = subtotal.toFixed(2);
  const vatStr = vatAmount.toFixed(2);
  const grossStr = taxInclusive.toFixed(2);

  const noteParts = [
    `Cursa: ${input.tripRef}`,
    `Ruta: ${input.route}`,
    `Semiremorca: ${input.trailerId}`,
  ];
  if (input.uitCode?.trim()) {
    noteParts.push(`Cod RO e-Transport UIT: ${input.uitCode.trim()}`);
  }

  const supplierRegComXml = supplierRegCom
    ? `\n        <cbc:CompanyID>${escapeXml(supplierRegCom)}</cbc:CompanyID>`
    : '';
  const customerTaxSchemeXml = customerVat
    ? `\n      <cac:PartyTaxScheme>\n        <cbc:CompanyID>${escapeXml(customerVat)}</cbc:CompanyID>\n        <cac:TaxScheme><cbc:ID>VAT</cbc:ID></cac:TaxScheme>\n      </cac:PartyTaxScheme>`
    : '';
  const taxCurrencyXml = isDomesticRo
    ? `\n  <cbc:TaxCurrencyCode>RON</cbc:TaxCurrencyCode>`
    : '';
  const taxExemptionReasonXml = isDomesticRo
    ? ''
    : `\n        <cbc:TaxExemptionReasonCode>VATEX-EU-AE</cbc:TaxExemptionReasonCode>`;

  const bonusLineXml = hasBonusLine
    ? `\n  <cac:InvoiceLine>\n    <cbc:ID>2</cbc:ID>\n    <cbc:InvoicedQuantity unitCode="C62">1</cbc:InvoicedQuantity>\n    <cbc:LineExtensionAmount currencyID="EUR">${bonusAmount.toFixed(2)}</cbc:LineExtensionAmount>\n    <cac:Item>\n      <cbc:Name>${escapeXml(`Bonus consolidare grupaj Bi-Temp (${input.tripRef})`)}</cbc:Name>\n      <cac:ClassifiedTaxCategory>\n        <cbc:ID>${taxCategoryId}</cbc:ID>\n        <cbc:Percent>${vatRate}</cbc:Percent>\n        <cac:TaxScheme><cbc:ID>VAT</cbc:ID></cac:TaxScheme>\n      </cac:ClassifiedTaxCategory>\n    </cac:Item>\n    <cac:Price>\n      <cbc:PriceAmount currencyID="EUR">${bonusAmount.toFixed(2)}</cbc:PriceAmount>\n    </cac:Price>\n  </cac:InvoiceLine>`
    : '';

  return `<?xml version="1.0" encoding="UTF-8"?>
<Invoice xmlns="urn:oasis:names:specification:ubl:schema:xsd:Invoice-2"
         xmlns:cac="urn:oasis:names:specification:ubl:schema:xsd:CommonAggregateComponents-2"
         xmlns:cbc="urn:oasis:names:specification:ubl:schema:xsd:CommonBasicComponents-2">
  <cbc:CustomizationID>urn:cen.eu:en16931:2017#compliant#urn:efactura.mfinante.ro:CIUS-RO:1.0.1</cbc:CustomizationID>
  <cbc:ID>${escapeXml(input.invoiceNo)}</cbc:ID>
  <cbc:IssueDate>${escapeXml(nowDate)}</cbc:IssueDate>
  <cbc:DueDate>${escapeXml(dueDate)}</cbc:DueDate>
  <cbc:InvoiceTypeCode>380</cbc:InvoiceTypeCode>
  <cbc:Note>${escapeXml(noteParts.join(' · '))}</cbc:Note>
  <cbc:DocumentCurrencyCode>EUR</cbc:DocumentCurrencyCode>${taxCurrencyXml}
  <cac:AccountingSupplierParty>
    <cac:Party>
      <cac:PostalAddress>
        <cbc:StreetName>${escapeXml(supplierAddress)}</cbc:StreetName>
        <cbc:CityName>${escapeXml(supplierCity)}</cbc:CityName>
        <cbc:CountrySubentity>RO-BH</cbc:CountrySubentity>
        <cac:Country><cbc:IdentificationCode>RO</cbc:IdentificationCode></cac:Country>
      </cac:PostalAddress>
      <cac:PartyTaxScheme>
        <cbc:CompanyID>${escapeXml(supplierVat)}</cbc:CompanyID>
        <cac:TaxScheme><cbc:ID>VAT</cbc:ID></cac:TaxScheme>
      </cac:PartyTaxScheme>
      <cac:PartyLegalEntity>
        <cbc:RegistrationName>${escapeXml(supplierName)}</cbc:RegistrationName>${supplierRegComXml}
      </cac:PartyLegalEntity>
    </cac:Party>
  </cac:AccountingSupplierParty>
  <cac:AccountingCustomerParty>
    <cac:Party>
      <cac:PostalAddress>
        <cbc:CityName>${isDomesticRo ? 'Romania' : 'EU Logistics Hub'}</cbc:CityName>
        <cac:Country><cbc:IdentificationCode>${escapeXml(customerCountryCode)}</cbc:IdentificationCode></cac:Country>
      </cac:PostalAddress>${customerTaxSchemeXml}
      <cac:PartyLegalEntity>
        <cbc:RegistrationName>${escapeXml(input.customerName)}</cbc:RegistrationName>
      </cac:PartyLegalEntity>
    </cac:Party>
  </cac:AccountingCustomerParty>
  <cac:TaxTotal>
    <cbc:TaxAmount currencyID="EUR">${vatStr}</cbc:TaxAmount>
    <cac:TaxSubtotal>
      <cbc:TaxableAmount currencyID="EUR">${netStr}</cbc:TaxableAmount>
      <cbc:TaxAmount currencyID="EUR">${vatStr}</cbc:TaxAmount>
      <cac:TaxCategory>
        <cbc:ID>${taxCategoryId}</cbc:ID>
        <cbc:Percent>${vatRate}</cbc:Percent>${taxExemptionReasonXml}
        <cac:TaxScheme><cbc:ID>VAT</cbc:ID></cac:TaxScheme>
      </cac:TaxCategory>
    </cac:TaxSubtotal>
  </cac:TaxTotal>
  <cac:LegalMonetaryTotal>
    <cbc:LineExtensionAmount currencyID="EUR">${netStr}</cbc:LineExtensionAmount>
    <cbc:TaxExclusiveAmount currencyID="EUR">${netStr}</cbc:TaxExclusiveAmount>
    <cbc:TaxInclusiveAmount currencyID="EUR">${grossStr}</cbc:TaxInclusiveAmount>
    <cbc:PayableAmount currencyID="EUR">${grossStr}</cbc:PayableAmount>
  </cac:LegalMonetaryTotal>
  <cac:InvoiceLine>
    <cbc:ID>1</cbc:ID>
    <cbc:InvoicedQuantity unitCode="C62">1</cbc:InvoicedQuantity>
    <cbc:LineExtensionAmount currencyID="EUR">${baseAmount.toFixed(2)}</cbc:LineExtensionAmount>
    <cac:Item>
      <cbc:Name>${escapeXml(`Transport frigorific ${isDomesticRo ? 'rutier' : 'international'} ${input.route} (${input.tripRef})`)}</cbc:Name>
      <cac:ClassifiedTaxCategory>
        <cbc:ID>${taxCategoryId}</cbc:ID>
        <cbc:Percent>${vatRate}</cbc:Percent>
        <cac:TaxScheme><cbc:ID>VAT</cbc:ID></cac:TaxScheme>
      </cac:ClassifiedTaxCategory>
    </cac:Item>
    <cac:Price>
      <cbc:PriceAmount currencyID="EUR">${baseAmount.toFixed(2)}</cbc:PriceAmount>
    </cac:Price>
  </cac:InvoiceLine>${bonusLineXml}
</Invoice>
`;
}

export function downloadRoEFacturaXml(input: EFacturaInput): void {
  const xml = buildRoEFacturaUblXml(input);
  const blob = new Blob([xml], { type: 'application/xml;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `eFactura_${input.invoiceNo.replace(/[^A-Za-z0-9_-]/g, '_')}.xml`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
