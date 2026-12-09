import React from 'react';
import { createPortal } from 'react-dom';
import {
  Printer,
  X,
  ShieldCheck,
} from 'lucide-react';
import { DynamicBrandLogo } from './DynamicBrandLogo';
import {
  TRIP_DIRECTION_META,
  type PlanningTripGroup,
} from '../utils/tripGrouping';
import type { HourlyPlanningCard } from './Planning7DaysView';

type TripPalletType = 'Europallet' | 'Blokpallet' | 'CC TAG 6' | 'Eenmalige';

type TripCardWithMeta = HourlyPlanningCard & {
  palletType?: TripPalletType;
  colli?: number;
  tempMin?: number;
  tempMax?: number;
  stackable?: boolean;
  palletExchange?: boolean;
  loadingRef?: string;
  deliveryRef?: string;
  crossingInfo?: string;
  subcontractorInfo?: string;
};

interface TripPdfModalProps {
  trip: PlanningTripGroup | null;
  dayLabel: string;
  onClose: () => void;
  carrierName?: string;
  carrierAddress?: string;
}

function buildDeterministicBarcodeWidths(seed: string): number[] {
  const widths: number[] = [];
  for (let i = 0; i < seed.length; i += 1) {
    const code = seed.charCodeAt(i);
    widths.push(1 + (code % 3));
    widths.push(1 + ((code >> 2) % 2));
    widths.push(2 + ((code >> 4) % 2));
    widths.push(1);
  }
  while (widths.length < 38) {
    widths.push(2, 1, 1, 3);
  }
  return widths.slice(0, 40);
}

/**
 * Șablon printabil / Export PDF pentru un Trip grupat („Laadlijst / Loslijst · Foaie de Parcurs”),
 * aliniat 1:1 cu modelul operativ din `Exemplu TRIP.pdf` (strict FĂRĂ prețuri sau tarife comerciale):
 * - Antet 3 coloane cu detalii cursă/ansamblu/șoferi, sediu transportator, sigla Blue Trans Spedition și cod de bare
 * - Bloc individual per comandă (Încărcare, Client/Sursă, Descărcare, Temp, LDM, Tonaj, Referință, Note/Paleți)
 * - Sumar Totaluri Trip + Caseta „Verificare 8 puncte semiremorcă (interior/exterior)” + Semnături
 */
