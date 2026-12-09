import React from 'react';

interface CountryFlagBadgeProps {
  code?: string;
  showCode?: boolean;
  plain?: boolean;
  className?: string;
}

const FLAG_TITLES: Record<string, string> = {
  RO: 'România',
  AT: 'Austria',
  NL: 'Olanda',
  HU: 'Ungaria',
  DE: 'Germania',
  SE: 'Suedia',
  DK: 'Danemarca',
  SK: 'Slovacia',
  CZ: 'Cehia',
  BE: 'Belgia',
  FR: 'Franța',
  IT: 'Italia',
  PL: 'Polonia',
  ES: 'Spania',
  PT: 'Portugalia',
  GR: 'Grecia',
  EL: 'Grecia',
  FI: 'Finlanda',
  NO: 'Norvegia',
  IE: 'Irlanda',
  LT: 'Lituania',
  LV: 'Letonia',
  EE: 'Estonia',
  HR: 'Croația',
  SI: 'Slovenia',
  LU: 'Luxemburg',
  CH: 'Elveția',
  GB: 'Regatul Unit',
  UK: 'Regatul Unit',
  BG: 'Bulgaria',
  IS: 'Islanda',
  LI: 'Liechtenstein',
  MC: 'Monaco',
  AD: 'Andorra',
  CY: 'Cipru',
  MT: 'Malta',
  SM: 'San Marino',
  AL: 'Albania',
  BA: 'Bosnia și Herțegovina',
  MK: 'Macedonia de Nord',
  MD: 'Moldova',
  ME: 'Muntenegru',
  RS: 'Serbia',
  UA: 'Ucraina',
  EU: 'Uniunea Europeană',
};

export const COUNTRY_FLAG_OPTIONS: Array<{ code: string; label: string }> =
  Object.entries(FLAG_TITLES)
    .filter(([code]) => code !== 'UK' && code !== 'EL')
    .map(([code, label]) => ({ code, label }));

export function getCountryDisplayName(code?: string): string {
  const iso = (code || 'EU').trim().toUpperCase().split('/')[0].trim() || 'EU';
  return FLAG_TITLES[iso] || iso;
}

