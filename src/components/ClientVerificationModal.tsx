import React, { useEffect, useMemo, useState } from 'react';
import {
  X,
  ShieldCheck,
  AlertTriangle,
  Scale,
  Building2,
  UserCheck,
  BarChart3,
  RefreshCw,
  ExternalLink,
  CheckCircle2,
  XCircle,
  Clock,
  KeyRound,
  ChevronDown,
  ChevronUp,
  Plus,
  Loader2,
  Save,
  MapPin,
  Upload,
} from 'lucide-react';
import { COUNTRY_FLAG_OPTIONS, CountryFlagBadge } from './CountryFlagBadge';
import {
  CompanyDossierChaptersGrid,
  CompanyExecutiveSummarySection,
  FinancialChartsAndStatementsSection,
  fmtCompactRon,
  pctDelta,
} from './CompanyFinancialAnalysis';
import type { SavedClientRecord } from './ClientDropdownSelect';
import {
  apiGetCachedClientVerification,
  apiImportOnrcCsv,
  apiVerifyClient,
  type ClientVerificationReport,
  type IntegrationStatusPayload,
  type TmsWorkspacePayload,
} from '../data/tmsSyncClient';

interface ClientVerificationModalProps {
  open: boolean;
  onClose: () => void;
  client: SavedClientRecord | null;
  initialName?: string;
  initialVatCode?: string;
  initialCountryCode?: string;
  autoVerifyOnOpen?: boolean;
  authToken?: string;
  tenantId?: string;
  userRole?: string;
  integrationStatus?: IntegrationStatusPayload;
  onVerificationComplete?: (
    report: ClientVerificationReport,
    updatedWorkspace?: TmsWorkspacePayload
  ) => void;
  onSaveAdministratorToClient?: (clientId: string, administratorText: string) => void;
  onAddClientFromReport?: (report: ClientVerificationReport) => void;
  onOpenIntegrations?: () => void;
}

type ModalTab = 'summary' | 'justro' | 'admins' | 'financials';

function formatDateRo(iso: string | undefined): string {
  if (!iso) return '—';
  const d = iso.slice(0, 10);
  if (/^\d{4}-\d{2}-\d{2}$/.test(d)) {
    const [y, m, day] = d.split('-');
    return `${day}.${m}.${y}`;
  }
  return iso;
}

