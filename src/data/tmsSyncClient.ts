import type {
  CargoOrder,
  ClientShipmentProposal,
  SmartGroupageMatch,
  TrailerSwapScenario,
  TrailerUnit,
} from './mockData';
import type { HourlyPlanningCard } from '../components/Planning7DaysView';

export interface TenantInfo {
  id: string;
  name: string;
  vatCode: string;
  city: string;
  plan: string;
  maxTrucks: number;
  primaryColor?: string;
  slogan?: string;
  seedMode?: 'clean' | 'demo';
  createdAt?: string;
}

export interface PodFileRecord {
  id: string;
  fileName: string;
  displayName: string;
  trailerId: string;
  segmentId: string;
  segmentLabel: string;
  sizeBytes: number;
  uploadedBy: string;
  uploadedAt: string;
}

export type DriverExpenseCategory =
  | 'FUEL'
  | 'ADBLUE'
  | 'TOLL'
  | 'PARKING'
  | 'SERVICE'
  | 'OTHER';

export type DriverExpenseCurrency = 'EUR' | 'RON' | 'HUF' | 'PLN' | 'SEK' | 'CZK';

export interface DriverExpenseRecord {
  id: string;
  trailerId: string;
  driverName: string;
  tripRef?: string;
  tripLabel?: string;
  category: DriverExpenseCategory;
  amount: number;
  currency: DriverExpenseCurrency;
  liters?: number;
  odometerKm?: number;
  vendorName: string;
  expenseDate: string;
  notes?: string;
  fileName?: string;
  displayName?: string;
  mimeType?: string;
  sizeBytes?: number;
  localDataUrl?: string;
  status: 'Înregistrat' | 'Validat Admin';
  createdAt: string;
  createdBy: string;
}

export type TripDocKind =
  | 'COMANDA'
  | 'COMANDA_CLIENT'
  | 'AVIZ'
  | 'AUTORIZATIE'
  | 'RAMPA'
  | 'ALTUL';

export interface TripDocRecord {
  id: string;
  trailerId: string;
  tripRef?: string;
  docKind: TripDocKind;
  title: string;
  fileName: string;
  displayName: string;
  mimeType: string;
  sizeBytes: number;
  uploadedBy: string;
  uploadedAt: string;
  dispatchOnly?: boolean;
  localDataUrl?: string;
}

export interface DriverPortalSecurityConfig {
  pinRequired: boolean;
  pinsByTrailer: Record<string, string>;
}

export interface OfferLinkRecord {
  token: string;
  trailerId: string;
  routeSummary: string[];
  loadingWindow: string;
  latestDelivery: string;
  tempC: number;
  createdBy: string;
  createdAt: string;
  expiresAt: string;
}

export interface OutboxEntry {
  id: string;
  at: string;
  channel: 'email' | 'whatsapp';
  to: string;
  subject: string;
  messagePreview: string;
  deliveryMode: string;
  providerStatus: string;
}

export interface IntegrationStatusPayload {
  cargoTrack: {
    configured: boolean;
    url: string;
    maskedToken: string;
    tempSensorTrailerPlate?: string;
    lastSyncAt: string;
    mode: string;
  };
  tahograf: {
    configured: boolean;
    url: string;
    maskedToken: string;
    mode: string;
  };
  burse: {
    timoComConfigured: boolean;
    cargo123Configured?: boolean;
    maskedTimoCom: string;
    masked123Cargo?: string;
    lastScanAt: string;
    matchesCount: number;
  };
  smartBill?: {
    configured: boolean;
    email: string;
    series: string;
    maskedToken: string;
  };
  notificari: {
    emailConfigured: boolean;
    senderEmail: string;
    maskedResend: string;
    brevoConfigured?: boolean;
    maskedBrevo?: string;
    whatsappConfigured: boolean;
    whatsappPhoneId: string;
    outboxCount: number;
  };
  eFactura: {
    companyCif: string;
    companyName: string;
    ublVersion: string;
  };
  legalProfile?: {
    companyName: string;
    companyCif: string;
    regCom: string;
    address: string;
    ibanEur: string;
    swift: string;
  };
  clientIntel?: {
    justRoEnabled: boolean;
    anafPublicEnabled: boolean;
    viesEnabled: boolean;
    gleifEnabled: boolean;
    firmeApiConfigured: boolean;
    maskedFirmeApi: string;
    openApiRoConfigured: boolean;
    maskedOpenApiRo: string;
    googleMapsConfigured?: boolean;
    maskedGoogleMaps?: string;
    googleMapsDailyUsed?: number;
    googleMapsDailyLimit?: number;
    googleMapsCacheEntries?: number;
    termeneConfigured: boolean;
    maskedTermeneUser: string;
    infoCuiConfigured: boolean;
    maskedInfoCui: string;
    onrcSync?: {
      ready: boolean;
      syncing: boolean;
      firmsCount: number;
      repsCount?: number;
      firmsWithAdminCount: number;
      updatedAt: string;
      sourceModified: string;
      progress?: {
        phase: string;
        file?: string;
        repsCount?: number;
        firmsCount?: number;
        bucket?: number;
      } | null;
    };
  };
}

export type ClientRiskLevel = 'SCĂZUT' | 'MODERAT' | 'RIDICAT' | 'CRITIC' | 'NECUNOSCUT';
export type ClientCreditGrade = 'AAA' | 'AA' | 'A' | 'BBB' | 'BB' | 'B' | 'CCC' | 'D';

export interface ClientVerificationSummary {
  verifiedAt: string;
  ratingGrade: ClientCreditGrade;
  riskScore: number;
  riskLevel: ClientRiskLevel;
  recommendedLimitEur: number;
  recommendedPaymentDays: number;
  statusLabel: string;
  officialName?: string;
  regCom?: string;
  caenCode?: string;
  caenDesc?: string;
  foundedDate?: string;
  vatActive?: boolean | null;
  eFactura?: boolean | null;
  inactiveFiscal?: boolean | null;
  viesValid?: boolean | null;
  justCasesTotal: number;
  justDebitorOrParatCount: number;
  justInsolvencyCount: number;
  lastTurnoverRon?: number | null;
  lastNetProfitRon?: number | null;
  lastDebtsRon?: number | null;
  lastEmployees?: number | null;
  lastBilantYear?: number | null;
  administratorsCount: number;
  administratorNames: string[];
}

export interface ClientPersonRole {
  name: string;
  role: string;
  ownershipPct?: number | null;
  since?: string;
  status?: string;
  source: string;
  otherCompaniesCount?: number | null;
}

export interface JustRoSedinta {
  complet: string;
  data: string;
  ora: string;
  solutie: string;
  solutieSumar: string;
  dataPronuntare: string;
  documentSedinta: string;
  numarDocument: string;
}

export interface JustRoCaleAtac {
  dataDeclarare: string;
  parteDeclaratoare: string;
  tipCaleAtac: string;
}

export interface JustRoDosar {
  numar: string;
  numarVechi?: string;
  data: string;
  dataModificare: string;
  institutie: string;
  departament: string;
  categorieCaz: string;
  categorieCazNume: string;
  stadiuProcesualNume: string;
  obiect: string;
  clientRole: string;
  severity: 'CRITIC' | 'RIDICAT' | 'MEDIU' | 'SCĂZUT';
  parti: Array<{ nume: string; calitateParte: string }>;
  sedinte: JustRoSedinta[];
  caiAtac: JustRoCaleAtac[];
}

export interface AnafBilantYear {
  year: number;
  caenCode: string;
  caenDesc: string;
  turnoverRon: number | null;
  totalRevenueRon: number | null;
  totalExpensesRon: number | null;
  grossProfitRon: number | null;
  grossLossRon?: number | null;
  netProfitRon: number | null;
  netLossRon: number | null;
  debtsRon: number | null;
  totalAssetsRon?: number | null;
  fixedAssetsRon: number | null;
  currentAssetsRon: number | null;
  inventoryRon: number | null;
  receivablesRon: number | null;
  cashAndBanksRon: number | null;
  prepaidExpensesRon?: number | null;
  deferredIncomeRon?: number | null;
  provisionsRon?: number | null;
  equityRon: number | null;
  paidCapitalRon: number | null;
  employeesAvg: number | null;
  debtRatioPct: number | null;
  currentLiquidity?: number | null;
  netMarginPct: number | null;
  altmanZ?: {
    score: number;
    level: 'RIDICAT' | 'MODERAT' | 'SCĂZUT';
    x1: number;
    x2: number;
    x3: number;
    x4: number;
    x5: number;
  } | null;
}

export interface ClientRiskFactor {
  id: string;
  category: 'JUST.RO' | 'ANAF' | 'FINANCIAR' | 'VIES / UE' | 'ADMINISTRARE' | 'ISTORIC INTERN';
  impact: 'POZITIV' | 'NEUTRU' | 'ATENȚIE' | 'CRITIC';
  pointsDelta: number;
  title: string;
  detail: string;
}

export interface ClientSourceStatus {
  source: string;
  status: 'OK' | 'EMPTY' | 'NECONFIGURAT' | 'EROARE' | 'OMIS';
  latencyMs: number;
  detail: string;
}

