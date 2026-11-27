import React, { useId } from 'react';

interface DynamicBrandLogoProps {
  height?: number;
  className?: string;
  onClick?: () => void;
  variant?: 'auto' | 'badge' | 'horizontal';
  tone?: 'auto' | 'print';
  compactMobileWordmark?: boolean;
  companyName?: string;
  companyTagline?: string;
  isWhiteLabel?: boolean;
}

const SWOOSH_UPPER_D =
  'M 96 144 C 132 156, 165 137, 195 72 L 203 61 C 179 131, 138 164, 96 144 Z';
const SWOOSH_LOWER_D =
  'M 105 161 C 142 171, 177 151, 204 87 L 213 76 C 188 145, 149 179, 105 161 Z';
const WING_TOP_TIP_D =
  'M 183 89 C 189 79, 195 71, 202 62 C 196 76, 190 86, 185 95 Z';
const WING_LOWER_TIP_D =
  'M 191 101 C 198 92, 205 84, 212 75 C 205 89, 198 99, 192 108 Z';

/**
 * Sigla oficială Blue Trans Spedition — „Always On The Right Way”
 * (Emblemă sferică cobalt cu benzi aerodinamice ascendente, adaptivă Dark / Light / Print PDF)
 */
export const DynamicBrandLogo: React.FC<DynamicBrandLogoProps> = ({
  height = 68,
  className = '',
  onClick,
  variant = 'auto',
  tone = 'auto',
  compactMobileWordmark = false,
  companyName,
  companyTagline,
  isWhiteLabel = false,
}) => {
  const uid = useId().replace(/:/g, '');
  const globeGradId = `bts-globe-${uid}`;
  const sheenGradId = `bts-sheen-${uid}`;
  const archPathId = `bts-arch-${uid}`;
  const globeClipId = `bts-globe-clip-${uid}`;

  const resolvedVariant: 'badge' | 'horizontal' =
    variant === 'auto' ? (height >= 64 ? 'badge' : 'horizontal') : variant;
  const isPrint = tone === 'print';

  if (isWhiteLabel && companyName?.trim()) {
    const cleanName = companyName.trim();
    const parts = cleanName.split(/\s+/).filter(Boolean);
    const initials =
      parts.length >= 2
        ? `${parts[0][0] || ''}${parts[1][0] || ''}`.toUpperCase()
        : cleanName.slice(0, 2).toUpperCase();
    const subTag = (companyTagline || 'Multi-Tenant SaaS · TMS').trim();
    const firstWord = parts[0] || cleanName;
    const restWords = parts.slice(1).join(' ');

    return (
      <div
        onClick={onClick}
        className={`bts-dynamic-logo group relative inline-flex items-center gap-2.5 select-none min-w-0 ${
          onClick ? 'cursor-pointer' : ''
        } ${className}`}
        style={{ height }}
      >
        <div
          aria-hidden="true"
          className="rounded-xl flex items-center justify-center font-extrabold shrink-0 shadow-sm"
          style={{
            width: Math.max(30, Math.round(height * 0.92)),
            height: Math.max(30, Math.round(height * 0.92)),
            backgroundColor: 'var(--tenant-accent, #0A84FF)',
            color: 'var(--tenant-accent-fg, #FFFFFF)',
            fontSize: `${Math.max(12, Math.round(height * 0.36))}px`,
            letterSpacing: '-0.02em',
          }}
        >
          {initials}
        </div>
        <div className="min-w-0 flex flex-col justify-center leading-none">
          <span
            className={`font-extrabold tracking-tight truncate ${
              isPrint ? 'text-[#111827]' : 'bts-brand-wordmark'
            }`}
            style={{
              fontSize: `${Math.max(12, Math.round(height * 0.34))}px`,
              lineHeight: 1.08,
            }}
          >
            {firstWord}
            {restWords ? (
              <span className={compactMobileWordmark ? 'hidden sm:inline' : ''}>
                {' '}
                {restWords}
              </span>
            ) : null}
          </span>
          <span
            className={`${compactMobileWordmark ? 'hidden sm:block' : ''} font-semibold tracking-wide truncate mt-0.5 ${
              isPrint ? 'text-[#475569]' : 'bts-brand-tagline'
            }`}
            style={{
              fontSize: `${Math.max(9.5, Math.round(height * 0.22))}px`,
              lineHeight: 1.08,
            }}
          >
            {subTag}
          </span>
        </div>
      </div>
    );
  }

  if (resolvedVariant === 'horizontal') {
    return (
      <div
        onClick={onClick}
        className={`bts-dynamic-logo group relative inline-flex items-center gap-2.5 select-none ${
          onClick ? 'cursor-pointer' : ''
        } ${className}`}
        style={{ height }}
      >
        <svg
          xmlns="http://www.w3.org/2000/svg"
          viewBox="74 44 152 152"
          style={{ height: '100%', width: 'auto', display: 'block', overflow: 'visible' }}
          aria-hidden="true"
        >
          <defs>
            <linearGradient id={globeGradId} x1="12%" y1="10%" x2="88%" y2="92%">
              <stop offset="0%" stopColor="#2b6cf0" />
              <stop offset="52%" stopColor="#1646b2" />
              <stop offset="100%" stopColor="#09205e" />
            </linearGradient>
            <clipPath id={globeClipId}>
              <circle cx="146" cy="128" r="64" />
            </clipPath>
          </defs>
          <circle cx="146" cy="128" r="64" fill={`url(#${globeGradId})`} />
          <g clipPath={`url(#${globeClipId})`}>
            <path d={SWOOSH_UPPER_D} fill="#ffffff" />
            <path d={SWOOSH_LOWER_D} fill="#ffffff" />
          </g>
          <path d={WING_TOP_TIP_D} fill="#0b2875" />
          <path d={WING_LOWER_TIP_D} fill="#0b2875" />
          <path d={SWOOSH_UPPER_D} fill="#ffffff" opacity="0.96" />
          <path d={SWOOSH_LOWER_D} fill="#ffffff" opacity="0.96" />
        </svg>

        <div className="min-w-0 flex flex-col justify-center leading-none">
          <span
            className={`font-extrabold tracking-tight whitespace-nowrap ${
              isPrint
                ? 'text-[#113d97]'
                : 'bts-brand-wordmark'
            }`}
            style={{
              fontSize: `${Math.max(12, Math.round(height * 0.34))}px`,
              lineHeight: 1.08,
            }}
          >
            Blue Trans
            <span className={compactMobileWordmark ? 'hidden sm:inline' : ''}>
              {' '}Spedition
            </span>
          </span>
          <span
            className={`${compactMobileWordmark ? 'hidden sm:block' : ''} font-semibold tracking-wide whitespace-nowrap mt-0.5 ${
              isPrint
                ? 'text-[#1d4ed8]'
                : 'bts-brand-tagline'
            }`}
            style={{
              fontSize: `${Math.max(9.5, Math.round(height * 0.22))}px`,
              lineHeight: 1.08,
            }}
          >
            Always On The Right Way
          </span>
        </div>
      </div>
    );
  }

  return (
    <div
      onClick={onClick}
      className={`bts-dynamic-logo group relative inline-flex items-center justify-center select-none ${
        onClick ? 'cursor-pointer' : ''
      } ${className}`}
      style={{ height }}
    >
      <svg
        xmlns="http://www.w3.org/2000/svg"
        viewBox="12 0 276 244"
        style={{ height: '100%', width: 'auto', display: 'block', overflow: 'visible' }}
        aria-label="Blue Trans Spedition — Always On The Right Way"
      >
        <defs>
          <linearGradient id={globeGradId} x1="12%" y1="10%" x2="88%" y2="92%">
            <stop offset="0%" stopColor="#2b6cf0" />
            <stop offset="52%" stopColor="#1646b2" />
            <stop offset="100%" stopColor="#09205e" />
          </linearGradient>

          <linearGradient id={sheenGradId} x1="0%" y1="0%" x2="100%" y2="25%">
            <stop offset="0%" stopColor="#ffffff" stopOpacity="0" />
            <stop offset="46%" stopColor="#ffffff" stopOpacity="0" />
            <stop offset="50%" stopColor="#ffffff" stopOpacity="0.45" />
            <stop offset="54%" stopColor="#ffffff" stopOpacity="0" />
            <stop offset="100%" stopColor="#ffffff" stopOpacity="0" />
          </linearGradient>

          <clipPath id={globeClipId}>
            <circle cx="150" cy="130" r="62" />
          </clipPath>

          {/* Arc concentric deasupra sferei pentru textul „Blue Trans Spedition” */}
          <path
            id={archPathId}
            d="M 54,162 A 99,99 0 1,1 246,162"
            fill="none"
          />
        </defs>

        {/* Sfera principală Blue Trans */}
        <circle cx="150" cy="130" r="62" fill={`url(#${globeGradId})`} />

        {/* Reflexie fină pe sferă */}
        <g clipPath={`url(#${globeClipId})`}>
          <rect
            x="-220"
            y="50"
            width="240"
            height="160"
            fill={`url(#${sheenGradId})`}
            className="bts-sheen-bar"
          />
        </g>

        {/* Contururi cobalt unde lamele ies din sferă (efect 3D exact ca în sigla originală) */}
        <path d={WING_TOP_TIP_D} fill="#0b2875" />
        <path d={WING_LOWER_TIP_D} fill="#0b2875" />

        {/* Cele două benzi dinamice ascendente */}
        <path
          d={SWOOSH_UPPER_D}
          fill={isPrint ? '#ffffff' : 'var(--bts-swoosh-fill, #ffffff)'}
          className="bts-speed-streak"
        />
        <path
          d={SWOOSH_LOWER_D}
          fill={isPrint ? '#ffffff' : 'var(--bts-swoosh-fill, #ffffff)'}
          className="bts-speed-streak"
        />

        {/* Text arcuit sus: Blue Trans Spedition */}
        <text
          className={isPrint ? '' : 'bts-brand-letters'}
          fill={isPrint ? '#113d97' : undefined}
          fontSize="24"
          fontWeight="800"
          letterSpacing="0.4"
        >
          <textPath
            href={`#${archPathId}`}
            startOffset="50%"
            textAnchor="middle"
          >
            Blue Trans Spedition
          </textPath>
        </text>

        {/* Slogan jos: Always On The Right Way */}
        <text
          x="150"
          y="224"
          textAnchor="middle"
          className={isPrint ? '' : 'bts-brand-tagline-svg'}
          fill={isPrint ? '#113d97' : undefined}
          fontSize="20"
          fontWeight="500"
          letterSpacing="0.3"
        >
          Always On The Right Way
        </text>
      </svg>
    </div>
  );
};
