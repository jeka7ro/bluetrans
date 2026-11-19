import {
  calendarDaysUntilIso,
  extractIsoDateFromText,
  isoToRoDate,
} from '../components/ExpiryCalendarField';

export type DocExpiryCategory = 'fleet_policy' | 'fleet_tech' | 'driver_doc';

export interface UnifiedDocExpiryAlert {
  id: string;
  category: DocExpiryCategory;
  entityLabel: string;
  subEntityLabel?: string;
  docLabel: string;
  isoDate: string;
  roDate: string;
  days: number;
  detail?: string;
  targetTab: 'fleet-expiring' | 'fleet' | 'tacho' | 'driver';
  trailerId?: string;
}

export interface FleetExpirySourceItem {
  id: string;
  plate: string;
  kind: 'tractor' | 'semitrailer' | 'express' | 'car';
  linkedTrailerId?: string;
  itpExpiryDate?: string;
  rcaInsurer?: string;
  rcaPolicyNo?: string;
  rcaExpiryDate?: string;
  cascoInsurer?: string;
  cascoValidity?: string;
  cmrPolicy?: string;
  fleetStatus?: 'ACTIV' | 'VANDUTA' | 'ARHIVA';
}

export interface TechExpirySourceRecord {
  trailerId: string;
  tractorPlate: string;
  itpExpiry: string;
  atpFrigoCertExpiry: string;
  tachoCalibrationExpiry: string;
}

export interface DriverExpirySourceRecord {
  id: string;
  name: string;
  phone?: string;
  assignedAssembly?: string;
  licenseExpiry: string;
  cpiCpcCertExpiry: string;
  tachoCardExpiry: string;
  medicalPsychExpiry: string;
}

const cleanText = (s?: string): string =>
  s && s.trim() && s.trim() !== '-' && s.trim() !== '—' ? s.trim() : '';

export const normalizeExpiryPlateKey = (raw?: string): string =>
  String(raw || '')
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '');

export function formatExpiryRelativeRo(days: number): string {
  if (days < 0) {
    const abs = Math.abs(days);
    return `expirat de ${abs} ${abs === 1 ? 'zi' : 'zile'}`;
  }
  if (days === 0) return 'expiră azi';
  return `expiră în ${days} ${days === 1 ? 'zi' : 'zile'}`;
}

/**
 * Agregă într-un singur flux alertele de expirare acte din:
 * 1) Polițe Flotă (RCA, CASCO, CMR, ITP vehicul)
 * 2) Dosare Tehnice Ansambluri (ITP, ATP Frigo, Tahograf G2V2)
 * 3) Dosare Șoferi (Permis, CPI/CPC, Card Tahograf, Medical/Psiho)
 */