export interface ClientVerificationReport {
  cacheKey: string;
  clientId?: string;
  countryCode: string;
  vatCode: string;
  numericCui: string;
  inputName: string;
  justSearchName: string;
  verifiedAt: string;
  cached?: boolean;
  officialLinks: {
    portalJustUrl: string;
    anafUrl: string;
    viesUrl: string;
    onrcUrl: string;
    mfinanteUrl: string;
    bpiUrl?: string;
    rnpmUrl?: string;
    seapUrl?: string;
    brisUrl?: string;
    gleifUrl?: string;
    googleSearchUrl?: string;
    linkedInSearchUrl?: string;
    cuiscanUrl?: string;
    euLinks?: Array<{ label: string; url: string }>;
  };
  hqGeo?: {
    lat: number;
    lng: number;
    displayName: string;
    queryUsed: string;
    osmEmbedUrl: string;
    osmUrl: string;
    googleMapsUrl: string;
    streetViewUrl: string;
  } | null;
  cuiscan?: {
    found?: boolean;
    euid?: string;
    inInsolventa?: boolean;
    inFaliment?: boolean;
    dosarInsolventaNumar?: string;
    dosarInsolventaObiect?: string;
    scorRisc?: number | null;
    riscNivel?: string;
    riscFactori?: string[];
  } | null;
  anafGeneral: {
    found: boolean;
    denumire: string;
    cui: string;
    nrRegCom: string;
    codCaen: string;
    stareInregistrare: string;
    dataInregistrare: string;
    organFiscal: string;
    formaJuridica: string;
    formaProprietate: string;
    formaOrganizare: string;
    adresaCompleta: string;
    sediuSocialAdresa: string;
    judet: string;
    localitate: string;
    codPostal: string;
    telefon: string;
    fax: string;
    iban: string;
    platitorTva: boolean | null;
    perioadeTva: Array<{ start: string; end: string; annulment?: string; message?: string }>;
    tvaLaIncasare: boolean | null;
    splitTva: boolean | null;
    inactivFiscal: boolean | null;
    dataInactivare: string;
    dataReactivare: string;
    dataRadiere: string;
    roEFactura: boolean | null;
    dataRoEFactura: string;
  } | null;
  anafBilantYears: AnafBilantYear[];
  justRo: {
    queried: boolean;
    ok: boolean;
    skippedForeign?: boolean;
    searchedName: string;
    courtFilter: string;
    latencyMs: number;
    totalCases: number;
    asDebitorOrParat: number;
    asCreditorOrReclamant: number;
    insolvencyCases: number;
    cases: JustRoDosar[];
    error?: string;
  };
  vies: {
    checked: boolean;
    valid: boolean | null;
    countryCode: string;
    vatNumber: string;
    name: string;
    address: string;
    addressRaw?: string;
    traderCompanyType?: string;
    requestIdentifier: string;
    requestDate: string;
    error?: string;
  } | null;
  euRegistry?: {
    countryCode: string;
    sourceLabel: string;
    regNumber: string;
    legalName: string;
    address: string;
    city?: string;
    postalCode?: string;
    status: string;
    legalSituation?: string;
    legalForm?: string;
    foundedDate?: string;
    caenCode?: string;
    caenDesc?: string;
    naceActivities?: Array<{ code: string; desc: string }>;
    phone?: string;
    email?: string;
    website?: string;
    vatActive?: boolean | null;
    bankAccounts?: string[];
    establishmentUnits?: string;
    nssoEmployer?: string;
    annualAssembly?: string;
    financialYearEnd?: string;
    isInactive?: boolean;
    officialUrl?: string;
  } | null;
  gleif: {
    found: boolean;
    leiCode: string;
    legalName: string;
    status: string;
    jurisdiction: string;
    category: string;
    city: string;
    country: string;
    fullAddress?: string;
    registeredAs: string;
    registrationAuthority?: string;
    creationDate?: string;
    gleifUrl?: string;
  } | null;
  administrators: ClientPersonRole[];
  shareholders: ClientPersonRole[];
  bpiEvents: Array<{
    numarBpi: string;
    dataPublicare: string;
    titlu: string;
    stadiuProcedura: string;
    practician: string;
    termenUrmator: string;
    extras: string;
  }>;
  fiscalDebts: {
    checked: boolean;
    hasDebts: boolean | null;
    summary: string;
    source: string;
  } | null;
  externalRisk: {
    provider: string;
    riskLevel: string;
    riskScore: number | null;
  } | null;
  contactInfo?: {
    phone?: string;
    email?: string;
    website?: string;
    googleMapsUrl?: string;
    googlePlacesNeedsKey?: boolean;
    source?: string;
  } | null;
  riskAnalysis: {
    score: number;
    grade: ClientCreditGrade;
    level: ClientRiskLevel;
    summaryText: string;
    recommendedLimitEur: number;
    recommendedPaymentDays: number;
    internalInvoicesCount: number;
    internalRevenueEur: number;
    factors: ClientRiskFactor[];
  };
  sources: ClientSourceStatus[];
  summary: ClientVerificationSummary;
}

export interface TmsWorkspacePayload {
  tenantId: string;
  initialized: boolean;
  productionMode?: boolean;
  rev: number;
  updatedAt: string;
  updatedBy: string;
  trailers: TrailerUnit[];
  unassignedOrders: CargoOrder[];
  planningCards: HourlyPlanningCard[];
  activeLoads: Array<Record<string, unknown>>;
  proposals: ClientShipmentProposal[];
  swapScenarios: TrailerSwapScenario[];
  clients: Array<Record<string, unknown>>;
  invoices: Array<Record<string, unknown>>;
  uitCodes?: Record<string, string>;
  fleetItems?: Array<Record<string, unknown>>;
  deletedFleetPlates?: string[];
  fleetTechMap?: Record<string, Record<string, unknown>>;
  fleetVinsMap?: Record<string, Record<string, unknown>>;
  driversDocs?: Array<Record<string, unknown>>;
  masterSeeds?: {
    fleet?: boolean;
    tech?: boolean;
    vins?: boolean;
    drivers?: boolean;
    clients?: boolean;
    invoices?: boolean;
  };
  auditLog: Array<{ id: string; at: string; who: string; action: string }>;
  driverMessages: Record<string, Array<{ id: string; from: 'driver' | 'admin'; text: string; time: string }>>;
  driverCheckins: Record<string, boolean>;
  podFiles: PodFileRecord[];
  tripDocs?: TripDocRecord[];
  driverExpenses?: DriverExpenseRecord[];
  driverPortalSecurity?: DriverPortalSecurityConfig;
  offerLinks: OfferLinkRecord[];
  exchangeMatches: SmartGroupageMatch[];
  outbox: OutboxEntry[];
  financePayments?: FinancePaymentRecord[];
  clientPortalLinks?: ClientPortalLinkRecord[];
  financeEmailLogs?: FinanceEmailLogRecord[];
  financeReminderConfig?: FinanceReminderConfig | null;
  financeAlerts?: FinanceAlertsSummary | null;
  lastCargoTrackSyncAt?: string;
  lastExchangeScanAt?: string;
  integrationStatus?: IntegrationStatusPayload;
}

export type FinanceDocType = 'invoice' | 'proforma' | 'storno' | 'reinvoice';
export type FinancePaymentMethod = 'bank' | 'cash' | 'card' | 'compensare';

export interface FinancePaymentRecord {
  id: string;
  invoiceNo: string;
  clientId?: string;
  clientName: string;
  amount: number;
  currency: 'EUR' | 'RON';
  amountRon: number;
  bnrRate: number;
  fxDiffRon: number;
  method: FinancePaymentMethod;
  reference: string;
  paidAt: string;
  notes?: string;
  createdAt: string;
  createdBy: string;
}

export interface FinanceInvoiceLine {
  id: string;
  code?: string;
  description: string;
  unit: string;
  quantity: number;
  unitPrice: number;
  vatRate: number;
  total: number;
}

export interface MonthlyPnlRow {
  monthIndex: number;
  monthKey: string;
  monthLabel: string;
  monthShort: string;
  revenueNetRon: number;
  revenueVatRon: number;
  directCostsRon: number;
  driverExpensesNetRon: number;
  totalExpensesNetRon: number;
  operatingProfitNetRon: number;
  profitMarginPct: number;
  docsCount: number;
}

export interface PnlTotalsSummary {
  year: number;
  revenueNetRon: number;
  revenueVatRon: number;
  directCostsRon: number;
  driverExpensesNetRon: number;
  totalExpensesNetRon: number;
  operatingProfitNetRon: number;
  profitMarginPct: number;
  docsCount: number;
}

export interface ClientPaymentSpeedRow {
  clientKey: string;
  clientId: string;
  clientName: string;
  clientVat: string;
  avgDaysToPay: number;
  hasPaidHistory: boolean;
  onTimeRatePct: number;
  paidInvoicesCount: number;
  openInvoicesCount: number;
  overdueInvoicesCount: number;
  totalBilledRon: number;
  openBalanceRon: number;
  speedTier: 'fast' | 'normal' | 'slow';
}

