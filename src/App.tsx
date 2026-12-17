import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import {
  LayoutDashboard,
  CalendarRange,
  Truck,
  Package,
  MoreHorizontal,
  X,
  Sun,
  Moon,
  RotateCw,
  Maximize2,
  Minimize2,
  LogOut,
  Navigation,
  ListChecks,
  Users,
  History,
  Building2,
  IdCard,
  Receipt,
  BarChart3,
  Lock,
  KeyRound,
  ChevronDown,
  FileText,
  Landmark,
} from 'lucide-react';
import {
  INITIAL_TRAILERS,
  UNASSIGNED_ORDERS,
  SMART_GROUPAGE_MATCHES,
  INITIAL_PROPOSALS,
  FUTURE_AVAILABILITY_SLOTS,
  TRAILER_SWAP_SCENARIOS,
  TrailerUnit,
  CargoOrder,
  SmartGroupageMatch,
  ClientShipmentProposal,
  TrailerSwapScenario,
  PostSwapAction,
  GroupageCandidateVariant,
  CargoTransferOpportunity,
  OrderDirectionKind,
  OrderLoadType,
  OrderStopCargoSplit,
  OrderStopPoint,
  OrderTariffMode,
  formatCountryBadge,
} from './data/mockData';
import type { OrderWorkflowStatus } from './utils/orderWorkflowStatus';
import { PublicClientOfferView } from './components/PublicClientOfferView';
import { PublicFinanceClientPortal } from './components/PublicFinanceClientPortal';
import { PublicAccountantPortal } from './components/PublicAccountantPortal';
import {
  resolvePublicOfferRouteFromLocation,
  resolvePublicClientPortalRouteFromLocation,
  resolvePublicAccountantPortalRouteFromLocation,
  apiGetTmsState,
  apiBootstrapTmsState,
  apiSaveTmsState,
  apiAcceptProposalAtomic,
  apiDriverAction,
  apiUploadDriverExpense,
  apiUpdateDriverExpenseStatus,
  apiDeleteDriverExpense,
  apiSyncCargoTrack,
  apiScanExchanges,
  apiFetchDriverPortalStatus,
  apiVerifyDriverPortalPin,
  apiUploadTripDoc,
  apiDeleteTripDoc,
  subscribeTmsEvents,
  type TenantInfo,
  type IntegrationStatusPayload,
  type PodFileRecord,
  type TripDocKind,
  type TripDocRecord,
  type DriverPortalSecurityConfig,
  type DriverExpenseRecord,
  type SubmitDriverExpenseInput,
  type OfferLinkRecord,
  type OutboxEntry,
  type FinanceAlertsSummary,
  type TmsWorkspacePayload,
} from './data/tmsSyncClient';
import { ControlCenterView } from './components/ControlCenterView';
import { ReportsView } from './components/ReportsView';
import { applyTenantTheme } from './utils/tenantTheme';
import { TodayView } from './components/TodayView';
import { DynamicBrandLogo } from './components/DynamicBrandLogo';
import { assignAscendingTripNumbers, getNextAvailableTripNumber } from './utils/tripGrouping';
import {
  Planning7DaysView,
  INITIAL_HOURLY_CARDS,
  alignLegacySeedCardsToCurrentWeek,
  WEEK_DAYS,
  HOUR_SLOTS,
  buildRoadDistanceWithDetourLabel,
  type HourlyPlanningCard,
  type DirectTripPayload,
} from './components/Planning7DaysView';
import { SmartGroupageView } from './components/SmartGroupageView';
import { TrailerSwapView } from './components/TrailerSwapView';
import { ClientOffersView } from './components/ClientOffersView';
import {
  TmsOperationsView,
  DEFAULT_FLEET_TECH,
  DRIVERS_DOCS_STORAGE_KEY,
  FLEET_TECH_STORAGE_KEY,
  INITIAL_INVOICES,
  INITIAL_UIT_CODES,
  buildDefaultDriverRecords,
  type DriverDocumentRecord,
  type ExtendedFleetTechRecord,
  type InvoiceRecord,
} from './components/TmsOperationsView';
import {
  SMART_INVOICE_NAV_CONFIG,
  type FinanceModuleTab,
  type FinanceSidebarCounts,
} from './components/FinanceAllInOnePanel';
import {
  FLEET_ITEMS_SYNC_EVENT,
  FLEET_VIN_DATABASE,
  loadDeletedFleetPlatesList,
  loadPersistedFleetItems,
  saveDeletedFleetPlatesList,
  savePersistedFleetItems,
  type FleetBoardExternalFilter,
  type FleetVinPair,
  type MasinileMeleItem,
} from './components/FleetVinAndDossierModal';
import {
  CLIENTS_DB_SYNC_EVENT,
  loadSavedClients,
  saveAllClientsToDb,
  type SavedClientRecord,
} from './components/ClientDropdownSelect';
import {
  buildUnifiedDocExpiryAlerts,
  formatExpiryRelativeRo,
  normalizeExpiryPlateKey,
} from './utils/docExpiryAlerts';
import { clampBulkheadZone1Ldm } from './utils/smartLogisticsEngine';
import {
  OrdersAndTripsView,
  INITIAL_ACTIVE_LOADS,
  type ActiveLoadItem,
  type DirectOrderAllocation,
} from './components/OrdersAndTripsView';
import { DriverPortalView } from './components/DriverPortalView';
import { LoginView } from './components/LoginView';
import { UsersAdminView } from './components/UsersAdminView';
import { SuperAdminConsoleView } from './components/SuperAdminConsoleView';
import { AuditLogModal, type AuditEntry } from './components/AuditLogModal';
import {
  HeaderNotificationsMenu,
  type HeaderNotificationItem,
} from './components/HeaderNotificationsMenu';
import {
  HeaderDynamicIsland,
  type DynamicIslandSummary,
} from './components/HeaderDynamicIsland';
import { BnrCurrencyPanel } from './components/BnrCurrencyPanel';
import { LdmReminderPanel } from './components/LdmReminderPanel';
import {
  clearFleetDocsDriverToken,
  refreshFleetPdfCatalog,
  setFleetDocsDriverToken,
} from './data/fleetDocuments';
import {
  AuthUserRecord,
  apiListUsers,
  apiLogoutSession,
  apiVerifySession,
  clearStoredAuthSession,
  loadStoredAuthSession,
  saveStoredAuthSession,
  resolveDriverPortalRouteFromLocation,
} from './data/authClient';
import {
  applyAllocation,
  evaluateAllocation,
  findSegmentRange,
} from './data/ldmEngine';
import { I18nProvider, LanguageToggleBar } from './i18n/i18n';
import { RomaniaLiveClock } from './components/RomaniaLiveClock';
import {
  findFirstFuturePlanningSlot,
  getDefaultPlanningWeekOffset,
  getPlanningWeekMeta,
  getRomaniaZonedNow,
  isPlanningSlotInPast,
} from './utils/romaniaTime';

declare const __APP_VERSION__: string;
declare const __APP_BUILD_DATE_RO__: string;
declare const __APP_BUILD_ISO__: string;

const APP_VERSION =
  typeof __APP_VERSION__ !== 'undefined' ? __APP_VERSION__ : '1.1.0';
const APP_BUILD_DATE_RO =
  typeof __APP_BUILD_DATE_RO__ !== 'undefined' ? __APP_BUILD_DATE_RO__ : '—';
const APP_BUILD_ISO =
  typeof __APP_BUILD_ISO__ !== 'undefined' ? __APP_BUILD_ISO__ : '';

export type UserRoleType = 'ADMIN' | 'DISPECER' | 'FINANCIAR' | 'SOFER';

const THEME_STORAGE_KEY = 'bluetrans_tms_theme';
const UI_TAB_STORAGE_KEY = 'bluetrans_tms_ui_tab_v2';
const TRAILERS_STORAGE_KEY = 'bluetrans_trailers_state_v1';
const UNASSIGNED_STORAGE_KEY = 'bluetrans_unassigned_orders_v1';
const PROPOSALS_STORAGE_KEY = 'bluetrans_proposals_v1';
const PLANNING_CARDS_STORAGE_KEY = 'bluetrans_planning_cards_v1';
const ACTIVE_LOADS_STORAGE_KEY = 'bluetrans_active_loads_v1';
const DRIVER_EXPENSES_STORAGE_KEY = 'bluetrans_driver_expenses_v1';
const DRIVER_PORTAL_TOKEN_KEY = 'bluetrans_driver_portal_token_v1';

function extractNormalizedPlate(raw = ''): string {
  const text = String(raw || '');
  if (!text || /fără remorcă|fara remorca/i.test(text)) return '';
  const match = text.match(/\b([A-Z]{1,2}\s*\d{2,3}\s*[A-Z]{2,3})\b/i);
  return normalizeExpiryPlateKey(match ? match[1] : text);
}

function extractCleanPlateLabel(raw = ''): string {
  const text = String(raw || '');
  const match = text.match(/\b([A-Z]{1,2}\s*\d{2,3}\s*[A-Z]{2,3})\b/i);
  if (match) return match[1].replace(/\s+/g, ' ').trim().toUpperCase();
  return text.replace(/\s*\([^)]*\)\s*/g, '').trim();
}

function splitCleanDriverNames(raw = ''): { primary: string; secondary?: string } {
  const cleaned = String(raw || '').replace(/\s*\([^)]*\)\s*/g, '').trim();
  if (!cleaned) return { primary: '—' };
  const parts = cleaned
    .split('+')
    .map((p) => p.trim())
    .filter(Boolean);
  return {
    primary: parts[0] || cleaned,
    secondary: parts[1] || undefined,
  };
}

function resolvePostSwapTrailerStatus(
  action: PostSwapAction,
  customDest?: string
): TrailerUnit['status'] {
  if (action === 'ORADEA_BASE') return 'Disponibil curând';
  if (action === 'NEW_DESTINATION_EMPTY_OR_LOAD') {
    const lower = (customDest || '').toLowerCase();
    if (/încarc|incarc|rampa|rampă|depozit/i.test(lower)) return 'Încărcare';
    if (/descarc/i.test(lower)) return 'La descărcare';
    return 'Planificat';
  }
  return 'În tranzit';
}

function usePersistentState<T>(
  storageKey: string,
  initialValue: T,
  isValid: (val: unknown) => val is T
): [T, React.Dispatch<React.SetStateAction<T>>] {
  const [state, setState] = useState<T>(() => {
    try {
      const raw = localStorage.getItem(storageKey);
      if (!raw) return initialValue;
      const parsed: unknown = JSON.parse(raw);
      return isValid(parsed) ? parsed : initialValue;
    } catch {
      return initialValue;
    }
  });

  const setPersistentState: React.Dispatch<React.SetStateAction<T>> = useCallback(
    (updater) => {
      setState((prev) => {
        const next =
          typeof updater === 'function'
            ? (updater as (p: T) => T)(prev)
            : updater;
        try {
          localStorage.setItem(storageKey, JSON.stringify(next));
        } catch {
          // ignore storage quota errors
        }
        return next;
      });
    },
    [storageKey]
  );

  useEffect(() => {
    try {
      localStorage.setItem(storageKey, JSON.stringify(state));
    } catch {
      // ignore storage quota errors
    }
  }, [storageKey, state]);

  return [state, setPersistentState];
}

interface InitialUiAuthState {
  isAuthenticated: boolean;
  authToken: string;
  loggedUserId: string;
  loggedUserTenantId: string;
  activeTab: string;
  userRole: UserRoleType;
  loggedUserName: string;
  loggedUserEmail: string;
  driverTrailerId: string;
}

function normalizeTabForRole(rawTab: string | null | undefined, role: UserRoleType): string {
  const cleaned =
    !rawTab
      ? ''
      : rawTab === 'analysis'
        ? 'fleet'
        : rawTab === 'drivers'
          ? 'tacho'
          : rawTab === 'live-tracking'
            ? 'control'
            : rawTab;
  if (role === 'SOFER') return 'driver';
  if (role === 'FINANCIAR') {
    if (
      cleaned === 'offers' ||
      cleaned === 'orders' ||
      cleaned === 'fleet' ||
      cleaned === 'clients' ||
      cleaned === 'tacho' ||
      cleaned === 'invoicing' ||
      cleaned === 'reports' ||
      cleaned === 'control'
    ) {
      return cleaned;
    }
    return 'fleet';
  }
  if (cleaned === 'users' && role !== 'ADMIN') {
    return 'control';
  }
  return cleaned || 'control';
}

function loadInitialSession(): InitialUiAuthState {
  try {
    // Elimină sesiunea veche neautentificată demo dacă exista în browser
    localStorage.removeItem('bluetrans_tms_auth_v1');
  } catch {
    // ignore
  }

  const storedAuth = loadStoredAuthSession();
  let savedTab = '';
  try {
    savedTab = localStorage.getItem(UI_TAB_STORAGE_KEY) || '';
  } catch {
    // ignore
  }

  if (storedAuth && storedAuth.token && storedAuth.user) {
    const role = (storedAuth.user.role || 'ADMIN') as UserRoleType;
    const isSuper = Boolean(
      storedAuth.user.isSuperAdmin === true ||
      (storedAuth.user.id !== 'usr-admin-1' && storedAuth.user.tenantId === 'all') ||
      storedAuth.user.id === 'usr-superadmin-1'
    );
    const defaultUserTenant =
      role === 'ADMIN' && isSuper
        ? 'all'
        : storedAuth.user.tenantId && storedAuth.user.tenantId !== 'all'
          ? storedAuth.user.tenantId
          : 'blue-trans';
    return {
      isAuthenticated: true,
      authToken: storedAuth.token,
      loggedUserId: storedAuth.user.id || '',
      loggedUserTenantId: defaultUserTenant,
      activeTab: normalizeTabForRole(savedTab, role),
      userRole: role,
      loggedUserName: storedAuth.user.name || 'Administrator',
      loggedUserEmail: storedAuth.user.email || 'admin@bluetrans.ro',
      driverTrailerId: storedAuth.user.driverTrailerId || 'BH 67 STS',
    };
  }

  return {
    isAuthenticated: false,
    authToken: '',
    loggedUserId: '',
    loggedUserTenantId: 'blue-trans',
    activeTab: 'today',
    userRole: 'ADMIN',
    loggedUserName: '',
    loggedUserEmail: '',
    driverTrailerId: 'BH 67 STS',
  };
}

