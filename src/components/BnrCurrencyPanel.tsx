import React, { useMemo, useState } from 'react';
import { ArrowLeftRight, Check, ChevronDown, Copy, ExternalLink, RefreshCw } from 'lucide-react';
import {
  BNR_DISPLAY_CURRENCIES,
  BnrCurrencyCode,
  refreshBnrRates,
  useBnrRates,
} from '../utils/ecbRates';

interface BnrCurrencyPanelProps {
  compact?: boolean;
  defaultCollapsed?: boolean;
}

const WEEKDAY_RO_SHORT = ['D', 'L', 'Ma', 'Mi', 'J', 'V', 'S'] as const;

function formatBnrDate(isoDate: string, includeWeekday = false): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(isoDate || '').trim());
  if (!match) return isoDate;
  const formatted = `${match[3]}.${match[2]}.${match[1]}`;
  if (!includeWeekday) return formatted;
  const utcDay = new Date(`${match[1]}-${match[2]}-${match[3]}T12:00:00Z`).getUTCDay();
  const weekday = WEEKDAY_RO_SHORT[utcDay] || '';
  return weekday ? `${formatted} (${weekday})` : formatted;
}

function formatDelta(delta: number): string {
  const sign = delta > 0 ? '+' : '';
  return `${sign}${delta.toFixed(4)}`;
}

export const BnrCurrencyFlag: React.FC<{
  code: BnrCurrencyCode;
  className?: string;
}> = ({ code, className = 'w-5 h-3.5' }) => {
  switch (code) {
    case 'EUR':
      return (
        <svg viewBox="0 0 24 16" className={`${className} rounded-[3px] shrink-0 ring-1 ring-[var(--ui-separator-strong)]`} aria-hidden="true">
          <rect width="24" height="16" fill="#003399" />
          <g fill="#FFCC00">
            <circle cx="12" cy="3.2" r="0.85" />
            <circle cx="12" cy="12.8" r="0.85" />
            <circle cx="7.2" cy="8" r="0.85" />
            <circle cx="16.8" cy="8" r="0.85" />
            <circle cx="8.6" cy="4.6" r="0.85" />
            <circle cx="15.4" cy="4.6" r="0.85" />
            <circle cx="8.6" cy="11.4" r="0.85" />
            <circle cx="15.4" cy="11.4" r="0.85" />
          </g>
        </svg>
      );
    case 'USD':
      return (
        <svg viewBox="0 0 24 16" className={`${className} rounded-[3px] shrink-0 ring-1 ring-[var(--ui-separator-strong)]`} aria-hidden="true">
          <rect width="24" height="16" fill="#FFFFFF" />
          <g fill="#B22234">
            <rect y="0" width="24" height="2.2" />
            <rect y="4.5" width="24" height="2.2" />
            <rect y="9" width="24" height="2.2" />
            <rect y="13.5" width="24" height="2.5" />
          </g>
          <rect width="10.5" height="8.5" fill="#3C3B6E" />
          <g fill="#FFFFFF">
            <circle cx="2.5" cy="2.3" r="0.65" />
            <circle cx="5.2" cy="2.3" r="0.65" />
            <circle cx="7.9" cy="2.3" r="0.65" />
            <circle cx="3.8" cy="4.3" r="0.65" />
            <circle cx="6.6" cy="4.3" r="0.65" />
            <circle cx="2.5" cy="6.3" r="0.65" />
            <circle cx="5.2" cy="6.3" r="0.65" />
            <circle cx="7.9" cy="6.3" r="0.65" />
          </g>
        </svg>
      );
    case 'GBP':
      return (
        <svg viewBox="0 0 24 16" className={`${className} rounded-[3px] shrink-0 ring-1 ring-[var(--ui-separator-strong)]`} aria-hidden="true">
          <rect width="24" height="16" fill="#012169" />
          <path d="M0 0L24 16M24 0L0 16" stroke="#FFFFFF" strokeWidth="3.2" />
          <path d="M0 0L24 16M24 0L0 16" stroke="#C8102E" strokeWidth="1.5" />
          <path d="M12 0V16M0 8H24" stroke="#FFFFFF" strokeWidth="4.6" />
          <path d="M12 0V16M0 8H24" stroke="#C8102E" strokeWidth="2.6" />
        </svg>
      );
    case 'CHF':
      return (
        <svg viewBox="0 0 24 16" className={`${className} rounded-[3px] shrink-0 ring-1 ring-[var(--ui-separator-strong)]`} aria-hidden="true">
          <rect width="24" height="16" fill="#D52B1E" />
          <rect x="10.4" y="3.2" width="3.2" height="9.6" rx="0.4" fill="#FFFFFF" />
          <rect x="7.2" y="6.4" width="9.6" height="3.2" rx="0.4" fill="#FFFFFF" />
        </svg>
      );
    case 'MDL':
      return (
        <svg viewBox="0 0 24 16" className={`${className} rounded-[3px] shrink-0 ring-1 ring-[var(--ui-separator-strong)]`} aria-hidden="true">
          <rect x="0" y="0" width="8" height="16" fill="#0046AE" />
          <rect x="8" y="0" width="8" height="16" fill="#FFD200" />
          <rect x="16" y="0" width="8" height="16" fill="#CC092F" />
          <circle cx="12" cy="8" r="1.8" fill="#8B5A2B" />
        </svg>
      );
  }
};

