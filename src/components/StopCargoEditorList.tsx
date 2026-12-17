import React from 'react';
import {
  CheckCircle2,
  AlertTriangle,
  ExternalLink,
  MapPin,
  Plus,
  Trash2,
} from 'lucide-react';
import type { CargoPalletType, OrderStopPoint } from '../data/mockData';
import { computeLdmFromPallets } from '../data/ldmEngine';
import { PalletTypeSelectOptions } from './LdmReminderPanel';
import { DeliveryDateInput } from './ExpiryCalendarField';
import { GoogleMapsAddressInput } from './GoogleMapsAddressInput';
import { buildGoogleMapsPlaceUrl } from '../utils/googleMapsLinks';

export interface PrimaryStopCargoState {
  city: string;
  countryCode?: string;
  address: string;
  date: string;
  stopRef: string;
  palletType: CargoPalletType;
  pallets: string;
  weightTons: string;
  ldm: string;
  colli: string;
  tempReq: string;
  tempMin?: string;
  tempMax?: string;
  stackable?: boolean;
  palletExchange?: boolean;
  ldmManualOverride?: boolean;
}

export interface StopCargoEditorListProps {
  kind: 'PICKUP' | 'DELIVERY';
  primaryStop: PrimaryStopCargoState;
  onChangePrimary: (patch: Partial<PrimaryStopCargoState>, triggerLdmRecalc?: boolean) => void;
  extraStops: OrderStopPoint[];
  onChangeExtraStops: (next: OrderStopPoint[]) => void;
  useGoogleMapsAutocomplete?: boolean;
  onSelectPrimaryPlace?: (place: { countryCode: string; fullAddress: string }) => void;
  readOnly?: boolean;
  formUid?: string;
  totalLoadedStats?: {
    pallets: number;
    weightTons: number;
    ldm: number;
  };
  /** Optional quick button when client work locations exist (only used in New Order Pickup/Delivery). */
  extraHeaderSlot?: React.ReactNode;
}

function numVal(raw?: string | number): number {
  const n = parseFloat(String(raw ?? '').replace(',', '.'));
  return Number.isFinite(n) ? n : 0;
}

