import crypto from 'node:crypto'
import QRCode from 'qrcode'
import { ensureExtendedFinanceWorkspace } from './financeBankAndExternalEngine.mjs'

/**
 * Blue Trans Spedition — Modul Financiar All-in-One (Faza 1 Backend Engine)
 * Include: normalizare facturi + serii + TVA RO 21% / UE AE, încasări parțiale & curs BNR,
 * creanțe & restanțe pe intervale (confirmare sold / somații), EPC069-12 QR,
 * generator XML e-Factura UBL 2.1, email HTML securizat (Resend / Brevo / Outbox),
 * remindere automate idempotente + Watchdog 5 zile SPV, și Portal Client Self-Service.
 */

export function escapeHtml(raw = '') {
  return String(raw ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
}

export function sanitizeEmailHeader(raw = '', maxLen = 200) {
  return String(raw ?? '')
    .replace(/[\r\n\u0000-\u001F\u007F]+/g, ' ')
    .trim()
    .slice(0, maxLen)
}

export function isValidEmailAddress(raw = '') {
  const s = sanitizeEmailHeader(raw, 254)
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(s)
}

export function round2(val) {
  const num = Number(val)
  if (!Number.isFinite(num)) return 0
  return Math.round((num + Number.EPSILON) * 100) / 100
}

export function todayIsoBucharest(now = new Date()) {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Europe/Bucharest',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(now)
}

export function normalizeIsoDate(raw, fallback = todayIsoBucharest()) {
  const str = String(raw || '').trim()
  if (/^\d{4}-\d{2}-\d{2}/.test(str)) {
    return str.slice(0, 10)
  }
  const roDot = /^(\d{2})\.(\d{2})\.(\d{4})/.exec(str)
  if (roDot) {
    return `${roDot[3]}-${roDot[2]}-${roDot[1]}`
  }
  return fallback
}

export function addDaysIso(isoDate, days) {
  const base = normalizeIsoDate(isoDate)
  const ms = Date.parse(`${base}T12:00:00Z`)
  const safeMs = Number.isFinite(ms) ? ms : Date.now()
  return new Date(safeMs + Number(days || 0) * 86400000).toISOString().slice(0, 10)
}

export function diffDaysIso(fromIso, toIso) {
  const a = Date.parse(`${normalizeIsoDate(fromIso)}T12:00:00Z`)
  const b = Date.parse(`${normalizeIsoDate(toIso)}T12:00:00Z`)
  if (!Number.isFinite(a) || !Number.isFinite(b)) return 0
  return Math.round((b - a) / 86400000)
}

export function normalizeIban(raw = '') {
  return String(raw || '')
    .toUpperCase()
    .replace(/\([^)]*\)/g, '')
    .replace(/[^A-Z0-9]/g, '')
}

export function extractPureIban(raw = '') {
  const stripped = String(raw || '').replace(/\([^)]*\)/g, ' ')
  const m = stripped.match(/\b([A-Z]{2}\d{2}(?:\s*[A-Z0-9]{4}){2,8})\b/i)
  if (m) return m[1].replace(/\s+/g, '').toUpperCase()
  const compact = normalizeIban(stripped)
  return /^[A-Z]{2}\d{2}[A-Z0-9]{10,30}$/.test(compact) ? compact : ''
}

export function inferBicFromIban(rawIban = '') {
  const iban = normalizeIban(rawIban)
  if (!iban.startsWith('RO') || iban.length < 8) return ''
  const bankCode = iban.slice(4, 8)
  const map = {
    BTRL: 'BTRLRO22',
    RNCB: 'RNCBROBU',
    INGB: 'INGBROBU',
    BRDE: 'BRDEROBU',
    BACX: 'BACXROBU',
    RZBR: 'RZBRROBU',
    CECE: 'CECEROBU',
    UGBI: 'UGBIROBU',
    OTPV: 'OTPVROBU',
    WBAN: 'WBANRO22',
    REVO: 'REVOROBB',
    TREZ: 'TREZROBU',
  }
  return map[bankCode] || ''
}

export function buildEpcQrPayload({
  iban,
  beneficiaryName = 'BLUE TRANS SPEDITION SRL',
  bic = '',
  currency = 'EUR',
  amount = 0,
  invoiceNumber = '',
}) {
  const cleanIban = extractPureIban(iban) || normalizeIban(iban)
  if (!cleanIban || cleanIban.length < 14) {
    throw new Error('IBAN-ul beneficiarului nu este valid pentru generarea codului QR.')
  }
  const cleanName = sanitizeEmailHeader(beneficiaryName || 'BLUE TRANS SPEDITION SRL', 70) || 'BLUE TRANS SPEDITION SRL'
  const curr = String(currency || 'EUR').trim().toUpperCase().slice(0, 3) || 'EUR'
  const amt = Math.max(0, round2(Number(amount) || 0))
  const resolvedBic = sanitizeEmailHeader(bic || inferBicFromIban(cleanIban), 11).toUpperCase()
  const invClean = sanitizeEmailHeader(invoiceNumber || '', 80)
  const remittance = (invClean ? `Plata factura ${invClean}` : 'Plata factura transport').slice(0, 140)

  return [
    'BCD',
    '002',
    '1',
    'SCT',
    resolvedBic,
    cleanName,
    cleanIban,
    `${curr}${amt.toFixed(2)}`,
    '',
    '',
    remittance,
    '',
  ].join('\n')
}

export async function generateEpcQrDataUrl(params) {
  const payload = buildEpcQrPayload(params)
  return QRCode.toDataURL(payload, {
    errorCorrectionLevel: 'M',
    margin: 1,
    width: 260,
  })
}

export function generateSecurePortalToken() {
  return crypto.randomBytes(24).toString('hex')
}

export function normalizeCompanyNameKey(raw = '') {
  return String(raw || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\b(s\.?r\.?l\.?|s\.?a\.?|b\.?v\.?|gmbh|ag|kft|e\.?g\.?|ltd|inc|llc|u\.?a\.?)\b/g, ' ')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
}

export function findMatchingClientForNameOrVat(clients = [], clientName = '', clientVat = '', clientId = '') {
  const list = Array.isArray(clients) ? clients : []
  if (clientId) {
    const byId = list.find((c) => c && String(c.id || '') === String(clientId))
    if (byId) return byId
  }
  const cleanVat = String(clientVat || '').toUpperCase().replace(/[^A-Z0-9]/g, '')
  if (cleanVat.length >= 4) {
    const byVat = list.find(
      (c) => c && String(c.vatCode || '').toUpperCase().replace(/[^A-Z0-9]/g, '') === cleanVat
    )
    if (byVat) return byVat
  }
  const targetNorm = normalizeCompanyNameKey(clientName)
  if (!targetNorm) return null
  const exact = list.find((c) => c && normalizeCompanyNameKey(c.name || '') === targetNorm)
  if (exact) return exact
  return (
    list.find((c) => {
      const cNorm = normalizeCompanyNameKey(c?.name || '')
      return cNorm.length >= 4 && (targetNorm.includes(cNorm) || cNorm.includes(targetNorm))
    }) || null
  )
}

export function resolveClientVatRegime({ clientCountry = '', clientVat = '', route = '' }) {
  const cleanVat = String(clientVat || '').trim().toUpperCase()
  const rawCountry = String(clientCountry || '').trim().toUpperCase()
  const hasRoRoute =
    /oradea|cluj|bucuresti|timisoara|arad|brasov|sibiu/i.test(route) &&
    !/rotterdam|viena|wien|koln|köln|hamburg|malmo|stockholm|munchen|stuttgart|goteborg|venlo/i.test(route)

  const isRo =
    rawCountry === 'RO' ||
    cleanVat.startsWith('RO') ||
    (!rawCountry && !cleanVat && hasRoRoute)

  const country = isRo
    ? 'RO'
    : /^[A-Z]{2}$/.test(rawCountry)
      ? rawCountry
      : /^[A-Z]{2}/.test(cleanVat)
        ? cleanVat.slice(0, 2)
        : 'DE'

  return {
    isDomesticRo: isRo,
    countryCode: country,
    vatPct: isRo ? 21 : 0,
    taxCategoryId: isRo ? 'S' : 'AE',
  }
}

export function normalizeFinanceWorkspaceState(ws) {
  if (!ws || typeof ws !== 'object') return ws
  if (!Array.isArray(ws.financePayments)) ws.financePayments = []
  if (!Array.isArray(ws.clientPortalLinks)) ws.clientPortalLinks = []
  if (!Array.isArray(ws.financeEmailLogs)) ws.financeEmailLogs = []
  if (!Array.isArray(ws.financeReminderLogs)) ws.financeReminderLogs = []
  if (!ws.financeReminderConfig || typeof ws.financeReminderConfig !== 'object') {
    ws.financeReminderConfig = {
      enabled: false,
      remindBeforeDays: 2,
      overdueDaysCsv: '3,7,15,30',
      ccAccountant: false,
      accountantEmail: '',
      customFooter: '',
      ownerDigestEnabled: false,
      ownerDigestEmail: '',
      lastCronRunAt: '',
    }
  }
  if (!ws.financeSeq || typeof ws.financeSeq !== 'object') {
    ws.financeSeq = {
      seriesPrefix: String(ws.integrationSecrets?.smartBillSeries || 'BTS').trim() || 'BTS',
      invoiceNextNum: 4421,
      proformaNextNum: 101,
      stornoNextNum: 1,
      reinvoiceNextNum: 1,
    }
  }
  ensureExtendedFinanceWorkspace(ws)
  return ws
}