export const ClientVerificationModal: React.FC<ClientVerificationModalProps> = ({
  open,
  onClose,
  client,
  initialName = '',
  initialVatCode = '',
  initialCountryCode = 'RO',
  autoVerifyOnOpen = true,
  authToken,
  tenantId = 'blue-trans',
  userRole = 'ADMIN',
  integrationStatus,
  onVerificationComplete,
  onSaveAdministratorToClient,
  onAddClientFromReport,
  onOpenIntegrations,
}) => {
  const [queryName, setQueryName] = useState(client?.name || initialName);
  const [queryVat, setQueryVat] = useState(client?.vatCode || initialVatCode);
  const [queryCountry, setQueryCountry] = useState(client?.countryCode || initialCountryCode || 'RO');
  const [customJustName, setCustomJustName] = useState('');
  const [activeTab, setActiveTab] = useState<ModalTab>('summary');
  const [isLoading, setIsLoading] = useState(false);
  const [isJustLoading, setIsJustLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [report, setReport] = useState<ClientVerificationReport | null>(null);
  const verifySeqRef = React.useRef(0);
  const [justFilter, setJustFilter] = useState<'ALL' | 'RISK' | 'CREDITOR'>('ALL');
  const [justSearchText, setJustSearchText] = useState('');
  const [expandedCaseId, setExpandedCaseId] = useState<string | null>(null);
  const [adminNoteInput, setAdminNoteInput] = useState(
    client?.contactPerson || client?.administrator || (client?.administrators || []).join(', ') || ''
  );
  const [adminSavedBanner, setAdminSavedBanner] = useState<string | null>(null);
  const [onrcCsvStatus, setOnrcCsvStatus] = useState<string | null>(null);
  const [isImportingOnrcCsv, setIsImportingOnrcCsv] = useState(false);
  const onrcFileInputRef = React.useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    verifySeqRef.current += 1;
    if (!open) {
      setIsLoading(false);
      setIsJustLoading(false);
      return;
    }
    setQueryName(client?.name || initialName);
    setQueryVat(client?.vatCode || initialVatCode);
    setQueryCountry(client?.countryCode || initialCountryCode || 'RO');
    setAdminNoteInput(
      client?.contactPerson || client?.administrator || (client?.administrators || []).join(', ') || ''
    );
    setAdminSavedBanner(null);
    setErrorMsg(null);
    setReport(null);
    setActiveTab('summary');
    setExpandedCaseId(null);
    setCustomJustName('');
    setIsJustLoading(false);
  }, [open, client?.id, initialName, initialVatCode, initialCountryCode]);

  const executeVerify = async (
    forceRefresh: boolean,
    overrides?: { name?: string; vatCode?: string; countryCode?: string; justSearchName?: string }
  ) => {
    if (!authToken) {
      setErrorMsg('Autentificare necesară pentru interogarea serverului.');
      return;
    }
    const effectiveName = (overrides?.name ?? queryName).trim();
    const effectiveVat = (overrides?.vatCode ?? queryVat).trim();
    const effectiveCountry = (overrides?.countryCode ?? queryCountry).trim().toUpperCase();
    const effectiveJustName = (overrides?.justSearchName ?? customJustName).trim();
    if (!effectiveName && !effectiveVat) {
      setErrorMsg('Introdu cel puțin denumirea firmei sau codul CUI / VAT.');
      return;
    }
    const reqSeq = ++verifySeqRef.current;
    setIsLoading(true);
    setIsJustLoading(true);
    setErrorMsg(null);
    try {
      const normClientVat = (client?.vatCode || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
      const normQueryVat = effectiveVat.toUpperCase().replace(/[^A-Z0-9]/g, '');
      const sameVat = Boolean(
        normClientVat &&
          normQueryVat &&
          (normClientVat === normQueryVat ||
            normClientVat.endsWith(normQueryVat) ||
            normQueryVat.endsWith(normClientVat))
      );
      const sameName = Boolean(
        client?.name &&
          effectiveName &&
          client.name.trim().toLowerCase() === effectiveName.trim().toLowerCase()
      );
      const boundClientId =
        client && (sameVat || (!normQueryVat && sameName) || (!normClientVat && sameName))
          ? client.id
          : undefined;

      // Phase 1 (<1s): Fast ANAF v9 + 6-yr Bilanțuri + ONRC Open Data Admins (or full EU Registry/VIES)
      const fastResp = await apiVerifyClient(authToken, tenantId, {
        clientId: boundClientId,
        name: effectiveName,
        vatCode: effectiveVat,
        countryCode: effectiveCountry,
        justSearchName: effectiveJustName || undefined,
        forceRefresh,
        skipJustRo: true,
        anafOnly: false,
      });
      if (verifySeqRef.current !== reqSeq) return;
      if (!fastResp.ok || !fastResp.report) {
        setErrorMsg(fastResp.error || 'Nu am putut obține datele de verificare.');
        setIsLoading(false);
        setIsJustLoading(false);
        return;
      }
      setReport(fastResp.report);
      if (!effectiveName) {
        const autoNm =
          fastResp.report.anafGeneral?.denumire ||
          fastResp.report.vies?.name ||
          fastResp.report.euRegistry?.legalName ||
          '';
        if (autoNm) setQueryName(autoNm);
      }
      if (
        fastResp.report.countryCode === 'RO' &&
        fastResp.report.justSearchName &&
        !effectiveJustName
      ) {
        setCustomJustName(fastResp.report.justSearchName);
      }
      // Show fast fiscal/financial result immediately without blocking on slow SOAP!
      setIsLoading(false);

      if (fastResp.report.justRo?.queried || fastResp.report.justRo?.skippedForeign) {
        setIsJustLoading(false);
        onVerificationComplete?.(fastResp.report, fastResp.workspace);
        return;
      }

      // Phase 2: Background portal.just.ro query -> updates live cases & final risk score
      const fullResp = await apiVerifyClient(authToken, tenantId, {
        clientId: boundClientId,
        name: fastResp.report.anafGeneral?.denumire || effectiveName,
        vatCode: fastResp.report.vatCode || effectiveVat,
        countryCode: fastResp.report.countryCode || effectiveCountry,
        justSearchName: effectiveJustName || fastResp.report.justSearchName || undefined,
        forceRefresh: true,
        skipJustRo: false,
      });
      if (verifySeqRef.current !== reqSeq) return;
      if (fullResp.ok && fullResp.report) {
        setReport(fullResp.report);
        onVerificationComplete?.(fullResp.report, fullResp.workspace);
      }
    } catch (err) {
      if (verifySeqRef.current !== reqSeq) return;
      const rawMsg = err instanceof Error ? err.message : '';
      const isNetworkErr = /failed to fetch|networkerror|load failed|err_connection/i.test(rawMsg);
      setErrorMsg(
        isNetworkErr
          ? 'Conexiunea cu serverul s-a întrerupt temporar. Verifică dacă serverul local rulează și apasă „Verifică Live”.'
          : rawMsg || 'Eroare de rețea la verificare.'
      );
    } finally {
      if (verifySeqRef.current === reqSeq) {
        setIsLoading(false);
        setIsJustLoading(false);
      }
    }
  };

  useEffect(() => {
    if (!open || !authToken) return;
    let cancelled = false;
    const key = client?.vatCode || client?.id || initialVatCode;
    const initLoad = async () => {
      if (key) {
        try {
          const cachedResp = await apiGetCachedClientVerification(authToken, tenantId, key);
          if (!cancelled && cachedResp.ok && cachedResp.report) {
            setReport(cachedResp.report);
            setCustomJustName(
              cachedResp.report.countryCode === 'RO'
                ? cachedResp.report.justSearchName || ''
                : ''
            );
            return;
          }
        } catch {
          // ignore cache miss and auto-verify
        }
      }
      if (
        !cancelled &&
        (autoVerifyOnOpen || Boolean(client?.verificationSummary)) &&
        (client?.name || client?.vatCode || initialVatCode || initialName)
      ) {
        void executeVerify(false, {
          name: client?.name || initialName,
          vatCode: client?.vatCode || initialVatCode,
          countryCode: client?.countryCode || initialCountryCode || 'RO',
          justSearchName: '',
        });
      }
    };
    void initLoad();
    return () => {
      cancelled = true;
    };
  }, [open, client?.id, initialVatCode, initialName, autoVerifyOnOpen, authToken, tenantId]);

  useEffect(() => {
    if (!open) return;
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener('keydown', handleEsc, true);
    return () => window.removeEventListener('keydown', handleEsc, true);
  }, [open, onClose]);

  const filteredJustCases = useMemo(() => {
    const cases = report?.justRo?.cases || [];
    return cases.filter((c) => {
      if (justFilter === 'RISK' && c.severity === 'SCĂZUT') return false;
      if (justFilter === 'CREDITOR' && c.severity !== 'SCĂZUT') return false;
      const q = justSearchText.trim().toLowerCase();
      if (!q) return true;
      return (
        c.numar.toLowerCase().includes(q) ||
        c.obiect.toLowerCase().includes(q) ||
        c.institutie.toLowerCase().includes(q) ||
        c.clientRole.toLowerCase().includes(q) ||
        c.parti.some((p) => p.nume.toLowerCase().includes(q))
      );
    });
  }, [report?.justRo?.cases, justFilter, justSearchText]);

  if (!open) return null;

  const summary = report?.summary || client?.verificationSummary;
  const riskLevel = summary?.riskLevel || 'NECUNOSCUT';
  const riskBadgeStyle =
    riskLevel === 'CRITIC' || riskLevel === 'RIDICAT'
      ? 'bg-rose-500/15 border-rose-500/35 text-rose-300'
      : riskLevel === 'MODERAT'
        ? 'bg-amber-500/15 border-amber-500/35 text-amber-300'
        : riskLevel === 'SCĂZUT'
          ? 'bg-emerald-500/15 border-emerald-500/35 text-emerald-300'
          : 'bg-white/10 border-white/15 text-white/75';

  const hasCommercialAdminKey = Boolean(
    integrationStatus?.clientIntel?.firmeApiConfigured ||
      integrationStatus?.clientIntel?.openApiRoConfigured ||
      integrationStatus?.clientIntel?.termeneConfigured
  );

  return (
    <div
      onClick={onClose}
      className="modal-backdrop-lock fixed inset-0 z-[60] bg-black/75 backdrop-blur-md flex items-center justify-center p-3 sm:p-4 overflow-y-auto overscroll-contain"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={`Analiză Firmă & Risc Client ${queryName || queryVat}`}
        onClick={(e) => e.stopPropagation()}
        className="tahoe-glass-elevated rounded-[26px] max-w-6xl w-full p-4 sm:p-6 space-y-4 shadow-2xl border border-white/20 max-h-[92dvh] overflow-y-auto overscroll-contain"
      >
        {/* Header */}
        <div className="flex flex-nowrap items-start justify-between gap-3 border-b border-white/15 pb-3">
          <div className="min-w-0 flex-1 space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <CountryFlagBadge code={report?.countryCode || queryCountry} />
              <span className="text-[11px] font-bold text-white/75 tabular-nums">
                CUI/VAT: {report?.vatCode || queryVat || '—'}
              </span>
              {summary && (
                <span className={`px-2.5 py-0.5 rounded-full text-[11px] font-extrabold border ${riskBadgeStyle}`}>
                  Risc {summary.riskLevel} · Rating {summary.ratingGrade} ({summary.riskScore}/100)
                </span>
              )}
              {report?.anafBilantYears[0]?.altmanZ && (
                <span
                  className={`px-2.5 py-0.5 rounded-full text-[11px] font-extrabold border tabular-nums ${
                    report.anafBilantYears[0].altmanZ.level === 'RIDICAT'
                      ? 'bg-rose-500/15 border-rose-500/35 text-rose-300'
                      : report.anafBilantYears[0].altmanZ.level === 'MODERAT'
                        ? 'bg-amber-500/15 border-amber-500/35 text-amber-300'
                        : 'bg-emerald-500/15 border-emerald-500/35 text-emerald-300'
                  }`}
                >
                  Altman Z {report.anafBilantYears[0].altmanZ.score.toFixed(2).replace('.', ',')}
                </span>
              )}
              {report?.anafGeneral?.platitorTva === true && (
                <span className="px-2 py-0.5 rounded-full bg-emerald-500/15 border border-emerald-500/30 text-[#30D158] text-[10.5px] font-bold">
                  Plătitor TVA
                </span>
              )}
              {report?.cached && (
                <span className="px-2 py-0.5 rounded-full bg-white/10 text-white/65 text-[10px] font-semibold">
                  Din cache ({formatDateRo(report.verifiedAt)})
                </span>
              )}
            </div>
            <h3 className="text-base sm:text-xl font-extrabold text-white leading-tight truncate">
              {report?.anafGeneral?.denumire || report?.vies?.name || report?.euRegistry?.legalName || report?.gleif?.legalName || queryName || 'Analiză Oficială Firmă'}
            </h3>
            <p className="text-[11.5px] text-white/65 leading-snug">
              {[
                report?.anafGeneral?.nrRegCom || report?.euRegistry?.regNumber || report?.summary?.regCom,
                report?.anafGeneral?.dataInregistrare ? `Înființată ${formatDateRo(report.anafGeneral.dataInregistrare)}` : '',
                report?.anafGeneral?.codCaen || report?.anafBilantYears[0]?.caenCode
                  ? `CAEN ${report?.anafGeneral?.codCaen || report?.anafBilantYears[0]?.caenCode}`
                  : '',
                report?.administrators.length ? `Admin: ${report.administrators.map((a) => a.name).join(', ')}` : '',
              ]
                .filter(Boolean)
                .join(' · ') ||
                'Analiză completă: ANAF v9 · Bilanțuri & Altman Z · Administratori ONRC · Portal.just.ro · EU VIES'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Închide verificarea clientului"
            className="w-9 h-9 rounded-full tahoe-card-inner border border-white/15 hover:bg-white/15 text-white flex items-center justify-center cursor-pointer shrink-0 transition"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Live Query Bar */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void executeVerify(true);
          }}
          className="tahoe-card-inner rounded-2xl p-3 border border-white/10 grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-end text-xs"
        >
          <div className="sm:col-span-3 min-w-0">
            <label className="block text-[10.5px] font-bold text-white/70 mb-1">
              Denumire Companie
            </label>
            <input
              type="text"
              value={queryName}
              onChange={(e) => setQueryName(e.target.value)}
              placeholder=""
              className="w-full tahoe-card-inner rounded-xl px-3 py-2 text-white font-semibold border border-white/15"
            />
          </div>
          <div className="sm:col-span-2 min-w-0">
            <label className="block text-[10.5px] font-bold text-white/70 mb-1">
              Țară
            </label>
            <select
              aria-label="Țară firmă verificare"
              value={(queryCountry || 'RO').toUpperCase()}
              onChange={(e) => setQueryCountry(e.target.value.toUpperCase())}
              className="w-full tahoe-card-inner rounded-xl px-2.5 py-2 text-white font-bold border border-white/15 cursor-pointer"
            >
              {COUNTRY_FLAG_OPTIONS.map((opt) => (
                <option key={opt.code} value={opt.code}>
                  {opt.code} — {opt.label}
                </option>
              ))}
            </select>
          </div>
          <div className="sm:col-span-2 min-w-0">
            <label className="block text-[10.5px] font-bold text-white/70 mb-1">
              Cod CUI / VAT
            </label>
            <input
              type="text"
              value={queryVat}
              onChange={(e) => {
                const v = e.target.value;
                setQueryVat(v);
                const cleanPfx = v.trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
                const leadRaw = /^([A-Z]{2})/.exec(cleanPfx)?.[1];
                if (
                  leadRaw &&
                  (leadRaw === 'EL' || COUNTRY_FLAG_OPTIONS.some((o) => o.code === leadRaw))
                ) {
                  setQueryCountry(leadRaw === 'EL' ? 'GR' : leadRaw);
                }
              }}
              placeholder=""
              className="w-full tahoe-card-inner rounded-xl px-3 py-2 text-white font-bold border border-white/15 tabular-nums"
            />
          </div>
          <div className="sm:col-span-2 min-w-0">
            <label className="block text-[10.5px] font-bold text-white/70 mb-1">
              Parte căutată pe just.ro
            </label>
            <input
              type="text"
              value={customJustName}
              onChange={(e) => setCustomJustName(e.target.value)}
              placeholder=""
              className="w-full tahoe-card-inner rounded-xl px-3 py-2 text-white font-semibold border border-white/15"
            />
          </div>
          <div className="sm:col-span-3 flex items-center gap-2">
            <button
              type="submit"
              disabled={isLoading}
              className="flex-1 min-h-[38px] px-3.5 py-2 rounded-full tahoe-btn-primary text-white font-extrabold text-xs inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-60"
            >
              {isLoading ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
              ) : (
                <RefreshCw className="w-3.5 h-3.5 shrink-0" />
              )}
              <span className="truncate">
                {isLoading ? 'Se verifică...' : report ? 'Reverifică Live' : 'Verifică Live'}
              </span>
            </button>
            {(!client || (report && !report.clientId)) && report && onAddClientFromReport && (
              <button
                type="button"
                onClick={() => onAddClientFromReport(report)}
                className="min-h-[38px] px-3 py-2 rounded-full tahoe-btn-secondary text-white font-bold text-xs inline-flex items-center gap-1 cursor-pointer shrink-0"
                title="Salvează această firmă în Baza de Clienți"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Salvează</span>
              </button>
            )}
          </div>
        </form>

        {errorMsg && (
          <div className="rounded-2xl bg-rose-500/12 border border-rose-500/35 px-3.5 py-2.5 text-xs text-rose-300 flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}

        {isLoading && !report && (
          <div className="tahoe-card-inner rounded-2xl p-8 text-center space-y-2.5 border border-white/10">
            <Loader2 className="w-7 h-7 animate-spin text-[#0A84FF] mx-auto" />
            <div className="text-sm font-bold text-white">
              Interogare oficială în curs (portal.just.ro + ANAF v9 + Bilanțuri + EU VIES + GLEIF)...
            </div>
            <div className="text-xs text-white/60">
              Portalul Ministerului Justiției poate dura 3–18 secunde în funcție de numărul de dosare.
            </div>
          </div>
        )}

        {report && (
          <>
            {/* Financial Hero KPIs (when ANAF Bilant exists) */}
            {report.anafBilantYears.length > 0 && (() => {
              const b0 = report.anafBilantYears[0];
              const b1 = report.anafBilantYears[1];
              const caDelta = pctDelta(b0.turnoverRon, b1?.turnoverRon);
              const profDelta = pctDelta(b0.netProfitRon, b1?.netProfitRon);
              const empDelta = pctDelta(b0.employeesAvg, b1?.employeesAvg);
              const debtDelta = pctDelta(b0.debtsRon, b1?.debtsRon);
              return (
                <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5">
                  <div className="tahoe-card-inner rounded-2xl p-3.5 border border-white/10 space-y-1">
                    <div className="text-[10.5px] font-bold uppercase tracking-wider text-white/60">
                      Cifră de afaceri · {b0.year}
                    </div>
                    <div className="text-xl sm:text-2xl font-black text-white tabular-nums truncate">
                      {fmtCompactRon(b0.turnoverRon)}
                    </div>
                    <div className="text-[11px] font-semibold text-white/65 tabular-nums">
                      {caDelta ? `${caDelta} față de ${b1?.year}` : 'Bilanț oficial MF/ANAF'}
                    </div>
                  </div>
                  <div className="tahoe-card-inner rounded-2xl p-3.5 border border-white/10 space-y-1">
                    <div className="text-[10.5px] font-bold uppercase tracking-wider text-white/60">
                      Rezultat net · {b0.year}
                    </div>
                    <div className="text-xl sm:text-2xl font-black text-white tabular-nums truncate">
                      {fmtCompactRon(b0.netProfitRon)}
                    </div>
                    <div className="text-[11px] font-semibold text-white/65 tabular-nums">
                      {b0.netMarginPct !== null
                        ? `Marjă netă ${b0.netMarginPct < -100 ? '< −100' : b0.netMarginPct}%${profDelta ? ` · ${profDelta} YoY` : ''}`
                        : profDelta
                          ? `${profDelta} față de ${b1?.year}`
                          : 'Profit / Pierdere netă'}
                    </div>
                  </div>
                  <div className="tahoe-card-inner rounded-2xl p-3.5 border border-white/10 space-y-1">
                    <div className="text-[10.5px] font-bold uppercase tracking-wider text-white/60">
                      Salariați · {b0.year}
                    </div>
                    <div className="text-xl sm:text-2xl font-black text-white tabular-nums">
                      {b0.employeesAvg ?? '—'}
                    </div>
                    <div className="text-[11px] font-semibold text-white/65 tabular-nums">
                      {empDelta ? `${empDelta} vs ${b1?.year}` : `${report.administrators.length} admin ONRC`}
                    </div>
                  </div>
                  <div className="tahoe-card-inner rounded-2xl p-3.5 border border-white/10 space-y-1">
                    <div className="text-[10.5px] font-bold uppercase tracking-wider text-white/60">
                      Datorii totale · {b0.year}
                    </div>
                    <div className="text-xl sm:text-2xl font-black text-white tabular-nums truncate">
                      {fmtCompactRon(b0.debtsRon)}
                    </div>
                    <div className="text-[11px] font-semibold text-white/65 tabular-nums">
                      {[debtDelta ? `${debtDelta} vs ${b1?.year}` : '', b0.debtRatioPct !== null ? `Îndatorare ${Math.round(b0.debtRatioPct)}%` : '']
                        .filter(Boolean)
                        .join(' · ') || 'Total pasiv datorii'}
                    </div>
                  </div>
                </div>
              );
            })()}

            {/* Operational TMS Credit & Legal Status Strip */}
            <div className={`grid grid-cols-1 ${report.anafBilantYears.length > 0 ? 'sm:grid-cols-3' : 'sm:grid-cols-2 lg:grid-cols-4'} gap-2.5`}>
              <div className="tahoe-card-inner rounded-2xl p-3.5 border border-white/10 space-y-1">
                <div className="text-[10.5px] font-bold uppercase tracking-wider text-white/60 flex items-center justify-between">
                  <span>Rating &amp; Risc Credit</span>
                  <ShieldCheck className="w-3.5 h-3.5 text-[#0A84FF]" />
                </div>
                <div className="text-xl font-black text-white tabular-nums">
                  {report.riskAnalysis.grade}{' '}
                  <span className="text-sm font-bold text-white/65">({report.riskAnalysis.score}/100)</span>
                </div>
                <div className="text-[11px] font-bold text-white/75 tabular-nums">
                  Limită: {report.riskAnalysis.recommendedLimitEur.toLocaleString('ro-RO')} € ·{' '}
                  {report.riskAnalysis.recommendedPaymentDays} zile
                </div>
              </div>

              <div className="tahoe-card-inner rounded-2xl p-3.5 border border-white/10 space-y-1">
                <div className="text-[10.5px] font-bold uppercase tracking-wider text-white/60 flex items-center justify-between">
                  <span>Dosare Portal.Just.ro</span>
                  <Scale className="w-3.5 h-3.5 text-[#0A84FF]" />
                </div>
                <div className="text-xl font-black text-white tabular-nums flex items-center gap-2">
                  {isJustLoading && !report.justRo.queried ? (
                    <Loader2 className="w-5 h-5 animate-spin text-[#0A84FF]" />
                  ) : report.justRo.skippedForeign ? (
                    <span className="text-sm font-extrabold text-white/75">UE · {report.countryCode}</span>
                  ) : report.justRo.ok ? (
                    report.justRo.totalCases
                  ) : (
                    '—'
                  )}
                </div>
                <div className="text-[11px] text-white/70 tabular-nums">
                  {isJustLoading && !report.justRo.queried ? (
                    <span>Se încarcă dosarele just.ro...</span>
                  ) : report.justRo.skippedForeign ? (
                    <span>Registru instanțe RO (opțional căutare)</span>
                  ) : (
                    <>
                      Debitor/Pârât: <strong>{report.justRo.asDebitorOrParat}</strong> · Insolvențe:{' '}
                      <strong className={report.justRo.insolvencyCases > 0 ? 'text-rose-300' : ''}>
                        {report.justRo.insolvencyCases}
                      </strong>
                    </>
                  )}
                </div>
              </div>

              <div className="tahoe-card-inner rounded-2xl p-3.5 border border-white/10 space-y-1">
                <div className="text-[10.5px] font-bold uppercase tracking-wider text-white/60 flex items-center justify-between">
                  <span>Status Fiscal Oficial</span>
                  <Building2 className="w-3.5 h-3.5 text-[#0A84FF]" />
                </div>
                <div className="text-sm font-black text-white leading-snug pt-0.5">
                  {report.summary.statusLabel}
                </div>
                <div className="text-[11px] text-white/70 truncate">
                  {report.anafGeneral?.nrRegCom ||
                    report.euRegistry?.regNumber ||
                    report.summary?.regCom ||
                    (report.vies?.valid ? 'EU VIES Confirmat' : 'Date fiscale verificate')}
                  {report.anafGeneral?.roEFactura ? ' · e-Factura OK' : ''}
                </div>
              </div>

              {report.anafBilantYears.length === 0 && (
                <div className="tahoe-card-inner rounded-2xl p-3.5 border border-white/10 space-y-1">
                  <div className="text-[10.5px] font-bold uppercase tracking-wider text-white/60 flex items-center justify-between">
                    <span>Administratori &amp; LEI</span>
                    <UserCheck className="w-3.5 h-3.5 text-[#0A84FF]" />
                  </div>
                  <div className="text-xl font-black text-white tabular-nums truncate">
                    {report.gleif?.found ? `LEI ${report.gleif.status}` : `${report.administrators.length} admin(i)`}
                  </div>
                  <div className="text-[11px] text-white/70 tabular-nums truncate">
                    {report.administrators.length} administratori identificați
                  </div>
                </div>
              )}
            </div>

            {/* Recommendation Banner */}
            <div className={`rounded-2xl px-3.5 py-2.5 border text-xs flex flex-wrap items-center justify-between gap-2 ${riskBadgeStyle}`}>
              <div className="font-bold">{report.riskAnalysis.summaryText}</div>
              <span className="text-[10.5px] font-semibold opacity-85 tabular-nums">
                Verificat la {new Date(report.verifiedAt).toLocaleString('ro-RO')}
              </span>
            </div>

            {/* Segmented Tab Bar */}
            <div
              role="tablist"
              aria-label="Secțiuni raport analiză firmă"
              className="tps-segmented-control rounded-2xl grid grid-cols-2 sm:grid-cols-4 gap-1 text-xs"
            >
              {(
                [
                  { id: 'summary', label: 'Analiză & Pe Scurt', icon: ShieldCheck },
                  { id: 'financials', label: `Bilanțuri & Grafice (${report.anafBilantYears.length})`, icon: BarChart3 },
                  { id: 'justro', label: `Dosare just.ro (${report.justRo.totalCases})`, icon: Scale },
                  { id: 'admins', label: `Administratori (${report.administrators.length})`, icon: UserCheck },
                ] as const
              ).map((tab) => {
                const Icon = tab.icon;
                const active = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    aria-pressed={active}
                    onClick={() => setActiveTab(tab.id)}
                    className="tps-segmented-item rounded-xl px-2.5 py-2 font-bold text-white/75 hover:text-white flex items-center justify-center gap-1.5 cursor-pointer transition min-w-0"
                  >
                    <Icon className="w-3.5 h-3.5 shrink-0" />
                    <span className="truncate">{tab.label}</span>
                  </button>
                );
              })}
            </div>

            {/* TAB 1: ANALIZĂ & PE SCURT */}
            {activeTab === 'summary' && (
              <div className="space-y-3 text-xs">
                <CompanyExecutiveSummarySection report={report} />

                <div className="grid grid-cols-1 lg:grid-cols-2 gap-3 text-xs">
                  <div className="tahoe-card-inner rounded-2xl p-3.5 border border-white/10 space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <div className="text-[11px] font-extrabold uppercase tracking-wider text-[#64D2FF]">
                        Verificări &amp; Factori de Risc ({report.riskAnalysis.factors.length})
                      </div>
                      {report.anafBilantYears.length > 0 && (
                        <button
                          type="button"
                          onClick={() => setActiveTab('financials')}
                          className="text-[10.5px] font-bold text-[#64D2FF] hover:underline cursor-pointer"
                        >
                          Grafice &amp; Bilanțuri →
                        </button>
                      )}
                    </div>
                    <div className="space-y-1.5 max-h-72 overflow-y-auto pr-1">
                    {report.riskAnalysis.factors.map((f) => (
                      <div
                        key={f.id}
                        className="rounded-xl bg-white/5 px-3 py-2 border border-white/10 space-y-0.5"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-extrabold text-white">{f.title}</span>
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold shrink-0 ${
                              f.pointsDelta > 0
                                ? 'bg-emerald-500/15 text-emerald-300'
                                : f.pointsDelta < 0
                                  ? 'bg-rose-500/15 text-rose-300'
                                  : 'bg-white/10 text-white/70'
                            }`}
                          >
                            {f.category}
                          </span>
                        </div>
                        <div className="text-[11px] text-white/65">{f.detail}</div>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="space-y-3">
                  <div className="tahoe-card-inner rounded-2xl p-3.5 border border-white/10 space-y-2">
                    <div className="text-[11px] font-extrabold uppercase tracking-wider text-[#64D2FF]">
                      Date Oficiale de Identificare &amp; Sediu
                    </div>
                    <dl className="grid grid-cols-2 gap-x-3 gap-y-1.5 text-[11px]">
                      <div>
                        <dt className="text-white/55">Denumire oficială</dt>
                        <dd className="font-bold text-white">
                          {report.anafGeneral?.denumire ||
                            report.vies?.name ||
                            report.euRegistry?.legalName ||
                            report.gleif?.legalName ||
                            report.inputName ||
                            '—'}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-white/55">Nr. Reg. Com. / Registru UE</dt>
                        <dd className="font-bold text-white tabular-nums">
                          {report.anafGeneral?.nrRegCom ||
                            report.euRegistry?.regNumber ||
                            report.summary?.regCom ||
                            report.gleif?.registeredAs ||
                            '—'}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-white/55">Data înființării &amp; Stare</dt>
                        <dd className="font-bold text-white">
                          {formatDateRo(
                            report.anafGeneral?.dataInregistrare ||
                              report.euRegistry?.foundedDate ||
                              report.gleif?.creationDate
                          )}{' '}
                          ·{' '}
                          {report.anafGeneral?.stareInregistrare ||
                            report.euRegistry?.status ||
                            report.gleif?.status ||
                            report.summary.statusLabel}
                          {report.euRegistry?.legalForm ? ` (${report.euRegistry.legalForm})` : ''}
                        </dd>
                      </div>
                      <div>
                        <dt className="text-white/55">Cod CAEN / NACE principal</dt>
                        <dd className="font-bold text-white">
                          {report.anafGeneral?.codCaen ||
                            report.euRegistry?.caenCode ||
                            report.anafBilantYears[0]?.caenCode ||
                            report.summary?.caenCode ||
                            '—'}
                          {(report.anafBilantYears[0]?.caenDesc ||
                            report.euRegistry?.caenDesc ||
                            report.summary?.caenDesc)
                            ? ` · ${
                                report.anafBilantYears[0]?.caenDesc ||
                                report.euRegistry?.caenDesc ||
                                report.summary?.caenDesc
                              }`
                            : ''}
                        </dd>
                      </div>
                      <div className="col-span-2">
                        <dt className="text-white/55">Sediu social / Adresă oficială</dt>
                        <dd className="font-bold text-white">
                          {report.anafGeneral?.sediuSocialAdresa ||
                            report.anafGeneral?.adresaCompleta ||
                            report.euRegistry?.address ||
                            report.vies?.address ||
                            report.gleif?.fullAddress ||
                            '—'}
                        </dd>
                      </div>
                      {report.euRegistry?.address &&
                        report.vies?.address &&
                        report.euRegistry.address !== report.vies.address && (
                          <div className="col-span-2">
                            <dt className="text-white/55">Adresă oficială VIES</dt>
                            <dd className="font-semibold text-white/85">{report.vies.address}</dd>
                          </div>
                        )}
                      {(report.contactInfo?.phone ||
                        report.contactInfo?.email ||
                        report.contactInfo?.website ||
                        report.euRegistry?.phone ||
                        report.euRegistry?.email ||
                        report.euRegistry?.website) && (
                        <div className="col-span-2">
                          <dt className="text-white/55">
                            Contact Firmă ({report.contactInfo?.source || 'Registru Oficial / Web'})
                          </dt>
                          <dd className="font-semibold text-white/85 tabular-nums flex flex-wrap items-center gap-x-2 gap-y-0.5">
                            {[
                              report.contactInfo?.phone || report.euRegistry?.phone,
                              report.contactInfo?.email || report.euRegistry?.email,
                              report.contactInfo?.website || report.euRegistry?.website,
                            ]
                              .filter(Boolean)
                              .join(' · ')}
                            {report.contactInfo?.googleMapsUrl && (
                              <a
                                href={report.contactInfo.googleMapsUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="text-[#64D2FF] hover:underline font-bold"
                              >
                                Profil Google Maps
                              </a>
                            )}
                          </dd>
                        </div>
                      )}
                      {report.euRegistry?.bankAccounts && report.euRegistry.bankAccounts.length > 0 && (
                        <div className="col-span-2">
                          <dt className="text-white/55">Conturi bancare declarate (Registru TVA)</dt>
                          <dd className="font-semibold text-white/85 tabular-nums">
                            {report.euRegistry.bankAccounts.join(' · ')}
                          </dd>
                        </div>
                      )}
                      {(report.euRegistry?.establishmentUnits ||
                        report.euRegistry?.nssoEmployer ||
                        report.euRegistry?.annualAssembly ||
                        report.euRegistry?.financialYearEnd) && (
                        <div className="col-span-2">
                          <dt className="text-white/55">Detalii KBO / Financiare</dt>
                          <dd className="font-semibold text-white/85">
                            {[
                              report.euRegistry.establishmentUnits
                                ? `Unități: ${report.euRegistry.establishmentUnits}`
                                : '',
                              report.euRegistry.nssoEmployer,
                              report.euRegistry.annualAssembly
                                ? `Adunare anuală: ${report.euRegistry.annualAssembly}`
                                : '',
                              report.euRegistry.financialYearEnd
                                ? `An financiar: ${report.euRegistry.financialYearEnd}`
                                : '',
                            ]
                              .filter(Boolean)
                              .join(' · ')}
                          </dd>
                        </div>
                      )}
                      {report.anafGeneral?.organFiscal && (
                        <div className="col-span-2">
                          <dt className="text-white/55">Organ fiscal competent</dt>
                          <dd className="font-semibold text-white/85">{report.anafGeneral.organFiscal}</dd>
                        </div>
                      )}
                    </dl>
                  </div>

                  <div className="tahoe-card-inner rounded-2xl p-3.5 border border-white/10 space-y-2.5">
                    <div className="text-[11px] font-extrabold uppercase tracking-wider text-white/70">
                      Surse Verificate ({report.sources.length}) &amp; Linkuri Oficiale
                    </div>
                    <div className="space-y-1 max-h-32 overflow-y-auto pr-1 text-[11px]">
                      {report.sources.map((s) => (
                        <div key={s.source} className="flex items-center justify-between gap-2 py-0.5">
                          <div className="flex items-center gap-1.5 min-w-0">
                            {s.status === 'OK' ? (
                              <CheckCircle2 className="w-3.5 h-3.5 text-[#30D158] shrink-0" />
                            ) : s.status === 'EROARE' ? (
                              <XCircle className="w-3.5 h-3.5 text-rose-400 shrink-0" />
                            ) : (
                              <Clock className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                            )}
                            <span className="font-semibold text-white truncate">{s.source}</span>
                          </div>
                          <span className="text-white/60 text-[10.5px] shrink-0 tabular-nums">
                            {s.latencyMs > 0 ? `${s.latencyMs} ms` : s.status}
                          </span>
                        </div>
                      ))}
                    </div>

                    {/* HQ Nominatim Geolocation Map + Google Street View */}
                    {report.hqGeo && (
                      <div
                        data-testid="client-hq-map-box"
                        className="pt-2 border-t border-white/10 space-y-2"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                          <span className="font-bold text-white/85 inline-flex items-center gap-1">
                            <MapPin className="w-3.5 h-3.5 text-[#64D2FF]" />
                            Sediu Social GPS (OpenStreetMap Nominatim)
                          </span>
                          <div className="flex items-center gap-1.5">
                            <a
                              href={report.hqGeo.googleMapsUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="px-2 py-0.5 rounded-full tahoe-btn-secondary text-[10px] font-bold text-[#64D2FF] inline-flex items-center gap-1 hover:underline"
                            >
                              <span>Google Maps</span>
                              <ExternalLink className="w-2.5 h-2.5" />
                            </a>
                            <a
                              href={report.hqGeo.streetViewUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="px-2 py-0.5 rounded-full bg-emerald-500/15 border border-emerald-500/35 text-[10px] font-bold text-[#30D158] inline-flex items-center gap-1 hover:underline"
                            >
                              <span>Street View Sediu</span>
                              <ExternalLink className="w-2.5 h-2.5" />
                            </a>
                          </div>
                        </div>
                        <div className="rounded-xl overflow-hidden border border-white/15 h-32 bg-neutral-900">
                          <iframe
                            title={`Hartă sediu ${report.anafGeneral?.denumire || report.vies?.name || queryName || 'Client'}`}
                            src={report.hqGeo.osmEmbedUrl}
                            loading="lazy"
                            className="w-full h-full border-0"
                          />
                        </div>
                      </div>
                    )}

                    <div className="flex flex-wrap gap-1.5 pt-1 border-t border-white/10">
                      {(report.officialLinks.euLinks && report.officialLinks.euLinks.length > 0
                        ? report.officialLinks.euLinks
                        : [
                            { label: 'Portal.just.ro', url: report.officialLinks.portalJustUrl },
                            { label: 'MyONRC', url: report.officialLinks.onrcUrl },
                            { label: 'MFinanțe', url: report.officialLinks.mfinanteUrl },
                            { label: 'EU VIES', url: report.officialLinks.viesUrl },
                            ...(report.numericCui
                              ? [{ label: 'FirmeAPI', url: `https://www.firmeapi.ro/cui/${report.numericCui}` }]
                              : []),
                          ]
                      ).map((lnk) => (
                        <a
                          key={lnk.label}
                          href={lnk.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="px-2.5 py-1 rounded-full tahoe-btn-secondary text-[10.5px] font-bold text-[#64D2FF] inline-flex items-center gap-1 hover:underline"
                        >
                          <span>{lnk.label}</span>
                          <ExternalLink className="w-3 h-3" />
                        </a>
                      ))}
                    </div>
                  </div>
                </div>
                </div>

                <CompanyDossierChaptersGrid report={report} />
              </div>
            )}

            {/* TAB 2: PORTAL.JUST.RO CASES */}
            {activeTab === 'justro' && (
              <div className="space-y-3 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1.5">
                    {(
                      [
                        { id: 'ALL', label: `Toate (${report.justRo.totalCases})` },
                        {
                          id: 'RISK',
                          label: `Risc & Debitor/Pârât (${
                            report.justRo.cases.filter((c) => c.severity !== 'SCĂZUT').length
                          })`,
                        },
                        {
                          id: 'CREDITOR',
                          label: `Creditor / Reclamant (${
                            report.justRo.cases.filter((c) => c.severity === 'SCĂZUT').length
                          })`,
                        },
                      ] as const
                    ).map((f) => (
                      <button
                        key={f.id}
                        type="button"
                        onClick={() => setJustFilter(f.id)}
                        className={`px-3 py-1.5 rounded-full font-bold text-[11px] cursor-pointer border transition ${
                          justFilter === f.id
                            ? 'bg-[#0A84FF] border-[#0A84FF] text-white'
                            : 'tahoe-card-inner border-white/15 text-white/75 hover:text-white'
                        }`}
                      >
                        {f.label}
                      </button>
                    ))}
                  </div>
                  <input
                    type="text"
                    value={justSearchText}
                    onChange={(e) => setJustSearchText(e.target.value)}
                    placeholder="Caută dosar, obiect, instanță..."
                    className="tahoe-card-inner rounded-full px-3.5 py-1.5 text-xs text-white border border-white/15 w-full sm:w-64"
                  />
                </div>

                {isJustLoading && !report.justRo.queried && (
                  <div className="rounded-2xl bg-[#0A84FF]/10 border border-[#0A84FF]/30 p-3 text-[#64D2FF] flex items-center gap-2">
                    <Loader2 className="w-4 h-4 animate-spin shrink-0" />
                    <span>Se interoghează portalquery.just.ro pentru &bdquo;{report.justSearchName}&rdquo;...</span>
                  </div>
                )}

                {!isJustLoading && report.justRo.queried && !report.justRo.ok && (
                  <div className="rounded-2xl bg-amber-500/12 border border-amber-500/35 p-3 text-amber-300">
                    portalquery.just.ro: {report.justRo.error || 'Fără răspuns în fereastra de timeout.'} Poți încerca cu denumirea exactă a părții fără SRL în câmpul „Parte căutată pe just.ro” de sus.
                  </div>
                )}

                {filteredJustCases.length === 0 ? (
                  <div className="tahoe-card-inner rounded-2xl p-6 text-center text-white/65 border border-white/10">
                    {report.justRo.ok
                      ? `Niciun dosar nu corespunde filtrului curent pentru "${report.justRo.searchedName}".`
                      : 'Nicio înregistrare disponibilă.'}
                  </div>
                ) : (
                  <div className="space-y-2 max-h-[420px] overflow-y-auto pr-1">
                    {filteredJustCases.map((dosar, idx) => {
                      const caseKey = `${dosar.numar}-${dosar.institutie}-${idx}`;
                      const isExpanded = expandedCaseId === caseKey;
                      const sevStyle =
                        dosar.severity === 'CRITIC'
                          ? 'bg-rose-500/15 border-rose-500/40 text-rose-300'
                          : dosar.severity === 'RIDICAT'
                            ? 'bg-amber-500/15 border-amber-500/40 text-amber-300'
                            : dosar.severity === 'MEDIU'
                              ? 'bg-sky-500/15 border-sky-500/35 text-[#64D2FF]'
                              : 'bg-emerald-500/12 border-emerald-500/30 text-emerald-300';
                      return (
                        <div
                          key={caseKey}
                          className="tahoe-card-inner rounded-2xl border border-white/12 overflow-hidden"
                        >
                          <button
                            type="button"
                            onClick={() => setExpandedCaseId(isExpanded ? null : caseKey)}
                            className="w-full text-left px-3.5 py-2.5 flex items-start justify-between gap-2 cursor-pointer hover:bg-white/5 transition"
                          >
                            <div className="min-w-0 flex-1 space-y-1">
                              <div className="flex flex-wrap items-center gap-1.5">
                                <span className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold border ${sevStyle}`}>
                                  {dosar.severity} · Calitate: {dosar.clientRole}
                                </span>
                                <span className="font-extrabold text-white tabular-nums">{dosar.numar}</span>
                                <span className="text-white/65 font-semibold">{dosar.institutie}</span>
                                <span className="text-white/50 text-[10.5px] tabular-nums">
                                  {formatDateRo(dosar.data)} · {dosar.stadiuProcesualNume || 'Fond'}
                                </span>
                              </div>
                              <div className="text-[11.5px] font-bold text-white/90">
                                {dosar.obiect || dosar.categorieCazNume || 'Fără obiect specificat'}
                              </div>
                            </div>
                            <div className="shrink-0 text-white/60 flex items-center gap-1 pt-0.5">
                              <span className="text-[10.5px] tabular-nums">
                                {dosar.sedinte.length} șed.
                              </span>
                              {isExpanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                            </div>
                          </button>

                          {isExpanded && (
                            <div className="px-3.5 pb-3 pt-1 border-t border-white/10 space-y-2.5 text-[11px]">
                              <div className="text-white/65">
                                Secție / Departament: <strong className="text-white">{dosar.departament || '—'}</strong> · Categorie:{' '}
                                <strong className="text-white">{dosar.categorieCazNume || dosar.categorieCaz}</strong> · Ultima modificare:{' '}
                                <strong className="text-white">{formatDateRo(dosar.dataModificare)}</strong>
                              </div>

                              <div>
                                <div className="font-extrabold text-[#64D2FF] uppercase text-[10px] mb-1">
                                  Părți ({dosar.parti.length})
                                </div>
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-1 max-h-32 overflow-y-auto">
                                  {dosar.parti.map((p, pi) => (
                                    <div key={pi} className="rounded-lg bg-white/5 px-2 py-1 flex items-center justify-between gap-2">
                                      <span className="text-white truncate">{p.nume}</span>
                                      <span className="text-white/60 shrink-0 font-semibold">{p.calitateParte}</span>
                                    </div>
                                  ))}
                                </div>
                              </div>

                              {dosar.sedinte.length > 0 && (
                                <div>
                                  <div className="font-extrabold text-[#64D2FF] uppercase text-[10px] mb-1">
                                    Ultimele Ședințe &amp; Soluții ({dosar.sedinte.length})
                                  </div>
                                  <div className="space-y-1.5 max-h-48 overflow-y-auto">
                                    {dosar.sedinte.slice(0, 6).map((s, si) => (
                                      <div key={si} className="rounded-lg bg-white/5 p-2 space-y-0.5">
                                        <div className="flex flex-wrap items-center justify-between gap-1 font-bold text-white">
                                          <span>
                                            {formatDateRo(s.data)} {s.ora ? `· ${s.ora}` : ''} · Complet {s.complet || '—'}
                                          </span>
                                          <span className="text-[#64D2FF]">{s.solutie || 'Termen'}</span>
                                        </div>
                                        {s.solutieSumar && (
                                          <div className="text-white/75 leading-relaxed">{s.solutieSumar}</div>
                                        )}
                                      </div>
                                    ))}
                                  </div>
                                </div>
                              )}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            {/* TAB 3: ADMINISTRATORS & SHAREHOLDERS */}
            {activeTab === 'admins' && (
              <div className="space-y-3 text-xs">
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-3">
                  <div className="tahoe-card-inner rounded-2xl p-3.5 border border-white/10 space-y-2.5">
                    <div className="text-[11px] font-extrabold uppercase tracking-wider text-[#64D2FF]">
                      Administratori &amp; Reprezentanți Legali ({report.administrators.length})
                    </div>
                    {report.administrators.length === 0 ? (
                      <div className="rounded-xl bg-white/5 p-3 border border-white/10 text-white/70 space-y-2">
                        <div>
                          Nu s-au extras automat administratori pentru această firmă din sursele gratuite (ANAF public nu publică lista de administratori ONRC, iar pe just.ro nu a apărut menționat nominal un reprezentant legal).
                        </div>
                        {!hasCommercialAdminKey && (
                          <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-white/10">
                            <span className="text-[11px] text-amber-300 font-semibold">
                              Poți activa extragerea 100% automată din ONRC / BPI introducând o cheie FirmeAPI.ro, OpenAPI.ro sau Termene.ro.
                            </span>
                            {userRole === 'ADMIN' && onOpenIntegrations && (
                              <button
                                type="button"
                                onClick={() => {
                                  onClose();
                                  onOpenIntegrations();
                                }}
                                className="px-3 py-1.5 rounded-full tahoe-btn-secondary text-[#64D2FF] font-bold inline-flex items-center gap-1 cursor-pointer"
                              >
                                <KeyRound className="w-3.5 h-3.5" />
                                <span>Configurează Cheie ONRC</span>
                              </button>
                            )}
                          </div>
                        )}
                      </div>
                    ) : (
                      <div className="space-y-1.5">
                        {report.administrators.map((adm, i) => (
                          <div key={i} className="rounded-xl bg-white/5 px-3 py-2 border border-white/10 flex items-center justify-between gap-2">
                            <div className="min-w-0">
                              <div className="font-extrabold text-white truncate">{adm.name}</div>
                              <div className="text-[10.5px] text-white/65">
                                {adm.role}
                                {adm.since ? ` · din ${adm.since}` : ''}
                                {adm.otherCompaniesCount ? ` · +${adm.otherCompaniesCount} firme legate` : ''}
                              </div>
                            </div>
                            <span className="px-2 py-0.5 rounded-full bg-[#0A84FF]/15 text-[#64D2FF] text-[10px] font-bold shrink-0">
                              {adm.source}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}

                    {/* Import gratuit ONRC CSV (data.gov.ro) */}
                    <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-white/10">
                      <div className="min-w-0 flex-1">
                        <div className="text-[11px] font-bold text-[#64D2FF]">
                          Import local gratuit ONRC CSV (data.gov.ro)
                        </div>
                        <div className="text-[10.5px] text-white/60">
                          Încarcă fișierul CSV oficial de pe data.gov.ro (Reprezentanți / Asociați) pentru extragere automată 100% gratuită.
                        </div>
                      </div>
                      <input
                        ref={onrcFileInputRef}
                        data-testid="import-onrc-csv-input"
                        type="file"
                        accept=".csv,.txt"
                        className="hidden"
                        onChange={async (e) => {
                          const file = e.target.files?.[0];
                          e.target.value = '';
                          if (!file || !authToken) return;
                          setIsImportingOnrcCsv(true);
                          setOnrcCsvStatus(null);
                          try {
                            const csvText = await file.text();
                            const res = await apiImportOnrcCsv(authToken, tenantId, csvText);
                            if (res.ok) {
                              setOnrcCsvStatus(
                                `Importat ${res.importedCuis} CUI-uri din ${file.name} (${res.totalCachedCuis} în cache local ONRC). Reîmprospătăm...`
                              );
                              await executeVerify(true);
                            } else {
                              setOnrcCsvStatus(res.error || 'Eroare la import CSV.');
                            }
                          } catch {
                            setOnrcCsvStatus('Nu am putut citi fișierul CSV ONRC.');
                          } finally {
                            setIsImportingOnrcCsv(false);
                          }
                        }}
                      />
                      <button
                        type="button"
                        data-testid="import-onrc-csv-btn"
                        disabled={isImportingOnrcCsv}
                        onClick={() => onrcFileInputRef.current?.click()}
                        className="px-3 py-1.5 rounded-full tahoe-btn-secondary text-[#64D2FF] font-bold text-[11px] inline-flex items-center gap-1.5 cursor-pointer shrink-0 disabled:opacity-50"
                      >
                        {isImportingOnrcCsv ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <Upload className="w-3.5 h-3.5" />
                        )}
                        <span>Import CSV data.gov.ro</span>
                      </button>
                    </div>
                    {onrcCsvStatus && (
                      <div className="text-[11px] font-bold text-[#30D158]">{onrcCsvStatus}</div>
                    )}

                    {/* Manual / Certificat Constatator fallback saved directly on Client */}
                    {client && onSaveAdministratorToClient && (
                      <div className="pt-2 border-t border-white/10 space-y-1.5">
                        <label className="block text-[11px] font-bold text-white/80">
                          Salvează / Completează Administrator(i) în Fișa Clientului (ex: din Certificat Constatator / PDF)
                        </label>
                        <div className="flex items-center gap-2">
                          <input
                            type="text"
                            value={adminNoteInput}
                            onChange={(e) => setAdminNoteInput(e.target.value)}
                            placeholder=""
                            className="flex-1 tahoe-card-inner rounded-xl px-3 py-2 text-xs text-white font-semibold border border-white/15"
                          />
                          <button
                            type="button"
                            onClick={() => {
                              onSaveAdministratorToClient(client.id, adminNoteInput.trim());
                              setAdminSavedBanner('Salvat în baza de clienți!');
                            }}
                            className="px-3.5 py-2 rounded-full tahoe-btn-primary text-white font-bold text-xs inline-flex items-center gap-1 cursor-pointer shrink-0"
                          >
                            <Save className="w-3.5 h-3.5" />
                            <span>Salvează</span>
                          </button>
                        </div>
                        {adminSavedBanner && (
                          <div className="text-[11px] font-bold text-[#30D158]">{adminSavedBanner}</div>
                        )}
                      </div>
                    )}
                  </div>

                  <div className="space-y-3">
                    <div className="tahoe-card-inner rounded-2xl p-3.5 border border-white/10 space-y-2">
                      <div className="text-[11px] font-extrabold uppercase tracking-wider text-white/75">
                        Asociați / Acționari ({report.shareholders.length})
                      </div>
                      {report.shareholders.length === 0 ? (
                        <div className="text-white/60 text-[11px]">
                          Disponibil automat la activarea API-ului comercial Termene.ro V2 sau din Certificatul Constatator ONRC.
                        </div>
                      ) : (
                        <div className="space-y-1.5">
                          {report.shareholders.map((sh, i) => (
                            <div key={i} className="rounded-xl bg-white/5 px-3 py-2 flex items-center justify-between gap-2">
                              <div>
                                <div className="font-bold text-white">{sh.name}</div>
                                <div className="text-[10.5px] text-white/60">{sh.role} · {sh.source}</div>
                              </div>
                              {sh.ownershipPct !== null && sh.ownershipPct !== undefined && (
                                <span className="font-extrabold text-[#30D158] tabular-nums">
                                  {sh.ownershipPct}%
                                </span>
                              )}
                            </div>
                          ))}
                        </div>
                      )}
                    </div>

                    <div className="tahoe-card-inner rounded-2xl p-3.5 border border-white/10 space-y-2">
                      <div className="text-[11px] font-extrabold uppercase tracking-wider text-white/75">
                        Buletinul Procedurilor de Insolvență (BPI) ({report.bpiEvents.length})
                      </div>
                      {report.bpiEvents.length === 0 ? (
                        <div className="text-white/60 text-[11px]">
                          {integrationStatus?.clientIntel?.firmeApiConfigured
                            ? 'Zero publicații de insolvență găsite în BPI pentru acest CUI.'
                            : 'Conectează FirmeAPI.ro (în Integrări -> API Config) pentru verificare BPI dedicată; momentan verificarea de insolvență este acoperită prin portal.just.ro (Faliment/Insolvență).'}
                        </div>
                      ) : (
                        <div className="space-y-1.5 max-h-40 overflow-y-auto">
                          {report.bpiEvents.map((ev, i) => (
                            <div key={i} className="rounded-xl bg-rose-500/12 border border-rose-500/30 p-2">
                              <div className="font-bold text-rose-300">{ev.titlu} ({ev.numarBpi})</div>
                              <div className="text-[10.5px] text-white/70">
                                {formatDateRo(ev.dataPublicare)} · Stadiu: {ev.stadiuProcedura} · {ev.practician}
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* TAB 4: ANAF BILANȚURI & GRAFICE + VIES */}
            {activeTab === 'financials' && (
              <div className="space-y-3 text-xs">
                {report.anafBilantYears.length === 0 ? (
                  <div className="tahoe-card-inner rounded-2xl p-4 border border-white/10 text-white/65 text-[11px]">
                    {report.countryCode === 'RO'
                      ? 'Nu există bilanțuri publice returnate de ANAF pentru acest CUI.'
                      : `Bilanțurile publice ANAF sunt disponibile pentru companii înregistrate în România (client actual: ${report.countryCode}).`}
                  </div>
                ) : (
                  <FinancialChartsAndStatementsSection years={report.anafBilantYears} />
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="tahoe-card-inner rounded-2xl p-3.5 border border-white/10 space-y-1.5">
                    <div className="text-[11px] font-extrabold uppercase tracking-wider text-white/75">
                      EU VIES (Validare TVA Intracomunitar)
                    </div>
                    {report.vies ? (
                      <div className="space-y-1 text-[11px]">
                        <div>
                          Cod verificat:{' '}
                          <strong className="text-white">{report.vies.countryCode}{report.vies.vatNumber}</strong> ·{' '}
                          <span className={report.vies.valid ? 'text-[#30D158] font-extrabold' : 'text-rose-300 font-extrabold'}>
                            {report.vies.valid ? 'VALID ACTIV UE' : report.vies.valid === false ? 'INVALID' : 'INDISPONIBIL'}
                          </span>
                        </div>
                        {report.vies.name && <div className="text-white/85">Denumire VIES: <strong>{report.vies.name}</strong></div>}
                        {report.vies.address && <div className="text-white/75">Adresă VIES: {report.vies.address}</div>}
                        {report.vies.traderCompanyType && (
                          <div className="text-white/70">Tip juridic VIES: {report.vies.traderCompanyType}</div>
                        )}
                        {report.vies.requestDate && (
                          <div className="text-[10.5px] text-white/55 tabular-nums">
                            Data răspuns VIES: {new Date(report.vies.requestDate).toLocaleString('ro-RO')}
                          </div>
                        )}
                        {report.vies.requestIdentifier && (
                          <div className="text-[10px] text-white/50 tabular-nums">
                            Consultație ID: {report.vies.requestIdentifier}
                          </div>
                        )}
                      </div>
                    ) : (
                      <div className="text-white/60 text-[11px]">Neaplicabil pentru codul curent.</div>
                    )}
                    {report.euRegistry && (
                      <div className="mt-2 pt-2 border-t border-white/10 space-y-1 text-[11px]">
                        <div className="text-[10.5px] font-extrabold uppercase tracking-wider text-[#64D2FF]">
                          {report.euRegistry.sourceLabel}
                        </div>
                        <div className="text-white/85">
                          <strong>{report.euRegistry.legalName}</strong> · {report.euRegistry.regNumber}
                        </div>
                        {report.euRegistry.address && (
                          <div className="text-white/70">{report.euRegistry.address}</div>
                        )}
                        {report.euRegistry.naceActivities && report.euRegistry.naceActivities.length > 0 && (
                          <div className="text-[10.5px] text-white/60">
                            Activități NACE:{' '}
                            {report.euRegistry.naceActivities
                              .map((n) => `${n.code} ${n.desc}`)
                              .join(' · ')}
                          </div>
                        )}
                        {(report.euRegistry.nssoEmployer ||
                          report.euRegistry.annualAssembly ||
                          report.euRegistry.financialYearEnd ||
                          report.euRegistry.establishmentUnits) && (
                          <div className="text-[10.5px] text-white/65">
                            {[
                              report.euRegistry.establishmentUnits
                                ? `Unități: ${report.euRegistry.establishmentUnits}`
                                : '',
                              report.euRegistry.nssoEmployer,
                              report.euRegistry.annualAssembly
                                ? `Adunare anuală: ${report.euRegistry.annualAssembly}`
                                : '',
                              report.euRegistry.financialYearEnd
                                ? `An financiar: ${report.euRegistry.financialYearEnd}`
                                : '',
                            ]
                              .filter(Boolean)
                              .join(' · ')}
                          </div>
                        )}
                      </div>
                    )}
                  </div>

                  <div className="tahoe-card-inner rounded-2xl p-3.5 border border-white/10 space-y-1.5">
                    <div className="text-[11px] font-extrabold uppercase tracking-wider text-white/75">
                      Istoric Perioade TVA (CUIScan / FirmeAPI / ANAF) &amp; GLEIF LEI
                    </div>
                    {report.cuiscan && report.cuiscan.scorRisc !== null && report.cuiscan.scorRisc !== undefined && (
                      <div className="text-[11px] text-white/80 pb-1">
                        Scor Risc Extern (CUIScan):{' '}
                        <strong className="text-[#64D2FF]">
                          {report.cuiscan.scorRisc}/100 ({report.cuiscan.riscNivel || 'Evaluat'})
                        </strong>
                        {report.cuiscan.euid ? ` · EUID: ${report.cuiscan.euid}` : ''}
                      </div>
                    )}
                    {report.anafGeneral?.perioadeTva && report.anafGeneral.perioadeTva.length > 0 ? (
                      <div className="space-y-1 text-[11px]">
                        {report.anafGeneral.perioadeTva.map((p, i) => (
                          <div key={i} className="text-white/80 tabular-nums">
                            TVA {p.annulment ? 'anulat' : 'activ'} de la <strong>{formatDateRo(p.start)}</strong>
                            {p.end ? ` până la ${formatDateRo(p.end)}` : ' (prezent)'}
                            {p.message ? (
                              <span className="block text-[10px] text-amber-300/80">{p.message}</span>
                            ) : null}
                          </div>
                        ))}
                      </div>
                    ) : null}
                    {report.gleif?.found ? (
                      <div className="text-[11px] text-white/80 pt-1 space-y-0.5">
                        <div>
                          GLEIF LEI: <strong className="text-white">{report.gleif.leiCode}</strong> ({report.gleif.legalName} · {report.gleif.country})
                        </div>
                        {report.gleif.registeredAs && (
                          <div className="text-white/65">
                            Registru Național: <strong className="text-white">{report.gleif.registeredAs}</strong>
                            {report.gleif.city ? ` · ${report.gleif.city}` : ''}
                          </div>
                        )}
                      </div>
                    ) : !report.anafGeneral?.perioadeTva?.length ? (
                      <div className="text-white/60 text-[11px]">Fără perioade TVA sau LEI suplimentare.</div>
                    ) : null}
                  </div>
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
};
