import React, { useState, useEffect, useRef, useCallback } from 'react';
import { EuroRoPlate } from './EuroRoPlate';
import { FloatingToast } from './FloatingToast';
import {
  Truck,
  Users,
  BarChart3,
  ChartNoAxesCombined,
  Radio,
  ShieldCheck,
  Receipt,
  Plus,
  Edit3,
  Trash2,
  Printer,
  FileCheck2,
  Building2,
  Gauge,
  Wrench,
  IdCard,
  Search,
  Send,
  X,
  Download,
  Upload,
  Database,
  PlugZap,
  Globe2,
  KeyRound,
  RefreshCw,
  RotateCcw,
  Mail,
  Phone,
  User,
  Eye,
  Check,
  CheckCircle2,
  AlertTriangle,
  Loader2,
  MapPin,
  ExternalLink,
  ChevronDown,
} from 'lucide-react';
import { Temporal } from 'temporal-polyfill';
import { getRomaniaZonedNow } from '../utils/romaniaTime';
import { DemoBadge } from './DemoBadge';
import {
  BulkActionBar,
  BulkCheckbox,
  BulkDeleteConfirmModal,
  CheckboxTh,
  ExportExcelButton,
  ImportSpreadsheetButton,
  ListPaginationBar,
  SortableTh,
  TAHOE_CELL_BORDER_STYLE,
  TAHOE_TABLE_SCROLL_CLASS,
  TAHOE_TABLE_STYLE,
  ViewModeToggle,
  getTahoeRowStyle,
  paginateItems,
  toggleSortState,
  usePersistedPageSize,
  usePersistedViewMode,
  useTableSelection,
  type SortState,
} from './ListViewControls';
import { TrailerUnit } from '../data/mockData';
import {
  CountryFlagBadge,
  CountrySvgFlag,
  COUNTRY_FLAG_OPTIONS,
  getCountryDisplayName,
} from './CountryFlagBadge';
import { downloadRoEFacturaXml } from '../utils/eFacturaXml';
import { exportRowsToExcel } from '../utils/exportExcel';
import {
  convertEurToCurrency,
  formatCurrencyValue,
  useEcbRates,
} from '../utils/ecbRates';
import {
  apiCheckServerHealth,
  apiIssueSmartBillInvoice,
  apiResetWorkspaceToProduction,
  apiRestoreWorkspaceBackup,
  apiSaveIntegrationConfig,
  apiSyncOnrcOpenData,
  apiVerifyClient,
  buildDriverExpenseFileUrl,
  type ClientVerificationReport,
  type DriverExpenseRecord,
  type IntegrationStatusPayload,
  type OutboxEntry,
  type PodFileRecord,
  type ServerHealthStatus,
  type TenantInfo,
  type TmsWorkspacePayload,
} from '../data/tmsSyncClient';
import { ClientVerificationModal } from './ClientVerificationModal';
import { DriverExpensesPanel, EXPENSE_CATEGORY_META } from './DriverExpensesPanel';
import {
  SavedClientRecord,
  type ClientWorkLocation,
  loadSavedClients,
  saveAllClientsToDb,
} from './ClientDropdownSelect';
import { GoogleMapsAddressInput } from './GoogleMapsAddressInput';
import {
  CmrAndInvoiceModal,
  PrintableTripDocData,
} from './CmrAndInvoiceModal';
import {
  FLEET_VIN_DATABASE,
  FleetBoardExternalFilter,
  FleetVinPair,
  MasinileMeleItem,
  decodeVinNumber,
  VinLookupWidget,
  VehicleDossierModal,
  MasinileMeleFleetBoard,
} from './FleetVinAndDossierModal';
import { SpreadsheetImportModal } from './SpreadsheetImportModal';
import {
  ExpiryCalendarField,
  extractIsoDateFromText,
  parseIsoPlainDate,
  updateExpiryInPolicyString,
} from './ExpiryCalendarField';

function getBucharestDaysUntilDoc(raw?: string): number | null {
  const iso = extractIsoDateFromText(raw);
  if (!iso) return null;
  const target = parseIsoPlainDate(iso);
  if (!target) return null;
  try {
    const roToday = getRomaniaZonedNow().toPlainDate();
    const targetPlain = Temporal.PlainDate.from(
      `${String(target.year).padStart(4, '0')}-${String(target.month).padStart(2, '0')}-${String(target.day).padStart(2, '0')}`
    );
    const diff = roToday.until(targetPlain, { largestUnit: 'day' });
    return typeof diff.days === 'number' ? diff.days : null;
  } catch {
    return null;
  }
}

function getDocExpiryTextClass(raw?: string): string {
  const days = getBucharestDaysUntilDoc(raw);
  if (days === null) return 'text-white/75';
  if (days <= 14) return 'text-rose-400';
  if (days <= 30) return 'text-[#FF9F0A]';
  return 'text-[#30D158]';
}

interface TmsOperationsViewProps {
  trailers: TrailerUnit[];
  subTab: string;
  fleetJumpFilter?: FleetBoardExternalFilter | null;
  userRole?: 'ADMIN' | 'DISPECER' | 'SOFER' | 'FINANCIAR';
  authToken?: string;
  activeTenant?: TenantInfo;
  tenants?: TenantInfo[];
  integrationStatus?: IntegrationStatusPayload;
  legalProfile?: IntegrationStatusPayload['legalProfile'];
  podFiles?: PodFileRecord[];
  driverExpenses?: DriverExpenseRecord[];
  outbox?: OutboxEntry[];
  fleetItems?: MasinileMeleItem[];
  onFleetItemsChange?: (
    nextItems: MasinileMeleItem[],
    auditReason?: string,
    plateDelta?: { removed?: string[]; restored?: string[] }
  ) => void;
  fleetTechMap?: Record<string, ExtendedFleetTechRecord>;
  onFleetTechMapChange?: (next: Record<string, ExtendedFleetTechRecord>, auditReason?: string) => void;
  fleetVinsMap?: Record<string, FleetVinPair>;
  onFleetVinsMapChange?: (next: Record<string, FleetVinPair>) => void;
  driversList?: DriverDocumentRecord[];
  onDriversListChange?: (next: DriverDocumentRecord[], auditReason?: string) => void;
  clientsList?: SavedClientRecord[];
  onClientsListChange?: (next: SavedClientRecord[], auditReason?: string) => void;
  invoices?: InvoiceRecord[];
  onInvoicesChange?: (next: InvoiceRecord[], auditReason?: string) => void;
  uitCodes?: Record<string, string>;
  onUitCodesChange?: (next: Record<string, string>) => void;
  onSwitchTenant?: (tenantId: string) => void;
  onTenantsUpdated?: (tenants: TenantInfo[]) => void;
  onIntegrationUpdated?: (status: IntegrationStatusPayload) => void;
  onSyncCargoTrack?: () => void;
  onScanExchanges?: () => void;
  onUpdateDriverExpenseStatus?: (
    id: string,
    status: 'Înregistrat' | 'Validat Admin'
  ) => Promise<void>;
  onDeleteDriverExpense?: (id: string) => Promise<void>;
  productionMode?: boolean;
  onWorkspaceReplaced?: (workspace: TmsWorkspacePayload) => void;
}

export interface ExtendedFleetTechRecord {
  trailerId: string;
  tractorPlate: string;
  tractorModel: string;
  trailerModel: string;
  euroNorm: 'Euro 6e' | 'Euro 6d' | 'Euro 6c' | 'Euro 6' | 'Euro 5';
  co2MautClass: string;
  odometerKm: number;
  nextServiceKm: number;
  avgConsumptionL100: number;
  adBlueLevelPct: number;
  itpExpiry: string;
  rcaCmrExpiry: string;
  atpFrigoCertExpiry: string;
  tachoCalibrationExpiry: string;
}

export const FLEET_TECH_STORAGE_KEY = 'bluetrans_tms_fleet_tech_v3';

export const DEFAULT_FLEET_TECH: Record<string, ExtendedFleetTechRecord> = {
  'BH 67 STS': {
    trailerId: 'BH 67 STS',
    tractorPlate: 'BH 46 STS',
    tractorModel: 'Volvo FH 540 Globetrotter XL (2025)',
    trailerModel: 'Schmitz S.KO Cool Bi-Temp · Thermo King SLXi Spectrum',
    euroNorm: 'Euro 6e',
    co2MautClass: 'CO2 Clasa 4 · DE/AT Maut',
    odometerKm: 112810,
    nextServiceKm: 150000,
    avgConsumptionL100: 27.1,
    adBlueLevelPct: 86,
    itpExpiry: '25.07.2027',
    rcaCmrExpiry: '05.11.2026 (HD Insurance · CMR LUTZ W17 3531 12)',
    atpFrigoCertExpiry: '08.07.2028 (FRC Bi-Temp -20°C · CASCO Omniasig)',
    tachoCalibrationExpiry: '05.09.2027 (Smart Tacho G2V2)',
  },
  'BH 69 STS': {
    trailerId: 'BH 69 STS',
    tractorPlate: 'BH 56 STS',
    tractorModel: 'Scania R500 Super (2023)',
    trailerModel: 'Krone Cool Liner Duoplex · Carrier Vector HE 19 MT',
    euroNorm: 'Euro 6e',
    co2MautClass: 'CO2 Clasa 4 · DE/AT Maut',
    odometerKm: 249450,
    nextServiceKm: 300000,
    avgConsumptionL100: 26.8,
    adBlueLevelPct: 78,
    itpExpiry: '17.11.2026',
    rcaCmrExpiry: '16.11.2026 (Alliantz 127118633 · CMR LUTZ W17 3531 12)',
    atpFrigoCertExpiry: '07.11.2028 (FRC Bi-Temp -20°C · CASCO Groupama)',
    tachoCalibrationExpiry: '14.11.2027 (Smart Tacho G2V2)',
  },
  'BH 75 STS': {
    trailerId: 'BH 75 STS',
    tractorPlate: 'IF 96 STS',
    tractorModel: 'Scania R500 Highline (SCANDEXPRES)',
    trailerModel: 'Schmitz S.KO Cool Bi-Temp · Thermo King SLXi 400',
    euroNorm: 'Euro 6d',
    co2MautClass: 'CO2 Clasa 4 · Nordic + DE',
    odometerKm: 418920,
    nextServiceKm: 450000,
    avgConsumptionL100: 27.6,
    adBlueLevelPct: 91,
    itpExpiry: '25.03.2027',
    rcaCmrExpiry: '09.12.2026 (EASY 408897 · CMR LUTZ W17 5657 12)',
    atpFrigoCertExpiry: '19.11.2027 (FRC Bi-Temp -20°C · CASCO Omniasig)',
    tachoCalibrationExpiry: '18.08.2027 (Smart Tacho G2V2)',
  },
  'BH 74 STS': {
    trailerId: 'BH 74 STS',
    tractorPlate: 'B 506 STS',
    tractorModel: 'Scania S500 Next Gen Super (2025)',
    trailerModel: 'Schmitz S.KO Cool Bi-Temp · Thermo King SLXi 400',
    euroNorm: 'Euro 6e',
    co2MautClass: 'CO2 Clasa 4 · DE/AT Maut',
    odometerKm: 95190,
    nextServiceKm: 120000,
    avgConsumptionL100: 26.2,
    adBlueLevelPct: 84,
    itpExpiry: '15.07.2027',
    rcaCmrExpiry: '15.07.2027 (Alliantz 129212938 · CMR LUTZ W17 3531 12)',
    atpFrigoCertExpiry: '12.06.2030 (FRC Bi-Temp -20°C · CASCO Groupama)',
    tachoCalibrationExpiry: '29.07.2027 (Smart Tacho G2V2)',
  },
  'BH 91 STS': {
    trailerId: 'BH 91 STS',
    tractorPlate: 'B 507 STS',
    tractorModel: 'Scania S500 Next Gen Super (2x Șoferi)',
    trailerModel: 'Schmitz S.KO Cool Bi-Temp · Thermo King Advancer Spectrum',
    euroNorm: 'Euro 6e',
    co2MautClass: 'CO2 Clasa 4 · Express 2x',
    odometerKm: 98600,
    nextServiceKm: 120000,
    avgConsumptionL100: 26.4,
    adBlueLevelPct: 94,
    itpExpiry: '15.07.2027',
    rcaCmrExpiry: '15.07.2027 (Alliantz 129215222 · CMR LUTZ W17 3531 12)',
    atpFrigoCertExpiry: '12.06.2030 (FRC Bi-Temp -20°C · CASCO Groupama)',
    tachoCalibrationExpiry: '12.01.2028 (Smart Tacho G2V2)',
  },
  'BH 23 STS': {
    trailerId: 'BH 23 STS',
    tractorPlate: 'B 560 STS',
    tractorModel: 'Scania S500 Next Gen Super (2025)',
    trailerModel: 'Schmitz S.KO Cool Smart Executive (2025)',
    euroNorm: 'Euro 6e',
    co2MautClass: 'CO2 Clasa 4 · DE/AT Maut',
    odometerKm: 88400,
    nextServiceKm: 120000,
    avgConsumptionL100: 26.1,
    adBlueLevelPct: 88,
    itpExpiry: '15.07.2027',
    rcaCmrExpiry: '15.07.2027 (HD Insurance 1100977102 · CMR LUTZ W17 3531 12)',
    atpFrigoCertExpiry: '25.04.2030 (FRC Bi-Temp -20°C · CASCO Groupama)',
    tachoCalibrationExpiry: '20.11.2027 (Smart Tacho G2V2)',
  },
  'BH 31 STS': {
    trailerId: 'BH 31 STS',
    tractorPlate: 'B 871 STS',
    tractorModel: 'Scania R500 Super (2026)',
    trailerModel: 'Schmitz S.KO Cool Bi-Temp · Thermo King SLXi Spectrum',
    euroNorm: 'Euro 6e',
    co2MautClass: 'CO2 Clasa 4 · DE/AT Maut',
    odometerKm: 44300,
    nextServiceKm: 90000,
    avgConsumptionL100: 25.9,
    adBlueLevelPct: 92,
    itpExpiry: '16.06.2027',
    rcaCmrExpiry: '16.06.2027 (GRAWE 96636629 · CMR LUTZ W17 3531 12)',
    atpFrigoCertExpiry: '03.06.2031 (FRC Bi-Temp -20°C · CASCO Omniasig)',
    tachoCalibrationExpiry: '04.10.2028 (Smart Tacho G2V2)',
  },
};

export interface DriverDocumentRecord {
  id: string;
  name: string;
  phone: string;
  assignedAssembly: string;
  licenseCategories: string;
  licenseExpiry: string;
  cpiCpcCertExpiry: string;
  tachoCardExpiry: string;
  medicalPsychExpiry: string;
  availabilityStatus: 'În cursă activă' | 'Pauză 45m / Odihnă' | 'Disponibil Bază Oradea';
  remainingDailyHours: number;
  remainingWeeklyHours: number;
}

export const DRIVERS_DOCS_STORAGE_KEY = 'bluetrans_tms_drivers_docs_v3';

export function buildDefaultDriverRecords(trailers: readonly TrailerUnit[]): DriverDocumentRecord[] {
  return trailers.map((t, idx) => {
    const trPlate = t.tractorId.split(' (')[0];
    const pair = trPlate !== t.id ? `${trPlate} + ${t.id}` : t.id;
    return {
      id: `drv-${t.id}`,
      name: t.driver2 ? `${t.driver1.name} + ${t.driver2.name}` : t.driver1.name,
      phone: t.driver1.phone,
      assignedAssembly: pair,
      licenseCategories: t.id.includes('EXP') ? 'Cat. B, C, C+E' : 'Cat. B, C, C+E (TIR)',
      licenseExpiry: `1${(idx % 8) + 1}.05.2029`,
      cpiCpcCertExpiry: `2${(idx % 7) + 1}.11.2028 (CPI/CPC Marfă)`,
      tachoCardExpiry: `1${(idx % 6) + 2}.08.2028 (Card G2V2)`,
      medicalPsychExpiry: `0${(idx % 8) + 1}.04.2027 (Apt Medical/Psiho)`,
      availabilityStatus:
        t.driver1.tachoStatus === 'Pauză / Odihnă'
          ? 'Pauză 45m / Odihnă'
          : 'În cursă activă',
      remainingDailyHours: t.driver1.remainingDailyDriveHours,
      remainingWeeklyHours: t.driver1.remainingWeeklyDriveHours,
    };
  });
}

export interface InvoiceRecord {
  invoiceNo: string;
  client: string;
  tripRef: string;
  trailerId: string;
  route: string;
  revenueEur: number;
  directCostsEur: number;
  groupageBonusEur: number;
  netProfitEur: number;
  marginPct: number;
  status: 'Achitată' | 'Emisă (Scadentă 30 zile)' | 'Gata de facturare (CMR Semnat)' | 'Emisă';
  smartBillStatus?: 'issued_live' | 'dry_run_preview';
  smartBillSeries?: string;
  smartBillNumber?: string;
}

export const INITIAL_INVOICES: InvoiceRecord[] = [
  {
    invoiceNo: 'BTS-2026-4418',
    client: 'Unilever + Agrana Fruit (Grupaj Bi-Temp)',
    tripRef: 'TR-4821',
    trailerId: 'BH 67 STS',
    route: 'Oradea → Viena → Köln → Rotterdam',
    revenueEur: 3680,
    directCostsEur: 2290,
    groupageBonusEur: 370,
    netProfitEur: 1390,
    marginPct: 37.8,
    status: 'Emisă (Scadentă 30 zile)',
  },
  {
    invoiceNo: 'BTS-2026-4419',
    client: 'Royal FloraHolland + Nordic Seafood',
    tripRef: 'TR-4819',
    trailerId: 'BH 75 STS',
    route: 'Rotterdam → Hamburg → Malmö → Stockholm',
    revenueEur: 3570,
    directCostsEur: 2180,
    groupageBonusEur: 875,
    netProfitEur: 1390,
    marginPct: 38.9,
    status: 'Gata de facturare (CMR Semnat)',
  },
  {
    invoiceNo: 'BTS-2026-4420',
    client: 'Transilvania Lactate + Bayernland',
    tripRef: 'TR-4818',
    trailerId: 'BH 74 STS',
    route: 'Oradea → Suben → München → Stuttgart',
    revenueEur: 2870,
    directCostsEur: 1840,
    groupageBonusEur: 370,
    netProfitEur: 1030,
    marginPct: 35.9,
    status: 'Gata de facturare (CMR Semnat)',
  },
  {
    invoiceNo: 'BTS-2026-4415',
    client: 'Nature’s Pride Holland BV',
    tripRef: 'TR-4817',
    trailerId: 'BH 91 STS',
    route: 'Rotterdam → Venlo → Kolding → Göteborg',
    revenueEur: 3290,
    directCostsEur: 2110,
    groupageBonusEur: 650,
    netProfitEur: 1180,
    marginPct: 35.8,
    status: 'Achitată',
  },
];

export const INITIAL_UIT_CODES: Record<string, string> = {
  'BTS-2026-4418': 'UIT-261109-4821A',
  'BTS-2026-4420': 'UIT-261110-4818B',
};

function formatClientWebsiteLink(raw?: string): { href: string; label: string } | null {
  const trimmed = String(raw || '').trim();
  if (!trimmed) return null;
  if (/^(?:javascript|data|vbscript):/i.test(trimmed)) return null;
  const withProto = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  try {
    const u = new URL(withProto);
    if (!['http:', 'https:'].includes(u.protocol) || !u.hostname.includes('.')) return null;
    const cleanPath = u.pathname === '/' ? '' : u.pathname.replace(/\/$/, '');
    return {
      href: u.href,
      label: `${u.hostname}${cleanPath}`,
    };
  } catch {
    return null;
  }
}

function resolveClientVatStatus(cli: SavedClientRecord): {
  status: 'da' | 'nu' | 'unknown';
  label: string;
  title: string;
} {
  const v = cli.verificationSummary;
  if (v) {
    if (v.vatActive === true || v.viesValid === true) {
      return {
        status: 'da',
        label: 'TVA: Da',
        title: 'Plătitor de TVA confirmat oficial (ANAF / EU VIES)',
      };
    }
    if (
      v.vatActive === false ||
      ((cli.countryCode || 'RO').toUpperCase() !== 'RO' && v.viesValid === false)
    ) {
      return {
        status: 'nu',
        label: 'TVA: Nu',
        title: 'Neplătitor de TVA / cod VIES nevalidat',
      };
    }
    if (v.statusLabel) {
      if (/Nepl[aă]titor TVA|VIES INVALID/i.test(v.statusLabel)) {
        return {
          status: 'nu',
          label: 'TVA: Nu',
          title: v.statusLabel,
        };
      }
      if (/Pl[aă]titor TVA|VIES.*Valid/i.test(v.statusLabel)) {
        return {
          status: 'da',
          label: 'TVA: Da',
          title: v.statusLabel,
        };
      }
    }
  }
  return {
    status: 'unknown',
    label: 'TVA: Neverif.',
    title: 'Neverificat TVA încă — apasă Reactualizează pe rând pentru confirmare ANAF / VIES',
  };
}

function resolveClientRiskPresentation(cli: SavedClientRecord): {
  grade: string;
  score: number;
  riskText: string;
  compactLimitText: string;
  limitText: string;
  signalText: string;
  tone: 'emerald' | 'amber' | 'rose';
  tooltip: string;
} | null {
  const s = cli.verificationSummary;
  if (!s) return null;

  const isRo = (cli.countryCode || 'RO').toUpperCase() === 'RO';
  const tone: 'emerald' | 'amber' | 'rose' =
    s.riskLevel === 'CRITIC' || s.riskLevel === 'RIDICAT'
      ? 'rose'
      : s.riskLevel === 'MODERAT'
        ? 'amber'
        : 'emerald';

  const riskText =
    s.riskLevel === 'CRITIC'
      ? 'Critic'
      : s.riskLevel === 'RIDICAT'
        ? 'Ridicat'
        : s.riskLevel === 'MODERAT'
          ? 'Moderat'
          : 'Scăzut';

  const limitNum = Number(s.recommendedLimitEur ?? 0);
  const isBlocked = Boolean(s.inactiveFiscal || s.justInsolvencyCount > 0 || s.riskLevel === 'CRITIC' || limitNum <= 0);
  const compactLimitText = isBlocked
    ? 'Blocaj'
    : s.riskLevel === 'RIDICAT'
      ? 'Avans'
      : `${limitNum.toLocaleString('ro-RO')} €`;
  const limitText = isBlocked
    ? 'Fără plafon (Blocaj)'
    : s.riskLevel === 'RIDICAT'
      ? `Plată în avans (${limitNum.toLocaleString('ro-RO')} €)`
      : `Plafon ${limitNum.toLocaleString('ro-RO')} €`;

  let signalText = '';
  if (s.inactiveFiscal) {
    signalText = 'Inactiv fiscal ANAF';
  } else if (s.justInsolvencyCount > 0) {
    signalText = `${s.justInsolvencyCount} dosar(e) insolvență`;
  } else if (s.justDebitorOrParatCount > 0) {
    signalText = `${s.justDebitorOrParatCount} litigii debitor (${s.justCasesTotal} total)`;
  } else if (isRo) {
    signalText =
      s.justCasesTotal > 0 ? `${s.justCasesTotal} dosare (doar creditor)` : 'Fără litigii just.ro';
  } else if (s.viesValid === true) {
    signalText = 'EU VIES activ';
  } else if (s.viesValid === false) {
    signalText = 'EU VIES inactiv';
  } else {
    signalText = `Registru oficial ${cli.countryCode || 'UE'}`;
  }

  return {
    grade: s.ratingGrade,
    score: s.riskScore,
    riskText,
    compactLimitText,
    limitText,
    signalText,
    tone,
    tooltip: `${s.ratingGrade} (${s.riskScore}/100) · Risc ${riskText.toLowerCase()} · ${limitText} · ${signalText} — Click pentru analiză`,
  };
}

function extractClientEnrichmentFromReport(rep: ClientVerificationReport) {
  const resolvedName =
    rep.anafGeneral?.denumire ||
    rep.vies?.name ||
    rep.euRegistry?.legalName ||
    rep.gleif?.legalName ||
    '';
  const rawResolvedAddress =
    rep.anafGeneral?.adresaCompleta ||
    rep.anafGeneral?.sediuSocialAdresa ||
    rep.euRegistry?.address ||
    rep.vies?.address ||
    rep.gleif?.fullAddress ||
    '';
  const resolvedAddress = rawResolvedAddress
    .replace(/\s*\n+\s*/g, ', ')
    .replace(/\s+/g, ' ')
    .trim();
  const resolvedReg =
    rep.anafGeneral?.nrRegCom ||
    rep.euRegistry?.regNumber ||
    rep.summary?.regCom ||
    rep.gleif?.registeredAs ||
    '';
  const resolvedCaen =
    rep.anafGeneral?.codCaen ||
    rep.euRegistry?.caenCode ||
    rep.summary?.caenCode ||
    '';
  const resolvedCaenDesc = rep.euRegistry?.caenDesc || rep.summary?.caenDesc || '';
  const resolvedAdminsArr = (rep.administrators || [])
    .map((a) => a.name)
    .filter(Boolean);
  const resolvedAdminsStr = resolvedAdminsArr.join(', ');
  const resolvedPhone = String(
    rep.contactInfo?.phone || rep.anafGeneral?.telefon || rep.euRegistry?.phone || ''
  ).trim();
  const resolvedEmail = String(
    rep.contactInfo?.email || rep.euRegistry?.email || ''
  ).trim();
  const resolvedWebsite = String(
    rep.contactInfo?.website || rep.euRegistry?.website || ''
  ).trim();
  return {
    resolvedName,
    resolvedAddress,
    resolvedReg,
    resolvedCaen,
    resolvedCaenDesc,
    resolvedAdminsArr,
    resolvedAdminsStr,
    resolvedPhone,
    resolvedEmail,
    resolvedWebsite,
  };
}

function mergeVerificationReportIntoClient(
  client: SavedClientRecord,
  rep: ClientVerificationReport
): SavedClientRecord {
  const {
    resolvedName,
    resolvedAddress,
    resolvedReg,
    resolvedCaen,
    resolvedCaenDesc,
    resolvedAdminsArr,
    resolvedAdminsStr,
    resolvedPhone,
    resolvedEmail,
    resolvedWebsite,
  } = extractClientEnrichmentFromReport(rep);
  const nextAdmins =
    resolvedAdminsArr.length > 0 ? resolvedAdminsArr : client.administrators;
  const existingContact = (client.contactPerson || client.administrator || '').trim();
  const unifiedContact = existingContact || resolvedAdminsStr;
  return {
    ...client,
    name: client.name?.trim() ? client.name : resolvedName || client.name,
    regCom: resolvedReg || client.regCom || '',
    caenCode: resolvedCaen || client.caenCode || '',
    cargoCategory:
      (!client.cargoCategory?.trim() || client.cargoCategory.startsWith('CAEN ')) &&
      resolvedCaen
        ? `CAEN ${resolvedCaen}${resolvedCaenDesc ? ` · ${resolvedCaenDesc}` : ''}`
        : client.cargoCategory,
    address: resolvedAddress || client.address || '',
    phone: client.phone?.trim() ? client.phone : resolvedPhone,
    email: client.email?.trim() ? client.email : resolvedEmail,
    website: client.website?.trim() ? client.website : resolvedWebsite,
    administrators: nextAdmins,
    contactPerson: unifiedContact,
    administrator: unifiedContact,
    paymentTermDays: client.paymentTermDays ?? rep.summary?.recommendedPaymentDays,
    verificationSummary: rep.summary || client.verificationSummary,
  };
}

