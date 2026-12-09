import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import http from 'node:http';
import { syncGooglePlacesToPg } from './dbPostgres.mjs';

const EU_VIES_COUNTRIES = new Set([
  'AT', 'BE', 'BG', 'CY', 'CZ', 'DE', 'DK', 'EE', 'EL', 'ES', 'FI', 'FR',
  'GR', 'HR', 'HU', 'IE', 'IT', 'LT', 'LU', 'LV', 'MT', 'NL', 'PL', 'PT',
  'RO', 'SE', 'SI', 'SK', 'XI',
]);
const NON_EU_ISO_COUNTRIES = new Set([
  'GB', 'UK', 'CH', 'NO', 'IS', 'LI', 'MC', 'AD', 'SM',
  'MD', 'UA', 'TR', 'RS', 'AL', 'BA', 'MK', 'ME',
]);

function toViesCountryCode(cc = '') {
  const iso = String(cc || '').trim().toUpperCase().slice(0, 2);
  if (iso === 'GR') return 'EL';
  return iso;
}

function toDisplayCountryCode(cc = '') {
  const iso = String(cc || '').trim().toUpperCase().slice(0, 2);
  if (iso === 'EL') return 'GR';
  if (iso === 'UK') return 'GB';
  return iso;
}

function stripDiacritics(input = '') {
  return String(input || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
}

function escapeXml(str = '') {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function decodeXmlEntities(str = '') {
  if (!str) return '';
  return String(str)
    .replace(/&#x([0-9a-fA-F]+);/g, (_, hex) => {
      const cp = parseInt(hex, 16);
      return Number.isFinite(cp) ? String.fromCodePoint(cp) : _;
    })
    .replace(/&#(\d+);/g, (_, dec) => {
      const cp = parseInt(dec, 10);
      return Number.isFinite(cp) ? String.fromCodePoint(cp) : _;
    })
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .trim();
}

function extractXmlTagText(block, tagName) {
  const re = new RegExp(`<(?:[\\w-]+:)?${tagName}(?:\\s+[^>]*)?>([\\s\\S]*?)<\\/(?:[\\w-]+:)?${tagName}>`, 'i');
  const m = re.exec(block);
  if (!m) return '';
  return decodeXmlEntities(m[1].replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim());
}

function extractXmlBlocks(xml, tagName) {
  const re = new RegExp(`<(?:[\\w-]+:)?${tagName}(?:\\s+[^>]*)?>([\\s\\S]*?)<\\/(?:[\\w-]+:)?${tagName}>`, 'gi');
  const out = [];
  let match;
  while ((match = re.exec(xml)) !== null) {
    out.push(match[1]);
  }
  return out;
}

export function normalizeCompanyIdentifiers({ vatCode = '', countryCode = '', name = '' }) {
  const cleanVat = String(vatCode || '')
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '');
  const leadingIsoRaw = /^([A-Z]{2})/.exec(cleanVat)?.[1] || '';
  const leadingIsKnown =
    Boolean(leadingIsoRaw) &&
    (EU_VIES_COUNTRIES.has(leadingIsoRaw) || NON_EU_ISO_COUNTRIES.has(leadingIsoRaw));
  const explicitCountryRaw = String(countryCode || '')
    .toUpperCase()
    .replace(/[^A-Z]/g, '')
    .slice(0, 2);
  const explicitCountry = explicitCountryRaw ? toDisplayCountryCode(explicitCountryRaw) : '';
  const resolvedCountry = leadingIsKnown
    ? toDisplayCountryCode(leadingIsoRaw)
    : explicitCountry || 'RO';
  const viesCountryCode = EU_VIES_COUNTRIES.has(toViesCountryCode(resolvedCountry))
    ? toViesCountryCode(resolvedCountry)
    : '';
  let vatWithoutCountry = leadingIsKnown ? cleanVat.slice(2) : cleanVat;
  const digitsOnly = vatWithoutCountry.replace(/\D/g, '');
  if (resolvedCountry === 'BE' && /^\d{9}$/.test(vatWithoutCountry)) {
    vatWithoutCountry = `0${vatWithoutCountry}`;
  }
  if (resolvedCountry === 'NO' && digitsOnly.length === 9 && !vatWithoutCountry.endsWith('MVA')) {
    vatWithoutCountry = digitsOnly;
  }
  const isRoNumeric = resolvedCountry === 'RO' && /^\d{2,10}$/.test(digitsOnly);
  const canonicalVatCode = isRoNumeric
    ? `RO${digitsOnly}`
    : vatWithoutCountry
      ? (resolvedCountry === 'CH' && cleanVat.startsWith('CHE')
          ? cleanVat
          : `${resolvedCountry}${vatWithoutCountry}`)
      : '';
  return {
    countryCode: resolvedCountry,
    viesCountryCode,
    vatCode: canonicalVatCode,
    vatNumber: vatWithoutCountry,
    numericCui: isRoNumeric ? digitsOnly : '',
    inputName: String(name || '').trim(),
  };
}

