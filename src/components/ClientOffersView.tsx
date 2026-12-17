import React, { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Copy,
  ExternalLink,
  Link2,
  MessageCircle,
  MessageSquareDiff,
  Plus,
  Send,
  X,
  XCircle,
} from 'lucide-react';
import { ClientShipmentProposal, TrailerUnit } from '../data/mockData';
import { GoogleMapsAddressInput } from './GoogleMapsAddressInput';
import {
  ClientDropdownSelect,
  SavedClientRecord,
  loadSavedClients,
} from './ClientDropdownSelect';
import {
  computeCostBreakdown,
  evaluateCorridorAlignment,
} from '../utils/smartLogisticsEngine';
import {
  apiCreatePublicOfferLink,
  apiSendNotification,
  buildPublicOfferUrl,
  type OfferLinkRecord,
  type OutboxEntry,
} from '../data/tmsSyncClient';
import { CountrySvgFlag } from './CountryFlagBadge';
import { resolveStopCountryCode } from '../utils/tripGrouping';
import { formatShortOrderDateLabel } from '../utils/orderWorkflowStatus';

type OfferStatusFilter = 'ALL' | 'PENDING' | 'ACCEPTED';
type OfferMailLang = 'ro' | 'en';

function normalizeCorridorToken(raw: string): string {
  return raw
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim();
}

function buildFallbackClientEmail(clientName: string): string {
  const slug = normalizeCorridorToken(clientName)
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
  return `dispo@${slug || 'client'}.eu`;
}

function formatOfferWindowLabel(raw?: string): string {
  const cleaned = String(raw || '')
    .replace(/^(?:Fereastră rută|Sosire estimată):\s*/i, '')
    .trim();
  if (!cleaned || cleaned === '—') return '—';
  const normalized = formatShortOrderDateLabel(cleaned);
  return normalized && normalized !== '—' ? normalized : cleaned;
}

function formatCityDisplay(raw: string): string {
  return raw.replace(/\s*\([^)]*\)\s*$/g, '').trim() || raw;
}

function resolveOfferStatusBadge(prop: ClientShipmentProposal): {
  label: string;
  className: string;
} {
  if (prop.status === 'Accepted') {
    return {
      label: 'Acceptată',
      className: 'bg-[#30D158]/15 text-[#30D158] border border-[#30D158]/30',
    };
  }
  if (prop.status === 'Declined') {
    return {
      label: 'Refuzată',
      className: 'bg-rose-500/15 text-rose-400 border border-rose-500/30',
    };
  }
  if (prop.status === 'Counteroffer sent') {
    return {
      label: `Contraofertă: ${prop.counterOfferEur ?? prop.offeredPriceEur} €`,
      className: 'bg-[#0A84FF]/15 text-[#64D2FF] border border-[#0A84FF]/30',
    };
  }
  return {
    label: 'În așteptare',
    className: 'bg-amber-500/15 text-amber-300 border border-amber-500/35',
  };
}

function formatConciseConflictNote(prop: ClientShipmentProposal): string {
  const remaining = Math.max(
    0,
    +(prop.availableLdmOnSegment - prop.ldmRequested).toFixed(1)
  );
  if (prop.ldmRequested > prop.availableLdmOnSegment + 0.05) {
    return `Capacitate insuficientă: solicită ${prop.ldmRequested} LDM din ${prop.availableLdmOnSegment} LDM disponibili.`;
  }
  const competingClient = prop.conflictDetails?.match(/"([^"]+)"/)?.[1];
  if (competingClient) {
    return `Conflict capacitate: solicită ${prop.ldmRequested} din ${prop.availableLdmOnSegment} LDM · ofertă concurentă (${competingClient}).`;
  }
  return `Conflict capacitate: solicită ${prop.ldmRequested} din ${prop.availableLdmOnSegment} LDM (${remaining} LDM rămași).`;
}

interface ClientOffersViewProps {
  proposals: ClientShipmentProposal[];
  trailers: TrailerUnit[];
  clientsList?: SavedClientRecord[];
  onAcceptProposal: (proposalId: string) => void;
  onCounterOfferProposal: (proposalId: string, counterEur: number) => void;
  onDeclineProposal: (proposalId: string) => void;
  onCreateNewProposal: (proposal: Omit<ClientShipmentProposal, 'id'>) => void;
  authToken?: string;
  tenantId?: string;
  companyName?: string;
  offerLinks?: OfferLinkRecord[];
  onOfferLinkCreated?: (link: OfferLinkRecord) => void;
  onNotificationSent?: (entry: OutboxEntry) => void;
}

