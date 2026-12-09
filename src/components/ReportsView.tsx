import React, { useMemo, useState } from 'react';
import {
  BarChart3,
  Building2,
  CheckCircle2,
  ChevronDown,
  Download,
  FileCheck2,
  Fuel,
  Package,
  Printer,
  Search,
  ShieldAlert,
  TrendingUp,
  Truck,
  Users,
} from 'lucide-react';
import { CargoOrder, TrailerUnit } from '../data/mockData';
import { DriverExpenseRecord } from '../data/tmsSyncClient';
import { buildUnifiedDocExpiryAlerts, formatExpiryRelativeRo } from '../utils/docExpiryAlerts';
import { exportRowsToExcel } from '../utils/exportExcel';
import { SavedClientRecord } from './ClientDropdownSelect';
import { EuroRoPlate } from './EuroRoPlate';
import { MasinileMeleItem } from './FleetVinAndDossierModal';
import { ActiveLoadItem } from './OrdersAndTripsView';
import { HourlyPlanningCard } from './Planning7DaysView';
import {
  DriverDocumentRecord,
  ExtendedFleetTechRecord,
  InvoiceRecord,
} from './TmsOperationsView';

export type ReportsSubTab = 'overview' | 'financial' | 'fleet';

export interface ReportsViewProps {
  trailers: TrailerUnit[];
  planningCards?: HourlyPlanningCard[];
  activeLoads: ActiveLoadItem[];
  unassignedOrders: CargoOrder[];
  invoices: InvoiceRecord[];
  driverExpenses: DriverExpenseRecord[];
  clientsList: SavedClientRecord[];
  fleetItems: MasinileMeleItem[];
  fleetTechMap: Record<string, ExtendedFleetTechRecord>;
  driversList: DriverDocumentRecord[];
  userRole?: string;
  onNavigate: (tab: string, trailerId?: string) => void;
}

const REPORT_TABS: { id: ReportsSubTab; label: string; shortLabel: string }[] = [
  { id: 'overview', label: 'Prezentare Generală', shortLabel: 'General' },
  { id: 'financial', label: 'Financiar & Clienți', shortLabel: 'Financiar' },
  { id: 'fleet', label: 'Flotă, LDM & Conformitate', shortLabel: 'Flotă & Acte' },
];

const formatEur = (val: number): string =>
  `${Math.round(val).toLocaleString('ro-RO')} EUR`;

const INVOICE_STATUS_OPTIONS = [
  'TOATE',
  'Achitată',
  'Emisă (Scadentă 30 zile)',
  'Gata de facturare (CMR Semnat)',
  'Emisă',
] as const;

