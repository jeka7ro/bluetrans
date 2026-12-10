import React, { useState } from 'react';
import { Check, ChevronDown, Copy, Layers, Ruler } from 'lucide-react';
import type { CargoPalletType } from '../data/mockData';
import {
  computeLdmFromPallets,
  MAX_TRAILER_LDM,
  PALLET_LDM_SPECS,
  PALLET_REMINDER_ITEMS,
} from '../data/ldmEngine';

interface InlineLdmReminderProps {
  variant: 'inline';
  palletsCount?: number;
  palletType?: CargoPalletType;
  stackable?: boolean;
  currentLdm?: number;
  isManualOverride?: boolean;
  onApplyComputedLdm?: (ldm: number) => void;
  testId?: string;
}

interface IslandLdmReminderProps {
  variant: 'island';
  defaultOpen?: boolean;
  testId?: string;
}

export type LdmReminderPanelProps = InlineLdmReminderProps | IslandLdmReminderProps;

/** Randare opțiuni standardizate pentru tipurile de paleți/marfă (zero duplicare între formulare). */
export const PalletTypeSelectOptions: React.FC<{ includeDefaultOption?: boolean }> = ({
  includeDefaultOption = false,
}) => (
  <>
    {includeDefaultOption && (
      <option value="" className="bg-slate-900 text-white">
        Implicit (Europallet · 80×120 · × 0.4 LDM)
      </option>
    )}
    {(Object.keys(PALLET_LDM_SPECS) as CargoPalletType[]).map((key) => (
      <option key={key} value={key} className="bg-slate-900 text-white">
        {PALLET_LDM_SPECS[key].selectOptionLabel}
      </option>
    ))}
  </>
);

