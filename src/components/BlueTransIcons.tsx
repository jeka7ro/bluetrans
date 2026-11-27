import React from 'react';

interface IconProps {
  className?: string;
}

/** Emblemă stilizată Blue Trans: Comunicare Dispecerat ↔ Cabină Șofer */
export const BtsCommsIcon: React.FC<IconProps> = ({ className = 'w-4 h-4' }) => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    className={`shrink-0 ${className}`}
    aria-hidden="true"
  >
    <path
      d="M4.5 6.5A3 3 0 0 1 7.5 3.5h9a3 3 0 0 1 3 3v7a3 3 0 0 1-3 3h-5.8L6.5 20v-3.5h-.2A2.3 2.3 0 0 1 4.5 14V6.5Z"
      fill="currentColor"
      fillOpacity="0.16"
      stroke="currentColor"
      strokeWidth="1.65"
      strokeLinejoin="round"
    />
    <path
      d="M8.5 8.5h7M8.5 11.8h4.5"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
    />
    <circle cx="16.2" cy="11.8" r="1.1" fill="currentColor" />
  </svg>
);

/** Emblemă stilizată Blue Trans: Semiremorcă Frigo Bi-Temp / Spațiu Marfă */
export const BtsFrigoCargoIcon: React.FC<IconProps> = ({ className = 'w-4 h-4' }) => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    className={`shrink-0 ${className}`}
    aria-hidden="true"
  >
    <rect
      x="2.5"
      y="5.5"
      width="15.5"
      height="10.5"
      rx="2.4"
      fill="currentColor"
      fillOpacity="0.15"
      stroke="currentColor"
      strokeWidth="1.65"
    />
    <path
      d="M10.2 5.5V16"
      stroke="currentColor"
      strokeWidth="1.45"
      strokeDasharray="2 1.8"
    />
    <path
      d="M18 8.5h2.1a1.4 1.4 0 0 1 1.3 1l.6 2v4.5h-4V8.5Z"
      fill="currentColor"
      fillOpacity="0.22"
      stroke="currentColor"
      strokeWidth="1.55"
      strokeLinejoin="round"
    />
    <circle cx="7" cy="18.2" r="1.75" stroke="currentColor" strokeWidth="1.6" fill="currentColor" fillOpacity="0.2" />
    <circle cx="19" cy="18.2" r="1.75" stroke="currentColor" strokeWidth="1.6" fill="currentColor" fillOpacity="0.2" />
  </svg>
);

/** Emblemă stilizată Blue Trans: Documente, CMR & Registru Financiar */
export const BtsLedgerIcon: React.FC<IconProps> = ({ className = 'w-4 h-4' }) => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    className={`shrink-0 ${className}`}
    aria-hidden="true"
  >
    <path
      d="M6.5 3.2h8.2l3.8 3.8v12.8a1.5 1.5 0 0 1-1.5 1.5H6.5a1.5 1.5 0 0 1-1.5-1.5V4.7a1.5 1.5 0 0 1 1.5-1.5Z"
      fill="currentColor"
      fillOpacity="0.15"
      stroke="currentColor"
      strokeWidth="1.65"
      strokeLinejoin="round"
    />
    <path
      d="M14.5 3.2v4h4"
      stroke="currentColor"
      strokeWidth="1.55"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <path
      d="M8.5 10.5h6.5M8.5 13.8h4.2"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
    />
    <path
      d="M12.5 17.2l1.4 1.4 2.8-2.9"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);

/** Emblemă stilizată Blue Trans: Grilă Planificare 7 Zile (benzi orizontale rute) */
export const BtsPlanningGridIcon: React.FC<IconProps> = ({ className = 'w-4 h-4' }) => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    className={`shrink-0 ${className}`}
    aria-hidden="true"
  >
    <rect
      x="3"
      y="4"
      width="18"
      height="16"
      rx="3.2"
      fill="currentColor"
      fillOpacity="0.12"
      stroke="currentColor"
      strokeWidth="1.65"
    />
    <path
      d="M8.8 4v16M15.2 4v16"
      stroke="currentColor"
      strokeWidth="1.1"
      strokeOpacity="0.45"
    />
    <rect x="4.8" y="7.5" width="9.2" height="3" rx="1.5" fill="currentColor" fillOpacity="0.88" />
    <rect x="10" y="13.2" width="9.2" height="3" rx="1.5" fill="currentColor" fillOpacity="0.55" />
  </svg>
);