export interface EnrichedFinanceInvoice {
  id: string;
  invoiceNo: string;
  docType: FinanceDocType;
  series: string;
  client: string;
  clientId?: string;
  clientVat?: string;
  clientRegCom?: string;
  clientCountry?: string;
  clientEmail?: string;
  clientPhone?: string;
  clientAddress?: string;
  clientCity?: string;
  companyIban?: string;
  companyBank?: string;
  tripRef: string;
  trailerId: string;
  route: string;
  currency: 'EUR' | 'RON' | 'USD' | 'GBP';
  bnrRateUsed: number;
  issueDate: string;
  dueDate: string;
  spvDueDate: string;
  revenueEur: number;
  vatPct: number;
  vatAmount: number;
  grossTotal: number;
  grossTotalEur: number;
  grossTotalRon: number;
  lines?: FinanceInvoiceLine[];
  isReverseCharge?: boolean;
  isDomesticRo: boolean;
  directCostsEur: number;
  groupageBonusEur: number;
  netProfitEur: number;
  marginPct: number;
  paidAmount: number;
  remainingAmount: number;
  remainingEur: number;
  remainingRon: number;
  paymentPercent: number;
  paymentState: 'unpaid' | 'partial' | 'paid' | 'cancelled';
  normalizedStatus?: 'draft' | 'sent' | 'paid' | 'overdue' | 'cancelled';
  isDraft?: boolean;
  paymentsCount: number;
  daysDelta: number;
  isOverdue: boolean;
  spvStatus: 'netrimis' | 'in_procesare' | 'validat' | 'eroare' | 'neaplicabil' | 'extern';
  spvIndex?: string;
  spvSentAt?: string;
  spvDeadlineDelta: number;
  spvWatchdogTriggered: boolean;
  uitCode?: string;
  stornoOfInvoiceNo?: string;
  delegat?: string;
  carteIdentitate?: string;
  numarAviz?: string;
  autoPlate?: string;
  numarComanda?: string;
  numarContract?: string;
  dataContract?: string;
  intocmitDe?: string;
  punctLucru?: string;
  notes?: string;
  status: string;
  smartBillStatus?: 'issued_live' | 'dry_run_preview';
  smartBillSeries?: string;
  smartBillNumber?: string;
}

export interface ReceivableClientSummary {
  clientKey: string;
  clientId: string;
  clientName: string;
  clientVat: string;
  clientCountry: string;
  clientEmail: string;
  clientPhone: string;
  clientAddress: string;
  recommendedCreditLimitEur: number;
  totalOpenEur: number;
  totalOpenRon: number;
  overdueOpenEur: number;
  maxOverdueDays: number;
  paymentSpeedScore: number;
  creditLimitExceeded: boolean;
  escalationStage: 'upcoming' | 'reminder' | 'late_notice' | 'summons';
  buckets: {
    upcoming: number;
    d1_15: number;
    d16_30: number;
    d31_60: number;
    d60_plus: number;
  };
  openInvoices: EnrichedFinanceInvoice[];
  portalToken: string | null;
  portalEnabled: boolean;
}

export interface ClientPortalLinkRecord {
  id: string;
  clientId: string;
  clientName: string;
  clientVat: string;
  clientEmail: string;
  clientPhone: string;
  token: string;
  isEnabled: boolean;
  allowXmlDownload: boolean;
  accessCount: number;
  lastAccessedAt: string | null;
  createdAt: string;
  createdBy: string;
}

export interface FinanceEmailLogRecord {
  id: string;
  at: string;
  kind: 'invoice' | 'proforma' | 'reminder' | 'balance_confirm' | 'summons' | 'portal_invite';
  invoiceNo: string;
  recipientEmail: string;
  recipientName: string;
  ccEmail?: string;
  subject: string;
  status: 'trimis' | 'outbox_local' | 'eroare';
  deliveryMode: string;
  providerStatus: string;
  messageId?: string;
  sentBy: string;
  htmlPreview?: string;
}

export interface FinanceReminderConfig {
  enabled: boolean;
  remindBeforeDays: number;
  overdueDaysCsv: string;
  ccAccountant: boolean;
  accountantEmail: string;
  customFooter: string;
  ownerDigestEnabled: boolean;
  ownerDigestEmail: string;
  lastCronRunAt?: string;
}

export interface FinanceAlertsSummary {
  kpis: {
    totalReceivableEur: number;
    totalOverdueEur: number;
    overdueInvoicesCount: number;
    dueSoonCount: number;
    spvWatchdogCount: number;
    collectedThisMonthEur: number;
    collectionRatePct: number;
  };
  overdueInvoices: EnrichedFinanceInvoice[];
  dueSoonInvoices: EnrichedFinanceInvoice[];
  spvExpiringInvoices: EnrichedFinanceInvoice[];
}

export interface ExternalInvoiceRecord {
  id: string;
  direction: 'in' | 'out';
  source: string;
  supplierName: string;
  supplierCUI: string;
  supplierIban?: string;
  invoiceNumber: string;
  issueDate: string;
  dueDate: string;
  currency: string;
  netAmount: number;
  vatAmount: number;
  total: number;
  bnrRateUsed?: number;
  totalRonApprox?: number;
  category: string;
  trailerId?: string;
  fileName?: string;
  fileType?: string;
  notes?: string;
  rawXml?: string | null;
  isPaid: boolean;
  paidAt?: string;
  paidFromStatementTxId?: string;
  isRead?: boolean;
  spvIndex?: string;
  createdAt?: string;
}

export interface BankStatementRecord {
  id: string;
  bankName: string;
  iban: string;
  currency: string;
  statementNumber: string;
  statementMonth: string;
  periodStart: string;
  periodEnd: string;
  openingBalance: number;
  closingBalance: number;
  totalDebit: number;
  totalCredit: number;
  transactionsCount: number;
  fileName: string;
  fileType: string;
  notes?: string;
  createdAt: string;
}

export interface BankTransactionRecord {
  id: string;
  statementId: string;
  statementMonth: string;
  txIndex: number;
  txDate: string;
  rawDate: string;
  currency: string;
  bankName: string;
  accountIban: string;
  direction: 'credit' | 'debit';
  operationType: 'incasare' | 'plata' | 'card' | 'comision' | 'schimb_valutar';
  amount: number;
  debit: number | null;
  credit: number | null;
  runningBalance: number | null;
  counterparty: string | null;
  counterpartyCui: string | null;
  counterpartyIban: string | null;
  reference: string | null;
  rawDescription: string;
  matchedInvoiceType: 'emitted' | 'external' | 'receipt' | 'exempt' | null;
  matchedInvoiceId: string | null;
  resolutionNote?: string | null;
  suggestedMatch?: { type: 'emitted' | 'external'; id: string; label: string; amount: number } | null;
}

export interface BankBalanceCardItem {
  iban: string;
  bankName: string;
  currency: string;
  closingBalance: number;
  statementMonth: string;
  totalCredit: number;
  totalDebit: number;
}

export interface MissingBankDocsPayload {
  items: Array<BankTransactionRecord & { status: 'missing' | 'matched' | 'exempt'; amountRonApprox: number }>;
  summary: {
    totalCommercialCount: number;
    missingCount: number;
    matchedCount: number;
    exemptCount: number;
    coveragePercent: number;
    missingTotalRonApprox: number;
  };
}

export interface CashReceiptRecord {
  id: string;
  series: string;
  number: string;
  invoiceNo?: string | null;
  clientName: string;
  clientCui?: string;
  receiptDate: string;
  amount: number;
  currency: string;
  description: string;
  status: 'valid' | 'cancelled';
}

export interface CashRegisterEntryRecord {
  id: string;
  entryDate: string;
  direction: 'in' | 'out';
  docType: string;
  docNumber: string;
  partnerName?: string;
  partnerCui?: string;
  description: string;
  amount: number;
  currency: string;
  cashReceiptId?: string | null;
}

export interface RecurringTemplateRecord {
  id: string;
  clientName: string;
  clientVat?: string;
  clientEmail?: string;
  description: string;
  amount: number;
  currency: string;
  vatRate: number;
  frequency: 'monthly' | 'quarterly';
  nextRunDate: string;
  active: boolean;
}

export interface SpvMessageRecord {
  id: string;
  direction: 'trimis' | 'primit';
  invoiceNo: string;
  partnerName: string;
  partnerCui?: string;
  spvIndex?: string;
  date: string;
  amount: number;
  currency: string;
  status: string;
}

export interface AccountantPortalLinkRecord {
  id: string;
  label: string;
  email: string;
  token: string;
  isEnabled: boolean;
  accessCount: number;
  lastAccessedAt: string | null;
  createdAt: string;
  createdBy: string;
}

