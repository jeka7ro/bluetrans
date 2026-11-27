import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Building2,
  Check,
  CheckCircle2,
  ChevronDown,
  Edit3,
  Globe2,
  Palette,
  Plus,
  ShieldCheck,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import {
  apiCreateTenant,
  apiDeleteTenant,
  apiUpdateTenant,
  type TenantInfo,
} from '../data/tmsSyncClient';
import { computeHexLuminance } from '../utils/tenantTheme';

const BRAND_PRESETS: { label: string; hex: string }[] = [
  { label: 'Apple Blue', hex: '#007AFF' },
  { label: 'Emerald Frigo', hex: '#16A34A' },
  { label: 'Nordic Teal', hex: '#0D9488' },
  { label: 'Coral Express', hex: '#E11D48' },
  { label: 'Solar Amber', hex: '#FACC15' },
  { label: 'Cargo Orange', hex: '#EA580C' },
  { label: 'Executive Navy', hex: '#0F172A' },
  { label: 'Charcoal Pro', hex: '#18181B' },
];

export interface TenantsManagementViewProps {
  authToken: string;
  activeTenantId: string;
  alwaysAllowOpen?: boolean;
  tenants: TenantInfo[];
  onSwitchTenant: (tenantId: string) => void;
  onTenantsUpdated: (tenants: TenantInfo[]) => void;
  onOpenUsersForTenant?: (tenantId: string) => void;
}