export const ClientOffersView: React.FC<ClientOffersViewProps> = ({
  proposals,
  trailers,
  clientsList,
  onAcceptProposal,
  onCounterOfferProposal,
  onDeclineProposal,
  onCreateNewProposal,
  authToken = '',
  tenantId = 'blue-trans',
  companyName = 'BLUE TRANS SPEDITION',
  offerLinks = [],
  onOfferLinkCreated,
  onNotificationSent,
}) => {
  const [statusFilter, setStatusFilter] = useState<OfferStatusFilter>('ALL');
  const [showShareModal, setShowShareModal] = useState(false);
  const [showClientFormModal, setShowClientFormModal] = useState(false);
  const [mailLang, setMailLang] = useState<OfferMailLang>('ro');

  const [selectedTrailerForEmail, setSelectedTrailerForEmail] = useState<string>('BH 67 STS');
  const [copiedEmail, setCopiedEmail] = useState(false);
  const [recipientEmail, setRecipientEmail] = useState('dispo@danone-logistics.eu');
  const [recipientPhone, setRecipientPhone] = useState('+40 744 000 000');
  const [selectedRecommendedClientId, setSelectedRecommendedClientId] = useState<string | null>(null);
  const [isSendingNotify, setIsSendingNotify] = useState(false);
  const [isCreatingLink, setIsCreatingLink] = useState(false);
  const [latestGeneratedUrl, setLatestGeneratedUrl] = useState<string | null>(null);

  const [counterOfferId, setCounterOfferId] = useState<string | null>(null);
  const [counterOfferValue, setCounterOfferValue] = useState<number>(620);
  const [actionToast, setActionToast] = useState<string | null>(null);

  // Add New Client Offer Modal State
  const [clientName, setClientName] = useState('Danone Fresh Central Europe');
  const [routeFrom, setRouteFrom] = useState('Viena');
  const [routeTo, setRouteTo] = useState('Köln');
  const [ldmReq, setLdmReq] = useState(1.2);
  const [tempReq, setTempReq] = useState(4);
  const [offeredPrice, setOfferedPrice] = useState(290);

  const anyModalOpen = showClientFormModal || showShareModal;

  useEffect(() => {
    if (!anyModalOpen) {
      document.body.classList.remove('modal-scroll-locked');
      document.body.style.overflow = '';
      return;
    }
    document.body.classList.add('modal-scroll-locked');
    document.body.style.overflow = 'hidden';
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (showClientFormModal) setShowClientFormModal(false);
      else if (showShareModal) setShowShareModal(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.classList.remove('modal-scroll-locked');
      document.body.style.overflow = '';
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [anyModalOpen, showClientFormModal, showShareModal]);

  const resolvedClients = useMemo(
    () => (clientsList && clientsList.length > 0 ? clientsList : loadSavedClients()),
    [clientsList]
  );

  const emailTrailer =
    trailers.find((t) => t.id === selectedTrailerForEmail) || trailers[0];

  const viennaSegment =
    emailTrailer?.segments.find((s) => s.fromCity === 'Viena') ||
    emailTrailer?.segments[0];
  const commercialAvailableLdm = viennaSegment
    ? Math.max(0, +(viennaSegment.totalLdm - viennaSegment.occupiedLdm).toFixed(1))
    : (emailTrailer?.freeLdm ?? 0);

  const activeRouteDisplay = emailTrailer?.routeSummary.length
    ? emailTrailer.routeSummary.join(' → ')
    : 'Coridor Activ';
  const activeLoadingWindow =
    viennaSegment?.etaStart && viennaSegment.etaStart !== '—'
      ? formatOfferWindowLabel(viennaSegment.etaStart)
      : 'Astăzi 15:30 – 17:30';
  const lastSeg = emailTrailer?.segments[emailTrailer.segments.length - 1];
  const activeLatestDelivery =
    lastSeg?.etaEnd && lastSeg.etaEnd !== '—'
      ? `${formatOfferWindowLabel(lastSeg.etaEnd)}${lastSeg.toCity ? ` (${lastSeg.toCity})` : ''}`
      : 'Livrare 24–48h coridor TEN-T';

  const recommendedClients = useMemo(() => {
    if (!emailTrailer) return [];
    const routeCities = emailTrailer.routeSummary
      .map(normalizeCorridorToken)
      .filter(Boolean);
    const routeCountries = new Set<string>();
    for (const seg of emailTrailer.segments) {
      if (seg.fromCountry) routeCountries.add(seg.fromCountry.toUpperCase());
      if (seg.toCountry) routeCountries.add(seg.toCountry.toUpperCase());
    }
    const corridorMatches = (emailTrailer.corridorCode || '').match(/\b[A-Z]{2}\b/g);
    if (corridorMatches) {
      for (const cc of corridorMatches) routeCountries.add(cc);
    }

    return resolvedClients
      .map((client) => {
        const tempDelta = Math.abs(client.defaultTemp - emailTrailer.zone2Temp);
        if (tempDelta > 6) return null;
        const fromNorm = normalizeCorridorToken(client.defaultFromCity || '');
        const toNorm = normalizeCorridorToken(client.defaultToCity || '');
        const fromHit =
          Boolean(fromNorm) &&
          routeCities.some((rc) => rc.includes(fromNorm) || fromNorm.includes(rc));
        const toHit =
          Boolean(toNorm) &&
          routeCities.some((rc) => rc.includes(toNorm) || toNorm.includes(rc));
        const countryHit = routeCountries.has((client.countryCode || '').toUpperCase());
        if (!fromHit && !toHit && !countryHit) return null;

        const score =
          (fromHit ? 4 : 0) +
          (toHit ? 4 : 0) +
          (countryHit ? 2 : 0) +
          (client.email?.trim() ? 1 : 0) -
          tempDelta * 0.1;
        return { client, score };
      })
      .filter((entry): entry is { client: SavedClientRecord; score: number } => entry !== null)
      .sort((a, b) => b.score - a.score)
      .slice(0, 3)
      .map((entry) => entry.client);
  }, [emailTrailer, resolvedClients]);

  const selectedRecommendedClient = recommendedClients.find(
    (c) => c.id === selectedRecommendedClientId
  );

  const handleSelectRecommendedClient = (client: SavedClientRecord) => {
    const nextEmail = client.email?.trim() || buildFallbackClientEmail(client.name);
    const nextPhone = client.phone?.trim() || '+40 744 000 000';
    setRecipientEmail(nextEmail);
    setRecipientPhone(nextPhone);
    setSelectedRecommendedClientId(client.id);
    setClientName(client.name);
    if (client.defaultFromCity) setRouteFrom(client.defaultFromCity);
    if (client.defaultToCity) setRouteTo(client.defaultToCity);
    setTempReq(client.defaultTemp);
  };

  const existingLinkForTrailer = emailTrailer
    ? offerLinks.find((l) => l.trailerId === emailTrailer.id)
    : undefined;
  const effectivePublicUrl =
    latestGeneratedUrl ||
    (existingLinkForTrailer ? buildPublicOfferUrl(existingLinkForTrailer.token) : null);

  const trailerIdLabel = emailTrailer?.id || selectedTrailerForEmail;
  const trailerTempVal = emailTrailer?.zone2Temp ?? 4;
  const tempDisplay = `${trailerTempVal > 0 ? '+' : ''}${trailerTempVal}°C`;

  const buildOfferMessageText = () => {
    if (mailLang === 'en') {
      return [
        `Subject: Frigo Capacity (${commercialAvailableLdm.toFixed(1)} LDM @ ${tempDisplay}) — ${activeRouteDisplay}`,
        '',
        'Available refrigerated transport capacity on this corridor:',
        `• Route: ${activeRouteDisplay}`,
        `• Trailer: ${trailerIdLabel}`,
        `• Available space: ${commercialAvailableLdm.toFixed(1)} LDM (${tempDisplay})`,
        `• Loading window: ${activeLoadingWindow}`,
        `• Estimated delivery: ${activeLatestDelivery}`,
        '',
        effectivePublicUrl
          ? `Submit your shipment details & rate:\n${effectivePublicUrl}`
          : 'Reply with loading/unloading addresses, weight, temperature and target rate.',
        '',
        companyName,
      ].join('\n');
    }
    return [
      `Subiect: Disponibilitate Frigo (${commercialAvailableLdm.toFixed(1)} LDM · ${tempDisplay}) — ${activeRouteDisplay}`,
      '',
      'Avem capacitate frigorifică disponibilă pe următoarea rută:',
      `• Rută: ${activeRouteDisplay}`,
      `• Semiremorcă: ${trailerIdLabel}`,
      `• Spațiu disponibil: ${commercialAvailableLdm.toFixed(1)} LDM (${tempDisplay})`,
      `• Încărcare: ${activeLoadingWindow}`,
      `• Livrare estimată: ${activeLatestDelivery}`,
      '',
      effectivePublicUrl
        ? `Trimite detalii marfă și tarif direct aici:\n${effectivePublicUrl}`
        : 'Răspunde cu adresele de încărcare/descărcare, tonajul, temperatura și tariful propus.',
      '',
      companyName,
    ].join('\n');
  };

  const handleCopyEmail = async () => {
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(buildOfferMessageText());
      }
      setCopiedEmail(true);
      setActionToast('Oferta și linkul au fost copiate în clipboard.');
      setTimeout(() => setCopiedEmail(false), 2500);
    } catch {
      setCopiedEmail(true);
      setTimeout(() => setCopiedEmail(false), 2500);
    }
  };

  const handleCreatePublicLink = async () => {
    if (!emailTrailer) {
      setActionToast('Selectează o remorcă activă pentru a genera linkul.');
      return;
    }
    if (!authToken) {
      setActionToast('Autentifică-te pe server pentru a genera linkul public /ofertare.');
      return;
    }
    setIsCreatingLink(true);
    try {
      const resp = await apiCreatePublicOfferLink(authToken, tenantId, {
        trailerId: emailTrailer.id,
        routeSummary: emailTrailer.routeSummary,
        loadingWindow: activeLoadingWindow,
        latestDelivery: activeLatestDelivery,
        tempC: emailTrailer.zone2Temp,
      });
      if (resp.ok && resp.link) {
        const fullUrl = buildPublicOfferUrl(resp.link.token);
        setLatestGeneratedUrl(fullUrl);
        onOfferLinkCreated?.(resp.link);
        if (navigator.clipboard?.writeText) {
          await navigator.clipboard.writeText(fullUrl).catch(() => {});
        }
        setActionToast(`Link securizat creat și copiat: ${fullUrl}`);
      } else {
        setActionToast(resp.error || 'Nu s-a putut genera linkul public.');
      }
    } finally {
      setIsCreatingLink(false);
    }
  };

  const handleSendOutbound = async (channel: 'email' | 'whatsapp') => {
    const body = buildOfferMessageText();
    const subject =
      mailLang === 'en'
        ? `Frigo Capacity ${commercialAvailableLdm.toFixed(1)} LDM · ${activeRouteDisplay}`
        : `Disponibilitate Frigo ${commercialAvailableLdm.toFixed(1)} LDM · ${activeRouteDisplay}`;
    const to = channel === 'email' ? recipientEmail.trim() : recipientPhone.trim();
    if (!to) {
      setActionToast(`Completează destinatarul pentru ${channel === 'email' ? 'E-mail' : 'WhatsApp'}.`);
      return;
    }
    setIsSendingNotify(true);
    try {
      if (authToken) {
        const resp = await apiSendNotification(authToken, tenantId, {
          channel,
          to,
          subject,
          message: body,
        });
        if (resp.ok && resp.entry) {
          onNotificationSent?.(resp.entry);
          setActionToast(
            channel === 'email'
              ? `E-mail pregătit (${resp.entry.deliveryMode}) către ${to}.`
              : `Mesaj WhatsApp pregătit (${resp.entry.deliveryMode}) către ${to}.`
          );
          if (resp.entry.deliveryMode === 'outbox-preview') {
            if (channel === 'email') {
              window.open(
                `mailto:${encodeURIComponent(to)}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`,
                '_blank'
              );
            } else {
              const digits = to.replace(/[^0-9]/g, '');
              window.open(
                `https://wa.me/${digits}?text=${encodeURIComponent(body)}`,
                '_blank'
              );
            }
          }
          return;
        }
      }
      setActionToast(`Ofertă pregătită pentru ${to} (${channel}).`);
    } finally {
      setIsSendingNotify(false);
    }
  };

  const handleSubmitClientOffer = (e: React.FormEvent) => {
    e.preventDefault();
    const corridor = emailTrailer
      ? evaluateCorridorAlignment(emailTrailer, routeFrom, routeTo)
      : { matchesCorridor: false, detourKm: 38 };
    const detourKm = corridor.matchesCorridor ? corridor.detourKm : 38;
    const cost = computeCostBreakdown(ldmReq, detourKm);
    const incCost = cost.totalIncrementalEur;
    const contrib = offeredPrice - incCost;

    onCreateNewProposal({
      trailerId: trailerIdLabel,
      segmentLabel: `${routeFrom} → ${routeTo} (${commercialAvailableLdm.toFixed(1)} LDM @ +${tempReq}°C)`,
      clientName,
      clientContact: recipientEmail || 'logistics@client-portal.eu',
      routeFrom,
      routeTo,
      ldmRequested: ldmReq,
      availableLdmOnSegment: commercialAvailableLdm,
      weightTons: +(ldmReq * 1.3).toFixed(1),
      tempRequired: tempReq,
      offeredPriceEur: offeredPrice,
      incrementalCostEur: incCost,
      estimatedContributionEur: contrib,
      detourKm,
      loadingWindow: activeLoadingWindow,
      latestDelivery: activeLatestDelivery,
      status: 'Pending review',
      submittedAt: 'Adăugată acum',
      hasConflictWarning: ldmReq > commercialAvailableLdm,
      conflictDetails:
        ldmReq > commercialAvailableLdm
          ? `Solicită ${ldmReq} LDM, dar au mai rămas doar ${commercialAvailableLdm.toFixed(1)} LDM disponibili pe segment.`
          : undefined,
    });

    setShowClientFormModal(false);
    setStatusFilter('ALL');
    setActionToast(
      `Oferta "${clientName}" (${ldmReq} LDM · ${offeredPrice} €) a fost adăugată în listă.`
    );
  };

  const pendingCount = useMemo(
    () =>
      proposals.filter(
        (p) => p.status === 'Pending review' || p.status === 'Counteroffer sent'
      ).length,
    [proposals]
  );
  const acceptedCount = useMemo(
    () => proposals.filter((p) => p.status === 'Accepted').length,
    [proposals]
  );

  const visibleProposals = useMemo(() => {
    if (statusFilter === 'PENDING') {
      return proposals.filter(
        (p) => p.status === 'Pending review' || p.status === 'Counteroffer sent'
      );
    }
    if (statusFilter === 'ACCEPTED') {
      return proposals.filter((p) => p.status === 'Accepted');
    }
    return proposals;
  }, [proposals, statusFilter]);

  return (
    <div className="space-y-4">
      {/* Compact Header Bar */}
      <div className="tahoe-glass rounded-[22px] sm:rounded-[26px] p-3.5 sm:p-5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="text-base sm:text-xl font-bold text-white tracking-tight whitespace-nowrap">
            Oferte clienți
          </h1>

          <div
            role="group"
            aria-label="Filtru oferte clienți"
            className="tps-segmented-control h-9 p-[3px] flex items-center gap-0.5 rounded-full border border-white/10"
          >
            {[
              { id: 'ALL' as const, label: `Toate (${proposals.length})` },
              { id: 'PENDING' as const, label: `În așteptare (${pendingCount})` },
              { id: 'ACCEPTED' as const, label: `Acceptate (${acceptedCount})` },
            ].map((tab) => {
              const active = statusFilter === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setStatusFilter(tab.id)}
                  className={`tps-segmented-item h-7 px-3 rounded-full text-xs font-semibold flex items-center justify-center whitespace-nowrap border border-transparent cursor-pointer ${
                    active ? 'text-white' : 'text-white/70 hover:text-white'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            data-testid="offers-share-link-btn"
            onClick={() => setShowShareModal(true)}
            className="tahoe-btn-secondary h-9 px-3.5 rounded-full text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Link2 className="w-3.5 h-3.5 text-[#64D2FF]" />
            <span>Link / Email ofertă</span>
          </button>

          <button
            type="button"
            data-testid="offers-new-btn"
            onClick={() => setShowClientFormModal(true)}
            className="tahoe-btn-primary h-9 px-3.5 sm:px-4 rounded-full text-xs font-semibold inline-flex items-center gap-1.5 shrink-0 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5 shrink-0" />
            <span>Ofertă client</span>
          </button>
        </div>
      </div>

      {actionToast && (
        <div
          className={`tahoe-glass-elevated text-white px-4 py-2.5 rounded-full text-xs sm:text-sm flex items-center justify-between gap-3 ${
            actionToast.startsWith('Nu mai există')
              ? 'border-[#FF9F0A]/55'
              : 'border-[#30D158]/40'
          }`}
        >
          <span>{actionToast}</span>
          <button
            type="button"
            onClick={() => setActionToast(null)}
            className="px-3 py-1 rounded-full bg-white/10 text-xs text-[#64D2FF] font-semibold shrink-0 cursor-pointer"
          >
            OK
          </button>
        </div>
      )}

      {/* Clean Full-Width Proposals Grid */}
      {visibleProposals.length === 0 ? (
        <div className="tahoe-glass rounded-[24px] p-10 text-center text-sm text-white/60">
          Nicio ofertă în categoria selectată.
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {visibleProposals.map((prop) => {
            const isPending = prop.status === 'Pending review';
            const badge = resolveOfferStatusBadge(prop);
            const fromCity = formatCityDisplay(prop.routeFrom);
            const toCity = formatCityDisplay(prop.routeTo);
            const fromCc = resolveStopCountryCode(fromCity, prop.routeFrom);
            const toCc = resolveStopCountryCode(toCity, prop.routeTo);
            const incWindow = formatOfferWindowLabel(prop.loadingWindow);
            const descWindow = formatOfferWindowLabel(prop.latestDelivery);

            return (
              <div
                key={prop.id}
                data-testid={`client-offer-card-${prop.id}`}
                className={`tahoe-glass rounded-[24px] p-4 sm:p-5 flex flex-col justify-between gap-3.5 transition ${
                  prop.status === 'Accepted'
                    ? 'ring-1 ring-[#30D158]/50'
                    : prop.status === 'Declined'
                      ? 'opacity-65'
                      : ''
                }`}
              >
                <div className="space-y-3">
                  {/* Card Header: Client Name + Trailer + Romanian Status */}
                  <div className="flex items-start justify-between gap-2.5">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <h2 className="text-sm sm:text-base font-bold text-white tracking-tight truncate">
                          {prop.clientName}
                        </h2>
                        <span className="px-2 py-0.5 rounded-full tahoe-card-inner text-white/80 tabular-nums text-[11px] font-semibold border border-white/10">
                          {prop.trailerId}
                        </span>
                      </div>

                      <div className="flex flex-wrap items-center gap-1.5 text-xs text-white/75 mt-1.5">
                        <span className="inline-flex items-center gap-1 font-semibold text-white">
                          {fromCc && (
                            <CountrySvgFlag
                              code={fromCc}
                              className="w-3.5 h-[10px] rounded-[2px] shrink-0"
                            />
                          )}
                          <span>{fromCity}</span>
                        </span>
                        <span className="text-white/40">→</span>
                        <span className="inline-flex items-center gap-1 font-semibold text-white">
                          {toCc && (
                            <CountrySvgFlag
                              code={toCc}
                              className="w-3.5 h-[10px] rounded-[2px] shrink-0"
                            />
                          )}
                          <span>{toCity}</span>
                        </span>
                        <span className="text-white/35">·</span>
                        <span className="font-semibold text-emerald-400">
                          {prop.ldmRequested} LDM
                        </span>
                        <span className="text-white/35">·</span>
                        <span>{prop.weightTons}t</span>
                        <span className="text-white/35">·</span>
                        <span className="font-semibold text-cyan-300">
                          {prop.tempRequired > 0 ? `+${prop.tempRequired}` : prop.tempRequired}°C
                        </span>
                      </div>

                      <div className="text-[11px] text-white/55 mt-1 flex flex-wrap items-center gap-x-3 gap-y-0.5">
                        <span>Înc: {incWindow}</span>
                        <span>Desc: {descWindow}</span>
                      </div>
                    </div>

                    <span
                      className={`px-2.5 py-1 rounded-full text-[11px] font-semibold shrink-0 whitespace-nowrap ${badge.className}`}
                    >
                      {badge.label}
                    </span>
                  </div>

                  {/* 3 Clean Financials */}
                  <div className="grid grid-cols-3 gap-2 py-2.5 px-3.5 rounded-2xl tahoe-card-inner border border-white/10">
                    <div>
                      <div className="text-[10.5px] text-white/55">Preț oferit</div>
                      <div className="text-lg font-bold text-white mt-0.5 whitespace-nowrap">
                        {prop.offeredPriceEur}&#160;€
                      </div>
                    </div>
                    <div>
                      <div className="text-[10.5px] text-white/55">
                        Cost (+{prop.detourKm} km)
                      </div>
                      <div className="text-lg font-bold text-white mt-0.5 whitespace-nowrap">
                        {prop.incrementalCostEur}&#160;€
                      </div>
                    </div>
                    <div>
                      <div className="text-[10.5px] text-white/55">Profit estimat</div>
                      <div
                        className={`text-lg font-bold mt-0.5 whitespace-nowrap ${
                          prop.estimatedContributionEur >= 0
                            ? 'text-[#30D158]'
                            : 'text-rose-400'
                        }`}
                      >
                        {prop.estimatedContributionEur >= 0 ? '+' : ''}
                        {prop.estimatedContributionEur}&#160;€
                      </div>
                    </div>
                  </div>

                  {/* Concise 1-line capacity conflict badge if applicable */}
                  {prop.hasConflictWarning && (
                    <div className="px-3 py-2 rounded-xl bg-amber-500/15 border border-amber-500/35 text-xs text-amber-300 flex items-center gap-2 font-medium">
                      <AlertTriangle className="w-3.5 h-3.5 text-[#FF9F0A] shrink-0" />
                      <span className="leading-snug">{formatConciseConflictNote(prop)}</span>
                    </div>
                  )}

                  {/* Counteroffer inline input */}
                  {counterOfferId === prop.id && (
                    <div className="p-3 rounded-2xl bg-[#0A84FF]/12 border border-[#0A84FF]/30 flex flex-wrap items-center justify-between gap-2.5">
                      <div className="flex items-center gap-2 text-xs text-white/90">
                        <span>Contraofertă (EUR):</span>
                        <input
                          type="number"
                          value={counterOfferValue}
                          onChange={(e) => setCounterOfferValue(Number(e.target.value))}
                          className="w-24 tahoe-card-inner border border-[#0A84FF] rounded-xl px-2.5 py-1.5 text-base sm:text-xs font-bold text-white"
                        />
                        <span className="text-[#30D158] font-semibold">
                          (+{counterOfferValue - prop.incrementalCostEur} € net)
                        </span>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            onCounterOfferProposal(prop.id, counterOfferValue);
                            setCounterOfferId(null);
                            setActionToast(
                              `Contraoferta de ${counterOfferValue} € a fost trimisă către ${prop.clientName}.`
                            );
                          }}
                          className="tahoe-btn-primary h-8 px-3.5 rounded-full text-xs cursor-pointer"
                        >
                          Trimite
                        </button>
                        <button
                          type="button"
                          onClick={() => setCounterOfferId(null)}
                          className="tahoe-btn-secondary h-8 px-3 rounded-full text-xs text-white/75 cursor-pointer"
                        >
                          Anulează
                        </button>
                      </div>
                    </div>
                  )}
                </div>

                {/* 3 Uniform Action Buttons */}
                <div className="grid grid-cols-3 gap-2 pt-1">
                  <button
                    type="button"
                    disabled={!isPending && prop.status !== 'Counteroffer sent'}
                    onClick={() => {
                      const liveTr = trailers.find((t) => t.id === prop.trailerId);
                      if (liveTr && prop.ldmRequested > liveTr.freeLdm + 0.05) {
                        setActionToast(
                          `Nu mai există suficient spațiu (${liveTr.freeLdm.toFixed(1)} LDM liberi) pentru a accepta ${prop.ldmRequested} LDM.`
                        );
                        return;
                      }
                      onAcceptProposal(prop.id);
                      setActionToast(
                        `Propunerea ${prop.clientName} (${prop.ldmRequested} LDM · +${prop.estimatedContributionEur} €) a fost acceptată.`
                      );
                    }}
                    className="h-9 px-3 rounded-full border border-[#30D158]/55 bg-[#30D158]/10 hover:bg-[#30D158]/20 disabled:opacity-35 text-[#30D158] font-semibold text-xs flex items-center justify-center gap-1.5 transition cursor-pointer"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                    <span>Acceptă</span>
                  </button>

                  <button
                    type="button"
                    disabled={!isPending}
                    onClick={() => {
                      setCounterOfferId(prop.id);
                      setCounterOfferValue(prop.offeredPriceEur + 70);
                    }}
                    className="tahoe-btn-secondary h-9 px-3 rounded-full disabled:opacity-35 font-semibold text-xs flex items-center justify-center gap-1.5 transition cursor-pointer"
                  >
                    <MessageSquareDiff className="w-3.5 h-3.5 shrink-0 hidden sm:inline" />
                    <span>Contraofertă</span>
                  </button>

                  <button
                    type="button"
                    disabled={!isPending && prop.status !== 'Counteroffer sent'}
                    onClick={() => {
                      onDeclineProposal(prop.id);
                      setActionToast(
                        `Propunerea de la ${prop.clientName} a fost refuzată.`
                      );
                    }}
                    className="tahoe-btn-secondary h-9 px-3 rounded-full hover:border-rose-500/50 hover:text-rose-400 disabled:opacity-35 font-semibold text-xs flex items-center justify-center gap-1.5 transition cursor-pointer"
                  >
                    <XCircle className="w-3.5 h-3.5 shrink-0 hidden sm:inline" />
                    <span>Refuză</span>
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* MODAL 1: Link / Email Ofertare Client */}
      {showShareModal &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            onClick={() => setShowShareModal(false)}
            className="modal-backdrop-lock fixed inset-0 z-50 bg-black/75 backdrop-blur-md flex items-center justify-center p-4 overflow-y-auto overscroll-contain"
          >
            <div
              role="dialog"
              aria-modal="true"
              aria-label="Trimite ofertă & link client"
              data-testid="offers-share-modal"
              onClick={(e) => e.stopPropagation()}
              className="tahoe-glass-elevated rounded-[26px] border border-white/15 max-w-xl w-full p-5 sm:p-6 space-y-4 my-auto max-h-[92vh] overflow-y-auto overscroll-contain shadow-2xl"
            >
              <div className="flex items-start justify-between gap-3 border-b border-white/15 pb-3">
                <div className="min-w-0">
                  <h2 className="text-base sm:text-lg font-bold text-white">
                    Trimite ofertă &amp; link client
                  </h2>
                  <div className="text-xs text-white/60 mt-0.5">
                    {activeRouteDisplay} · {commercialAvailableLdm.toFixed(1)} LDM disponibili ({tempDisplay})
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setShowShareModal(false)}
                  aria-label="Închide fereastra"
                  className="w-9 h-9 rounded-full tahoe-btn-secondary flex items-center justify-center cursor-pointer shrink-0"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div>
                  <label className="block text-white/70 font-semibold mb-1">
                    Semiremorcă
                  </label>
                  <select
                    value={selectedTrailerForEmail}
                    onChange={(e) => setSelectedTrailerForEmail(e.target.value)}
                    className="w-full h-9 tahoe-card-inner border border-white/15 rounded-xl px-3 text-base sm:text-xs text-white"
                  >
                    {trailers.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.id} ({t.freeLdm.toFixed(1)} LDM liberi)
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-white/70 font-semibold mb-1">
                    Limbă mesaj ofertă
                  </label>
                  <div className="tps-segmented-control h-9 p-[3px] flex items-center gap-0.5 rounded-full border border-white/10">
                    {[
                      { id: 'ro' as const, label: 'Română' },
                      { id: 'en' as const, label: 'English' },
                    ].map((lng) => {
                      const active = mailLang === lng.id;
                      return (
                        <button
                          key={lng.id}
                          type="button"
                          aria-pressed={active}
                          onClick={() => setMailLang(lng.id)}
                          className={`tps-segmented-item flex-1 h-7 rounded-full text-xs font-semibold border border-transparent cursor-pointer ${
                            active ? 'text-white' : 'text-white/70 hover:text-white'
                          }`}
                        >
                          {lng.label}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              {recommendedClients.length > 0 && (
                <div className="rounded-2xl tahoe-card-inner border border-white/10 p-3 space-y-2">
                  <div className="text-[11px] font-bold text-[#64D2FF]">
                    Clienți compatibili pe coridor ({trailerTempVal > 0 ? '+' : ''}{trailerTempVal}°C)
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {recommendedClients.map((client) => {
                      const isPicked = selectedRecommendedClient?.id === client.id;
                      return (
                        <button
                          key={client.id}
                          type="button"
                          onClick={() => handleSelectRecommendedClient(client)}
                          className={`px-2.5 py-1 rounded-full text-[11px] font-semibold transition cursor-pointer border ${
                            isPicked
                              ? 'bg-[#0A84FF] border-[#0A84FF] text-white'
                              : 'tahoe-btn-secondary border-white/15'
                          }`}
                        >
                          {client.name} · {client.defaultFromCity} → {client.defaultToCity}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={handleCreatePublicLink}
                  disabled={isCreatingLink}
                  className="flex-1 h-9 px-3.5 rounded-full bg-[#0A84FF]/15 hover:bg-[#0A84FF]/25 border border-[#0A84FF]/40 text-[#64D2FF] font-semibold text-xs inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
                >
                  <Link2 className="w-3.5 h-3.5 shrink-0" />
                  <span>{isCreatingLink ? 'Se generează...' : 'Generează link portal'}</span>
                </button>
                {effectivePublicUrl && (
                  <a
                    href={effectivePublicUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="h-9 px-3.5 rounded-full bg-[#30D158]/15 border border-[#30D158]/40 text-[#30D158] font-semibold text-xs inline-flex items-center gap-1.5 hover:bg-[#30D158]/25 transition"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    <span>Deschide link</span>
                  </a>
                )}
              </div>

              <pre className="tahoe-card-inner border border-white/10 rounded-2xl p-3.5 text-xs text-white/85 whitespace-pre-wrap font-sans leading-relaxed">
                {buildOfferMessageText()}
              </pre>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                <input
                  type="email"
                  value={recipientEmail}
                  onChange={(e) => setRecipientEmail(e.target.value)}
                  placeholder="Email destinatar..."
                  className="h-9 tahoe-card-inner border border-white/15 rounded-full px-3.5 text-base sm:text-xs text-white placeholder-white/40"
                />
                <input
                  type="text"
                  value={recipientPhone}
                  onChange={(e) => setRecipientPhone(e.target.value)}
                  placeholder="WhatsApp (+40 / +49...)"
                  className="h-9 tahoe-card-inner border border-white/15 rounded-full px-3.5 text-base sm:text-xs text-white placeholder-white/40"
                />
              </div>

              <div className="flex flex-wrap items-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={handleCopyEmail}
                  className="tahoe-btn-secondary flex-1 min-w-[140px] h-9 px-4 rounded-full font-semibold text-xs inline-flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  {copiedEmail ? (
                    <>
                      <Check className="w-3.5 h-3.5 shrink-0" />
                      <span>Copiat</span>
                    </>
                  ) : (
                    <>
                      <Copy className="w-3.5 h-3.5 shrink-0" />
                      <span>Copiază ofertă</span>
                    </>
                  )}
                </button>
                <button
                  type="button"
                  disabled={isSendingNotify}
                  onClick={() => void handleSendOutbound('email')}
                  className="tahoe-btn-primary h-9 px-4 rounded-full text-xs inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>E-mail</span>
                </button>
                <button
                  type="button"
                  disabled={isSendingNotify}
                  onClick={() => void handleSendOutbound('whatsapp')}
                  className="h-9 px-4 rounded-full bg-[#30D158]/15 border border-[#30D158]/40 text-[#30D158] hover:bg-[#30D158]/25 font-bold text-xs inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
                >
                  <MessageCircle className="w-3.5 h-3.5" />
                  <span>WhatsApp</span>
                </button>
              </div>
            </div>
          </div>,
          document.body
        )}

      {/* MODAL 2: Ofertă nouă client */}
      {showClientFormModal &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            onClick={() => setShowClientFormModal(false)}
            className="modal-backdrop-lock fixed inset-0 z-50 bg-black/75 backdrop-blur-md flex items-center justify-center p-4 overscroll-contain overflow-y-auto"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              role="dialog"
              aria-modal="true"
              aria-labelledby="client-offer-form-modal-title"
              data-testid="offers-new-modal"
              className="tahoe-glass-elevated rounded-[28px] border border-white/15 max-w-lg w-full p-6 space-y-4 max-h-[92vh] overflow-y-auto overscroll-contain shadow-2xl"
            >
              <div className="flex flex-nowrap items-start justify-between gap-3 border-b border-white/15 pb-3">
                <div className="min-w-0 flex-1">
                  <h3
                    id="client-offer-form-modal-title"
                    className="text-lg font-bold text-white truncate"
                  >
                    Ofertă nouă client
                  </h3>
                  <div className="text-xs text-white/60 mt-0.5">
                    Propunere marfă pe {trailerIdLabel} ({commercialAvailableLdm.toFixed(1)} LDM disponibili)
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setShowClientFormModal(false)}
                  aria-label="Închide fereastra"
                  className="w-9 h-9 rounded-full tahoe-btn-secondary flex items-center justify-center cursor-pointer shrink-0 transition"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <form onSubmit={handleSubmitClientOffer} className="space-y-3.5 text-xs">
                <ClientDropdownSelect
                  label="Client"
                  value={clientName}
                  onChange={setClientName}
                  onSelectClientRecord={(client) => {
                    setRouteFrom(client.defaultFromCity);
                    setRouteTo(client.defaultToCity);
                    setTempReq(client.defaultTemp);
                  }}
                />

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <GoogleMapsAddressInput
                    label="Încărcare"
                    required
                    value={routeFrom}
                    onChange={setRouteFrom}
                    placeholder=""
                  />
                  <GoogleMapsAddressInput
                    label="Descărcare"
                    required
                    value={routeTo}
                    onChange={setRouteTo}
                    placeholder=""
                  />
                </div>

                <div className="grid grid-cols-3 gap-3">
                  <div>
                    <label className="block text-white/70 font-medium mb-1">
                      LDM (Max {commercialAvailableLdm.toFixed(1)})
                    </label>
                    <input
                      type="number"
                      step="0.2"
                      min="0.4"
                      max="13.6"
                      required
                      value={ldmReq}
                      onChange={(e) => setLdmReq(Number(e.target.value))}
                      className="w-full tahoe-card-inner border border-white/15 rounded-xl px-3 py-2.5 text-base sm:text-xs text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-white/70 font-medium mb-1">
                      Temp (°C)
                    </label>
                    <input
                      type="number"
                      required
                      value={tempReq}
                      onChange={(e) => setTempReq(Number(e.target.value))}
                      className="w-full tahoe-card-inner border border-white/15 rounded-xl px-3 py-2.5 text-base sm:text-xs text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-white/70 font-medium mb-1">
                      Preț oferit (€)
                    </label>
                    <input
                      type="number"
                      required
                      value={offeredPrice}
                      onChange={(e) => setOfferedPrice(Number(e.target.value))}
                      className="w-full tahoe-card-inner border border-[#30D158]/50 rounded-xl px-3 py-2.5 text-base sm:text-xs text-[#30D158] font-bold"
                    />
                  </div>
                </div>

                <div className="pt-2 flex items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setShowClientFormModal(false)}
                    className="tahoe-btn-secondary h-9 px-4 rounded-full font-semibold cursor-pointer"
                  >
                    Anulează
                  </button>
                  <button
                    type="submit"
                    className="tahoe-btn-primary h-9 px-5 rounded-full font-semibold cursor-pointer"
                  >
                    Adaugă ofertă
                  </button>
                </div>
              </form>
            </div>
          </div>,
          document.body
        )}
    </div>
  );
};