export interface VatAndCashFlowRadarData {
  vatMonth: string;
  vatDueDate: string;
  horizonDays: 30 | 60;
  vatRadar: {
    collectedVatRon: number;
    collectedBaseNetRon: number;
    deductibleVatSpvRon: number;
    deductibleVatReceiptsRon: number;
    totalDeductibleVatRon: number;
    netVatPayableRon: number;
    direction: 'payable' | 'recoverable' | 'zero';
  };
  availableBalances: {
    totalBankRon: number;
    totalCashRon: number;
    startingAvailableRon: number;
    expectedInflowsRon: number;
    expectedOutflowsRon: number;
    projectedEndRon: number;
  };
  timeline: Array<{
    date: string;
    shortDate: string;
    projectedBalanceRon: number;
    inflowsRon: number;
    outflowsRon: number;
  }>;
  upcomingEvents: Array<{
    id: string;
    date: string;
    kind: string;
    title: string;
    partnerName: string;
    amountOriginal: number;
    currency: string;
    amountRon: number;
    signedImpactRon: number;
    projectedBalanceAfterRon: number;
    isOverdue: boolean;
  }>;
}

export interface MonthEndClosingChecklistData {
  monthKey: string;
  readinessPct: number;
  passedCount: number;
  totalChecks: number;
  checks: Array<{
    id: string;
    title: string;
    passed: boolean;
    detail: string;
  }>;
}

export interface FinanceOverviewPayload {
  today: string;
  bnrRateEur: number;
  enrichedInvoices: EnrichedFinanceInvoice[];
  receivablesByClient: ReceivableClientSummary[];
  monthlyPnl?: MonthlyPnlRow[];
  pnlTotals?: PnlTotalsSummary;
  clientPaymentSpeeds?: ClientPaymentSpeedRow[];
  kpis: FinanceAlertsSummary['kpis'];
  payments: FinancePaymentRecord[];
  emailLogs: FinanceEmailLogRecord[];
  reminderLogs?: Array<Record<string, unknown>>;
  reminderConfig: FinanceReminderConfig;
  clientPortalLinks: ClientPortalLinkRecord[];
  seq?: {
    seriesPrefix: string;
    invoiceNextNum: number;
    proformaNextNum: number;
    stornoNextNum: number;
    reinvoiceNextNum: number;
  };
  alerts: FinanceAlertsSummary;
  externalInvoices?: ExternalInvoiceRecord[];
  bankStatements?: BankStatementRecord[];
  bankTransactions?: BankTransactionRecord[];
  bankBalancesStrip?: BankBalanceCardItem[];
  totalBankRon?: number;
  bankMatchedCount?: number;
  bankSuggestionsCount?: number;
  missingBankDocs?: MissingBankDocsPayload;
  cashReceipts?: CashReceiptRecord[];
  cashRegisterEntries?: CashRegisterEntryRecord[];
  recurringTemplates?: RecurringTemplateRecord[];
  spvMessages?: SpvMessageRecord[];
  accountantPortalLinks?: AccountantPortalLinkRecord[];
  vatAndCashFlowRadar?: VatAndCashFlowRadarData;
  monthEndClosing?: MonthEndClosingChecklistData;
  spvStatus?: SpvConnectionStatus;
}

export interface SpvConnectionStatus {
  connected: boolean;
  cif: string;
  hasClientId: boolean;
  hasClientSecret: boolean;
  callbackUrl: string;
  tokenExpiresAt: string | null;
  daysRemaining: number | null;
  maskedAccessToken: string;
  maskedClientId: string;
  lastSyncAt: string | null;
  lastSyncSummary: string;
}

export interface PublicClientPortalPayload {
  supplier: {
    companyName: string;
    companyCif: string;
    companyRegCom: string;
    companyAddress: string;
    companyIban: string;
    companySwift: string;
  };
  client: {
    name: string;
    vatCode: string;
    email: string;
    phone: string;
    allowXmlDownload: boolean;
  };
  summary: {
    totalInvoices: number;
    openInvoicesCount: number;
    overdueCount: number;
    totalOpenEur: number;
    overdueEur: number;
    paidCount: number;
  };
  invoices: Array<{
    invoiceNo: string;
    docType: FinanceDocType;
    tripRef: string;
    route: string;
    trailerId: string;
    issueDate: string;
    dueDate: string;
    currency: 'EUR' | 'RON';
    netAmount: number;
    vatPct: number;
    vatAmount: number;
    grossTotal: number;
    paidAmount: number;
    remainingAmount: number;
    paymentPercent: number;
    paymentState: 'unpaid' | 'partial' | 'paid' | 'cancelled';
    isOverdue: boolean;
    daysDelta: number;
    status: string;
    spvIndex?: string;
    uitCode?: string;
    lines?: FinanceInvoiceLine[];
    notes?: string;
    clientRegCom?: string;
    clientAddress?: string;
    clientCity?: string;
    epcQrPayload?: string;
    epcQrDataUrl?: string;
  }>;
  payments: Array<{
    id: string;
    invoiceNo: string;
    amount: number;
    currency: string;
    method: string;
    reference: string;
    paidAt: string;
  }>;
}

export interface PublicOfferSnapshot {
  token: string;
  companyName: string;
  trailerId: string;
  routeSummary: string[];
  corridorCode: string;
  loadingWindow: string;
  latestDelivery: string;
  tempC: number;
  zone1Temp: number;
  availableLdm: number;
  softReservedLdm: number;
  expiresAt: string;
}

function authHeaders(token: string, tenantId?: string): HeadersInit {
  return {
    Authorization: `Bearer ${token}`,
    'Content-Type': 'application/json',
    ...(tenantId ? { 'X-Tenant-Id': tenantId } : {}),
  };
}

export function resolvePublicOfferRouteFromLocation(): {
  isPublicOffer: boolean;
  token: string;
} {
  if (typeof window === 'undefined') {
    return { isPublicOffer: false, token: '' };
  }
  const pathname = decodeURIComponent(window.location.pathname || '/').replace(/\/+$/, '');
  const params = new URLSearchParams(window.location.search || '');
  if (pathname.startsWith('/ofertare/')) {
    const token = pathname.slice('/ofertare/'.length).split('/')[0] || '';
    return { isPublicOffer: Boolean(token), token };
  }
  const qToken = params.get('offer') || '';
  if (qToken) {
    return { isPublicOffer: true, token: qToken };
  }
  return { isPublicOffer: false, token: '' };
}

export function buildPublicOfferUrl(token: string): string {
  const origin = typeof window !== 'undefined' ? window.location.origin : '';
  return `${origin}/ofertare/${encodeURIComponent(token)}`;
}

export async function apiFetchPublicOffer(token: string): Promise<{
  ok: boolean;
  offer?: PublicOfferSnapshot;
  error?: string;
}> {
  const res = await fetch(`/api/public/offer?token=${encodeURIComponent(token)}`);
  return res.json();
}