export const LdmReminderPanel: React.FC<LdmReminderPanelProps> = (props) => {
  const [islandOpen, setIslandOpen] = useState(
    props.variant === 'island' ? Boolean(props.defaultOpen) : false
  );
  const [calcPallets, setCalcPallets] = useState('8');
  const [calcType, setCalcType] = useState<CargoPalletType>('Europallet');
  const [calcStackable, setCalcStackable] = useState(false);
  const [copied, setCopied] = useState(false);

  if (props.variant === 'island') {
    const parsedPallets = Math.max(0, Math.round(Number(calcPallets.replace(',', '.')) || 0));
    const rawCalc = computeLdmFromPallets(parsedPallets, calcType, calcStackable);
    const overLimit = rawCalc > MAX_TRAILER_LDM;

    const handleCopy = async () => {
      try {
        await navigator.clipboard.writeText(rawCalc.toFixed(2));
        setCopied(true);
        window.setTimeout(() => setCopied(false), 1400);
      } catch {
        // Clipboard unavailable in restricted contexts
      }
    };

    return (
      <div className="space-y-1.5" data-testid={props.testId || 'ldm-reminder-island'}>
        <button
          type="button"
          data-testid="ldm-reminder-toggle"
          aria-expanded={islandOpen}
          onClick={() => setIslandOpen((prev) => !prev)}
          className="w-full flex items-center justify-between gap-2 px-3 py-2 rounded-xl tps-di-quick cursor-pointer transition-colors"
        >
          <span className="text-[11.5px] font-bold tps-di-accent flex items-center gap-1.5 min-w-0">
            <Ruler className="w-3.5 h-3.5 shrink-0" />
            <span className="whitespace-nowrap">Calcul LDM</span>
          </span>
          <span className="flex items-center gap-1.5 shrink-0">
            <span className="text-[10px] font-bold tabular-nums tps-di-muted whitespace-nowrap">
              Euro 0.4 · Block 0.5 · CC 0.312
            </span>
            <ChevronDown
              className={`w-3.5 h-3.5 tps-di-accent transition-transform duration-200 ${
                islandOpen ? 'rotate-180' : ''
              }`}
            />
          </span>
        </button>

        {islandOpen && (
          <div
            data-testid="ldm-reminder-body"
            className="tps-di-strip rounded-xl p-2.5 space-y-2.5"
          >
            <div className="space-y-1">
              {PALLET_REMINDER_ITEMS.map((item) => (
                <div
                  key={item.type}
                  className="flex items-center justify-between gap-2 px-2 py-1 rounded-lg bg-[var(--ui-surface)] border border-[var(--ui-separator)] text-[11px]"
                >
                  <span className="min-w-0">
                    <span className="font-bold tps-di-text">{item.label}</span>
                    <span className="ml-1.5 font-medium tps-di-muted">({item.dimensions})</span>
                  </span>
                  <span className="font-extrabold tabular-nums tps-di-accent whitespace-nowrap">
                    nr. × {item.factor} LDM
                  </span>
                </div>
              ))}
              <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-0.5 px-1 text-[10px] font-medium tps-di-muted">
                <span>Eenmalige (80×120): nr. × 0.4</span>
                <span className="tabular-nums">Max {MAX_TRAILER_LDM} LDM / remorcă</span>
              </div>
            </div>

            {/* Mini-calculator rapid LDM */}
            <div className="pt-1 border-t border-[var(--ui-separator)] space-y-1.5">
              <div className="flex items-center gap-1.5">
                <input
                  type="number"
                  min={1}
                  max={66}
                  inputMode="numeric"
                  aria-label="Număr paleți sau CC"
                  data-testid="ldm-calc-pallets-input"
                  value={calcPallets}
                  onChange={(e) => setCalcPallets(e.target.value)}
                  className="w-16 min-w-0 px-2 py-1.5 rounded-lg border border-[var(--ui-separator)] bg-[var(--ui-surface)] text-[12px] font-bold tabular-nums tps-di-text outline-none"
                />
                <select
                  aria-label="Tip marfă calcul LDM"
                  data-testid="ldm-calc-type-select"
                  value={calcType}
                  onChange={(e) => setCalcType(e.target.value as CargoPalletType)}
                  className="flex-1 min-w-0 px-2 py-1.5 rounded-lg border border-[var(--ui-separator)] bg-[var(--ui-surface)] text-[11.5px] font-bold tps-di-text outline-none cursor-pointer"
                >
                  {(Object.keys(PALLET_LDM_SPECS) as CargoPalletType[]).map((key) => (
                    <option key={key} value={key}>
                      {PALLET_LDM_SPECS[key].shortLabel} (×{PALLET_LDM_SPECS[key].factor})
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  aria-pressed={calcStackable}
                  onClick={() => setCalcStackable((prev) => !prev)}
                  title="Marfă suprapozabilă (împarte locurile de podea la 2)"
                  className={`px-2 py-1.5 rounded-lg text-[10.5px] font-bold border cursor-pointer shrink-0 inline-flex items-center gap-1 transition ${
                    calcStackable
                      ? 'bg-[#30D158]/20 border-[#30D158]/50 tps-di-emerald'
                      : 'tps-di-quick'
                  }`}
                >
                  <Layers className="w-3 h-3" />
                  <span>÷2</span>
                </button>
              </div>

              <div className="flex items-center justify-between gap-2 px-0.5">
                <span className="text-[11px] font-medium tps-di-muted tabular-nums">
                  {parsedPallets > 0
                    ? `${calcStackable ? Math.ceil(parsedPallets / 2) : parsedPallets} locuri podea × ${
                        PALLET_LDM_SPECS[calcType].factor
                      }`
                    : 'Introdu numărul de paleți'}
                </span>
                <div className="flex items-center gap-1.5 shrink-0">
                  <span
                    data-testid="ldm-calc-result"
                    className={`text-[13px] font-extrabold tabular-nums ${
                      overLimit ? 'tps-di-amber' : 'tps-di-text'
                    }`}
                  >
                    {rawCalc.toFixed(2)} LDM
                  </span>
                  <button
                    type="button"
                    onClick={handleCopy}
                    className="w-5 h-5 rounded tps-di-icon-btn flex items-center justify-center cursor-pointer"
                    title="Copiază LDM calculat"
                  >
                    {copied ? (
                      <Check className="w-3 h-3 tps-di-emerald" />
                    ) : (
                      <Copy className="w-3 h-3" />
                    )}
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }

  const activeType: CargoPalletType = props.palletType || 'Europallet';
  const activeSpec = PALLET_LDM_SPECS[activeType];
  const palletsNum = Number.isFinite(props.palletsCount) ? Math.max(0, Math.round(props.palletsCount || 0)) : 0;
  const rawComputed = computeLdmFromPallets(palletsNum, activeType, Boolean(props.stackable));
  const cappedComputed = +Math.min(MAX_TRAILER_LDM, rawComputed).toFixed(2);
  const needsApply =
    Boolean(props.onApplyComputedLdm) &&
    palletsNum > 0 &&
    (Boolean(props.isManualOverride) ||
      (props.currentLdm != null && Math.abs(props.currentLdm - cappedComputed) >= 0.01));

  return (
    <div
      data-testid={props.testId || 'ldm-formula-reminder'}
      className="tahoe-card-inner rounded-2xl border border-white/15 px-3 py-2 text-[11px] space-y-1"
    >
      <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1">
        <span className="inline-flex items-center gap-1.5 font-bold text-[#64D2FF]">
          <Ruler className="w-3.5 h-3.5 shrink-0" />
          <span>Calcul LDM marfă:</span>
        </span>
        <span className="text-white/80 font-semibold tabular-nums">
          Europalet (80×120) × 0.4 · Block (120×100) × 0.5 · CC Flori × 0.312
        </span>
      </div>

      {palletsNum > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5 text-[11px] font-bold tabular-nums">
          <span className={rawComputed > MAX_TRAILER_LDM ? 'text-amber-300' : 'text-[#64D2FF]'}>
            {props.stackable
              ? `${palletsNum} ${activeSpec.label} (÷2 → ${Math.ceil(palletsNum / 2)} podea) × ${activeSpec.factor} = ${rawComputed} LDM`
              : `${palletsNum} ${activeSpec.label} × ${activeSpec.factor} = ${rawComputed} LDM`}
            {rawComputed > MAX_TRAILER_LDM ? ` (plafon remorcă ${MAX_TRAILER_LDM} LDM)` : ''}
          </span>
          {needsApply && props.onApplyComputedLdm && (
            <button
              type="button"
              onClick={() => props.onApplyComputedLdm?.(cappedComputed)}
              className="underline font-extrabold text-[#64D2FF] hover:opacity-80 cursor-pointer"
            >
              Aplică {cappedComputed} LDM
            </button>
          )}
        </div>
      )}
    </div>
  );
};