export function App() {
  const initialSession = loadInitialSession();
  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(
    initialSession.isAuthenticated
  );
  const [authToken, setAuthToken] = useState<string>(initialSession.authToken);
  const [loggedUserId, setLoggedUserId] = useState<string>(initialSession.loggedUserId);
  const [loggedUserTenantId, setLoggedUserTenantId] = useState<string>(
    initialSession.loggedUserTenantId
  );
  const [superAdminMode, setSuperAdminMode] = useState<'CONSOLE' | 'TENANT'>(() =>
    initialSession.loggedUserTenantId === 'all' ? 'CONSOLE' : 'TENANT'
  );
  const [pendingInvitesCount, setPendingInvitesCount] = useState<number>(0);
  const [hasInviteQuery, setHasInviteQuery] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return Boolean(new URLSearchParams(window.location.search).get('invite')?.trim());
  });
  const [activeTab, setActiveTab] = useState<string>(initialSession.activeTab);
  const [financeModuleTab, setFinanceModuleTab] = useState<FinanceModuleTab>('invoices');
  const [financeRouteResetNonce, setFinanceRouteResetNonce] = useState<number>(0);
  const [financeSidebarCounts, setFinanceSidebarCounts] = useState<FinanceSidebarCounts>({});
  const [sidebarFinanceExpanded, setSidebarFinanceExpanded] = useState<boolean>(
    () => initialSession.activeTab === 'invoicing'
  );
  const [sidebarFinanceGroups, setSidebarFinanceGroups] = useState<{
    facturi: boolean;
    banca: boolean;
  }>({ facturi: true, banca: true });
  const [theme, setTheme] = useState<'dark' | 'light'>(() => {
    try {
      const saved = localStorage.getItem(THEME_STORAGE_KEY);
      if (saved === 'light' || saved === 'dark') return saved;
    } catch {
      // ignore
    }
    return 'dark';
  });
  const [userRole, setUserRole] = useState<UserRoleType>(
    initialSession.userRole
  );
  const [loggedUserName, setLoggedUserName] = useState<string>(
    initialSession.loggedUserName
  );
  const [loggedUserEmail, setLoggedUserEmail] = useState<string>(
    initialSession.loggedUserEmail
  );
  const [driverTrailerId, setDriverTrailerId] = useState<string>(
    initialSession.driverTrailerId
  );

  // Istoric modificări (cine / ce / când) — salvat în localStorage
  const [auditLog, setAuditLog] = useState<AuditEntry[]>(() => {
    try {
      const raw = localStorage.getItem('bluetrans_audit_v1');
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch {
      // ignore
    }
    return [];
  });
  const [showAuditLog, setShowAuditLog] = useState(false);

  useEffect(() => {
    try {
      localStorage.setItem('bluetrans_audit_v1', JSON.stringify(auditLog));
    } catch {
      // ignore
    }
  }, [auditLog]);

  const logAudit = (action: string) => {
    setAuditLog((prev) =>
      [
        {
          id: `a-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          at: new Date().toISOString(),
          who: loggedUserName,
          action,
        },
        ...prev,
      ].slice(0, 200)
    );
  };

  useEffect(() => {
    try {
      localStorage.setItem(THEME_STORAGE_KEY, theme);
      document.documentElement.setAttribute('data-theme', theme);
      document.documentElement.classList.toggle('dark', theme === 'dark');
    } catch {
      // ignore
    }
  }, [theme]);

  const [isHeaderRefreshing, setIsHeaderRefreshing] = useState(false);
  const [isAppFullscreen, setIsAppFullscreen] = useState<boolean>(() => {
    if (typeof document === 'undefined') return false;
    const fsDoc = document as Document & {
      webkitFullscreenElement?: Element | null;
    };
    return Boolean(document.fullscreenElement || fsDoc.webkitFullscreenElement);
  });

  useEffect(() => {
    const syncFsState = () => {
      const fsDoc = document as Document & {
        webkitFullscreenElement?: Element | null;
      };
      setIsAppFullscreen(
        Boolean(document.fullscreenElement || fsDoc.webkitFullscreenElement)
      );
    };
    document.addEventListener('fullscreenchange', syncFsState);
    document.addEventListener('webkitfullscreenchange', syncFsState);
    return () => {
      document.removeEventListener('fullscreenchange', syncFsState);
      document.removeEventListener('webkitfullscreenchange', syncFsState);
    };
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(UI_TAB_STORAGE_KEY, activeTab);
    } catch {
      // ignore
    }
  }, [activeTab]);

  useEffect(() => {
    if (!authToken) return;
    let cancelled = false;
    void refreshFleetPdfCatalog();
    apiVerifySession(authToken).then((verifiedUser) => {
      if (cancelled) return;
      if (!verifiedUser) {
        clearStoredAuthSession();
        clearFleetDocsDriverToken();
        setAuthToken('');
        setIsAuthenticated(false);
        return;
      }
      const nextRole = (verifiedUser.role || 'ADMIN') as UserRoleType;
      const isSuper = Boolean(
        verifiedUser.isSuperAdmin ||
        verifiedUser.tenantId === 'all' ||
        verifiedUser.id === 'usr-superadmin-1'
      );
      const nextTenantScope =
        nextRole === 'ADMIN' && isSuper
          ? 'all'
          : verifiedUser.tenantId && verifiedUser.tenantId !== 'all'
            ? verifiedUser.tenantId
            : 'blue-trans';
      const existingStored = loadStoredAuthSession();
      saveStoredAuthSession({
        token: authToken,
        remember: existingStored?.remember ?? true,
        user: verifiedUser,
      });
      setLoggedUserId(verifiedUser.id);
      setLoggedUserTenantId(nextTenantScope);
      setUserRole(nextRole);
      setLoggedUserName(verifiedUser.name);
      setLoggedUserEmail(verifiedUser.email);
      if (verifiedUser.driverTrailerId) {
        setDriverTrailerId(verifiedUser.driverTrailerId);
      }
      if (nextTenantScope !== 'all') {
        setSuperAdminMode('TENANT');
        setActiveTenantId(nextTenantScope);
        try {
          localStorage.setItem('bluetrans_tenant_id_v1', nextTenantScope);
        } catch {
          // ignore
        }
      }
      setActiveTab((prev) => normalizeTabForRole(prev, nextRole));
      if (nextRole === 'ADMIN') {
        apiListUsers(authToken)
          .then((list) => {
            if (cancelled) return;
            setPendingInvitesCount(list.filter((u) => u.status === 'INVITED').length);
          })
          .catch(() => {
            // ignore
          });
      }
    });
    return () => {
      cancelled = true;
    };
  }, [authToken]);

  const [trailers, setTrailers] = usePersistentState<TrailerUnit[]>(
    TRAILERS_STORAGE_KEY,
    INITIAL_TRAILERS,
    (v): v is TrailerUnit[] =>
      Array.isArray(v) &&
      v.length >= INITIAL_TRAILERS.length &&
      v.every(
        (t) =>
          Boolean(t) &&
          typeof (t as TrailerUnit).id === 'string' &&
          Array.isArray((t as TrailerUnit).segments)
      )
  );
  const [unassignedOrders, setUnassignedOrders] = usePersistentState<
    CargoOrder[]
  >(
    UNASSIGNED_STORAGE_KEY,
    UNASSIGNED_ORDERS,
    (v): v is CargoOrder[] =>
      Array.isArray(v) &&
      v.every(
        (o) =>
          Boolean(o) &&
          typeof (o as CargoOrder).id === 'string' &&
          typeof (o as CargoOrder).client === 'string'
      )
  );
  const [proposals, setProposals] = usePersistentState<
    ClientShipmentProposal[]
  >(
    PROPOSALS_STORAGE_KEY,
    INITIAL_PROPOSALS,
    (v): v is ClientShipmentProposal[] => {
      if (!Array.isArray(v)) return false;
      let isStoredProd = false;
      try {
        isStoredProd = localStorage.getItem('bluetrans_production_mode_v1') === '1';
      } catch {
        // ignore
      }
      return (
        (v.length > 0 || isStoredProd) &&
        v.every(
          (p) =>
            Boolean(p) &&
            typeof (p as ClientShipmentProposal).id === 'string'
        )
      );
    }
  );
  const [planningCards, setPlanningCards] = usePersistentState<
    HourlyPlanningCard[]
  >(
    PLANNING_CARDS_STORAGE_KEY,
    INITIAL_HOURLY_CARDS,
    (v): v is HourlyPlanningCard[] =>
      Array.isArray(v) &&
      v.every(
        (c) =>
          Boolean(c) &&
          typeof (c as HourlyPlanningCard).id === 'string' &&
          typeof (c as HourlyPlanningCard).dayIndex === 'number' &&
          typeof (c as HourlyPlanningCard).hourSlot === 'string' &&
          typeof (c as HourlyPlanningCard).clientName === 'string'
      )
  );

  useEffect(() => {
    const seedFlagKey = 'bluetrans_planning_cards_bh67_seed_v2';
    try {
      if (localStorage.getItem(seedFlagKey)) {
        setPlanningCards((prev) => alignLegacySeedCardsToCurrentWeek(prev));
        return;
      }
      const seedIds = new Set(['card-16', 'card-17', 'card-18', 'card-19', 'card-20', 'card-21']);
      const extraSeedCards = INITIAL_HOURLY_CARDS.filter((c) => seedIds.has(c.id));
      if (extraSeedCards.length > 0) {
        setPlanningCards((prev) => {
          const existingIds = new Set(prev.map((c) => c.id));
          const toAdd = extraSeedCards.filter((c) => !existingIds.has(c.id));
          const normalized = prev.map((c) =>
            c.trailerId === 'BH 67 STS' && c.driverName === 'Popa Mircea'
              ? { ...c, driverName: 'Popa Ioan' }
              : c
          );
          return alignLegacySeedCardsToCurrentWeek(
            toAdd.length > 0 ? [...normalized, ...toAdd] : normalized
          );
        });
      }
      localStorage.setItem(seedFlagKey, '1');
    } catch {
      // ignore storage errors
    }
  }, [setPlanningCards]);
  const [activeLoads, setActiveLoads] = usePersistentState<ActiveLoadItem[]>(
    ACTIVE_LOADS_STORAGE_KEY,
    INITIAL_ACTIVE_LOADS,
    (v): v is ActiveLoadItem[] =>
      Array.isArray(v) &&
      v.every(
        (item) =>
          Boolean(item) &&
          typeof (item as ActiveLoadItem).id === 'string' &&
          typeof (item as ActiveLoadItem).client === 'string'
      )
  );
  const [selectedTrailerId, setSelectedTrailerId] =
    useState<string>('BH 67 STS');
  const [mobileMoreOpen, setMobileMoreOpen] = useState<boolean>(false);

  useEffect(() => {
    if (!mobileMoreOpen) return;
    document.body.classList.add('modal-scroll-locked');
    document.body.style.overflow = 'hidden';
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMobileMoreOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      document.body.classList.remove('modal-scroll-locked');
      document.body.style.overflow = '';
    };
  }, [mobileMoreOpen]);
  const [fleetJumpFilter, setFleetJumpFilter] =
    useState<FleetBoardExternalFilter | null>(null);
  const [ordersFocusNonce, setOrdersFocusNonce] = useState<number>(0);

  // Multi-Tenant SaaS + Server Persistence & Live Sync State
  const [activeTenantId, setActiveTenantId] = useState<string>(() => {
    if (
      initialSession.isAuthenticated &&
      initialSession.loggedUserTenantId &&
      initialSession.loggedUserTenantId !== 'all'
    ) {
      return initialSession.loggedUserTenantId;
    }
    try {
      return localStorage.getItem('bluetrans_tenant_id_v1') || 'blue-trans';
    } catch {
      return 'blue-trans';
    }
  });
  const [tenants, setTenants] = useState<TenantInfo[]>([]);
  const [activeTenant, setActiveTenant] = useState<TenantInfo | undefined>(undefined);
  useEffect(() => {
    applyTenantTheme(activeTenant?.primaryColor, undefined, theme);
  }, [activeTenant?.primaryColor, activeTenantId, theme]);
  const [swapScenarios, setSwapScenarios] = useState<TrailerSwapScenario[]>(
    TRAILER_SWAP_SCENARIOS
  );
  const [podFiles, setPodFiles] = useState<PodFileRecord[]>([]);
  const [tripDocs, setTripDocs] = useState<TripDocRecord[]>([]);
  const [driverPortalSecurity, setDriverPortalSecurity] = useState<DriverPortalSecurityConfig>({
    pinRequired: false,
    pinsByTrailer: {},
  });
  const [driverExpenses, setDriverExpenses] = usePersistentState<DriverExpenseRecord[]>(
    DRIVER_EXPENSES_STORAGE_KEY,
    [],
    (v): v is DriverExpenseRecord[] => Array.isArray(v)
  );
  const [offerLinks, setOfferLinks] = useState<OfferLinkRecord[]>([]);
  const [exchangeMatches, setExchangeMatches] = useState<SmartGroupageMatch[]>([]);
  const [outbox, setOutbox] = useState<OutboxEntry[]>([]);
  const [financeAlerts, setFinanceAlerts] = useState<FinanceAlertsSummary | null>(null);
  const [driverMessages, setDriverMessages] = useState<
    Record<string, Array<{ id: string; from: 'driver' | 'admin'; text: string; time: string }>>
  >({});
  const [driverCheckins, setDriverCheckins] = useState<Record<string, boolean>>({});
  const [integrationStatus, setIntegrationStatus] = useState<IntegrationStatusPayload | undefined>(
    undefined
  );
  const [productionMode, setProductionMode] = useState<boolean>(() => {
    try {
      return localStorage.getItem('bluetrans_production_mode_v1') === '1';
    } catch {
      return false;
    }
  });
  const [lastCargoTrackSyncAt, setLastCargoTrackSyncAt] = useState<string | undefined>(undefined);
  const [isSyncingCargoTrack, setIsSyncingCargoTrack] = useState(false);
  const [isScanningExchanges, setIsScanningExchanges] = useState(false);
  const [serverConflictBanner, setServerConflictBanner] = useState<string | null>(null);

  // Master Data Synced Per Tenant (Flotă, VIN-uri, Tehnic, Șoferi, Clienți, Facturi, UIT)
  const [fleetItems, setFleetItems] = useState<MasinileMeleItem[]>(() =>
    loadPersistedFleetItems()
  );
  const [deletedFleetPlates, setDeletedFleetPlates] = useState<string[]>(() =>
    loadDeletedFleetPlatesList()
  );
  const [fleetTechMap, setFleetTechMap] = useState<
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
  const [fleetVinsMap, setFleetVinsMap] = useState<Record<string, FleetVinPair>>(() => {
    try {
      const saved = localStorage.getItem('bluetrans_tms_fleet_vins_v3');
      if (saved) return { ...FLEET_VIN_DATABASE, ...JSON.parse(saved) };
    } catch {
      // ignore
    }
    return FLEET_VIN_DATABASE;
  });
  const [driversList, setDriversList] = useState<DriverDocumentRecord[]>(() => {
    try {
      const saved = localStorage.getItem(DRIVERS_DOCS_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch {
      // ignore
    }
    return buildDefaultDriverRecords(INITIAL_TRAILERS);
  });
  const [clientsList, setClientsList] = useState<SavedClientRecord[]>(() =>
    loadSavedClients()
  );
  const [invoices, setInvoices] = useState<InvoiceRecord[]>(INITIAL_INVOICES);
  const invoicedTripRefs = useMemo(() => {
    const set = new Set<string>();
    for (const inv of invoices) {
      if (
        inv.tripRef &&
        (inv.status === 'Achitată' || inv.status.startsWith('Emisă'))
      ) {
        set.add(inv.tripRef.trim().toUpperCase());
      }
    }
    return set;
  }, [invoices]);
  const [uitCodes, setUitCodes] = useState<Record<string, string>>(INITIAL_UIT_CODES);
  const masterSeedsRef = useRef<{
    fleet?: boolean;
    tech?: boolean;
    vins?: boolean;
    drivers?: boolean;
    clients?: boolean;
    invoices?: boolean;
  }>({});

  // Ascultă salvări locale venite din modalul Dossier sau ClientDropdownSelect
  useEffect(() => {
    const onFleetEvent = (ev: Event) => {
      const custom = ev as CustomEvent<{ silent?: boolean; items?: MasinileMeleItem[] }>;
      if (custom.detail?.silent) return;
      if (Array.isArray(custom.detail?.items)) {
        masterSeedsRef.current.fleet = true;
        setFleetItems(custom.detail.items);
      }
    };
    const onClientsEvent = (ev: Event) => {
      const custom = ev as CustomEvent<{ silent?: boolean }>;
      if (custom.detail?.silent) return;
      masterSeedsRef.current.clients = true;
      setClientsList(loadSavedClients());
    };
    window.addEventListener(FLEET_ITEMS_SYNC_EVENT, onFleetEvent);
    window.addEventListener(CLIENTS_DB_SYNC_EVENT, onClientsEvent);
    return () => {
      window.removeEventListener(FLEET_ITEMS_SYNC_EVENT, onFleetEvent);
      window.removeEventListener(CLIENTS_DB_SYNC_EVENT, onClientsEvent);
    };
  }, []);

  const serverRevRef = useRef<number>(0);
  const suppressSyncRef = useRef<boolean>(false);
  const serverHydratedRef = useRef<boolean>(false);
  const dedicatedEndpointInFlightRef = useRef<Promise<unknown> | null>(null);
  const unsavedLocalSyncRef = useRef<boolean>(false);

  const applyWorkspacePayload = useCallback((ws: TmsWorkspacePayload) => {
    suppressSyncRef.current = true;
    serverRevRef.current = ws.rev || 0;
    const nextProdMode = Boolean(ws.productionMode);
    setProductionMode(nextProdMode);
    try {
      localStorage.setItem('bluetrans_production_mode_v1', nextProdMode ? '1' : '0');
    } catch {
      // ignore
    }
    if (Array.isArray(ws.trailers) && (ws.trailers.length > 0 || nextProdMode)) {
      setTrailers(ws.trailers);
    }
    if (Array.isArray(ws.unassignedOrders)) setUnassignedOrders(ws.unassignedOrders);
    if (Array.isArray(ws.planningCards)) {
      setPlanningCards(alignLegacySeedCardsToCurrentWeek(ws.planningCards));
    }
    if (Array.isArray(ws.activeLoads) && (ws.activeLoads.length > 0 || nextProdMode)) {
      setActiveLoads(ws.activeLoads as unknown as ActiveLoadItem[]);
    }
    if (Array.isArray(ws.proposals) && (ws.proposals.length > 0 || nextProdMode)) {
      setProposals(ws.proposals);
    }
    if (Array.isArray(ws.swapScenarios) && (ws.swapScenarios.length > 0 || nextProdMode)) {
      setSwapScenarios(ws.swapScenarios);
    }
    if (Array.isArray(ws.podFiles)) setPodFiles(ws.podFiles);
    if (Array.isArray(ws.tripDocs)) setTripDocs(ws.tripDocs);
    if (ws.driverPortalSecurity) setDriverPortalSecurity(ws.driverPortalSecurity);
    if (Array.isArray(ws.driverExpenses)) setDriverExpenses(ws.driverExpenses);
    if (Array.isArray(ws.offerLinks)) setOfferLinks(ws.offerLinks);
    if (Array.isArray(ws.exchangeMatches)) setExchangeMatches(ws.exchangeMatches);
    if (Array.isArray(ws.outbox)) setOutbox(ws.outbox);
    if (ws.financeAlerts !== undefined) setFinanceAlerts(ws.financeAlerts || null);
    if (ws.driverMessages) setDriverMessages(ws.driverMessages);
    if (ws.driverCheckins) setDriverCheckins(ws.driverCheckins);
    if (ws.lastCargoTrackSyncAt) setLastCargoTrackSyncAt(ws.lastCargoTrackSyncAt);
    if (ws.integrationStatus) setIntegrationStatus(ws.integrationStatus);
    if (Array.isArray(ws.auditLog) && (ws.auditLog.length > 0 || nextProdMode)) {
      setAuditLog(ws.auditLog);
    }

    const srvSeeds = ws.masterSeeds || {};
    if (Array.isArray(ws.deletedFleetPlates)) {
      setDeletedFleetPlates(ws.deletedFleetPlates);
      saveDeletedFleetPlatesList(ws.deletedFleetPlates);
    }
    if (
      srvSeeds.fleet ||
      (Array.isArray(ws.fleetItems) &&
        (ws.fleetItems.length > 0 || (ws.deletedFleetPlates?.length ?? 0) > 0))
    ) {
      masterSeedsRef.current.fleet = true;
      const nextFleet = ws.fleetItems as unknown as MasinileMeleItem[];
      setFleetItems(nextFleet);
      savePersistedFleetItems(nextFleet, { silent: true });
    }
    if (
      ws.fleetTechMap &&
      (srvSeeds.tech || nextProdMode || Object.keys(ws.fleetTechMap).length > 0)
    ) {
      masterSeedsRef.current.tech = true;
      const nextTech = ws.fleetTechMap as unknown as Record<string, ExtendedFleetTechRecord>;
      setFleetTechMap(nextTech);
      try {
        localStorage.setItem(FLEET_TECH_STORAGE_KEY, JSON.stringify(nextTech));
      } catch {
        // ignore
      }
    }
    if (
      ws.fleetVinsMap &&
      (srvSeeds.vins || nextProdMode || Object.keys(ws.fleetVinsMap).length > 0)
    ) {
      masterSeedsRef.current.vins = true;
      const nextVins = ws.fleetVinsMap as unknown as Record<string, FleetVinPair>;
      setFleetVinsMap(nextVins);
      try {
        localStorage.setItem('bluetrans_tms_fleet_vins_v3', JSON.stringify(nextVins));
      } catch {
        // ignore
      }
    }
    if (
      Array.isArray(ws.driversDocs) &&
      (srvSeeds.drivers || nextProdMode || ws.driversDocs.length > 0)
    ) {
      masterSeedsRef.current.drivers = true;
      const nextDrivers = ws.driversDocs as unknown as DriverDocumentRecord[];
      setDriversList(nextDrivers);
      try {
        localStorage.setItem(DRIVERS_DOCS_STORAGE_KEY, JSON.stringify(nextDrivers));
      } catch {
        // ignore
      }
    }
    if (
      Array.isArray(ws.clients) &&
      (srvSeeds.clients || nextProdMode || ws.clients.length > 0)
    ) {
      masterSeedsRef.current.clients = true;
      const nextClients = ws.clients as unknown as SavedClientRecord[];
      setClientsList(nextClients);
      saveAllClientsToDb(nextClients, { silent: true });
    }
    if (
      Array.isArray(ws.invoices) &&
      (srvSeeds.invoices || nextProdMode || ws.invoices.length > 0)
    ) {
      masterSeedsRef.current.invoices = true;
      setInvoices(ws.invoices as unknown as InvoiceRecord[]);
    }
    if (ws.uitCodes && (nextProdMode || Object.keys(ws.uitCodes).length > 0)) {
      setUitCodes(ws.uitCodes);
    }

    serverHydratedRef.current = true;
    window.setTimeout(() => {
      suppressSyncRef.current = false;
    }, 60);
  }, [setTrailers, setUnassignedOrders, setPlanningCards, setActiveLoads, setProposals]);

  useEffect(() => {
    if (!authToken) {
      serverHydratedRef.current = false;
      return;
    }
    let cancelled = false;
    serverHydratedRef.current = false;

    const hydrate = async () => {
      try {
        const res = await apiGetTmsState(authToken, activeTenantId);
        if (cancelled || !res.ok) return;
        if (res.tenants) setTenants(res.tenants);
        if (res.tenant) setActiveTenant(res.tenant);
        if (res.workspace?.initialized) {
          const ws = res.workspace;
          const needsMasterBackfill =
            userRole !== 'SOFER' &&
            !ws.productionMode &&
            (!ws.masterSeeds?.fleet ||
              !ws.masterSeeds?.drivers ||
              !ws.masterSeeds?.clients ||
              !ws.masterSeeds?.invoices);
          if (needsMasterBackfill) {
            masterSeedsRef.current = {
              fleet: true,
              tech: true,
              vins: true,
              drivers: true,
              clients: true,
              invoices: true,
            };
            const saved = await apiSaveTmsState(
              authToken,
              activeTenantId,
              {
                fleetItems: ws.fleetItems?.length ? ws.fleetItems : fleetItems,
                deletedFleetPlates: ws.deletedFleetPlates?.length
                  ? ws.deletedFleetPlates
                  : deletedFleetPlates,
                fleetTechMap:
                  ws.fleetTechMap && Object.keys(ws.fleetTechMap).length
                    ? ws.fleetTechMap
                    : fleetTechMap,
                fleetVinsMap:
                  ws.fleetVinsMap && Object.keys(ws.fleetVinsMap).length
                    ? ws.fleetVinsMap
                    : fleetVinsMap,
                driversDocs: ws.driversDocs?.length ? ws.driversDocs : driversList,
                clients: ws.clients?.length ? ws.clients : clientsList,
                invoices: ws.invoices?.length ? ws.invoices : invoices,
                uitCodes:
                  ws.uitCodes && Object.keys(ws.uitCodes).length
                    ? ws.uitCodes
                    : uitCodes,
                masterSeeds: masterSeedsRef.current,
              },
              ws.rev,
              'backfill-master-data'
            );
            if (!cancelled && saved.workspace) {
              applyWorkspacePayload(saved.workspace);
            } else if (!cancelled) {
              applyWorkspacePayload(ws);
            }
          } else {
            applyWorkspacePayload(ws);
          }
        } else {
          masterSeedsRef.current = {
            fleet: true,
            tech: true,
            vins: true,
            drivers: true,
            clients: true,
            invoices: true,
          };
          const boot = await apiBootstrapTmsState(authToken, activeTenantId, {
            trailers: activeTenantId === 'blue-trans' ? trailers : INITIAL_TRAILERS.slice(0, 4),
            unassignedOrders: activeTenantId === 'blue-trans' ? unassignedOrders : UNASSIGNED_ORDERS.slice(0, 2),
            planningCards: activeTenantId === 'blue-trans' ? planningCards : INITIAL_HOURLY_CARDS.slice(0, 3),
            activeLoads,
            proposals: activeTenantId === 'blue-trans' ? proposals : INITIAL_PROPOSALS.slice(0, 2),
            swapScenarios: TRAILER_SWAP_SCENARIOS,
            fleetItems,
            deletedFleetPlates,
            fleetTechMap,
            fleetVinsMap,
            driversDocs: driversList,
            clients: clientsList,
            invoices,
            uitCodes,
            masterSeeds: masterSeedsRef.current,
            auditLog,
          });
          if (!cancelled && boot.ok && boot.workspace) {
            applyWorkspacePayload(boot.workspace);
          }
        }
      } catch {
        // Fallback offline/localStorage transparent
        serverHydratedRef.current = true;
      }
    };

    void hydrate();

    const unsubscribe = subscribeTmsEvents(authToken, activeTenantId, (ev) => {
      if (cancelled) return;
      const syncFromEvent = () => {
        if (cancelled) return;
        if (typeof ev.rev === 'number' && ev.rev <= serverRevRef.current) return;
        if (unsavedLocalSyncRef.current) return;
        void apiGetTmsState(authToken, activeTenantId).then((fresh) => {
          if (
            !cancelled &&
            !unsavedLocalSyncRef.current &&
            fresh.ok &&
            fresh.workspace?.initialized
          ) {
            applyWorkspacePayload(fresh.workspace);
          }
        });
      };
      if (dedicatedEndpointInFlightRef.current) {
        void dedicatedEndpointInFlightRef.current.finally(syncFromEvent);
      } else {
        syncFromEvent();
      }
    });

    return () => {
      cancelled = true;
      unsubscribe();
    };
  }, [authToken, activeTenantId]);

  useEffect(() => {
    if (!authToken || !serverHydratedRef.current || suppressSyncRef.current) return;
    if (userRole === 'SOFER') return;
    unsavedLocalSyncRef.current = true;
    const timer = window.setTimeout(async () => {
      if (suppressSyncRef.current) {
        unsavedLocalSyncRef.current = false;
        return;
      }
      if (dedicatedEndpointInFlightRef.current) {
        try {
          await dedicatedEndpointInFlightRef.current;
        } catch {
          // ignore
        }
      }
      const patchPayload = {
        trailers,
        unassignedOrders,
        planningCards,
        activeLoads,
        proposals,
        swapScenarios,
        fleetItems,
        deletedFleetPlates,
        fleetTechMap,
        fleetVinsMap,
        driversDocs: driversList,
        clients: clientsList,
        invoices,
        uitCodes,
        masterSeeds: masterSeedsRef.current,
        auditLog,
      };
      void apiSaveTmsState(
        authToken,
        activeTenantId,
        patchPayload,
        serverRevRef.current,
        'sync-ui'
      ).then((res) => {
        if (res.ok && res.workspace) {
          serverRevRef.current = res.workspace.rev;
          unsavedLocalSyncRef.current = false;
        } else if (res.conflict && res.workspace) {
          if (res.workspace.updatedBy === loggedUserName) {
            serverRevRef.current = res.workspace.rev;
            void apiSaveTmsState(
              authToken,
              activeTenantId,
              patchPayload,
              res.workspace.rev,
              'sync-ui-merge'
            ).then((retryRes) => {
              if (retryRes.ok && retryRes.workspace) {
                serverRevRef.current = retryRes.workspace.rev;
              }
              unsavedLocalSyncRef.current = false;
            });
          } else {
            unsavedLocalSyncRef.current = false;
            applyWorkspacePayload(res.workspace);
            setServerConflictBanner(
              'Date actualizate de alt dispecer în paralel — planul a fost sincronizat automat cu ultima versiune.'
            );
          }
        } else {
          unsavedLocalSyncRef.current = false;
        }
      });
    }, 650);
    return () => window.clearTimeout(timer);
  }, [
    authToken,
    userRole,
    activeTenantId,
    trailers,
    unassignedOrders,
    planningCards,
    activeLoads,
    proposals,
    swapScenarios,
    fleetItems,
    deletedFleetPlates,
    fleetTechMap,
    fleetVinsMap,
    driversList,
    clientsList,
    invoices,
    uitCodes,
    auditLog,
    applyWorkspacePayload,
  ]);

  const handleInspectTenant = (nextTenantId: string) => {
    if (!nextTenantId || loggedUserTenantId !== 'all') return;
    try {
      localStorage.setItem('bluetrans_tenant_id_v1', nextTenantId);
    } catch {
      // ignore
    }
    setActiveTenantId(nextTenantId);
    setSuperAdminMode('TENANT');
    setActiveTab((prev) => normalizeTabForRole(prev, userRole));
    const nextTen = tenants.find((t) => t.id === nextTenantId);
    setServerConflictBanner(`Mod suport Super-Admin · Spațiu activ: "${nextTen?.name || nextTenantId}".`);
  };

  const handleReturnToSuperAdmin = () => {
    if (loggedUserTenantId !== 'all') return;
    setServerConflictBanner(null);
    setSuperAdminMode('CONSOLE');
  };

  const handleAuthenticated = (
    user: AuthUserRecord,
    token: string,
    _remember: boolean
  ) => {
    const role = (user.role || 'ADMIN') as UserRoleType;
    const isSuper = Boolean(
      user.isSuperAdmin ||
      user.tenantId === 'all' ||
      user.id === 'usr-superadmin-1'
    );
    const userTenant =
      role === 'ADMIN' && isSuper
        ? 'all'
        : user.tenantId && user.tenantId !== 'all'
          ? user.tenantId
          : 'blue-trans';
    setAuthToken(token);
    setLoggedUserId(user.id);
    setLoggedUserTenantId(userTenant);
    setUserRole(role);
    setLoggedUserName(user.name);
    setLoggedUserEmail(user.email);
    setHasInviteQuery(false);
    if (user.driverTrailerId) {
      setDriverTrailerId(user.driverTrailerId);
    }
    if (userTenant === 'all') {
      setSuperAdminMode('CONSOLE');
    } else {
      setSuperAdminMode('TENANT');
      try {
        localStorage.setItem('bluetrans_tenant_id_v1', userTenant);
      } catch {
        // ignore
      }
      setActiveTenantId(userTenant);
    }
    setActiveTab(normalizeTabForRole('', role));
    setIsAuthenticated(true);
  };

  const handleLogout = () => {
    if (authToken) {
      void apiLogoutSession(authToken);
    }
    clearStoredAuthSession();
    clearFleetDocsDriverToken();
    setDriverPortalToken('');
    try {
      sessionStorage.removeItem(DRIVER_PORTAL_TOKEN_KEY);
      sessionStorage.removeItem('bluetrans_driver_pin_unlock_v1');
    } catch {
      // ignore
    }
    setAuthToken('');
    setLoggedUserId('');
    setLoggedUserTenantId('blue-trans');
    setSuperAdminMode('TENANT');
    setPendingInvitesCount(false ? 1 : 0);
    setIsAuthenticated(false);
  };

  const handleNavigate = (tab: string, trailerId?: string) => {
    if (tab === 'orders-unassigned') {
      setActiveTab('orders');
      setMobileMoreOpen(false);
      setOrdersFocusNonce(Date.now());
      return;
    }
    if (tab === 'fleet-expiring') {
      setFleetJumpFilter({
        filterKind: 'expiring',
        searchQuery: trailerId || '',
        sortBy: 'rca',
        nonce: Date.now(),
      });
      const sameTab = activeTab === 'fleet';
      setActiveTab('fleet');
      setMobileMoreOpen(false);
      window.scrollTo({
        top: 0,
        left: 0,
        behavior: sameTab ? 'smooth' : ('instant' as ScrollBehavior),
      });
      return;
    }
    if (tab === 'fleet') {
      setFleetJumpFilter({
        filterKind: 'all',
        searchQuery: trailerId || '',
        sortBy: 'default',
        nonce: Date.now(),
      });
      const sameTab = activeTab === 'fleet';
      setActiveTab('fleet');
      setMobileMoreOpen(false);
      window.scrollTo({
        top: 0,
        left: 0,
        behavior: sameTab ? 'smooth' : ('instant' as ScrollBehavior),
      });
      return;
    }
    const sameTab = activeTab === tab;
    setActiveTab(tab);
    setSidebarFinanceExpanded(tab === 'invoicing');
    setMobileMoreOpen(false);
    if (trailerId) {
      setSelectedTrailerId(trailerId);
      if (tab === 'driver') {
        setDriverTrailerId(trailerId);
      }
    }
    window.scrollTo({
      top: 0,
      left: 0,
      behavior: sameTab ? 'smooth' : ('instant' as ScrollBehavior),
    });
  };

  const handleFleetItemsChange = (
    nextItems: MasinileMeleItem[],
    auditReason?: string,
    plateDelta?: { removed?: string[]; restored?: string[] }
  ) => {
    masterSeedsRef.current.fleet = true;
    setFleetItems(nextItems);
    if (plateDelta?.removed?.length || plateDelta?.restored?.length) {
      setDeletedFleetPlates(loadDeletedFleetPlatesList());
    }
    if (auditReason) logAudit(auditReason);
  };

  const handleFleetTechMapChange = (
    next: Record<string, ExtendedFleetTechRecord>,
    auditReason?: string
  ) => {
    masterSeedsRef.current.tech = true;
    setFleetTechMap(next);
    if (auditReason) logAudit(auditReason);
  };

  const handleFleetVinsMapChange = (next: Record<string, FleetVinPair>) => {
    masterSeedsRef.current.vins = true;
    setFleetVinsMap(next);
  };

  const handleDriversListChange = (
    next: DriverDocumentRecord[],
    auditReason?: string
  ) => {
    masterSeedsRef.current.drivers = true;
    setDriversList(next);
    if (auditReason) logAudit(auditReason);
  };

  const handleClientsListChange = (
    next: SavedClientRecord[],
    auditReason?: string
  ) => {
    masterSeedsRef.current.clients = true;
    setClientsList(next);
    if (auditReason) logAudit(auditReason);
  };

  const handleInvoicesChange = (
    next: InvoiceRecord[],
    auditReason?: string
  ) => {
    masterSeedsRef.current.invoices = true;
    setInvoices(next);
    if (auditReason) logAudit(auditReason);
  };

  const handleImportOrders = (
    nextOrders: CargoOrder[],
    meta: { fileName: string; addedCount: number; updatedCount: number }
  ) => {
    setUnassignedOrders(nextOrders);
    logAudit(
      `Import comenzi din ${meta.fileName}: +${meta.addedCount} noi, ${meta.updatedCount} actualizate`
    );
  };

  const handleCreateDirectTrip = (payload: DirectTripPayload) => {
    const { card, fromCity, toCity, pallets, revenueEur } = payload;
    logAudit(
      `Cursă creată în Calendar (${WEEK_DAYS[card.dayIndex]?.short ?? 'LUN'} ${card.hourSlot}): ${card.clientName}, ${fromCity} → ${toCity}, ${card.ldm} LDM pe ${card.trailerId} (${revenueEur} €)`
    );

    const loadId = card.linkedLoadId || `LD-${Date.now().toString().slice(-5)}`;
    setActiveLoads((prev) => {
      if (prev.some((l) => l.id === loadId)) return prev;
      return [
        {
          id: loadId,
          client: card.clientName,
          route: `${fromCity} → ${toCity}`,
          cargoDesc: `${pallets} pal · Grupaj Frigo`,
          ldm: card.ldm,
          weightTons: card.weightTons,
          pallets,
          ...(card.palletType ? { palletType: card.palletType } : {}),
          ...(card.colli !== undefined ? { colli: card.colli } : {}),
          ...(card.tempMin !== undefined ? { tempMin: card.tempMin } : {}),
          ...(card.tempMax !== undefined ? { tempMax: card.tempMax } : {}),
          ...(card.stackable !== undefined ? { stackable: card.stackable } : {}),
          ...(card.palletExchange !== undefined ? { palletExchange: card.palletExchange } : {}),
          ...(card.loadingRef ? { loadingRef: card.loadingRef } : {}),
          ...(card.deliveryRef ? { deliveryRef: card.deliveryRef } : {}),
          ...(card.crossingInfo ? { crossingInfo: card.crossingInfo } : {}),
          ...(card.subcontractorInfo ? { subcontractorInfo: card.subcontractorInfo } : {}),
          pickupAddress: card.pickupAddress,
          deliveryAddress: card.deliveryAddress,
          clientRef: card.clientRef,
          ...(card.deliveryDeadline ? { deliveryDeadline: card.deliveryDeadline } : {}),
          ...pickOrderWoopExtras(card),
          temp: `${card.tempCelsius > 0 ? `+${card.tempCelsius}` : card.tempCelsius}°C`,
          trailerId: card.trailerId,
          status: 'Planificată',
          cmrStatus: 'CMR Activ',
          revenueEur,
        },
        ...prev,
      ];
    });

    setTrailers((prev) =>
      prev.map((t) => {
        if (t.id !== card.trailerId) return t;
        const newOccupied = Math.min(
          t.totalLdm,
          +(t.occupiedLdm + card.ldm).toFixed(1)
        );
        const newFree = Math.max(0, +(t.totalLdm - newOccupied).toFixed(1));
        return {
          ...t,
          occupiedLdm: newOccupied,
          freeLdm: newFree,
          currentWeightTons: +(t.currentWeightTons + card.weightTons).toFixed(1),
        };
      })
    );
  };

  const releaseCardFromTrailers = (
    prevTrailers: TrailerUnit[],
    existing: HourlyPlanningCard,
    loadIdToRemove?: string
  ): TrailerUnit[] => {
    const trailerKey = extractNormalizedPlate(existing.trailerId);
    const cardLdm = Math.max(0, Number(existing.ldm) || 0);
    const cardTons = Math.max(0, Number(existing.weightTons) || 0);
    const orderNeedle = (loadIdToRemove || existing.clientName || '').trim().toLowerCase();
    const proposalClientNeedle =
      loadIdToRemove?.startsWith('OFT-') && existing.clientName
        ? existing.clientName.trim().toLowerCase()
        : '';
    const matchesSegmentEntry = (entry: string) => {
      const lower = entry.toLowerCase();
      return (
        (Boolean(orderNeedle) && lower.includes(orderNeedle)) ||
        (Boolean(proposalClientNeedle) && lower.includes(proposalClientNeedle))
      );
    };

    return prevTrailers.map((t) => {
      const matchesTrailer =
        t.id === existing.trailerId ||
        (Boolean(trailerKey) && extractNormalizedPlate(t.id) === trailerKey);
      if (!matchesTrailer) return t;

      const nextOccupied = Math.max(0, +(t.occupiedLdm - cardLdm).toFixed(1));
      const nextFree = Math.max(0, +(t.totalLdm - nextOccupied).toFixed(1));
      const nextWeight = Math.max(0, +(t.currentWeightTons - cardTons).toFixed(1));

      const startIdx = orderNeedle
        ? t.segments.findIndex((seg) => seg.loadingOrders.some(matchesSegmentEntry))
        : -1;
      let endIdx = startIdx;
      if (startIdx >= 0) {
        for (let k = startIdx; k < t.segments.length; k++) {
          if (t.segments[k].unloadingOrders.some(matchesSegmentEntry)) {
            endIdx = k;
            break;
          }
        }
      }

      const nextSegments =
        startIdx >= 0
          ? t.segments.map((seg, idx) => {
              if (idx < startIdx || idx > endIdx) return seg;
              const segNextOcc = Math.max(0, +(seg.occupiedLdm - cardLdm).toFixed(1));
              const delta = Math.max(0, +(seg.occupiedLdm - segNextOcc).toFixed(1));
              let z1Next = seg.zone1OccupiedLdm;
              let z2Next = seg.zone2OccupiedLdm;
              if (existing.tempCelsius < 0) {
                const z1Sub = Math.min(seg.zone1OccupiedLdm, delta);
                z1Next = +(seg.zone1OccupiedLdm - z1Sub).toFixed(1);
                z2Next = Math.max(0, +(seg.zone2OccupiedLdm - (delta - z1Sub)).toFixed(1));
              } else {
                const z2Sub = Math.min(seg.zone2OccupiedLdm, delta);
                z2Next = +(seg.zone2OccupiedLdm - z2Sub).toFixed(1);
                z1Next = Math.max(0, +(seg.zone1OccupiedLdm - (delta - z2Sub)).toFixed(1));
              }
              return {
                ...seg,
                occupiedLdm: segNextOcc,
                zone1OccupiedLdm: z1Next,
                zone2OccupiedLdm: z2Next,
                payloadTons: Math.max(0, +(seg.payloadTons - cardTons).toFixed(1)),
                loadingOrders: seg.loadingOrders.filter((entry) => !matchesSegmentEntry(entry)),
                unloadingOrders: seg.unloadingOrders.filter((entry) => !matchesSegmentEntry(entry)),
              };
            })
          : t.segments;

      return {
        ...t,
        occupiedLdm: nextOccupied,
        freeLdm: nextFree,
        currentWeightTons: nextWeight,
        segments: nextSegments,
      };
    });
  };

  const handleDeletePlanningCard = (cardId: string, linkedLoadId?: string) => {
    const existing = planningCards.find((c) => c.id === cardId);
    const loadIdToRemove = linkedLoadId || existing?.linkedLoadId;
    if (existing) {
      logAudit(
        `Cursă ștearsă din Calendar: ${existing.clientName} (${existing.routeLabel}, ${existing.ldm} LDM)`
      );
      setTrailers((prev) => releaseCardFromTrailers(prev, existing, loadIdToRemove));
    }
    setPlanningCards((prev) => prev.filter((c) => c.id !== cardId));
    if (loadIdToRemove) {
      setActiveLoads((prev) => prev.filter((l) => l.id !== loadIdToRemove));
    }
  };

  const pickOrderWoopExtras = (src: {
    orderKind?: OrderDirectionKind;
    loadType?: OrderLoadType;
    tariffMode?: OrderTariffMode;
    ratePerKm?: number;
    routeKm?: number;
    dislocationKm?: number;
    currency?: 'EUR' | 'RON';
    vatPct?: number;
    paymentTermDays?: number;
    dispatcherName?: string;
    orderNotes?: string;
    extraPickups?: OrderStopPoint[];
    extraDeliveries?: OrderStopPoint[];
    primaryDeliveryCargo?: OrderStopCargoSplit;
    estimatedCostEur?: number;
    deviationHours?: number;
    loadingDate?: string;
    loadingWindow?: string;
    deliveryDeadline?: string;
    workflowStatus?: OrderWorkflowStatus;
  }) => ({
    ...(src.orderKind ? { orderKind: src.orderKind } : {}),
    ...(src.loadType ? { loadType: src.loadType } : {}),
    ...(src.tariffMode ? { tariffMode: src.tariffMode } : {}),
    ...(src.ratePerKm !== undefined ? { ratePerKm: src.ratePerKm } : {}),
    ...(src.routeKm !== undefined ? { routeKm: src.routeKm } : {}),
    ...(src.dislocationKm !== undefined ? { dislocationKm: src.dislocationKm } : {}),
    ...(src.currency ? { currency: src.currency } : {}),
    ...(src.vatPct !== undefined ? { vatPct: src.vatPct } : {}),
    ...(src.paymentTermDays !== undefined ? { paymentTermDays: src.paymentTermDays } : {}),
    ...(src.dispatcherName ? { dispatcherName: src.dispatcherName } : {}),
    ...(src.orderNotes ? { orderNotes: src.orderNotes } : {}),
    ...(src.extraPickups?.length ? { extraPickups: src.extraPickups } : {}),
    ...(src.extraDeliveries?.length ? { extraDeliveries: src.extraDeliveries } : {}),
    ...(src.primaryDeliveryCargo ? { primaryDeliveryCargo: src.primaryDeliveryCargo } : {}),
    ...(src.estimatedCostEur !== undefined ? { estimatedCostEur: src.estimatedCostEur } : {}),
    ...(src.deviationHours !== undefined ? { deviationHours: src.deviationHours } : {}),
    ...(src.loadingDate ? { loadingDate: src.loadingDate } : {}),
    ...(src.loadingWindow ? { loadingWindow: src.loadingWindow } : {}),
    ...(src.deliveryDeadline ? { deliveryDeadline: src.deliveryDeadline } : {}),
    ...(src.workflowStatus ? { workflowStatus: src.workflowStatus } : {}),
  });

  const buildWarehouseOrderFromCard = (
    card: HourlyPlanningCard,
    opts?: {
      warehouseLocation?: string;
      warehouseTrailerId?: string;
      warehouseNote?: string;
    }
  ): CargoOrder => {
    const routeParts = card.routeLabel.split('→').map((s) => s.trim());
    const fromCity = routeParts[0] || card.pickupAddress || 'Depozit';
    const toCity = routeParts[1] || card.deliveryAddress || 'Destinație';
    const orderId = card.linkedLoadId || `DEP-${card.id.replace(/[^a-zA-Z0-9]/g, '').slice(-6).toUpperCase()}`;
    const palletsEst = card.pallets ?? Math.max(1, Math.round(card.ldm * 2.5));
    const dayMeta =
      getPlanningWeekMeta(card.weekOffset ?? 0, getRomaniaZonedNow()).days[card.dayIndex] ||
      WEEK_DAYS[card.dayIndex];
    return {
      id: orderId,
      client: card.clientName,
      fromCity,
      fromCountry: 'RO',
      toCity,
      toCountry: 'EU',
      ldm: card.ldm,
      weightTons: card.weightTons,
      pallets: palletsEst,
      tempReq: card.tempCelsius,
      tempZone: card.tempCelsius < 0 ? 'Zona 1 (Față)' : 'Zona 2 (Spate)',
      revenueEur: card.revenueEur ?? Math.round(card.ldm * 210 + 180),
      status: 'În depozit',
      warehouseLocation: opts?.warehouseLocation?.trim() || 'Depozit Oradea (Blue Trans)',
      ...(opts?.warehouseTrailerId?.trim() ? { warehouseTrailerId: opts.warehouseTrailerId.trim() } : {}),
      ...(opts?.warehouseNote?.trim() ? { warehouseNote: opts.warehouseNote.trim() } : {}),
      warehouseMovedAt: new Date().toISOString(),
      loadingWindow: dayMeta ? `${dayMeta.label} (${dayMeta.date}) ${card.hourSlot}` : card.hourSlot,
      deliveryDeadline: 'Re-alocare din depozit',
      stackable: Boolean(card.stackable),
      palletExchange: Boolean(card.palletExchange),
      ...(card.pickupAddress ? { pickupAddress: card.pickupAddress } : {}),
      ...(card.deliveryAddress ? { deliveryAddress: card.deliveryAddress } : {}),
      ...(card.clientRef ? { clientRef: card.clientRef } : {}),
      ...(card.palletType ? { palletType: card.palletType } : {}),
      ...(card.colli !== undefined ? { colli: card.colli } : {}),
      ...(card.tempMin !== undefined ? { tempMin: card.tempMin } : {}),
      ...(card.tempMax !== undefined ? { tempMax: card.tempMax } : {}),
      ...(card.loadingRef ? { loadingRef: card.loadingRef } : {}),
      ...(card.deliveryRef ? { deliveryRef: card.deliveryRef } : {}),
      ...(card.crossingInfo ? { crossingInfo: card.crossingInfo } : {}),
      ...(card.subcontractorInfo ? { subcontractorInfo: card.subcontractorInfo } : {}),
      ...pickOrderWoopExtras(card),
    };
  };

  const handleMovePlanningCardToWarehouse = (
    cardId: string,
    opts?: {
      warehouseLocation?: string;
      warehouseTrailerId?: string;
      warehouseNote?: string;
    }
  ) => {
    const existing = planningCards.find((c) => c.id === cardId);
    if (!existing) return;
    const loadIdToRemove = existing.linkedLoadId;
    const warehouseOrder = buildWarehouseOrderFromCard(existing, opts);

    setTrailers((prev) => releaseCardFromTrailers(prev, existing, loadIdToRemove));
    setPlanningCards((prev) => prev.filter((c) => c.id !== cardId));
    if (loadIdToRemove) {
      setActiveLoads((prev) => prev.filter((l) => l.id !== loadIdToRemove));
    }
    setUnassignedOrders((prev) => [
      warehouseOrder,
      ...prev.filter((o) => o.id !== warehouseOrder.id),
    ]);

    const extraTr = warehouseOrder.warehouseTrailerId
      ? ` · Remorcă garaj: ${warehouseOrder.warehouseTrailerId}`
      : '';
    logAudit(
      `Marfă mutată în Depozit (${warehouseOrder.warehouseLocation}${extraTr}): ${existing.clientName} (${existing.routeLabel}, ${existing.ldm} LDM)`
    );
  };

  const handleMoveOrderToWarehouse = (
    orderId: string,
    opts?: {
      warehouseLocation?: string;
      warehouseTrailerId?: string;
      warehouseNote?: string;
    }
  ) => {
    const existingUnassigned = unassignedOrders.find((o) => o.id === orderId);
    if (existingUnassigned) {
      const loc = opts?.warehouseLocation?.trim() || existingUnassigned.warehouseLocation || 'Depozit Oradea (Blue Trans)';
      const whTr = opts?.warehouseTrailerId?.trim() || existingUnassigned.warehouseTrailerId;
      const whNote = opts?.warehouseNote?.trim() || existingUnassigned.warehouseNote;
      setUnassignedOrders((prev) =>
        prev.map((o) =>
          o.id === orderId
            ? {
                ...o,
                status: 'În depozit',
                warehouseLocation: loc,
                ...(whTr ? { warehouseTrailerId: whTr } : { warehouseTrailerId: undefined }),
                ...(whNote ? { warehouseNote: whNote } : {}),
                warehouseMovedAt: new Date().toISOString(),
              }
            : o
        )
      );
      logAudit(`Comanda ${orderId} (${existingUnassigned.client}) mutată în ${loc}`);
      return;
    }

    const linkedCard = planningCards.find((c) => c.linkedLoadId === orderId);
    if (linkedCard) {
      handleMovePlanningCardToWarehouse(linkedCard.id, opts);
      return;
    }

    const activeLoad = activeLoads.find((l) => l.id === orderId);
    if (!activeLoad) return;
    const routeParts = activeLoad.route.split('→').map((s) => s.trim());
    const parsedTemp = parseFloat(String(activeLoad.temp || '').replace(',', '.'));
    const warehouseOrder: CargoOrder = {
      id: activeLoad.id,
      client: activeLoad.client,
      fromCity: routeParts[0]?.replace(/\s*\([A-Z]{2,3}\)\s*$/, '') || 'Depozit',
      fromCountry: 'RO',
      toCity: routeParts[1]?.replace(/\s*\([A-Z]{2,3}\)\s*$/, '') || 'Destinație',
      toCountry: 'EU',
      ldm: activeLoad.ldm,
      weightTons: activeLoad.weightTons,
      pallets: activeLoad.pallets ?? Math.max(1, Math.round(activeLoad.ldm * 2.5)),
      tempReq: Number.isFinite(parsedTemp) ? parsedTemp : 4,
      tempZone: Number.isFinite(parsedTemp) && parsedTemp < 0 ? 'Zona 1 (Față)' : 'Zona 2 (Spate)',
      revenueEur: activeLoad.revenueEur,
      status: 'În depozit',
      warehouseLocation: opts?.warehouseLocation?.trim() || 'Depozit Oradea (Blue Trans)',
      ...(opts?.warehouseTrailerId?.trim() ? { warehouseTrailerId: opts.warehouseTrailerId.trim() } : {}),
      ...(opts?.warehouseNote?.trim() ? { warehouseNote: opts.warehouseNote.trim() } : {}),
      warehouseMovedAt: new Date().toISOString(),
      loadingWindow: 'Stocare depozit',
      deliveryDeadline: 'Re-alocare din depozit',
      stackable: Boolean(activeLoad.stackable),
      palletExchange: Boolean(activeLoad.palletExchange),
      ...(activeLoad.pickupAddress ? { pickupAddress: activeLoad.pickupAddress } : {}),
      ...(activeLoad.deliveryAddress ? { deliveryAddress: activeLoad.deliveryAddress } : {}),
      ...(activeLoad.clientRef ? { clientRef: activeLoad.clientRef } : {}),
      ...(activeLoad.palletType ? { palletType: activeLoad.palletType } : {}),
      ...(activeLoad.colli !== undefined ? { colli: activeLoad.colli } : {}),
      ...(activeLoad.tempMin !== undefined ? { tempMin: activeLoad.tempMin } : {}),
      ...(activeLoad.tempMax !== undefined ? { tempMax: activeLoad.tempMax } : {}),
      ...(activeLoad.loadingRef ? { loadingRef: activeLoad.loadingRef } : {}),
      ...(activeLoad.deliveryRef ? { deliveryRef: activeLoad.deliveryRef } : {}),
      ...(activeLoad.crossingInfo ? { crossingInfo: activeLoad.crossingInfo } : {}),
      ...(activeLoad.subcontractorInfo ? { subcontractorInfo: activeLoad.subcontractorInfo } : {}),
      ...pickOrderWoopExtras(activeLoad),
    };
    setActiveLoads((prev) => prev.filter((l) => l.id !== orderId));
    setUnassignedOrders((prev) => [warehouseOrder, ...prev.filter((o) => o.id !== orderId)]);
    logAudit(`Partida ${orderId} (${activeLoad.client}) mutată în Depozit (${warehouseOrder.warehouseLocation})`);
  };

  const handleReassignCardTrailer = (
    cardId: string,
    oldTrailerId: string,
    newTrailerId: string,
    ldm: number,
    weightTons: number
  ) => {
    const oldKey = extractNormalizedPlate(oldTrailerId);
    const newKey = extractNormalizedPlate(newTrailerId);
    if (!newKey || oldKey === newKey) return;

    const card = planningCards.find((c) => c.id === cardId);
    const transferLdm = Math.max(0, Number(ldm) || 0);
    const transferTons = Math.max(0, Number(weightTons) || 0);

    setTrailers((prev) =>
      prev.map((t) => {
        const key = extractNormalizedPlate(t.id);
        if (key && key === oldKey) {
          const nextOcc = Math.max(0, +(t.occupiedLdm - transferLdm).toFixed(1));
          return {
            ...t,
            occupiedLdm: nextOcc,
            freeLdm: Math.max(0, +(t.totalLdm - nextOcc).toFixed(1)),
            currentWeightTons: Math.max(0, +(t.currentWeightTons - transferTons).toFixed(1)),
          };
        }
        if (key && key === newKey) {
          const nextOcc = Math.min(t.totalLdm, +(t.occupiedLdm + transferLdm).toFixed(1));
          return {
            ...t,
            occupiedLdm: nextOcc,
            freeLdm: Math.max(0, +(t.totalLdm - nextOcc).toFixed(1)),
            currentWeightTons: +(t.currentWeightTons + transferTons).toFixed(1),
          };
        }
        return t;
      })
    );

    if (card?.linkedLoadId) {
      setActiveLoads((prev) =>
        prev.map((l) =>
          l.id === card.linkedLoadId ? { ...l, trailerId: newTrailerId } : l
        )
      );
    }

    logAudit(
      `Partida ${card?.clientName || cardId} reasignată: ${oldTrailerId} → ${newTrailerId} (${transferLdm} LDM)`
    );
  };

  const handleUpdateCardSync = (updatedCard: HourlyPlanningCard) => {
    const loadId = updatedCard.linkedLoadId;
    if (!loadId) return;
    const formattedTemp = `${updatedCard.tempCelsius > 0 ? `+${updatedCard.tempCelsius}` : updatedCard.tempCelsius}°C`;
    const nextWf = updatedCard.workflowStatus;
    setActiveLoads((prev) =>
      prev.map((l) => {
        if (l.id !== loadId) return l;
        const prevTempNum = parseFloat(String(l.temp || '').replace(',', '.'));
        const nextTemp =
          Number.isFinite(prevTempNum) && prevTempNum === updatedCard.tempCelsius
            ? l.temp
            : formattedTemp;
        const nextStatus: ActiveLoadItem['status'] =
          nextWf === 'FINALIZAT' || nextWf === 'FACTURAT' || updatedCard.completed
            ? 'Finalizată'
            : nextWf === 'DESCARCAT'
              ? 'Descărcare'
              : nextWf === 'PLANIFICAT' && l.status === 'Finalizată'
                ? 'Planificată'
                : l.status;
        return {
          ...l,
          ...(updatedCard.routeLabel ? { route: updatedCard.routeLabel } : {}),
          ldm: updatedCard.ldm,
          weightTons: updatedCard.weightTons,
          pickupAddress: updatedCard.pickupAddress,
          deliveryAddress: updatedCard.deliveryAddress,
          clientRef: updatedCard.clientRef,
          pallets: updatedCard.pallets,
          palletType: updatedCard.palletType,
          colli: updatedCard.colli,
          tempMin: updatedCard.tempMin,
          tempMax: updatedCard.tempMax,
          stackable: updatedCard.stackable,
          palletExchange: updatedCard.palletExchange,
          loadingRef: updatedCard.loadingRef,
          deliveryRef: updatedCard.deliveryRef,
          crossingInfo: updatedCard.crossingInfo,
          subcontractorInfo: updatedCard.subcontractorInfo,
          ...pickOrderWoopExtras(updatedCard),
          status: nextStatus,
          temp: nextTemp,
        };
      })
    );
  };

  const handleUpdateActiveLoadSync = (updatedLoad: ActiveLoadItem) => {
    const parsedTemp = parseFloat(String(updatedLoad.temp || '').replace(',', '.'));
    const nextWf = updatedLoad.workflowStatus;
    setPlanningCards((prev) =>
      prev.map((c) => {
        if (c.linkedLoadId !== updatedLoad.id) return c;
        const nextCompleted =
          nextWf !== undefined
            ? nextWf === 'FINALIZAT' || nextWf === 'FACTURAT'
            : updatedLoad.status === 'Finalizată'
              ? true
              : c.completed;
        return {
          ...c,
          ...(updatedLoad.route ? { routeLabel: updatedLoad.route } : {}),
          ldm: updatedLoad.ldm,
          weightTons: updatedLoad.weightTons,
          pickupAddress: updatedLoad.pickupAddress,
          deliveryAddress: updatedLoad.deliveryAddress,
          clientRef: updatedLoad.clientRef,
          pallets: updatedLoad.pallets,
          palletType: updatedLoad.palletType,
          colli: updatedLoad.colli,
          tempMin: updatedLoad.tempMin,
          tempMax: updatedLoad.tempMax,
          stackable: updatedLoad.stackable,
          palletExchange: updatedLoad.palletExchange,
          loadingRef: updatedLoad.loadingRef,
          deliveryRef: updatedLoad.deliveryRef,
          crossingInfo: updatedLoad.crossingInfo,
          subcontractorInfo: updatedLoad.subcontractorInfo,
          ...pickOrderWoopExtras(updatedLoad),
          ...(nextCompleted !== undefined ? { completed: nextCompleted } : {}),
          ...(Number.isFinite(parsedTemp) ? { tempCelsius: parsedTemp } : {}),
        };
      })
    );
  };

  const handleCreateOrder = (
    newOrder: CargoOrder,
    directAllocation?: DirectOrderAllocation
  ) => {
    if (directAllocation) {
      const { trailerId, tractorPlate, dayIndex, hourSlot, weekOffset = 0 } =
        directAllocation;
      const trKnown = trailers.find((t) => t.id === trailerId);
      const roNow = getRomaniaZonedNow();
      const requestedWeek = getPlanningWeekMeta(weekOffset, roNow);
      const rawDay = Math.min(6, Math.max(0, dayIndex));
      const requestedDayMeta = requestedWeek.days[rawDay];
      const resolvedSlot =
        requestedDayMeta &&
          !isPlanningSlotInPast(requestedDayMeta.isoDate, hourSlot, roNow)
          ? {
            weekOffset,
            dayIndex: rawDay,
            hourSlot,
            isoDate: requestedDayMeta.isoDate,
          }
          : findFirstFuturePlanningSlot({
            weekOffset,
            preferredDayIndex: rawDay,
            preferredHourSlot: hourSlot,
            zdtNow: roNow,
          });
      const resolvedDayMeta =
        getPlanningWeekMeta(resolvedSlot.weekOffset, roNow).days[
        resolvedSlot.dayIndex
        ] || WEEK_DAYS[resolvedSlot.dayIndex];
      logAudit(
        `Cursă nouă ${newOrder.id} alocată direct (${resolvedDayMeta.short} ${resolvedDayMeta.date} ${resolvedSlot.hourSlot}): ${newOrder.client}, ${newOrder.fromCity} → ${newOrder.toCity}, ${newOrder.ldm} LDM pe ${trailerId}`
      );

      setActiveLoads((prev) => [
        {
          id: newOrder.id,
          client: newOrder.client,
          route: `${newOrder.fromCity} (${formatCountryBadge(newOrder.fromCountry)}) → ${newOrder.toCity} (${formatCountryBadge(newOrder.toCountry)})`,
          cargoDesc: `${newOrder.pallets} pal · Grupaj Frigo`,
          ldm: newOrder.ldm,
          weightTons: newOrder.weightTons,
          pallets: newOrder.pallets,
          ...(newOrder.palletType ? { palletType: newOrder.palletType } : {}),
          ...(newOrder.colli !== undefined ? { colli: newOrder.colli } : {}),
          ...(newOrder.tempMin !== undefined ? { tempMin: newOrder.tempMin } : {}),
          ...(newOrder.tempMax !== undefined ? { tempMax: newOrder.tempMax } : {}),
          stackable: newOrder.stackable,
          palletExchange: newOrder.palletExchange,
          ...(newOrder.loadingRef ? { loadingRef: newOrder.loadingRef } : {}),
          ...(newOrder.deliveryRef ? { deliveryRef: newOrder.deliveryRef } : {}),
          ...(newOrder.crossingInfo ? { crossingInfo: newOrder.crossingInfo } : {}),
          ...(newOrder.subcontractorInfo ? { subcontractorInfo: newOrder.subcontractorInfo } : {}),
          ...pickOrderWoopExtras(newOrder),
          pickupAddress: newOrder.pickupAddress,
          deliveryAddress: newOrder.deliveryAddress,
          clientRef: newOrder.clientRef,
          temp: `${newOrder.tempReq > 0 ? `+${newOrder.tempReq}` : newOrder.tempReq}°C`,
          trailerId,
          status: 'Planificată',
          cmrStatus: 'CMR Activ',
          revenueEur: newOrder.revenueEur,
        },
        ...prev,
      ]);

      setPlanningCards((prev) => {
        const card: HourlyPlanningCard = {
          id: `card-ord-${newOrder.id}`,
          weekOffset: resolvedSlot.weekOffset,
          isoDate: resolvedSlot.isoDate,
          dayIndex: resolvedSlot.dayIndex,
          hourSlot: resolvedSlot.hourSlot,
          clientName: newOrder.client,
          ldm: newOrder.ldm,
          weightTons: newOrder.weightTons,
          cargoSpec: `Grupaj: ${newOrder.pallets} pal · ${newOrder.tempZone}`,
          routeLabel: `${newOrder.fromCity.split(',')[0].trim()} → ${newOrder.toCity.split(',')[0].trim()}`,
          kmDist: buildRoadDistanceWithDetourLabel(
            newOrder.fromCity,
            newOrder.toCity,
            0,
            newOrder.pickupAddress,
            newOrder.deliveryAddress
          ),
          tempCelsius: newOrder.tempReq,
          trailerId,
          driverName: trKnown ? trKnown.driver1.name : '—',
          tractorPlate:
            tractorPlate ||
            (trKnown ? trKnown.tractorId.split(' (')[0] : undefined),
          colorTheme: 'blue',
          revenueEur: newOrder.revenueEur,
          linkedLoadId: newOrder.id,
          pallets: newOrder.pallets,
          ...(newOrder.palletType ? { palletType: newOrder.palletType } : {}),
          ...(newOrder.colli !== undefined ? { colli: newOrder.colli } : {}),
          ...(newOrder.tempMin !== undefined ? { tempMin: newOrder.tempMin } : {}),
          ...(newOrder.tempMax !== undefined ? { tempMax: newOrder.tempMax } : {}),
          stackable: newOrder.stackable,
          palletExchange: newOrder.palletExchange,
          ...(newOrder.loadingRef ? { loadingRef: newOrder.loadingRef } : {}),
          ...(newOrder.deliveryRef ? { deliveryRef: newOrder.deliveryRef } : {}),
          ...(newOrder.crossingInfo ? { crossingInfo: newOrder.crossingInfo } : {}),
          ...(newOrder.subcontractorInfo ? { subcontractorInfo: newOrder.subcontractorInfo } : {}),
          ...pickOrderWoopExtras(newOrder),
          pickupAddress: newOrder.pickupAddress,
          deliveryAddress: newOrder.deliveryAddress,
          clientRef: newOrder.clientRef,
        };
        return [...prev, card];
      });

      setTrailers((prev) =>
        prev.map((t) => {
          if (t.id !== trailerId) return t;
          const evaluation = evaluateAllocation(t, newOrder);
          const applied = applyAllocation(t, newOrder, evaluation);
          if (applied) return applied;
          const newOccupied = Math.min(
            t.totalLdm,
            +(t.occupiedLdm + newOrder.ldm).toFixed(1)
          );
          const newFree = Math.max(0, +(t.totalLdm - newOccupied).toFixed(1));
          return {
            ...t,
            occupiedLdm: newOccupied,
            freeLdm: newFree,
            currentWeightTons: +(
              t.currentWeightTons + newOrder.weightTons
            ).toFixed(1),
          };
        })
      );
      return;
    }

    logAudit(
      newOrder.status === 'În depozit'
        ? `Comandă ${newOrder.id} plasată în Depozit (${newOrder.warehouseLocation || 'Depozit Oradea'}): ${newOrder.client}, ${newOrder.fromCity} → ${newOrder.toCity}, ${newOrder.ldm} LDM`
        : `Comandă nouă în așteptare ${newOrder.id}: ${newOrder.client}, ${newOrder.fromCity} → ${newOrder.toCity}, ${newOrder.ldm} LDM`
    );
    setUnassignedOrders((prev) => [newOrder, ...prev]);
  };

  // Handler for Drag & Drop / Quick Assign in Planning 7 Days, Dashboard & Trip Wizard
  const handleAssignOrderToTrailer = (
    orderId: string,
    trailerId: string,
    targetDayIndex?: number,
    targetHourSlot?: string,
    targetWeekOffset?: number,
    tripOptions?: {
      createNewTrip?: boolean;
      tractorPlate?: string;
      driverName?: string;
    }
  ) => {
    const order = unassignedOrders.find((o) => o.id === orderId);
    if (!order) return;
    const isCreatingNewTrip = Boolean(tripOptions?.createNewTrip);
    logAudit(
      isCreatingNewTrip
        ? `Trip nou creat pentru ${order.id} (${order.fromCity} → ${order.toCity}, ${order.ldm} LDM) pe ${trailerId}${tripOptions?.tractorPlate ? ` · Tractor ${tripOptions.tractorPlate}` : ''}`
        : `Comanda ${order.id} (${order.fromCity} → ${order.toCity}, ${order.ldm} LDM) alocată pe ${trailerId}`
    );

    const existingTrailer = trailers.find((t) => t.id === trailerId);
    const resolvedDriverName =
      String(tripOptions?.driverName || '').trim() ||
      existingTrailer?.driver1?.name ||
      'Șofer alocat';
    const resolvedTractorPlate =
      String(tripOptions?.tractorPlate || '').trim() ||
      (existingTrailer ? existingTrailer.tractorId.split(' (')[0] : 'BH 46 STS');

    // Alocare pe segmentele corecte ale traseului comenzii (motor LDM) sau creare remorcă activă pentru Trip nou
    const evaluation = existingTrailer ? evaluateAllocation(existingTrailer, order) : null;
    const applied =
      existingTrailer && evaluation ? applyAllocation(existingTrailer, order, evaluation) : null;

    setTrailers((prev) => {
      const hasExisting = prev.some((t) => t.id === trailerId);
      if (!hasExisting) {
        const occ = Math.min(13.6, Math.max(0.4, +order.ldm.toFixed(1)));
        const free = +(13.6 - occ).toFixed(1);
        const z1Max = 6.8;
        const z2Max = 6.8;
        const isFrozen = order.tempReq <= -5;
        const z1Occ = isFrozen ? Math.min(z1Max, occ) : 0;
        const z2Occ = +(occ - z1Occ).toFixed(1);
        const newTrailerUnit: TrailerUnit = {
          id: trailerId,
          tractorId: resolvedTractorPlate,
          driver1: {
            name: resolvedDriverName,
            phone: '—',
            remainingDailyDriveHours: 9.0,
            remainingWeeklyDriveHours: 48.0,
            nextRestRequiredInHours: 4.5,
            tachoStatus: 'Disponibil',
          },
          isDoubleCrew: false,
          trailerType: 'Frigo Bi-Temp (Schmitz Dual-Zone)',
          vehicleCategory: 'Cap Tractor + Semiremorcă 13.6m',
          status: 'Planificat',
          corridorCode: `${formatCountryBadge(order.fromCountry)} → ${formatCountryBadge(order.toCountry)}`,
          routeSummary: [order.fromCity, order.toCity],
          currentLocation: {
            city: order.warehouseLocation || order.fromCity || 'Oradea',
            country: order.fromCountry || 'RO',
            lat: 47.0722,
            lng: 21.9217,
            speedKmh: 0,
            cargoTrackLastPing: 'Acum (Planificat)',
          },
          totalLdm: 13.6,
          occupiedLdm: occ,
          freeLdm: free,
          softReservedLdm: 0,
          zone1Temp: isFrozen ? order.tempReq : -18,
          zone2Temp: isFrozen ? 4 : order.tempReq,
          currentWeightTons: Math.min(22.0, +order.weightTons.toFixed(1)),
          maxWeightTons: 22.0,
          segments: [
            {
              id: `seg-trip-${Date.now().toString(36)}`,
              fromCity: order.fromCity,
              fromCountry: order.fromCountry,
              toCity: order.toCity,
              toCountry: order.toCountry,
              distanceKm: Math.max(100, order.routeKm || 650),
              etaStart: 'Planificat',
              etaEnd: 'Conform rută',
              occupiedLdm: occ,
              totalLdm: 13.6,
              zone1Temp: isFrozen ? order.tempReq : -18,
              zone1OccupiedLdm: z1Occ,
              zone1MaxLdm: z1Max,
              zone2Temp: isFrozen ? 4 : order.tempReq,
              zone2OccupiedLdm: z2Occ,
              zone2MaxLdm: z2Max,
              payloadTons: Math.min(22.0, +order.weightTons.toFixed(1)),
              maxPayloadTons: 22.0,
              loadingOrders: [
                `${order.id} (${order.client}: ${order.fromCity} -> ${order.toCity}, ${order.ldm} LDM @ ${order.tempReq}°C)`,
              ],
              unloadingOrders: [],
            },
          ],
          schedule7Days: WEEK_DAYS.map((wd, idx) => ({
            dayIndex: idx,
            dayLabel: wd.short,
            activity: idx === (targetDayIndex ?? 0) ? `${order.fromCity} → ${order.toCity}` : 'Disponibil',
            city: idx === (targetDayIndex ?? 0) ? order.fromCity : 'Oradea',
            type: idx === (targetDayIndex ?? 0) ? 'load' : 'free',
            freeLdmOnDay: idx === (targetDayIndex ?? 0) ? free : 13.6,
          })),
        };
        return [...prev, newTrailerUnit];
      }

      return prev.map((t) => {
        if (t.id !== trailerId) return t;
        // La creare Trip nou pe o remorcă existentă al cărei trip curent e deja plin, nu stricăm segmentele active curente
        if (isCreatingNewTrip && order.ldm > t.freeLdm) {
          return t;
        }
        if (applied) return applied;
        const newOccupied = Math.min(
          t.totalLdm,
          +(t.occupiedLdm + order.ldm).toFixed(1)
        );
        const newFree = Math.max(0, +(t.totalLdm - newOccupied).toFixed(1));
        return {
          ...t,
          occupiedLdm: newOccupied,
          freeLdm: newFree,
          currentWeightTons: +(t.currentWeightTons + order.weightTons).toFixed(1),
          segments: t.segments.map((seg, idx) =>
            idx >= t.segments.length - 2
              ? {
                ...seg,
                occupiedLdm: Math.min(
                  seg.totalLdm,
                  +(seg.occupiedLdm + order.ldm).toFixed(1)
                ),
                zone2OccupiedLdm: +(seg.zone2OccupiedLdm + order.ldm).toFixed(
                  1
                ),
                payloadTons: +(seg.payloadTons + order.weightTons).toFixed(1),
                loadingOrders: [
                  ...seg.loadingOrders,
                  `${order.id} (${order.client}: ${order.fromCity} -> ${order.toCity}, ${order.ldm} LDM @ +${order.tempReq}°C)`,
                ],
              }
              : seg
          ),
        };
      });
    });

    setActiveLoads((prev) => {
      if (prev.some((l) => l.id === order.id)) return prev;
      return [
        {
          id: order.id,
          client: order.client,
          route: `${order.fromCity} (${formatCountryBadge(order.fromCountry)}) → ${order.toCity} (${formatCountryBadge(order.toCountry)})`,
          cargoDesc: `${order.pallets} pal · Grupaj Frigo`,
          ldm: order.ldm,
          weightTons: order.weightTons,
          pallets: order.pallets,
          ...(order.palletType ? { palletType: order.palletType } : {}),
          ...(order.colli !== undefined ? { colli: order.colli } : {}),
          ...(order.tempMin !== undefined ? { tempMin: order.tempMin } : {}),
          ...(order.tempMax !== undefined ? { tempMax: order.tempMax } : {}),
          stackable: order.stackable,
          palletExchange: order.palletExchange,
          ...(order.loadingRef ? { loadingRef: order.loadingRef } : {}),
          ...(order.deliveryRef ? { deliveryRef: order.deliveryRef } : {}),
          ...(order.crossingInfo ? { crossingInfo: order.crossingInfo } : {}),
          ...(order.subcontractorInfo ? { subcontractorInfo: order.subcontractorInfo } : {}),
          ...pickOrderWoopExtras(order),
          pickupAddress: order.pickupAddress,
          deliveryAddress: order.deliveryAddress,
          clientRef: order.clientRef,
          temp: `${order.tempReq > 0 ? `+${order.tempReq}` : order.tempReq}°C`,
          trailerId,
          status: 'Planificată',
          cmrStatus: 'CMR Activ',
          revenueEur: order.revenueEur,
        },
        ...prev,
      ];
    });

    const parsedDayFromWin = WEEK_DAYS.findIndex((d) =>
      order.loadingWindow.toLowerCase().startsWith(d.label.toLowerCase())
    );
    const effectiveDay =
      typeof targetDayIndex === 'number'
        ? Math.min(6, Math.max(0, targetDayIndex))
        : parsedDayFromWin >= 0
          ? parsedDayFromWin
          : 0;
    const hourMatch = order.loadingWindow.match(/(\d{2}):/);
    const preferredHour =
      targetHourSlot ||
      (hourMatch && HOUR_SLOTS.find((h) => h.startsWith(hourMatch[1]))) ||
      '08:00';

    setPlanningCards((prev) => {
      if (
        prev.some(
          (c) => c.id === `card-ord-${order.id}` || c.linkedLoadId === order.id
        )
      ) {
        return prev;
      }
      const roNow = getRomaniaZonedNow();
      const weekIdx = targetWeekOffset ?? 0;
      const reqDayMeta = getPlanningWeekMeta(weekIdx, roNow).days[effectiveDay];
      const safeSlot =
        typeof targetDayIndex === 'number' &&
          targetHourSlot &&
          reqDayMeta &&
          !isPlanningSlotInPast(reqDayMeta.isoDate, targetHourSlot, roNow)
          ? {
            weekOffset: weekIdx,
            dayIndex: effectiveDay,
            hourSlot: targetHourSlot,
            isoDate: reqDayMeta.isoDate,
          }
          : findFirstFuturePlanningSlot({
            weekOffset: weekIdx,
            preferredDayIndex: effectiveDay,
            preferredHourSlot: preferredHour,
            isSlotOccupied: (w, d, h) =>
              prev.some(
                (c) =>
                  (c.weekOffset ?? 0) === w &&
                  c.dayIndex === d &&
                  c.hourSlot === h
              ),
            zdtNow: roNow,
          });
      const explicitTripNumber = isCreatingNewTrip
        ? getNextAvailableTripNumber(prev)
        : undefined;
      const newCard: HourlyPlanningCard = {
        id: `card-ord-${order.id}`,
        weekOffset: safeSlot.weekOffset,
        isoDate: safeSlot.isoDate,
        dayIndex: safeSlot.dayIndex,
        hourSlot: safeSlot.hourSlot,
        clientName: order.client,
        ldm: order.ldm,
        weightTons: order.weightTons,
        cargoSpec: `Grupaj: ${order.pallets} pal · ${order.tempZone}`,
        routeLabel: `${order.fromCity.split(',')[0].trim()} → ${order.toCity.split(',')[0].trim()}`,
        kmDist: buildRoadDistanceWithDetourLabel(
          order.fromCity,
          order.toCity,
          0,
          order.pickupAddress,
          order.deliveryAddress
        ),
        tempCelsius: order.tempReq,
        trailerId,
        driverName: resolvedDriverName,
        tractorPlate: resolvedTractorPlate,
        ...(explicitTripNumber ? { tripNumber: explicitTripNumber } : {}),
        colorTheme: isCreatingNewTrip ? 'blue' : 'green',
        revenueEur: order.revenueEur,
        linkedLoadId: order.id,
        pallets: order.pallets,
        ...(order.palletType ? { palletType: order.palletType } : {}),
        ...(order.colli !== undefined ? { colli: order.colli } : {}),
        ...(order.tempMin !== undefined ? { tempMin: order.tempMin } : {}),
        ...(order.tempMax !== undefined ? { tempMax: order.tempMax } : {}),
        stackable: order.stackable,
        palletExchange: order.palletExchange,
        ...(order.loadingRef ? { loadingRef: order.loadingRef } : {}),
        ...(order.deliveryRef ? { deliveryRef: order.deliveryRef } : {}),
        ...(order.crossingInfo ? { crossingInfo: order.crossingInfo } : {}),
        ...(order.subcontractorInfo ? { subcontractorInfo: order.subcontractorInfo } : {}),
        ...pickOrderWoopExtras(order),
        pickupAddress: order.pickupAddress,
        deliveryAddress: order.deliveryAddress,
        clientRef: order.clientRef,
      };
      return assignAscendingTripNumbers([...prev, newCard]);
    });

    setUnassignedOrders((prev) => prev.filter((o) => o.id !== orderId));
  };

  const handleResetSimulation = () => {
    setTrailers(INITIAL_TRAILERS);
    setUnassignedOrders(UNASSIGNED_ORDERS);
    setProposals(INITIAL_PROPOSALS);
    setPlanningCards(INITIAL_HOURLY_CARDS);
    setActiveLoads(INITIAL_ACTIVE_LOADS);
  };

  const handleUpdateBulkhead = (trailerId: string, newZone1MaxLdm: number) => {
    setTrailers((prev) =>
      prev.map((t) => {
        if (t.id !== trailerId) return t;
        const total = t.totalLdm || 13.6;
        const z1 = clampBulkheadZone1Ldm(t, newZone1MaxLdm);
        const z2 = +(total - z1).toFixed(1);
        return {
          ...t,
          segments: t.segments.map((seg) => ({
            ...seg,
            zone1MaxLdm: z1,
            zone2MaxLdm: z2,
          })),
        };
      })
    );
  };

  // Handler for Drag & Drop / Quick Swap of Trailers between Tractor Units in Planning 7 Days
  const handleSwapTrailersBetweenTractors = (
    trailerIdA: string,
    trailerIdB: string
  ) => {
    if (trailerIdA === trailerIdB) return;
    logAudit(`Schimb de capete tractor/șoferi între ${trailerIdA} și ${trailerIdB}`);
    setTrailers((prev) => {
      const unitA = prev.find((t) => t.id === trailerIdA);
      const unitB = prev.find((t) => t.id === trailerIdB);
      if (!unitA || !unitB) return prev;
      return prev.map((t) => {
        if (t.id === trailerIdA) {
          return {
            ...t,
            tractorId: unitB.tractorId,
            driver1: unitB.driver1,
            driver2: unitB.driver2,
            isDoubleCrew: unitB.isDoubleCrew,
          };
        }
        if (t.id === trailerIdB) {
          return {
            ...t,
            tractorId: unitA.tractorId,
            driver1: unitA.driver1,
            driver2: unitA.driver2,
            isDoubleCrew: unitA.isDoubleCrew,
          };
        }
        return t;
      });
    });
  };

  // Handler for accepting a Client Proposal (Soft-Lock -> Hard Allocation in Planning + Segment LDM Recalculation)
  const handleAcceptProposal = (proposalId: string) => {
    const targetProp = proposals.find((p) => p.id === proposalId);
    if (!targetProp || targetProp.status === 'Accepted') return;
    const targetTrailer = trailers.find((t) => t.id === targetProp.trailerId);
    const liveFree = targetTrailer
      ? targetTrailer.freeLdm
      : targetProp.availableLdmOnSegment;
    if (targetProp.ldmRequested > liveFree + 0.05) {
      setServerConflictBanner(
        `Capacitate insuficientă pe ${targetProp.trailerId}: au mai rămas doar ${liveFree.toFixed(1)} LDM liberi față de ${targetProp.ldmRequested} LDM solicitați.`
      );
      return;
    }
    logAudit(`Ofertă ACCEPTATĂ de la ${targetProp.clientName}: ${targetProp.ldmRequested} LDM, ${targetProp.offeredPriceEur} €, pe ${targetProp.trailerId}`);

    if (authToken) {
      void apiAcceptProposalAtomic(authToken, activeTenantId, proposalId).then(
        (res) => {
          if (res.ok && res.workspace && !res.localOnly) {
            serverRevRef.current = res.workspace.rev || serverRevRef.current;
          } else if (!res.ok) {
            if (res.workspace) {
              applyWorkspacePayload(res.workspace);
            }
            setServerConflictBanner(
              res.error ||
              'Conflict Soft-Lock: această ofertă a fost deja procesată de alt dispecer.'
            );
          }
        }
      );
    }

    setProposals((prev) =>
      prev.map((p) => {
        if (p.id === proposalId) {
          return { ...p, status: 'Accepted', hasConflictWarning: false };
        }
        // Update remaining available LDM on competing proposals for the same trailer
        if (
          p.trailerId === targetProp.trailerId &&
          p.status === 'Pending review'
        ) {
          const remainingAfterAccept = Math.max(
            0,
            +(p.availableLdmOnSegment - targetProp.ldmRequested).toFixed(1)
          );
          return {
            ...p,
            availableLdmOnSegment: remainingAfterAccept,
            hasConflictWarning: p.ldmRequested > remainingAfterAccept,
            conflictDetails:
              p.ldmRequested > remainingAfterAccept
                ? ` CAPACITATE INSUFICIENTĂ DUPĂ ACCEPTARE: Au mai rămas doar ${remainingAfterAccept} LDM liberi pe ${p.trailerId}, iar această propunere cere ${p.ldmRequested} LDM. Poți trimite contraofertă pentru ${remainingAfterAccept} LDM sau refuza.`
                : undefined,
          };
        }
        return p;
      })
    );

    // Push accepted proposal into Planning & recalculate segment LDM (pe traseul ofertei)
    const proposalTrailer = trailers.find((t) => t.id === targetProp.trailerId);
    const proposalAsOrder: CargoOrder = {
      id: 'OFERTĂ ACCEPTATĂ',
      client: targetProp.clientName,
      fromCity: targetProp.routeFrom,
      fromCountry: '',
      toCity: targetProp.routeTo,
      toCountry: '',
      ldm: targetProp.ldmRequested,
      weightTons: targetProp.weightTons,
      pallets: 0,
      tempReq: targetProp.tempRequired,
      tempZone: 'Zona 2 (Spate)',
      revenueEur: targetProp.offeredPriceEur,
      status: 'Planificat',
      loadingWindow: '',
      deliveryDeadline: '',
      stackable: false,
      palletExchange: false,
    };
    const proposalRange = proposalTrailer
      ? findSegmentRange(proposalTrailer, proposalAsOrder)
      : null;
    const proposalApplied =
      proposalTrailer && proposalRange
        ? applyAllocation(
          proposalTrailer,
          proposalAsOrder,
          evaluateAllocation(proposalTrailer, proposalAsOrder)
        )
        : null;

    setTrailers((prev) =>
      prev.map((t) => {
        if (t.id !== targetProp.trailerId) return t;
        if (proposalApplied && proposalRange) {
          return {
            ...proposalApplied,
            softReservedLdm: 0,
            segments: proposalApplied.segments.map((seg, idx) =>
              idx >= proposalRange[0] && idx <= proposalRange[1]
                ? { ...seg, softReservedLdm: 0 }
                : seg
            ),
          };
        }
        const newOccupied = Math.min(
          t.totalLdm,
          +(t.occupiedLdm + targetProp.ldmRequested).toFixed(1)
        );
        const newFree = Math.max(0, +(t.totalLdm - newOccupied).toFixed(1));
        return {
          ...t,
          occupiedLdm: newOccupied,
          freeLdm: newFree,
          softReservedLdm: 0,
          currentWeightTons: +(
            t.currentWeightTons + targetProp.weightTons
          ).toFixed(1),
          segments: t.segments.map((seg) =>
            seg.fromCity === 'Viena' || seg.fromCity === 'Köln'
              ? {
                ...seg,
                occupiedLdm: Math.min(
                  seg.totalLdm,
                  +(seg.occupiedLdm + targetProp.ldmRequested).toFixed(1)
                ),
                zone2OccupiedLdm: +(
                  seg.zone2OccupiedLdm + targetProp.ldmRequested
                ).toFixed(1),
                softReservedLdm: 0,
                loadingOrders: [
                  ...seg.loadingOrders,
                  `OFERTĂ ACCEPTATĂ (${targetProp.clientName}: ${targetProp.routeFrom} -> ${targetProp.routeTo}, ${targetProp.ldmRequested} LDM, +${targetProp.offeredPriceEur} €)`,
                ],
              }
              : seg
          ),
        };
      })
    );

    const offerLoadId = `OFT-${targetProp.id}`;
    setActiveLoads((prev) => {
      if (prev.some((l) => l.id === offerLoadId)) return prev;
      return [
        {
          id: offerLoadId,
          client: targetProp.clientName,
          route: `${targetProp.routeFrom} → ${targetProp.routeTo}`,
          cargoDesc: `Ofertă acceptată · Grupaj Frigo`,
          ldm: targetProp.ldmRequested,
          weightTons: targetProp.weightTons,
          temp: `${targetProp.tempRequired > 0 ? `+${targetProp.tempRequired}` : targetProp.tempRequired}°C`,
          trailerId: targetProp.trailerId,
          status: 'Planificată',
          cmrStatus: 'CMR Activ',
          revenueEur: targetProp.offeredPriceEur,
        },
        ...prev,
      ];
    });

    setPlanningCards((prev) => {
      if (prev.some((c) => c.id === `offer-${targetProp.id}`)) return prev;
      const win = targetProp.loadingWindow.toLowerCase();
      const dayNum = win.match(/(\d{1,2})\s*(?:nov|noi)/);
      const preferredDayIdx = dayNum
        ? Math.min(6, Math.max(0, Number(dayNum[1]) - 9))
        : 0;
      const hourMatch = targetProp.loadingWindow.match(/(\d{2}):/);
      const prefHour =
        (hourMatch && HOUR_SLOTS.find((h) => h.startsWith(hourMatch[1]))) ||
        '08:00';
      const roNow = getRomaniaZonedNow();
      const safeSlot = findFirstFuturePlanningSlot({
        weekOffset: getDefaultPlanningWeekOffset(roNow),
        preferredDayIndex: preferredDayIdx,
        preferredHourSlot: prefHour,
        isSlotOccupied: (w, d, h) =>
          prev.some(
            (c) =>
              (c.weekOffset ?? 0) === w &&
              c.dayIndex === d &&
              c.hourSlot === h
          ),
        zdtNow: roNow,
      });
      return [
        ...prev,
        {
          id: `offer-${targetProp.id}`,
          weekOffset: safeSlot.weekOffset,
          isoDate: safeSlot.isoDate,
          dayIndex: safeSlot.dayIndex,
          hourSlot: safeSlot.hourSlot,
          clientName: targetProp.clientName,
          ldm: targetProp.ldmRequested,
          weightTons: targetProp.weightTons,
          cargoSpec: `Ofertă acceptată · ${targetProp.offeredPriceEur} €`,
          routeLabel: `${targetProp.routeFrom} → ${targetProp.routeTo}`,
          kmDist: buildRoadDistanceWithDetourLabel(
            targetProp.routeFrom,
            targetProp.routeTo,
            targetProp.detourKm || 0
          ),
          tempCelsius: targetProp.tempRequired,
          trailerId: targetProp.trailerId,
          driverName: proposalTrailer ? proposalTrailer.driver1.name : '—',
          tractorPlate: proposalTrailer
            ? proposalTrailer.tractorId.split(' (')[0]
            : undefined,
          colorTheme: 'purple',
          revenueEur: targetProp.offeredPriceEur,
          linkedLoadId: offerLoadId,
        },
      ];
    });
  };

  const handleCounterOfferProposal = (
    proposalId: string,
    counterEur: number
  ) => {
    const cProp = proposals.find((p) => p.id === proposalId);
    logAudit(`Contraofertă ${counterEur} € trimisă către ${cProp?.clientName ?? proposalId}`);
    setProposals((prev) =>
      prev.map((p) =>
        p.id === proposalId
          ? {
            ...p,
            status: 'Counteroffer sent',
            counterOfferEur: counterEur,
            estimatedContributionEur: counterEur - p.incrementalCostEur,
          }
          : p
      )
    );
  };

  const handleDeclineProposal = (proposalId: string) => {
    const dProp = proposals.find((p) => p.id === proposalId);
    logAudit(`Ofertă REFUZATĂ de la ${dProp?.clientName ?? proposalId}`);
    setProposals((prev) =>
      prev.map((p) =>
        p.id === proposalId
          ? { ...p, status: 'Declined', hasConflictWarning: false }
          : p
      )
    );
  };

  const handleCreateNewProposal = (
    newProp: Omit<ClientShipmentProposal, 'id'>
  ) => {
    const id = `prop-${Date.now()}`;
    logAudit(`Ofertă nouă primită de la ${newProp.clientName}: ${newProp.ldmRequested} LDM, ${newProp.offeredPriceEur} €`);
    setProposals((prev) => [{ ...newProp, id }, ...prev]);
  };

  const handleAcceptGroupageMatch = (match: SmartGroupageMatch) => {
    logAudit(`Grupaj acceptat pe ${match.targetTrailerId}: ${match.ldmRequired} LDM`);
    setTrailers((prev) =>
      prev.map((t) => {
        if (t.id !== match.targetTrailerId) return t;
        const newOccupied = Math.min(
          t.totalLdm,
          +(t.occupiedLdm + match.ldmRequired).toFixed(1)
        );
        const newFree = Math.max(0, +(t.totalLdm - newOccupied).toFixed(1));
        return {
          ...t,
          occupiedLdm: newOccupied,
          freeLdm: newFree,
          currentWeightTons: +(t.currentWeightTons + match.weightTons).toFixed(
            1
          ),
        };
      })
    );
  };

  const handleConfirmGroupageVariant = (variant: GroupageCandidateVariant) => {
    const matchedOrder = unassignedOrders.find((o) => o.id === variant.orderId);
    if (matchedOrder) {
      handleAssignOrderToTrailer(variant.orderId, variant.trailerId);
    } else {
      setTrailers((prev) =>
        prev.map((t) => {
          if (t.id !== variant.trailerId) return t;
          const nextOcc = Math.min(t.totalLdm, +(t.occupiedLdm + 1.2).toFixed(1));
          return {
            ...t,
            occupiedLdm: nextOcc,
            freeLdm: Math.max(0, +(t.totalLdm - nextOcc).toFixed(1)),
          };
        })
      );
    }
    logAudit(
      `Variantă Grupaj ${variant.variantRank} confirmată pentru ${variant.orderId} pe ${variant.trailerId} (+${variant.criterion8_estimatedProfitEur} € profit net, +${variant.criterion5_extraKm} km)`
    );
    setServerConflictBanner(
      `Grupaj confirmat pe ${variant.trailerId} (${variant.variantRank}) · +${variant.criterion8_estimatedProfitEur} € profit estimat.`
    );
  };

  const handleApproveCargoTransfer = (xfer: CargoTransferOpportunity) => {
    logAudit(
      `Transfer marfă (Cross-Dock) aprobat ${xfer.code}: ${xfer.ldmTransferred} LDM (${xfer.cargoDescription}) ${xfer.donorTrailerId} → ${xfer.receiverTrailerId} la ${xfer.transferHubCity}`
    );
    setTrailers((prev) =>
      prev.map((t) => {
        if (t.id === xfer.donorTrailerId) {
          const nextOcc = Math.max(0, +(t.occupiedLdm - xfer.ldmTransferred).toFixed(1));
          return {
            ...t,
            occupiedLdm: nextOcc,
            freeLdm: +(t.totalLdm - nextOcc).toFixed(1),
            currentWeightTons: Math.max(0, +(t.currentWeightTons - xfer.weightTons).toFixed(1)),
          };
        }
        if (t.id === xfer.receiverTrailerId) {
          const nextOcc = Math.min(t.totalLdm, +(t.occupiedLdm + xfer.ldmTransferred).toFixed(1));
          const segIdx = Math.max(0, t.segments.length - 1);
          return {
            ...t,
            occupiedLdm: nextOcc,
            freeLdm: Math.max(0, +(t.totalLdm - nextOcc).toFixed(1)),
            currentWeightTons: +(t.currentWeightTons + xfer.weightTons).toFixed(1),
            segments: t.segments.map((seg, i) =>
              i === segIdx
                ? {
                  ...seg,
                  loadingOrders: [
                    ...seg.loadingOrders,
                    `XFER ${xfer.code}: ${xfer.cargoDescription} (${xfer.ldmTransferred} LDM din ${xfer.donorTrailerId} via ${xfer.transferHubCity})`,
                  ],
                }
                : seg
            ),
          };
        }
        return t;
      })
    );
    setServerConflictBanner(
      `Cross-Dock aprobat: ${xfer.ldmTransferred} LDM mutați ${xfer.donorTrailerId} → ${xfer.receiverTrailerId} (${xfer.transferHubCity}).`
    );
  };

  const handleExecuteSwap = (
    scenario: TrailerSwapScenario,
    actionA: PostSwapAction,
    actionB: PostSwapAction,
    meetingName: string,
    customDestA?: string,
    customDestB?: string
  ) => {
    const trailerAKey = extractNormalizedPlate(scenario.tractorA.currentTrailerId);
    const isReciprocalSwap = scenario.scenarioType === 'RECIPROCAL_SWAP';
    const trailerBKey = isReciprocalSwap
      ? extractNormalizedPlate(scenario.tractorB.currentTrailerId)
      : '';
    const tractorAPlate = extractCleanPlateLabel(scenario.tractorA.tractorId);
    const tractorBPlate = extractCleanPlateLabel(scenario.tractorB.tractorId);
    const driverA = splitCleanDriverNames(scenario.tractorA.driverNames);
    const driverB = splitCleanDriverNames(scenario.tractorB.driverNames);
    const statusForA = resolvePostSwapTrailerStatus(actionA, customDestA);
    const statusForB = resolvePostSwapTrailerStatus(actionB, customDestB);

    logAudit(
      `SWAP EXECUTAT (${scenario.code}) la ${meetingName}: ${tractorAPlate} ↔ ${tractorBPlate} · Acțiuni: A=${actionA}${customDestA ? ` (${customDestA})` : ''}, B=${actionB}${customDestB ? ` (${customDestB})` : ''}`
    );
    setSwapScenarios((prev) =>
      prev.map((sc) =>
        sc.id === scenario.id
          ? {
            ...sc,
            approvalStatus: 'Aprobat & Activ în Planning',
            meetingPoint: { ...sc.meetingPoint, name: meetingName },
            tractorA: {
              ...sc.tractorA,
              defaultPostAction: actionA,
              ...(customDestA?.trim() ? { customDestinationHint: customDestA.trim() } : {}),
            },
            tractorB: {
              ...sc.tractorB,
              defaultPostAction: actionB,
              ...(customDestB?.trim() ? { customDestinationHint: customDestB.trim() } : {}),
            },
          }
          : sc
      )
    );
    setTrailers((prev) =>
      prev.map((t) => {
        const trailerKey = extractNormalizedPlate(t.id);
        if (trailerAKey && trailerKey === trailerAKey) {
          return {
            ...t,
            tractorId: tractorBPlate,
            driver1: { ...t.driver1, name: driverB.primary },
            ...(driverB.secondary
              ? {
                driver2: {
                  name: driverB.secondary,
                  phone: t.driver2?.phone || t.driver1.phone,
                  remainingDailyDriveHours: t.driver2?.remainingDailyDriveHours ?? 9.0,
                  tachoStatus: 'Disponibil (Echipaj)' as const,
                },
              }
              : {}),
            isDoubleCrew: scenario.tractorB.isDoubleCrew,
            status: statusForB,
            ...(actionB === 'NEW_DESTINATION_EMPTY_OR_LOAD' && customDestB?.trim()
              ? { corridorCode: customDestB.trim() }
              : {}),
          };
        }
        if (trailerBKey && trailerKey === trailerBKey) {
          return {
            ...t,
            tractorId: tractorAPlate,
            driver1: { ...t.driver1, name: driverA.primary },
            ...(driverA.secondary
              ? {
                driver2: {
                  name: driverA.secondary,
                  phone: t.driver2?.phone || t.driver1.phone,
                  remainingDailyDriveHours: t.driver2?.remainingDailyDriveHours ?? 9.0,
                  tachoStatus: 'Disponibil (Echipaj)' as const,
                },
              }
              : {}),
            isDoubleCrew: scenario.tractorA.isDoubleCrew,
            status: statusForA,
            ...(actionA === 'NEW_DESTINATION_EMPTY_OR_LOAD' && customDestA?.trim()
              ? { corridorCode: customDestA.trim() }
              : {}),
          };
        }
        return t;
      })
    );
    const currentWeekOffset = getDefaultPlanningWeekOffset(getRomaniaZonedNow());
    setPlanningCards((prev) =>
      prev.map((card) => {
        if ((card.weekOffset ?? 0) < currentWeekOffset) return card;
        const cardTrailerKey = extractNormalizedPlate(card.trailerId);
        if (trailerAKey && cardTrailerKey === trailerAKey) {
          return {
            ...card,
            tractorPlate: tractorBPlate,
            driverName: driverB.primary,
            ...(driverB.secondary ? { coDriverName: driverB.secondary } : {}),
          };
        }
        if (trailerBKey && cardTrailerKey === trailerBKey) {
          return {
            ...card,
            tractorPlate: tractorAPlate,
            driverName: driverA.primary,
            ...(driverA.secondary ? { coDriverName: driverA.secondary } : {}),
          };
        }
        return card;
      })
    );
    setServerConflictBanner(
      `Swap ${scenario.code} activat la ${meetingName}. Tractoarele și planificarea au fost actualizate.`
    );
  };

  const handleConfirmDriverSwap = (scenarioId: string, side: 'A' | 'B') => {
    setSwapScenarios((prev) =>
      prev.map((sc) => {
        if (sc.id !== scenarioId) return sc;
        const nextA = side === 'A' ? { ...sc.tractorA, driverConfirmed: true } : sc.tractorA;
        const nextB = side === 'B' ? { ...sc.tractorB, driverConfirmed: true } : sc.tractorB;
        const both = nextA.driverConfirmed && nextB.driverConfirmed;
        return {
          ...sc,
          tractorA: nextA,
          tractorB: nextB,
          approvalStatus:
            sc.approvalStatus === 'Aprobat & Activ în Planning'
              ? sc.approvalStatus
              : both
                ? 'Gata de aprobare dispecer'
                : 'Așteaptă confirmare șoferi',
        };
      })
    );
    logAudit(`Șofer Tractor ${side} a confirmat acordul Swap (${scenarioId}) din Portal`);
    if (authToken) {
      void apiDriverAction(authToken, activeTenantId, {
        actionType: 'swap-confirm',
        scenarioId,
        side,
      }).then((res) => {
        if (res.ok && res.workspace) {
          serverRevRef.current = res.workspace.rev || serverRevRef.current;
        }
      });
    }
  };

  const handleDriverRampCheckin = (
    trailerId: string,
    segmentId: string,
    checked: boolean
  ) => {
    setDriverCheckins((prev) => ({ ...prev, [segmentId]: checked }));
    if (authToken) {
      void apiDriverAction(authToken, activeTenantId, {
        actionType: 'ramp-checkin',
        trailerId,
        segmentId,
        checked,
      }).then((res) => {
        if (res.ok && res.workspace) {
          serverRevRef.current = res.workspace.rev || serverRevRef.current;
        }
      });
    }
  };

  const handleDriverTachoUpdate = (trailerId: string, tachoStatus: string) => {
    const typedStatus = tachoStatus as TrailerUnit['driver1']['tachoStatus'];
    setTrailers((prev) =>
      prev.map((t) =>
        t.id === trailerId ? { ...t, driver1: { ...t.driver1, tachoStatus: typedStatus } } : t
      )
    );
    if (authToken) {
      void apiDriverAction(authToken, activeTenantId, {
        actionType: 'tacho-update',
        trailerId,
        tachoStatus,
      }).then((res) => {
        if (res.ok && res.workspace) {
          serverRevRef.current = res.workspace.rev || serverRevRef.current;
        }
      });
    }
  };

  const handleDriverChatSend = (trailerId: string, text: string) => {
    const clean = text.trim();
    if (!clean) return;
    const roTime = new Intl.DateTimeFormat('ro-RO', {
      timeZone: 'Europe/Bucharest',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    }).format(new Date());
    const fromRole: 'driver' | 'admin' = userRole === 'SOFER' ? 'driver' : 'admin';
    setDriverMessages((prev) => ({
      ...prev,
      [trailerId]: [
        ...(prev[trailerId] || []),
        { id: `msg-${Date.now()}`, from: fromRole, text: clean, time: roTime },
      ].slice(-80),
    }));
    if (authToken) {
      void apiDriverAction(authToken, activeTenantId, {
        actionType: 'chat-message',
        trailerId,
        text: clean,
      }).then((res) => {
        if (res.ok && res.workspace) {
          serverRevRef.current = res.workspace.rev || serverRevRef.current;
        }
      });
    }
  };

  const handleSubmitDriverExpense = async (
    payload: SubmitDriverExpenseInput,
    localPreview?: { dataUrl?: string; mimeType?: string; sizeBytes?: number }
  ): Promise<{ ok: boolean; error?: string }> => {
    if (authToken) {
      const resp = await apiUploadDriverExpense(authToken, activeTenantId, payload);
      if (!resp.ok) {
        return { ok: false, error: resp.error || 'Eroare la încărcarea bonului.' };
      }
      if (resp.workspace) {
        applyWorkspacePayload(resp.workspace);
      } else if (resp.expense) {
        const savedExp = resp.expense;
        setDriverExpenses((prev) => [savedExp, ...prev.filter((e) => e.id !== savedExp.id)]);
      }
      return { ok: true };
    }

    const fallbackExp: DriverExpenseRecord = {
      id: `exp-local-${Date.now()}`,
      trailerId: payload.trailerId,
      driverName: payload.driverName || 'Șofer Cabină',
      tripRef: payload.tripRef,
      tripLabel: payload.tripLabel,
      category: payload.category,
      amount: payload.amount,
      currency: payload.currency,
      liters: payload.liters,
      odometerKm: payload.odometerKm,
      vendorName: payload.vendorName,
      expenseDate: payload.expenseDate,
      notes: payload.notes,
      displayName: payload.fileName,
      mimeType: localPreview?.mimeType,
      sizeBytes: localPreview?.sizeBytes,
      localDataUrl: localPreview?.dataUrl,
      status: 'Înregistrat',
      createdAt: new Date().toISOString(),
      createdBy: loggedUserName || payload.driverName || 'Șofer Cabină',
    };
    setDriverExpenses((prev) => [fallbackExp, ...prev]);
    logAudit(
      `Bon/Cheltuială șofer (${payload.trailerId}): ${payload.amount} ${payload.currency} @ ${payload.vendorName}`
    );
    return { ok: true };
  };

  const handleUpdateDriverExpenseStatus = async (
    id: string,
    status: 'Înregistrat' | 'Validat Admin'
  ) => {
    setDriverExpenses((prev) =>
      prev.map((e) => (e.id === id ? { ...e, status } : e))
    );
    if (authToken) {
      const resp = await apiUpdateDriverExpenseStatus(authToken, activeTenantId, id, status);
      if (resp.ok && resp.workspace) {
        applyWorkspacePayload(resp.workspace);
      }
    }
  };

  const handleDeleteDriverExpense = async (id: string) => {
    setDriverExpenses((prev) => prev.filter((e) => e.id !== id));
    if (authToken) {
      const resp = await apiDeleteDriverExpense(authToken, activeTenantId, id);
      if (resp.ok && resp.workspace) {
        applyWorkspacePayload(resp.workspace);
      }
    }
  };

  const handleUploadTripDoc = async (payload: {
    trailerId: string;
    tripRef?: string;
    docKind: TripDocKind;
    title: string;
    fileName: string;
    base64: string;
    dispatchOnly?: boolean;
  }): Promise<{ ok: boolean; error?: string }> => {
    if (authToken) {
      const p = apiUploadTripDoc(authToken, activeTenantId, payload);
      dedicatedEndpointInFlightRef.current = p;
      try {
        const resp = await p;
        if (!resp.ok) {
          return { ok: false, error: resp.error || 'Eroare la încărcarea documentului.' };
        }
        if (resp.workspace) {
          serverRevRef.current = resp.workspace.rev || serverRevRef.current;
          if (Array.isArray(resp.workspace.tripDocs)) {
            setTripDocs(resp.workspace.tripDocs);
          }
          if (Array.isArray(resp.workspace.auditLog)) {
            setAuditLog(resp.workspace.auditLog);
          }
        } else if (resp.doc) {
          setTripDocs((prev) => [resp.doc!, ...prev]);
        }
        return { ok: true };
      } finally {
        if (dedicatedEndpointInFlightRef.current === p) {
          dedicatedEndpointInFlightRef.current = null;
        }
      }
    }
    const localDoc: TripDocRecord = {
      id: `tdoc-${Date.now()}`,
      trailerId: payload.trailerId,
      tripRef: payload.tripRef,
      docKind: payload.docKind,
      title: payload.title,
      fileName: payload.fileName,
      displayName: payload.fileName,
      mimeType: 'application/pdf',
      sizeBytes: payload.base64.length,
      dispatchOnly:
        payload.dispatchOnly !== undefined
          ? payload.dispatchOnly
          : payload.docKind === 'COMANDA_CLIENT',
      uploadedBy: loggedUserName || 'Dispecerat',
      uploadedAt: new Date().toISOString(),
      localDataUrl: payload.base64,
    };
    setTripDocs((prev) => [localDoc, ...prev]);
    logAudit(`Document cursă către șofer (${payload.trailerId}): ${payload.title}`);
    return { ok: true };
  };

  const handleDeleteTripDoc = async (id: string) => {
    setTripDocs((prev) => prev.filter((d) => d.id !== id));
    if (authToken) {
      const resp = await apiDeleteTripDoc(authToken, activeTenantId, id);
      if (resp.ok && resp.workspace) {
        serverRevRef.current = resp.workspace.rev || serverRevRef.current;
        if (Array.isArray(resp.workspace.tripDocs)) {
          setTripDocs(resp.workspace.tripDocs);
        }
      }
    }
  };

  const handleSyncCargoTrack = () => {
    setIsSyncingCargoTrack(true);
    if (!authToken) {
      const nowIso = new Date().toISOString();
      setLastCargoTrackSyncAt(nowIso);
      setIsSyncingCargoTrack(false);
      return;
    }
    void apiSyncCargoTrack(authToken, activeTenantId)
      .then((res) => {
        if (res.ok && res.workspace) {
          applyWorkspacePayload(res.workspace);
          setServerConflictBanner(
            `Telemetrie GPS & Tahograf G2V2 sincronizată (${res.syncMode || 'live'}).`
          );
        }
      })
      .finally(() => setIsSyncingCargoTrack(false));
  };

  const handleScanExchanges = () => {
    setIsScanningExchanges(true);
    if (!authToken) {
      setIsScanningExchanges(false);
      return;
    }
    void apiScanExchanges(authToken, activeTenantId)
      .then((res) => {
        if (res.ok && res.workspace) {
          applyWorkspacePayload(res.workspace);
          setServerConflictBanner(
            `Scanare TimoCom / 123Cargo (BursaTransport) finalizată: ${res.matches?.length || 0} potriviri pe coridoarele cu spațiu liber.`
          );
        }
      })
      .finally(() => setIsScanningExchanges(false));
  };

  const handleHeaderRefresh = async () => {
    if (isHeaderRefreshing) return;
    setIsHeaderRefreshing(true);
    const minSpinPromise = new Promise<void>((resolve) =>
      window.setTimeout(resolve, 420)
    );
    try {
      if (authToken) {
        if (dedicatedEndpointInFlightRef.current) {
          try {
            await dedicatedEndpointInFlightRef.current;
          } catch {
            // ignore
          }
        }
        const fresh = await apiGetTmsState(authToken, activeTenantId);
        if (fresh.ok && fresh.workspace?.initialized) {
          if (!unsavedLocalSyncRef.current) {
            applyWorkspacePayload(fresh.workspace);
          }
          await minSpinPromise;
          return;
        }
      }
      await minSpinPromise;
      window.location.reload();
    } catch {
      await minSpinPromise;
      window.location.reload();
    } finally {
      setIsHeaderRefreshing(false);
    }
  };

  const handleToggleFullscreen = async () => {
    const fsDoc = document as Document & {
      webkitFullscreenElement?: Element | null;
      webkitExitFullscreen?: () => Promise<void> | void;
    };
    const rootEl = document.documentElement as HTMLElement & {
      webkitRequestFullscreen?: () => Promise<void> | void;
    };
    const activeEl = document.fullscreenElement || fsDoc.webkitFullscreenElement;
    try {
      if (activeEl) {
        if (document.exitFullscreen) {
          await document.exitFullscreen();
        } else if (fsDoc.webkitExitFullscreen) {
          await fsDoc.webkitExitFullscreen();
        }
      } else if (rootEl.requestFullscreen) {
        await rootEl.requestFullscreen();
      } else if (rootEl.webkitRequestFullscreen) {
        await rootEl.webkitRequestFullscreen();
      }
    } catch {
      // Fullscreen indisponibil sau blocat de browser
    }
  };

  const renderHeaderUtilityControls = () => (
    <>
      {/* Icon-Only Theme Toggle Button */}
      <button
        type="button"
        data-testid="header-theme-btn"
        onClick={() => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))}
        className="w-9 h-9 rounded-full tahoe-btn-secondary flex items-center justify-center transition cursor-pointer shrink-0"
        title={
          theme === 'dark'
            ? 'Comută pe Modul Luminos'
            : 'Comută pe Modul Întunecat'
        }
        aria-label="Schimbă tema"
      >
        {theme === 'dark' ? (
          <Sun className="w-4 h-4 text-[#FF9F0A]" aria-hidden="true" />
        ) : (
          <Moon className="w-4 h-4 text-[#0A84FF]" aria-hidden="true" />
        )}
      </button>

      {/* Icon-Only Live Refresh Button */}
      <button
        type="button"
        data-testid="header-refresh-btn"
        disabled={isHeaderRefreshing}
        onClick={() => {
          void handleHeaderRefresh();
        }}
        className="w-9 h-9 rounded-full tahoe-btn-secondary text-white/85 hover:text-white flex items-center justify-center transition cursor-pointer shrink-0 disabled:opacity-60"
        title="Reîmprospătează datele live"
        aria-label="Reîmprospătează datele live"
      >
        <RotateCw
          className={`w-4 h-4 ${isHeaderRefreshing ? 'animate-spin' : ''}`}
          aria-hidden="true"
        />
      </button>

      {/* Icon-Only Full Screen Toggle Button */}
      <button
        type="button"
        data-testid="header-fullscreen-btn"
        aria-pressed={isAppFullscreen}
        onClick={() => {
          void handleToggleFullscreen();
        }}
        className={`w-9 h-9 rounded-full flex items-center justify-center transition cursor-pointer shrink-0 ${isAppFullscreen
          ? 'bg-[#0A84FF] border border-[#0A84FF] text-white shadow-md shadow-[#0A84FF]/25'
          : 'tahoe-btn-secondary text-white/85 hover:text-white'
          }`}
        title={
          isAppFullscreen
            ? 'Ieși din modul Ecran complet (Esc)'
            : 'Activează modul Ecran complet'
        }
        aria-label={
          isAppFullscreen ? 'Ieși din ecran complet' : 'Ecran complet'
        }
      >
        {isAppFullscreen ? (
          <Minimize2 className="w-4 h-4" aria-hidden="true" />
        ) : (
          <Maximize2 className="w-4 h-4" aria-hidden="true" />
        )}
      </button>
    </>
  );

  const pendingProposalsCount = proposals.filter(
    (p) => p.status === 'Pending review'
  ).length;

  const allNavItems: {
    id: string;
    label: string;
    shortLabel: string;
    sub: string;
    icon: React.ElementType;
    badge?: string;
    highlight?: boolean;
    roles: UserRoleType[];
  }[] = [
      {
        id: 'control',
        label: 'Control Center',
        shortLabel: 'Hartă',
        sub: 'Hartă live · LDM',
        icon: LayoutDashboard,
        roles: ['ADMIN', 'DISPECER', 'FINANCIAR'] as UserRoleType[],
      },
      {
        id: 'planning',
        label: 'Planificare',
        shortLabel: 'Plan',
        sub: 'Calendar · Grupaje · Oferte',
        icon: CalendarRange,
        roles: ['ADMIN', 'DISPECER', 'FINANCIAR'] as UserRoleType[],
      },
      {
        id: 'today',
        label: 'Operațional',
        shortLabel: 'Operațional',
        sub: 'De făcut azi',
        icon: ListChecks,
        badge:
          unassignedOrders.length + pendingProposalsCount > 0
            ? `${unassignedOrders.length + pendingProposalsCount}`
            : undefined,
        roles: ['ADMIN', 'DISPECER'] as UserRoleType[],
      },
      {
        id: 'orders',
        label: 'Comenzi & curse',
        shortLabel: 'Comenzi',
        sub: 'Comenzi · CMR · Șofer',
        icon: Package,
        roles: ['ADMIN', 'DISPECER', 'FINANCIAR'] as UserRoleType[],
      },
      {
        id: 'fleet',
        label: 'Flotă',
        shortLabel: 'Flotă',
        sub: 'Camioane · ITP · Acte',
        icon: Truck,
        roles: ['ADMIN', 'DISPECER', 'FINANCIAR'] as UserRoleType[],
      },
      {
        id: 'clients',
        label: 'Clienți',
        shortLabel: 'Clienți',
        sub: 'Bază clienți · CUI · Contact',
        icon: Building2,
        roles: ['ADMIN', 'DISPECER', 'FINANCIAR'] as UserRoleType[],
      },
      {
        id: 'tacho',
        label: 'Șoferi',
        shortLabel: 'Șoferi',
        sub: 'Documente · Tahograf · CE 561',
        icon: IdCard,
        roles: ['ADMIN', 'DISPECER', 'FINANCIAR'] as UserRoleType[],
      },
      {
        id: 'invoicing',
        label: 'Facturare',
        shortLabel: 'Facturi',
        sub: 'Facturi · Restanțe · Email · Portal',
        icon: Receipt,
        badge:
          financeAlerts && financeAlerts.kpis.overdueInvoicesCount > 0
            ? `${financeAlerts.kpis.overdueInvoicesCount}`
            : undefined,
        roles: ['ADMIN', 'DISPECER', 'FINANCIAR'] as UserRoleType[],
      },
      {
        id: 'reports',
        label: 'Rapoarte',
        shortLabel: 'Rapoarte',
        sub: 'Financiar · LDM · Flotă · Șoferi',
        icon: BarChart3,
        roles: ['ADMIN', 'DISPECER', 'FINANCIAR'] as UserRoleType[],
      },
      {
        id: 'users',
        label: 'Utilizatori',
        shortLabel: 'Useri',
        sub: 'Conturi · Portal Șoferi',
        icon: Users,
        badge: pendingInvitesCount > 0 ? `${pendingInvitesCount}` : undefined,
        roles: ['ADMIN'] as UserRoleType[],
      },
      {
        id: 'driver',
        label: 'Portal Șofer (Cabină)',
        shortLabel: 'Șofer',
        sub: 'Rută · Tehnic · Admin Cursă',
        icon: Navigation,
        badge: driverTrailerId.split(' ')[1] || 'CAB',
        roles: ['SOFER'] as UserRoleType[],
      },
    ];

  // Rutele din meniul principal; sub-filele interne (Grupaje, Swap, Oferte) rămân grupate sub Planificare
  const navGroupOf = (tab: string): string => {
    if (tab === 'groupage' || tab === 'swap' || tab === 'offers') return 'planning';
    if (tab === 'analysis') return 'fleet';
    if (tab === 'driver') return userRole === 'SOFER' ? 'driver' : 'orders';
    return tab;
  };
  const navTarget = (id: string): string =>
    id === 'planning' && userRole === 'FINANCIAR' ? 'offers' : id;

  const TAB_BARS: Record<
    string,
    { id: string; label: string; mobileLabel: string; roles: UserRoleType[] }[]
  > = {
    planning: [
      { id: 'planning', label: 'Calendar 7 zile', mobileLabel: 'Calendar', roles: ['ADMIN', 'DISPECER'] },
      { id: 'groupage', label: 'Grupaje & disponibilități', mobileLabel: 'Grupaje', roles: ['ADMIN', 'DISPECER'] },
      { id: 'swap', label: 'Schimburi de remorci', mobileLabel: 'Schimburi', roles: ['ADMIN', 'DISPECER'] },
      { id: 'offers', label: 'Oferte clienți', mobileLabel: 'Oferte', roles: ['ADMIN', 'DISPECER', 'FINANCIAR'] },
    ],
    orders: [
      { id: 'orders', label: 'Comenzi & curse', mobileLabel: 'Comenzi & curse', roles: ['ADMIN', 'DISPECER', 'FINANCIAR'] },
    ],
  };
  const tabBar = (TAB_BARS[navGroupOf(activeTab)] || []).filter((tb) =>
    tb.roles.includes(userRole)
  );

  const navItems = allNavItems.filter((item) => item.roles.includes(userRole));
  const activeDriverUnit =
    trailers.find((t) => t.id === driverTrailerId) || trailers[0];

  const roleMeta: Record<
    UserRoleType,
    { title: string; userName: string; badgeColor: string; desc: string }
  > = {
    ADMIN: {
      title: 'Administrator General',
      userName: 'Alexandru Ionescu (Director Operațiuni)',
      badgeColor: 'bg-[#0A84FF]/20 text-[#64D2FF] border-[#0A84FF]/40',
      desc: 'Acces complet: toate modulele TMS, finanțe, arhitectură și supervizare șoferi',
    },
    DISPECER: {
      title: 'Admin Cursă / Dispecer',
      userName: 'Elena Munteanu (Admin Cursă Vest)',
      badgeColor: 'bg-[#30D158]/20 text-[#30D158] border-[#30D158]/40',
      desc: 'Coordonează cursele, Planning 7 Zile, Grupaje, Swap și transmite instrucțiuni șoferilor',
    },
    FINANCIAR: {
      title: 'Financiar & Facturare',
      userName: 'Anca Marinescu (Facturare & CMR)',
      badgeColor: 'bg-[#FF9F0A]/20 text-[#FF9F0A] border-[#FF9F0A]/40',
      desc: 'Acces dedicat: Oferte Clienți, Validare CMR, Facturare și Profitabilitate Flotă',
    },
    SOFER: {
      title: `Șofer Camion (${activeDriverUnit?.id || driverTrailerId || 'Cabină'})`,
      userName: `${activeDriverUnit?.driver1?.name || 'Șofer'} (${activeDriverUnit?.tractorId || activeDriverUnit?.id || 'Flotă'})`,
      badgeColor: 'bg-[#0A84FF]/20 text-[#64D2FF] border-[#0A84FF]/40',
      desc: 'Vede EXCLUSIV ruta atribuită lui, fișa tehnică a camionului și Adminul acelei curse',
    },
  };

  const primaryMobileTabs =
    userRole === 'SOFER' ? navItems : navItems.slice(0, 5);
  const secondaryMobileTabs =
    userRole === 'SOFER' ? [] : navItems.slice(5);
  const currentTabObj =
    navItems.find((n) => n.id === navGroupOf(activeTab)) || navItems[0];

  const publicOfferRoute = resolvePublicOfferRouteFromLocation();
  const publicClientPortalRoute = resolvePublicClientPortalRouteFromLocation();
  const publicAccountantPortalRoute = resolvePublicAccountantPortalRouteFromLocation();

  const driverPortalRoute = resolveDriverPortalRouteFromLocation(
    trailers.map((t) => t.id)
  );
  const isStandaloneDriverPortal = driverPortalRoute.isDriverPortalLink;
  const effectiveCabTrailerId =
    driverPortalRoute.lockedTrailerId || driverTrailerId;
  const effectiveNotificationRole: UserRoleType = isStandaloneDriverPortal
    ? 'SOFER'
    : userRole;
  const effectiveDriverUnit =
    trailers.find(
      (t) =>
        t.id === effectiveCabTrailerId ||
        t.id.replace(/[\s-]+/g, '').toUpperCase() ===
        effectiveCabTrailerId.replace(/[\s-]+/g, '').toUpperCase()
    ) || activeDriverUnit;
  const effectiveUnitId = effectiveDriverUnit?.id || effectiveCabTrailerId || 'CAB';
  const effectiveUnitTractor = effectiveDriverUnit?.tractorId || '';

  const [driverStatusChecked, setDriverStatusChecked] = useState<boolean>(
    () => !isStandaloneDriverPortal
  );
  const [driverPortalToken, setDriverPortalToken] = useState<string>(() => {
    try {
      return sessionStorage.getItem(DRIVER_PORTAL_TOKEN_KEY) || '';
    } catch {
      return '';
    }
  });
  const [driverPinRequired, setDriverPinRequired] = useState(false);
  const [driverPinUnlockedPlate, setDriverPinUnlockedPlate] = useState<string>(() => {
    try {
      return sessionStorage.getItem('bluetrans_driver_pin_unlock_v1') || '';
    } catch {
      return '';
    }
  });
  const [driverPinInput, setDriverPinInput] = useState('');
  const [driverPinError, setDriverPinError] = useState<string | null>(null);
  const [driverPinVerifying, setDriverPinVerifying] = useState(false);

  useEffect(() => {
    if (!isStandaloneDriverPortal) return;
    let cancelled = false;
    setDriverStatusChecked(false);
    void apiFetchDriverPortalStatus(
      activeTenantId,
      driverPortalRoute.lockedTrailerId || ''
    )
      .then((res) => {
        if (cancelled || !res.ok) return;
        const pinReq = Boolean(res.pinRequired);
        setDriverPinRequired(pinReq);
        if (!pinReq && res.driverToken) {
          setDriverPortalToken(res.driverToken);
          try {
            sessionStorage.setItem(DRIVER_PORTAL_TOKEN_KEY, res.driverToken);
          } catch {
            // ignore
          }
          setFleetDocsDriverToken(res.driverToken);
        } else if (pinReq) {
          try {
            const unlocked = sessionStorage.getItem('bluetrans_driver_pin_unlock_v1') || '';
            const savedToken = sessionStorage.getItem(DRIVER_PORTAL_TOKEN_KEY) || '';
            if (unlocked && savedToken) {
              setDriverPortalToken(savedToken);
              setFleetDocsDriverToken(savedToken);
            } else {
              setDriverPortalToken('');
              sessionStorage.removeItem(DRIVER_PORTAL_TOKEN_KEY);
              clearFleetDocsDriverToken();
            }
          } catch {
            // ignore
          }
        }
      })
      .catch(() => { })
      .finally(() => {
        if (!cancelled) {
          setDriverStatusChecked(true);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [isStandaloneDriverPortal, activeTenantId, driverPortalRoute.lockedTrailerId]);

  useEffect(() => {
    if (!isStandaloneDriverPortal || !driverStatusChecked) return;
    if (driverPortalToken) {
      setFleetDocsDriverToken(driverPortalToken);
    }
  }, [isStandaloneDriverPortal, driverStatusChecked, driverPortalToken]);

  const notifScopeId = isStandaloneDriverPortal
    ? `cab:${effectiveUnitId}`
    : loggedUserId || userRole;
  const notifStorageKey = `bluetrans_seen_notif_v1:${activeTenantId}:${notifScopeId}`;

  const [seenNotificationIds, setSeenNotificationIds] = useState<string[]>(() => {
    try {
      const raw = localStorage.getItem(notifStorageKey);
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed)
        ? parsed.filter((x): x is string => typeof x === 'string').slice(-300)
        : [];
    } catch {
      return [];
    }
  });

  useEffect(() => {
    try {
      const raw = localStorage.getItem(notifStorageKey);
      const parsed = raw ? JSON.parse(raw) : [];
      setSeenNotificationIds(
        Array.isArray(parsed)
          ? parsed.filter((x): x is string => typeof x === 'string').slice(-300)
          : []
      );
    } catch {
      setSeenNotificationIds([]);
    }
  }, [notifStorageKey]);

  const handleMarkNotificationsSeen = useCallback(
    (ids: string[]) => {
      if (ids.length === 0) return;
      setSeenNotificationIds((prev) => {
        const existing = new Set(prev);
        const missing = ids.filter((id) => !existing.has(id));
        if (missing.length === 0) return prev;
        const next = [...prev, ...missing].slice(-300);
        try {
          localStorage.setItem(notifStorageKey, JSON.stringify(next));
        } catch {
          // ignore storage errors
        }
        return next;
      });
    },
    [notifStorageKey]
  );

  const headerNotifications = useMemo<HeaderNotificationItem[]>(() => {
    const normalizePlate = (val: string) =>
      val.replace(/[\s-]+/g, '').toUpperCase();
    const extractMsgEpoch = (msgId: string, fallbackIdx: number) => {
      const m = msgId.match(/(\d{10,})/);
      return m ? Number(m[1]) : fallbackIdx;
    };

    const docExpiryAlerts = buildUnifiedDocExpiryAlerts({
      fleetItems,
      fleetTechMap,
      driversList,
      withinDays: 14,
    });

    if (effectiveNotificationRole === 'SOFER') {
      const unitNorm = normalizePlate(effectiveUnitId);
      const tractorKey = normalizePlate(
        String(effectiveUnitTractor).split(' (')[0]
      );
      const cabMsgs: HeaderNotificationItem[] = Object.entries(driverMessages)
        .filter(([tId]) => normalizePlate(tId) === unitNorm)
        .flatMap(([tId, list]) =>
          (list || [])
            .filter((m) => m.from === 'admin')
            .map((m, idx) => ({
              id: `admin-msg:${tId}:${m.id}`,
              kind: 'admin_message' as const,
              title: `Mesaj Dispecerat (${effectiveUnitId})`,
              subtitle: m.text,
              timeLabel: m.time,
              targetTab: 'driver',
              trailerId: effectiveUnitId,
              priority: extractMsgEpoch(m.id, idx),
            }))
        )
        .sort((a, b) => (b.priority || 0) - (a.priority || 0));

      const assignedTrips: HeaderNotificationItem[] = planningCards
        .filter((c) => normalizePlate(c.trailerId) === unitNorm)
        .map((c) => ({
          id: `trip:${effectiveUnitId}:${c.id}`,
          kind: 'trip_assigned' as const,
          title: `Cursă: ${c.routeLabel}`,
          subtitle: `${c.clientName} · ${c.ldm} LDM · ${c.hourSlot}`,
          timeLabel: c.hourSlot,
          targetTab: 'driver',
          trailerId: effectiveUnitId,
        }));

      const cabDocAlerts: HeaderNotificationItem[] = docExpiryAlerts
        .filter((a) => {
          const entKey = normalizeExpiryPlateKey(a.entityLabel);
          const subKey = normalizeExpiryPlateKey(a.subEntityLabel || '');
          const trKey = normalizeExpiryPlateKey(a.trailerId || '');
          return (
            entKey === unitNorm ||
            (tractorKey && entKey === tractorKey) ||
            trKey === unitNorm ||
            subKey.includes(unitNorm) ||
            (tractorKey && subKey.includes(tractorKey))
          );
        })
        .map((a) => ({
          id: a.id,
          kind: 'doc_expiry' as const,
          title: `${a.entityLabel} · ${a.docLabel}`,
          subtitle: `${formatExpiryRelativeRo(a.days)} (${a.roDate})`,
          timeLabel: a.roDate,
          targetTab: 'driver',
          trailerId: effectiveUnitId,
        }));

      const cabTripDocNotifs: HeaderNotificationItem[] = tripDocs
        .filter((d) => {
          const dKey = normalizeExpiryPlateKey(d.trailerId);
          return dKey === unitNorm || (tractorKey && dKey === tractorKey);
        })
        .map((d) => ({
          id: `trip-doc:${d.id}`,
          kind: 'trip_assigned' as const,
          title: `Document cursă (${d.docKind}): ${d.title}`,
          subtitle: `Trimis de ${d.uploadedBy}`,
          targetTab: 'driver',
          trailerId: effectiveUnitId,
        }));

      return [...cabDocAlerts, ...cabTripDocNotifs, ...cabMsgs, ...assignedTrips];
    }

    const canOpenDriverCab =
      effectiveNotificationRole === 'ADMIN' ||
      effectiveNotificationRole === 'DISPECER';

    const fleetDocNotifs: HeaderNotificationItem[] = canOpenDriverCab
      ? docExpiryAlerts.map((a) => ({
        id: a.id,
        kind: 'doc_expiry' as const,
        title: `${a.entityLabel} · ${a.docLabel}`,
        subtitle: `${formatExpiryRelativeRo(a.days)} (${a.roDate})${a.detail ? ` · ${a.detail}` : ''}`,
        timeLabel: a.roDate,
        targetTab: a.targetTab,
        trailerId: a.trailerId,
      }))
      : [];

    const driverChatNotifs: HeaderNotificationItem[] = canOpenDriverCab
      ? Object.entries(driverMessages)
        .flatMap(([tId, list]) =>
          (list || [])
            .filter((m) => m.from === 'driver')
            .map((m, idx) => ({
              id: `drv-msg:${tId}:${m.id}`,
              kind: 'driver_message' as const,
              title: `Mesaj șofer · ${tId}`,
              subtitle: m.text,
              timeLabel: m.time,
              targetTab: 'driver',
              trailerId: tId,
              priority: extractMsgEpoch(m.id, idx),
            }))
        )
        .sort((a, b) => (b.priority || 0) - (a.priority || 0))
      : [];

    const expenseNotifs: HeaderNotificationItem[] = driverExpenses
      .filter((e) => e.status === 'Înregistrat')
      .map((e) => ({
        id: `drv-exp:${e.id}`,
        kind: 'driver_expense' as const,
        title: `Bon nou: ${e.vendorName || e.category}`,
        subtitle: `${e.driverName} (${e.trailerId}) · ${e.amount} ${e.currency}`,
        timeLabel: e.expenseDate,
        targetTab: 'invoicing',
      }));

    const proposalNotifs: HeaderNotificationItem[] = proposals
      .filter((p) => p.status === 'Pending review')
      .map((p) => ({
        id: `proposal:${p.id}`,
        kind: 'proposal' as const,
        title: `Ofertă client: ${p.clientName}`,
        subtitle: `${p.routeFrom} → ${p.routeTo} · ${p.ldmRequested} LDM · €${p.offeredPriceEur}`,
        timeLabel: p.loadingWindow,
        targetTab: 'offers',
      }));

    const orderNotifs: HeaderNotificationItem[] =
      effectiveNotificationRole !== 'FINANCIAR'
        ? unassignedOrders.map((o) => ({
          id: `order:${o.id}`,
          kind: 'order' as const,
          title: `Comandă nealocată: ${o.client}`,
          subtitle: `${o.fromCity} → ${o.toCity} · ${o.ldm} LDM`,
          timeLabel: o.loadingWindow,
          targetTab: 'today',
        }))
        : [];

    const financeOverdueNotifs: HeaderNotificationItem[] =
      financeAlerts?.overdueInvoices?.map((inv) => ({
        id: `fin-overdue:${inv.invoiceNo}`,
        kind: 'finance_overdue' as const,
        title: `Factură restantă ${inv.invoiceNo} (+${inv.daysDelta}z)`,
        subtitle: `${inv.client} · Rest ${inv.remainingAmount.toFixed(2)} ${inv.currency} (Scadență ${inv.dueDate})`,
        timeLabel: inv.dueDate,
        targetTab: 'invoicing',
      })) || [];

    const spvWatchdogNotifs: HeaderNotificationItem[] =
      financeAlerts?.spvExpiringInvoices?.map((inv) => ({
        id: `fin-spv:${inv.invoiceNo}`,
        kind: 'spv_watchdog' as const,
        title: `Watchdog 5 zile SPV: ${inv.invoiceNo}`,
        subtitle: `${inv.client} · Termen legal SPV: ${inv.spvDueDate}`,
        timeLabel: inv.spvDueDate,
        targetTab: 'invoicing',
      })) || [];

    return [
      ...financeOverdueNotifs,
      ...spvWatchdogNotifs,
      ...driverChatNotifs,
      ...expenseNotifs,
      ...fleetDocNotifs,
      ...proposalNotifs,
      ...orderNotifs,
    ];
  }, [
    effectiveNotificationRole,
    effectiveUnitId,
    effectiveUnitTractor,
    financeAlerts,
    driverMessages,
    planningCards,
    driverExpenses,
    proposals,
    unassignedOrders,
    fleetItems,
    fleetTechMap,
    driversList,
    tripDocs,
  ]);

  useEffect(() => {
    if (isStandaloneDriverPortal || effectiveNotificationRole === 'SOFER') {
      return;
    }
    if (activeTab === 'offers') {
      handleMarkNotificationsSeen(
        headerNotifications
          .filter((n) => n.kind === 'proposal')
          .map((n) => n.id)
      );
    } else if (activeTab === 'invoicing') {
      handleMarkNotificationsSeen(
        headerNotifications
          .filter((n) => n.kind === 'driver_expense')
          .map((n) => n.id)
      );
    } else if (activeTab === 'today') {
      handleMarkNotificationsSeen(
        headerNotifications
          .filter((n) => n.kind === 'order')
          .map((n) => n.id)
      );
    } else if (activeTab === 'fleet') {
      handleMarkNotificationsSeen(
        headerNotifications
          .filter(
            (n) =>
              n.kind === 'doc_expiry' &&
              (n.targetTab === 'fleet' || n.targetTab === 'fleet-expiring')
          )
          .map((n) => n.id)
      );
    } else if (activeTab === 'tacho') {
      handleMarkNotificationsSeen(
        headerNotifications
          .filter((n) => n.kind === 'doc_expiry' && n.targetTab === 'tacho')
          .map((n) => n.id)
      );
    } else if (activeTab === 'driver') {
      handleMarkNotificationsSeen(
        headerNotifications
          .filter(
            (n) =>
              n.kind === 'driver_message' &&
              n.trailerId === effectiveUnitId
          )
          .map((n) => n.id)
      );
    }
  }, [
    activeTab,
    effectiveUnitId,
    effectiveNotificationRole,
    handleMarkNotificationsSeen,
    headerNotifications,
    isStandaloneDriverPortal,
  ]);

  const dynamicIslandSummary = useMemo<DynamicIslandSummary>(() => {
    const roNow = getRomaniaZonedNow();
    const currentWeekOffset = getDefaultPlanningWeekOffset(roNow);
    const currentWeek = getPlanningWeekMeta(currentWeekOffset, roNow);
    const todayMeta = currentWeek.days.find((d) => d.isToday);
    const todayIso = todayMeta?.isoDate || '';
    const todayCards = planningCards.filter((c) => {
      if (todayIso && c.isoDate) return c.isoDate === todayIso;
      return (
        (c.weekOffset ?? 0) === currentWeekOffset &&
        Boolean(todayMeta && c.dayIndex === todayMeta.dayIndex)
      );
    });
    const todayTripsCount = new Set(
      todayCards.map((c) => c.tripNumber || c.id)
    ).size;
    const todayLdmSum = +todayCards
      .reduce((acc, c) => acc + Number(c.ldm || 0), 0)
      .toFixed(1);
    const todayTonsSum = +todayCards
      .reduce((acc, c) => acc + Number(c.weightTons || 0), 0)
      .toFixed(1);
    const activeTrucksCount = trailers.filter(
      (t) =>
        t.status === 'În tranzit' ||
        t.status === 'Încărcare' ||
        t.status === 'La descărcare'
    ).length;
    const freeLdmSum = +trailers
      .reduce((acc, t) => acc + Math.max(0, Number(t.freeLdm || 0)), 0)
      .toFixed(1);

    return {
      todayTripsCount,
      todayLdmSum,
      todayTonsSum,
      activeTrucksCount,
      totalTrucksCount: trailers.length,
      freeLdmSum,
      pendingProposalsCount,
      unassignedOrdersCount: unassignedOrders.length,
    };
  }, [
    planningCards,
    trailers,
    pendingProposalsCount,
    unassignedOrders.length,
  ]);

  // Link public ofertare client (/ofertare/<token> sau ?ofertare=<token>) — fără autentificare
  if (publicOfferRoute.isPublicOffer && publicOfferRoute.token) {
    return (
      <I18nProvider>
        <PublicClientOfferView
          token={publicOfferRoute.token}
          theme={theme}
          onToggleTheme={() => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))}
        />
      </I18nProvider>
    );
  }

  // Link public Portal Client Self-Service (/portal-client/<token> sau ?portal-client=<token>) — fără autentificare
  if (publicClientPortalRoute.isPublicClientPortal && publicClientPortalRoute.token) {
    return (
      <I18nProvider>
        <PublicFinanceClientPortal
          token={publicClientPortalRoute.token}
          theme={theme}
          onToggleTheme={() => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))}
        />
      </I18nProvider>
    );
  }

  // Link public Portal Contabil & SAGA (/portal-contabil/<token> sau ?portal-contabil=<token>) — fără autentificare
  if (publicAccountantPortalRoute.isPublicAccountantPortal && publicAccountantPortalRoute.token) {
    return (
      <I18nProvider>
        <PublicAccountantPortal
          token={publicAccountantPortalRoute.token}
          theme={theme}
          onToggleTheme={() => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))}
        />
      </I18nProvider>
    );
  }

  // Link separat Portal Șofer (/sofer sau /sofer/BH-67-STS) — cu PIN opțional configurabil din Utilizatori
  if (driverPortalRoute.isDriverPortalLink) {
    const cabKey = normalizeExpiryPlateKey(effectiveCabTrailerId);
    const isCabPinUnlocked =
      !driverPinRequired ||
      (Boolean(driverPinUnlockedPlate) &&
        (!driverPortalRoute.lockedTrailerId ||
          normalizeExpiryPlateKey(driverPinUnlockedPlate) === cabKey));

    return (
      <I18nProvider>
        <div
          data-theme={theme}
          className="min-h-screen tahoe-wallpaper text-[#f5f5f7] flex flex-col transition-colors duration-200"
        >
          <header className="tps-top-header tps-navy-header sticky top-0 z-40 w-full h-[76px] px-4 sm:px-6 border-b border-[var(--ui-separator)] flex items-center justify-between gap-2.5 shrink-0">
            <div className="tps-mobile-brand-wrap flex items-center gap-2.5 min-w-0">
              <DynamicBrandLogo height={36} compactMobileWordmark className="shrink-0" />
              <span className="hidden sm:inline-flex px-2.5 py-1 rounded-full text-[11px] font-bold bg-[#0A84FF]/20 text-[#64D2FF] border border-[#0A84FF]/35 whitespace-nowrap">
                Portal Șoferi
              </span>
            </div>

            <div className="tps-header-right-actions ms-auto flex items-center justify-end gap-1.5 sm:gap-3 shrink-0">
              <RomaniaLiveClock />
              <span
                aria-hidden="true"
                className="ro-clock-divider hidden sm:block h-4 w-px bg-white/15 shrink-0"
              />
              {isCabPinUnlocked && (
                <HeaderNotificationsMenu
                  items={headerNotifications}
                  seenIds={seenNotificationIds}
                  onMarkSeen={handleMarkNotificationsSeen}
                />
              )}
              <LanguageToggleBar />
              {renderHeaderUtilityControls()}
            </div>
          </header>

          <main className="p-3 sm:p-5 max-w-7xl w-full mx-auto flex-1 flex flex-col">
            {!driverStatusChecked ? (
              <div className="my-auto mx-auto w-full max-w-md tahoe-glass rounded-[28px] p-6 border border-white/15 shadow-2xl text-center space-y-2">
                <div className="text-[10.5px] font-extrabold uppercase tracking-wider text-[#64D2FF]">
                  Portal Șoferi
                </div>
                <div className="text-sm font-bold text-white">
                  Se verifică accesul securizat al cabinei...
                </div>
              </div>
            ) : !isCabPinUnlocked ? (
              <div className="my-auto mx-auto w-full max-w-md tahoe-glass rounded-[28px] p-6 border border-white/15 shadow-2xl space-y-4">
                <div className="flex items-center gap-3">
                  <div className="w-11 h-11 rounded-2xl bg-[#0A84FF]/20 border border-[#0A84FF]/40 text-[#64D2FF] flex items-center justify-center shrink-0">
                    <Lock className="w-5 h-5" />
                  </div>
                  <div>
                    <div className="text-[10.5px] font-extrabold uppercase tracking-wider text-[#64D2FF]">
                      Acces Securizat Cabină
                    </div>
                    <h2 className="text-lg font-extrabold text-white">
                      {driverPortalRoute.lockedTrailerId
                        ? `Camion ${driverPortalRoute.lockedTrailerId}`
                        : 'Portal Șoferi'}
                    </h2>
                  </div>
                </div>
                <p className="text-xs text-white/70">
                  Introdu codul PIN de cabină primit de la Dispecerat pentru a accesa cursele, harta HGV și documentele.
                </p>
                {driverPinError && (
                  <div className="px-3 py-2 rounded-xl bg-rose-500/15 border border-rose-500/35 text-xs font-bold text-rose-300">
                    {driverPinError}
                  </div>
                )}
                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    if (!driverPinInput.trim() || driverPinVerifying) return;
                    setDriverPinVerifying(true);
                    setDriverPinError(null);
                    try {
                      const resp = await apiVerifyDriverPortalPin(
                        activeTenantId,
                        driverPortalRoute.lockedTrailerId || '',
                        driverPinInput.trim()
                      );
                      if (resp.ok && resp.unlocked) {
                        const resolvedPlate =
                          resp.plate || effectiveCabTrailerId || 'BH 67 STS';
                        setDriverPinUnlockedPlate(resolvedPlate);
                        if (resp.plate) setDriverTrailerId(resp.plate);
                        try {
                          sessionStorage.setItem(
                            'bluetrans_driver_pin_unlock_v1',
                            resolvedPlate
                          );
                          if (resp.driverToken) {
                            sessionStorage.setItem(
                              DRIVER_PORTAL_TOKEN_KEY,
                              resp.driverToken
                            );
                          }
                        } catch {
                          // ignore
                        }
                        if (resp.driverToken) {
                          setDriverPortalToken(resp.driverToken);
                          setFleetDocsDriverToken(resp.driverToken);
                        }
                      } else {
                        setDriverPinError(resp.error || 'Cod PIN incorect.');
                      }
                    } finally {
                      setDriverPinVerifying(false);
                    }
                  }}
                  className="space-y-3"
                >
                  <div className="relative">
                    <KeyRound className="w-4 h-4 text-[#FF9F0A] absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="password"
                      inputMode="numeric"
                      autoComplete="one-time-code"
                      maxLength={8}
                      required
                      value={driverPinInput}
                      onChange={(e) => setDriverPinInput(e.target.value)}
                      placeholder="Cod PIN cabină"
                      data-testid="driver-pin-input"
                      className="w-full rounded-2xl pl-10 pr-4 py-3 text-sm font-bold tracking-widest bg-black/35 border border-white/20 text-white"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={driverPinVerifying}
                    data-testid="driver-pin-submit-btn"
                    className="w-full py-3 rounded-full bg-[#0A84FF] hover:bg-[#0071E3] text-white text-sm font-extrabold cursor-pointer disabled:opacity-50 shadow-md"
                  >
                    {driverPinVerifying ? 'Se verifică...' : 'Deblochează Cabină'}
                  </button>
                </form>
              </div>
            ) : (
              <DriverPortalView
                trailers={trailers}
                selectedDriverTrailerId={effectiveCabTrailerId}
                onSelectDriverTrailerId={setDriverTrailerId}
                isStrictDriverRole={Boolean(driverPortalRoute.lockedTrailerId)}
                showMobileBottomDock
                swapScenarios={swapScenarios}
                onConfirmDriverSwap={handleConfirmDriverSwap}
                authToken={authToken}
                driverToken={driverPortalToken}
                tenantId={activeTenantId}
                podFiles={podFiles}
                tripDocs={tripDocs}
                planningCards={planningCards}
                activeLoads={activeLoads}
                driverExpenses={driverExpenses}
                serverCheckins={driverCheckins}
                serverMessages={driverMessages}
                onDriverRampCheckin={handleDriverRampCheckin}
                onDriverTachoUpdate={handleDriverTachoUpdate}
                onDriverChatSend={handleDriverChatSend}
                onPodUploaded={(pod) => setPodFiles((prev) => [pod, ...prev])}
                onSubmitDriverExpense={handleSubmitDriverExpense}
                onDeleteDriverExpense={handleDeleteDriverExpense}
                onUpdateDriverExpenseStatus={handleUpdateDriverExpenseStatus}
              />
            )}
          </main>
        </div>
      </I18nProvider>
    );
  }

  if (!isAuthenticated || hasInviteQuery) {
    return (
      <I18nProvider>
        <LoginView
          theme={theme}
          onToggleTheme={() => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))}
          onAuthenticated={handleAuthenticated}
        />
      </I18nProvider>
    );
  }

  if (userRole === 'ADMIN' && loggedUserTenantId === 'all' && superAdminMode === 'CONSOLE') {
    return (
      <I18nProvider>
        <SuperAdminConsoleView
          authToken={authToken}
          currentUserId={loggedUserId}
          loggedUserName={loggedUserName}
          loggedUserEmail={loggedUserEmail}
          tenants={tenants}
          activeTenantId={activeTenantId}
          theme={theme}
          onToggleTheme={() => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))}
          isFullscreen={isAppFullscreen}
          onToggleFullscreen={handleToggleFullscreen}
          onInspectTenant={handleInspectTenant}
          onTenantsUpdated={setTenants}
          onLogout={handleLogout}
        />
      </I18nProvider>
    );
  }

  return (
    <I18nProvider>
      <div
        data-theme={theme}
        className="min-h-screen tahoe-wallpaper text-[#f5f5f7] flex flex-col lg:flex-row transition-colors duration-200"
      >
        {/* =====================================================================
          DESKTOP SIDEBAR — Docked Full-Height Sidebar
      ====================================================================== */}
        <aside className="tps-navy-sidebar hidden lg:flex lg:w-64 border-r border-[var(--ui-separator)] shrink-0 flex-col sticky top-0 h-screen overflow-hidden">
          {/* Brand Header: Dynamic Blue Trans Spedition Logo — Exact Same 76px Height as Top Header */}
          <div className="tps-brand-bar h-[76px] px-3.5 border-b border-[var(--ui-separator)] flex items-center justify-center shrink-0">
            <DynamicBrandLogo
              height={42}
              variant="horizontal"
              companyName={activeTenant?.name}
              companyTagline={activeTenant?.slogan || activeTenant?.city}
              isWhiteLabel={Boolean(activeTenant && activeTenant.id !== 'blue-trans')}
              onClick={() =>
                handleNavigate(
                  userRole === 'SOFER'
                    ? 'driver'
                    : userRole === 'FINANCIAR'
                      ? 'fleet'
                      : 'control'
                )
              }
            />
          </div>

          {/* Navigation Items — macOS Tahoe Pill Selection (fit 10 items cleanly, no visible scrollbar) */}
          <nav aria-label="Meniu principal" className="px-2.5 py-2 space-y-0.5 flex-1 min-h-0 overflow-y-auto no-scrollbar">
            <div className="px-3 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-white/40">
              Meniu
            </div>
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive = navGroupOf(activeTab) === item.id;
              const isFinanceParent = item.id === 'invoicing';
              const showFinanceTree = isFinanceParent && sidebarFinanceExpanded;

              const selectFinanceSection = (nextSubTab: FinanceModuleTab) => {
                setFinanceModuleTab(nextSubTab);
                setFinanceRouteResetNonce((n) => n + 1);
                if (activeTab !== 'invoicing') {
                  handleNavigate('invoicing');
                } else {
                  setSidebarFinanceExpanded(true);
                  setMobileMoreOpen(false);
                }
              };

              return (
                <div key={item.id} className="space-y-0.5">
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      aria-current={isActive ? 'page' : undefined}
                      onClick={() => {
                        if (isFinanceParent && isActive) {
                          setSidebarFinanceExpanded((prev) => !prev);
                          setMobileMoreOpen(false);
                        } else {
                          handleNavigate(navTarget(item.id));
                          setMobileMoreOpen(false);
                        }
                      }}
                      className={`tps-nav-tab-btn flex-1 min-w-0 text-left px-3.5 py-1.5 rounded-[13px] font-semibold border flex items-center justify-between group cursor-pointer ${isActive
                        ? 'tps-sidebar-item-active'
                        : 'border-transparent hover:bg-white/8 text-white/80 hover:text-white'
                        }`}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <Icon
                          className={`w-[17px] h-[17px] shrink-0 transition-transform duration-200 group-hover:scale-105 ${isActive
                            ? ''
                            : item.highlight
                              ? 'text-[#FF9F0A]'
                              : 'text-[var(--tenant-accent-text)] opacity-85'
                            }`}
                        />
                        <div className="truncate">
                          <div className="tps-sidebar-title text-[13px] font-semibold leading-tight truncate">
                            {item.label}
                          </div>
                          <div
                            className={`tps-sidebar-sub text-[10.5px] leading-tight truncate mt-0.5 ${isActive ? 'text-white/80' : 'text-white/45'
                              }`}
                          >
                            {item.sub}
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-1 shrink-0 ml-1">
                        {item.badge && (
                          <span
                            className={`tps-sidebar-badge px-2 py-0.5 rounded-full text-[10px] font-bold shrink-0 ${isActive
                              ? 'bg-white/25 text-white'
                              : item.highlight
                                ? 'bg-[#FF9F0A]/20 text-[#FF9F0A] border border-[#FF9F0A]/30'
                                : 'bg-white/10 text-white/75'
                              }`}
                          >
                            {item.badge}
                          </span>
                        )}
                        {isFinanceParent && (
                          <ChevronDown
                            className={`w-3.5 h-3.5 text-white/55 transition-transform duration-200 ${
                              showFinanceTree ? '' : '-rotate-90'
                            }`}
                          />
                        )}
                      </div>
                    </button>
                  </div>

                  {showFinanceTree && (
                    <div
                      role="group"
                      aria-label="Submeniu Facturare Smart Invoice"
                      className="ml-3.5 mt-1 mb-1.5 pl-2.5 border-l border-white/10 space-y-0.5"
                    >
                      {(
                        [
                          { key: 'facturi', label: 'Facturi', IconComp: FileText, items: SMART_INVOICE_NAV_CONFIG.facturi },
                          { key: 'banca', label: 'Bancă & Extrase', IconComp: Landmark, items: SMART_INVOICE_NAV_CONFIG.banca },
                        ] as const
                      ).map(({ key, label, IconComp, items }) => {
                        const groupActive = items.some((s) => s.id === financeModuleTab);
                        const isGroupOpen = sidebarFinanceGroups[key];
                        return (
                          <div key={key}>
                            <button
                              type="button"
                              onClick={() =>
                                setSidebarFinanceGroups((g) => ({ ...g, [key]: !isGroupOpen }))
                              }
                              className={`w-full flex items-center justify-between gap-2 px-2.5 py-1 rounded-full text-[12px] font-semibold transition-colors cursor-pointer ${
                                groupActive
                                  ? 'text-white bg-white/[0.06]'
                                  : 'text-white/70 hover:text-white hover:bg-white/[0.05]'
                              }`}
                            >
                              <span className="flex items-center gap-2 min-w-0">
                                <IconComp className="w-3.5 h-3.5 text-[#64D2FF] shrink-0" />
                                <span className="truncate">{label}</span>
                              </span>
                              <ChevronDown
                                className={`w-3 h-3 text-white/50 transition-transform ${
                                  isGroupOpen ? '' : '-rotate-90'
                                }`}
                              />
                            </button>

                            {isGroupOpen && (
                              <div className="ml-2.5 mt-0.5 mb-1 pl-2 border-l border-white/10 space-y-0.5">
                                {items.map((sub) => {
                                  const SubIcon = sub.icon;
                                  const subActive = isActive && financeModuleTab === sub.id;
                                  const cnt = financeSidebarCounts[sub.id];
                                  return (
                                    <button
                                      key={sub.id}
                                      type="button"
                                      onClick={() => selectFinanceSection(sub.id)}
                                      className={`w-full flex items-center justify-between gap-1.5 px-2.5 py-1 rounded-full text-[11.5px] transition-all cursor-pointer ${
                                        subActive
                                          ? 'apple-btn-prominent font-semibold text-white'
                                          : 'text-white/70 hover:text-white hover:bg-white/[0.05]'
                                      }`}
                                    >
                                      <span className="flex items-center gap-1.5 min-w-0">
                                        <SubIcon className="w-3.5 h-3.5 shrink-0" />
                                        <span className="truncate">{sub.label}</span>
                                      </span>
                                      {cnt !== undefined && cnt > 0 && (
                                        <span className="text-[10px] tabular-nums opacity-75">{cnt}</span>
                                      )}
                                    </button>
                                  );
                                })}
                              </div>
                            )}
                          </div>
                        );
                      })}

                      {/* Secțiuni independente */}
                      <div className="pt-1 border-t border-white/10 space-y-0.5">
                        {SMART_INVOICE_NAV_CONFIG.standalone.map((sub) => {
                          const SubIcon = sub.icon;
                          const subActive = isActive && financeModuleTab === sub.id;
                          const cnt = financeSidebarCounts[sub.id];
                          return (
                            <button
                              key={sub.id}
                              type="button"
                              onClick={() => selectFinanceSection(sub.id)}
                              className={`w-full flex items-center justify-between gap-1.5 px-2.5 py-1 rounded-full text-[11.5px] transition-all cursor-pointer ${
                                subActive
                                  ? 'apple-btn-prominent font-semibold text-white'
                                  : 'text-white/70 hover:text-white hover:bg-white/[0.05]'
                              }`}
                            >
                              <span className="flex items-center gap-1.5 min-w-0">
                                <SubIcon className="w-3.5 h-3.5 shrink-0" />
                                <span className="truncate">{sub.label}</span>
                              </span>
                              {cnt !== undefined && cnt > 0 && (
                                <span className="text-[10px] tabular-nums opacity-75">{cnt}</span>
                              )}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </nav>

          {/* Bottom macOS Tahoe User Profile Card + Version & Build Timestamp */}
          <div className="px-2.5 pb-2.5 pt-1 space-y-1.5 shrink-0">
            <div className="p-2.5 rounded-[18px] tahoe-card-inner space-y-1 text-xs">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-bold uppercase tracking-wider text-[#64D2FF]">
                  {roleMeta[userRole].title}
                </span>
                <span className="w-2 h-2 rounded-full bg-[#30D158]" />
              </div>
              <div>
                <div className="font-bold text-white truncate">
                  {loggedUserName}
                </div>
                <div className="text-[11px] text-white/55 truncate mt-0.5">
                  {loggedUserEmail}
                </div>
              </div>
            </div>

            <div
              className="tps-sidebar-build-meta px-2 pt-0.5 flex items-center justify-between gap-2 text-[10.5px] tabular-nums text-white/50 select-none"
              title={`Versiunea aplicației v${APP_VERSION} · Build generat la ${APP_BUILD_DATE_RO} (Ora României)`}
            >
              <span className="font-bold text-white/70">v{APP_VERSION}</span>
              <time dateTime={APP_BUILD_ISO || undefined} className="truncate">
                Build: {APP_BUILD_DATE_RO}
              </time>
            </div>
          </div>
        </aside>

        {/* =====================================================================
          MAIN CONTENT AREA (Mobile + Desktop)
      ====================================================================== */}
        <div className="flex-1 flex flex-col min-w-0">
          {/* Top Edge-to-Edge Header Bar — Exact Same 76px Height as Sidebar Brand Header */}
          <header className="tps-top-header tps-navy-header sticky top-0 z-40 w-full h-[76px] px-4 sm:px-6 border-b border-[var(--ui-separator)] flex items-center justify-between gap-2.5 sm:gap-4 shrink-0">
            {/* Left Group: Mobile Brand Only (Hidden on Desktop to avoid duplicating sidebar brand) */}
            <div className="tps-mobile-brand-wrap flex lg:hidden items-center gap-2 min-w-0 shrink">
              <DynamicBrandLogo
                height={32}
                compactMobileWordmark
                companyName={activeTenant?.name}
                companyTagline={activeTenant?.slogan || activeTenant?.city}
                isWhiteLabel={Boolean(activeTenant && activeTenant.id !== 'blue-trans')}
                className="shrink-0"
                onClick={() =>
                  handleNavigate(userRole === 'SOFER' ? 'driver' : 'control')
                }
              />
              <span className="hidden md:inline text-xs font-bold text-white tracking-tight truncate">
                {currentTabObj.label}
              </span>
            </div>

            {/* Center Interactive Apple Dynamic Island (Desktop / Large Dispatch Screens — Centrat pe antet) */}
            <div className="hidden lg:flex flex-1 items-center justify-center min-w-0 px-2 lg:ps-10 xl:ps-[220px] 2xl:ps-[440px]">
              <HeaderDynamicIsland
                notifications={headerNotifications}
                seenIds={seenNotificationIds}
                summary={dynamicIslandSummary}
                onNavigate={handleNavigate}
                userRole={userRole}
              />
            </div>

            {/* Right Group: Optional Super-Admin Return Pill + Clock & Action Controls */}
            <div className="tps-header-right-actions ms-auto flex items-center justify-end gap-1.5 sm:gap-3 shrink-0">
              {userRole === 'ADMIN' && loggedUserTenantId === 'all' && superAdminMode === 'TENANT' && (
                <button
                  type="button"
                  data-testid="superadmin-return-btn"
                  onClick={handleReturnToSuperAdmin}
                  title="Înapoi la Panoul Super-Admin SaaS"
                  className="tahoe-btn-secondary px-2.5 sm:px-3 py-1.5 rounded-full text-[11px] font-bold text-[#64D2FF] inline-flex items-center gap-1.5 cursor-pointer shrink-0"
                >
                  <span className="whitespace-nowrap">← Super-Admin</span>
                </button>
              )}

              <RomaniaLiveClock />

              <span
                aria-hidden="true"
                className="ro-clock-divider hidden sm:block h-4 w-px bg-white/15 shrink-0"
              />
              <HeaderNotificationsMenu
                items={headerNotifications}
                seenIds={seenNotificationIds}
                onMarkSeen={handleMarkNotificationsSeen}
                onNavigate={handleNavigate}
              />

              {/* Top Flag Language Switcher (RO | EN | FR | DE) */}
              <LanguageToggleBar />

              {/* Theme + Refresh + Full Screen Toggle Controls */}
              {renderHeaderUtilityControls()}

              {/* Icon-Only Logout Button */}
              <button
                onClick={handleLogout}
                className="w-9 h-9 rounded-full bg-rose-500/15 hover:bg-rose-500/25 border border-rose-500/35 text-rose-300 flex items-center justify-center transition cursor-pointer"
                title="Deconectare"
                aria-label="Deconectare"
              >
                <LogOut className="w-4 h-4" />
              </button>
            </div>
          </header>

          {/* Main View Container — Full Width normally, Balanced Cockpit Container on Ultra-Wide */}
          <main className="tps-main-workspace p-3 sm:p-4 lg:px-4 lg:py-4 pb-28 lg:pb-8 flex-1 max-w-full w-full mx-auto">
            {tabBar.length > 1 && (
              <div className="flex flex-nowrap items-center justify-between gap-2 mb-2.5 sm:mb-3">
                <div
                  role="group"
                  aria-label="Sub-navigare secțiune"
                  className={`tps-subtab-scroller tps-segmented-control w-full grid ${tabBar.length === 4
                    ? 'grid-cols-4'
                    : tabBar.length === 3
                      ? 'grid-cols-3'
                      : 'grid-cols-2'
                    } gap-1 sm:w-auto sm:inline-flex sm:flex-nowrap sm:items-center sm:overflow-x-auto no-scrollbar rounded-full border border-white/10 min-w-0`}
                >
                  {tabBar.map((tb) => {
                    const isTabActive = activeTab === tb.id;
                    return (
                      <button
                        key={tb.id}
                        type="button"
                        aria-current={isTabActive ? 'page' : undefined}
                        aria-pressed={isTabActive}
                        onClick={(e) => {
                          handleNavigate(tb.id);
                          e.currentTarget.scrollIntoView({
                            block: 'nearest',
                            inline: 'nearest',
                          });
                        }}
                        className={`tps-nav-tab-btn tps-segmented-item min-w-0 w-full sm:w-auto min-h-[36px] sm:min-h-0 px-2.5 py-1.5 sm:px-4 sm:py-1.5 rounded-full text-[11px] sm:text-xs font-semibold border border-transparent flex items-center justify-center gap-1 sm:gap-1.5 whitespace-nowrap sm:shrink-0 cursor-pointer ${isTabActive
                          ? 'text-white'
                          : 'text-white/75 hover:text-white'
                          }`}
                      >
                        <span className="sm:hidden truncate">{tb.mobileLabel}</span>
                        <span className="hidden sm:inline">{tb.label}</span>
                        {tb.id === 'offers' && pendingProposalsCount > 0 && (
                          <span className="px-1.5 py-0.5 rounded-full text-[10px] font-extrabold bg-[#FF9F0A]/25 text-[#FF9F0A] shrink-0">
                            {pendingProposalsCount}
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {serverConflictBanner && (
              <div className="mb-3 rounded-xl border border-[#0A84FF]/35 bg-[#0A84FF]/15 px-3.5 py-2.5 flex items-center justify-between gap-3 text-xs text-white shadow-sm">
                <span className="font-medium leading-snug">{serverConflictBanner}</span>
                <button
                  type="button"
                  onClick={() => setServerConflictBanner(null)}
                  className="px-2.5 py-1 rounded-lg bg-white/10 hover:bg-white/20 text-[11px] font-semibold shrink-0 cursor-pointer"
                >
                  Închide
                </button>
              </div>
            )}

            {activeTab === 'today' && userRole !== 'SOFER' && (
              <TodayView
                trailers={trailers}
                unassignedOrders={unassignedOrders}
                proposals={proposals}
                fleetItems={fleetItems}
                fleetTechMap={fleetTechMap}
                driversList={driversList}
                onNavigate={handleNavigate}
                onAssignOrderToTrailer={handleAssignOrderToTrailer}
                onAcceptProposal={handleAcceptProposal}
                onCounterOfferProposal={handleCounterOfferProposal}
                onDeclineProposal={handleDeclineProposal}
              />
            )}

            {activeTab === 'control' && (
              <ControlCenterView
                trailers={trailers}
                planningCards={planningCards}
                matches={SMART_GROUPAGE_MATCHES}
                proposals={proposals}
                swapScenarios={swapScenarios}
                invoices={invoices}
                activeLoads={activeLoads}
                lastCargoTrackSyncAt={lastCargoTrackSyncAt}
                isSyncingCargoTrack={isSyncingCargoTrack}
                tempSensorTrailerPlate={
                  integrationStatus?.cargoTrack?.tempSensorTrailerPlate || 'BH 67 STS'
                }
                onSyncCargoTrack={handleSyncCargoTrack}
                onNavigate={handleNavigate}
              />
            )}

            {activeTab === 'planning' && (
              <Planning7DaysView
                trailers={trailers}
                unassignedOrders={unassignedOrders}
                proposals={proposals}
                cards={planningCards}
                setCards={setPlanningCards}
                invoicedTripRefs={invoicedTripRefs}
                initialSelectedTrailerId={selectedTrailerId}
                tripDocs={tripDocs}
                authToken={authToken}
                tenantId={activeTenantId}
                onUploadTripDoc={handleUploadTripDoc}
                onDeleteTripDoc={handleDeleteTripDoc}
                onAssignOrderToTrailer={handleAssignOrderToTrailer}
                onCreateDirectTrip={handleCreateDirectTrip}
                onDeletePlanningCard={handleDeletePlanningCard}
                onMovePlanningCardToWarehouse={handleMovePlanningCardToWarehouse}
                onMoveScheduleBlock={() => { }}
                onUpdateBulkhead={handleUpdateBulkhead}
                onReassignCardTrailer={handleReassignCardTrailer}
                onUpdateCardSync={handleUpdateCardSync}
              />
            )}

            {activeTab === 'orders' && (
              <OrdersAndTripsView
                unassignedOrders={unassignedOrders}
                trailers={trailers}
                activeLoads={activeLoads}
                setActiveLoads={setActiveLoads}
                invoicedTripRefs={invoicedTripRefs}
                onCreateOrder={handleCreateOrder}
                onImportOrders={handleImportOrders}
                onAssignOrderToTrailer={handleAssignOrderToTrailer}
                onMoveOrderToWarehouse={handleMoveOrderToWarehouse}
                focusAllocationNonce={ordersFocusNonce}
                tripDocs={tripDocs}
                authToken={authToken}
                tenantId={activeTenantId}
                onUploadTripDoc={handleUploadTripDoc}
                onDeleteTripDoc={handleDeleteTripDoc}
                onUpdateActiveLoadSync={handleUpdateActiveLoadSync}
                onUpdatePendingOrder={(updated) =>
                  setUnassignedOrders((prev) =>
                    prev.map((o) => (o.id === updated.id ? updated : o))
                  )
                }
                onBulkUpdatePendingOrders={(ids, updater) =>
                  setUnassignedOrders((prev) =>
                    prev.map((o) => (ids.includes(o.id) ? updater(o) : o))
                  )
                }
                onDeletePendingOrders={(ids) =>
                  setUnassignedOrders((prev) =>
                    prev.filter((o) => !ids.includes(o.id))
                  )
                }
                currentUserName={loggedUserName}
                planningCards={planningCards}
                fleetItems={fleetItems}
                driversList={driversList}
              />
            )}

            {activeTab === 'groupage' && (
              <SmartGroupageView
                trailers={trailers}
                matches={SMART_GROUPAGE_MATCHES}
                futureSlots={FUTURE_AVAILABILITY_SLOTS}
                unassignedOrders={unassignedOrders}
                planningCards={planningCards}
                exchangeMatches={exchangeMatches}
                isScanningExchanges={isScanningExchanges}
                onScanExchanges={handleScanExchanges}
                onConfirmGroupageVariant={handleConfirmGroupageVariant}
                onApproveCargoTransfer={handleApproveCargoTransfer}
                onAcceptGroupageMatch={handleAcceptGroupageMatch}
                onNavigateToOffers={() => handleNavigate('offers')}
              />
            )}

            {activeTab === 'swap' && (
              <TrailerSwapView
                trailers={trailers}
                scenarios={swapScenarios}
                onChangeScenarios={setSwapScenarios}
                onExecuteSwap={handleExecuteSwap}
              />
            )}

            {activeTab === 'offers' && (
              <ClientOffersView
                proposals={proposals}
                trailers={trailers}
                clientsList={clientsList}
                onAcceptProposal={handleAcceptProposal}
                onCounterOfferProposal={handleCounterOfferProposal}
                onDeclineProposal={handleDeclineProposal}
                onCreateNewProposal={handleCreateNewProposal}
                authToken={authToken}
                tenantId={activeTenantId}
                companyName={activeTenant?.name || 'BLUE TRANS SPEDITION'}
                offerLinks={offerLinks}
                onOfferLinkCreated={(link) =>
                  setOfferLinks((prev) => [link, ...prev.filter((l) => l.token !== link.token)])
                }
                onNotificationSent={(entry) => setOutbox((prev) => [entry, ...prev])}
              />
            )}

            {(activeTab === 'fleet' ||
              activeTab === 'clients' ||
              activeTab === 'tacho' ||
              activeTab === 'invoicing' ||
              activeTab === 'analysis') && (
                <TmsOperationsView
                  trailers={trailers}
                  subTab={
                    activeTab === 'clients'
                      ? 'clients'
                      : activeTab === 'tacho'
                        ? 'tacho'
                        : activeTab === 'invoicing'
                          ? 'invoicing'
                          : 'fleet'
                  }
                  fleetJumpFilter={fleetJumpFilter}
                  userRole={userRole}
                  authToken={authToken}
                  activeTenant={activeTenant}
                  tenants={tenants}
                  integrationStatus={integrationStatus}
                  legalProfile={integrationStatus?.legalProfile}
                  podFiles={podFiles}
                  driverExpenses={driverExpenses}
                  outbox={outbox}
                  onIntegrationUpdated={setIntegrationStatus}
                  onSyncCargoTrack={handleSyncCargoTrack}
                  onScanExchanges={handleScanExchanges}
                  fleetItems={fleetItems}
                  onFleetItemsChange={handleFleetItemsChange}
                  fleetTechMap={fleetTechMap}
                  onFleetTechMapChange={handleFleetTechMapChange}
                  fleetVinsMap={fleetVinsMap}
                  onFleetVinsMapChange={handleFleetVinsMapChange}
                  driversList={driversList}
                  onDriversListChange={handleDriversListChange}
                  clientsList={clientsList}
                  onClientsListChange={handleClientsListChange}
                  invoices={invoices}
                  onInvoicesChange={handleInvoicesChange}
                  uitCodes={uitCodes}
                  onUitCodesChange={setUitCodes}
                  onUpdateDriverExpenseStatus={handleUpdateDriverExpenseStatus}
                  onDeleteDriverExpense={handleDeleteDriverExpense}
                  productionMode={productionMode}
                  onWorkspaceReplaced={applyWorkspacePayload}
                  financeModuleTab={financeModuleTab}
                  onFinanceModuleTabChange={setFinanceModuleTab}
                  financeRouteResetNonce={financeRouteResetNonce}
                  onFinanceSidebarCountsChange={setFinanceSidebarCounts}
                />
              )}

            {activeTab === 'reports' && userRole !== 'SOFER' && (
              <ReportsView
                trailers={trailers}
                planningCards={planningCards}
                activeLoads={activeLoads}
                unassignedOrders={unassignedOrders}
                invoices={invoices}
                driverExpenses={driverExpenses}
                clientsList={clientsList}
                fleetItems={fleetItems}
                fleetTechMap={fleetTechMap}
                driversList={driversList}
                userRole={userRole}
                onNavigate={handleNavigate}
              />
            )}

            {activeTab === 'users' && userRole === 'ADMIN' && (
              <UsersAdminView
                authToken={authToken}
                currentUserId={loggedUserId}
                trailers={trailers}
                tenantId={activeTenantId}
                tenants={tenants}
                isSuperAdmin={false}
                driverPortalSecurity={driverPortalSecurity}
                onDriverPortalSecurityChange={setDriverPortalSecurity}
                onTenantsUpdated={setTenants}
                onUsersChanged={setPendingInvitesCount}
              />
            )}

            {(activeTab === 'driver' || userRole === 'SOFER') && (
              <DriverPortalView
                trailers={trailers}
                selectedDriverTrailerId={driverTrailerId}
                onSelectDriverTrailerId={setDriverTrailerId}
                isStrictDriverRole={userRole === 'SOFER'}
                showMobileBottomDock={userRole === 'SOFER'}
                swapScenarios={swapScenarios}
                onConfirmDriverSwap={handleConfirmDriverSwap}
                authToken={authToken}
                driverToken={driverPortalToken}
                tenantId={activeTenantId}
                podFiles={podFiles}
                tripDocs={tripDocs}
                planningCards={planningCards}
                activeLoads={activeLoads}
                driverExpenses={driverExpenses}
                serverCheckins={driverCheckins}
                serverMessages={driverMessages}
                onDriverRampCheckin={handleDriverRampCheckin}
                onDriverTachoUpdate={handleDriverTachoUpdate}
                onDriverChatSend={handleDriverChatSend}
                onPodUploaded={(pod) => setPodFiles((prev) => [pod, ...prev])}
                onSubmitDriverExpense={handleSubmitDriverExpense}
                onDeleteDriverExpense={handleDeleteDriverExpense}
                onUpdateDriverExpenseStatus={handleUpdateDriverExpenseStatus}
              />
            )}
          </main>

          {showAuditLog && (
            <AuditLogModal entries={auditLog} onClose={() => setShowAuditLog(false)} />
          )}
        </div>

        {/* =====================================================================
          MOBILE DOCKED STICKY BOTTOM BAR (Admin/Staff Tabs; SOFER uses 4-tab Driver Dock)
      ====================================================================== */}
        {userRole !== 'SOFER' && (
          <nav
            aria-label="Meniu mobil"
            className="tps-mobile-dock lg:hidden fixed inset-x-0 bottom-0 z-[45] flex items-center justify-between gap-0.5"
          >
            {primaryMobileTabs.map((item) => {
              const Icon = item.icon;
              const isActive = navGroupOf(activeTab) === item.id && !mobileMoreOpen;
              return (
                <button
                  key={item.id}
                  type="button"
                  aria-current={isActive ? 'page' : undefined}
                  onClick={() => {
                    setMobileMoreOpen(false);
                    handleNavigate(navTarget(item.id));
                  }}
                  className={`tps-nav-tab-btn tps-mobile-tab-item flex-1 min-w-0 min-h-[48px] flex flex-col items-center justify-center py-1 px-0.5 rounded-2xl border cursor-pointer ${isActive
                    ? 'tps-sidebar-item-active'
                    : 'border-transparent text-white/70 hover:text-white'
                    }`}
                >
                  <span className="relative inline-flex items-center justify-center">
                    <Icon className="w-[17px] h-[17px] shrink-0" aria-hidden="true" />
                    {item.badge && (
                      <span
                        aria-hidden="true"
                        className={`tps-mobile-tab-badge absolute -top-1.5 -right-2.5 min-w-[14px] h-[14px] px-1 rounded-full text-[8.5px] font-extrabold tabular-nums leading-none flex items-center justify-center ${isActive
                          ? 'bg-[#007AFF] text-white'
                          : 'bg-[#FF9F0A] text-[#080d1a]'
                          }`}
                      >
                        {item.badge}
                      </span>
                    )}
                  </span>
                  <span className="tps-sidebar-title text-[9px] min-[380px]:text-[9.5px] sm:text-[10.5px] font-semibold mt-0.5 leading-tight tracking-[-0.015em] whitespace-nowrap max-w-full">
                    {item.shortLabel}
                  </span>
                </button>
              );
            })}

            {/* Compact Icon-Only Three-Dots (•••) Trigger — No "Mai mult" / "Meniu" Text */}
            <button
              type="button"
              aria-expanded={mobileMoreOpen}
              aria-controls="mobile-more-sheet"
              aria-label="Meniu opțiuni secundare"
              onClick={() => setMobileMoreOpen((v) => !v)}
              className={`tps-nav-tab-btn tps-mobile-more-trigger relative w-10 min-[390px]:w-11 min-w-[42px] min-[390px]:min-w-[44px] min-h-[48px] shrink-0 flex items-center justify-center rounded-2xl border cursor-pointer ${secondaryMobileTabs.some((t) => t.id === navGroupOf(activeTab)) ||
                mobileMoreOpen
                ? 'tps-sidebar-item-active'
                : 'border-transparent text-white/70 hover:text-white'
                }`}
            >
              {mobileMoreOpen ? (
                <X className="w-5 h-5 shrink-0" aria-hidden="true" />
              ) : (
                <MoreHorizontal className="w-5 h-5 shrink-0" aria-hidden="true" />
              )}
              {secondaryMobileTabs.some((t) => Boolean(t.badge)) &&
                !mobileMoreOpen && (
                  <span
                    aria-hidden="true"
                    className="absolute top-2 right-2 w-2 h-2 rounded-full bg-[#FF9F0A]"
                  />
                )}
            </button>
          </nav>
        )}

        {/* Mobile Secondary Options Sheet (•••) — Anchored Cleanly Above Docked Bottom Bar */}
        {mobileMoreOpen && (
          <div
            id="mobile-more-sheet"
            onClick={() => setMobileMoreOpen(false)}
            className="modal-backdrop-lock lg:hidden fixed inset-0 z-[44] bg-black/60 backdrop-blur-xs flex items-end justify-center px-3 pt-3 pb-[calc(4.5rem+env(safe-area-inset-bottom,0px))]"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              role="dialog"
              aria-modal="true"
              aria-label="Meniu opțiuni și cont"
              className="w-full max-w-md rounded-[24px] tahoe-glass-elevated p-3.5 space-y-2 max-h-[75dvh] overflow-y-auto"
            >
              <div className="flex items-center justify-between px-2 pb-0.5">
                <span className="text-[11px] font-bold uppercase tracking-wider text-white/55">
                  Opțiuni & Cont
                </span>
                <span className="text-[10.5px] font-semibold tabular-nums text-white/45">
                  v{APP_VERSION}
                </span>
              </div>

              {userRole === 'ADMIN' && loggedUserTenantId === 'all' && superAdminMode === 'TENANT' && (
                <button
                  type="button"
                  onClick={() => {
                    setMobileMoreOpen(false);
                    handleReturnToSuperAdmin();
                  }}
                  className="w-full min-h-[42px] px-4 py-2 rounded-2xl border border-[var(--tenant-accent-border)] bg-[var(--tenant-accent-soft)] text-[var(--tenant-accent-text)] text-xs font-bold flex items-center justify-center gap-2 cursor-pointer"
                >
                  <span>← Înapoi la Panoul Super-Admin</span>
                </button>
              )}

              <BnrCurrencyPanel compact defaultCollapsed />

              {userRole !== 'SOFER' && (
                <LdmReminderPanel variant="island" testId="mobile-ldm-reminder" />
              )}

              {secondaryMobileTabs.map((item) => {
                const Icon = item.icon;
                const isActive = navGroupOf(activeTab) === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    aria-current={isActive ? 'page' : undefined}
                    onClick={() => {
                      handleNavigate(navTarget(item.id));
                      setMobileMoreOpen(false);
                    }}
                    className={`w-full px-4 py-3 rounded-2xl border flex items-center justify-between text-left transition cursor-pointer ${isActive
                      ? 'tps-sidebar-item-active'
                      : 'border-transparent tahoe-card-inner text-white/90 hover:bg-white/10'
                      }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <Icon
                        className="w-5 h-5 text-[var(--tenant-accent-text)] shrink-0"
                        aria-hidden="true"
                      />
                      <div className="min-w-0">
                        <div className="tps-sidebar-title text-sm font-bold truncate">{item.label}</div>
                        <div
                          className={`tps-sidebar-sub text-xs truncate ${isActive ? 'text-white/80' : 'text-white/55'
                            }`}
                        >
                          {item.sub}
                        </div>
                      </div>
                    </div>
                    {item.badge && (
                      <span className="tps-sidebar-badge px-2.5 py-0.5 rounded-full text-xs font-bold bg-white/15 shrink-0">
                        {item.badge}
                      </span>
                    )}
                  </button>
                );
              })}

              <button
                type="button"
                onClick={() => {
                  setMobileMoreOpen(false);
                  setShowAuditLog(true);
                }}
                className="w-full px-4 py-3 rounded-2xl tahoe-card-inner text-white/90 hover:bg-white/10 flex items-center justify-between text-left transition cursor-pointer"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <History className="w-5 h-5 text-[var(--tenant-accent-text)] shrink-0" aria-hidden="true" />
                  <div className="min-w-0">
                    <div className="text-sm font-bold truncate">Jurnal Audit Operațional</div>
                    <div className="text-xs text-white/55 truncate">
                      Istoric acțiuni & modificări sistem
                    </div>
                  </div>
                </div>
                <span className="px-2.5 py-0.5 rounded-full text-xs font-bold tabular-nums bg-white/10 text-white/80 shrink-0">
                  {auditLog.length}
                </span>
              </button>

              <div className="p-3 rounded-2xl tahoe-card-inner flex items-center justify-between gap-3 text-xs">
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <span className="w-2 h-2 rounded-full bg-[#30D158] shrink-0" />
                    <span className="text-[10px] font-bold uppercase tracking-wider text-[var(--tenant-accent-text)] truncate">
                      {roleMeta[userRole].title}
                    </span>
                  </div>
                  <div className="font-bold text-white truncate mt-0.5">
                    {loggedUserName}
                  </div>
                  <div className="text-[11px] text-white/55 truncate">
                    {loggedUserEmail}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setMobileMoreOpen(false);
                    handleLogout();
                  }}
                  className="px-3 py-2 rounded-full bg-rose-500/15 hover:bg-rose-500/25 border border-rose-500/35 text-rose-300 text-xs font-bold flex items-center gap-1.5 shrink-0 cursor-pointer"
                >
                  <LogOut className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>Ieșire</span>
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </I18nProvider>
  );
}
export default App;