export async function apiSubmitPublicOffer(payload: {
  token: string;
  clientName: string;
  clientContact: string;
  routeFrom: string;
  routeTo: string;
  ldmRequested: number;
  weightTons: number;
  tempRequired: number;
  offeredPriceEur: number;
}): Promise<{ ok: boolean; proposalId?: string; detourKm?: number; estimatedContributionEur?: number; error?: string }> {
  const res = await fetch('/api/public/offer/submit', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  return res.json();
}

export async function apiGetTmsState(
  authToken: string,
  tenantId = 'blue-trans'
): Promise<{
  ok: boolean;
  tenant?: TenantInfo;
  tenants?: TenantInfo[];
  workspace?: TmsWorkspacePayload;
  error?: string;
}> {
  const res = await fetch(
    `/api/tms/state?tenantId=${encodeURIComponent(tenantId)}`,
    { headers: { Authorization: `Bearer ${authToken}` } }
  );
  return res.json();
}

export async function apiBootstrapTmsState(
  authToken: string,
  tenantId: string,
  patch: Record<string, unknown>
): Promise<{ ok: boolean; alreadyInitialized?: boolean; workspace?: TmsWorkspacePayload }> {
  const res = await fetch('/api/tms/bootstrap', {
    method: 'POST',
    headers: authHeaders(authToken, tenantId),
    body: JSON.stringify({ tenantId, patch }),
  });
  return res.json();
}

export async function apiSaveTmsState(
  authToken: string,
  tenantId: string,
  patch: Record<string, unknown>,
  expectedRev?: number,
  reason?: string
): Promise<{
  ok: boolean;
  conflict?: boolean;
  workspace?: TmsWorkspacePayload;
  error?: string;
}> {
  const res = await fetch('/api/tms/state', {
    method: 'POST',
    headers: authHeaders(authToken, tenantId),
    body: JSON.stringify({ tenantId, patch, expectedRev, reason }),
  });
  return res.json();
}

export async function apiAcceptProposalAtomic(
  authToken: string,
  tenantId: string,
  proposalId: string
): Promise<{
  ok: boolean;
  localOnly?: boolean;
  statusCode?: number;
  workspace?: TmsWorkspacePayload;
  error?: string;
}> {
  const res = await fetch('/api/tms/proposals/accept', {
    method: 'POST',
    headers: authHeaders(authToken, tenantId),
    body: JSON.stringify({ tenantId, proposalId }),
  });
  const data = await res.json();
  return { ...data, statusCode: res.status };
}

export async function apiCreatePublicOfferLink(
  authToken: string,
  tenantId: string,
  payload: {
    trailerId: string;
    routeSummary?: string[];
    loadingWindow?: string;
    latestDelivery?: string;
    tempC?: number;
  }
): Promise<{ ok: boolean; link?: OfferLinkRecord; path?: string; error?: string }> {
  const res = await fetch('/api/tms/proposals/create-link', {
    method: 'POST',
    headers: authHeaders(authToken, tenantId),
    body: JSON.stringify({ tenantId, ...payload }),
  });
  return res.json();
}

export async function apiDriverAction(
  authToken: string,
  tenantId: string,
  payload: {
    actionType: 'swap-confirm' | 'ramp-checkin' | 'tacho-update' | 'chat-message';
    trailerId?: string;
    scenarioId?: string;
    side?: 'A' | 'B';
    segmentId?: string;
    checked?: boolean;
    tachoStatus?: string;
    text?: string;
  }
): Promise<{ ok: boolean; workspace?: TmsWorkspacePayload; error?: string }> {
  const res = await fetch('/api/tms/driver/action', {
    method: 'POST',
    headers: authHeaders(authToken, tenantId),
    body: JSON.stringify({ tenantId, ...payload }),
  });
  return res.json();
}

export async function apiUploadDriverPod(
  authToken: string,
  tenantId: string,
  payload: {
    trailerId: string;
    segmentId: string;
    segmentLabel: string;
    fileName: string;
    base64: string;
  }
): Promise<{ ok: boolean; pod?: PodFileRecord; workspace?: TmsWorkspacePayload; error?: string }> {
  const res = await fetch('/api/tms/driver/pod-upload', {
    method: 'POST',
    headers: authHeaders(authToken, tenantId),
    body: JSON.stringify({ tenantId, ...payload }),
  });
  return res.json();
}

export interface SubmitDriverExpenseInput {
  trailerId: string;
  driverName?: string;
  tripRef?: string;
  tripLabel?: string;
  category: DriverExpenseCategory;
  amount: number;
  currency: DriverExpenseCurrency;
  liters?: number;
  odometerKm?: number;
  vendorName: string;
  expenseDate: string;
  notes?: string;
  fileName?: string;
  base64?: string;
}

export async function apiUploadDriverExpense(
  authToken: string,
  tenantId: string,
  payload: SubmitDriverExpenseInput
): Promise<{ ok: boolean; expense?: DriverExpenseRecord; workspace?: TmsWorkspacePayload; error?: string }> {
  const res = await fetch('/api/tms/driver/expense', {
    method: 'POST',
    headers: authHeaders(authToken, tenantId),
    body: JSON.stringify({ tenantId, ...payload }),
  });
  return res.json();
}

export async function apiUpdateDriverExpenseStatus(
  authToken: string,
  tenantId: string,
  id: string,
  status: 'Înregistrat' | 'Validat Admin'
): Promise<{ ok: boolean; expense?: DriverExpenseRecord; workspace?: TmsWorkspacePayload; error?: string }> {
  const res = await fetch('/api/tms/driver/expense-status', {
    method: 'POST',
    headers: authHeaders(authToken, tenantId),
    body: JSON.stringify({ tenantId, id, status }),
  });
  return res.json();
}

export async function apiDeleteDriverExpense(
  authToken: string,
  tenantId: string,
  id: string
): Promise<{ ok: boolean; workspace?: TmsWorkspacePayload; error?: string }> {
  const res = await fetch('/api/tms/driver/expense-delete', {
    method: 'POST',
    headers: authHeaders(authToken, tenantId),
    body: JSON.stringify({ tenantId, id }),
  });
  return res.json();
}

export function buildDriverPodFileUrl(
  fileName: string,
  tenantId: string,
  authToken: string
): string {
  if (!authToken || !fileName) return '';
  return `/api/tms/driver/pod/${encodeURIComponent(fileName)}?tenantId=${encodeURIComponent(tenantId)}&token=${encodeURIComponent(authToken)}`;
}

export function buildDriverExpenseFileUrl(
  fileName: string | undefined,
  tenantId: string,
  authToken: string,
  localDataUrl?: string
): string {
  if (fileName && authToken) {
    return `/api/tms/driver/expense-file/${encodeURIComponent(fileName)}?tenantId=${encodeURIComponent(tenantId)}&token=${encodeURIComponent(authToken)}`;
  }
  return localDataUrl || '';
}

export async function apiSyncCargoTrack(
  authToken: string,
  tenantId: string
): Promise<{ ok: boolean; syncMode?: string; workspace?: TmsWorkspacePayload; error?: string }> {
  const res = await fetch('/api/tms/integrations/sync-cargotrack', {
    method: 'POST',
    headers: authHeaders(authToken, tenantId),
    body: JSON.stringify({ tenantId }),
  });
  return res.json();
}

export async function apiScanExchanges(
  authToken: string,
  tenantId: string
): Promise<{ ok: boolean; matches?: SmartGroupageMatch[]; workspace?: TmsWorkspacePayload; error?: string }> {
  const res = await fetch('/api/tms/integrations/scan-exchanges', {
    method: 'POST',
    headers: authHeaders(authToken, tenantId),
    body: JSON.stringify({ tenantId }),
  });
  return res.json();
}

export async function apiSaveIntegrationConfig(
  authToken: string,
  tenantId: string,
  config: Record<string, string>
): Promise<{ ok: boolean; integrationStatus?: IntegrationStatusPayload; error?: string }> {
  const res = await fetch('/api/tms/integrations/config', {
    method: 'POST',
    headers: authHeaders(authToken, tenantId),
    body: JSON.stringify({ tenantId, ...config }),
  });
  return res.json();
}

export async function apiIssueSmartBillInvoice(
  authToken: string,
  tenantId: string,
  payload: {
    invoiceNo: string;
    client: string;
    clientVat?: string;
    clientCountry?: string;
    route?: string;
    amountEur: number;
    dueDate?: string;
    uitCode?: string;
  }
): Promise<{
  ok: boolean;
  mode?: 'issued_live' | 'dry_run_preview';
  message?: string;
  smartBillNumber?: string;
  smartBillSeries?: string;
  payloadPreview?: Record<string, unknown>;
  workspace?: TmsWorkspacePayload;
  error?: string;
}> {
  const res = await fetch('/api/tms/integrations/smartbill-issue', {
    method: 'POST',
    headers: authHeaders(authToken, tenantId),
    body: JSON.stringify({ tenantId, ...payload }),
  });
  return res.json();
}

export async function apiResetWorkspaceToProduction(
  authToken: string,
  tenantId: string,
  options?: { keepClients?: boolean }
): Promise<{ ok: boolean; workspace?: TmsWorkspacePayload; error?: string }> {
  const res = await fetch('/api/tms/workspace/reset-production', {
    method: 'POST',
    headers: authHeaders(authToken, tenantId),
    body: JSON.stringify({
      tenantId,
      keepClients: options?.keepClients ?? true,
    }),
  });
  return res.json();
}

export interface ServerHealthStatus {
  ok: boolean;
  service: string;
  dbMode: 'postgresql' | 'json-file';
  dbConnected: boolean;
  dbConfigured: boolean;
  dbLastSyncAt?: string | null;
  dbLastError?: string | null;
  persistentVolume?: boolean;
  storageWritable?: boolean;
}

export async function apiCheckServerHealth(): Promise<ServerHealthStatus> {
  const res = await fetch('/api/health', { cache: 'no-store' });
  return res.json();
}

export async function apiRestoreWorkspaceBackup(
  authToken: string,
  tenantId: string,
  snapshot: Record<string, unknown>
): Promise<{
  ok: boolean;
  restored?: {
    clientsCount: number;
    fleetCount: number;
    driversCount: number;
    invoicesCount: number;
  };
  workspace?: TmsWorkspacePayload;
  error?: string;
}> {
  const res = await fetch('/api/tms/workspace/restore-backup', {
    method: 'POST',
    headers: authHeaders(authToken, tenantId),
    body: JSON.stringify({ tenantId, snapshot }),
  });
  return res.json();
}

export async function apiSendNotification(
  authToken: string,
  tenantId: string,
  payload: { channel: 'email' | 'whatsapp'; to: string; subject: string; message: string }
): Promise<{ ok: boolean; entry?: OutboxEntry; integrationStatus?: IntegrationStatusPayload; error?: string }> {
  const res = await fetch('/api/tms/notify/send', {
    method: 'POST',
    headers: authHeaders(authToken, tenantId),
    body: JSON.stringify({ tenantId, ...payload }),
  });
  return res.json();
}

export async function apiCreateTenant(
  authToken: string,
  payload: {
    name: string;
    vatCode: string;
    city: string;
    plan: string;
    maxTrucks: number;
    primaryColor?: string;
    slogan?: string;
    seedMode?: 'clean' | 'demo';
  }
): Promise<{ ok: boolean; tenant?: TenantInfo; tenants?: TenantInfo[]; error?: string }> {
  const res = await fetch('/api/tms/tenants', {
    method: 'POST',
    headers: authHeaders(authToken),
    body: JSON.stringify(payload),
  });
  return res.json();
}

export async function apiUpdateTenant(
  authToken: string,
  tenantId: string,
  payload: Partial<{
    name: string;
    vatCode: string;
    city: string;
    plan: string;
    maxTrucks: number;
    primaryColor: string;
    slogan: string;
  }>
): Promise<{ ok: boolean; tenant?: TenantInfo; tenants?: TenantInfo[]; error?: string }> {
  const res = await fetch(`/api/tms/tenants/${encodeURIComponent(tenantId)}`, {
    method: 'PATCH',
    headers: authHeaders(authToken),
    body: JSON.stringify(payload),
  });
  return res.json();
}

export async function apiDeleteTenant(
  authToken: string,
  tenantId: string
): Promise<{ ok: boolean; deletedId?: string; tenants?: TenantInfo[]; error?: string }> {
  const res = await fetch(`/api/tms/tenants/${encodeURIComponent(tenantId)}`, {
    method: 'DELETE',
    headers: authHeaders(authToken),
  });
  return res.json();
}

export function buildTripDocFileUrl(
  fileName?: string,
  tenantId = 'blue-trans',
  authToken = '',
  driverToken = ''
): string {
  if (!fileName) return '';
  const base = `/api/tms/trip-doc/${encodeURIComponent(fileName)}?tenantId=${encodeURIComponent(tenantId)}`;
  if (authToken) {
    return `${base}&token=${encodeURIComponent(authToken)}`;
  }
  if (driverToken) {
    return `${base}&driverToken=${encodeURIComponent(driverToken)}`;
  }
  return `${base}&token=`;
}

export async function apiFetchDriverPortalStatus(
  tenantId: string,
  plate: string
): Promise<{ ok: boolean; pinRequired?: boolean; plate?: string; driverToken?: string }> {
  const res = await fetch(
    `/api/public/driver-portal-status?tenantId=${encodeURIComponent(tenantId)}&plate=${encodeURIComponent(plate)}`
  );
  return res.json();
}

export async function apiVerifyDriverPortalPin(
  tenantId: string,
  plate: string,
  pin: string
): Promise<{ ok: boolean; unlocked?: boolean; plate?: string; driverToken?: string; error?: string }> {
  const res = await fetch('/api/public/driver-verify-pin', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ tenantId, plate, pin }),
  });
  return res.json();
}