export const TmsOperationsView: React.FC<TmsOperationsViewProps> = ({
  trailers,
  subTab,
  fleetJumpFilter,
  userRole = 'ADMIN',
  authToken = '',
  activeTenant,
  tenants = [],
  integrationStatus,
  legalProfile,
  podFiles = [],
  driverExpenses = [],
  outbox = [],
  fleetItems: controlledFleetItems,
  onFleetItemsChange,
  fleetTechMap: controlledFleetTechMap,
  onFleetTechMapChange,
  fleetVinsMap: controlledFleetVinsMap,
  onFleetVinsMapChange,
  driversList: controlledDriversList,
  onDriversListChange,
  clientsList: controlledClientsList,
  onClientsListChange,
  invoices: controlledInvoices,
  onInvoicesChange,
  uitCodes: controlledUitCodes,
  onUitCodesChange,
  onSwitchTenant,
  onTenantsUpdated,
  onIntegrationUpdated,
  onSyncCargoTrack,
  onScanExchanges,
  onUpdateDriverExpenseStatus,
  onDeleteDriverExpense,
  productionMode = false,
  onWorkspaceReplaced,
}) => {
  const [fleetSubSection, setFleetSubSection] = useState<'fleet' | 'integrations'>(() => {
    if (fleetJumpFilter) return 'fleet';
    try {
      const saved = localStorage.getItem('bluetrans_tms_section_v1');
      if (saved === 'integrations' && userRole === 'ADMIN') {
        return 'integrations';
      }
    } catch {
      // ignore
    }
    return 'fleet';
  });

  const [localUitCodes, setLocalUitCodes] = useState<Record<string, string>>(INITIAL_UIT_CODES);
  const uitCodes = controlledUitCodes ?? localUitCodes;
  const commitUitCodes = (next: Record<string, string>) => {
    if (!controlledUitCodes) setLocalUitCodes(next);
    onUitCodesChange?.(next);
  };
  const [apiCfgForm, setApiCfgForm] = useState({
    cargoTrackUrl: '',
    cargoTrackToken: '',
    cargoTrackTempTrailer: '',
    tachoUrl: '',
    tachoToken: '',
    timoComApiKey: '',
    cargo123ApiKey: '',
    smartBillEmail: '',
    smartBillToken: '',
    smartBillSeries: '',
    resendApiKey: '',
    senderEmail: '',
    whatsappToken: '',
    whatsappPhoneId: '',
    anafCompanyCif: '',
    anafCompanyName: '',
    anafRegCom: '',
    anafCompanyAddress: '',
    anafCompanyIban: '',
    firmeApiKey: '',
    openApiRoKey: '',
    googleMapsApiKey: '',
    termeneUser: '',
    termenePass: '',
    termeneSchemaKey: '',
    infoCuiKey: '',
  });
  const [isSavingCfg, setIsSavingCfg] = useState(false);
  const [apiCfgBanner, setApiCfgBanner] = useState<{ ok: boolean; text: string } | null>(null);

  // La refresh pe Flotă păstrăm sub-secțiunea (Flotă / Integrări API)
  useEffect(() => {
    if (subTab !== 'fleet') return;
    try {
      localStorage.setItem('bluetrans_tms_section_v1', fleetSubSection);
    } catch {
      // ignore
    }
  }, [fleetSubSection, subTab]);

  useEffect(() => {
    if (fleetJumpFilter) {
      setFleetSubSection('fleet');
    }
  }, [fleetJumpFilter?.nonce]);

  const section: 'fleet' | 'tacho' | 'clients' | 'invoicing' | 'integrations' =
    subTab === 'clients'
      ? 'clients'
      : subTab === 'tacho'
        ? 'tacho'
        : subTab === 'invoicing'
          ? 'invoicing'
          : userRole === 'ADMIN'
            ? fleetSubSection
            : 'fleet';

  // 1. Fleet Technical Specs State (persisted on server + localStorage mirror)
  const [localFleetTechMap, setLocalFleetTechMap] = useState<
    Record<string, ExtendedFleetTechRecord>
  >(() => {
    try {
      const saved = localStorage.getItem(FLEET_TECH_STORAGE_KEY);
      if (saved) return { ...DEFAULT_FLEET_TECH, ...JSON.parse(saved) };
    } catch {
      // ignore
    }
    return DEFAULT_FLEET_TECH;
  });
  const fleetTechMap = controlledFleetTechMap ?? localFleetTechMap;
  const commitFleetTech = (
    next: Record<string, ExtendedFleetTechRecord>,
    auditReason?: string
  ) => {
    if (!controlledFleetTechMap) setLocalFleetTechMap(next);
    try {
      localStorage.setItem(FLEET_TECH_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // ignore
    }
    onFleetTechMapChange?.(next, auditReason);
  };

  // 1b. Fleet VIN & OEM Color State (persisted on server + localStorage mirror)
  const [localFleetVinsMap, setLocalFleetVinsMap] = useState<
    Record<string, FleetVinPair>
  >(() => {
    try {
      const saved = localStorage.getItem('bluetrans_tms_fleet_vins_v3');
      if (saved) return { ...FLEET_VIN_DATABASE, ...JSON.parse(saved) };
    } catch {
      // ignore
    }
    return FLEET_VIN_DATABASE;
  });
  const fleetVinsMap = controlledFleetVinsMap ?? localFleetVinsMap;
  const commitFleetVins = (next: Record<string, FleetVinPair>) => {
    if (!controlledFleetVinsMap) setLocalFleetVinsMap(next);
    try {
      localStorage.setItem('bluetrans_tms_fleet_vins_v3', JSON.stringify(next));
    } catch {
      // ignore
    }
    onFleetVinsMapChange?.(next);
  };

  const [selectedDossier, setSelectedDossier] = useState<{
    trailerId: string;
    initialTab: 'tractor' | 'trailer' | 'coupled' | 'edit';
    customItem?: MasinileMeleItem | null;
  } | null>(null);

  const [editingTechRecord, setEditingTechRecord] =
    useState<ExtendedFleetTechRecord | null>(null);

  // 2. Drivers & Documents State (persisted on server + localStorage mirror)
  const [localDriversList, setLocalDriversList] = useState<DriverDocumentRecord[]>(() => {
    try {
      const saved = localStorage.getItem(DRIVERS_DOCS_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch {
      // ignore
    }
    return buildDefaultDriverRecords(trailers);
  });
  const driversList = controlledDriversList ?? localDriversList;
  const commitDrivers = (next: DriverDocumentRecord[], auditReason?: string) => {
    if (!controlledDriversList) setLocalDriversList(next);
    try {
      localStorage.setItem(DRIVERS_DOCS_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // ignore
    }
    onDriversListChange?.(next, auditReason);
  };

  const [editingDriver, setEditingDriver] =
    useState<DriverDocumentRecord | null>(null);
  const [viewingDriver, setViewingDriver] =
    useState<DriverDocumentRecord | null>(null);
  const [driverSearch, setDriverSearch] = useState('');
  const [driverStatusFilter, setDriverStatusFilter] = useState<string>('ALL');
  const [driversViewMode, setDriversViewMode] = usePersistedViewMode(
    'bluetrans_drivers_view_v1',
    'list'
  );
  const [driversPageSize, setDriversPageSize] = usePersistedPageSize(
    'bluetrans_drivers_pagesize_v1',
    10
  );
  const [driversPage, setDriversPage] = useState(1);
  const [driverSort, setDriverSort] = useState<
    SortState<'name' | 'assembly' | 'license' | 'tacho' | 'status'> | null
  >(null);

  useEffect(() => {
    setDriversPage(1);
  }, [driverSearch, driverStatusFilter, driversPageSize, driverSort]);

  // 3. Clients & Contracts CRUD State (shared with ClientDropdownSelect & server)
  const [localClientsList, setLocalClientsList] = useState<SavedClientRecord[]>(() =>
    loadSavedClients()
  );
  const clientsList = controlledClientsList ?? localClientsList;
  const clientsListRef = useRef<SavedClientRecord[]>(clientsList);
  clientsListRef.current = clientsList;
  const commitClients = (next: SavedClientRecord[], auditReason?: string) => {
    if (!controlledClientsList) setLocalClientsList(next);
    saveAllClientsToDb(next, { silent: Boolean(onClientsListChange) });
    onClientsListChange?.(next, auditReason);
  };
  const [refreshingClientIds, setRefreshingClientIds] = useState<Record<string, boolean>>({});
  const [refreshingClientLabel, setRefreshingClientLabel] = useState<string | null>(null);
  const [clientSearch, setClientSearch] = useState('');
  const [clientsCountryFilter, setClientsCountryFilter] = useState<string>('ALL');
  const [countryFilterOpen, setCountryFilterOpen] = useState(false);
  const countryFilterRef = useRef<HTMLDivElement | null>(null);
  const [clientsViewMode, setClientsViewMode] = usePersistedViewMode(
    'bluetrans_clients_view_v1',
    'list'
  );
  const [clientsPageSize, setClientsPageSize] = usePersistedPageSize(
    'bluetrans_clients_pagesize_v1',
    10
  );
  const [clientsPage, setClientsPage] = useState(1);
  const [clientSort, setClientSort] = useState<
    SortState<'name' | 'vat' | 'contact' | 'email' | 'rate' | 'rating'> | null
  >(null);
  const [viewingClient, setViewingClient] =
    useState<SavedClientRecord | null>(null);
  const [editingClient, setEditingClient] =
    useState<SavedClientRecord | null>(null);
  const [isAutoFillingCui, setIsAutoFillingCui] = useState(false);
  const [cuiAutoFillStatus, setCuiAutoFillStatus] = useState<string | null>(null);
  const lastAutoLookedVatRef = useRef<string>('');
  const lastAutoFilledAdminRef = useRef<string>('');
  const lastAutoFilledPhoneRef = useRef<string>('');
  const lastAutoFilledEmailRef = useRef<string>('');
  const lastAutoFilledWebsiteRef = useRef<string>('');
  const cuiLookupSeqRef = useRef<number>(0);
  const editingClientOpenRef = useRef<boolean>(false);

  const runClientFormCuiLookup = useCallback(
    async ({
      clientId,
      name,
      vatCode,
      countryCode,
      isManual,
    }: {
      clientId?: string;
      name: string;
      vatCode: string;
      countryCode: string;
      isManual: boolean;
    }) => {
      if (!authToken) return;
      const cleanVatKey = vatCode.toUpperCase().replace(/[^A-Z0-9]/g, '');
      const cleanCc = (countryCode || 'RO').toUpperCase();
      if (cleanVatKey) {
        lastAutoLookedVatRef.current = `${cleanCc}:${cleanVatKey}`;
      }
      const seq = ++cuiLookupSeqRef.current;
      setIsAutoFillingCui(true);
      setCuiAutoFillStatus(null);
      try {
        const res = await apiVerifyClient(
          authToken,
          activeTenant?.id || 'blue-trans',
          {
            clientId,
            name: name.trim(),
            vatCode: vatCode.trim(),
            countryCode: cleanCc,
            forceRefresh: true,
            skipJustRo: true,
            anafOnly: !isManual,
          }
        );
        if (cuiLookupSeqRef.current !== seq) return;
        if (res.ok && res.report) {
          const rep = res.report;
          const resolvedCc = (rep.countryCode || cleanCc || 'RO').toUpperCase();
          const resolvedCleanVat = (rep.vatCode || cleanVatKey)
            .toUpperCase()
            .replace(/[^A-Z0-9]/g, '');
          if (resolvedCleanVat) {
            lastAutoLookedVatRef.current = `${resolvedCc}:${resolvedCleanVat}`;
          }
          const {
            resolvedName,
            resolvedAddress,
            resolvedReg,
            resolvedCaen,
            resolvedCaenDesc,
            resolvedAdminsArr,
            resolvedAdminsStr,
            resolvedPhone,
            resolvedEmail,
            resolvedWebsite,
          } = extractClientEnrichmentFromReport(rep);
          const shouldNormalizeVat =
            Boolean(resolvedName || rep.vies?.valid || rep.euRegistry) && Boolean(rep.vatCode);
          const prevAutoAdmin = lastAutoFilledAdminRef.current;
          const prevAutoPhone = lastAutoFilledPhoneRef.current;
          const prevAutoEmail = lastAutoFilledEmailRef.current;
          const prevAutoWebsite = lastAutoFilledWebsiteRef.current;
          lastAutoFilledAdminRef.current = resolvedAdminsStr;
          lastAutoFilledPhoneRef.current = resolvedPhone;
          lastAutoFilledEmailRef.current = resolvedEmail;
          lastAutoFilledWebsiteRef.current = resolvedWebsite;
          setEditingClient((prev) =>
            prev
              ? {
                ...prev,
                name: resolvedName || prev.name,
                countryCode: resolvedCc,
                vatCode: shouldNormalizeVat ? rep.vatCode : prev.vatCode,
                regCom: resolvedReg || prev.regCom || '',
                caenCode: resolvedCaen || prev.caenCode || '',
                cargoCategory:
                  (!prev.cargoCategory.trim() || prev.cargoCategory.startsWith('CAEN ')) &&
                  resolvedCaen
                    ? `CAEN ${resolvedCaen}${resolvedCaenDesc ? ` · ${resolvedCaenDesc}` : ''}`
                    : prev.cargoCategory,
                address: resolvedAddress || prev.address || '',
                phone:
                  !prev.phone?.trim() || prev.phone === prevAutoPhone
                    ? resolvedPhone
                    : prev.phone,
                email:
                  !prev.email?.trim() || prev.email === prevAutoEmail
                    ? resolvedEmail
                    : prev.email,
                website:
                  !prev.website?.trim() || prev.website === prevAutoWebsite
                    ? resolvedWebsite
                    : prev.website,
                contactPerson:
                  (!prev.contactPerson && !prev.administrator) ||
                  prev.contactPerson === prevAutoAdmin ||
                  prev.administrator === prevAutoAdmin
                    ? resolvedAdminsStr
                    : prev.contactPerson || prev.administrator || '',
                administrator:
                  (!prev.contactPerson && !prev.administrator) ||
                  prev.contactPerson === prevAutoAdmin ||
                  prev.administrator === prevAutoAdmin
                    ? resolvedAdminsStr
                    : prev.administrator || prev.contactPerson || '',
                administrators:
                  resolvedAdminsArr.length > 0 ||
                  (!prev.contactPerson && !prev.administrator) ||
                  prev.contactPerson === prevAutoAdmin ||
                  prev.administrator === prevAutoAdmin
                    ? resolvedAdminsArr
                    : prev.administrators,
                paymentTermDays:
                  prev.paymentTermDays ??
                  rep.summary.recommendedPaymentDays,
                verificationSummary: prev.verificationSummary
                  ? {
                      ...prev.verificationSummary,
                      ...rep.summary,
                      justCasesTotal:
                        rep.summary.justCasesTotal ||
                        prev.verificationSummary.justCasesTotal ||
                        0,
                    }
                  : rep.summary,
              }
              : null
          );
          if (resolvedName) {
            const roParts = [
              rep.anafGeneral?.found ? 'ANAF' : '',
              rep.administrators?.length ? 'ONRC data.gov.ro' : '',
            ].filter(Boolean);
            setCuiAutoFillStatus(
              resolvedCc !== 'RO' && rep.euRegistry
                ? `Preluat oficial (${rep.euRegistry.sourceLabel})`
                : roParts.length > 0
                  ? `Preluat automat (${roParts.join(' + ')})`
                  : 'Preluat automat'
            );
          } else if (isManual) {
            if (rep.countryCode !== 'RO' && rep.vies?.valid) {
              setFeedback(
                `Cod VAT ${rep.vatCode} validat în EU VIES (statul ${rep.countryCode} nu publică automat denumirea prin VIES — introdu numele firmei pentru detalii GLEIF).`
              );
            } else {
              setFeedback(
                rep.countryCode !== 'RO'
                  ? `Codul VAT ${vatCode.trim()} nu a returnat date în EU VIES / registrele naționale.`
                  : `CUI-ul ${vatCode.trim() || name.trim()} nu a fost găsit în Registrul ANAF.`
              );
            }
          }
        } else if (isManual) {
          setFeedback(res.error || 'Nu am putut interoga CUI-ul.');
        }
      } finally {
        if (cuiLookupSeqRef.current === seq) {
          setIsAutoFillingCui(false);
        }
      }
    },
    [authToken, activeTenant?.id]
  );

  // Track modal open edge so Edit existing client skips auto-lookup until vatCode changes
  useEffect(() => {
    const isOpen = Boolean(editingClient);
    if (isOpen && !editingClientOpenRef.current) {
      editingClientOpenRef.current = true;
      lastAutoFilledAdminRef.current = '';
      lastAutoFilledPhoneRef.current = '';
      lastAutoFilledEmailRef.current = '';
      lastAutoFilledWebsiteRef.current = '';
      setCuiAutoFillStatus(null);
      const initialCc = (editingClient?.countryCode || 'RO').toUpperCase();
      const initialCleanVat = (editingClient?.vatCode || '')
        .toUpperCase()
        .replace(/[^A-Z0-9]/g, '');
      lastAutoLookedVatRef.current = editingClient?.name?.trim()
        ? `${initialCc}:${initialCleanVat}`
        : '';
    } else if (!isOpen && editingClientOpenRef.current) {
      editingClientOpenRef.current = false;
      lastAutoLookedVatRef.current = '';
      lastAutoFilledAdminRef.current = '';
      lastAutoFilledPhoneRef.current = '';
      lastAutoFilledEmailRef.current = '';
      lastAutoFilledWebsiteRef.current = '';
      cuiLookupSeqRef.current += 1;
      setCuiAutoFillStatus(null);
    }
  }, [Boolean(editingClient)]);

  // Auto-lookup debounced when user enters a complete CUI / EU VAT (respecting selected country + dots/spaces)
  useEffect(() => {
    if (!editingClient || !authToken) return;
    const rawVat = editingClient.vatCode.trim();
    const cleanVat = rawVat.toUpperCase().replace(/[^A-Z0-9]/g, '');
    const selectedCc = (editingClient.countryCode || 'RO').toUpperCase();
    const lookupKey = `${selectedCc}:${cleanVat}`;
    if (!cleanVat || lookupKey === lastAutoLookedVatRef.current) return;

    const looksCompleteRoCui = selectedCc === 'RO' && /^(?:RO)?\d{6,10}$/.test(cleanVat);
    const looksCompleteEuVatWithCountry =
      selectedCc !== 'RO' && /^(?:[A-Z]{2})?[A-Z0-9]{7,13}$/.test(cleanVat);
    const looksExplicitForeignPrefix =
      /^(?:AT[U]?\d{8}|NL\d{9}B\d{2}|DE\d{9}|HU\d{8}|SE\d{12}|[A-Z]{2}[A-Z0-9]{7,13})$/.test(
        cleanVat
      );
    if (!looksCompleteRoCui && !looksCompleteEuVatWithCountry && !looksExplicitForeignPrefix) return;

    const timer = window.setTimeout(() => {
      void runClientFormCuiLookup({
        clientId: editingClient.id,
        name: editingClient.name,
        vatCode: rawVat,
        countryCode: selectedCc,
        isManual: false,
      });
    }, 550);

    return () => window.clearTimeout(timer);
  }, [editingClient?.vatCode, editingClient?.countryCode, editingClient?.id, authToken, runClientFormCuiLookup]);
  const [verifyingClientState, setVerifyingClientState] = useState<{
    client: SavedClientRecord | null;
    initialName?: string;
    initialVatCode?: string;
    initialCountryCode?: string;
    autoVerifyOnOpen?: boolean;
  } | null>(null);

  const applyClientVerificationResult = (
    targetClientId: string,
    rep: ClientVerificationReport,
    updatedWorkspace?: TmsWorkspacePayload,
    auditReason?: string
  ) => {
    const matchedInWorkspace = Boolean(
      updatedWorkspace?.clients?.some(
        (c) => (c as { id?: string })?.id === targetClientId
      )
    );

    if (matchedInWorkspace && updatedWorkspace) {
      const enrichedWsClients = (
        updatedWorkspace.clients as unknown as SavedClientRecord[]
      ).map((c) => (c.id === targetClientId ? mergeVerificationReportIntoClient(c, rep) : c));
      saveAllClientsToDb(enrichedWsClients, { silent: true });
      onWorkspaceReplaced?.({
        ...updatedWorkspace,
        clients: enrichedWsClients as unknown as Record<string, unknown>[],
      });
    } else {
      const updatedList = clientsListRef.current.map((c) =>
        c.id === targetClientId ? mergeVerificationReportIntoClient(c, rep) : c
      );
      commitClients(updatedList, auditReason);
    }

    setViewingClient((prev) =>
      prev && prev.id === targetClientId ? mergeVerificationReportIntoClient(prev, rep) : prev
    );
  };

  const handleRefreshClientRow = async (cli: SavedClientRecord) => {
    if (!authToken) {
      setFeedback('Autentifică-te pentru a reactualiza datele oficiale ale clientului.');
      return;
    }
    if (!cli.vatCode?.trim() && !cli.name?.trim()) {
      setFeedback('Completează numele sau codul CUI/VAT pentru a putea reactualiza clientul.');
      return;
    }
    if (refreshingClientIds[cli.id]) return;

    setRefreshingClientIds((prev) => ({ ...prev, [cli.id]: true }));
    setRefreshingClientLabel(cli.name || cli.vatCode || 'client');
    try {
      const res = await apiVerifyClient(
        authToken,
        activeTenant?.id || 'blue-trans',
        {
          clientId: cli.id,
          name: cli.name,
          vatCode: cli.vatCode,
          countryCode: cli.countryCode,
          forceRefresh: true,
          skipJustRo: false,
          anafOnly: false,
        }
      );
      if (!res.ok || !res.report) {
        setFeedback(
          res.error || `Nu am putut reactualiza datele oficiale pentru "${cli.name}".`
        );
        return;
      }

      const rep = res.report;
      applyClientVerificationResult(
        cli.id,
        rep,
        res.workspace,
        `Reactualizat oficial client: ${cli.name}`
      );

      const {
        resolvedAdminsStr,
        resolvedPhone,
        resolvedEmail,
        resolvedWebsite,
        resolvedAddress,
        resolvedReg,
      } = extractClientEnrichmentFromReport(rep);
      const isRoClient = (rep.countryCode || cli.countryCode || 'RO').toUpperCase() === 'RO';
      const hasJustRo = Boolean(rep.justRo?.queried && !rep.justRo?.skippedForeign);
      const updatedParts = [
        resolvedAdminsStr ? 'Contact/Admin' : '',
        resolvedPhone ? 'Telefon' : '',
        resolvedEmail ? 'E-mail' : '',
        resolvedWebsite ? 'Website' : '',
        resolvedAddress ? 'Sediu' : '',
        resolvedReg ? 'Reg. Com.' : '',
        hasJustRo
          ? `Just.ro (${rep.summary.ratingGrade})`
          : rep.summary?.ratingGrade
            ? `${isRoClient ? 'ANAF' : `Registru ${rep.countryCode || 'UE'}`} (${rep.summary.ratingGrade})`
            : '',
      ].filter(Boolean);
      const googleHint =
        !resolvedPhone && !resolvedEmail && rep.contactInfo?.googlePlacesNeedsKey
          ? ' Adaugă Google Maps API Key în Flotă → Integrări API pentru telefon/website din Google Maps.'
          : '';
      setFeedback(
        updatedParts.length > 0
          ? `Date reactualizate pentru "${cli.name}": ${updatedParts.join(', ')}.${googleHint}`
          : `Verificare oficială finalizată pentru "${cli.name}" — fără date publice suplimentare.${googleHint}`
      );
    } catch (err) {
      setFeedback(
        err instanceof Error
          ? err.message
          : `Eroare la reactualizarea datelor pentru "${cli.name}".`
      );
    } finally {
      setRefreshingClientIds((prev) => {
        const next = { ...prev };
        delete next[cli.id];
        return next;
      });
      setRefreshingClientLabel(null);
    }
  };

  useEffect(() => {
    setClientsPage(1);
  }, [clientSearch, clientsCountryFilter, clientsPageSize, clientSort]);

  useEffect(() => {
    if (!countryFilterOpen) return;
    const onPointerDown = (e: MouseEvent) => {
      if (countryFilterRef.current && !countryFilterRef.current.contains(e.target as Node)) {
        setCountryFilterOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setCountryFilterOpen(false);
    };
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [countryFilterOpen]);

  // 4. Invoices & Printable CMR/Invoice Modal State
  const [localInvoices, setLocalInvoices] = useState<InvoiceRecord[]>(INITIAL_INVOICES);
  const invoices = controlledInvoices ?? localInvoices;
  const commitInvoices = (next: InvoiceRecord[], auditReason?: string) => {
    if (!controlledInvoices) setLocalInvoices(next);
    onInvoicesChange?.(next, auditReason);
  };
  const [importModalEntity, setImportModalEntity] = useState<'drivers' | 'clients' | null>(null);
  const [invoiceSearch, setInvoiceSearch] = useState('');
  const [invoiceStatusFilter, setInvoiceStatusFilter] = useState<string>('ALL');
  const [invoicesViewMode, setInvoicesViewMode] = usePersistedViewMode(
    'bluetrans_invoicing_view_v1',
    'list'
  );
  const [invoicesPageSize, setInvoicesPageSize] = usePersistedPageSize(
    'bluetrans_invoicing_pagesize_v1',
    10
  );
  const [invoicesPage, setInvoicesPage] = useState(1);
  const [invoiceSort, setInvoiceSort] = useState<
    SortState<'invoiceNo' | 'client' | 'route' | 'revenue' | 'groupage' | 'costs' | 'profit'> | null
  >(null);
  const [viewingInvoice, setViewingInvoice] =
    useState<InvoiceRecord | null>(null);
  const ecbRates = useEcbRates();
  const [printableDoc, setPrintableDoc] =
    useState<PrintableTripDocData | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);
  useEffect(() => {
    if (!feedback) return;
    const timer = window.setTimeout(() => setFeedback(null), 4500);
    return () => window.clearTimeout(timer);
  }, [feedback]);
  const [isIssuingSmartBill, setIsIssuingSmartBill] = useState(false);
  const [smartBillResult, setSmartBillResult] = useState<{
    invoiceNo: string;
    ok: boolean;
    mode?: 'issued_live' | 'dry_run_preview';
    message?: string;
    smartBillSeries?: string;
    smartBillNumber?: string;
    payloadPreview?: Record<string, unknown>;
    error?: string;
  } | null>(null);
  const [showProductionResetModal, setShowProductionResetModal] = useState(false);
  const [keepClientsOnReset, setKeepClientsOnReset] = useState(true);
  const [isResettingProduction, setIsResettingProduction] = useState(false);
  const [productionResetError, setProductionResetError] = useState<string | null>(null);
  const [dbHealth, setDbHealth] = useState<ServerHealthStatus | null>(null);
  const [isRestoringBackup, setIsRestoringBackup] = useState(false);
  const backupFileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (section !== 'integrations' || userRole !== 'ADMIN') return;
    let cancelled = false;
    void apiCheckServerHealth()
      .then((h) => {
        if (!cancelled && h && typeof h === 'object') setDbHealth(h);
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [section, userRole]);

  // Acțiuni în masă (Bulk Select + Bulk Edit + Bulk Delete) — Șoferi, Clienți, Facturare
  const [showBulkEditDrivers, setShowBulkEditDrivers] = useState(false);
  const [bulkDriverStatus, setBulkDriverStatus] = useState<
    'KEEP' | DriverDocumentRecord['availabilityStatus']
  >('KEEP');
  const [bulkDriverAssembly, setBulkDriverAssembly] = useState('');
  const [bulkDriverLicenseExpiry, setBulkDriverLicenseExpiry] = useState('');
  const [bulkDriverTachoExpiry, setBulkDriverTachoExpiry] = useState('');
  const [showBulkDeleteDrivers, setShowBulkDeleteDrivers] = useState(false);

  const [showBulkEditClients, setShowBulkEditClients] = useState(false);
  const [bulkClientCountry, setBulkClientCountry] = useState('');
  const [bulkClientPayTerm, setBulkClientPayTerm] = useState('');
  const [showBulkDeleteClients, setShowBulkDeleteClients] = useState(false);

  const [showBulkEditInvoices, setShowBulkEditInvoices] = useState(false);
  const [bulkInvoiceStatus, setBulkInvoiceStatus] = useState<
    'KEEP' | InvoiceRecord['status']
  >('KEEP');
  const [bulkInvoiceTrailerId, setBulkInvoiceTrailerId] = useState('');
  const [showBulkDeleteInvoices, setShowBulkDeleteInvoices] = useState(false);

  useEffect(() => {
    setInvoicesPage(1);
  }, [invoiceSearch, invoiceStatusFilter, invoicesPageSize, invoiceSort]);

  // Lock background scroll whenever any modal is open
  useEffect(() => {
    const anyModal = Boolean(
      selectedDossier ||
      editingTechRecord ||
      editingDriver ||
      viewingDriver ||
      viewingClient ||
      editingClient ||
      viewingInvoice ||
      printableDoc ||
      showBulkEditDrivers ||
      showBulkDeleteDrivers ||
      showBulkEditClients ||
      showBulkDeleteClients ||
      showBulkEditInvoices ||
      showBulkDeleteInvoices ||
      showProductionResetModal ||
      Boolean(verifyingClientState) ||
      Boolean(importModalEntity)
    );
    if (anyModal) {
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
  }, [
    selectedDossier,
    editingTechRecord,
    editingDriver,
    viewingDriver,
    viewingClient,
    editingClient,
    viewingInvoice,
    printableDoc,
    showBulkEditDrivers,
    showBulkDeleteDrivers,
    showBulkEditClients,
    showBulkDeleteClients,
    showBulkEditInvoices,
    showBulkDeleteInvoices,
    showProductionResetModal,
    importModalEntity,
  ]);

  // Unified Escape key handler for whichever top custom modal is open
  useEffect(() => {
    const anyModal = Boolean(
      selectedDossier ||
      editingTechRecord ||
      editingDriver ||
      viewingDriver ||
      viewingClient ||
      editingClient ||
      viewingInvoice ||
      printableDoc ||
      showBulkEditDrivers ||
      showBulkDeleteDrivers ||
      showBulkEditClients ||
      showBulkDeleteClients ||
      showBulkEditInvoices ||
      showBulkDeleteInvoices ||
      showProductionResetModal ||
      Boolean(verifyingClientState) ||
      Boolean(importModalEntity)
    );
    if (!anyModal) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (e.defaultPrevented || document.querySelector('dialog[open]')) return;
      if (
        verifyingClientState ||
        importModalEntity ||
        showBulkDeleteDrivers ||
        showBulkDeleteClients ||
        showBulkDeleteInvoices
      ) {
        return;
      }
      if (showProductionResetModal) {
        if (!isResettingProduction) setShowProductionResetModal(false);
        return;
      }
      if (showBulkEditDrivers) {
        setShowBulkEditDrivers(false);
        return;
      }
      if (showBulkEditClients) {
        setShowBulkEditClients(false);
        return;
      }
      if (showBulkEditInvoices) {
        setShowBulkEditInvoices(false);
        return;
      }
      if (printableDoc) {
        setPrintableDoc(null);
        return;
      }
      if (selectedDossier) {
        setSelectedDossier(null);
        return;
      }
      if (viewingInvoice) {
        setViewingInvoice(null);
        setSmartBillResult(null);
        return;
      }
      if (editingTechRecord) {
        setEditingTechRecord(null);
        return;
      }
      if (editingDriver) {
        setEditingDriver(null);
        return;
      }
      if (viewingDriver) {
        setViewingDriver(null);
        return;
      }
      if (editingClient) {
        setEditingClient(null);
        return;
      }
      if (viewingClient) {
        setViewingClient(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    selectedDossier,
    editingTechRecord,
    editingDriver,
    viewingDriver,
    viewingClient,
    editingClient,
    viewingInvoice,
    printableDoc,
    showBulkEditDrivers,
    showBulkDeleteDrivers,
    showBulkEditClients,
    showBulkDeleteClients,
    showBulkEditInvoices,
    showBulkDeleteInvoices,
    showProductionResetModal,
    isResettingProduction,
    verifyingClientState,
    importModalEntity,
  ]);

  const handleUpdateColorForFleet = (
    trailerId: string,
    target: 'tractor' | 'trailer',
    colorCode: string
  ) => {
    const currentPair =
      fleetVinsMap[trailerId] || FLEET_VIN_DATABASE['BH 67 STS'];
    const updatedPair: FleetVinPair =
      target === 'trailer'
        ? { ...currentPair, trailerColorCode: colorCode }
        : { ...currentPair, tractorColorCode: colorCode };
    const nextMap = { ...fleetVinsMap, [trailerId]: updatedPair };
    commitFleetVins(nextMap);
  };

  const handleSaveDossierTechAndVin = (
    updatedTech: ExtendedFleetTechRecord,
    updatedVinPair: FleetVinPair
  ) => {
    const nextTechMap = {
      ...fleetTechMap,
      [updatedTech.trailerId]: updatedTech,
    };
    const nextVinMap = {
      ...fleetVinsMap,
      [updatedTech.trailerId]: updatedVinPair,
    };
    commitFleetTech(
      nextTechMap,
      `Actualizat dosar tehnic & VIN pentru ${updatedTech.tractorPlate} + ${updatedTech.trailerId}`
    );
    commitFleetVins(nextVinMap);
    setFeedback(
      `Dosarul tehnic, VIN-ul (${updatedVinPair.tractorVin}) și culoarea pentru ${updatedTech.tractorPlate} + ${updatedTech.trailerId} au fost salvate!`
    );
    setSelectedDossier(null);
  };

  const renderEuroRoPlate = (plate: string) => <EuroRoPlate plate={plate} size="xs" />;

  const handleSaveTechRecord = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingTechRecord) return;
    const updated = {
      ...fleetTechMap,
      [editingTechRecord.trailerId]: editingTechRecord,
    };
    commitFleetTech(
      updated,
      `Actualizat fișa tehnică ${editingTechRecord.tractorPlate} + ${editingTechRecord.trailerId}`
    );
    setFeedback(
      `Fișa tehnică pentru ansamblul ${editingTechRecord.tractorPlate} + ${editingTechRecord.trailerId} (${editingTechRecord.euroNorm}, ${editingTechRecord.odometerKm.toLocaleString('ro-RO')} km) a fost salvată!`
    );
    setEditingTechRecord(null);
  };

  const handleSaveDriver = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingDriver) return;
    const exists = driversList.some((d) => d.id === editingDriver.id);
    const updated = exists
      ? driversList.map((d) => (d.id === editingDriver.id ? editingDriver : d))
      : [editingDriver, ...driversList];
    commitDrivers(
      updated,
      `${exists ? 'Actualizat' : 'Adăugat'} șofer: ${editingDriver.name}`
    );
    setFeedback(
      `Datele și documentele șoferului ${editingDriver.name} (Permis, Atestat CPI/CPC, Card Tahograf) au fost actualizate!`
    );
    setEditingDriver(null);
  };

  const handleSaveClientRecord = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingClient) return;
    const normalizedWorkLocations: ClientWorkLocation[] = (editingClient.workLocations || [])
      .map((wl, i) => ({
        id: wl.id || `wl-${Date.now()}-${i}`,
        label: wl.label.trim() || `Punct de lucru #${i + 1}`,
        address: wl.address.trim(),
        city: wl.city?.trim() || undefined,
        countryCode: (wl.countryCode || editingClient.countryCode || 'RO').trim().toUpperCase(),
        ...(wl.lat !== undefined && wl.lng !== undefined ? { lat: wl.lat, lng: wl.lng } : {}),
      }))
      .filter((wl) => wl.address.length > 0);
    const rawSaveCc = (editingClient.countryCode || editingClient.vatCode.slice(0, 2) || 'RO')
      .trim()
      .toUpperCase();
    const cleanSaveVatRaw = editingClient.vatCode
      .trim()
      .toUpperCase()
      .replace(/[^A-Z0-9]/g, '');
    const normalizedSaveVat =
      rawSaveCc !== 'RO' && cleanSaveVatRaw && !/^[A-Z]{2}/.test(cleanSaveVatRaw)
        ? `${rawSaveCc}${cleanSaveVatRaw}`
        : cleanSaveVatRaw || editingClient.vatCode.trim().toUpperCase();
    const unifiedContactAdmin = (editingClient.contactPerson || editingClient.administrator || '').trim();
    const parsedWebsite = formatClientWebsiteLink(editingClient.website);
    const normalizedClient: SavedClientRecord = {
      ...editingClient,
      name: editingClient.name.trim(),
      vatCode: normalizedSaveVat,
      countryCode: rawSaveCc,
      address: (editingClient.address || '').trim(),
      website: parsedWebsite ? parsedWebsite.href : (editingClient.website || '').trim(),
      contactPerson: unifiedContactAdmin,
      administrator: unifiedContactAdmin,
      administrators: unifiedContactAdmin
        ? unifiedContactAdmin.split(/[;,]+/).map((s) => s.trim()).filter(Boolean)
        : [],
      workLocations: normalizedWorkLocations,
      cargoCategory: editingClient.cargoCategory
        .replace(/\s*\([+-]?\d+\s*°C\)/gi, '')
        .trim(),
    };
    const exists = clientsList.some((c) => c.id === normalizedClient.id);
    const updated = exists
      ? clientsList.map((c) => (c.id === normalizedClient.id ? normalizedClient : c))
      : [normalizedClient, ...clientsList];
    commitClients(
      updated,
      `${exists ? 'Actualizat' : 'Adăugat'} client: ${normalizedClient.name}`
    );
    setFeedback(
      `Clientul "${normalizedClient.name}" (${normalizedClient.vatCode}) a fost salvat în baza de date și este disponibil imediat în toate listele drop-down!`
    );
    setEditingClient(null);
  };

  const handleDeleteClient = (clientId: string, clientName: string) => {
    const updated = clientsList.filter((c) => c.id !== clientId);
    commitClients(updated, `Eliminat client: ${clientName}`);
    setFeedback(`Clientul "${clientName}" a fost eliminat din baza de clienți.`);
  };

  const handleIssueInvoice = (invoiceNo: string) => {
    const nextStatus = 'Emisă (Scadentă 30 zile)' as const;
    commitInvoices(
      invoices.map((inv) =>
        inv.invoiceNo === invoiceNo ? { ...inv, status: nextStatus } : inv
      ),
      `Emisă factura ${invoiceNo}`
    );
    setViewingInvoice((prev) =>
      prev && prev.invoiceNo === invoiceNo ? { ...prev, status: nextStatus } : prev
    );
    setFeedback(
      `Factura ${invoiceNo} (cu anexă CMR și raport temperatură Bi-Temp) a fost generată și trimisă automat către client!`
    );
  };

  const resolvedLegalProfile = legalProfile || integrationStatus?.legalProfile;

  const findMatchingClientForInvoice = (clientName: string): SavedClientRecord | undefined => {
    const invClientLower = clientName.trim().toLowerCase();
    if (!invClientLower) return undefined;
    const exactOrSub = clientsList.find((c) => {
      const cName = c.name.trim().toLowerCase();
      return (
        cName === invClientLower ||
        invClientLower.includes(cName) ||
        cName.includes(invClientLower)
      );
    });
    if (exactOrSub) return exactOrSub;
    const firstToken = invClientLower.split(/[\s+/]+/).find((w) => w.length >= 4);
    if (!firstToken) return undefined;
    return clientsList.find((c) => c.name.toLowerCase().includes(firstToken));
  };

  const handleIssueSmartBill = async (inv: InvoiceRecord) => {
    if (!authToken) {
      setSmartBillResult({
        invoiceNo: inv.invoiceNo,
        ok: false,
        error: 'Autentificare necesară pentru emiterea SmartBill prin API.',
      });
      return;
    }
    setIsIssuingSmartBill(true);
    setSmartBillResult(null);
    try {
      const matchedClient = findMatchingClientForInvoice(inv.client);
      const resp = await apiIssueSmartBillInvoice(
        authToken,
        activeTenant?.id || 'blue-trans',
        {
          invoiceNo: inv.invoiceNo,
          client: inv.client,
          clientVat: matchedClient?.vatCode || undefined,
          clientCountry: matchedClient?.countryCode || undefined,
          route: inv.route,
          amountEur: inv.revenueEur,
          uitCode: uitCodes[inv.invoiceNo] || undefined,
        }
      );
      if (resp.ok) {
        setSmartBillResult({
          invoiceNo: inv.invoiceNo,
          ok: true,
          mode: resp.mode,
          message: resp.message,
          smartBillSeries: resp.smartBillSeries,
          smartBillNumber: resp.smartBillNumber,
          payloadPreview: resp.payloadPreview,
        });
        if (resp.workspace) {
          onWorkspaceReplaced?.(resp.workspace);
        }
        if (resp.mode === 'issued_live') {
          const liveSeries = resp.smartBillSeries || 'BTS';
          const liveNumber = resp.smartBillNumber || inv.invoiceNo;
          if (!resp.workspace) {
            commitInvoices(
              invoices.map((item) =>
                item.invoiceNo === inv.invoiceNo
                  ? {
                    ...item,
                    status: 'Emisă',
                    smartBillStatus: 'issued_live',
                    smartBillSeries: liveSeries,
                    smartBillNumber: liveNumber,
                  }
                  : item
              ),
              `Emisă în SmartBill ${inv.invoiceNo} (${liveSeries} ${liveNumber})`
            );
          }
          setViewingInvoice((prev) =>
            prev && prev.invoiceNo === inv.invoiceNo
              ? {
                ...prev,
                status: 'Emisă',
                smartBillStatus: 'issued_live',
                smartBillSeries: liveSeries,
                smartBillNumber: liveNumber,
              }
              : prev
          );
          setFeedback(
            `Factura ${inv.invoiceNo} a fost emisă live în SmartBill (${liveSeries} ${liveNumber}).`
          );
        }
      } else {
        setSmartBillResult({
          invoiceNo: inv.invoiceNo,
          ok: false,
          error: resp.error || 'Nu s-a putut procesa emiterea SmartBill.',
        });
      }
    } catch {
      setSmartBillResult({
        invoiceNo: inv.invoiceNo,
        ok: false,
        error: 'Eroare de rețea la comunicarea cu serverul SmartBill.',
      });
    } finally {
      setIsIssuingSmartBill(false);
    }
  };

  const handleDownloadWorkspaceBackup = () => {
    const snapshot = {
      exportedAt: new Date().toISOString(),
      tenant: activeTenant || { id: 'blue-trans', name: 'Blue Trans Spedition' },
      productionMode,
      fleetItems: controlledFleetItems || [],
      fleetTechMap,
      fleetVinsMap,
      driversList,
      clientsList,
      invoices,
      uitCodes,
      trailers,
      integrationStatus: integrationStatus || null,
    };
    const json = JSON.stringify(snapshot, null, 2);
    const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const dateStamp = new Date().toISOString().slice(0, 10);
    const tenantSlug = (activeTenant?.id || 'blue-trans').replace(/[^a-z0-9-_]/gi, '-');
    const a = document.createElement('a');
    a.href = url;
    a.download = `bluetrans-workspace-backup-${tenantSlug}-${dateStamp}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    setFeedback(`Backup workspace descărcat (.json) pentru ${activeTenant?.name || 'Blue Trans Spedition'}.`);
  };

  const handleRestoreBackupFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!authToken) {
      setFeedback('Autentificare necesară pentru restaurarea backup-ului.');
      return;
    }
    setIsRestoringBackup(true);
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      const resp = await apiRestoreWorkspaceBackup(
        authToken,
        activeTenant?.id || 'blue-trans',
        parsed
      );
      if (resp.ok && resp.workspace) {
        onWorkspaceReplaced?.(resp.workspace);
        const stats = resp.restored;
        setFeedback(
          stats
            ? `Backup restaurat (${stats.clientsCount} clienți, ${stats.fleetCount} vehicule, ${stats.driversCount} șoferi, ${stats.invoicesCount} facturi).`
            : 'Backup workspace restaurat cu succes.'
        );
      } else {
        setFeedback(resp.error || 'Nu s-a putut restaura fișierul JSON.');
      }
    } catch {
      setFeedback('Fișier JSON invalid sau eroare la restaurarea backup-ului.');
    } finally {
      setIsRestoringBackup(false);
    }
  };

  const handleConfirmProductionReset = async () => {
    if (!authToken) {
      setProductionResetError('Autentificare necesară pentru inițializarea modului producție.');
      return;
    }
    setIsResettingProduction(true);
    setProductionResetError(null);
    try {
      const resp = await apiResetWorkspaceToProduction(
        authToken,
        activeTenant?.id || 'blue-trans',
        { keepClients: keepClientsOnReset }
      );
      if (resp.ok && resp.workspace) {
        onWorkspaceReplaced?.(resp.workspace);
        setViewingInvoice(null);
        setSmartBillResult(null);
        setShowProductionResetModal(false);
        setFeedback(
          keepClientsOnReset
            ? 'Mod Producție Curat activat: flota reală CIV, clienții, conturile și cheile API au fost păstrate.'
            : 'Mod Producție Curat activat: flota reală CIV, conturile și cheile API au fost păstrate, iar datele demo au fost șterse.'
        );
      } else {
        setProductionResetError(
          resp.error || 'Nu s-a putut reseta workspace-ul în modul producție.'
        );
      }
    } catch {
      setProductionResetError('Eroare de conexiune la resetarea workspace-ului.');
    } finally {
      setIsResettingProduction(false);
    }
  };

  const filteredDrivers = driversList.filter((drv) => {
    if (driverStatusFilter !== 'ALL' && drv.availabilityStatus !== driverStatusFilter) {
      return false;
    }
    const q = driverSearch.trim().toLowerCase();
    if (!q) return true;
    return (
      drv.name.toLowerCase().includes(q) ||
      drv.phone.toLowerCase().includes(q) ||
      drv.assignedAssembly.toLowerCase().includes(q) ||
      drv.availabilityStatus.toLowerCase().includes(q)
    );
  });

  const sortedDrivers = [...filteredDrivers].sort((a, b) => {
    if (!driverSort) return 0;
    let cmp = 0;
    switch (driverSort.key) {
      case 'name':
        cmp = a.name.localeCompare(b.name, 'ro');
        break;
      case 'assembly':
        cmp = a.assignedAssembly.localeCompare(b.assignedAssembly, 'ro');
        break;
      case 'license':
        cmp = a.licenseExpiry.localeCompare(b.licenseExpiry, 'ro');
        break;
      case 'tacho':
        cmp = a.remainingDailyHours - b.remainingDailyHours;
        break;
      case 'status':
        cmp = a.availabilityStatus.localeCompare(b.availabilityStatus, 'ro');
        break;
    }
    return driverSort.dir === 'asc' ? cmp : -cmp;
  });

  const {
    total: driversTotal,
    totalPages: driversPageCount,
    safePage: driversSafePage,
    startIdx: driversStartIdx,
    endIdx: driversEndIdx,
    visibleItems: visibleDrivers,
  } = paginateItems(sortedDrivers, driversPageSize, driversPage);

  const filteredInvoices = invoices.filter((inv) => {
    if (invoiceStatusFilter !== 'ALL') {
      const isReady = inv.status.toLowerCase().includes('gata');
      if (invoiceStatusFilter === 'READY' && !isReady) return false;
      if (invoiceStatusFilter === 'ISSUED' && isReady) return false;
    }
    const q = invoiceSearch.trim().toLowerCase();
    if (!q) return true;
    return (
      inv.invoiceNo.toLowerCase().includes(q) ||
      inv.tripRef.toLowerCase().includes(q) ||
      inv.client.toLowerCase().includes(q) ||
      inv.route.toLowerCase().includes(q) ||
      inv.trailerId.toLowerCase().includes(q)
    );
  });

  const sortedInvoices = [...filteredInvoices].sort((a, b) => {
    if (!invoiceSort) return 0;
    let cmp = 0;
    switch (invoiceSort.key) {
      case 'invoiceNo':
        cmp = a.invoiceNo.localeCompare(b.invoiceNo, 'ro');
        break;
      case 'client':
        cmp = a.client.localeCompare(b.client, 'ro');
        break;
      case 'route':
        cmp = a.route.localeCompare(b.route, 'ro');
        break;
      case 'revenue':
        cmp = a.revenueEur - b.revenueEur;
        break;
      case 'groupage':
        cmp = a.groupageBonusEur - b.groupageBonusEur;
        break;
      case 'costs':
        cmp = a.directCostsEur - b.directCostsEur;
        break;
      case 'profit':
        cmp = a.netProfitEur - b.netProfitEur;
        break;
    }
    return invoiceSort.dir === 'asc' ? cmp : -cmp;
  });

  const {
    total: invoicesTotal,
    totalPages: invoicesPageCount,
    safePage: invoicesSafePage,
    startIdx: invoicesStartIdx,
    endIdx: invoicesEndIdx,
    visibleItems: visibleInvoices,
  } = paginateItems(sortedInvoices, invoicesPageSize, invoicesPage);

  const clientCountryCounts = new Map<string, number>();
  for (const c of clientsList) {
    const cc = String(c.countryCode || '').trim().toUpperCase();
    if (cc) {
      clientCountryCounts.set(cc, (clientCountryCounts.get(cc) || 0) + 1);
    }
  }
  const clientCountries = Array.from(clientCountryCounts.keys()).sort();

  const normalizeSearchStr = (raw?: string) =>
    String(raw || '')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .trim();

  const filteredClients = clientsList.filter((c) => {
    if (
      clientsCountryFilter !== 'ALL' &&
      c.countryCode.toUpperCase() !== clientsCountryFilter
    ) {
      return false;
    }
    const rawQuery = normalizeSearchStr(clientSearch);
    if (!rawQuery) return true;
    const tokens = rawQuery.split(/\s+/).filter(Boolean);
    const vatStatus = resolveClientVatStatus(c).label;
    const workLocText = (c.workLocations || [])
      .map((w) => `${w.label || ''} ${w.address || ''} ${w.city || ''} ${w.countryCode || ''}`)
      .join(' ');
    const hayText = normalizeSearchStr(
      [
        c.name,
        c.vatCode,
        c.countryCode,
        getCountryDisplayName(c.countryCode),
        c.contactPerson,
        c.administrator,
        (c.verificationSummary?.administratorNames || []).join(' '),
        c.phone,
        c.email,
        c.website,
        c.cargoCategory,
        c.regCom,
        c.caenCode,
        c.address,
        c.defaultFromCity,
        c.defaultToCity,
        workLocText,
        vatStatus,
        c.verificationSummary?.ratingGrade,
      ]
        .filter(Boolean)
        .join(' ')
    );
    const hayCompact = hayText.replace(/[^a-z0-9]/g, '');
    return tokens.every((tok) => {
      if (hayText.includes(tok)) return true;
      const tokCompact = tok.replace(/[^a-z0-9]/g, '');
      return Boolean(tokCompact) && hayCompact.includes(tokCompact);
    });
  });

  const sortedClients = [...filteredClients].sort((a, b) => {
    if (!clientSort) return 0;
    let cmp = 0;
    switch (clientSort.key) {
      case 'name':
        cmp = a.name.localeCompare(b.name, 'ro');
        break;
      case 'vat':
        cmp = `${a.countryCode}-${a.vatCode}`.localeCompare(
          `${b.countryCode}-${b.vatCode}`,
          'ro'
        );
        break;
      case 'contact':
        cmp = (
          a.contactPerson ||
          a.administrator ||
          a.verificationSummary?.administratorNames?.join(', ') ||
          a.phone ||
          ''
        ).localeCompare(
          b.contactPerson ||
            b.administrator ||
            b.verificationSummary?.administratorNames?.join(', ') ||
            b.phone ||
            '',
          'ro'
        );
        break;
      case 'email':
        cmp = (a.email || '').localeCompare(b.email || '', 'ro');
        break;
      case 'rate':
        cmp = (a.paymentTermDays ?? 30) - (b.paymentTermDays ?? 30);
        break;
      case 'rating':
        cmp =
          (a.verificationSummary?.riskScore ?? -1) -
          (b.verificationSummary?.riskScore ?? -1);
        break;
    }
    return clientSort.dir === 'asc' ? cmp : -cmp;
  });

  const {
    total: clientsTotal,
    totalPages: clientsPageCount,
    safePage: clientsSafePage,
    startIdx: clientsStartIdx,
    endIdx: clientsEndIdx,
    visibleItems: visibleClients,
  } = paginateItems(sortedClients, clientsPageSize, clientsPage);

  const driversSelection = useTableSelection(
    sortedDrivers.map((d) => d.id),
    visibleDrivers.map((d) => d.id)
  );
  const selectedDriverItems = sortedDrivers.filter((d) =>
    driversSelection.isSelected(d.id)
  );

  const clientsSelection = useTableSelection(
    sortedClients.map((c) => c.id),
    visibleClients.map((c) => c.id)
  );
  const selectedClientItems = sortedClients.filter((c) =>
    clientsSelection.isSelected(c.id)
  );

  const invoicesSelection = useTableSelection(
    sortedInvoices.map((inv) => inv.invoiceNo),
    visibleInvoices.map((inv) => inv.invoiceNo)
  );
  const selectedInvoiceItems = sortedInvoices.filter((inv) =>
    invoicesSelection.isSelected(inv.invoiceNo)
  );

  const handleApplyBulkEditDrivers = (e: React.FormEvent) => {
    e.preventDefault();
    if (driversSelection.selectedCount === 0) return;
    const selectedSet = driversSelection.selectedIds;
    const updated = driversList.map((d) => {
      if (!selectedSet.has(d.id)) return d;
      return {
        ...d,
        availabilityStatus:
          bulkDriverStatus !== 'KEEP' ? bulkDriverStatus : d.availabilityStatus,
        assignedAssembly:
          bulkDriverAssembly.trim() ? bulkDriverAssembly.trim() : d.assignedAssembly,
        licenseExpiry:
          bulkDriverLicenseExpiry.trim()
            ? bulkDriverLicenseExpiry.trim()
            : d.licenseExpiry,
        tachoCardExpiry:
          bulkDriverTachoExpiry.trim()
            ? bulkDriverTachoExpiry.trim()
            : d.tachoCardExpiry,
      };
    });
    commitDrivers(updated, `Editare în masă șoferi (${driversSelection.selectedCount})`);
    setFeedback(`${driversSelection.selectedCount} șoferi au fost actualizați în masă!`);
    driversSelection.clearSelection();
    setShowBulkEditDrivers(false);
  };

  const handleConfirmBulkDeleteDrivers = () => {
    if (driversSelection.selectedCount === 0) return;
    const count = driversSelection.selectedCount;
    const selectedSet = driversSelection.selectedIds;
    const updated = driversList.filter((d) => !selectedSet.has(d.id));
    commitDrivers(updated, `Ștergere în masă șoferi (${count})`);
    driversSelection.clearSelection();
    setShowBulkDeleteDrivers(false);
    setFeedback(`${count} șoferi au fost eliminați din evidență.`);
  };

  const handleApplyBulkEditClients = (e: React.FormEvent) => {
    e.preventDefault();
    if (clientsSelection.selectedCount === 0) return;
    const selectedSet = clientsSelection.selectedIds;
    const parsedPayTerm = Number(bulkClientPayTerm);
    const updated = clientsList.map((c) => {
      if (!selectedSet.has(c.id)) return c;
      return {
        ...c,
        countryCode: bulkClientCountry.trim()
          ? bulkClientCountry.trim().toUpperCase()
          : c.countryCode,
        paymentTermDays:
          bulkClientPayTerm.trim() && Number.isFinite(parsedPayTerm)
            ? parsedPayTerm
            : c.paymentTermDays,
      };
    });
    commitClients(updated, `Editare în masă clienți (${clientsSelection.selectedCount})`);
    setFeedback(`${clientsSelection.selectedCount} clienți au fost actualizați în masă!`);
    clientsSelection.clearSelection();
    setShowBulkEditClients(false);
  };

  const handleConfirmBulkDeleteClients = () => {
    if (clientsSelection.selectedCount === 0) return;
    const count = clientsSelection.selectedCount;
    const selectedSet = clientsSelection.selectedIds;
    const updated = clientsList.filter((c) => !selectedSet.has(c.id));
    commitClients(updated, `Ștergere în masă clienți (${count})`);
    clientsSelection.clearSelection();
    setShowBulkDeleteClients(false);
    setFeedback(`${count} clienți au fost eliminați din baza de date.`);
  };

  const handleApplyBulkEditInvoices = (e: React.FormEvent) => {
    e.preventDefault();
    if (invoicesSelection.selectedCount === 0) return;
    const selectedSet = invoicesSelection.selectedIds;
    commitInvoices(
      invoices.map((inv) => {
        if (!selectedSet.has(inv.invoiceNo)) return inv;
        return {
          ...inv,
          status: bulkInvoiceStatus !== 'KEEP' ? bulkInvoiceStatus : inv.status,
          trailerId: bulkInvoiceTrailerId || inv.trailerId,
        };
      }),
      `Editare în masă facturi (${invoicesSelection.selectedCount})`
    );
    setFeedback(`${invoicesSelection.selectedCount} facturi au fost actualizate în masă!`);
    invoicesSelection.clearSelection();
    setShowBulkEditInvoices(false);
  };

  const handleConfirmBulkDeleteInvoices = () => {
    if (invoicesSelection.selectedCount === 0) return;
    const count = invoicesSelection.selectedCount;
    const selectedSet = invoicesSelection.selectedIds;
    commitInvoices(
      invoices.filter((inv) => !selectedSet.has(inv.invoiceNo)),
      `Ștergere în masă facturi (${count})`
    );
    invoicesSelection.clearSelection();
    setShowBulkDeleteInvoices(false);
    setFeedback(`${count} facturi au fost eliminate din evidență.`);
  };

  const handleExportDriversExcel = (rowsOverride?: DriverDocumentRecord[]) => {
    const targetRows = Array.isArray(rowsOverride) ? rowsOverride : sortedDrivers;
    const res = exportRowsToExcel({
      fileName: 'BlueTrans_Soferi',
      sheetName: 'Soferi',
      rows: targetRows,
      columns: [
        { header: '#', value: (_, i) => i + 1, minWidth: 5, maxWidth: 8 },
        { header: 'Nume Șofer', value: (d) => d.name },
        { header: 'Telefon', value: (d) => d.phone },
        { header: 'Status Disponibilitate', value: (d) => d.availabilityStatus },
        { header: 'Ansamblu Alocat', value: (d) => d.assignedAssembly },
        { header: 'Categorii Permis', value: (d) => d.licenseCategories },
        { header: 'Expirare Permis', value: (d) => d.licenseExpiry },
        { header: 'Atestat CPI / CPC', value: (d) => d.cpiCpcCertExpiry },
        { header: 'Card Tahograf', value: (d) => d.tachoCardExpiry },
        { header: 'Aviz Medical / Psiho', value: (d) => d.medicalPsychExpiry },
        { header: 'Ore Rămase Azi (CE 561)', value: (d) => d.remainingDailyHours },
        { header: 'Ore Rămase Săptămână', value: (d) => d.remainingWeeklyHours },
      ],
    });
    setFeedback(`Export Excel generat: ${res.fileName} (${res.rowCount} șoferi).`);
  };

  const handleExportClientsExcel = (rowsOverride?: SavedClientRecord[]) => {
    const targetRows = Array.isArray(rowsOverride) ? rowsOverride : sortedClients;
    const res = exportRowsToExcel({
      fileName: 'BlueTrans_Clienti',
      sheetName: 'Clienti',
      rows: targetRows,
      columns: [
        { header: '#', value: (_, i) => i + 1, minWidth: 5, maxWidth: 8 },
        { header: 'Companie Client', value: (c) => c.name },
        { header: 'Țară', value: (c) => c.countryCode },
        { header: 'CUI / VAT', value: (c) => c.vatCode },
        { header: 'Plătitor TVA', value: (c) => resolveClientVatStatus(c).label.replace(/^TVA:\s*/, '') },
        {
          header: 'Persoană Contact / Admin / Director',
          value: (c) =>
            c.contactPerson ||
            c.administrator ||
            (c.verificationSummary?.administratorNames || []).join(', ') ||
            '',
        },
        { header: 'Telefon', value: (c) => c.phone || '' },
        { header: 'Email', value: (c) => c.email || '' },
        { header: 'Website', value: (c) => c.website || '' },
        { header: 'Scadență (zile)', value: (c) => c.paymentTermDays ?? 30 },
        { header: 'Nr. Reg. Com.', value: (c) => c.regCom || c.verificationSummary?.regCom || '' },
        {
          header: 'Rating & Risc',
          value: (c) =>
            c.verificationSummary
              ? `${c.verificationSummary.ratingGrade} (${c.verificationSummary.riskScore}/100) · ${c.verificationSummary.riskLevel}`
              : 'Neverificat',
        },
        {
          header: 'Dosare just.ro',
          value: (c) => c.verificationSummary?.justCasesTotal ?? '',
        },
        { header: 'Domeniu / Activitate', value: (c) => c.cargoCategory.replace(/\s*\([+-]?\d+\s*°C\)/gi, '').trim() },
      ],
    });
    setFeedback(`Export Excel generat: ${res.fileName} (${res.rowCount} clienți).`);
  };

  const handleExportInvoicesExcel = (rowsOverride?: InvoiceRecord[]) => {
    const targetRows = Array.isArray(rowsOverride) ? rowsOverride : sortedInvoices;
    const res = exportRowsToExcel({
      fileName: 'BlueTrans_Facturare',
      sheetName: 'Facturare',
      rows: targetRows,
      columns: [
        { header: '#', value: (_, i) => i + 1, minWidth: 5, maxWidth: 8 },
        { header: 'Nr. Factură', value: (inv) => inv.invoiceNo },
        { header: 'Cursă', value: (inv) => inv.tripRef },
        { header: 'Clienți', value: (inv) => inv.client },
        {
          header: 'Cap Tractor',
          value: (inv) => {
            const tr = trailers.find((t) => t.id === inv.trailerId);
            return tr ? tr.tractorId.split(' (')[0] : '';
          },
        },
        { header: 'Semiremorcă', value: (inv) => inv.trailerId },
        { header: 'Rută', value: (inv) => inv.route },
        { header: 'Venit Total (EUR)', value: (inv) => inv.revenueEur },
        { header: 'Bonus Grupaj (EUR)', value: (inv) => inv.groupageBonusEur },
        { header: 'Cost Direct (EUR)', value: (inv) => inv.directCostsEur },
        { header: 'Profit Net (EUR)', value: (inv) => inv.netProfitEur },
        { header: 'Marjă (%)', value: (inv) => inv.marginPct },
        { header: 'Cod UIT e-Transport', value: (inv) => uitCodes[inv.invoiceNo] || '' },
        { header: 'Status Facturare', value: (inv) => inv.status },
      ],
    });
    setFeedback(`Export Excel generat: ${res.fileName} (${res.rowCount} facturi).`);
  };

  return (
    <div className="space-y-3 sm:space-y-6">
      {/* Admin-only sub-toggle inside Flotă (Flotă | Integrări API); Clienți, Șoferi & Facturare sunt direct în Sidebar */}
      {subTab === 'fleet' && userRole === 'ADMIN' && (
        <div
          role="tablist"
          aria-label="Secțiuni flotă și integrări"
          className="tps-subtab-scroller w-full sm:w-fit grid grid-cols-2 gap-1 sm:inline-flex sm:flex-nowrap sm:items-center sm:gap-1"
          onKeyDown={(e) => {
            const ids: Array<'fleet' | 'integrations'> = ['fleet', 'integrations'];
            const idx = ids.indexOf(fleetSubSection);
            let nextIdx = -1;
            if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') nextIdx = (idx + 1) % 2;
            else if (e.key === 'Home') nextIdx = 0;
            else if (e.key === 'End') nextIdx = 1;
            if (nextIdx >= 0) {
              e.preventDefault();
              setFleetSubSection(ids[nextIdx]);
              const buttons = e.currentTarget.querySelectorAll<HTMLButtonElement>('[role="tab"]');
              buttons[nextIdx]?.focus();
            }
          }}
        >
          {[
            { id: 'fleet' as const, label: 'Flotă', icon: Truck },
            { id: 'integrations' as const, label: 'Integrări API', icon: PlugZap },
          ].map((tab) => {
            const Icon = tab.icon;
            const isSelected = section === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={isSelected}
                tabIndex={isSelected ? 0 : -1}
                onClick={() => setFleetSubSection(tab.id)}
                className="tps-nav-tab-btn min-w-0 w-full sm:w-auto min-h-[36px] sm:min-h-0 sm:h-9 px-3 sm:px-4 rounded-full tahoe-btn-secondary text-[11px] sm:text-xs font-bold text-white/80 hover:text-white flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer"
              >
                <Icon className="w-3.5 h-3.5 shrink-0" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>
      )}

      <FloatingToast
        message={
          feedback ||
          (refreshingClientLabel
            ? `Se actualizează datele · ${refreshingClientLabel.replace(/\.+$/, '')}...`
            : null)
        }
        loading={Boolean(!feedback && refreshingClientLabel)}
        tone={
          feedback &&
          /nu am putut|eroare|autentific|completează|nu a fost găsit|nu a returnat/i.test(
            feedback
          )
            ? 'warning'
            : undefined
        }
        durationMs={4500}
        onClose={() => {
          setFeedback(null);
          setRefreshingClientLabel(null);
        }}
      />

      {/* =====================================================================
          SECTION 1: "MAȘINILE MELE" (ITP / ROV / RCA / LICENȚĂ) + VIN DECODER
      ====================================================================== */}
      {section === 'fleet' && (
        <div className="space-y-5">
          {/* "Mașinile mele" Fleet Board (Exact visual layout with 3/4 Truck & Schmitz Trailer renders + ITP/ROV/RCA/Licență blocks & popup modal) */}
          <MasinileMeleFleetBoard
            externalFilter={fleetJumpFilter}
            fleetItems={controlledFleetItems}
            onFleetItemsChange={onFleetItemsChange}
            onOpenVehicleDossier={(trailerId, initialTab, customItem) =>
              setSelectedDossier({ trailerId, initialTab, customItem })
            }
          />

        </div>
      )}

      {/* =====================================================================
          SECTION 2: DRIVERS MANAGEMENT, DOCUMENTS (PERMIS, ATESTAT, CARD) & TACHOGRAPH
      ====================================================================== */}
      {section === 'tacho' && (
        <div className="space-y-3 sm:space-y-4">
          <div className="tahoe-glass rounded-[24px] sm:rounded-[28px] overflow-hidden">
            <div className="p-3 sm:p-4 border-b border-white/10 space-y-2.5">
              <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center sm:justify-between gap-2 sm:gap-3">
                <div className="flex items-center justify-between gap-2 w-full sm:w-auto min-w-0">
                  <div className="min-w-0">
                    <h2 className="text-sm font-bold text-white flex items-center gap-1.5 sm:gap-2 min-w-0">
                      <IdCard className="w-4 h-4 text-[#0A84FF] shrink-0" />
                      <span className="sm:hidden truncate">Șoferi &amp; Tahograf ({driversTotal})</span>
                      <span className="hidden sm:inline">
                        Gestiune Șoferi ({driversTotal}) · Documente (Permis C+E, CPI/CPC, Card Tahograf) &amp; CE 561/2006
                      </span>
                    </h2>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      setEditingDriver({
                        id: `drv-${Date.now()}`,
                        name: 'Popescu Andrei',
                        phone: '+40 744 812 900',
                        assignedAssembly: 'BH 46 STS + BH 67 STS (Rezervă)',
                        licenseCategories: 'Cat. B, C, C+E (TIR)',
                        licenseExpiry: '15.08.2030',
                        cpiCpcCertExpiry: '20.10.2029 (CPI/CPC Marfă)',
                        tachoCardExpiry: '12.09.2029 (Card G2V2)',
                        medicalPsychExpiry: '01.06.2027 (Apt Medical/Psiho)',
                        availabilityStatus: 'Disponibil Bază Oradea',
                        remainingDailyHours: 9.0,
                        remainingWeeklyHours: 56.0,
                      })
                    }
                    className="sm:hidden px-3 py-1.5 rounded-full bg-[#0A84FF] hover:bg-[#0070e0] text-white text-[11px] font-extrabold flex items-center gap-1 cursor-pointer shrink-0"
                  >
                    <Plus className="w-3.5 h-3.5 shrink-0" />
                    <span>Șofer nou</span>
                  </button>
                </div>

                <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
                  <div className="relative flex-1 min-w-[175px] sm:w-52 sm:flex-initial">
                    <Search className="w-3.5 h-3.5 text-white/50 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={driverSearch}
                      onChange={(e) => setDriverSearch(e.target.value)}
                      placeholder="Caută șofer, telefon, camion..."
                      className="w-full tahoe-card-inner rounded-full pl-8 pr-3.5 py-1.5 text-xs text-white border border-white/15"
                    />
                  </div>

                  <select
                    aria-label="Filtrează șoferii după status"
                    value={driverStatusFilter}
                    onChange={(e) => setDriverStatusFilter(e.target.value)}
                    className="tahoe-card-inner rounded-full px-3 py-1.5 text-xs font-bold text-white border border-white/15 cursor-pointer"
                  >
                    <option value="ALL">Toți ({driversList.length})</option>
                    <option value="În cursă activă">În cursă activă</option>
                    <option value="Disponibil Bază Oradea">Disponibil Bază Oradea</option>
                    <option value="Pauză / Repaus 45h CE">Pauză / Repaus 45h CE</option>
                  </select>

                  <ViewModeToggle
                    value={driversViewMode}
                    onChange={setDriversViewMode}
                    ariaLabel="Mod afișare șoferi"
                  />

                  <ImportSpreadsheetButton
                    onClick={() => setImportModalEntity('drivers')}
                    title="Importă șoferi și expirări acte din Excel (.xlsx) sau CSV"
                  />

                  <ExportExcelButton
                    onClick={() => handleExportDriversExcel(sortedDrivers)}
                    count={sortedDrivers.length}
                    disabled={sortedDrivers.length === 0}
                  />

                  <button
                    type="button"
                    onClick={() =>
                      setEditingDriver({
                        id: `drv-${Date.now()}`,
                        name: 'Popescu Andrei',
                        phone: '+40 744 812 900',
                        assignedAssembly: 'BH 46 STS + BH 67 STS (Rezervă)',
                        licenseCategories: 'Cat. B, C, C+E (TIR)',
                        licenseExpiry: '15.08.2030',
                        cpiCpcCertExpiry: '20.10.2029 (CPI/CPC Marfă)',
                        tachoCardExpiry: '12.09.2029 (Card G2V2)',
                        medicalPsychExpiry: '01.06.2027 (Apt Medical/Psiho)',
                        availabilityStatus: 'Disponibil Bază Oradea',
                        remainingDailyHours: 9.0,
                        remainingWeeklyHours: 56.0,
                      })
                    }
                    className="hidden sm:flex px-4 py-1.5 rounded-full bg-[#0A84FF] hover:bg-[#0070e0] text-white text-xs font-extrabold items-center gap-1.5 cursor-pointer shrink-0"
                  >
                    <Plus className="w-4 h-4" />
                    <span>Adaugă Șofer Nou</span>
                  </button>
                </div>
              </div>
            </div>

            {driversSelection.selectedCount > 0 && (
              <div className="px-3 sm:px-4 pt-3">
                <BulkActionBar
                  selectedCount={driversSelection.selectedCount}
                  totalFilteredCount={sortedDrivers.length}
                  onSelectAllFiltered={driversSelection.selectAllFiltered}
                  onClearSelection={driversSelection.clearSelection}
                  onBulkExport={() => handleExportDriversExcel(selectedDriverItems)}
                  onBulkEdit={() => {
                    setBulkDriverStatus('KEEP');
                    setBulkDriverAssembly('');
                    setBulkDriverLicenseExpiry('');
                    setBulkDriverTachoExpiry('');
                    setShowBulkEditDrivers(true);
                  }}
                  onBulkDelete={() => setShowBulkDeleteDrivers(true)}
                  itemNounSingular="șofer selectat"
                  itemNounPlural="șoferi selectați"
                />
              </div>
            )}

            {driversViewMode === 'cards' ? (
              <div className="p-3 sm:p-4 tps-uw-auto-cards-grid grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
                {visibleDrivers.length === 0 && (
                  <div className="col-span-full py-10 text-center text-sm text-white/60">
                    Niciun șofer nu corespunde filtrelor curente.
                  </div>
                )}
                {visibleDrivers.map((drv, idx) => {
                  const selected = driversSelection.isSelected(drv.id);
                  return (
                    <div
                      key={drv.id}
                      role="button"
                      tabIndex={0}
                      onClick={() => setViewingDriver(drv)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          setViewingDriver(drv);
                        }
                      }}
                      className={`tahoe-card-inner rounded-[20px] p-4 border transition cursor-pointer flex flex-col justify-between gap-3 text-left ${selected
                        ? 'border-[#0A84FF] bg-[#0A84FF]/10'
                        : 'border-white/12 hover:border-[#0A84FF]/55 hover:bg-[#0A84FF]/5'
                        }`}
                    >
                      <div className="space-y-2.5">
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex items-center gap-2 flex-wrap">
                            <BulkCheckbox
                              checked={selected}
                              onChange={() => driversSelection.toggleOne(drv.id)}
                              ariaLabel={`Selectează ${drv.name}`}
                            />
                            <span className="px-2 py-0.5 rounded-full bg-white/10 text-white/75 text-[10.5px] font-bold tabular-nums">
                              #{driversStartIdx + idx + 1}
                            </span>
                            <span className="px-2.5 py-0.5 rounded-full bg-[#30D158]/15 text-[#30D158] border border-[#30D158]/30 font-bold text-[10.5px]">
                              {drv.availabilityStatus}
                            </span>
                          </div>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setEditingDriver({ ...drv });
                            }}
                            className="p-1.5 rounded-full tahoe-btn-secondary text-white/80 hover:text-white cursor-pointer shrink-0 transition"
                            title="Editează șofer"
                            aria-label={`Editează ${drv.name}`}
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                          </button>
                        </div>

                        <div>
                          <div className="font-extrabold text-white text-sm">{drv.name}</div>
                          <a
                            href={`tel:${drv.phone.replace(/\s+/g, '')}`}
                            onClick={(e) => e.stopPropagation()}
                            className="inline-flex items-center gap-1 text-[11px] text-[#30D158] hover:underline tabular-nums mt-0.5"
                          >
                            <Phone className="w-3 h-3" />
                            <span>{drv.phone}</span>
                          </a>
                        </div>

                        <div className="rounded-xl bg-white/5 px-3 py-2 border border-white/10 text-xs flex items-center justify-between gap-2">
                          <span className="text-white/60">Ansamblu:</span>
                          <span className="font-bold text-[#64D2FF] tabular-nums truncate">
                            {drv.assignedAssembly}
                          </span>
                        </div>

                        <div className="grid grid-cols-2 gap-2 text-[11px] tabular-nums">
                          <div className="rounded-xl bg-white/5 p-2 border border-white/10">
                            <div className="text-white/55 text-[10px]">Permis {drv.licenseCategories}</div>
                            <div className={`font-bold ${getDocExpiryTextClass(drv.licenseExpiry)}`}>
                              Exp: {drv.licenseExpiry}
                            </div>
                          </div>
                          <div className="rounded-xl bg-white/5 p-2 border border-white/10">
                            <div className="text-white/55 text-[10px]">Medical / Psiho</div>
                            <div className={`font-bold truncate ${getDocExpiryTextClass(drv.medicalPsychExpiry)}`}>
                              {drv.medicalPsychExpiry}
                            </div>
                          </div>
                        </div>
                      </div>

                      <div className="pt-2 border-t border-white/10 flex items-center justify-between text-[11px] tabular-nums">
                        <span>
                          Azi: <strong className="text-[#FF9F0A]">{drv.remainingDailyHours}h</strong> / 9h
                        </span>
                        <span>
                          Săpt.: <strong className="text-white">{drv.remainingWeeklyHours}h</strong> / 56h
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className={TAHOE_TABLE_SCROLL_CLASS}>
                <table className="w-full text-left" style={TAHOE_TABLE_STYLE}>
                  <thead>
                    <tr>
                      <CheckboxTh
                        checked={driversSelection.isAllVisibleSelected}
                        indeterminate={driversSelection.isSomeVisibleSelected}
                        onChange={driversSelection.toggleAllVisible}
                        ariaLabel="Selectează toți șoferii de pe pagină"
                      />
                      <SortableTh label="#" sort={null} align="center" className="w-8" />
                      <SortableTh
                        label="Șofer"
                        sortKey="name"
                        sort={driverSort}
                        onToggle={(k) => setDriverSort((p) => toggleSortState(p, k))}
                      />
                      <SortableTh
                        label="Ansamblu"
                        sortKey="assembly"
                        sort={driverSort}
                        onToggle={(k) => setDriverSort((p) => toggleSortState(p, k))}
                      />
                      <SortableTh
                        label="Permis"
                        sortKey="license"
                        sort={driverSort}
                        onToggle={(k) => setDriverSort((p) => toggleSortState(p, k))}
                      />
                      <SortableTh label="Atestat & Taho" sort={null} />
                      <SortableTh label="Medical" sort={null} />
                      <SortableTh
                        label="CE 561"
                        sortKey="tacho"
                        sort={driverSort}
                        onToggle={(k) => setDriverSort((p) => toggleSortState(p, k))}
                      />
                      <SortableTh
                        label="Status & Acțiuni"
                        sortKey="status"
                        sort={driverSort}
                        onToggle={(k) => setDriverSort((p) => toggleSortState(p, k))}
                      />
                    </tr>
                  </thead>
                  <tbody>
                    {visibleDrivers.length === 0 && (
                      <tr>
                        <td colSpan={9} className="py-10 text-center text-white/60">
                          Niciun șofer nu corespunde filtrelor curente.
                        </td>
                      </tr>
                    )}
                    {visibleDrivers.map((drv, idx) => {
                      const selected = driversSelection.isSelected(drv.id);
                      const shortLicense = drv.licenseCategories.replace(/^Cat\.\s*/i, '');
                      const shortCpi = drv.cpiCpcCertExpiry.replace(/\s*\(CPI\/CPC Marfă\)/i, '');
                      const shortTacho = drv.tachoCardExpiry.replace(/\s*\(Card G2V2\)/i, '');
                      const shortMed = drv.medicalPsychExpiry.replace(/\s*\(Apt Medical\/Psiho\)/i, '');
                      const shortStatus =
                        drv.availabilityStatus === 'În cursă activă'
                          ? 'În cursă'
                          : drv.availabilityStatus === 'Pauză 45m / Odihnă'
                            ? 'Pauză 45m'
                            : 'Disponibil';
                      return (
                        <tr
                          key={drv.id}
                          onClick={() => setViewingDriver(drv)}
                          className="cursor-pointer transition hover:bg-[#0A84FF]/10"
                          style={getTahoeRowStyle(idx, selected)}
                        >
                          <td className="px-1.5 text-center" style={TAHOE_CELL_BORDER_STYLE}>
                            <BulkCheckbox
                              checked={selected}
                              onChange={() => driversSelection.toggleOne(drv.id)}
                              ariaLabel={`Selectează ${drv.name}`}
                            />
                          </td>
                          <td
                            className="px-2 text-center text-white/50 font-semibold tabular-nums"
                            style={TAHOE_CELL_BORDER_STYLE}
                          >
                            {driversStartIdx + idx + 1}
                          </td>
                          <td className="px-2 max-w-[165px]" style={TAHOE_CELL_BORDER_STYLE} title={`${drv.name} · ${drv.phone}`}>
                            <div className="font-bold text-white text-[12.5px] leading-tight truncate">
                              {drv.name}
                            </div>
                            <div className="text-[10px] text-white/65 tabular-nums leading-tight">
                              {drv.phone}
                            </div>
                          </td>
                          <td
                            className="px-2 font-bold text-[#64D2FF] tabular-nums whitespace-nowrap text-xs"
                            style={TAHOE_CELL_BORDER_STYLE}
                          >
                            {drv.assignedAssembly}
                          </td>
                          <td
                            className="px-2 tabular-nums whitespace-nowrap"
                            style={TAHOE_CELL_BORDER_STYLE}
                          >
                            <div className="font-semibold text-white text-xs leading-tight">
                              {shortLicense}
                            </div>
                            <div className={`text-[10px] font-semibold leading-tight ${getDocExpiryTextClass(drv.licenseExpiry)}`}>
                              Exp: {drv.licenseExpiry}
                            </div>
                          </td>
                          <td
                            className="px-2 tabular-nums whitespace-nowrap"
                            style={TAHOE_CELL_BORDER_STYLE}
                          >
                            <div className="font-semibold text-white text-xs leading-tight">
                              CPI: {shortCpi}
                            </div>
                            <div className="text-[10px] text-white/70 leading-tight">
                              Taho: {shortTacho}
                            </div>
                          </td>
                          <td
                            className="px-2 tabular-nums whitespace-nowrap"
                            style={TAHOE_CELL_BORDER_STYLE}
                            title={drv.medicalPsychExpiry}
                          >
                            <div className={`text-[11px] font-semibold leading-tight ${getDocExpiryTextClass(drv.medicalPsychExpiry)}`}>
                              {shortMed}
                            </div>
                            <div className="text-[10px] text-white/55 leading-tight">Apt Med/Psiho</div>
                          </td>
                          <td
                            className="px-2 tabular-nums whitespace-nowrap"
                            style={TAHOE_CELL_BORDER_STYLE}
                          >
                            <div className="font-bold text-white text-xs leading-tight">
                              Azi: <span className="text-[#FF9F0A]">{drv.remainingDailyHours}h</span>/9h
                            </div>
                            <div className="text-[10px] text-white/70 leading-tight">
                              Săpt: <strong>{drv.remainingWeeklyHours}h</strong>/56h
                            </div>
                          </td>
                          <td className="px-2 whitespace-nowrap" style={TAHOE_CELL_BORDER_STYLE}>
                            <div className="inline-flex items-center gap-1">
                              <span
                                title={drv.availabilityStatus}
                                className="px-2 py-0.5 rounded-full bg-[#30D158]/15 text-[#30D158] border border-[#30D158]/30 font-bold text-[10.5px]"
                              >
                                {shortStatus}
                              </span>
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setViewingDriver(drv);
                                }}
                                className="p-1.5 rounded-full tahoe-btn-secondary text-white/80 hover:text-white inline-flex items-center justify-center cursor-pointer transition"
                                title="Vezi detalii șofer"
                                aria-label={`Detalii ${drv.name}`}
                              >
                                <Eye className="w-3.5 h-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setEditingDriver({ ...drv });
                                }}
                                className="p-1.5 rounded-full tahoe-btn-secondary text-white/80 hover:text-white inline-flex items-center justify-center cursor-pointer transition"
                                title="Editează șofer"
                                aria-label={`Editează ${drv.name}`}
                              >
                                <Edit3 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}

            <ListPaginationBar
              total={driversTotal}
              startIdx={driversStartIdx}
              endIdx={driversEndIdx}
              pageSize={driversPageSize}
              onPageSizeChange={setDriversPageSize}
              page={driversSafePage}
              totalPages={driversPageCount}
              onPageChange={setDriversPage}
              unfilteredTotal={driversList.length}
              unfilteredLabel="total șoferi"
            />
          </div>
        </div>
      )}

      {/* =====================================================================
          SECTION 3: CLEAN CLIENTS DATABASE (FULL CRUD)
      ====================================================================== */}
      {section === 'clients' && (
        <div className="tahoe-glass rounded-[24px] sm:rounded-[28px] overflow-x-clip">
          <div className="p-3 sm:p-4 border-b border-white/10 space-y-2.5">
            <div className="flex flex-col xl:flex-row xl:items-center xl:justify-between gap-2 xl:gap-3">
              <div className="flex items-center justify-between gap-2 shrink-0">
                <h2 className="text-sm font-bold text-white flex items-center gap-1.5 whitespace-nowrap">
                  <Building2 className="w-4 h-4 text-[#0A84FF] shrink-0" />
                  <span>Bază de clienți ({clientsTotal})</span>
                </h2>

                <button
                  type="button"
                  onClick={() =>
                    setEditingClient({
                      id: `cli-${Date.now()}`,
                      name: '',
                      countryCode: 'RO',
                      vatCode: '',
                      defaultFromCity: '',
                      defaultToCity: '',
                      defaultTemp: 0,
                      defaultLdm: 0,
                      defaultWeightTons: 0,
                      cargoCategory: '',
                      contactPerson: '',
                      email: '',
                      phone: '',
                      website: '',
                      paymentTermDays: 30,
                      address: '',
                      workLocations: [],
                    })
                  }
                  className="sm:hidden px-3 py-1.5 rounded-full bg-[#0A84FF] hover:bg-[#0070e0] text-white text-[11px] font-extrabold flex items-center gap-1 cursor-pointer shrink-0"
                >
                  <Plus className="w-3.5 h-3.5 shrink-0" />
                  <span>Client nou</span>
                </button>
              </div>

              <div className="flex flex-wrap xl:flex-nowrap items-center gap-1.5 w-full xl:w-auto xl:justify-end min-w-0">
                <div className="relative flex-1 min-w-[190px] sm:w-56 xl:w-56 2xl:w-64 sm:flex-initial">
                  <Search className="w-3.5 h-3.5 text-white/50 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    data-testid="clients-search-input"
                    value={clientSearch}
                    onChange={(e) => setClientSearch(e.target.value)}
                    placeholder="Caută firmă, CUI, tel, email..."
                    className="w-full tahoe-card-inner rounded-full pl-8 pr-7 py-1.5 text-xs text-white border border-white/15"
                  />
                  {clientSearch && (
                    <button
                      type="button"
                      onClick={() => setClientSearch('')}
                      aria-label="Șterge căutarea"
                      title="Șterge căutarea"
                      className="absolute right-2 top-1/2 -translate-y-1/2 p-0.5 rounded-full text-white/50 hover:text-white cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>

                {/* Custom Country Filter with SVG Flags (Fără emoji) */}
                <div ref={countryFilterRef} className="relative shrink-0">
                  <button
                    type="button"
                    data-testid="clients-country-filter-btn"
                    aria-label="Filtrează după țară"
                    aria-expanded={countryFilterOpen}
                    aria-haspopup="listbox"
                    onClick={() => setCountryFilterOpen((prev) => !prev)}
                    className="tahoe-card-inner rounded-full px-3 py-1.5 text-xs font-bold text-white border border-white/15 inline-flex items-center gap-1.5 cursor-pointer hover:border-white/30 transition whitespace-nowrap"
                  >
                    {clientsCountryFilter === 'ALL' ? (
                      <>
                        <Globe2 className="w-3.5 h-3.5 text-[#64D2FF] shrink-0" />
                        <span>Toate ({clientsList.length})</span>
                      </>
                    ) : (
                      <>
                        <CountrySvgFlag
                          code={clientsCountryFilter}
                          className="w-4 h-[11px] rounded-[2px] shrink-0 ring-1 ring-black/15"
                        />
                        <span>
                          {clientsCountryFilter} ({clientCountryCounts.get(clientsCountryFilter) || 0})
                        </span>
                      </>
                    )}
                    <ChevronDown
                      className={`w-3.5 h-3.5 text-white/60 shrink-0 transition-transform duration-150 ${
                        countryFilterOpen ? 'rotate-180' : ''
                      }`}
                    />
                  </button>

                  {countryFilterOpen && (
                    <div
                      role="listbox"
                      data-testid="clients-country-filter-menu"
                      aria-label="Țări clienți"
                      className="tahoe-glass-elevated absolute right-0 sm:left-0 mt-1.5 w-52 rounded-2xl border border-white/15 shadow-2xl p-1.5 space-y-0.5 z-50 max-h-[280px] overflow-y-auto overscroll-contain"
                    >
                      <button
                        type="button"
                        role="option"
                        aria-selected={clientsCountryFilter === 'ALL'}
                        onClick={() => {
                          setClientsCountryFilter('ALL');
                          setCountryFilterOpen(false);
                        }}
                        className={`w-full px-2.5 py-1.5 rounded-xl text-xs font-bold flex items-center justify-between gap-2 cursor-pointer transition ${
                          clientsCountryFilter === 'ALL'
                            ? 'bg-[#0A84FF] text-white'
                            : 'text-white/90 hover:bg-white/10'
                        }`}
                      >
                        <span className="inline-flex items-center gap-2 min-w-0">
                          <Globe2 className="w-3.5 h-3.5 shrink-0" />
                          <span>Toate țările</span>
                        </span>
                        <span className="text-[10.5px] opacity-80 tabular-nums">
                          {clientsList.length}
                        </span>
                      </button>

                      {clientCountries.map((cc) => {
                        const isSel = clientsCountryFilter === cc;
                        const count = clientCountryCounts.get(cc) || 0;
                        return (
                          <button
                            key={cc}
                            type="button"
                            role="option"
                            data-testid={`country-option-${cc}`}
                            aria-selected={isSel}
                            onClick={() => {
                              setClientsCountryFilter(cc);
                              setCountryFilterOpen(false);
                            }}
                            className={`w-full px-2.5 py-1.5 rounded-xl text-xs font-bold flex items-center justify-between gap-2 cursor-pointer transition ${
                              isSel
                                ? 'bg-[#0A84FF] text-white'
                                : 'text-white/90 hover:bg-white/10'
                            }`}
                          >
                            <span className="inline-flex items-center gap-2 min-w-0">
                              <CountrySvgFlag
                                code={cc}
                                className="w-4 h-[11px] rounded-[2px] shrink-0 ring-1 ring-black/15"
                              />
                              <span className="truncate">
                                {cc} · {getCountryDisplayName(cc)}
                              </span>
                            </span>
                            <span className="inline-flex items-center gap-1.5 shrink-0 tabular-nums text-[10.5px] opacity-85">
                              <span>{count}</span>
                              {isSel && <Check className="w-3 h-3 shrink-0" />}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>

                {/* Comutator: Carduri / Listă (identic cu Flotă) */}
                <ViewModeToggle
                  value={clientsViewMode}
                  onChange={setClientsViewMode}
                  ariaLabel="Mod afișare clienți"
                />

                <ImportSpreadsheetButton
                  onClick={() => setImportModalEntity('clients')}
                  iconOnly
                  title="Importă clienți din Excel (.xlsx) sau CSV"
                />

                <ExportExcelButton
                  onClick={() => handleExportClientsExcel(sortedClients)}
                  count={sortedClients.length}
                  iconOnly
                  disabled={sortedClients.length === 0}
                />

                <button
                  type="button"
                  onClick={() =>
                    setEditingClient({
                      id: `cli-${Date.now()}`,
                      name: '',
                      countryCode: 'RO',
                      vatCode: '',
                      defaultFromCity: '',
                      defaultToCity: '',
                      defaultTemp: 0,
                      defaultLdm: 0,
                      defaultWeightTons: 0,
                      cargoCategory: '',
                      contactPerson: '',
                      email: '',
                      phone: '',
                      website: '',
                      paymentTermDays: 30,
                      regCom: '',
                      administrator: '',
                      address: '',
                      workLocations: [],
                    })
                  }
                  className="hidden sm:flex px-3 py-1.5 rounded-full bg-[#0A84FF] hover:bg-[#0070e0] text-white text-xs font-extrabold items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
                >
                  <Plus className="w-3.5 h-3.5 shrink-0" />
                  <span>Adaugă Client</span>
                </button>
              </div>
            </div>
          </div>

          {clientsSelection.selectedCount > 0 && (
            <div className="px-3 sm:px-4 pt-3">
              <BulkActionBar
                selectedCount={clientsSelection.selectedCount}
                totalFilteredCount={sortedClients.length}
                onSelectAllFiltered={clientsSelection.selectAllFiltered}
                onClearSelection={clientsSelection.clearSelection}
                onBulkExport={() => handleExportClientsExcel(selectedClientItems)}
                onBulkEdit={() => {
                  setBulkClientCountry('');
                  setBulkClientPayTerm('');
                  setShowBulkEditClients(true);
                }}
                onBulkDelete={() => setShowBulkDeleteClients(true)}
                itemNounSingular="client selectat"
                itemNounPlural="clienți selectați"
              />
            </div>
          )}

          {clientsViewMode === 'cards' ? (
            <div className="p-3 sm:p-4 tps-uw-auto-cards-grid grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
              {visibleClients.length === 0 && (
                <div className="col-span-full py-10 text-center text-sm text-white/60">
                  Niciun client nu corespunde filtrelor curente.
                </div>
              )}
              {visibleClients.map((cli, idx) => {
                const selected = clientsSelection.isSelected(cli.id);
                const cleanActivity = cli.cargoCategory
                  ? cli.cargoCategory.replace(/\s*\([+-]?\d+\s*°C\)/gi, '').trim()
                  : '';
                return (
                  <div
                    key={cli.id}
                    role="button"
                    tabIndex={0}
                    onClick={() => setViewingClient(cli)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        setViewingClient(cli);
                      }
                    }}
                    className={`tahoe-card-inner rounded-[20px] p-4 border transition cursor-pointer flex flex-col justify-between gap-3 text-left ${selected
                      ? 'border-[#0A84FF] bg-[#0A84FF]/10'
                      : 'border-white/12 hover:border-[#0A84FF]/55 hover:bg-[#0A84FF]/5'
                      }`}
                  >
                    <div className="space-y-2.5">
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-2 flex-wrap">
                          <BulkCheckbox
                            checked={selected}
                            onChange={() => clientsSelection.toggleOne(cli.id)}
                            ariaLabel={`Selectează ${cli.name}`}
                          />
                          <span className="px-2 py-0.5 rounded-full bg-white/10 text-white/75 text-[10.5px] font-bold tabular-nums">
                            #{clientsStartIdx + idx + 1}
                          </span>
                          <CountryFlagBadge code={cli.countryCode} plain />
                          <span className="font-bold text-white/85 text-[11px] tabular-nums">
                            {cli.vatCode}
                          </span>
                          {(() => {
                            const vatInfo = resolveClientVatStatus(cli);
                            return (
                              <span
                                className={`text-[10px] font-bold tabular-nums ${
                                  vatInfo.status === 'da'
                                    ? 'text-[#30D158]'
                                    : vatInfo.status === 'nu'
                                      ? 'text-[#FF9F0A]'
                                      : 'text-white/50'
                                }`}
                                title={vatInfo.title}
                              >
                                {vatInfo.label}
                              </span>
                            );
                          })()}
                        </div>
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            data-testid={`client-refresh-${cli.id}`}
                            disabled={Boolean(refreshingClientIds[cli.id])}
                            onClick={(e) => {
                              e.stopPropagation();
                              void handleRefreshClientRow(cli);
                            }}
                            className={`p-1.5 rounded-full tahoe-btn-secondary transition ${refreshingClientIds[cli.id]
                              ? 'text-[#0A84FF] opacity-80 cursor-wait'
                              : 'text-[#30D158] hover:text-white cursor-pointer'
                              }`}
                            title="Reactualizează datele oficiale (Contact, Admin, Telefon, E-mail, Sediu)"
                            aria-label={`Reactualizează datele ${cli.name}`}
                          >
                            <RefreshCw
                              className={`w-3.5 h-3.5 ${refreshingClientIds[cli.id] ? 'animate-spin' : ''}`}
                            />
                          </button>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setVerifyingClientState({
                                client: cli,
                                autoVerifyOnOpen: true,
                              });
                            }}
                            className="p-1.5 rounded-full tahoe-btn-secondary text-[#64D2FF] hover:text-white cursor-pointer transition"
                            title={(cli.countryCode || 'RO').toUpperCase() === 'RO' ? 'Analiză firmă (ANAF, Bilanțuri, Altman Z, ONRC, Just.ro)' : `Analiză firmă (${cli.countryCode || 'UE'}, VIES & Registru Oficial)`}
                            aria-label={`Analiză firmă ${cli.name}`}
                          >
                            <ChartNoAxesCombined className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setEditingClient({ ...cli });
                            }}
                            className="p-1.5 rounded-full tahoe-btn-secondary text-white/80 hover:text-white cursor-pointer transition"
                            title="Editează client"
                            aria-label={`Editează ${cli.name}`}
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleDeleteClient(cli.id, cli.name);
                            }}
                            className="p-1.5 rounded-full tahoe-btn-secondary text-white/75 hover:text-rose-400 cursor-pointer transition"
                            title="Șterge client"
                            aria-label={`Șterge ${cli.name}`}
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>

                      <div>
                        <div className="font-extrabold text-white text-sm leading-snug">
                          {cli.name}
                        </div>
                        {cleanActivity && (
                          <div className="text-[11px] text-white/60 mt-0.5 line-clamp-1">
                            {cleanActivity}
                          </div>
                        )}
                      </div>

                      <div className="rounded-xl bg-white/5 px-3 py-2 border border-white/10 space-y-1 text-[11px]">
                        <div className="flex items-center gap-1.5 text-white font-semibold truncate">
                          <User className="w-3 h-3 text-[#64D2FF] shrink-0" />
                          <span className="truncate">
                            {cli.contactPerson ||
                              cli.administrator ||
                              cli.verificationSummary?.administratorNames?.join(', ') ||
                              '—'}
                          </span>
                        </div>
                        <div className="flex items-center gap-1.5 text-[#64D2FF] truncate">
                          <Mail className="w-3 h-3 shrink-0" />
                          <span className="truncate">{cli.email || '—'}</span>
                        </div>
                        <div className="flex items-center gap-1.5 text-white/75 tabular-nums truncate">
                          <Phone className="w-3 h-3 text-[#30D158] shrink-0" />
                          <span className="truncate">{cli.phone || '—'}</span>
                        </div>
                        {(() => {
                          const site = formatClientWebsiteLink(cli.website);
                          if (!site) return null;
                          return (
                            <a
                              href={site.href}
                              target="_blank"
                              rel="noopener noreferrer"
                              onClick={(e) => e.stopPropagation()}
                              className="flex items-center gap-1.5 text-[#64D2FF] hover:underline truncate"
                            >
                              <Globe2 className="w-3 h-3 shrink-0" />
                              <span className="truncate">{site.label}</span>
                            </a>
                          );
                        })()}
                      </div>
                    </div>

                    <div className="flex items-center justify-between gap-2 pt-1 border-t border-white/10 text-[11px] text-white/65">
                      <span className="tabular-nums">
                        Scadență: {cli.paymentTermDays ?? 30} zile
                      </span>
                      <div className="flex items-center gap-2 shrink-0">
                        {(() => {
                          const riskInfo = resolveClientRiskPresentation(cli);
                          if (!riskInfo) {
                            return (
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setVerifyingClientState({
                                    client: cli,
                                    autoVerifyOnOpen: true,
                                  });
                                }}
                                className="text-[#64D2FF] font-bold hover:underline cursor-pointer"
                              >
                                {(cli.countryCode || 'RO').toUpperCase() === 'RO' ? 'Analiză firmă' : 'Analiză UE'}
                              </button>
                            );
                          }
                          return (
                            <span
                              title={riskInfo.tooltip}
                              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-extrabold border tabular-nums ${
                                riskInfo.tone === 'rose'
                                  ? 'bg-rose-500/15 border-rose-500/35 text-rose-300'
                                  : riskInfo.tone === 'amber'
                                    ? 'bg-amber-500/15 border-amber-500/35 text-amber-300'
                                    : 'bg-emerald-500/15 border-emerald-500/35 text-emerald-300'
                              }`}
                            >
                              <span
                                className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                                  riskInfo.tone === 'rose'
                                    ? 'bg-[#FF453A]'
                                    : riskInfo.tone === 'amber'
                                      ? 'bg-[#FF9F0A]'
                                      : 'bg-[#30D158]'
                                }`}
                              />
                              <span>{riskInfo.grade} · {riskInfo.score}</span>
                            </span>
                          );
                        })()}
                        <span className="text-[#64D2FF] font-bold inline-flex items-center gap-1 shrink-0">
                          <Eye className="w-3 h-3" />
                          Detalii
                        </span>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className={TAHOE_TABLE_SCROLL_CLASS}>
              <table className="w-full text-left" style={TAHOE_TABLE_STYLE}>
                <thead>
                  <tr>
                    <CheckboxTh
                      checked={clientsSelection.isAllVisibleSelected}
                      indeterminate={clientsSelection.isSomeVisibleSelected}
                      onChange={clientsSelection.toggleAllVisible}
                      ariaLabel="Selectează toți clienții de pe pagină"
                    />
                    <SortableTh label="#" sort={null} align="center" className="w-8 !px-1.5" />
                    <SortableTh
                      label="Companie Client"
                      sortKey="name"
                      sort={clientSort}
                      onToggle={(k) => setClientSort((p) => toggleSortState(p, k))}
                      className="!px-1.5"
                    />
                    <SortableTh
                      label="Țară & CUI / VAT"
                      sortKey="vat"
                      sort={clientSort}
                      onToggle={(k) => setClientSort((p) => toggleSortState(p, k))}
                      className="!px-1.5"
                    />
                    <SortableTh
                      label="Contact & Telefon"
                      sortKey="contact"
                      sort={clientSort}
                      onToggle={(k) => setClientSort((p) => toggleSortState(p, k))}
                      className="!px-1.5"
                    />
                    <SortableTh
                      label="E-mail"
                      sortKey="email"
                      sort={clientSort}
                      onToggle={(k) => setClientSort((p) => toggleSortState(p, k))}
                      className="!px-1.5"
                    />
                    <SortableTh
                      label="Scadență"
                      sortKey="rate"
                      sort={clientSort}
                      onToggle={(k) => setClientSort((p) => toggleSortState(p, k))}
                      className="!px-1.5"
                    />
                    <SortableTh
                      label="Risc"
                      sortKey="rating"
                      sort={clientSort}
                      onToggle={(k) => setClientSort((p) => toggleSortState(p, k))}
                      className="!px-1.5"
                    />
                    <SortableTh label="Acțiuni" sort={null} align="center" className="!px-1.5" />
                  </tr>
                </thead>
                <tbody>
                  {visibleClients.length === 0 && (
                    <tr>
                      <td colSpan={9} className="px-4 py-8 text-center text-white/60 text-sm">
                        Niciun client nu corespunde filtrelor curente.
                      </td>
                    </tr>
                  )}
                  {visibleClients.map((cli, idx) => {
                    const selected = clientsSelection.isSelected(cli.id);
                    const cleanActivity = cli.cargoCategory
                      ? cli.cargoCategory.replace(/\s*\([+-]?\d+\s*°C\)/gi, '').trim()
                      : '';
                    const contactName = (
                      cli.contactPerson ||
                      cli.administrator ||
                      cli.verificationSummary?.administratorNames?.join(', ') ||
                      ''
                    ).trim();
                    const phoneStr = (cli.phone || '').trim();
                    const vatInfo = resolveClientVatStatus(cli);
                    return (
                      <tr
                        key={cli.id}
                        onClick={() => setViewingClient(cli)}
                        className="cursor-pointer transition hover:bg-[#0A84FF]/10"
                        style={getTahoeRowStyle(idx, selected)}
                        title="Click pentru detalii complete client"
                      >
                        <td className="px-1.5 text-center" style={TAHOE_CELL_BORDER_STYLE}>
                          <BulkCheckbox
                            checked={selected}
                            onChange={() => clientsSelection.toggleOne(cli.id)}
                            ariaLabel={`Selectează ${cli.name}`}
                          />
                        </td>
                        <td
                          className="px-1.5 text-center text-white/50 font-semibold whitespace-nowrap"
                          style={TAHOE_CELL_BORDER_STYLE}
                        >
                          {clientsStartIdx + idx + 1}
                        </td>
                        <td
                          className="px-1.5 max-w-[205px]"
                          style={TAHOE_CELL_BORDER_STYLE}
                        >
                          <div className="font-bold text-white text-[12.5px] leading-tight truncate">
                            {cli.name}
                          </div>
                          {cleanActivity && (
                            <div className="text-[10.5px] text-white/60 leading-tight truncate">
                              {cleanActivity}
                            </div>
                          )}
                        </td>
                        <td
                          className="px-1.5 whitespace-nowrap"
                          style={TAHOE_CELL_BORDER_STYLE}
                        >
                          <div className="inline-flex items-center gap-1.5">
                            <CountryFlagBadge code={cli.countryCode} plain />
                            <span className="font-bold text-white text-[12px] tabular-nums">{cli.vatCode}</span>
                          </div>
                          <div
                            className={`text-[10px] font-bold leading-tight mt-0.5 tabular-nums ${
                              vatInfo.status === 'da'
                                ? 'text-[#30D158]'
                                : vatInfo.status === 'nu'
                                  ? 'text-[#FF9F0A]'
                                  : 'text-white/50'
                            }`}
                            title={vatInfo.title}
                          >
                            {vatInfo.label}
                          </div>
                        </td>
                        <td
                          className="px-1.5 max-w-[175px]"
                          style={TAHOE_CELL_BORDER_STYLE}
                          title={contactName || phoneStr || undefined}
                        >
                          {contactName && (
                            <div className="font-semibold text-white text-[12px] leading-tight truncate">
                              {contactName}
                            </div>
                          )}
                          {phoneStr ? (
                            <div
                              className={`${
                                contactName
                                  ? 'text-[11px] text-white/75 mt-0.5'
                                  : 'text-[12px] text-white/85'
                              } font-semibold tabular-nums leading-tight truncate`}
                            >
                              {phoneStr}
                            </div>
                          ) : (
                            !contactName && <div className="text-[12px] text-white/45">—</div>
                          )}
                        </td>
                        <td
                          className="px-1.5 max-w-[155px]"
                          style={TAHOE_CELL_BORDER_STYLE}
                        >
                          <div className="text-[11.5px] text-[#64D2FF] font-semibold leading-tight truncate">
                            {cli.email || (cli.website ? '' : '—')}
                          </div>
                          {(() => {
                            const site = formatClientWebsiteLink(cli.website);
                            if (!site) return null;
                            return (
                              <a
                                href={site.href}
                                target="_blank"
                                rel="noopener noreferrer"
                                onClick={(e) => e.stopPropagation()}
                                title={site.href}
                                className="inline-flex items-center gap-1 max-w-full text-[10.5px] text-white/65 hover:text-[#64D2FF] hover:underline leading-tight truncate mt-0.5"
                              >
                                <Globe2 className="w-2.5 h-2.5 shrink-0" />
                                <span className="truncate">{site.label}</span>
                              </a>
                            );
                          })()}
                        </td>
                        <td
                          className="px-1.5 whitespace-nowrap text-xs font-semibold text-white/80 tabular-nums"
                          style={TAHOE_CELL_BORDER_STYLE}
                        >
                          {cli.paymentTermDays ?? 30} zile
                        </td>
                        <td
                          className="px-1.5 whitespace-nowrap"
                          style={TAHOE_CELL_BORDER_STYLE}
                        >
                          {(() => {
                            const riskInfo = resolveClientRiskPresentation(cli);
                            if (!riskInfo) {
                              return (
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setVerifyingClientState({
                                      client: cli,
                                      autoVerifyOnOpen: true,
                                    });
                                  }}
                                  className="px-2 py-0.5 rounded-full tahoe-btn-secondary text-[10.5px] font-bold text-[#64D2FF] cursor-pointer"
                                >
                                  {(cli.countryCode || 'RO').toUpperCase() === 'RO' ? 'Analiză firmă' : 'Analiză UE'}
                                </button>
                              );
                            }
                            return (
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setVerifyingClientState({
                                    client: cli,
                                    autoVerifyOnOpen: false,
                                  });
                                }}
                                title={riskInfo.tooltip}
                                className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10.5px] font-extrabold border tabular-nums cursor-pointer transition hover:opacity-90 ${
                                  riskInfo.tone === 'rose'
                                    ? 'bg-rose-500/15 border-rose-500/35 text-rose-300'
                                    : riskInfo.tone === 'amber'
                                      ? 'bg-amber-500/15 border-amber-500/35 text-amber-300'
                                      : 'bg-emerald-500/15 border-emerald-500/35 text-emerald-300'
                                }`}
                              >
                                <span
                                  className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                                    riskInfo.tone === 'rose'
                                      ? 'bg-[#FF453A]'
                                      : riskInfo.tone === 'amber'
                                        ? 'bg-[#FF9F0A]'
                                        : 'bg-[#30D158]'
                                  }`}
                                />
                                <span>{riskInfo.grade}</span>
                              </button>
                            );
                          })()}
                        </td>
                        <td
                          className="px-1.5 whitespace-nowrap text-center"
                          style={TAHOE_CELL_BORDER_STYLE}
                        >
                          <div className="inline-flex items-center gap-0.5">
                            <button
                              type="button"
                              data-testid={`client-refresh-${cli.id}`}
                              disabled={Boolean(refreshingClientIds[cli.id])}
                              onClick={(e) => {
                                e.stopPropagation();
                                void handleRefreshClientRow(cli);
                              }}
                              className={`p-1.5 rounded-full tahoe-btn-secondary inline-flex items-center justify-center transition ${refreshingClientIds[cli.id]
                                ? 'text-[#0A84FF] opacity-80 cursor-wait'
                                : 'text-[#30D158] hover:text-white cursor-pointer'
                                }`}
                              title="Reactualizează datele oficiale (Contact, Admin, Telefon, E-mail, Sediu)"
                              aria-label={`Reactualizează datele ${cli.name}`}
                            >
                              <RefreshCw
                                className={`w-3.5 h-3.5 ${refreshingClientIds[cli.id] ? 'animate-spin' : ''}`}
                              />
                            </button>
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setVerifyingClientState({
                                  client: cli,
                                  autoVerifyOnOpen: true,
                                });
                              }}
                              className="p-1.5 rounded-full tahoe-btn-secondary text-[#64D2FF] hover:text-white inline-flex items-center justify-center cursor-pointer transition"
                              title={(cli.countryCode || 'RO').toUpperCase() === 'RO' ? 'Analiză firmă (ANAF, Bilanțuri, Altman Z, ONRC, Just.ro)' : `Analiză firmă (${cli.countryCode || 'UE'}, VIES & Registru Oficial)`}
                              aria-label={`Analiză firmă ${cli.name}`}
                            >
                              <ChartNoAxesCombined className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setViewingClient(cli);
                              }}
                              className="p-1.5 rounded-full tahoe-btn-secondary text-white/80 hover:text-white inline-flex items-center justify-center cursor-pointer transition"
                              title="Vezi detalii client"
                              aria-label={`Detalii ${cli.name}`}
                            >
                              <Eye className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setEditingClient({ ...cli });
                              }}
                              className="p-1.5 rounded-full tahoe-btn-secondary text-white/80 hover:text-white inline-flex items-center justify-center cursor-pointer transition"
                              title="Editează client"
                              aria-label={`Editează ${cli.name}`}
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                handleDeleteClient(cli.id, cli.name);
                              }}
                              className="p-1.5 rounded-full tahoe-btn-secondary text-white/75 hover:text-rose-400 inline-flex items-center justify-center cursor-pointer transition"
                              title="Șterge client"
                              aria-label={`Șterge ${cli.name}`}
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}

          <ListPaginationBar
            total={clientsTotal}
            startIdx={clientsStartIdx}
            endIdx={clientsEndIdx}
            pageSize={clientsPageSize}
            onPageSizeChange={setClientsPageSize}
            page={clientsSafePage}
            totalPages={clientsPageCount}
            onPageChange={setClientsPage}
            unfilteredTotal={clientsList.length}
            unfilteredLabel="total clienți"
          />
        </div>
      )}

      {/* =====================================================================
          SECTION 4: INVOICING, PROFITABILITY & PRINTABLE CMR / INVOICE
      ====================================================================== */}
      {section === 'invoicing' && (
        <div className="tahoe-glass rounded-[24px] sm:rounded-[28px] overflow-hidden">
          <div className="p-3 sm:p-4 border-b border-white/10 space-y-2.5">
            <div className="flex flex-col sm:flex-row sm:flex-wrap sm:items-center sm:justify-between gap-2 sm:gap-3">
              <h2 className="text-sm font-bold text-white flex items-center gap-1.5 sm:gap-2">
                <Receipt className="w-4 h-4 text-emerald-400 shrink-0" />
                <span className="sm:hidden">Facturare &amp; CMR ({invoicesTotal})</span>
                <span className="hidden sm:inline">
                  Facturare Curse ({invoicesTotal}) · Venit Grupaj, Marjă Netă &amp; CMR / Factură PDF
                </span>
              </h2>

              <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
                <div className="relative flex-1 min-w-[175px] sm:w-52 sm:flex-initial">
                  <Search className="w-3.5 h-3.5 text-white/50 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={invoiceSearch}
                    onChange={(e) => setInvoiceSearch(e.target.value)}
                    placeholder="Caută factură, client, rută..."
                    className="w-full tahoe-card-inner rounded-full pl-8 pr-3.5 py-1.5 text-xs text-white border border-white/15"
                  />
                </div>

                <select
                  aria-label="Filtrează facturile după status"
                  value={invoiceStatusFilter}
                  onChange={(e) => setInvoiceStatusFilter(e.target.value)}
                  className="tahoe-card-inner rounded-full px-3 py-1.5 text-xs font-bold text-white border border-white/15 cursor-pointer"
                >
                  <option value="ALL">Toate ({invoices.length})</option>
                  <option value="ISSUED">Emise</option>
                  <option value="READY">Gata de facturare</option>
                </select>

                <ViewModeToggle
                  value={invoicesViewMode}
                  onChange={setInvoicesViewMode}
                  ariaLabel="Mod afișare facturi"
                />

                <ExportExcelButton
                  onClick={() => handleExportInvoicesExcel(sortedInvoices)}
                  count={sortedInvoices.length}
                  disabled={sortedInvoices.length === 0}
                />
              </div>
            </div>
          </div>

          {invoicesSelection.selectedCount > 0 && (
            <div className="px-3 sm:px-4 pt-3">
              <BulkActionBar
                selectedCount={invoicesSelection.selectedCount}
                totalFilteredCount={sortedInvoices.length}
                onSelectAllFiltered={invoicesSelection.selectAllFiltered}
                onClearSelection={invoicesSelection.clearSelection}
                onBulkExport={() => handleExportInvoicesExcel(selectedInvoiceItems)}
                onBulkEdit={() => {
                  setBulkInvoiceStatus('KEEP');
                  setBulkInvoiceTrailerId('');
                  setShowBulkEditInvoices(true);
                }}
                onBulkDelete={() => setShowBulkDeleteInvoices(true)}
                itemNounSingular="factură selectată"
                itemNounPlural="facturi selectate"
              />
            </div>
          )}

          {invoicesViewMode === 'cards' ? (
            <div className="p-3 sm:p-4 tps-uw-auto-cards-grid grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
              {visibleInvoices.length === 0 && (
                <div className="col-span-full py-10 text-center text-sm text-white/60">
                  Nicio factură nu corespunde filtrelor curente.
                </div>
              )}
              {visibleInvoices.map((inv, idx) => {
                const trObj =
                  trailers.find((t) => t.id === inv.trailerId) || trailers[0];
                const trPlate = trObj.tractorId.split(' (')[0];
                const isReady = inv.status === 'Gata de facturare (CMR Semnat)';
                const selected = invoicesSelection.isSelected(inv.invoiceNo);
                return (
                  <div
                    key={inv.invoiceNo}
                    role="button"
                    tabIndex={0}
                    onClick={() => setViewingInvoice(inv)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        setViewingInvoice(inv);
                      }
                    }}
                    className={`tahoe-card-inner rounded-[20px] p-4 border transition cursor-pointer flex flex-col justify-between gap-3 text-left ${selected
                      ? 'border-[#0A84FF] bg-[#0A84FF]/10'
                      : 'border-white/12 hover:border-[#0A84FF]/55 hover:bg-[#0A84FF]/5'
                      }`}
                  >
                    <div className="space-y-2.5">
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-2 flex-wrap">
                          <BulkCheckbox
                            checked={selected}
                            onChange={() => invoicesSelection.toggleOne(inv.invoiceNo)}
                            ariaLabel={`Selectează factura ${inv.invoiceNo}`}
                          />
                          <span className="px-2 py-0.5 rounded-full bg-white/10 text-white/75 text-[10.5px] font-bold tabular-nums">
                            #{invoicesStartIdx + idx + 1}
                          </span>
                          <span className="font-extrabold text-white text-xs tabular-nums">
                            {inv.invoiceNo}
                          </span>
                          <span className="text-[10.5px] font-bold text-[#64D2FF]">
                            {inv.tripRef}
                          </span>
                        </div>
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-bold border shrink-0 ${isReady
                            ? 'bg-[#FF9F0A]/15 text-[#FF9F0A] border-[#FF9F0A]/30'
                            : 'bg-[#30D158]/15 text-[#30D158] border-[#30D158]/30'
                            }`}
                        >
                          {isReady ? 'Gata facturare' : 'Emisă'}
                        </span>
                      </div>

                      <div>
                        <div className="font-extrabold text-white text-sm leading-snug">
                          {inv.client}
                        </div>
                        <div className="text-[11px] text-white/70 mt-0.5">
                          <span className="font-bold text-white/90">{trPlate} + {inv.trailerId}</span> · {inv.route}
                        </div>
                      </div>

                      <div className="grid grid-cols-3 gap-1.5 text-[11px] tabular-nums">
                        <div className="rounded-xl bg-white/5 p-2 border border-white/10">
                          <div className="text-[10px] text-white/55">Venit</div>
                          <div className="font-extrabold text-white whitespace-nowrap">{inv.revenueEur}&#160;€</div>
                        </div>
                        <div className="rounded-xl bg-white/5 p-2 border border-white/10">
                          <div className="text-[10px] text-white/55">Grupaj</div>
                          <div className="font-extrabold text-[#30D158] whitespace-nowrap">+{inv.groupageBonusEur}&#160;€</div>
                        </div>
                        <div className="rounded-xl bg-white/5 p-2 border border-white/10">
                          <div className="text-[10px] text-white/55">Profit Net</div>
                          <div className="font-extrabold text-[#30D158] whitespace-nowrap">
                            +{inv.netProfitEur}&#160;€ <span className="text-[10px] font-bold">({inv.marginPct}%)</span>
                          </div>
                        </div>
                      </div>
                    </div>

                    <div
                      onClick={(e) => e.stopPropagation()}
                      className="pt-2 border-t border-white/10 flex flex-wrap items-center gap-1.5"
                    >
                      <button
                        type="button"
                        onClick={() => {
                          const parts = inv.route.split(' → ');
                          const matchedClient = findMatchingClientForInvoice(inv.client);
                          setPrintableDoc({
                            docType: 'CMR',
                            referenceNo: inv.tripRef,
                            clientName: inv.client,
                            clientVat: matchedClient?.vatCode,
                            clientCountry: matchedClient?.countryCode,
                            fromCity: parts[0] || 'Oradea',
                            toCity: parts[parts.length - 1] || 'Rotterdam',
                            cargoDesc: 'Partidă Frigo Bi-Temp (FTL + Grupaj)',
                            ldm: trObj.occupiedLdm,
                            weightTons: trObj.currentWeightTons,
                            tempRegime: `Z1: ${trObj.zone1Temp}°C / Z2: +${trObj.zone2Temp}°C`,
                            tractorPlate: trPlate,
                            trailerPlate: trObj.id,
                            driverName: trObj.driver1.name,
                            revenueEur: inv.revenueEur,
                          });
                        }}
                        title="Deschide CMR"
                        className="px-2.5 py-1 rounded-full tahoe-btn-secondary text-white/85 hover:text-white font-semibold text-[11px] flex items-center gap-1 cursor-pointer"
                      >
                        <FileCheck2 className="w-3 h-3" />
                        <span>CMR</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          const parts = inv.route.split(' → ');
                          const matchedClient = findMatchingClientForInvoice(inv.client);
                          setPrintableDoc({
                            docType: 'INVOICE',
                            referenceNo: inv.invoiceNo.replace('BTS-2026-', ''),
                            clientName: inv.client,
                            clientVat: matchedClient?.vatCode,
                            clientCountry: matchedClient?.countryCode,
                            fromCity: parts[0] || 'Oradea',
                            toCity: parts[parts.length - 1] || 'Rotterdam',
                            cargoDesc: 'Transport internațional marfă + Grupaj',
                            ldm: trObj.occupiedLdm,
                            weightTons: trObj.currentWeightTons,
                            tempRegime: `Z1: ${trObj.zone1Temp}°C / Z2: +${trObj.zone2Temp}°C`,
                            tractorPlate: trPlate,
                            trailerPlate: trObj.id,
                            driverName: trObj.driver1.name,
                            revenueEur: inv.revenueEur,
                          });
                        }}
                        title="Printează"
                        aria-label={`Printează ${inv.invoiceNo}`}
                        className="p-1.5 rounded-full tahoe-btn-secondary text-white/80 hover:text-white inline-flex items-center justify-center cursor-pointer transition"
                      >
                        <Printer className="w-3.5 h-3.5" />
                      </button>

                      <button
                        type="button"
                        onClick={() => setViewingInvoice(inv)}
                        title={
                          uitCodes[inv.invoiceNo]?.trim()
                            ? `Cod UIT RO e-Transport: ${uitCodes[inv.invoiceNo]}`
                            : 'Detalii, Emitere, XML & Cod UIT'
                        }
                        className="px-2.5 py-1 rounded-full tahoe-btn-secondary text-white/80 hover:text-white font-semibold text-[11px] flex items-center gap-1 cursor-pointer"
                      >
                        {uitCodes[inv.invoiceNo]?.trim() ? (
                          <>
                            <Check className="w-3 h-3 text-[#30D158]" aria-hidden="true" />
                            <span>UIT Configurat</span>
                          </>
                        ) : (
                          <span>+ UIT</span>
                        )}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className={TAHOE_TABLE_SCROLL_CLASS}>
              <table className="w-full text-left" style={TAHOE_TABLE_STYLE}>
                <thead>
                  <tr>
                    <CheckboxTh
                      checked={invoicesSelection.isAllVisibleSelected}
                      indeterminate={invoicesSelection.isSomeVisibleSelected}
                      onChange={invoicesSelection.toggleAllVisible}
                      ariaLabel="Selectează toate facturile de pe pagină"
                    />
                    <SortableTh label="#" sort={null} align="center" className="w-8" />
                    <SortableTh
                      label="Factură"
                      sortKey="invoiceNo"
                      sort={invoiceSort}
                      onToggle={(k) => setInvoiceSort((p) => toggleSortState(p, k))}
                    />
                    <SortableTh
                      label="Client"
                      sortKey="client"
                      sort={invoiceSort}
                      onToggle={(k) => setInvoiceSort((p) => toggleSortState(p, k))}
                    />
                    <SortableTh
                      label="Ansamblu & Rută"
                      sortKey="route"
                      sort={invoiceSort}
                      onToggle={(k) => setInvoiceSort((p) => toggleSortState(p, k))}
                    />
                    <SortableTh
                      label="Venit (Grupaj)"
                      sortKey="revenue"
                      sort={invoiceSort}
                      onToggle={(k) => setInvoiceSort((p) => toggleSortState(p, k))}
                      align="right"
                    />
                    <SortableTh
                      label="Cost"
                      sortKey="costs"
                      sort={invoiceSort}
                      onToggle={(k) => setInvoiceSort((p) => toggleSortState(p, k))}
                      align="right"
                    />
                    <SortableTh
                      label="Profit Net"
                      sortKey="profit"
                      sort={invoiceSort}
                      onToggle={(k) => setInvoiceSort((p) => toggleSortState(p, k))}
                      align="right"
                    />
                    <SortableTh label="Documente & Acțiuni" sort={null} align="right" />
                  </tr>
                </thead>
                <tbody>
                  {visibleInvoices.length === 0 && (
                    <tr>
                      <td colSpan={9} className="py-10 text-center text-white/60">
                        Nicio factură nu corespunde filtrelor curente.
                      </td>
                    </tr>
                  )}
                  {visibleInvoices.map((inv, idx) => {
                    const trObj =
                      trailers.find((t) => t.id === inv.trailerId) || trailers[0];
                    const trPlate = trObj.tractorId.split(' (')[0];
                    const selected = invoicesSelection.isSelected(inv.invoiceNo);
                    const hasUit = Boolean(uitCodes[inv.invoiceNo]?.trim());
                    return (
                      <tr
                        key={inv.invoiceNo}
                        onClick={() => setViewingInvoice(inv)}
                        className="cursor-pointer transition hover:bg-[#0A84FF]/10"
                        style={getTahoeRowStyle(idx, selected)}
                      >
                        <td className="px-1.5 text-center" style={TAHOE_CELL_BORDER_STYLE}>
                          <BulkCheckbox
                            checked={selected}
                            onChange={() => invoicesSelection.toggleOne(inv.invoiceNo)}
                            ariaLabel={`Selectează factura ${inv.invoiceNo}`}
                          />
                        </td>
                        <td
                          className="px-2 text-center text-white/50 font-semibold tabular-nums"
                          style={TAHOE_CELL_BORDER_STYLE}
                        >
                          {invoicesStartIdx + idx + 1}
                        </td>
                        <td
                          className="px-2 tabular-nums font-bold text-white whitespace-nowrap"
                          style={TAHOE_CELL_BORDER_STYLE}
                        >
                          <div className="leading-tight text-xs">{inv.invoiceNo}</div>
                          <div className="text-[10px] text-blue-400 leading-tight">{inv.tripRef}</div>
                        </td>
                        <td
                          className="px-2 font-medium text-slate-200 max-w-[165px] whitespace-nowrap"
                          style={TAHOE_CELL_BORDER_STYLE}
                        >
                          <div className="truncate text-xs" title={inv.client}>
                            {inv.client}
                          </div>
                        </td>
                        <td
                          className="px-2 whitespace-nowrap max-w-[160px]"
                          style={TAHOE_CELL_BORDER_STYLE}
                        >
                          <div className="tabular-nums font-bold text-white text-xs leading-tight whitespace-nowrap">
                            {trPlate} + {inv.trailerId}
                          </div>
                          <div
                            className="text-[10px] text-slate-400 leading-tight truncate"
                            title={inv.route}
                          >
                            {inv.route}
                          </div>
                        </td>
                        <td
                          className="px-2 tabular-nums text-right whitespace-nowrap"
                          style={TAHOE_CELL_BORDER_STYLE}
                        >
                          <div className="font-bold text-white text-xs leading-tight">
                            {inv.revenueEur}&#160;€
                          </div>
                          <div className="text-[10px] font-semibold text-emerald-400 leading-tight">
                            +{inv.groupageBonusEur}&#160;€ grupaj
                          </div>
                        </td>
                        <td
                          className="px-2 tabular-nums text-slate-300 text-right whitespace-nowrap text-xs"
                          style={TAHOE_CELL_BORDER_STYLE}
                        >
                          -{inv.directCostsEur}&#160;€
                        </td>
                        <td
                          className="px-2 tabular-nums text-right whitespace-nowrap"
                          style={TAHOE_CELL_BORDER_STYLE}
                        >
                          <div className="font-extrabold text-emerald-400 text-xs leading-tight whitespace-nowrap">
                            +{inv.netProfitEur}&#160;€
                          </div>
                          <div className="text-[10px] text-slate-400 leading-tight">
                            ({inv.marginPct}%)
                          </div>
                        </td>
                        <td
                          className="px-2 whitespace-nowrap text-right"
                          style={TAHOE_CELL_BORDER_STYLE}
                          onClick={(e) => e.stopPropagation()}
                        >
                          <div className="inline-flex items-center justify-end gap-1.5 whitespace-nowrap">
                            <button
                              type="button"
                              onClick={() => setViewingInvoice(inv)}
                              className="p-1.5 rounded-full tahoe-btn-secondary text-white/80 hover:text-white inline-flex items-center justify-center cursor-pointer shrink-0 transition"
                              title="Detalii, Emitere, XML & Cod UIT"
                              aria-label={`Detalii ${inv.invoiceNo}`}
                            >
                              <Eye className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                const parts = inv.route.split(' → ');
                                const matchedClient = findMatchingClientForInvoice(inv.client);
                                setPrintableDoc({
                                  docType: 'CMR',
                                  referenceNo: inv.tripRef,
                                  clientName: inv.client,
                                  clientVat: matchedClient?.vatCode,
                                  clientCountry: matchedClient?.countryCode,
                                  fromCity: parts[0] || 'Oradea',
                                  toCity: parts[parts.length - 1] || 'Rotterdam',
                                  cargoDesc: 'Partidă Frigo Bi-Temp (FTL + Grupaj)',
                                  ldm: trObj.occupiedLdm,
                                  weightTons: trObj.currentWeightTons,
                                  tempRegime: `Z1: ${trObj.zone1Temp}°C / Z2: +${trObj.zone2Temp}°C`,
                                  tractorPlate: trPlate,
                                  trailerPlate: trObj.id,
                                  driverName: trObj.driver1.name,
                                  revenueEur: inv.revenueEur,
                                });
                              }}
                              title="Deschide CMR"
                              className="px-2.5 py-1 rounded-full tahoe-btn-secondary text-white/85 hover:text-white font-semibold text-[10.5px] inline-flex items-center gap-1 cursor-pointer shrink-0 transition"
                            >
                              <FileCheck2 className="w-3 h-3" />
                              <span>CMR</span>
                            </button>

                            <button
                              type="button"
                              onClick={() => {
                                const parts = inv.route.split(' → ');
                                const matchedClient = findMatchingClientForInvoice(inv.client);
                                setPrintableDoc({
                                  docType: 'INVOICE',
                                  referenceNo: inv.invoiceNo.replace('BTS-2026-', ''),
                                  clientName: inv.client,
                                  clientVat: matchedClient?.vatCode,
                                  clientCountry: matchedClient?.countryCode,
                                  fromCity: parts[0] || 'Oradea',
                                  toCity: parts[parts.length - 1] || 'Rotterdam',
                                  cargoDesc: 'Transport internațional marfă + Grupaj',
                                  ldm: trObj.occupiedLdm,
                                  weightTons: trObj.currentWeightTons,
                                  tempRegime: `Z1: ${trObj.zone1Temp}°C / Z2: +${trObj.zone2Temp}°C`,
                                  tractorPlate: trPlate,
                                  trailerPlate: trObj.id,
                                  driverName: trObj.driver1.name,
                                  revenueEur: inv.revenueEur,
                                });
                              }}
                              title="Printează"
                              aria-label={`Printează ${inv.invoiceNo}`}
                              className="p-1.5 rounded-full tahoe-btn-secondary text-white/80 hover:text-white inline-flex items-center justify-center cursor-pointer shrink-0 transition"
                            >
                              <Printer className="w-3.5 h-3.5" />
                            </button>

                            <button
                              type="button"
                              onClick={() => setViewingInvoice(inv)}
                              title={
                                hasUit
                                  ? `Cod UIT RO e-Transport: ${uitCodes[inv.invoiceNo]} (click pentru editare)`
                                  : 'Adaugă cod UIT RO e-Transport'
                              }
                              className={`px-2.5 py-1 rounded-full tahoe-btn-secondary text-[10.5px] inline-flex items-center gap-1 cursor-pointer shrink-0 transition ${hasUit
                                ? 'font-bold text-white'
                                : 'font-medium text-white/70 hover:text-white'
                                }`}
                            >
                              {hasUit ? (
                                <>
                                  <Check className="w-3 h-3 text-[#30D158]" aria-hidden="true" />
                                  <span>UIT Configurat</span>
                                </>
                              ) : (
                                '+ UIT'
                              )}
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}

          <ListPaginationBar
            total={invoicesTotal}
            startIdx={invoicesStartIdx}
            endIdx={invoicesEndIdx}
            pageSize={invoicesPageSize}
            onPageSizeChange={setInvoicesPageSize}
            page={invoicesSafePage}
            totalPages={invoicesPageCount}
            onPageChange={setInvoicesPage}
            unfilteredTotal={invoices.length}
            unfilteredLabel="total facturi"
          />
        </div>
      )}

      {section === 'invoicing' && (
        <DriverExpensesPanel
          trailerId={trailers[0]?.id || 'BH 67 STS'}
          driverName="Admin Supervizare"
          tripOptions={[]}
          expenses={driverExpenses}
          authToken={authToken}
          tenantId={activeTenant?.id || 'blue-trans'}
          canValidate={userRole !== 'SOFER'}
          hideForm
          showAllTrailers
          onDeleteExpense={onDeleteDriverExpense}
          onUpdateExpenseStatus={onUpdateDriverExpenseStatus}
        />
      )}

      {/* =====================================================================
          SECTION 5 (ADMIN): REAL API INTEGRATIONS (PER TENANT)
      ====================================================================== */}
      {section === 'integrations' && userRole === 'ADMIN' && (
        <div className="space-y-5">
          {/* API Connectors Configuration (Server-Side Masked Vault) */}
          <div className="tahoe-glass rounded-[26px] p-4 sm:p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-3">
              <div>
                <span className="text-[11px] font-bold uppercase tracking-wider text-[#30D158] flex items-center gap-1.5">
                  <KeyRound className="w-3.5 h-3.5" />
                  Conectori API Reali (Stocați Exclusiv Server-Side)
                </span>
                <h2 className="text-base sm:text-lg font-bold text-white mt-0.5">
                  CargoTrack GPS (Senzor Temp: 1 Remorcă) · TimoCom &amp; 123Cargo (BursaTransport) · SmartBill · ANAF
                </h2>
              </div>
              <div className="flex flex-wrap gap-2">
                {onSyncCargoTrack && (
                  <button
                    type="button"
                    onClick={onSyncCargoTrack}
                    className="px-3 py-1.5 rounded-full tahoe-btn-secondary text-white/90 hover:text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    <span>Sync GPS CargoTrack</span>
                  </button>
                )}
                {onScanExchanges && (
                  <button
                    type="button"
                    onClick={onScanExchanges}
                    className="px-3 py-1.5 rounded-full tahoe-btn-secondary text-white/90 hover:text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    <span>Scanează TimoCom / 123Cargo</span>
                  </button>
                )}
              </div>
            </div>

            {integrationStatus && (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5 text-xs">
                <div className="tahoe-card-inner rounded-2xl p-3 space-y-1">
                  <div className="font-bold text-white">CargoTrack GPS &amp; Frigo</div>
                  <div className={integrationStatus.cargoTrack.configured ? 'text-[#30D158]' : 'text-[#64D2FF]'}>
                    {integrationStatus.cargoTrack.configured
                      ? `Conectat (${integrationStatus.cargoTrack.maskedToken})`
                      : 'GPS pregătit API'}
                  </div>
                  <div className="text-[10.5px] text-white/60">
                    Senzor Temp Live: <strong className="text-white/85">{integrationStatus.cargoTrack.tempSensorTrailerPlate || 'BH 67 STS'}</strong> (1 remorcă)
                  </div>
                </div>
                <div className="tahoe-card-inner rounded-2xl p-3 space-y-1">
                  <div className="font-bold text-white">TimoCom &amp; 123Cargo</div>
                  <div className="text-[#64D2FF]">
                    TimoCom: {integrationStatus.burse.timoComConfigured ? 'Live API' : 'Pregătit API'} · 123Cargo: {integrationStatus.burse.cargo123Configured ? 'Live API' : 'Pregătit API'}
                  </div>
                </div>
                <div className="tahoe-card-inner rounded-2xl p-3 space-y-1">
                  <div className="font-bold text-white">SmartBill Facturare &amp; e-Factura</div>
                  <div className={integrationStatus.smartBill?.configured ? 'text-[#30D158]' : 'text-[#64D2FF]'}>
                    {integrationStatus.smartBill?.configured
                      ? `Conectat (${integrationStatus.smartBill.maskedToken}) · Seria ${integrationStatus.smartBill.series}`
                      : `Pregătit API Token · Seria ${integrationStatus.smartBill?.series || 'BTS'}`}
                  </div>
                  <div className="text-[10.5px] text-white/60">
                    {integrationStatus.eFactura.companyCif} · {integrationStatus.eFactura.ublVersion}
                  </div>
                </div>
                <div className="tahoe-card-inner rounded-2xl p-3 space-y-1">
                  <div className="font-bold text-white">Notificări Outbound</div>
                  <div className="text-[#FF9F0A]">
                    Resend: {integrationStatus.notificari.emailConfigured ? 'Activ' : 'Outbox Preview'} · WhatsApp: {integrationStatus.notificari.whatsappConfigured ? 'Activ' : 'Link wa.me'}
                  </div>
                </div>
                <div className="tahoe-card-inner rounded-2xl p-3 space-y-1.5 sm:col-span-2 lg:col-span-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="font-bold text-white">Verificare Clienți, ONRC Open Data &amp; Google Maps Places</div>
                    <button
                      type="button"
                      onClick={async () => {
                        if (!authToken) return;
                        setApiCfgBanner(null);
                        try {
                          const r = await apiSyncOnrcOpenData(
                            authToken,
                            activeTenant?.id || 'blue-trans',
                            true
                          );
                          if (r.ok && r.onrcSync && integrationStatus) {
                            onIntegrationUpdated?.({
                              ...integrationStatus,
                              clientIntel: {
                                ...integrationStatus.clientIntel!,
                                onrcSync: r.onrcSync,
                              },
                            });
                          }
                          setApiCfgBanner({
                            ok: Boolean(r.ok),
                            text: r.ok
                              ? 'Sincronizare ONRC data.gov.ro pornită în fundal.'
                              : r.error || 'Nu s-a putut porni sincronizarea ONRC.',
                          });
                        } catch (err) {
                          setApiCfgBanner({
                            ok: false,
                            text: err instanceof Error ? err.message : 'Eroare sincronizare ONRC.',
                          });
                        }
                      }}
                      className="px-3 py-1 rounded-full text-[11px] font-bold bg-white/10 hover:bg-white/20 text-white border border-white/15 cursor-pointer"
                    >
                      Sincronizează ONRC (data.gov.ro)
                    </button>
                  </div>
                  <div className={integrationStatus.clientIntel?.googleMapsConfigured ? 'text-[#30D158]' : 'text-[#FF9F0A]'}>
                    Google Maps Places:{' '}
                    {integrationStatus.clientIntel?.googleMapsConfigured
                      ? `Conectat (${integrationStatus.clientIntel.maskedGoogleMaps} · Azi: ${integrationStatus.clientIntel.googleMapsDailyUsed ?? 0}/${integrationStatus.clientIntel.googleMapsDailyLimit ?? 50} · Cache 7 zile · Surse gratuite primele)`
                      : 'Neconfigurat (necesită API Key cu AIza...)'}
                    {' · '}
                    FirmeAPI:{' '}
                    {integrationStatus.clientIntel?.firmeApiConfigured
                      ? 'Conectat (Free: firmă/TVA; /administratori & /datecontact necesită plan plătit)'
                      : 'Neconfigurat'}
                    {' · '}
                    OpenAPI.ro:{' '}
                    {integrationStatus.clientIntel?.openApiRoConfigured ? 'Conectat' : 'Opțional'}
                  </div>
                  <div className={integrationStatus.clientIntel?.onrcSync?.ready ? 'text-[#30D158]' : 'text-[#64D2FF]'}>
                    ONRC Open Data (data.gov.ro gratuit · Administratori &amp; Website RO):{' '}
                    {integrationStatus.clientIntel?.onrcSync?.syncing
                      ? `Se sincronizează (${integrationStatus.clientIntel.onrcSync.progress?.phase || 'stream'})...`
                      : integrationStatus.clientIntel?.onrcSync?.ready
                        ? `Activ · ${integrationStatus.clientIntel.onrcSync.firmsCount.toLocaleString('ro-RO')} firme (${integrationStatus.clientIntel.onrcSync.firmsWithAdminCount.toLocaleString('ro-RO')} cu administratori)`
                        : 'Neindexat local — apasă Sincronizează ONRC'}
                  </div>
                </div>
              </div>
            )}

            <form
              onSubmit={async (e) => {
                e.preventDefault();
                if (!authToken) return;
                setIsSavingCfg(true);
                setApiCfgBanner(null);
                try {
                  const nonEmpty: Record<string, string> = {};
                  for (const [k, v] of Object.entries(apiCfgForm)) {
                    if (v.trim()) nonEmpty[k] = v.trim();
                  }
                  const resp = await apiSaveIntegrationConfig(
                    authToken,
                    activeTenant?.id || 'blue-trans',
                    nonEmpty
                  );
                  if (resp.ok && resp.integrationStatus) {
                    onIntegrationUpdated?.(resp.integrationStatus);
                    setApiCfgForm({
                      cargoTrackUrl: '',
                      cargoTrackToken: '',
                      cargoTrackTempTrailer: '',
                      tachoUrl: '',
                      tachoToken: '',
                      timoComApiKey: '',
                      cargo123ApiKey: '',
                      smartBillEmail: '',
                      smartBillToken: '',
                      smartBillSeries: '',
                      resendApiKey: '',
                      senderEmail: '',
                      whatsappToken: '',
                      whatsappPhoneId: '',
                      anafCompanyCif: '',
                      anafCompanyName: '',
                      anafRegCom: '',
                      anafCompanyAddress: '',
                      anafCompanyIban: '',
                      firmeApiKey: '',
                      openApiRoKey: '',
                      googleMapsApiKey: '',
                      termeneUser: '',
                      termenePass: '',
                      termeneSchemaKey: '',
                      infoCuiKey: '',
                    });
                    const msg = 'Cheile API au fost salvate pe server.';
                    setApiCfgBanner({ ok: true, text: msg });
                    setFeedback(msg);
                  } else {
                    const errMsg = resp.error || 'Eroare la salvarea configurației API.';
                    setApiCfgBanner({ ok: false, text: errMsg });
                    setFeedback(errMsg);
                  }
                } finally {
                  setIsSavingCfg(false);
                }
              }}
              className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 text-xs pt-2"
            >
              <input
                type="url"
                placeholder="CargoTrack Webhook / REST URL"
                value={apiCfgForm.cargoTrackUrl}
                onChange={(e) => setApiCfgForm((p) => ({ ...p, cargoTrackUrl: e.target.value }))}
                className="bg-black/40 border border-white/15 rounded-xl px-3 py-2 text-white"
              />
              <input
                type="password"
                placeholder="CargoTrack Bearer Token"
                value={apiCfgForm.cargoTrackToken}
                onChange={(e) => setApiCfgForm((p) => ({ ...p, cargoTrackToken: e.target.value }))}
                className="bg-black/40 border border-white/15 rounded-xl px-3 py-2 text-white"
              />
              <input
                type="text"
                placeholder="Remorcă senzor temp CargoTrack"
                value={apiCfgForm.cargoTrackTempTrailer}
                onChange={(e) => setApiCfgForm((p) => ({ ...p, cargoTrackTempTrailer: e.target.value }))}
                className="bg-black/40 border border-white/15 rounded-xl px-3 py-2 text-white"
              />
              <input
                type="password"
                placeholder="TimoCom API Key"
                value={apiCfgForm.timoComApiKey}
                onChange={(e) => setApiCfgForm((p) => ({ ...p, timoComApiKey: e.target.value }))}
                className="bg-black/40 border border-white/15 rounded-xl px-3 py-2 text-white"
              />
              <input
                type="password"
                placeholder="123Cargo (BursaTransport) API Key"
                value={apiCfgForm.cargo123ApiKey}
                onChange={(e) => setApiCfgForm((p) => ({ ...p, cargo123ApiKey: e.target.value }))}
                className="bg-black/40 border border-white/15 rounded-xl px-3 py-2 text-white"
              />
              <input
                type="email"
                placeholder="SmartBill Email Cont"
                value={apiCfgForm.smartBillEmail}
                onChange={(e) => setApiCfgForm((p) => ({ ...p, smartBillEmail: e.target.value }))}
                className="bg-black/40 border border-white/15 rounded-xl px-3 py-2 text-white"
              />
              <input
                type="password"
                placeholder="SmartBill API Token"
                value={apiCfgForm.smartBillToken}
                onChange={(e) => setApiCfgForm((p) => ({ ...p, smartBillToken: e.target.value }))}
                className="bg-black/40 border border-white/15 rounded-xl px-3 py-2 text-white"
              />
              <input
                type="text"
                placeholder="Serie Facturi SmartBill"
                value={apiCfgForm.smartBillSeries}
                onChange={(e) => setApiCfgForm((p) => ({ ...p, smartBillSeries: e.target.value }))}
                className="bg-black/40 border border-white/15 rounded-xl px-3 py-2 text-white"
              />
              <input
                type="text"
                placeholder="ANAF CIF Firmă"
                value={apiCfgForm.anafCompanyCif}
                onChange={(e) => setApiCfgForm((p) => ({ ...p, anafCompanyCif: e.target.value }))}
                className="bg-black/40 border border-white/15 rounded-xl px-3 py-2 text-white"
              />
              <input
                type="text"
                placeholder="Denumire Firmă ANAF"
                value={apiCfgForm.anafCompanyName}
                onChange={(e) => setApiCfgForm((p) => ({ ...p, anafCompanyName: e.target.value }))}
                className="bg-black/40 border border-white/15 rounded-xl px-3 py-2 text-white"
              />
              <input
                type="text"
                placeholder="Nr. Reg. Com. ANAF"
                value={apiCfgForm.anafRegCom}
                onChange={(e) => setApiCfgForm((p) => ({ ...p, anafRegCom: e.target.value }))}
                className="bg-black/40 border border-white/15 rounded-xl px-3 py-2 text-white"
              />
              <input
                type="text"
                placeholder="Sediu Social ANAF"
                value={apiCfgForm.anafCompanyAddress}
                onChange={(e) => setApiCfgForm((p) => ({ ...p, anafCompanyAddress: e.target.value }))}
                className="bg-black/40 border border-white/15 rounded-xl px-3 py-2 text-white"
              />
              <input
                type="text"
                placeholder="IBAN EUR Firmă"
                value={apiCfgForm.anafCompanyIban}
                onChange={(e) => setApiCfgForm((p) => ({ ...p, anafCompanyIban: e.target.value }))}
                className="bg-black/40 border border-white/15 rounded-xl px-3 py-2 text-white"
              />
              <div className="sm:col-span-2 lg:col-span-3 pt-2 border-t border-white/10">
                <div className="text-[11px] font-bold text-[#64D2FF] mb-1">
                  Adaptoare Opționale Administratori / Asociați / BPI Clienți (just.ro, ANAF v9, Bilanț, VIES &amp; GLEIF merg deja gratuit fără cheie)
                </div>
              </div>
              <input
                type="password"
                placeholder={
                  integrationStatus?.clientIntel?.firmeApiConfigured
                    ? `FirmeAPI.ro Key (${integrationStatus.clientIntel.maskedFirmeApi})`
                    : 'FirmeAPI.ro X-API-KEY (Administratori & BPI)'
                }
                value={apiCfgForm.firmeApiKey}
                onChange={(e) => setApiCfgForm((p) => ({ ...p, firmeApiKey: e.target.value }))}
                className="bg-black/40 border border-white/15 rounded-xl px-3 py-2 text-white"
              />
              <input
                type="password"
                placeholder={
                  integrationStatus?.clientIntel?.openApiRoConfigured
                    ? `OpenAPI.ro Key (${integrationStatus.clientIntel.maskedOpenApiRo})`
                    : 'OpenAPI.ro x-api-key (Date extinse & Admin)'
                }
                value={apiCfgForm.openApiRoKey}
                onChange={(e) => setApiCfgForm((p) => ({ ...p, openApiRoKey: e.target.value }))}
                className="bg-black/40 border border-white/15 rounded-xl px-3 py-2 text-white"
              />
              <input
                type="text"
                placeholder={
                  integrationStatus?.clientIntel?.termeneConfigured
                    ? `Termene.ro User (${integrationStatus.clientIntel.maskedTermeneUser})`
                    : 'Termene.ro V2 Username (Administratori + Risc)'
                }
                value={apiCfgForm.termeneUser}
                onChange={(e) => setApiCfgForm((p) => ({ ...p, termeneUser: e.target.value }))}
                className="bg-black/40 border border-white/15 rounded-xl px-3 py-2 text-white"
              />
              <input
                type="password"
                placeholder="Termene.ro V2 Parolă API"
                value={apiCfgForm.termenePass}
                onChange={(e) => setApiCfgForm((p) => ({ ...p, termenePass: e.target.value }))}
                className="bg-black/40 border border-white/15 rounded-xl px-3 py-2 text-white"
              />
              <input
                type="password"
                placeholder="Termene.ro V2 schemaKey (opțional)"
                value={apiCfgForm.termeneSchemaKey}
                onChange={(e) => setApiCfgForm((p) => ({ ...p, termeneSchemaKey: e.target.value }))}
                className="bg-black/40 border border-white/15 rounded-xl px-3 py-2 text-white"
              />
              <input
                type="password"
                placeholder={
                  integrationStatus?.clientIntel?.infoCuiConfigured
                    ? `InfoCUI.ro Key (${integrationStatus.clientIntel.maskedInfoCui})`
                    : 'InfoCUI.ro API Key (opțional · Datorii)'
                }
                value={apiCfgForm.infoCuiKey}
                onChange={(e) => setApiCfgForm((p) => ({ ...p, infoCuiKey: e.target.value }))}
                className="bg-black/40 border border-white/15 rounded-xl px-3 py-2 text-white"
              />
              <input
                type="password"
                placeholder={
                  integrationStatus?.clientIntel?.googleMapsConfigured
                    ? `Google Maps Places Key (${integrationStatus.clientIntel.maskedGoogleMaps})`
                    : 'Google Maps Places API Key (Telefon & Website firme)'
                }
                value={apiCfgForm.googleMapsApiKey}
                onChange={(e) => setApiCfgForm((p) => ({ ...p, googleMapsApiKey: e.target.value }))}
                className="bg-black/40 border border-white/15 rounded-xl px-3 py-2 text-white"
              />
              <div className="sm:col-span-2 lg:col-span-3 flex flex-wrap items-center justify-between gap-2">
                {apiCfgBanner ? (
                  <div
                    role="status"
                    className={`text-xs font-bold px-3 py-1.5 rounded-xl border ${
                      apiCfgBanner.ok
                        ? 'bg-emerald-500/15 border-emerald-500/35 text-[#30D158]'
                        : 'bg-rose-500/15 border-rose-500/35 text-rose-400'
                    }`}
                  >
                    {apiCfgBanner.text}
                  </div>
                ) : (
                  <span />
                )}
                <button
                  type="submit"
                  disabled={isSavingCfg}
                  className="tahoe-btn-primary px-5 py-2 rounded-full font-bold cursor-pointer disabled:opacity-50"
                >
                  {isSavingCfg ? 'Se salvează...' : 'Salvează configurarea'}
                </button>
              </div>
            </form>

            {outbox.length > 0 && (
              <div className="pt-3 border-t border-white/10 space-y-2">
                <div className="text-xs font-bold text-white">
                  Jurnal Notificări Outbound ({outbox.length})
                </div>
                <div className="space-y-1.5 max-h-40 overflow-y-auto text-[11px]">
                  {outbox.slice(0, 8).map((entry) => (
                    <div
                      key={entry.id}
                      className="tahoe-card-inner rounded-xl px-3 py-2 flex flex-wrap items-center justify-between gap-2"
                    >
                      <span className="font-bold text-[#64D2FF] uppercase">{entry.channel}</span>
                      <span className="text-white">{entry.to}</span>
                      <span className="text-white/60 truncate max-w-[260px]">{entry.subject}</span>
                      <span className="text-[#30D158] font-semibold">{entry.deliveryMode}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Production Readiness & Workspace Backup (ADMIN ONLY) */}
          <div className="tahoe-glass rounded-[26px] p-4 sm:p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-3">
              <div>
                <span className="text-[11px] font-bold uppercase tracking-wider text-white/60 flex items-center gap-1.5">
                  <ShieldCheck className="w-3.5 h-3.5" />
                  Pregătire Producție &amp; Backup Workspace
                </span>
                <h2 className="text-base sm:text-lg font-bold text-white mt-0.5">
                  Export Stare &amp; Inițializare Mod Producție Curat
                </h2>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {dbHealth && (
                  <span
                    data-testid="db-storage-badge"
                    className={`px-2.5 py-1 rounded-full text-[11px] font-bold border inline-flex items-center gap-1.5 ${dbHealth.dbMode === 'postgresql'
                      ? 'bg-[#30D158]/15 text-[#30D158] border-[#30D158]/30'
                      : 'bg-[#0A84FF]/15 text-[#0A84FF] border-[#0A84FF]/30'
                      }`}
                  >
                    <Database className="w-3 h-3" />
                    {dbHealth.dbMode === 'postgresql'
                      ? 'PostgreSQL Conectat'
                      : 'JSON Local'}
                  </span>
                )}
                <span
                  className={`px-2.5 py-1 rounded-full text-[11px] font-bold border ${productionMode
                    ? 'bg-[#30D158]/15 text-[#30D158] border-[#30D158]/30'
                    : 'bg-white/10 text-white/75 border-white/15'
                    }`}
                >
                  {productionMode ? 'Mod Producție Activ (Curat)' : 'Mod Demo / Evaluare'}
                </span>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
              <div className="tahoe-card-inner rounded-2xl p-3 border border-white/10">
                <div className="text-[10.5px] text-white/55">Flotă Reală CIV</div>
                <div className="font-extrabold text-white mt-0.5 tabular-nums">
                  {controlledFleetItems ? controlledFleetItems.length : trailers.length} unități (păstrate)
                </div>
              </div>
              <div className="tahoe-card-inner rounded-2xl p-3 border border-white/10">
                <div className="text-[10.5px] text-white/55">Clienți în Bază</div>
                <div className="font-extrabold text-white mt-0.5 tabular-nums">
                  {clientsList.length} companii
                </div>
              </div>
              <div className="tahoe-card-inner rounded-2xl p-3 border border-white/10">
                <div className="text-[10.5px] text-white/55">Facturi / Curse Active</div>
                <div className="font-extrabold text-white mt-0.5 tabular-nums">
                  {invoices.length} facturi
                </div>
              </div>
            </div>

            <p className="text-xs text-white/65 leading-relaxed">
              Descarcă sau încarcă o copie JSON a stării curente (flotă, clienți, facturi și setări) ori inițializează modul de producție curat păstrând flota CIV, conturile și cheile API.
            </p>

            <div className="flex flex-wrap items-center justify-end gap-2.5 pt-1">
              <input
                ref={backupFileInputRef}
                type="file"
                accept=".json,application/json"
                className="hidden"
                data-testid="workspace-backup-restore-input"
                onChange={(e) => void handleRestoreBackupFile(e)}
              />
              <button
                type="button"
                onClick={() => backupFileInputRef.current?.click()}
                disabled={isRestoringBackup}
                title="Import / Restore Backup Workspace (.json)"
                aria-label="Import / Restore Backup Workspace (.json)"
                className="w-9 h-9 rounded-full tahoe-btn-secondary text-white/90 hover:text-white inline-flex items-center justify-center cursor-pointer transition disabled:opacity-50"
              >
                {isRestoringBackup ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Upload className="w-4 h-4" />
                )}
              </button>
              <button
                type="button"
                onClick={handleDownloadWorkspaceBackup}
                title="Export Backup Workspace (.json)"
                aria-label="Export Backup Workspace (.json)"
                className="w-9 h-9 rounded-full tahoe-btn-secondary text-white/90 hover:text-white inline-flex items-center justify-center cursor-pointer transition"
              >
                <Download className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => {
                  setKeepClientsOnReset(true);
                  setProductionResetError(null);
                  setShowProductionResetModal(true);
                }}
                className="px-4 py-2 rounded-full tahoe-btn-secondary text-white/90 hover:text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>
                  {productionMode
                    ? 'Resetează producție'
                    : 'Activează mod producție'}
                </span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Bottom Summary Cards — afișate strict în secțiunile relevante (Flotă, Șoferi, Facturare), NU pe Clienți sau Integrări API */}
      {(section === 'fleet' || section === 'tacho' || section === 'invoicing') && (
        <div className="grid grid-cols-2 md:grid-cols-3 gap-2.5 sm:gap-4">
          <div className="tahoe-glass rounded-[20px] sm:rounded-[24px] p-3 sm:p-4 space-y-1 sm:space-y-2">
            <div className="flex items-center gap-1.5 sm:gap-2 text-[10.5px] sm:text-xs font-bold text-blue-400 uppercase">
              <Users className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />
              <span className="sm:hidden truncate">Clienți Activi</span>
              <span className="hidden sm:inline">Clienți Salvați în Bază &amp; Conectați la Oferte Automate</span>
            </div>
            <div className="text-lg sm:text-2xl font-extrabold text-white">
              {clientsList.length} Companii
            </div>
            <p className="hidden sm:block text-xs text-slate-400">
              Disponibili instant prin drop-list la introducerea comenzilor și conectați la generatorul de oferte comerciale pentru spațiul liber.
            </p>
          </div>

          {(() => {
            const avgGroupageGainEur = (() => {
              if (invoices.length === 0) return null;
              const totalBonus = invoices.reduce(
                (acc, inv) => acc + (Number(inv.groupageBonusEur) || 0),
                0
              );
              const avgBonus = Math.round(totalBonus / invoices.length);
              if (avgBonus > 0) return avgBonus;
              const totalProfit = invoices.reduce(
                (acc, inv) => acc + (Number(inv.netProfitEur) || 0),
                0
              );
              const avgProfit = Math.round(totalProfit / invoices.length);
              return avgProfit > 0 ? avgProfit : null;
            })();
            const avgMarginPct =
              invoices.length > 0
                ? (
                  invoices.reduce((acc, inv) => acc + (Number(inv.marginPct) || 0), 0) /
                  invoices.length
                ).toFixed(1)
                : null;
            const loadedTrailersCount = trailers.filter((t) => t.occupiedLdm > 0).length;

            return (
              <div className="tahoe-glass rounded-[20px] sm:rounded-[24px] p-3 sm:p-4 space-y-1 sm:space-y-2">
                <div className="flex items-center gap-1.5 sm:gap-2 text-[10.5px] sm:text-xs font-bold text-emerald-400 uppercase">
                  <BarChart3 className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />
                  <span className="sm:hidden truncate">Câștig Grupaj</span>
                  <span className="hidden sm:inline">Creștere Medie Venit / Cursă prin Grupaj Dinamic</span>
                </div>
                <div className="text-lg sm:text-2xl font-extrabold text-emerald-400 tabular-nums">
                  {avgGroupageGainEur !== null
                    ? `+${avgGroupageGainEur.toLocaleString('ro-RO')} € / cursă`
                    : '—'}
                </div>
                <p className="hidden sm:block text-xs text-slate-400">
                  {invoices.length > 0
                    ? `Media câștigului pe ${invoices.length} ${invoices.length === 1 ? 'cursă facturată' : 'curse facturate'} (${loadedTrailersCount}/${trailers.length} remorci încărcate · marjă medie ${avgMarginPct}%).`
                    : 'Media câștigului pe grupaj se calculează automat din facturile și cursele active.'}
                </p>
              </div>
            );
          })()}

          <div className="col-span-2 md:col-span-1 tahoe-glass rounded-[20px] sm:rounded-[24px] p-3 sm:p-4 space-y-1 sm:space-y-2">
            <div className="flex items-center gap-1.5 sm:gap-2 text-[10.5px] sm:text-xs font-bold text-amber-400 uppercase">
              <ShieldCheck className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />
              <span>Integrări Tehnice Active</span>
            </div>
            <div className="text-xs sm:text-sm font-bold text-white">
              Cargo Track API + Tahograf G2V2 + Google Maps + Facturare CMR
            </div>
            <p className="hidden sm:block text-xs text-slate-400">
              Monitorizează în timp real norma Euro, kilometrajul din CAN-Bus, expirările ITP/RCA/ATP și documentele șoferilor.
            </p>
          </div>
        </div>
      )}

      {/* =====================================================================
          MODAL 1: EDIT FLEET TECHNICAL RECORD (EURO NORM, ODOMETER KM, ITP/RCA/ATP)
      ====================================================================== */}
      {editingTechRecord && (
        <div
          onClick={() => setEditingTechRecord(null)}
          className="modal-backdrop-lock fixed inset-0 z-50 bg-black/70 backdrop-blur-md flex items-center justify-center p-4 overflow-y-auto overscroll-contain"
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label={`Fișa tehnică ${editingTechRecord.tractorPlate} + ${editingTechRecord.trailerId}`}
            onClick={(e) => e.stopPropagation()}
            className="tahoe-glass-elevated rounded-[26px] max-w-xl w-full p-6 space-y-4 shadow-2xl border border-white/20 max-h-[92vh] overflow-y-auto overscroll-contain"
          >
            <div className="flex flex-nowrap items-start justify-between gap-3 border-b border-white/15 pb-3">
              <div className="min-w-0 flex-1">
                <span className="text-[11px] font-extrabold uppercase tracking-wider text-[#64D2FF]">
                  FIȘA TEHNICĂ VEHICUL & SEMIRIMORCĂ FRIGO
                </span>
                <h3 className="text-lg font-extrabold text-white truncate">
                  Ansamblu {editingTechRecord.tractorPlate} + {editingTechRecord.trailerId}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setEditingTechRecord(null)}
                aria-label="Închide fereastra"
                className="w-9 h-9 rounded-full tahoe-card-inner border border-white/15 hover:bg-white/15 text-white flex items-center justify-center cursor-pointer shrink-0 transition"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveTechRecord} className="space-y-3 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-white/80 mb-1">
                    Număr Cap Tractor
                  </label>
                  <input
                    type="text"
                    required
                    value={editingTechRecord.tractorPlate}
                    onChange={(e) =>
                      setEditingTechRecord({
                        ...editingTechRecord,
                        tractorPlate: e.target.value,
                      })
                    }
                    className="w-full tahoe-card-inner rounded-xl px-3 py-2 text-white font-bold border border-white/15"
                  />
                </div>
                <div>
                  <label className="block font-bold text-white/80 mb-1">
                    Norma Poluare Euro
                  </label>
                  <select
                    value={editingTechRecord.euroNorm}
                    onChange={(e) =>
                      setEditingTechRecord({
                        ...editingTechRecord,
                        euroNorm: e.target.value as
                          | 'Euro 6e'
                          | 'Euro 6d'
                          | 'Euro 6c',
                      })
                    }
                    className="w-full tahoe-card-inner rounded-xl px-3 py-2 text-white font-bold border border-white/15"
                  >
                    <option value="Euro 6e">Euro 6e (Clasa CO2 redusă)</option>
                    <option value="Euro 6d">Euro 6d</option>
                    <option value="Euro 6c">Euro 6c</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-white/80 mb-1">
                    Marcă & Model Cap Tractor
                  </label>
                  <input
                    type="text"
                    required
                    value={editingTechRecord.tractorModel}
                    onChange={(e) =>
                      setEditingTechRecord({
                        ...editingTechRecord,
                        tractorModel: e.target.value,
                      })
                    }
                    className="w-full tahoe-card-inner rounded-xl px-3 py-2 text-white border border-white/15"
                  />
                </div>
                <div>
                  <label className="block font-bold text-white/80 mb-1">
                    Model Semiremorcă & Agregat Frigo
                  </label>
                  <input
                    type="text"
                    required
                    value={editingTechRecord.trailerModel}
                    onChange={(e) =>
                      setEditingTechRecord({
                        ...editingTechRecord,
                        trailerModel: e.target.value,
                      })
                    }
                    className="w-full tahoe-card-inner rounded-xl px-3 py-2 text-white border border-white/15"
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block font-bold text-white/80 mb-1">
                    Kilometraj Bord (km)
                  </label>
                  <input
                    type="number"
                    required
                    value={editingTechRecord.odometerKm}
                    onChange={(e) =>
                      setEditingTechRecord({
                        ...editingTechRecord,
                        odometerKm: Number(e.target.value),
                      })
                    }
                    className="w-full tahoe-card-inner rounded-xl px-3 py-2 text-white font-extrabold tabular-nums border border-white/15"
                  />
                </div>
                <div>
                  <label className="block font-bold text-white/80 mb-1">
                    Următoarea Revizie (km)
                  </label>
                  <input
                    type="number"
                    required
                    value={editingTechRecord.nextServiceKm}
                    onChange={(e) =>
                      setEditingTechRecord({
                        ...editingTechRecord,
                        nextServiceKm: Number(e.target.value),
                      })
                    }
                    className="w-full tahoe-card-inner rounded-xl px-3 py-2 text-white font-bold tabular-nums border border-white/15"
                  />
                </div>
                <div>
                  <label className="block font-bold text-white/80 mb-1">
                    Consum Mediu (L/100km)
                  </label>
                  <input
                    type="number"
                    step="0.1"
                    required
                    value={editingTechRecord.avgConsumptionL100}
                    onChange={(e) =>
                      setEditingTechRecord({
                        ...editingTechRecord,
                        avgConsumptionL100: Number(e.target.value),
                      })
                    }
                    className="w-full tahoe-card-inner rounded-xl px-3 py-2 text-white font-bold tabular-nums border border-white/15"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <ExpiryCalendarField
                  label="Expirare ITP"
                  name="tech-itp-expiry"
                  isoValue={extractIsoDateFromText(editingTechRecord.itpExpiry)}
                  onChangeIso={(iso) =>
                    setEditingTechRecord({
                      ...editingTechRecord,
                      itpExpiry: iso
                        ? updateExpiryInPolicyString(editingTechRecord.itpExpiry, iso)
                        : '',
                    })
                  }
                  required
                />
                <ExpiryCalendarField
                  label="Expirare RCA & CMR"
                  name="tech-rca-expiry"
                  isoValue={extractIsoDateFromText(editingTechRecord.rcaCmrExpiry)}
                  onChangeIso={(iso) =>
                    setEditingTechRecord({
                      ...editingTechRecord,
                      rcaCmrExpiry: iso
                        ? updateExpiryInPolicyString(editingTechRecord.rcaCmrExpiry, iso)
                        : '',
                    })
                  }
                  required
                />
                <ExpiryCalendarField
                  label="Certificat Frigo ATP"
                  name="tech-atp-expiry"
                  isoValue={extractIsoDateFromText(editingTechRecord.atpFrigoCertExpiry)}
                  onChangeIso={(iso) =>
                    setEditingTechRecord({
                      ...editingTechRecord,
                      atpFrigoCertExpiry: iso
                        ? updateExpiryInPolicyString(editingTechRecord.atpFrigoCertExpiry, iso)
                        : '',
                    })
                  }
                  allowClear
                />
              </div>

              <div className="pt-3 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setEditingTechRecord(null)}
                  className="px-4 py-2 rounded-full tahoe-btn-secondary text-white font-bold cursor-pointer"
                >
                  Anulează
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-full tahoe-btn-primary text-white font-bold cursor-pointer"
                >
                  Salvează Fișa Tehnică
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* =====================================================================
          MODAL 2: ADD / EDIT DRIVER & PROFESSIONAL DOCUMENTS
      ====================================================================== */}
      {editingDriver && (
        <div
          onClick={() => setEditingDriver(null)}
          className="modal-backdrop-lock fixed inset-0 z-50 bg-black/70 backdrop-blur-md flex items-center justify-center p-4 overflow-y-auto overscroll-contain"
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label={`Editare șofer ${editingDriver.name}`}
            onClick={(e) => e.stopPropagation()}
            className="tahoe-glass-elevated rounded-[26px] max-w-lg w-full p-6 space-y-4 shadow-2xl border border-white/20 max-h-[92vh] overflow-y-auto overscroll-contain"
          >
            <div className="flex flex-nowrap items-start justify-between gap-3 border-b border-white/15 pb-3">
              <div className="min-w-0 flex-1">
                <span className="text-[11px] font-extrabold uppercase tracking-wider text-[#64D2FF]">
                  GESTIUNE ȘOFER & DOCUMENTE PROFESIONALE
                </span>
                <h3 className="text-lg font-extrabold text-white truncate">
                  {editingDriver.name}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setEditingDriver(null)}
                aria-label="Închide fereastra"
                className="w-9 h-9 rounded-full tahoe-card-inner border border-white/15 hover:bg-white/15 text-white flex items-center justify-center cursor-pointer shrink-0 transition"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveDriver} className="space-y-3 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-white/80 mb-1">
                    Nume & Prenume Șofer
                  </label>
                  <input
                    type="text"
                    required
                    value={editingDriver.name}
                    onChange={(e) =>
                      setEditingDriver({ ...editingDriver, name: e.target.value })
                    }
                    className="w-full tahoe-card-inner rounded-xl px-3 py-2 text-white font-bold border border-white/15"
                  />
                </div>
                <div>
                  <label className="block font-bold text-white/80 mb-1">
                    Telefon Cabină / Contact
                  </label>
                  <input
                    type="text"
                    required
                    value={editingDriver.phone}
                    onChange={(e) =>
                      setEditingDriver({ ...editingDriver, phone: e.target.value })
                    }
                    className="w-full tahoe-card-inner rounded-xl px-3 py-2 text-white border border-white/15"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-white/80 mb-1">
                    Ansamblu Alocat (Tractor + Remorcă)
                  </label>
                  <input
                    type="text"
                    required
                    value={editingDriver.assignedAssembly}
                    onChange={(e) =>
                      setEditingDriver({
                        ...editingDriver,
                        assignedAssembly: e.target.value,
                      })
                    }
                    className="w-full tahoe-card-inner rounded-xl px-3 py-2 text-white font-bold border border-white/15"
                  />
                </div>
                <div>
                  <label className="block font-bold text-white/80 mb-1">
                    Status Disponibilitate
                  </label>
                  <select
                    value={editingDriver.availabilityStatus}
                    onChange={(e) =>
                      setEditingDriver({
                        ...editingDriver,
                        availabilityStatus: e.target
                          .value as DriverDocumentRecord['availabilityStatus'],
                      })
                    }
                    className="w-full tahoe-card-inner rounded-xl px-3 py-2 text-white font-bold border border-white/15"
                  >
                    <option value="În cursă activă">În cursă activă</option>
                    <option value="Pauză 45m / Odihnă">Pauză 45m / Odihnă</option>
                    <option value="Disponibil Bază Oradea">Disponibil Bază Oradea</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <ExpiryCalendarField
                  label="Expirare Permis (Cat. C+E)"
                  name="driver-license-expiry"
                  isoValue={extractIsoDateFromText(editingDriver.licenseExpiry)}
                  onChangeIso={(iso) =>
                    setEditingDriver({
                      ...editingDriver,
                      licenseExpiry: iso
                        ? updateExpiryInPolicyString(editingDriver.licenseExpiry, iso)
                        : '',
                    })
                  }
                  required
                />
                <ExpiryCalendarField
                  label="Expirare Atestat CPI/CPC Marfă"
                  name="driver-cpi-expiry"
                  isoValue={extractIsoDateFromText(editingDriver.cpiCpcCertExpiry)}
                  onChangeIso={(iso) =>
                    setEditingDriver({
                      ...editingDriver,
                      cpiCpcCertExpiry: iso
                        ? updateExpiryInPolicyString(editingDriver.cpiCpcCertExpiry, iso)
                        : '',
                    })
                  }
                  required
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <ExpiryCalendarField
                  label="Expirare Card Tahograf G2V2"
                  name="driver-tacho-expiry"
                  isoValue={extractIsoDateFromText(editingDriver.tachoCardExpiry)}
                  onChangeIso={(iso) =>
                    setEditingDriver({
                      ...editingDriver,
                      tachoCardExpiry: iso
                        ? updateExpiryInPolicyString(editingDriver.tachoCardExpiry, iso)
                        : '',
                    })
                  }
                  required
                />
                <ExpiryCalendarField
                  label="Aviz Medical & Psihologic"
                  name="driver-med-expiry"
                  isoValue={extractIsoDateFromText(editingDriver.medicalPsychExpiry)}
                  onChangeIso={(iso) =>
                    setEditingDriver({
                      ...editingDriver,
                      medicalPsychExpiry: iso
                        ? updateExpiryInPolicyString(editingDriver.medicalPsychExpiry, iso)
                        : '',
                    })
                  }
                  required
                />
              </div>

              <div className="pt-3 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setEditingDriver(null)}
                  className="px-4 py-2 rounded-full tahoe-btn-secondary text-white font-bold cursor-pointer"
                >
                  Anulează
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-full tahoe-btn-primary text-white font-bold cursor-pointer"
                >
                  Salvează Șofer
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* =====================================================================
          MODAL 2A: VIEW DRIVER FULL DETAILS & DOCUMENTS DOSSIER
      ====================================================================== */}
      {viewingDriver && (
        <div
          onClick={() => setViewingDriver(null)}
          className="modal-backdrop-lock fixed inset-0 z-50 bg-black/70 backdrop-blur-md flex items-center justify-center p-4 overflow-y-auto overscroll-contain"
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label={`Detalii șofer ${viewingDriver.name}`}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-2xl rounded-[28px] tahoe-glass-elevated border border-white/15 p-5 sm:p-6 space-y-4 my-auto"
          >
            <div className="flex items-start justify-between gap-3 border-b border-white/15 pb-3">
              <div>
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="px-2.5 py-0.5 rounded-full bg-[#30D158]/15 text-[#30D158] border border-[#30D158]/30 font-bold text-[11px]">
                    {viewingDriver.availabilityStatus}
                  </span>
                  <span className="text-xs font-bold text-[#64D2FF] tabular-nums">
                    {viewingDriver.assignedAssembly}
                  </span>
                </div>
                <h3 className="text-lg sm:text-xl font-extrabold text-white mt-1.5">
                  {viewingDriver.name}
                </h3>
                <a
                  href={`tel:${viewingDriver.phone.replace(/\s+/g, '')}`}
                  className="inline-flex items-center gap-1.5 text-xs text-[#30D158] hover:underline tabular-nums mt-0.5"
                >
                  <Phone className="w-3.5 h-3.5" />
                  <span>{viewingDriver.phone}</span>
                </a>
              </div>
              <button
                type="button"
                onClick={() => setViewingDriver(null)}
                aria-label="Închide detalii șofer"
                className="w-8 h-8 rounded-full tahoe-btn-secondary flex items-center justify-center text-white/80 cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs tabular-nums">
              <div className="tahoe-card-inner rounded-2xl p-3.5 border border-white/10 space-y-1">
                <div className="text-[10.5px] font-bold uppercase text-white/55">
                  Permis Conducere
                </div>
                <div className="font-extrabold text-white text-sm">
                  {viewingDriver.licenseCategories}
                </div>
                <div className={`font-bold ${getDocExpiryTextClass(viewingDriver.licenseExpiry)}`}>
                  Expiră: {viewingDriver.licenseExpiry}
                </div>
              </div>
              <div className="tahoe-card-inner rounded-2xl p-3.5 border border-white/10 space-y-1">
                <div className="text-[10.5px] font-bold uppercase text-white/55">
                  Atestat CPI / CPC Marfă
                </div>
                <div className={`font-extrabold text-sm ${getDocExpiryTextClass(viewingDriver.cpiCpcCertExpiry)}`}>
                  {viewingDriver.cpiCpcCertExpiry}
                </div>
              </div>
              <div className="tahoe-card-inner rounded-2xl p-3.5 border border-white/10 space-y-1">
                <div className="text-[10.5px] font-bold uppercase text-white/55">
                  Card Tahograf Digital
                </div>
                <div className={`font-extrabold text-sm ${getDocExpiryTextClass(viewingDriver.tachoCardExpiry)}`}>
                  {viewingDriver.tachoCardExpiry}
                </div>
              </div>
              <div className="tahoe-card-inner rounded-2xl p-3.5 border border-white/10 space-y-1">
                <div className="text-[10.5px] font-bold uppercase text-white/55">
                  Aviz Medical &amp; Psihologic
                </div>
                <div className={`font-extrabold text-sm ${getDocExpiryTextClass(viewingDriver.medicalPsychExpiry)}`}>
                  {viewingDriver.medicalPsychExpiry}
                </div>
              </div>
            </div>

            <div className="tahoe-card-inner rounded-2xl p-4 border border-white/10 grid grid-cols-2 gap-4 text-xs tabular-nums">
              <div>
                <div className="text-white/60 text-[11px]">Conducere rămasă azi (CE 561)</div>
                <div className="text-lg font-extrabold text-[#FF9F0A] mt-0.5">
                  {viewingDriver.remainingDailyHours}h <span className="text-xs font-normal text-white/60">/ 9h</span>
                </div>
              </div>
              <div>
                <div className="text-white/60 text-[11px]">Conducere săptămânală rămasă</div>
                <div className="text-lg font-extrabold text-[#30D158] mt-0.5">
                  {viewingDriver.remainingWeeklyHours}h <span className="text-xs font-normal text-white/60">/ 56h</span>
                </div>
              </div>
            </div>

            <div className="pt-2 flex items-center justify-end gap-2 border-t border-white/15">
              <button
                type="button"
                onClick={() => {
                  const copy = { ...viewingDriver };
                  setViewingDriver(null);
                  setEditingDriver(copy);
                }}
                title="Editează șofer"
                aria-label="Editează șofer"
                className="w-9 h-9 rounded-full tahoe-btn-primary text-white inline-flex items-center justify-center cursor-pointer transition"
              >
                <Edit3 className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* =====================================================================
          MODAL 2B-INV: VIEW INVOICE & TRIP PROFITABILITY DETAILS
      ====================================================================== */}
      {viewingInvoice && (() => {
        const trObj =
          trailers.find((t) => t.id === viewingInvoice.trailerId) || trailers[0];
        const trPlate = trObj ? trObj.tractorId.split(' (')[0] : '—';
        const isReady = viewingInvoice.status === 'Gata de facturare (CMR Semnat)';
        const activeSmartBillRes =
          smartBillResult?.invoiceNo === viewingInvoice.invoiceNo
            ? smartBillResult
            : null;
        const hasPersistedLiveSmartBill =
          viewingInvoice.smartBillStatus === 'issued_live';
        const closeViewingInvoice = () => {
          setViewingInvoice(null);
          setSmartBillResult(null);
        };
        return (
          <div
            onClick={closeViewingInvoice}
            className="modal-backdrop-lock fixed inset-0 z-50 bg-black/70 backdrop-blur-md flex items-center justify-center p-4 overflow-y-auto overscroll-contain"
          >
            <div
              role="dialog"
              aria-modal="true"
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-2xl rounded-[28px] tahoe-glass-elevated border border-white/15 p-5 sm:p-6 space-y-4 my-auto"
            >
              <div className="flex items-start justify-between gap-3 border-b border-white/15 pb-3">
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-extrabold text-white text-xs tabular-nums">
                      {viewingInvoice.invoiceNo}
                    </span>
                    <span className="px-2 py-0.5 rounded bg-[#0A84FF]/15 text-[#64D2FF] text-[11px] font-bold">
                      {viewingInvoice.tripRef}
                    </span>
                    <span
                      className={`px-2 py-0.5 rounded-full text-[11px] font-bold border ${isReady
                        ? 'bg-[#FF9F0A]/15 text-[#FF9F0A] border-[#FF9F0A]/30'
                        : 'bg-[#30D158]/15 text-[#30D158] border-[#30D158]/30'
                        }`}
                    >
                      {viewingInvoice.status}
                    </span>
                  </div>
                  <h3 className="text-lg sm:text-xl font-extrabold text-white mt-1.5">
                    {viewingInvoice.client}
                  </h3>
                  <p className="text-xs text-white/70 mt-0.5">
                    {trPlate} + {viewingInvoice.trailerId} · <strong className="text-white">{viewingInvoice.route}</strong>
                  </p>
                </div>
                <button
                  type="button"
                  onClick={closeViewingInvoice}
                  aria-label="Închide detalii factură"
                  className="w-8 h-8 rounded-full tahoe-btn-secondary flex items-center justify-center text-white/80 cursor-pointer shrink-0"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs tabular-nums">
                <div className="tahoe-card-inner rounded-2xl p-3 border border-white/10">
                  <div className="text-[10.5px] text-white/55">Venit Total</div>
                  <div className="text-base font-extrabold text-white mt-0.5">
                    {viewingInvoice.revenueEur} €
                  </div>
                  {(() => {
                    const ron = convertEurToCurrency(
                      viewingInvoice.revenueEur,
                      'RON',
                      ecbRates
                    );
                    return ron !== null ? (
                      <div className="text-[10px] text-white/55 mt-0.5 font-medium">
                        ≈ {formatCurrencyValue(ron)} RON
                      </div>
                    ) : null;
                  })()}
                </div>
                <div className="tahoe-card-inner rounded-2xl p-3 border border-white/10">
                  <div className="text-[10.5px] text-white/55">Bonus Grupaj</div>
                  <div className="text-base font-extrabold text-[#30D158] mt-0.5">
                    +{viewingInvoice.groupageBonusEur} €
                  </div>
                  {(() => {
                    const ron = convertEurToCurrency(
                      viewingInvoice.groupageBonusEur,
                      'RON',
                      ecbRates
                    );
                    return ron !== null ? (
                      <div className="text-[10px] text-white/55 mt-0.5 font-medium">
                        ≈ +{formatCurrencyValue(ron)} RON
                      </div>
                    ) : null;
                  })()}
                </div>
                <div className="tahoe-card-inner rounded-2xl p-3 border border-white/10">
                  <div className="text-[10.5px] text-white/55">Cost Direct</div>
                  <div className="text-base font-extrabold text-white/85 mt-0.5">
                    -{viewingInvoice.directCostsEur} €
                  </div>
                  {(() => {
                    const ron = convertEurToCurrency(
                      viewingInvoice.directCostsEur,
                      'RON',
                      ecbRates
                    );
                    return ron !== null ? (
                      <div className="text-[10px] text-white/55 mt-0.5 font-medium">
                        ≈ -{formatCurrencyValue(ron)} RON
                      </div>
                    ) : null;
                  })()}
                </div>
                <div className="tahoe-card-inner rounded-2xl p-3 border border-white/10">
                  <div className="text-[10.5px] text-white/55">Profit Net</div>
                  <div className="text-base font-extrabold text-[#30D158] mt-0.5">
                    +{viewingInvoice.netProfitEur} € ({viewingInvoice.marginPct}%)
                  </div>
                  {(() => {
                    const ron = convertEurToCurrency(
                      viewingInvoice.netProfitEur,
                      'RON',
                      ecbRates
                    );
                    return ron !== null ? (
                      <div className="text-[10px] text-white/55 mt-0.5 font-medium">
                        ≈ +{formatCurrencyValue(ron)} RON
                      </div>
                    ) : null;
                  })()}
                </div>
              </div>
              <div
                data-testid="invoice-ecb-rate-caption"
                className="text-[10.5px] text-white/50 flex flex-wrap items-center justify-between gap-2 px-1"
              >
                <span>
                  Echivalent informativ RON la curs BCE ({ecbRates.date}): 1 EUR ={' '}
                  <strong className="text-white/75 tabular-nums">
                    {ecbRates.rates.RON.toFixed(4)} RON
                  </strong>
                </span>
                <span>Baza de facturare &amp; XML e-Factura rămâne EUR</span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div className="tahoe-card-inner rounded-2xl p-3 border border-white/10">
                  <label className="block text-[10.5px] font-bold uppercase tracking-wider text-white/55 mb-1">
                    Cod UIT RO e-Transport
                  </label>
                  <input
                    type="text"
                    value={uitCodes[viewingInvoice.invoiceNo] || ''}
                    onChange={(e) =>
                      commitUitCodes({
                        ...uitCodes,
                        [viewingInvoice.invoiceNo]: e.target.value,
                      })
                    }
                    placeholder=""
                    className="w-full bg-black/35 border border-white/15 rounded-xl px-2.5 py-1.5 text-xs text-white font-semibold"
                  />
                </div>
                <div className="tahoe-card-inner rounded-2xl p-3 border border-white/10">
                  <div className="text-[10.5px] font-bold uppercase tracking-wider text-white/55 mb-1.5">
                    Documente POD Cabina Șofer
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {podFiles.filter((p) => p.trailerId === viewingInvoice.trailerId).length === 0 ? (
                      <span className="text-[11px] text-white/45">Niciun POD încărcat pentru {viewingInvoice.trailerId}</span>
                    ) : (
                      podFiles
                        .filter((p) => p.trailerId === viewingInvoice.trailerId)
                        .map((pod) => (
                          <a
                            key={pod.id}
                            href={
                              authToken
                                ? `/api/tms/driver/pod/${encodeURIComponent(pod.fileName)}?tenantId=${encodeURIComponent(activeTenant?.id || 'blue-trans')}&token=${encodeURIComponent(authToken)}`
                                : '#'
                            }
                            target="_blank"
                            rel="noopener noreferrer"
                            className="px-2.5 py-1 rounded-full bg-white/10 text-[11px] font-semibold text-[#64D2FF] hover:bg-white/20"
                          >
                            POD: {pod.displayName}
                          </a>
                        ))
                    )}
                  </div>

                  {driverExpenses.filter((e) => e.trailerId === viewingInvoice.trailerId).length > 0 && (
                    <div className="mt-3 pt-2.5 border-t border-white/10 space-y-1">
                      <div className="text-[10px] font-bold uppercase tracking-wider text-[#FF9F0A]">
                        Bonuri &amp; Cheltuieli Cabină ({viewingInvoice.trailerId})
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {driverExpenses
                          .filter((e) => e.trailerId === viewingInvoice.trailerId)
                          .map((exp) => {
                            const url = buildDriverExpenseFileUrl(
                              exp.fileName,
                              activeTenant?.id || 'blue-trans',
                              authToken,
                              exp.localDataUrl
                            );
                            const catLabel = EXPENSE_CATEGORY_META[exp.category]?.shortLabel || 'Bon';
                            return url ? (
                              <a
                                key={exp.id}
                                href={url}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="px-2.5 py-1 rounded-full bg-[#FF9F0A]/15 border border-[#FF9F0A]/30 text-[11px] font-semibold text-[#FF9F0A] hover:bg-[#FF9F0A]/25"
                              >
                                {catLabel}: {exp.amount} {exp.currency} ({exp.vendorName})
                              </a>
                            ) : (
                              <span
                                key={exp.id}
                                className="px-2.5 py-1 rounded-full bg-white/10 text-[11px] font-semibold text-white/80"
                              >
                                {catLabel}: {exp.amount} {exp.currency} ({exp.vendorName})
                              </span>
                            );
                          })}
                      </div>
                    </div>
                  )}
                </div>
              </div>

              {(activeSmartBillRes || hasPersistedLiveSmartBill) && (
                <div>
                  {activeSmartBillRes && !activeSmartBillRes.ok ? (
                    <div className="tahoe-card-inner rounded-2xl p-3 border border-rose-500/30 text-xs text-rose-300">
                      {activeSmartBillRes.error}
                    </div>
                  ) : activeSmartBillRes?.mode === 'issued_live' || hasPersistedLiveSmartBill ? (
                    <div className="tahoe-card-inner rounded-2xl p-3 border border-white/15 space-y-1 text-xs">
                      <div className="flex items-center gap-1.5 font-bold text-[#30D158]">
                        <CheckCircle2 className="w-4 h-4 shrink-0" />
                        <span>
                          SmartBill Live: Seria{' '}
                          {activeSmartBillRes?.smartBillSeries || viewingInvoice.smartBillSeries || 'BTS'}{' '}
                          Nr.{' '}
                          {activeSmartBillRes?.smartBillNumber ||
                            viewingInvoice.smartBillNumber ||
                            viewingInvoice.invoiceNo}
                        </span>
                      </div>
                      {activeSmartBillRes?.message && (
                        <div className="text-[11px] text-white/70">{activeSmartBillRes.message}</div>
                      )}
                    </div>
                  ) : activeSmartBillRes?.mode === 'dry_run_preview' ? (
                    <div className="tahoe-card-inner rounded-2xl p-3 border border-white/15 space-y-2 text-xs">
                      <div className="flex items-center gap-1.5 font-bold text-white">
                        <FileCheck2 className="w-4 h-4 shrink-0 text-[#0A84FF]" />
                        <span>
                          {activeSmartBillRes.message ||
                            'Payload SmartBill validat — introduceți Email & API Token SmartBill pentru emitere live.'}
                        </span>
                      </div>
                      {activeSmartBillRes.payloadPreview && (
                        <details className="rounded-xl bg-black/30 border border-white/10 px-3 py-2 text-[11px]">
                          <summary className="cursor-pointer font-semibold text-white/85 select-none">
                            Previzualizare JSON SmartBill validat
                          </summary>
                          <pre className="mt-2 max-h-48 overflow-auto text-[10.5px] leading-relaxed text-white/75 font-mono whitespace-pre-wrap break-all">
                            {JSON.stringify(activeSmartBillRes.payloadPreview, null, 2)}
                          </pre>
                        </details>
                      )}
                    </div>
                  ) : null}
                </div>
              )}

              <div className="pt-2 flex flex-wrap items-center justify-end gap-2 border-t border-white/15">
                {isReady && (
                  <button
                    type="button"
                    onClick={() => handleIssueInvoice(viewingInvoice.invoiceNo)}
                    className="px-3.5 py-2 rounded-full tahoe-btn-primary text-white font-bold text-xs inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    Emite Document
                  </button>
                )}
                <button
                  type="button"
                  disabled={isIssuingSmartBill}
                  onClick={() => {
                    void handleIssueSmartBill(viewingInvoice);
                  }}
                  className="px-3.5 py-2 rounded-full tahoe-btn-secondary text-white/90 hover:text-white font-bold text-xs inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>{isIssuingSmartBill ? 'Se trimite...' : 'Trimite SmartBill'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const matchedClient = findMatchingClientForInvoice(viewingInvoice.client);
                    downloadRoEFacturaXml({
                      invoiceNo: viewingInvoice.invoiceNo,
                      supplierName:
                        resolvedLegalProfile?.companyName ||
                        integrationStatus?.eFactura?.companyName ||
                        activeTenant?.name,
                      supplierVat:
                        resolvedLegalProfile?.companyCif ||
                        integrationStatus?.eFactura?.companyCif ||
                        activeTenant?.vatCode,
                      supplierCity: activeTenant?.city,
                      supplierAddress: resolvedLegalProfile?.address,
                      supplierRegCom: resolvedLegalProfile?.regCom,
                      customerName: viewingInvoice.client,
                      customerVat: matchedClient?.vatCode || undefined,
                      customerCountry: matchedClient?.countryCode || undefined,
                      tripRef: viewingInvoice.tripRef,
                      route: viewingInvoice.route,
                      trailerId: viewingInvoice.trailerId,
                      uitCode: uitCodes[viewingInvoice.invoiceNo] || undefined,
                      revenueEur: viewingInvoice.revenueEur,
                      groupageBonusEur: viewingInvoice.groupageBonusEur,
                    });
                    setFeedback(
                      `Fișierul ANAF e-Factura (UBL 2.1 XML) pentru ${viewingInvoice.invoiceNo} a fost descărcat.`
                    );
                  }}
                  className="px-3.5 py-2 rounded-full tahoe-btn-secondary text-white/90 hover:text-white font-bold text-xs inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>e-Factura XML</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const parts = viewingInvoice.route.split(' → ');
                    const inv = viewingInvoice;
                    const matchedClient = findMatchingClientForInvoice(inv.client);
                    closeViewingInvoice();
                    setPrintableDoc({
                      docType: 'INVOICE',
                      referenceNo: inv.invoiceNo.replace('BTS-2026-', ''),
                      clientName: inv.client,
                      clientVat: matchedClient?.vatCode,
                      clientCountry: matchedClient?.countryCode,
                      fromCity: parts[0] || 'Oradea',
                      toCity: parts[parts.length - 1] || 'Rotterdam',
                      cargoDesc: 'Transport internațional marfă + Grupaj',
                      ldm: trObj?.occupiedLdm ?? 0,
                      weightTons: trObj?.currentWeightTons ?? 0,
                      tempRegime: trObj
                        ? `Z1: ${trObj.zone1Temp}°C / Z2: +${trObj.zone2Temp}°C`
                        : 'Bi-Temp',
                      tractorPlate: trPlate,
                      trailerPlate: trObj?.id || inv.trailerId,
                      driverName: trObj?.driver1.name || '—',
                      revenueEur: inv.revenueEur,
                    });
                  }}
                  title="Printează"
                  aria-label="Printează factura"
                  className="w-9 h-9 rounded-full tahoe-btn-secondary text-white/90 hover:text-white inline-flex items-center justify-center cursor-pointer transition"
                >
                  <Printer className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={closeViewingInvoice}
                  className="px-4 py-2 rounded-full tahoe-btn-secondary text-white font-bold text-xs cursor-pointer"
                >
                  Închide
                </button>
              </div>
            </div>
          </div>
        );
      })()}

      {/* =====================================================================
          MODAL 2B: VIEW COMPLETE CLIENT DETAILS
      ====================================================================== */}
      {viewingClient && (() => {
        const keyword = viewingClient.name.split(/\s+/)[0]?.toLowerCase() || '';
        const matchingInvoices = keyword
          ? invoices.filter((inv) =>
            inv.client.toLowerCase().includes(keyword)
          )
          : [];
        const matchingSegments = keyword
          ? trailers.flatMap((tr) =>
            tr.segments
              .filter((seg) =>
                seg.loadingOrders.some((lo) => lo.toLowerCase().includes(keyword))
              )
              .map((seg) => ({
                trailerId: tr.id,
                tractorId: tr.tractorId,
                route: `${seg.fromCity} → ${seg.toCity}`,
                orders: seg.loadingOrders.filter((lo) =>
                  lo.toLowerCase().includes(keyword)
                ),
              }))
          )
          : [];
        const cleanViewingActivity = viewingClient.cargoCategory
          ? viewingClient.cargoCategory.replace(/\s*\([+-]?\d+\s*°C\)/gi, '').trim()
          : '';
        return (
          <div
            onClick={() => setViewingClient(null)}
            className="modal-backdrop-lock fixed inset-0 z-50 bg-black/70 backdrop-blur-md flex items-center justify-center p-4 overflow-y-auto overscroll-contain"
          >
            <div
              role="dialog"
              aria-modal="true"
              aria-label={`Detalii client ${viewingClient.name}`}
              onClick={(e) => e.stopPropagation()}
              className="tahoe-glass-elevated rounded-[26px] max-w-2xl w-full p-5 sm:p-6 space-y-4 shadow-2xl border border-white/20 max-h-[92vh] overflow-y-auto overscroll-contain"
            >
              <div className="flex flex-nowrap items-start justify-between gap-3 border-b border-white/15 pb-3">
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <CountryFlagBadge code={viewingClient.countryCode} />
                    <span className="text-[11px] font-bold text-white/80 tabular-nums">
                      CUI/VAT: {viewingClient.vatCode}
                    </span>
                    <span className="text-[11px] font-bold text-[#30D158] bg-emerald-500/15 border border-emerald-500/30 px-2 py-0.5 rounded-full">
                      Scadență {viewingClient.paymentTermDays ?? 30} zile
                    </span>
                    {(() => {
                      const vr = resolveClientRiskPresentation(viewingClient);
                      if (!vr) return null;
                      return (
                        <span
                          className={`inline-flex items-center gap-1.5 text-[11px] font-extrabold px-2.5 py-0.5 rounded-full border tabular-nums ${
                            vr.tone === 'rose'
                              ? 'bg-rose-500/15 border-rose-500/35 text-rose-300'
                              : vr.tone === 'amber'
                                ? 'bg-amber-500/15 border-amber-500/35 text-amber-300'
                                : 'bg-emerald-500/15 border-emerald-500/35 text-emerald-300'
                          }`}
                        >
                          <span
                            className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                              vr.tone === 'rose'
                                ? 'bg-[#FF453A]'
                                : vr.tone === 'amber'
                                  ? 'bg-[#FF9F0A]'
                                  : 'bg-[#30D158]'
                            }`}
                          />
                          <span>
                            {vr.grade} ({vr.score}/100) · Risc {vr.riskText.toLowerCase()}
                          </span>
                        </span>
                      );
                    })()}
                  </div>
                  <h3 className="text-lg sm:text-xl font-extrabold text-white leading-tight">
                    {viewingClient.name}
                  </h3>
                  {cleanViewingActivity && (
                    <p className="text-xs text-white/65">{cleanViewingActivity}</p>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => setViewingClient(null)}
                  aria-label="Închide fereastra"
                  className="w-9 h-9 rounded-full tahoe-card-inner border border-white/15 hover:bg-white/15 text-white flex items-center justify-center cursor-pointer shrink-0 transition"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {(viewingClient.regCom ||
                viewingClient.administrator ||
                viewingClient.contactPerson ||
                viewingClient.address ||
                viewingClient.verificationSummary) && (
                  <div className="tahoe-card-inner rounded-2xl p-3.5 border border-white/10 space-y-2 text-xs">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-[11px] font-extrabold uppercase tracking-wider text-[#64D2FF]">
                        Date Oficiale, Administratori &amp; Risc
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          const target = { ...viewingClient };
                          setVerifyingClientState({
                            client: target,
                            autoVerifyOnOpen: !target.verificationSummary,
                          });
                        }}
                        className="px-3 py-1 rounded-full tahoe-btn-secondary text-[#64D2FF] font-bold text-[11px] inline-flex items-center gap-1 cursor-pointer"
                      >
                        <ChartNoAxesCombined className="w-3.5 h-3.5" />
                        <span>Analiză firmă</span>
                      </button>
                    </div>
                    {(() => {
                      const vr = resolveClientRiskPresentation(viewingClient);
                      if (!vr) return null;
                      return (
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-0.5">
                          <div className="rounded-xl px-2.5 py-2 bg-white/[0.04] border border-white/10">
                            <div className="text-[10px] font-bold uppercase tracking-wider text-white/50">
                              Scoring &amp; Risc
                            </div>
                            <div className="text-xs font-extrabold text-white tabular-nums mt-0.5">
                              {vr.grade} ({vr.score}/100) · {vr.riskText}
                            </div>
                          </div>
                          <div className="rounded-xl px-2.5 py-2 bg-white/[0.04] border border-white/10">
                            <div className="text-[10px] font-bold uppercase tracking-wider text-white/50">
                              Credit Recomandat
                            </div>
                            <div className="text-xs font-extrabold text-white tabular-nums mt-0.5">
                              {vr.limitText}
                            </div>
                          </div>
                          <div className="rounded-xl px-2.5 py-2 bg-white/[0.04] border border-white/10">
                            <div className="text-[10px] font-bold uppercase tracking-wider text-white/50">
                              Situație Legală / VIES
                            </div>
                            <div className="text-xs font-extrabold text-white tabular-nums mt-0.5">
                              {vr.signalText}
                            </div>
                          </div>
                        </div>
                      );
                    })()}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[11px]">
                      <div>
                        <span className="text-white/55">Nr. Reg. Com.: </span>
                        <strong className="text-white tabular-nums">
                          {viewingClient.regCom || viewingClient.verificationSummary?.regCom || '—'}
                        </strong>
                      </div>
                      <div>
                        <span className="text-white/55">Contact / Admin / Director: </span>
                        <strong className="text-white">
                          {viewingClient.contactPerson ||
                            viewingClient.administrator ||
                            viewingClient.verificationSummary?.administratorNames?.join(', ') ||
                            '—'}
                        </strong>
                      </div>
                      {(viewingClient.address || viewingClient.verificationSummary?.caenDesc) && (
                        <div className="sm:col-span-2 flex flex-wrap items-center justify-between gap-2 text-white/75">
                          <span>
                            <strong className="text-white/90">Sediu Social: </strong>
                            {viewingClient.address || viewingClient.verificationSummary?.caenDesc}
                          </span>
                          {viewingClient.address && (
                            <a
                              href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(viewingClient.address)}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 text-[10.5px] font-bold text-[#64D2FF] hover:underline shrink-0"
                            >
                              <span>Harta Google Maps</span>
                              <ExternalLink className="w-3 h-3" />
                            </a>
                          )}
                        </div>
                      )}
                      {(viewingClient.workLocations || []).length > 0 && (
                        <div className="sm:col-span-2 pt-1.5 border-t border-white/10 space-y-1.5">
                          <div className="text-[10.5px] font-extrabold uppercase tracking-wider text-[#64D2FF]">
                            Puncte de Lucru ({viewingClient.workLocations!.length})
                          </div>
                          <div className="space-y-1">
                            {viewingClient.workLocations!.map((wl) => (
                              <div
                                key={wl.id}
                                className="flex flex-wrap items-center justify-between gap-2 px-2.5 py-1.5 rounded-xl bg-white/[0.04] border border-white/10"
                              >
                                <div className="flex items-center gap-2 min-w-0">
                                  <CountryFlagBadge code={wl.countryCode || viewingClient.countryCode} />
                                  <span className="font-bold text-white truncate">{wl.label}:</span>
                                  <span className="text-white/75 truncate">{wl.address}</span>
                                </div>
                                <a
                                  href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(wl.address)}`}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="inline-flex items-center gap-1 text-[10px] font-bold text-[#64D2FF] hover:underline shrink-0"
                                >
                                  <span>Google Maps</span>
                                  <ExternalLink className="w-2.5 h-2.5" />
                                </a>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                )}

              <div className="tahoe-card-inner rounded-2xl p-3.5 border border-white/10 space-y-2 text-xs">
                <div className="text-[11px] font-extrabold uppercase tracking-wider text-[#64D2FF]">
                  Persoană de Contact &amp; Comunicare Directă
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
                  <div className="flex items-center gap-2 text-white">
                    <User className="w-3.5 h-3.5 text-[#64D2FF] shrink-0" />
                    <span className="font-bold truncate">
                      {viewingClient.contactPerson ||
                        viewingClient.administrator ||
                        viewingClient.verificationSummary?.administratorNames?.join(', ') ||
                        '—'}
                    </span>
                  </div>
                  {viewingClient.email ? (
                    <a
                      href={`mailto:${viewingClient.email}`}
                      className="flex items-center gap-2 text-[#64D2FF] hover:underline truncate"
                    >
                      <Mail className="w-3.5 h-3.5 shrink-0" />
                      <span className="truncate">{viewingClient.email}</span>
                    </a>
                  ) : (
                    <div className="flex items-center gap-2 text-white/50 truncate">
                      <Mail className="w-3.5 h-3.5 shrink-0" />
                      <span>—</span>
                    </div>
                  )}
                  {viewingClient.phone ? (
                    <a
                      href={`tel:${viewingClient.phone.replace(/\s+/g, '')}`}
                      className="flex items-center gap-2 text-[#30D158] hover:underline tabular-nums truncate"
                    >
                      <Phone className="w-3.5 h-3.5 shrink-0" />
                      <span className="truncate">{viewingClient.phone}</span>
                    </a>
                  ) : (
                    <div className="flex items-center gap-2 text-white/50 truncate">
                      <Phone className="w-3.5 h-3.5 shrink-0" />
                      <span>—</span>
                    </div>
                  )}
                  {(() => {
                    const site = formatClientWebsiteLink(viewingClient.website);
                    return site ? (
                      <a
                        href={site.href}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex items-center gap-2 text-[#64D2FF] hover:underline truncate"
                      >
                        <Globe2 className="w-3.5 h-3.5 shrink-0" />
                        <span className="truncate">{site.label}</span>
                      </a>
                    ) : (
                      <div className="flex items-center gap-2 text-white/50 truncate">
                        <Globe2 className="w-3.5 h-3.5 shrink-0" />
                        <span>—</span>
                      </div>
                    );
                  })()}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div className="tahoe-card-inner rounded-2xl p-3.5 border border-white/10 space-y-2">
                  <div className="text-[11px] font-extrabold uppercase tracking-wider text-white/65">
                    Curse Active &amp; Segmente Alocate ({matchingSegments.length})
                  </div>
                  {matchingSegments.length === 0 ? (
                    <div className="text-white/55 text-[11px]">
                      Nicio comandă activă alocată pe segmentele de azi. Clientul este gata de alocare din Planning 7 Zile.
                    </div>
                  ) : (
                    <div className="space-y-1.5 max-h-36 overflow-y-auto pr-1">
                      {matchingSegments.map((ms, i) => (
                        <div
                          key={`${ms.trailerId}-${i}`}
                          className="rounded-xl bg-white/5 px-2.5 py-2 border border-white/10 space-y-0.5"
                        >
                          <div className="font-bold text-white flex items-center justify-between gap-2">
                            <span>{ms.trailerId} ({ms.tractorId})</span>
                            <span className="text-[#64D2FF] text-[10.5px]">{ms.route}</span>
                          </div>
                          {ms.orders.map((ord, j) => (
                            <div key={j} className="text-[10.5px] text-white/65 truncate">
                              • {ord}
                            </div>
                          ))}
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div className="tahoe-card-inner rounded-2xl p-3.5 border border-white/10 space-y-2">
                  <div className="text-[11px] font-extrabold uppercase tracking-wider text-white/65">
                    Facturi &amp; Istoric Financiar ({matchingInvoices.length})
                  </div>
                  {matchingInvoices.length === 0 ? (
                    <div className="text-white/55 text-[11px]">
                      Nicio factură emisă încă în lotul curent pentru {viewingClient.name}.
                    </div>
                  ) : (
                    <div className="space-y-1.5 max-h-36 overflow-y-auto pr-1">
                      {matchingInvoices.map((inv) => (
                        <div
                          key={inv.invoiceNo}
                          className="rounded-xl bg-white/5 px-2.5 py-2 border border-white/10 flex items-center justify-between gap-2"
                        >
                          <div className="min-w-0">
                            <div className="font-bold text-white truncate">
                              {inv.invoiceNo} · {inv.tripRef}
                            </div>
                            <div className="text-[10.5px] text-white/60 truncate">
                              {inv.route}
                            </div>
                          </div>
                          <div className="text-right shrink-0">
                            <div className="font-extrabold text-[#30D158] tabular-nums whitespace-nowrap">
                              {inv.revenueEur}&#160;€
                            </div>
                            <div className="text-[10px] text-white/55">{inv.status}</div>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              <div className="pt-2 flex flex-wrap items-center justify-between gap-2 border-t border-white/15">
                <button
                  type="button"
                  onClick={() => {
                    const id = viewingClient.id;
                    const name = viewingClient.name;
                    setViewingClient(null);
                    handleDeleteClient(id, name);
                  }}
                  title="Șterge client"
                  aria-label="Șterge client"
                  className="w-9 h-9 rounded-full bg-rose-500/15 hover:bg-rose-500/25 border border-rose-500/35 text-rose-400 inline-flex items-center justify-center cursor-pointer transition"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      const target = { ...viewingClient };
                      setViewingClient(null);
                      setVerifyingClientState({
                        client: target,
                        autoVerifyOnOpen: true,
                      });
                    }}
                    className="px-4 py-2 rounded-full tahoe-btn-secondary text-[#64D2FF] font-bold text-xs inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <ChartNoAxesCombined className="w-3.5 h-3.5" />
                    <span>Verifică CUI</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const copy = { ...viewingClient };
                      setViewingClient(null);
                      setEditingClient(copy);
                    }}
                    title="Editează client"
                    aria-label="Editează client"
                    className="w-9 h-9 rounded-full tahoe-btn-primary text-white inline-flex items-center justify-center cursor-pointer transition"
                  >
                    <Edit3 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </div>
          </div>
        );
      })()}

      {/* =====================================================================
          MODAL 3: ADD / EDIT CLEAN CLIENT DIRECTORY ENTRY
      ====================================================================== */}
      {editingClient && (
        <div
          onClick={() => setEditingClient(null)}
          className="modal-backdrop-lock fixed inset-0 z-50 bg-black/70 backdrop-blur-md flex items-center justify-center p-4 overflow-y-auto overscroll-contain"
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label={editingClient.name ? `Editare client ${editingClient.name}` : 'Adaugă client nou'}
            onClick={(e) => e.stopPropagation()}
            className="tahoe-glass-elevated rounded-[26px] max-w-2xl w-full p-5 sm:p-6 space-y-4 shadow-2xl border border-white/20 max-h-[92vh] overflow-y-auto overscroll-contain"
          >
            <div className="flex flex-nowrap items-start justify-between gap-3 border-b border-white/15 pb-3">
              <div className="min-w-0 flex-1 space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-[11px] font-extrabold uppercase tracking-wider text-[#64D2FF]">
                    BAZĂ DE CLIENȚI
                  </span>
                  <span
                    data-testid="client-modal-country-badge"
                    className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-white/[0.06] border border-white/12 text-[10.5px] font-bold text-white/85"
                  >
                    <CountryFlagBadge code={editingClient.countryCode || 'RO'} showCode={false} />
                    <span>
                      {(editingClient.countryCode || 'RO').toUpperCase() === 'RO'
                        ? 'RO · România (Intern)'
                        : `${(editingClient.countryCode || 'EU').toUpperCase()} · ${getCountryDisplayName(editingClient.countryCode)} (Extern)`}
                    </span>
                  </span>
                </div>
                <h3 className="text-lg font-extrabold text-white truncate">
                  {editingClient.name || 'Adaugă Client Nou în Bază'}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setEditingClient(null)}
                aria-label="Închide fereastra"
                className="w-9 h-9 rounded-full tahoe-card-inner border border-white/15 hover:bg-white/15 text-white flex items-center justify-center cursor-pointer shrink-0 transition"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveClientRecord} className="space-y-3 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
                <div className="sm:col-span-5">
                  <label className="block font-bold text-white/80 mb-1">
                    Denumire Companie Client
                  </label>
                  <input
                    type="text"
                    required
                    value={editingClient.name}
                    onChange={(e) =>
                      setEditingClient({ ...editingClient, name: e.target.value })
                    }
                    placeholder=""
                    className="w-full tahoe-card-inner rounded-xl px-3 py-2 text-white font-bold border border-white/15"
                  />
                </div>
                <div className="sm:col-span-3">
                  <label className="flex items-center justify-between gap-1 font-bold text-white/80 mb-1">
                    <span>Țară Firmă</span>
                    <CountryFlagBadge code={editingClient.countryCode || 'RO'} showCode={false} />
                  </label>
                  <select
                    data-testid="client-country-select"
                    aria-label="Țară Firmă"
                    value={(editingClient.countryCode || 'RO').toUpperCase()}
                    onChange={(e) =>
                      setEditingClient({
                        ...editingClient,
                        countryCode: e.target.value.toUpperCase(),
                      })
                    }
                    className="w-full tahoe-card-inner rounded-xl px-2.5 py-2 text-white font-bold border border-white/15 cursor-pointer"
                  >
                    {COUNTRY_FLAG_OPTIONS.map((opt) => (
                      <option key={opt.code} value={opt.code}>
                        {opt.code} — {opt.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="sm:col-span-4">
                  <div className="flex items-center justify-between gap-1.5 mb-1 whitespace-nowrap">
                    <label className="font-bold text-white/80 inline-flex items-center gap-1 whitespace-nowrap">
                      <span>Cod CUI / VAT</span>
                      {cuiAutoFillStatus && !isAutoFillingCui && (
                        <span title={cuiAutoFillStatus} className="inline-flex items-center shrink-0">
                          <CheckCircle2 className="w-3.5 h-3.5 text-[#30D158]" />
                        </span>
                      )}
                    </label>
                    {authToken && (
                      <button
                        type="button"
                        disabled={isAutoFillingCui || (!editingClient.vatCode.trim() && !editingClient.name.trim())}
                        onClick={() => {
                          if (!editingClient) return;
                          void runClientFormCuiLookup({
                            clientId: editingClient.id,
                            name: editingClient.name,
                            vatCode: editingClient.vatCode,
                            countryCode: editingClient.countryCode,
                            isManual: true,
                          });
                        }}
                        className="text-[10.5px] font-extrabold text-[#64D2FF] hover:underline inline-flex items-center gap-1 cursor-pointer disabled:opacity-45 whitespace-nowrap shrink-0"
                        title="Preia automat denumirea, sediul social și administratorul din ANAF / ONRC / VIES"
                      >
                        {isAutoFillingCui ? (
                          <Loader2 className="w-3 h-3 animate-spin" />
                        ) : (
                          <ChartNoAxesCombined className="w-3 h-3" />
                        )}
                        <span>{isAutoFillingCui ? 'Caut...' : 'Verifică CUI'}</span>
                      </button>
                    )}
                  </div>
                  <input
                    type="text"
                    required
                    value={editingClient.vatCode}
                    onChange={(e) => {
                      const val = e.target.value;
                      const cleanPrefix = val.trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
                      const leadRaw = /^([A-Z]{2})/.exec(cleanPrefix)?.[1];
                      const recognizedLead =
                        leadRaw &&
                        (leadRaw === 'EL' ||
                          COUNTRY_FLAG_OPTIONS.some((o) => o.code === leadRaw))
                          ? leadRaw === 'EL'
                            ? 'GR'
                            : leadRaw
                          : '';
                      // Schimbăm automat țara DOAR când utilizatorul tastează explicit un prefix ISO de 2 litere (ex: BE..., DE..., RO...)
                      // NICIODATĂ nu suprascriem o țară străină selectată înapoi pe RO când se introduc cifre sau puncte (ex: 0785.292.895)
                      const nextCountry = recognizedLead || editingClient.countryCode || 'RO';
                      setCuiAutoFillStatus(null);
                      setEditingClient({
                        ...editingClient,
                        vatCode: val,
                        countryCode: nextCountry,
                      });
                    }}
                    onBlur={() => {
                      const rawVat = editingClient.vatCode.trim();
                      const cleanVat = rawVat.toUpperCase().replace(/[^A-Z0-9]/g, '');
                      const selectedCc = (editingClient.countryCode || 'RO').toUpperCase();
                      const lookupKey = `${selectedCc}:${cleanVat}`;
                      const isReady =
                        (selectedCc === 'RO' && /^(?:RO)?\d{6,10}$/.test(cleanVat)) ||
                        (selectedCc !== 'RO' && /^(?:[A-Z]{2})?[A-Z0-9]{7,13}$/.test(cleanVat)) ||
                        /^[A-Z]{2}[A-Z0-9]{7,13}$/.test(cleanVat);
                      if (isReady && lookupKey !== lastAutoLookedVatRef.current && !isAutoFillingCui) {
                        void runClientFormCuiLookup({
                          clientId: editingClient.id,
                          name: editingClient.name,
                          vatCode: rawVat,
                          countryCode: selectedCc,
                          isManual: false,
                        });
                      }
                    }}
                    placeholder=""
                    className="w-full tahoe-card-inner rounded-xl px-3 py-2 text-white font-bold border border-white/15"
                  />
                </div>
              </div>

              {/* Sediu Social (Auto din ANAF / VIES + Asistență Google Maps) */}
              <div
                data-testid="client-hq-address-wrap"
                className="tahoe-card-inner rounded-2xl p-3 border border-white/12 space-y-1.5"
              >
                <GoogleMapsAddressInput
                  label="Sediu Social Oficial (preluat automat din CUI/VAT · asistat Google Maps)"
                  inputTestId="client-hq-addr-input"
                  preferFullAddressOnly
                  value={editingClient.address ?? ''}
                  onChange={(val) =>
                    setEditingClient((prev) => (prev ? { ...prev, address: val } : prev))
                  }
                  onSelectPlace={(place) =>
                    setEditingClient((prev) =>
                      prev
                        ? {
                            ...prev,
                            address: place.fullAddress,
                            countryCode: prev.countryCode || place.countryCode,
                          }
                        : prev
                    )
                  }
                  placeholder=""
                />
                {cuiAutoFillStatus && (editingClient.address || '').trim().length > 0 && (
                  <div className="flex items-center gap-1.5 text-[10.5px] font-semibold text-[#30D158]">
                    <CheckCircle2 className="w-3 h-3 shrink-0" />
                    <span>Sediu social preluat automat din registru</span>
                  </div>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-bold text-white/80 mb-1">
                    Persoană de Contact / Administrator / Director
                  </label>
                  <input
                    data-testid="client-contact-admin-input"
                    type="text"
                    value={editingClient.contactPerson || editingClient.administrator || ''}
                    onChange={(e) =>
                      setEditingClient({
                        ...editingClient,
                        contactPerson: e.target.value,
                        administrator: e.target.value,
                      })
                    }
                    placeholder=""
                    className="w-full tahoe-card-inner rounded-xl px-3 py-2 text-white font-bold border border-white/15"
                  />
                </div>
                <div>
                  <label className="block font-bold text-white/80 mb-1">
                    Telefon Contact
                  </label>
                  <input
                    type="text"
                    value={editingClient.phone ?? ''}
                    onChange={(e) =>
                      setEditingClient({
                        ...editingClient,
                        phone: e.target.value,
                      })
                    }
                    placeholder=""
                    className="w-full tahoe-card-inner rounded-xl px-3 py-2 text-white font-bold border border-white/15"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
                <div className="sm:col-span-5">
                  <label className="block font-bold text-white/80 mb-1">
                    E-mail Client
                  </label>
                  <input
                    type="email"
                    value={editingClient.email ?? ''}
                    onChange={(e) =>
                      setEditingClient({
                        ...editingClient,
                        email: e.target.value,
                      })
                    }
                    placeholder=""
                    className="w-full tahoe-card-inner rounded-xl px-3 py-2 text-white font-bold border border-white/15"
                  />
                </div>
                <div className="sm:col-span-5">
                  <label className="block font-bold text-white/80 mb-1">
                    Website Firmă
                  </label>
                  <input
                    data-testid="client-website-input"
                    type="text"
                    value={editingClient.website ?? ''}
                    onChange={(e) =>
                      setEditingClient({
                        ...editingClient,
                        website: e.target.value,
                      })
                    }
                    placeholder=""
                    className="w-full tahoe-card-inner rounded-xl px-3 py-2 text-white font-bold border border-white/15"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block font-bold text-white/80 mb-1">
                    Scadență (zile)
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={editingClient.paymentTermDays ?? 30}
                    onChange={(e) =>
                      setEditingClient({
                        ...editingClient,
                        paymentTermDays: Number(e.target.value),
                      })
                    }
                    className="w-full tahoe-card-inner rounded-xl px-3 py-2 text-white font-bold tabular-nums border border-white/15"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="sm:col-span-2">
                  <label className="block font-bold text-white/80 mb-1">
                    Domeniu / Observații Client (opțional)
                  </label>
                  <input
                    type="text"
                    value={editingClient.cargoCategory}
                    onChange={(e) =>
                      setEditingClient({
                        ...editingClient,
                        cargoCategory: e.target.value,
                      })
                    }
                    placeholder=""
                    className="w-full tahoe-card-inner rounded-xl px-3 py-2 text-white font-bold border border-white/15"
                  />
                </div>
                <div>
                  <label className="block font-bold text-white/80 mb-1">
                    Nr. Reg. Com. (ONRC)
                  </label>
                  <input
                    type="text"
                    value={editingClient.regCom ?? ''}
                    onChange={(e) =>
                      setEditingClient({
                        ...editingClient,
                        regCom: e.target.value,
                      })
                    }
                    placeholder=""
                    className="w-full tahoe-card-inner rounded-xl px-3 py-2 text-white font-bold border border-white/15 tabular-nums"
                  />
                </div>
              </div>

              {/* Puncte de Lucru / Adrese Încărcare-Descărcare asistate cu Google Maps */}
              <div className="tahoe-card-inner rounded-2xl p-3 border border-white/12 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-wider text-[#64D2FF]">
                    <MapPin className="w-3.5 h-3.5 shrink-0" />
                    <span>
                      Puncte de Lucru / Depozite ({(editingClient.workLocations || []).length})
                    </span>
                  </div>
                  <button
                    type="button"
                    data-testid="add-client-work-loc-btn"
                    onClick={() =>
                      setEditingClient((prev) =>
                        prev
                          ? {
                              ...prev,
                              workLocations: [
                                ...(prev.workLocations || []),
                                {
                                  id: `wl-${Date.now()}`,
                                  label: `Punct de lucru #${(prev.workLocations || []).length + 1}`,
                                  address: '',
                                  countryCode: prev.countryCode || 'RO',
                                },
                              ],
                            }
                          : prev
                      )
                    }
                    className="px-2.5 py-1 rounded-full tahoe-btn-secondary text-[#64D2FF] text-[10.5px] font-extrabold inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Plus className="w-3 h-3" />
                    <span>Adaugă Punct de Lucru</span>
                  </button>
                </div>

                {(editingClient.workLocations || []).length === 0 ? (
                  <p className="text-[11px] text-white/55">
                    Adaugă depozite, fabrici sau puncte de încărcare/descărcare folosind căutarea Google Maps pentru adrese exacte.
                  </p>
                ) : (
                  <div className="space-y-2">
                    {(editingClient.workLocations || []).map((wl, wIdx) => (
                      <div
                        key={wl.id}
                        data-testid={`client-work-loc-${wIdx}`}
                        className="p-2.5 rounded-xl bg-white/[0.04] border border-white/10 space-y-2"
                      >
                        <div className="flex items-center gap-2">
                          <CountryFlagBadge code={wl.countryCode || editingClient.countryCode || 'RO'} />
                          <input
                            type="text"
                            data-testid={`client-work-loc-label-${wIdx}`}
                            value={wl.label}
                            onChange={(e) => {
                              const nextVal = e.target.value;
                              setEditingClient((prev) =>
                                prev
                                  ? {
                                      ...prev,
                                      workLocations: (prev.workLocations || []).map((item) =>
                                        item.id === wl.id ? { ...item, label: nextVal } : item
                                      ),
                                    }
                                  : prev
                              );
                            }}
                            placeholder="Denumire punct de lucru"
                            className="flex-1 min-w-0 tahoe-card-inner rounded-xl px-2.5 py-1.5 text-white font-bold border border-white/15 text-[11px]"
                          />
                          <button
                            type="button"
                            onClick={() =>
                              setEditingClient((prev) =>
                                prev
                                  ? {
                                      ...prev,
                                      workLocations: (prev.workLocations || []).filter(
                                        (item) => item.id !== wl.id
                                      ),
                                    }
                                  : prev
                              )
                            }
                            aria-label={`Șterge ${wl.label || 'punct de lucru'}`}
                            className="p-1.5 rounded-full tahoe-btn-secondary text-rose-300 hover:bg-rose-500/20 cursor-pointer shrink-0"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                        <GoogleMapsAddressInput
                          preferFullAddressOnly
                          inputTestId={`client-work-loc-addr-${wIdx}`}
                          value={wl.address}
                          onChange={(val) =>
                            setEditingClient((prev) =>
                              prev
                                ? {
                                    ...prev,
                                    workLocations: (prev.workLocations || []).map((item) =>
                                      item.id === wl.id ? { ...item, address: val } : item
                                    ),
                                  }
                                : prev
                            )
                          }
                          onSelectPlace={(place) =>
                            setEditingClient((prev) =>
                              prev
                                ? {
                                    ...prev,
                                    workLocations: (prev.workLocations || []).map((item) =>
                                      item.id === wl.id
                                        ? {
                                            ...item,
                                            address: place.fullAddress,
                                            city: place.city,
                                            countryCode: place.countryCode,
                                            lat: place.lat,
                                            lng: place.lng,
                                          }
                                        : item
                                    ),
                                  }
                                : prev
                            )
                          }
                          placeholder="Adresă Google Maps"
                        />
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="pt-3 flex flex-wrap items-center justify-between gap-2">
                {authToken && (editingClient.vatCode.trim().length >= 4 || editingClient.name.trim().length >= 3) ? (
                  <button
                    type="button"
                    data-testid="client-modal-company-analysis-btn"
                    onClick={() => {
                      if (!editingClient) return;
                      const existingMatch = clientsList.find((c) => c.id === editingClient.id) || null;
                      setVerifyingClientState({
                        client: existingMatch,
                        initialName: editingClient.name,
                        initialVatCode: editingClient.vatCode,
                        initialCountryCode: editingClient.countryCode,
                        autoVerifyOnOpen: true,
                      });
                    }}
                    className="px-3.5 py-2 rounded-full tahoe-btn-secondary text-[#64D2FF] font-bold inline-flex items-center gap-1.5 cursor-pointer"
                    title="Deschide analiza completă a firmei (Bilanțuri, Altman Z, Administratori ONRC, Just.ro)"
                  >
                    <ChartNoAxesCombined className="w-3.5 h-3.5" />
                    <span>Analiză firmă</span>
                  </button>
                ) : (
                  <span />
                )}
                <div className="flex items-center gap-2 ml-auto">
                  <button
                    type="button"
                    onClick={() => setEditingClient(null)}
                    className="px-4 py-2 rounded-full tahoe-btn-secondary text-white font-bold cursor-pointer"
                  >
                    Anulează
                  </button>
                  <button
                    type="submit"
                    className="px-5 py-2 rounded-full tahoe-btn-primary text-white font-bold cursor-pointer"
                  >
                    Salvează client
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Complete Vehicle & Semi-Trailer Dossier Modal (with 3D Studio Render, VIN Decoder & OEM Color) */}
      {selectedDossier && (
        <VehicleDossierModal
          key={`${selectedDossier.trailerId}-${selectedDossier.initialTab}-${selectedDossier.customItem?.id || 'fleet'}`}
          trailer={
            trailers.find((t) => t.id === selectedDossier.trailerId) ||
            trailers[0]
          }
          techRecord={
            fleetTechMap[selectedDossier.trailerId] ||
            DEFAULT_FLEET_TECH['BH 67 STS']
          }
          vinPair={
            fleetVinsMap[selectedDossier.trailerId] ||
            FLEET_VIN_DATABASE['BH 67 STS']
          }
          initialTab={selectedDossier.initialTab}
          customItem={selectedDossier.customItem}
          onClose={() => setSelectedDossier(null)}
          onSaveTechAndVin={handleSaveDossierTechAndVin}
        />
      )}

      {/* Client Official Verification & Risk Modal (portal.just.ro + ANAF + VIES + GLEIF + Admins) */}
      <ClientVerificationModal
        open={Boolean(verifyingClientState)}
        onClose={() => setVerifyingClientState(null)}
        client={verifyingClientState?.client || null}
        initialName={verifyingClientState?.initialName}
        initialVatCode={verifyingClientState?.initialVatCode}
        initialCountryCode={verifyingClientState?.initialCountryCode}
        autoVerifyOnOpen={verifyingClientState?.autoVerifyOnOpen ?? true}
        authToken={authToken}
        tenantId={activeTenant?.id || 'blue-trans'}
        userRole={userRole}
        integrationStatus={integrationStatus}
        onVerificationComplete={(rep: ClientVerificationReport, updatedWorkspace?: TmsWorkspacePayload) => {
          if (verifyingClientState?.client) {
            applyClientVerificationResult(
              verifyingClientState.client.id,
              rep,
              updatedWorkspace,
              `Verificat oficial client: ${verifyingClientState.client.name}`
            );
          }
        }}
        onSaveAdministratorToClient={(clientId, adminText) => {
          const updatedList = clientsList.map((c) =>
            c.id === clientId
              ? {
                ...c,
                contactPerson: adminText,
                administrator: adminText,
                administrators: adminText
                  .split(/[;,]+/)
                  .map((s) => s.trim())
                  .filter(Boolean),
              }
              : c
          );
          commitClients(updatedList, 'Actualizat administrator / contact client');
          setFeedback('Administratorul / contactul clientului a fost salvat în baza de date.');
        }}
        onAddClientFromReport={(rep) => {
          const adminsJoined = rep.administrators.map((a) => a.name).join(', ');
          const newRec: SavedClientRecord = {
            id: `cli-${Date.now()}`,
            name:
              rep.anafGeneral?.denumire ||
              rep.vies?.name ||
              rep.gleif?.legalName ||
              rep.inputName ||
              rep.vatCode,
            countryCode: rep.countryCode || 'RO',
            vatCode: rep.vatCode || '',
            defaultFromCity: '',
            defaultToCity: '',
            defaultTemp: 0,
            defaultLdm: 0,
            defaultWeightTons: 0,
            cargoCategory: rep.anafBilantYears[0]?.caenDesc || rep.euRegistry?.caenDesc || '',
            contactPerson: adminsJoined,
            email: rep.contactInfo?.email || rep.euRegistry?.email || '',
            phone: rep.contactInfo?.phone || rep.anafGeneral?.telefon || rep.euRegistry?.phone || '',
            website: rep.contactInfo?.website || rep.euRegistry?.website || '',
            paymentTermDays: rep.summary.recommendedPaymentDays || 30,
            regCom: rep.anafGeneral?.nrRegCom || rep.euRegistry?.regNumber || rep.summary?.regCom || rep.gleif?.registeredAs || '',
            caenCode: rep.anafGeneral?.codCaen || rep.euRegistry?.caenCode || rep.summary?.caenCode || '',
            address: rep.anafGeneral?.adresaCompleta || rep.euRegistry?.address || rep.vies?.address || rep.gleif?.fullAddress || '',
            administrator: adminsJoined,
            administrators: rep.administrators.map((a) => a.name),
            verificationSummary: rep.summary,
          };
          commitClients([newRec, ...clientsList], `Adăugat client verificat: ${newRec.name}`);
          setVerifyingClientState(null);
          setFeedback(`Clientul "${newRec.name}" a fost adăugat în baza de clienți împreună cu raportul de risc.`);
        }}
        onOpenIntegrations={() => {
          setFeedback('Accesează Flotă → Integrări API pentru a introduce cheia FirmeAPI / OpenAPI / Termene.');
        }}
      />

      {/* Printable CMR & Fiscal Invoice Modal */}
      <CmrAndInvoiceModal
        docData={printableDoc}
        supplierProfile={
          resolvedLegalProfile
            ? {
              name: resolvedLegalProfile.companyName,
              cif: resolvedLegalProfile.companyCif,
              regCom: resolvedLegalProfile.regCom,
              address: resolvedLegalProfile.address,
              ibanEur: resolvedLegalProfile.ibanEur,
              swift: resolvedLegalProfile.swift,
            }
            : activeTenant
              ? {
                name: activeTenant.name,
                cif: activeTenant.vatCode,
              }
              : undefined
        }
        onClose={() => setPrintableDoc(null)}
      />

      {/* Bulk Edit Șoferi */}
      {showBulkEditDrivers && (
        <div
          onClick={() => setShowBulkEditDrivers(false)}
          className="modal-backdrop-lock fixed inset-0 z-[2100] bg-black/70 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <form
            role="dialog"
            aria-modal="true"
            aria-labelledby="bulk-edit-drivers-title"
            onSubmit={handleApplyBulkEditDrivers}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg rounded-[26px] tahoe-glass border border-white/15 p-5 sm:p-6 shadow-2xl space-y-4"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 id="bulk-edit-drivers-title" className="text-base font-extrabold text-white">
                  Editare în masă — Șoferi ({driversSelection.selectedCount} selectați)
                </h3>
                <p className="text-xs text-white/60 mt-0.5">
                  Lasă necompletate câmpurile pe care nu dorești să le modifici.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowBulkEditDrivers(false)}
                aria-label="Închide"
                className="w-8 h-8 rounded-full tahoe-btn-secondary flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider text-white/65 mb-1">
                  Status Disponibilitate
                </label>
                <select
                  aria-label="Status disponibilitate șoferi în masă"
                  value={bulkDriverStatus}
                  onChange={(e) =>
                    setBulkDriverStatus(
                      e.target.value as 'KEEP' | DriverDocumentRecord['availabilityStatus']
                    )
                  }
                  className="w-full tahoe-card-inner rounded-xl px-3 py-2 text-white font-semibold border border-white/15"
                >
                  <option value="KEEP">Fără modificare</option>
                  <option value="În cursă activă">În cursă activă</option>
                  <option value="Pauză 45m / Odihnă">Pauză 45m / Odihnă</option>
                  <option value="Disponibil Bază Oradea">Disponibil Bază Oradea</option>
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider text-white/65 mb-1">
                  Ansamblu Alocat
                </label>
                <input
                  type="text"
                  value={bulkDriverAssembly}
                  onChange={(e) => setBulkDriverAssembly(e.target.value)}
                  placeholder=""
                  className="w-full tahoe-card-inner rounded-xl px-3 py-2 text-white font-semibold border border-white/15"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider text-white/65 mb-1">
                  Expirare Permis
                </label>
                <input
                  type="text"
                  value={bulkDriverLicenseExpiry}
                  onChange={(e) => setBulkDriverLicenseExpiry(e.target.value)}
                  placeholder=""
                  className="w-full tahoe-card-inner rounded-xl px-3 py-2 text-white font-semibold border border-white/15"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider text-white/65 mb-1">
                  Card Tahograf
                </label>
                <input
                  type="text"
                  value={bulkDriverTachoExpiry}
                  onChange={(e) => setBulkDriverTachoExpiry(e.target.value)}
                  placeholder=""
                  className="w-full tahoe-card-inner rounded-xl px-3 py-2 text-white font-semibold border border-white/15"
                />
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowBulkEditDrivers(false)}
                className="px-4 py-2 rounded-full tahoe-btn-secondary text-xs font-bold text-white cursor-pointer"
              >
                Anulează
              </button>
              <button
                type="submit"
                className="px-5 py-2 rounded-full bg-[#0A84FF] hover:bg-[#0071E3] text-white text-xs font-extrabold cursor-pointer"
              >
                Aplică la {driversSelection.selectedCount} șoferi
              </button>
            </div>
          </form>
        </div>
      )}

      <BulkDeleteConfirmModal
        open={showBulkDeleteDrivers}
        title="Ștergere în masă — Șoferi"
        count={driversSelection.selectedCount}
        previewLabels={selectedDriverItems.map((d) => `${d.name} (${d.assignedAssembly})`)}
        onCancel={() => setShowBulkDeleteDrivers(false)}
        onConfirm={handleConfirmBulkDeleteDrivers}
      />

      {/* Bulk Edit Clienți */}
      {showBulkEditClients && (
        <div
          onClick={() => setShowBulkEditClients(false)}
          className="modal-backdrop-lock fixed inset-0 z-[2100] bg-black/70 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <form
            role="dialog"
            aria-modal="true"
            aria-labelledby="bulk-edit-clients-title"
            onSubmit={handleApplyBulkEditClients}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg rounded-[26px] tahoe-glass border border-white/15 p-5 sm:p-6 shadow-2xl space-y-4"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 id="bulk-edit-clients-title" className="text-base font-extrabold text-white">
                  Editare în masă — Clienți ({clientsSelection.selectedCount} selectați)
                </h3>
                <p className="text-xs text-white/60 mt-0.5">
                  Lasă necompletate câmpurile pe care nu dorești să le modifici.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowBulkEditClients(false)}
                aria-label="Închide"
                className="w-8 h-8 rounded-full tahoe-btn-secondary flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider text-white/65 mb-1">
                  Cod Țară (ISO)
                </label>
                <input
                  type="text"
                  maxLength={3}
                  value={bulkClientCountry}
                  onChange={(e) => setBulkClientCountry(e.target.value)}
                  placeholder=""
                  className="w-full tahoe-card-inner rounded-xl px-3 py-2 text-white font-semibold border border-white/15 uppercase"
                />
              </div>
              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider text-white/65 mb-1">
                  Scadență Plată (zile)
                </label>
                <input
                  type="number"
                  step="1"
                  min="0"
                  value={bulkClientPayTerm}
                  onChange={(e) => setBulkClientPayTerm(e.target.value)}
                  placeholder=""
                  className="w-full tahoe-card-inner rounded-xl px-3 py-2 text-white font-semibold border border-white/15"
                />
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowBulkEditClients(false)}
                className="px-4 py-2 rounded-full tahoe-btn-secondary text-xs font-bold text-white cursor-pointer"
              >
                Anulează
              </button>
              <button
                type="submit"
                className="px-5 py-2 rounded-full bg-[#0A84FF] hover:bg-[#0071E3] text-white text-xs font-extrabold cursor-pointer"
              >
                Aplică la {clientsSelection.selectedCount} clienți
              </button>
            </div>
          </form>
        </div>
      )}

      <BulkDeleteConfirmModal
        open={showBulkDeleteClients}
        title="Ștergere în masă — Clienți"
        count={clientsSelection.selectedCount}
        previewLabels={selectedClientItems.map((c) => `${c.name} (${c.vatCode})`)}
        onCancel={() => setShowBulkDeleteClients(false)}
        onConfirm={handleConfirmBulkDeleteClients}
      />

      {/* Bulk Edit Facturare */}
      {showBulkEditInvoices && (
        <div
          onClick={() => setShowBulkEditInvoices(false)}
          className="modal-backdrop-lock fixed inset-0 z-[2100] bg-black/70 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <form
            role="dialog"
            aria-modal="true"
            aria-labelledby="bulk-edit-invoices-title"
            onSubmit={handleApplyBulkEditInvoices}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-[26px] tahoe-glass border border-white/15 p-5 sm:p-6 shadow-2xl space-y-4"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 id="bulk-edit-invoices-title" className="text-base font-extrabold text-white">
                  Editare în masă — Facturi ({invoicesSelection.selectedCount} selectate)
                </h3>
                <p className="text-xs text-white/60 mt-0.5">
                  Actualizează statusul sau semiremorca pentru toate facturile bifate.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowBulkEditInvoices(false)}
                aria-label="Închide"
                className="w-8 h-8 rounded-full tahoe-btn-secondary flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider text-white/65 mb-1">
                  Status Facturare
                </label>
                <select
                  aria-label="Status facturare în masă"
                  value={bulkInvoiceStatus}
                  onChange={(e) =>
                    setBulkInvoiceStatus(
                      e.target.value as 'KEEP' | InvoiceRecord['status']
                    )
                  }
                  className="w-full tahoe-card-inner rounded-xl px-3 py-2 text-white font-semibold border border-white/15"
                >
                  <option value="KEEP">Fără modificare</option>
                  <option value="Gata de facturare (CMR Semnat)">
                    Gata de facturare (CMR Semnat)
                  </option>
                  <option value="Emisă (Scadentă 30 zile)">
                    Emisă (Scadentă 30 zile)
                  </option>
                  <option value="Achitată">Achitată</option>
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-bold uppercase tracking-wider text-white/65 mb-1">
                  Semiremorcă asociată
                </label>
                <select
                  aria-label="Semiremorcă asociată în masă"
                  value={bulkInvoiceTrailerId}
                  onChange={(e) => setBulkInvoiceTrailerId(e.target.value)}
                  className="w-full tahoe-card-inner rounded-xl px-3 py-2 text-white font-semibold border border-white/15"
                >
                  <option value="">Fără modificare</option>
                  {trailers.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.id} ({t.tractorId.split(' (')[0]})
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowBulkEditInvoices(false)}
                className="px-4 py-2 rounded-full tahoe-btn-secondary text-xs font-bold text-white cursor-pointer"
              >
                Anulează
              </button>
              <button
                type="submit"
                className="px-5 py-2 rounded-full bg-[#0A84FF] hover:bg-[#0071E3] text-white text-xs font-extrabold cursor-pointer"
              >
                Aplică la {invoicesSelection.selectedCount} facturi
              </button>
            </div>
          </form>
        </div>
      )}

      <BulkDeleteConfirmModal
        open={showBulkDeleteInvoices}
        title="Ștergere în masă — Facturare"
        count={invoicesSelection.selectedCount}
        previewLabels={selectedInvoiceItems.map((inv) => `${inv.invoiceNo} · ${inv.client}`)}
        onCancel={() => setShowBulkDeleteInvoices(false)}
        onConfirm={handleConfirmBulkDeleteInvoices}
      />

      {importModalEntity === 'drivers' && (
        <SpreadsheetImportModal<DriverDocumentRecord>
          open
          entityType="drivers"
          existingRecords={driversList}
          onClose={() => setImportModalEntity(null)}
          onApplyImport={({ mergedRecords, addedCount, updatedCount, fileName }) => {
            commitDrivers(
              mergedRecords,
              `Import șoferi din ${fileName}: +${addedCount} noi, ${updatedCount} actualizați`
            );
            setFeedback(
              `Import finalizat din ${fileName}: ${addedCount} șoferi adăugați, ${updatedCount} actualizați!`
            );
          }}
        />
      )}

      {importModalEntity === 'clients' && (
        <SpreadsheetImportModal<SavedClientRecord>
          open
          entityType="clients"
          existingRecords={clientsList}
          onClose={() => setImportModalEntity(null)}
          onApplyImport={({ mergedRecords, addedCount, updatedCount, fileName }) => {
            commitClients(
              mergedRecords,
              `Import clienți din ${fileName}: +${addedCount} noi, ${updatedCount} actualizați`
            );
            setFeedback(
              `Import finalizat din ${fileName}: ${addedCount} clienți adăugați, ${updatedCount} actualizați!`
            );
          }}
        />
      )}

      {/* Modal intern Apple HIG: Inițializare Mod Producție Curat (ADMIN) */}
      {showProductionResetModal && userRole === 'ADMIN' && (
        <div
          onClick={() => {
            if (!isResettingProduction) setShowProductionResetModal(false);
          }}
          className="modal-backdrop-lock fixed inset-0 z-[2200] bg-black/70 backdrop-blur-md flex items-center justify-center p-4 overflow-y-auto overscroll-contain"
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="production-reset-modal-title"
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-[26px] tahoe-glass-elevated border border-white/15 p-5 sm:p-6 shadow-2xl space-y-4 my-auto"
          >
            <div className="flex items-start justify-between gap-3 border-b border-white/10 pb-3">
              <div>
                <div className="text-[10.5px] font-bold uppercase tracking-wider text-white/60">
                  Pregătire Producție
                </div>
                <h3
                  id="production-reset-modal-title"
                  className="text-base sm:text-lg font-extrabold text-white mt-0.5"
                >
                  Inițializează Mod Producție Curat
                </h3>
              </div>
              <button
                type="button"
                disabled={isResettingProduction}
                onClick={() => setShowProductionResetModal(false)}
                aria-label="Închide fereastra"
                className="w-8 h-8 rounded-full tahoe-btn-secondary flex items-center justify-center text-white/80 cursor-pointer shrink-0 disabled:opacity-50"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="tahoe-card-inner rounded-2xl p-3.5 border border-white/10 space-y-2 text-xs text-white/75 leading-relaxed">
              <p>
                <strong className="text-white">Se păstrează:</strong> flota reală CIV (43+ unități, fișe tehnice, VIN-uri), conturile de utilizatori, cheile API și codurile PIN ale șoferilor.
              </p>
              <p>
                <strong className="text-white">Se șterg datele demo:</strong> cursele, comenzile, ofertele, facturile, codurile UIT, cheltuielile și mesajele de test; semiremorcile revin la capacitate liberă.
              </p>
            </div>

            <label className="tahoe-card-inner rounded-2xl px-3.5 py-2.5 border border-white/10 flex items-center gap-2.5 text-xs text-white cursor-pointer select-none">
              <input
                type="checkbox"
                checked={keepClientsOnReset}
                onChange={(e) => setKeepClientsOnReset(e.target.checked)}
                className="w-4 h-4 rounded accent-[#007AFF] cursor-pointer"
              />
              <span className="font-semibold">Păstrează lista de clienți actuali ({clientsList.length})</span>
            </label>

            {productionResetError && (
              <div className="rounded-xl bg-rose-500/15 border border-rose-500/30 px-3 py-2 text-xs font-semibold text-rose-300">
                {productionResetError}
              </div>
            )}

            <div className="flex items-center justify-end gap-2 pt-1">
              <button
                type="button"
                disabled={isResettingProduction}
                onClick={() => setShowProductionResetModal(false)}
                className="px-4 py-2 rounded-full tahoe-btn-secondary text-xs font-bold text-white cursor-pointer disabled:opacity-50"
              >
                Anulează
              </button>
              <button
                type="button"
                disabled={isResettingProduction}
                onClick={() => {
                  void handleConfirmProductionReset();
                }}
                className="px-5 py-2 rounded-full tahoe-btn-primary text-xs font-bold text-white cursor-pointer disabled:opacity-50"
              >
                {isResettingProduction ? 'Se inițializează...' : 'Confirmă Mod Producție'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