/** Emblemă stilizată Blue Trans: Coridor Rutier Live RO ↔ Vest EU */
export const BtsCorridorNavIcon: React.FC<IconProps> = ({ className = 'w-4 h-4' }) => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    className={`shrink-0 ${className}`}
    aria-hidden="true"
  >
    <path
      d="M5 17.5C7 10.5 10.5 8 13.5 11.5c2 2.3 4 1.2 5.8-5"
      stroke="currentColor"
      strokeWidth="1.85"
      strokeLinecap="round"
    />
    <circle cx="5" cy="17.5" r="2.2" fill="currentColor" fillOpacity="0.25" stroke="currentColor" strokeWidth="1.65" />
    <circle cx="19.3" cy="6.5" r="2.4" fill="currentColor" />
    <circle cx="19.3" cy="6.5" r="4.2" stroke="currentColor" strokeOpacity="0.35" strokeWidth="1.2" />
  </svg>
);

/** Emblemă stilizată Blue Trans: Prioritate Operativă & Focus Azi (înlocuiește Sparkles ✨) */
export const BtsPriorityTargetIcon: React.FC<IconProps> = ({ className = 'w-4 h-4' }) => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    className={`shrink-0 ${className}`}
    aria-hidden="true"
  >
    <circle
      cx="12"
      cy="12"
      r="8.5"
      fill="currentColor"
      fillOpacity="0.14"
      stroke="currentColor"
      strokeWidth="1.65"
    />
    <circle
      cx="12"
      cy="12"
      r="4.2"
      stroke="currentColor"
      strokeWidth="1.55"
      strokeOpacity="0.85"
    />
    <circle cx="12" cy="12" r="1.8" fill="currentColor" />
  </svg>
);

/** Emblemă stilizată Blue Trans: Capacitate LDM 13.6m & Segmente Grupaj */
export const BtsLdmRulerIcon: React.FC<IconProps> = ({ className = 'w-4 h-4' }) => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    className={`shrink-0 ${className}`}
    aria-hidden="true"
  >
    <rect
      x="2.8"
      y="6.5"
      width="18.4"
      height="11"
      rx="2.6"
      fill="currentColor"
      fillOpacity="0.13"
      stroke="currentColor"
      strokeWidth="1.65"
    />
    <rect x="4.8" y="8.8" width="5.6" height="6.4" rx="1.2" fill="currentColor" fillOpacity="0.82" />
    <rect x="11.6" y="8.8" width="3.8" height="6.4" rx="1.2" fill="currentColor" fillOpacity="0.45" />
    <path
      d="M17.2 8.8v6.4"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeDasharray="1.8 1.5"
      strokeLinecap="round"
    />
  </svg>
);

/** Emblemă stilizată Blue Trans: Fereastră Eliberare 24–48h */
export const BtsTelemetryClockIcon: React.FC<IconProps> = ({ className = 'w-4 h-4' }) => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    className={`shrink-0 ${className}`}
    aria-hidden="true"
  >
    <circle
      cx="12"
      cy="12"
      r="8.5"
      fill="currentColor"
      fillOpacity="0.14"
      stroke="currentColor"
      strokeWidth="1.65"
    />
    <path
      d="M12 7.2V12l3.4 2"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
  </svg>
);

/** Emblemă stilizată Blue Trans: Scut Alertă Telemetrie & Termene */
export const BtsAlertShieldIcon: React.FC<IconProps> = ({ className = 'w-4 h-4' }) => (
  <svg
    viewBox="0 0 24 24"
    fill="none"
    className={`shrink-0 ${className}`}
    aria-hidden="true"
  >
    <path
      d="M12 3.4l7.6 3v5.4c0 4.5-3.1 8-7.6 9.3-4.5-1.3-7.6-4.8-7.6-9.3V6.4l7.6-3Z"
      fill="currentColor"
      fillOpacity="0.16"
      stroke="currentColor"
      strokeWidth="1.65"
      strokeLinejoin="round"
    />
    <path
      d="M12 8.4v4.4"
      stroke="currentColor"
      strokeWidth="1.9"
      strokeLinecap="round"
    />
    <circle cx="12" cy="15.7" r="1.15" fill="currentColor" />
  </svg>
);