export async function apiSaveDriverPortalSecurity(
  authToken: string,
  tenantId: string,
  payload: { pinRequired?: boolean; pinsByTrailer?: Record<string, string> }
): Promise<{
  ok: boolean;
  driverPortalSecurity?: DriverPortalSecurityConfig;
  workspace?: TmsWorkspacePayload;
  error?: string;
}> {
  const res = await fetch('/api/tms/driver-portal-security', {
    method: 'POST',
    headers: authHeaders(authToken, tenantId),
    body: JSON.stringify({ tenantId, ...payload }),
  });
  return res.json();
}

export async function apiUploadTripDoc(
  authToken: string,
  tenantId: string,
  payload: {
    trailerId: string;
    tripRef?: string;
    docKind: TripDocKind;
    title: string;
    fileName: string;
    base64: string;
    dispatchOnly?: boolean;
  }
): Promise<{ ok: boolean; doc?: TripDocRecord; workspace?: TmsWorkspacePayload; error?: string }> {
  const res = await fetch('/api/tms/trip-doc', {
    method: 'POST',
    headers: authHeaders(authToken, tenantId),
    body: JSON.stringify({ tenantId, ...payload }),
  });
  return res.json();
}

export async function apiDeleteTripDoc(
  authToken: string,
  tenantId: string,
  id: string
): Promise<{ ok: boolean; workspace?: TmsWorkspacePayload; error?: string }> {
  const res = await fetch('/api/tms/trip-doc-delete', {
    method: 'POST',
    headers: authHeaders(authToken, tenantId),
    body: JSON.stringify({ tenantId, id }),
  });
  return res.json();
}

export function subscribeTmsEvents(
  authToken: string,
  tenantId: string,
  onEvent: (data: { type: string; rev?: number; updatedBy?: string }) => void
): () => void {
  if (typeof EventSource === 'undefined' || !authToken) {
    return () => {};
  }
  const url = `/api/tms/events?tenantId=${encodeURIComponent(tenantId)}&token=${encodeURIComponent(authToken)}`;
  const es = new EventSource(url);
  const handleUpdate = (ev: MessageEvent) => {
    try {
      const parsed = JSON.parse(ev.data || '{}');
      onEvent({ type: 'update', ...parsed });
    } catch {
      onEvent({ type: 'update' });
    }
  };
  es.addEventListener('tms-update', handleUpdate);
  return () => {
    es.removeEventListener('tms-update', handleUpdate);
    es.close();
  };
}

export async function apiVerifyClient(
  authToken: string,
  tenantId: string,
  payload: {
    clientId?: string;
    name: string;
    vatCode: string;
    countryCode?: string;
    justSearchName?: string;
    courtFilter?: string;
    forceRefresh?: boolean;
    skipJustRo?: boolean;
    anafOnly?: boolean;
  }
): Promise<{
  ok: boolean;
  report?: ClientVerificationReport;
  workspace?: TmsWorkspacePayload;
  error?: string;
}> {
  const res = await fetch('/api/tms/clients/verify', {
    method: 'POST',
    headers: authHeaders(authToken, tenantId),
    body: JSON.stringify({ tenantId, ...payload }),
  });
  return res.json();
}

export async function apiGetCachedClientVerification(
  authToken: string,
  tenantId: string,
  key: string
): Promise<{ ok: boolean; report?: ClientVerificationReport | null; error?: string }> {
  const res = await fetch(
    `/api/tms/clients/verify?tenantId=${encodeURIComponent(tenantId)}&key=${encodeURIComponent(key)}`,
    { headers: { Authorization: `Bearer ${authToken}` } }
  );
  return res.json();
}

export async function apiImportOnrcCsv(
  authToken: string,
  tenantId: string,
  csvText: string
): Promise<{
  ok: boolean;
  importedCuis?: number;
  totalCachedCuis?: number;
  error?: string;
}> {
  const res = await fetch('/api/tms/clients/import-onrc-csv', {
    method: 'POST',
    headers: authHeaders(authToken, tenantId),
    body: JSON.stringify({ tenantId, csvText }),
  });
  return res.json();
}

export async function apiSyncOnrcOpenData(
  authToken: string,
  tenantId: string,
  force = false
): Promise<{
  ok: boolean;
  started?: boolean;
  skipped?: boolean;
  onrcSync?: NonNullable<IntegrationStatusPayload['clientIntel']>['onrcSync'];
  error?: string;
}> {
  const res = await fetch('/api/tms/clients/sync-onrc', {
    method: 'POST',
    headers: authHeaders(authToken, tenantId),
    body: JSON.stringify({ tenantId, force }),
  });
  return res.json();
}

export function resolvePublicClientPortalRouteFromLocation(): {
  isPublicClientPortal: boolean;
  token: string;
} {
  if (typeof window === 'undefined') {
    return { isPublicClientPortal: false, token: '' };
  }
  const pathname = decodeURIComponent(window.location.pathname || '/').replace(/\/+$/, '');
  const params = new URLSearchParams(window.location.search || '');
  if (pathname.startsWith('/portal-client/')) {
    const token = pathname.slice('/portal-client/'.length).split('/')[0] || '';
    return { isPublicClientPortal: Boolean(token), token };
  }
  const qToken = params.get('portal-client') || '';
  if (qToken) {
    return { isPublicClientPortal: true, token: qToken };
  }
  return { isPublicClientPortal: false, token: '' };
}

export function buildPublicClientPortalUrl(token: string): string {
  const origin = typeof window !== 'undefined' ? window.location.origin : '';
  return `${origin}/portal-client/${encodeURIComponent(token)}`;
}

export function buildPublicClientPortalXmlUrl(token: string, invoiceNo: string): string {
  return `/api/public/client-portal/xml?token=${encodeURIComponent(token)}&invoiceNo=${encodeURIComponent(invoiceNo)}`;
}

export async function apiFetchPublicClientPortal(token: string): Promise<{
  ok: boolean;
  portal?: PublicClientPortalPayload;
  error?: string;
}> {
  const res = await fetch(`/api/public/client-portal?token=${encodeURIComponent(token)}`);
  return res.json();
}

export async function apiFetchFinanceOverview(
  authToken: string,
  tenantId: string
): Promise<{ ok: boolean; overview?: FinanceOverviewPayload; error?: string }> {
  const res = await fetch(
    `/api/tms/finance/overview?tenantId=${encodeURIComponent(tenantId)}`,
    { headers: { Authorization: `Bearer ${authToken}` } }
  );
  return res.json();
}

export async function apiUpsertFinanceInvoice(
  authToken: string,
  tenantId: string,
  payload: Record<string, unknown>
): Promise<{
  ok: boolean;
  invoice?: EnrichedFinanceInvoice;
  overview?: FinanceOverviewPayload;
  workspace?: TmsWorkspacePayload;
  error?: string;
}> {
  const res = await fetch('/api/tms/finance/invoice/upsert', {
    method: 'POST',
    headers: authHeaders(authToken, tenantId),
    body: JSON.stringify({ tenantId, ...payload }),
  });
  return res.json();
}

