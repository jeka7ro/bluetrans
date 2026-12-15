import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  Calculator,
  ChevronDown,
  ChevronUp,
  Eye,
  EyeOff,
  Loader2,
  Mail,
  Plus,
  Save,
  Search,
  Send,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import {
  apiSendFinanceEmail,
  apiUpsertFinanceInvoice,
  apiVerifyClient,
  type EnrichedFinanceInvoice,
  type FinanceDocType,
  type FinanceInvoiceLine,
  type FinanceOverviewPayload,
  type IntegrationStatusPayload,
  type TmsWorkspacePayload,
} from '../data/tmsSyncClient';
import {
  FinancePrintablePreviewModal,
  type PrintableInvoiceSheetData,
} from './FinancePrintableInvoiceSheet';

export interface EmitInvoiceClientOption {
  id: string;
  name: string;
  countryCode: string;
  vatCode: string;
  regCom?: string;
  email?: string;
  phone?: string;
  address?: string;
  paymentTermDays?: number;
}

export interface EmitInvoiceTrailerOption {
  id: string;
  tractorId: string;
  driver1: { name: string };
}

interface FinanceEmitInvoiceViewProps {
  authToken: string;
  tenantId: string;
  clientsList: EmitInvoiceClientOption[];
  trailers: EmitInvoiceTrailerOption[];
  legalProfile?: IntegrationStatusPayload['legalProfile'];
  companyName: string;
  companyVat: string;
  companyCity: string;
  bnrRateEur: number;
  initialDocType?: FinanceDocType;
  editingInvoice?: EnrichedFinanceInvoice | null;
  stornoSourceInvoice?: EnrichedFinanceInvoice | null;
  defaultSeqPrefix?: string;
  defaultNextNum?: number;
  onCancel: () => void;
  onSaved: (res: {
    invoice?: EnrichedFinanceInvoice;
    overview?: FinanceOverviewPayload;
    workspace?: TmsWorkspacePayload;
    message: string;
  }) => void;
  onNotify: (msg: string) => void;
}

const EU_COUNTRIES = new Set([
  'AT', 'BE', 'BG', 'CY', 'CZ', 'DE', 'DK', 'EE', 'ES', 'FI',
  'FR', 'GR', 'HR', 'HU', 'IE', 'IT', 'LT', 'LU', 'LV', 'MT',
  'NL', 'PL', 'PT', 'SE', 'SI', 'SK',
]);

const REVERSE_CHARGE_TEXT =
  'VAT reverse charge – VAT to be accounted for by the recipient in accordance with Article 196 of Council Directive 2006/112/EC';

const VAT_RATES = [21, 19, 11, 9, 5, 0];
const UNITS = ['cursa', 'km', 't', 'buc', 'ore', 'luni', 'servicii', 'palet'];

const inputCls =
  'w-full h-9 px-3 text-[16px] md:text-[13px] border border-white/15 bg-black/25 dark:bg-[#2c2c2e] rounded-xl text-white placeholder:text-white/40 focus:outline-none focus:border-[#007AFF] transition-colors [data-theme="light"]:bg-[#f2f2f7] [data-theme="light"]:border-black/10 [data-theme="light"]:text-[#1d1d1f] [data-theme="light"]:placeholder:text-[#8e8e93]';
const labelCls = 'block text-[12px] font-medium text-white/65 [data-theme="light"]:text-[#6e6e73] mb-1';