export const ReportsView: React.FC<ReportsViewProps> = ({
  trailers,
  planningCards = [],
  activeLoads,
  unassignedOrders,
  invoices,
  driverExpenses,
  clientsList,
  fleetItems,
  fleetTechMap,
  driversList,
  onNavigate,
}) => {
  const [subTab, setSubTab] = useState<ReportsSubTab>('overview');
  const [searchQuery, setSearchQuery] = useState('');
  const [invoiceStatusFilter, setInvoiceStatusFilter] = useState<string>('TOATE');
  const [selectedInvoiceNo, setSelectedInvoiceNo] = useState<string | null>(null);
  const [exportBanner, setExportBanner] = useState<string | null>(null);

  const normalizedSearch = searchQuery.trim().toLowerCase();

  const filteredInvoices = useMemo(() => {
    return invoices.filter((inv) => {
      if (invoiceStatusFilter !== 'TOATE' && inv.status !== invoiceStatusFilter) {
        return false;
      }
      if (!normalizedSearch) return true;
      const haystack = `${inv.invoiceNo} ${inv.client} ${inv.route} ${inv.trailerId} ${inv.tripRef}`.toLowerCase();
      return haystack.includes(normalizedSearch);
    });
  }, [invoices, invoiceStatusFilter, normalizedSearch]);

  const filteredTrailers = useMemo(() => {
    if (!normalizedSearch) return trailers;
    return trailers.filter((t) => {
      const routeText = t.routeSummary.join(' ');
      const haystack = `${t.id} ${t.tractorId} ${t.driver1.name} ${t.currentLocation.city} ${t.corridorCode} ${routeText}`.toLowerCase();
      return haystack.includes(normalizedSearch);
    });
  }, [trailers, normalizedSearch]);

  const filteredActiveLoads = useMemo(() => {
    if (!normalizedSearch) return activeLoads;
    return activeLoads.filter((l) => {
      const haystack = `${l.id} ${l.client} ${l.route} ${l.trailerId} ${l.cargoDesc}`.toLowerCase();
      return haystack.includes(normalizedSearch);
    });
  }, [activeLoads, normalizedSearch]);

  const financialStats = useMemo(() => {
    const totalRevenue = filteredInvoices.reduce((acc, inv) => acc + (inv.revenueEur || 0), 0);
    const totalCosts = filteredInvoices.reduce((acc, inv) => acc + (inv.directCostsEur || 0), 0);
    const totalProfit = filteredInvoices.reduce((acc, inv) => acc + (inv.netProfitEur || 0), 0);
    const totalGroupageBonus = filteredInvoices.reduce(
      (acc, inv) => acc + (inv.groupageBonusEur || 0),
      0
    );
    const avgMargin = totalRevenue > 0 ? (totalProfit / totalRevenue) * 100 : 0;

    const paidCount = filteredInvoices.filter((i) => i.status === 'Achitată').length;
    const issuedCount = filteredInvoices.filter(
      (i) => i.status === 'Emisă (Scadentă 30 zile)' || i.status === 'Emisă'
    ).length;
    const readyCount = filteredInvoices.filter(
      (i) => i.status === 'Gata de facturare (CMR Semnat)'
    ).length;

    const paidEur = filteredInvoices
      .filter((i) => i.status === 'Achitată')
      .reduce((acc, i) => acc + i.revenueEur, 0);
    const issuedEur = filteredInvoices
      .filter((i) => i.status === 'Emisă (Scadentă 30 zile)' || i.status === 'Emisă')
      .reduce((acc, i) => acc + i.revenueEur, 0);
    const readyEur = filteredInvoices
      .filter((i) => i.status === 'Gata de facturare (CMR Semnat)')
      .reduce((acc, i) => acc + i.revenueEur, 0);

    return {
      totalRevenue,
      totalCosts,
      totalProfit,
      totalGroupageBonus,
      avgMargin,
      paidCount,
      issuedCount,
      readyCount,
      paidEur,
      issuedEur,
      readyEur,
    };
  }, [filteredInvoices]);

  const fleetUtilization = useMemo(() => {
    const totalCapacityLdm = filteredTrailers.reduce((acc, t) => acc + (t.totalLdm || 0), 0);
    const occupiedLdm = filteredTrailers.reduce((acc, t) => acc + (t.occupiedLdm || 0), 0);
    const freeLdm = Math.max(0, totalCapacityLdm - occupiedLdm);
    const fillPct = totalCapacityLdm > 0 ? (occupiedLdm / totalCapacityLdm) * 100 : 0;
    const totalWeightTons = filteredTrailers.reduce((acc, t) => acc + (t.currentWeightTons || 0), 0);
    const maxWeightTons = filteredTrailers.reduce((acc, t) => acc + (t.maxWeightTons || 0), 0);

    const groupedStatus = {
      available: filteredTrailers.filter((t) => t.freeLdm > 0.4).length,
      inTransit: filteredTrailers.filter((t) => t.status === 'În tranzit').length,
      unloading: filteredTrailers.filter((t) => t.status === 'La descărcare').length,
      planned: filteredTrailers.filter((t) => t.status === 'Planificat').length,
    };

    const sortedUnits = [...filteredTrailers].sort((a, b) => {
      const ratioA = a.totalLdm > 0 ? a.occupiedLdm / a.totalLdm : 0;
      const ratioB = b.totalLdm > 0 ? b.occupiedLdm / b.totalLdm : 0;
      return ratioB - ratioA;
    });

    return {
      totalCapacityLdm,
      occupiedLdm,
      freeLdm,
      fillPct,
      totalWeightTons,
      maxWeightTons,
      groupedStatus,
      sortedUnits,
    };
  }, [filteredTrailers]);

  const activeLoadsPipeline = useMemo(() => {
    const pipelineRevenue = filteredActiveLoads.reduce(
      (acc, l) => acc + (l.revenueEur || 0),
      0
    );
    const unassignedRevenue = unassignedOrders.reduce(
      (acc, o) => acc + (o.revenueEur || 0),
      0
    );
    const cmrSigned = filteredActiveLoads.filter(
      (l) => l.cmrStatus === 'CMR Semnat Digital'
    ).length;
    const byStatus = [
      {
        label: 'În tranzit',
        count: filteredActiveLoads.filter((l) => l.status === 'În tranzit').length,
        color: 'var(--tenant-accent)',
      },
      {
        label: 'Planificată',
        count: filteredActiveLoads.filter((l) => l.status === 'Planificată').length,
        color: '#64D2FF',
      },
      {
        label: 'Descărcare',
        count: filteredActiveLoads.filter((l) => l.status === 'Descărcare').length,
        color: '#FF9F0A',
      },
      {
        label: 'Finalizată',
        count: filteredActiveLoads.filter((l) => l.status === 'Finalizată').length,
        color: '#30D158',
      },
    ];
    return {
      pipelineRevenue,
      unassignedRevenue,
      cmrSigned,
      byStatus,
    };
  }, [filteredActiveLoads, unassignedOrders]);

  const expensesSummary = useMemo(() => {
    const byCurrency: Record<string, number> = {};
    const byCategoryMap = new Map<
      string,
      { category: string; count: number; totalEur: number; totalRon: number; liters: number }
    >();
    let pendingCount = 0;

    for (const exp of driverExpenses) {
      const cur = (exp.currency || 'EUR').toUpperCase();
      byCurrency[cur] = (byCurrency[cur] || 0) + (exp.amount || 0);
      if (exp.status === 'Înregistrat') pendingCount += 1;

      const catKey = exp.category || 'Altele';
      const entry = byCategoryMap.get(catKey) || {
        category: catKey,
        count: 0,
        totalEur: 0,
        totalRon: 0,
        liters: 0,
      };
      entry.count += 1;
      if (cur === 'RON') entry.totalRon += exp.amount || 0;
      else entry.totalEur += exp.amount || 0;
      entry.liters += exp.liters || 0;
      byCategoryMap.set(catKey, entry);
    }

    return {
      totalCount: driverExpenses.length,
      pendingCount,
      byCurrency,
      byCategory: Array.from(byCategoryMap.values()).sort(
        (a, b) => b.totalEur + b.totalRon - (a.totalEur + a.totalRon)
      ),
    };
  }, [driverExpenses]);

  const clientRanking = useMemo(() => {
    const map = new Map<
      string,
      {
        client: string;
        invoicesCount: number;
        revenueEur: number;
        profitEur: number;
        activeLoadsCount: number;
        activePipelineEur: number;
      }
    >();

    for (const inv of invoices) {
      const current = map.get(inv.client) || {
        client: inv.client,
        invoicesCount: 0,
        revenueEur: 0,
        profitEur: 0,
        activeLoadsCount: 0,
        activePipelineEur: 0,
      };
      current.invoicesCount += 1;
      current.revenueEur += inv.revenueEur || 0;
      current.profitEur += inv.netProfitEur || 0;
      map.set(inv.client, current);
    }

    for (const load of activeLoads) {
      const current = map.get(load.client) || {
        client: load.client,
        invoicesCount: 0,
        revenueEur: 0,
        profitEur: 0,
        activeLoadsCount: 0,
        activePipelineEur: 0,
      };
      current.activeLoadsCount += 1;
      current.activePipelineEur += load.revenueEur || 0;
      map.set(load.client, current);
    }

    return Array.from(map.values())
      .filter((row) =>
        normalizedSearch ? row.client.toLowerCase().includes(normalizedSearch) : true
      )
      .sort(
        (a, b) =>
          b.revenueEur + b.activePipelineEur - (a.revenueEur + a.activePipelineEur)
      );
  }, [invoices, activeLoads, normalizedSearch]);

  const complianceSummary = useMemo(() => {
    const alerts = buildUnifiedDocExpiryAlerts({
      fleetItems,
      fleetTechMap,
      driversList,
      withinDays: 45,
    });
    const expired = alerts.filter((a) => a.days < 0);
    const urgent = alerts.filter((a) => a.days >= 0 && a.days <= 14);
    const upcoming = alerts.filter((a) => a.days > 14);
    return { alerts, expired, urgent, upcoming };
  }, [fleetItems, fleetTechMap, driversList]);

  const maxInvoiceChartVal = useMemo(() => {
    const top = Math.max(...filteredInvoices.map((i) => i.revenueEur || 0), 1000);
    return Math.ceil(top / 500) * 500;
  }, [filteredInvoices]);

  const activeDonutSegments = useMemo(() => {
    const total = financialStats.paidCount + financialStats.issuedCount + financialStats.readyCount;
    const raw = [
      {
        key: 'paid',
        label: 'Achitată',
        count: financialStats.paidCount,
        amountEur: financialStats.paidEur,
        color: '#30D158',
      },
      {
        key: 'issued',
        label: 'Emisă (scadentă)',
        count: financialStats.issuedCount,
        amountEur: financialStats.issuedEur,
        color: 'var(--tenant-accent)',
      },
      {
        key: 'ready',
        label: 'Gata de facturare',
        count: financialStats.readyCount,
        amountEur: financialStats.readyEur,
        color: '#FF9F0A',
      },
    ];
    const circumference = 2 * Math.PI * 44;
    let offsetAcc = 0;
    return raw.map((seg) => {
      const fraction = total > 0 ? seg.count / total : 0;
      const dash = fraction * circumference;
      const item = {
        ...seg,
        pct: total > 0 ? Math.round(fraction * 100) : 0,
        dash,
        offset: -offsetAcc,
        circumference,
      };
      offsetAcc += dash;
      return item;
    });
  }, [financialStats]);

  const handleExportCurrentReport = () => {
    const dateStamp = new Date().toISOString().slice(0, 10);

    if (subTab === 'fleet') {
      const ok = exportRowsToExcel({
        fileName: `Raport_Flota_LDM_${dateStamp}.xlsx`,
        sheetName: 'Flota LDM',
        rows: fleetUtilization.sortedUnits,
        columns: [
          { header: 'Remorcă', value: (t) => t.id, minWidth: 14 },
          { header: 'Cap Tractor', value: (t) => t.tractorId, minWidth: 14 },
          { header: 'Șofer', value: (t) => t.driver1.name, minWidth: 22 },
          { header: 'Status', value: (t) => t.status, minWidth: 16 },
          { header: 'Tip Echipament', value: (t) => t.trailerType, minWidth: 28 },
          { header: 'Rută', value: (t) => t.routeSummary.join(' -> '), minWidth: 32 },
          { header: 'LDM Ocupat', value: (t) => Number(t.occupiedLdm.toFixed(1)), minWidth: 13 },
          { header: 'LDM Liber', value: (t) => Number(t.freeLdm.toFixed(1)), minWidth: 12 },
          { header: 'Capacitate LDM', value: (t) => Number(t.totalLdm.toFixed(1)), minWidth: 14 },
          {
            header: 'Ocupare (%)',
            value: (t) =>
              t.totalLdm > 0 ? Number(((t.occupiedLdm / t.totalLdm) * 100).toFixed(1)) : 0,
            minWidth: 13,
          },
          {
            header: 'Greutate Încărcată (t)',
            value: (t) => Number(t.currentWeightTons.toFixed(1)),
            minWidth: 20,
          },
          {
            header: 'Oraș Curent',
            value: (t) => `${t.currentLocation.city}, ${t.currentLocation.country}`,
            minWidth: 20,
          },
        ],
      });
      setExportBanner(
        ok
          ? `Raport Flotă & LDM (${fleetUtilization.sortedUnits.length} unități) exportat în format .xlsx.`
          : 'Nu există date de flotă pentru export.'
      );
      return;
    }

    if (subTab === 'financial') {
      const ok = exportRowsToExcel({
        fileName: `Raport_Financiar_${dateStamp}.xlsx`,
        sheetName: 'Facturi si Profit',
        rows: filteredInvoices,
        columns: [
          { header: 'Nr. Factură', value: (i) => i.invoiceNo, minWidth: 16 },
          { header: 'Client', value: (i) => i.client, minWidth: 34 },
          { header: 'Referință Cursă', value: (i) => i.tripRef, minWidth: 14 },
          { header: 'Remorcă', value: (i) => i.trailerId, minWidth: 14 },
          { header: 'Rută', value: (i) => i.route, minWidth: 34 },
          { header: 'Venit (EUR)', value: (i) => i.revenueEur, minWidth: 14 },
          { header: 'Costuri Directe (EUR)', value: (i) => i.directCostsEur, minWidth: 18 },
          { header: 'Bonus Grupaj (EUR)', value: (i) => i.groupageBonusEur, minWidth: 16 },
          { header: 'Profit Net (EUR)', value: (i) => i.netProfitEur, minWidth: 16 },
          { header: 'Marjă (%)', value: (i) => i.marginPct, minWidth: 12 },
          { header: 'Status', value: (i) => i.status, minWidth: 28 },
        ],
      });
      setExportBanner(
        ok
          ? `Raport Financiar (${filteredInvoices.length} facturi) exportat în format .xlsx.`
          : 'Nu există facturi pentru filtrul curent.'
      );
      return;
    }

    const overviewRows = [
      {
        indicator: 'Venit Total Facturat (EUR)',
        valoare: Math.round(financialStats.totalRevenue),
        detalii: `${filteredInvoices.length} facturi analizate`,
      },
      {
        indicator: 'Costuri Directe (EUR)',
        valoare: Math.round(financialStats.totalCosts),
        detalii: 'Combustibil, taxe drum, exploatare',
      },
      {
        indicator: 'Profit Net Total (EUR)',
        valoare: Math.round(financialStats.totalProfit),
        detalii: `Marjă medie ${financialStats.avgMargin.toFixed(1)}%`,
      },
      {
        indicator: 'Bonus Grupaj Bi-Temp (EUR)',
        valoare: Math.round(financialStats.totalGroupageBonus),
        detalii: 'Venit incremental din consolidare paleți',
      },
      {
        indicator: 'Grad Ocupare Flotă (%)',
        valoare: Number(fleetUtilization.fillPct.toFixed(1)),
        detalii: `${fleetUtilization.occupiedLdm.toFixed(1)} / ${fleetUtilization.totalCapacityLdm.toFixed(1)} LDM`,
      },
      {
        indicator: 'Curse Active în Pipeline (EUR)',
        valoare: Math.round(activeLoadsPipeline.pipelineRevenue),
        detalii: `${filteredActiveLoads.length} curse active · ${activeLoadsPipeline.cmrSigned} CMR digital`,
      },
      {
        indicator: 'Alerte Conformitate Acte <= 45 zile',
        valoare: complianceSummary.alerts.length,
        detalii: `${complianceSummary.expired.length} expirate · ${complianceSummary.urgent.length} urgente`,
      },
      {
        indicator: 'Clienți Înregistrați & Carduri Planning',
        valoare: clientsList.length,
        detalii: `${planningCards.length} carduri planificare active`,
      },
    ];

    const ok = exportRowsToExcel({
      fileName: `Raport_Executiv_BlueTrans_${dateStamp}.xlsx`,
      sheetName: 'Raport Executiv',
      rows: overviewRows,
      columns: [
        { header: 'Indicator KPI', value: (r) => r.indicator, minWidth: 38 },
        { header: 'Valoare', value: (r) => r.valoare, minWidth: 16 },
        { header: 'Detalii & Context', value: (r) => r.detalii, minWidth: 44 },
      ],
    });
    setExportBanner(
      ok ? 'Raport Executiv exportat în format Excel (.xlsx).' : 'Exportul nu a putut fi generat.'
    );
  };

  const hasActiveFilters = Boolean(normalizedSearch) || invoiceStatusFilter !== 'TOATE';

  return (
    <div className="space-y-5">
      {/* Header & Controls */}
      <div className="tahoe-glass-elevated rounded-[24px] p-4 sm:p-5 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 min-w-0">
          <div className="min-w-0">
            <div className="flex items-center gap-2.5 flex-wrap">
              <div className="w-9 h-9 rounded-xl bg-white/10 border border-white/15 flex items-center justify-center shrink-0">
                <BarChart3 className="w-5 h-5 text-[var(--tenant-accent-text)]" />
              </div>
              <div className="min-w-0">
                <h2 className="text-lg sm:text-xl font-bold text-white tracking-tight truncate">
                  Rapoarte Operaționale & Financiare
                </h2>
                <p className="text-xs text-white/60">
                  Profitabilitate curse · Grad încărcare LDM · Cheltuieli șoferi · Conformitate acte
                </p>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => window.print()}
              title="Printează"
              aria-label="Printează raport"
              className="tahoe-btn-secondary w-11 h-11 sm:w-9 sm:h-9 rounded-full inline-flex items-center justify-center cursor-pointer transition"
            >
              <Printer className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={handleExportCurrentReport}
              data-testid="reports-export-excel"
              title="Export Excel (.xlsx)"
              aria-label="Export Excel (.xlsx)"
              className="tahoe-btn-primary w-11 h-11 sm:w-9 sm:h-9 rounded-full inline-flex items-center justify-center cursor-pointer transition"
            >
              <Download className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Filter Bar + Apple Segmented Tabs */}
        <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-3 pt-1">
          <div
            role="tablist"
            aria-label="Secțiuni Rapoarte"
            className="tps-segmented-control rounded-xl inline-flex flex-wrap sm:flex-nowrap items-center gap-1 max-w-full"
          >
            {REPORT_TABS.map((t) => {
              const active = subTab === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  aria-pressed={active}
                  data-testid={`reports-tab-${t.id}`}
                  onClick={() => {
                    setSubTab(t.id);
                    setExportBanner(null);
                  }}
                  className="tps-segmented-item min-h-[44px] sm:min-h-[34px] px-3 sm:px-3.5 py-1.5 rounded-lg text-xs font-semibold transition border border-transparent whitespace-nowrap"
                >
                  <span className="hidden sm:inline">{t.label}</span>
                  <span className="sm:hidden">{t.shortLabel}</span>
                </button>
              );
            })}
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center gap-2.5 min-w-0">
            <div className="relative min-w-0 sm:w-64">
              <Search className="w-3.5 h-3.5 text-white/50 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Caută client, remorcă, rută..."
                aria-label="Filtrează rapoarte"
                className="w-full min-h-[44px] sm:min-h-[38px] pl-9 pr-3 py-1.5 rounded-xl bg-white/5 border border-white/15 text-[16px] sm:text-xs text-white placeholder:text-white/45 focus:outline-none focus:border-[#0A84FF]"
              />
            </div>

            <div className="relative min-w-0 sm:w-52">
              <select
                value={invoiceStatusFilter}
                onChange={(e) => setInvoiceStatusFilter(e.target.value)}
                aria-label="Filtru status facturi"
                className="appearance-none w-full min-h-[44px] sm:min-h-[38px] pl-3 pr-8 py-1.5 rounded-xl bg-white/5 border border-white/15 text-[16px] sm:text-xs text-white focus:outline-none focus:border-[#0A84FF]"
              >
                {INVOICE_STATUS_OPTIONS.map((opt) => (
                  <option key={opt} value={opt} className="bg-slate-900 text-white">
                    {opt === 'TOATE' ? 'Toate statusurile facturi' : opt}
                  </option>
                ))}
              </select>
              <ChevronDown className="w-4 h-4 text-white/60 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            </div>

            {hasActiveFilters && (
              <button
                type="button"
                onClick={() => {
                  setSearchQuery('');
                  setInvoiceStatusFilter('TOATE');
                }}
                className="tahoe-btn-secondary min-h-[44px] sm:min-h-[38px] px-3 py-1.5 rounded-xl text-xs font-medium whitespace-nowrap"
              >
                Resetează
              </button>
            )}
          </div>
        </div>

        {exportBanner && (
          <div className="rounded-xl bg-white/10 border border-[#30D158]/40 px-3.5 py-2.5 text-xs font-medium text-white flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-[#30D158] shrink-0" />
              {exportBanner}
            </span>
            <button
              type="button"
              onClick={() => setExportBanner(null)}
              className="text-white/60 hover:text-white text-[11px] font-semibold px-2.5 py-1.5 min-h-[44px] sm:min-h-[32px] min-w-[44px]"
            >
              Închide
            </button>
          </div>
        )}
      </div>

      {/* Monochrome Apple KPI Summary Row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <div className="tahoe-glass-elevated rounded-[20px] p-4 min-w-0">
          <div className="flex items-center justify-between text-white/60 text-[11px] font-medium gap-2">
            <span className="truncate">Venit Total Facturat</span>
            <TrendingUp className="w-4 h-4 text-[#0A84FF] shrink-0" />
          </div>
          <div className="text-xl sm:text-2xl font-extrabold text-white mt-1.5 tracking-tight tabular-nums truncate">
            {formatEur(financialStats.totalRevenue)}
          </div>
          <div className="text-[11px] text-white/55 mt-1 tabular-nums">
            {filteredInvoices.length} facturi · Bonus grupaj {formatEur(financialStats.totalGroupageBonus)}
          </div>
        </div>

        <div className="tahoe-glass-elevated rounded-[20px] p-4 min-w-0">
          <div className="flex items-center justify-between text-white/60 text-[11px] font-medium gap-2">
            <span className="truncate">Profit Net & Marjă</span>
            <CheckCircle2 className="w-4 h-4 text-[#30D158] shrink-0" />
          </div>
          <div className="text-xl sm:text-2xl font-extrabold text-white mt-1.5 tracking-tight tabular-nums truncate">
            {formatEur(financialStats.totalProfit)}
          </div>
          <div className="text-[11px] text-white/55 mt-1 tabular-nums">
            Marjă medie {financialStats.avgMargin.toFixed(1)}% · Costuri {formatEur(financialStats.totalCosts)}
          </div>
        </div>

        <div className="tahoe-glass-elevated rounded-[20px] p-4 min-w-0">
          <div className="flex items-center justify-between text-white/60 text-[11px] font-medium gap-2">
            <span className="truncate">Grad Încărcare Flotă</span>
            <Truck className="w-4 h-4 text-[#0A84FF] shrink-0" />
          </div>
          <div className="text-xl sm:text-2xl font-extrabold text-white mt-1.5 tracking-tight tabular-nums">
            {fleetUtilization.fillPct.toFixed(1)}%
          </div>
          <div className="text-[11px] text-white/55 mt-1 tabular-nums">
            {fleetUtilization.occupiedLdm.toFixed(1)} / {fleetUtilization.totalCapacityLdm.toFixed(1)} LDM ·{' '}
            {fleetUtilization.freeLdm.toFixed(1)} LDM liberi
          </div>
        </div>

        <div className="tahoe-glass-elevated rounded-[20px] p-4 min-w-0">
          <div className="flex items-center justify-between text-white/60 text-[11px] font-medium gap-2">
            <span className="truncate">Pipeline & Conformitate</span>
            <ShieldAlert className="w-4 h-4 text-[#FF9F0A] shrink-0" />
          </div>
          <div className="text-xl sm:text-2xl font-extrabold text-white mt-1.5 tracking-tight tabular-nums">
            {filteredActiveLoads.length} curse
          </div>
          <div className="text-[11px] text-white/55 mt-1 tabular-nums">
            {activeLoadsPipeline.cmrSigned} CMR semnat · {complianceSummary.alerts.length} alerte acte
          </div>
        </div>
      </div>

      {/* TAB 1: OVERVIEW */}
      {subTab === 'overview' && (
        <div className="space-y-5">
          <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
            {/* SVG Grouped Bar Chart */}
            <div className="xl:col-span-8 tahoe-glass-elevated rounded-[24px] p-4 sm:p-5 min-w-0">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-4">
                <div>
                  <h3 className="text-sm sm:text-base font-bold text-white">
                    Venit, Costuri Directe & Profit Net per Cursă Facturată
                  </h3>
                  <p className="text-[11px] text-white/60">
                    Comparație financiară din facturile și cursele active ale companiei
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-3 text-[11px] text-white/75">
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-sm bg-[var(--tenant-accent)]" />
                    Venit (EUR)
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-sm bg-slate-400/70" />
                    Costuri directe
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-sm bg-[#30D158]" />
                    Profit net
                  </span>
                </div>
              </div>

              {filteredInvoices.length === 0 ? (
                <div className="tahoe-card-inner rounded-2xl p-8 text-center text-xs text-white/60">
                  Nu există facturi care să corespundă filtrelor curente.
                </div>
              ) : (
                <div className="space-y-3">
                  <div className="w-full overflow-x-auto pb-1">
                    <svg
                      role="img"
                      aria-label="Grafic venit, costuri și profit net per factură"
                      viewBox={`0 0 ${Math.max(560, filteredInvoices.slice(0, 8).length * 92)} 230`}
                      className="w-full min-w-[460px] h-56 select-none"
                    >
                      {[0, 0.25, 0.5, 0.75, 1].map((step) => {
                        const y = 185 - step * 155;
                        const labelVal = Math.round(maxInvoiceChartVal * step);
                        return (
                          <g key={step}>
                            <line
                              x1="50"
                              x2={Math.max(540, filteredInvoices.slice(0, 8).length * 92 - 16)}
                              y1={y}
                              y2={y}
                              stroke="currentColor"
                              className="text-slate-400/20"
                              strokeDasharray={step === 0 ? undefined : '3 3'}
                            />
                            <text
                              x="44"
                              y={y + 3}
                              textAnchor="end"
                              fill="currentColor"
                              className="text-white/55 text-[10px]"
                              style={{ fontVariantNumeric: 'tabular-nums' }}
                            >
                              {labelVal}
                            </text>
                          </g>
                        );
                      })}

                      {filteredInvoices.slice(0, 8).map((inv, idx) => {
                        const groupX = 66 + idx * 88;
                        const revH = Math.max(4, (inv.revenueEur / maxInvoiceChartVal) * 155);
                        const costH = Math.max(4, (inv.directCostsEur / maxInvoiceChartVal) * 155);
                        const profH = Math.max(4, (inv.netProfitEur / maxInvoiceChartVal) * 155);
                        const isSelected = selectedInvoiceNo === inv.invoiceNo;

                        return (
                          <g
                            key={inv.invoiceNo}
                            onClick={() =>
                              setSelectedInvoiceNo((prev) =>
                                prev === inv.invoiceNo ? null : inv.invoiceNo
                              )
                            }
                            className="cursor-pointer"
                          >
                            {isSelected && (
                              <rect
                                x={groupX - 6}
                                y={18}
                                width={72}
                                height={172}
                                rx={8}
                                fill="currentColor"
                                className="text-slate-400/10"
                              />
                            )}
                            <rect
                              x={groupX}
                              y={185 - revH}
                              width={18}
                              height={revH}
                              rx={4}
                              fill="var(--tenant-accent)"
                            />
                            <rect
                              x={groupX + 21}
                              y={185 - costH}
                              width={18}
                              height={costH}
                              rx={4}
                              fill="currentColor"
                              className="text-slate-400/65"
                            />
                            <rect
                              x={groupX + 42}
                              y={185 - profH}
                              width={18}
                              height={profH}
                              rx={4}
                              fill="#30D158"
                            />
                            <text
                              x={groupX + 30}
                              y={202}
                              textAnchor="middle"
                              fill="currentColor"
                              className="text-white/85 text-[10px] font-semibold"
                            >
                              {inv.tripRef}
                            </text>
                            <text
                              x={groupX + 30}
                              y={215}
                              textAnchor="middle"
                              fill="currentColor"
                              className="text-white/55 text-[9px]"
                              style={{ fontVariantNumeric: 'tabular-nums' }}
                            >
                              {inv.marginPct.toFixed(1)}%
                            </text>
                          </g>
                        );
                      })}
                    </svg>
                  </div>

                  {selectedInvoiceNo && (
                    <div className="tahoe-card-inner rounded-xl px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
                      {(() => {
                        const chosen = filteredInvoices.find(
                          (i) => i.invoiceNo === selectedInvoiceNo
                        );
                        if (!chosen) return null;
                        return (
                          <>
                            <div className="flex flex-wrap items-center gap-2 min-w-0">
                              <span className="font-bold text-white">{chosen.invoiceNo}</span>
                              <EuroRoPlate plate={chosen.trailerId} size="xs" />
                              <span className="text-white/75 truncate">{chosen.client}</span>
                            </div>
                            <div className="flex items-center gap-4 tabular-nums">
                              <span className="text-white/70">
                                Venit: <strong className="text-white">{formatEur(chosen.revenueEur)}</strong>
                              </span>
                              <span className="text-[#30D158] font-semibold">
                                Profit: {formatEur(chosen.netProfitEur)} ({chosen.marginPct.toFixed(1)}%)
                              </span>
                            </div>
                          </>
                        );
                      })()}
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* SVG Donut: Invoice Collection Status */}
            <div className="xl:col-span-4 tahoe-glass-elevated rounded-[24px] p-4 sm:p-5 flex flex-col justify-between gap-4 min-w-0">
              <div>
                <h3 className="text-sm sm:text-base font-bold text-white">
                  Status Încasări & Facturare
                </h3>
                <p className="text-[11px] text-white/60">
                  Distribuție numerică și valorică pe etape
                </p>
              </div>

              <div className="flex items-center justify-center py-1">
                <div className="relative w-36 h-36 flex items-center justify-center">
                  <svg
                    role="img"
                    aria-label="Distribuție status facturi"
                    viewBox="0 0 120 120"
                    className="w-36 h-36 -rotate-90"
                  >
                    <circle
                      cx="60"
                      cy="60"
                      r="44"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="12"
                      className="text-slate-400/15"
                    />
                    {activeDonutSegments.map(
                      (seg) =>
                        seg.dash > 0 && (
                          <circle
                            key={seg.key}
                            cx="60"
                            cy="60"
                            r="44"
                            fill="none"
                            stroke={seg.color}
                            strokeWidth="12"
                            strokeLinecap="butt"
                            strokeDasharray={`${seg.dash} ${seg.circumference}`}
                            strokeDashoffset={seg.offset}
                          />
                        )
                    )}
                  </svg>
                  <div className="absolute inset-0 flex flex-col items-center justify-center text-center pointer-events-none">
                    <span className="text-xl font-extrabold text-white tabular-nums">
                      {filteredInvoices.length}
                    </span>
                    <span className="text-[10px] text-white/60">facturi</span>
                  </div>
                </div>
              </div>

              <div className="space-y-2">
                {activeDonutSegments.map((seg) => (
                  <div
                    key={seg.key}
                    className="tahoe-card-inner rounded-xl px-3 py-2 flex items-center justify-between gap-2 text-xs"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className="w-2.5 h-2.5 rounded-full shrink-0"
                        style={{ backgroundColor: seg.color }}
                      />
                      <span className="text-white/85 truncate">{seg.label}</span>
                    </div>
                    <div className="text-right tabular-nums shrink-0">
                      <span className="font-bold text-white">{seg.count}</span>
                      <span className="text-white/55 ml-1.5">({formatEur(seg.amountEur)})</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Bottom Split: LDM Capacity by Unit + Active Orders Pipeline */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            <div className="lg:col-span-7 tahoe-glass-elevated rounded-[24px] p-4 sm:p-5 min-w-0">
              <div className="flex items-center justify-between gap-2 mb-3.5">
                <div>
                  <h3 className="text-sm sm:text-base font-bold text-white">
                    Grad de Ocupare LDM pe Ansamblu
                  </h3>
                  <p className="text-[11px] text-white/60">
                    Capacitate ocupată vs. spațiu disponibil grupaj ({fleetUtilization.sortedUnits.length} unități)
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => onNavigate('planning')}
                  className="tahoe-btn-secondary min-h-[44px] sm:min-h-[34px] px-3 py-1.5 rounded-xl text-[11px] font-semibold"
                >
                  Deschide Planificare
                </button>
              </div>

              <div className="space-y-2.5">
                {fleetUtilization.sortedUnits.slice(0, 7).map((t) => {
                  const pct =
                    t.totalLdm > 0 ? Math.min(100, Math.round((t.occupiedLdm / t.totalLdm) * 100)) : 0;
                  return (
                    <div
                      key={t.id}
                      onClick={() => onNavigate('planning', t.id)}
                      className="tahoe-card-inner rounded-xl p-2.5 sm:p-3 cursor-pointer hover:border-[#0A84FF]/40 transition"
                    >
                      <div className="flex items-center justify-between gap-2 mb-1.5">
                        <div className="flex items-center gap-2 min-w-0">
                          <EuroRoPlate plate={t.id} size="xs" />
                          <span className="text-xs font-medium text-white truncate">
                            {t.currentLocation.city} · {t.corridorCode}
                          </span>
                        </div>
                        <div className="text-[11px] font-semibold text-white/85 tabular-nums shrink-0">
                          {t.occupiedLdm.toFixed(1)}/{t.totalLdm.toFixed(1)} m ({pct}%)
                        </div>
                      </div>
                      <div className="h-2 w-full rounded-full bg-white/10 overflow-hidden">
                        <div
                          className="h-full rounded-full bg-[var(--tenant-accent)] transition-all"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="lg:col-span-5 tahoe-glass-elevated rounded-[24px] p-4 sm:p-5 flex flex-col justify-between gap-4 min-w-0">
              <div>
                <div className="flex items-center justify-between gap-2 mb-3.5">
                  <div>
                    <h3 className="text-sm sm:text-base font-bold text-white">
                      Pipeline Curse Active & Bursa
                    </h3>
                    <p className="text-[11px] text-white/60">
                      Volum activ + comenzi nealocate în așteptare
                    </p>
                  </div>
                  <Package className="w-4 h-4 text-[#0A84FF]" />
                </div>

                <div className="space-y-2.5">
                  {activeLoadsPipeline.byStatus.map((row) => {
                    const maxRow = Math.max(filteredActiveLoads.length, 1);
                    const pct = Math.round((row.count / maxRow) * 100);
                    return (
                      <div key={row.label} className="tahoe-card-inner rounded-xl p-2.5">
                        <div className="flex items-center justify-between text-xs mb-1">
                          <span className="font-medium text-white/85">{row.label}</span>
                          <span className="font-bold text-white tabular-nums">
                            {row.count} curse
                          </span>
                        </div>
                        <div className="h-2 w-full rounded-full bg-white/10 overflow-hidden">
                          <div
                            className="h-full rounded-full"
                            style={{ width: `${pct}%`, backgroundColor: row.color }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="tahoe-card-inner rounded-xl p-3 flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <div className="text-[11px] text-white/60">Comenzi nealocate (Backlog)</div>
                  <div className="text-sm font-bold text-white tabular-nums">
                    {unassignedOrders.length} comenzi · {formatEur(activeLoadsPipeline.unassignedRevenue)}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => onNavigate('orders')}
                  className="tahoe-btn-secondary min-h-[44px] sm:min-h-[34px] px-3 py-1.5 rounded-xl text-[11px] font-semibold shrink-0"
                >
                  Vezi Comenzi
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: FINANCIAL & CLIENTS */}
      {subTab === 'financial' && (
        <div className="space-y-5">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            <div className="lg:col-span-7 tahoe-glass-elevated rounded-[24px] p-4 sm:p-5 min-w-0">
              <div className="flex items-center justify-between gap-2 mb-3.5">
                <div className="flex items-center gap-2 min-w-0">
                  <Building2 className="w-4 h-4 text-[#0A84FF] shrink-0" />
                  <h3 className="text-sm sm:text-base font-bold text-white truncate">
                    Top Clienți după Venit & Profitabilitate
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => onNavigate('clients')}
                  className="tahoe-btn-secondary min-h-[44px] sm:min-h-[34px] px-3 py-1.5 rounded-xl text-[11px] font-semibold shrink-0"
                >
                  {clientsList.length} Clienți
                </button>
              </div>

              <div className="tps-tahoe-table-wrap rounded-2xl overflow-hidden border border-white/10">
                <div className="tps-tahoe-table-scroll overflow-x-auto">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="border-b border-white/10 text-white/60">
                        <th className="py-2.5 px-3 font-semibold">Client</th>
                        <th className="py-2.5 px-3 font-semibold text-right">Facturi</th>
                        <th className="py-2.5 px-3 font-semibold text-right">Venit Facturat</th>
                        <th className="py-2.5 px-3 font-semibold text-right">Profit Net</th>
                        <th className="py-2.5 px-3 font-semibold text-right">Pipeline Activ</th>
                      </tr>
                    </thead>
                    <tbody>
                      {clientRanking.map((row) => (
                        <tr key={row.client} className="border-b border-white/5">
                          <td className="py-2.5 px-3 font-semibold text-white max-w-[220px] truncate">
                            {row.client}
                          </td>
                          <td className="py-2.5 px-3 text-right text-white/75 tabular-nums">
                            {row.invoicesCount}
                          </td>
                          <td className="py-2.5 px-3 text-right font-semibold text-white tabular-nums">
                            {formatEur(row.revenueEur)}
                          </td>
                          <td className="py-2.5 px-3 text-right font-semibold text-[#30D158] tabular-nums">
                            {formatEur(row.profitEur)}
                          </td>
                          <td className="py-2.5 px-3 text-right text-white/75 tabular-nums">
                            {row.activeLoadsCount > 0
                              ? `${row.activeLoadsCount} (${formatEur(row.activePipelineEur)})`
                              : '0'}
                          </td>
                        </tr>
                      ))}
                      {clientRanking.length === 0 && (
                        <tr>
                          <td colSpan={5} className="py-6 text-center text-white/60">
                            Niciun client găsit pentru filtrul curent.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>

            <div className="lg:col-span-5 tahoe-glass-elevated rounded-[24px] p-4 sm:p-5 min-w-0 flex flex-col justify-between gap-4">
              <div>
                <div className="flex items-center justify-between gap-2 mb-3.5">
                  <div className="flex items-center gap-2 min-w-0">
                    <Fuel className="w-4 h-4 text-[#FF9F0A] shrink-0" />
                    <h3 className="text-sm sm:text-base font-bold text-white truncate">
                      Deconturi & Cheltuieli Șoferi
                    </h3>
                  </div>
                  <button
                    type="button"
                    onClick={() => onNavigate('invoicing')}
                    className="tahoe-btn-secondary min-h-[44px] sm:min-h-[34px] px-3 py-1.5 rounded-xl text-[11px] font-semibold shrink-0"
                  >
                    Facturare & Decont
                  </button>
                </div>

                {expensesSummary.totalCount === 0 ? (
                  <div className="tahoe-card-inner rounded-2xl p-6 text-center text-xs text-white/60">
                    Nu există bonuri sau cheltuieli trimise de șoferi în sesiunea curentă.
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    <div className="grid grid-cols-2 gap-2.5">
                      {Object.entries(expensesSummary.byCurrency).map(([cur, amt]) => (
                        <div key={cur} className="tahoe-card-inner rounded-xl p-3">
                          <div className="text-[11px] text-white/60">Total {cur}</div>
                          <div className="text-base font-bold text-white tabular-nums mt-0.5">
                            {amt.toLocaleString('ro-RO', { maximumFractionDigits: 2 })} {cur}
                          </div>
                        </div>
                      ))}
                    </div>

                    {expensesSummary.byCategory.map((cat) => (
                      <div
                        key={cat.category}
                        className="tahoe-card-inner rounded-xl p-2.5 flex items-center justify-between gap-2 text-xs"
                      >
                        <div className="min-w-0">
                          <div className="font-semibold text-white truncate">{cat.category}</div>
                          <div className="text-[11px] text-white/55 tabular-nums">
                            {cat.count} bonuri {cat.liters > 0 ? `· ${cat.liters.toFixed(0)} L` : ''}
                          </div>
                        </div>
                        <div className="text-right font-semibold text-white tabular-nums shrink-0">
                          {cat.totalEur > 0 ? `${cat.totalEur.toFixed(0)} EUR` : ''}
                          {cat.totalEur > 0 && cat.totalRon > 0 ? ' · ' : ''}
                          {cat.totalRon > 0 ? `${cat.totalRon.toFixed(0)} RON` : ''}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="tahoe-card-inner rounded-xl px-3 py-2.5 text-xs flex items-center justify-between">
                <span className="text-white/70">Cheltuieli în așteptare validare</span>
                <span className="font-bold text-white tabular-nums">
                  {expensesSummary.pendingCount} / {expensesSummary.totalCount}
                </span>
              </div>
            </div>
          </div>

          {/* Invoices Table */}
          <div className="tahoe-glass-elevated rounded-[24px] p-4 sm:p-5">
            <div className="flex items-center justify-between gap-2 mb-3.5">
              <h3 className="text-sm sm:text-base font-bold text-white">
                Registru Facturi & Marje ({filteredInvoices.length})
              </h3>
              <button
                type="button"
                onClick={() => onNavigate('invoicing')}
                className="tahoe-btn-secondary min-h-[44px] sm:min-h-[34px] px-3 py-1.5 rounded-xl text-[11px] font-semibold"
              >
                Deschide Facturare
              </button>
            </div>
            <div className="tps-tahoe-table-wrap rounded-2xl overflow-hidden border border-white/10">
              <div className="tps-tahoe-table-scroll overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-white/10 text-white/60">
                      <th className="py-2.5 px-3 font-semibold">Nr. Factură</th>
                      <th className="py-2.5 px-3 font-semibold">Remorcă</th>
                      <th className="py-2.5 px-3 font-semibold">Client</th>
                      <th className="py-2.5 px-3 font-semibold">Rută</th>
                      <th className="py-2.5 px-3 font-semibold text-right">Venit</th>
                      <th className="py-2.5 px-3 font-semibold text-right">Cost</th>
                      <th className="py-2.5 px-3 font-semibold text-right">Profit Net</th>
                      <th className="py-2.5 px-3 font-semibold text-right">Marjă</th>
                      <th className="py-2.5 px-3 font-semibold">Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredInvoices.map((inv) => (
                      <tr key={inv.invoiceNo} className="border-b border-white/5">
                        <td className="py-2.5 px-3 font-bold text-white whitespace-nowrap tabular-nums">
                          {inv.invoiceNo}
                        </td>
                        <td className="py-2.5 px-3 whitespace-nowrap">
                          <EuroRoPlate plate={inv.trailerId} size="xs" />
                        </td>
                        <td className="py-2.5 px-3 text-white font-medium max-w-[200px] truncate">
                          {inv.client}
                        </td>
                        <td className="py-2.5 px-3 text-white/75 max-w-[220px] truncate">
                          {inv.route}
                        </td>
                        <td className="py-2.5 px-3 text-right font-semibold text-white tabular-nums whitespace-nowrap">
                          {formatEur(inv.revenueEur)}
                        </td>
                        <td className="py-2.5 px-3 text-right text-white/70 tabular-nums whitespace-nowrap">
                          {formatEur(inv.directCostsEur)}
                        </td>
                        <td className="py-2.5 px-3 text-right font-semibold text-[#30D158] tabular-nums whitespace-nowrap">
                          {formatEur(inv.netProfitEur)}
                        </td>
                        <td className="py-2.5 px-3 text-right font-semibold text-white tabular-nums">
                          {inv.marginPct.toFixed(1)}%
                        </td>
                        <td className="py-2.5 px-3 whitespace-nowrap text-white/80">
                          {inv.status}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: FLEET, LDM & COMPLIANCE */}
      {subTab === 'fleet' && (
        <div className="space-y-5">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            <div className="lg:col-span-6 tahoe-glass-elevated rounded-[24px] p-4 sm:p-5 min-w-0">
              <div className="flex items-center justify-between gap-2 mb-3.5">
                <div className="flex items-center gap-2 min-w-0">
                  <FileCheck2 className="w-4 h-4 text-[#FF9F0A] shrink-0" />
                  <h3 className="text-sm sm:text-base font-bold text-white truncate">
                    Expirări Acte Flotă & Șoferi (45 zile)
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => onNavigate('fleet-expiring')}
                  className="tahoe-btn-secondary min-h-[44px] sm:min-h-[34px] px-3 py-1.5 rounded-xl text-[11px] font-semibold shrink-0"
                >
                  Vezi în Flotă
                </button>
              </div>

              <div className="grid grid-cols-3 gap-2.5 mb-3">
                <div className="tahoe-card-inner rounded-xl p-2.5 text-center">
                  <div className="text-[11px] text-white/60">Expirate</div>
                  <div className="text-lg font-extrabold text-white tabular-nums">
                    {complianceSummary.expired.length}
                  </div>
                </div>
                <div className="tahoe-card-inner rounded-xl p-2.5 text-center">
                  <div className="text-[11px] text-white/60">Urgente (≤14z)</div>
                  <div className="text-lg font-extrabold text-white tabular-nums">
                    {complianceSummary.urgent.length}
                  </div>
                </div>
                <div className="tahoe-card-inner rounded-xl p-2.5 text-center">
                  <div className="text-[11px] text-white/60">Următoarele 45z</div>
                  <div className="text-lg font-extrabold text-white tabular-nums">
                    {complianceSummary.upcoming.length}
                  </div>
                </div>
              </div>

              <div className="space-y-2 max-h-[300px] overflow-y-auto pr-1">
                {complianceSummary.alerts.slice(0, 10).map((alert) => (
                  <button
                    key={alert.id}
                    type="button"
                    onClick={() => onNavigate(alert.targetTab, alert.trailerId)}
                    className="w-full text-left tahoe-card-inner rounded-xl p-2.5 flex items-center justify-between gap-2 hover:border-[#0A84FF]/40 transition"
                  >
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-white truncate">
                        {alert.entityLabel} · {alert.docLabel}
                      </div>
                      <div className="text-[11px] text-white/60 truncate">
                        {alert.roDate} {alert.detail ? `· ${alert.detail}` : ''}
                      </div>
                    </div>
                    <span
                      className={`text-[11px] font-bold px-2 py-0.5 rounded-lg shrink-0 ${
                        alert.days < 0
                          ? 'bg-rose-500/20 text-rose-300'
                          : alert.days <= 14
                            ? 'bg-amber-500/20 text-amber-300'
                            : 'bg-white/10 text-white/80'
                      }`}
                    >
                      {formatExpiryRelativeRo(alert.days)}
                    </span>
                  </button>
                ))}
                {complianceSummary.alerts.length === 0 && (
                  <div className="tahoe-card-inner rounded-xl p-6 text-center text-xs text-white/60">
                    Toate actele de flotă și șoferi sunt valide pe următoarele 45 de zile.
                  </div>
                )}
              </div>
            </div>

            <div className="lg:col-span-6 tahoe-glass-elevated rounded-[24px] p-4 sm:p-5 min-w-0">
              <div className="flex items-center justify-between gap-2 mb-3.5">
                <div className="flex items-center gap-2 min-w-0">
                  <Users className="w-4 h-4 text-[#0A84FF] shrink-0" />
                  <h3 className="text-sm sm:text-base font-bold text-white truncate">
                    Program Condus CE 561 & Șoferi ({driversList.length})
                  </h3>
                </div>
                <button
                  type="button"
                  onClick={() => onNavigate('tacho')}
                  className="tahoe-btn-secondary min-h-[44px] sm:min-h-[34px] px-3 py-1.5 rounded-xl text-[11px] font-semibold shrink-0"
                >
                  Deschide Șoferi
                </button>
              </div>

              <div className="space-y-2 max-h-[340px] overflow-y-auto pr-1">
                {driversList.slice(0, 10).map((drv) => {
                  const pctDaily = Math.min(
                    100,
                    Math.max(0, Math.round((drv.remainingDailyHours / 9) * 100))
                  );
                  return (
                    <div key={drv.id} className="tahoe-card-inner rounded-xl p-2.5">
                      <div className="flex items-center justify-between gap-2 text-xs mb-1.5">
                        <div className="min-w-0">
                          <span className="font-semibold text-white truncate block">
                            {drv.name}
                          </span>
                          <span className="text-[11px] text-white/55">
                            {drv.assignedAssembly || 'Fără ansamblu'}
                          </span>
                        </div>
                        <div className="text-right tabular-nums shrink-0">
                          <span className="font-bold text-white">
                            {drv.remainingDailyHours.toFixed(1)}h azi
                          </span>
                          <span className="text-[11px] text-white/55 block">
                            {drv.remainingWeeklyHours.toFixed(1)}h săpt.
                          </span>
                        </div>
                      </div>
                      <div className="h-1.5 w-full rounded-full bg-white/10 overflow-hidden">
                        <div
                          className="h-full rounded-full bg-[#30D158]"
                          style={{ width: `${pctDaily}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
