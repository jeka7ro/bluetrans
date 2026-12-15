import React, { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import QRCode from 'qrcode';
import { Printer, X } from 'lucide-react';
import type { FinanceDocType, FinanceInvoiceLine } from '../data/tmsSyncClient';
import { DynamicBrandLogo } from './DynamicBrandLogo';

export interface PrintableInvoiceSheetData {
  invoiceNo: string;
  series?: string;
  docType?: FinanceDocType;
  issueDate: string;
  dueDate?: string;
  currency: string;
  bnrRateUsed?: number;
  supplierName: string;
  supplierVat: string;
  supplierRegCom?: string;
  supplierAddress?: string;
  supplierCity?: string;
  supplierIban?: string;
  supplierBank?: string;
  clientName: string;
  clientVat?: string;
  clientRegCom?: string;
  clientCountry?: string;
  clientAddress?: string;
  clientCity?: string;
  lines: FinanceInvoiceLine[];
  subtotal: number;
  vatAmount: number;
  grossTotal: number;
  isReverseCharge?: boolean;
  notes?: string;
  tripRef?: string;
  uitCode?: string;
  accentColor?: string;
}

function buildEpcPayload(opts: {
  iban: string;
  beneficiaryName: string;
  currency: string;
  amount: number;
  remittance: string;
}) {
  const cleanIban = String(opts.iban || '')
    .replace(/\([^)]*\)/g, '')
    .replace(/[^A-Z0-9]/gi, '')
    .toUpperCase();
  if (cleanIban.length < 14 || opts.amount <= 0) return '';
  return [
    'BCD',
    '002',
    '1',
    'SCT',
    '',
    String(opts.beneficiaryName || 'BLUE TRANS SPEDITION SRL').trim().slice(0, 70),
    cleanIban,
    `${String(opts.currency || 'EUR').toUpperCase()}${Math.abs(opts.amount).toFixed(2)}`,
    '',
    '',
    String(opts.remittance || '').slice(0, 140),
  ].join('\n');
}

function formatDateRo(raw?: string): string {
  if (!raw) return '—';
  const m = String(raw).trim().match(/^(\d{4})-(\d{2})-(\d{2})/);
  return m ? `${m[3]}.${m[2]}.${m[1]}` : raw;
}

function formatMoney(val: number, curr: string): string {
  const safe = Number.isFinite(val) ? val : 0;
  return `${safe.toLocaleString('ro-RO', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })} ${curr}`;
}

