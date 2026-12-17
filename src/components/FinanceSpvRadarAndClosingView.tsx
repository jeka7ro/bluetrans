import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  AlertTriangle,
  CalendarClock,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Copy,
  Download,
  ExternalLink,
  FileArchive,
  FileCheck2,
  FileCode2,
  FileSpreadsheet,
  Globe,
  KeyRound,
  Link2,
  Loader2,
  LogOut,
  Pause,
  Play,
  Plus,
  RefreshCw,
  Repeat,
  Send,
  ShieldCheck,
  TrendingUp,
  Trash2,
  Upload,
  Wifi,
  X,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  apiDeleteRecurringTemplate,
  apiExportSagaXml,
  apiGetSpvOAuthUrl,
  apiImportSpvFiles,
  apiManageAccountantPortal,
  apiSaveSpvConfig,
  apiSendFinanceInvoiceToSpv,
  apiSyncSpv,
  apiTestSpvConnection,
  apiUpsertRecurringTemplate,
  buildPublicAccountantPortalUrl,
  type FinanceOverviewPayload,
  type RecurringTemplateRecord,
  type SpvConnectionStatus,
  type TmsWorkspacePayload,
} from '../data/tmsSyncClient';
import { readFinanceDocumentForImport, triggerXmlDownload } from '../utils/financeFileParserClient';
import { BulkDeleteConfirmModal } from './ListViewControls';

export type SpvRadarClosingMode =
  | 'spv_hub'
  | 'closing_watchdog'
  | 'radar'
  | 'accountant_portal'
  | 'recurring';

export interface SpvStatusPillProps {
  spvStatus?: SpvConnectionStatus;
  onClick?: () => void;
}