export const TenantsManagementView: React.FC<TenantsManagementViewProps> = ({
  authToken,
  activeTenantId,
  alwaysAllowOpen = false,
  tenants,
  onSwitchTenant,
  onTenantsUpdated,
  onOpenUsersForTenant,
}) => {
  const [name, setName] = useState('');
  const [vatCode, setVatCode] = useState('');
  const [city, setCity] = useState('Oradea, RO');
  const [plan, setPlan] = useState('Enterprise SaaS');
  const [maxTrucks, setMaxTrucks] = useState(25);
  const [slogan, setSlogan] = useState('Always On Time · Cold Chain');
  const [primaryColor, setPrimaryColor] = useState('#0D9488');
  const [seedMode, setSeedMode] = useState<'clean' | 'demo'>('clean');
  const [switchImmediately, setSwitchImmediately] = useState(true);
  const [creating, setCreating] = useState(false);

  const [feedback, setFeedback] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  // Edit branding modal state (<dialog>)
  const [editingTenant, setEditingTenant] = useState<TenantInfo | null>(null);
  const [editName, setEditName] = useState('');
  const [editVat, setEditVat] = useState('');
  const [editCity, setEditCity] = useState('');
  const [editPlan, setEditPlan] = useState('Enterprise SaaS');
  const [editMaxTrucks, setEditMaxTrucks] = useState(25);
  const [editSlogan, setEditSlogan] = useState('');
  const [editColor, setEditColor] = useState('#0A84FF');
  const [savingEdit, setSavingEdit] = useState(false);
  const editDialogRef = useRef<HTMLDialogElement | null>(null);

  useEffect(() => {
    const dlg = editDialogRef.current;
    if (!dlg) return;
    if (editingTenant) {
      if (!dlg.open) {
        try {
          dlg.showModal();
        } catch {
          // ignore if unavailable
        }
      }
      const onClose = () => setEditingTenant(null);
      const onBackdrop = (e: MouseEvent) => {
        if (e.target === dlg) setEditingTenant(null);
      };
      dlg.addEventListener('close', onClose);
      dlg.addEventListener('click', onBackdrop);
      return () => {
        dlg.removeEventListener('close', onClose);
        dlg.removeEventListener('click', onBackdrop);
      };
    } else if (dlg.open) {
      dlg.close();
    }
  }, [editingTenant]);

  const previewLuminance = useMemo(
    () => computeHexLuminance(primaryColor),
    [primaryColor]
  );
  const previewFg = previewLuminance > 0.42 ? '#111113' : '#FFFFFF';

  const openEditTenant = (ten: TenantInfo) => {
    setEditingTenant(ten);
    setEditName(ten.name);
    setEditVat(ten.vatCode);
    setEditCity(ten.city);
    setEditPlan(ten.plan || 'Enterprise SaaS');
    setEditMaxTrucks(ten.maxTrucks || 25);
    setEditSlogan(ten.slogan || '');
    setEditColor(ten.primaryColor || '#0A84FF');
  };

  const handleCreateTenantSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!authToken || !name.trim() || creating) return;
    setCreating(true);
    setFeedback(null);
    try {
      const resp = await apiCreateTenant(authToken, {
        name: name.trim(),
        vatCode: vatCode.trim() || 'RO00000000',
        city: city.trim() || 'Oradea, RO',
        plan,
        maxTrucks: Math.max(5, Math.min(500, Number(maxTrucks) || 25)),
        primaryColor,
        slogan: slogan.trim() || 'Transport & Logistică',
        seedMode,
      });
      if (resp.ok && resp.tenants && resp.tenant) {
        onTenantsUpdated(resp.tenants);
        setName('');
        setVatCode('');
        setFeedback({
          kind: 'ok',
          text: `Compania "${resp.tenant.name}" a fost creată (${
            seedMode === 'clean' ? 'Spațiu Producție Curat' : 'Date Demo Prezentare'
          }).`,
        });
        if (switchImmediately) {
          onSwitchTenant(resp.tenant.id);
        }
      } else {
        setFeedback({ kind: 'err', text: resp.error || 'Nu s-a putut crea compania.' });
      }
    } catch (err) {
      setFeedback({
        kind: 'err',
        text: err instanceof Error ? err.message : 'Eroare la crearea companiei.',
      });
    } finally {
      setCreating(false);
    }
  };

  const handleSaveEditTenant = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!editingTenant || !authToken || savingEdit) return;
    setSavingEdit(true);
    setFeedback(null);
    try {
      const resp = await apiUpdateTenant(authToken, editingTenant.id, {
        name: editName.trim(),
        vatCode: editVat.trim(),
        city: editCity.trim(),
        plan: editPlan,
        maxTrucks: Math.max(5, Math.min(500, Number(editMaxTrucks) || 25)),
        slogan: editSlogan.trim(),
        primaryColor: editColor,
      });
      if (resp.ok && resp.tenants) {
        onTenantsUpdated(resp.tenants);
        setEditingTenant(null);
        setFeedback({
          kind: 'ok',
          text: `Brandul și datele companiei "${resp.tenant?.name || editName}" au fost actualizate.`,
        });
      } else {
        setFeedback({ kind: 'err', text: resp.error || 'Nu s-a putut actualiza compania.' });
      }
    } catch (err) {
      setFeedback({
        kind: 'err',
        text: err instanceof Error ? err.message : 'Eroare la salvare.',
      });
    } finally {
      setSavingEdit(false);
    }
  };

  const handleConfirmDeleteTenant = async (tenantId: string) => {
    if (!authToken || deletingId) return;
    setDeletingId(tenantId);
    setFeedback(null);
    try {
      const resp = await apiDeleteTenant(authToken, tenantId);
      if (resp.ok && resp.tenants) {
        onTenantsUpdated(resp.tenants);
        setConfirmDeleteId(null);
        if (!alwaysAllowOpen && activeTenantId === tenantId) {
          onSwitchTenant('blue-trans');
        }
        setFeedback({ kind: 'ok', text: `Compania "${tenantId}" a fost eliminată.` });
      } else {
        setFeedback({ kind: 'err', text: resp.error || 'Nu s-a putut șterge compania.' });
      }
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div className="space-y-5">
      {feedback && (
        <div
          role={feedback.kind === 'err' ? 'alert' : 'status'}
          className={`px-4 py-3 rounded-2xl border text-xs font-semibold flex items-center justify-between gap-2 ${
            feedback.kind === 'ok'
              ? 'bg-emerald-500/15 border-emerald-500/35 text-emerald-300'
              : 'bg-rose-500/15 border-rose-500/35 text-rose-300'
          }`}
        >
          <span className="inline-flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            {feedback.text}
          </span>
          <button
            type="button"
            onClick={() => setFeedback(null)}
            aria-label="Închide notificarea"
            className="min-w-[44px] min-h-[44px] sm:min-w-[28px] sm:min-h-[28px] rounded-full hover:bg-white/10 inline-flex items-center justify-center"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Active Tenants Grid */}
      <div className="tahoe-glass-elevated rounded-[24px] p-4 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[var(--tenant-accent-text)]">
              <Globe2 className="w-3.5 h-3.5" />
              <span>Multi-Tenant SaaS · Spații & Date Izolate</span>
            </div>
            <h2 className="text-lg sm:text-xl font-bold text-white mt-0.5">
              Companii Înregistrate ({tenants.length})
            </h2>
            <p className="text-xs text-white/60">
              Fiecare companie are flotă, comenzi, clienți, facturi, logo white-label și culoare proprie.
            </p>
          </div>
          <div className="tahoe-card-inner rounded-xl px-3.5 py-2 text-xs inline-flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-[#30D158] shrink-0" />
            <span className="text-white/80">
              Activ acum: <strong className="text-white">{tenants.find((t) => t.id === activeTenantId)?.name || activeTenantId}</strong>
            </span>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3.5">
          {tenants.map((ten) => {
            const isActive = ten.id === activeTenantId;
            const accent = ten.primaryColor || '#0A84FF';
            const fg = computeHexLuminance(accent) > 0.42 ? '#111113' : '#FFFFFF';
            const initials = ten.name
              .split(/\s+/)
              .filter(Boolean)
              .slice(0, 2)
              .map((p) => p[0])
              .join('')
              .toUpperCase();

            return (
              <div
                key={ten.id}
                data-testid={`tenant-card-${ten.id}`}
                className={`tahoe-card-inner rounded-[20px] p-4 space-y-3 border transition ${
                  isActive ? 'border-[var(--tenant-accent)] ring-1 ring-[var(--tenant-accent-soft)]' : 'border-white/10'
                }`}
              >
                <div className="flex items-start justify-between gap-2.5 min-w-0">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div
                      className="w-10 h-10 rounded-xl flex items-center justify-center text-xs font-extrabold shrink-0 shadow-sm"
                      style={{ backgroundColor: accent, color: fg }}
                    >
                      {initials}
                    </div>
                    <div className="min-w-0">
                      <h3 className="text-sm font-bold text-white truncate">{ten.name}</h3>
                      <p className="text-[11px] text-white/60 truncate">
                        {ten.slogan || ten.city}
                      </p>
                    </div>
                  </div>
                  <span
                    className={`px-2 py-0.5 rounded-full text-[10px] font-bold shrink-0 ${
                      isActive ? 'bg-[#30D158]/20 text-[#30D158]' : 'bg-white/10 text-white/75'
                    }`}
                  >
                    {isActive ? 'ACTIVĂ' : ten.plan}
                  </span>
                </div>

                <div className="text-xs text-white/70 grid grid-cols-2 gap-1.5 pt-1 border-t border-white/10">
                  <span className="truncate">CUI: <strong className="text-white">{ten.vatCode}</strong></span>
                  <span className="text-right tabular-nums">Max {ten.maxTrucks} camioane</span>
                  <span className="truncate text-white/60">{ten.city}</span>
                  <span className="text-right text-white/60">
                    {ten.seedMode === 'clean' ? 'Producție curată' : 'Demo complet'}
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-2 pt-1">
                  {alwaysAllowOpen || !isActive ? (
                    <button
                      type="button"
                      data-testid={`tenant-switch-${ten.id}`}
                      onClick={() => onSwitchTenant(ten.id)}
                      className="flex-1 min-h-[44px] sm:min-h-[36px] px-3 py-1.5 rounded-xl tahoe-btn-secondary text-xs font-semibold text-white cursor-pointer"
                    >
                      Deschide spațiul →
                    </button>
                  ) : (
                    <div className="flex-1 min-h-[44px] sm:min-h-[36px] px-3 py-1.5 rounded-xl bg-white/5 border border-white/10 text-xs font-semibold text-white/75 inline-flex items-center justify-center gap-1.5">
                      <Check className="w-3.5 h-3.5 text-[#30D158]" />
                      <span>Companie deschisă</span>
                    </div>
                  )}

                  <button
                    type="button"
                    onClick={() => openEditTenant(ten)}
                    aria-label={`Editează brand ${ten.name}`}
                    className="min-h-[44px] min-w-[44px] sm:min-h-[36px] sm:min-w-[36px] px-2.5 rounded-xl tahoe-btn-secondary inline-flex items-center justify-center cursor-pointer"
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                  </button>

                  {onOpenUsersForTenant && (
                    <button
                      type="button"
                      onClick={() => onOpenUsersForTenant(ten.id)}
                      className="min-h-[44px] sm:min-h-[36px] px-2.5 rounded-xl tahoe-btn-secondary text-[11px] font-semibold cursor-pointer"
                    >
                      Utilizatori
                    </button>
                  )}

                  {ten.id !== 'blue-trans' &&
                    (confirmDeleteId === ten.id ? (
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          disabled={deletingId === ten.id}
                          onClick={() => handleConfirmDeleteTenant(ten.id)}
                          className="min-h-[44px] sm:min-h-[36px] px-2.5 rounded-xl bg-rose-600 text-white text-[11px] font-bold cursor-pointer"
                        >
                          Confirmă
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(null)}
                          className="min-h-[44px] sm:min-h-[36px] px-2 rounded-xl tahoe-btn-secondary text-[11px]"
                        >
                          Nu
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(ten.id)}
                        aria-label={`Șterge ${ten.name}`}
                        className="min-h-[44px] min-w-[44px] sm:min-h-[36px] sm:min-w-[36px] rounded-xl tahoe-btn-secondary text-rose-300 inline-flex items-center justify-center cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    ))}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Onboarding Form: Create New Transport Company */}
      <form
        onSubmit={handleCreateTenantSubmit}
        className="tahoe-glass-elevated rounded-[24px] p-4 sm:p-6 space-y-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[var(--tenant-accent-text)]">
              <Sparkles className="w-3.5 h-3.5" />
              <span>Onboarding Client Nou în 30 Secunde</span>
            </div>
            <h3 className="text-base sm:text-lg font-bold text-white mt-0.5">
              Adaugă Companie de Transport & Brand White-Label
            </h3>
          </div>

          {/* Live Dynamic Brand Badge Preview */}
          <div className="tahoe-card-inner rounded-2xl px-3.5 py-2 flex items-center gap-3 min-w-0">
            <div
              className="w-8 h-8 rounded-lg flex items-center justify-center text-xs font-extrabold shrink-0"
              style={{ backgroundColor: primaryColor, color: previewFg }}
            >
              {(name.trim() || 'TN').slice(0, 2).toUpperCase()}
            </div>
            <div className="min-w-0">
              <div className="text-xs font-bold text-white truncate max-w-[180px]">
                {name.trim() || 'Previzualizare Brand'}
              </div>
              <div className="text-[10.5px] text-white/60 truncate max-w-[180px]">
                {slogan.trim() || city}
              </div>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5 text-xs">
          <div>
            <label htmlFor="tenant-name" className="block font-semibold text-white/80 mb-1">
              Nume firmă *
            </label>
            <input
              id="tenant-name"
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="ex: Carpathian Frigo Logistic SRL"
              className="w-full min-h-[44px] sm:min-h-[38px] rounded-xl bg-white/5 border border-white/15 px-3.5 py-2 text-[16px] sm:text-xs text-white focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="tenant-vat" className="block font-semibold text-white/80 mb-1">
              CUI / Cod VAT *
            </label>
            <input
              id="tenant-vat"
              type="text"
              required
              value={vatCode}
              onChange={(e) => setVatCode(e.target.value)}
              placeholder="ex: RO44891230"
              className="w-full min-h-[44px] sm:min-h-[38px] rounded-xl bg-white/5 border border-white/15 px-3.5 py-2 text-[16px] sm:text-xs text-white focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="tenant-city" className="block font-semibold text-white/80 mb-1">
              Oraș & Țară sediu
            </label>
            <input
              id="tenant-city"
              type="text"
              value={city}
              onChange={(e) => setCity(e.target.value)}
              placeholder="ex: Cluj-Napoca, RO"
              className="w-full min-h-[44px] sm:min-h-[38px] rounded-xl bg-white/5 border border-white/15 px-3.5 py-2 text-[16px] sm:text-xs text-white focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="tenant-slogan" className="block font-semibold text-white/80 mb-1">
              Slogan antet White-Label
            </label>
            <input
              id="tenant-slogan"
              type="text"
              value={slogan}
              onChange={(e) => setSlogan(e.target.value)}
              placeholder="ex: European Reefer Express"
              className="w-full min-h-[44px] sm:min-h-[38px] rounded-xl bg-white/5 border border-white/15 px-3.5 py-2 text-[16px] sm:text-xs text-white focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="tenant-plan" className="block font-semibold text-white/80 mb-1">
              Pachet SaaS & Limită Flotă
            </label>
            <div className="grid grid-cols-3 gap-2">
              <div className="col-span-2 relative">
                <select
                  id="tenant-plan"
                  value={plan}
                  onChange={(e) => setPlan(e.target.value)}
                  className="appearance-none w-full min-h-[44px] sm:min-h-[38px] rounded-xl bg-white/5 border border-white/15 pl-3 pr-8 py-2 text-[16px] sm:text-xs text-white focus:outline-none"
                >
                  <option value="Starter 10" className="bg-slate-900 text-white">Starter 10</option>
                  <option value="Pro Fleet" className="bg-slate-900 text-white">Pro Fleet</option>
                  <option value="Enterprise SaaS" className="bg-slate-900 text-white">Enterprise SaaS</option>
                </select>
                <ChevronDown className="w-4 h-4 text-white/60 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              </div>
              <input
                type="number"
                min={5}
                max={500}
                aria-label="Număr maxim camioane"
                value={maxTrucks}
                onChange={(e) => setMaxTrucks(Number(e.target.value) || 25)}
                className="w-full min-h-[44px] sm:min-h-[38px] rounded-xl bg-white/5 border border-white/15 px-2.5 py-2 text-[16px] sm:text-xs text-white tabular-nums focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label htmlFor="tenant-seed-mode" className="block font-semibold text-white/80 mb-1">
              Inițializare Spațiu Nou
            </label>
            <div className="relative">
              <select
                id="tenant-seed-mode"
                value={seedMode}
                onChange={(e) => setSeedMode(e.target.value === 'demo' ? 'demo' : 'clean')}
                className="appearance-none w-full min-h-[44px] sm:min-h-[38px] rounded-xl bg-white/5 border border-white/15 pl-3 pr-8 py-2 text-[16px] sm:text-xs text-white focus:outline-none"
              >
                <option value="clean" className="bg-slate-900 text-white">Spațiu Curat (Producție Client Real)</option>
                <option value="demo" className="bg-slate-900 text-white">Date Demo Complete (Prezentare)</option>
              </select>
              <ChevronDown className="w-4 h-4 text-white/60 absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            </div>
          </div>
        </div>

        {/* Dynamic Brand Accent Picker */}
        <div className="tahoe-card-inner rounded-2xl p-3.5 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="inline-flex items-center gap-1.5 font-semibold text-white">
              <Palette className="w-4 h-4 text-[var(--tenant-accent-text)]" />
              Culoare Brand Companie (Accent Dinamic)
            </span>
            <span className="text-[11px] text-white/60 tabular-nums">
              Selectat: <strong className="text-white">{primaryColor}</strong> (contrast automat WCAG AA)
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {BRAND_PRESETS.map((preset) => {
              const selected = primaryColor.toUpperCase() === preset.hex.toUpperCase();
              const checkFg = computeHexLuminance(preset.hex) > 0.42 ? '#111113' : '#FFFFFF';
              return (
                <button
                  key={preset.hex}
                  type="button"
                  title={preset.label}
                  aria-label={`Selectează culoarea ${preset.label}`}
                  onClick={() => setPrimaryColor(preset.hex)}
                  className={`min-w-[44px] min-h-[44px] sm:min-w-[34px] sm:min-h-[34px] rounded-xl border inline-flex items-center justify-center transition cursor-pointer ${
                    selected ? 'ring-2 ring-white scale-105' : 'border-white/20 opacity-90 hover:opacity-100'
                  }`}
                  style={{ backgroundColor: preset.hex, color: checkFg }}
                >
                  {selected ? <Check className="w-4 h-4" /> : null}
                </button>
              );
            })}
            <label className="inline-flex items-center gap-2 ml-1 text-xs text-white/80 cursor-pointer">
              <span>Hex propriu:</span>
              <input
                type="color"
                aria-label="Selector culoare personalizată"
                value={primaryColor}
                onChange={(e) => setPrimaryColor(e.target.value.toUpperCase())}
                className="w-9 h-9 rounded-lg border border-white/20 bg-transparent cursor-pointer"
              />
            </label>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <label className="inline-flex items-center gap-2 text-xs text-white/80 cursor-pointer min-h-[44px] sm:min-h-0">
            <input
              type="checkbox"
              checked={switchImmediately}
              onChange={(e) => setSwitchImmediately(e.target.checked)}
              className="w-4 h-4 rounded accent-[var(--tenant-accent)]"
            />
            <span>Comută imediat pe noua companie după creare</span>
          </label>

          <button
            type="submit"
            disabled={creating}
            data-testid="create-tenant-submit"
            className="tahoe-btn-primary min-h-[44px] sm:min-h-[38px] px-5 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-2 disabled:opacity-60 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>{creating ? 'Se creează spațiul...' : 'Creează Companie SaaS'}</span>
          </button>
        </div>
      </form>

      {/* Edit Branding Modal (<dialog closedby="any">) */}
      <dialog
        ref={editDialogRef}
        {...({ closedby: 'any' } as React.DialogHTMLAttributes<HTMLDialogElement>)}
        aria-labelledby="edit-tenant-title"
        className="m-auto w-[min(94vw,480px)] rounded-[24px] tahoe-glass-elevated p-5 sm:p-6 text-white border border-white/15 backdrop:bg-black/60 backdrop:backdrop-blur-sm"
      >
        <div className="flex items-start justify-between gap-3 mb-4">
          <div className="flex items-center gap-2 min-w-0">
            <Building2 className="w-5 h-5 text-[var(--tenant-accent-text)] shrink-0" />
            <h2 id="edit-tenant-title" className="text-base font-bold text-white truncate">
              Personalizare Companie & Brand
            </h2>
          </div>
          <button
            type="button"
            onClick={() => setEditingTenant(null)}
            aria-label="Închide fereastra"
            className="tps-modal-close"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {editingTenant && (
          <form onSubmit={handleSaveEditTenant} className="space-y-3.5 text-xs">
            <div>
              <label htmlFor="edit-ten-name" className="block font-semibold text-white/80 mb-1">
                Nume firmă
              </label>
              <input
                id="edit-ten-name"
                type="text"
                required
                value={editName}
                onChange={(e) => setEditName(e.target.value)}
                className="w-full min-h-[44px] sm:min-h-[38px] rounded-xl bg-white/5 border border-white/15 px-3.5 py-2 text-[16px] sm:text-xs text-white"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label htmlFor="edit-ten-vat" className="block font-semibold text-white/80 mb-1">
                  CUI / VAT
                </label>
                <input
                  id="edit-ten-vat"
                  type="text"
                  required
                  value={editVat}
                  onChange={(e) => setEditVat(e.target.value)}
                  className="w-full min-h-[44px] sm:min-h-[38px] rounded-xl bg-white/5 border border-white/15 px-3.5 py-2 text-[16px] sm:text-xs text-white"
                />
              </div>
              <div>
                <label htmlFor="edit-ten-city" className="block font-semibold text-white/80 mb-1">
                  Oraș sediu
                </label>
                <input
                  id="edit-ten-city"
                  type="text"
                  value={editCity}
                  onChange={(e) => setEditCity(e.target.value)}
                  className="w-full min-h-[44px] sm:min-h-[38px] rounded-xl bg-white/5 border border-white/15 px-3.5 py-2 text-[16px] sm:text-xs text-white"
                />
              </div>
            </div>

            <div>
              <label htmlFor="edit-ten-slogan" className="block font-semibold text-white/80 mb-1">
                Slogan White-Label
              </label>
              <input
                id="edit-ten-slogan"
                type="text"
                value={editSlogan}
                onChange={(e) => setEditSlogan(e.target.value)}
                className="w-full min-h-[44px] sm:min-h-[38px] rounded-xl bg-white/5 border border-white/15 px-3.5 py-2 text-[16px] sm:text-xs text-white"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="relative">
                <label htmlFor="edit-ten-plan" className="block font-semibold text-white/80 mb-1">
                  Plan
                </label>
                <select
                  id="edit-ten-plan"
                  value={editPlan}
                  onChange={(e) => setEditPlan(e.target.value)}
                  className="appearance-none w-full min-h-[44px] sm:min-h-[38px] rounded-xl bg-white/5 border border-white/15 pl-3 pr-8 py-2 text-[16px] sm:text-xs text-white"
                >
                  <option value="Starter 10" className="bg-slate-900 text-white">Starter 10</option>
                  <option value="Pro Fleet" className="bg-slate-900 text-white">Pro Fleet</option>
                  <option value="Enterprise SaaS" className="bg-slate-900 text-white">Enterprise SaaS</option>
                </select>
                <ChevronDown className="w-4 h-4 text-white/60 absolute right-2.5 bottom-2.5 pointer-events-none" />
              </div>

              <div>
                <label htmlFor="edit-ten-color" className="block font-semibold text-white/80 mb-1">
                  Culoare Brand (Accent Dinamic)
                </label>
                <div className="flex items-center gap-2">
                  <input
                    id="edit-ten-color"
                    type="color"
                    value={editColor}
                    onChange={(e) => setEditColor(e.target.value.toUpperCase())}
                    className="w-10 h-9 rounded-lg border border-white/20 bg-transparent cursor-pointer shrink-0"
                  />
                  <input
                    type="text"
                    aria-label="Cod Hex culoare brand"
                    value={editColor}
                    onChange={(e) => setEditColor(e.target.value.toUpperCase())}
                    className="w-full min-h-[44px] sm:min-h-[38px] rounded-xl bg-white/5 border border-white/15 px-3 py-2 text-[16px] sm:text-xs text-white tabular-nums"
                  />
                </div>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setEditingTenant(null)}
                className="min-h-[44px] sm:min-h-[38px] px-4 rounded-xl tahoe-btn-secondary font-semibold"
              >
                Anulează
              </button>
              <button
                type="submit"
                disabled={savingEdit}
                className="min-h-[44px] sm:min-h-[38px] px-5 rounded-xl tahoe-btn-primary font-bold"
              >
                {savingEdit ? 'Se salvează...' : 'Salvează Brand'}
              </button>
            </div>
          </form>
        )}
      </dialog>
    </div>
  );
};