export async function apiUpdateFinanceInvoiceMeta(
  authToken: string,
  tenantId: string,
  payload: Record<string, unknown>
): Promise<{
  ok: boolean;
  overview?: FinanceOverviewPayload;
  workspace?: TmsWorkspacePayload;
  error?: string;
}> {
  const res = await fetch('/api/tms/finance/invoice/update-meta', {
    method: 'POST',
    headers: authHeaders(authToken, tenantId),
    body: JSON.stringify({ tenantId, ...payload }),
  });
  return res.json();
}

export async function apiDeleteFinanceInvoice(
  authToken: string,
  tenantId: string,
  invoiceNo: string
): Promise<{
  ok: boolean;
  overview?: FinanceOverviewPayload;
  workspace?: TmsWorkspacePayload;
  error?: string;
}> {
  const res = await fetch('/api/tms/finance/invoice/delete', {
    method: 'POST',
    headers: authHeaders(authToken, tenantId),
    body: JSON.stringify({ tenantId, invoiceNo }),
  });
  return res.json();
}

export async function apiSendFinanceInvoiceToSpv(
  authToken: string,
  tenantId: string,
  invoiceNo: string
): Promise<{
  ok: boolean;
  spvIndex?: string;
  spvStatus?: string;
  invoice?: EnrichedFinanceInvoice;
  overview?: FinanceOverviewPayload;
  workspace?: TmsWorkspacePayload;
  error?: string;
}> {
  const res = await fetch('/api/tms/finance/invoice/send-spv', {
    method: 'POST',
    headers: authHeaders(authToken, tenantId),
    body: JSON.stringify({ tenantId, invoiceNo }),
  });
  return res.json();
}

export async function apiRecordFinancePayment(
  authToken: string,
  tenantId: string,
  payload: {
    invoiceNo: string;
    amount: number;
    currency?: 'EUR' | 'RON';
    method: FinancePaymentMethod;
    reference?: string;
    paidAt?: string;
    notes?: string;
  }
): Promise<{
  ok: boolean;
  payment?: FinancePaymentRecord;
  overview?: FinanceOverviewPayload;
  workspace?: TmsWorkspacePayload;
  error?: string;
}> {
  const res = await fetch('/api/tms/finance/payment/record', {
    method: 'POST',
    headers: authHeaders(authToken, tenantId),
    body: JSON.stringify({ tenantId, ...payload }),
  });
  return res.json();
}

export async function apiDeleteFinancePayment(
  authToken: string,
  tenantId: string,
  paymentId: string
): Promise<{
  ok: boolean;
  overview?: FinanceOverviewPayload;
  workspace?: TmsWorkspacePayload;
  error?: string;
}> {
  const res = await fetch('/api/tms/finance/payment/delete', {
    method: 'POST',
    headers: authHeaders(authToken, tenantId),
    body: JSON.stringify({ tenantId, paymentId }),
  });
  return res.json();
}

export async function apiSendFinanceEmail(
  authToken: string,
  tenantId: string,
  payload: {
    kind: FinanceEmailLogRecord['kind'];
    invoiceNo?: string;
    clientId?: string;
    clientName?: string;
    clientVat?: string;
    toEmail: string;
    subject?: string;
    customMessage?: string;
    attachXml?: boolean;
  }
): Promise<{
  ok: boolean;
  entry?: FinanceEmailLogRecord;
  portalUrl?: string;
  overview?: FinanceOverviewPayload;
  workspace?: TmsWorkspacePayload;
  error?: string;
}> {
  const res = await fetch('/api/tms/finance/email/send', {
    method: 'POST',
    headers: authHeaders(authToken, tenantId),
    body: JSON.stringify({ tenantId, ...payload }),
  });
  return res.json();
}

export async function apiSendFinanceReminder(
  authToken: string,
  tenantId: string,
  payload: { invoiceNo: string; toEmail?: string }
): Promise<{
  ok: boolean;
  entry?: FinanceEmailLogRecord;
  overview?: FinanceOverviewPayload;
  workspace?: TmsWorkspacePayload;
  error?: string;
}> {
  const res = await fetch('/api/tms/finance/reminder/send', {
    method: 'POST',
    headers: authHeaders(authToken, tenantId),
    body: JSON.stringify({ tenantId, ...payload }),
  });
  return res.json();
}

export async function apiSaveFinanceReminderConfig(
  authToken: string,
  tenantId: string,
  payload: Partial<FinanceReminderConfig> & { runNow?: boolean }
): Promise<{
  ok: boolean;
  reminderConfig?: FinanceReminderConfig;
  runResult?: { checked: number; sent: number; skipped: number } | null;
  overview?: FinanceOverviewPayload;
  workspace?: TmsWorkspacePayload;
  error?: string;
}> {
  const res = await fetch('/api/tms/finance/reminder/config', {
    method: 'POST',
    headers: authHeaders(authToken, tenantId),
    body: JSON.stringify({ tenantId, ...payload }),
  });
  return res.json();
}

export async function apiManageClientPortalLink(
  authToken: string,
  tenantId: string,
  payload: {
    action?: 'get-or-create' | 'toggle-enabled' | 'toggle-xml' | 'regenerate-token';
    linkId?: string;
    clientId?: string;
    clientName?: string;
    clientVat?: string;
    clientEmail?: string;
    clientPhone?: string;
    isEnabled?: boolean;
    allowXmlDownload?: boolean;
  }
): Promise<{
  ok: boolean;
  link?: ClientPortalLinkRecord;
  portalUrl?: string;
  overview?: FinanceOverviewPayload;
  workspace?: TmsWorkspacePayload;
  error?: string;
}> {
  const res = await fetch('/api/tms/finance/client-portal/manage', {
    method: 'POST',
    headers: authHeaders(authToken, tenantId),
    body: JSON.stringify({ tenantId, ...payload }),
  });
  return res.json();
}

export async function apiParseExternalInvoice(
  authToken: string,
  tenantId: string,
  payload: { fileName: string; rawContent?: string; extractedText?: string }
): Promise<{ ok: boolean; extracted?: Partial<ExternalInvoiceRecord>; error?: string }> {
  const res = await fetch('/api/tms/finance/external/parse', {
    method: 'POST',
    headers: authHeaders(authToken, tenantId),
    body: JSON.stringify({ tenantId, ...payload }),
  });
  return res.json();
}

export async function apiUpsertExternalInvoice(
  authToken: string,
  tenantId: string,
  payload: Partial<ExternalInvoiceRecord>
): Promise<{
  ok: boolean;
  externalInvoice?: ExternalInvoiceRecord;
  overview?: FinanceOverviewPayload;
  workspace?: TmsWorkspacePayload;
  error?: string;
}> {
  const res = await fetch('/api/tms/finance/external/upsert', {
    method: 'POST',
    headers: authHeaders(authToken, tenantId),
    body: JSON.stringify({ tenantId, ...payload }),
  });
  return res.json();
}

export async function apiDeleteExternalInvoice(
  authToken: string,
  tenantId: string,
  id: string
): Promise<{ ok: boolean; overview?: FinanceOverviewPayload; workspace?: TmsWorkspacePayload; error?: string }> {
  const res = await fetch('/api/tms/finance/external/delete', {
    method: 'POST',
    headers: authHeaders(authToken, tenantId),
    body: JSON.stringify({ tenantId, id }),
  });
  return res.json();
}

export async function apiParseBankStatement(
  authToken: string,
  tenantId: string,
  payload: { fileName: string; rawContent?: string; base64?: string; extractedText?: string; currency?: string }
): Promise<{
  ok: boolean;
  parsed?: { header: Partial<BankStatementRecord>; transactions: Array<Partial<BankTransactionRecord>> };
  error?: string;
}> {
  const res = await fetch('/api/tms/finance/bank/statement/parse', {
    method: 'POST',
    headers: authHeaders(authToken, tenantId),
    body: JSON.stringify({ tenantId, ...payload }),
  });
  return res.json();
}

export async function apiImportBankStatement(
  authToken: string,
  tenantId: string,
  payload: Record<string, unknown>
): Promise<{
  ok: boolean;
  statement?: BankStatementRecord;
  transactionsImported?: number;
  overview?: FinanceOverviewPayload;
  workspace?: TmsWorkspacePayload;
  error?: string;
}> {
  const res = await fetch('/api/tms/finance/bank/statement/import', {
    method: 'POST',
    headers: authHeaders(authToken, tenantId),
    body: JSON.stringify({ tenantId, ...payload }),
  });
  return res.json();
}

export async function apiDeleteBankStatement(
  authToken: string,
  tenantId: string,
  statementId: string
): Promise<{ ok: boolean; overview?: FinanceOverviewPayload; error?: string }> {
  const res = await fetch('/api/tms/finance/bank/statement/delete', {
    method: 'POST',
    headers: authHeaders(authToken, tenantId),
    body: JSON.stringify({ tenantId, statementId }),
  });
  return res.json();
}

