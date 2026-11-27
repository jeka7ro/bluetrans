import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Printer,
  FileCheck2,
  ClipboardList,
  Receipt,
  Truck,
  ThermometerSnowflake,
  CheckCircle2,
  X,
} from 'lucide-react';
import { DynamicBrandLogo } from './DynamicBrandLogo';

export interface SupplierLegalProfile {
  name?: string;
  cif?: string;
  regCom?: string;
  address?: string;
  ibanEur?: string;
  swift?: string;
  licenta?: string;
}

export interface PrintableTripDocData {
  docType: 'CMR' | 'INVOICE' | 'ORDER_CONFIRMATION';
  referenceNo: string; // e.g. 'CMR-2026-9023' or 'BTS-2026-4418'
  clientName: string;
  clientVat?: string;
  clientCountry?: string;
  taxRegime?: 'RO_21' | 'RO_19' | 'EU_AE';
  clientRef?: string;
  fromCity: string;
  fromAddress?: string;
  toCity: string;
  toAddress?: string;
  cargoDesc: string;
  ldm: number;
  weightTons: number;
  pallets?: number;
  tempRegime: string;
  tractorPlate: string;
  trailerPlate: string;
  driverName: string;
  revenueEur: number;
  groupageBonusEur?: number;
  directCostsEur?: number;
  issueDate?: string;
  dueDate?: string;
}

interface CmrAndInvoiceModalProps {
  docData: PrintableTripDocData | null;
  onClose: () => void;
  hideInvoice?: boolean;
  supplierProfile?: SupplierLegalProfile;
}