function renderCountrySvg(iso: string, svgClassName = 'w-4 h-[11px] rounded-[2px] shrink-0 ring-1 ring-black/15'): React.ReactNode {
  switch (iso) {
    case 'RO':
      return (
        <svg viewBox="0 0 24 16" className={svgClassName} aria-hidden="true">
          <rect x="0" y="0" width="8" height="16" fill="#002B7F" />
          <rect x="8" y="0" width="8" height="16" fill="#FCD116" />
          <rect x="16" y="0" width="8" height="16" fill="#CE1126" />
        </svg>
      );
    case 'AT':
      return (
        <svg viewBox="0 0 24 16" className="w-4 h-[11px] rounded-[2px] shrink-0 ring-1 ring-black/15" aria-hidden="true">
          <rect x="0" y="0" width="24" height="5.33" fill="#ED2939" />
          <rect x="0" y="5.33" width="24" height="5.34" fill="#FFFFFF" />
          <rect x="0" y="10.67" width="24" height="5.33" fill="#ED2939" />
        </svg>
      );
    case 'NL':
      return (
        <svg viewBox="0 0 24 16" className="w-4 h-[11px] rounded-[2px] shrink-0 ring-1 ring-black/15" aria-hidden="true">
          <rect x="0" y="0" width="24" height="5.33" fill="#AE1C28" />
          <rect x="0" y="5.33" width="24" height="5.34" fill="#FFFFFF" />
          <rect x="0" y="10.67" width="24" height="5.33" fill="#21468B" />
        </svg>
      );
    case 'HU':
      return (
        <svg viewBox="0 0 24 16" className="w-4 h-[11px] rounded-[2px] shrink-0 ring-1 ring-black/15" aria-hidden="true">
          <rect x="0" y="0" width="24" height="5.33" fill="#CE2939" />
          <rect x="0" y="5.33" width="24" height="5.34" fill="#FFFFFF" />
          <rect x="0" y="10.67" width="24" height="5.33" fill="#477050" />
        </svg>
      );
    case 'DE':
      return (
        <svg viewBox="0 0 24 16" className="w-4 h-[11px] rounded-[2px] shrink-0 ring-1 ring-black/15" aria-hidden="true">
          <rect x="0" y="0" width="24" height="5.33" fill="#111111" />
          <rect x="0" y="5.33" width="24" height="5.34" fill="#DD0000" />
          <rect x="0" y="10.67" width="24" height="5.33" fill="#FFCE00" />
        </svg>
      );
    case 'SE':
      return (
        <svg viewBox="0 0 24 16" className="w-4 h-[11px] rounded-[2px] shrink-0 ring-1 ring-black/15" aria-hidden="true">
          <rect width="24" height="16" fill="#006AA7" />
          <rect x="7" y="0" width="3.2" height="16" fill="#FECC00" />
          <rect x="0" y="6.4" width="24" height="3.2" fill="#FECC00" />
        </svg>
      );
    case 'DK':
      return (
        <svg viewBox="0 0 24 16" className="w-4 h-[11px] rounded-[2px] shrink-0 ring-1 ring-black/15" aria-hidden="true">
          <rect width="24" height="16" fill="#C8102E" />
          <rect x="7" y="0" width="2.8" height="16" fill="#FFFFFF" />
          <rect x="0" y="6.6" width="24" height="2.8" fill="#FFFFFF" />
        </svg>
      );
    case 'BE':
      return (
        <svg viewBox="0 0 24 16" className="w-4 h-[11px] rounded-[2px] shrink-0 ring-1 ring-black/15" aria-hidden="true">
          <rect x="0" y="0" width="8" height="16" fill="#111111" />
          <rect x="8" y="0" width="8" height="16" fill="#FDDA24" />
          <rect x="16" y="0" width="8" height="16" fill="#EF3340" />
        </svg>
      );
    case 'FR':
      return (
        <svg viewBox="0 0 24 16" className="w-4 h-[11px] rounded-[2px] shrink-0 ring-1 ring-black/15" aria-hidden="true">
          <rect x="0" y="0" width="8" height="16" fill="#0055A4" />
          <rect x="8" y="0" width="8" height="16" fill="#FFFFFF" />
          <rect x="16" y="0" width="8" height="16" fill="#EF4135" />
        </svg>
      );
    case 'IT':
      return (
        <svg viewBox="0 0 24 16" className="w-4 h-[11px] rounded-[2px] shrink-0 ring-1 ring-black/15" aria-hidden="true">
          <rect x="0" y="0" width="8" height="16" fill="#009246" />
          <rect x="8" y="0" width="8" height="16" fill="#FFFFFF" />
          <rect x="16" y="0" width="8" height="16" fill="#CE2B37" />
        </svg>
      );
    case 'PL':
      return (
        <svg viewBox="0 0 24 16" className="w-4 h-[11px] rounded-[2px] shrink-0 ring-1 ring-black/15" aria-hidden="true">
          <rect x="0" y="0" width="24" height="8" fill="#FFFFFF" />
          <rect x="0" y="8" width="24" height="8" fill="#DC143C" />
        </svg>
      );
    case 'BG':
      return (
        <svg viewBox="0 0 24 16" className="w-4 h-[11px] rounded-[2px] shrink-0 ring-1 ring-black/15" aria-hidden="true">
          <rect x="0" y="0" width="24" height="5.33" fill="#FFFFFF" />
          <rect x="0" y="5.33" width="24" height="5.34" fill="#00966E" />
          <rect x="0" y="10.67" width="24" height="5.33" fill="#D62612" />
        </svg>
      );
    case 'ES':
      return (
        <svg viewBox="0 0 24 16" className="w-4 h-[11px] rounded-[2px] shrink-0 ring-1 ring-black/15" aria-hidden="true">
          <rect x="0" y="0" width="24" height="4" fill="#AA151B" />
          <rect x="0" y="4" width="24" height="8" fill="#F1BF00" />
          <rect x="0" y="12" width="24" height="4" fill="#AA151B" />
        </svg>
      );
    case 'CZ':
      return (
        <svg viewBox="0 0 24 16" className="w-4 h-[11px] rounded-[2px] shrink-0 ring-1 ring-black/15" aria-hidden="true">
          <rect x="0" y="0" width="24" height="8" fill="#FFFFFF" />
          <rect x="0" y="8" width="24" height="8" fill="#D7141A" />
          <polygon points="0,0 11,8 0,16" fill="#11457E" />
        </svg>
      );
    case 'SK':
      return (
        <svg viewBox="0 0 24 16" className="w-4 h-[11px] rounded-[2px] shrink-0 ring-1 ring-black/15" aria-hidden="true">
          <rect x="0" y="0" width="24" height="5.33" fill="#FFFFFF" />
          <rect x="0" y="5.33" width="24" height="5.34" fill="#0B4EA2" />
          <rect x="0" y="10.67" width="24" height="5.33" fill="#EE1C25" />
        </svg>
      );
    case 'CH':
      return (
        <svg viewBox="0 0 24 16" className="w-4 h-[11px] rounded-[2px] shrink-0 ring-1 ring-black/15" aria-hidden="true">
          <rect width="24" height="16" fill="#D52B1E" />
          <rect x="10.5" y="3.5" width="3" height="9" fill="#FFFFFF" />
          <rect x="7.5" y="6.5" width="9" height="3" fill="#FFFFFF" />
        </svg>
      );
    case 'GB':
    case 'UK':
      return (
        <svg viewBox="0 0 24 16" className="w-4 h-[11px] rounded-[2px] shrink-0 ring-1 ring-black/15" aria-hidden="true">
          <rect width="24" height="16" fill="#012169" />
          <path d="M0,0 L24,16 M24,0 L0,16" stroke="#FFFFFF" strokeWidth="2.6" />
          <path d="M12,0 V16 M0,8 H24" stroke="#FFFFFF" strokeWidth="4.2" />
          <path d="M12,0 V16 M0,8 H24" stroke="#C8102E" strokeWidth="2.4" />
        </svg>
      );
    case 'NO':
      return (
        <svg viewBox="0 0 24 16" className="w-4 h-[11px] rounded-[2px] shrink-0 ring-1 ring-black/15" aria-hidden="true">
          <rect width="24" height="16" fill="#BA0C2F" />
          <rect x="6" y="0" width="4" height="16" fill="#FFFFFF" />
          <rect x="0" y="6" width="24" height="4" fill="#FFFFFF" />
          <rect x="7" y="0" width="2" height="16" fill="#00205B" />
          <rect x="0" y="7" width="24" height="2" fill="#00205B" />
        </svg>
      );
    case 'FI':
      return (
        <svg viewBox="0 0 24 16" className="w-4 h-[11px] rounded-[2px] shrink-0 ring-1 ring-black/15" aria-hidden="true">
          <rect width="24" height="16" fill="#FFFFFF" />
          <rect x="6.5" y="0" width="3.8" height="16" fill="#003580" />
          <rect x="0" y="6" width="24" height="4" fill="#003580" />
        </svg>
      );
    case 'IS':
      return (
        <svg viewBox="0 0 24 16" className="w-4 h-[11px] rounded-[2px] shrink-0 ring-1 ring-black/15" aria-hidden="true">
          <rect width="24" height="16" fill="#02529C" />
          <rect x="6" y="0" width="4" height="16" fill="#FFFFFF" />
          <rect x="0" y="6" width="24" height="4" fill="#FFFFFF" />
          <rect x="7" y="0" width="2" height="16" fill="#DC1E35" />
          <rect x="0" y="7" width="24" height="2" fill="#DC1E35" />
        </svg>
      );
    case 'IE':
      return (
        <svg viewBox="0 0 24 16" className="w-4 h-[11px] rounded-[2px] shrink-0 ring-1 ring-black/15" aria-hidden="true">
          <rect x="0" y="0" width="8" height="16" fill="#169B62" />
          <rect x="8" y="0" width="8" height="16" fill="#FFFFFF" />
          <rect x="16" y="0" width="8" height="16" fill="#FF883E" />
        </svg>
      );
    case 'PT':
      return (
        <svg viewBox="0 0 24 16" className="w-4 h-[11px] rounded-[2px] shrink-0 ring-1 ring-black/15" aria-hidden="true">
          <rect x="0" y="0" width="9.5" height="16" fill="#006600" />
          <rect x="9.5" y="0" width="14.5" height="16" fill="#FF0000" />
          <circle cx="9.5" cy="8" r="3" fill="#FFCC00" />
        </svg>
      );
    case 'GR':
    case 'EL':
      return (
        <svg viewBox="0 0 24 16" className="w-4 h-[11px] rounded-[2px] shrink-0 ring-1 ring-black/15" aria-hidden="true">
          <rect width="24" height="16" fill="#0D5EAF" />
          <rect y="2" width="24" height="2" fill="#FFFFFF" />
          <rect y="6" width="24" height="2" fill="#FFFFFF" />
          <rect y="10" width="24" height="2" fill="#FFFFFF" />
          <rect y="14" width="24" height="2" fill="#FFFFFF" />
          <rect width="9" height="9" fill="#0D5EAF" />
          <rect x="3.8" width="1.6" height="9" fill="#FFFFFF" />
          <rect y="3.8" width="9" height="1.6" fill="#FFFFFF" />
        </svg>
      );
    case 'EE':
      return (
        <svg viewBox="0 0 24 16" className="w-4 h-[11px] rounded-[2px] shrink-0 ring-1 ring-black/15" aria-hidden="true">
          <rect x="0" y="0" width="24" height="5.33" fill="#0072CE" />
          <rect x="0" y="5.33" width="24" height="5.34" fill="#111111" />
          <rect x="0" y="10.67" width="24" height="5.33" fill="#FFFFFF" />
        </svg>
      );
    case 'LV':
      return (
        <svg viewBox="0 0 24 16" className="w-4 h-[11px] rounded-[2px] shrink-0 ring-1 ring-black/15" aria-hidden="true">
          <rect width="24" height="16" fill="#9E3039" />
          <rect y="6.4" width="24" height="3.2" fill="#FFFFFF" />
        </svg>
      );
    case 'LT':
      return (
        <svg viewBox="0 0 24 16" className="w-4 h-[11px] rounded-[2px] shrink-0 ring-1 ring-black/15" aria-hidden="true">
          <rect x="0" y="0" width="24" height="5.33" fill="#FDB913" />
          <rect x="0" y="5.33" width="24" height="5.34" fill="#006A44" />
          <rect x="0" y="10.67" width="24" height="5.33" fill="#C1272D" />
        </svg>
      );
    case 'LU':
      return (
        <svg viewBox="0 0 24 16" className="w-4 h-[11px] rounded-[2px] shrink-0 ring-1 ring-black/15" aria-hidden="true">
          <rect x="0" y="0" width="24" height="5.33" fill="#ED2939" />
          <rect x="0" y="5.33" width="24" height="5.34" fill="#FFFFFF" />
          <rect x="0" y="10.67" width="24" height="5.33" fill="#00A1DE" />
        </svg>
      );
    case 'MD':
      return (
        <svg viewBox="0 0 24 16" className="w-4 h-[11px] rounded-[2px] shrink-0 ring-1 ring-black/15" aria-hidden="true">
          <rect x="0" y="0" width="8" height="16" fill="#0046AE" />
          <rect x="8" y="0" width="8" height="16" fill="#FFD200" />
          <rect x="16" y="0" width="8" height="16" fill="#CC092F" />
          <circle cx="12" cy="8" r="1.5" fill="#7A4B1E" />
        </svg>
      );
    case 'UA':
      return (
        <svg viewBox="0 0 24 16" className="w-4 h-[11px] rounded-[2px] shrink-0 ring-1 ring-black/15" aria-hidden="true">
          <rect x="0" y="0" width="24" height="8" fill="#005BBB" />
          <rect x="0" y="8" width="24" height="8" fill="#FFD500" />
        </svg>
      );
    case 'RS':
      return (
        <svg viewBox="0 0 24 16" className="w-4 h-[11px] rounded-[2px] shrink-0 ring-1 ring-black/15" aria-hidden="true">
          <rect x="0" y="0" width="24" height="5.33" fill="#C6363C" />
          <rect x="0" y="5.33" width="24" height="5.34" fill="#0C4076" />
          <rect x="0" y="10.67" width="24" height="5.33" fill="#FFFFFF" />
        </svg>
      );
    case 'HR':
      return (
        <svg viewBox="0 0 24 16" className="w-4 h-[11px] rounded-[2px] shrink-0 ring-1 ring-black/15" aria-hidden="true">
          <rect x="0" y="0" width="24" height="5.33" fill="#FF0000" />
          <rect x="0" y="5.33" width="24" height="5.34" fill="#FFFFFF" />
          <rect x="0" y="10.67" width="24" height="5.33" fill="#171796" />
        </svg>
      );
    case 'SI':
      return (
        <svg viewBox="0 0 24 16" className="w-4 h-[11px] rounded-[2px] shrink-0 ring-1 ring-black/15" aria-hidden="true">
          <rect x="0" y="0" width="24" height="5.33" fill="#FFFFFF" />
          <rect x="0" y="5.33" width="24" height="5.34" fill="#005DA4" />
          <rect x="0" y="10.67" width="24" height="5.33" fill="#ED1C24" />
        </svg>
      );
    default:
      return (
        <svg viewBox="0 0 24 16" className="w-4 h-[11px] rounded-[2px] shrink-0 ring-1 ring-black/15" aria-hidden="true">
          <rect width="24" height="16" fill="#003399" />
          <circle cx="12" cy="8" r="4.5" fill="none" stroke="#FFCC00" strokeWidth="1.2" strokeDasharray="1.5 1.8" />
        </svg>
      );
  }
}