export const TripPdfModal: React.FC<TripPdfModalProps> = ({
  trip,
  dayLabel,
  onClose,
  carrierName,
  carrierAddress,
}) => {
  if (!trip || typeof document === 'undefined') return null;

  const resolvedCarrierName = carrierName?.trim() || 'SC BLUE TRANS SPEDITION SRL';
  const resolvedCarrierAddress = carrierAddress?.trim() || 'Calea Borșului nr. 45';

  const dirMeta = TRIP_DIRECTION_META[trip.tripType];
  const issueDateStr = new Date().toLocaleDateString('ro-RO');
  const formatTemp = (t: number) => `${t > 0 ? `+${t}` : t}°C`;
  const tempSummary =
    trip.minTempCelsius === trip.maxTempCelsius
      ? formatTemp(trip.minTempCelsius)
      : `${formatTemp(trip.minTempCelsius)} / ${formatTemp(trip.maxTempCelsius)}`;
  const estTotalPallets = trip.cards.reduce(
    (sum, c) =>
      sum +
      (typeof c.pallets === 'number' && Number.isFinite(c.pallets) && c.pallets > 0
        ? Math.round(c.pallets)
        : Math.max(1, Math.round(Number(c.ldm || 0) * 2.5))),
    0
  );
  const allPalletsExact = trip.cards.every(
    (c) => typeof c.pallets === 'number' && Number.isFinite(c.pallets) && c.pallets > 0
  );
  const palletTotalsByType = trip.cards.reduce<Map<TripPalletType, number>>((acc, rawCard) => {
    const c = rawCard as TripCardWithMeta;
    const count =
      typeof c.pallets === 'number' && Number.isFinite(c.pallets) && c.pallets > 0
        ? Math.round(c.pallets)
        : Math.max(1, Math.round(Number(c.ldm || 0) * 2.5));
    const pType: TripPalletType = c.palletType || 'Europallet';
    acc.set(pType, (acc.get(pType) || 0) + count);
    return acc;
  }, new Map<TripPalletType, number>());
  const palletTotalEntries = Array.from(palletTotalsByType.entries());
  const barcodeWidths = buildDeterministicBarcodeWidths(trip.tripNumber);

  const renderBarcodeSvg = () => {
    let x = 2;
    const bars: Array<{ x: number; w: number }> = [];
    barcodeWidths.forEach((w, idx) => {
      if (idx % 2 === 0) {
        bars.push({ x, w: w * 1.8 });
      }
      x += w * 2.2;
    });
    return (
      <svg
        viewBox={`0 0 ${Math.max(120, Math.ceil(x + 2))} 28`}
        className="h-7 w-40 ml-auto block"
        aria-hidden="true"
      >
        {bars.map((b, i) => (
          <rect key={i} x={b.x} y={0} width={b.w} height={28} fill="#0f172a" />
        ))}
      </svg>
    );
  };

  return createPortal(
    <div
      onClick={onClose}
      className="tps-trip-pdf-overlay modal-backdrop-lock fixed inset-0 z-[60] bg-black/75 backdrop-blur-md flex items-center justify-center p-3 sm:p-5 overscroll-contain print:static print:p-0 print:bg-transparent"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-label={`Export PDF ${trip.tripNumber}`}
        className="tps-trip-pdf-dialog tahoe-glass-elevated rounded-[28px] w-[min(96vw,980px)] h-[min(92dvh,840px)] p-4 sm:p-6 flex flex-col gap-3.5 shadow-2xl border border-white/20 overflow-clip print:w-full print:h-auto print:overflow-visible print:border-0 print:shadow-none print:bg-transparent print:p-0"
      >
        {/* Top Action Bar */}
        <div className="shrink-0 flex flex-wrap items-center justify-between gap-2 border-b border-white/15 pb-3 print:hidden">
          <div className="flex flex-wrap items-center gap-2">
            <span className="px-3 py-1 rounded-full bg-white/10 text-white border border-white/15 text-xs font-extrabold tabular-nums">
              {trip.tripNumber}
            </span>
            <span className="px-2.5 py-1 rounded-full bg-white/[0.06] text-white/80 border border-white/15 text-[11px] font-bold">
              {dirMeta.label}
            </span>
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white/[0.06] text-white/80 border border-white/15 text-[11px] font-semibold">
              <ShieldCheck className="w-3.5 h-3.5 shrink-0 text-white/75" aria-hidden="true" />
              <span>Model Operativ Șofer · Fără prețuri</span>
            </span>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              data-testid="trip-pdf-print-btn"
              onClick={() => window.print()}
              title="Printează / Export PDF"
              aria-label="Printează / Export PDF"
              className="tahoe-btn-primary w-9 h-9 rounded-full text-white flex items-center justify-center cursor-pointer transition"
            >
              <Printer className="w-4 h-4 shrink-0" />
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Închide fereastra Export PDF Trip"
              className="tahoe-btn-secondary w-9 h-9 rounded-full text-white/85 hover:text-white flex items-center justify-center cursor-pointer transition"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Printable A4 White Sheet — Aligned 1:1 with Exemplu TRIP.pdf Structure (NO PRICES) */}
        <div className="tps-trip-pdf-scroller flex-1 min-h-0 overflow-y-auto overscroll-contain pr-0.5 print:overflow-visible">
          <div
            id="trip-pdf-printable-sheet"
            className="bg-white text-slate-900 rounded-2xl p-5 sm:p-7 space-y-4 shadow-xl border border-slate-200 print:shadow-none print:border-0 print:rounded-none print:p-0 text-[11.5px] leading-snug"
          >
            {/* PAGE HEADER (3 Columns matching Exemplu TRIP.pdf) */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 border-b-2 border-slate-900 pb-3.5 items-start">
              {/* Left Column: Title + Key-Value Operational Metadata */}
              <div className="space-y-1.5">
                <h1 className="text-base font-black text-slate-900 underline underline-offset-4 tracking-tight">
                  Laadlijst / Loslijst · Foaie Trip
                </h1>
                <table className="w-full text-[11px] border-collapse">
                  <tbody>
                    <tr>
                      <td className="py-0.5 pr-2 text-slate-600 font-semibold w-28">Cursa / Trip :</td>
                      <td className="py-0.5 font-black text-slate-900 tabular-nums">
                        {trip.tripNumber} ({dirMeta.label})
                      </td>
                    </tr>
                    <tr>
                      <td className="py-0.5 pr-2 text-slate-600 font-semibold">Data :</td>
                      <td className="py-0.5 font-bold text-slate-900">
                        {dayLabel} · Emis: {issueDateStr}
                      </td>
                    </tr>
                    <tr>
                      <td className="py-0.5 pr-2 text-slate-600 font-semibold">Autocamion :</td>
                      <td className="py-0.5 font-black text-slate-900 tabular-nums">{trip.tractorPlate}</td>
                    </tr>
                    <tr>
                      <td className="py-0.5 pr-2 text-slate-600 font-semibold">Semiremorcă :</td>
                      <td className="py-0.5 font-black text-slate-900 tabular-nums">{trip.trailerId}</td>
                    </tr>
                    <tr>
                      <td className="py-0.5 pr-2 text-slate-600 font-semibold">Șofer :</td>
                      <td className="py-0.5 font-bold text-slate-900">{trip.driversLabel}</td>
                    </tr>
                    <tr>
                      <td className="py-0.5 pr-2 text-slate-600 font-semibold">Transportator :</td>
                      <td className="py-0.5 font-bold text-slate-900">{resolvedCarrierName}</td>
                    </tr>
                    <tr>
                      <td className="py-0.5 pr-2 text-slate-600 font-semibold">Coridor / Rută :</td>
                      <td className="py-0.5 font-bold text-blue-800">{trip.firstStop} → {trip.lastStop}</td>
                    </tr>
                    <tr>
                      <td className="py-0.5 pr-2 text-slate-600 font-semibold">Sealnr. :</td>
                      <td className="py-0.5 font-semibold text-slate-700">Verificat / __________________</td>
                    </tr>
                  </tbody>
                </table>
              </div>

              {/* Center Column: Carrier Office Info */}
              <div className="md:px-3 space-y-0.5 text-[11px] text-slate-700">
                <div className="font-black text-xs text-slate-900">{resolvedCarrierName}</div>
                <div>{resolvedCarrierAddress}</div>
                <div>410605 Oradea · România</div>
                <div>Dispecerat: dispecerat@bluetrans.ro</div>
                <div className="pt-2">
                  <span
                    className="inline-block px-2 py-0.5 rounded text-[10px] font-black uppercase"
                    style={{ backgroundColor: dirMeta.printBg, color: dirMeta.printText }}
                  >
                    {dirMeta.label} · {trip.clientCount} clienți · {trip.cargoCount} mărfuri
                  </span>
                </div>
                <div className="pt-1 text-[10.5px] font-extrabold text-emerald-800">
                  EXEMPLAR OPERATIV ȘOFER (FĂRĂ TARIFE)
                </div>
              </div>

              {/* Right Column: Official Brand Logo + Barcode */}
              <div className="flex flex-col items-end gap-1.5 text-right">
                <DynamicBrandLogo height={72} variant="badge" tone="print" />
                {renderBarcodeSvg()}
                <div className="text-[10px] font-bold tracking-widest text-slate-500 tabular-nums">
                  {trip.tractorPlate} / {trip.trailerId} · {trip.tripNumber}
                </div>
              </div>
            </div>

            {/* PER-ORDER BLOCKS (Structured like Exemplu TRIP.pdf: Loading / Transit / Unloading + Cargo + Notes, ZERO PRICES) */}
            <div className="divide-y-2 divide-slate-300">
              {trip.cards.map((rawOrderCard, idx) => {
                const orderCard = rawOrderCard as TripCardWithMeta;
                const [rawFrom = trip.firstStop, rawTo = trip.lastStop] =
                  orderCard.routeLabel.split('→').map((s) => s.trim());
                const hasExactPallets =
                  typeof orderCard.pallets === 'number' &&
                  Number.isFinite(orderCard.pallets) &&
                  orderCard.pallets > 0;
                const palletsCount = hasExactPallets
                  ? Math.round(orderCard.pallets!)
                  : Math.max(1, Math.round(Number(orderCard.ldm || 0) * 2.5));
                const palletType: TripPalletType = orderCard.palletType || 'Europallet';
                const colliCount =
                  typeof orderCard.colli === 'number' &&
                  Number.isFinite(orderCard.colli) &&
                  orderCard.colli > 0
                    ? Math.round(orderCard.colli)
                    : null;
                const orderTempLabel =
                  typeof orderCard.tempMin === 'number' &&
                  typeof orderCard.tempMax === 'number'
                    ? `${formatTemp(orderCard.tempMin)} ... ${formatTemp(orderCard.tempMax)}`
                    : typeof orderCard.tempMin === 'number'
                      ? formatTemp(orderCard.tempMin)
                      : typeof orderCard.tempMax === 'number'
                        ? formatTemp(orderCard.tempMax)
                        : formatTemp(orderCard.tempCelsius);
                const stackableLabel =
                  orderCard.stackable === false ? 'Nestivuibil' : 'Stivuibil';
                const palletExchangeLabel =
                  typeof orderCard.palletExchange === 'boolean'
                    ? `Schimb paleți: ${orderCard.palletExchange ? 'DA' : 'NU'}`
                    : 'Schimb paleți: La rampă';
                const orderRefCode = (orderCard.linkedLoadId || orderCard.id).toUpperCase();
                const displayOrderRef = orderCard.clientRef?.trim() || orderRefCode;
                const pickupAddress = orderCard.pickupAddress?.trim();
                const deliveryAddress = orderCard.deliveryAddress?.trim();
                const loadingRef = orderCard.loadingRef?.trim();
                const deliveryRef = orderCard.deliveryRef?.trim();
                const crossingInfo = orderCard.crossingInfo?.trim();
                const subcontractorInfo = orderCard.subcontractorInfo?.trim();

                return (
                  <section
                    key={orderCard.id}
                    className="py-3.5 space-y-2.5 break-inside-avoid"
                  >
                    {/* 3-Column Order Routing Header */}
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-start">
                      {/* Left: Comanda vânzări & Încărcare */}
                      <div className="space-y-1">
                        <div className="flex items-center gap-2">
                          <span className="font-bold text-slate-600">Comandă #{idx + 1}:</span>
                          <span className="font-black text-slate-900 tabular-nums">{displayOrderRef}</span>
                        </div>
                        <div className="flex items-center gap-2">
                          <span className="font-bold text-slate-600">Încărcare:</span>
                          <span className="font-extrabold text-slate-900">
                            {dayLabel} ({orderCard.hourSlot})
                          </span>
                        </div>
                        <div className="flex items-start gap-2.5 pt-0.5">
                          <span
                            className="mt-0.5 w-4 h-4 border-2 border-slate-700 inline-block shrink-0 bg-white"
                            aria-label="Bifă încărcare"
                          />
                          <div>
                            <div className="text-[10px] uppercase font-bold text-slate-500">Adresa Încărcare:</div>
                            <div className="font-extrabold text-slate-900">{rawFrom}</div>
                            {pickupAddress && (
                              <div className="text-[10.5px] font-semibold text-slate-800">
                                {pickupAddress}
                              </div>
                            )}
                            {loadingRef && (
                              <div className="text-[10.5px] font-bold text-slate-700 tabular-nums">
                                Ref. Încărcare: {loadingRef}
                              </div>
                            )}
                            <div className="text-[10.5px] text-slate-600">{orderCard.clientName}</div>
                          </div>
                        </div>
                      </div>

                      {/* Center: Sursă / Coridor Tranzit */}
                      <div className="space-y-1">
                        <div>
                          <span className="font-bold text-slate-600">Client / Sursă: </span>
                          <span className="font-extrabold text-slate-900">{orderCard.clientName}</span>
                        </div>
                        <div className="text-[10.5px] text-slate-600">
                          Regim cursă: <strong className="text-slate-900">{dirMeta.label}</strong>
                        </div>
                        <div className="bg-amber-100/80 border border-amber-300 rounded px-2 py-1 text-[10.5px]">
                          <span className="font-extrabold text-amber-900">Coridor / Secvență: </span>
                          <span className="font-semibold text-slate-900">
                            {trip.fullStops.join(' → ')}
                          </span>
                        </div>
                        {(crossingInfo || subcontractorInfo) && (
                          <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                            {crossingInfo && (
                              <span className="px-2 py-0.5 rounded bg-slate-200 text-slate-900 text-[10px] font-bold">
                                Crossing: {crossingInfo}
                              </span>
                            )}
                            {subcontractorInfo && (
                              <span className="px-2 py-0.5 rounded bg-slate-200 text-slate-900 text-[10px] font-bold">
                                Subcontractor: {subcontractorInfo}
                              </span>
                            )}
                          </div>
                        )}
                      </div>

                      {/* Right: Cumpărător / Destinatar & Descărcare */}
                      <div className="space-y-1">
                        <div>
                          <span className="font-bold text-slate-600">Destinatar / Beneficiar: </span>
                          <span className="font-extrabold text-slate-900">
                            Hub / Depozit {rawTo}
                          </span>
                        </div>
                        <div>
                          <span className="font-bold text-slate-600">Descărcare: </span>
                          <span className="font-extrabold text-slate-900">{rawTo}</span>
                        </div>
                        <div>
                          <div className="text-[10px] uppercase font-bold text-slate-500">Adresa Descărcare:</div>
                          <div className="font-extrabold text-slate-900">{rawTo}</div>
                          {deliveryAddress && (
                            <div className="text-[10.5px] font-semibold text-slate-800">
                              {deliveryAddress}
                            </div>
                          )}
                          {deliveryRef && (
                            <div className="text-[10.5px] font-bold text-slate-700 tabular-nums">
                              Ref. Descărcare: {deliveryRef}
                            </div>
                          )}
                          <div className="text-[10.5px] text-slate-600 tabular-nums">
                            Distanță estimată: {orderCard.kmDist}
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* Cargo Spec Bar (Paleti · Colli · Marfă · Temp · Stivuibil · Schimb · LDM · Tonaj — FĂRĂ PREȚ) */}
                    <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 rounded-lg bg-slate-100 border border-slate-300 text-[11px]">
                      <div className="font-extrabold text-slate-900 flex flex-wrap items-center gap-1.5">
                        <span>
                          {hasExactPallets ? '' : '~'}
                          {palletsCount} {palletType}
                          {colliCount !== null ? ` · ${colliCount} colli` : ''}
                        </span>
                        <span>·</span>
                        <span className="text-blue-900">{orderCard.cargoSpec}</span>
                        <span className="px-1.5 py-0.5 rounded bg-white border border-slate-300 text-[10px] font-bold text-slate-800">
                          {stackableLabel}
                        </span>
                        <span className="px-1.5 py-0.5 rounded bg-white border border-slate-300 text-[10px] font-bold text-slate-800">
                          {palletExchangeLabel}
                        </span>
                      </div>
                      <div className="flex flex-wrap items-center gap-4 tabular-nums">
                        <span>
                          Temp:{' '}
                          <strong className="text-blue-800 font-black">
                            {orderTempLabel}
                          </strong>
                        </span>
                        <span className="font-black text-slate-900">
                          {orderCard.ldm.toFixed(1)} LDM
                        </span>
                        <span className="font-black text-slate-900">
                          {orderCard.weightTons.toFixed(1)} T ({Math.round(orderCard.weightTons * 1000)} kg)
                        </span>
                        <span className="text-slate-600 font-semibold">
                          Ref: {displayOrderRef}
                        </span>
                      </div>
                    </div>

                    {/* Notes (Loading vs Unloading / Pallet Exchange) */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-[10.5px] text-slate-700 pt-0.5">
                      <div>
                        <span className="font-extrabold text-slate-900">Note Încărcare: </span>
                        Verificați temperatura ({orderTempLabel}) și sigiliul înainte de plecare.
                      </div>
                      <div>
                        <span className="font-extrabold text-slate-900">Note Descărcare: </span>
                        {orderCard.palletExchange === false
                          ? 'Fără schimb de paleți la rampă'
                          : orderCard.palletExchange === true
                            ? 'Schimb paleți obligatoriu la rampă'
                            : 'Schimb paleți la rampă (dacă e aplicabil)'}{' '}
                        · Încărcați CMR/POD semnat în Portal Șofer.
                      </div>
                    </div>
                  </section>
                );
              })}
            </div>

            {/* FOOTER TOTALS + 8-POINT TRAILER INSPECTION CHECKLIST (Matching Page 6 of Exemplu TRIP.pdf) */}
            <div className="border-t-2 border-slate-900 pt-3.5 space-y-3 break-inside-avoid">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 bg-slate-50 border border-slate-300 rounded-lg p-3">
                <div className="space-y-0.5">
                  <div className="font-black uppercase text-slate-900 text-[11px]">Totaluri {trip.tripNumber}</div>
                  <div>Partide incluse: <strong>{trip.cargoCount}</strong> ({trip.clientCount} clienți)</div>
                  <div>
                    {allPalletsExact ? 'Total paleți:' : 'Paleți estimați:'}{' '}
                    <strong>
                      {palletTotalEntries.length <= 1
                        ? `${allPalletsExact ? '' : '~'}${estTotalPallets} ${palletTotalEntries[0]?.[0] || 'Europallet'}`
                        : palletTotalEntries
                            .map(
                              ([pType, qty]) =>
                                `${allPalletsExact ? '' : '~'}${qty} ${pType}`
                            )
                            .join(' · ')}
                    </strong>
                  </div>
                </div>
                <div className="space-y-0.5 tabular-nums">
                  <div>
                    Metri încărcați (Total): <strong className="text-blue-900">{trip.totalLdm.toFixed(1)} LDM</strong> / 13.6 LDM
                  </div>
                  <div>
                    Greutate totală: <strong className="text-slate-900">{trip.totalWeightTons.toFixed(1)} T</strong> ({Math.round(trip.totalWeightTons * 1000)} kg)
                  </div>
                  <div>
                    Regim Termic Trip: <strong className="text-blue-900">{tempSummary}</strong>
                  </div>
                </div>
                <div className="space-y-1 text-[10.5px] text-slate-700">
                  <div>Paleți încărcați efectiv: __________________</div>
                  <div>Încărcat de / Dispecer: <strong>Blue Trans Spedition</strong></div>
                </div>
              </div>

              {/* 8-Point Trailer Inside/Outside Check */}
              <div className="border border-slate-300 rounded-lg p-3 space-y-1.5 text-[10.5px]">
                <div className="flex flex-wrap items-center justify-between gap-2 font-bold text-slate-900">
                  <span>
                    8 points to check trailer inside/outside · Verificare 8 puncte semiremorcă (interior/exterior):
                  </span>
                  <span className="font-extrabold">[ &nbsp; ] DA / YES &nbsp;&nbsp; [ &nbsp; ] NU / NO</span>
                </div>
                <ul className="grid grid-cols-2 sm:grid-cols-4 gap-x-3 gap-y-0.5 text-slate-700 list-disc pl-4">
                  <li>Front Wall (Perete frontal)</li>
                  <li>Left side (Partea stângă)</li>
                  <li>Right side (Partea dreaptă)</li>
                  <li>Floor (Podea)</li>
                  <li>Roof (Plafon)</li>
                  <li>Inside / Outside doors (Uși)</li>
                  <li>Outside / Bottom (Șasiu)</li>
                  <li>Clean, dry &amp; odorless</li>
                </ul>
              </div>

              <div className="grid grid-cols-2 gap-4 pt-1 text-[11px] text-slate-800">
                <div>
                  Semnătură Dispecer / Verificat ({issueDateStr}): ________________________________
                </div>
                <div className="text-right">
                  Semnătură Șofer ({trip.driversLabel}): ________________________________
                </div>
              </div>

              <div className="border-t border-slate-300 pt-1.5 flex items-center justify-between text-[10px] text-slate-500">
                <span>
                  {issueDateStr} · Blue Trans Spedition · {trip.tripNumber} (Fără prețuri comerciale)
                </span>
                <span>Exemplar Operativ Șofer</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
};