/** Compact SPV ANAF OAuth2 connection indicator badge shared across invoice views. */
export const SpvStatusPill: React.FC<SpvStatusPillProps> = ({ spvStatus, onClick }) => {
  const connected = Boolean(spvStatus?.connected);
  const partial = !connected && Boolean(spvStatus?.hasClientId);
  const label = connected
    ? spvStatus?.daysRemaining != null
      ? `SPV Conectat · ${spvStatus.daysRemaining}z`
      : 'SPV Conectat'
    : partial
      ? 'SPV Neautorizat'
      : 'SPV Neconectat';

  const toneClass = connected
    ? 'bg-emerald-500/15 text-emerald-400 border-emerald-500/30 hover:bg-emerald-500/20'
    : partial
      ? 'bg-amber-500/15 text-amber-300 border-amber-500/30 hover:bg-amber-500/20'
      : 'bg-white/[0.06] text-white/70 border-white/15 hover:bg-white/[0.1]';

  const dotClass = connected
    ? 'bg-emerald-400'
    : partial
      ? 'bg-amber-400'
      : 'bg-current opacity-55';

  const title = spvStatus?.lastSyncSummary
    ? `Ultimul sync: ${spvStatus.lastSyncSummary}`
    : 'Configurează conexiunea ANAF SPV OAuth2 sau importă XML / ZIP';

  return (
    <button
      type="button"
      onClick={onClick}
      title={title}
      className={`h-7 px-2.5 rounded-full border text-[11px] font-semibold inline-flex items-center gap-1.5 transition-colors cursor-pointer ${toneClass}`}
    >
      <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${dotClass}`} />
      <span>{label}</span>
    </button>
  );
};

export interface SpvConnectAndImportModalProps {
  open: boolean;
  onClose: () => void;
  authToken: string;
  tenantId: string;
  spvStatus?: SpvConnectionStatus;
  canManageMoney: boolean;
  onOverviewUpdated: (ov: FinanceOverviewPayload, ws?: TmsWorkspacePayload) => void;
  onNotify: (msg: string) => void;
}

/** Shared modal for multi-file ANAF SPV XML/ZIP upload and OAuth2 direct connection setup. */
export const SpvConnectAndImportModal: React.FC<SpvConnectAndImportModalProps> = ({
  open,
  onClose,
  authToken,
  tenantId,
  spvStatus,
  canManageMoney,
  onOverviewUpdated,
  onNotify,
}) => {
  const modalFileRef = useRef<HTMLInputElement>(null);
  const [cif, setCif] = useState(spvStatus?.cif || 'RO31894510');
  const [clientId, setClientId] = useState('');
  const [clientSecret, setClientSecret] = useState('');
  const [redirectUri, setRedirectUri] = useState(spvStatus?.callbackUrl || '');
  const [manualAccessToken, setManualAccessToken] = useState('');
  const [manualRefreshToken, setManualRefreshToken] = useState('');
  const [showAdvancedToken, setShowAdvancedToken] = useState(false);
  const [zileSync, setZileSync] = useState<number>(60);
  const [isDraggingFiles, setIsDraggingFiles] = useState(false);
  const [isImportingFiles, setIsImportingFiles] = useState(false);
  const [isSavingConfig, setIsSavingConfig] = useState(false);
  const [isTesting, setIsTesting] = useState(false);
  const [isSyncing, setIsSyncing] = useState(false);
  const [isAuthorizing, setIsAuthorizing] = useState(false);
  const [copiedCallback, setCopiedCallback] = useState(false);
  const [pendingAuthUrl, setPendingAuthUrl] = useState('');
  const [diagnostic, setDiagnostic] = useState<{ ok: boolean; text: string } | null>(null);

  useEffect(() => {
    if (!open) return;
    setCif(spvStatus?.cif || 'RO31894510');
    if (spvStatus?.callbackUrl) setRedirectUri(spvStatus.callbackUrl);
    setPendingAuthUrl('');
  }, [open, spvStatus?.cif, spvStatus?.callbackUrl]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open || typeof document === 'undefined') return null;

  const effectiveCallback = redirectUri || spvStatus?.callbackUrl || `${window.location.origin}/api/public/spv/callback`;

  async function handleBulkSpvFiles(fileList: FileList | File[]) {
    const rawFiles = Array.from(fileList);
    const validFiles = rawFiles.filter((f) => /\.(xml|zip)$/i.test(f.name));
    if (validFiles.length === 0) {
      setDiagnostic({ ok: false, text: 'Selectează fișiere .xml sau arhive .zip descărcate din portalul SPV ANAF.' });
      return;
    }
    setIsImportingFiles(true);
    setDiagnostic(null);
    try {
      const prepared = await Promise.all(
        validFiles.map(async (f) => {
          const doc = await readFinanceDocumentForImport(f);
          return {
            fileName: doc.fileName,
            rawContent: doc.rawContent,
            extractedText: doc.extractedText,
            base64: doc.base64,
          };
        })
      );
      const res = await apiImportSpvFiles(authToken, tenantId, prepared);
      if (res.ok && res.overview) {
        onOverviewUpdated(res.overview, res.workspace);
        const parts: string[] = [];
        if ((res.importedCount || 0) > 0) parts.push(`${res.importedCount} facturi noi importate`);
        if ((res.updatedEmittedCount || 0) > 0) parts.push(`${res.updatedEmittedCount} facturi emise confirmate SPV`);
        if ((res.duplicateCount || 0) > 0) parts.push(`${res.duplicateCount} duplicate ignorate`);
        const msg = parts.length > 0 ? parts.join(' · ') : 'Nicio factură nouă identificată în fișierele încărcate.';
        setDiagnostic({ ok: true, text: msg });
        onNotify(msg);
      } else {
        const err = res.error || 'Nu s-au putut procesa fișierele SPV.';
        setDiagnostic({ ok: false, text: err });
        onNotify(err);
      }
    } catch {
      setDiagnostic({ ok: false, text: 'Eroare la citirea sau încărcarea fișierelor XML / ZIP.' });
    } finally {
      setIsImportingFiles(false);
      if (modalFileRef.current) modalFileRef.current.value = '';
    }
  }

  async function handleSaveConfig(silentSuccess = false): Promise<boolean> {
    setIsSavingConfig(true);
    setDiagnostic(null);
    try {
      const res = await apiSaveSpvConfig(authToken, tenantId, {
        anafCompanyCif: cif.trim(),
        spvClientId: clientId.trim() || undefined,
        spvClientSecret: clientSecret.trim() || undefined,
        spvRedirectUri: redirectUri.trim() || undefined,
        spvAccessToken: manualAccessToken.trim() || undefined,
        spvRefreshToken: manualRefreshToken.trim() || undefined,
      });
      if (res.ok && res.overview) {
        onOverviewUpdated(res.overview);
        setClientSecret('');
        setManualAccessToken('');
        setManualRefreshToken('');
        if (!silentSuccess) {
          const msg = res.spvStatus?.connected
            ? 'Configurația SPV ANAF și tokenul au fost salvate.'
            : 'Datele OAuth2 ANAF SPV au fost salvate.';
          setDiagnostic({ ok: true, text: msg });
          onNotify(msg);
        }
        return true;
      }
      const err = res.error || 'Nu s-a putut salva configurația SPV ANAF.';
      setDiagnostic({ ok: false, text: err });
      return false;
    } finally {
      setIsSavingConfig(false);
    }
  }

  async function handleOAuthConnect() {
    setIsAuthorizing(true);
    setDiagnostic(null);
    try {
      if (clientId.trim() || clientSecret.trim() || manualAccessToken.trim() || cif.trim() !== (spvStatus?.cif || '')) {
        const savedOk = await handleSaveConfig(true);
        if (!savedOk) return;
      }
      const res = await apiGetSpvOAuthUrl(authToken, tenantId);
      if (!res.ok || !res.authUrl) {
        setDiagnostic({ ok: false, text: res.error || 'Configurează Client ID și Client Secret înainte de autorizare.' });
        return;
      }
      setPendingAuthUrl(res.authUrl);
      const popup = window.open(res.authUrl, '_blank', 'noopener,noreferrer');
      setDiagnostic({
        ok: true,
        text: popup
          ? 'Fereastra de autorizare ANAF OAuth2 s-a deschis. După semnarea cu tokenul USB, apasă „Testează” sau „Sincronizează SPV Acum”.'
          : 'Browserul a blocat fereastra automată — folosește linkul „Deschide Autorizare ANAF” de mai jos.',
      });
    } finally {
      setIsAuthorizing(false);
    }
  }

  async function handleTest() {
    setIsTesting(true);
    setDiagnostic(null);
    try {
      const res = await apiTestSpvConnection(authToken, tenantId);
      if (res.ok && res.connected) {
        const msg =
          res.message ||
          `Conexiune ANAF SPV activă (${res.cif || cif}${res.latencyMs ? ` · ${res.latencyMs} ms` : ''}${res.daysRemaining != null ? ` · Token ${res.daysRemaining}z` : ''}).`;
        setDiagnostic({ ok: true, text: msg });
        onNotify(msg);
      } else {
        setDiagnostic({ ok: false, text: res.error || res.message || 'Conexiunea ANAF SPV nu este autorizată.' });
      }
    } finally {
      setIsTesting(false);
    }
  }

  async function handleSync() {
    setIsSyncing(true);
    setDiagnostic(null);
    try {
      const res = await apiSyncSpv(authToken, tenantId, zileSync);
      if (res.ok && res.overview) {
        onOverviewUpdated(res.overview, res.workspace);
        const msg = `SPV sincronizat (${zileSync} zile): ${res.imported || 0} facturi noi importate, ${res.updatedEmitted || 0} emise actualizate${res.skipped ? `, ${res.skipped} deja existente` : ''}${res.limitHit ? ` · ${res.limitHit} blocate de limita zilnică ANAF` : ''}.`;
        setDiagnostic({ ok: true, text: msg });
        onNotify(msg);
      } else {
        const err = res.error || 'Sincronizarea cu ANAF SPV nu a reușit.';
        setDiagnostic({ ok: false, text: err });
        onNotify(err);
      }
    } finally {
      setIsSyncing(false);
    }
  }

  async function handleDisconnect() {
    setIsSavingConfig(true);
    setDiagnostic(null);
    try {
      const res = await apiSaveSpvConfig(authToken, tenantId, { action: 'disconnect' });
      if (res.ok && res.overview) {
        onOverviewUpdated(res.overview);
        setDiagnostic({ ok: true, text: 'Tokenurile OAuth ANAF SPV au fost deconectate.' });
        onNotify('Conexiunea SPV ANAF a fost deconectată.');
      }
    } finally {
      setIsSavingConfig(false);
    }
  }

  function handleCopyCallback() {
    navigator.clipboard.writeText(effectiveCallback).then(() => {
      setCopiedCallback(true);
      onNotify('Callback URI copiat în clipboard.');
      setTimeout(() => setCopiedCallback(false), 1800);
    });
  }

  return createPortal(
    <div
      onClick={onClose}
      className="modal-backdrop-lock fixed inset-0 z-50 bg-black/70 backdrop-blur-md flex items-center justify-center p-3 sm:p-4"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Sincronizare și Import SPV ANAF"
        onClick={(e) => e.stopPropagation()}
        className="apple-surface max-w-2xl w-full p-5 sm:p-6 space-y-4 shadow-2xl max-h-[90vh] overflow-y-auto"
      >
        <div className="flex items-start justify-between gap-3">
          <div className="space-y-1">
            <div className="flex items-center gap-2.5 flex-wrap">
              <h2 className="text-lg font-bold text-white leading-tight">
                Aducere Facturi din SPV ANAF
              </h2>
              <SpvStatusPill spvStatus={spvStatus} />
            </div>
            <p className="text-xs text-white/60">
              Încarcă direct arhive ZIP / XML din spv.anaf.ro sau conectează API-ul OAuth2 ANAF pentru sincronizare automată.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Închide fereastra SPV"
            className="w-8 h-8 rounded-full bg-white/[0.06] hover:bg-white/[0.12] flex items-center justify-center text-white/70 shrink-0 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* SECTION 1: Quick Multi-File ZIP / XML SPV Import */}
        <div
          onDragOver={(e) => {
            e.preventDefault();
            if (canManageMoney) setIsDraggingFiles(true);
          }}
          onDragLeave={() => setIsDraggingFiles(false)}
          onDrop={(e) => {
            e.preventDefault();
            setIsDraggingFiles(false);
            if (canManageMoney && e.dataTransfer.files?.length) {
              void handleBulkSpvFiles(e.dataTransfer.files);
            }
          }}
          className={`rounded-2xl border border-dashed p-4 transition-colors ${
            isDraggingFiles
              ? 'border-[#0A84FF] bg-[#0A84FF]/10'
              : 'border-white/15 bg-white/[0.025]'
          }`}
        >
          <input
            ref={modalFileRef}
            type="file"
            multiple
            accept=".xml,.zip"
            className="hidden"
            onChange={(e) => e.target.files && void handleBulkSpvFiles(e.target.files)}
          />
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-start gap-3">
              <div className="w-9 h-9 rounded-xl bg-[#0A84FF]/15 text-[#64D2FF] flex items-center justify-center shrink-0 mt-0.5">
                <FileArchive className="w-4 h-4" />
              </div>
              <div className="space-y-0.5">
                <div className="text-xs font-semibold text-white">
                  1. Import Rapid XML / Arhivă ZIP din portalul spv.anaf.ro
                </div>
                <p className="text-[11px] text-white/60 leading-relaxed">
                  Trage aici sau selectează unul sau mai multe fișiere <span className="font-semibold text-white/80">.zip</span> / <span className="font-semibold text-white/80">.xml</span> descărcate din SPV (dezarhivare automată, fără semnături).
                </p>
              </div>
            </div>
            <button
              type="button"
              disabled={!canManageMoney || isImportingFiles}
              onClick={() => modalFileRef.current?.click()}
              className="apple-btn-prominent h-9 px-4 rounded-full text-xs font-semibold inline-flex items-center justify-center gap-1.5 shrink-0 cursor-pointer disabled:opacity-50"
            >
              {isImportingFiles ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Upload className="w-3.5 h-3.5" />}
              <span>{isImportingFiles ? 'Se importă...' : 'Alege XML / ZIP'}</span>
            </button>
          </div>
        </div>

        {/* SECTION 2: ANAF OAuth2 Connection & Sync */}
        <div className="rounded-2xl border border-white/10 bg-white/[0.02] p-4 space-y-3">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <div className="flex items-center gap-2">
              <KeyRound className="w-4 h-4 text-[#64D2FF]" />
              <span className="text-xs font-semibold text-white">
                2. Conexiune Automată ANAF SPV (OAuth2 e-Factura)
              </span>
            </div>
            {spvStatus?.lastSyncAt && (
              <span className="text-[11px] text-white/50">
                Ultimul sync: {new Date(spvStatus.lastSyncAt).toLocaleString('ro-RO')}
              </span>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <div>
              <label className="block text-[11px] font-medium text-white/60 mb-1">CIF Firmă SPV</label>
              <input
                type="text"
                value={cif}
                onChange={(e) => setCif(e.target.value)}
                placeholder="RO31894510"
                className="w-full h-9 rounded-xl bg-white/[0.05] border border-white/15 px-3 text-[16px] md:text-[13px] text-white outline-none focus:border-[#0A84FF]"
              />
            </div>
            <div>
              <label className="block text-[11px] font-medium text-white/60 mb-1">Interval Sincronizare</label>
              <select
                value={zileSync}
                onChange={(e) => setZileSync(Number(e.target.value))}
                className="w-full h-9 rounded-xl bg-white/[0.05] border border-white/15 px-3 text-[16px] md:text-[13px] text-white outline-none focus:border-[#0A84FF]"
              >
                <option value={7}>Ultimele 7 zile</option>
                <option value={15}>Ultimele 15 zile</option>
                <option value={30}>Ultimele 30 zile</option>
                <option value={60}>Ultimele 60 zile (max ANAF)</option>
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-medium text-white/60 mb-1">ANAF OAuth2 Client ID</label>
              <input
                type="text"
                value={clientId}
                onChange={(e) => setClientId(e.target.value)}
                placeholder={spvStatus?.maskedClientId || 'Client ID din portalul ANAF'}
                className="w-full h-9 rounded-xl bg-white/[0.05] border border-white/15 px-3 text-[16px] md:text-[13px] text-white outline-none focus:border-[#0A84FF]"
              />
            </div>
            <div>
              <label className="block text-[11px] font-medium text-white/60 mb-1">ANAF OAuth2 Client Secret</label>
              <input
                type="password"
                value={clientSecret}
                onChange={(e) => setClientSecret(e.target.value)}
                placeholder={spvStatus?.hasClientSecret ? 'Configurat (completează doar la schimbare)' : 'Client Secret ANAF'}
                className="w-full h-9 rounded-xl bg-white/[0.05] border border-white/15 px-3 text-[16px] md:text-[13px] text-white outline-none focus:border-[#0A84FF]"
              />
            </div>
          </div>

          <div>
            <label className="block text-[11px] font-medium text-white/60 mb-1">
              Callback URL pentru aplicația înregistrată în portalul ANAF
            </label>
            <div className="flex items-center gap-2">
              <input
                type="text"
                value={effectiveCallback}
                onChange={(e) => setRedirectUri(e.target.value)}
                className="flex-1 min-w-0 h-9 rounded-xl bg-white/[0.05] border border-white/15 px-3 text-[16px] md:text-[12px] text-white/85 outline-none focus:border-[#0A84FF]"
              />
              <button
                type="button"
                onClick={handleCopyCallback}
                className="apple-btn-glass h-9 px-3 rounded-xl text-xs font-medium inline-flex items-center gap-1.5 shrink-0 cursor-pointer"
              >
                {copiedCallback ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copiedCallback ? 'Copiat' : 'Copiază'}</span>
              </button>
            </div>
          </div>

          <div>
            <button
              type="button"
              onClick={() => setShowAdvancedToken((v) => !v)}
              className="text-[11px] font-semibold text-white/60 hover:text-white inline-flex items-center gap-1 cursor-pointer"
            >
              {showAdvancedToken ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
              <span>Opțional: Introducere manuală Access / Refresh Token JWT</span>
            </button>
            {showAdvancedToken && (
              <div className="mt-2 grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-[11px] font-medium text-white/60 mb-1">Access Token (JWT)</label>
                  <input
                    type="password"
                    value={manualAccessToken}
                    onChange={(e) => setManualAccessToken(e.target.value)}
                    placeholder={spvStatus?.maskedAccessToken ? `Activ (${spvStatus.maskedAccessToken})` : 'Lipește Access Token ANAF'}
                    className="w-full h-9 rounded-xl bg-white/[0.05] border border-white/15 px-3 text-[16px] md:text-[13px] text-white outline-none focus:border-[#0A84FF]"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-white/60 mb-1">Refresh Token (opțional)</label>
                  <input
                    type="password"
                    value={manualRefreshToken}
                    onChange={(e) => setManualRefreshToken(e.target.value)}
                    placeholder="Lipește Refresh Token ANAF"
                    className="w-full h-9 rounded-xl bg-white/[0.05] border border-white/15 px-3 text-[16px] md:text-[13px] text-white outline-none focus:border-[#0A84FF]"
                  />
                </div>
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-white/10">
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                disabled={!canManageMoney || isSavingConfig}
                onClick={() => void handleSaveConfig(false)}
                className="apple-btn-glass h-9 px-3 rounded-full text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                {isSavingConfig ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : null}
                <span>Salvează Config</span>
              </button>
              <button
                type="button"
                disabled={!canManageMoney || isAuthorizing}
                onClick={() => void handleOAuthConnect()}
                className="apple-btn-glass h-9 px-3 rounded-full text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                {isAuthorizing ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Link2 className="w-3.5 h-3.5 text-[#64D2FF]" />}
                <span>Autorizează ANAF</span>
              </button>
              <button
                type="button"
                disabled={!canManageMoney || isTesting}
                onClick={() => void handleTest()}
                className="apple-btn-glass h-9 px-3 rounded-full text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                {isTesting ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Wifi className="w-3.5 h-3.5 text-emerald-400" />}
                <span>Testează</span>
              </button>
              {spvStatus?.connected && (
                <button
                  type="button"
                  disabled={!canManageMoney || isSavingConfig}
                  onClick={() => void handleDisconnect()}
                  className="apple-btn-destructive-soft h-9 px-3 rounded-full text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span>Deconectează</span>
                </button>
              )}
            </div>

            <button
              type="button"
              disabled={!canManageMoney || isSyncing}
              onClick={() => void handleSync()}
              className="apple-btn-prominent h-9 px-3.5 rounded-full text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              {isSyncing ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <RefreshCw className="w-3.5 h-3.5" />}
              <span>{isSyncing ? 'Se sincronizează...' : 'Sincronizează SPV'}</span>
            </button>
          </div>

          {pendingAuthUrl && (
            <div className="pt-1">
              <a
                href={pendingAuthUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#64D2FF] hover:underline"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                <span>Deschide pagina oficială de autentificare ANAF (logincert.anaf.ro)</span>
              </a>
            </div>
          )}
        </div>

        {diagnostic && (
          <div
            className={`rounded-xl px-3.5 py-2.5 text-xs flex items-center gap-2 border ${
              diagnostic.ok
                ? 'bg-emerald-500/12 border-emerald-500/30 text-emerald-300'
                : 'bg-rose-500/12 border-rose-500/30 text-rose-300'
            }`}
          >
            {diagnostic.ok ? (
              <CheckCircle2 className="w-4 h-4 shrink-0" />
            ) : (
              <AlertTriangle className="w-4 h-4 shrink-0" />
            )}
            <span>{diagnostic.text}</span>
          </div>
        )}
      </div>
    </div>,
    document.body
  );
};

interface FinanceSpvRadarAndClosingViewProps {
  mode: SpvRadarClosingMode;
  authToken: string;
  tenantId: string;
  overview: FinanceOverviewPayload;
  canManageMoney: boolean;
  onOverviewUpdated: (ov: FinanceOverviewPayload, ws?: TmsWorkspacePayload) => void;
  onEmitFromRecurring?: (tpl: RecurringTemplateRecord) => void;
  onNotify: (msg: string) => void;
}

function formatDateRo(raw?: string | null): string {
  if (!raw) return '—';
  const m = String(raw).trim().match(/^(\d{4})-(\d{2})-(\d{2})/);
  return m ? `${m[3]}.${m[2]}.${m[1]}` : raw;
}

export const FinanceSpvRadarAndClosingView: React.FC<FinanceSpvRadarAndClosingViewProps> = ({
  mode,
  authToken,
  tenantId,
  overview,
  canManageMoney,
  onOverviewUpdated,
  onEmitFromRecurring,
  onNotify,
}) => {
  const spvFileRef = useRef<HTMLInputElement | null>(null);
  const [busyAction, setBusyAction] = useState<string>('');
  const [showSpvModal, setShowSpvModal] = useState(false);
  const [errorBanner, setErrorBanner] = useState<string>('');
  const [selectedClosingMonth, setSelectedClosingMonth] = useState<string>(
    overview.monthEndClosing?.monthKey || overview.today?.slice(0, 7) || new Date().toISOString().slice(0, 7)
  );

  // Cashflow horizon UI toggle (30 / 60 days slice)
  const [horizonDays, setHorizonDays] = useState<30 | 60>(30);

  // Accountant portal creation modal
  const [showAcctModal, setShowAcctModal] = useState(false);
  const [acctLabel, setAcctLabel] = useState('Cabinet Contabilitate');
  const [acctEmail, setAcctEmail] = useState('');

  // Recurring template modal
  const [showRecModal, setShowRecModal] = useState(false);
  const [editingRec, setEditingRec] = useState<RecurringTemplateRecord | null>(null);
  const [recClientName, setRecClientName] = useState('');
  const [recClientVat, setRecClientVat] = useState('');
  const [recClientEmail, setRecClientEmail] = useState('');
  const [recDesc, setRecDesc] = useState('Servicii transport frigorific / grupaj UE');
  const [recAmount, setRecAmount] = useState('');
  const [recCurrency, setRecCurrency] = useState<'EUR' | 'RON'>('EUR');
  const [recVatRate, setRecVatRate] = useState('0');
  const [recFreq, setRecFreq] = useState<'monthly' | 'quarterly'>('monthly');
  const [recNextDate, setRecNextDate] = useState(new Date().toISOString().slice(0, 10));
  const [pendingDeleteTarget, setPendingDeleteTarget] = useState<
    | { kind: 'accountant'; id: string; label: string }
    | { kind: 'recurring'; id: string; label: string }
    | null
  >(null);

  const radar = overview.vatAndCashFlowRadar;
  const closing = overview.monthEndClosing;
  const spvMessages = overview.spvMessages || [];
  const emittedInvoices = overview.enrichedInvoices || [];
  const expiringInvoices = overview.alerts?.spvExpiringInvoices || [];
  const accountantLinks = overview.accountantPortalLinks || [];
  const recurringTemplates = overview.recurringTemplates || [];

  const slicedTimeline = useMemo(() => {
    const list = radar?.timeline || [];
    if (horizonDays === 30) return list.slice(0, 31);
    return list;
  }, [radar?.timeline, horizonDays]);

  const spvPendingEmitted = useMemo(() => {
    return emittedInvoices.filter((inv) => {
      if (inv.docType === 'proforma') return false;
      return !inv.spvStatus || inv.spvStatus === 'netrimis';
    });
  }, [emittedInvoices]);

  async function handleSendSpv(invoiceNo: string) {
    setBusyAction(`spv-${invoiceNo}`);
    setErrorBanner('');
    try {
      const res = await apiSendFinanceInvoiceToSpv(authToken, tenantId, invoiceNo);
      if (res.ok && res.overview) {
        onOverviewUpdated(res.overview, res.workspace);
        onNotify(`Factura ${invoiceNo} transmisă către SPV ANAF (Index ${res.spvIndex || 'înregistrat'}).`);
      } else {
        setErrorBanner(res.error || 'Eroare transmitere SPV ANAF.');
      }
    } finally {
      setBusyAction('');
    }
  }

  async function handleImportSpvFiles(fileList: FileList | File[]) {
    const arr = Array.from(fileList).filter((f) => /\.(xml|zip)$/i.test(f.name));
    if (arr.length === 0) {
      setErrorBanner('Selectează fișiere .xml sau arhive .zip descărcate din SPV ANAF.');
      return;
    }
    setBusyAction('import-spv-xml');
    setErrorBanner('');
    try {
      const prepared = await Promise.all(
        arr.map(async (f) => {
          const doc = await readFinanceDocumentForImport(f);
          return {
            fileName: doc.fileName,
            rawContent: doc.rawContent,
            extractedText: doc.extractedText,
            base64: doc.base64,
          };
        })
      );
      const res = await apiImportSpvFiles(authToken, tenantId, prepared);
      if (res.ok && res.overview) {
        onOverviewUpdated(res.overview, res.workspace);
        const parts: string[] = [];
        if ((res.importedCount || 0) > 0) parts.push(`${res.importedCount} facturi importate în Facturi Externe`);
        if ((res.updatedEmittedCount || 0) > 0) parts.push(`${res.updatedEmittedCount} emise confirmate SPV`);
        if ((res.duplicateCount || 0) > 0) parts.push(`${res.duplicateCount} duplicate ignorate`);
        onNotify(parts.join(' · ') || 'Fișierele SPV au fost procesate.');
      } else {
        setErrorBanner(res.error || 'Nu s-a putut procesa arhiva / XML-ul din SPV.');
      }
    } finally {
      setBusyAction('');
      if (spvFileRef.current) spvFileRef.current.value = '';
    }
  }

  async function handleTestSpv() {
    setBusyAction('test-spv');
    setErrorBanner('');
    try {
      const res = await apiTestSpvConnection(authToken, tenantId);
      if (res.ok && res.connected) {
        onNotify(
          res.message ||
            `Conexiune ANAF SPV activă (${res.cif || ''}${res.latencyMs ? ` · ${res.latencyMs} ms` : ''}).`
        );
      } else {
        setErrorBanner(res.error || res.message || 'Conexiunea ANAF SPV nu este autorizată.');
        setShowSpvModal(true);
      }
    } finally {
      setBusyAction('');
    }
  }

  async function handleSyncSpv() {
    setBusyAction('sync-spv');
    setErrorBanner('');
    try {
      const res = await apiSyncSpv(authToken, tenantId, 60);
      if (res.ok && res.overview) {
        onOverviewUpdated(res.overview, res.workspace);
        onNotify(
          `SPV sincronizat: ${res.imported || 0} facturi noi, ${res.updatedEmitted || 0} emise actualizate${res.limitHit ? ' (limită zilnică ANAF atinsă)' : ''}.`
        );
      } else {
        if (res.needsAuth) setShowSpvModal(true);
        setErrorBanner(res.error || 'Conectează ANAF OAuth2 sau încarcă XML / ZIP din SPV.');
      }
    } finally {
      setBusyAction('');
    }
  }

  async function handleExportSagaXml() {
    setBusyAction('saga-export');
    setErrorBanner('');
    try {
      const res = await apiExportSagaXml(authToken, tenantId, selectedClosingMonth);
      if (res.ok && res.xml) {
        triggerXmlDownload(res.xml, res.fileName || `SAGA_${selectedClosingMonth}.xml`);
        onNotify(`Export XML SAGA descărcat (${selectedClosingMonth}).`);
      } else {
        setErrorBanner(res.error || 'Eroare generare fișier XML SAGA.');
      }
    } finally {
      setBusyAction('');
    }
  }

  async function handleCreateAccountantPortal() {
    setBusyAction('create-acct');
    setErrorBanner('');
    try {
      const res = await apiManageAccountantPortal(authToken, tenantId, {
        action: 'create',
        label: acctLabel.trim() || 'Cabinet Contabilitate',
        email: acctEmail.trim(),
      });
      if (res.ok && res.overview) {
        onOverviewUpdated(res.overview);
        onNotify('Link Portal Contabil generat cu succes.');
        setShowAcctModal(false);
        setAcctEmail('');
      } else {
        setErrorBanner(res.error || 'Eroare generare link contabil.');
      }
    } finally {
      setBusyAction('');
    }
  }

  async function handleSaveRecurring() {
    const amt = Number(recAmount.replace(',', '.'));
    if (!recClientName.trim() || !Number.isFinite(amt) || amt <= 0) {
      setErrorBanner('Completați clientul și valoarea facturii recurente (> 0).');
      return;
    }
    setBusyAction('save-rec');
    setErrorBanner('');
    try {
      const res = await apiUpsertRecurringTemplate(authToken, tenantId, {
        id: editingRec?.id,
        clientName: recClientName.trim(),
        clientVat: recClientVat.trim(),
        clientEmail: recClientEmail.trim(),
        description: recDesc.trim(),
        amount: amt,
        currency: recCurrency,
        vatRate: Number(recVatRate) || 0,
        frequency: recFreq,
        nextRunDate: recNextDate,
        active: editingRec ? editingRec.active : true,
      });
      if (res.ok && res.overview) {
        onOverviewUpdated(res.overview);
        onNotify('Șablonul de facturare recurentă a fost salvat.');
        setShowRecModal(false);
        setEditingRec(null);
      } else {
        setErrorBanner(res.error || 'Eroare salvare recurență.');
      }
    } finally {
      setBusyAction('');
    }
  }

  return (
    <div className="space-y-4">
      {errorBanner && (
        <div className="apple-surface rounded-2xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-xs text-rose-300 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0" />
            <span>{errorBanner}</span>
          </div>
          <button type="button" onClick={() => setErrorBanner('')} className="p-1 rounded-lg hover:bg-white/10">
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* MODE 1: HUB SPV ANAF & JURNAL E-FACTURA */}
      {mode === 'spv_hub' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between gap-3 flex-wrap px-0.5">
            <div className="flex items-center gap-2.5 flex-wrap">
              <h1 className="text-[22px] sm:text-[26px] font-bold tracking-[-0.026em] text-white leading-tight">
                SPV ANAF
              </h1>
              <SpvStatusPill spvStatus={overview.spvStatus} onClick={() => setShowSpvModal(true)} />
            </div>
            {canManageMoney && (
              <div className="flex items-center gap-2 flex-wrap">
                <input
                  ref={spvFileRef}
                  type="file"
                  multiple
                  accept=".xml,.zip"
                  className="hidden"
                  onChange={(e) => {
                    if (e.target.files?.length) void handleImportSpvFiles(e.target.files);
                  }}
                />
                <button
                  type="button"
                  disabled={busyAction === 'test-spv'}
                  onClick={() => void handleTestSpv()}
                  className="apple-btn-glass h-9 px-3.5 rounded-full text-xs font-medium inline-flex items-center gap-1.5 shrink-0 cursor-pointer"
                >
                  {busyAction === 'test-spv' ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Wifi className="w-3.5 h-3.5 text-emerald-400" />
                  )}
                  <span>Testează</span>
                </button>
                <button
                  type="button"
                  onClick={() => setShowSpvModal(true)}
                  className="apple-btn-glass h-9 px-3.5 rounded-full text-xs font-medium inline-flex items-center gap-1.5 shrink-0 cursor-pointer"
                >
                  <KeyRound className="w-3.5 h-3.5 text-[#64D2FF]" />
                  <span>Conectare ANAF</span>
                </button>
                <button
                  type="button"
                  disabled={busyAction === 'import-spv-xml'}
                  onClick={() => spvFileRef.current?.click()}
                  className="apple-btn-glass h-9 px-3.5 rounded-full text-xs font-medium inline-flex items-center gap-1.5 shrink-0 cursor-pointer"
                >
                  {busyAction === 'import-spv-xml' ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Upload className="w-3.5 h-3.5" />
                  )}
                  <span>Încarcă XML / ZIP</span>
                </button>
                <button
                  type="button"
                  disabled={busyAction === 'sync-spv'}
                  onClick={() => void handleSyncSpv()}
                  className="apple-btn-prominent h-9 px-4 rounded-full text-xs font-semibold inline-flex items-center gap-1.5 shrink-0 cursor-pointer"
                >
                  {busyAction === 'sync-spv' ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <RefreshCw className="w-3.5 h-3.5" />
                  )}
                  <span>Sync SPV</span>
                </button>
              </div>
            )}
          </div>
          <SpvConnectAndImportModal
            open={showSpvModal}
            onClose={() => setShowSpvModal(false)}
            authToken={authToken}
            tenantId={tenantId}
            spvStatus={overview.spvStatus}
            canManageMoney={canManageMoney}
            onOverviewUpdated={onOverviewUpdated}
            onNotify={onNotify}
          />
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
            <div className="apple-surface px-3.5 py-2.5">
              <div className="text-[11px] font-medium text-white/55">Facturi Netrimise SPV</div>
              <div className="mt-0.5 text-xl font-bold text-amber-400 tabular-nums">{spvPendingEmitted.length}</div>
            </div>
            <div className="apple-surface px-3.5 py-2.5">
              <div className="text-[11px] font-medium text-white/55">Mesaje SPV Înregistrate</div>
              <div className="mt-0.5 text-xl font-bold text-white tabular-nums">{spvMessages.length}</div>
            </div>
          </div>

          {/* Pending queue */}
          {spvPendingEmitted.length > 0 && (
            <div className="apple-surface rounded-2xl border border-amber-500/25 overflow-hidden">
              <div className="apple-subtle-band px-4 py-2.5 border-b border-white/10 flex items-center justify-between">
                <span className="text-xs font-bold uppercase tracking-wider text-amber-300">
                  Coadă Transmitere SPV e-Factura ({spvPendingEmitted.length})
                </span>
              </div>
              <div className="divide-y divide-white/10">
                {spvPendingEmitted.map((inv) => (
                  <div key={inv.invoiceNo} className="apple-row-hover px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-xs">
                    <div>
                      <span className="font-bold text-white mr-2">{inv.invoiceNo}</span>
                      <span className="font-semibold text-white">{inv.client}</span>
                      <span className="ml-2 text-white/55">Data: {formatDateRo(inv.issueDate)}</span>
                    </div>
                    <div className="flex items-center gap-3">
                      <span className="font-bold text-white tabular-nums">
                        {Number(inv.grossTotal).toLocaleString('ro-RO', { minimumFractionDigits: 2 })} {inv.currency}
                      </span>
                      {canManageMoney && (
                        <button
                          type="button"
                          disabled={busyAction === `spv-${inv.invoiceNo}`}
                          onClick={() => handleSendSpv(inv.invoiceNo)}
                          className="apple-btn-prominent px-3 py-1.5 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5"
                        >
                          <Send className="w-3.5 h-3.5" />
                          Trimite SPV
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* SPV Log */}
          <div className="apple-surface rounded-2xl border border-white/10 overflow-hidden">
            <div className="apple-subtle-band px-4 py-2.5 border-b border-white/10 flex items-center justify-between">
              <span className="text-xs font-bold uppercase tracking-wider text-white/80">
                Jurnal Mesaje & Recipise SPV ANAF
              </span>
            </div>
            <div className="divide-y divide-white/10 text-xs">
              {spvMessages.length === 0 ? (
                <div className="p-10 text-center text-white/55">
                  Nu există mesaje SPV înregistrate încă. Transmiteți o factură emisă sau importați un XML UBL primit din SPV.
                </div>
              ) : (
                spvMessages.map((msg) => (
                  <div key={msg.id} className="apple-row-hover px-4 py-3 flex flex-wrap items-center justify-between gap-3">
                    <div className="space-y-0.5">
                      <div className="flex items-center gap-2">
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                            msg.direction === 'trimis'
                              ? 'bg-sky-500/15 text-sky-400 border border-sky-500/25'
                              : 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/25'
                          }`}
                        >
                          {msg.direction === 'trimis' ? 'Trimis SPV' : 'Primit SPV'}
                        </span>
                        <span className="font-bold text-white">{msg.invoiceNo}</span>
                        <span className="font-semibold text-white">{msg.partnerName}</span>
                      </div>
                      <div className="text-[11px] text-white/55">
                        Data: {formatDateRo(msg.date)} {msg.spvIndex ? `· Index SPV: ${msg.spvIndex}` : ''} {msg.partnerCui ? `· CUI ${msg.partnerCui}` : ''}
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="font-bold text-white tabular-nums">
                        {Number(msg.amount).toLocaleString('ro-RO', { minimumFractionDigits: 2 })} {msg.currency}
                      </div>
                      <div className="text-[11px] text-emerald-400">{msg.status}</div>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* MODE 2: WATCHDOG 5 ZILE & ÎNCHIDERE LUNĂ SAGA */}
      {mode === 'closing_watchdog' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between gap-3 flex-wrap px-0.5">
            <h1 className="text-[22px] sm:text-[26px] font-bold tracking-[-0.026em] text-white leading-tight">
              Închidere Lună &amp; Watchdog SPV
            </h1>
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <input
                type="month"
                value={selectedClosingMonth}
                onChange={(e) => setSelectedClosingMonth(e.target.value)}
                className="apple-pill-control h-9 px-3 rounded-full text-[16px] md:text-[13px] text-white"
              />
              <button
                type="button"
                disabled={busyAction === 'saga-export'}
                onClick={handleExportSagaXml}
                className="apple-btn-prominent h-9 px-4 rounded-full text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
              >
                {busyAction === 'saga-export' ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Download className="w-3.5 h-3.5" />
                )}
                <span>Export SAGA XML</span>
              </button>
            </div>
          </div>

          {/* Closing Readiness */}
          <div className="apple-surface rounded-2xl p-5 border border-white/10 space-y-4">
            <div className="flex items-center justify-between gap-4">
              <div>
                <div className="text-xs font-bold uppercase tracking-wider text-white/60">
                  Grad Pregătire Închidere ({closing?.monthKey || selectedClosingMonth})
                </div>
                <div className="text-2xl font-bold text-white mt-1 tabular-nums">
                  {closing?.readinessPct ?? 100}% ({closing?.passedCount ?? 0} / {closing?.totalChecks ?? 0} verificări trecute)
                </div>
              </div>
              <ShieldCheck
                className={`w-10 h-10 ${
                  (closing?.readinessPct ?? 100) >= 80 ? 'text-emerald-400' : 'text-amber-400'
                }`}
              />
            </div>

            <div className="h-2 rounded-full bg-white/10 overflow-hidden">
              <div
                className={`h-full rounded-full transition-all ${
                  (closing?.readinessPct ?? 100) >= 80 ? 'bg-emerald-500' : 'bg-amber-500'
                }`}
                style={{ width: `${closing?.readinessPct ?? 100}%` }}
              />
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-1">
              {(closing?.checks || []).map((chk) => (
                <div
                  key={chk.id}
                  className={`rounded-2xl p-3.5 border flex items-start gap-3 ${
                    chk.passed
                      ? 'border-emerald-500/25 bg-emerald-500/[0.06]'
                      : 'border-amber-500/30 bg-amber-500/[0.08]'
                  }`}
                >
                  {chk.passed ? (
                    <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                  ) : (
                    <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                  )}
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-white">{chk.title}</div>
                    <div className="text-[11px] text-white/65 mt-0.5">{chk.detail}</div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* 5-day OUG 120 Watchdog */}
          <div className="apple-surface rounded-2xl border border-white/10 overflow-hidden">
            <div className="apple-subtle-band px-4 py-3 border-b border-white/10 flex items-center justify-between">
              <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-white/80">
                <CalendarClock className="w-4 h-4 text-sky-400" />
                Watchdog Termen Legal 5 Zile SPV (OUG 120/2021)
              </div>
              <span className="text-[11px] text-white/60">
                {expiringInvoices.length} alerte active
              </span>
            </div>
            <div className="divide-y divide-white/10 text-xs">
              {expiringInvoices.length === 0 ? (
                <div className="p-8 text-center text-emerald-400 flex flex-col items-center gap-1.5">
                  <CheckCircle2 className="w-7 h-7" />
                  <span className="font-semibold">Conformitate SPV 100% — Nicio factură aproape de termenul limită de 5 zile.</span>
                </div>
              ) : (
                expiringInvoices.map((inv) => (
                  <div key={inv.invoiceNo} className="apple-row-hover px-4 py-3 flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <span className="font-bold text-white mr-2">{inv.invoiceNo}</span>
                      <span className="font-semibold text-white">{inv.client}</span>
                      <span className="ml-2 text-amber-300">
                        Emisă: {formatDateRo(inv.issueDate)} · Termen SPV: {formatDateRo(inv.spvDueDate)} ({inv.spvDeadlineDelta <= 0 ? `mai sunt ${Math.abs(inv.spvDeadlineDelta)} zile` : `depășit cu ${inv.spvDeadlineDelta} zile`})
                      </span>
                    </div>
                    {canManageMoney && (
                      <button
                        type="button"
                        disabled={busyAction === `spv-${inv.invoiceNo}`}
                        onClick={() => handleSendSpv(inv.invoiceNo)}
                        className="apple-btn-prominent px-3 py-1.5 rounded-xl text-xs font-semibold inline-flex items-center gap-1"
                      >
                        <Send className="w-3.5 h-3.5" />
                        Trimite Urgent SPV
                      </button>
                    )}
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* MODE 3: RADAR TVA & CASH-FLOW */}
      {mode === 'radar' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between gap-3 flex-wrap px-0.5">
            <h1 className="text-[22px] sm:text-[26px] font-bold tracking-[-0.026em] text-white leading-tight">
              Radar TVA &amp; Cash-Flow
            </h1>
          </div>
          {/* VAT Radar D300 Strip */}
          <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
            <div className="apple-surface rounded-2xl p-4 border border-white/10">
              <div className="text-[11px] uppercase tracking-wider text-white/55">
                TVA Colectat ({radar?.vatMonth || 'Lună curentă'})
              </div>
              <div className="mt-1.5 text-xl font-bold text-white tabular-nums">
                {Number(radar?.vatRadar?.collectedVatRon || 0).toLocaleString('ro-RO', { minimumFractionDigits: 2 })} RON
              </div>
              <div className="mt-1 text-[11px] text-white/55">
                Bază impozabilă: {Number(radar?.vatRadar?.collectedBaseNetRon || 0).toLocaleString('ro-RO', { minimumFractionDigits: 0 })} RON
              </div>
            </div>

            <div className="apple-surface rounded-2xl p-4 border border-white/10">
              <div className="text-[11px] uppercase tracking-wider text-white/55">TVA Deductibil (SPV & Bonuri)</div>
              <div className="mt-1.5 text-xl font-bold text-sky-400 tabular-nums">
                {Number(radar?.vatRadar?.totalDeductibleVatRon || 0).toLocaleString('ro-RO', { minimumFractionDigits: 2 })} RON
              </div>
              <div className="mt-1 text-[11px] text-white/55">
                Facturi: {Number(radar?.vatRadar?.deductibleVatSpvRon || 0).toLocaleString('ro-RO', { maximumFractionDigits: 0 })} · Bonuri: {Number(radar?.vatRadar?.deductibleVatReceiptsRon || 0).toLocaleString('ro-RO', { maximumFractionDigits: 0 })}
              </div>
            </div>

            <div className="apple-surface rounded-2xl p-4 border border-white/10">
              <div className="text-[11px] uppercase tracking-wider text-white/55">
                {radar?.vatRadar?.direction === 'recoverable' ? 'TVA de Recuperat' : 'Estimare TVA D300 de Plată'}
              </div>
              <div
                className={`mt-1.5 text-xl font-bold tabular-nums ${
                  radar?.vatRadar?.direction === 'recoverable' ? 'text-emerald-400' : 'text-amber-400'
                }`}
              >
                {Number(Math.abs(radar?.vatRadar?.netVatPayableRon || 0)).toLocaleString('ro-RO', { minimumFractionDigits: 2 })} RON
              </div>
              <div className="mt-1 text-[11px] text-white/55">
                Scadență declarație D300: {formatDateRo(radar?.vatDueDate)}
              </div>
            </div>

            <div className="apple-surface rounded-2xl p-4 border border-white/10">
              <div className="text-[11px] uppercase tracking-wider text-white/55">Lichiditate Disponibilă Azi</div>
              <div className="mt-1.5 text-xl font-bold text-emerald-400 tabular-nums">
                {Number(radar?.availableBalances?.startingAvailableRon || 0).toLocaleString('ro-RO', { minimumFractionDigits: 2 })} RON
              </div>
              <div className="mt-1 text-[11px] text-white/55">
                Bancă: {Number(radar?.availableBalances?.totalBankRon || 0).toLocaleString('ro-RO', { maximumFractionDigits: 0 })} · Casă: {Number(radar?.availableBalances?.totalCashRon || 0).toLocaleString('ro-RO', { maximumFractionDigits: 0 })}
              </div>
            </div>
          </div>

          {/* Cash-Flow AreaChart */}
          <div className="apple-surface rounded-2xl p-5 border border-white/10 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <div className="flex items-center gap-2 text-sm font-bold text-white">
                  <TrendingUp className="w-4 h-4 text-sky-400" />
                  Proiecție Cash-Flow Zilnică (Bancă + Casă + Creanțe − Scadențe)
                </div>
                <div className="text-xs text-white/60 mt-0.5">
                  Încasări așteptate: <strong className="text-emerald-400">+{Number(radar?.availableBalances?.expectedInflowsRon || 0).toLocaleString('ro-RO', { maximumFractionDigits: 0 })} RON</strong> ·
                  Plăți așteptate: <strong className="text-rose-400">-{Number(radar?.availableBalances?.expectedOutflowsRon || 0).toLocaleString('ro-RO', { maximumFractionDigits: 0 })} RON</strong> ·
                  Sold estimat final: <strong className="text-white">{Number(radar?.availableBalances?.projectedEndRon || 0).toLocaleString('ro-RO', { maximumFractionDigits: 0 })} RON</strong>
                </div>
              </div>

              <div className="apple-segmented inline-flex p-0.5 rounded-xl">
                {([30, 60] as const).map((h) => (
                  <button
                    key={h}
                    type="button"
                    onClick={() => setHorizonDays(h)}
                    className={`apple-segmented-item px-3 py-1 rounded-lg text-xs font-semibold ${
                      horizonDays === h ? 'is-active' : ''
                    }`}
                  >
                    {h} Zile
                  </button>
                ))}
              </div>
            </div>

            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={slicedTimeline} margin={{ top: 10, right: 16, left: 0, bottom: 0 }}>
                  <defs>
                    <linearGradient id="cashflowGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#0ea5e9" stopOpacity={0.35} />
                      <stop offset="95%" stopColor="#0ea5e9" stopOpacity={0.02} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(148,163,184,0.18)" />
                  <XAxis dataKey="shortDate" tick={{ fontSize: 11, fill: '#94a3b8' }} />
                  <YAxis tick={{ fontSize: 11, fill: '#94a3b8' }} tickFormatter={(v) => `${Math.round(Number(v) / 1000)}k`} />
                  <Tooltip
                    formatter={(val) => [`${Number(val ?? 0).toLocaleString('ro-RO', { minimumFractionDigits: 2 })} RON`, 'Sold estimat']}
                    contentStyle={{
                      backgroundColor: 'rgba(28, 28, 30, 0.94)',
                      border: '1px solid rgba(255,255,255,0.14)',
                      borderRadius: '12px',
                      color: '#fff',
                      fontSize: '12px',
                    }}
                  />
                  <ReferenceLine y={0} stroke="#ef4444" strokeDasharray="4 4" />
                  <Area
                    type="monotone"
                    dataKey="projectedBalanceRon"
                    stroke="#0ea5e9"
                    strokeWidth={2.5}
                    fillOpacity={1}
                    fill="url(#cashflowGrad)"
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Upcoming Events Table */}
          <div className="apple-surface rounded-2xl border border-white/10 overflow-hidden">
            <div className="apple-subtle-band px-4 py-2.5 border-b border-white/10 text-xs font-bold uppercase tracking-wider text-white/80">
              Evenimente Financiare Programate ({radar?.upcomingEvents?.length || 0})
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-white/10 text-[11px] uppercase text-white/55">
                    <th className="py-2.5 px-3">Scadență</th>
                    <th className="py-2.5 px-3">Eveniment / Partener</th>
                    <th className="py-2.5 px-3 text-right">Impact Net (RON)</th>
                    <th className="py-2.5 px-3 text-right">Sold Proiectat După</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/10">
                  {(radar?.upcomingEvents || []).length === 0 ? (
                    <tr>
                      <td colSpan={4} className="py-8 text-center text-white/55">
                        Nu există scadențe viitoare neachitate în următoarele {horizonDays} zile.
                      </td>
                    </tr>
                  ) : (
                    (radar?.upcomingEvents || []).map((ev) => (
                      <tr key={ev.id} className="apple-row-hover">
                        <td className="py-2.5 px-3 whitespace-nowrap">
                          <span className={ev.isOverdue ? 'text-rose-400 font-bold' : 'text-white/80'}>
                            {formatDateRo(ev.date)}
                          </span>
                          {ev.isOverdue && (
                            <span className="ml-1.5 px-1.5 py-0.5 rounded bg-rose-500/20 text-rose-300 text-[10px]">
                              Restant
                            </span>
                          )}
                        </td>
                        <td className="py-2.5 px-3">
                          <div className="font-semibold text-white">{ev.title}</div>
                          <div className="text-[11px] text-white/55">{ev.partnerName}</div>
                        </td>
                        <td
                          className={`py-2.5 px-3 whitespace-nowrap text-right font-bold tabular-nums ${
                            ev.signedImpactRon >= 0 ? 'text-emerald-400' : 'text-rose-400'
                          }`}
                        >
                          {ev.signedImpactRon >= 0 ? '+' : ''}
                          {Number(ev.signedImpactRon).toLocaleString('ro-RO', { minimumFractionDigits: 2 })} RON
                        </td>
                        <td className="py-2.5 px-3 whitespace-nowrap text-right font-semibold text-white tabular-nums">
                          {Number(ev.projectedBalanceAfterRon).toLocaleString('ro-RO', { minimumFractionDigits: 2 })} RON
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* MODE 4: PORTAL CONTABIL & SAGA */}
      {mode === 'accountant_portal' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between gap-3 flex-wrap px-0.5">
            <h1 className="text-[22px] sm:text-[26px] font-bold tracking-[-0.026em] text-white leading-tight">
              Portal Contabil
            </h1>
            {canManageMoney && (
              <button
                type="button"
                onClick={() => setShowAcctModal(true)}
                className="apple-btn-prominent h-9 px-4 rounded-full text-xs font-semibold inline-flex items-center gap-1.5 shrink-0 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Generează Link Contabil</span>
              </button>
            )}
          </div>

          <div className="apple-surface rounded-2xl border border-white/10 overflow-hidden">
            <div className="divide-y divide-white/10">
              {accountantLinks.length === 0 ? (
                <div className="p-10 text-center text-xs text-white/55">
                  Niciun link pentru contabilitate generat încă. Apăsați „Generează Link Contabil” pentru a crea acces securizat SAGA.
                </div>
              ) : (
                accountantLinks.map((lnk) => {
                  const fullUrl = buildPublicAccountantPortalUrl(lnk.token);
                  return (
                    <div key={lnk.id} className="apple-row-hover px-4 py-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                      <div className="min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-sm font-bold text-white">{lnk.label}</span>
                          {lnk.email && <span className="text-xs text-white/60">{lnk.email}</span>}
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                              lnk.isEnabled
                                ? 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/25'
                                : 'bg-rose-500/15 text-rose-400 border border-rose-500/25'
                            }`}
                          >
                            {lnk.isEnabled ? 'Activ' : 'Dezactivat'}
                          </span>
                        </div>
                        <a
                          href={fullUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="block text-[11px] text-sky-400 hover:underline truncate max-w-2xl"
                        >
                          {fullUrl}
                        </a>
                        <div className="text-[11px] text-white/50">
                          Accesări: {lnk.accessCount} · Ultima accesare: {lnk.lastAccessedAt ? formatDateRo(lnk.lastAccessedAt) : 'Niciodată'}
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => {
                            void navigator.clipboard?.writeText(fullUrl);
                            onNotify('Link Portal Contabil copiat în clipboard.');
                          }}
                          className="apple-btn-glass px-3 py-1.5 rounded-xl text-xs font-medium inline-flex items-center gap-1"
                        >
                          <Copy className="w-3.5 h-3.5" />
                          Copiază Link
                        </button>
                        <button
                          type="button"
                          onClick={() => window.open(fullUrl, '_blank', 'noopener,noreferrer')}
                          className="apple-btn-prominent px-3 py-1.5 rounded-xl text-xs font-semibold inline-flex items-center gap-1"
                        >
                          <ExternalLink className="w-3.5 h-3.5" />
                          Deschide
                        </button>
                        {canManageMoney && (
                          <>
                            <button
                              type="button"
                              onClick={async () => {
                                const res = await apiManageAccountantPortal(authToken, tenantId, {
                                  action: 'toggle-enabled',
                                  linkId: lnk.id,
                                });
                                if (res.ok && res.overview) onOverviewUpdated(res.overview);
                              }}
                              className="apple-btn-glass p-2 rounded-xl"
                              title={lnk.isEnabled ? 'Dezactivează link' : 'Activează link'}
                            >
                              {lnk.isEnabled ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                setPendingDeleteTarget({
                                  kind: 'accountant',
                                  id: lnk.id,
                                  label: lnk.label || lnk.email || 'Link Portal Contabil',
                                })
                              }
                              title="Șterge link Portal Contabil"
                              aria-label={`Șterge link ${lnk.label || 'Portal Contabil'}`}
                              className="apple-btn-destructive-soft p-2 rounded-xl cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </>
                        )}
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      )}

      {/* MODE 5: FACTURI RECURENTE & ABONAMENTE */}
      {mode === 'recurring' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between gap-3 flex-wrap px-0.5">
            <h1 className="text-[22px] sm:text-[26px] font-bold tracking-[-0.026em] text-white leading-tight">
              Facturi Recurente
            </h1>
            {canManageMoney && (
              <button
                type="button"
                onClick={() => {
                  setEditingRec(null);
                  setRecClientName('');
                  setRecClientVat('');
                  setRecClientEmail('');
                  setRecAmount('');
                  setShowRecModal(true);
                }}
                className="apple-btn-prominent h-9 px-4 rounded-full text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Șablon Recurent Nou</span>
              </button>
            )}
          </div>

          <div className="apple-surface rounded-2xl border border-white/10 overflow-hidden">
            <div className="divide-y divide-white/10">
              {recurringTemplates.length === 0 ? (
                <div className="p-10 text-center text-xs text-white/55">
                  Nu există șabloane recurente configurate încă.
                </div>
              ) : (
                recurringTemplates.map((tpl) => (
                  <div key={tpl.id} className="apple-row-hover px-4 py-3.5 flex flex-col lg:flex-row lg:items-center justify-between gap-3 text-xs">
                    <div className="space-y-0.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-bold text-white">{tpl.clientName}</span>
                        {tpl.clientVat && <span className="text-white/55">{tpl.clientVat}</span>}
                        <span className="px-2 py-0.5 rounded-full bg-sky-500/15 text-sky-400 text-[10px] font-semibold">
                          {tpl.frequency === 'monthly' ? 'Lunar' : 'Trimestrial'}
                        </span>
                        <span className="text-[11px] text-white/55">Următoarea: {formatDateRo(tpl.nextRunDate)}</span>
                      </div>
                      <div className="text-white/65">{tpl.description}</div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                      <span className="text-sm font-bold text-white tabular-nums mr-2">
                        {Number(tpl.amount).toLocaleString('ro-RO', { minimumFractionDigits: 2 })} {tpl.currency} + TVA {tpl.vatRate}%
                      </span>
                      {canManageMoney && onEmitFromRecurring && (
                        <button
                          type="button"
                          onClick={() => onEmitFromRecurring(tpl)}
                          className="apple-btn-prominent px-3 py-1.5 rounded-xl text-xs font-semibold"
                        >
                          Emite Acum
                        </button>
                      )}
                      {canManageMoney && (
                        <button
                          type="button"
                          onClick={() =>
                            setPendingDeleteTarget({
                              kind: 'recurring',
                              id: tpl.id,
                              label: `${tpl.clientName} (${Number(tpl.amount).toLocaleString('ro-RO', { minimumFractionDigits: 2 })} ${tpl.currency})`,
                            })
                          }
                          title="Șterge șablon recurent"
                          aria-label={`Șterge șablon ${tpl.clientName}`}
                          className="apple-btn-destructive-soft p-2 rounded-xl cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* MODAL CREATE ACCOUNTANT LINK */}
      {showAcctModal &&
        createPortal(
          <div className="fixed inset-0 z-[9999] bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
            <div role="dialog" aria-modal="true" aria-label="Generează Link Portal Contabil" className="apple-glass w-full max-w-md rounded-3xl border border-white/15 p-5 space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-base font-bold text-white">Generează Acces Portal Contabil</h3>
                <button type="button" onClick={() => setShowAcctModal(false)} className="p-1.5 rounded-lg hover:bg-white/10 text-white/70">
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="space-y-3">
                <div>
                  <label className="block text-[11px] text-white/60 mb-1">Nume Cabinet / Contabil</label>
                  <input
                    type="text"
                    value={acctLabel}
                    onChange={(e) => setAcctLabel(e.target.value)}
                    className="apple-pill-control w-full px-3 py-2 rounded-xl text-[16px] md:text-[13px] text-white"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-white/60 mb-1">Email Contabil (opțional)</label>
                  <input
                    type="email"
                    value={acctEmail}
                    onChange={(e) => setAcctEmail(e.target.value)}
                    placeholder="contabilitate@exemplu.ro"
                    className="apple-pill-control w-full px-3 py-2 rounded-xl text-[16px] md:text-[13px] text-white"
                  />
                </div>
              </div>
              <div className="flex justify-end gap-2">
                <button type="button" onClick={() => setShowAcctModal(false)} className="apple-btn-glass px-4 py-2 rounded-xl text-xs">
                  Anulează
                </button>
                <button
                  type="button"
                  disabled={busyAction === 'create-acct'}
                  onClick={handleCreateAccountantPortal}
                  className="apple-btn-prominent px-4 py-2 rounded-xl text-xs font-semibold"
                >
                  Generează Link SAGA
                </button>
              </div>
            </div>
          </div>,
          document.body
        )}

      {/* MODAL CREATE RECURRING TEMPLATE */}
      {showRecModal &&
        createPortal(
          <div className="fixed inset-0 z-[9999] bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
            <div role="dialog" aria-modal="true" aria-label="Șablon Factură Recurentă" className="apple-glass w-full max-w-lg rounded-3xl border border-white/15 p-5 space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-base font-bold text-white">Șablon Factură Recurentă</h3>
                <button type="button" onClick={() => setShowRecModal(false)} className="p-1.5 rounded-lg hover:bg-white/10 text-white/70">
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] text-white/60 mb-1">Client</label>
                  <input
                    type="text"
                    value={recClientName}
                    onChange={(e) => setRecClientName(e.target.value)}
                    className="apple-pill-control w-full px-3 py-2 rounded-xl text-[16px] md:text-[13px] text-white"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-white/60 mb-1">CUI / VAT</label>
                  <input
                    type="text"
                    value={recClientVat}
                    onChange={(e) => setRecClientVat(e.target.value)}
                    className="apple-pill-control w-full px-3 py-2 rounded-xl text-[16px] md:text-[13px] text-white"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-white/60 mb-1">Valoare Netă & Monedă</label>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      inputMode="decimal"
                      value={recAmount}
                      onChange={(e) => setRecAmount(e.target.value)}
                      className="apple-pill-control flex-1 px-3 py-2 rounded-xl text-[16px] md:text-[13px] text-white"
                    />
                    <select
                      value={recCurrency}
                      onChange={(e) => setRecCurrency(e.target.value as 'EUR' | 'RON')}
                      className="apple-pill-control px-2.5 py-2 rounded-xl text-[16px] md:text-[13px] text-white"
                    >
                      <option value="EUR">EUR</option>
                      <option value="RON">RON</option>
                    </select>
                  </div>
                </div>
                <div>
                  <label className="block text-[11px] text-white/60 mb-1">Frecvență & Următoarea Dată</label>
                  <div className="flex gap-2">
                    <select
                      value={recFreq}
                      onChange={(e) => setRecFreq(e.target.value as 'monthly' | 'quarterly')}
                      className="apple-pill-control px-2.5 py-2 rounded-xl text-[16px] md:text-[13px] text-white"
                    >
                      <option value="monthly">Lunar</option>
                      <option value="quarterly">Trimestrial</option>
                    </select>
                    <input
                      type="date"
                      value={recNextDate}
                      onChange={(e) => setRecNextDate(e.target.value)}
                      className="apple-pill-control flex-1 px-2.5 py-2 rounded-xl text-[16px] md:text-[13px] text-white"
                    />
                  </div>
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-[11px] text-white/60 mb-1">Descriere Serviciu</label>
                  <input
                    type="text"
                    value={recDesc}
                    onChange={(e) => setRecDesc(e.target.value)}
                    className="apple-pill-control w-full px-3 py-2 rounded-xl text-[16px] md:text-[13px] text-white"
                  />
                </div>
              </div>
              <div className="flex justify-end gap-2">
                <button type="button" onClick={() => setShowRecModal(false)} className="apple-btn-glass px-4 py-2 rounded-xl text-xs">
                  Anulează
                </button>
                <button
                  type="button"
                  disabled={busyAction === 'save-rec'}
                  onClick={handleSaveRecurring}
                  className="apple-btn-prominent px-4 py-2 rounded-xl text-xs font-semibold"
                >
                  Salvează Șablon
                </button>
              </div>
            </div>
          </div>,
          document.body
        )}

      <BulkDeleteConfirmModal
        open={Boolean(pendingDeleteTarget)}
        title={
          pendingDeleteTarget?.kind === 'accountant'
            ? 'Ștergi linkul Portal Contabil?'
            : 'Ștergi șablonul recurent?'
        }
        subtitle="Operațiune ireversibilă"
        count={1}
        previewLabels={pendingDeleteTarget ? [pendingDeleteTarget.label] : []}
        confirmLabel="Confirmă ștergerea"
        loading={busyAction === 'delete-target'}
        onCancel={() => setPendingDeleteTarget(null)}
        onConfirm={() => {
          const target = pendingDeleteTarget;
          if (!target) return;
          void (async () => {
            setBusyAction('delete-target');
            try {
              if (target.kind === 'accountant') {
                const res = await apiManageAccountantPortal(authToken, tenantId, {
                  action: 'delete',
                  linkId: target.id,
                });
                if (res.ok && res.overview) {
                  onOverviewUpdated(res.overview);
                  onNotify('Link Portal Contabil șters.');
                }
              } else {
                const res = await apiDeleteRecurringTemplate(authToken, tenantId, target.id);
                if (res.ok && res.overview) {
                  onOverviewUpdated(res.overview);
                  onNotify('Șablon recurent șters.');
                }
              }
            } finally {
              setBusyAction('');
              setPendingDeleteTarget(null);
            }
          })();
        }}
      />
    </div>
  );
};