export const CountrySvgFlag: React.FC<{ code?: string; className?: string }> = ({
  code,
  className = 'w-4 h-[11px] rounded-[2px] shrink-0 ring-1 ring-black/15',
}) => {
  const iso = (code || 'EU').trim().toUpperCase().split('/')[0].trim() || 'EU';
  const rendered = renderCountrySvg(iso, className);
  if (!React.isValidElement(rendered)) return <>{rendered}</>;
  return React.cloneElement(rendered as React.ReactElement<{ className?: string }>, {
    className,
  });
};

export const CountryFlagBadge: React.FC<CountryFlagBadgeProps> = ({
  code,
  showCode = true,
  plain = false,
  className = '',
}) => {
  const iso = (code || 'EU').trim().toUpperCase().split('/')[0].trim() || 'EU';
  const title = FLAG_TITLES[iso] || iso;
  return (
    <span
      title={title}
      className={
        plain
          ? `inline-flex items-center gap-1.5 text-white font-extrabold text-[11.5px] leading-none shrink-0 ${className}`
          : `inline-flex items-center gap-1 px-1.5 py-0.5 rounded bg-[#0A84FF]/15 text-[#64D2FF] font-extrabold text-[11px] leading-none shrink-0 ${className}`
      }
    >
      {renderCountrySvg(iso)}
      {showCode && <span>{iso}</span>}
    </span>
  );
};