export function allocateNextFinanceNumber(ws, docType = 'invoice') {
  normalizeFinanceWorkspaceState(ws)
  const year = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Europe/Bucharest',
    year: 'numeric',
  }).format(new Date())

  const baseSeries = sanitizeEmailHeader(
    ws.financeSeq.seriesPrefix || ws.integrationSecrets?.smartBillSeries || 'BTS',
    12
  )
    .toUpperCase()
    .replace(/[^A-Z0-9-]/g, '') || 'BTS'

  const existing = new Set((ws.invoices || []).map((i) => String(i?.invoiceNo || '').trim()))
  const map = {
    invoice: { prefix: baseSeries, key: 'invoiceNextNum' },
    proforma: { prefix: 'PROF', key: 'proformaNextNum' },
    storno: { prefix: 'STR', key: 'stornoNextNum' },
    reinvoice: { prefix: 'REF', key: 'reinvoiceNextNum' },
  }
  const spec = map[docType] || map.invoice
  let seq = Math.max(1, Number(ws.financeSeq[spec.key] || 1))
  let candidate = `${spec.prefix}-${year}-${String(seq).padStart(4, '0')}`
  while (existing.has(candidate)) {
    seq += 1
    candidate = `${spec.prefix}-${year}-${String(seq).padStart(4, '0')}`
  }
  ws.financeSeq[spec.key] = seq + 1
  return {
    invoiceNo: candidate,
    series: spec.prefix,
    number: seq,
  }
}

function getDefaultLegacyIssueDates(idx, today) {
  // Ensures realistic aging variety on seed demo rows without mutating real invoices
  const offsets = [-12, -3, -2, -45]
  return addDaysIso(today, offsets[idx] ?? -5)
}

function normalizeInvoiceCurrency(raw = 'EUR') {
  const c = String(raw || 'EUR').trim().toUpperCase()
  return ['EUR', 'RON', 'USD', 'GBP'].includes(c) ? c : 'EUR'
}

export function normalizeInvoiceLines(rawLines, fallback = {}) {
  const isStorno = fallback.docType === 'storno'
  const sign = isStorno ? -1 : 1
  if (Array.isArray(rawLines) && rawLines.length > 0) {
    const out = []
    for (let i = 0; i < rawLines.length; i++) {
      const l = rawLines[i] || {}
      const desc = String(l.description || '').trim()
      if (!desc) continue
      const qtyRaw = Number(l.quantity)
      const quantity = Number.isFinite(qtyRaw) && qtyRaw > 0 ? Math.abs(qtyRaw) : 1
      const priceRaw = Number(l.unitPrice)
      const unitPriceAbs = Number.isFinite(priceRaw) ? Math.abs(priceRaw) : 0
      const unitPrice = round2(unitPriceAbs * sign)
      const vatRaw = Number(l.vatRate)
      const vatRate = Number.isFinite(vatRaw) && vatRaw >= 0 ? vatRaw : Number(fallback.vatPct ?? 0)
      const total = round2(quantity * unitPrice)
      out.push({
        id: String(l.id || `line-${i + 1}`),
        code: String(l.code || l.devizCode || '').trim(),
        description: desc,
        unit: String(l.unit || 'cursa').trim() || 'cursa',
        quantity,
        unitPrice,
        vatRate,
        total,
      })
    }
    if (out.length > 0) return out
  }
  const net = round2(Number(fallback.revenueEur || 0))
  const vatRate = Number(fallback.vatPct ?? 0)
  const route = String(fallback.route || '').trim()
  const tripRef = String(fallback.tripRef || '').trim()
  const defaultDesc =
    route || tripRef
      ? `Transport rutier marfă ${route}${tripRef ? ` (${tripRef})` : ''}`.trim()
      : 'Servicii transport rutier'
  return [
    {
      id: 'line-1',
      code: '',
      description: defaultDesc,
      unit: 'cursa',
      quantity: 1,
      unitPrice: net,
      vatRate,
      total: net,
    },
  ]
}

export function computeInvoiceLedgerView(inv, idx, ws, bnrRateEur = 5.0) {
  const today = todayIsoBucharest()
  const clients = Array.isArray(ws?.clients) ? ws.clients : []
  const payments = Array.isArray(ws?.financePayments) ? ws.financePayments : []
  const secrets = ws?.integrationSecrets || {}
  const matchedClient = findMatchingClientForNameOrVat(
    clients,
    inv?.client || '',
    inv?.clientVat || '',
    inv?.clientId || ''
  )

  const docType = ['invoice', 'proforma', 'storno', 'reinvoice'].includes(inv?.docType)
    ? inv.docType
    : 'invoice'
  const currency = normalizeInvoiceCurrency(inv?.currency || 'EUR')
  const clientCountry = String(inv?.clientCountry || matchedClient?.countryCode || '').toUpperCase()
  const clientVat = String(inv?.clientVat || matchedClient?.vatCode || '').trim()
  const fiscal = resolveClientVatRegime({
    clientCountry,
    clientVat,
    route: inv?.route || '',
  })

  const issueDate = normalizeIsoDate(inv?.issueDate, getDefaultLegacyIssueDates(idx, today))
  const termDays = Number.isFinite(Number(matchedClient?.paymentTermDays))
    ? Math.max(0, Number(matchedClient.paymentTermDays))
    : 30
  const dueDate = normalizeIsoDate(inv?.dueDate, addDaysIso(issueDate, termDays))
  const spvDueDate = normalizeIsoDate(inv?.spvDueDate, addDaysIso(issueDate, 5))

  const defaultVatPct =
    inv?.isReverseCharge === true
      ? 0
      : inv?.vatPct !== undefined && inv?.vatPct !== null && Number.isFinite(Number(inv.vatPct))
        ? Number(inv.vatPct)
        : fiscal.vatPct

  const lines = normalizeInvoiceLines(inv?.lines, {
    docType,
    revenueEur: inv?.revenueEur,
    vatPct: defaultVatPct,
    route: inv?.route,
    tripRef: inv?.tripRef,
  })

  const linesNet = round2(lines.reduce((s, l) => s + Number(l.total || 0), 0))
  const linesVat = round2(
    lines.reduce((s, l) => s + round2((Number(l.total || 0) * Number(l.vatRate || 0)) / 100), 0)
  )
  const baseNet = Array.isArray(inv?.lines) && inv.lines.length > 0 ? linesNet : Number(inv?.revenueEur || 0)
  const vatPct =
    Array.isArray(inv?.lines) && inv.lines.length > 0 && baseNet !== 0
      ? Math.round((Math.abs(linesVat) / Math.abs(baseNet)) * 1000) / 10
      : defaultVatPct
  const computedVat =
    Array.isArray(inv?.lines) && inv.lines.length > 0 ? linesVat : round2((baseNet * vatPct) / 100)
  const grossTotal =
    inv?.grossTotal !== undefined &&
    inv?.grossTotal !== null &&
    Number.isFinite(Number(inv.grossTotal)) &&
    (!Array.isArray(inv?.lines) || inv.lines.length === 0)
      ? round2(inv.grossTotal)
      : round2(baseNet + computedVat)

  const invPayments = payments.filter((p) => p && String(p.invoiceNo) === String(inv?.invoiceNo))
  const paymentsSum = round2(invPayments.reduce((s, p) => s + (Number(p.amount) || 0), 0))
  const rawStatus = String(inv?.status || 'Emisă')
  const isCancelled = /anulat/i.test(rawStatus) || rawStatus === 'cancelled'
  const isDraft = /ciorn|draft/i.test(rawStatus) || rawStatus === 'draft'
  const legacyPaid = /^achitat[aă]?$/i.test(rawStatus.trim()) && invPayments.length === 0

  const absGross = Math.abs(grossTotal)
  let paidAmount = legacyPaid ? absGross : paymentsSum
  let remainingAmount = isCancelled ? 0 : Math.max(0, round2(absGross - paidAmount))
  let paymentState = 'unpaid'
  if (isCancelled) {
    paymentState = 'cancelled'
  } else if (docType === 'storno') {
    paymentState = 'paid'
    remainingAmount = 0
  } else if (absGross > 0 && remainingAmount <= 0.05) {
    paymentState = 'paid'
    remainingAmount = 0
  } else if (paidAmount > 0.01) {
    paymentState = 'partial'
  }

  const paymentPercent =
    paymentState === 'paid'
      ? 100
      : absGross > 0
        ? Math.min(99, Math.max(0, Math.round((paidAmount / absGross) * 100)))
        : 0

  const daysDelta = diffDaysIso(dueDate, today) // >0 overdue, 0 due today, <0 upcoming
  const isOverdue =
    docType !== 'proforma' &&
    docType !== 'storno' &&
    !isCancelled &&
    !isDraft &&
    paymentState !== 'paid' &&
    remainingAmount > 0.05 &&
    daysDelta > 0

  const normalizedStatus = isCancelled
    ? 'cancelled'
    : isDraft
      ? 'draft'
      : paymentState === 'paid'
        ? 'paid'
        : isOverdue
          ? 'overdue'
          : 'sent'

  const rateUsed =
    currency === 'RON'
      ? 1
      : Number(inv?.bnrRateUsed) || (currency === 'EUR' ? Number(bnrRateEur || 5.0) : 5.0)
  const eurPerUnit = currency === 'EUR' ? 1 : rateUsed / (Number(bnrRateEur) || 5.0)
  const grossTotalEur = currency === 'EUR' ? grossTotal : round2(grossTotal * eurPerUnit)
  const grossTotalRon = currency === 'RON' ? grossTotal : round2(grossTotal * rateUsed)
  const remainingEur = currency === 'EUR' ? remainingAmount : round2(remainingAmount * eurPerUnit)
  const remainingRon = currency === 'RON' ? remainingAmount : round2(remainingAmount * rateUsed)

  const spvStatus =
    inv?.spvStatus ||
    (inv?.spvIndex ? 'validat' : fiscal.isDomesticRo && !inv?.isReverseCharge ? 'netrimis' : 'extern')
  const spvDeadlineDelta = diffDaysIso(today, spvDueDate)
  const spvWatchdogTriggered =
    fiscal.isDomesticRo &&
    !inv?.isReverseCharge &&
    docType !== 'proforma' &&
    !isCancelled &&
    !isDraft &&
    spvStatus !== 'validat' &&
    spvStatus !== 'in_procesare' &&
    spvDeadlineDelta <= 2

  const companyIban =
    String(inv?.companyIban || extractPureIban(secrets.anafCompanyIban || '') || secrets.anafCompanyIban || '').trim()
  const companyBank = String(inv?.companyBank || '').trim()

  return {
    ...inv,
    id: inv?.id || `inv-${inv?.invoiceNo || idx}`,
    docType,
    series: inv?.series || String(inv?.invoiceNo || 'BTS').split('-')[0] || 'BTS',
    currency,
    bnrRateUsed: rateUsed,
    issueDate,
    dueDate,
    spvDueDate,
    revenueEur: baseNet,
    vatPct,
    vatAmount: computedVat,
    grossTotal,
    grossTotalEur,
    grossTotalRon,
    lines,
    isReverseCharge: Boolean(inv?.isReverseCharge || (!fiscal.isDomesticRo && docType !== 'storno')),
    isDomesticRo: fiscal.isDomesticRo,
    clientId: inv?.clientId || matchedClient?.id || '',
    clientVat,
    clientRegCom: String(inv?.clientRegCom || matchedClient?.regCom || '').trim(),
    clientCountry: fiscal.countryCode,
    clientEmail: String(inv?.clientEmail || matchedClient?.email || '').trim(),
    clientPhone: String(inv?.clientPhone || matchedClient?.phone || '').trim(),
    clientAddress: String(inv?.clientAddress || matchedClient?.address || '').trim(),
    clientCity: String(inv?.clientCity || '').trim(),
    companyIban,
    companyBank,
    delegat: String(inv?.delegat || '').trim(),
    carteIdentitate: String(inv?.carteIdentitate || '').trim(),
    numarAviz: String(inv?.numarAviz || '').trim(),
    autoPlate: String(inv?.autoPlate || '').trim(),
    numarComanda: String(inv?.numarComanda || '').trim(),
    numarContract: String(inv?.numarContract || '').trim(),
    dataContract: String(inv?.dataContract || '').trim(),
    intocmitDe: String(inv?.intocmitDe || '').trim(),
    punctLucru: String(inv?.punctLucru || '').trim(),
    notes: String(inv?.notes || '').trim(),
    paidAmount,
    remainingAmount,
    remainingEur,
    remainingRon,
    paymentPercent,
    paymentState,
    normalizedStatus,
    isDraft,
    paymentsCount: invPayments.length,
    daysDelta,
    isOverdue,
    spvStatus,
    spvIndex: inv?.spvIndex || '',
    spvSentAt: inv?.spvSentAt || '',
    spvDeadlineDelta,
    spvWatchdogTriggered,
    uitCode: String(inv?.uitCode || ws?.uitCodes?.[inv?.invoiceNo] || '').trim(),
  }
}