export function cleanCompanyNameForJust(rawName = '') {
  const clean = stripDiacritics(String(rawName || '').toUpperCase())
    .replace(/\bS\.?\s*C\.?\b/g, ' ')
    .replace(/\bS\.?\s*R\.?\s*L\.?\b/g, ' ')
    .replace(/\bS\.?\s*A\.?\b/g, ' ')
    .replace(/\bS\.?\s*N\.?\s*C\.?\b/g, ' ')
    .replace(/\bS\.?\s*C\.?\s*S\.?\b/g, ' ')
    .replace(/\bGMBH\b/g, ' ')
    .replace(/\bB\.?\s*V\.?\b/g, ' ')
    .replace(/\bP\.?\s*F\.?\s*A\.?\b/g, ' ')
    .replace(/[.,;"'()]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  return clean;
}

/**
 * Forces IPv4 socket (`family: 4`) against `portalquery.just.ro` because the
 * government endpoint advertises an unreachable/hanging IPv6 AAAA record that
 * causes standard happy-eyeballs fetch() calls to stall 8-20s+.
 */
function postJustSoapIpv4(soapEnvelope, soapAction, timeoutMs = 48000) {
  return new Promise((resolve, reject) => {
    const payload = Buffer.from(soapEnvelope, 'utf8');
    const req = http.request(
      {
        hostname: 'portalquery.just.ro',
        port: 80,
        path: '/Query.asmx',
        method: 'POST',
        family: 4,
        headers: {
          'Content-Type': 'application/soap+xml; charset=utf-8',
          SOAPAction: soapAction,
          'Content-Length': payload.length,
        },
        timeout: timeoutMs,
      },
      (res) => {
        const chunks = [];
        res.on('data', (chunk) => chunks.push(chunk));
        res.on('end', () => {
          resolve({
            status: Number(res.statusCode || 0),
            body: Buffer.concat(chunks).toString('utf8'),
          });
        });
      }
    );
    req.on('timeout', () => {
      req.destroy(new Error(`Timeout interogare portal.just.ro (${Math.round(timeoutMs / 1000)}s)`));
    });
    req.on('error', reject);
    req.write(payload);
    req.end();
  });
}

function classifyJustCaseSeverity(dosar, clientRole) {
  const cat = stripDiacritics(`${dosar.categorieCaz} ${dosar.categorieCazNume}`).toLowerCase();
  const obj = stripDiacritics(dosar.obiect).toLowerCase();
  const role = stripDiacritics(clientRole).toLowerCase();

  const isPureCreditorOrClaimant =
    /(?:^|\b)(creditor|reclamant|petent|parte civila|parte vatamata|contestator)(?:\b|$)/.test(role) &&
    !/(debitor|parat|inculpat|suspect|executat|intimat debitor)/.test(role);

  const isExplicitDebtorOrDefendant =
    /(debitor|parat|inculpat|suspect|executat)/.test(role) &&
    !isPureCreditorOrClaimant;

  const isInsolvencySubject =
    cat.includes('faliment') ||
    cat.includes('insolvent') ||
    /insolven|faliment|dizolvare|lichidare|concordat|reorganizare/.test(obj);
  const isPenal = cat.includes('penal');

  if (isInsolvencySubject) {
    if (isExplicitDebtorOrDefendant) {
      return { severity: 'CRITIC', isInsolvencyRisk: true };
    }
    return { severity: 'SCĂZUT', isInsolvencyRisk: false };
  }

  if (isPenal) {
    if (/(inculpat|suspect|responsabila civil)/.test(role)) {
      return { severity: 'CRITIC', isInsolvencyRisk: false };
    }
    return { severity: 'SCĂZUT', isInsolvencyRisk: false };
  }

  const isNegativeRole =
    /debitor|parat|intimat|inculpat|contestator.*exec|executat/.test(role) &&
    !/creditor|reclamant/.test(role);

  if (
    isNegativeRole &&
    /ordonan|plata|pretentii|executare|somatie|poprire|sechestru|reziliere|daune/.test(obj)
  ) {
    return { severity: 'RIDICAT', isInsolvencyRisk: false };
  }

  if (isNegativeRole) {
    return { severity: 'MEDIU', isInsolvencyRisk: false };
  }

  return { severity: 'SCĂZUT', isInsolvencyRisk: false };
}

const JUST_STOPWORDS = new Set([
  'SC', 'SRL', 'SA', 'SCS', 'SNC', 'PFA', 'GMBH', 'BV', 'NV', 'LTD', 'INC', 'LLC',
  'SI', 'DE', 'DIN', 'CU', 'LA', 'PE', 'IN', 'AL', 'ALE', 'AI', 'PENTRU', 'PRIN',
]);

function extractCompanyMatchTokens(rawSearch = '') {
  return cleanCompanyNameForJust(rawSearch)
    .split(/\s+/)
    .map((w) => w.trim())
    .filter((w) => w.length >= 2 && !JUST_STOPWORDS.has(w));
}

function escapeRegExpStr(str = '') {
  return String(str || '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function matchesSearchedCompanyParty(partyName, companyTokens) {
  if (!partyName || companyTokens.length === 0) return false;
  const norm = stripDiacritics(partyName)
    .toUpperCase()
    .replace(/\s+-\s+/g, ' ')
    .replace(/[.,;:"'()\/\\\[\]]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  if (!norm) return false;

  const isTokenPresent = (tok) => {
    const re = new RegExp(`(?:^|\\s)${escapeRegExpStr(tok)}(?:$|\\s)`);
    if (re.test(norm)) return true;
    // Also match when concatenated legal suffix follows directly without space (e.g. "ALIMENTARESRL")
    const reLegalGlue = new RegExp(`(?:^|\\s)${escapeRegExpStr(tok)}(?:SRL|SA|SCS|SNC|PFA)(?:$|\\s)`);
    return reLegalGlue.test(norm);
  };

  if (!companyTokens.every(isTokenPresent)) return false;

  if (companyTokens.length >= 2) {
    // Also ensure core tokens appear in relative sequence inside the same party name (prevents anagram cross-matches)
    const seqRe = new RegExp(
      companyTokens.map((t) => `(?:^|\\s)${escapeRegExpStr(t)}`).join('[\\s\\S]{0,45}'),
      'i'
    );
    if (!seqRe.test(norm)) return false;
  }

  return true;
}

function extractLegalRepsFromParties(parti, companyTokens) {
  const found = [];
  for (const p of parti) {
    const rawName = String(p?.nume || '').trim();
    if (!rawName) continue;
    if (!matchesSearchedCompanyParty(rawName, companyTokens)) continue;

    const patterns = [
      {
        re: /PRIN\s+REPREZENTANT\s+LEGAL\s+([A-ZĂÂÎȘȚ\- ]{4,60}?)(?:\s+(?:J\d{2}|CUI|CNP|\d{4,}|CU\s+SEDIUL|IN\s+CALITATE|ÎN\s+CALITATE)|$|,|;)/i,
        role: 'Reprezentant legal (extras just.ro)',
      },
      {
        re: /PRIN\s+ADMINISTRATOR(?!\s+JUDICIAR|\s+PROVIZORIU|\s+SPECIAL)(?:\s+STATUTAR)?\s+([A-ZĂÂÎȘȚ\- ]{4,60}?)(?:\s+(?:J\d{2}|CUI|\d{4,}|CU\s+SEDIUL)|$|,|;)/i,
        role: 'Administrator (extras just.ro)',
      },
    ];
    for (const pat of patterns) {
      const m = pat.re.exec(rawName);
      if (m && m[1]) {
        const cleanPerson = m[1].replace(/\s+/g, ' ').trim();
        if (
          cleanPerson.length >= 4 &&
          !/^\d+$/.test(cleanPerson) &&
          !/\b(IPURL|SPRL|CABINET|INSOLV|LICHIDATOR|JUDICIAR)\b/i.test(cleanPerson)
        ) {
          found.push({
            name: cleanPerson,
            role: pat.role,
            source: 'portal.just.ro',
          });
        }
      }
    }
  }
  return found;
}

export function parseJustRoDosareXml(xmlText, searchTerm = '') {
  const fault = extractXmlTagText(xmlText, 'faultstring');
  if (fault) {
    return { ok: false, cases: [], error: fault };
  }
  const dosarBlocks = extractXmlBlocks(xmlText, 'Dosar');
  const companyTokens = extractCompanyMatchTokens(searchTerm);

  const parsedCases = dosarBlocks
    .map((block) => {
      const partiBlocks = extractXmlBlocks(block, 'DosarParte');
      const parti = partiBlocks
        .map((pb) => ({
          nume: extractXmlTagText(pb, 'nume'),
          calitateParte: extractXmlTagText(pb, 'calitateParte'),
        }))
        .filter((p) => p.nume || p.calitateParte);

      const matchedParty = parti.find((p) => matchesSearchedCompanyParty(p.nume, companyTokens));
      if (!matchedParty) {
        return null;
      }

      const clientRole = matchedParty.calitateParte || 'Parte';

      const sedintaBlocks = extractXmlBlocks(block, 'DosarSedinta');
      const sedinte = sedintaBlocks
        .map((sb) => ({
          complet: extractXmlTagText(sb, 'complet'),
          data: extractXmlTagText(sb, 'data'),
          ora: extractXmlTagText(sb, 'ora'),
          solutie: extractXmlTagText(sb, 'solutie'),
          solutieSumar: extractXmlTagText(sb, 'solutieSumar'),
          dataPronuntare: extractXmlTagText(sb, 'dataPronuntare'),
          documentSedinta: extractXmlTagText(sb, 'documentSedinta'),
          numarDocument: extractXmlTagText(sb, 'numarDocument'),
        }))
        .sort((a, b) => String(b.data || '').localeCompare(String(a.data || '')));

      const atacBlocks = extractXmlBlocks(block, 'DosarCaleAtac');
      const caiAtac = atacBlocks.map((ab) => ({
        dataDeclarare: extractXmlTagText(ab, 'dataDeclarare'),
        parteDeclaratoare: extractXmlTagText(ab, 'parteDeclaratoare'),
        tipCaleAtac: extractXmlTagText(ab, 'tipCaleAtac'),
      }));

      const baseDosar = {
        numar: extractXmlTagText(block, 'numar'),
        numarVechi: extractXmlTagText(block, 'numarVechi') || undefined,
        data: extractXmlTagText(block, 'data'),
        dataModificare: extractXmlTagText(block, 'dataModificare'),
        institutie: extractXmlTagText(block, 'institutie'),
        departament: extractXmlTagText(block, 'departament'),
        categorieCaz: extractXmlTagText(block, 'categorieCaz'),
        categorieCazNume: extractXmlTagText(block, 'categorieCazNume'),
        stadiuProcesualNume: extractXmlTagText(block, 'stadiuProcesualNume'),
        obiect: extractXmlTagText(block, 'obiect'),
        clientRole,
        parti,
        sedinte,
        caiAtac,
        extractedReps: extractLegalRepsFromParties(parti, companyTokens),
      };

      const { severity, isInsolvencyRisk } = classifyJustCaseSeverity(baseDosar, clientRole);
      return { ...baseDosar, severity, isInsolvencyRisk };
    })
    .filter(Boolean);

  parsedCases.sort((a, b) => String(b.data || '').localeCompare(String(a.data || '')));
  return { ok: true, cases: parsedCases, error: undefined };
}

export async function queryJustRoByName(searchedName, courtFilter = '') {
  const t0 = Date.now();
  const cleanName = String(searchedName || '').trim();
  if (!cleanName || cleanName.length < 3) {
    return {
      queried: false,
      ok: false,
      searchedName: cleanName,
      courtFilter,
      latencyMs: 0,
      totalCases: 0,
      asDebitorOrParat: 0,
      asCreditorOrReclamant: 0,
      insolvencyCases: 0,
      cases: [],
      extractedReps: [],
      error: 'Denumire prea scurtă pentru interogare portal.just.ro (minim 3 caractere).',
    };
  }

  const safeCourt = /^[A-Za-z0-9]{4,60}$/.test(String(courtFilter || '').trim())
    ? String(courtFilter).trim()
    : '';
  const courtXml = safeCourt
    ? `<institutie>${escapeXml(safeCourt)}</institutie>`
    : '<institutie xsi:nil="true" />';

  const soapEnvelope = `<?xml version="1.0" encoding="utf-8"?>
<soap12:Envelope xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance" xmlns:xsd="http://www.w3.org/2001/XMLSchema" xmlns:soap12="http://www.w3.org/2003/05/soap-envelope">
  <soap12:Body>
    <CautareDosare xmlns="portalquery.just.ro">
      <numeParte>${escapeXml(cleanName)}</numeParte>
      ${courtXml}
      <dataStart xsi:nil="true" />
      <dataStop xsi:nil="true" />
    </CautareDosare>
  </soap12:Body>
</soap12:Envelope>`;

  try {
    const res = await postJustSoapIpv4(soapEnvelope, 'portalquery.just.ro/CautareDosare', 48000);
    const latencyMs = Date.now() - t0;
    const parsed = parseJustRoDosareXml(res.body, cleanName);
    if (!parsed.ok) {
      return {
        queried: true,
        ok: false,
        searchedName: cleanName,
        courtFilter: safeCourt,
        latencyMs,
        totalCases: 0,
        asDebitorOrParat: 0,
        asCreditorOrReclamant: 0,
        insolvencyCases: 0,
        cases: [],
        extractedReps: [],
        error: parsed.error || `portal.just.ro HTTP ${res.status}`,
      };
    }

    const cases = parsed.cases;
    let asDebitorOrParat = 0;
    let asCreditorOrReclamant = 0;
    let insolvencyCases = 0;
    const extractedReps = [];

    for (const c of cases) {
      const r = stripDiacritics(c.clientRole).toLowerCase();
      if (/debitor|parat|intimat|inculpat|executat/.test(r) && !/creditor|reclamant/.test(r)) {
        asDebitorOrParat += 1;
      } else if (/creditor|reclamant|petent/.test(r)) {
        asCreditorOrReclamant += 1;
      }
      if (c.severity === 'CRITIC' || c.isInsolvencyRisk) insolvencyCases += 1;
      if (Array.isArray(c.extractedReps)) extractedReps.push(...c.extractedReps);
    }

    return {
      queried: true,
      ok: true,
      searchedName: cleanName,
      courtFilter: safeCourt,
      latencyMs,
      totalCases: cases.length,
      asDebitorOrParat,
      asCreditorOrReclamant,
      insolvencyCases,
      cases: cases.map(({ extractedReps: _drop, isInsolvencyRisk: _drop2, ...rest }) => rest),
      extractedReps,
    };
  } catch (err) {
    return {
      queried: true,
      ok: false,
      searchedName: cleanName,
      courtFilter: safeCourt,
      latencyMs: Date.now() - t0,
      totalCases: 0,
      asDebitorOrParat: 0,
      asCreditorOrReclamant: 0,
      insolvencyCases: 0,
      cases: [],
      extractedReps: [],
      error: err instanceof Error ? err.message : 'Eroare conexiune portalquery.just.ro.',
    };
  }
}

function buildAnafAddressString(obj = {}) {
  const parts = [
    obj.sdenumire_Judet || obj.ddenumire_Judet,
    obj.sdenumire_Localitate || obj.ddenumire_Localitate,
    obj.sdenumire_Strada || obj.ddenumire_Strada,
    obj.snumar_Strada || obj.dnumar_Strada ? `nr. ${obj.snumar_Strada || obj.dnumar_Strada}` : '',
    obj.sdetalii_Adresa || obj.ddetalii_Adresa,
    obj.scod_Postal || obj.dcod_Postal ? `cod ${obj.scod_Postal || obj.dcod_Postal}` : '',
  ]
    .map((v) => String(v || '').trim())
    .filter(Boolean);
  return parts.join(', ');
}

export async function fetchAnafGeneral(numericCui) {
  const t0 = Date.now();
  if (!numericCui) {
    return { ok: false, skipped: true, latencyMs: 0, data: null };
  }
  try {
    const todayIso = new Date().toISOString().slice(0, 10);
    const res = await fetch('https://webservicesp.anaf.ro/api/PlatitorTvaRest/v9/tva', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify([{ cui: Number(numericCui), data: todayIso }]),
      signal: AbortSignal.timeout(9000),
    });
    const latencyMs = Date.now() - t0;
    const json = await res.json().catch(() => null);
    const entry = Array.isArray(json?.found) && json.found.length > 0 ? json.found[0] : null;
    if (!entry) {
      return {
        ok: true,
        skipped: false,
        latencyMs,
        data: {
          found: false,
          denumire: '',
          cui: numericCui,
          nrRegCom: '',
          codCaen: '',
          stareInregistrare: '',
          dataInregistrare: '',
          organFiscal: '',
          formaJuridica: '',
          formaProprietate: '',
          formaOrganizare: '',
          adresaCompleta: '',
          sediuSocialAdresa: '',
          judet: '',
          localitate: '',
          codPostal: '',
          telefon: '',
          fax: '',
          iban: '',
          platitorTva: null,
          perioadeTva: [],
          tvaLaIncasare: null,
          splitTva: null,
          inactivFiscal: null,
          dataInactivare: '',
          dataReactivare: '',
          dataRadiere: '',
          roEFactura: null,
          dataRoEFactura: '',
        },
      };
    }

    const dg = entry.date_generale || {};
    const tva = entry.inregistrare_scop_Tva || {};
    const rtvai = entry.inregistrare_RTVAI || {};
    const inactiv = entry.stare_inactiv || {};
    const split = entry.inregistrare_SplitTVA || {};
    const sediu = entry.adresa_sediu_social || {};

    return {
      ok: true,
      skipped: false,
      latencyMs,
      data: {
        found: true,
        denumire: String(dg.denumire || '').trim(),
        cui: String(dg.cui || numericCui),
        nrRegCom: String(dg.nrRegCom || '').trim(),
        codCaen: String(dg.cod_CAEN || '').trim(),
        stareInregistrare: String(dg.stare_inregistrare || '').trim(),
        dataInregistrare: String(dg.data_inregistrare || '').trim(),
        organFiscal: String(dg.organFiscalCompetent || '').trim(),
        formaJuridica: String(dg.forma_juridica || '').trim(),
        formaProprietate: String(dg.forma_de_proprietate || '').trim(),
        formaOrganizare: String(dg.forma_organizare || '').trim(),
        adresaCompleta: String(dg.adresa || '').trim(),
        sediuSocialAdresa: buildAnafAddressString(sediu) || String(dg.adresa || '').trim(),
        judet: String(sediu.sdenumire_Judet || '').trim(),
        localitate: String(sediu.sdenumire_Localitate || '').trim(),
        codPostal: String(dg.codPostal || sediu.scod_Postal || '').trim(),
        telefon: String(dg.telefon || '').trim(),
        fax: String(dg.fax || '').trim(),
        iban: String(dg.iban || '').trim(),
        platitorTva: typeof tva.scpTVA === 'boolean' ? tva.scpTVA : null,
        perioadeTva: Array.isArray(tva.perioade_TVA)
          ? tva.perioade_TVA.map((p) => ({
              start: String(p.data_inceput_ScpTVA || ''),
              end: String(p.data_sfarsit_ScpTVA || ''),
              annulment: String(p.data_anul_imp_ScpTVA || ''),
              message: String(p.mesaj_ScpTVA || ''),
            }))
          : [],
        tvaLaIncasare: typeof rtvai.statusTvaIncasare === 'boolean' ? rtvai.statusTvaIncasare : null,
        splitTva: typeof split.statusSplitTVA === 'boolean' ? split.statusSplitTVA : null,
        inactivFiscal: typeof inactiv.statusInactivi === 'boolean' ? inactiv.statusInactivi : null,
        dataInactivare: String(inactiv.dataInactivare || '').trim(),
        dataReactivare: String(inactiv.dataReactivare || '').trim(),
        dataRadiere: String(inactiv.dataRadiere || '').trim(),
        roEFactura: typeof dg.statusRO_e_Factura === 'boolean' ? dg.statusRO_e_Factura : null,
        dataRoEFactura: String(dg.data_inreg_Reg_RO_e_Factura || '').trim(),
      },
    };
  } catch (err) {
    return {
      ok: false,
      skipped: false,
      latencyMs: Date.now() - t0,
      data: null,
      error: err instanceof Error ? err.message : 'Eroare ANAF v9',
    };
  }
}

export async function fetchAnafBilantYears(numericCui) {
  const t0 = Date.now();
  if (!numericCui) {
    return { ok: false, skipped: true, latencyMs: 0, years: [] };
  }
  const currentYear = new Date().getFullYear();
  const candidateYears = [
    currentYear - 1,
    currentYear - 2,
    currentYear - 3,
    currentYear - 4,
    currentYear - 5,
    currentYear - 6,
  ];

  try {
    const settled = await Promise.allSettled(
      candidateYears.map(async (yr) => {
        const res = await fetch(
          `https://webservicesp.anaf.ro/bilant?an=${yr}&cui=${encodeURIComponent(numericCui)}`,
          { signal: AbortSignal.timeout(8000) }
        );
        if (!res.ok) return null;
        const json = await res.json().catch(() => null);
        if (!json || !Array.isArray(json.i) || json.i.length === 0) return null;

        const mapByCode = {};
        const mapByNormLabel = {};
        for (const row of json.i) {
          const code = String(row.indicator || '').toUpperCase().trim();
          const val = Number(row.val_indicator);
          const lbl = stripDiacritics(String(row.val_den_indicator || '')).toLowerCase().trim();
          if (Number.isFinite(val)) {
            if (code) mapByCode[code] = val;
            if (lbl) mapByNormLabel[lbl] = val;
          }
        }
        const pick = (codes, substr) => {
          for (const c of codes) {
            if (mapByCode[c] !== undefined) return mapByCode[c];
          }
          for (const [lbl, val] of Object.entries(mapByNormLabel)) {
            if (lbl.includes(substr)) return val;
          }
          return null;
        };

        const fixedAssets = pick(['I1'], 'active imobilizate');
        const currentAssets = pick(['I2'], 'active circulante');
        const inventory = pick(['I3'], 'stocuri');
        const receivables = pick(['I4'], 'creante');
        const cash = pick(['I5'], 'casa si conturi');
        const prepaidExpenses = pick(['I6'], 'cheltuieli in avans');
        const debts = pick(['I7'], 'datorii');
        const deferredIncome = pick(['I8'], 'venituri in avans');
        const provisions = pick(['I9'], 'provizioane');
        const equity = pick(['I10'], 'capitaluri');
        const paidCapital = pick(['I11'], 'capital subscris');
        const turnover = pick(['I13'], 'cifra de afaceri');
        const totalRevenue = pick(['I14'], 'venituri totale');
        const totalExpenses = pick(['I15'], 'cheltuieli totale');
        const rawGrossProfit = pick(['I16'], 'profit brut');
        const rawGrossLoss = pick(['I17'], 'pierdere bruta');
        const rawNetProfit = pick(['I18'], 'profit net');
        const rawNetLoss = pick(['I19'], 'pierdere neta');
        const employeesAvg = pick(['I20'], 'numar mediu de salariati');

        const grossProfitRon =
          rawGrossProfit !== null && rawGrossProfit > 0
            ? rawGrossProfit
            : rawGrossLoss !== null && rawGrossLoss > 0
              ? -rawGrossLoss
              : rawGrossProfit ?? 0;

        const netProfitRon =
          rawNetProfit !== null && rawNetProfit > 0
            ? rawNetProfit
            : rawNetLoss !== null && rawNetLoss > 0
              ? -rawNetLoss
              : rawNetProfit ?? 0;

        const totalAssets = (fixedAssets || 0) + (currentAssets || 0) + (prepaidExpenses || 0);
        const debtRatioPct =
          totalAssets > 0 && debts !== null
            ? Math.round((debts / totalAssets) * 1000) / 10
            : null;
        const currentLiquidity =
          debts && debts > 0 && currentAssets !== null
            ? Math.round((currentAssets / debts) * 100) / 100
            : null;
        const netMarginPct =
          turnover && turnover > 0 && netProfitRon !== null
            ? Math.round((netProfitRon / turnover) * 1000) / 10
            : null;

        let altmanZ = null;
        if (totalAssets > 0) {
          const x1 = ((currentAssets || 0) - (debts || 0)) / totalAssets;
          const x2 = netProfitRon / totalAssets;
          const x3 = grossProfitRon / totalAssets;
          const x4 =
            debts && debts > 0
              ? Math.max(-2, Math.min(8, (equity || 0) / debts))
              : (equity || 0) > 0
                ? 4
                : 0;
          const x5 = (turnover || 0) / totalAssets;
          const score = Math.round((0.717 * x1 + 0.847 * x2 + 3.107 * x3 + 0.42 * x4 + 0.998 * x5) * 100) / 100;
          altmanZ = {
            score,
            level: score < 1.23 ? 'RIDICAT' : score <= 2.9 ? 'MODERAT' : 'SCĂZUT',
            x1: Math.round(x1 * 100) / 100,
            x2: Math.round(x2 * 100) / 100,
            x3: Math.round(x3 * 100) / 100,
            x4: Math.round(x4 * 100) / 100,
            x5: Math.round(x5 * 100) / 100,
          };
        }

        return {
          year: Number(json.an || yr),
          caenCode: json.caen ? String(json.caen) : '',
          caenDesc: String(json.den_caen || '').trim(),
          turnoverRon: turnover,
          totalRevenueRon: totalRevenue,
          totalExpensesRon: totalExpenses,
          grossProfitRon,
          grossLossRon: rawGrossLoss,
          netProfitRon,
          netLossRon: rawNetLoss,
          debtsRon: debts,
          totalAssetsRon: totalAssets > 0 ? totalAssets : null,
          fixedAssetsRon: fixedAssets,
          currentAssetsRon: currentAssets,
          inventoryRon: inventory,
          receivablesRon: receivables,
          cashAndBanksRon: cash,
          prepaidExpensesRon: prepaidExpenses,
          deferredIncomeRon: deferredIncome,
          provisionsRon: provisions,
          equityRon: equity,
          paidCapitalRon: paidCapital,
          employeesAvg,
          debtRatioPct,
          currentLiquidity,
          netMarginPct,
          altmanZ,
        };
      })
    );

    const years = settled
      .map((s) => (s.status === 'fulfilled' ? s.value : null))
      .filter(Boolean)
      .sort((a, b) => b.year - a.year);

    return { ok: true, skipped: false, latencyMs: Date.now() - t0, years };
  } catch (err) {
    return {
      ok: false,
      skipped: false,
      latencyMs: Date.now() - t0,
      years: [],
      error: err instanceof Error ? err.message : 'Eroare ANAF Bilanț',
    };
  }
}

const VIES_RETRY_CACHE = new Map();

async function fetchEuViesSoapFallback(viesCc, cleanNum) {
  const soap = `<?xml version="1.0" encoding="UTF-8"?>
<soapenv:Envelope xmlns:soapenv="http://schemas.xmlsoap.org/soap/envelope/" xmlns:urn="urn:ec.europa.eu:taxud:vies:services:checkVat:types">
  <soapenv:Body><urn:checkVat><urn:countryCode>${escapeXml(viesCc)}</urn:countryCode><urn:vatNumber>${escapeXml(cleanNum)}</urn:vatNumber></urn:checkVat></soapenv:Body>
</soapenv:Envelope>`;
  try {
    const res = await fetch('https://ec.europa.eu/taxation_customs/vies/services/checkVatService', {
      method: 'POST',
      headers: { 'Content-Type': 'text/xml; charset=utf-8', SOAPAction: '""' },
      body: soap,
      signal: AbortSignal.timeout(7000),
    });
    const xml = await res.text();
    if (!xml || /faultstring/i.test(xml)) {
      const fault = extractXmlTagText(xml, 'faultstring');
      return { ok: false, error: fault || `SOAP HTTP ${res.status}` };
    }
    const validStr = extractXmlTagText(xml, 'valid').toLowerCase();
    const rawAddr = extractXmlTagText(xml, 'address');
    const cleanStr = (v) => (!v || v === '---' ? '' : v);
    const addr = cleanStr(rawAddr).replace(/\r?\n+/g, ', ').replace(/\s+/g, ' ').trim();
    return {
      ok: true,
      valid: validStr === 'true' ? true : validStr === 'false' ? false : null,
      countryCode: extractXmlTagText(xml, 'countryCode') || viesCc,
      vatNumber: extractXmlTagText(xml, 'vatNumber') || cleanNum,
      name: cleanStr(extractXmlTagText(xml, 'name')),
      address: addr,
      addressRaw: cleanStr(rawAddr),
      traderCompanyType: '',
      requestIdentifier: '',
      requestDate: extractXmlTagText(xml, 'requestDate'),
    };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : 'Eroare SOAP VIES' };
  }
}

export async function fetchEuViesVat(countryCode, vatNumber, { fast = false } = {}) {
  const t0 = Date.now();
  const viesCc = toViesCountryCode(countryCode);
  const cleanNum = String(vatNumber || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
  if (!viesCc || !cleanNum || !EU_VIES_COUNTRIES.has(viesCc)) {
    return { checked: false, valid: null, countryCode, vatNumber: cleanNum, latencyMs: 0 };
  }
  const cacheKey = `${viesCc}:${cleanNum}`;
  const cached = VIES_RETRY_CACHE.get(cacheKey);
  if (cached && Date.now() - cached.ts < 30 * 60 * 1000) {
    return { ...cached.data, latencyMs: Date.now() - t0 };
  }
  const cleanViesStr = (v) => {
    const s = String(v || '').trim();
    return !s || s === '---' ? '' : s;
  };
  let lastError = 'EU VIES indisponibil temporar';
  const delays = fast ? [0, 450] : [0, 750, 1300];
  const reqTimeoutMs = fast ? 4500 : 7500;
  for (let attempt = 0; attempt < delays.length; attempt++) {
    if (delays[attempt] > 0) {
      await new Promise((r) => setTimeout(r, delays[attempt]));
    }
    try {
      const res = await fetch('https://ec.europa.eu/taxation_customs/vies/rest-api/check-vat-number', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ countryCode: viesCc, vatNumber: cleanNum }),
        signal: AbortSignal.timeout(reqTimeoutMs),
      });
      if (!res.ok) {
        lastError = `EU VIES HTTP ${res.status}`;
        continue;
      }
      const j = await res.json().catch(() => null);
      if (!j || j.actionSucceed === false) {
        const errCode = j?.errorWrappers?.[0]?.error || 'EU VIES indisponibil temporar';
        lastError = errCode;
        if (/MS_MAX_CONCURRENT_REQ|SERVER_BUSY|MS_UNAVAILABLE|TIMEOUT/i.test(errCode)) {
          continue;
        }
        break;
      }
      const rawAddr = cleanViesStr(j.address);
      const formattedAddr = rawAddr
        .replace(/\r?\n+/g, ', ')
        .replace(/\s+/g, ' ')
        .trim();
      const out = {
        checked: true,
        valid: typeof j.valid === 'boolean' ? j.valid : null,
        countryCode: String(j.countryCode || viesCc),
        vatNumber: String(j.vatNumber || cleanNum),
        name: cleanViesStr(j.name),
        address: formattedAddr,
        addressRaw: rawAddr,
        traderCompanyType: cleanViesStr(j.traderCompanyType),
        requestIdentifier: cleanViesStr(j.requestIdentifier),
        requestDate: cleanViesStr(j.requestDate),
        latencyMs: Date.now() - t0,
      };
      if (out.valid !== null) {
        VIES_RETRY_CACHE.set(cacheKey, { ts: Date.now(), data: out });
      }
      return out;
    } catch (err) {
      lastError = err instanceof Error ? err.message : 'Eroare EU VIES';
    }
  }
  const soapRes = fast
    ? { ok: false, error: lastError }
    : await fetchEuViesSoapFallback(viesCc, cleanNum);
  if (soapRes.ok && soapRes.valid !== null) {
    const out = {
      checked: true,
      valid: soapRes.valid,
      countryCode: soapRes.countryCode,
      vatNumber: soapRes.vatNumber,
      name: soapRes.name,
      address: soapRes.address,
      addressRaw: soapRes.addressRaw,
      traderCompanyType: '',
      requestIdentifier: soapRes.requestIdentifier,
      requestDate: soapRes.requestDate,
      latencyMs: Date.now() - t0,
    };
    VIES_RETRY_CACHE.set(cacheKey, { ts: Date.now(), data: out });
    return out;
  }
  return {
    checked: true,
    valid: null,
    countryCode: viesCc,
    vatNumber: cleanNum,
    latencyMs: Date.now() - t0,
    error: soapRes.error || lastError,
  };
}

const LEGAL_CORP_SUFFIX_RE =
  /\b(S\.?R\.?L\.?|S\.?A\.?|B\.?V\.?|N\.?V\.?|U\.?A\.?|GMBH|AG|EG|SE|AB|KFT\.?|ZRT\.?|NYRT\.?|COOPERATIE|COÖPERATIE|SAS|SARL|LTD\.?|LIMITED|NV|BV)\b\.?/gi;

export async function fetchGleifEntity(companyName, countryCode = '') {
  const t0 = Date.now();
  const clean = String(companyName || '').trim();
  if (clean.length < 3) {
    return { ok: false, skipped: true, latencyMs: 0, data: null };
  }
  const cleanCc = String(countryCode || '').trim().toUpperCase().slice(0, 2);
  const noSuffix = clean
    .replace(LEGAL_CORP_SUFFIX_RE, ' ')
    .replace(/[.,;"'()]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  const firstWord = noSuffix.split(/\s+/).find((w) => w.length >= 4) || '';

  const queryGleifOnce = async (qName, useCountry) => {
    const ccParam =
      useCountry && cleanCc && cleanCc !== 'EU'
        ? `&filter[entity.legalAddress.country]=${encodeURIComponent(cleanCc)}`
        : '';
    const url = `https://api.gleif.org/api/v1/lei-records?filter[entity.legalName]=${encodeURIComponent(qName)}${ccParam}&page[size]=5`;
    const res = await fetch(url, { signal: AbortSignal.timeout(5500) });
    if (!res.ok) return { ok: false, records: [] };
    const json = await res.json().catch(() => null);
    return {
      ok: true,
      records: Array.isArray(json?.data) ? json.data : [],
    };
  };

  try {
    let attempt = await queryGleifOnce(clean, true);
    let records = attempt.records;
    if (records.length === 0 && noSuffix && noSuffix.toLowerCase() !== clean.toLowerCase()) {
      attempt = await queryGleifOnce(noSuffix, true);
      records = attempt.records;
    }
    if (records.length === 0 && cleanCc) {
      attempt = await queryGleifOnce(noSuffix || clean, false);
      records = attempt.records;
    }

    const latencyMs = Date.now() - t0;
    const GLEIF_LEGAL_STOPWORDS = new Set(['SRL', 'SCS', 'SNC', 'PFA', 'GMBH', 'SARL', 'SASU', 'LLC', 'INC', 'LTD', 'PLC', 'SPOL', 'KFT', 'ZRT', 'SRO', 'SPZOO']);
    const tokens = stripDiacritics(noSuffix || clean)
      .toUpperCase()
      .replace(/[^A-Z0-9\s]/g, ' ')
      .split(/\s+/)
      .filter((w) => w.length >= 3 && !GLEIF_LEGAL_STOPWORDS.has(w));
    const rec =
      records.find((r) => {
        const ent = r?.attributes?.entity || {};
        const ln = stripDiacritics(ent?.legalName?.name || '').toUpperCase();
        const entCountry = String(ent?.legalAddress?.country || ent?.headquartersAddress?.country || '').trim().toUpperCase();
        if (cleanCc && entCountry && entCountry !== cleanCc && !(cleanCc === 'GR' && entCountry === 'EL')) {
          return false;
        }
        if (tokens.length === 0) return false;
        if (tokens.length === 1) {
          const singleRe = new RegExp(`\\b${tokens[0].replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`);
          return singleRe.test(ln);
        }
        return tokens.every((tok) => ln.includes(tok));
      }) || null;

    if (!rec) return { ok: attempt.ok, skipped: false, latencyMs, data: null };
    const ent = rec.attributes?.entity || {};
    const hq = ent.headquartersAddress || ent.legalAddress || {};
    const addrLines = Array.isArray(hq.addressLines) ? hq.addressLines.filter(Boolean) : [];
    const fullAddress = [
      ...addrLines,
      [hq.postalCode, hq.city].filter(Boolean).join(' '),
      hq.country,
    ]
      .filter(Boolean)
      .join(', ');
    return {
      ok: true,
      skipped: false,
      latencyMs,
      data: {
        found: true,
        leiCode: String(rec.id || ''),
        legalName: String(ent.legalName?.name || ''),
        status: String(ent.status || ''),
        jurisdiction: String(ent.jurisdiction || ''),
        category: String(ent.category || ''),
        city: String(hq.city || ''),
        country: String(hq.country || ''),
        fullAddress,
        registeredAs: String(ent.registeredAs || ''),
        registrationAuthority: String(ent.registeredAt?.id || ''),
        creationDate: String(ent.creationDate || '').slice(0, 10),
        gleifUrl: `https://search.gleif.org/#/record/${encodeURIComponent(String(rec.id || ''))}`,
      },
    };
  } catch (err) {
    return {
      ok: false,
      skipped: false,
      latencyMs: Date.now() - t0,
      data: null,
      error: err instanceof Error ? err.message : 'Eroare GLEIF LEI',
    };
  }
}

export async function fetchEuFranceRegistry(companyName, countryCode = '', vatNumber = '') {
  const t0 = Date.now();
  const cleanCc = String(countryCode || '').trim().toUpperCase();
  const cleanName = String(companyName || '').trim();
  const cleanNum = String(vatNumber || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
  const frSiren = cleanNum.length === 11 && /^\d{9}$/.test(cleanNum.slice(2)) ? cleanNum.slice(2) : '';
  const query = frSiren || cleanName;
  if (cleanCc !== 'FR' || query.length < 3) {
    return { skipped: true, ok: false, latencyMs: 0, administrators: [], company: null };
  }
  try {
    const res = await fetch(
      `https://recherche-entreprises.api.gouv.fr/search?q=${encodeURIComponent(query)}&per_page=1`,
      { signal: AbortSignal.timeout(5500) }
    );
    const latencyMs = Date.now() - t0;
    if (!res.ok) {
      return { skipped: false, ok: false, latencyMs, administrators: [], company: null, error: `HTTP ${res.status}` };
    }
    const j = await res.json().catch(() => null);
    const hit = Array.isArray(j?.results) ? j.results[0] : null;
    if (!hit) {
      return { skipped: false, ok: true, latencyMs, administrators: [], company: null };
    }
    const dirigeants = Array.isArray(hit.dirigeants) ? hit.dirigeants : [];
    const administrators = dirigeants
      .map((d) => {
        const full = [d?.prenoms, d?.nom].filter(Boolean).join(' ').trim() || String(d?.denomination || '').trim();
        if (!full) return null;
        return {
          name: full,
          role: String(d?.qualite || 'Dirigeant / Administrator'),
          source: 'API Annuaire Entreprises FR (gouv.fr)',
        };
      })
      .filter(Boolean);
    const closed = String(hit.etat_administratif || '').toUpperCase() === 'F';
    return {
      skipped: false,
      ok: true,
      latencyMs,
      administrators,
      company: {
        siren: String(hit.siren || ''),
        siret: String(hit.siege?.siret || ''),
        legalName: String(hit.nom_complet || ''),
        address: String(hit.siege?.adresse || ''),
        city: String(hit.siege?.libelle_commune || ''),
        nafCode: String(hit.activite_principale || ''),
        creationDate: String(hit.date_creation || ''),
        status: closed ? 'Închisă / Radiată (Cessée)' : 'Activă (Active)',
        isInactive: closed,
        legalForm: String(hit.nature_juridique || ''),
      },
    };
  } catch (err) {
    return {
      skipped: false,
      ok: false,
      latencyMs: Date.now() - t0,
      administrators: [],
      company: null,
      error: err instanceof Error ? err.message : 'Eroare Annuaire Entreprises FR',
    };
  }
}

function cleanKboText(raw = '') {
  return decodeXmlEntities(
    String(raw || '')
      .replace(/<[^>]+>/g, ' ')
      .replace(/&nbsp;/gi, ' ')
      .replace(/\s+/g, ' ')
      .trim()
  );
}

export async function fetchEuBelgiumKbo(vatNumber, companyName = '') {
  const t0 = Date.now();
  const digits = String(vatNumber || '').replace(/\D/g, '');
  let kbo10 = digits.length === 9 ? `0${digits}` : digits.length === 10 ? digits : '';
  const cleanName = String(companyName || '').replace(/["']/g, ' ').replace(/\s+/g, ' ').trim();

  try {
    if (!/^\d{10}$/.test(kbo10) && cleanName.length >= 3) {
      const strippedName = cleanName
        .replace(/\b(BVBA|SPRL|BV|NV|SA|SRL|VZW|ASBL|CVBA|SCRL|CV|SCS|SNC|GMBH|LIMITED|LTD)\b\.?/gi, '')
        .replace(/\s+/g, ' ')
        .trim();
      const queries = [...new Set([cleanName, strippedName].filter((q) => q.length >= 3))];
      for (const q of queries) {
        const searchUrl = `https://kbopub.economie.fgov.be/kbopub/zoeknaamfonetischform.html?lang=en&searchWord=${encodeURIComponent(q)}&_oudeBenaming=on&ondNP=true&_ondNP=on&ondRP=true&_ondRP=on&rechtsvormFonetic=ALL&vest=true&_vest=on&filterEnkelActieve=true&_filterEnkelActieve=on&actionNeno=Zoek`;
        const sRes = await fetch(searchUrl, {
          headers: { 'User-Agent': 'Mozilla/5.0 (BlueTransTMS/1.0)', 'Accept-Language': 'en' },
          signal: AbortSignal.timeout(7000),
        });
        if (!sRes.ok) continue;
        const sHtml = await sRes.text();
        const hit = /toonondernemingps\.html\?ondernemingsnummer=(\d+)/i.exec(sHtml);
        if (hit?.[1]) {
          const d = hit[1].replace(/\D/g, '');
          if (d.length === 9 || d.length === 10) {
            kbo10 = d.length === 9 ? `0${d}` : d;
            break;
          }
        }
      }
    }

    if (!/^\d{10}$/.test(kbo10)) {
      return { skipped: true, ok: false, latencyMs: Date.now() - t0, company: null, administrators: [] };
    }

    const url = `https://kbopub.economie.fgov.be/kbopub/toonondernemingps.html?ondernemingsnummer=${kbo10}&lang=en`;
    const res = await fetch(url, {
      headers: { 'User-Agent': 'Mozilla/5.0 (BlueTransTMS/1.0)', 'Accept-Language': 'en' },
      signal: AbortSignal.timeout(8000),
    });
    const latencyMs = Date.now() - t0;
    if (!res.ok) {
      return { skipped: false, ok: false, latencyMs, company: null, administrators: [], error: `KBO HTTP ${res.status}` };
    }
    const html = await res.text();
    const trMatches = [...html.matchAll(/<tr[^>]*>([\s\S]*?)<\/tr>/gi)];
    const rows = trMatches.map((m) => {
      const cells = [...m[1].matchAll(/<t[dh][^>]*>([\s\S]*?)<\/t[dh]>/gi)].map((c) => cleanKboText(c[1]));
      return { cells, full: cleanKboText(m[1]) };
    });
    const map = {};
    const administrators = [];
    const naceActivities = [];
    let vatSubject = false;
    let nssoEmployer = '';
    let section = '';
    for (const row of rows) {
      const full = row.full;
      if (!full) continue;
      if (/Subject to VAT/i.test(full)) {
        vatSubject = true;
      }
      if (/Employer\s+National\s+Social\s+Security\s+Office/i.test(full)) {
        nssoEmployer = full.replace(/\s+/g, ' ').trim();
      }
      if (/^(Functions|Functies|Fonctions)$/i.test(full)) {
        section = 'FUNCTIONS';
        continue;
      }
      if (/^(Entrepreneurial skill|Characteristics|Authorisations|Links between entities|Financial information|External links)/i.test(full)) {
        section = full.toUpperCase();
        continue;
      }
      if (/Version of the Nacebel codes for the VAT activities/i.test(full)) {
        section = 'NACE_VAT';
        continue;
      }
      if (/Version of the Nacebel codes for the NSSO/i.test(full)) {
        section = 'NACE_NSSO';
        continue;
      }
      if (section === 'FUNCTIONS' && row.cells.length >= 2) {
        if (/No data included/i.test(full)) continue;
        const role = row.cells[0] || 'Director';
        const rawPerson = (row.cells[1] || '').replace(/\s*,\s*/g, ' ').replace(/\s+/g, ' ').trim();
        const sinceRaw = (row.cells.slice(2).join(' ').match(/Since\s+(.+)$/i)?.[1] || '').trim();
        if (rawPerson) {
          administrators.push({
            name: rawPerson,
            role,
            since: sinceRaw || undefined,
            source: 'KBO / CBE Belgia Oficial',
          });
        }
        continue;
      }
      if (section === 'NACE_VAT' || section === 'NACE_NSSO') {
        const nm = /(?:VAT|NSSO)\s*(?:2025|2008|2003)?\s+(\d{2}\.\d{3})\s*-\s*(.+?)(?:\s+Since\s+|$)/i.exec(full);
        if (nm) {
          naceActivities.push({
            code: nm[1].trim(),
            desc: nm[2].trim(),
          });
        }
        continue;
      }
      if (row.cells.length >= 2 && row.cells[0]) {
        const key = row.cells[0].replace(/:$/, '').trim();
        const val = row.cells.slice(1).join(' ').trim();
        if (key && key.length <= 60 && !['Data', 'Type'].includes(key) && !map[key]) {
          map[key] = val;
        }
      }
    }

    const noDataRe = /No data included in CBE/i;
    const rawName = (map['Name'] || '')
      .replace(/\s+Name in (?:Dutch|French|German|English).*$/i, '')
      .trim();
    const cleanField = (val = '') => (!val || noDataRe.test(val) ? '' : val.trim());
    const rawSeat = cleanField(map["Registered seat's address"])
      .replace(/\s+Since\s+[A-Za-z]+\s+\d{1,2},\s+\d{4}.*$/i, '')
      .trim();
    const enterpriseNumber = cleanField(map['Enterprise number']) || `${kbo10.slice(0, 4)}.${kbo10.slice(4, 7)}.${kbo10.slice(7)}`;
    const status = cleanField(map['Status']);
    const legalSituation = cleanField(map['Legal situation']);
    const startDate = cleanField(map['Start date']);
    const legalForm = cleanField(map['Legal form']).replace(/\s+Since\s+.*$/i, '').trim();
    const phone = cleanField(map['Phone number']);
    const email = cleanField(map['Email address']);
    const website = cleanField(map['Web Address']);
    const establishmentUnits = cleanField(map['Number of establishment units (EU)']).match(/\d+/)?.[0] || '';
    const annualAssembly = cleanField(map['Annual assembly']);
    const financialYearEnd = cleanField(map['End date financial year']);
    const found = Boolean(rawName || status || rawSeat);
    const isInactive =
      /stop|ceased|dissolv|bankrupt|liquidat/i.test(`${status} ${legalSituation}`);
    const firstNace = naceActivities[0] || null;
    const cityMatch = /\b(\d{4})\s+([^,\n]+)$/.exec(rawSeat);

    return {
      skipped: false,
      ok: true,
      latencyMs,
      administrators,
      company: found
        ? {
            countryCode: 'BE',
            sourceLabel: 'KBO / CBE Belgia Oficial',
            regNumber: enterpriseNumber,
            legalName: rawName,
            address: rawSeat,
            city: cityMatch ? cityMatch[2].trim() : '',
            postalCode: cityMatch ? cityMatch[1] : '',
            status: status || 'Active',
            legalSituation,
            legalForm,
            foundedDate: startDate,
            caenCode: firstNace ? firstNace.code : '',
            caenDesc: firstNace ? firstNace.desc : '',
            naceActivities: naceActivities.slice(0, 6),
            phone,
            email,
            website,
            vatActive: vatSubject || null,
            establishmentUnits,
            nssoEmployer,
            annualAssembly,
            financialYearEnd,
            isInactive,
            officialUrl: url,
          }
        : null,
    };
  } catch (err) {
    return {
      skipped: false,
      ok: false,
      latencyMs: Date.now() - t0,
      company: null,
      administrators: [],
      error: err instanceof Error ? err.message : 'Eroare KBO Belgia',
    };
  }
}

export async function fetchEuPolandRegistry(vatNumber) {
  const t0 = Date.now();
  const nip = String(vatNumber || '').replace(/\D/g, '');
  if (!/^\d{10}$/.test(nip)) {
    return { skipped: true, ok: false, latencyMs: 0, company: null, administrators: [] };
  }
  const today = new Date().toISOString().slice(0, 10);
  const url = `https://wl-api.mf.gov.pl/api/search/nip/${nip}?date=${today}`;
  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(6500) });
    if (!res.ok) {
      return { skipped: false, ok: false, latencyMs: Date.now() - t0, company: null, administrators: [], error: `PL MF HTTP ${res.status}` };
    }
    const j = await res.json().catch(() => null);
    const sub = j?.result?.subject || null;
    if (!sub) {
      return { skipped: false, ok: true, latencyMs: Date.now() - t0, company: null, administrators: [] };
    }
    const admins = [];
    for (const group of [sub.representatives, sub.authorizedClerks, sub.partners]) {
      if (!Array.isArray(group)) continue;
      for (const p of group) {
        const nm = [p?.firstName, p?.lastName].filter(Boolean).join(' ').trim() || String(p?.companyName || '').trim();
        if (nm && !/\*{2,}/.test(nm)) {
          admins.push({ name: nm, role: 'Reprezentant Legal (PL MF)', source: 'Biała Lista MF Polonia' });
        }
      }
    }

    let krsEmail = '';
    let krsWebsite = '';
    let krsLegalForm = '';
    let krsAddr = '';
    let krsCaenCode = '';
    let krsCaenDesc = '';
    if (sub.krs) {
      const krs10 = String(sub.krs).replace(/\D/g, '').padStart(10, '0');
      if (/^\d{10}$/.test(krs10)) {
        for (const rej of ['P', 'S']) {
          try {
            const kRes = await fetch(
              `https://api-krs.ms.gov.pl/api/krs/OdpisAktualny/${krs10}?rejestr=${rej}&format=json`,
              { signal: AbortSignal.timeout(4500) }
            );
            if (!kRes.ok) continue;
            const kJson = await kRes.json().catch(() => null);
            const dane = kJson?.odpis?.dane;
            if (!dane) continue;
            const d1 = dane.dzial1 || {};
            krsLegalForm = String(d1.danePodmiotu?.formaPrawna || '').trim();
            const sa = d1.siedzibaIAdres || {};
            krsEmail = String(sa.adresPocztyElektronicznej || '').trim();
            krsWebsite = String(sa.adresStronyInternetowej || '').trim();
            const ad = sa.adres || {};
            krsAddr = [
              [ad.ulica, ad.nrDomu, ad.nrLokalu ? `/${ad.nrLokalu}` : ''].filter(Boolean).join(' '),
              [ad.kodPocztowy, ad.miejscowosc].filter(Boolean).join(' '),
              ad.kraj,
            ]
              .filter(Boolean)
              .join(', ');
            const pkdMain = Array.isArray(dane.dzial3?.przedmiotDzialalnosci?.przedmiotPrzewazajacejDzialalnosci)
              ? dane.dzial3.przedmiotDzialalnosci.przedmiotPrzewazajacejDzialalnosci[0]
              : null;
            if (pkdMain) {
              krsCaenCode = [pkdMain.kodDzial, pkdMain.kodKlasa, pkdMain.kodPodklasa].filter(Boolean).join('.');
              krsCaenDesc = String(pkdMain.opis || '').trim();
            }
            const repOrgan = String(dane.dzial2?.reprezentacja?.nazwaOrganu || 'Zarząd').trim();
            const sklad = Array.isArray(dane.dzial2?.reprezentacja?.sklad) ? dane.dzial2.reprezentacja.sklad : [];
            for (const m of sklad) {
              const nm = [
                m?.imiona?.imie,
                m?.imiona?.imieDrugie,
                m?.nazwisko?.nazwisko?.nazwiskoICzlon,
                m?.nazwisko?.nazwisko?.nazwiskoIICzlon,
              ]
                .filter(Boolean)
                .join(' ')
                .trim();
              if (nm && !/\*{2,}/.test(nm) && !admins.some((a) => a.name.toUpperCase() === nm.toUpperCase())) {
                admins.push({
                  name: nm,
                  role: String(m?.funkcjaWOrganie || repOrgan).trim(),
                  source: 'KRS Polonia Oficial',
                });
              }
            }
            break;
          } catch {
            // fail-safe: Biała Lista MF data remains preserved
          }
        }
      }
    }

    const statusVat = String(sub.statusVat || '').trim();
    const isInactive = /wykre|nieczynn/i.test(statusVat);
    const addr = String(sub.residenceAddress || sub.workingAddress || krsAddr || '').trim();
    return {
      skipped: false,
      ok: true,
      latencyMs: Date.now() - t0,
      administrators: admins,
      company: {
        countryCode: 'PL',
        sourceLabel: sub.krs ? 'Biała Lista MF + KRS Polonia Oficial' : 'Biała Lista MF Polonia Oficial',
        regNumber: sub.krs ? `KRS ${sub.krs}${sub.regon ? ` · REGON ${sub.regon}` : ''}` : (sub.regon ? `REGON ${sub.regon}` : `NIP ${sub.nip}`),
        legalName: String(sub.name || '').trim(),
        address: addr,
        status: statusVat ? `TVA ${statusVat}` : 'Activ',
        legalForm: krsLegalForm || (sub.krs ? 'KRS Entity' : 'Sole / Entity'),
        caenCode: krsCaenCode || undefined,
        caenDesc: krsCaenDesc || undefined,
        email: krsEmail || undefined,
        website: krsWebsite || undefined,
        vatActive: /czynn/i.test(statusVat),
        bankAccounts: Array.isArray(sub.accountNumbers) ? sub.accountNumbers.slice(0, 5) : [],
        isInactive,
        officialUrl: sub.krs
          ? `https://wyszukiwarka-krs.ms.gov.pl/dane-podstawowe/${String(sub.krs).padStart(10, '0')}`
          : `https://www.podatki.gov.pl/wykaz-podatnikow-vat-wyszukiwarka?nip=${nip}`,
      },
    };
  } catch (err) {
    return {
      skipped: false,
      ok: false,
      latencyMs: Date.now() - t0,
      company: null,
      administrators: [],
      error: err instanceof Error ? err.message : 'Eroare MF Polonia',
    };
  }
}

export async function fetchEuCzechiaRegistry(vatNumber, companyName = '') {
  const t0 = Date.now();
  const digits = String(vatNumber || '').replace(/\D/g, '');
  let ico = digits.length === 8 ? digits : '';
  const cleanName = String(companyName || '').trim();
  try {
    if (!/^\d{8}$/.test(ico) && cleanName.length >= 3) {
      const sRes = await fetch('https://ares.gov.cz/ekonomicke-subjekty-v-be/rest/ekonomicke-subjekty/vyhledat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ obchodniJmeno: cleanName, pocet: 1 }),
        signal: AbortSignal.timeout(6000),
      });
      if (sRes.ok) {
        const sj = await sRes.json().catch(() => null);
        const cand = String(sj?.ekonomickeSubjekty?.[0]?.ico || '').replace(/\D/g, '');
        if (/^\d{8}$/.test(cand)) ico = cand;
      }
    }
    if (!/^\d{8}$/.test(ico)) {
      return { skipped: true, ok: false, latencyMs: Date.now() - t0, company: null, administrators: [] };
    }
    const url = `https://ares.gov.cz/ekonomicke-subjekty-v-be/rest/ekonomicke-subjekty/${ico}`;
    const vrUrl = `https://ares.gov.cz/ekonomicke-subjekty-v-be/rest/ekonomicke-subjekty-vr/${ico}`;
    const [res, vrRes] = await Promise.all([
      fetch(url, { signal: AbortSignal.timeout(6500) }),
      fetch(vrUrl, { signal: AbortSignal.timeout(6500) }).catch(() => null),
    ]);
    const latencyMs = Date.now() - t0;
    if (!res.ok) {
      return { skipped: false, ok: false, latencyMs, company: null, administrators: [], error: `ARES HTTP ${res.status}` };
    }
    const j = await res.json().catch(() => null);
    if (!j || !j.ico) {
      return { skipped: false, ok: true, latencyMs, company: null, administrators: [] };
    }

    const administrators = [];
    if (vrRes && vrRes.ok) {
      const vr = await vrRes.json().catch(() => null);
      for (const z of vr?.zaznamy || []) {
        for (const org of z?.statutarniOrgany || []) {
          const defaultOrg = String(org?.nazevOrganu || 'Statutární orgán').trim();
          for (const c of org?.clenoveOrganu || []) {
            if (c?.datumVymazu || c?.clenstvi?.clenstvi?.zanikClenstvi) continue;
            const fo = c?.fyzickaOsoba;
            const po = c?.pravnickaOsoba;
            const nm = fo
              ? [fo.titulPred, fo.jmeno, fo.prijmeni, fo.titulZa].filter(Boolean).join(' ').trim()
              : String(po?.obchodniJmeno || '').trim();
            if (!nm) continue;
            const role = String(c?.clenstvi?.funkce?.nazev || defaultOrg).trim();
            const since = String(c?.clenstvi?.clenstvi?.vznikClenstvi || c?.datumZapisu || '').slice(0, 10) || undefined;
            if (!administrators.some((a) => a.name.toUpperCase() === nm.toUpperCase())) {
              administrators.push({ name: nm, role, since, source: 'ARES VR Cehia Oficial' });
            }
          }
        }
      }
    }

    const addr =
      j.sidlo?.textovaAdresa ||
      [j.sidlo?.nazevUlice, j.sidlo?.cisloDomovni, j.sidlo?.psc, j.sidlo?.nazevObce].filter(Boolean).join(', ');
    const nace = Array.isArray(j.czNace) && j.czNace[0] ? String(j.czNace[0]) : '';
    const isInactive = Boolean(j.datumZaniku);
    return {
      skipped: false,
      ok: true,
      latencyMs,
      administrators: administrators.slice(0, 12),
      company: {
        countryCode: 'CZ',
        sourceLabel: 'ARES Ministerul Finanțelor Cehia Oficial',
        regNumber: `IČO ${j.ico}${j.dic ? ` · DIČ ${j.dic}` : ''}`,
        legalName: String(j.obchodniJmeno || '').trim(),
        address: addr,
        city: String(j.sidlo?.nazevObce || '').trim(),
        postalCode: String(j.sidlo?.psc || '').trim(),
        status: isInactive ? `Radiată (${j.datumZaniku})` : 'Activă (ARES CZ)',
        foundedDate: String(j.datumVzniku || '').slice(0, 10),
        caenCode: nace,
        isInactive,
        officialUrl: `https://ares.gov.cz/ekonomicke-subjekty?ico=${ico}`,
      },
    };
  } catch (err) {
    return {
      skipped: false,
      ok: false,
      latencyMs: Date.now() - t0,
      company: null,
      administrators: [],
      error: err instanceof Error ? err.message : 'Eroare ARES Cehia',
    };
  }
}

export async function fetchEuSlovakiaRegistry(vatNumber, companyName = '') {
  const t0 = Date.now();
  const digits = String(vatNumber || '').replace(/\D/g, '');
  const ico = digits.length === 8 ? digits : '';
  const cleanName = String(companyName || '').replace(/["']/g, ' ').replace(/\s+/g, ' ').trim();
  if (!ico && cleanName.length < 3) {
    return { skipped: true, ok: false, latencyMs: 0, company: null, administrators: [] };
  }
  try {
    let hit = null;
    if (ico) {
      const sRes = await fetch(`https://api.statistics.sk/rpo/v1/search?identifier=${encodeURIComponent(ico)}`, {
        signal: AbortSignal.timeout(6500),
      });
      if (sRes.ok) {
        const sj = await sRes.json().catch(() => null);
        hit = sj?.results?.[0] || null;
      }
    }
    if (!hit && cleanName.length >= 3) {
      const stripped = cleanName.replace(/\b(s\.?\s*r\.?\s*o\.?|a\.?\s*s\.?|k\.?\s*s\.?|v\.?\s*o\.?\s*s\.?|spol\.)/gi, '').replace(/[,.]+$/g, '').trim();
      for (const q of [...new Set([cleanName, stripped].filter((s) => s.length >= 3))]) {
        const sRes = await fetch(`https://api.statistics.sk/rpo/v1/search?fullName=${encodeURIComponent(q)}`, {
          signal: AbortSignal.timeout(6500),
        });
        if (!sRes.ok) continue;
        const sj = await sRes.json().catch(() => null);
        const list = Array.isArray(sj?.results) ? sj.results : [];
        const upperQ = q.toUpperCase();
        hit =
          list.find((r) => !r.termination && r.fullNames?.some((fn) => String(fn?.value || '').toUpperCase().includes(upperQ))) ||
          list.find((r) => !r.termination) ||
          list[0] ||
          null;
        if (hit) break;
      }
    }
    if (!hit?.id) {
      return { skipped: false, ok: true, latencyMs: Date.now() - t0, company: null, administrators: [] };
    }

    let eRes = await fetch(`https://api.statistics.sk/rpo/v1/entity/${encodeURIComponent(hit.id)}`, {
      signal: AbortSignal.timeout(6500),
    });
    if (eRes.status === 429) {
      await new Promise((r) => setTimeout(r, 950));
      eRes = await fetch(`https://api.statistics.sk/rpo/v1/entity/${encodeURIComponent(hit.id)}`, {
        signal: AbortSignal.timeout(6500),
      });
    }
    const latencyMs = Date.now() - t0;
    const ent = eRes.ok ? await eRes.json().catch(() => null) : hit;
    if (!ent) {
      return { skipped: false, ok: false, latencyMs, company: null, administrators: [], error: `SK RPO HTTP ${eRes.status}` };
    }

    const activeName =
      ent.fullNames?.find((n) => !n.validTo)?.value ||
      ent.fullNames?.[0]?.value ||
      hit.fullNames?.[0]?.value ||
      '';
    const addrObj = ent.addresses?.find((a) => !a.validTo) || ent.addresses?.[0] || null;
    const addr = addrObj
      ? [
          [
            addrObj.street,
            [addrObj.regNumber, addrObj.buildingNumber].filter(Boolean).join('/'),
          ]
            .filter(Boolean)
            .join(' '),
          [addrObj.postalCodes?.[0], addrObj.municipality?.value].filter(Boolean).join(' '),
          addrObj.country?.value,
        ]
          .filter(Boolean)
          .join(', ')
      : '';
    const activeIco = ent.identifiers?.find((i) => !i.validTo)?.value || ent.identifiers?.[0]?.value || ico;
    const legalForm = ent.legalForms?.find((l) => !l.validTo)?.value?.value || '';
    const mainAct = ent.activities?.find((a) => !a.validTo) || ent.activities?.[0] || null;

    const administrators = [];
    for (const b of ent.statutoryBodies || []) {
      if (b?.validTo) continue;
      const pn = b?.personName || {};
      const nm =
        String(pn.formatedName || '').trim() ||
        [...(pn.givenNames || []), ...(pn.familyNames || [])].filter(Boolean).join(' ').trim() ||
        String(b?.fullName || '').trim();
      if (!nm) continue;
      const role = String(b?.statutoryBodyMember?.value || b?.statutoryBodyType?.value || 'Štatutárny orgán').trim();
      const since = b?.validFrom ? String(b.validFrom).slice(0, 10) : undefined;
      if (!administrators.some((a) => a.name.toUpperCase() === nm.toUpperCase())) {
        administrators.push({ name: nm, role, since, source: 'RPO Slovacia Oficial' });
      }
    }

    const isInactive = Boolean(ent.termination);
    return {
      skipped: false,
      ok: true,
      latencyMs,
      administrators: administrators.slice(0, 12),
      company: activeName
        ? {
            countryCode: 'SK',
            sourceLabel: 'RPO Štatistický úrad Slovacia Oficial',
            regNumber: activeIco ? `IČO ${activeIco}` : `RPO ${ent.id}`,
            legalName: activeName,
            address: addr,
            city: addrObj?.municipality?.value || '',
            postalCode: addrObj?.postalCodes?.[0] || '',
            status: isInactive ? `Radiată (${ent.termination})` : 'Activă (RPO SK)',
            legalForm,
            foundedDate: String(ent.establishment || '').slice(0, 10),
            caenDesc: String(mainAct?.economicActivityDescription || '').trim(),
            isInactive,
            officialUrl: `https://rpo.statistics.sk/rpo/view/entity/${encodeURIComponent(ent.id)}`,
          }
        : null,
    };
  } catch (err) {
    return {
      skipped: false,
      ok: false,
      latencyMs: Date.now() - t0,
      company: null,
      administrators: [],
      error: err instanceof Error ? err.message : 'Eroare RPO Slovacia',
    };
  }
}

export async function fetchEuFinlandRegistry(vatNumber, companyName = '') {
  const t0 = Date.now();
  const digits = String(vatNumber || '').replace(/\D/g, '');
  const cleanName = String(companyName || '').trim();
  let url = '';
  if (/^\d{8}$/.test(digits)) {
    const businessId = `${digits.slice(0, 7)}-${digits.slice(7)}`;
    url = `https://avoindata.prh.fi/opendata-ytj-api/v3/companies?businessId=${encodeURIComponent(businessId)}`;
  } else if (cleanName.length >= 3) {
    url = `https://avoindata.prh.fi/opendata-ytj-api/v3/companies?name=${encodeURIComponent(cleanName)}`;
  } else {
    return { skipped: true, ok: false, latencyMs: 0, company: null, administrators: [] };
  }
  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(6500) });
    const latencyMs = Date.now() - t0;
    if (!res.ok) {
      return { skipped: false, ok: false, latencyMs, company: null, administrators: [], error: `YTJ HTTP ${res.status}` };
    }
    const j = await res.json().catch(() => null);
    const co = Array.isArray(j?.companies) ? j.companies[0] : null;
    if (!co) return { skipped: false, ok: true, latencyMs, company: null, administrators: [] };
    const activeName = co.names?.find((n) => !n.endDate)?.name || co.names?.[0]?.name || '';
    const bId = String(co.businessId?.value || (digits.length === 8 ? `${digits.slice(0, 7)}-${digits.slice(7)}` : '')).trim();
    const addrObj = co.addresses?.[0] || null;
    const addr = addrObj
      ? [addrObj.street, addrObj.postCode, addrObj.postOffices?.[0]?.city].filter(Boolean).join(', ')
      : '';
    return {
      skipped: false,
      ok: true,
      latencyMs,
      administrators: [],
      company: {
        countryCode: 'FI',
        sourceLabel: 'PRH YTJ Finlanda Oficial',
        regNumber: bId || cleanName,
        legalName: activeName,
        address: addr,
        city: addrObj?.postOffices?.[0]?.city || '',
        postalCode: addrObj?.postCode || '',
        status: co.endDate ? `Închisă (${co.endDate})` : 'Activă (PRH FI)',
        foundedDate: String(co.businessId?.registrationDate || '').slice(0, 10),
        caenCode: String(co.mainBusinessLine?.type || ''),
        isInactive: Boolean(co.endDate),
        officialUrl: bId ? `https://tietopalvelu.ytj.fi/yritys/${encodeURIComponent(bId)}` : 'https://tietopalvelu.ytj.fi/',
      },
    };
  } catch (err) {
    return {
      skipped: false,
      ok: false,
      latencyMs: Date.now() - t0,
      company: null,
      administrators: [],
      error: err instanceof Error ? err.message : 'Eroare YTJ Finlanda',
    };
  }
}

export async function fetchEuNorwayRegistry(vatNumber, companyName = '') {
  const t0 = Date.now();
  const digits = String(vatNumber || '').replace(/\D/g, '');
  let orgnr = /^\d{9}$/.test(digits) ? digits : '';
  const cleanName = String(companyName || '').trim();
  try {
    if (!orgnr && cleanName.length >= 3) {
      const sRes = await fetch(`https://data.brreg.no/enhetsregisteret/api/enheter?navn=${encodeURIComponent(cleanName)}&size=1`, {
        signal: AbortSignal.timeout(6000),
      });
      if (sRes.ok) {
        const sj = await sRes.json().catch(() => null);
        const cand = String(sj?._embedded?.enheter?.[0]?.organisasjonsnummer || '').replace(/\D/g, '');
        if (/^\d{9}$/.test(cand)) orgnr = cand;
      }
    }
    if (!/^\d{9}$/.test(orgnr)) {
      return { skipped: true, ok: false, latencyMs: Date.now() - t0, company: null, administrators: [] };
    }

    const url = `https://data.brreg.no/enhetsregisteret/api/enheter/${orgnr}`;
    const rolesUrl = `${url}/roller`;
    const [res, rRes] = await Promise.all([
      fetch(url, { signal: AbortSignal.timeout(6500) }),
      fetch(rolesUrl, { signal: AbortSignal.timeout(6500) }).catch(() => null),
    ]);
    const latencyMs = Date.now() - t0;
    if (!res.ok) {
      return { skipped: false, ok: false, latencyMs, company: null, administrators: [], error: `Brreg HTTP ${res.status}` };
    }
    const j = await res.json().catch(() => null);
    if (!j || !j.organisasjonsnummer) {
      return { skipped: false, ok: true, latencyMs, company: null, administrators: [] };
    }

    const administrators = [];
    if (rRes && rRes.ok) {
      const rj = await rRes.json().catch(() => null);
      for (const rg of rj?.rollegrupper || []) {
        for (const r of rg?.roller || []) {
          if (r?.avregistrert) continue;
          const role = String(r?.type?.beskrivelse || rg?.type?.beskrivelse || 'Director').trim();
          if (/revisor|regnskapsf/i.test(role)) continue;
          const nv = r?.person?.navn;
          const nm = nv
            ? [nv.fornavn, nv.mellomnavn, nv.etternavn].filter(Boolean).join(' ').trim()
            : Array.isArray(r?.enhet?.navn)
              ? r.enhet.navn.join(' ').trim()
              : '';
          if (nm && !administrators.some((a) => a.name.toUpperCase() === nm.toUpperCase())) {
            administrators.push({ name: nm, role, source: 'Brønnøysundregistrene NO Oficial' });
          }
        }
      }
    }

    const fa = j.forretningsadresse || j.postadresse || {};
    const addr = [
      ...(Array.isArray(fa.adresse) ? fa.adresse : []),
      [fa.postnummer, fa.poststed].filter(Boolean).join(' '),
    ]
      .filter(Boolean)
      .join(', ');
    const isInactive = Boolean(j.konkurs || j.underAvvikling || j.underTvangsavviklingEllerTvangsopplosning);
    return {
      skipped: false,
      ok: true,
      latencyMs,
      administrators: administrators.slice(0, 12),
      company: {
        countryCode: 'NO',
        sourceLabel: 'Brønnøysundregistrene Norvegia Oficial',
        regNumber: `Org.nr ${j.organisasjonsnummer}`,
        legalName: String(j.navn || '').trim(),
        address: addr,
        city: String(fa.poststed || '').trim(),
        postalCode: String(fa.postnummer || '').trim(),
        status: j.konkurs ? 'Faliment (Konkurs)' : isInactive ? 'În lichidare' : 'Activă (Brreg NO)',
        legalForm: String(j.organisasjonsform?.beskrivelse || '').trim(),
        foundedDate: String(j.stiftelsesdato || j.registreringsdatoEnhetsregisteret || '').slice(0, 10),
        caenCode: String(j.naeringskode1?.kode || ''),
        caenDesc: String(j.naeringskode1?.beskrivelse || ''),
        isInactive,
        phone: String(j.telefon || j.mobil || '').trim() || undefined,
        email: String(j.epostadresse || '').trim() || undefined,
        website: String(j.hjemmeside || '').trim() || undefined,
        officialUrl: `https://virksomhet.brreg.no/en/oppslag/enheter/${orgnr}`,
      },
    };
  } catch (err) {
    return {
      skipped: false,
      ok: false,
      latencyMs: Date.now() - t0,
      company: null,
      administrators: [],
      error: err instanceof Error ? err.message : 'Eroare Brreg Norvegia',
    };
  }
}

export async function fetchEuUkRegistry(vatNumber, companyName = '') {
  const t0 = Date.now();
  const cleanNum = String(vatNumber || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
  let companyNumber = /^(?:SC|NI|OC|SO|NC|R0)\d{6}$/.test(cleanNum) || /^\d{8}$/.test(cleanNum)
    ? cleanNum
    : '';
  const cleanName = String(companyName || '').replace(/["']/g, ' ').replace(/\s+/g, ' ').trim();
  if (!companyNumber && cleanName.length < 3) {
    return { skipped: true, ok: false, latencyMs: 0, company: null, administrators: [] };
  }
  const chHeaders = { 'User-Agent': 'Mozilla/5.0 (BlueTransTMS/1.0)', 'Accept-Language': 'en' };
  try {
    if (!companyNumber) {
      const sRes = await fetch(
        `https://find-and-update.company-information.service.gov.uk/search/companies?q=${encodeURIComponent(cleanName)}`,
        { headers: chHeaders, signal: AbortSignal.timeout(7000) }
      );
      if (sRes.ok) {
        const sHtml = await sRes.text();
        const m = /href="\/company\/([A-Z0-9]{6,10})"/i.exec(sHtml);
        if (m?.[1]) companyNumber = m[1].toUpperCase();
      }
    }
    if (!companyNumber) {
      return { skipped: false, ok: true, latencyMs: Date.now() - t0, company: null, administrators: [] };
    }

    const baseUrl = `https://find-and-update.company-information.service.gov.uk/company/${encodeURIComponent(companyNumber)}`;
    const [coRes, offRes] = await Promise.all([
      fetch(baseUrl, { headers: chHeaders, signal: AbortSignal.timeout(7000) }),
      fetch(`${baseUrl}/officers`, { headers: chHeaders, signal: AbortSignal.timeout(7000) }).catch(() => null),
    ]);
    const latencyMs = Date.now() - t0;
    if (!coRes.ok) {
      return { skipped: false, ok: false, latencyMs, company: null, administrators: [], error: `Companies House HTTP ${coRes.status}` };
    }
    const coHtml = await coRes.text();
    const h1Name = cleanKboText(coHtml.match(/<h1[^>]*>([\s\S]*?)<\/h1>/i)?.[1] || '');
    const overviewTitle = cleanKboText(coHtml.match(/<title[^>]*>([\s\S]*?)\s+overview\s*-[\s\S]*?<\/title>/i)?.[1] || '');
    const legalName = (h1Name && !/^GOV\.UK$/i.test(h1Name) ? h1Name : overviewTitle)
      .replace(/^GOV\.UK\s*\|\s*/i, '')
      .trim();
    const address = cleanKboText(coHtml.match(/id="roa-address"[^>]*>([\s\S]*?)<\/dd>/i)?.[1] || '');
    const status = cleanKboText(coHtml.match(/id="company-status"[^>]*>([\s\S]*?)<\/dd>/i)?.[1] || '');
    const legalForm = cleanKboText(coHtml.match(/id="company-type"[^>]*>([\s\S]*?)<\/dd>/i)?.[1] || '');
    const foundedDate = cleanKboText(coHtml.match(/id="company-creation-date"[^>]*>([\s\S]*?)<\/dd>/i)?.[1] || '');
    const sicRaw = cleanKboText(coHtml.match(/id="sic0"[^>]*>([\s\S]*?)<\/span>/i)?.[1] || '');
    const sicMatch = /^(\d{4,5})\s*-\s*(.+)$/.exec(sicRaw);

    const administrators = [];
    if (offRes && offRes.ok) {
      const offHtml = await offRes.text();
      const blocks = offHtml.split(/<div class="appointment-\d+">/).slice(1, 20);
      for (const b of blocks) {
        const statusTag = cleanKboText(b.match(/id="officer-status-tag-\d+"[^>]*>([\s\S]*?)<\/span>/i)?.[1] || '');
        if (statusTag && !/^Active$/i.test(statusTag)) continue;
        const rawPerson = cleanKboText(b.match(/id="officer-name-\d+"[^>]*>([\s\S]*?)<\/span>/i)?.[1] || '');
        const commaParts = /^([^,]+),\s*(.+)$/.exec(rawPerson);
        const nm = commaParts ? `${commaParts[2].trim()} ${commaParts[1].trim()}` : rawPerson;
        if (!nm) continue;
        const role = cleanKboText(b.match(/id="officer-role-\d+"[^>]*>([\s\S]*?)<\/dd>/i)?.[1] || '') || 'Director';
        const appointed = cleanKboText(b.match(/id="officer-appointed-on-\d+"[^>]*>([\s\S]*?)<\/dd>/i)?.[1] || '') || undefined;
        if (!administrators.some((a) => a.name.toUpperCase() === nm.toUpperCase())) {
          administrators.push({ name: nm, role, since: appointed, source: 'Companies House UK Oficial' });
        }
        if (administrators.length >= 10) break;
      }
    }

    const isInactive = /dissolv|liquidat|insolv|struck/i.test(status);
    return {
      skipped: false,
      ok: true,
      latencyMs,
      administrators,
      company: legalName || address
        ? {
            countryCode: 'GB',
            sourceLabel: 'Companies House UK Oficial',
            regNumber: `Company No. ${companyNumber}`,
            legalName: legalName || cleanName,
            address,
            status: status || 'Active',
            legalForm,
            foundedDate,
            caenCode: sicMatch ? sicMatch[1] : '',
            caenDesc: sicMatch ? sicMatch[2] : sicRaw,
            isInactive,
            officialUrl: baseUrl,
          }
        : null,
    };
  } catch (err) {
    return {
      skipped: false,
      ok: false,
      latencyMs: Date.now() - t0,
      company: null,
      administrators: [],
      error: err instanceof Error ? err.message : 'Eroare Companies House UK',
    };
  }
}

export async function fetchEuEstoniaRegistry(vatNumber, companyName = '') {
  const t0 = Date.now();
  const digits = String(vatNumber || '').replace(/\D/g, '');
  const cleanName = String(companyName || '').replace(/["']/g, ' ').replace(/\s+/g, ' ').trim();
  const regQuery = /^\d{8}$/.test(digits) ? digits : cleanName;
  if (regQuery.length < 3) {
    return { skipped: true, ok: false, latencyMs: 0, company: null, administrators: [] };
  }
  try {
    let hit = null;
    const stripped = regQuery
      .replace(/\b(OÜ|AS|MTÜ|TÜ|UÜ|SA)\b/gi, '')
      .replace(/\s+/g, ' ')
      .trim();
    for (const q of [...new Set([regQuery, stripped].filter((s) => s.length >= 3))]) {
      const aRes = await fetch(`https://ariregister.rik.ee/est/api/autocomplete?q=${encodeURIComponent(q)}`, {
        signal: AbortSignal.timeout(6500),
      });
      if (!aRes.ok) continue;
      const aj = await aRes.json().catch(() => null);
      hit = Array.isArray(aj?.data) ? aj.data[0] : null;
      if (hit?.reg_code) break;
    }
    if (!hit?.reg_code) {
      return { skipped: false, ok: true, latencyMs: Date.now() - t0, company: null, administrators: [] };
    }

    const officialUrl = `https://ariregister.rik.ee/eng/company/${encodeURIComponent(hit.reg_code)}`;
    const administrators = [];
    try {
      const pRes = await fetch(officialUrl, {
        headers: { 'User-Agent': 'Mozilla/5.0 (BlueTransTMS/1.0)', 'Accept-Language': 'en' },
        signal: AbortSignal.timeout(6500),
      });
      if (pRes.ok) {
        const html = await pRes.text();
        const idx = html.indexOf('Right of representation');
        if (idx >= 0) {
          const tableEnd = html.indexOf('</table>', idx);
          const slice = tableEnd > idx ? html.slice(idx, tableEnd) : html.slice(idx, idx + 8000);
          for (const trM of slice.matchAll(/<tr[^>]*>([\s\S]*?)<\/tr>/gi)) {
            const cells = [...trM[1].matchAll(/<t[dh][^>]*>([\s\S]*?)<\/t[dh]>/gi)].map((c) => cleanKboText(c[1]));
            if (cells.length >= 3 && cells[0] && !/^Name$/i.test(cells[0])) {
              const nm = cells[0];
              const role = cells[2] || 'Management board member';
              const since = cells[3] || undefined;
              if (!administrators.some((a) => a.name.toUpperCase() === nm.toUpperCase())) {
                administrators.push({ name: nm, role, since, source: 'e-Äriregister Estonia Oficial' });
              }
            }
          }
        }
      }
    } catch {
      // fail-safe: autocomplete company details still returned
    }

    const addr = [hit.legal_address, hit.zip_code].filter(Boolean).join(', ');
    const statusText = String(hit.status_text || hit.status || 'Activă (Äriregister EE)').trim();
    return {
      skipped: false,
      ok: true,
      latencyMs: Date.now() - t0,
      administrators: administrators.slice(0, 12),
      company: {
        countryCode: 'EE',
        sourceLabel: 'e-Äriregister Estonia Oficial',
        regNumber: `Reg ${hit.reg_code}`,
        legalName: String(hit.name || '').trim(),
        address: addr,
        postalCode: String(hit.zip_code || '').trim(),
        status: statusText,
        legalForm: String(hit.legal_form || '').trim(),
        isInactive: /del|liqu|kust|pankrot/i.test(statusText),
        officialUrl,
      },
    };
  } catch (err) {
    return {
      skipped: false,
      ok: false,
      latencyMs: Date.now() - t0,
      company: null,
      administrators: [],
      error: err instanceof Error ? err.message : 'Eroare e-Äriregister Estonia',
    };
  }
}

export async function fetchEuLatviaRegistry(vatNumber, companyName = '') {
  const t0 = Date.now();
  const digits = String(vatNumber || '').replace(/\D/g, '');
  let regcode = /^\d{11}$/.test(digits) ? digits : '';
  const cleanName = String(companyName || '').replace(/["']/g, ' ').replace(/\s+/g, ' ').trim();
  if (!regcode && cleanName.length < 3) {
    return { skipped: true, ok: false, latencyMs: 0, company: null, administrators: [], shareholders: [] };
  }
  const UZ_RES = '25e80bf3-f107-4ab4-89ef-251b5b9374e9';
  const OFF_RES = 'e665114a-73c2-4375-9470-55874b4cfa6b';
  const MEM_RES = '837b451a-4833-4fd1-bfdd-b45b35a994fd';
  const LV_ROLE_MAP = {
    CHAIR_OF_BOARD: 'Președinte Consiliu (LV UR)',
    BOARD_MEMBER: 'Membru Consiliu / Administrator (LV UR)',
    PROCURIST: 'Procurist (LV UR)',
    LIQUIDATOR: 'Lichidator (LV UR)',
    PARTNER_WITH_RIGHTS: 'Asociat cu drept de reprezentare',
  };
  try {
    const searchUrl = regcode
      ? `https://data.gov.lv/dati/lv/api/3/action/datastore_search?resource_id=${UZ_RES}&filters=${encodeURIComponent(JSON.stringify({ regcode }))}&limit=1`
      : `https://data.gov.lv/dati/lv/api/3/action/datastore_search?resource_id=${UZ_RES}&q=${encodeURIComponent(cleanName)}&limit=15`;
    const res = await fetch(searchUrl, { signal: AbortSignal.timeout(6500) });
    if (!res.ok) {
      return { skipped: false, ok: false, latencyMs: Date.now() - t0, company: null, administrators: [], shareholders: [], error: `LV UR HTTP ${res.status}` };
    }
    const j = await res.json().catch(() => null);
    const recs = Array.isArray(j?.result?.records) ? j.result.records : [];
    const upperQ = cleanName.toUpperCase();
    const isBranch = (r) => r.type === 'FIL' || /filiāl|pārstāvniec/i.test(String(r.name || ''));
    const rec =
      recs.find((r) => !r.terminated && !isBranch(r) && String(r.name_in_quotes || '').toUpperCase() === upperQ) ||
      recs.find((r) => !r.terminated && !isBranch(r) && (!upperQ || String(r.name || '').toUpperCase().includes(upperQ))) ||
      recs.find((r) => !r.terminated && !isBranch(r)) ||
      recs.find((r) => !r.terminated) ||
      recs[0] ||
      null;
    if (!rec?.regcode) {
      return { skipped: false, ok: true, latencyMs: Date.now() - t0, company: null, administrators: [], shareholders: [] };
    }
    regcode = String(rec.regcode);
    const filterParam = encodeURIComponent(JSON.stringify({ at_legal_entity_registration_number: regcode }));
    const [offRes, memRes] = await Promise.all([
      fetch(`https://data.gov.lv/dati/lv/api/3/action/datastore_search?resource_id=${OFF_RES}&filters=${filterParam}&limit=20`, { signal: AbortSignal.timeout(5500) }).catch(() => null),
      fetch(`https://data.gov.lv/dati/lv/api/3/action/datastore_search?resource_id=${MEM_RES}&filters=${filterParam}&limit=20`, { signal: AbortSignal.timeout(5500) }).catch(() => null),
    ]);
    const administrators = [];
    if (offRes && offRes.ok) {
      const oj = await offRes.json().catch(() => null);
      for (const o of oj?.result?.records || []) {
        const nm = String(o?.name || '').trim();
        if (!nm) continue;
        const role = LV_ROLE_MAP[o?.position] || String(o?.position || 'Officer (LV UR)').replace(/_/g, ' ');
        const since = o?.registered_on ? String(o.registered_on).slice(0, 10) : undefined;
        if (!administrators.some((a) => a.name.toUpperCase() === nm.toUpperCase())) {
          administrators.push({ name: nm, role, since, source: 'Uzņēmumu reģistrs Letonia (data.gov.lv)' });
        }
      }
    }
    const shareholders = [];
    if (memRes && memRes.ok) {
      const mj = await memRes.json().catch(() => null);
      const memRecs = Array.isArray(mj?.result?.records) ? mj.result.records : [];
      const totalShares = memRecs.reduce((acc, m) => acc + (Number(m?.number_of_shares) || 0), 0);
      for (const m of memRecs) {
        const nm = String(m?.name || '').trim();
        if (!nm) continue;
        const shares = Number(m?.number_of_shares) || 0;
        const pct = totalShares > 0 && shares > 0 ? Math.round((shares / totalShares) * 1000) / 10 : null;
        shareholders.push({
          name: nm,
          role: 'Asociat / Acționar (LV UR)',
          ownershipPct: pct,
          since: m?.date_from ? String(m.date_from).slice(0, 10) : undefined,
          source: 'Uzņēmumu reģistrs Letonia Oficial',
        });
      }
    }
    const addr = [rec.address, rec.index ? String(rec.index) : ''].filter(Boolean).join(', ');
    const isInactive = Boolean(rec.terminated);
    return {
      skipped: false,
      ok: true,
      latencyMs: Date.now() - t0,
      administrators: administrators.slice(0, 12),
      shareholders: shareholders.slice(0, 12),
      company: {
        countryCode: 'LV',
        sourceLabel: 'Uzņēmumu reģistrs Letonia Oficial',
        regNumber: `Reg.nr ${regcode}`,
        legalName: String(rec.name || '').trim(),
        address: addr,
        postalCode: rec.index ? String(rec.index) : '',
        status: isInactive ? `Radiată (${String(rec.terminated).slice(0, 10)})` : 'Activă (LV UR)',
        legalForm: String(rec.type_text || rec.type || '').trim(),
        foundedDate: String(rec.registered || '').slice(0, 10),
        isInactive,
        officialUrl: `https://info.ur.gov.lv/#/legal-entity/${encodeURIComponent(regcode)}`,
      },
    };
  } catch (err) {
    return {
      skipped: false,
      ok: false,
      latencyMs: Date.now() - t0,
      company: null,
      administrators: [],
      shareholders: [],
      error: err instanceof Error ? err.message : 'Eroare UR Letonia',
    };
  }
}

export async function fetchEuIcelandRegistry(vatNumber, companyName = '') {
  const t0 = Date.now();
  const digits = String(vatNumber || '').replace(/\D/g, '');
  let kt = /^\d{10}$/.test(digits) ? digits : '';
  const vsk = !kt && /^\d{4,7}$/.test(digits) ? digits : '';
  const cleanName = String(companyName || '').replace(/["']/g, ' ').replace(/\s+/g, ' ').trim();
  if (!kt && !vsk && cleanName.length < 3) {
    return { skipped: true, ok: false, latencyMs: 0, company: null, administrators: [] };
  }
  const headers = { 'User-Agent': 'Mozilla/5.0 (BlueTransTMS/1.0)', 'Accept-Language': 'is,en' };
  try {
    let html = '';
    let finalUrl = '';
    if (kt) {
      finalUrl = `https://www.skatturinn.is/fyrirtaekjaskra/leit/kennitala/${kt}`;
      const r = await fetch(finalUrl, { headers, signal: AbortSignal.timeout(7000) });
      if (r.ok) html = await r.text();
    } else {
      const qParam = vsk ? `vsknr=${encodeURIComponent(vsk)}` : `nafn=${encodeURIComponent(cleanName)}`;
      const sUrl = `https://www.skatturinn.is/fyrirtaekjaskra/leit?${qParam}`;
      const sRes = await fetch(sUrl, { headers, signal: AbortSignal.timeout(7000) });
      if (sRes.ok) {
        const sHtml = await sRes.text();
        const directKt = /\/fyrirtaekjaskra\/leit\/kennitala\/(\d{10})/i.exec(sHtml)?.[1];
        if (directKt && sHtml.includes('Lögheimili')) {
          kt = directKt;
          html = sHtml;
          finalUrl = `https://www.skatturinn.is/fyrirtaekjaskra/leit/kennitala/${kt}`;
        } else if (directKt) {
          kt = directKt;
          finalUrl = `https://www.skatturinn.is/fyrirtaekjaskra/leit/kennitala/${kt}`;
          const r2 = await fetch(finalUrl, { headers, signal: AbortSignal.timeout(7000) });
          if (r2.ok) html = await r2.text();
        }
      }
    }
    const latencyMs = Date.now() - t0;
    if (!html || !kt) {
      return { skipped: false, ok: Boolean(html), latencyMs, company: null, administrators: [] };
    }
    const ogTitle = cleanKboText(html.match(/<meta[^>]*property="og:title"[^>]*content="([^"]+)"/i)?.[1] || '');
    const legalName = ogTitle.replace(/\s*\(\d{10}\)\s*$/, '').trim();
    const foundedRaw = html.match(/Stofnað\/Skráð:\s*([\d.]+)/i)?.[1] || '';
    const foundedDate = foundedRaw.replace(/^(\d{2})\.(\d{2})\.(\d{4})$/, '$3-$2-$1');
    const rowM = /<table[^>]*class="[^"]*nozebra[^"]*"[^>]*>[\s\S]*?<tbody>\s*<tr>([\s\S]*?)<\/tr>/i.exec(html);
    const rowCells = rowM
      ? [...rowM[1].matchAll(/<td[^>]*>([\s\S]*?)<\/td>/gi)].map((c) => cleanKboText(c[1]))
      : [];
    const addr = rowCells[1] || rowCells[0] || '';
    const legalForm = rowCells[3] ? rowCells[3].replace(/^[A-Z]\d\s+/, '').trim() : '';

    const administrators = [];
    const dirBlock = /<h3>\s*Forráðamaður\s*<\/h3>\s*<ul>([\s\S]*?)<\/ul>/i.exec(html)?.[1] || '';
    for (const li of dirBlock.matchAll(/<li[^>]*>([\s\S]*?)<\/li>/gi)) {
      const txt = cleanKboText(li[1]);
      if (!txt) continue;
      const parts = txt.split(/\s+-\s+/);
      const nm = parts[0]?.trim() || txt;
      const role = parts[1]?.trim() || 'Forráðamaður';
      if (nm && !administrators.some((a) => a.name.toUpperCase() === nm.toUpperCase())) {
        administrators.push({ name: nm, role, source: 'Skatturinn Islanda Oficial' });
      }
    }

    const isatBlock = /<h3>\s*ÍSAT Atvinnugreinaflokkun\s*<\/h3>\s*<ul>([\s\S]*?)<\/ul>/i.exec(html)?.[1] || '';
    const firstIsat = cleanKboText(isatBlock.match(/<li[^>]*>([\s\S]*?)<\/li>/i)?.[1] || '');
    const isatM = /^([\d.]+)\s+(.+)$/.exec(firstIsat);

    return {
      skipped: false,
      ok: true,
      latencyMs,
      administrators: administrators.slice(0, 12),
      company: legalName || addr
        ? {
            countryCode: 'IS',
            sourceLabel: 'Skatturinn (Fyrirtækjaskrá) Islanda Oficial',
            regNumber: `Kennitala ${kt}`,
            legalName: legalName || cleanName,
            address: addr,
            status: 'Activă (Skatturinn IS)',
            legalForm,
            foundedDate,
            caenCode: isatM ? isatM[1] : '',
            caenDesc: isatM ? isatM[2] : firstIsat,
            isInactive: false,
            officialUrl: finalUrl,
          }
        : null,
    };
  } catch (err) {
    return {
      skipped: false,
      ok: false,
      latencyMs: Date.now() - t0,
      company: null,
      administrators: [],
      error: err instanceof Error ? err.message : 'Eroare Skatturinn Islanda',
    };
  }
}

export async function fetchEuLithuaniaRegistry(vatNumber, companyName = '') {
  const t0 = Date.now();
  const digits = String(vatNumber || '').replace(/\D/g, '');
  const jaKodas = /^\d{9}$/.test(digits) ? digits : '';
  const cleanName = String(companyName || '').replace(/["']/g, ' ').replace(/\s+/g, ' ').trim();
  if (!jaKodas && cleanName.length < 3) {
    return { skipped: true, ok: false, latencyMs: 0, company: null, administrators: [] };
  }
  try {
    const queryUrl = jaKodas
      ? `https://get.data.gov.lt/datasets/gov/rc/jar/iregistruoti/JuridinisAsmuo?ja_kodas=${encodeURIComponent(jaKodas)}`
      : `https://get.data.gov.lt/datasets/gov/rc/jar/iregistruoti/JuridinisAsmuo?ja_pavadinimas.contains(${encodeURIComponent(JSON.stringify(cleanName))})&limit(3)`;
    const res = await fetch(queryUrl, { signal: AbortSignal.timeout(6000) });
    if (!res.ok) {
      return { skipped: false, ok: false, latencyMs: Date.now() - t0, company: null, administrators: [], error: `LT JAR HTTP ${res.status}` };
    }
    const j = await res.json().catch(() => null);
    const list = Array.isArray(j?._data) ? j._data : [];
    const rec = list.find((r) => !r.isreg_data) || list[0] || null;
    if (!rec?.ja_kodas) {
      return { skipped: false, ok: true, latencyMs: Date.now() - t0, company: null, administrators: [] };
    }
    let legalForm = '';
    if (rec.forma?._id) {
      const fRes = await fetch(`https://get.data.gov.lt/datasets/gov/rc/jar/formos_statusai/Forma/${encodeURIComponent(rec.forma._id)}`, {
        signal: AbortSignal.timeout(4000),
      }).catch(() => null);
      if (fRes && fRes.ok) {
        const fj = await fRes.json().catch(() => null);
        legalForm = String(fj?.pavadinimas || fj?.name || '').trim();
      }
    }
    const isInactive = Boolean(rec.isreg_data);
    return {
      skipped: false,
      ok: true,
      latencyMs: Date.now() - t0,
      administrators: [],
      company: {
        countryCode: 'LT',
        sourceLabel: 'Registrų centras JAR Lituania Oficial',
        regNumber: `Įm. kodas ${rec.ja_kodas}`,
        legalName: String(rec.ja_pavadinimas || '').trim(),
        address: String(rec.pilnas_adresas || '').trim(),
        status: isInactive ? `Radiată (${rec.isreg_data})` : 'Activă (JAR LT)',
        legalForm,
        foundedDate: String(rec.reg_data || '').slice(0, 10),
        isInactive,
        officialUrl: `https://www.registrucentras.lt/jar/p/index.php?p=1&kodas=${encodeURIComponent(rec.ja_kodas)}`,
      },
    };
  } catch (err) {
    return {
      skipped: false,
      ok: false,
      latencyMs: Date.now() - t0,
      company: null,
      administrators: [],
      error: err instanceof Error ? err.message : 'Eroare JAR Lituania',
    };
  }
}

const EU_NAT_REGISTRY_CACHE = new Map();

export async function fetchEuNationalRegistry(ids, companyName = '') {
  const cc = String(ids?.countryCode || '').toUpperCase();
  const num = String(ids?.vatNumber || '');
  const cleanQ = String(companyName || '').trim().toUpperCase();
  const cacheKey = `${cc}:${num}:${cleanQ}`;
  const hit = EU_NAT_REGISTRY_CACHE.get(cacheKey);
  if (hit && Date.now() - hit.ts < 10 * 60 * 1000) {
    return hit.val;
  }
  const run = async () => {
    if (cc === 'BE') return fetchEuBelgiumKbo(num, companyName);
    if (cc === 'PL') return fetchEuPolandRegistry(num);
    if (cc === 'CZ') return fetchEuCzechiaRegistry(num, companyName);
    if (cc === 'SK') return fetchEuSlovakiaRegistry(num, companyName);
    if (cc === 'FI') return fetchEuFinlandRegistry(num, companyName);
    if (cc === 'NO') return fetchEuNorwayRegistry(num, companyName);
    if (cc === 'GB' || cc === 'UK') return fetchEuUkRegistry(num, companyName);
    if (cc === 'EE') return fetchEuEstoniaRegistry(num, companyName);
    if (cc === 'LV') return fetchEuLatviaRegistry(num, companyName);
    if (cc === 'IS') return fetchEuIcelandRegistry(num, companyName);
    if (cc === 'LT') return fetchEuLithuaniaRegistry(num, companyName);
    if (cc === 'FR') {
      const fr = await fetchEuFranceRegistry(companyName, 'FR', num);
      if (!fr.company) {
        return { skipped: fr.skipped, ok: fr.ok, latencyMs: fr.latencyMs, company: null, administrators: [], error: fr.error };
      }
      return {
        skipped: false,
        ok: true,
        latencyMs: fr.latencyMs,
        administrators: fr.administrators,
        company: {
          countryCode: 'FR',
          sourceLabel: 'API Annuaire Entreprises FR (gouv.fr)',
          regNumber: `SIREN ${fr.company.siren}${fr.company.siret ? ` · SIRET ${fr.company.siret}` : ''}`,
          legalName: fr.company.legalName,
          address: fr.company.address,
          city: fr.company.city,
          status: fr.company.status,
          legalForm: fr.company.legalForm,
          foundedDate: fr.company.creationDate,
          caenCode: fr.company.nafCode,
          isInactive: fr.company.isInactive,
          officialUrl: `https://annuaire-entreprises.data.gouv.fr/entreprise/${encodeURIComponent(fr.company.siren)}`,
        },
      };
    }
    return { skipped: true, ok: false, latencyMs: 0, company: null, administrators: [] };
  };
  const out = await run();
  if (out?.ok && out?.company) {
    EU_NAT_REGISTRY_CACHE.set(cacheKey, { ts: Date.now(), val: out });
  }
  return out;
}

function buildOfficialCountryLinks({ countryCode, vatCode, officialName, leiCode, numericCui, euRegistryCompany }) {
  const cc = String(countryCode || 'RO').toUpperCase();
  const qNameRaw = String(officialName || vatCode || '').trim();
  const qName = encodeURIComponent(qNameRaw);
  const viesUrl = 'https://ec.europa.eu/taxation_customs/vies/#/vat-validation';
  const brisUrl = 'https://e-justice.europa.eu/topics/registers-business-insolvency-land/business-registers-search-company-eu_en';
  const gleifUrl = leiCode
    ? `https://search.gleif.org/#/record/${encodeURIComponent(leiCode)}`
    : `https://search.gleif.org/#/search/simpleSearch/${qName}`;
  const googleSearchUrl = qNameRaw ? `https://www.google.com/search?q=${qName}` : 'https://www.google.com/';
  const linkedInSearchUrl = qNameRaw
    ? `https://www.linkedin.com/search/results/companies/?keywords=${qName}`
    : 'https://www.linkedin.com/';

  const euLinks = [];
  const COUNTRY_PORTAL_LINKS = {
    AT: [
      { label: 'JustizOnline AT', url: 'https://justizonline.gv.at/jop/web/firmenbuch' },
      { label: 'Firmenbuch AT', url: 'https://www.justiz.gv.at/home/service/firmenbuch~2c9484853f74d33a013fc25e496410b9.de.html' },
      { label: 'Ediktsdatei (Insolvențe)', url: 'https://edikte.justiz.gv.at/' },
    ],
    DE: [
      { label: 'Handelsregister DE', url: 'https://www.handelsregister.de/rp_web/normalesuche.xhtml' },
      { label: 'Unternehmensregister DE', url: 'https://www.unternehmensregister.de/' },
      { label: 'Insolvențe DE', url: 'https://neu.insolvenzbekanntmachungen.de/ap/suche.jsf' },
    ],
    CH: [{ label: 'Zefix Elveția', url: 'https://www.zefix.ch/' }],
    IE: [{ label: 'CRO Irlanda', url: 'https://core.cro.ie/' }],
    LI: [{ label: 'Handelsregister LI', url: 'https://www.oera.li/' }],
    LU: [{ label: 'LBR Luxemburg', url: 'https://www.lbr.lu/' }],
    MC: [{ label: 'RCI Monaco', url: 'https://rci.gouv.mc/' }],
    AD: [{ label: 'Registre Societats AD', url: 'https://www.e-tramits.ad/' }],
    CY: [{ label: 'DRCOR Cipru', url: 'https://efiling.drcor.mcit.gov.cy/' }],
    GR: [{ label: 'GEMI Grecia', url: 'https://publicity.businessportal.gr/' }],
    EL: [{ label: 'GEMI Grecia', url: 'https://publicity.businessportal.gr/' }],
    IT: [{ label: 'Registro Imprese IT', url: 'https://www.registroimprese.it/' }],
    MT: [{ label: 'MBR Malta', url: 'https://registry.mbr.mt/' }],
    PT: [{ label: 'Portal da Justiça PT', url: 'https://publicacoes.mj.pt/' }],
    SM: [{ label: 'Registro Società SM', url: 'https://www.registroimprese.sm/' }],
    ES: [{ label: 'Registradores / BORME ES', url: 'https://www.registradores.org/' }],
    SE: [{ label: 'Bolagsverket Suedia', url: 'https://bolagsverket.se/' }],
    AL: [{ label: 'QKB Albania', url: 'https://qkb.gov.al/' }],
    BA: [{ label: 'Registar Poslovnih BA', url: 'https://bizreg.pravosudje.ba/' }],
    BG: [{ label: 'Registry Agency BG', url: 'https://portal.registryagency.bg/' }],
    HR: [{ label: 'Sudski registar HR', url: 'https://sudreg.pravosudje.hr/' }],
    MK: [{ label: 'Central Registry MK', url: 'https://www.crm.com.mk/' }],
    MD: [
      { label: 'IDNO Moldova', url: qName ? `https://idno.md/search?q=${qName}` : 'https://idno.md/' },
      { label: 'Date Deschise MD', url: 'https://dataset.gov.md/dataset/11736-date-din-registrul-de-stat-al-unitatilor-de-drept-privind-intreprinderile-inregistrate-in-repu' },
    ],
    ME: [{ label: 'CRPS Muntenegru', url: 'https://www.crps.me/' }],
    RS: [{ label: 'APR Serbia', url: 'https://www.apr.gov.rs/' }],
    SI: [{ label: 'AJPES Slovenia', url: 'https://www.ajpes.si/' }],
    UA: [{ label: 'EDR MinJust Ucraina', url: 'https://usr.minjust.gov.ua/' }],
    HU: [{ label: 'e-Cégjegyzék HU', url: 'https://www.e-cegjegyzek.hu/' }],
  };

  if (cc === 'RO') {
    euLinks.push(
      { label: 'Portal.just.ro', url: 'https://portal.just.ro/SitePages/cautare.aspx' },
      { label: 'MyONRC', url: 'https://myportal.onrc.ro/' },
      { label: 'MFinanțe', url: 'https://mfinante.gov.ro/domenii/informatii-contribuabili/persoane-juridice/info-pj-selectie-dupa-cui' },
      { label: 'BPI Insolvență', url: 'https://www.bpi.ro/' },
      { label: 'RNPM Garanții', url: 'https://www.coim.ro/' },
      { label: 'SEAP Licitații', url: 'https://www.e-licitatie.ro/pub/notices/contract-notices/list/0/0' },
      { label: 'EU VIES', url: viesUrl },
      { label: 'GLEIF LEI', url: gleifUrl },
      { label: 'Google Firmă', url: googleSearchUrl },
      { label: 'LinkedIn', url: linkedInSearchUrl }
    );
  } else if (cc === 'NL') {
    euLinks.push(
      { label: 'KVK Olanda', url: `https://www.kvk.nl/zoeken/?source=all&q=${qName}` },
      { label: 'Insolventieregister NL', url: 'https://insolventies.rechtspraak.nl/' },
      { label: 'EU VIES', url: viesUrl },
      { label: 'EU BRIS', url: brisUrl },
      { label: 'GLEIF LEI', url: gleifUrl },
      { label: 'Google Firmă', url: googleSearchUrl },
      { label: 'LinkedIn', url: linkedInSearchUrl }
    );
  } else if (cc === 'FR') {
    euLinks.push(
      { label: 'Annuaire Entreprises FR', url: `https://annuaire-entreprises.data.gouv.fr/rechercher?terme=${qName}` },
      { label: 'Infogreffe FR', url: 'https://www.infogreffe.fr/' },
      { label: 'BODACC Insolvențe', url: 'https://www.bodacc.fr/' },
      { label: 'EU VIES', url: viesUrl },
      { label: 'GLEIF LEI', url: gleifUrl },
      { label: 'Google Firmă', url: googleSearchUrl },
      { label: 'LinkedIn', url: linkedInSearchUrl }
    );
  } else if (cc === 'BE') {
    const kboDigits = String(vatCode || euRegistryCompany?.regNumber || '').replace(/\D/g, '');
    const kbo10 = kboDigits.length === 9 ? `0${kboDigits}` : kboDigits;
    euLinks.push(
      {
        label: 'KBO / CBE Belgia',
        url: /^\d{10}$/.test(kbo10)
          ? `https://kbopub.economie.fgov.be/kbopub/toonondernemingps.html?ondernemingsnummer=${kbo10}&lang=en`
          : 'https://kbopub.economie.fgov.be/kbopub/zoeknummerform.html?lang=en',
      },
      {
        label: 'Bilanțuri NBB BE',
        url: /^\d{10}$/.test(kbo10)
          ? `https://consult.cbso.nbb.be/consult-enterprise/${kbo10}`
          : 'https://consult.cbso.nbb.be/',
      },
      { label: 'Moniteur Belge', url: 'https://www.ejustice.just.fgov.be/tsv/tsvf.htm' },
      { label: 'EU VIES', url: viesUrl },
      { label: 'EU BRIS', url: brisUrl },
      { label: 'GLEIF LEI', url: gleifUrl },
      { label: 'Google Firmă', url: googleSearchUrl },
      { label: 'LinkedIn', url: linkedInSearchUrl }
    );
  } else if (cc === 'PL') {
    const nip = String(vatCode || '').replace(/\D/g, '');
    euLinks.push(
      {
        label: 'Biała Lista MF PL',
        url: /^\d{10}$/.test(nip)
          ? `https://www.podatki.gov.pl/wykaz-podatnikow-vat-wyszukiwarka?nip=${nip}`
          : 'https://www.podatki.gov.pl/wykaz-podatnikow-vat-wyszukiwarka',
      },
      { label: 'KRS / eKRS Polonia', url: euRegistryCompany?.officialUrl || 'https://ekrs.ms.gov.pl/' },
      { label: 'CEIDG Polonia', url: 'https://aplikacja.ceidg.gov.pl/' },
      { label: 'EU VIES', url: viesUrl },
      { label: 'EU BRIS', url: brisUrl },
      { label: 'GLEIF LEI', url: gleifUrl },
      { label: 'Google Firmă', url: googleSearchUrl },
      { label: 'LinkedIn', url: linkedInSearchUrl }
    );
  } else if (cc === 'CZ') {
    const ico = String(vatCode || euRegistryCompany?.regNumber || '').replace(/\D/g, '').slice(0, 8);
    euLinks.push(
      {
        label: 'ARES Cehia',
        url: /^\d{8}$/.test(ico)
          ? `https://ares.gov.cz/ekonomicke-subjekty?ico=${ico}`
          : 'https://ares.gov.cz/',
      },
      { label: 'Justice.cz', url: 'https://or.justice.cz/ias/ui/rejstrik' },
      { label: 'EU VIES', url: viesUrl },
      { label: 'EU BRIS', url: brisUrl },
      { label: 'GLEIF LEI', url: gleifUrl },
      { label: 'Google Firmă', url: googleSearchUrl },
      { label: 'LinkedIn', url: linkedInSearchUrl }
    );
  } else if (cc === 'SK') {
    const ico = String(euRegistryCompany?.regNumber || vatCode || '').replace(/\D/g, '').slice(0, 8);
    euLinks.push(
      { label: 'RPO Slovacia', url: euRegistryCompany?.officialUrl || 'https://rpo.statistics.sk/' },
      { label: 'ORSR Slovacia', url: ico.length === 8 ? `https://www.orsr.sk/hladaj_ico.asp?ICO=${ico}` : 'https://www.orsr.sk/' },
      { label: 'EU VIES', url: viesUrl },
      { label: 'EU BRIS', url: brisUrl },
      { label: 'GLEIF LEI', url: gleifUrl },
      { label: 'Google Firmă', url: googleSearchUrl },
      { label: 'LinkedIn', url: linkedInSearchUrl }
    );
  } else if (cc === 'EE') {
    const reg8 = String(euRegistryCompany?.regNumber || vatCode || '').replace(/\D/g, '').slice(0, 8);
    euLinks.push(
      {
        label: 'e-Äriregister EE',
        url: euRegistryCompany?.officialUrl || (reg8.length === 8 ? `https://ariregister.rik.ee/eng/company/${reg8}` : `https://ariregister.rik.ee/eng/company_search?search=${qName}`),
      },
      { label: 'EU VIES', url: viesUrl },
      { label: 'EU BRIS', url: brisUrl },
      { label: 'GLEIF LEI', url: gleifUrl },
      { label: 'Google Firmă', url: googleSearchUrl },
      { label: 'LinkedIn', url: linkedInSearchUrl }
    );
  } else if (cc === 'LV') {
    const lvReg = String(euRegistryCompany?.regNumber || vatCode || '').replace(/\D/g, '').slice(0, 11);
    euLinks.push(
      {
        label: 'UR Letonia',
        url: euRegistryCompany?.officialUrl || (lvReg.length === 11 ? `https://info.ur.gov.lv/#/legal-entity/${lvReg}` : 'https://info.ur.gov.lv/'),
      },
      { label: 'EU VIES', url: viesUrl },
      { label: 'EU BRIS', url: brisUrl },
      { label: 'GLEIF LEI', url: gleifUrl },
      { label: 'Google Firmă', url: googleSearchUrl },
      { label: 'LinkedIn', url: linkedInSearchUrl }
    );
  } else if (cc === 'LT') {
    const ltCode = String(euRegistryCompany?.regNumber || vatCode || '').replace(/\D/g, '').slice(0, 9);
    euLinks.push(
      {
        label: 'Registrų centras LT',
        url: euRegistryCompany?.officialUrl || (ltCode.length === 9 ? `https://www.registrucentras.lt/jar/p/index.php?p=1&kodas=${ltCode}` : 'https://www.registrucentras.lt/jar/p/'),
      },
      { label: 'EU VIES', url: viesUrl },
      { label: 'EU BRIS', url: brisUrl },
      { label: 'GLEIF LEI', url: gleifUrl },
      { label: 'Google Firmă', url: googleSearchUrl },
      { label: 'LinkedIn', url: linkedInSearchUrl }
    );
  } else if (cc === 'IS') {
    euLinks.push(
      { label: 'Skatturinn Islanda', url: euRegistryCompany?.officialUrl || `https://www.skatturinn.is/fyrirtaekjaskra/leit?nafn=${qName}` },
      { label: 'EU BRIS / EEA', url: brisUrl },
      { label: 'GLEIF LEI', url: gleifUrl },
      { label: 'Google Firmă', url: googleSearchUrl },
      { label: 'LinkedIn', url: linkedInSearchUrl }
    );
  } else if (cc === 'GB' || cc === 'UK') {
    euLinks.push(
      { label: 'Companies House UK', url: euRegistryCompany?.officialUrl || `https://find-and-update.company-information.service.gov.uk/search?q=${qName}` },
      { label: 'GLEIF LEI', url: gleifUrl },
      { label: 'Google Firmă', url: googleSearchUrl },
      { label: 'LinkedIn', url: linkedInSearchUrl }
    );
  } else if (cc === 'DK') {
    euLinks.push(
      { label: 'CVR Danemarca', url: `https://datacvr.virk.dk/soegeresultater?fritekst=${qName}` },
      { label: 'EU VIES', url: viesUrl },
      { label: 'EU BRIS', url: brisUrl },
      { label: 'GLEIF LEI', url: gleifUrl },
      { label: 'Google Firmă', url: googleSearchUrl },
      { label: 'LinkedIn', url: linkedInSearchUrl }
    );
  } else if (cc === 'FI') {
    euLinks.push(
      { label: 'YTJ / PRH Finlanda', url: euRegistryCompany?.officialUrl || 'https://tietopalvelu.ytj.fi/' },
      { label: 'EU VIES', url: viesUrl },
      { label: 'GLEIF LEI', url: gleifUrl },
      { label: 'Google Firmă', url: googleSearchUrl },
      { label: 'LinkedIn', url: linkedInSearchUrl }
    );
  } else if (cc === 'NO') {
    euLinks.push(
      { label: 'Brønnøysund NO', url: euRegistryCompany?.officialUrl || `https://virksomhet.brreg.no/en/oppslag/enheter?sok=${qName}` },
      { label: 'GLEIF LEI', url: gleifUrl },
      { label: 'Google Firmă', url: googleSearchUrl },
      { label: 'LinkedIn', url: linkedInSearchUrl }
    );
  } else {
    const customPortals = COUNTRY_PORTAL_LINKS[cc] || [];
    euLinks.push(...customPortals);
    if (EU_VIES_COUNTRIES.has(toViesCountryCode(cc))) {
      euLinks.push({ label: 'EU VIES', url: viesUrl });
    }
    euLinks.push(
      { label: 'EU BRIS (Registru UE)', url: brisUrl },
      { label: 'GLEIF LEI', url: gleifUrl },
      { label: 'Google Firmă', url: googleSearchUrl },
      { label: 'LinkedIn', url: linkedInSearchUrl }
    );
  }

  return {
    portalJustUrl: 'https://portal.just.ro/SitePages/cautare.aspx',
    anafUrl: 'https://www.anaf.ro/inregweb/',
    viesUrl,
    onrcUrl: 'https://myportal.onrc.ro/',
    mfinanteUrl: 'https://mfinante.gov.ro/domenii/informatii-contribuabili/persoane-juridice/info-pj-selectie-dupa-cui',
    bpiUrl: 'https://www.bpi.ro/',
    rnpmUrl: 'https://www.coim.ro/',
    seapUrl: 'https://www.e-licitatie.ro/pub/notices/contract-notices/list/0/0',
    brisUrl,
    gleifUrl,
    googleSearchUrl,
    linkedInSearchUrl,
    cuiscanUrl: numericCui ? `https://cuiscan.ro/firma/${encodeURIComponent(numericCui)}` : 'https://cuiscan.ro/',
    euLinks,
  };
}

/**
 * CUIScan.ro Public API (gratuit, fără cheie):
 * Istoric complet înregistrări/anulări/reactivări TVA, verificare insolvență/faliment, scor risc și EUID.
 */
export async function fetchCuiScan(numericCui) {
  if (!numericCui) return { ok: false, skipped: true, latencyMs: 0, data: null };
  const t0 = Date.now();
  try {
    const res = await fetch(`https://cuiscan.ro/api.php?cui=${encodeURIComponent(numericCui)}`, {
      headers: { Accept: 'application/json', 'User-Agent': 'SferleTmsPro/1.1' },
      signal: AbortSignal.timeout(7000),
    });
    const latencyMs = Date.now() - t0;
    if (!res.ok) {
      return { ok: false, skipped: false, latencyMs, data: null, error: `CUIScan HTTP ${res.status}` };
    }
    const j = await res.json().catch(() => null);
    if (!j || j.error || !j.denumire) {
      return {
        ok: true,
        skipped: false,
        latencyMs,
        data: null,
        error: j?.error || 'Firmă negăsită în CUIScan',
      };
    }

    const perioadeTva = Array.isArray(j.perioadeTVA)
      ? j.perioadeTVA.map((p) => ({
          start: String(p.dataStart || '').trim(),
          end: String(p.dataEnd || '').trim(),
          annulment: String(p.dataAnulare || '').trim(),
          message: String(p.mesaj || '').trim(),
        }))
      : [];

    const admins = Array.isArray(j.administratori)
      ? j.administratori
          .map((a) => {
            const fullName =
              typeof a === 'string'
                ? a.trim()
                : String(a?.nume || [a?.nume, a?.prenume].filter(Boolean).join(' ') || a?.name || '').trim();
            if (!fullName) return null;
            return {
              name: fullName,
              role: String(a?.functie || a?.calitate || 'Administrator').trim(),
              source: 'CUIScan.ro (ONRC)',
            };
          })
          .filter(Boolean)
      : [];

    const sed = j.adresaSediu || {};
    const sediuParts = [
      sed.strada ? `${sed.strada}${sed.numar ? ` nr. ${sed.numar}` : ''}` : '',
      sed.localitate || '',
      sed.judet ? `Jud. ${sed.judet}` : '',
      sed.codPostal || j.codPostal || '',
    ].filter(Boolean);

    return {
      ok: true,
      skipped: false,
      latencyMs,
      data: {
        found: true,
        cui: String(j.cui || numericCui),
        denumire: String(j.denumire || '').trim(),
        adresa: String(j.adresa || sediuParts.join(', ') || '').trim(),
        judet: String(j.judet || sed.judet || '').trim(),
        localitate: String(sed.localitate || '').trim(),
        codPostal: String(j.codPostal || sed.codPostal || '').trim(),
        nrRegCom: String(j.nrRegCom || '').trim(),
        codCaen: String(j.codCaen || '').trim(),
        dataInregistrare: String(j.dataInregistrare || '').trim(),
        stareInregistrare: String(j.stareInregistrare || '').trim(),
        telefon: String(j.telefon || '').trim(),
        fax: String(j.fax || '').trim(),
        iban: String(j.iban || '').trim(),
        organFiscal: String(j.organFiscal || '').trim(),
        formaJuridica: String(j.formaJuridica || '').trim(),
        euid: String(j.euid || '').trim(),
        activ: typeof j.activ === 'boolean' ? j.activ : null,
        dataInactivare: String(j.dataInactivare || '').trim(),
        dataReactivare: String(j.dataReactivare || '').trim(),
        dataRadiere: String(j.dataRadiere || '').trim(),
        platitorTva: typeof j.platitorTVA === 'boolean' ? j.platitorTVA : null,
        perioadeTva,
        tvaLaIncasare: typeof j.tvaIncasare === 'boolean' ? j.tvaIncasare : null,
        splitTva: typeof j.splitTVA === 'boolean' ? j.splitTVA : null,
        roEFactura: typeof j.eFactura === 'boolean' ? j.eFactura : null,
        administratori: admins,
        inInsolventa: Boolean(j.inInsolventa),
        inFaliment: Boolean(j.inFaliment),
        stareInsolventa: String(j.stareInsolventa || '').trim(),
        dosarInsolventaNumar: String(j.dosarInsolventaNumar || '').trim(),
        dosarInsolventaObiect: String(j.dosarInsolventaObiect || '').trim(),
        dosarInsolventaData: String(j.dosarInsolventaData || '').trim(),
        scorRisc: Number.isFinite(Number(j.scorRisc)) ? Number(j.scorRisc) : null,
        riscNivel: String(j.riscNivel || '').trim(),
        riscFactori: Array.isArray(j.riscFactori) ? j.riscFactori.map(String) : [],
      },
    };
  } catch (err) {
    return {
      ok: false,
      skipped: false,
      latencyMs: Date.now() - t0,
      data: null,
      error: err instanceof Error ? err.message : 'Eroare rețea CUIScan',
    };
  }
}

const GEO_COUNTRY_NAMES = {
  AL: 'Albania', AD: 'Andorra', AT: 'Austria', BA: 'Bosnia and Herzegovina', BE: 'Belgium',
  BG: 'Bulgaria', CH: 'Switzerland', CY: 'Cyprus', CZ: 'Czechia', DE: 'Germany',
  DK: 'Denmark', EE: 'Estonia', ES: 'Spain', FI: 'Finland', FR: 'France',
  GB: 'United Kingdom', GR: 'Greece', HR: 'Croatia', HU: 'Hungary', IE: 'Ireland',
  IS: 'Iceland', IT: 'Italy', LI: 'Liechtenstein', LT: 'Lithuania', LU: 'Luxembourg',
  LV: 'Latvia', MC: 'Monaco', MD: 'Moldova', ME: 'Montenegro', MK: 'North Macedonia',
  MT: 'Malta', NL: 'Netherlands', NO: 'Norway', PL: 'Poland', PT: 'Portugal',
  RO: 'Romania', RS: 'Serbia', SE: 'Sweden', SI: 'Slovenia', SK: 'Slovakia',
  SM: 'San Marino', UA: 'Ukraine', UK: 'United Kingdom',
};

function getNominatimCountryName(countryCode = '') {
  const cc = String(countryCode || '').toUpperCase().slice(0, 2);
  return GEO_COUNTRY_NAMES[cc] || cc;
}

/**
 * OpenStreetMap Nominatim Geocoding + Google Maps / Street View Coordinates for Client HQ.
 */
function buildNominatimQueries({ address = '', city = '', county = '', countryCode = '' }) {
  const countrySuffix = getNominatimCountryName(countryCode);

  const cleanAdminNoise = (seg) =>
    stripDiacritics(String(seg || ''))
      .replace(/\b(?:MUNICIPIUL|MUNICIPIU|MUN|ORASUL|ORAS|COMUNA|COM|JUDETUL|JUDET|JUD|SATUL|SAT)\b\.?/gi, ' ')
      .replace(/\s+/g, ' ')
      .trim();

  const expandRoStreet = (seg) =>
    seg
      .replace(/\bSOS\.?\s+/gi, 'Soseaua ')
      .replace(/\bSTR\.?\s+/gi, 'Strada ')
      .replace(/\b(?:BDUL|B-DUL|BD)\.?\s+/gi, 'Bulevardul ')
      .replace(/\bCAL\.?\s+/gi, 'Calea ')
      .replace(/\bNR\.?\s*/gi, ' ')
      .replace(/\s+/g, ' ')
      .trim();

  const isInteriorNoise = (seg) =>
    /^(?:ETAJ|ET|AP|APARTAMENT|CAM|CAMERA|SPATIU|SPATIUL|BIROU|BIROURI|CLADIREA|CLADIRE|CORP|PARTER|DEMISOL|SUBSOL|SC|SCARA|BL|BLOC|TR|TRONSON|LOT|COD|CP)\b/i.test(
      seg
    );

  const rawSegments = String(address || '')
    .split(',')
    .map((s) => cleanAdminNoise(s))
    .filter(Boolean);

  const streetParts = [];
  const localityParts = [];
  for (const seg of rawSegments) {
    if (isInteriorNoise(seg)) continue;
    const expanded = expandRoStreet(seg);
    if (!expanded) continue;
    if (/^\d+[A-Z0-9\-/]*$/i.test(expanded) && streetParts.length > 0) {
      streetParts[streetParts.length - 1] = `${streetParts[streetParts.length - 1]} ${expanded}`;
      continue;
    }
    if (/\b(?:SOSEAUA|STRADA|BULEVARDUL|CALEA|ALEEA|PIATA|DRUMUL|SPLAIUL|STRASSE|WEG|LAAN|STRAAT|RUE|ROAD|STREET)\b/i.test(expanded)) {
      streetParts.push(expanded);
    } else if (/^\d{1,5}[A-Z]?$/i.test(expanded) && streetParts.length > 0) {
      streetParts[streetParts.length - 1] = `${streetParts[streetParts.length - 1]} ${expanded}`;
    } else {
      localityParts.push(expanded);
    }
  }

  const cleanCity = cleanAdminNoise(city);
  const cleanCounty = cleanAdminNoise(county);
  const dedupedLoc = [];
  const seenLoc = new Set();
  for (const part of [...localityParts, cleanCity, cleanCounty]) {
    if (!part) continue;
    const key = part.toUpperCase();
    if (seenLoc.has(key)) continue;
    if (dedupedLoc.some((existing) => existing.toUpperCase().includes(key))) continue;
    seenLoc.add(key);
    dedupedLoc.push(part);
  }

  const queries = [];
  if (streetParts.length > 0) {
    queries.push([...streetParts, ...dedupedLoc.slice(0, 2), countrySuffix].filter(Boolean).join(', '));
  }
  const simpleFull = expandRoStreet(cleanAdminNoise(address));
  if (simpleFull && !queries.includes(simpleFull)) {
    queries.push(simpleFull);
  }
  const cityFallback = [...new Set([cleanCity, cleanCounty, countrySuffix].filter(Boolean))].join(', ');
  if (cityFallback && !queries.includes(cityFallback)) {
    queries.push(cityFallback);
  }
  return queries.filter((q) => q.length >= 3);
}

export async function fetchHqCoordinatesNominatim({
  address = '',
  city = '',
  county = '',
  countryCode = '',
}) {
  const queries = buildNominatimQueries({ address, city, county, countryCode });
  if (queries.length === 0) return null;

  const nominatimCache = (globalThis.__sferleHqGeoCache ||= new Map());
  const cc = String(countryCode || '').toLowerCase().replace(/[^a-z]/g, '').slice(0, 2);
  const ccParam = cc.length === 2 ? `&countrycodes=${encodeURIComponent(cc)}` : '';

  for (const q of queries) {
    const cacheKey = `${cc}:${q.toLowerCase()}`;
    if (nominatimCache.has(cacheKey)) {
      const hit = nominatimCache.get(cacheKey);
      if (hit) return hit;
      continue;
    }
    try {
      const url = `https://nominatim.openstreetmap.org/search?format=jsonv2&limit=1${ccParam}&q=${encodeURIComponent(q)}`;
      const res = await fetch(url, {
        headers: {
          Accept: 'application/json',
          'User-Agent': 'SferleTmsPro/1.1 (dispecerat@bluetrans.ro)',
        },
        signal: AbortSignal.timeout(4500),
      });
      if (!res.ok) continue;
      const arr = await res.json().catch(() => null);
      if (Array.isArray(arr) && arr.length > 0 && arr[0].lat && arr[0].lon) {
        const lat = Number(arr[0].lat);
        const lng = Number(arr[0].lon);
        if (Number.isFinite(lat) && Number.isFinite(lng)) {
          const padLon = 0.008;
          const padLat = 0.005;
          const out = {
            lat,
            lng,
            displayName: String(arr[0].display_name || q),
            queryUsed: q,
            osmEmbedUrl: `https://www.openstreetmap.org/export/embed.html?bbox=${(lng - padLon).toFixed(5)},${(lat - padLat).toFixed(5)},${(lng + padLon).toFixed(5)},${(lat + padLat).toFixed(5)}&layer=mapnik&marker=${lat.toFixed(6)},${lng.toFixed(6)}`,
            osmUrl: `https://www.openstreetmap.org/?mlat=${lat.toFixed(6)}&mlon=${lng.toFixed(6)}#map=16/${lat.toFixed(6)}/${lng.toFixed(6)}`,
            googleMapsUrl: `https://www.google.com/maps/search/?api=1&query=${lat.toFixed(6)},${lng.toFixed(6)}`,
            streetViewUrl: `https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=${lat.toFixed(6)},${lng.toFixed(6)}`,
          };
          nominatimCache.set(cacheKey, out);
          return out;
        }
      }
      nominatimCache.set(cacheKey, null);
    } catch {
      // Try next query cleanly
    }
  }
  return null;
}

function isSafePublicHttpUrl(rawUrl = '') {
  try {
    const u = new URL(/^https?:\/\//i.test(rawUrl.trim()) ? rawUrl.trim() : `https://${rawUrl.trim()}`);
    if (u.protocol !== 'http:' && u.protocol !== 'https:') return null;
    const h = u.hostname.toLowerCase();
    if (!h || h === 'localhost' || h.endsWith('.local') || h.endsWith('.internal')) return null;
    if (/^(127\.|10\.|192\.168\.|169\.254\.|0\.)/.test(h)) return null;
    if (/^172\.(1[6-9]|2\d|3[01])\./.test(h)) return null;
    if (h === '::1' || /^\[?(?:fc|fd|fe80)/i.test(h)) return null;
    return u;
  } catch {
    return null;
  }
}

const GOOGLE_PLACES_CACHE_TTL_MS = 7 * 24 * 60 * 60 * 1000; // 7 zile pe disc
const GOOGLE_PLACES_ERROR_COOLDOWN_MS = 10 * 60 * 1000;
const GOOGLE_PLACES_DEFAULT_DAILY_LIMIT = 50;
const GOOGLE_PLACES_CACHE_MAX_ENTRIES = 500;

function getGooglePlacesDailyLimit() {
  return Math.max(
    1,
    Math.min(200, Number(process.env.GOOGLE_MAPS_DAILY_LIMIT || GOOGLE_PLACES_DEFAULT_DAILY_LIMIT) || GOOGLE_PLACES_DEFAULT_DAILY_LIMIT)
  );
}

function getTodayDateKey() {
  return new Date().toISOString().slice(0, 10);
}

function loadGooglePlacesStore(dataDir = '') {
  const today = getTodayDateKey();
  const memMap = (globalThis.__sferleGooglePlacesDiskMirrors ||= new Map());
  const dirKey = dataDir ? path.resolve(dataDir) : '__memory__';
  if (dataDir) {
    const filePath = path.join(dirKey, 'google-places-cache.json');
    try {
      if (fs.existsSync(filePath)) {
        const raw = fs.readFileSync(filePath, 'utf8');
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === 'object') {
          const sameDay = parsed.date === today;
          const store = {
            date: today,
            count: sameDay ? Math.max(0, Number(parsed.count || 0) || 0) : 0,
            errCooldownUntil: Number(parsed.errCooldownUntil || 0) || 0,
            errCooldownMsg: typeof parsed.errCooldownMsg === 'string' ? parsed.errCooldownMsg : '',
            entries: parsed.entries && typeof parsed.entries === 'object' ? { ...parsed.entries } : {},
          };
          memMap.set(dirKey, store);
          return { store, filePath };
        }
      }
    } catch {
      // Fallback to in-memory mirror / clean store if cache file is unreadable
    }
    const existing = memMap.get(dirKey);
    if (existing) {
      if (existing.date !== today) {
        existing.date = today;
        existing.count = 0;
      }
      return { store: existing, filePath };
    }
    const fresh = { date: today, count: 0, errCooldownUntil: 0, errCooldownMsg: '', entries: {} };
    memMap.set(dirKey, fresh);
    return { store: fresh, filePath };
  }
  const mem = memMap.get(dirKey) || { date: today, count: 0, errCooldownUntil: 0, errCooldownMsg: '', entries: {} };
  if (mem.date !== today) {
    mem.date = today;
    mem.count = 0;
  }
  memMap.set(dirKey, mem);
  return { store: mem, filePath: '' };
}

function saveGooglePlacesStore(filePath, store) {
  if (!filePath || !store) return;
  try {
    const now = Date.now();
    const validEntries = Object.entries(store.entries || {})
      .filter(([, item]) => item && typeof item.ts === 'number' && now - item.ts < GOOGLE_PLACES_CACHE_TTL_MS)
      .sort((a, b) => Number(b[1].ts || 0) - Number(a[1].ts || 0))
      .slice(0, GOOGLE_PLACES_CACHE_MAX_ENTRIES);
    const prunedEntries = Object.fromEntries(validEntries);
    store.entries = prunedEntries;
    const payload = {
      date: store.date || getTodayDateKey(),
      count: Math.max(0, Number(store.count || 0) || 0),
      errCooldownUntil: Number(store.errCooldownUntil || 0) || 0,
      errCooldownMsg: String(store.errCooldownMsg || ''),
      entries: prunedEntries,
    };
    const dir = path.dirname(filePath);
    fs.mkdirSync(dir, { recursive: true });
    const tmp = `${filePath}.${process.pid}.${Date.now()}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(payload), 'utf8');
    fs.renameSync(tmp, filePath);
    void syncGooglePlacesToPg(payload);
  } catch {
    // Non-fatal if cache write fails on read-only path
  }
}

export function getGooglePlacesUsageStatus(dataDir = '') {
  const { store } = loadGooglePlacesStore(dataDir);
  const now = Date.now();
  const cacheEntriesCount = Object.values(store.entries || {}).filter(
    (entry) => entry && typeof entry.ts === 'number' && now - entry.ts < GOOGLE_PLACES_CACHE_TTL_MS
  ).length;
  return {
    date: store.date,
    usedToday: Math.max(0, Number(store.count || 0) || 0),
    dailyLimit: getGooglePlacesDailyLimit(),
    cacheTtlDays: Math.round(GOOGLE_PLACES_CACHE_TTL_MS / (24 * 60 * 60 * 1000)),
    cacheEntriesCount,
  };
}

export async function fetchGoogleMapsPlaceContact({
  name = '',
  address = '',
  city = '',
  countryCode = '',
  googleMapsApiKey = '',
  dataDir = '',
}) {
  const apiKey = String(googleMapsApiKey || process.env.GOOGLE_MAPS_API_KEY || '').trim();
  const qName = String(name || '').trim();
  if (!apiKey || (!qName && !address)) {
    return { skipped: true, ok: false, found: false, latencyMs: 0, phone: '', website: '', googleMapsUrl: '', lat: null, lng: null };
  }
  if (!/^AIza[0-9A-Za-z_-]{25,}$/.test(apiKey)) {
    return {
      skipped: true,
      ok: false,
      found: false,
      latencyMs: 0,
      phone: '',
      website: '',
      googleMapsUrl: '',
      lat: null,
      lng: null,
      error: 'Cheie invalidă (Google API Key trebuie să înceapă cu AIza..., nu URL Signing Secret).',
    };
  }
  const textQuery = [qName, address || city, getNominatimCountryName(countryCode)].filter(Boolean).join(', ');
  const inFlight = (globalThis.__sferleGooglePlacesInFlight ||= new Map());
  const { store, filePath } = loadGooglePlacesStore(dataDir);
  const dailyLimit = getGooglePlacesDailyLimit();
  const normalizedQuery = textQuery.replace(/\s+/g, ' ').trim().toLowerCase();
  const cacheKey = `${String(countryCode || '').toUpperCase()}:${normalizedQuery}`;
  const cached = store.entries[cacheKey];
  if (cached && Date.now() - Number(cached.ts || 0) < GOOGLE_PLACES_CACHE_TTL_MS) {
    return { ...cached.val, latencyMs: 0, cached: true };
  }
  if (Number(store.errCooldownUntil || 0) > Date.now()) {
    return {
      skipped: true,
      ok: false,
      found: false,
      latencyMs: 0,
      phone: '',
      website: '',
      googleMapsUrl: '',
      lat: null,
      lng: null,
      error: store.errCooldownMsg || 'Google Places în pauză temporară după eroare API',
    };
  }
  if (Number(store.count || 0) >= dailyLimit) {
    return {
      skipped: true,
      ok: false,
      found: false,
      latencyMs: 0,
      phone: '',
      website: '',
      googleMapsUrl: '',
      lat: null,
      lng: null,
      error: `Limită zilnică de siguranță atinsă (${dailyLimit} interogări Google Maps/zi) pentru protejarea creditelor.`,
    };
  }
  if (inFlight.has(cacheKey)) {
    return inFlight.get(cacheKey);
  }
  const runPromise = (async () => {
    const t0 = Date.now();
    // Contorizăm și salvăm pe disc ÎNAINTE de request pentru protecție strictă anti-buclă și la restart
    store.count = Math.max(0, Number(store.count || 0) || 0) + 1;
    saveGooglePlacesStore(filePath, store);
    try {
      const res = await fetch('https://places.googleapis.com/v1/places:searchText', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Goog-Api-Key': apiKey,
          'X-Goog-FieldMask': 'places.displayName,places.formattedAddress,places.internationalPhoneNumber,places.nationalPhoneNumber,places.websiteUri,places.googleMapsUri,places.location',
        },
        body: JSON.stringify({ textQuery, maxResultCount: 1 }),
        signal: AbortSignal.timeout(4500),
      });
      const latencyMs = Date.now() - t0;
      if (!res.ok) {
        const errMsg = `Google Places HTTP ${res.status}`;
        if ([400, 401, 403, 429].includes(res.status)) {
          store.errCooldownUntil = Date.now() + GOOGLE_PLACES_ERROR_COOLDOWN_MS;
          store.errCooldownMsg = errMsg;
          saveGooglePlacesStore(filePath, store);
        }
        return { skipped: false, ok: false, found: false, latencyMs, phone: '', website: '', googleMapsUrl: '', lat: null, lng: null, error: errMsg };
      }
      const j = await res.json().catch(() => null);
      const p = Array.isArray(j?.places) ? j.places[0] : null;
      const out = p
        ? {
            skipped: false,
            ok: true,
            found: true,
            latencyMs,
            placeName: String(p.displayName?.text || '').trim(),
            formattedAddress: String(p.formattedAddress || '').trim(),
            phone: String(p.internationalPhoneNumber || p.nationalPhoneNumber || '').trim(),
            website: String(p.websiteUri || '').trim(),
            googleMapsUrl: String(p.googleMapsUri || '').trim(),
            lat: typeof p.location?.latitude === 'number' ? p.location.latitude : null,
            lng: typeof p.location?.longitude === 'number' ? p.location.longitude : null,
          }
        : { skipped: false, ok: true, found: false, latencyMs, phone: '', website: '', googleMapsUrl: '', lat: null, lng: null };
      store.entries[cacheKey] = { ts: Date.now(), val: out };
      saveGooglePlacesStore(filePath, store);
      return out;
    } catch (err) {
      return {
        skipped: false,
        ok: false,
        found: false,
        latencyMs: Date.now() - t0,
        phone: '',
        website: '',
        googleMapsUrl: '',
        lat: null,
        lng: null,
        error: err instanceof Error ? err.message : 'Eroare Google Places API',
      };
    } finally {
      inFlight.delete(cacheKey);
    }
  })();
  inFlight.set(cacheKey, runPromise);
  return runPromise;
}

function pickBestOfficialWebsite(urls = [], countryCode = '') {
  const ccTld = String(countryCode || '').trim().toLowerCase();
  const candidates = urls
    .map((u) => String(u || '').trim())
    .filter((u) => /^https?:\/\//i.test(u));
  if (candidates.length === 0) return '';
  const scoreUrl = (raw) => {
    try {
      const u = new URL(raw);
      const host = u.hostname.toLowerCase();
      let score = 0;
      if (ccTld && (host.endsWith(`.${ccTld}`) || u.pathname.toLowerCase().startsWith(`/${ccTld}`))) score += 40;
      if (host.endsWith('.com') || host.endsWith('.eu')) score += 20;
      if (u.pathname === '/' || u.pathname === '') score += 15;
      if (/\/(?:fr|de|es|it|zh|ja|ko)\b/i.test(u.pathname) || /^(?:fr|de|es|it|jp)\./i.test(host)) score -= 12;
      if (/facebook\.com|linkedin\.com|twitter\.com|x\.com|instagram\.com|youtube\.com/i.test(host)) score -= 50;
      score -= Math.min(20, u.pathname.length / 2);
      return score;
    } catch {
      return -100;
    }
  };
  return candidates.sort((a, b) => scoreUrl(b) - scoreUrl(a))[0];
}

export async function fetchWikidataCompanyContact(companyName = '', countryCode = '') {
  const cleanName = cleanCompanyNameForJust(companyName);
  if (cleanName.length < 3) {
    return { ok: false, skipped: true, latencyMs: 0, website: '', phone: '', email: '' };
  }
  const strippedBrand = stripDiacritics(cleanName)
    .replace(
      /(?:^|[\s-])(?:beteiligungs|aktiengesellschaft|services|group|holding|international|europe|nederland|romania|belgie|belgium|magyarorszag|deutschland|france|austria|cooperatie|productie|distributie|logistics|coldstore|ag|bv|nv|gmbh|srl|sa|kft|ua)\b/gi,
      ' '
    )
    .replace(/\s+/g, ' ')
    .trim();
  const brandWords = strippedBrand.split(/\s+/).filter((w) => w.length >= 3);
  const queries = [
    strippedBrand,
    brandWords.slice(0, 2).join(' '),
    brandWords[0] || '',
  ].filter((q, idx, arr) => q.length >= 3 && arr.indexOf(q) === idx);
  const cacheKey = `${String(countryCode || '').toUpperCase()}:${cleanName.toUpperCase()}`;
  const cache = (globalThis.__sferleWikidataCache ||= new Map());
  const cached = cache.get(cacheKey);
  if (cached && Date.now() - cached.ts < 30 * 60 * 1000) {
    return { ...cached.val, latencyMs: 0 };
  }
  const t0 = Date.now();
  try {
    const companyDescRe =
      /\b(?:company|enterprise|business|dairy|cooperative|manufacturer|holding|food|group|logistics|multinational|supermarket|retail|distributor|transport|producer|corporation|firm)\b/i;
    let matchedId = '';
    for (const q of queries.slice(0, 2)) {
      const sRes = await fetch(
        `https://www.wikidata.org/w/api.php?action=wbsearchentities&search=${encodeURIComponent(q)}&language=en&format=json&limit=5`,
        { headers: { 'User-Agent': 'SferleTmsPro/1.1' }, signal: AbortSignal.timeout(3000) }
      ).catch(() => null);
      if (!sRes || !sRes.ok) continue;
      const sj = await sRes.json().catch(() => null);
      const qTokens = stripDiacritics(q).toUpperCase().split(/\s+/).filter((w) => w.length >= 3);
      const hit = (sj?.search || []).find((it) => {
        const lbl = stripDiacritics(String(it?.label || '')).toUpperCase();
        const desc = String(it?.description || '');
        const exact = qTokens.length > 0 && qTokens.every((t) => lbl.includes(t));
        return exact && (companyDescRe.test(desc) || lbl === stripDiacritics(q).toUpperCase());
      });
      if (hit?.id) {
        matchedId = hit.id;
        break;
      }
    }
    if (!matchedId) {
      const empty = { ok: true, skipped: false, latencyMs: Date.now() - t0, website: '', phone: '', email: '' };
      cache.set(cacheKey, { ts: Date.now(), val: empty });
      return empty;
    }
    const eRes = await fetch(
      `https://www.wikidata.org/w/api.php?action=wbgetentities&ids=${encodeURIComponent(matchedId)}&props=claims&format=json`,
      { headers: { 'User-Agent': 'SferleTmsPro/1.1' }, signal: AbortSignal.timeout(3000) }
    );
    const ej = eRes.ok ? await eRes.json().catch(() => null) : null;
    const claims = ej?.entities?.[matchedId]?.claims || {};
    const claimVals = (prop) =>
      (claims[prop] || [])
        .map((c) => String(c?.mainsnak?.datavalue?.value || '').trim())
        .filter(Boolean);
    const rawWebsites = claimVals('P856');
    const normalizedWebsites = [...rawWebsites];
    for (const rw of rawWebsites) {
      try {
        const u = new URL(rw);
        if (/^(?:fr|de|es|it|nl|pl|hu)\./i.test(u.hostname)) {
          normalizedWebsites.push(`https://www.${u.hostname.replace(/^[a-z]{2}\./i, '')}/`);
        }
      } catch {
        // ignore
      }
    }
    const out = {
      ok: true,
      skipped: false,
      latencyMs: Date.now() - t0,
      website: pickBestOfficialWebsite(normalizedWebsites, countryCode),
      phone: claimVals('P1329')[0] || '',
      email: (claimVals('P968')[0] || '').replace(/^mailto:/i, '').trim(),
    };
    cache.set(cacheKey, { ts: Date.now(), val: out });
    return out;
  } catch {
    return { ok: false, skipped: false, latencyMs: Date.now() - t0, website: '', phone: '', email: '' };
  }
}

export async function fetchWebsitePublicContacts(websiteUrl = '') {
  const safeUrl = isSafePublicHttpUrl(websiteUrl);
  if (!safeUrl) {
    return { ok: false, skipped: true, latencyMs: 0, email: '', phone: '', website: '' };
  }
  const cache = (globalThis.__sferleWebContactCache ||= new Map());
  const cacheKey = safeUrl.origin.toLowerCase();
  const cached = cache.get(cacheKey);
  if (cached && Date.now() - cached.ts < 20 * 60 * 1000) {
    return { ...cached.val, latencyMs: 0 };
  }
  const t0 = Date.now();
  const badEmailRe =
    /(noreply|no-reply|sentry\.io|example\.com|sample@|wixpress\.com|schema\.org|\.(?:png|jpe?g|gif|svg|webp|css|js|tst)$)/i;
  const parseHtmlContacts = (html, isContactPage = false) => {
    const clean = String(html || '').slice(0, 280000);
    const mailtoMatches = [...clean.matchAll(/href=["']mailto:([^"'?#\s]+@[^"'?#\s]+)["']/gi)]
      .map((m) => decodeXmlEntities(m[1]).trim())
      .filter((e) => !badEmailRe.test(e));
    let email = mailtoMatches[0] || '';
    if (!email) {
      const ldMatches = [...clean.matchAll(/<script[^>]*type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)];
      for (const lm of ldMatches) {
        const emM = /"email"\s*:\s*"([^"@]+@[^"]+)"/i.exec(lm[1]);
        if (emM?.[1] && !badEmailRe.test(emM[1])) {
          email = emM[1].trim();
          break;
        }
      }
    }
    if (!email) {
      const textOnly = clean.replace(/<script[\s\S]*?<\/script>/gi, ' ').replace(/<style[\s\S]*?<\/style>/gi, ' ');
      const rawEmails = textOnly.match(/\b[a-zA-Z0-9._%+-]{2,}@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,12}\b/g) || [];
      email = rawEmails.find((e) => !badEmailRe.test(e)) || '';
    }
    const telM = /href=["']tel:([^"'#]+)["']/i.exec(clean);
    let phone = telM?.[1] ? decodeXmlEntities(telM[1]).trim() : '';
    if (!phone) {
      const ldTel = /"telephone"\s*:\s*"([^"]+)"/i.exec(clean);
      if (ldTel?.[1]) phone = ldTel[1].trim();
    }
    if (!phone && isContactPage) {
      const textOnly = clean
        .replace(/<script[\s\S]*?<\/script>/gi, ' ')
        .replace(/<style[\s\S]*?<\/style>/gi, ' ')
        .replace(/<[^>]+>/g, ' ')
        .replace(/\s+/g, ' ');
      const inlineTel = /\b(?:Tel(?:efon|ephone)?|Phone)\s*[:.]\s*(\+?\d[\d\s().-]{7,18}\d)/i.exec(textOnly);
      if (inlineTel?.[1]) phone = inlineTel[1].trim();
    }
    return { email, phone };
  };
  try {
    const hRes = await fetch(safeUrl.href, {
      headers: { 'User-Agent': 'Mozilla/5.0 (BlueTransTMS/1.1)' },
      signal: AbortSignal.timeout(4500),
    });
    const homeHtml = hRes.ok ? await hRes.text() : '';
    let { email, phone } = homeHtml ? parseHtmlContacts(homeHtml, false) : { email: '', phone: '' };
    if (!email || !phone) {
      const seenUrls = new Set([safeUrl.href]);
      const candidateUrls = [];
      for (const rel of ['/contact', '/en/contact', '/impressum', '/en/imprint']) {
        const u = `${safeUrl.origin}${rel}`;
        if (!seenUrls.has(u)) {
          seenUrls.add(u);
          candidateUrls.push(u);
        }
      }
      if (homeHtml) {
        const rawHrefs = [...homeHtml.matchAll(/href=["']([^"']*(?:contact|kontakt|imprint|impressum|klantenservice)[^"']*)["']/gi)]
          .map((m) => m[1])
          .filter((h) => h && !/privacy|cookie|career|job|press/i.test(h));
        const urlScore = (href) => {
          let s = /imprint|impressum/i.test(href) ? 30 : 25;
          if (/^\/?(?:en\/)?(?:contact|impressum|imprint)\/?$/i.test(href)) s += 20;
          s -= Math.min(18, href.length / 4);
          return s;
        };
        for (const href of rawHrefs.sort((a, b) => urlScore(b) - urlScore(a))) {
          try {
            const u = new URL(href, safeUrl.origin);
            if (u.origin === safeUrl.origin && isSafePublicHttpUrl(u.href) && !seenUrls.has(u.href)) {
              seenUrls.add(u.href);
              candidateUrls.push(u.href);
            }
          } catch {
            // ignore malformed href
          }
        }
      }
      const subResults = await Promise.all(
        candidateUrls.slice(0, 4).map(async (targetUrl) => {
          try {
            const cRes = await fetch(targetUrl, {
              headers: { 'User-Agent': 'Mozilla/5.0 (BlueTransTMS/1.1)' },
              signal: AbortSignal.timeout(4500),
            });
            if (!cRes.ok) return { email: '', phone: '' };
            return parseHtmlContacts(await cRes.text(), true);
          } catch {
            return { email: '', phone: '' };
          }
        })
      );
      for (const cParsed of subResults) {
        if (!email && cParsed.email) email = cParsed.email;
        if (!phone && cParsed.phone) phone = cParsed.phone;
      }
    }
    const out = { ok: Boolean(hRes.ok || email || phone), skipped: false, latencyMs: Date.now() - t0, email, phone, website: safeUrl.href };
    cache.set(cacheKey, { ts: Date.now(), val: out });
    return out;
  } catch {
    return { ok: false, skipped: false, latencyMs: Date.now() - t0, email: '', phone: '', website: safeUrl.href };
  }
}

/**
 * Local ONRC CSV Registry Cache (`data.gov.ro` free public datasets).
 * Parses CSV/semicolon/`^`-delimited ONRC firm/representative dumps into `onrc-local-cache.json`.
 */
function detectCsvDelimiter(headerLine = '') {
  const counts = [
    ['^', (headerLine.match(/\^/g) || []).length],
    [';', (headerLine.match(/;/g) || []).length],
    [',', (headerLine.match(/,/g) || []).length],
    ['\t', (headerLine.match(/\t/g) || []).length],
  ];
  counts.sort((a, b) => b[1] - a[1]);
  return counts[0][1] > 0 ? counts[0][0] : ',';
}

function splitDelimitedRow(line = '', sep = ',') {
  const out = [];
  let cur = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        cur += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === sep && !inQuotes) {
      out.push(cur.trim());
      cur = '';
    } else {
      cur += ch;
    }
  }
  out.push(cur.trim());
  return out;
}

export function importOnrcCsvIntoCache(dataDir, csvText = '') {
  if (!dataDir || !csvText) return { ok: false, importedCuis: 0, error: 'Fișier CSV gol.' };
  const lines = String(csvText).split(/\r?\n/).filter((l) => l.trim().length > 0);
  if (lines.length < 2) {
    return { ok: false, importedCuis: 0, error: 'CSV-ul trebuie să conțină antet și cel puțin un rând.' };
  }
  const sep = detectCsvDelimiter(lines[0]);
  const headers = splitDelimitedRow(lines[0], sep).map((h) =>
    stripDiacritics(h).toUpperCase().replace(/[^A-Z0-9]+/g, '_')
  );

  const findCol = (preds) =>
    headers.findIndex((h) => preds.some((p) => h === p || h.includes(p)));

  const cuiCol = findCol(['CUI', 'COD_UNIC', 'CIF']);
  if (cuiCol < 0) {
    return {
      ok: false,
      importedCuis: 0,
      error: 'Coloana CUI nu a fost găsită în CSV (așteptat CUI / COD_UNIC / CIF).',
    };
  }
  const nameCol = findCol(['DENUMIRE', 'FIRMA', 'NUME_FIRMA']);
  const euidCol = findCol(['EUID']);
  const regCol = findCol(['COD_INMATRICULARE', 'NR_REG_COM', 'REG_COM']);
  const adminCol = findCol(['ADMINISTRATOR', 'REPREZENTANT', 'NUME_PRENUME', 'PERSOANA']);
  const roleCol = findCol(['CALITATE', 'FUNCTIE', 'ROL']);
  const shareCol = findCol(['ASOCIAT', 'ACTIONAR']);
  const pctCol = findCol(['COTA', 'PROCENT', 'PARTICIPARE']);

  const cacheFile = path.join(dataDir, 'onrc-local-cache.json');
  let cache = { updatedAt: '', byCui: {} };
  try {
    if (fs.existsSync(cacheFile)) {
      const parsed = JSON.parse(fs.readFileSync(cacheFile, 'utf8'));
      if (parsed && typeof parsed.byCui === 'object') cache = parsed;
    }
  } catch {
    cache = { updatedAt: '', byCui: {} };
  }

  let updatedCuis = new Set();
  for (let i = 1; i < lines.length; i++) {
    const cols = splitDelimitedRow(lines[i], sep);
    const cuiDigits = String(cols[cuiCol] || '').replace(/\D+/g, '');
    if (!cuiDigits || cuiDigits.length < 2) continue;
    const prev = cache.byCui[cuiDigits] || {
      denumire: '',
      nrRegCom: '',
      euid: '',
      administrators: [],
      shareholders: [],
    };
    if (nameCol >= 0 && cols[nameCol] && !prev.denumire) prev.denumire = cols[nameCol];
    if (regCol >= 0 && cols[regCol] && !prev.nrRegCom) prev.nrRegCom = cols[regCol];
    if (euidCol >= 0 && cols[euidCol] && !prev.euid) prev.euid = cols[euidCol];

    const personVal = adminCol >= 0 ? String(cols[adminCol] || '').trim() : '';
    const roleVal = roleCol >= 0 ? String(cols[roleCol] || '').trim() : '';
    const shareVal = shareCol >= 0 ? String(cols[shareCol] || '').trim() : '';
    const pctRaw = pctCol >= 0 ? parseFloat(String(cols[pctCol] || '').replace(',', '.')) : NaN;

    if (personVal) {
      const isShareRole = /asociat|actionar/i.test(roleVal);
      if (isShareRole) {
        if (!prev.shareholders.some((s) => s.name === personVal)) {
          prev.shareholders.push({
            name: personVal,
            role: roleVal || 'Asociat',
            ownershipPct: Number.isFinite(pctRaw) ? pctRaw : null,
            source: 'ONRC CSV (data.gov.ro)',
          });
        }
      } else if (!prev.administrators.some((a) => a.name === personVal)) {
        prev.administrators.push({
          name: personVal,
          role: roleVal || 'Administrator / Reprezentant legal',
          source: 'ONRC CSV (data.gov.ro)',
        });
      }
    }
    if (shareVal && !prev.shareholders.some((s) => s.name === shareVal)) {
      prev.shareholders.push({
        name: shareVal,
        role: 'Asociat / Acționar',
        ownershipPct: Number.isFinite(pctRaw) ? pctRaw : null,
        source: 'ONRC CSV (data.gov.ro)',
      });
    }
    cache.byCui[cuiDigits] = prev;
    updatedCuis.add(cuiDigits);
  }

  cache.updatedAt = new Date().toISOString();
  fs.mkdirSync(dataDir, { recursive: true });
  fs.writeFileSync(cacheFile, JSON.stringify(cache), 'utf8');
  return {
    ok: true,
    importedCuis: updatedCuis.size,
    totalCachedCuis: Object.keys(cache.byCui).length,
    updatedAt: cache.updatedAt,
  };
}

const ONRC_DATAGOV_PACKAGE_URL =
  'https://data.gov.ro/api/3/action/package_show?id=23742402-21db-4b9d-a535-07edf8a4a63c';
const ONRC_SHARD_COUNT = 256;
const ONRC_MAX_STALE_MS = 6 * 24 * 60 * 60 * 1000;

function fnv1a256(str = '') {
  let h = 0x811c9dc5;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h & (ONRC_SHARD_COUNT - 1);
}

function normalizeOnrcRegKey(raw = '') {
  return stripDiacritics(String(raw || ''))
    .trim()
    .toUpperCase()
    .replace(/\s+/g, '');
}

function normalizeNumericCuiKey(raw = '') {
  const d = String(raw || '').replace(/\D+/g, '').replace(/^0+/, '');
  return d.length >= 2 && d !== '0' ? d : '';
}

function cleanTsvField(val = '') {
  return String(val || '')
    .replace(/[\t\r\n]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function cleanOnrcWebsite(raw = '') {
  const s = cleanTsvField(raw);
  if (!s || /^(-|null|none|n\/a|na|nu e cazul|\.+)$/i.test(s)) return '';
  if (!/[a-z0-9-]+\.[a-z]{2,}/i.test(s)) return '';
  return s;
}

function parseOnrcRowSafe(line, sep, minCols = 2) {
  const parsed = splitDelimitedRow(line, sep);
  if (parsed.length >= minCols) return parsed;
  if (line.includes(sep)) {
    return line.split(sep).map((c) => c.trim().replace(/^"+|"+$/g, ''));
  }
  return parsed;
}

async function streamUrlLines(url, onLine) {
  const ac = new AbortController();
  let idleTimer = null;
  const resetIdle = () => {
    if (idleTimer) clearTimeout(idleTimer);
    idleTimer = setTimeout(() => ac.abort(new Error(`Timeout flux ONRC: ${url}`)), 45_000);
  };
  resetIdle();
  try {
    const res = await fetch(url, {
      headers: { Accept: 'text/csv,text/plain,*/*' },
      signal: ac.signal,
    });
    if (!res.ok || !res.body) {
      throw new Error(`HTTP ${res.status} la descărcarea ${url}`);
    }
    const reader = res.body.getReader();
    const decoder = new TextDecoder('utf-8');
    let carry = '';
    while (true) {
      const { value, done } = await reader.read();
      resetIdle();
      if (done) break;
      carry += decoder.decode(value, { stream: true });
      let start = 0;
      let nlIdx = carry.indexOf('\n', start);
      while (nlIdx !== -1) {
        let line = carry.slice(start, nlIdx);
        if (line.endsWith('\r')) line = line.slice(0, -1);
        if (line.length > 0) onLine(line);
        start = nlIdx + 1;
        nlIdx = carry.indexOf('\n', start);
      }
      if (start > 0) carry = carry.slice(start);
    }
    carry += decoder.decode();
    if (carry.endsWith('\r')) carry = carry.slice(0, -1);
    if (carry.trim().length > 0) onLine(carry);
  } finally {
    if (idleTimer) clearTimeout(idleTimer);
  }
}

function createBucketWriter(dirPath) {
  fs.mkdirSync(dirPath, { recursive: true });
  const pending = Array.from({ length: ONRC_SHARD_COUNT }, () => []);
  const flushBucket = (b) => {
    const arr = pending[b];
    if (!arr || arr.length === 0) return;
    fs.appendFileSync(path.join(dirPath, `${b}.tsv`), arr.join('\n') + '\n', 'utf8');
    arr.length = 0;
  };
  return {
    push(bucketIdx, line) {
      const b = bucketIdx & (ONRC_SHARD_COUNT - 1);
      pending[b].push(line);
      if (pending[b].length >= 256) flushBucket(b);
    },
    flushAll() {
      for (let b = 0; b < ONRC_SHARD_COUNT; b++) flushBucket(b);
    },
  };
}

function isStaticExcludedOnrcRole(role = '') {
  return /\b(cenzor|auditor|supleant|curator)\b/i.test(stripDiacritics(role));
}

function scoreOnrcRolePriority(role = '') {
  const norm = stripDiacritics(role).toLowerCase();
  if (/administrator|gerant|presedinte/.test(norm)) return 1;
  if (/director/.test(norm)) return 2;
  if (/reprezentant|imputernicit|asociat/.test(norm)) return 3;
  if (/lichidator/.test(norm)) return 9;
  return 5;
}

function resolveOnrcShardsDir(dataDir) {
  if (!dataDir) return '';
  const localShards = path.join(dataDir, 'onrc-shards');
  if (fs.existsSync(path.join(localShards, 'manifest.json'))) return localShards;
  const resolvedTmp = path.resolve(os.tmpdir());
  const resolvedData = path.resolve(dataDir);
  if (!resolvedData.startsWith(resolvedTmp + path.sep) && resolvedData !== resolvedTmp) {
    const sharedShards = path.join(process.cwd(), '.data', 'tms-data', 'onrc-shards');
    if (fs.existsSync(path.join(sharedShards, 'manifest.json'))) return sharedShards;
  }
  return localShards;
}

export function getOnrcSyncStatus(dataDir) {
  const liveProgress = globalThis.__sferleOnrcSyncProgress || null;
  if (!dataDir) {
    return {
      ready: false,
      syncing: Boolean(globalThis.__sferleOnrcSyncPromise),
      firmsCount: 0,
      firmsWithAdminCount: 0,
      updatedAt: '',
      sourceModified: '',
      progress: liveProgress,
    };
  }
  const shardsDir = resolveOnrcShardsDir(dataDir);
  const manifestPath = path.join(shardsDir, 'manifest.json');
  let manifest = null;
  try {
    if (fs.existsSync(manifestPath)) {
      manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
    }
  } catch {
    manifest = null;
  }
  return {
    ready: Boolean(manifest?.firmsCount > 0),
    syncing: Boolean(globalThis.__sferleOnrcSyncPromise),
    firmsCount: Number(manifest?.firmsCount || 0),
    repsCount: Number(manifest?.repsCount || 0),
    firmsWithAdminCount: Number(manifest?.firmsWithAdminCount || 0),
    updatedAt: String(manifest?.updatedAt || ''),
    sourceModified: String(manifest?.sourceModified || ''),
    progress: liveProgress,
  };
}

export async function syncOnrcFromDataGovRo(dataDir, { force = false } = {}) {
  if (!dataDir) return { ok: false, error: 'dataDir lipsește.' };
  if (globalThis.__sferleOnrcSyncPromise) {
    return globalThis.__sferleOnrcSyncPromise;
  }

  const runPromise = (async () => {
    const t0 = Date.now();
    const shardsDir = path.join(dataDir, 'onrc-shards');
    const existingManifestPath = path.join(shardsDir, 'manifest.json');
    const setProgress = (phase, extra = {}) => {
      globalThis.__sferleOnrcSyncProgress = {
        phase,
        startedAt: new Date(t0).toISOString(),
        ...extra,
      };
    };

    try {
      setProgress('checking_metadata');
      const pkgRes = await fetch(ONRC_DATAGOV_PACKAGE_URL, {
        headers: { Accept: 'application/json' },
        signal: AbortSignal.timeout(20_000),
      });
      if (!pkgRes.ok) {
        throw new Error(`data.gov.ro CKAN HTTP ${pkgRes.status}`);
      }
      const pkgJson = await pkgRes.json();
      const resources = Array.isArray(pkgJson?.result?.resources) ? pkgJson.result.resources : [];
      const findRes = (re) =>
        resources.find((r) => re.test(String(r?.name || '')) || re.test(String(r?.url || '')));

      const firmeRes = findRes(/od_firme/i);
      const repLegRes = findRes(/od_reprezentanti_legali/i);
      const repIfRes = findRes(/od_reprezentanti_if/i);
      if (!firmeRes?.url || !repLegRes?.url) {
        throw new Error('Resursele OD_FIRME.CSV / OD_REPREZENTANTI_LEGALI.CSV nu au fost găsite pe data.gov.ro.');
      }

      const sourceModified = String(firmeRes.last_modified || repLegRes.last_modified || '').trim();
      if (!force && fs.existsSync(existingManifestPath)) {
        try {
          const prev = JSON.parse(fs.readFileSync(existingManifestPath, 'utf8'));
          const ageMs = Date.now() - Date.parse(prev?.updatedAt || '');
          const shard0Ok = fs.existsSync(path.join(shardsDir, '0.tsv'));
          if (
            shard0Ok &&
            prev?.firmsCount > 0 &&
            ((sourceModified && prev.sourceModified === sourceModified) || ageMs < ONRC_MAX_STALE_MS)
          ) {
            return {
              ok: true,
              skipped: true,
              reason: 'already_up_to_date',
              ...prev,
            };
          }
        } catch {
          // Ignore malformed old manifest and rebuild shards
        }
      }

      const tmpRoot = path.join(dataDir, `onrc-sync-${process.pid}-${Date.now()}`);
      const repBucketsDir = path.join(tmpRoot, 'rep');
      const firmeBucketsDir = path.join(tmpRoot, 'firme');
      const outShardsTmpDir = path.join(tmpRoot, 'out');
      fs.mkdirSync(tmpRoot, { recursive: true });

      try {
        // Pass 1: Stream OD_REPREZENTANTI_LEGALI.CSV + OD_REPREZENTANTI_IF.CSV (~12 MB peak RAM)
        const repWriter = createBucketWriter(repBucketsDir);
        let repsCount = 0;

        const streamRepsDataset = async (resUrl, label) => {
          setProgress('streaming_representatives', { file: label, repsCount });
          let sep = '^';
          let regCol = -1;
          let nameCol = -1;
          let roleCol = -1;
          let powersCol = -1;
          let lineNo = 0;
          await streamUrlLines(resUrl, (rawLine) => {
            const line = lineNo === 0 ? rawLine.replace(/^\uFEFF/, '') : rawLine;
            if (lineNo === 0) {
              lineNo++;
              sep = detectCsvDelimiter(line);
              const headers = splitDelimitedRow(line, sep).map((h) =>
                stripDiacritics(h).toUpperCase().replace(/[^A-Z0-9]+/g, '_')
              );
              regCol = headers.findIndex((h) => h === 'COD_INMATRICULARE' || h.includes('INMATRICULARE'));
              nameCol = headers.findIndex(
                (h) =>
                  h === 'PERSOANA_IMPUTERNICITA' ||
                  h === 'NUME' ||
                  h.includes('PERSOANA') ||
                  h.includes('REPREZENTANT') ||
                  h.includes('ADMINISTRATOR')
              );
              roleCol = headers.findIndex((h) => h === 'CALITATE' || h.includes('FUNCTIE') || h.includes('ROL'));
              powersCol = headers.findIndex((h) => h === 'TIP_EXERCITARE_PUTERI');
              return;
            }
            lineNo++;
            if (regCol < 0 || nameCol < 0) return;
            const cols = parseOnrcRowSafe(line, sep, Math.max(regCol, nameCol) + 1);
            const regKey = normalizeOnrcRegKey(cols[regCol]);
            const person = cleanTsvField(cols[nameCol]);
            if (!regKey || !person) return;
            const rawRole = roleCol >= 0 ? cleanTsvField(cols[roleCol]) : '';
            const powers = powersCol >= 0 ? cleanTsvField(cols[powersCol]) : '';
            if (isStaticExcludedOnrcRole(rawRole)) return;
            const roleFormatted =
              rawRole && powers
                ? `${rawRole} (${powers})`
                : rawRole || 'Reprezentant legal';
            repWriter.push(fnv1a256(regKey), `${regKey}\t${person}\t${cleanTsvField(roleFormatted)}`);
            repsCount++;
            if (repsCount % 250_000 === 0) {
              setProgress('streaming_representatives', { file: label, repsCount });
            }
          });
        };

        await streamRepsDataset(repLegRes.url, 'OD_REPREZENTANTI_LEGALI.CSV');
        if (repIfRes?.url) {
          await streamRepsDataset(repIfRes.url, 'OD_REPREZENTANTI_IF.CSV');
        }
        repWriter.flushAll();

        // Pass 2: Stream OD_FIRME.CSV into matching buckets keyed by COD_INMATRICULARE
        setProgress('streaming_firms', { repsCount, firmsCount: 0 });
        const firmeWriter = createBucketWriter(firmeBucketsDir);
        let firmsCount = 0;
        {
          let sep = '^';
          let lineNo = 0;
          let cuiCol = -1;
          let nameCol = -1;
          let regCol = -1;
          let euidCol = -1;
          let webCol = -1;
          await streamUrlLines(firmeRes.url, (rawLine) => {
            const line = lineNo === 0 ? rawLine.replace(/^\uFEFF/, '') : rawLine;
            if (lineNo === 0) {
              lineNo++;
              sep = detectCsvDelimiter(line);
              const headers = splitDelimitedRow(line, sep).map((h) =>
                stripDiacritics(h).toUpperCase().replace(/[^A-Z0-9]+/g, '_')
              );
              cuiCol = headers.findIndex((h) => h === 'CUI' || h === 'COD_UNIC' || h === 'CIF');
              nameCol = headers.findIndex((h) => h === 'DENUMIRE' || h.includes('DENUMIRE'));
              regCol = headers.findIndex((h) => h === 'COD_INMATRICULARE' || h.includes('INMATRICULARE'));
              euidCol = headers.findIndex((h) => h === 'EUID');
              webCol = headers.findIndex((h) => h === 'WEB' || h === 'WEBSITE');
              return;
            }
            lineNo++;
            if (cuiCol < 0 || regCol < 0) return;
            const cols = parseOnrcRowSafe(line, sep, Math.max(cuiCol, regCol) + 1);
            const cui = normalizeNumericCuiKey(cols[cuiCol]);
            const regRaw = cleanTsvField(cols[regCol]);
            const regKey = normalizeOnrcRegKey(regRaw);
            if (!cui || !regKey) return;
            const name = nameCol >= 0 ? cleanTsvField(cols[nameCol]) : '';
            const euid = euidCol >= 0 ? cleanTsvField(cols[euidCol]) : '';
            const web = webCol >= 0 ? cleanOnrcWebsite(cols[webCol]) : '';
            firmeWriter.push(fnv1a256(regKey), `${regKey}\t${cui}\t${name}\t${regRaw}\t${web}\t${euid}`);
            firmsCount++;
            if (firmsCount % 250_000 === 0) {
              setProgress('streaming_firms', { repsCount, firmsCount });
            }
          });
        }
        firmeWriter.flushAll();

        // Pass 3: Bucket-by-bucket hash join on COD_INMATRICULARE -> 256 CUI-indexed shards
        setProgress('joining_shards', { repsCount, firmsCount, bucket: 0 });
        const outWriter = createBucketWriter(outShardsTmpDir);
        let firmsWithAdminCount = 0;

        for (let b = 0; b < ONRC_SHARD_COUNT; b++) {
          const repPath = path.join(repBucketsDir, `${b}.tsv`);
          const firmPath = path.join(firmeBucketsDir, `${b}.tsv`);
          const repByReg = new Map();
          if (fs.existsSync(repPath)) {
            const repText = fs.readFileSync(repPath, 'utf8');
            for (const line of repText.split('\n')) {
              if (!line) continue;
              const t1 = line.indexOf('\t');
              if (t1 < 0) continue;
              const t2 = line.indexOf('\t', t1 + 1);
              if (t2 < 0) continue;
              const regKey = line.slice(0, t1);
              const person = line.slice(t1 + 1, t2);
              const role = line.slice(t2 + 1);
              if (!person) continue;
              let arr = repByReg.get(regKey);
              if (!arr) {
                arr = [];
                repByReg.set(regKey, arr);
              }
              const normP = stripDiacritics(person).toUpperCase();
              if (!arr.some((x) => x.normP === normP)) {
                arr.push({ normP, person, role, prio: scoreOnrcRolePriority(role) });
              }
            }
            fs.rmSync(repPath, { force: true });
          }

          if (fs.existsSync(firmPath)) {
            const firmText = fs.readFileSync(firmPath, 'utf8');
            for (const line of firmText.split('\n')) {
              if (!line) continue;
              const parts = line.split('\t');
              if (parts.length < 4) continue;
              const [regKey, cui, name, regRaw, web = '', euid = ''] = parts;
              const reps = repByReg.get(regKey);
              let repsSerialized = '';
              if (reps && reps.length > 0) {
                reps.sort((a, z) => a.prio - z.prio);
                firmsWithAdminCount++;
                repsSerialized = reps
                  .slice(0, 12)
                  .map((r) => `${r.person.replace(/;;|::/g, ' ')}::${r.role.replace(/;;|::/g, ' ')}`)
                  .join(';;');
              }
              const cuiShard = Number(cui.slice(-4)) % ONRC_SHARD_COUNT;
              outWriter.push(cuiShard, `${cui}\t${name}\t${regRaw}\t${web}\t${euid}\t${repsSerialized}`);
            }
            fs.rmSync(firmPath, { force: true });
          }

          if (b % 32 === 0) {
            setProgress('joining_shards', { repsCount, firmsCount, bucket: b });
          }
        }
        outWriter.flushAll();

        const manifest = {
          updatedAt: new Date().toISOString(),
          sourceModified,
          firmsCount,
          repsCount,
          firmsWithAdminCount,
          durationMs: Date.now() - t0,
          shards: ONRC_SHARD_COUNT,
        };
        fs.writeFileSync(path.join(outShardsTmpDir, 'manifest.json'), JSON.stringify(manifest, null, 2), 'utf8');

        const backupDir = `${shardsDir}.old-${process.pid}`;
        if (fs.existsSync(shardsDir)) {
          fs.renameSync(shardsDir, backupDir);
        }
        fs.mkdirSync(path.dirname(shardsDir), { recursive: true });
        fs.renameSync(outShardsTmpDir, shardsDir);
        if (fs.existsSync(backupDir)) {
          fs.rmSync(backupDir, { recursive: true, force: true });
        }

        return { ok: true, skipped: false, ...manifest };
      } finally {
        fs.rmSync(tmpRoot, { recursive: true, force: true });
      }
    } finally {
      globalThis.__sferleOnrcSyncProgress = null;
      globalThis.__sferleOnrcSyncPromise = null;
    }
  })();

  globalThis.__sferleOnrcSyncPromise = runPromise;
  return runPromise;
}

export function ensureOnrcSyncInBackground(dataDir) {
  if (!dataDir) return;
  const resolvedTmp = path.resolve(os.tmpdir());
  const resolvedData = path.resolve(dataDir);
  if (resolvedData.startsWith(resolvedTmp + path.sep) || resolvedData === resolvedTmp) return;
  if (/pw_/i.test(resolvedData)) return;
  const status = getOnrcSyncStatus(dataDir);
  const ageMs = status.updatedAt ? Date.now() - Date.parse(status.updatedAt) : Infinity;
  if (!status.ready || ageMs > ONRC_MAX_STALE_MS) {
    setTimeout(() => {
      syncOnrcFromDataGovRo(dataDir, { force: false }).catch(() => {});
    }, 3000);
  }
}

export function lookupOnrcLocalCache(dataDir, numericCui) {
  const cuiNorm = normalizeNumericCuiKey(numericCui);
  if (!dataDir || !cuiNorm) return null;

  let manualHit = null;
  try {
    const cacheFile = path.join(dataDir, 'onrc-local-cache.json');
    if (fs.existsSync(cacheFile)) {
      const parsed = JSON.parse(fs.readFileSync(cacheFile, 'utf8'));
      manualHit = parsed?.byCui?.[String(numericCui)] || parsed?.byCui?.[cuiNorm] || null;
    }
  } catch {
    manualHit = null;
  }

  let shardHit = null;
  try {
    const shardsDir = resolveOnrcShardsDir(dataDir);
    const shardIdx = Number(cuiNorm.slice(-4)) % ONRC_SHARD_COUNT;
    const shardPath = path.join(shardsDir, `${shardIdx}.tsv`);
    if (fs.existsSync(shardPath)) {
      const raw = fs.readFileSync(shardPath, 'utf8');
      const needle = `\n${cuiNorm}\t`;
      let rowLine = '';
      if (raw.startsWith(`${cuiNorm}\t`)) {
        const end = raw.indexOf('\n');
        rowLine = end === -1 ? raw : raw.slice(0, end);
      } else {
        const pos = raw.indexOf(needle);
        if (pos !== -1) {
          const start = pos + 1;
          const end = raw.indexOf('\n', start);
          rowLine = end === -1 ? raw.slice(start) : raw.slice(start, end);
        }
      }
      if (rowLine) {
        const [, denumire = '', nrRegCom = '', website = '', euid = '', repsRaw = ''] = rowLine.split('\t');
        const administrators = repsRaw
          ? repsRaw
              .split(';;')
              .map((entry) => {
                const sepIdx = entry.indexOf('::');
                const personName = (sepIdx >= 0 ? entry.slice(0, sepIdx) : entry).trim();
                const role = (sepIdx >= 0 ? entry.slice(sepIdx + 2) : 'Reprezentant legal').trim();
                const normP = stripDiacritics(personName).toUpperCase();
                if (
                  !personName ||
                  /^(-|NULL|N\/A|FARA REPREZENTANT|NU E CAZUL)$/i.test(normP)
                ) {
                  return null;
                }
                return {
                  name: personName,
                  role: role || 'Reprezentant legal',
                  status: 'activ',
                  source: 'ONRC Open Data (data.gov.ro)',
                };
              })
              .filter(Boolean)
          : [];
        shardHit = {
          denumire,
          nrRegCom,
          euid,
          website: website || '',
          administrators,
          shareholders: [],
          source: 'onrc-shards',
        };
      }
    }
  } catch {
    shardHit = null;
  }

  if (!manualHit && !shardHit) return null;
  if (manualHit && !shardHit) return manualHit;
  if (shardHit && !manualHit) return shardHit;

  const adminSeen = new Set();
  const mergedAdmins = [];
  for (const a of [...(manualHit.administrators || []), ...(shardHit.administrators || [])]) {
    const key = stripDiacritics(String(a?.name || '')).toUpperCase();
    if (!key || adminSeen.has(key)) continue;
    adminSeen.add(key);
    mergedAdmins.push(a);
  }
  return {
    denumire: manualHit.denumire || shardHit.denumire || '',
    nrRegCom: manualHit.nrRegCom || shardHit.nrRegCom || '',
    euid: manualHit.euid || shardHit.euid || '',
    website: manualHit.website || shardHit.website || '',
    administrators: mergedAdmins,
    shareholders: manualHit.shareholders || [],
    source: 'merged-onrc',
  };
}

async function fetchConfiguredCommercialProviders({ numericCui, secrets, anafOnly = false }) {
  const administrators = [];
  const shareholders = [];
  const bpiEvents = [];
  let fiscalDebts = null;
  let externalRisk = null;
  let firmeApiCompany = null;
  let openApiBilantYears = [];
  let commercialContact = null;
  const sourceStatuses = [];

  const firmeApiKey = String(secrets?.firmeApiKey || process.env.FIRMEAPI_KEY || '').trim();
  const openApiRoKey = String(secrets?.openApiRoKey || process.env.OPENAPI_RO_KEY || '').trim();
  const termeneUser = String(secrets?.termeneUser || process.env.TERMENE_API_USER || '').trim();
  const termenePass = String(secrets?.termenePass || process.env.TERMENE_API_PASS || '').trim();
  const termeneSchemaKey = String(secrets?.termeneSchemaKey || process.env.TERMENE_SCHEMA_KEY || '').trim();
  const infoCuiKey = String(secrets?.infoCuiKey || process.env.INFOCUI_API_KEY || '').trim();

  if (!numericCui) {
    return {
      administrators,
      shareholders,
      bpiEvents,
      fiscalDebts,
      externalRisk,
      firmeApiCompany,
      openApiBilantYears,
      commercialContact,
      sourceStatuses,
    };
  }

  // 1. FirmeAPI.ro (Respectă limita de 1 cerere / secundă pe planul Free; cache 30s previne 429 în Phase 1 -> Phase 2)
  if (firmeApiKey) {
    const t0 = Date.now();
    try {
      const firmeCache = (globalThis.__sferleFirmeApiCache ||= new Map());
      const freePlanSet = (globalThis.__sferleFirmeApiFreeKeys ||= new Set());
      const fCacheKey = `${numericCui}:${anafOnly ? 'fast' : 'full'}`;
      const cachedFirme = firmeCache.get(fCacheKey) || (!anafOnly ? null : firmeCache.get(`${numericCui}:full`));
      if (cachedFirme && Date.now() - cachedFirme.ts < 30_000) {
        firmeApiCompany = cachedFirme.firmeApiCompany;
        administrators.push(...(cachedFirme.administrators || []));
        shareholders.push(...(cachedFirme.shareholders || []));
        bpiEvents.push(...(cachedFirme.bpiEvents || []));
        if (cachedFirme.commercialContact) {
          commercialContact = {
            phone: cachedFirme.commercialContact.phone || commercialContact?.phone || '',
            email: cachedFirme.commercialContact.email || commercialContact?.email || '',
            website: cachedFirme.commercialContact.website || commercialContact?.website || '',
          };
        }
        sourceStatuses.push(cachedFirme.sourceStatus);
      } else {
        const throttleWait = async () => {
          const prevAt = Number(globalThis.__sferleLastFirmeApiAt || 0);
          const waitMs = Math.max(0, 1120 - (Date.now() - prevAt));
          if (waitMs > 0) await new Promise((r) => setTimeout(r, waitMs));
          globalThis.__sferleLastFirmeApiAt = Date.now();
        };

        const fHeaders = { 'X-API-KEY': firmeApiKey, Accept: 'application/json' };
        await throttleWait();
        const firmaRes = await fetch(`https://www.firmeapi.ro/api/v1/firma/${numericCui}`, {
          headers: fHeaders,
          signal: AbortSignal.timeout(7000),
        });
        const firmaJson = firmaRes.ok ? await firmaRes.json().catch(() => null) : null;
        const fd = firmaJson?.data;
        let localFirmeContact = null;
        if (fd && fd.denumire) {
          const sed = fd.adresa_sediu_social || {};
          const firmaTel = String(
            fd.telefon || (Array.isArray(fd.telefoane) ? fd.telefoane[0] : '') || ''
          ).trim();
          const firmaEmail = String(
            fd.email || (Array.isArray(fd.emailuri) ? fd.emailuri[0] : '') || ''
          ).trim();
          const firmaWeb = String(
            fd.website || fd.web || (Array.isArray(fd.websiteuri) ? fd.websiteuri[0] : '') || ''
          ).trim();
          if (firmaTel || firmaEmail || firmaWeb) {
            localFirmeContact = { phone: firmaTel, email: firmaEmail, website: firmaWeb };
            commercialContact = {
              phone: commercialContact?.phone || firmaTel || '',
              email: commercialContact?.email || firmaEmail || '',
              website: commercialContact?.website || firmaWeb || '',
            };
          }
          firmeApiCompany = {
            denumire: String(fd.denumire || '').trim(),
            cui: String(fd.cui || numericCui),
            nrRegCom: String(fd.nr_reg_com || '').trim(),
            codCaen: String(fd.cod_caen || '').trim(),
            stareInregistrare: String(fd.stare || '').trim(),
            dataInregistrare: String(fd.data_inregistrare || '').trim(),
            telefon: firmaTel,
            email: firmaEmail,
            website: firmaWeb,
            fax: String(fd.fax || '').trim(),
            adresaCompleta: String(fd.adresa || '').trim(),
            judet: String(sed.judet || '').trim(),
            localitate: String(sed.localitate || '').trim(),
            codPostal: String(sed.cod_postal || fd.cod_postal || '').trim(),
            organFiscal: String(fd.organ_fiscal || '').trim(),
            formaJuridica: String(fd.forma_juridica || '').trim(),
            formaProprietate: String(fd.forma_de_proprietate || '').trim(),
            roEFactura: typeof fd.e_factura === 'boolean' ? fd.e_factura : null,
            platitorTva: typeof fd.tva?.platitor === 'boolean' ? fd.tva.platitor : null,
            perioadeTva: Array.isArray(fd.tva?.perioade)
              ? fd.tva.perioade.map((p) => ({
                  start: String(p.data_inceput_ScpTVA || ''),
                  end: String(p.data_sfarsit_ScpTVA || ''),
                  annulment: String(p.data_anul_imp_ScpTVA || ''),
                  message: String(p.mesaj_ScpTVA || ''),
                }))
              : [],
            inactivFiscal: typeof fd.status_inactiv?.inactiv === 'boolean' ? fd.status_inactiv.inactiv : null,
            dataInactivare: String(fd.status_inactiv?.data_inactivare || ''),
            dataReactivare: String(fd.status_inactiv?.data_reactivare || ''),
            dataRadiere: String(fd.status_inactiv?.data_radiere || ''),
          };
        }

        const keyHash = firmeApiKey.slice(-10);
        let adminEndpointNote = freePlanSet.has(keyHash)
          ? 'Date firmă + istoric TVA OK (plan gratuit FirmeAPI; /administratori și /datecontact necesită plan plătit)'
          : '';
        const localFirmeAdmins = [];
        const localFirmeShareholders = [];
        const localFirmeBpi = [];

        if (!anafOnly && firmaRes.ok && !freePlanSet.has(keyHash)) {
          await throttleWait();
          const admRes = await fetch(`https://www.firmeapi.ro/api/v1/administratori/${numericCui}`, {
            headers: fHeaders,
            signal: AbortSignal.timeout(7000),
          });
          const admJson = await admRes.json().catch(() => null);
          if (admRes.ok && admJson) {
            const admRows = admJson?.data?.administratori || admJson?.administratori || (Array.isArray(admJson?.data) ? admJson.data : []);
            if (Array.isArray(admRows)) {
              for (const a of admRows) {
                if (!a) continue;
                const fullName = String(
                  a.nume_complet ||
                    [a.nume, a.prenume].filter(Boolean).join(' ') ||
                    a.nume ||
                    a.denumire ||
                    ''
                ).trim();
                if (fullName) {
                  localFirmeAdmins.push({
                    name: fullName,
                    role: String(a.functie || a.calitate || 'Administrator'),
                    since: String(a.data_inceput || a.data_numire || ''),
                    status: String(a.stare || 'activ'),
                    source: 'FirmeAPI.ro (ONRC)',
                    otherCompaniesCount: Array.isArray(a.alte_firme) ? a.alte_firme.length : null,
                  });
                }
              }
            }

            // Documentat în FirmeAPI Docs: /api/v1/datecontact/{cui} (Telefon, Email, Website)
            await throttleWait();
            const dcRes = await fetch(`https://www.firmeapi.ro/api/v1/datecontact/${numericCui}`, {
              headers: fHeaders,
              signal: AbortSignal.timeout(7000),
            });
            const dcJson = dcRes.ok ? await dcRes.json().catch(() => null) : null;
            const dcd = dcJson?.data || dcJson || {};
            const dcPhone = String(
              dcd.telefon || (Array.isArray(dcd.telefoane) ? dcd.telefoane[0] : '') || ''
            ).trim();
            const dcEmail = String(
              dcd.email || (Array.isArray(dcd.emailuri) ? dcd.emailuri[0] : '') || ''
            ).trim();
            const dcWeb = String(
              dcd.website || dcd.web || (Array.isArray(dcd.websiteuri) ? dcd.websiteuri[0] : '') || ''
            ).trim();
            if (dcPhone || dcEmail || dcWeb) {
              localFirmeContact = {
                phone: localFirmeContact?.phone || dcPhone,
                email: localFirmeContact?.email || dcEmail,
                website: localFirmeContact?.website || dcWeb,
              };
              commercialContact = {
                phone: commercialContact?.phone || dcPhone,
                email: commercialContact?.email || dcEmail,
                website: commercialContact?.website || dcWeb,
              };
            }

            // Documentat în FirmeAPI Docs: /api/v1/actionari/{cui}
            await throttleWait();
            const actRes = await fetch(`https://www.firmeapi.ro/api/v1/actionari/${numericCui}`, {
              headers: fHeaders,
              signal: AbortSignal.timeout(7000),
            });
            const actJson = actRes.ok ? await actRes.json().catch(() => null) : null;
            const actRows = actJson?.data?.actionari || actJson?.actionari || (Array.isArray(actJson?.data) ? actJson.data : []);
            if (Array.isArray(actRows)) {
              for (const sh of actRows) {
                if (!sh) continue;
                const shName = String(sh.nume || sh.denumire || sh.nume_complet || '').trim();
                const pct = parseFloat(String(sh.cota_participare ?? sh.procent ?? ''));
                if (shName) {
                  localFirmeShareholders.push({
                    name: shName,
                    role: String(sh.calitate || sh.tip || 'Asociat / Acționar'),
                    ownershipPct: Number.isFinite(pct) ? pct : null,
                    source: 'FirmeAPI.ro (Acționari)',
                  });
                }
              }
            }

            await throttleWait();
            const bpiRes = await fetch(`https://www.firmeapi.ro/api/v1/bpi/evenimente/${numericCui}`, {
              headers: fHeaders,
              signal: AbortSignal.timeout(7000),
            });
            const bpiJson = bpiRes.ok ? await bpiRes.json().catch(() => null) : null;
            const evRows = bpiJson?.evenimente || bpiJson?.data?.evenimente || [];
            if (Array.isArray(evRows)) {
              for (const ev of evRows) {
                localFirmeBpi.push({
                  numarBpi: String(ev.numar_bpi || ''),
                  dataPublicare: String(ev.data_publicare || ''),
                  titlu: String(ev.titlu || ev.tip_act || ''),
                  stadiuProcedura: String(ev.stadiu_procedura || ''),
                  practician: String(ev.practician_insolventa || ''),
                  termenUrmator: String(ev.termen_urmator || ''),
                  extras: String(ev.extras || ''),
                });
              }
            }
            administrators.push(...localFirmeAdmins);
            shareholders.push(...localFirmeShareholders);
            bpiEvents.push(...localFirmeBpi);
            adminEndpointNote = `${localFirmeAdmins.length} administratori · ${localFirmeShareholders.length} asociați · ${localFirmeBpi.length} evenimente BPI`;
          } else if (admJson?.code === 'ENDPOINT_NOT_IN_FREE_PLAN') {
            freePlanSet.add(keyHash);
            adminEndpointNote = 'Date firmă + istoric TVA OK (plan gratuit FirmeAPI; /administratori și /datecontact necesită plan plătit)';
          }
        }

        const sourceStatus = {
          source: 'FirmeAPI.ro (Date Firmă & Istoric TVA)',
          status: firmeApiCompany ? 'OK' : firmaRes.ok || firmaRes.status === 404 ? 'EMPTY' : 'EROARE',
          latencyMs: Date.now() - t0,
          detail: firmeApiCompany
            ? `${firmeApiCompany.denumire} · ${adminEndpointNote || firmeApiCompany.nrRegCom || 'Verificat'}`
            : firmaRes.status === 404
              ? 'CUI negăsit în FirmeAPI.ro'
              : `HTTP ${firmaRes.status}`,
        };
        sourceStatuses.push(sourceStatus);
        if (firmaRes.ok) {
          firmeCache.set(fCacheKey, {
            ts: Date.now(),
            firmeApiCompany,
            administrators: localFirmeAdmins,
            shareholders: localFirmeShareholders,
            bpiEvents: localFirmeBpi,
            commercialContact: localFirmeContact,
            sourceStatus,
          });
        }
      }
    } catch (err) {
      sourceStatuses.push({
        source: 'FirmeAPI.ro (Date Firmă & Istoric TVA)',
        status: 'EROARE',
        latencyMs: Date.now() - t0,
        detail: err instanceof Error ? err.message : 'Eroare FirmeAPI.ro',
      });
    }
  } else {
    sourceStatuses.push({
      source: 'FirmeAPI.ro (Date Firmă & Istoric TVA)',
      status: 'OMIS',
      latencyMs: 0,
      detail: 'Opțional: adaugă FIRMEAPI_KEY în .env pentru fallback ONRC/TVA.',
    });
  }

  // 2. OpenAPI.ro (+ /balances fallback)
  if (openApiRoKey) {
    const t0 = Date.now();
    try {
      const [r, balRes] = await Promise.all([
        fetch(`https://api.openapi.ro/api/companies/${numericCui}`, {
          headers: { 'x-api-key': openApiRoKey, Accept: 'application/json' },
          signal: AbortSignal.timeout(7000),
        }),
        !anafOnly
          ? fetch(`https://api.openapi.ro/api/companies/${numericCui}/balances`, {
              headers: { 'x-api-key': openApiRoKey, Accept: 'application/json' },
              signal: AbortSignal.timeout(7000),
            }).catch(() => null)
          : Promise.resolve(null),
      ]);
      const j = r.ok ? await r.json().catch(() => null) : null;
      if (j && (j.telefon || j.phone || j.email || j.website)) {
        commercialContact = {
          phone: String(j.telefon || j.phone || '').trim(),
          email: String(j.email || '').trim(),
          website: String(j.website || '').trim(),
        };
      }
      const adms = j?.administrators || j?.administratori || [];
      if (Array.isArray(adms)) {
        for (const a of adms) {
          const n = typeof a === 'string' ? a : String(a?.name || a?.nume || '').trim();
          if (n) administrators.push({ name: n, role: 'Administrator', source: 'OpenAPI.ro' });
        }
      }
      if (balRes?.ok) {
        const bj = await balRes.json().catch(() => null);
        const rows = Array.isArray(bj) ? bj : Array.isArray(bj?.data) ? bj.data : [];
        openApiBilantYears = rows
          .map((item) => {
            const yr = Number(item.year || item.an);
            if (!Number.isFinite(yr)) return null;
            return {
              year: yr,
              caenCode: String(item.caen_code || item.caen || ''),
              caenDesc: String(item.caen_description || ''),
              turnoverRon: Number.isFinite(Number(item.turnover ?? item.cifra_afaceri_neta))
                ? Number(item.turnover ?? item.cifra_afaceri_neta)
                : null,
              revenueTotalRon: null,
              expensesTotalRon: null,
              netProfitRon: Number.isFinite(Number(item.net_profit ?? item.profit_net))
                ? Number(item.net_profit ?? item.profit_net)
                : null,
              debtsRon: Number.isFinite(Number(item.total_debts ?? item.datorii))
                ? Number(item.total_debts ?? item.datorii)
                : null,
              equityRon: null,
              employeesAvg: Number.isFinite(Number(item.employees ?? item.nr_mediu_salariati))
                ? Number(item.employees ?? item.nr_mediu_salariati)
                : null,
            };
          })
          .filter(Boolean)
          .sort((a, b) => b.year - a.year);
      }
      sourceStatuses.push({
        source: 'OpenAPI.ro (Companii & Bilanțuri)',
        status: r.ok ? 'OK' : 'EROARE',
        latencyMs: Date.now() - t0,
        detail: r.ok
          ? `Date preluate${openApiBilantYears.length > 0 ? ` · ${openApiBilantYears.length} bilanțuri` : ''}`
          : `HTTP ${r.status}`,
      });
    } catch (err) {
      sourceStatuses.push({
        source: 'OpenAPI.ro (Companii & Bilanțuri)',
        status: 'EROARE',
        latencyMs: Date.now() - t0,
        detail: err instanceof Error ? err.message : 'Eroare OpenAPI.ro',
      });
    }
  }

  // 3. Termene.ro V2
  if (termeneUser && termenePass) {
    const t0 = Date.now();
    try {
      const auth = Buffer.from(`${termeneUser}:${termenePass}`).toString('base64');
      const r = await fetch('https://api.termene.ro/v2', {
        method: 'POST',
        headers: { Authorization: `Basic ${auth}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ cui: Number(numericCui), ...(termeneSchemaKey ? { schemaKey: termeneSchemaKey } : {}) }),
        signal: AbortSignal.timeout(9000),
      });
      const j = r.ok ? await r.json().catch(() => null) : null;
      if (j) {
        if (Array.isArray(j.administratori)) {
          for (const a of j.administratori) {
            const n = [a.nume, a.prenume].filter(Boolean).join(' ').trim();
            if (n) administrators.push({ name: n, role: String(a.functie || 'Administrator'), source: 'Termene.ro V2' });
          }
        }
        if (Array.isArray(j.actionari)) {
          for (const sh of j.actionari) {
            const n = [sh.nume, sh.prenume].filter(Boolean).join(' ').trim();
            if (n) {
              shareholders.push({
                name: n,
                role: String(sh.functie || 'Asociat / Acționar'),
                ownershipPct: Number.isFinite(Number(sh.procentaj)) ? Number(sh.procentaj) : null,
                source: 'Termene.ro V2',
              });
            }
          }
        }
        if (j.risc_insolventa || j.scor_risc !== undefined) {
          externalRisk = {
            provider: 'Termene.ro',
            riskLevel: String(j.risc_insolventa || ''),
            riskScore: Number.isFinite(Number(j.scor_risc)) ? Number(j.scor_risc) : null,
          };
        }
      }
      sourceStatuses.push({
        source: 'Termene.ro V2',
        status: r.ok ? 'OK' : 'EROARE',
        latencyMs: Date.now() - t0,
        detail: r.ok ? `Risc extern + ${shareholders.length} asociați` : `HTTP ${r.status}`,
      });
    } catch (err) {
      sourceStatuses.push({
        source: 'Termene.ro V2',
        status: 'EROARE',
        latencyMs: Date.now() - t0,
        detail: err instanceof Error ? err.message : 'Eroare Termene.ro',
      });
    }
  }

  // 4. InfoCUI.ro (optional fallback)
  if (infoCuiKey) {
    const t0 = Date.now();
    try {
      const r = await fetch(
        `https://www.infocui.ro/system/api/data?cui=${encodeURIComponent(numericCui)}&key=${encodeURIComponent(infoCuiKey)}`,
        { signal: AbortSignal.timeout(7000) }
      );
      const j = r.ok ? await r.json().catch(() => null) : null;
      if (j && j.datorii !== undefined) {
        fiscalDebts = {
          checked: true,
          hasDebts: Number(j.datorii) > 0,
          summary: String(j.datorii),
          source: 'InfoCUI.ro',
        };
      }
      sourceStatuses.push({
        source: 'InfoCUI.ro',
        status: r.ok ? 'OK' : 'EROARE',
        latencyMs: Date.now() - t0,
        detail: r.ok ? 'Date fiscale InfoCUI' : `HTTP ${r.status}`,
      });
    } catch (err) {
      sourceStatuses.push({
        source: 'InfoCUI.ro',
        status: 'EROARE',
        latencyMs: Date.now() - t0,
        detail: err instanceof Error ? err.message : 'Eroare InfoCUI.ro',
      });
    }
  }

  return {
    administrators,
    shareholders,
    bpiEvents,
    fiscalDebts,
    externalRisk,
    firmeApiCompany,
    openApiBilantYears,
    commercialContact,
    sourceStatuses,
  };
}

export function computeClientRiskRating({
  countryCode,
  anafGeneral,
  anafBilantYears,
  justRo,
  vies,
  gleif,
  euRegistry,
  bpiEvents,
  externalRisk,
  internalInvoices = [],
}) {
  let score = 74;
  const factors = [];

  // 1. ANAF Fiscal & Registration Factors (for RO)
  if (countryCode === 'RO') {
    if (anafGeneral?.found) {
      if (anafGeneral.inactivFiscal || anafGeneral.dataRadiere) {
        score -= 55;
        factors.push({
          id: 'anaf-inactive',
          category: 'ANAF',
          impact: 'CRITIC',
          pointsDelta: -55,
          title: anafGeneral.dataRadiere ? 'Firmă RADIATĂ la ANAF' : 'Contribuabil INACTIV fiscal',
          detail: anafGeneral.dataRadiere
            ? `Data radierii: ${anafGeneral.dataRadiere}`
            : `Inactivat la ${anafGeneral.dataInactivare || 'ANAF'}. Codul de TVA nu este valid pentru deducere!`,
        });
      } else {
        score += 6;
        factors.push({
          id: 'anaf-active',
          category: 'ANAF',
          impact: 'POZITIV',
          pointsDelta: +6,
          title: 'Firmă activă în Registrul ANAF',
          detail: anafGeneral.stareInregistrare || 'Activă fiscal, fără inactivare/radiere',
        });
      }

      if (anafGeneral.platitorTva === true) {
        score += 3;
        factors.push({
          id: 'anaf-tva',
          category: 'ANAF',
          impact: 'POZITIV',
          pointsDelta: +3,
          title: 'Plătitor de TVA activ',
          detail: anafGeneral.tvaLaIncasare ? 'Aplică TVA la încasare (RTVAI).' : 'TVA normal art. 316 Cod Fiscal.',
        });
      }

      if (anafGeneral.roEFactura) {
        score += 3;
        factors.push({
          id: 'anaf-efactura',
          category: 'ANAF',
          impact: 'POZITIV',
          pointsDelta: +3,
          title: 'Înscris în Registrul RO e-Factura',
          detail: 'Confirmare oficială ANAF RO e-Factura.',
        });
      }

      if (anafGeneral.dataInregistrare) {
        const regYear = parseInt(anafGeneral.dataInregistrare.slice(0, 4), 10);
        const ageYears = Number.isFinite(regYear) ? new Date().getFullYear() - regYear : 0;
        if (ageYears >= 5) {
          score += 6;
          factors.push({
            id: 'anaf-age-senior',
            category: 'ANAF',
            impact: 'POZITIV',
            pointsDelta: +6,
            title: `Vechime solidă: ~${ageYears} ani`,
            detail: `Înființată la ${anafGeneral.dataInregistrare} (${anafGeneral.nrRegCom || 'ONRC'}).`,
          });
        } else if (ageYears < 1) {
          score -= 10;
          factors.push({
            id: 'anaf-age-new',
            category: 'ANAF',
            impact: 'ATENȚIE',
            pointsDelta: -10,
            title: 'Firmă nou-înființată (< 1 an)',
            detail: 'Istoric operațional scurt; recomandăm avans sau plată la termen scurt.',
          });
        }
      }
    } else if (anafGeneral && anafGeneral.found === false) {
      score -= 12;
      factors.push({
        id: 'anaf-not-found',
        category: 'ANAF',
        impact: 'ATENȚIE',
        pointsDelta: -12,
        title: 'CUI neidentificat în Registrul Public ANAF v9',
        detail: 'Verifică dacă CUI-ul introdus în baza de clienți este exact și fără cifre de test.',
      });
    }
  }

  // 2. EU VIES & GLEIF Factors
  if (vies?.checked) {
    if (vies.valid === true) {
      score += 8;
      factors.push({
        id: 'vies-valid',
        category: 'VIES / UE',
        impact: 'POZITIV',
        pointsDelta: +8,
        title: `Cod VAT ${vies.countryCode}${vies.vatNumber} VALID în EU VIES`,
        detail: `Eligibil facturare intracomunitară (taxare inversă 0% TVA). ${vies.name ? `Denumire: ${vies.name}` : ''}`,
      });
    } else if (vies.valid === false) {
      score -= 22;
      factors.push({
        id: 'vies-invalid',
        category: 'VIES / UE',
        impact: 'CRITIC',
        pointsDelta: -22,
        title: `Cod VAT ${vies.countryCode}${vies.vatNumber} INVALID în EU VIES`,
        detail: 'Codul nu este activ în registrul european VIES; risc fiscal la emiterea facturii fără TVA!',
      });
    }
  }

  if (gleif?.found) {
    score += 5;
    factors.push({
      id: 'gleif-lei',
      category: 'VIES / UE',
      impact: 'POZITIV',
      pointsDelta: +5,
      title: `Identificator global GLEIF LEI (${gleif.status})`,
      detail: `${gleif.legalName} · Cod LEI: ${gleif.leiCode} (${gleif.country}).`,
    });
  }

  if (euRegistry?.legalName) {
    if (euRegistry.isInactive) {
      score -= 45;
      factors.push({
        id: 'eu-national-inactive',
        category: 'VIES / UE',
        impact: 'CRITIC',
        pointsDelta: -45,
        title: `Firmă INACTIVĂ / RADIATĂ în ${euRegistry.sourceLabel}`,
        detail: `${euRegistry.legalName} (${euRegistry.regNumber}) · Status: ${euRegistry.status}`,
      });
    } else {
      score += 6;
      factors.push({
        id: 'eu-national-active',
        category: 'VIES / UE',
        impact: 'POZITIV',
        pointsDelta: +6,
        title: `Confirmat în ${euRegistry.sourceLabel} (${euRegistry.status || 'Activ'})`,
        detail: `${euRegistry.legalName} · ${euRegistry.regNumber}${euRegistry.legalForm ? ` · ${euRegistry.legalForm}` : ''}${euRegistry.foundedDate ? ` · din ${euRegistry.foundedDate}` : ''}`,
      });
    }
  }

  // 3. ANAF Bilant Financial Health
  const latestBilant = Array.isArray(anafBilantYears) && anafBilantYears.length > 0 ? anafBilantYears[0] : null;
  if (latestBilant) {
    if ((latestBilant.netProfitRon ?? 0) > 0) {
      score += 8;
      factors.push({
        id: 'bilant-profit',
        category: 'FINANCIAR',
        impact: 'POZITIV',
        pointsDelta: +8,
        title: `Bilanț ${latestBilant.year} pe profit net`,
        detail: `Profit net ${Number(latestBilant.netProfitRon).toLocaleString('ro-RO')} RON la cifră de afaceri ${Number(latestBilant.turnoverRon || 0).toLocaleString('ro-RO')} RON.`,
      });
    } else if ((latestBilant.netProfitRon ?? 0) < 0) {
      score -= 10;
      factors.push({
        id: 'bilant-loss',
        category: 'FINANCIAR',
        impact: 'ATENȚIE',
        pointsDelta: -10,
        title: `Pierdere netă în bilanțul ${latestBilant.year}`,
        detail: `Pierdere raportată: ${Math.abs(Number(latestBilant.netProfitRon)).toLocaleString('ro-RO')} RON.`,
      });
    }

    if (latestBilant.debtRatioPct !== null) {
      if (latestBilant.debtRatioPct > 90) {
        score -= 12;
        factors.push({
          id: 'bilant-debt-high',
          category: 'FINANCIAR',
          impact: 'ATENȚIE',
          pointsDelta: -12,
          title: `Grad ridicat de îndatorare (${latestBilant.debtRatioPct}%)`,
          detail: `Datorii totale ${Number(latestBilant.debtsRon || 0).toLocaleString('ro-RO')} RON raportate la active.`,
        });
      } else if (latestBilant.debtRatioPct < 55) {
        score += 5;
        factors.push({
          id: 'bilant-debt-low',
          category: 'FINANCIAR',
          impact: 'POZITIV',
          pointsDelta: +5,
          title: `Grad sănătos de îndatorare (${latestBilant.debtRatioPct}%)`,
          detail: `Balanță solidă datorii vs active în ${latestBilant.year}.`,
        });
      }
    }

    if ((latestBilant.equityRon ?? 0) < 0 || latestBilant.altmanZ?.level === 'RIDICAT') {
      score -= 10;
      factors.push({
        id: 'bilant-altman-equity',
        category: 'FINANCIAR',
        impact: 'ATENȚIE',
        pointsDelta: -10,
        title:
          (latestBilant.equityRon ?? 0) < 0
            ? `Capitaluri proprii negative (${Number(latestBilant.equityRon).toLocaleString('ro-RO')} RON)`
            : `Scor Altman Z de risc ridicat (${latestBilant.altmanZ?.score})`,
        detail: `Indicatorii bilanțieri (${latestBilant.year}) semnalează presiune financiară${
          latestBilant.altmanZ ? ` (Altman Z' = ${latestBilant.altmanZ.score})` : ''
        }.`,
      });
    }

    if ((latestBilant.employeesAvg ?? 0) >= 10) {
      score += 4;
      factors.push({
        id: 'bilant-staff',
        category: 'FINANCIAR',
        impact: 'POZITIV',
        pointsDelta: +4,
        title: `Capacitate operațională: ${latestBilant.employeesAvg} angajați`,
        detail: `Media salariaților declarată la ANAF pentru ${latestBilant.year}.`,
      });
    }
  }

  // 4. Portal.just.ro Court Cases Factors
  if (justRo?.ok) {
    if (justRo.insolvencyCases > 0) {
      const pen = Math.min(45, justRo.insolvencyCases * 35);
      score -= pen;
      factors.push({
        id: 'just-insolvency',
        category: 'JUST.RO',
        impact: 'CRITIC',
        pointsDelta: -pen,
        title: `${justRo.insolvencyCases} dosar(e) CRITICE (Insolvență / Faliment / Penal) pe just.ro`,
        detail: 'Detectate dosare de faliment, insolvență sau dizolvare pe portalul instanțelor. Blocare credit recomandată!',
      });
    } else if (justRo.asDebitorOrParat > 0) {
      const highCases = justRo.cases.filter((c) => c.severity === 'RIDICAT').length;
      const pen = Math.min(28, highCases * 10 + (justRo.asDebitorOrParat - highCases) * 5);
      score -= pen;
      factors.push({
        id: 'just-debitor',
        category: 'JUST.RO',
        impact: highCases > 0 ? 'CRITIC' : 'ATENȚIE',
        pointsDelta: -pen,
        title: `${justRo.asDebitorOrParat} dosare ca Debitor / Pârât pe portal.just.ro`,
        detail:
          highCases > 0
            ? `Include ${highCases} dosar(e) de pretenții / executare / ordonanță de plată.`
            : 'Litigii în curs unde clientul figurează ca pârât/debitor.',
      });
    } else if (justRo.totalCases === 0) {
      score += 6;
      factors.push({
        id: 'just-clean',
        category: 'JUST.RO',
        impact: 'POZITIV',
        pointsDelta: +6,
        title: 'Zero litigii identificate pe portal.just.ro',
        detail: `Interogare live portalquery.just.ro pe "${justRo.searchedName}" fără dosare de debit sau insolvență.`,
      });
    } else {
      factors.push({
        id: 'just-creditor-only',
        category: 'JUST.RO',
        impact: 'NEUTRU',
        pointsDelta: 0,
        title: `${justRo.totalCases} dosar(e) pe just.ro (predominant Creditor/Reclamant)`,
        detail: 'Clientul nu apare în dosare de faliment sau executare ca debitor.',
      });
    }
  } else if (justRo?.queried && !justRo.ok && !justRo.skippedForeign) {
    factors.push({
      id: 'just-timeout',
      category: 'JUST.RO',
      impact: 'NEUTRU',
      pointsDelta: 0,
      title: 'Portalul just.ro nu a răspuns în timp util',
      detail: justRo.error || 'Poți reîncerca verificarea cu numele exact al firmei.',
    });
  }

  // 5. External BPI / Risk Providers
  if (Array.isArray(bpiEvents) && bpiEvents.length > 0) {
    score -= 35;
    factors.push({
      id: 'bpi-events',
      category: 'JUST.RO',
      impact: 'CRITIC',
      pointsDelta: -35,
      title: `${bpiEvents.length} publicații în Buletinul Procedurilor de Insolvență (BPI)`,
      detail: bpiEvents[0]?.titlu || 'Procedură de insolvență raportată în BPI.',
    });
  }
  if (externalRisk?.riskLevel) {
    const rl = stripDiacritics(externalRisk.riskLevel).toLowerCase();
    if (rl.includes('ridic') || rl.includes('mare') || rl.includes('high')) {
      score -= 15;
      factors.push({
        id: 'ext-risk-high',
        category: 'FINANCIAR',
        impact: 'CRITIC',
        pointsDelta: -15,
        title: `Alertă Risc ${externalRisk.provider}: ${externalRisk.riskLevel}`,
        detail: externalRisk.riskScore !== null ? `Scor extern: ${externalRisk.riskScore}` : 'Semnal de risc ridicat.',
      });
    }
  }

  // 6. Internal Blue Trans Payment & Order Track Record
  const internalCount = Array.isArray(internalInvoices) ? internalInvoices.length : 0;
  const internalRev = internalCount
    ? internalInvoices.reduce((acc, inv) => acc + (Number(inv.revenueEur) || 0), 0)
    : 0;
  if (internalCount > 0) {
    score += 4;
    factors.push({
      id: 'internal-history',
      category: 'ISTORIC INTERN',
      impact: 'POZITIV',
      pointsDelta: +4,
      title: `Client cu ${internalCount} factură(i) în istoricul Blue Trans`,
      detail: `Volum facturat intern: ${internalRev.toLocaleString('ro-RO')} EUR.`,
    });
  }

  score = Math.max(5, Math.min(99, Math.round(score)));

  let grade = 'BBB';
  if (score >= 92) grade = 'AAA';
  else if (score >= 84) grade = 'AA';
  else if (score >= 76) grade = 'A';
  else if (score >= 66) grade = 'BBB';
  else if (score >= 54) grade = 'BB';
  else if (score >= 40) grade = 'B';
  else if (score >= 25) grade = 'CCC';
  else grade = 'D';

  let level = 'SCĂZUT';
  if (score < 35 || anafGeneral?.inactivFiscal || (justRo?.insolvencyCases || 0) > 0 || (bpiEvents?.length || 0) > 0) {
    level = 'CRITIC';
  } else if (score < 55) {
    level = 'RIDICAT';
  } else if (score < 74) {
    level = 'MODERAT';
  }

  let recommendedLimitEur = 15000;
  let recommendedPaymentDays = 30;
  if (level === 'CRITIC') {
    recommendedLimitEur = 0;
    recommendedPaymentDays = 0;
  } else if (level === 'RIDICAT') {
    recommendedLimitEur = 2500;
    recommendedPaymentDays = 0;
  } else if (level === 'MODERAT') {
    recommendedLimitEur = 10000;
    recommendedPaymentDays = 14;
  } else if (score >= 85) {
    recommendedLimitEur = 50000;
    recommendedPaymentDays = 45;
  } else {
    recommendedLimitEur = 25000;
    recommendedPaymentDays = 30;
  }

  const summaryText =
    level === 'CRITIC'
      ? 'Risc critic detectat (insolvență/inactivitate/VAT invalid). Recomandăm exclusiv plată în avans.'
      : level === 'RIDICAT'
        ? 'Risc ridicat din litigii/indicatori. Recomandăm plată la descărcare (0 zile) sau avans 100%.'
        : level === 'MODERAT'
          ? 'Profil comercial acceptabil cu monitorizare atentă. Plafon recomandat moderat (14 zile).'
          : 'Client solvabil cu risc scăzut conform surselor oficiale disponibile. Eligibil pentru termen standard/extins.';

  return {
    score,
    grade,
    level,
    summaryText,
    recommendedLimitEur,
    recommendedPaymentDays,
    internalInvoicesCount: internalCount,
    internalRevenueEur: Math.round(internalRev),
    factors,
  };
}

export async function runFullClientVerification({
  clientId = '',
  name = '',
  vatCode = '',
  countryCode = '',
  justSearchName = '',
  courtFilter = '',
  savedAdministrator = '',
  existingPhone = '',
  existingWebsite = '',
  existingEmail = '',
  secrets = {},
  dataDir = '',
  internalInvoices = [],
  skipJustRo = false,
  anafOnly = false,
}) {
  const ids = normalizeCompanyIdentifiers({ vatCode, countryCode, name });
  const cacheKey = ids.numericCui
    ? `RO${ids.numericCui}`
    : ids.vatCode || `NAME_${cleanCompanyNameForJust(ids.inputName).replace(/\s+/g, '_')}`;

  // Phase 1: Ultra-fast fiscal & free registry lookup (ANAF v9 + CUIScan + EU VIES + National EU Registry)
  const isForeignEu = ids.countryCode && ids.countryCode !== 'RO';
  const [anafGenRes, anafBilantRes, viesRes, cuiScanRes, euNatInitialRes] = await Promise.all([
    fetchAnafGeneral(ids.numericCui),
    anafOnly
      ? Promise.resolve({ ok: false, skipped: true, latencyMs: 0, years: [] })
      : fetchAnafBilantYears(ids.numericCui),
    fetchEuViesVat(ids.viesCountryCode || ids.countryCode, ids.vatNumber, { fast: Boolean(anafOnly) }),
    !anafOnly && ids.numericCui
      ? fetchCuiScan(ids.numericCui)
      : Promise.resolve({ ok: false, skipped: true, latencyMs: 0, data: null }),
    isForeignEu
      ? fetchEuNationalRegistry(ids, ids.inputName)
      : Promise.resolve({ skipped: true, ok: false, latencyMs: 0, company: null, administrators: [] }),
  ]);

  const initialResolvedName =
    anafGenRes?.data?.denumire ||
    cuiScanRes?.data?.denumire ||
    viesRes?.name ||
    euNatInitialRes?.company?.legalName ||
    ids.inputName ||
    ids.vatCode;

  const hasExplicitJustQuery = Boolean(String(justSearchName || '').trim());

  const effectiveJustQuery =
    String(justSearchName || '').trim() ||
    cleanCompanyNameForJust(initialResolvedName) ||
    ids.inputName;

  const shouldSkipJustRo =
    Boolean(skipJustRo) ||
    Boolean(anafOnly) ||
    (isForeignEu && !hasExplicitJustQuery);

  const emptyJust = {
    queried: false,
    ok: false,
    skippedForeign: Boolean(isForeignEu && !hasExplicitJustQuery),
    searchedName: effectiveJustQuery,
    courtFilter: '',
    latencyMs: 0,
    totalCases: 0,
    asDebitorOrParat: 0,
    asCreditorOrReclamant: 0,
    insolvencyCases: 0,
    cases: [],
    extractedReps: [],
  };

  // Phase 2: GLEIF (+ FR name retry if FR lookup skipped before VIES gave name), just.ro, FirmeAPI / OpenAPI, Local ONRC CSV & HQ Nominatim
  const shouldRunEuEnrich = !anafOnly || isForeignEu;
  const localOnrcHit = lookupOnrcLocalCache(dataDir, ids.numericCui);
  const hasEuPrimaryName = Boolean(euNatInitialRes?.company?.legalName && euNatInitialRes?.company?.address);
  const [justRoRaw, gleifRes, euNatRetryRes, commercial] = anafOnly
    ? [
        emptyJust,
        shouldRunEuEnrich && !hasEuPrimaryName
          ? await fetchGleifEntity(viesRes?.name || ids.inputName, ids.countryCode)
          : { ok: false, skipped: true, latencyMs: 0, data: null },
        isForeignEu && !euNatInitialRes?.company && (viesRes?.name || ids.inputName)
          ? await fetchEuNationalRegistry(ids, viesRes?.name || ids.inputName)
          : euNatInitialRes,
        ids.numericCui && !anafGenRes?.data?.found
          ? await fetchConfiguredCommercialProviders({ numericCui: ids.numericCui, secrets, anafOnly: true })
          : {
              administrators: [],
              shareholders: [],
              bpiEvents: [],
              fiscalDebts: null,
              externalRisk: null,
              firmeApiCompany: null,
              openApiBilantYears: [],
              commercialContact: null,
              sourceStatuses: [],
            },
      ]
    : await Promise.all([
        shouldSkipJustRo ? Promise.resolve(emptyJust) : queryJustRoByName(effectiveJustQuery, courtFilter),
        fetchGleifEntity(viesRes?.name || initialResolvedName || ids.inputName, ids.countryCode),
        isForeignEu && !euNatInitialRes?.company && (viesRes?.name || ids.inputName)
          ? fetchEuNationalRegistry(ids, viesRes?.name || ids.inputName)
          : Promise.resolve(euNatInitialRes),
        fetchConfiguredCommercialProviders({ numericCui: ids.numericCui, secrets, anafOnly: false }),
      ]);
  const euRegRes = euNatRetryRes?.company ? euNatRetryRes : euNatInitialRes;
  const euRegistryCompany = euRegRes?.company || null;

  const cuiScanData = cuiScanRes?.data || null;
  const firmeData = commercial.firmeApiCompany || null;

  // Merge ANAF v9 with FirmeAPI & CUIScan history so nothing is ever lost if ANAF omits history
  const baseAnaf = anafGenRes?.data || null;
  const mergedPerioadeTva =
    (baseAnaf?.perioadeTva?.length ? baseAnaf.perioadeTva : null) ||
    (cuiScanData?.perioadeTva?.length ? cuiScanData.perioadeTva : null) ||
    (firmeData?.perioadeTva?.length ? firmeData.perioadeTva : null) ||
    [];

  const mergedAnafGeneral =
    baseAnaf?.found
      ? {
          ...baseAnaf,
          perioadeTva: mergedPerioadeTva,
          dataInactivare: baseAnaf.dataInactivare || cuiScanData?.dataInactivare || firmeData?.dataInactivare || '',
          dataReactivare: baseAnaf.dataReactivare || cuiScanData?.dataReactivare || firmeData?.dataReactivare || '',
          dataRadiere: baseAnaf.dataRadiere || cuiScanData?.dataRadiere || firmeData?.dataRadiere || '',
          nrRegCom: baseAnaf.nrRegCom || firmeData?.nrRegCom || cuiScanData?.nrRegCom || localOnrcHit?.nrRegCom || '',
          telefon: baseAnaf.telefon || firmeData?.telefon || cuiScanData?.telefon || '',
          codCaen: baseAnaf.codCaen || firmeData?.codCaen || cuiScanData?.codCaen || '',
        }
      : firmeData
        ? {
            found: true,
            ...firmeData,
            perioadeTva: mergedPerioadeTva,
          }
        : cuiScanData
          ? {
              found: true,
              denumire: cuiScanData.denumire,
              cui: cuiScanData.cui,
              nrRegCom: cuiScanData.nrRegCom,
              codCaen: cuiScanData.codCaen,
              stareInregistrare: cuiScanData.stareInregistrare,
              dataInregistrare: cuiScanData.dataInregistrare,
              organFiscal: cuiScanData.organFiscal,
              formaJuridica: cuiScanData.formaJuridica,
              formaProprietate: '',
              formaOrganizare: '',
              adresaCompleta: cuiScanData.adresa,
              sediuSocialAdresa: cuiScanData.adresa,
              judet: cuiScanData.judet,
              localitate: cuiScanData.localitate,
              codPostal: cuiScanData.codPostal,
              telefon: cuiScanData.telefon,
              fax: cuiScanData.fax,
              iban: cuiScanData.iban,
              platitorTva: cuiScanData.platitorTva,
              perioadeTva: mergedPerioadeTva,
              tvaLaIncasare: cuiScanData.tvaLaIncasare,
              splitTva: cuiScanData.splitTva,
              inactivFiscal: cuiScanData.activ === false,
              dataInactivare: cuiScanData.dataInactivare,
              dataReactivare: cuiScanData.dataReactivare,
              dataRadiere: cuiScanData.dataRadiere,
              roEFactura: cuiScanData.roEFactura,
              dataRoEFactura: '',
            }
          : baseAnaf;

  const justRo =
    justRoRaw && justRoRaw.queried && mergedAnafGeneral?.dataInregistrare
      ? (() => {
          const foundedYr = Number(String(mergedAnafGeneral.dataInregistrare).slice(0, 4));
          if (!Number.isFinite(foundedYr) || foundedYr < 1990) return justRoRaw;
          const filteredCases = (justRoRaw.cases || []).filter((c) => {
            const mNumYr = /\/(\d{4})(?:\/|$|\*)/.exec(String(c?.numar || ''));
            const filedYr = mNumYr ? Number(mNumYr[1]) : NaN;
            return !Number.isFinite(filedYr) || filedYr >= foundedYr - 1;
          });
          if (filteredCases.length === (justRoRaw.cases || []).length) return justRoRaw;
          let asDeb = 0;
          let asCred = 0;
          let insolv = 0;
          for (const c of filteredCases) {
            const r = stripDiacritics(c.clientRole).toLowerCase();
            if (/debitor|parat|intimat|inculpat|executat/.test(r) && !/creditor|reclamant/.test(r)) {
              asDeb += 1;
            } else if (/creditor|reclamant|petent/.test(r)) {
              asCred += 1;
            }
            if (c.severity === 'CRITIC') insolv += 1;
          }
          return {
            ...justRoRaw,
            totalCases: filteredCases.length,
            asDebitorOrParat: asDeb,
            asCreditorOrReclamant: asCred,
            insolvencyCases: insolv,
            cases: filteredCases,
          };
        })()
      : justRoRaw;

  const effectiveBilantYears =
    anafBilantRes.years.length > 0 ? anafBilantRes.years : commercial.openApiBilantYears || [];

  const resolvedOfficialName =
    mergedAnafGeneral?.denumire ||
    viesRes?.name ||
    euRegistryCompany?.legalName ||
    gleifRes?.data?.legalName ||
    ids.inputName ||
    ids.vatCode;

  // Geocode HQ via Nominatim when running full verification (for OSM map + Google Street View button)
  const hqAddressText =
    mergedAnafGeneral?.sediuSocialAdresa ||
    mergedAnafGeneral?.adresaCompleta ||
    euRegistryCompany?.address ||
    viesRes?.address ||
    gleifRes?.data?.fullAddress ||
    '';
  let hqGeo = !anafOnly
    ? await fetchHqCoordinatesNominatim({
        address: hqAddressText,
        city: mergedAnafGeneral?.localitate || euRegistryCompany?.city || gleifRes?.data?.city || '',
        county: mergedAnafGeneral?.judet || '',
        countryCode: ids.countryCode || 'RO',
      })
    : null;

  // Phase 2b: Surse GRATUITE primele (Registre -> Wikidata -> Website firmă -> Date existente pe client),
  // Google Maps Places API DOAR ca fallback la cerere dacă încă lipsește telefonul sau website-ul.
  const regPhone = String(
    mergedAnafGeneral?.telefon || euRegistryCompany?.phone || commercial?.commercialContact?.phone || ''
  ).trim();
  const regEmail = String(
    euRegistryCompany?.email || commercial?.commercialContact?.email || ''
  ).trim();
  const regWebsite = String(
    euRegistryCompany?.website || commercial?.commercialContact?.website || localOnrcHit?.website || ''
  ).trim();

  const knownEmail = String(regEmail || existingEmail || '').trim();
  const knownWebsite = String(regWebsite || existingWebsite || '').trim();
  const knownPhone = String(regPhone || existingPhone || '').trim();

  const runExternalContacts = !anafOnly && (!shouldSkipJustRo || isForeignEu);
  const wikidataRes =
    runExternalContacts &&
    (!knownWebsite || !knownEmail) &&
    resolvedOfficialName
      ? await fetchWikidataCompanyContact(resolvedOfficialName, ids.countryCode)
      : { ok: false, skipped: true, latencyMs: 0, website: '', phone: '', email: '' };

  const freeWebsite = String(regWebsite || wikidataRes.website || existingWebsite || '').trim();
  const freeWebRes =
    runExternalContacts &&
    freeWebsite &&
    (!knownEmail || !knownPhone)
      ? await fetchWebsitePublicContacts(freeWebsite)
      : { ok: false, skipped: true, latencyMs: 0, email: '', phone: '', website: freeWebsite };

  const effectivePhone = String(regPhone || freeWebRes.phone || wikidataRes.phone || existingPhone || '').trim();
  const effectiveEmail = String(regEmail || freeWebRes.email || wikidataRes.email || existingEmail || '').trim();
  const effectiveWebsite = freeWebsite;

  const rawGoogleMapsKey = String(secrets?.googleMapsApiKey || process.env.GOOGLE_MAPS_API_KEY || '').trim();
  const hasGoogleMapsKey = /^AIza[0-9A-Za-z_-]{25,}$/.test(rawGoogleMapsKey);
  const needsGooglePlaces = runExternalContacts && (!effectivePhone || !effectiveWebsite);
  const googleSkipReason = !runExternalContacts
    ? 'Omis în faza rapidă inițială (0 credite Google).'
    : !needsGooglePlaces
      ? 'Omis: telefon și website deja obținute gratuit / din fișa clientului (0 credite Google).'
      : !resolvedOfficialName
        ? 'Omis: denumire firmă nedisponibilă.'
        : '';

  const googlePlaceRes =
    needsGooglePlaces && hasGoogleMapsKey && resolvedOfficialName
      ? await fetchGoogleMapsPlaceContact({
          name: resolvedOfficialName,
          address: hqAddressText,
          city: mergedAnafGeneral?.localitate || euRegistryCompany?.city || gleifRes?.data?.city || '',
          countryCode: ids.countryCode || 'RO',
          googleMapsApiKey: rawGoogleMapsKey,
          dataDir,
        })
      : {
          skipped: true,
          ok: false,
          found: false,
          latencyMs: 0,
          phone: '',
          website: '',
          googleMapsUrl: '',
          lat: null,
          lng: null,
          skipReason: googleSkipReason,
        };

  const discoveredWebsite = String(regWebsite || wikidataRes.website || googlePlaceRes.website || existingWebsite || '').trim();
  const shouldScrapeGoogleWebsite =
    !anafOnly &&
    discoveredWebsite &&
    discoveredWebsite !== freeWebsite &&
    (!effectiveEmail || (!effectivePhone && !googlePlaceRes.phone));
  const extraWebRes = shouldScrapeGoogleWebsite
    ? await fetchWebsitePublicContacts(discoveredWebsite)
    : { ok: false, skipped: true, latencyMs: 0, email: '', phone: '', website: discoveredWebsite };

  const webContactRes = !extraWebRes.skipped
    ? {
        ...extraWebRes,
        latencyMs: Number(freeWebRes.latencyMs || 0) + Number(extraWebRes.latencyMs || 0),
        email: extraWebRes.email || freeWebRes.email || '',
        phone: extraWebRes.phone || freeWebRes.phone || '',
      }
    : freeWebRes;

  const finalContactPhone = regPhone || freeWebRes.phone || googlePlaceRes.phone || extraWebRes.phone || wikidataRes.phone || '';
  const finalContactEmail = regEmail || freeWebRes.email || extraWebRes.email || wikidataRes.email || '';
  const finalContactSource = [
    regPhone || regEmail || regWebsite
      ? euRegistryCompany?.sourceLabel || (localOnrcHit?.website ? 'ONRC Open Data (data.gov.ro)' : 'Registru Oficial')
      : '',
    googlePlaceRes.found && (googlePlaceRes.phone || googlePlaceRes.website) ? 'Google Maps Places' : '',
    !wikidataRes.skipped && (wikidataRes.website || wikidataRes.email || wikidataRes.phone) ? 'Wikidata' : '',
    !webContactRes.skipped && (webContactRes.email || webContactRes.phone) ? 'Website Oficial Firmă' : '',
  ]
    .filter(Boolean)
    .join(' + ');
  const contactInfo =
    finalContactPhone || finalContactEmail || discoveredWebsite || googlePlaceRes.googleMapsUrl || !hasGoogleMapsKey
      ? {
          phone: finalContactPhone || undefined,
          email: finalContactEmail || undefined,
          website: discoveredWebsite || undefined,
          googleMapsUrl: googlePlaceRes.googleMapsUrl || undefined,
          googlePlacesNeedsKey: !hasGoogleMapsKey ? true : undefined,
          source: finalContactSource || 'Registru Oficial',
        }
      : null;

  if (!hqGeo && !anafOnly && googlePlaceRes.lat !== null && googlePlaceRes.lng !== null) {
    const padLon = 0.008;
    const padLat = 0.005;
    hqGeo = {
      lat: googlePlaceRes.lat,
      lng: googlePlaceRes.lng,
      displayName: googlePlaceRes.formattedAddress || googlePlaceRes.placeName || hqAddressText,
      queryUsed: resolvedOfficialName,
      osmEmbedUrl: `https://www.openstreetmap.org/export/embed.html?bbox=${(googlePlaceRes.lng - padLon).toFixed(5)},${(googlePlaceRes.lat - padLat).toFixed(5)},${(googlePlaceRes.lng + padLon).toFixed(5)},${(googlePlaceRes.lat + padLat).toFixed(5)}&layer=mapnik&marker=${googlePlaceRes.lat.toFixed(6)},${googlePlaceRes.lng.toFixed(6)}`,
      osmUrl: `https://www.openstreetmap.org/?mlat=${googlePlaceRes.lat.toFixed(6)}&mlon=${googlePlaceRes.lng.toFixed(6)}#map=16/${googlePlaceRes.lat.toFixed(6)}/${googlePlaceRes.lng.toFixed(6)}`,
      googleMapsUrl: googlePlaceRes.googleMapsUrl || `https://www.google.com/maps/search/?api=1&query=${googlePlaceRes.lat.toFixed(6)},${googlePlaceRes.lng.toFixed(6)}`,
      streetViewUrl: `https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=${googlePlaceRes.lat.toFixed(6)},${googlePlaceRes.lng.toFixed(6)}`,
    };
  } else if (hqGeo && googlePlaceRes.googleMapsUrl) {
    hqGeo = { ...hqGeo, googleMapsUrl: googlePlaceRes.googleMapsUrl };
  }

  // Build deduplicated administrators & shareholders list
  const adminMap = new Map();
  const pushAdmin = (item) => {
    const clean = String(item?.name || '').trim();
    if (!clean) return;
    const key = stripDiacritics(clean).toUpperCase().replace(/\s+/g, ' ');
    if (!adminMap.has(key)) {
      adminMap.set(key, {
        name: clean,
        role: item.role || 'Administrator',
        since: item.since || undefined,
        status: item.status || undefined,
        source: item.source || 'Baza TMS',
        otherCompaniesCount: item.otherCompaniesCount ?? null,
      });
    }
  };
  for (const a of localOnrcHit?.administrators || []) pushAdmin(a);
  for (const a of commercial.administrators) pushAdmin(a);
  for (const a of cuiScanData?.administratori || []) pushAdmin(a);
  for (const a of euRegRes?.administrators || []) pushAdmin(a);
  for (const a of justRo.extractedReps || []) pushAdmin(a);
  if (savedAdministrator && String(savedAdministrator).trim()) {
    for (const part of String(savedAdministrator).split(/[;,]+/)) {
      pushAdmin({ name: part.trim(), role: 'Administrator (Salvat pe client)', source: 'Fișa Client TMS' });
    }
  }
  const administrators = Array.from(adminMap.values());

  const mergedShareholders = [
    ...(localOnrcHit?.shareholders || []),
    ...(euRegRes?.shareholders || []),
    ...commercial.shareholders,
  ];

  const mergedBpiEvents = [...commercial.bpiEvents];
  if (cuiScanData?.inInsolventa && mergedBpiEvents.length === 0) {
    mergedBpiEvents.push({
      numarBpi: cuiScanData.dosarInsolventaNumar || 'CUIScan Alert',
      dataPublicare: cuiScanData.dosarInsolventaData || '',
      titlu: cuiScanData.inFaliment ? 'Faliment raportat în CUIScan' : 'Insolvență / Dizolvare raportată',
      stadiuProcedura: cuiScanData.stareInsolventa || cuiScanData.stareInregistrare || 'Activ',
      practician: '',
      termenUrmator: '',
      extras: cuiScanData.dosarInsolventaObiect || '',
    });
  }

  const resolvedExternalRisk =
    commercial.externalRisk ||
    (cuiScanData && cuiScanData.scorRisc !== null
      ? {
          provider: 'CUIScan.ro',
          riskLevel: cuiScanData.riscNivel || '',
          riskScore: cuiScanData.scorRisc,
        }
      : null);

  const riskAnalysis = computeClientRiskRating({
    countryCode: ids.countryCode,
    anafGeneral: mergedAnafGeneral,
    anafBilantYears: effectiveBilantYears,
    justRo,
    vies: viesRes,
    gleif: gleifRes.data,
    euRegistry: euRegistryCompany,
    bpiEvents: mergedBpiEvents,
    externalRisk: resolvedExternalRisk,
    internalInvoices,
  });

  const sources = [
    {
      source: 'portal.just.ro (Instanțe ECRIS SOAP)',
      status: justRo.skippedForeign
        ? 'OMIS'
        : !justRo.queried
          ? 'OMIS'
          : justRo.ok
            ? justRo.totalCases > 0
              ? 'OK'
              : 'EMPTY'
            : 'EROARE',
      latencyMs: justRo.latencyMs,
      detail: justRo.skippedForeign
        ? `Firmă ${ids.countryCode} — verificare instanțe disponibilă la căutare manuală`
        : justRo.ok
          ? `${justRo.totalCases} dosare pentru "${justRo.searchedName}"`
          : justRo.error || 'Indisponibil',
    },
    ...(ids.numericCui
      ? [
          {
            source: 'ANAF Public API v9 (TVA, Stare, Sediu, e-Factura)',
            status: anafGenRes.ok ? (anafGenRes.data?.found ? 'OK' : 'EMPTY') : 'EROARE',
            latencyMs: anafGenRes.latencyMs,
            detail: anafGenRes.data?.found
              ? `${anafGenRes.data.denumire} · ${anafGenRes.data.nrRegCom || ids.numericCui}`
              : anafGenRes.error || 'CUI negăsit în ANAF v9',
          },
          {
            source: 'CUIScan.ro Public (Istoric TVA, Insolvență & Risc)',
            status: cuiScanRes.skipped ? 'OMIS' : cuiScanRes.data ? 'OK' : cuiScanRes.error ? 'EROARE' : 'EMPTY',
            latencyMs: cuiScanRes.latencyMs || 0,
            detail: cuiScanRes.data
              ? `${cuiScanRes.data.perioadeTva.length} perioade TVA · Risc ${cuiScanRes.data.riscNivel || 'N/A'}`
              : cuiScanRes.error || 'Omitere verificare rapidă',
          },
          {
            source: 'ANAF Bilanțuri Financiare Publice',
            status: anafBilantRes.skipped
              ? 'OMIS'
              : anafBilantRes.ok
                ? anafBilantRes.years.length > 0
                  ? 'OK'
                  : 'EMPTY'
                : 'EROARE',
            latencyMs: anafBilantRes.latencyMs,
            detail: anafBilantRes.skipped
              ? 'Verificare rapidă CUI'
              : anafBilantRes.years.length > 0
                ? `${anafBilantRes.years.length} exerciții (${anafBilantRes.years.map((y) => y.year).join(', ')})`
                : 'Fără bilanțuri publice returnate',
          },
        ]
      : []),
    ...(localOnrcHit
      ? [
          {
            source: 'ONRC Open Data (data.gov.ro gratuit)',
            status: localOnrcHit.administrators?.length > 0 || localOnrcHit.website ? 'OK' : 'EMPTY',
            latencyMs: 1,
            detail: `${localOnrcHit.administrators?.length || 0} admin · ${localOnrcHit.website ? `web ${localOnrcHit.website}` : `${localOnrcHit.shareholders?.length || 0} asociați`}`,
          },
        ]
      : []),
    {
      source: 'EU VIES (Validare TVA Intracomunitar)',
      status: !viesRes.checked ? 'OMIS' : viesRes.error ? 'EROARE' : viesRes.valid ? 'OK' : 'EMPTY',
      latencyMs: viesRes.latencyMs || 0,
      detail: viesRes.error
        ? viesRes.error
        : viesRes.valid === true
          ? `Activ UE (${viesRes.countryCode}${viesRes.vatNumber})`
          : viesRes.valid === false
            ? 'Invalid în registrul VIES'
            : 'Neaplicabil',
    },
    {
      source: 'GLEIF LEI Open Registry',
      status: gleifRes.skipped ? 'OMIS' : gleifRes.data?.found ? 'OK' : gleifRes.error ? 'EROARE' : 'EMPTY',
      latencyMs: gleifRes.latencyMs,
      detail: gleifRes.data?.found
        ? `LEI ${gleifRes.data.leiCode}${gleifRes.data.registeredAs ? ` · Reg: ${gleifRes.data.registeredAs}` : ''}`
        : 'Fără cod LEI asociat',
    },
    ...(euRegRes && !euRegRes.skipped
      ? [
          {
            source: euRegistryCompany?.sourceLabel || `Registru Oficial ${ids.countryCode}`,
            status: euRegistryCompany ? 'OK' : euRegRes.error ? 'EROARE' : 'EMPTY',
            latencyMs: euRegRes.latencyMs,
            detail: euRegistryCompany
              ? `${euRegistryCompany.regNumber} · ${euRegistryCompany.status}${euRegRes.administrators?.length ? ` · ${euRegRes.administrators.length} admin(i)` : ''}`
              : euRegRes.error || `Niciun rezultat oficial pentru ${ids.countryCode}`,
          },
        ]
      : []),
    ...commercial.sourceStatuses,
    ...(!anafOnly
      ? [
          {
            source: 'Google Maps Places API (Telefon & Website)',
            status: googlePlaceRes.skipped
              ? 'OMIS'
              : googlePlaceRes.found
                ? 'OK'
                : googlePlaceRes.error
                  ? 'EROARE'
                  : 'EMPTY',
            latencyMs: googlePlaceRes.latencyMs,
            detail: !hasGoogleMapsKey
              ? 'Neconfigurat — adaugă Google Maps API Key în Flotă → Integrări API pentru preluare telefon/website din Google Maps'
              : googlePlaceRes.found
                ? `${googlePlaceRes.cached ? '[Cache 7d] ' : ''}${[googlePlaceRes.phone, googlePlaceRes.website].filter(Boolean).join(' · ') || 'Profil Google Maps găsit'}`
                : googlePlaceRes.skipReason || googlePlaceRes.error || 'Niciun profil Google Maps exact',
          },
        ]
      : []),
    ...(!webContactRes.skipped
      ? [
          {
            source: 'Website Oficial Firmă (Email & Telefon Contact)',
            status: webContactRes.email || webContactRes.phone ? 'OK' : 'EMPTY',
            latencyMs: webContactRes.latencyMs,
            detail:
              [webContactRes.email, webContactRes.phone].filter(Boolean).join(' · ') ||
              'Niciun email/telefon public găsit pe website',
          },
        ]
      : []),
  ];

  const statusLabel = mergedAnafGeneral?.dataRadiere
    ? 'RADIAT ANAF'
    : mergedAnafGeneral?.inactivFiscal
      ? 'INACTIV FISCAL'
      : mergedAnafGeneral?.found
        ? mergedAnafGeneral.platitorTva
          ? 'ACTIV · Plătitor TVA'
          : 'ACTIV · Neplătitor TVA'
        : euRegistryCompany?.isInactive
          ? `INACTIV · ${euRegistryCompany.status}`
          : viesRes.valid === true
            ? euRegistryCompany
              ? `ACTIV · ${euRegistryCompany.status || 'VIES Valid'}`
              : 'ACTIV · VIES UE Valid'
            : viesRes.valid === false
              ? 'VIES INVALID'
              : euRegistryCompany
                ? `${euRegistryCompany.status || 'ACTIV'} · ${euRegistryCompany.sourceLabel}`
                : ids.countryCode !== 'RO'
                  ? `Firmă ${ids.countryCode}`
                  : 'Neverificat ANAF';

  const latestB = effectiveBilantYears[0] || null;
  const verifiedAt = new Date().toISOString();

  const summary = {
    verifiedAt,
    ratingGrade: riskAnalysis.grade,
    riskScore: riskAnalysis.score,
    riskLevel: riskAnalysis.level,
    recommendedLimitEur: riskAnalysis.recommendedLimitEur,
    recommendedPaymentDays: riskAnalysis.recommendedPaymentDays,
    statusLabel,
    officialName: resolvedOfficialName || undefined,
    regCom: mergedAnafGeneral?.nrRegCom || euRegistryCompany?.regNumber || gleifRes?.data?.registeredAs || undefined,
    caenCode: mergedAnafGeneral?.codCaen || euRegistryCompany?.caenCode || latestB?.caenCode || undefined,
    caenDesc: euRegistryCompany?.caenDesc || latestB?.caenDesc || undefined,
    foundedDate: mergedAnafGeneral?.dataInregistrare || euRegistryCompany?.foundedDate || gleifRes?.data?.creationDate || undefined,
    vatActive: mergedAnafGeneral?.found
      ? mergedAnafGeneral.platitorTva
      : viesRes.valid === true
        ? true
        : (euRegistryCompany?.vatActive ?? viesRes.valid),
    eFactura: mergedAnafGeneral?.found ? mergedAnafGeneral.roEFactura : null,
    inactiveFiscal: mergedAnafGeneral?.found ? mergedAnafGeneral.inactivFiscal : euRegistryCompany?.isInactive ?? null,
    viesValid: viesRes.valid,
    justCasesTotal: justRo.totalCases,
    justDebitorOrParatCount: justRo.asDebitorOrParat,
    justInsolvencyCount: justRo.insolvencyCases,
    lastTurnoverRon: latestB?.turnoverRon ?? null,
    lastNetProfitRon: latestB?.netProfitRon ?? null,
    lastDebtsRon: latestB?.debtsRon ?? null,
    lastEmployees: latestB?.employeesAvg ?? null,
    lastBilantYear: latestB?.year ?? null,
    administratorsCount: administrators.length,
    administratorNames: administrators.map((a) => a.name),
  };

  return {
    cacheKey,
    clientId: clientId || undefined,
    countryCode: ids.countryCode,
    vatCode: ids.vatCode,
    numericCui: ids.numericCui,
    inputName: ids.inputName,
    justSearchName: effectiveJustQuery,
    verifiedAt,
    cached: false,
    officialLinks: buildOfficialCountryLinks({
      countryCode: ids.countryCode,
      vatCode: ids.vatCode,
      officialName: resolvedOfficialName,
      leiCode: gleifRes?.data?.leiCode,
      numericCui: ids.numericCui,
      euRegistryCompany,
    }),
    hqGeo,
    cuiscan: cuiScanData,
    anafGeneral: mergedAnafGeneral,
    anafBilantYears: effectiveBilantYears,
    justRo: {
      queried: justRo.queried,
      ok: justRo.ok,
      strictPartyFilterV2: true,
      skippedForeign: Boolean(justRo.skippedForeign),
      searchedName: justRo.searchedName,
      courtFilter: justRo.courtFilter,
      latencyMs: justRo.latencyMs,
      totalCases: justRo.totalCases,
      asDebitorOrParat: justRo.asDebitorOrParat,
      asCreditorOrReclamant: justRo.asCreditorOrReclamant,
      insolvencyCases: justRo.insolvencyCases,
      cases: justRo.cases,
      error: justRo.error,
    },
    vies: viesRes.checked
      ? {
          checked: true,
          valid: viesRes.valid,
          countryCode: viesRes.countryCode,
          vatNumber: viesRes.vatNumber,
          name: viesRes.name || '',
          address: viesRes.address || '',
          addressRaw: viesRes.addressRaw || '',
          traderCompanyType: viesRes.traderCompanyType || '',
          requestIdentifier: viesRes.requestIdentifier || '',
          requestDate: viesRes.requestDate || '',
          error: viesRes.error,
        }
      : null,
    euRegistry: euRegistryCompany,
    gleif: gleifRes.data,
    administrators,
    shareholders: mergedShareholders,
    bpiEvents: mergedBpiEvents,
    fiscalDebts: commercial.fiscalDebts,
    externalRisk: resolvedExternalRisk,
    contactInfo,
    riskAnalysis,
    sources,
    summary,
  };
}