export const BnrCurrencyPanel: React.FC<BnrCurrencyPanelProps> = ({
  compact = false,
  defaultCollapsed = false,
}) => {
  const bnr = useBnrRates();
  const [collapsed, setCollapsed] = useState(defaultCollapsed);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [calcOpen, setCalcOpen] = useState(false);
  const [amountInput, setAmountInput] = useState('100');
  const [selectedCurrency, setSelectedCurrency] = useState<BnrCurrencyCode>('EUR');
  const [foreignToRon, setForeignToRon] = useState(true);

  const handleCopy = (value: string, key: string) => {
    try {
      void navigator.clipboard?.writeText(value);
    } catch {
      // Clipboard unavailable in insecure context
    }
    setCopiedKey(key);
    window.setTimeout(() => {
      setCopiedKey((prev) => (prev === key ? null : prev));
    }, 1500);
  };

  const convertedValue = useMemo(() => {
    const parsed = Number(amountInput.replace(',', '.'));
    const numeric = Number.isFinite(parsed) && parsed >= 0 ? parsed : 0;
    const rate = bnr.rates[selectedCurrency]?.rate || 1;
    return foreignToRon ? numeric * rate : numeric / rate;
  }, [amountInput, bnr.rates, foreignToRon, selectedCurrency]);

  const eurRate = bnr.rates.EUR;

  return (
    <div
      className={`tps-di-strip rounded-2xl ${compact ? 'p-3' : 'px-3.5 py-3'} space-y-2.5`}
      data-testid="bnr-currency-panel"
    >
      {/* Header */}
      <div className="flex items-center justify-between gap-2">
        {defaultCollapsed ? (
          <button
            type="button"
            onClick={() => setCollapsed((v) => !v)}
            className="flex items-center gap-2 min-w-0 flex-1 text-left cursor-pointer"
          >
            <BnrCurrencyFlag code="EUR" className="w-5 h-3.5" />
            <span className="text-[12px] font-bold tps-di-text truncate">
              Curs BNR · {formatBnrDate(bnr.date, true)}
            </span>
            <span className="text-[11px] font-extrabold tabular-nums tps-di-accent shrink-0">
              {eurRate.rate.toFixed(4)}
            </span>
            <ChevronDown
              className={`w-3.5 h-3.5 tps-di-muted shrink-0 transition-transform duration-200 ${collapsed ? '' : 'rotate-180'}`}
            />
          </button>
        ) : (
          <div className="flex items-center gap-2 min-w-0">
            <span className="text-[12px] font-bold tps-di-text truncate">
              Curs Valutar Oficial BNR · {formatBnrDate(bnr.date, true)}
            </span>
          </div>
        )}

        <button
          type="button"
          onClick={() => void refreshBnrRates(true)}
          title="Actualizează cursul BNR"
          className="w-7 h-7 rounded-full tps-di-quick tps-di-icon-btn flex items-center justify-center cursor-pointer shrink-0 transition-colors"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${bnr.isLoading ? 'animate-spin tps-di-accent' : ''}`} />
        </button>
      </div>

      {!collapsed && (
        <>
          {/* 5 Currencies Table */}
          <div className="divide-y divide-[var(--ui-separator)]">
            {BNR_DISPLAY_CURRENCIES.map((code) => {
              const item = bnr.rates[code];
              const isUp = item.delta > 0;
              const isDown = item.delta < 0;
              const deltaColorClass = isUp
                ? 'tps-di-rose'
                : isDown
                  ? 'tps-di-emerald'
                  : 'tps-di-muted';
              const copyValue = item.rate.toFixed(4);
              const isCopied = copiedKey === code;

              return (
                <div
                  key={code}
                  className="flex items-center justify-between gap-2 py-1.5 first:pt-0.5 last:pb-0.5"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <BnrCurrencyFlag code={code} className="w-[22px] h-[15px]" />
                    <span className="text-[12.5px] font-bold tps-di-text tracking-tight">
                      {code}
                    </span>
                  </div>

                  <div className="flex items-center gap-2.5 shrink-0">
                    <span className="text-[13px] font-extrabold tabular-nums tps-di-text">
                      {copyValue}
                    </span>
                    <span
                      className={`w-[66px] text-right text-[11px] font-bold tabular-nums ${deltaColorClass}`}
                    >
                      {isUp ? '▲ ' : isDown ? '▼ ' : '• '}
                      {formatDelta(item.delta)}
                    </span>
                    <button
                      type="button"
                      onClick={() => handleCopy(copyValue, code)}
                      title={`Copiază curs ${code}: ${copyValue}`}
                      className="w-6 h-6 rounded-md tps-di-icon-btn flex items-center justify-center cursor-pointer transition-colors"
                    >
                      {isCopied ? (
                        <Check className="w-3.5 h-3.5 tps-di-emerald" />
                      ) : (
                        <Copy className="w-3.5 h-3.5" />
                      )}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Toggle Quick Converter */}
          <button
            type="button"
            onClick={() => setCalcOpen((prev) => !prev)}
            className="w-full flex items-center justify-between px-3 py-2 rounded-xl tps-di-quick cursor-pointer transition-colors"
          >
            <span className="text-[11.5px] font-bold tps-di-accent flex items-center gap-1.5">
              <ArrowLeftRight className="w-3.5 h-3.5" />
              Calculator Rapid RON ⇄ Valută
            </span>
            <ChevronDown
              className={`w-3.5 h-3.5 tps-di-accent transition-transform duration-200 ${calcOpen ? 'rotate-180' : ''}`}
            />
          </button>

          {calcOpen && (
            <div className="tps-di-strip rounded-xl p-2.5 space-y-2">
              <div className="flex items-center gap-1.5">
                <input
                  type="text"
                  inputMode="decimal"
                  value={amountInput}
                  onChange={(e) => setAmountInput(e.target.value)}
                  className="w-24 min-w-0 px-2.5 py-1.5 rounded-lg border border-[var(--ui-separator)] bg-[var(--ui-surface)] text-[12.5px] font-bold tabular-nums tps-di-text outline-none"
                  aria-label="Sumă conversie BNR"
                />
                <select
                  value={selectedCurrency}
                  onChange={(e) => setSelectedCurrency(e.target.value as BnrCurrencyCode)}
                  className="px-2 py-1.5 rounded-lg border border-[var(--ui-separator)] bg-[var(--ui-surface)] text-[12px] font-bold tps-di-text outline-none cursor-pointer"
                  aria-label="Monedă conversie BNR"
                >
                  {BNR_DISPLAY_CURRENCIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={() => setForeignToRon((prev) => !prev)}
                  className="px-2 py-1.5 rounded-lg tps-di-quick text-[11px] font-bold hover:opacity-85 cursor-pointer shrink-0"
                  title="Inversează sensul conversiei"
                >
                  {foreignToRon ? `${selectedCurrency}→RON` : `RON→${selectedCurrency}`}
                </button>
              </div>
              <div className="flex items-center justify-between gap-2 px-0.5">
                <span className="text-[11px] font-medium tps-di-muted">
                  Rezultat oficial BNR
                </span>
                <div className="flex items-center gap-1.5">
                  <span className="text-[13px] font-extrabold tabular-nums tps-di-text">
                    {convertedValue.toLocaleString('ro-RO', {
                      minimumFractionDigits: 2,
                      maximumFractionDigits: 2,
                    })}{' '}
                    {foreignToRon ? 'RON' : selectedCurrency}
                  </span>
                  <button
                    type="button"
                    onClick={() => handleCopy(convertedValue.toFixed(2), 'CALC')}
                    className="w-5 h-5 rounded tps-di-icon-btn flex items-center justify-center cursor-pointer"
                    title="Copiază valoarea convertită"
                  >
                    {copiedKey === 'CALC' ? (
                      <Check className="w-3 h-3 tps-di-emerald" />
                    ) : (
                      <Copy className="w-3 h-3" />
                    )}
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Footer */}
          <div className="flex items-center justify-between pt-0.5 text-[10.5px] font-semibold tps-di-muted">
            <span>vs {formatBnrDate(bnr.prevDate)}</span>
            <a
              href="https://www.bnr.ro/Cursul-de-schimb-524.aspx"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 tps-di-icon-btn transition-colors"
            >
              curs.bnr.ro
              <ExternalLink className="w-2.5 h-2.5" />
            </a>
          </div>
        </>
      )}
    </div>
  );
};