export const FinancePrintableInvoiceSheet: React.FC<{ data: PrintableInvoiceSheetData }> = ({
  data,
}) => {
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const isForeign = useMemo(() => {
    const country = String(data.clientCountry || '').trim().toUpperCase();
    if (country && country !== 'RO') return true;
    const vat = String(data.clientVat || '').trim().toUpperCase();
    if (vat && !vat.startsWith('RO') && /^[A-Z]{2}/.test(vat)) return true;
    const curr = String(data.currency || '').trim().toUpperCase();
    if (curr && curr !== 'RON' && curr !== 'LEI') return true;
    return false;
  }, [data.clientCountry, data.clientVat, data.currency]);

  const docHeading = useMemo(() => {
    if (data.docType === 'proforma') return isForeign ? 'FACTURĂ PROFORMĂ / PROFORMA INVOICE' : 'FACTURĂ PROFORMĂ';
    if (data.docType === 'storno') return isForeign ? 'FACTURĂ STORNO / CREDIT NOTE' : 'FACTURĂ STORNO';
    if (data.docType === 'reinvoice') return isForeign ? 'RE-FACTURĂ / RE-INVOICE' : 'RE-FACTURĂ';
    return isForeign ? 'FACTURĂ / INVOICE' : 'FACTURĂ';
  }, [data.docType, isForeign]);

  const effectiveIban = useMemo(() => {
    return String(data.supplierIban || '')
      .replace(/\([^)]*\)/g, '')
      .replace(/[^A-Z0-9]/gi, '')
      .toUpperCase();
  }, [data.supplierIban]);

  useEffect(() => {
    let cancelled = false;
    const payload = buildEpcPayload({
      iban: effectiveIban,
      beneficiaryName: data.supplierName,
      currency: data.currency || 'EUR',
      amount: data.grossTotal,
      remittance: `Factura ${data.invoiceNo}`,
    });
    if (!payload) {
      setQrDataUrl('');
      return;
    }
    QRCode.toDataURL(payload, { width: 144, margin: 1 })
      .then((url) => {
        if (!cancelled) setQrDataUrl(url);
      })
      .catch(() => {
        if (!cancelled) setQrDataUrl('');
      });
    return () => {
      cancelled = true;
    };
  }, [effectiveIban, data.supplierName, data.currency, data.grossTotal, data.invoiceNo]);

  const accent = data.accentColor || '#007AFF';
  const showRonEq = String(data.currency || '').toUpperCase() !== 'RON' && Number(data.bnrRateUsed || 0) > 0;
  const displayCustomerVat = (() => {
    const c = String(data.clientVat || '').trim();
    const isRo = !data.clientCountry || data.clientCountry.toUpperCase() === 'RO';
    if (isRo && /^\d+$/.test(c) && Math.abs(data.vatAmount) > 0) return `RO${c}`;
    return c;
  })();

  return (
    <div className="bg-white text-slate-900 p-6 sm:p-8 max-w-[820px] mx-auto font-sans">
      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start gap-6 border-b border-slate-200 pb-6 mb-6">
        <div className="space-y-1.5 text-xs sm:text-sm text-slate-600">
          <div className="flex items-center gap-3 mb-2">
            <DynamicBrandLogo
              height={58}
              variant="badge"
              tone="print"
              companyName={data.supplierName}
              companyTagline="Transport & Logistică Frigo Internațională"
              isWhiteLabel={Boolean(data.supplierName && !/blue\s*trans/i.test(data.supplierName))}
              className="shrink-0"
            />
            <div>
              <h2 className="text-lg sm:text-xl font-black text-slate-900 leading-tight">
                {data.supplierName}
              </h2>
              <div className="text-[11px] font-semibold text-slate-500">
                Transport &amp; Logistică Frigo Internațională
              </div>
            </div>
          </div>
          <p>
            <strong>CUI:</strong> {data.supplierVat}
          </p>
          {data.supplierRegCom && (
            <p>
              <strong>Reg. Com.:</strong> {data.supplierRegCom}
            </p>
          )}
          {data.supplierAddress && (
            <p>
              <strong>Adresă:</strong> {data.supplierAddress}
              {data.supplierCity && !data.supplierAddress.toLowerCase().includes(data.supplierCity.toLowerCase())
                ? `, ${data.supplierCity}`
                : ''}
            </p>
          )}
          {effectiveIban && (
            <p>
              <strong>IBAN ({data.currency || 'EUR'}):</strong> {effectiveIban}
            </p>
          )}
          {data.supplierBank && (
            <p>
              <strong>Bancă:</strong> {data.supplierBank}
            </p>
          )}
        </div>

        <div className="sm:text-right space-y-1.5">
          <h3 className="text-xl sm:text-2xl font-black tracking-tight text-slate-800">
            {docHeading}
          </h3>
          <div className="text-xs sm:text-sm text-slate-600 space-y-0.5">
            <p>
              <strong>{isForeign ? 'Serie / Număr (Series / No):' : 'Serie / Număr:'}</strong>{' '}
              <span className="font-bold text-slate-900 whitespace-nowrap">{data.invoiceNo}</span>
            </p>
            <p>
              <strong>{isForeign ? 'Data emiterii / Issue date:' : 'Data emiterii:'}</strong>{' '}
              {formatDateRo(data.issueDate)}
            </p>
            {data.dueDate && (
              <p>
                <strong>{isForeign ? 'Scadență / Due date:' : 'Scadență:'}</strong>{' '}
                {formatDateRo(data.dueDate)}
              </p>
            )}
            {data.tripRef && data.tripRef !== 'DIRECT' && (
              <p>
                <strong>Ref. Cursă:</strong> {data.tripRef}
              </p>
            )}
            {data.uitCode && (
              <p>
                <strong>Cod UIT e-Transport:</strong> {data.uitCode}
              </p>
            )}
          </div>
        </div>
      </div>

      {/* Client */}
      <div className="mb-6 p-4 rounded-xl bg-slate-50 border border-slate-200">
        <div className="text-[11px] font-bold text-slate-500 uppercase tracking-wider mb-1">
          {isForeign ? 'Client / Customer' : 'Client / Cumpărător'}
        </div>
        <div className="text-base font-extrabold text-slate-900">{data.clientName}</div>
        <div className="text-xs sm:text-sm text-slate-600 mt-1 space-y-0.5">
          {displayCustomerVat && (
            <p>
              <strong>{isForeign ? 'CIF / VAT ID:' : 'CUI:'}</strong> {displayCustomerVat}
            </p>
          )}
          {data.clientRegCom && (
            <p>
              <strong>{isForeign ? 'Reg. Com. / Trade Reg.:' : 'Reg. Com.:'}</strong>{' '}
              {data.clientRegCom}
            </p>
          )}
          {(data.clientAddress || data.clientCity || data.clientCountry) && (
            <p>
              <strong>{isForeign ? 'Adresă / Address:' : 'Adresă:'}</strong>{' '}
              {[data.clientAddress, data.clientCity, data.clientCountry].filter(Boolean).join(', ')}
            </p>
          )}
        </div>
      </div>

      {/* Lines table */}
      <div className="overflow-x-auto mb-6">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="border-b-2 border-slate-800 text-xs text-slate-700">
              <th className="py-2 pr-2 w-8">{isForeign ? 'Nr.' : 'Nr.'}</th>
              <th className="py-2 pr-2">
                {isForeign ? 'Denumire / Description' : 'Denumire produse / servicii'}
              </th>
              <th className="py-2 px-2 text-center">{isForeign ? 'U.M. / Unit' : 'U.M.'}</th>
              <th className="py-2 px-2 text-right">{isForeign ? 'Cant. / Qty' : 'Cant.'}</th>
              <th className="py-2 px-2 text-right">
                {isForeign ? 'Preț unitar / Unit price' : 'Preț unitar'}
              </th>
              <th className="py-2 px-2 text-right">{isForeign ? 'Valoare / Amount' : 'Valoare'}</th>
              <th className="py-2 pl-2 text-right">{isForeign ? 'TVA / VAT' : 'TVA'}</th>
            </tr>
          </thead>
          <tbody className="text-xs sm:text-sm divide-y divide-slate-200 border-b border-slate-200">
            {(data.lines || []).map((line, idx) => (
              <tr key={line.id || idx}>
                <td className="py-2.5 pr-2 text-slate-500">{idx + 1}</td>
                <td className="py-2.5 pr-2 font-medium text-slate-900">
                  {line.code && (
                    <span className="text-[10.5px] font-semibold text-slate-500 mr-1.5">
                      [{line.code}]
                    </span>
                  )}
                  {line.description}
                </td>
                <td className="py-2.5 px-2 text-center text-slate-600 whitespace-nowrap">{line.unit || 'cursa'}</td>
                <td className="py-2.5 px-2 text-right text-slate-700 whitespace-nowrap">{line.quantity}</td>
                <td className="py-2.5 px-2 text-right text-slate-700 whitespace-nowrap">
                  {formatMoney(Number(line.unitPrice || 0), data.currency)}
                </td>
                <td className="py-2.5 px-2 text-right font-semibold text-slate-900 whitespace-nowrap">
                  {formatMoney(Number(line.total || 0), data.currency)}
                </td>
                <td className="py-2.5 pl-2 text-right text-slate-600 whitespace-nowrap">{line.vatRate}%</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Bottom: QR EPC + Totals */}
      <div className="flex flex-col sm:flex-row justify-between items-start gap-6 mb-6">
        {effectiveIban && qrDataUrl ? (
          <div className="flex items-center gap-3 p-3 bg-slate-50 border border-slate-200 rounded-xl max-w-[360px]">
            <div className="p-1 bg-white rounded-lg border border-slate-200 shrink-0">
              <img src={qrDataUrl} alt={`QR EPC ${data.invoiceNo}`} className="w-16 h-16" />
            </div>
            <div className="text-xs leading-tight text-slate-700 min-w-0">
              <div className="font-bold text-[11px]" style={{ color: accent }}>
                {isForeign ? 'SCANEAZĂ ȘI PLĂTEȘTE / SCAN & PAY' : 'SCANEAZĂ ȘI PLĂTEȘTE'}
              </div>
              <div className="text-[10px] text-slate-500 mt-0.5">
                Mobile Banking (SEPA / EPC069-12)
              </div>
              <div className="font-semibold text-slate-900 mt-1 break-all text-[11px]">
                IBAN: {effectiveIban}
              </div>
            </div>
          </div>
        ) : (
          <div />
        )}

        <div className="w-full sm:w-[360px] space-y-1.5 shrink-0">
          <div className="flex justify-between py-1.5 text-sm border-b border-slate-200 gap-3">
            <span className="text-slate-600">{isForeign ? 'Subtotal (excl. VAT)' : 'Subtotal'}</span>
            <span className="font-bold text-slate-900 whitespace-nowrap">
              {formatMoney(data.subtotal, data.currency)}
            </span>
          </div>
          <div className="flex justify-between py-1.5 text-sm border-b border-slate-200 gap-3">
            <span className="text-slate-600">{isForeign ? 'Total TVA / Total VAT' : 'Total TVA'}</span>
            <span className="font-bold text-slate-900 whitespace-nowrap">
              {formatMoney(data.vatAmount, data.currency)}
            </span>
          </div>
          <div
            className="flex justify-between items-center gap-3 py-2.5 px-3.5 text-sm sm:text-[15px] font-black text-white rounded-xl shadow-sm mt-2"
            style={{ backgroundColor: accent }}
          >
            <span className="whitespace-nowrap">{isForeign ? 'TOTAL / TOTAL DUE:' : 'TOTAL DE PLATĂ:'}</span>
            <span className="whitespace-nowrap">{formatMoney(data.grossTotal, data.currency)}</span>
          </div>
          {showRonEq && (
            <div className="flex justify-between text-[11.5px] text-slate-600 pt-1">
              <span>Echivalent BNR (1 {data.currency} = {Number(data.bnrRateUsed).toFixed(4)} Lei)</span>
              <strong className="text-slate-800">
                ≈ {formatMoney(data.grossTotal * Number(data.bnrRateUsed || 5), 'RON')}
              </strong>
            </div>
          )}
        </div>
      </div>

      {/* Notes & Reverse Charge */}
      {(data.notes || data.isReverseCharge) && (
        <div className="text-xs text-slate-600 border-t border-slate-200 pt-4 space-y-1">
          {data.isReverseCharge && (
            <p className="font-semibold text-slate-700">
              VAT reverse charge – VAT to be accounted for by the recipient in accordance with Article 196 of Council Directive 2006/112/EC.
            </p>
          )}
          {data.notes && (
            <p className="whitespace-pre-line">
              <strong>{isForeign ? 'Mențiuni / Notes:' : 'Mențiuni:'}</strong> {data.notes}
            </p>
          )}
        </div>
      )}
    </div>
  );
};

export const FinancePrintablePreviewModal: React.FC<{
  open: boolean;
  data: PrintableInvoiceSheetData | null;
  badgeText?: string;
  onClose: () => void;
}> = ({ open, data, badgeText, onClose }) => {
  useEffect(() => {
    if (!open) return;
    document.body.classList.add('modal-scroll-locked');
    document.body.style.overflow = 'hidden';
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.classList.remove('modal-scroll-locked');
      document.body.style.overflow = '';
    };
  }, [open, onClose]);

  if (!open || !data || typeof document === 'undefined') return null;

  return createPortal(
    <div
      onClick={onClose}
      className="modal-backdrop-lock tps-trip-pdf-overlay fixed inset-0 z-[120] bg-black/70 backdrop-blur-md flex items-center justify-center p-2 sm:p-5"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={`Previzualizare PDF ${data.invoiceNo}`}
        onClick={(e) => e.stopPropagation()}
        className="tps-trip-pdf-dialog w-full max-w-5xl max-h-[92dvh] bg-white text-slate-900 rounded-2xl shadow-2xl flex flex-col overflow-hidden"
      >
        <div className="px-4 py-3 border-b border-slate-200 flex items-center justify-between gap-3 bg-slate-50 shrink-0 print:hidden">
          <div className="flex items-center gap-2.5 min-w-0 flex-wrap">
            <span className="text-sm font-bold text-slate-900 truncate">
              Previzualizare Document {data.invoiceNo}
            </span>
            {badgeText && (
              <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-500/12 text-emerald-700 border border-emerald-500/20">
                {badgeText}
              </span>
            )}
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => window.print()}
              className="px-3.5 h-8 rounded-full bg-[#007AFF] hover:bg-[#0066CC] text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Printează / PDF</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Închide previzualizarea"
              className="w-8 h-8 rounded-full bg-slate-200/80 hover:bg-slate-200 text-slate-700 inline-flex items-center justify-center cursor-pointer"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        </div>
        <div className="tps-trip-pdf-scroller flex-1 overflow-y-auto overscroll-contain bg-slate-100 p-2 sm:p-5">
          <div className="bg-white rounded-xl shadow-sm border border-slate-200">
            <FinancePrintableInvoiceSheet data={data} />
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
};