export function buildReceivablesSnapshot(ws, bnrRateEur = 5.0) {
  normalizeFinanceWorkspaceState(ws)
  const today = todayIsoBucharest()
  const enrichedInvoices = (ws.invoices || []).map((inv, idx) =>
    computeInvoiceLedgerView(inv, idx, ws, bnrRateEur)
  )
  const links = Array.isArray(ws.clientPortalLinks) ? ws.clientPortalLinks : []

  const byClient = new Map()
  let totalReceivableEur = 0
  let totalOverdueEur = 0
  let overdueInvoicesCount = 0
  let dueSoonCount = 0
  let spvWatchdogCount = 0

  const monthPrefix = today.slice(0, 7)
  const collectedThisMonthEur = round2(
    (ws.financePayments || [])
      .filter((p) => normalizeIsoDate(p?.paidAt).startsWith(monthPrefix))
      .reduce((acc, p) => {
        const amt = Number(p?.amount || 0)
        const cur = String(p?.currency || 'EUR').toUpperCase()
        return acc + (cur === 'RON' ? amt / (Number(p?.bnrRate) || bnrRateEur || 5.0) : amt)
      }, 0)
  )

  for (const inv of enrichedInvoices) {
    if (inv.spvWatchdogTriggered) spvWatchdogCount += 1
    if (
      inv.docType === 'proforma' ||
      inv.docType === 'storno' ||
      inv.paymentState === 'cancelled' ||
      inv.paymentState === 'paid' ||
      inv.remainingAmount <= 0.05 ||
      /ciorn|draft/i.test(String(inv.status || ''))
    ) {
      continue
    }

    totalReceivableEur = round2(totalReceivableEur + inv.remainingEur)
    if (inv.isOverdue) {
      totalOverdueEur = round2(totalOverdueEur + inv.remainingEur)
      overdueInvoicesCount += 1
    } else if (inv.daysDelta >= -3 && inv.daysDelta <= 0) {
      dueSoonCount += 1
    }

    const clientKey =
      inv.clientId ||
      (inv.clientVat ? `vat:${inv.clientVat.toUpperCase()}` : '') ||
      `name:${normalizeCompanyNameKey(inv.client)}`

    if (!byClient.has(clientKey)) {
      const matchedClient = findMatchingClientForNameOrVat(
        ws.clients || [],
        inv.client,
        inv.clientVat,
        inv.clientId
      )
      const portalLink = links.find(
        (l) =>
          (matchedClient && l.clientId === matchedClient.id) ||
          (inv.clientVat && l.clientVat && l.clientVat.toUpperCase() === inv.clientVat.toUpperCase()) ||
          normalizeCompanyNameKey(l.clientName) === normalizeCompanyNameKey(inv.client)
      )
      const creditLimit = Number(matchedClient?.verificationSummary?.recommendedCreditLimitEur || 0)
      byClient.set(clientKey, {
        clientKey,
        clientId: matchedClient?.id || inv.clientId || '',
        clientName: matchedClient?.name || inv.client,
        clientVat: matchedClient?.vatCode || inv.clientVat || '',
        clientCountry: matchedClient?.countryCode || inv.clientCountry || 'EU',
        clientEmail: matchedClient?.email || inv.clientEmail || '',
        clientPhone: matchedClient?.phone || inv.clientPhone || '',
        clientAddress: matchedClient?.address || inv.clientAddress || '',
        recommendedCreditLimitEur: creditLimit,
        totalOpenEur: 0,
        totalOpenRon: 0,
        overdueOpenEur: 0,
        maxOverdueDays: 0,
        buckets: {
          upcoming: 0,
          d1_15: 0,
          d16_30: 0,
          d31_60: 0,
          d60_plus: 0,
        },
        openInvoices: [],
        portalToken: portalLink?.token || null,
        portalEnabled: portalLink ? portalLink.isEnabled !== false : false,
      })
    }

    const row = byClient.get(clientKey)
    row.totalOpenEur = round2(row.totalOpenEur + inv.remainingEur)
    row.totalOpenRon = round2(row.totalOpenRon + inv.remainingRon)
    if (inv.daysDelta > 0) {
      row.overdueOpenEur = round2(row.overdueOpenEur + inv.remainingEur)
      row.maxOverdueDays = Math.max(row.maxOverdueDays, inv.daysDelta)
      if (inv.daysDelta <= 15) row.buckets.d1_15 = round2(row.buckets.d1_15 + inv.remainingEur)
      else if (inv.daysDelta <= 30) row.buckets.d16_30 = round2(row.buckets.d16_30 + inv.remainingEur)
      else if (inv.daysDelta <= 60) row.buckets.d31_60 = round2(row.buckets.d31_60 + inv.remainingEur)
      else row.buckets.d60_plus = round2(row.buckets.d60_plus + inv.remainingEur)
    } else {
      row.buckets.upcoming = round2(row.buckets.upcoming + inv.remainingEur)
    }
    row.openInvoices.push(inv)
  }

  const receivablesByClient = Array.from(byClient.values())
    .map((r) => {
      const creditLimitExceeded =
        r.recommendedCreditLimitEur > 0 && r.totalOpenEur > r.recommendedCreditLimitEur
      const speedPenalty = Math.min(80, r.maxOverdueDays * 1.4)
      const paymentSpeedScore = Math.max(15, Math.round(100 - speedPenalty))
      let escalationStage = 'upcoming'
      if (r.maxOverdueDays >= 30) escalationStage = 'summons'
      else if (r.maxOverdueDays >= 15) escalationStage = 'late_notice'
      else if (r.maxOverdueDays >= 1) escalationStage = 'reminder'

      r.openInvoices.sort((a, b) => b.daysDelta - a.daysDelta || b.remainingEur - a.remainingEur)
      return {
        ...r,
        creditLimitExceeded,
        paymentSpeedScore,
        escalationStage,
      }
    })
    .sort((a, b) => b.overdueOpenEur - a.overdueOpenEur || b.totalOpenEur - a.totalOpenEur)

  const totalBilledEur = enrichedInvoices
    .filter((i) => i.docType !== 'proforma' && i.paymentState !== 'cancelled')
    .reduce((acc, i) => acc + Math.max(0, i.grossTotalEur), 0)
  const totalPaidEur = enrichedInvoices
    .filter((i) => i.docType !== 'proforma' && i.paymentState !== 'cancelled')
    .reduce((acc, i) => acc + Math.max(0, i.grossTotalEur - i.remainingEur), 0)
  const collectionRatePct = totalBilledEur > 0 ? Math.round((totalPaidEur / totalBilledEur) * 100) : 100

  const activeYear = Number(today.slice(0, 4)) || 2026
  const RO_MONTH_LABELS = [
    'Ianuarie',
    'Februarie',
    'Martie',
    'Aprilie',
    'Mai',
    'Iunie',
    'Iulie',
    'August',
    'Septembrie',
    'Octombrie',
    'Noiembrie',
    'Decembrie',
  ]
  const RO_MONTH_SHORTS = ['Ian', 'Feb', 'Mar', 'Apr', 'Mai', 'Iun', 'Iul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
  const monthlyPnl = RO_MONTH_LABELS.map((monthLabel, idx) => ({
    monthIndex: idx + 1,
    monthKey: `${activeYear}-${String(idx + 1).padStart(2, '0')}`,
    monthLabel,
    monthShort: RO_MONTH_SHORTS[idx],
    revenueNetRon: 0,
    revenueVatRon: 0,
    directCostsRon: 0,
    driverExpensesNetRon: 0,
    totalExpensesNetRon: 0,
    operatingProfitNetRon: 0,
    profitMarginPct: 0,
    docsCount: 0,
  }))

  for (const inv of enrichedInvoices) {
    if (inv.docType === 'proforma' || inv.paymentState === 'cancelled' || inv.isDraft) continue
    const mStr = String(inv.issueDate || '').slice(0, 7)
    const yr = Number(mStr.slice(0, 4))
    const mo = Number(mStr.slice(5, 7))
    if (yr !== activeYear || mo < 1 || mo > 12) continue
    const bucket = monthlyPnl[mo - 1]
    const rate = inv.currency === 'RON' ? 1 : inv.bnrRateUsed || bnrRateEur || 5.0
    const netRon = round2(Number(inv.revenueEur || 0) * rate)
    const vatRon = round2(Number(inv.vatAmount || 0) * rate)
    const costRon = round2(Number(inv.directCostsEur || 0) * (bnrRateEur || 5.0))
    bucket.revenueNetRon = round2(bucket.revenueNetRon + netRon)
    bucket.revenueVatRon = round2(bucket.revenueVatRon + vatRon)
    bucket.directCostsRon = round2(bucket.directCostsRon + costRon)
    bucket.docsCount += 1
  }

  for (const exp of ws.driverExpenses || []) {
    if (!exp || exp.status === 'RESPINS') continue
    const expDate = normalizeIsoDate(exp.createdAt || exp.date, today)
    const yr = Number(expDate.slice(0, 4))
    const mo = Number(expDate.slice(5, 7))
    if (yr !== activeYear || mo < 1 || mo > 12) continue
    const bucket = monthlyPnl[mo - 1]
    const expCur = String(exp.currency || 'EUR').toUpperCase()
    const amtRon = round2(
      expCur === 'RON' ? Number(exp.amount || 0) : Number(exp.amount || 0) * (bnrRateEur || 5.0)
    )
    bucket.driverExpensesNetRon = round2(bucket.driverExpensesNetRon + amtRon)
  }

  const pnlTotals = {
    year: activeYear,
    revenueNetRon: 0,
    revenueVatRon: 0,
    directCostsRon: 0,
    driverExpensesNetRon: 0,
    totalExpensesNetRon: 0,
    operatingProfitNetRon: 0,
    profitMarginPct: 0,
    docsCount: 0,
  }
  for (const row of monthlyPnl) {
    row.totalExpensesNetRon = round2(row.directCostsRon + row.driverExpensesNetRon)
    row.operatingProfitNetRon = round2(row.revenueNetRon - row.totalExpensesNetRon)
    row.profitMarginPct =
      row.revenueNetRon > 0 ? round2((row.operatingProfitNetRon / row.revenueNetRon) * 100) : 0
    pnlTotals.revenueNetRon = round2(pnlTotals.revenueNetRon + row.revenueNetRon)
    pnlTotals.revenueVatRon = round2(pnlTotals.revenueVatRon + row.revenueVatRon)
    pnlTotals.directCostsRon = round2(pnlTotals.directCostsRon + row.directCostsRon)
    pnlTotals.driverExpensesNetRon = round2(pnlTotals.driverExpensesNetRon + row.driverExpensesNetRon)
    pnlTotals.totalExpensesNetRon = round2(pnlTotals.totalExpensesNetRon + row.totalExpensesNetRon)
    pnlTotals.docsCount += row.docsCount
  }
  pnlTotals.operatingProfitNetRon = round2(pnlTotals.revenueNetRon - pnlTotals.totalExpensesNetRon)
  pnlTotals.profitMarginPct =
    pnlTotals.revenueNetRon > 0
      ? round2((pnlTotals.operatingProfitNetRon / pnlTotals.revenueNetRon) * 100)
      : 0

  // Client Payment Speed Analytics
  const speedMap = new Map()
  for (const inv of enrichedInvoices) {
    if (inv.docType === 'proforma' || inv.docType === 'storno' || inv.paymentState === 'cancelled' || inv.isDraft) {
      continue
    }
    const key =
      inv.clientId ||
      (inv.clientVat ? `vat:${inv.clientVat.toUpperCase()}` : '') ||
      `name:${normalizeCompanyNameKey(inv.client)}`
    if (!speedMap.has(key)) {
      speedMap.set(key, {
        clientKey: key,
        clientId: inv.clientId || '',
        clientName: inv.client,
        clientVat: inv.clientVat || '',
        paidDaysSamples: [],
        onTimeCount: 0,
        paidInvoicesCount: 0,
        openInvoicesCount: 0,
        overdueInvoicesCount: 0,
        totalBilledRon: 0,
        openBalanceRon: 0,
      })
    }
    const s = speedMap.get(key)
    s.totalBilledRon = round2(s.totalBilledRon + Math.max(0, inv.grossTotalRon))
    if (inv.paymentState === 'paid') {
      s.paidInvoicesCount += 1
      const invPayments = (ws.financePayments || []).filter((p) => p && p.invoiceNo === inv.invoiceNo)
      const latestPayDate =
        invPayments.length > 0
          ? invPayments.map((p) => normalizeIsoDate(p.paidAt, inv.dueDate)).sort().slice(-1)[0]
          : inv.dueDate
      const dToPay = Math.max(0, diffDaysIso(inv.issueDate, latestPayDate))
      s.paidDaysSamples.push(dToPay)
      if (diffDaysIso(inv.dueDate, latestPayDate) <= 0) s.onTimeCount += 1
    } else {
      s.openInvoicesCount += 1
      s.openBalanceRon = round2(s.openBalanceRon + inv.remainingRon)
      if (inv.isOverdue) {
        s.overdueInvoicesCount += 1
        s.paidDaysSamples.push(Math.max(1, diffDaysIso(inv.issueDate, today)))
      }
    }
  }

  const clientPaymentSpeeds = Array.from(speedMap.values())
    .map((s) => {
      const hasPaidHistory = s.paidInvoicesCount > 0
      const avgDaysToPay =
        s.paidDaysSamples.length > 0
          ? Math.round(s.paidDaysSamples.reduce((a, b) => a + b, 0) / s.paidDaysSamples.length)
          : 0
      const denom = s.paidInvoicesCount + s.overdueInvoicesCount
      const onTimeRatePct = denom > 0 ? Math.round((s.onTimeCount / denom) * 100) : 100
      const speedTier =
        s.overdueInvoicesCount > 0 || avgDaysToPay > 21
          ? 'slow'
          : avgDaysToPay <= 7 && hasPaidHistory
            ? 'fast'
            : 'normal'
      return {
        clientKey: s.clientKey,
        clientId: s.clientId,
        clientName: s.clientName,
        clientVat: s.clientVat,
        avgDaysToPay,
        hasPaidHistory,
        onTimeRatePct,
        paidInvoicesCount: s.paidInvoicesCount,
        openInvoicesCount: s.openInvoicesCount,
        overdueInvoicesCount: s.overdueInvoicesCount,
        totalBilledRon: s.totalBilledRon,
        openBalanceRon: s.openBalanceRon,
        speedTier,
      }
    })
    .sort((a, b) => b.openBalanceRon - a.openBalanceRon || b.totalBilledRon - a.totalBilledRon)

  return {
    today,
    bnrRateEur,
    enrichedInvoices,
    receivablesByClient,
    monthlyPnl,
    pnlTotals,
    clientPaymentSpeeds,
    kpis: {
      totalReceivableEur,
      totalOverdueEur,
      overdueInvoicesCount,
      dueSoonCount,
      spvWatchdogCount,
      collectedThisMonthEur,
      collectionRatePct,
    },
  }
}

export function scanTenantFinanceAlerts(ws, bnrRateEur = 5.0) {
  const snap = buildReceivablesSnapshot(ws, bnrRateEur)
  const overdueInvoices = snap.enrichedInvoices
    .filter((i) => i.isOverdue)
    .sort((a, b) => b.daysDelta - a.daysDelta)
    .slice(0, 12)
  const dueSoonInvoices = snap.enrichedInvoices
    .filter((i) => !i.isOverdue && i.paymentState !== 'paid' && i.paymentState !== 'cancelled' && i.docType !== 'proforma' && i.daysDelta >= -3 && i.daysDelta <= 0)
    .slice(0, 10)
  const spvExpiringInvoices = snap.enrichedInvoices
    .filter((i) => i.spvWatchdogTriggered)
    .slice(0, 10)

  return {
    kpis: snap.kpis,
    overdueInvoices,
    dueSoonInvoices,
    spvExpiringInvoices,
  }
}

function escapeXml(raw = '') {
  return String(raw ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;')
}

export function buildServerRoEFacturaXml(enrichedInv, ws) {
  const secrets = ws?.integrationSecrets || {}
  const supplierName = String(secrets.anafCompanyName || 'BLUE TRANS SPEDITION SRL').trim()
  const supplierVat = String(secrets.anafCompanyCif || 'RO31894510').trim()
  const supplierAddress = String(secrets.anafCompanyAddress || 'Calea Borșului nr. 45, Oradea').trim()
  const supplierRegCom = String(secrets.anafRegCom || 'J05/1142/2018').trim()
  const iban = extractPureIban(enrichedInv.companyIban || secrets.anafCompanyIban || '')

  const curr = enrichedInv.currency || 'EUR'
  const lines = normalizeInvoiceLines(enrichedInv.lines, enrichedInv)
  const net = round2(lines.reduce((s, l) => s + Number(l.total || 0), 0))
  const vatAmt = round2(
    lines.reduce((s, l) => s + round2((Number(l.total || 0) * Number(l.vatRate || 0)) / 100), 0)
  )
  const gross = round2(net + vatAmt)
  const isRo = Boolean(enrichedInv.isDomesticRo) && !enrichedInv.isReverseCharge

  const taxMap = new Map()
  for (const l of lines) {
    const rate = Number(l.vatRate || 0)
    const cur = taxMap.get(rate) || { taxable: 0, tax: 0 }
    cur.taxable = round2(cur.taxable + Number(l.total || 0))
    cur.tax = round2(cur.tax + round2((Number(l.total || 0) * rate) / 100))
    taxMap.set(rate, cur)
  }

  const taxSubtotalsXml = Array.from(taxMap.entries())
    .map(([rate, vals]) => {
      const catId = rate > 0 ? 'S' : isRo ? 'Z' : 'AE'
      const exemptTag =
        catId === 'AE'
          ? '\n        <cbc:TaxExemptionReasonCode>VATEX-EU-AE</cbc:TaxExemptionReasonCode>'
          : ''
      return `    <cac:TaxSubtotal>
      <cbc:TaxableAmount currencyID="${escapeXml(curr)}">${vals.taxable.toFixed(2)}</cbc:TaxableAmount>
      <cbc:TaxAmount currencyID="${escapeXml(curr)}">${vals.tax.toFixed(2)}</cbc:TaxAmount>
      <cac:TaxCategory>
        <cbc:ID>${catId}</cbc:ID>
        <cbc:Percent>${rate}</cbc:Percent>${exemptTag}
        <cac:TaxScheme><cbc:ID>VAT</cbc:ID></cac:TaxScheme>
      </cac:TaxCategory>
    </cac:TaxSubtotal>`
    })
    .join('\n')

  const invoiceLinesXml = lines
    .map((l, idx) => {
      const rate = Number(l.vatRate || 0)
      const catId = rate > 0 ? 'S' : isRo ? 'Z' : 'AE'
      return `  <cac:InvoiceLine>
    <cbc:ID>${idx + 1}</cbc:ID>
    <cbc:InvoicedQuantity unitCode="C62">${Number(l.quantity || 1)}</cbc:InvoicedQuantity>
    <cbc:LineExtensionAmount currencyID="${escapeXml(curr)}">${Number(l.total || 0).toFixed(2)}</cbc:LineExtensionAmount>
    <cac:Item>
      <cbc:Name>${escapeXml(l.description)}</cbc:Name>
      <cac:ClassifiedTaxCategory>
        <cbc:ID>${catId}</cbc:ID>
        <cbc:Percent>${rate}</cbc:Percent>
        <cac:TaxScheme><cbc:ID>VAT</cbc:ID></cac:TaxScheme>
      </cac:ClassifiedTaxCategory>
    </cac:Item>
    <cac:Price>
      <cbc:PriceAmount currencyID="${escapeXml(curr)}">${Number(l.unitPrice || 0).toFixed(2)}</cbc:PriceAmount>
    </cac:Price>
  </cac:InvoiceLine>`
    })
    .join('\n')

  const ibanXml = iban
    ? `\n  <cac:PaymentMeans>\n    <cbc:PaymentMeansCode>30</cbc:PaymentMeansCode>\n    <cac:PayeeFinancialAccount><cbc:ID>${escapeXml(iban)}</cbc:ID></cac:PayeeFinancialAccount>\n  </cac:PaymentMeans>`
    : ''

  return `<?xml version="1.0" encoding="UTF-8"?>
<Invoice xmlns="urn:oasis:names:specification:ubl:schema:xsd:Invoice-2"
         xmlns:cac="urn:oasis:names:specification:ubl:schema:xsd:CommonAggregateComponents-2"
         xmlns:cbc="urn:oasis:names:specification:ubl:schema:xsd:CommonBasicComponents-2">
  <cbc:CustomizationID>urn:cen.eu:en16931:2017#compliant#urn:efactura.mfinante.ro:CIUS-RO:1.0.1</cbc:CustomizationID>
  <cbc:ID>${escapeXml(enrichedInv.invoiceNo)}</cbc:ID>
  <cbc:IssueDate>${escapeXml(enrichedInv.issueDate)}</cbc:IssueDate>
  <cbc:DueDate>${escapeXml(enrichedInv.dueDate)}</cbc:DueDate>
  <cbc:InvoiceTypeCode>${enrichedInv.docType === 'storno' ? '381' : '380'}</cbc:InvoiceTypeCode>
  <cbc:Note>${escapeXml(enrichedInv.notes || `Cursa: ${enrichedInv.tripRef || '—'} · Ruta: ${enrichedInv.route || '—'}${enrichedInv.uitCode ? ` · UIT: ${enrichedInv.uitCode}` : ''}`)}</cbc:Note>
  <cbc:DocumentCurrencyCode>${escapeXml(curr)}</cbc:DocumentCurrencyCode>${isRo ? '\n  <cbc:TaxCurrencyCode>RON</cbc:TaxCurrencyCode>' : ''}
  <cac:AccountingSupplierParty>
    <cac:Party>
      <cac:PostalAddress>
        <cbc:StreetName>${escapeXml(supplierAddress)}</cbc:StreetName>
        <cbc:CityName>Oradea</cbc:CityName>
        <cbc:CountrySubentity>RO-BH</cbc:CountrySubentity>
        <cac:Country><cbc:IdentificationCode>RO</cbc:IdentificationCode></cac:Country>
      </cac:PostalAddress>
      <cac:PartyTaxScheme>
        <cbc:CompanyID>${escapeXml(supplierVat)}</cbc:CompanyID>
        <cac:TaxScheme><cbc:ID>VAT</cbc:ID></cac:TaxScheme>
      </cac:PartyTaxScheme>
      <cac:PartyLegalEntity>
        <cbc:RegistrationName>${escapeXml(supplierName)}</cbc:RegistrationName>
        <cbc:CompanyID>${escapeXml(supplierRegCom)}</cbc:CompanyID>
      </cac:PartyLegalEntity>
    </cac:Party>
  </cac:AccountingSupplierParty>
  <cac:AccountingCustomerParty>
    <cac:Party>
      <cac:PostalAddress>
        <cbc:StreetName>${escapeXml(enrichedInv.clientAddress || (isRo ? 'Romania' : 'EU Hub'))}</cbc:StreetName>
        <cbc:CityName>${escapeXml(enrichedInv.clientCity || (isRo ? 'Romania' : 'EU Logistics Hub'))}</cbc:CityName>
        <cac:Country><cbc:IdentificationCode>${escapeXml(enrichedInv.clientCountry || (isRo ? 'RO' : 'DE'))}</cbc:IdentificationCode></cac:Country>
      </cac:PostalAddress>${enrichedInv.clientVat ? `\n      <cac:PartyTaxScheme>\n        <cbc:CompanyID>${escapeXml(enrichedInv.clientVat)}</cbc:CompanyID>\n        <cac:TaxScheme><cbc:ID>VAT</cbc:ID></cac:TaxScheme>\n      </cac:PartyTaxScheme>` : ''}
      <cac:PartyLegalEntity>
        <cbc:RegistrationName>${escapeXml(enrichedInv.client)}</cbc:RegistrationName>${enrichedInv.clientRegCom ? `\n        <cbc:CompanyID>${escapeXml(enrichedInv.clientRegCom)}</cbc:CompanyID>` : ''}
      </cac:PartyLegalEntity>
    </cac:Party>
  </cac:AccountingCustomerParty>${ibanXml}
  <cac:TaxTotal>
    <cbc:TaxAmount currencyID="${escapeXml(curr)}">${vatAmt.toFixed(2)}</cbc:TaxAmount>
${taxSubtotalsXml}
  </cac:TaxTotal>
  <cac:LegalMonetaryTotal>
    <cbc:LineExtensionAmount currencyID="${escapeXml(curr)}">${net.toFixed(2)}</cbc:LineExtensionAmount>
    <cbc:TaxExclusiveAmount currencyID="${escapeXml(curr)}">${net.toFixed(2)}</cbc:TaxExclusiveAmount>
    <cbc:TaxInclusiveAmount currencyID="${escapeXml(curr)}">${gross.toFixed(2)}</cbc:TaxInclusiveAmount>
    <cbc:PayableAmount currencyID="${escapeXml(curr)}">${gross.toFixed(2)}</cbc:PayableAmount>
  </cac:LegalMonetaryTotal>
${invoiceLinesXml}
</Invoice>`
}

export function buildPoliteFinanceEmailHtml({
  kind = 'invoice',
  companyName = 'BLUE TRANS SPEDITION SRL',
  companyCif = 'RO31894510',
  companyIban = '',
  clientName = '',
  invoiceNo = '',
  issueDate = '',
  dueDate = '',
  currency = 'EUR',
  totalAmount = 0,
  paidAmount = 0,
  remainingAmount = 0,
  daysDelta = 0,
  route = '',
  portalUrl = '',
  customMessage = '',
  openInvoices = [],
}) {
  const isOverdue = (kind === 'reminder' && daysDelta > 0) || kind === 'summons'
  const badgeColor = isOverdue ? '#d70015' : kind === 'balance_confirm' ? '#b45309' : '#0066cc'
  const badgeLabel =
    kind === 'summons'
      ? 'NOTIFICARE / SOMAȚIE DE PLATĂ'
      : kind === 'balance_confirm'
        ? 'EXTRAS & CONFIRMARE DE SOLD'
        : kind === 'portal_invite'
          ? 'PORTAL CLIENT SELF-SERVICE'
          : kind === 'reminder'
            ? daysDelta > 0
              ? 'MEMENTO PLATĂ RESTANTĂ'
              : 'REAMINTIRE SCADENȚĂ'
            : 'FACTURĂ TRANSPORT'

  const titleText =
    kind === 'balance_confirm' || kind === 'summons' || kind === 'portal_invite'
      ? `Situație cont — ${clientName}`
      : `Factura ${invoiceNo}`

  let leadCopy = customMessage
  if (!leadCopy) {
    if (kind === 'reminder') {
      leadCopy =
        daysDelta > 0
          ? `Vă transmitem o reamintire politicoasă privind factura ${invoiceNo}, a cărei scadență (${dueDate}) a fost depășită cu ${daysDelta} ${daysDelta === 1 ? 'zi' : 'zile'}.`
          : daysDelta === 0
            ? `Vă reamintim cu amabilitate că factura ${invoiceNo} are scadența astăzi (${dueDate}).`
            : `Vă reamintim cu amabilitate că factura ${invoiceNo} are scadența apropiată la data de ${dueDate}.`
    } else if (kind === 'balance_confirm') {
      leadCopy = `Vă transmitem extrasul de confirmare sold la data curentă pentru colaborarea cu ${companyName}.`
    } else if (kind === 'summons') {
      leadCopy = `Conform evidențelor noastre contabile, înregistrați facturi restante neîncasate. Vă rugăm să dispuneți achitarea soldului restant în cel mai scurt timp.`
    } else if (kind === 'portal_invite') {
      leadCopy = `Am activat portalul dvs. dedicat de client unde puteți consulta facturile, descărca XML e-Factura / documentele și achita rapid prin cod QR bancar.`
    } else {
      leadCopy = `Vă transmitem detaliile facturii ${invoiceNo}${route ? ` aferente transportului ${route}` : ''}.`
    }
  }

  const openListHtml =
    Array.isArray(openInvoices) && openInvoices.length > 0
      ? `<table style="width:100%;border-collapse:collapse;margin:14px 0;font-size:12.5px;">
          <thead>
            <tr style="background:#f5f5f7;color:#636366;text-align:left;">
              <th style="padding:8px;border-bottom:1px solid #e5e5ea;">Factură</th>
              <th style="padding:8px;border-bottom:1px solid #e5e5ea;">Scadență</th>
              <th style="padding:8px;border-bottom:1px solid #e5e5ea;text-align:right;">Rest plată</th>
            </tr>
          </thead>
          <tbody>
            ${openInvoices
              .slice(0, 12)
              .map(
                (r) => `<tr>
                  <td style="padding:8px;border-bottom:1px solid #f0f0f3;font-weight:600;">${escapeHtml(r.invoiceNo)}</td>
                  <td style="padding:8px;border-bottom:1px solid #f0f0f3;">${escapeHtml(r.dueDate)}${r.daysDelta > 0 ? ` <span style="color:#d70015;">(+${r.daysDelta}z)</span>` : ''}</td>
                  <td style="padding:8px;border-bottom:1px solid #f0f0f3;text-align:right;font-weight:700;">${Number(r.remainingAmount || 0).toFixed(2)} ${escapeHtml(r.currency || currency)}</td>
                </tr>`
              )
              .join('')}
          </tbody>
        </table>`
      : ''

  const portalBtnHtml = portalUrl
    ? `<div style="margin:20px 0 8px 0;">
         <a href="${escapeHtml(portalUrl)}" style="display:inline-block;background:#007AFF;color:#ffffff;text-decoration:none;font-weight:600;font-size:13.5px;padding:11px 20px;border-radius:9999px;">Deschide Portalul Tău de Facturi</a>
       </div>`
    : ''

  return `<div style="font-family:-apple-system,BlinkMacSystemFont,'SF Pro Text','Segoe UI',sans-serif;max-width:600px;margin:0 auto;padding:28px;background:#ffffff;border:1px solid #e5e5ea;border-radius:16px;color:#1d1d1f;">
    <div style="font-size:11px;font-weight:700;letter-spacing:0.06em;text-transform:uppercase;color:${badgeColor};margin-bottom:6px;">
      ${escapeHtml(badgeLabel)}
    </div>
    <h2 style="margin:0 0 14px 0;font-size:20px;font-weight:700;color:#1d1d1f;">${escapeHtml(titleText)}</h2>
    <p style="font-size:14px;line-height:1.55;color:#3a3a3c;margin:0 0 16px 0;">
      Stimate partener <strong>${escapeHtml(clientName)}</strong>,<br/><br/>
      ${escapeHtml(leadCopy)}
    </p>
    ${
      invoiceNo
        ? `<div style="background:#f5f5f7;border-radius:12px;padding:15px 16px;margin-bottom:16px;font-size:13.5px;">
            <div style="display:flex;justify-content:space-between;margin-bottom:6px;"><span style="color:#636366;">Document:</span><strong>${escapeHtml(invoiceNo)}</strong></div>
            ${issueDate ? `<div style="display:flex;justify-content:space-between;margin-bottom:6px;"><span style="color:#636366;">Emisă la:</span><strong>${escapeHtml(issueDate)}</strong></div>` : ''}
            ${dueDate ? `<div style="display:flex;justify-content:space-between;margin-bottom:6px;"><span style="color:#636366;">Scadență:</span><strong>${escapeHtml(dueDate)}</strong></div>` : ''}
            ${paidAmount > 0.01 ? `<div style="display:flex;justify-content:space-between;margin-bottom:6px;"><span style="color:#636366;">Încasat până acum:</span><strong>${Number(paidAmount).toFixed(2)} ${escapeHtml(currency)}</strong></div>` : ''}
            <div style="display:flex;justify-content:space-between;"><span style="color:#636366;">Rest de plată:</span><strong style="font-size:15px;color:#1d1d1f;">${Number(remainingAmount || totalAmount || 0).toFixed(2)} ${escapeHtml(currency)}</strong></div>
            ${companyIban ? `<div style="margin-top:8px;padding-top:8px;border-top:1px solid rgba(0,0,0,0.08);font-size:12.5px;color:#48484a;">IBAN (${escapeHtml(companyName)}): <strong>${escapeHtml(companyIban)}</strong></div>` : ''}
          </div>`
        : ''
    }
    ${openListHtml}
    ${portalBtnHtml}
    <p style="font-size:12.5px;line-height:1.5;color:#636366;margin:16px 0 0 0;">
      Dacă plata a fost deja efectuată, vă mulțumim și vă rugăm să ignorați acest mesaj.
    </p>
    <div style="margin-top:20px;padding-top:14px;border-top:1px solid #e5e5ea;font-size:12px;color:#8e8e93;">
      <strong style="color:#1d1d1f;">${escapeHtml(companyName)}</strong> · CUI ${escapeHtml(companyCif)}
    </div>
  </div>`
}

export async function dispatchFinanceEmail({
  ws,
  kind = 'invoice',
  toEmail,
  toName = '',
  ccEmail = '',
  subject,
  htmlContent,
  textFallback = '',
  invoiceNo = '',
  xmlAttachmentName = '',
  xmlAttachmentContent = '',
  sentBy = 'Sistem',
}) {
  normalizeFinanceWorkspaceState(ws)
  const cleanTo = sanitizeEmailHeader(toEmail, 254)
  if (!isValidEmailAddress(cleanTo)) {
    throw new Error('Adresa de email a destinatarului este invalidă sau lipsește.')
  }
  const cleanCc = ccEmail && isValidEmailAddress(ccEmail) ? sanitizeEmailHeader(ccEmail, 254) : ''
  const cleanSubject = sanitizeEmailHeader(subject || 'Notificare Blue Trans Spedition', 200)
  const secrets = ws.integrationSecrets || {}
  const companyName = String(secrets.anafCompanyName || 'BLUE TRANS SPEDITION SRL').trim()
  const resendKey = String(secrets.resendApiKey || process.env.RESEND_API_KEY || '').trim()
  const brevoKey = String(secrets.brevoApiKey || process.env.BREVO_API_KEY || '').trim()
  const senderEmail =
    sanitizeEmailHeader(
      secrets.senderEmail || process.env.SENDER_EMAIL || process.env.BREVO_SENDER_EMAIL || 'dispecerat@bluetrans.ro',
      180
    ) || 'dispecerat@bluetrans.ro'

  let deliveryMode = 'outbox_local'
  let status = 'outbox_local'
  let providerStatus = 'Salvat în Jurnal Emailuri (fără cheie Resend/Brevo configurată)'
  let messageId = ''

  if (resendKey) {
    try {
      const payload = {
        from: `${sanitizeEmailHeader(companyName, 80)} <${senderEmail}>`,
        to: [cleanTo],
        ...(cleanCc ? { cc: [cleanCc] } : {}),
        subject: cleanSubject,
        html: htmlContent,
        ...(textFallback ? { text: textFallback } : {}),
      }
      if (xmlAttachmentName && xmlAttachmentContent) {
        payload.attachments = [
          {
            filename: sanitizeEmailHeader(xmlAttachmentName, 120),
            content: Buffer.from(xmlAttachmentContent, 'utf8').toString('base64'),
          },
        ]
      }
      const res = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${resendKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(payload),
        signal: AbortSignal.timeout(8000),
      })
      const json = await res.json().catch(() => ({}))
      if (res.ok) {
        deliveryMode = 'resend_live'
        status = 'trimis'
        messageId = String(json?.id || '')
        providerStatus = `Trimis live prin Resend (${messageId || 'OK'})`
      } else {
        status = 'eroare'
        providerStatus = `Resend HTTP ${res.status}: ${json?.message || 'eroare'}`
      }
    } catch (err) {
      status = 'eroare'
      providerStatus = `Resend offline: ${err instanceof Error ? err.message : 'eroare'}`
    }
  } else if (brevoKey) {
    try {
      const payload = {
        sender: { name: sanitizeEmailHeader(companyName, 80), email: senderEmail },
        to: [{ email: cleanTo, name: sanitizeEmailHeader(toName || cleanTo, 120) }],
        ...(cleanCc ? { cc: [{ email: cleanCc }] } : {}),
        subject: cleanSubject,
        htmlContent,
      }
      if (xmlAttachmentName && xmlAttachmentContent) {
        payload.attachment = [
          {
            name: sanitizeEmailHeader(xmlAttachmentName, 120),
            content: Buffer.from(xmlAttachmentContent, 'utf8').toString('base64'),
          },
        ]
      }
      const res = await fetch('https://api.brevo.com/v3/smtp/email', {
        method: 'POST',
        headers: {
          'api-key': brevoKey,
          'Content-Type': 'application/json',
          Accept: 'application/json',
        },
        body: JSON.stringify(payload),
        signal: AbortSignal.timeout(8000),
      })
      const json = await res.json().catch(() => ({}))
      if (res.ok) {
        deliveryMode = 'brevo_live'
        status = 'trimis'
        messageId = String(json?.messageId || '')
        providerStatus = `Trimis live prin Brevo (${messageId || 'OK'})`
      } else {
        status = 'eroare'
        providerStatus = `Brevo HTTP ${res.status}: ${json?.message || 'eroare'}`
      }
    } catch (err) {
      status = 'eroare'
      providerStatus = `Brevo offline: ${err instanceof Error ? err.message : 'eroare'}`
    }
  }

  const logEntry = {
    id: `eml-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`,
    at: new Date().toISOString(),
    kind,
    invoiceNo: String(invoiceNo || ''),
    recipientEmail: cleanTo,
    recipientName: String(toName || ''),
    ccEmail: cleanCc || undefined,
    subject: cleanSubject,
    status,
    deliveryMode,
    providerStatus,
    messageId: messageId || undefined,
    sentBy: String(sentBy || 'Sistem'),
    htmlPreview: String(htmlContent || '').slice(0, 12000),
  }
  ws.financeEmailLogs = [logEntry, ...(ws.financeEmailLogs || [])].slice(0, 150)

  const outboxEntry = {
    id: logEntry.id,
    at: logEntry.at,
    channel: 'email',
    to: cleanTo,
    subject: cleanSubject,
    messagePreview: String(textFallback || cleanSubject).slice(0, 260),
    deliveryMode,
    providerStatus,
  }
  ws.outbox = [outboxEntry, ...(ws.outbox || [])].slice(0, 100)

  return logEntry
}

export function getOrCreateClientPortalLinkRecord(ws, { clientId = '', clientName = '', clientVat = '', clientEmail = '', clientPhone = '', createdBy = 'Admin' }) {
  normalizeFinanceWorkspaceState(ws)
  const matched = findMatchingClientForNameOrVat(ws.clients || [], clientName, clientVat, clientId)
  const resolvedId = matched?.id || String(clientId || '').trim()
  const resolvedName = matched?.name || String(clientName || '').trim()
  const resolvedVat = matched?.vatCode || String(clientVat || '').trim()
  const resolvedEmail = String(clientEmail || matched?.email || '').trim()
  const resolvedPhone = String(clientPhone || matched?.phone || '').trim()
  if (!resolvedName && !resolvedId) {
    throw new Error('Clientul trebuie selectat pentru generarea linkului personalizat.')
  }

  const existing = (ws.clientPortalLinks || []).find(
    (l) =>
      (resolvedId && l.clientId === resolvedId) ||
      (resolvedVat && l.clientVat && l.clientVat.toUpperCase() === resolvedVat.toUpperCase()) ||
      normalizeCompanyNameKey(l.clientName) === normalizeCompanyNameKey(resolvedName)
  )
  if (existing) {
    if (resolvedEmail && !existing.clientEmail) existing.clientEmail = resolvedEmail
    if (resolvedPhone && !existing.clientPhone) existing.clientPhone = resolvedPhone
    if (resolvedId && !existing.clientId) existing.clientId = resolvedId
    return existing
  }

  const created = {
    id: `cp-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`,
    clientId: resolvedId,
    clientName: resolvedName || resolvedVat,
    clientVat: resolvedVat,
    clientEmail: resolvedEmail,
    clientPhone: resolvedPhone,
    token: generateSecurePortalToken(),
    isEnabled: true,
    allowXmlDownload: true,
    accessCount: 0,
    lastAccessedAt: null,
    createdAt: new Date().toISOString(),
    createdBy: String(createdBy || 'Admin'),
  }
  ws.clientPortalLinks = [created, ...(ws.clientPortalLinks || [])]
  return created
}

export async function runAutomatedRemindersForWorkspace(ws, { bnrRateEur = 5.0, baseUrl = '', forceManualStage = false } = {}) {
  normalizeFinanceWorkspaceState(ws)
  const cfg = ws.financeReminderConfig
  if (!cfg.enabled && !forceManualStage) {
    return { checked: 0, sent: 0, skipped: 0, logs: [] }
  }

  const snap = buildReceivablesSnapshot(ws, bnrRateEur)
  const today = snap.today
  const beforeDays = Math.max(0, Number(cfg.remindBeforeDays ?? 2))
  const overdueDays = String(cfg.overdueDaysCsv || '3,7,15,30')
    .split(',')
    .map((s) => parseInt(s.trim(), 10))
    .filter((n) => Number.isFinite(n) && n > 0)

  const sentSet = new Set(
    (ws.financeReminderLogs || [])
      .filter((l) => l && (l.status === 'trimis' || l.status === 'outbox_local'))
      .map((l) => `${l.invoiceNo}:${l.stageKey}`)
  )

  const secrets = ws.integrationSecrets || {}
  const companyName = String(secrets.anafCompanyName || 'BLUE TRANS SPEDITION SRL').trim()
  const companyCif = String(secrets.anafCompanyCif || 'RO31894510').trim()
  const companyIban = extractPureIban(secrets.anafCompanyIban || '') || String(secrets.anafCompanyIban || '')
  const ccAcc = cfg.ccAccountant && isValidEmailAddress(cfg.accountantEmail) ? cfg.accountantEmail : ''

  let checked = 0
  let sent = 0
  let skipped = 0
  const logs = []

  for (const inv of snap.enrichedInvoices) {
    if (
      inv.docType === 'proforma' ||
      inv.docType === 'storno' ||
      inv.paymentState === 'paid' ||
      inv.paymentState === 'cancelled' ||
      inv.remainingAmount <= 0.05 ||
      /ciorn|draft/i.test(String(inv.status || ''))
    ) {
      continue
    }
    checked += 1

    let stageKey = null
    if (beforeDays > 0 && inv.daysDelta === -beforeDays) {
      stageKey = `before_${beforeDays}`
    } else if (inv.daysDelta > 0 && overdueDays.includes(inv.daysDelta)) {
      stageKey = `overdue_${inv.daysDelta}`
    } else if (forceManualStage && inv.daysDelta > 0) {
      stageKey = `batch_overdue_${today}`
    }

    if (!stageKey || sentSet.has(`${inv.invoiceNo}:${stageKey}`)) {
      skipped += 1
      continue
    }
    if (!isValidEmailAddress(inv.clientEmail)) {
      skipped += 1
      continue
    }

    let portalUrl = ''
    try {
      const linkRec = getOrCreateClientPortalLinkRecord(ws, {
        clientId: inv.clientId,
        clientName: inv.client,
        clientVat: inv.clientVat,
        clientEmail: inv.clientEmail,
        clientPhone: inv.clientPhone,
        createdBy: 'Auto-Reminder',
      })
      if (linkRec.isEnabled && baseUrl) {
        portalUrl = `${baseUrl.replace(/\/+$/, '')}/portal-client/${encodeURIComponent(linkRec.token)}`
      }
    } catch {
      // optional link
    }

    const htmlContent = buildPoliteFinanceEmailHtml({
      kind: 'reminder',
      companyName,
      companyCif,
      companyIban,
      clientName: inv.client,
      invoiceNo: inv.invoiceNo,
      issueDate: inv.issueDate,
      dueDate: inv.dueDate,
      currency: inv.currency,
      totalAmount: inv.grossTotal,
      paidAmount: inv.paidAmount,
      remainingAmount: inv.remainingAmount,
      daysDelta: inv.daysDelta,
      route: inv.route,
      portalUrl,
      customMessage: cfg.customFooter || '',
    })

    const subject =
      inv.daysDelta > 0
        ? `Memento plată restantă: Factura ${inv.invoiceNo} — ${companyName}`
        : `Reamintire scadență: Factura ${inv.invoiceNo} — ${companyName}`

    const entry = await dispatchFinanceEmail({
      ws,
      kind: 'reminder',
      toEmail: inv.clientEmail,
      toName: inv.client,
      ccEmail: ccAcc,
      subject,
      htmlContent,
      textFallback: `${subject} · Rest plată: ${inv.remainingAmount.toFixed(2)} ${inv.currency} · Scadență: ${inv.dueDate}`,
      invoiceNo: inv.invoiceNo,
      sentBy: 'Reminder Automat',
    })

    ws.financeReminderLogs = [
      {
        key: `${inv.invoiceNo}:${stageKey}`,
        invoiceNo: inv.invoiceNo,
        stageKey,
        recipientEmail: inv.clientEmail,
        status: entry.status,
        sentAt: entry.at,
      },
      ...(ws.financeReminderLogs || []).filter((l) => l?.key !== `${inv.invoiceNo}:${stageKey}`),
    ].slice(0, 300)

    sentSet.add(`${inv.invoiceNo}:${stageKey}`)
    sent += 1
    logs.push(entry)
  }

  // Optional Daily Owner Overdue Digest
  const digestKey = `digest_${today}`
  if (
    cfg.ownerDigestEnabled &&
    isValidEmailAddress(cfg.ownerDigestEmail) &&
    snap.kpis.overdueInvoicesCount > 0 &&
    !sentSet.has(`OWNER:${digestKey}`)
  ) {
    const overdueList = snap.enrichedInvoices.filter((i) => i.isOverdue)
    const htmlContent = buildPoliteFinanceEmailHtml({
      kind: 'balance_confirm',
      companyName,
      companyCif,
      clientName: 'Administrator Financiar',
      customMessage: `Rezumat zilnic (${today}): aveți ${snap.kpis.overdueInvoicesCount} facturi restante în valoare totală de ${snap.kpis.totalOverdueEur.toFixed(2)} EUR.`,
      openInvoices: overdueList,
    })
    const digestLog = await dispatchFinanceEmail({
      ws,
      kind: 'reminder',
      toEmail: cfg.ownerDigestEmail,
      toName: 'Administrator Financiar',
      subject: `Digest Restanțe (${today}): ${snap.kpis.overdueInvoicesCount} facturi · ${snap.kpis.totalOverdueEur.toFixed(2)} EUR`,
      htmlContent,
      sentBy: 'Owner Digest',
    })
    ws.financeReminderLogs = [
      {
        key: `OWNER:${digestKey}`,
        invoiceNo: 'OWNER',
        stageKey: digestKey,
        recipientEmail: cfg.ownerDigestEmail,
        status: digestLog.status,
        sentAt: digestLog.at,
      },
      ...(ws.financeReminderLogs || []),
    ].slice(0, 300)
    sent += 1
  }

  cfg.lastCronRunAt = new Date().toISOString()
  return { checked, sent, skipped, logs }
}

export async function buildPublicClientPortalPayload(ws, portalLink, bnrRateEur = 5.0) {
  normalizeFinanceWorkspaceState(ws)
  const snap = buildReceivablesSnapshot(ws, bnrRateEur)
  const targetClientId = String(portalLink.clientId || '')
  const targetVat = String(portalLink.clientVat || '').toUpperCase().replace(/[^A-Z0-9]/g, '')
  const targetNameNorm = normalizeCompanyNameKey(portalLink.clientName || '')

  const targetFirstToken = String(portalLink.clientName || '')
    .trim()
    .split(/[\s\-+/()]+/)[0]
    ?.toLowerCase()
    .replace(/[^a-z0-9]/g, '') || ''

  const matchedInvoices = snap.enrichedInvoices.filter((inv) => {
    if (/ciorn|draft/i.test(String(inv.status || ''))) return false
    if (targetClientId && inv.clientId && inv.clientId === targetClientId) return true
    const invVat = String(inv.clientVat || '').toUpperCase().replace(/[^A-Z0-9]/g, '')
    if (targetVat && invVat && invVat === targetVat) return true
    const invNorm = normalizeCompanyNameKey(inv.client || '')
    if (targetNameNorm && invNorm && (invNorm === targetNameNorm || invNorm.includes(targetNameNorm) || targetNameNorm.includes(invNorm))) {
      return true
    }
    // Support groupage invoices formatted as "Client A + Client B (...)"
    if (String(inv.client || '').includes('+') && targetFirstToken.length >= 6) {
      const segments = String(inv.client)
        .replace(/\([^)]*\)/g, '')
        .split('+')
        .map((s) => s.trim().split(/\s+/)[0]?.toLowerCase().replace(/[^a-z0-9]/g, '') || '')
      if (segments.includes(targetFirstToken)) return true
    }
    return false
  })

  const secrets = ws.integrationSecrets || {}
  const companyName = String(secrets.anafCompanyName || 'BLUE TRANS SPEDITION SRL').trim()
  const companyCif = String(secrets.anafCompanyCif || 'RO31894510').trim()
  const companyRegCom = String(secrets.anafRegCom || 'J05/1142/2018').trim()
  const companyAddress = String(secrets.anafCompanyAddress || 'Calea Borșului nr. 45, Oradea').trim()
  const companyIban = extractPureIban(secrets.anafCompanyIban || '') || String(secrets.anafCompanyIban || '')
  const companySwift = String(secrets.anafCompanySwift || inferBicFromIban(companyIban) || 'BTRLRO22').trim()

  const clientInvoices = await Promise.all(
    matchedInvoices.map(async (inv) => {
      let epcQrPayload = ''
      let epcQrDataUrl = ''
      if (
        companyIban &&
        inv.paymentState !== 'paid' &&
        inv.paymentState !== 'cancelled' &&
        inv.remainingAmount > 0.05
      ) {
        try {
          epcQrPayload = buildEpcQrPayload({
            iban: companyIban,
            beneficiaryName: companyName,
            bic: companySwift,
            currency: inv.currency,
            amount: inv.remainingAmount,
            invoiceNumber: inv.invoiceNo,
          })
          epcQrDataUrl = await generateEpcQrDataUrl({
            iban: companyIban,
            beneficiaryName: companyName,
            bic: companySwift,
            currency: inv.currency,
            amount: inv.remainingAmount,
            invoiceNumber: inv.invoiceNo,
          })
        } catch {
          // ignore QR if IBAN incomplete
        }
      }

      // STRICT CLIENT ISOLATION: never return internal directCostsEur, netProfitEur, or marginPct!
      return {
        invoiceNo: inv.invoiceNo,
        docType: inv.docType,
        tripRef: inv.tripRef,
        route: inv.route,
        trailerId: inv.trailerId,
        issueDate: inv.issueDate,
        dueDate: inv.dueDate,
        currency: inv.currency,
        netAmount: round2(inv.revenueEur),
        vatPct: inv.vatPct,
        vatAmount: inv.vatAmount,
        grossTotal: inv.grossTotal,
        paidAmount: inv.paidAmount,
        remainingAmount: inv.remainingAmount,
        paymentPercent: inv.paymentPercent,
        paymentState: inv.paymentState,
        isOverdue: inv.isOverdue,
        daysDelta: inv.daysDelta,
        status: inv.status,
        spvIndex: inv.spvIndex || '',
        uitCode: inv.uitCode || '',
        lines: inv.lines || [],
        notes: inv.notes || '',
        clientRegCom: inv.clientRegCom || '',
        clientAddress: inv.clientAddress || '',
        clientCity: inv.clientCity || '',
        epcQrPayload,
        epcQrDataUrl,
      }
    })
  )

  const invoiceNoSet = new Set(clientInvoices.map((i) => i.invoiceNo))
  const clientPayments = (ws.financePayments || [])
    .filter((p) => p && invoiceNoSet.has(p.invoiceNo))
    .map((p) => ({
      id: p.id,
      invoiceNo: p.invoiceNo,
      amount: p.amount,
      currency: p.currency,
      method: p.method,
      reference: p.reference,
      paidAt: p.paidAt,
    }))

  const totalOpenEur = round2(
    clientInvoices
      .filter((i) => i.docType !== 'proforma' && i.paymentState !== 'paid' && i.paymentState !== 'cancelled')
      .reduce((acc, i) => acc + (i.currency === 'EUR' ? i.remainingAmount : i.remainingAmount / (bnrRateEur || 5)), 0)
  )
  const overdueEur = round2(
    clientInvoices
      .filter((i) => i.isOverdue)
      .reduce((acc, i) => acc + (i.currency === 'EUR' ? i.remainingAmount : i.remainingAmount / (bnrRateEur || 5)), 0)
  )

  return {
    supplier: {
      companyName,
      companyCif,
      companyRegCom,
      companyAddress,
      companyIban,
      companySwift,
    },
    client: {
      name: portalLink.clientName,
      vatCode: portalLink.clientVat,
      email: portalLink.clientEmail,
      phone: portalLink.clientPhone,
      allowXmlDownload: portalLink.allowXmlDownload !== false,
    },
    summary: {
      totalInvoices: clientInvoices.length,
      openInvoicesCount: clientInvoices.filter((i) => i.paymentState !== 'paid' && i.paymentState !== 'cancelled').length,
      overdueCount: clientInvoices.filter((i) => i.isOverdue).length,
      totalOpenEur,
      overdueEur,
      paidCount: clientInvoices.filter((i) => i.paymentState === 'paid').length,
    },
    invoices: clientInvoices,
    payments: clientPayments,
  }
}