export async function apiReconcileBankTransactions(
  authToken: string,
  tenantId: string,
  payload: { mode?: 'auto' | 'manual'; txId?: string; matchType?: string | null; matchId?: string | null; resolutionNote?: string }
): Promise<{
  ok: boolean;
  appliedCount?: number;
  overview?: FinanceOverviewPayload;
  workspace?: TmsWorkspacePayload;
  error?: string;
}> {
  const res = await fetch('/api/tms/finance/bank/reconcile', {
    method: 'POST',
    headers: authHeaders(authToken, tenantId),
    body: JSON.stringify({ tenantId, ...payload }),
  });
  return res.json();
}

export async function apiExportSepaXml(
  authToken: string,
  tenantId: string,
  externalInvoiceIds: string[],
  debtorIban?: string
): Promise<{ ok: boolean; xml?: string; fileName?: string; error?: string }> {
  const res = await fetch('/api/tms/finance/sepa/export', {
    method: 'POST',
    headers: authHeaders(authToken, tenantId),
    body: JSON.stringify({ tenantId, externalInvoiceIds, debtorIban }),
  });
  return res.json();
}

export async function apiUpsertCashEntry(
  authToken: string,
  tenantId: string,
  payload: Record<string, unknown>
): Promise<{ ok: boolean; overview?: FinanceOverviewPayload; error?: string }> {
  const res = await fetch('/api/tms/finance/cash/upsert', {
    method: 'POST',
    headers: authHeaders(authToken, tenantId),
    body: JSON.stringify({ tenantId, ...payload }),
  });
  return res.json();
}

export async function apiDeleteCashEntry(
  authToken: string,
  tenantId: string,
  id: string
): Promise<{ ok: boolean; overview?: FinanceOverviewPayload; error?: string }> {
  const res = await fetch('/api/tms/finance/cash/delete', {
    method: 'POST',
    headers: authHeaders(authToken, tenantId),
    body: JSON.stringify({ tenantId, id }),
  });
  return res.json();
}

export async function apiUpsertRecurringTemplate(
  authToken: string,
  tenantId: string,
  payload: Record<string, unknown>
): Promise<{ ok: boolean; overview?: FinanceOverviewPayload; error?: string }> {
  const res = await fetch('/api/tms/finance/recurring/upsert', {
    method: 'POST',
    headers: authHeaders(authToken, tenantId),
    body: JSON.stringify({ tenantId, ...payload }),
  });
  return res.json();
}

export async function apiDeleteRecurringTemplate(
  authToken: string,
  tenantId: string,
  id: string
): Promise<{ ok: boolean; overview?: FinanceOverviewPayload; error?: string }> {
  const res = await fetch('/api/tms/finance/recurring/delete', {
    method: 'POST',
    headers: authHeaders(authToken, tenantId),
    body: JSON.stringify({ tenantId, id }),
  });
  return res.json();
}

export async function apiExportSagaXml(
  authToken: string,
  tenantId: string,
  monthKey?: string
): Promise<{ ok: boolean; xml?: string; fileName?: string; error?: string }> {
  const res = await fetch('/api/tms/finance/saga/export', {
    method: 'POST',
    headers: authHeaders(authToken, tenantId),
    body: JSON.stringify({ tenantId, monthKey }),
  });
  return res.json();
}

export async function apiManageAccountantPortal(
  authToken: string,
  tenantId: string,
  payload: { action?: 'create' | 'toggle-enabled' | 'delete'; linkId?: string; label?: string; email?: string; isEnabled?: boolean }
): Promise<{ ok: boolean; link?: AccountantPortalLinkRecord; portalUrl?: string; overview?: FinanceOverviewPayload; error?: string }> {
  const res = await fetch('/api/tms/finance/accountant-portal/manage', {
    method: 'POST',
    headers: authHeaders(authToken, tenantId),
    body: JSON.stringify({ tenantId, ...payload }),
  });
  return res.json();
}

export function buildPublicAccountantPortalUrl(token: string): string {
  const origin = typeof window !== 'undefined' ? window.location.origin : '';
  return `${origin}/portal-contabil/${encodeURIComponent(token)}`;
}

export function resolvePublicAccountantPortalRouteFromLocation(): {
  isPublicAccountantPortal: boolean;
  token: string;
} {
  if (typeof window === 'undefined') {
    return { isPublicAccountantPortal: false, token: '' };
  }
  const pathname = decodeURIComponent(window.location.pathname || '/').replace(/\/+$/, '');
  const params = new URLSearchParams(window.location.search || '');
  if (pathname.startsWith('/portal-contabil/')) {
    const token = pathname.slice('/portal-contabil/'.length).split('/')[0] || '';
    return { isPublicAccountantPortal: Boolean(token), token };
  }
  const qToken = params.get('portal-contabil') || '';
  if (qToken) {
    return { isPublicAccountantPortal: true, token: qToken };
  }
  return { isPublicAccountantPortal: false, token: '' };
}

export function buildPublicAccountantSagaXmlUrl(token: string, month = ''): string {
  return `/api/public/accountant-portal/saga-xml?token=${encodeURIComponent(token)}${month ? `&month=${encodeURIComponent(month)}` : ''}`;
}

export interface PublicAccountantPortalPayload {
  tenantName: string;
  supplier: { companyName: string; companyCif: string; companyRegCom: string; companyAddress: string };
  label: string;
  bnrRateEur: number;
  emittedInvoices: Array<{
    invoiceNo: string;
    docType: FinanceDocType;
    client: string;
    clientVat?: string;
    issueDate: string;
    dueDate: string;
    currency: string;
    netAmount: number;
    vatPct: number;
    vatAmount: number;
    grossTotal: number;
    grossTotalRon: number;
    paymentState: string;
    spvStatus: string;
    spvIndex?: string;
  }>;
  externalInvoices: ExternalInvoiceRecord[];
  bankStatements: BankStatementRecord[];
  bankBalancesStrip: BankBalanceCardItem[];
  vatRadar: VatAndCashFlowRadarData['vatRadar'];
  monthEndClosing: MonthEndClosingChecklistData;
}

export async function apiFetchPublicAccountantPortal(token: string): Promise<{
  ok: boolean;
  portal?: PublicAccountantPortalPayload;
  error?: string;
}> {
  const res = await fetch(`/api/public/accountant-portal?token=${encodeURIComponent(token)}`);
  return res.json();
}

export async function apiSaveSpvConfig(
  authToken: string,
  tenantId: string,
  payload: {
    action?: 'disconnect';
    spvClientId?: string;
    spvClientSecret?: string;
    spvRedirectUri?: string;
    spvAccessToken?: string;
    spvRefreshToken?: string;
    anafCompanyCif?: string;
  }
): Promise<{
  ok: boolean;
  spvStatus?: SpvConnectionStatus;
  overview?: FinanceOverviewPayload;
  error?: string;
}> {
  const res = await fetch('/api/tms/finance/spv/config', {
    method: 'POST',
    headers: authHeaders(authToken, tenantId),
    body: JSON.stringify({ tenantId, ...payload }),
  });
  return res.json();
}

export async function apiGetSpvOAuthUrl(
  authToken: string,
  tenantId: string
): Promise<{
  ok: boolean;
  authUrl?: string;
  callbackUrl?: string;
  error?: string;
}> {
  const qs = tenantId ? `?tenantId=${encodeURIComponent(tenantId)}` : '';
  const res = await fetch(`/api/tms/finance/spv/auth${qs}`, {
    method: 'GET',
    headers: authHeaders(authToken, tenantId),
  });
  return res.json();
}

export async function apiTestSpvConnection(
  authToken: string,
  tenantId: string
): Promise<{
  ok: boolean;
  connected?: boolean;
  latencyMs?: number;
  cif?: string;
  daysRemaining?: number | null;
  message?: string;
  error?: string;
}> {
  const res = await fetch('/api/tms/finance/spv/test', {
    method: 'POST',
    headers: authHeaders(authToken, tenantId),
    body: JSON.stringify({ tenantId }),
  });
  return res.json();
}

export async function apiSyncSpv(
  authToken: string,
  tenantId: string,
  zile = 60
): Promise<{
  ok: boolean;
  needsAuth?: boolean;
  imported?: number;
  updatedEmitted?: number;
  skipped?: number;
  limitHit?: number;
  totalMessages?: number;
  overview?: FinanceOverviewPayload;
  workspace?: TmsWorkspacePayload;
  error?: string;
}> {
  const res = await fetch('/api/tms/finance/spv/sync', {
    method: 'POST',
    headers: authHeaders(authToken, tenantId),
    body: JSON.stringify({ tenantId, zile }),
  });
  return res.json();
}

export async function apiImportSpvFiles(
  authToken: string,
  tenantId: string,
  files: Array<{ fileName: string; rawContent?: string; extractedText?: string; base64?: string }>
): Promise<{
  ok: boolean;
  importedCount?: number;
  duplicateCount?: number;
  updatedEmittedCount?: number;
  importedNumbers?: string[];
  overview?: FinanceOverviewPayload;
  workspace?: TmsWorkspacePayload;
  error?: string;
}> {
  const res = await fetch('/api/tms/finance/spv/import-files', {
    method: 'POST',
    headers: authHeaders(authToken, tenantId),
    body: JSON.stringify({ tenantId, files }),
  });
  return res.json();
}