export const CmrAndInvoiceModal: React.FC<CmrAndInvoiceModalProps> = ({
  docData,
  onClose,
  hideInvoice = false,
  supplierProfile,
}) => {
  const [activeDocTab, setActiveDocTab] = useState<'CMR' | 'ORDER_CONFIRMATION' | 'INVOICE'>(
    hideInvoice ? 'CMR' : docData?.docType || 'CMR'
  );

  useEffect(() => {
    if (docData) {
      setActiveDocTab(hideInvoice ? 'CMR' : docData.docType);
      document.body.classList.add('modal-scroll-locked');
      document.body.style.overflow = 'hidden';
    } else {
      document.body.classList.remove('modal-scroll-locked');
      document.body.style.overflow = '';
    }
    return () => {
      document.body.classList.remove('modal-scroll-locked');
      document.body.style.overflow = '';
    };
  }, [docData, hideInvoice]);

  if (!docData || typeof document === 'undefined') return null;

  const hasExactPallets =
    typeof docData.pallets === 'number' &&
    Number.isFinite(docData.pallets) &&
    docData.pallets > 0;
  const palletsCount = hasExactPallets
    ? Math.round(docData.pallets!)
    : Math.max(1, Math.round(docData.ldm * 2.5));
  const issueDateStr = docData.issueDate || new Date().toLocaleDateString('ro-RO');
  const dueDateStr = docData.dueDate || '30 zile de la primire CMR original / scanat';
  const vatCodeStr = docData.clientVat || 'Intracomunitar VIES';
  const rawVatUpper = (docData.clientVat || '').trim().toUpperCase();
  const rawCountryUpper = (docData.clientCountry || '').trim().toUpperCase();
  const resolvedTaxRegime: 'RO_21' | 'RO_19' | 'EU_AE' =
    docData.taxRegime ||
    (rawCountryUpper === 'RO' || rawVatUpper.startsWith('RO') ? 'RO_21' : 'EU_AE');
  const isRoStandardVat = resolvedTaxRegime === 'RO_21' || resolvedTaxRegime === 'RO_19';
  const vatAmountEur = isRoStandardVat ? +(docData.revenueEur * 0.21).toFixed(2) : 0;
  const grossTotalEur = +(docData.revenueEur + vatAmountEur).toFixed(2);

  const supName = supplierProfile?.name?.trim() || 'SC BLUE TRANS SPEDITION SRL';
  const supCif = supplierProfile?.cif?.trim() || 'RO31894510';
  const supRegCom = supplierProfile?.regCom?.trim() || 'J05/1142/2018';
  const supAddress =
    supplierProfile?.address?.trim() || 'Calea Borșului nr. 45, Oradea, Jud. Bihor, România';
  const supIban =
    supplierProfile?.ibanEur?.trim() || 'RO49 BTRL EURC RT04 8291 0401 (Banca Transilvania)';
  const supSwift = supplierProfile?.swift?.trim() || 'BTRLRO22';
  const supLicenta = supplierProfile?.licenta?.trim() || 'LTP-084912';

  const pickupDisplay = docData.fromAddress?.trim()
    ? `${docData.fromCity} (${docData.fromAddress.trim()})`
    : docData.fromCity;
  const deliveryDisplay = docData.toAddress?.trim()
    ? `${docData.toCity} (${docData.toAddress.trim()})`
    : docData.toCity;

  return createPortal(
    <div
      onClick={onClose}
      className="tps-trip-pdf-overlay modal-backdrop-lock fixed inset-0 z-50 bg-black/75 backdrop-blur-md flex items-center justify-center p-3 sm:p-5 overscroll-contain print:static print:p-0 print:bg-transparent"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-label={`Documente transport ${docData.referenceNo}`}
        className="tps-trip-pdf-dialog tahoe-glass-elevated rounded-[28px] w-[min(96vw,960px)] h-[min(90dvh,760px)] p-4 sm:p-6 flex flex-col gap-3.5 shadow-2xl border border-white/20 overflow-clip print:w-full print:h-auto print:overflow-visible print:border-0 print:shadow-none print:bg-transparent print:p-0"
      >
        {/* Top Action Bar (Apple HIG Segmented Control + Single Primary #007AFF CTA + Neutral Secondary Close) */}
        <div className="shrink-0 flex flex-nowrap items-center justify-between gap-1.5 sm:gap-3 border-b border-white/15 pb-3 print:hidden">
          <div
            role="tablist"
            aria-label="Tip document transport"
            className={`tps-segmented-control min-w-0 flex-1 grid ${hideInvoice ? 'grid-cols-1' : 'grid-cols-3'} gap-1 sm:flex sm:items-center sm:gap-1 sm:flex-nowrap sm:overflow-x-auto no-scrollbar rounded-full border border-white/10`}
            onKeyDown={(e) => {
              if (hideInvoice) return;
              if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
              e.preventDefault();
              const order: Array<'CMR' | 'ORDER_CONFIRMATION' | 'INVOICE'> = [
                'CMR',
                'ORDER_CONFIRMATION',
                'INVOICE',
              ];
              const idx = order.indexOf(activeDocTab);
              const next =
                e.key === 'ArrowRight'
                  ? order[(idx + 1) % order.length]
                  : order[(idx - 1 + order.length) % order.length];
              setActiveDocTab(next);
              const targetEl = e.currentTarget.querySelector<HTMLButtonElement>(
                `[data-doc-tab="${next}"]`
              );
              targetEl?.focus();
            }}
          >
            <button
              id="cmr-modal-tab-cmr"
              type="button"
              role="tab"
              data-doc-tab="CMR"
              aria-selected={activeDocTab === 'CMR'}
              tabIndex={activeDocTab === 'CMR' ? 0 : -1}
              onClick={(e) => {
                setActiveDocTab('CMR');
                e.currentTarget.scrollIntoView({ block: 'nearest', inline: 'nearest' });
              }}
              className={`tps-segmented-item min-w-0 w-full sm:w-auto min-h-[36px] sm:min-h-0 px-2 sm:px-3.5 py-1.5 rounded-full text-[11px] sm:text-xs font-semibold whitespace-nowrap sm:shrink-0 flex items-center justify-center gap-1 sm:gap-1.5 border border-transparent cursor-pointer ${
                activeDocTab === 'CMR' ? 'text-white' : 'text-white/75 hover:text-white'
              }`}
            >
              <FileCheck2 className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />
              <span className="sm:hidden truncate">CMR</span>
              <span className="hidden sm:inline">CMR Internațional</span>
            </button>
            {!hideInvoice && (
              <>
                <button
                  id="cmr-modal-tab-order"
                  type="button"
                  role="tab"
                  data-doc-tab="ORDER_CONFIRMATION"
                  aria-selected={activeDocTab === 'ORDER_CONFIRMATION'}
                  tabIndex={activeDocTab === 'ORDER_CONFIRMATION' ? 0 : -1}
                  onClick={(e) => {
                    setActiveDocTab('ORDER_CONFIRMATION');
                    e.currentTarget.scrollIntoView({ block: 'nearest', inline: 'nearest' });
                  }}
                  className={`tps-segmented-item min-w-0 w-full sm:w-auto min-h-[36px] sm:min-h-0 px-2 sm:px-3.5 py-1.5 rounded-full text-[11px] sm:text-xs font-semibold whitespace-nowrap sm:shrink-0 flex items-center justify-center gap-1 sm:gap-1.5 border border-transparent cursor-pointer ${
                    activeDocTab === 'ORDER_CONFIRMATION' ? 'text-white' : 'text-white/75 hover:text-white'
                  }`}
                >
                  <ClipboardList className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />
                  <span className="sm:hidden truncate">Comandă</span>
                  <span className="hidden sm:inline">Comandă Transport</span>
                </button>
                <button
                  id="cmr-modal-tab-invoice"
                  type="button"
                  role="tab"
                  data-doc-tab="INVOICE"
                  aria-selected={activeDocTab === 'INVOICE'}
                  tabIndex={activeDocTab === 'INVOICE' ? 0 : -1}
                  onClick={(e) => {
                    setActiveDocTab('INVOICE');
                    e.currentTarget.scrollIntoView({ block: 'nearest', inline: 'nearest' });
                  }}
                  className={`tps-segmented-item min-w-0 w-full sm:w-auto min-h-[36px] sm:min-h-0 px-2 sm:px-3.5 py-1.5 rounded-full text-[11px] sm:text-xs font-semibold whitespace-nowrap sm:shrink-0 flex items-center justify-center gap-1 sm:gap-1.5 border border-transparent cursor-pointer ${
                    activeDocTab === 'INVOICE' ? 'text-white' : 'text-white/75 hover:text-white'
                  }`}
                >
                  <Receipt className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />
                  <span className="sm:hidden truncate">Factură</span>
                  <span className="hidden sm:inline">Factură (EUR)</span>
                </button>
              </>
            )}
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <button
              type="button"
              onClick={() => window.print()}
              className="tahoe-btn-primary min-h-[38px] sm:min-h-0 px-2.5 sm:px-4 py-1.5 sm:py-2 rounded-full text-white text-[11px] sm:text-xs font-extrabold flex items-center gap-1 sm:gap-1.5 whitespace-nowrap cursor-pointer shrink-0"
            >
              <Printer className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />
              <span className="sm:hidden">PDF</span>
              <span className="hidden sm:inline">Printează / Export PDF</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Închide fereastra CMR / Factură"
              className="tahoe-btn-secondary w-9 h-9 rounded-full text-white/85 hover:text-white flex items-center justify-center cursor-pointer shrink-0 transition"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Printable 100% White A4 Sheet Container (Dark Mode + Light Mode + @media print) */}
        <div
          role="tabpanel"
          aria-labelledby={
            activeDocTab === 'CMR'
              ? 'cmr-modal-tab-cmr'
              : activeDocTab === 'ORDER_CONFIRMATION'
                ? 'cmr-modal-tab-order'
                : 'cmr-modal-tab-invoice'
          }
          className="tps-trip-pdf-scroller flex-1 min-h-0 overflow-y-auto overscroll-contain [scrollbar-gutter:stable] pr-0.5 print:overflow-visible"
        >
          <div
            id="cmr-invoice-printable-sheet"
            className="bg-white text-slate-900 rounded-2xl p-5 sm:p-7 space-y-4 shadow-xl border border-slate-200 print:shadow-none print:border-0 print:rounded-none print:p-0 text-xs leading-snug"
          >
            {/* =================================================================
              VIEW 1: INTERNATIONAL CMR CONSIGNMENT NOTE (RUBRIQUES 1–24)
            ================================================================== */}
            {activeDocTab === 'CMR' && (
              <div className="space-y-4">
                <div className="flex flex-wrap items-start justify-between gap-4 border-b-2 border-slate-900 pb-3">
                  <div className="space-y-1">
                    <span className="inline-block px-2 py-0.5 rounded bg-rose-100 text-rose-800 border border-rose-300 text-[10px] font-extrabold uppercase">
                      EXEMPLAR PENTRU EXPEDITOR / TRANSPORTATOR · CONVENȚIA CMR
                    </span>
                    <h2 className="text-lg sm:text-xl font-black text-slate-900 tracking-tight">
                      SCRISOARE DE TRANSPORT INTERNAȚIONAL (CMR)
                    </h2>
                    <p className="text-[11px] text-slate-600 max-w-xl">
                      Acest transport este supus, cu toate clauzele contrare, Convenției referitoare la contractul de transport internațional de mărfuri pe șosele (CMR).
                    </p>
                  </div>
                  <div className="text-right tabular-nums">
                    <div className="text-[10px] uppercase font-bold text-slate-500">
                      SERIE &amp; NUMĂR CMR
                    </div>
                    <div className="text-base font-black text-slate-900">
                      RO-BTS-{docData.referenceNo}
                    </div>
                    {docData.clientRef && (
                      <div className="text-[11px] font-bold text-slate-700">
                        Ref. Client: {docData.clientRef}
                      </div>
                    )}
                    <div className="text-[11px] text-slate-600">
                      Data emiterii: {issueDateStr}
                    </div>
                  </div>
                </div>

                {/* Boxes 1, 2, 16 (Sender, Consignee, Carrier) */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                  <div className="p-3 rounded-lg border border-slate-300 bg-slate-50 space-y-1">
                    <div className="text-[10px] font-extrabold uppercase text-rose-800">
                      1. Expeditor (Nume, adresă, țară)
                    </div>
                    <div className="font-black text-slate-900 text-sm">
                      {docData.clientName}
                    </div>
                    <div className="text-[11px] font-semibold text-slate-800">
                      Punct Încărcare: {pickupDisplay}
                    </div>
                    <div className="text-[10.5px] text-slate-600">
                      Cod TVA / VAT: {vatCodeStr}
                    </div>
                  </div>

                  <div className="p-3 rounded-lg border border-slate-300 bg-slate-50 space-y-1">
                    <div className="text-[10px] font-extrabold uppercase text-rose-800">
                      2. Destinatar (Nume, adresă, țară)
                    </div>
                    <div className="font-black text-slate-900 text-sm">
                      Hub Logistic / Depozit Frigo {docData.toCity}
                    </div>
                    <div className="text-[11px] font-semibold text-slate-800">
                      Punct Descărcare: {deliveryDisplay}
                    </div>
                    <div className="text-[10.5px] text-slate-600">
                      Recepție Rampa Temperatură Controlată
                    </div>
                  </div>

                  <div className="p-3 rounded-lg border border-slate-300 bg-slate-50 space-y-1">
                    <div className="text-[10px] font-extrabold uppercase text-blue-900">
                      16. Transportator (Nume, adresă, CUI)
                    </div>
                    <div className="font-black text-slate-900 text-sm">
                      {supName}
                    </div>
                    <div className="text-[11px] text-slate-700">
                      {supAddress}
                    </div>
                    <div className="text-[10.5px] text-emerald-800 font-bold">
                      CUI: {supCif} · Licență UE: {supLicenta}
                    </div>
                  </div>
                </div>

                {/* Boxes 3, 4 & 23 (Loading, Unloading, Vehicle Assembly) */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                  <div className="p-3 rounded-lg border border-slate-300 bg-white">
                    <div className="text-[10px] font-extrabold uppercase text-slate-500">
                      3. Locul și data încărcării mărfii
                    </div>
                    <div className="font-extrabold text-slate-900 mt-0.5">
                      {pickupDisplay} · {issueDateStr}
                    </div>
                  </div>
                  <div className="p-3 rounded-lg border border-slate-300 bg-white">
                    <div className="text-[10px] font-extrabold uppercase text-slate-500">
                      4. Locul prevăzut pentru livrarea mărfii
                    </div>
                    <div className="font-extrabold text-slate-900 mt-0.5">
                      {deliveryDisplay} (Conform ETA TMS)
                    </div>
                  </div>
                  <div className="p-3 rounded-lg border border-slate-300 bg-white">
                    <div className="text-[10px] font-extrabold uppercase text-blue-900">
                      23. Ansamblu Rutier (Cap Tractor + Semiremorcă) &amp; Șofer
                    </div>
                    <div className="font-black text-slate-900 mt-0.5 flex items-center gap-1.5">
                      <Truck className="w-3.5 h-3.5 text-blue-800 shrink-0" />
                      <span>
                        {docData.tractorPlate} + {docData.trailerPlate}
                      </span>
                    </div>
                    <div className="text-[11px] text-slate-700">
                      Șofer titular: <strong className="text-slate-900">{docData.driverName}</strong>
                    </div>
                  </div>
                </div>

                {/* Boxes 6–13 (Cargo Description, Pallets, Weight, LDM, Temperature) */}
                <div className="rounded-lg border border-slate-300 overflow-hidden">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="bg-slate-100 text-slate-700 uppercase text-[10px] border-b border-slate-300">
                        <th className="py-2.5 px-3">6–9. Mărci, Număr Colete &amp; Natura Mărfii</th>
                        <th className="py-2.5 px-3">Nr. Europaleți</th>
                        <th className="py-2.5 px-3">11. Greutate Brută (T)</th>
                        <th className="py-2.5 px-3">12. Spațiu Podea (LDM)</th>
                        <th className="py-2.5 px-3">13. Instrucțiuni Temperatură Frigo</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200 bg-white">
                      <tr>
                        <td className="py-3 px-3 font-bold text-slate-900">
                          {docData.cargoDesc}
                          <div className="text-[10px] font-normal text-slate-600 mt-0.5">
                            Marfă paletizată · Schimb paleți EUR: Nu · Sigiliu Frigo activ
                          </div>
                        </td>
                        <td className="py-3 px-3 tabular-nums font-extrabold text-slate-900">
                          {hasExactPallets ? '' : '~'}{palletsCount} pal EUR (80×120)
                        </td>
                        <td className="py-3 px-3 tabular-nums font-extrabold text-slate-900">
                          {docData.weightTons.toFixed(1)} Tone ({Math.round(docData.weightTons * 1000)} kg)
                        </td>
                        <td className="py-3 px-3 tabular-nums font-extrabold text-blue-900">
                          {docData.ldm.toFixed(1)} LDM (din 13.6m)
                        </td>
                        <td className="py-3 px-3 tabular-nums font-extrabold text-emerald-800">
                          <span className="inline-flex items-center gap-1">
                            <ThermometerSnowflake className="w-3.5 h-3.5 shrink-0" />
                            {docData.tempRegime} (Termograf Cargo Track)
                          </span>
                        </td>
                      </tr>
                    </tbody>
                  </table>
                </div>

                {/* Boxes 22, 23, 24 (Stamps & Signatures) */}
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3 pt-1">
                  <div className="p-3 rounded-lg border border-dashed border-slate-400 min-h-[82px] flex flex-col justify-between bg-slate-50/60">
                    <span className="text-[10px] font-bold uppercase text-slate-600">
                      22. Semnătura și ștampila expeditorului
                    </span>
                    <span className="text-[11px] font-bold text-slate-900">
                      {docData.clientName} ({docData.fromCity})
                    </span>
                  </div>
                  <div className="p-3 rounded-lg border border-dashed border-slate-500 min-h-[82px] flex flex-col justify-between bg-slate-50/60">
                    <span className="text-[10px] font-bold uppercase text-blue-900">
                      23. Semnătura și ștampila transportatorului
                    </span>
                    <div className="text-[11px] font-extrabold text-slate-900">
                      {supName} · {docData.driverName}
                    </div>
                  </div>
                  <div className="p-3 rounded-lg border border-dashed border-slate-400 min-h-[82px] flex flex-col justify-between bg-slate-50/60">
                    <span className="text-[10px] font-bold uppercase text-slate-600">
                      24. Marfa primită — Semnătura și ștampila destinatarului
                    </span>
                    <span className="text-[11px] font-bold text-emerald-800 flex items-center gap-1">
                      <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                      Confirmare Electronică e-CMR / POD
                    </span>
                  </div>
                </div>
              </div>
            )}

            {/* =================================================================
              VIEW 2: ORDER CONFIRMATION (COMANDĂ DE TRANSPORT INTERNAȚIONAL)
            ================================================================== */}
            {activeDocTab === 'ORDER_CONFIRMATION' && !hideInvoice && (
              <div className="space-y-4">
                <div className="flex flex-wrap items-start justify-between gap-4 border-b-2 border-slate-900 pb-3.5">
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2.5">
                      <DynamicBrandLogo height={38} variant="horizontal" tone="print" />
                      <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-800 border border-slate-300 text-[10px] font-extrabold uppercase">
                        COMANDĂ DE TRANSPORT FRIGORIFIC · CONFORM CMR &amp; CE 561
                      </span>
                    </div>
                    <h2 className="text-lg sm:text-xl font-black text-slate-900 mt-1">
                      COMANDĂ DE TRANSPORT NR. {docData.referenceNo}
                    </h2>
                    <p className="text-[11px] text-slate-600">
                      {supName} · {supAddress} · dispecerat@bluetrans.ro
                    </p>
                  </div>
                  <div className="text-right tabular-nums">
                    <div className="text-[11px] text-slate-700">
                      Data comenzii: <strong className="text-slate-900">{issueDateStr}</strong>
                    </div>
                    {docData.clientRef && (
                      <div className="text-[11px] text-slate-700">
                        Ref. Client: <strong className="text-slate-900">{docData.clientRef}</strong>
                      </div>
                    )}
                    <div className="text-[11px] text-emerald-800 font-bold mt-0.5">
                      Tarif agreat:{' '}
                      <strong>
                        {isRoStandardVat
                          ? `${docData.revenueEur.toFixed(2)} EUR + TVA 21%`
                          : `${docData.revenueEur.toFixed(2)} EUR + TVA (0% / Taxare inversă)`}
                      </strong>
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="p-3.5 rounded-lg border border-slate-300 bg-slate-50 space-y-1">
                    <div className="text-[10px] font-extrabold uppercase text-blue-900">
                      BENEFICIAR / CLIENT COMANDĂ
                    </div>
                    <div className="font-black text-slate-900 text-sm">{docData.clientName}</div>
                    <div className="text-slate-700">
                      Cod VAT / CUI: <strong className="text-slate-900">{vatCodeStr}</strong>
                    </div>
                    <div className="text-slate-700">
                      Încărcare → Descărcare:{' '}
                      <strong className="text-slate-900">
                        {pickupDisplay} → {deliveryDisplay}
                      </strong>
                    </div>
                  </div>

                  <div className="p-3.5 rounded-lg border border-slate-300 bg-slate-50 space-y-1">
                    <div className="text-[10px] font-extrabold uppercase text-emerald-800">
                      ANSAMBLU RUTIER &amp; ȘOFER ALOCAT
                    </div>
                    <div className="font-black text-slate-900 text-sm">
                      {docData.tractorPlate} + {docData.trailerPlate}
                    </div>
                    <div className="text-slate-700">
                      Șofer titular: <strong className="text-slate-900">{docData.driverName}</strong>
                    </div>
                    <div className="text-slate-700">
                      Regim termic impus:{' '}
                      <strong className="text-emerald-800">{docData.tempRegime}</strong> ·{' '}
                      {docData.ldm.toFixed(1)} LDM · {docData.weightTons.toFixed(1)}t
                    </div>
                  </div>
                </div>

                <div className="p-3.5 rounded-lg border border-slate-300 bg-slate-50 space-y-1.5">
                  <div className="text-[10.5px] font-extrabold uppercase text-amber-900">
                    CONDIȚII OBLIGATORII DE EXECUȚIE &amp; FRIGO BI-TEMP
                  </div>
                  <ul className="space-y-1 text-[11px] text-slate-800 list-disc pl-4">
                    <li>
                      Marfă: <strong>{docData.cargoDesc}</strong> ({hasExactPallets ? '' : '~'}{palletsCount} paleți). Rampa și semiremorca trebuie pre-răcite înainte de încărcare.
                    </li>
                    <li>
                      Diagrama de temperatură termograf trebuie menținută continuu și predată alături de CMR-ul confirmat (POD) în max. 24h de la descărcare.
                    </li>
                    <li>
                      Orice întârziere la frontieră/rampă, sigiliu rupt sau discrepanță de paleți se anunță imediat în Portalul Șofer / Dispecerat.
                    </li>
                    <li>
                      Termen de plată: <strong>{dueDateStr}</strong>, cu anexă CMR original / e-CMR și termodiagramă.
                    </li>
                  </ul>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-1">
                  <div className="p-3 rounded-lg border border-dashed border-slate-500 min-h-[72px] flex flex-col justify-between bg-slate-50/60">
                    <span className="text-[10px] font-bold uppercase text-blue-900">
                      CONFIRMARE DISPECERAT BLUE TRANS
                    </span>
                    <span className="text-[11px] font-extrabold text-slate-900">
                      {supName} · Dispecerat Oradea
                    </span>
                  </div>
                  <div className="p-3 rounded-lg border border-dashed border-slate-400 min-h-[72px] flex flex-col justify-between bg-slate-50/60">
                    <span className="text-[10px] font-bold uppercase text-slate-600">
                      ACCEPTARE CLIENT / TRANSPORTATOR PARTENER
                    </span>
                    <span className="text-[11px] font-bold text-slate-900">
                      {docData.clientName} · Data: {issueDateStr}
                    </span>
                  </div>
                </div>
              </div>
            )}

            {/* =================================================================
              VIEW 3: PROFORMA / FISCAL INVOICE (EUR)
            ================================================================== */}
            {activeDocTab === 'INVOICE' && !hideInvoice && (
              <div className="space-y-4">
                <div className="flex flex-wrap items-start justify-between gap-4 border-b-2 border-slate-900 pb-3.5">
                  <div className="space-y-1">
                    <span className="inline-block px-2 py-0.5 rounded bg-emerald-100 text-emerald-800 border border-emerald-300 text-[10px] font-extrabold uppercase">
                      FACTURĂ TRANSPORT INTERNAȚIONAL DE MARFĂ (EUR)
                    </span>
                    <h2 className="text-lg sm:text-xl font-black text-slate-900 mt-1">
                      FACTURĂ FISCALĂ SERIA BTS NR. {docData.referenceNo}
                    </h2>
                    <p className="text-[11px] text-slate-600">
                      Anexă obligatorie: Scrisoare CMR semnată + Grafic temperatură agregat frigo Bi-Temp Cargo Track.
                    </p>
                  </div>
                  <div className="text-right tabular-nums">
                    <div className="text-[11px] text-slate-700">
                      Data emiterii: <strong className="text-slate-900">{issueDateStr}</strong>
                    </div>
                    <div className="text-[11px] text-slate-700">
                      Scadență plată: <strong className="text-slate-900">{dueDateStr}</strong>
                    </div>
                    {docData.clientRef && (
                      <div className="text-[11px] text-slate-700">
                        Ref. Client: <strong className="text-slate-900">{docData.clientRef}</strong>
                      </div>
                    )}
                    <div className="text-[11px] text-emerald-800 font-bold mt-0.5">
                      Monedă facturare: EUR (€)
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="p-3.5 rounded-lg border border-slate-300 bg-slate-50 space-y-1">
                    <div className="text-[10px] font-extrabold uppercase text-blue-900">
                      FURNIZOR (PRESTATOR TRANSPORT)
                    </div>
                    <div className="font-black text-slate-900 text-sm">
                      {supName}
                    </div>
                    <div className="text-slate-700">
                      CUI: {supCif} · Reg. Com.: {supRegCom}
                    </div>
                    <div className="text-slate-700">
                      Sediul: {supAddress}
                    </div>
                    <div className="text-emerald-800 font-bold tabular-nums pt-1">
                      IBAN EUR: {supIban} · SWIFT: {supSwift}
                    </div>
                  </div>

                  <div className="p-3.5 rounded-lg border border-slate-300 bg-slate-50 space-y-1">
                    <div className="text-[10px] font-extrabold uppercase text-amber-900">
                      CLIENT (BENEFICIAR)
                    </div>
                    <div className="font-black text-slate-900 text-sm">
                      {docData.clientName}
                    </div>
                    <div className="text-slate-700">
                      Cod TVA Intracomunitar (VIES): <strong className="text-slate-900">{vatCodeStr}</strong>
                    </div>
                    <div className="text-slate-700">
                      Coridor facturat: <strong className="text-slate-900">{pickupDisplay} → {deliveryDisplay}</strong>
                    </div>
                    <div className="text-slate-700">
                      Ansamblu rutier:{' '}
                      <strong className="text-slate-900">
                        {docData.tractorPlate} + {docData.trailerPlate}
                      </strong>{' '}
                      ({docData.driverName})
                    </div>
                  </div>
                </div>

                <div className="rounded-lg border border-slate-300 overflow-hidden">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="bg-slate-100 text-slate-700 uppercase text-[10px] border-b border-slate-300">
                        <th className="py-2.5 px-3">Nr.</th>
                        <th className="py-2.5 px-3">Denumire Servicii Transport &amp; Detalii Cursă</th>
                        <th className="py-2.5 px-3">Cantitate / LDM</th>
                        <th className="py-2.5 px-3">Valoare Netă (EUR)</th>
                        <th className="py-2.5 px-3">Regim TVA</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200 bg-white">
                      <tr>
                        <td className="py-3 px-3 tabular-nums font-bold text-slate-900">1</td>
                        <td className="py-3 px-3">
                          <div className="font-bold text-slate-900">
                            Transport rutier internațional frigorific: {pickupDisplay} → {deliveryDisplay}
                          </div>
                          <div className="text-[11px] text-slate-600 mt-0.5">
                            Ansamblu: {docData.tractorPlate} + {docData.trailerPlate} · Marfă: {docData.cargoDesc} · {palletsCount} pal · {docData.weightTons.toFixed(1)}T · Regim termic: {docData.tempRegime}
                          </div>
                        </td>
                        <td className="py-3 px-3 tabular-nums font-bold text-slate-900">
                          1 cursă ({docData.ldm.toFixed(1)} LDM)
                        </td>
                        <td className="py-3 px-3 tabular-nums font-black text-slate-900">
                          {docData.revenueEur.toFixed(2)} €
                        </td>
                        <td className="py-3 px-3 text-[11px] text-slate-700">
                          {isRoStandardVat
                            ? '21% (TVA Standard România)'
                            : '0% (Taxare inversă intracomunitară)'}
                        </td>
                      </tr>
                    </tbody>
                  </table>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-4 pt-2 border-t-2 border-slate-900">
                  <div className="text-[11px] text-slate-600">
                    {isRoStandardVat
                      ? 'Factură fiscală emisă cu TVA 21% conform Art. 291 alin. (1) Cod Fiscal (Legea 227/2015, actualizată prin Legea 141/2025).'
                      : 'Scutit cu drept de deducere / Taxare inversă conform Art. 278 alin. (2) Cod Fiscal (Dir. 2006/112/CE).'}
                  </div>
                  <div className="text-right tabular-nums">
                    {isRoStandardVat ? (
                      <div className="space-y-0.5">
                        <div className="text-[11px] text-slate-600">
                          Total Net: <strong className="text-slate-900">{docData.revenueEur.toFixed(2)} EUR</strong> · TVA 21%: <strong className="text-slate-900">{vatAmountEur.toFixed(2)} EUR</strong>
                        </div>
                        <div className="text-xl font-black text-slate-900">
                          Total de Plată: {grossTotalEur.toFixed(2)} EUR
                        </div>
                      </div>
                    ) : (
                      <>
                        <div className="text-[11px] text-slate-600">
                          Total Net de Plată:
                        </div>
                        <div className="text-xl font-black text-slate-900">
                          {docData.revenueEur.toFixed(2)} EUR
                        </div>
                      </>
                    )}
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
};