export function buildUnifiedDocExpiryAlerts({
  fleetItems = [],
  fleetTechMap = {},
  driversList = [],
  withinDays = 30,
}: {
  fleetItems?: readonly FleetExpirySourceItem[];
  fleetTechMap?: Record<string, TechExpirySourceRecord>;
  driversList?: readonly DriverExpirySourceRecord[];
  withinDays?: number;
}): UnifiedDocExpiryAlert[] {
  const alerts: UnifiedDocExpiryAlert[] = [];
  const seenKey = new Set<string>();

  const pushAlert = (entry: Omit<UnifiedDocExpiryAlert, 'roDate'>) => {
    if (!Number.isFinite(entry.days) || entry.days > withinDays) return;
    const dedup = `${entry.category}:${normalizeExpiryPlateKey(entry.entityLabel)}:${entry.docLabel}`;
    if (seenKey.has(dedup)) return;
    seenKey.add(dedup);
    alerts.push({
      ...entry,
      roDate: isoToRoDate(entry.isoDate) || entry.isoDate,
    });
  };

  // 1. Polițe Flotă (RCA / CASCO / CMR + ITP vehicul)
  fleetItems
    .filter((v) => v.fleetStatus !== 'VANDUTA' && v.fleetStatus !== 'ARHIVA')
    .forEach((v) => {
      const targetTrailer = v.kind === 'semitrailer' ? v.plate : v.linkedTrailerId || v.plate;

      const rcaIso =
        extractIsoDateFromText(v.rcaPolicyNo) || extractIsoDateFromText(v.rcaExpiryDate);
      if (rcaIso) {
        const days = calendarDaysUntilIso(rcaIso);
        if (days !== null) {
          pushAlert({
            id: `expiry:fleet:${normalizeExpiryPlateKey(v.plate)}:RCA`,
            category: 'fleet_policy',
            entityLabel: v.plate,
            subEntityLabel: v.kind === 'tractor' ? 'Cap tractor' : v.kind === 'semitrailer' ? 'Semiremorcă' : 'Vehicul',
            docLabel: 'RCA',
            isoDate: rcaIso,
            days,
            detail: cleanText(v.rcaInsurer) || undefined,
            targetTab: days <= 14 ? 'fleet-expiring' : 'fleet',
            trailerId: v.plate,
          });
        }
      }

      if (cleanText(v.cascoInsurer)) {
        const cascoIso = extractIsoDateFromText(v.cascoValidity);
        if (cascoIso) {
          const days = calendarDaysUntilIso(cascoIso);
          if (days !== null) {
            pushAlert({
              id: `expiry:fleet:${normalizeExpiryPlateKey(v.plate)}:CASCO`,
              category: 'fleet_policy',
              entityLabel: v.plate,
              subEntityLabel: v.kind === 'tractor' ? 'Cap tractor' : 'Vehicul',
              docLabel: 'CASCO',
              isoDate: cascoIso,
              days,
              detail: cleanText(v.cascoInsurer) || undefined,
              targetTab: days <= 14 ? 'fleet-expiring' : 'fleet',
              trailerId: v.plate,
            });
          }
        }
      }

      if (cleanText(v.cmrPolicy)) {
        const cmrIso = extractIsoDateFromText(v.cmrPolicy);
        if (cmrIso) {
          const days = calendarDaysUntilIso(cmrIso);
          if (days !== null) {
            pushAlert({
              id: `expiry:fleet:${normalizeExpiryPlateKey(v.plate)}:CMR`,
              category: 'fleet_policy',
              entityLabel: v.plate,
              subEntityLabel: 'Asigurare CMR',
              docLabel: 'CMR',
              isoDate: cmrIso,
              days,
              detail: cleanText(v.cmrPolicy)?.split('·')[0]?.trim() || undefined,
              targetTab: days <= 14 ? 'fleet-expiring' : 'fleet',
              trailerId: v.plate,
            });
          }
        }
      }

      const itpIso = extractIsoDateFromText(v.itpExpiryDate);
      if (itpIso) {
        const days = calendarDaysUntilIso(itpIso);
        if (days !== null) {
          pushAlert({
            id: `expiry:tech:${normalizeExpiryPlateKey(v.plate)}:ITP`,
            category: 'fleet_tech',
            entityLabel: v.plate,
            subEntityLabel: targetTrailer !== v.plate ? `Ansamblu ${targetTrailer}` : undefined,
            docLabel: 'ITP',
            isoDate: itpIso,
            days,
            targetTab: 'fleet',
            trailerId: v.plate,
          });
        }
      }
    });

  // 2. Dosar Tehnic Ansambluri (ITP, ATP Frigo, Verificare Tahograf)
  Object.values(fleetTechMap).forEach((tech) => {
    if (!tech) return;
    const checks: Array<{ docLabel: string; raw: string }> = [
      { docLabel: 'ITP', raw: tech.itpExpiry },
      { docLabel: 'ATP Frigo', raw: tech.atpFrigoCertExpiry },
      { docLabel: 'Tahograf', raw: tech.tachoCalibrationExpiry },
    ];
    for (const chk of checks) {
      const iso = extractIsoDateFromText(chk.raw);
      if (!iso) continue;
      const days = calendarDaysUntilIso(iso);
      if (days === null) continue;
      const primaryPlate = chk.docLabel === 'ATP Frigo' ? tech.trailerId : tech.tractorPlate || tech.trailerId;
      pushAlert({
        id: `expiry:tech:${normalizeExpiryPlateKey(primaryPlate)}:${chk.docLabel}`,
        category: 'fleet_tech',
        entityLabel: primaryPlate,
        subEntityLabel: `${tech.tractorPlate} + ${tech.trailerId}`,
        docLabel: chk.docLabel,
        isoDate: iso,
        days,
        detail: cleanText(chk.raw) || undefined,
        targetTab: 'fleet',
        trailerId: tech.trailerId,
      });
    }
  });

  // 3. Documente Șoferi (Permis, CPI/CPC, Card Tahograf, Medical/Psiho)
  driversList.forEach((drv) => {
    const checks: Array<{ docLabel: string; raw: string }> = [
      { docLabel: 'Permis C+E', raw: drv.licenseExpiry },
      { docLabel: 'Atestat CPI/CPC', raw: drv.cpiCpcCertExpiry },
      { docLabel: 'Card Tahograf', raw: drv.tachoCardExpiry },
      { docLabel: 'Medical / Psiho', raw: drv.medicalPsychExpiry },
    ];
    for (const chk of checks) {
      const iso = extractIsoDateFromText(chk.raw);
      if (!iso) continue;
      const days = calendarDaysUntilIso(iso);
      if (days === null) continue;
      pushAlert({
        id: `expiry:driver:${drv.id}:${chk.docLabel}`,
        category: 'driver_doc',
        entityLabel: drv.name,
        subEntityLabel: drv.assignedAssembly || drv.phone || undefined,
        docLabel: chk.docLabel,
        isoDate: iso,
        days,
        detail: cleanText(chk.raw) || undefined,
        targetTab: 'tacho',
        trailerId: drv.assignedAssembly,
      });
    }
  });

  return alerts.sort((a, b) => a.days - b.days || a.entityLabel.localeCompare(b.entityLabel, 'ro'));
}
