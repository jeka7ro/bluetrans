import React, { useState } from 'react';
import {
  Building2,
  LogOut,
  Maximize2,
  Minimize2,
  Moon,
  ShieldCheck,
  Sun,
  Users,
} from 'lucide-react';
import { LanguageToggleBar } from '../i18n/i18n';
import { type TenantInfo } from '../data/tmsSyncClient';
import { RomaniaLiveClock } from './RomaniaLiveClock';
import { TenantsManagementView } from './TenantsManagementView';
import { UsersAdminView } from './UsersAdminView';

interface SuperAdminConsoleViewProps {
  authToken: string;
  currentUserId: string;
  loggedUserName: string;
  loggedUserEmail: string;
  tenants: TenantInfo[];
  activeTenantId: string;
  theme: 'dark' | 'light';
  onToggleTheme: () => void;
  isFullscreen: boolean;
  onToggleFullscreen: () => void;
  onInspectTenant: (tenantId: string) => void;
  onTenantsUpdated: (tenants: TenantInfo[]) => void;
  onLogout: () => void;
}

export const SuperAdminConsoleView: React.FC<SuperAdminConsoleViewProps> = ({
  authToken,
  currentUserId,
  loggedUserName,
  loggedUserEmail,
  tenants,
  activeTenantId,
  theme,
  onToggleTheme,
  isFullscreen,
  onToggleFullscreen,
  onInspectTenant,
  onTenantsUpdated,
  onLogout,
}) => {
  const [section, setSection] = useState<'TENANTS' | 'USERS'>('TENANTS');
  const [usersTenantFilter, setUsersTenantFilter] = useState<string>('all');

  return (
    <div
      data-theme={theme}
      data-testid="superadmin-console"
      className="min-h-screen tahoe-wallpaper text-[#f5f5f7] flex flex-col transition-colors duration-200"
    >
      {/* Top Edge-to-Edge Super-Admin Platform Bar */}
      <header className="tps-top-header tps-navy-header sticky top-0 z-40 w-full h-[76px] px-4 sm:px-6 border-b border-[var(--ui-separator)] flex items-center justify-between gap-3 shrink-0">
        <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
          <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-2xl bg-[#0A84FF] text-white flex items-center justify-center shadow-sm shrink-0">
            <ShieldCheck className="w-4 h-4 sm:w-5 sm:h-5" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span className="text-sm sm:text-base font-extrabold text-white tracking-tight truncate">
                <span className="sm:hidden">Super-Admin</span>
                <span className="hidden sm:inline">SFERLE TMS · Super-Admin SaaS</span>
              </span>
              <span className="hidden sm:inline-flex px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-[#0A84FF]/20 text-[#64D2FF] border border-[#0A84FF]/35">
                Platformă
              </span>
            </div>
            <div className="hidden sm:block text-[11px] text-white/55 truncate">
              {loggedUserName} · {loggedUserEmail}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-1.5 sm:gap-3 shrink-0">
          <RomaniaLiveClock />
          <span
            aria-hidden="true"
            className="ro-clock-divider hidden sm:block h-4 w-px bg-white/15 shrink-0"
          />
          <LanguageToggleBar />
          <button
            type="button"
            onClick={onToggleTheme}
            data-testid="header-theme-btn"
            aria-label={theme === 'dark' ? 'Schimbă tema Light' : 'Schimbă tema Dark'}
            title={theme === 'dark' ? 'Comută pe Modul Luminos' : 'Comută pe Modul Întunecat'}
            className="w-9 h-9 rounded-full tahoe-btn-secondary flex items-center justify-center cursor-pointer transition shrink-0"
          >
            {theme === 'dark' ? (
              <Sun className="w-4 h-4 text-[#FF9F0A]" />
            ) : (
              <Moon className="w-4 h-4 text-[#0A84FF]" />
            )}
          </button>
          <button
            type="button"
            onClick={onToggleFullscreen}
            aria-label={isFullscreen ? 'Ieși din ecran complet' : 'Ecran complet'}
            title={isFullscreen ? 'Ieși din ecran complet' : 'Ecran complet'}
            className="hidden sm:flex w-9 h-9 rounded-full tahoe-btn-secondary items-center justify-center cursor-pointer transition shrink-0"
          >
            {isFullscreen ? (
              <Minimize2 className="w-4 h-4 text-white/85" />
            ) : (
              <Maximize2 className="w-4 h-4 text-white/85" />
            )}
          </button>
          <button
            type="button"
            onClick={onLogout}
            aria-label="Deconectare"
            title="Deconectare"
            className="w-9 h-9 sm:w-auto sm:px-3.5 sm:h-9 rounded-full tahoe-btn-secondary text-rose-400 hover:bg-rose-500/15 inline-flex items-center justify-center gap-1.5 text-xs font-bold cursor-pointer transition shrink-0"
          >
            <LogOut className="w-4 h-4 shrink-0" />
            <span className="hidden sm:inline">Ieșire</span>
          </button>
        </div>
      </header>

      <main className="flex-1 w-full max-w-[1440px] mx-auto px-3 sm:px-6 py-4 sm:py-6 space-y-5">
        {/* Top Segmented Console Navigation */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div
            role="tablist"
            aria-label="Panou administrare platformă Super-Admin"
            className="inline-flex items-center gap-2 p-1 rounded-full tahoe-glass border border-[var(--ui-separator)]"
          >
            <button
              type="button"
              role="tab"
              aria-selected={section === 'TENANTS'}
              data-testid="superadmin-tab-tenants"
              onClick={() => setSection('TENANTS')}
              className={`px-4 py-2 rounded-full text-xs font-bold inline-flex items-center gap-2 transition cursor-pointer ${
                section === 'TENANTS'
                  ? 'tahoe-btn-primary text-white shadow-sm'
                  : 'text-white/75 hover:text-white'
              }`}
            >
              <Building2 className="w-3.5 h-3.5 shrink-0" />
              <span>Companii SaaS ({tenants.length})</span>
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={section === 'USERS'}
              data-testid="superadmin-tab-users"
              onClick={() => setSection('USERS')}
              className={`px-4 py-2 rounded-full text-xs font-bold inline-flex items-center gap-2 transition cursor-pointer ${
                section === 'USERS'
                  ? 'tahoe-btn-primary text-white shadow-sm'
                  : 'text-white/75 hover:text-white'
              }`}
            >
              <Users className="w-3.5 h-3.5 shrink-0" />
              <span>Utilizatori Platformă &amp; Tenanți</span>
            </button>
          </div>
        </div>

        {section === 'TENANTS' ? (
          <TenantsManagementView
            authToken={authToken}
            activeTenantId={activeTenantId}
            alwaysAllowOpen
            tenants={tenants}
            onSwitchTenant={(nextId) => onInspectTenant(nextId)}
            onTenantsUpdated={onTenantsUpdated}
            onOpenUsersForTenant={(targetTenantId) => {
              setUsersTenantFilter(targetTenantId);
              setSection('USERS');
            }}
          />
        ) : (
          <UsersAdminView
            authToken={authToken}
            currentUserId={currentUserId}
            trailers={[]}
            tenantId={usersTenantFilter}
            tenants={tenants}
            isSuperAdmin
            onTenantsUpdated={onTenantsUpdated}
          />
        )}
      </main>
    </div>
  );
};