export const StopCargoEditorList: React.FC<StopCargoEditorListProps> = ({
  kind,
  primaryStop,
  onChangePrimary,
  extraStops,
  onChangeExtraStops,
  useGoogleMapsAutocomplete = false,
  onSelectPrimaryPlace,
  readOnly = false,
  formUid = 'stop',
  totalLoadedStats,
  extraHeaderSlot,
}) => {
  const isPickup = kind === 'PICKUP';
  const nounSingular = isPickup ? 'Încărcare' : 'Descărcare';
  const dateLabel = isPickup ? 'Data încărcării' : 'Data descărcării';
  const addrLabel = isPickup ? 'Adresă exactă încărcare' : 'Adresă exactă descărcare';
  const refLabel = isPickup ? 'Ref. Încărcare (Laadref.)' : 'Ref. Descărcare (Losref.)';
  const accentText = isPickup ? 'text-[#64D2FF]' : 'text-[#30D158]';
  const accentBadge = isPickup
    ? 'bg-[#0A84FF]/15 text-[#64D2FF] border-[#0A84FF]/35'
    : 'bg-[#30D158]/15 text-[#30D158] border-[#30D158]/35';

  const recomputePrimaryStop = (
    patch: Partial<PrimaryStopCargoState>,
    shouldRecalc = true
  ) => {
    if (!shouldRecalc) {
      onChangePrimary(patch, false);
      return;
    }
    const nextPalletsStr = patch.pallets !== undefined ? patch.pallets : primaryStop.pallets;
    const nextPalletType = patch.palletType ?? primaryStop.palletType;
    const nextStackable =
      patch.stackable !== undefined ? patch.stackable : Boolean(primaryStop.stackable);
    const palNum = Math.round(numVal(nextPalletsStr));
    const nextPatch: Partial<PrimaryStopCargoState> = { ...patch };
    if (palNum > 0) {
      nextPatch.ldm = String(computeLdmFromPallets(palNum, nextPalletType, nextStackable));
      nextPatch.ldmManualOverride = false;
    }
    onChangePrimary(nextPatch, true);
  };

  const handleUpdateExtra = (stopId: string, patch: Partial<OrderStopPoint>, recalcLdm = false) => {
    onChangeExtraStops(
      extraStops.map((st) => {
        if (st.id !== stopId) return st;
        const merged: OrderStopPoint = { ...st, ...patch };
        if (recalcLdm) {
          const pCount = Math.round(numVal(merged.pallets));
          const pType = merged.palletType || primaryStop.palletType || 'Europallet';
          const stack = Boolean(merged.stackable ?? primaryStop.stackable);
          merged.ldm = pCount > 0 ? computeLdmFromPallets(pCount, pType, stack) : undefined;
        }
        return merged;
      })
    );
  };

  const handleAddStop = () => {
    const defaultType = primaryStop.palletType || 'Europallet';
    onChangeExtraStops([
      ...extraStops,
      {
        id: `${kind}-${Date.now()}-${extraStops.length + 2}`,
        city: '',
        countryCode: primaryStop.countryCode || (isPickup ? 'RO' : 'EU'),
        postalCode: '',
        address: '',
        company: '',
        date: primaryStop.date || '',
        timeFrom: '',
        timeTo: '',
        stopRef: '',
        palletType: defaultType,
        pallets: undefined,
        weightTons: undefined,
        ldm: undefined,
        colli: undefined,
        tempReq: primaryStop.tempReq !== '' ? numVal(primaryStop.tempReq) : undefined,
        stackable: Boolean(primaryStop.stackable),
        palletExchange: Boolean(primaryStop.palletExchange),
      },
    ]);
  };

  // Compute delivery split reconciliation stats if multiple deliveries or explicit delivery pallets exist
  const primaryPalNum = Math.max(0, Math.round(numVal(primaryStop.pallets)));
  const primaryWeightNum = Math.max(0, numVal(primaryStop.weightTons));
  const primaryLdmNum = Math.max(0, numVal(primaryStop.ldm));
  const extraPalSum = extraStops.reduce((s, x) => s + Math.max(0, Math.round(numVal(x.pallets))), 0);
  const extraWeightSum = extraStops.reduce((s, x) => s + Math.max(0, numVal(x.weightTons)), 0);
  const extraLdmSum = extraStops.reduce(
    (s, x) =>
      s +
      (typeof x.ldm === 'number' && x.ldm > 0
        ? x.ldm
        : computeLdmFromPallets(
            Math.max(0, Math.round(numVal(x.pallets))),
            x.palletType || primaryStop.palletType || 'Europallet',
            Boolean(x.stackable ?? primaryStop.stackable)
          )),
    0
  );

  const totalStopPallets = primaryPalNum + extraPalSum;
  const totalStopWeight = Math.round((primaryWeightNum + extraWeightSum) * 100) / 100;
  const totalStopLdm = Math.round((primaryLdmNum + extraLdmSum) * 100) / 100;

  const showSplitReconciliation =
    !isPickup &&
    totalLoadedStats &&
    totalLoadedStats.pallets > 0 &&
    (extraStops.length > 0 || (primaryPalNum > 0 && primaryPalNum !== totalLoadedStats.pallets));
  const splitMatchesLoaded =
    totalLoadedStats && totalStopPallets === totalLoadedStats.pallets;

  const renderPrimaryFormula = () => {
    if (primaryPalNum <= 0) return null;
    const factor =
      primaryStop.palletType === 'Blokpallet'
        ? 0.5
        : primaryStop.palletType === 'CC TAG 6'
          ? 0.312
          : 0.4;
    const autoLdm = computeLdmFromPallets(
      primaryPalNum,
      primaryStop.palletType,
      Boolean(primaryStop.stackable)
    );
    const floorUnits = primaryStop.stackable ? Math.ceil(primaryPalNum / 2) : primaryPalNum;
    return (
      <div
        className={`px-3 py-1.5 rounded-xl border text-[11px] font-semibold flex flex-wrap items-center justify-between gap-2 ${
          autoLdm > 13.6
            ? 'bg-amber-500/15 border-amber-500/40 text-amber-200'
            : 'bg-[#0A84FF]/10 border-[#0A84FF]/30 text-[#64D2FF]'
        }`}
      >
        <span>
          {primaryStop.stackable
            ? `${primaryPalNum} ${primaryStop.palletType} (suprapozabil → ${floorUnits} locuri podea) × ${factor} = ${autoLdm} LDM`
            : `${primaryPalNum} ${primaryStop.palletType} × ${factor} = ${autoLdm} LDM`}
        </span>
        {primaryStop.ldmManualOverride && !readOnly && (
          <button
            type="button"
            onClick={() => recomputePrimaryStop({}, true)}
            className="underline font-bold cursor-pointer"
          >
            Recalculează LDM
          </button>
        )}
      </div>
    );
  };

  return (
    <div className="space-y-3" data-testid={`stop-cargo-section-${kind.toLowerCase()}`}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 flex-wrap">
          <MapPin className={`w-4 h-4 shrink-0 ${accentText}`} />
          <span className={`text-[11px] font-extrabold uppercase tracking-wider ${accentText}`}>
            {isPickup
              ? `Încărcare & Detalii Marfă (${1 + extraStops.length})`
              : `Descărcare & Detalii Marfă (${1 + extraStops.length})`}
          </span>
          {totalStopPallets > 0 && (
            <span className={`px-2 py-0.5 rounded-full border text-[10.5px] font-bold ${accentBadge}`}>
              Total {isPickup ? 'încărcat' : 'livrat'}: {totalStopPallets} pal · {totalStopLdm.toFixed(1)} LDM · {totalStopWeight.toFixed(1)} t
            </span>
          )}
        </div>
        {extraHeaderSlot}
      </div>

      {/* PRIMARY STOP (#1) */}
      <div
        data-testid={`stop-card-${kind.toLowerCase()}-0`}
        className="rounded-2xl tahoe-card-inner border border-white/15 p-3.5 space-y-3"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className={`px-2.5 py-0.5 rounded-full border text-[11px] font-bold ${accentBadge}`}>
            {nounSingular} #1 {primaryStop.city ? `· ${primaryStop.city}` : ''}
          </span>
          {!useGoogleMapsAutocomplete && primaryStop.city.trim() && (
            <a
              href={buildGoogleMapsPlaceUrl(primaryStop.address || primaryStop.city)}
              target="_blank"
              rel="noopener noreferrer"
              className="text-[11px] font-semibold text-[#64D2FF] hover:underline inline-flex items-center gap-1"
            >
              <span>Deschide pe Google Maps</span>
              <ExternalLink className="w-3 h-3" />
            </a>
          )}
        </div>

        {/* Stop Location, Date & Ref */}
        <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-end text-xs">
          <div className="sm:col-span-3 min-w-0">
            {useGoogleMapsAutocomplete ? (
              <GoogleMapsAddressInput
                label={`Localitate ${nounSingular.toLowerCase()}`}
                inputTestId={isPickup ? 'new-order-from-city' : 'new-order-to-city'}
                required
                value={primaryStop.city}
                onChange={(val) => onChangePrimary({ city: val }, false)}
                onSelectPlace={(place) => onSelectPrimaryPlace?.(place)}
                placeholder=""
              />
            ) : (
              <div>
                <label className="block text-[11px] font-semibold text-white/75 mb-1">
                  Localitate {nounSingular.toLowerCase()}
                </label>
                <input
                  type="text"
                  disabled={readOnly}
                  value={primaryStop.city}
                  onChange={(e) => onChangePrimary({ city: e.target.value }, false)}
                  className="w-full tahoe-card-inner rounded-xl px-3 py-1.5 text-[16px] sm:text-xs text-white font-semibold border border-white/15 disabled:opacity-60"
                />
              </div>
            )}
          </div>
          <div className="sm:col-span-4 min-w-0">
            <label className="block text-[11px] font-semibold text-white/75 mb-1">
              {addrLabel}
            </label>
            <input
              type="text"
              disabled={readOnly}
              name={isPickup ? 'pickupAddress' : 'deliveryAddress'}
              value={primaryStop.address}
              onChange={(e) => onChangePrimary({ address: e.target.value }, false)}
              placeholder=""
              className="w-full tahoe-card-inner rounded-xl px-3 py-1.5 text-[16px] sm:text-xs text-white font-medium border border-white/15 disabled:opacity-60"
            />
          </div>
          <div className="sm:col-span-3 min-w-0">
            <label className="block text-[11px] font-semibold text-white/75 mb-1">
              {dateLabel}
            </label>
            <DeliveryDateInput
              compact
              id={`${formUid}-${kind.toLowerCase()}-date-0`}
              testId={
                isPickup
                  ? useGoogleMapsAutocomplete
                    ? 'new-order-loading-date'
                    : 'order-detail-loading-date'
                  : useGoogleMapsAutocomplete
                    ? 'new-order-delivery-date'
                    : 'order-detail-delivery-date'
              }
              ariaLabel={`Alege ${dateLabel.toLowerCase()} din calendar`}
              value={primaryStop.date}
              onChange={(val) => onChangePrimary({ date: val }, false)}
            />
          </div>
          <div className="sm:col-span-2 min-w-0">
            <label className="block text-[11px] font-semibold text-white/75 mb-1">
              {refLabel}
            </label>
            <input
              type="text"
              disabled={readOnly}
              name={isPickup ? 'loadingRef' : 'deliveryRef'}
              value={primaryStop.stopRef}
              onChange={(e) => onChangePrimary({ stopRef: e.target.value }, false)}
              placeholder=""
              className="w-full tahoe-card-inner rounded-xl px-2.5 py-1.5 text-[16px] sm:text-xs text-white font-medium border border-white/15 disabled:opacity-60"
            />
          </div>
        </div>

        {/* Cargo Details for Stop #1 */}
        <div className="pt-2 border-t border-white/10 space-y-2.5">
          <div className="text-[10.5px] font-bold uppercase text-white/55">
            Detalii marfă — {nounSingular} #1
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-6 gap-2.5 text-xs">
            <div className="col-span-2 sm:col-span-1">
              <label className="block text-[11px] font-semibold text-white/70 mb-1">
                Tip Palet
              </label>
              <select
                disabled={readOnly}
                data-testid={isPickup && useGoogleMapsAutocomplete ? 'new-order-pallet-type' : undefined}
                value={primaryStop.palletType}
                onChange={(e) =>
                  recomputePrimaryStop(
                    { palletType: (e.target.value || 'Europallet') as CargoPalletType },
                    true
                  )
                }
                className="w-full tahoe-card-inner rounded-xl px-2.5 py-1.5 text-[16px] sm:text-xs text-white font-semibold border border-white/15 disabled:opacity-60"
              >
                <PalletTypeSelectOptions />
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-white/70 mb-1">
                Nr. Paleți
              </label>
              <input
                type="number"
                min={0}
                max={66}
                disabled={readOnly}
                data-testid={isPickup && useGoogleMapsAutocomplete ? 'new-order-pallets' : undefined}
                value={primaryStop.pallets}
                onChange={(e) => recomputePrimaryStop({ pallets: e.target.value }, true)}
                className="w-full tahoe-card-inner rounded-xl px-2.5 py-1.5 text-[16px] sm:text-xs text-white font-bold border border-white/15 disabled:opacity-60"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-white/70 mb-1">
                Greutate (t)
              </label>
              <input
                type="number"
                step="0.01"
                min={0}
                max={24}
                disabled={readOnly}
                name={isPickup && useGoogleMapsAutocomplete ? 'weightTons' : undefined}
                value={primaryStop.weightTons}
                onChange={(e) => onChangePrimary({ weightTons: e.target.value }, false)}
                className="w-full tahoe-card-inner rounded-xl px-2.5 py-1.5 text-[16px] sm:text-xs text-white font-bold border border-white/15 disabled:opacity-60"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-white/70 mb-1">
                LDM (auto)
              </label>
              <input
                type="number"
                step="0.01"
                min={0}
                max={13.6}
                disabled={readOnly}
                data-testid={isPickup && useGoogleMapsAutocomplete ? 'new-order-ldm' : undefined}
                value={primaryStop.ldm}
                onChange={(e) =>
                  onChangePrimary({ ldm: e.target.value, ldmManualOverride: true }, false)
                }
                className="w-full tahoe-card-inner rounded-xl px-2.5 py-1.5 text-[16px] sm:text-xs text-[#64D2FF] font-bold border border-white/15 disabled:opacity-60"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-white/70 mb-1">
                Colete
              </label>
              <input
                type="number"
                min={0}
                max={5000}
                disabled={readOnly}
                value={primaryStop.colli}
                onChange={(e) => onChangePrimary({ colli: e.target.value }, false)}
                className="w-full tahoe-card-inner rounded-xl px-2.5 py-1.5 text-[16px] sm:text-xs text-white font-semibold border border-white/15 disabled:opacity-60"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-white/70 mb-1">
                Temp (°C)
              </label>
              <input
                type="number"
                step="0.5"
                min={-30}
                max={30}
                disabled={readOnly}
                name={isPickup && useGoogleMapsAutocomplete ? 'tempReq' : undefined}
                value={primaryStop.tempReq}
                onChange={(e) => onChangePrimary({ tempReq: e.target.value }, false)}
                className="w-full tahoe-card-inner rounded-xl px-2.5 py-1.5 text-[16px] sm:text-xs text-cyan-300 font-bold border border-white/15 disabled:opacity-60"
              />
            </div>
          </div>

          {isPickup && (
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 items-end text-xs">
              <div>
                <label className="block text-[11px] font-semibold text-white/70 mb-1">
                  Temp Min (°C)
                </label>
                <input
                  type="number"
                  step="0.5"
                  min={-30}
                  max={30}
                  disabled={readOnly}
                  value={primaryStop.tempMin ?? ''}
                  onChange={(e) => onChangePrimary({ tempMin: e.target.value }, false)}
                  className="w-full tahoe-card-inner rounded-xl px-2.5 py-1.5 text-[16px] sm:text-xs text-cyan-200 font-semibold border border-white/15 disabled:opacity-60"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-white/70 mb-1">
                  Temp Max (°C)
                </label>
                <input
                  type="number"
                  step="0.5"
                  min={-30}
                  max={30}
                  disabled={readOnly}
                  value={primaryStop.tempMax ?? ''}
                  onChange={(e) => onChangePrimary({ tempMax: e.target.value }, false)}
                  className="w-full tahoe-card-inner rounded-xl px-2.5 py-1.5 text-[16px] sm:text-xs text-cyan-200 font-semibold border border-white/15 disabled:opacity-60"
                />
              </div>
              <label className="flex items-center gap-2 px-3 py-2 rounded-xl border border-white/15 bg-white/[0.03] text-white/85 font-semibold cursor-pointer">
                <input
                  type="checkbox"
                  disabled={readOnly}
                  data-testid={useGoogleMapsAutocomplete ? 'new-order-stackable' : undefined}
                  checked={Boolean(primaryStop.stackable)}
                  onChange={(e) => recomputePrimaryStop({ stackable: e.target.checked }, true)}
                  className="w-4 h-4 accent-[#30D158] rounded cursor-pointer"
                />
                <span>Suprapozabil (÷2)</span>
              </label>
              <label className="flex items-center gap-2 px-3 py-2 rounded-xl border border-white/15 bg-white/[0.03] text-white/85 font-semibold cursor-pointer">
                <input
                  type="checkbox"
                  disabled={readOnly}
                  data-testid={useGoogleMapsAutocomplete ? 'new-order-pallet-exchange' : undefined}
                  checked={Boolean(primaryStop.palletExchange)}
                  onChange={(e) => onChangePrimary({ palletExchange: e.target.checked }, false)}
                  className="w-4 h-4 accent-[#0A84FF] rounded cursor-pointer"
                />
                <span>Schimb paleți EUR</span>
              </label>
            </div>
          )}

          {renderPrimaryFormula()}
        </div>
      </div>

      {/* ADDITIONAL STOPS (#2, #3...) WITH IDENTICAL FIELDS */}
      {extraStops.map((stop, idx) => {
        const stopPal = Math.max(0, Math.round(numVal(stop.pallets)));
        const stopType = stop.palletType || primaryStop.palletType || 'Europallet';
        const stopLdmVal =
          typeof stop.ldm === 'number'
            ? stop.ldm
            : computeLdmFromPallets(stopPal, stopType, Boolean(stop.stackable ?? primaryStop.stackable));
        return (
          <div
            key={stop.id}
            data-testid={`stop-card-${kind.toLowerCase()}-${idx + 1}`}
            className="rounded-2xl tahoe-card-inner border border-white/15 p-3.5 space-y-3"
          >
            <div className="flex items-center justify-between gap-2">
              <span className={`px-2.5 py-0.5 rounded-full border text-[11px] font-bold ${accentBadge}`}>
                {nounSingular} #{idx + 2} {stop.city ? `· ${stop.city}` : ''}
              </span>
              {!readOnly && (
                <button
                  type="button"
                  aria-label={`Elimină ${nounSingular.toLowerCase()} #${idx + 2}`}
                  onClick={() => onChangeExtraStops(extraStops.filter((x) => x.id !== stop.id))}
                  className="p-1.5 rounded-full text-rose-400 hover:bg-rose-500/15 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-end text-xs">
              <div className="sm:col-span-3 min-w-0">
                <label className="block text-[11px] font-semibold text-white/75 mb-1">
                  Localitate
                </label>
                <input
                  type="text"
                  disabled={readOnly}
                  value={stop.city}
                  onChange={(e) => handleUpdateExtra(stop.id, { city: e.target.value })}
                  placeholder="Oraș"
                  className="w-full tahoe-card-inner rounded-xl px-3 py-1.5 text-[16px] sm:text-xs text-white font-semibold border border-white/15 disabled:opacity-60"
                />
              </div>
              <div className="sm:col-span-4 min-w-0">
                <label className="block text-[11px] font-semibold text-white/75 mb-1">
                  {addrLabel}
                </label>
                <input
                  type="text"
                  disabled={readOnly}
                  value={stop.address || ''}
                  onChange={(e) => handleUpdateExtra(stop.id, { address: e.target.value })}
                  placeholder="Stradă, număr, cod poștal"
                  className="w-full tahoe-card-inner rounded-xl px-3 py-1.5 text-[16px] sm:text-xs text-white font-medium border border-white/15 disabled:opacity-60"
                />
              </div>
              <div className="sm:col-span-3 min-w-0">
                <label className="block text-[11px] font-semibold text-white/75 mb-1">
                  {dateLabel}
                </label>
                <DeliveryDateInput
                  compact
                  ariaLabel={`Alege ${dateLabel.toLowerCase()} din calendar`}
                  value={stop.date || ''}
                  onChange={(val) => handleUpdateExtra(stop.id, { date: val })}
                />
              </div>
              <div className="sm:col-span-2 min-w-0">
                <label className="block text-[11px] font-semibold text-white/75 mb-1">
                  {refLabel}
                </label>
                <input
                  type="text"
                  disabled={readOnly}
                  value={stop.stopRef || ''}
                  onChange={(e) => handleUpdateExtra(stop.id, { stopRef: e.target.value })}
                  placeholder="Ref."
                  className="w-full tahoe-card-inner rounded-xl px-2.5 py-1.5 text-[16px] sm:text-xs text-white font-medium border border-white/15 disabled:opacity-60"
                />
              </div>
            </div>

            <div className="pt-2 border-t border-white/10 space-y-2">
              <div className="text-[10.5px] font-bold uppercase text-white/55">
                Detalii marfă — {nounSingular} #{idx + 2}
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-6 gap-2.5 text-xs">
                <div className="col-span-2 sm:col-span-1">
                  <label className="block text-[11px] font-semibold text-white/70 mb-1">
                    Tip Palet
                  </label>
                  <select
                    disabled={readOnly}
                    value={stop.palletType || primaryStop.palletType || 'Europallet'}
                    onChange={(e) =>
                      handleUpdateExtra(
                        stop.id,
                        { palletType: (e.target.value || 'Europallet') as CargoPalletType },
                        true
                      )
                    }
                    className="w-full tahoe-card-inner rounded-xl px-2.5 py-1.5 text-[16px] sm:text-xs text-white font-semibold border border-white/15 disabled:opacity-60"
                  >
                    <PalletTypeSelectOptions />
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-white/70 mb-1">
                    Nr. Paleți
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={66}
                    disabled={readOnly}
                    value={stop.pallets ?? ''}
                    onChange={(e) => {
                      const raw = e.target.value.trim();
                      handleUpdateExtra(
                        stop.id,
                        { pallets: raw === '' ? undefined : Math.max(0, Math.round(Number(raw) || 0)) },
                        true
                      );
                    }}
                    className="w-full tahoe-card-inner rounded-xl px-2.5 py-1.5 text-[16px] sm:text-xs text-white font-bold border border-white/15 disabled:opacity-60"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-white/70 mb-1">
                    Greutate (t)
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min={0}
                    max={24}
                    disabled={readOnly}
                    value={stop.weightTons ?? ''}
                    onChange={(e) => {
                      const raw = e.target.value.trim();
                      handleUpdateExtra(stop.id, {
                        weightTons: raw === '' ? undefined : Math.max(0, Number(raw) || 0),
                      });
                    }}
                    className="w-full tahoe-card-inner rounded-xl px-2.5 py-1.5 text-[16px] sm:text-xs text-white font-bold border border-white/15 disabled:opacity-60"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-white/70 mb-1">
                    LDM (auto)
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min={0}
                    max={13.6}
                    disabled={readOnly}
                    value={stop.ldm ?? (stopPal > 0 ? stopLdmVal : '')}
                    onChange={(e) => {
                      const raw = e.target.value.trim();
                      handleUpdateExtra(stop.id, {
                        ldm: raw === '' ? undefined : Math.max(0, Number(raw) || 0),
                      });
                    }}
                    className="w-full tahoe-card-inner rounded-xl px-2.5 py-1.5 text-[16px] sm:text-xs text-[#64D2FF] font-bold border border-white/15 disabled:opacity-60"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-white/70 mb-1">
                    Colete
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={5000}
                    disabled={readOnly}
                    value={stop.colli ?? ''}
                    onChange={(e) => {
                      const raw = e.target.value.trim();
                      handleUpdateExtra(stop.id, {
                        colli: raw === '' ? undefined : Math.max(0, Math.round(Number(raw) || 0)),
                      });
                    }}
                    className="w-full tahoe-card-inner rounded-xl px-2.5 py-1.5 text-[16px] sm:text-xs text-white font-semibold border border-white/15 disabled:opacity-60"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-white/70 mb-1">
                    Temp (°C)
                  </label>
                  <input
                    type="number"
                    step="0.5"
                    min={-30}
                    max={30}
                    disabled={readOnly}
                    value={stop.tempReq ?? ''}
                    onChange={(e) => {
                      const raw = e.target.value.trim();
                      const n = Number(raw);
                      handleUpdateExtra(stop.id, {
                        tempReq: raw === '' || !Number.isFinite(n) ? undefined : n,
                      });
                    }}
                    className="w-full tahoe-card-inner rounded-xl px-2.5 py-1.5 text-[16px] sm:text-xs text-cyan-300 font-bold border border-white/15 disabled:opacity-60"
                  />
                </div>
              </div>
            </div>
          </div>
        );
      })}

      {showSplitReconciliation && totalLoadedStats && (
        <div
          data-testid="delivery-split-reconciliation"
          className={`px-3 py-2 rounded-xl border text-[11px] font-semibold flex flex-wrap items-center justify-between gap-2 ${
            splitMatchesLoaded
              ? 'bg-emerald-500/12 border-emerald-500/35 text-emerald-300'
              : 'bg-amber-500/12 border-amber-500/35 text-amber-300'
          }`}
        >
          <span className="inline-flex items-center gap-1.5">
            {splitMatchesLoaded ? (
              <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
            ) : (
              <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
            )}
            <span>
              Încărcat total: {totalLoadedStats.pallets} pal ({totalLoadedStats.ldm.toFixed(1)} LDM · {totalLoadedStats.weightTons.toFixed(1)} t)
              {' · '}Repartizat pe descărcări: {totalStopPallets} / {totalLoadedStats.pallets} pal ({[primaryPalNum, ...extraStops.map((s) => Math.max(0, Math.round(numVal(s.pallets))))].join(' + ')})
            </span>
          </span>
        </div>
      )}

      {!readOnly && (
        <div>
          <button
            type="button"
            data-testid={isPickup ? 'add-extra-pickup-btn' : 'add-extra-delivery-btn'}
            onClick={handleAddStop}
            className={`px-3.5 py-2 rounded-full border text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer transition ${
              isPickup
                ? 'bg-[#0A84FF]/15 hover:bg-[#0A84FF]/25 border-[#0A84FF]/40 text-[#64D2FF]'
                : 'bg-[#30D158]/15 hover:bg-[#30D158]/25 border-[#30D158]/40 text-[#30D158]'
            }`}
          >
            <Plus className="w-3.5 h-3.5" />
            <span>{isPickup ? 'Adaugă Încărcare' : 'Adaugă Descărcare'}</span>
          </button>
        </div>
      )}
    </div>
  );
};