function makeLine(overrides: Partial<FinanceInvoiceLine> = {}): FinanceInvoiceLine {
  const qty = Number(overrides.quantity ?? 1);
  const price = Number(overrides.unitPrice ?? 0);
  return {
    id: overrides.id || `ln-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    code: overrides.code || '',
    description: overrides.description ?? '',
    unit: overrides.unit || 'cursa',
    quantity: Number.isFinite(qty) ? qty : 1,
    unitPrice: Number.isFinite(price) ? price : 0,
    vatRate: Number.isFinite(Number(overrides.vatRate)) ? Number(overrides.vatRate) : 21,
    total: Math.round(qty * price * 100) / 100,
  };
}

function addDaysIsoLocal(iso: string, days: number): string {
  const d = new Date(`${iso}T12:00:00Z`);
  if (Number.isNaN(d.getTime())) return iso;
  d.setUTCDate(d.getUTCDate() + Math.max(0, days));
  return d.toISOString().slice(0, 10);
}

export const FinanceEmitInvoiceView: React.FC<FinanceEmitInvoiceViewProps> = ({
  authToken,
  tenantId,
  clientsList,
  trailers,
  legalProfile,
  companyName,
  companyVat,
  companyCity,
  bnrRateEur,
  initialDocType = 'invoice',
  editingInvoice = null,
  stornoSourceInvoice = null,
  defaultSeqPrefix = 'BTS',
  defaultNextNum = 4422,
  onCancel,
  onSaved,
  onNotify,
}) => {
  const sourceInv = editingInvoice || stornoSourceInvoice || null;
  const isEditMode = Boolean(editingInvoice);

  const [docType, setDocType] = useState<FinanceDocType>(
    editingInvoice?.docType || (stornoSourceInvoice ? 'storno' : initialDocType)
  );

  // Series & Număr
  const yearNow = new Date().getFullYear();
  const initialPrefix = useMemo(() => {
    if (editingInvoice?.series) return editingInvoice.series;
    if (stornoSourceInvoice) return 'STR';
    if (initialDocType === 'proforma') return 'PROF';
    if (initialDocType === 'reinvoice') return 'REF';
    if (initialDocType === 'storno') return 'STR';
    return defaultSeqPrefix || 'BTS';
  }, [editingInvoice?.series, stornoSourceInvoice, initialDocType, defaultSeqPrefix]);

  const [series, setSeries] = useState<string>(initialPrefix);
  const [invoiceNumPart, setInvoiceNumPart] = useState<string>(() => {
    if (editingInvoice?.invoiceNo) {
      const escaped = initialPrefix.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      return editingInvoice.invoiceNo.replace(new RegExp(`^${escaped}[\\s-]*`, 'i'), '');
    }
    return `${yearNow}-${String(defaultNextNum).padStart(4, '0')}`;
  });

  const fullInvoiceNo = useMemo(() => {
    const s = series.trim().toUpperCase().replace(/[^A-Z0-9-]/g, '');
    const n = invoiceNumPart.trim();
    if (!s) return n;
    if (!n) return `${s}-${yearNow}-0001`;
    if (n.toUpperCase().startsWith(s)) return n;
    return `${s}-${n}`;
  }, [series, invoiceNumPart, yearNow]);

  const [issueDate, setIssueDate] = useState<string>(
    () => editingInvoice?.issueDate || new Date().toISOString().slice(0, 10)
  );
  const [dueDate, setDueDate] = useState<string>(
    () => editingInvoice?.dueDate || addDaysIsoLocal(new Date().toISOString().slice(0, 10), 30)
  );
  const [currency, setCurrency] = useState<'EUR' | 'RON' | 'USD' | 'GBP'>(
    (sourceInv?.currency as 'EUR' | 'RON' | 'USD' | 'GBP') || 'EUR'
  );
  const [bnrRate, setBnrRate] = useState<string>(
    String(sourceInv?.bnrRateUsed || bnrRateEur || 5.34)
  );
  const [companyIban, setCompanyIban] = useState<string>(
    sourceInv?.companyIban || legalProfile?.ibanEur || ''
  );

  // Client
  const [clientId, setClientId] = useState<string>(sourceInv?.clientId || '');
  const [clientVat, setClientVat] = useState<string>(sourceInv?.clientVat || '');
  const [clientName, setClientName] = useState<string>(sourceInv?.client || '');
  const [clientRegCom, setClientRegCom] = useState<string>(sourceInv?.clientRegCom || '');
  const [clientCountry, setClientCountry] = useState<string>(sourceInv?.clientCountry || 'RO');
  const [clientAddress, setClientAddress] = useState<string>(sourceInv?.clientAddress || '');
  const [clientCity, setClientCity] = useState<string>(sourceInv?.clientCity || '');
  const [clientPhone, setClientPhone] = useState<string>(sourceInv?.clientPhone || '');
  const [clientEmail, setClientEmail] = useState<string>(sourceInv?.clientEmail || '');
  const [showClientDropdown, setShowClientDropdown] = useState(false);
  const [cuiLoading, setCuiLoading] = useState(false);

  // Lines & Fiscal
  const [showCodes, setShowCodes] = useState(false);
  const [isReverseCharge, setIsReverseCharge] = useState<boolean>(() => {
    if (sourceInv?.isReverseCharge !== undefined) return Boolean(sourceInv.isReverseCharge);
    const cc = String(sourceInv?.clientCountry || '').toUpperCase();
    return Boolean(cc && cc !== 'RO' && EU_COUNTRIES.has(cc));
  });
  const [lines, setLines] = useState<FinanceInvoiceLine[]>(() => {
    if (sourceInv?.lines && sourceInv.lines.length > 0) {
      return sourceInv.lines.map((l) =>
        makeLine({
          ...l,
          unitPrice: Math.abs(Number(l.unitPrice || 0)),
        })
      );
    }
    if (sourceInv) {
      return [
        makeLine({
          description: `Transport rutier marfă ${sourceInv.route || ''} (${sourceInv.tripRef || ''})`.trim(),
          unit: 'cursa',
          quantity: 1,
          unitPrice: Math.abs(Number(sourceInv.revenueEur || 0)),
          vatRate: sourceInv.vatPct ?? (sourceInv.clientCountry === 'RO' ? 21 : 0),
        }),
      ];
    }
    return [
      makeLine({
        description: 'Transport rutier internațional marfă frigorifică',
        unit: 'cursa',
        quantity: 1,
        unitPrice: 0,
        vatRate: 21,
      }),
    ];
  });

  // FX Calculator popover
  const [showCalc, setShowCalc] = useState(false);
  const [calcForeignAmt, setCalcForeignAmt] = useState('1000');

  // Optional transport & legal fields
  const [showOptional, setShowOptional] = useState(false);
  const [trailerId, setTrailerId] = useState<string>(
    sourceInv?.trailerId || trailers[0]?.id || 'BH 67 STS'
  );
  const [tripRef, setTripRef] = useState<string>(sourceInv?.tripRef || '');
  const [route, setRoute] = useState<string>(sourceInv?.route || 'Oradea → Rotterdam');
  const [uitCode, setUitCode] = useState<string>(sourceInv?.uitCode || '');
  const [directCostsEur, setDirectCostsEur] = useState<string>(
    String(sourceInv?.directCostsEur ?? 0)
  );
  const [delegat, setDelegat] = useState<string>(sourceInv?.delegat || '');
  const [carteIdentitate, setCarteIdentitate] = useState<string>(sourceInv?.carteIdentitate || '');
  const [autoPlate, setAutoPlate] = useState<string>(
    sourceInv?.autoPlate ||
      trailers.find((t) => t.id === (sourceInv?.trailerId || trailers[0]?.id))?.tractorId.split(' (')[0] ||
      ''
  );
  const [numarAviz, setNumarAviz] = useState<string>(sourceInv?.numarAviz || '');
  const [numarContract, setNumarContract] = useState<string>(sourceInv?.numarContract || '');
  const [dataContract, setDataContract] = useState<string>(sourceInv?.dataContract || '');
  const [intocmitDe, setIntocmitDe] = useState<string>(sourceInv?.intocmitDe || '');
  const [notes, setNotes] = useState<string>(
    stornoSourceInvoice
      ? `Stornare factură ${stornoSourceInvoice.invoiceNo}`
      : editingInvoice?.notes || ''
  );

  // Toggles & UI states
  const [includeBnrNote, setIncludeBnrNote] = useState<boolean>(currency !== 'RON');
  const [sendEmailNow, setSendEmailNow] = useState<boolean>(false);
  const [savingMode, setSavingMode] = useState<'draft' | 'sent' | null>(null);
  const [previewData, setPreviewData] = useState<PrintableInvoiceSheetData | null>(null);
  const [formError, setFormError] = useState<string | null>(null);

  useEffect(() => {
    if (!isEditMode && !stornoSourceInvoice) {
      if (docType === 'proforma') setSeries('PROF');
      else if (docType === 'reinvoice') setSeries('REF');
      else if (docType === 'storno') setSeries('STR');
      else setSeries(defaultSeqPrefix || 'BTS');
    }
  }, [docType, isEditMode, stornoSourceInvoice, defaultSeqPrefix]);

  const filteredClients = useMemo(() => {
    const q = clientName.trim().toLowerCase();
    if (!q) return clientsList.slice(0, 12);
    return clientsList
      .filter(
        (c) =>
          c.name.toLowerCase().includes(q) ||
          (c.vatCode || '').toLowerCase().includes(q)
      )
      .slice(0, 12);
  }, [clientsList, clientName]);

  const applyFiscalDefaultsForCountry = (country: string, vat: string) => {
    const cc = String(country || '').trim().toUpperCase();
    const v = String(vat || '').trim().toUpperCase();
    const isRo = (cc === 'RO' || (!cc && v.startsWith('RO')) || /^\d{4,}$/.test(v));
    const isEuNonRo = !isRo && (EU_COUNTRIES.has(cc) || (v.length > 2 && EU_COUNTRIES.has(v.slice(0, 2))));
    const nextReverse = isEuNonRo;
    setIsReverseCharge(nextReverse);
    setLines((prev) =>
      prev.map((l) => ({
        ...l,
        vatRate: nextReverse ? 0 : isRo ? 21 : 0,
      }))
    );
  };

  const handleSelectClient = (cli: EmitInvoiceClientOption) => {
    setClientId(cli.id);
    setClientName(cli.name);
    setClientVat(cli.vatCode || '');
    setClientRegCom(cli.regCom || '');
    const cc = (cli.countryCode || 'RO').toUpperCase();
    setClientCountry(cc);
    setClientAddress(cli.address || '');
    setClientEmail(cli.email || '');
    setClientPhone(cli.phone || '');
    if (Number.isFinite(Number(cli.paymentTermDays))) {
      setDueDate(addDaysIsoLocal(issueDate, Number(cli.paymentTermDays)));
    }
    applyFiscalDefaultsForCountry(cc, cli.vatCode || '');
    setShowClientDropdown(false);
  };

  const handleLookupCui = async (queryOverride?: string) => {
    const raw = String(queryOverride || clientVat || clientName).trim().toUpperCase();
    if (!raw || raw.length < 4 || !authToken) return;
    const localHit = clientsList.find(
      (c) => (c.vatCode || '').toUpperCase().replace(/[^A-Z0-9]/g, '') === raw.replace(/[^A-Z0-9]/g, '')
    );
    if (localHit) {
      handleSelectClient(localHit);
      onNotify(`Client preluat din bază: ${localHit.name}`);
      return;
    }
    setCuiLoading(true);
    try {
      const m = raw.match(/^([A-Z]{2})([A-Z0-9]+)$/);
      const cc = m && m[1] !== 'RO' ? m[1] : 'RO';
      const res = await apiVerifyClient(authToken, tenantId, {
        name: clientName || raw,
        vatCode: raw,
        countryCode: cc,
        skipJustRo: true,
        anafOnly: true,
      });
      if (res.ok && res.report) {
        const officialName =
          res.report.anafGeneral?.denumire ||
          res.report.euRegistry?.legalName ||
          res.report.vies?.name ||
          res.report.inputName ||
          '';
        const regComVal =
          res.report.anafGeneral?.nrRegCom ||
          res.report.euRegistry?.regNumber ||
          '';
        const addrVal =
          res.report.anafGeneral?.sediuSocialAdresa ||
          res.report.anafGeneral?.adresaCompleta ||
          res.report.euRegistry?.address ||
          res.report.vies?.address ||
          '';
        if (officialName) setClientName(officialName);
        if (regComVal) setClientRegCom(regComVal);
        if (addrVal) setClientAddress(addrVal);
        if (res.report.vatCode) setClientVat(res.report.vatCode);
        const foundCc = (res.report.countryCode || cc).toUpperCase();
        setClientCountry(foundCc);
        applyFiscalDefaultsForCountry(foundCc, res.report.vatCode || raw);
        setShowClientDropdown(false);
        onNotify(`Date fiscale preluate: ${officialName || raw}`);
      } else {
        onNotify(res.error || `Nu s-au găsit date fiscale pentru ${raw}.`);
      }
    } catch {
      onNotify('Eroare interogare registru ANAF / VIES.');
    } finally {
      setCuiLoading(false);
    }
  };

  const updateLine = (id: string, patch: Partial<FinanceInvoiceLine>) => {
    setLines((prev) =>
      prev.map((l) => {
        if (l.id !== id) return l;
        const merged = { ...l, ...patch };
        const q = Number(merged.quantity) || 0;
        const p = Number(merged.unitPrice) || 0;
        return {
          ...merged,
          total: Math.round(q * p * 100) / 100,
        };
      })
    );
  };

  const addLine = (preset?: Partial<FinanceInvoiceLine>) => {
    const defaultRate = isReverseCharge || clientCountry !== 'RO' ? 0 : 21;
    setLines((prev) => [
      ...prev,
      makeLine({
        description: preset?.description || '',
        unit: preset?.unit || 'cursa',
        quantity: preset?.quantity ?? 1,
        unitPrice: preset?.unitPrice ?? 0,
        vatRate: preset?.vatRate ?? defaultRate,
      }),
    ]);
  };

  const removeLine = (id: string) => {
    setLines((prev) => (prev.length > 1 ? prev.filter((l) => l.id !== id) : prev));
  };

  const toggleReverseCharge = (nextVal: boolean) => {
    setIsReverseCharge(nextVal);
    setLines((prev) =>
      prev.map((l) => ({
        ...l,
        vatRate: nextVal ? 0 : clientCountry === 'RO' ? 21 : 0,
      }))
    );
  };

  const { subtotal, totalVat, grossTotal, vatBreakdown } = useMemo(() => {
    const map = new Map<number, { base: number; vat: number }>();
    let sub = 0;
    let vatSum = 0;
    const sign = docType === 'storno' ? -1 : 1;
    for (const l of lines) {
      const lineTotal = Math.round((Number(l.quantity) || 0) * Math.abs(Number(l.unitPrice) || 0) * 100) / 100 * sign;
      const r = Number(l.vatRate) || 0;
      const lineVat = Math.round(((lineTotal * r) / 100) * 100) / 100;
      sub = Math.round((sub + lineTotal) * 100) / 100;
      vatSum = Math.round((vatSum + lineVat) * 100) / 100;
      const cur = map.get(r) || { base: 0, vat: 0 };
      cur.base = Math.round((cur.base + lineTotal) * 100) / 100;
      cur.vat = Math.round((cur.vat + lineVat) * 100) / 100;
      map.set(r, cur);
    }
    return {
      subtotal: sub,
      totalVat: vatSum,
      grossTotal: Math.round((sub + vatSum) * 100) / 100,
      vatBreakdown: Array.from(map.entries()).map(([rate, vals]) => ({ rate, ...vals })),
    };
  }, [lines, docType]);

  const effectiveBnr = Math.max(0.0001, Number(bnrRate) || bnrRateEur || 5.34);

  const composedNotes = useMemo(() => {
    const parts: string[] = [];
    if (notes.trim()) parts.push(notes.trim());
    if (includeBnrNote && currency !== 'RON' && !notes.toLowerCase().includes('curs')) {
      parts.push(`Curs BNR ${currency} = ${effectiveBnr.toFixed(4)} Lei (${issueDate})`);
    }
    if (autoPlate) parts.push(`Auto: ${autoPlate} / Remorcă: ${trailerId}`);
    if (delegat) parts.push(`Delegat: ${delegat}${carteIdentitate ? ` (CI: ${carteIdentitate})` : ''}`);
    if (numarAviz) parts.push(`Aviz: ${numarAviz}`);
    if (numarContract) parts.push(`Contract: ${numarContract}${dataContract ? ` din ${dataContract}` : ''}`);
    return parts.join('\n');
  }, [notes, includeBnrNote, currency, effectiveBnr, issueDate, autoPlate, trailerId, delegat, carteIdentitate, numarAviz, numarContract, dataContract]);

  const buildPreviewSheet = (): PrintableInvoiceSheetData => ({
    invoiceNo: fullInvoiceNo,
    series,
    docType,
    issueDate,
    dueDate,
    currency,
    bnrRateUsed: effectiveBnr,
    supplierName: legalProfile?.companyName || companyName,
    supplierVat: legalProfile?.companyCif || companyVat,
    supplierRegCom: legalProfile?.regCom || 'J05/1142/2018',
    supplierAddress: legalProfile?.address || 'Calea Borșului nr. 45',
    supplierCity: companyCity,
    supplierIban: companyIban,
    clientName: clientName.trim() || 'Client',
    clientVat,
    clientRegCom,
    clientCountry,
    clientAddress,
    clientCity,
    lines: lines.map((l) => {
      const sign = docType === 'storno' ? -1 : 1;
      const unitP = Math.round(Math.abs(Number(l.unitPrice) || 0) * sign * 100) / 100;
      const qty = Number(l.quantity) || 1;
      return {
        ...l,
        unitPrice: unitP,
        total: Math.round(qty * unitP * 100) / 100,
      };
    }),
    subtotal,
    vatAmount: totalVat,
    grossTotal,
    isReverseCharge,
    notes: composedNotes,
    tripRef: tripRef || 'DIRECT',
    uitCode,
  });

  const handleSave = async (saveMode: 'draft' | 'sent') => {
    setFormError(null);
    if (!clientName.trim()) {
      setFormError('Selectați sau introduceți numele clientului.');
      return;
    }
    const validLines = lines.filter((l) => l.description.trim() && Number(l.unitPrice) > 0);
    if (validLines.length === 0) {
      setFormError('Introduceți cel puțin o linie cu descriere și preț > 0.');
      return;
    }
    if (saveMode === 'sent' && sendEmailNow && (!clientEmail.trim() || !clientEmail.includes('@'))) {
      setFormError('Introduceți o adresă de email validă pentru expedierea automată către client.');
      return;
    }

    setSavingMode(saveMode);
    try {
      const res = await apiUpsertFinanceInvoice(authToken, tenantId, {
        editingInvoiceNo: editingInvoice?.invoiceNo || undefined,
        invoiceNo: isEditMode ? fullInvoiceNo : undefined,
        series,
        docType,
        saveMode,
        client: clientName.trim(),
        clientId: clientId || undefined,
        clientVat: clientVat.trim(),
        clientRegCom: clientRegCom.trim(),
        clientCountry: clientCountry.trim().toUpperCase() || 'RO',
        clientAddress: clientAddress.trim(),
        clientCity: clientCity.trim(),
        clientEmail: clientEmail.trim(),
        clientPhone: clientPhone.trim(),
        companyIban: companyIban.trim(),
        currency,
        bnrRateUsed: effectiveBnr,
        issueDate,
        dueDate,
        isReverseCharge,
        lines: validLines.map((l) => ({
          id: l.id,
          code: l.code,
          description: l.description.trim(),
          unit: l.unit,
          quantity: Number(l.quantity) || 1,
          unitPrice: Math.abs(Number(l.unitPrice) || 0),
          vatRate: Number(l.vatRate) || 0,
        })),
        trailerId,
        tripRef: tripRef.trim() || 'DIRECT',
        route: route.trim() || validLines[0].description.slice(0, 64),
        uitCode: uitCode.trim(),
        directCostsEur: Number(directCostsEur) || 0,
        delegat: delegat.trim(),
        carteIdentitate: carteIdentitate.trim(),
        autoPlate: autoPlate.trim(),
        numarAviz: numarAviz.trim(),
        numarContract: numarContract.trim(),
        dataContract: dataContract.trim(),
        intocmitDe: intocmitDe.trim(),
        notes: composedNotes,
        stornoOfInvoiceNo: stornoSourceInvoice?.invoiceNo || undefined,
      });

      if (!res.ok) {
        setFormError(res.error || 'Nu s-a putut salva documentul.');
        return;
      }

      if (saveMode === 'sent' && sendEmailNow && res.invoice && clientEmail.includes('@')) {
        await apiSendFinanceEmail(authToken, tenantId, {
          kind: docType === 'proforma' ? 'proforma' : 'invoice',
          invoiceNo: res.invoice.invoiceNo,
          clientId: res.invoice.clientId,
          clientName: res.invoice.client,
          clientVat: res.invoice.clientVat,
          toEmail: clientEmail.trim(),
          subject: `Factura ${res.invoice.invoiceNo} — ${companyName}`,
        }).catch(() => {});
      }

      onSaved({
        invoice: res.invoice,
        overview: res.overview,
        workspace: res.workspace,
        message:
          saveMode === 'draft'
            ? `Ciorna ${res.invoice?.invoiceNo || fullInvoiceNo} a fost salvată.`
            : `Documentul ${res.invoice?.invoiceNo || fullInvoiceNo} a fost emis cu succes.`,
      });
    } catch {
      setFormError('Eroare de conexiune la salvarea documentului.');
    } finally {
      setSavingMode(null);
    }
  };

  return (
    <div className="space-y-4 pb-8">
      {/* Header Smart Invoice style */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={onCancel}
            aria-label="Înapoi"
            title="Înapoi la listă"
            className="w-8 h-8 rounded-full apple-btn-glass inline-flex items-center justify-center cursor-pointer shrink-0"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>
          <div className="min-w-0">
            <h2 className="text-lg sm:text-xl font-bold tracking-tight text-white [data-theme='light']:text-[#1d1d1f] truncate">
              {isEditMode
                ? `Editează Document ${editingInvoice?.invoiceNo}`
                : stornoSourceInvoice
                  ? `Emite Factură Storno (${stornoSourceInvoice.invoiceNo})`
                  : 'Emite Factură Nouă'}
            </h2>
          </div>
        </div>

        {/* Doc Type Segmented Pills */}
        <div className="apple-segmented" role="group" aria-label="Tip document">
          {(
            [
              { id: 'invoice', label: 'Factură Fiscală' },
              { id: 'proforma', label: 'Proformă' },
              { id: 'reinvoice', label: 'Re-Factură' },
              { id: 'storno', label: 'Storno' },
            ] as const
          ).map((dt) => (
            <button
              key={dt.id}
              type="button"
              data-active={docType === dt.id}
              onClick={() => setDocType(dt.id)}
              className="apple-segmented-item px-3"
            >
              {dt.label}
            </button>
          ))}
        </div>
      </div>

      {formError && (
        <div className="px-4 py-2.5 rounded-xl bg-rose-500/15 border border-rose-500/35 text-xs font-semibold text-rose-400">
          {formError}
        </div>
      )}

      {/* Surface 1: Invoice Meta + Client Buyer */}
      <div className="apple-surface p-4 sm:p-5 space-y-4">
        {/* Row 1 Meta */}
        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-12 gap-3 items-end pb-4 border-b border-white/10 [data-theme='light']:border-black/[0.06]">
          <div className="lg:col-span-1">
            <label className={labelCls}>Serie</label>
            <input
              type="text"
              value={series}
              onChange={(e) => setSeries(e.target.value.toUpperCase())}
              className={inputCls}
              placeholder="BTS"
            />
          </div>
          <div className="lg:col-span-2">
            <label className={labelCls}>Număr</label>
            <input
              type="text"
              value={invoiceNumPart}
              onChange={(e) => setInvoiceNumPart(e.target.value)}
              className={`${inputCls} tabular-nums font-semibold`}
              placeholder="2026-4422"
            />
          </div>
          <div className="lg:col-span-2">
            <label className={labelCls}>Data emiterii *</label>
            <input
              type="date"
              value={issueDate}
              onChange={(e) => {
                setIssueDate(e.target.value);
                setDueDate(addDaysIsoLocal(e.target.value, 30));
              }}
              className={`${inputCls} tabular-nums`}
            />
          </div>
          <div className="lg:col-span-2">
            <label className={labelCls}>Data scadenței</label>
            <input
              type="date"
              value={dueDate}
              onChange={(e) => setDueDate(e.target.value)}
              className={`${inputCls} tabular-nums`}
            />
          </div>
          <div className="lg:col-span-1">
            <label className={labelCls}>Monedă</label>
            <select
              aria-label="Monedă document"
              value={currency}
              onChange={(e) => {
                const c = e.target.value as 'EUR' | 'RON' | 'USD' | 'GBP';
                setCurrency(c);
                setIncludeBnrNote(c !== 'RON');
              }}
              className={inputCls}
            >
              <option value="EUR">EUR</option>
              <option value="RON">RON</option>
              <option value="USD">USD</option>
              <option value="GBP">GBP</option>
            </select>
          </div>
          {currency !== 'RON' && (
            <div className="lg:col-span-2">
              <label className={labelCls}>Curs BNR ({currency})</label>
              <input
                type="number"
                step="0.0001"
                value={bnrRate}
                onChange={(e) => setBnrRate(e.target.value)}
                className={`${inputCls} tabular-nums font-semibold text-[#FF9F0A]`}
              />
            </div>
          )}
          <div className={currency !== 'RON' ? 'col-span-2 lg:col-span-2' : 'col-span-2 lg:col-span-4'}>
            <label className={labelCls}>Cont bancar (IBAN)</label>
            <input
              type="text"
              value={companyIban}
              onChange={(e) => setCompanyIban(e.target.value.toUpperCase())}
              placeholder="RO49 BTRL ..."
              className={`${inputCls} tabular-nums`}
            />
          </div>
        </div>

        {/* Date client / cumpărător */}
        <div className="space-y-3">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <span className="text-sm font-semibold text-white [data-theme='light']:text-[#1d1d1f]">
              Date client / cumpărător
            </span>
            <button
              type="button"
              onClick={() => void handleLookupCui()}
              disabled={cuiLoading}
              className="apple-btn-glass px-3 h-7 text-[11.5px] font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              {cuiLoading ? <Loader2 className="w-3 h-3 animate-spin" /> : <Search className="w-3 h-3" />}
              <span>Preia din ANAF / VIES</span>
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-3">
            <div className="lg:col-span-3">
              <label className={labelCls}>CUI / CIF *</label>
              <input
                type="text"
                value={clientVat}
                onChange={(e) => {
                  const val = e.target.value.toUpperCase();
                  setClientVat(val);
                  const m = val.match(/^([A-Z]{2})/);
                  if (m && m[1] !== 'RO') setClientCountry(m[1]);
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    void handleLookupCui(clientVat);
                  }
                }}
                placeholder="ex: RO36006071"
                className={`${inputCls} tabular-nums`}
              />
            </div>

            <div className="sm:col-span-2 lg:col-span-4 relative">
              <label className={labelCls}>Nume client / companie *</label>
              <input
                type="text"
                value={clientName}
                onFocus={() => setShowClientDropdown(true)}
                onBlur={() => setTimeout(() => setShowClientDropdown(false), 180)}
                onChange={(e) => {
                  setClientName(e.target.value);
                  setClientId('');
                  setShowClientDropdown(true);
                }}
                placeholder="Caută client existent sau scrie manual..."
                className={inputCls}
              />
              {showClientDropdown && filteredClients.length > 0 && (
                <div className="apple-surface absolute left-0 right-0 top-[64px] z-30 shadow-2xl max-h-60 overflow-y-auto divide-y divide-white/10">
                  {filteredClients.map((c) => (
                    <button
                      key={c.id}
                      type="button"
                      onMouseDown={() => handleSelectClient(c)}
                      className="apple-row-hover w-full text-left px-3.5 py-2 cursor-pointer"
                    >
                      <div className="text-xs font-bold text-white truncate">
                        {c.name}
                      </div>
                      <div className="text-[11px] text-white/60 tabular-nums">
                        {c.countryCode} · {c.vatCode || 'Fără CUI'} {c.email ? `· ${c.email}` : ''}
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div className="lg:col-span-3">
              <label className={labelCls}>Reg. Com.</label>
              <input
                type="text"
                value={clientRegCom}
                onChange={(e) => setClientRegCom(e.target.value)}
                placeholder="J40/123/2020"
                className={inputCls}
              />
            </div>

            <div className="lg:col-span-2">
              <label className={labelCls}>Țară</label>
              <input
                type="text"
                maxLength={2}
                value={clientCountry}
                onChange={(e) => {
                  const cc = e.target.value.toUpperCase();
                  setClientCountry(cc);
                  applyFiscalDefaultsForCountry(cc, clientVat);
                }}
                placeholder="RO"
                className={`${inputCls} uppercase`}
              />
            </div>

            <div className="sm:col-span-2 lg:col-span-5">
              <label className={labelCls}>Adresă sediu</label>
              <input
                type="text"
                value={clientAddress}
                onChange={(e) => setClientAddress(e.target.value)}
                placeholder="Stradă, număr, cod poștal"
                className={inputCls}
              />
            </div>
            <div className="lg:col-span-3">
              <label className={labelCls}>Localitate</label>
              <input
                type="text"
                value={clientCity}
                onChange={(e) => setClientCity(e.target.value)}
                placeholder="Oradea / Rotterdam"
                className={inputCls}
              />
            </div>
            <div className="lg:col-span-2">
              <label className={labelCls}>Telefon</label>
              <input
                type="text"
                value={clientPhone}
                onChange={(e) => setClientPhone(e.target.value)}
                placeholder="+40..."
                className={inputCls}
              />
            </div>
            <div className="lg:col-span-2">
              <label className={labelCls}>Email</label>
              <input
                type="email"
                value={clientEmail}
                onChange={(e) => setClientEmail(e.target.value)}
                placeholder="facturi@client.ro"
                className={inputCls}
              />
            </div>
          </div>
        </div>
      </div>

      {/* Surface 2: Linii Factură (Multi-line Oblio style) */}
      <div className="apple-surface overflow-hidden">
        <div className="px-4 py-3 border-b border-white/10 [data-theme='light']:border-black/[0.06] flex flex-wrap items-center justify-between gap-2 bg-white/[0.02] [data-theme='light']:bg-[#fafafa]">
          <h3 className="text-sm font-semibold text-white [data-theme='light']:text-[#1d1d1f]">
            Linii factură
          </h3>
          <div className="flex flex-wrap items-center gap-2 relative">
            <button
              type="button"
              onClick={() =>
                addLine({
                  description: `Transport rutier ${route || 'internațional'} (${tripRef || 'Cursă'})`,
                  unit: 'cursa',
                  quantity: 1,
                })
              }
              className="apple-btn-glass px-3 h-8 text-[12px] font-medium inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Linie Transport</span>
            </button>

            <button
              type="button"
              onClick={() => setShowCalc((v) => !v)}
              className="apple-btn-glass px-3 h-8 text-[12px] font-medium inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Calculator className="w-3.5 h-3.5 text-[#30D158]" />
              <span>Calculator Valutar</span>
            </button>

            <button
              type="button"
              onClick={() => setShowCodes((v) => !v)}
              className="apple-btn-glass px-3 h-8 text-[12px] font-medium inline-flex items-center gap-1.5 cursor-pointer"
            >
              {showCodes ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
              <span>{showCodes ? 'Ascunde coduri' : 'Arată coduri'}</span>
            </button>

            {showCalc && (
              <div className="apple-surface absolute right-0 top-10 z-30 w-72 p-3.5 shadow-2xl space-y-2.5 text-xs">
                <div className="font-bold text-white">
                  Calculator Curs BNR (1 EUR = {effectiveBnr.toFixed(4)} Lei)
                </div>
                <input
                  type="number"
                  value={calcForeignAmt}
                  onChange={(e) => setCalcForeignAmt(e.target.value)}
                  className={inputCls}
                />
                <div className="flex items-center justify-between text-white/75 [data-theme='light']:text-[#6e6e73] tabular-nums">
                  <span>{calcForeignAmt || 0} EUR</span>
                  <strong className="text-[#30D158]">
                    = {(Number(calcForeignAmt || 0) * effectiveBnr).toFixed(2)} RON
                  </strong>
                </div>
                <div className="flex justify-end gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      const val =
                        currency === 'RON'
                          ? Math.round(Number(calcForeignAmt || 0) * effectiveBnr * 100) / 100
                          : Number(calcForeignAmt || 0);
                      updateLine(lines[0].id, { unitPrice: val });
                      setShowCalc(false);
                    }}
                    className="apple-btn-prominent px-3 py-1 text-[11px] font-bold cursor-pointer"
                  >
                    Aplică pe linia 1
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Desktop Table Header */}
        <div className="hidden md:grid grid-cols-12 border-b border-white/10 [data-theme='light']:border-black/[0.06] text-[11.5px] font-medium text-white/60 [data-theme='light']:text-[#6e6e73] bg-white/[0.015] [data-theme='light']:bg-[#fafafa]">
          {showCodes ? (
            <>
              <div className="col-span-1 px-3 py-2">Cod</div>
              <div className="col-span-3 px-3 py-2 border-l border-white/10 [data-theme='light']:border-black/[0.06]">
                Denumire produs sau serviciu
              </div>
            </>
          ) : (
            <div className="col-span-4 px-3 py-2">Denumire produs sau serviciu</div>
          )}
          <div className="col-span-1 px-2 py-2 text-center border-l border-white/10 [data-theme='light']:border-black/[0.06]">
            U.M.
          </div>
          <div className="col-span-1 px-2 py-2 text-center border-l border-white/10 [data-theme='light']:border-black/[0.06]">
            Cant.
          </div>
          <div className="col-span-1 px-2 py-2 text-center border-l border-white/10 [data-theme='light']:border-black/[0.06]">
            Cotă TVA
          </div>
          <div className="col-span-2 px-3 py-2 text-right border-l border-white/10 [data-theme='light']:border-black/[0.06]">
            Preț (fără TVA)
          </div>
          <div className="col-span-2 px-3 py-2 text-right border-l border-white/10 [data-theme='light']:border-black/[0.06]">
            Valoare
          </div>
          <div className="col-span-1 px-2 py-2" />
        </div>

        {/* Line Rows */}
        <div className="divide-y divide-white/10 [data-theme='light']:divide-black/[0.06]">
          {lines.map((line) => {
            const lineVal = Math.round((Number(line.quantity) || 0) * Math.abs(Number(line.unitPrice) || 0) * 100) / 100 * (docType === 'storno' ? -1 : 1);
            return (
              <div
                key={line.id}
                className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-12 gap-2.5 md:gap-0 items-start md:items-center p-3.5 md:p-0"
              >
                {showCodes && (
                  <div className="col-span-2 md:col-span-1 md:px-2 md:py-2">
                    <label className="md:hidden text-[11px] text-white/60 mb-1 block">Cod</label>
                    <input
                      type="text"
                      value={line.code || ''}
                      onChange={(e) => updateLine(line.id, { code: e.target.value })}
                      placeholder="Cod"
                      className={inputCls}
                    />
                  </div>
                )}
                <div
                  className={`col-span-2 sm:col-span-4 md:px-2.5 md:py-2 ${
                    showCodes
                      ? 'md:col-span-3 md:border-l md:border-white/10 [data-theme="light"]:md:border-black/[0.06]'
                      : 'md:col-span-4'
                  }`}
                >
                  <label className="md:hidden text-[11px] text-white/60 mb-1 block">
                    Denumire produs / serviciu
                  </label>
                  <input
                    type="text"
                    value={line.description}
                    onChange={(e) => updateLine(line.id, { description: e.target.value })}
                    placeholder="Descriere serviciu / rută transport..."
                    className={inputCls}
                  />
                </div>
                <div className="col-span-1 md:col-span-1 md:px-1.5 md:py-2 md:border-l md:border-white/10 [data-theme='light']:md:border-black/[0.06]">
                  <label className="md:hidden text-[11px] text-white/60 mb-1 block">U.M.</label>
                  <select
                    aria-label="Unitate măsură"
                    value={line.unit}
                    onChange={(e) => updateLine(line.id, { unit: e.target.value })}
                    className={inputCls}
                  >
                    {UNITS.map((u) => (
                      <option key={u} value={u}>
                        {u}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="col-span-1 md:col-span-1 md:px-1.5 md:py-2 md:border-l md:border-white/10 [data-theme='light']:md:border-black/[0.06]">
                  <label className="md:hidden text-[11px] text-white/60 mb-1 block">Cant.</label>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={line.quantity}
                    onChange={(e) => updateLine(line.id, { quantity: Number(e.target.value) })}
                    className={`${inputCls} text-center tabular-nums`}
                  />
                </div>
                <div className="col-span-1 md:col-span-1 md:px-1.5 md:py-2 md:border-l md:border-white/10 [data-theme='light']:md:border-black/[0.06]">
                  <label className="md:hidden text-[11px] text-white/60 mb-1 block">TVA</label>
                  <select
                    aria-label="Cotă TVA"
                    value={line.vatRate}
                    onChange={(e) => updateLine(line.id, { vatRate: Number(e.target.value) })}
                    className={`${inputCls} tabular-nums`}
                  >
                    {VAT_RATES.map((r) => (
                      <option key={r} value={r}>
                        {r}%
                      </option>
                    ))}
                  </select>
                </div>
                <div className="col-span-1 md:col-span-2 md:px-2 md:py-2 md:border-l md:border-white/10 [data-theme='light']:md:border-black/[0.06]">
                  <label className="md:hidden text-[11px] text-white/60 mb-1 block">Preț unitar</label>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={line.unitPrice || ''}
                    placeholder="0.00"
                    onChange={(e) => updateLine(line.id, { unitPrice: Number(e.target.value) })}
                    className={`${inputCls} md:text-right tabular-nums font-semibold`}
                  />
                </div>
                <div className="col-span-1 md:col-span-2 md:px-3 md:py-2 md:border-l md:border-white/10 [data-theme='light']:md:border-black/[0.06] flex flex-col justify-center md:items-end tabular-nums">
                  <span className="md:hidden text-[11px] text-white/60">Valoare</span>
                  <span className="text-sm font-bold text-white [data-theme='light']:text-[#1d1d1f]">
                    {lineVal.toFixed(2)} {currency}
                  </span>
                </div>
                <div className="col-span-1 md:col-span-1 md:px-2 md:py-2 flex items-center justify-end md:justify-center">
                  {lines.length > 1 && (
                    <button
                      type="button"
                      aria-label="Șterge linia"
                      onClick={() => removeLine(line.id)}
                      className="w-8 h-8 rounded-full apple-btn-destructive-soft inline-flex items-center justify-center cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        {/* Footer of Lines: Add line + Fiscal Notes on Left | VAT Breakdown + Totals on Right */}
        <div className="border-t border-white/10 [data-theme='light']:border-black/[0.06] grid grid-cols-1 lg:grid-cols-12">
          <div className="lg:col-span-7 p-4 space-y-3">
            <button
              type="button"
              onClick={() => addLine()}
              className="apple-btn-glass px-3.5 h-8 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Adaugă rând</span>
            </button>

            {isReverseCharge && (
              <div className="p-3 rounded-xl bg-[#007AFF]/10 border border-[#007AFF]/25 text-xs">
                <div className="flex items-center gap-1.5 font-semibold text-white [data-theme='light']:text-[#1d1d1f] mb-0.5">
                  <ShieldCheck className="w-3.5 h-3.5 text-[#007AFF]" />
                  <span>Taxare Inversă / VAT Reverse Charge (Art. 196)</span>
                </div>
                <p className="text-white/70 [data-theme='light']:text-[#6e6e73] text-[11.5px]">
                  {REVERSE_CHARGE_TEXT}
                </p>
              </div>
            )}
          </div>

          <div className="lg:col-span-5 p-4 lg:border-l border-white/10 [data-theme='light']:border-black/[0.06] space-y-1.5 bg-white/[0.02] [data-theme='light']:bg-[#fafafa] tabular-nums">
            {vatBreakdown.map((vb) => (
              <div
                key={vb.rate}
                className="flex justify-between text-xs text-white/65 [data-theme='light']:text-[#6e6e73]"
              >
                <span>
                  TVA {vb.rate}% × {vb.base.toFixed(2)} {currency}
                </span>
                <span className="font-semibold text-white [data-theme='light']:text-[#1d1d1f]">
                  {vb.vat.toFixed(2)} {currency}
                </span>
              </div>
            ))}
            <div className="flex justify-between text-xs text-white/70 [data-theme='light']:text-[#6e6e73] pt-2 border-t border-white/10 [data-theme='light']:border-black/[0.06]">
              <span>Total fără TVA:</span>
              <span className="font-semibold text-white [data-theme='light']:text-[#1d1d1f]">
                {subtotal.toFixed(2)} {currency}
              </span>
            </div>
            <div className="flex justify-between text-xs text-white/70 [data-theme='light']:text-[#6e6e73]">
              <span>TVA total:</span>
              <span className="font-semibold text-white [data-theme='light']:text-[#1d1d1f]">
                {totalVat.toFixed(2)} {currency}
              </span>
            </div>
            <div className="flex justify-between text-base font-bold text-white [data-theme='light']:text-[#1d1d1f] pt-2 border-t border-white/10 [data-theme='light']:border-black/[0.06]">
              <span>Total de plată:</span>
              <span>
                {grossTotal.toFixed(2)} {currency}
              </span>
            </div>

            {currency !== 'RON' && (
              <div className="mt-2 p-2.5 rounded-xl border border-amber-500/25 bg-amber-500/10 flex items-center justify-between gap-2 text-xs">
                <div>
                  <div className="font-semibold text-amber-300 [data-theme='light']:text-amber-800">
                    Echivalent Lei (Curs BNR)
                  </div>
                  <div className="text-[11px] text-white/60 [data-theme='light']:text-[#6e6e73]">
                    1 {currency} = {effectiveBnr.toFixed(4)} Lei
                  </div>
                </div>
                <strong className="text-sm text-amber-300 [data-theme='light']:text-amber-700">
                  ≈ {(grossTotal * effectiveBnr).toFixed(2)} RON
                </strong>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Surface 3: Collapsible Optional Fields */}
      <div className="apple-surface overflow-hidden">
        <button
          type="button"
          onClick={() => setShowOptional((v) => !v)}
          className="w-full px-4 py-3 flex items-center justify-between text-xs sm:text-sm font-semibold text-white [data-theme='light']:text-[#1d1d1f] cursor-pointer"
        >
          <span>
            Câmpuri opționale Transport &amp; Legal{' '}
            <span className="text-white/55 [data-theme='light']:text-[#6e6e73] font-normal">
              (Cursă, Remorcă, Delegat, Cod UIT, Contract, Mențiuni...)
            </span>
          </span>
          {showOptional ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
        </button>

        {showOptional && (
          <div className="p-4 border-t border-white/10 [data-theme='light']:border-black/[0.06] space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              <div>
                <label className={labelCls}>Semiremorcă</label>
                <select
                  aria-label="Semiremorcă asociată"
                  value={trailerId}
                  onChange={(e) => setTrailerId(e.target.value)}
                  className={inputCls}
                >
                  {trailers.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.id} ({t.tractorId.split(' (')[0]})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className={labelCls}>Ref. Cursă / Trip</label>
                <input
                  type="text"
                  value={tripRef}
                  onChange={(e) => setTripRef(e.target.value)}
                  placeholder="TR-4822"
                  className={inputCls}
                />
              </div>
              <div>
                <label className={labelCls}>Rută</label>
                <input
                  type="text"
                  value={route}
                  onChange={(e) => setRoute(e.target.value)}
                  className={inputCls}
                />
              </div>
              <div>
                <label className={labelCls}>Cod UIT RO e-Transport</label>
                <input
                  type="text"
                  value={uitCode}
                  onChange={(e) => setUitCode(e.target.value.toUpperCase())}
                  placeholder="UIT-..."
                  className={inputCls}
                />
              </div>
              <div>
                <label className={labelCls}>Auto (Cap Tractor)</label>
                <input
                  type="text"
                  value={autoPlate}
                  onChange={(e) => setAutoPlate(e.target.value.toUpperCase())}
                  className={inputCls}
                />
              </div>
              <div>
                <label className={labelCls}>Delegat</label>
                <input
                  type="text"
                  value={delegat}
                  onChange={(e) => setDelegat(e.target.value)}
                  className={inputCls}
                />
              </div>
              <div>
                <label className={labelCls}>Carte identitate</label>
                <input
                  type="text"
                  value={carteIdentitate}
                  onChange={(e) => setCarteIdentitate(e.target.value)}
                  className={inputCls}
                />
              </div>
              <div>
                <label className={labelCls}>Cost cursă intern (EUR)</label>
                <input
                  type="number"
                  min="0"
                  step="1"
                  value={directCostsEur}
                  onChange={(e) => setDirectCostsEur(e.target.value)}
                  className={`${inputCls} tabular-nums`}
                />
              </div>
              <div>
                <label className={labelCls}>Nr. aviz</label>
                <input
                  type="text"
                  value={numarAviz}
                  onChange={(e) => setNumarAviz(e.target.value)}
                  className={inputCls}
                />
              </div>
              <div>
                <label className={labelCls}>Nr. contract</label>
                <input
                  type="text"
                  value={numarContract}
                  onChange={(e) => setNumarContract(e.target.value)}
                  className={inputCls}
                />
              </div>
              <div>
                <label className={labelCls}>Data contract</label>
                <input
                  type="date"
                  value={dataContract}
                  onChange={(e) => setDataContract(e.target.value)}
                  className={inputCls}
                />
              </div>
              <div>
                <label className={labelCls}>Întocmit de</label>
                <input
                  type="text"
                  value={intocmitDe}
                  onChange={(e) => setIntocmitDe(e.target.value)}
                  className={inputCls}
                />
              </div>
            </div>

            <div>
              <label className={labelCls}>Mențiuni (apar pe PDF)</label>
              <textarea
                rows={2}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Această factură circulă fără semnătură și ștampilă conform art. 319 Cod Fiscal."
                className="w-full px-3 py-2 text-[16px] md:text-[13px] border border-white/15 [data-theme='light']:border-black/10 bg-black/25 [data-theme='light']:bg-[#f2f2f7] rounded-xl text-white [data-theme='light']:text-[#1d1d1f]"
              />
            </div>
          </div>
        )}
      </div>

      {/* Surface 4: Toggles + Bottom Action Bar */}
      <div className="apple-surface p-4 space-y-4">
        <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs">
          <label className="inline-flex items-center gap-2 cursor-pointer text-white [data-theme='light']:text-[#1d1d1f]">
            <input
              type="checkbox"
              checked={isReverseCharge}
              onChange={(e) => toggleReverseCharge(e.target.checked)}
              className="rounded border-white/30 accent-[#007AFF] w-4 h-4 cursor-pointer"
            />
            <span className="font-medium">Taxare Inversă (Art. 196)</span>
          </label>

          {currency !== 'RON' && (
            <label className="inline-flex items-center gap-2 cursor-pointer text-white [data-theme='light']:text-[#1d1d1f]">
              <input
                type="checkbox"
                checked={includeBnrNote}
                onChange={(e) => setIncludeBnrNote(e.target.checked)}
                className="rounded border-white/30 accent-[#007AFF] w-4 h-4 cursor-pointer"
              />
              <span className="font-medium">Mențiune Curs BNR automată</span>
            </label>
          )}

          <label className="inline-flex items-center gap-2 cursor-pointer text-white [data-theme='light']:text-[#1d1d1f]">
            <input
              type="checkbox"
              checked={sendEmailNow}
              onChange={(e) => setSendEmailNow(e.target.checked)}
              className="rounded border-white/30 accent-[#007AFF] w-4 h-4 cursor-pointer"
            />
            <Mail className="w-3.5 h-3.5 opacity-75" />
            <span className="font-medium">Trimite pe Email la emitere</span>
          </label>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-white/10 [data-theme='light']:border-black/[0.06]">
          <div className="text-xs text-white/65 [data-theme='light']:text-[#6e6e73] tabular-nums">
            Document <strong className="text-white [data-theme='light']:text-[#1d1d1f]">{fullInvoiceNo}</strong> ·{' '}
            <strong className="text-white [data-theme='light']:text-[#1d1d1f]">
              {grossTotal.toFixed(2)} {currency}
            </strong>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => setPreviewData(buildPreviewSheet())}
              className="apple-btn-glass px-4 h-10 text-xs sm:text-[13px] font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Eye className="w-4 h-4 text-[#007AFF]" />
              <span>Previzualizare</span>
            </button>

            <button
              type="button"
              disabled={savingMode !== null}
              onClick={() => void handleSave('draft')}
              className="apple-btn-glass px-4 h-10 text-xs sm:text-[13px] font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              {savingMode === 'draft' ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
              <span>Salvează Ciornă</span>
            </button>

            <button
              type="button"
              disabled={savingMode !== null}
              onClick={() => void handleSave('sent')}
              className="apple-btn-prominent px-6 h-10 text-xs sm:text-[13px] font-bold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              {savingMode === 'sent' ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
              <span>Emite Factura</span>
            </button>
          </div>
        </div>
      </div>

      <FinancePrintablePreviewModal
        open={Boolean(previewData)}
        data={previewData}
        badgeText="Nesalvată · Previzualizare live"
        onClose={() => setPreviewData(null)}
      />
    </div>
  );
};
