/**
 * Universal Multi-Model Transport Order PDF Parser for SFERLE TMS PRO (Blue Trans Spedition).
 * Runs identically in browser (with pdfjs-dist coordinate items) and Node.js backend (`tmsServer.mjs`).
 *
 * Handles many European freight document models & languages without requiring an external API key:
 *  - Multi-stop Laadlijst / Loslijst (H.Z. Logistics, Wolter Koops, FloraHolland, etc.)
 *  - German Transportauftrag / Ladeauftrag / Speditionsauftrag (DHL, DB Schenker, Dachser, Kuehne+Nagel, etc.)
 *  - Dutch / Belgian Transportopdracht / Laadinstructie
 *  - English Transport Order / Purchase Order / Rate Confirmation (TimoCom, 123Cargo, etc.)
 *  - Romanian Comandă de Transport / Confirmare Cursă
 *  - French / Spanish / Italian Ordre de transport / Confirmación / Ordine
 *  - Unseen layouts via spatial column splitting, EU postal+city matching, and unit-anchored extraction
 */

import { lookupHubCountry, normalizeCityKey } from './sharedLogisticsCore.mjs';

const COUNTRY_NAME_TO_CODE = {
  nederland: 'NL',
  netherlands: 'NL',
  olanda: 'NL',
  holland: 'NL',
  niederlande: 'NL',
  romania: 'RO',
  românia: 'RO',
  rumänien: 'RO',
  rumanien: 'RO',
  deutschland: 'DE',
  germany: 'DE',
  germania: 'DE',
  allemagne: 'DE',
  duitsland: 'DE',
  hongarije: 'HU',
  hungary: 'HU',
  ungaria: 'HU',
  ungarn: 'HU',
  magyarország: 'HU',
  magyarorszag: 'HU',
  osterreich: 'AT',
  österreich: 'AT',
  austria: 'AT',
  oostenrijk: 'AT',
  autriche: 'AT',
  belgie: 'BE',
  belgië: 'BE',
  belgium: 'BE',
  belgia: 'BE',
  belgique: 'BE',
  belgien: 'BE',
  frankrijk: 'FR',
  france: 'FR',
  franta: 'FR',
  franța: 'FR',
  frankreich: 'FR',
  italia: 'IT',
  italy: 'IT',
  italie: 'IT',
  italien: 'IT',
  spania: 'ES',
  spain: 'ES',
  espana: 'ES',
  españa: 'ES',
  spanje: 'ES',
  spanien: 'ES',
  polonia: 'PL',
  poland: 'PL',
  polen: 'PL',
  polska: 'PL',
  suedia: 'SE',
  sweden: 'SE',
  sverige: 'SE',
  schweden: 'SE',
  zweden: 'SE',
  danemarca: 'DK',
  denmark: 'DK',
  danmark: 'DK',
  dänemark: 'DK',
  denemarken: 'DK',
  cehia: 'CZ',
  czechia: 'CZ',
  'czech republic': 'CZ',
  tschechien: 'CZ',
  slovacia: 'SK',
  slovakia: 'SK',
  slowakei: 'SK',
  bulgaria: 'BG',
  bulgarien: 'BG',
  elvetia: 'CH',
  elveția: 'CH',
  switzerland: 'CH',
  schweiz: 'CH',
  zwitserland: 'CH',
  slovenia: 'SI',
  croatia: 'HR',
  luxemburg: 'LU',
  luxembourg: 'LU',
  'united kingdom': 'GB',
  'great britain': 'GB',
  'marea britanie': 'GB',
  england: 'GB',
  uk: 'GB',
  engeland: 'GB',
};

const VALID_EU_CODES = new Set([
  'RO', 'NL', 'DE', 'AT', 'HU', 'BE', 'FR', 'IT', 'ES', 'PL', 'CZ', 'SK',
  'SE', 'DK', 'BG', 'SI', 'HR', 'CH', 'LU', 'GB', 'PT', 'GR', 'LT', 'LV', 'EE',
]);

const PALLET_TYPES = new Set([
  'Europallet',
  'Blokpallet',
  'Eenmalige',
  'CC TAG 6',
]);

function normalizeCountryCodeToken(raw = '') {
  const clean = String(raw || '').trim().toLowerCase().replace(/[.,;:()]+/g, '');
  if (!clean) return '';
  if (clean === 'd') return 'DE';
  if (clean === 'a') return 'AT';
  if (clean === 'b') return 'BE';
  if (clean === 'f') return 'FR';
  if (clean === 'i') return 'IT';
  if (clean === 'e') return 'ES';
  if (clean === 'uk') return 'GB';
  const upper = clean.toUpperCase();
  if (VALID_EU_CODES.has(upper)) return upper;
  return COUNTRY_NAME_TO_CODE[clean] || '';
}

function parseLocaleDecimal(raw) {
  if (typeof raw === 'number') return Number.isFinite(raw) ? raw : null;
  let s = String(raw || '').trim().replace(/\s+/g, '');
  if (!s) return null;
  // Handle European & US thousand separators like "1.450,00" vs "1,450.00" vs "18.500" vs "1,340"
  if (/^-?\d{1,3}(?:\.\d{3})+,\d+$/.test(s)) {
    s = s.replace(/\./g, '').replace(',', '.');
  } else if (/^-?\d{1,3}(?:,\d{3})+\.\d+$/.test(s)) {
    s = s.replace(/,/g, '');
  } else if (/^-?\d{1,3}(?:\.\d{3})+$/.test(s)) {
    s = s.replace(/\./g, '');
  } else if (/^-?\d{1,3}(?:,\d{3})+$/.test(s)) {
    s = s.replace(/,/g, '');
  } else {
    s = s.replace(',', '.');
  }
  const n = Number(s);
  return Number.isFinite(n) ? n : null;
}

function parseSimpleDecimal(raw) {
  if (typeof raw === 'number') return Number.isFinite(raw) ? raw : null;
  const s = String(raw || '').trim().replace(',', '.');
  if (!s) return null;
  const n = Number(s);
  return Number.isFinite(n) ? n : null;
}

function isOwnCarrierName(name = '') {
  const lower = String(name || '').toLowerCase();
  return (
    lower.includes('blue trans') ||
    lower.includes('bluetrans') ||
    lower.includes('ro31894510')
  );
}

function cleanLineStr(s = '') {
  return String(s || '')
    .replace(/(?<=[A-Za-zÀ-ž])\x00/g, 'ti')
    .replace(/\x00/g, '')
    .replace(/\u00a0/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function repairPdfLigatures(s = '') {
  return String(s || '')
    .replace(/(?<=[A-Za-zÀ-ž])\x00/g, 'ti')
    .replace(/\x00/g, '')
    .replace(/\u00a0/g, ' ');
}

function normalizeIsoOrEuDate(raw = '') {
  return cleanLineStr(raw);
}

/**
 * Cluster raw pdf.js items on a page into visual lines ordered top->bottom,
 * preserving spatial cell segments separated by larger horizontal gaps.
 */
function buildPageVisualRows(page) {
  const items = Array.isArray(page?.items) ? page.items : [];
  if (items.length === 0) {
    return String(page?.rawText || '')
      .split(/\r?\n/)
      .map((line, idx) => ({
        y: 1000 - idx * 14,
        text: cleanLineStr(line),
        segments: line ? [{ xStart: 0, xEnd: page?.width || 800, text: cleanLineStr(line) }] : [],
      }))
      .filter((r) => r.text.length > 0);
  }

  const normalized = items
    .map((it) => ({
      str: repairPdfLigatures(it.str ?? ''),
      x: Number(it.x) || 0,
      y: Number(it.y) || 0,
      w: Number(it.width) || Math.max(0, String(it.str || '').length * 4.5),
      h: Number(it.height) || 10,
    }))
    .filter((it) => it.str.trim().length > 0);

  // Sort top-to-bottom (higher y in PDF coordinates is higher on page)
  normalized.sort((a, b) => b.y - a.y || a.x - b.x);

  const lineClusters = [];
  for (const tok of normalized) {
    const tol = Math.max(3.5, Math.min(6.5, tok.h * 0.45));
    let target = null;
    for (let i = lineClusters.length - 1; i >= 0; i--) {
      if (Math.abs(lineClusters[i].y - tok.y) <= tol) {
        target = lineClusters[i];
        break;
      }
      if (lineClusters[i].y - tok.y > tol * 2) break;
    }
    if (!target) {
      lineClusters.push({ y: tok.y, tokens: [tok] });
    } else {
      target.tokens.push(tok);
    }
  }

  return lineClusters.map((cluster) => {
    cluster.tokens.sort((a, b) => a.x - b.x);
    const segments = [];
    for (const tok of cluster.tokens) {
      const prevSeg = segments[segments.length - 1];
      if (!prevSeg) {
        segments.push({
          xStart: tok.x,
          xEnd: tok.x + tok.w,
          text: tok.str.trim(),
        });
      } else {
        const gap = tok.x - prevSeg.xEnd;
        const isAlignedColonToken = tok.str.trim() === ':' && gap <= 85;
        if (gap > 26 && !isAlignedColonToken) {
          segments.push({
            xStart: tok.x,
            xEnd: tok.x + tok.w,
            text: tok.str.trim(),
          });
        } else {
          const needSpace =
            gap > 1.5 ||
            (!prevSeg.text.endsWith('-') &&
              !prevSeg.text.endsWith('/') &&
              !tok.str.trim().startsWith(':') &&
              !tok.str.trim().startsWith(','));
          prevSeg.text = cleanLineStr(
            prevSeg.text + (needSpace ? ' ' : '') + tok.str.trim()
          );
          prevSeg.xEnd = Math.max(prevSeg.xEnd, tok.x + tok.w);
        }
      }
    }
    return {
      y: cluster.y,
      segments,
      text: segments.map((s) => s.text).join('  '),
    };
  });
}

function buildAllPagesFullText(pages) {
  return pages
    .map((p) => {
      const rows = buildPageVisualRows(p);
      return rows.map((r) => r.text).join('\n');
    })
    .filter(Boolean)
    .join('\n\n');
}

function buildColumnsTextFromRows(rows, pageWidth) {
  const w = pageWidth || 800;
  const mid = w * 0.44;
  const leftLines = [];
  const rightLines = [];
  for (const row of rows) {
    const leftParts = [];
    const rightParts = [];
    for (const seg of row.segments) {
      if (seg.xStart < mid) leftParts.push(seg.text);
      else rightParts.push(seg.text);
    }
    if (leftParts.length > 0) leftLines.push(leftParts.join(' '));
    if (rightParts.length > 0) rightLines.push(rightParts.join(' '));
  }
  return {
    leftText: leftLines.join('\n'),
    rightText: rightLines.join('\n'),
  };
}

/**
 * Clean city & country extraction from a multi-line address block.
 */
function parseCityAndCountryFromAddressLines(lines) {
  const cleanedLines = (Array.isArray(lines) ? lines : String(lines || '').split(/\r?\n/))
    .map((l) => cleanLineStr(l))
    .filter(Boolean);

  let city = '';
  let country = '';

  // First check explicit country words across the address block
  for (let i = cleanedLines.length - 1; i >= 0; i--) {
    const token = cleanedLines[i].trim();
    const mapped = normalizeCountryCodeToken(token);
    if (mapped) {
      country = mapped;
      break;
    }
    // Check last comma segment first (e.g. "Doncaster, United Kingdom" or "Iernut, Romania")
    const commaSegs = token.split(/,+/).map((s) => s.trim()).filter(Boolean);
    const commaMapped = commaSegs.length > 0 ? normalizeCountryCodeToken(commaSegs[commaSegs.length - 1]) : '';
    if (commaMapped) {
      country = commaMapped;
      continue;
    }
    // Check last whitespace word (e.g. "Rotterdam NL")
    const parts = token.split(/[,\s]+/).filter(Boolean);
    const lastMapped = parts.length > 0 ? normalizeCountryCodeToken(parts[parts.length - 1]) : '';
    if (lastMapped) {
      country = lastMapped;
    }
  }

  // Search postal code + city patterns from bottom-to-top (city line sits below street)
  const cleanAddrLines = [];
  for (const rawLine of cleanedLines) {
    const stripped = rawLine
      .replace(/^(?:adresa(?:\s+(?:de\s+)?(?:desc[ăa]rcare|[îi]nc[ăa]rcare|livrare|preluare))?|address|adresse|loc|city|ort|plaats)\s*:\s*/i, '')
      .trim();
    if (
      !stripped ||
      /^(?:luni|mar[țt]i|miercuri|joi|vineri|s[âa]mb[ăa]t[ăa]|duminic[ăa]|mon|tue|wed|thu|fri|sat|sun)?\s*\d{1,2}[./-]\d{1,2}[./-]\d{2,4}(?:\s*[-–]\s*\d{1,2}:\d{2})?(?:\s*[-–]\s*BOOKING\s+REF.*)?$/i.test(stripped) ||
      /^BOOKING\s+REF\b/i.test(stripped)
    ) {
      continue;
    }
    cleanAddrLines.push(stripped);
  }

  for (let i = cleanAddrLines.length - 1; i >= 0; i--) {
    let ln = cleanAddrLines[i]
      .replace(/^(?:tel|telefon|phone)\.?\s*[:#]?\s*[+\d\s().-]{6,}[,;]\s*/i, '')
      .replace(/^(?:livrare|desc[ăa]rcare|descarcare)\s*(?::|->|→)\s*/i, '')
      .trim();
    if (
      !ln ||
      /^(?:tel|fax|email|e-mail|phone|contact|ref|note|iban|banca|bank|cont\s)/i.test(ln) ||
      /(?:iban|raiffeisen|sucursala|banca\s+)/i.test(ln)
    ) {
      continue;
    }

    // Skip single country name line
    if (normalizeCountryCodeToken(ln)) continue;

    // Inspect whole line and any comma-separated segments right-to-left (strips trailing country names first)
    const segCandidates = ln.includes(',')
      ? [
          ln,
          ...ln
            .split(/,+/)
            .map((s) => s.trim())
            .filter((s) => s && !normalizeCountryCodeToken(s))
            .reverse(),
        ]
      : [ln];

    for (const seg of segCandidates) {
      // Normalize "2718RV, Zoetermeer" or "32469, Petershagen" comma between postcode and city
      const segNormPostComma = seg.replace(/\b(\d{4}\s?[A-Za-z]{2}|\d{4,6}|\d{2}-\d{3}),\s*([A-Za-zÀ-ž])/g, '$1 $2');

      // Pattern 0: UK postcode inside/end of segment ("Magnavale Easton LTD Burton Lane – Grantham NG35 5AU" or "..., Corby NN17 5JF, UK")
      const segNoUkTrail = segNormPostComma
        .replace(/[,\s–—-]+(?:UK|United\s+Kingdom|Great\s+Britain|England|Scotland|Wales)\s*$/i, '')
        .trim();
      let m = /^(.+?)[,\s–—-]+([A-Z]{1,2}\d[A-Z\d]?\s*\d[A-Z]{2})\s*$/i.exec(segNoUkTrail);
      if (m && /[A-Z]{1,2}\d[A-Z\d]?\s*\d[A-Z]{2}$/i.test(segNoUkTrail)) {
        const beforePost = m[1].split(/[–—,-]/).pop() || '';
        const cand = cleanCityDisplayName(beforePost);
        if (cand) {
          country = country || 'GB';
          city = cand;
          break;
        }
      }

      // Pattern 0b: Romanian "comuna X, nr. Y, judetul Z, Post Code 417 315"
      m = /\bcomuna\s+([A-Za-zÀ-ž][A-Za-zÀ-ž\s-]{2,28})(?:,|$)/i.exec(segNormPostComma);
      if (m) {
        country = country || 'RO';
        city = cleanCityDisplayName(m[1]);
        if (city) break;
      }

      // Pattern 1: Prefix Country + Postal + City ("D-81829 München", "NL-3087 BM Rotterdam", "RO-410605 Oradea")
      m = /^([A-Z]{1,2})[-\s]+(\d{4,6}(?:\s?[A-Z]{2})?)[,\s]+(.+)$/.exec(segNormPostComma);
      if (m) {
        const cCode = normalizeCountryCodeToken(m[1]);
        if (cCode) country = country || cCode;
        city = cleanCityDisplayName(m[3]);
        if (city) break;
      }

      // Pattern 2: Dutch 4-digits + 2-letters (+ City) ("2676 LV Maasdijk", "2718RV Zoetermeer", "2718RV")
      m = /^(\d{4}\s?[A-Za-z]{2})(?:[,\s]+(.+))?$/.exec(segNormPostComma);
      if (m) {
        const letters = m[1].slice(-2).toUpperCase();
        if (!['KG', 'KM', 'CM', 'MM', 'AM', 'PM'].includes(letters)) {
          country = country || 'NL';
          if (m[2]) city = cleanCityDisplayName(m[2]);
          if (city) break;
        }
      }

      // Pattern 3: Polish XX-XXX + City ("00-001 Warszawa", "04-078 Warszawa")
      m = /^(\d{2}-\d{3})[,\s]+(.+)$/.exec(segNormPostComma);
      if (m) {
        country = country || 'PL';
        city = cleanCityDisplayName(m[2]);
        if (city) break;
      }

      // Pattern 4: Generic 4-6 digit postal code (or spaced 3+3 RO code) + City ("545100 Iernut", "417 315 ...", "81829 München", "32469 Petershagen")
      m = /^(\d{4,6}|\d{3}\s\d{3})[,\s]+([A-Za-zÀ-ž].+)$/.exec(segNormPostComma);
      if (m) {
        const rawCity = m[2].replace(/^[A-Z]{2}\s+(?=[A-Z]{2,})/, '');
        city = cleanCityDisplayName(rawCity);
        if (city) break;
      }
    }
    if (city) break;
  }

  // Fallback: check known city hubs in cleanAddrLines if postal line wasn't formatted cleanly
  if (!city) {
    for (let i = cleanAddrLines.length - 1; i >= 0; i--) {
      const ln = cleanAddrLines[i];
      if (/^(?:tel|fax|email|e-mail|str\.|strada|street)/i.test(ln)) continue;
      if (normalizeCountryCodeToken(ln)) continue;
      const parts = ln.split(/[,/–—]/).map((s) => cleanCityDisplayName(s)).filter(Boolean);
      for (const p of parts) {
        const probeCountry = lookupHubCountry(p, '');
        if (probeCountry) {
          city = p;
          if (!country) country = probeCountry;
          break;
        }
      }
      if (city) break;
    }
  }

  // Extract address cleanly without empty date/booking/tel/email fragments
  const addressLines = (cleanAddrLines.length > 0 ? cleanAddrLines : cleanedLines).filter(
    (l) => !/^(?:tel|fax|email|e-mail)\s*:/i.test(l)
  );

  // Special Romanian county -> commune or dual city cleanup ("Dumbravita - Timisoara" -> "Timisoara" or keep clean main city)
  if (city.includes(' - ')) {
    const subs = city.split(' - ').map((s) => s.trim()).filter(Boolean);
    const knownSub = subs.find((s) => lookupHubCountry(s, ''));
    if (knownSub) city = knownSub;
  }
  if (/^prahova$/i.test(city)) {
    const comLine = cleanedLines.find((l) => /^com\.?\s+/i.test(l));
    if (comLine) city = comLine.replace(/^com\.?\s+/i, '').trim();
  }
  if (/^mihai viteazu turda$/i.test(city)) {
    city = 'Turda';
  }

  if (city && !country) {
    country = lookupHubCountry(city, '');
  }

  const address = addressLines.join(', ');

  return { city, country, address };
}

function cleanCityDisplayName(raw = '') {
  let s = String(raw || '')
    .replace(/^(?:ort|city|stadt|stad|oraș|oras)\s*[:\-]\s*/i, '')
    .replace(
      /,\s*(?:RO|NL|DE|AT|HU|BE|FR|IT|ES|PL|SE|DK|CZ|SK|GB|UK|CH|Romania|România|Nederland|Netherlands|Olanda|Germany|Deutschland|Germania|Hongarije|Hungary|Ungaria|Austria|Österreich|France|Franța|Italia|Italy|Spain|Spania|España|Sweden|Suedia|Sverige|Poland|Polonia|Polska|Belgium|Belgia|België|Luxembourg|Switzerland|Denmark|Denemarken|Czechia)\s*$/i,
      ''
    )
    .replace(/\s*\((?:RO|NL|DE|AT|HU|BE|FR|IT|ES|PL|SE|DK|CZ|SK|GB|UK|CH)\)\s*$/i, '')
    .trim();
  if (/^\d+$/.test(s) || s.length < 2) return '';
  // Remove trailing punctuation
  s = s.replace(/[,;:.]+$/, '').trim();
  return s;
}

function computeAutoLdmFromPallets(pallets, palletType) {
  if (!Number.isFinite(pallets) || pallets < 1) return null;
  const factor =
    palletType === 'Blokpallet'
      ? 0.5
      : palletType === 'CC TAG 6'
        ? 0.312
        : 0.4;
  return Number(Math.min(13.6, Math.max(0.4, pallets * factor)).toFixed(2));
}

function mapPalletTypeFromText(raw = '') {
  const lower = String(raw || '').toLowerCase();
  if (lower.includes('eenmalig') || lower.includes('disposable') || lower.includes('one-way')) {
    return 'Eenmalige';
  }
  if (/\b(?:blok|block|industrial)\b|blok-?pal/i.test(lower)) {
    return 'Blokpallet';
  }
  if (/\b(?:cc\s*tag(?:\s*6)?|cc[-\s]?(?:container|trolley|kar(?:ren)?)|deense\s*kar|flower\s*trol|dk[-\s]*trol|trolleys?)\b/.test(lower)) {
    return 'CC TAG 6';
  }
  if (/\b(?:euro-?pal\w*|europal\w*|epal|ewp)\b/.test(lower)) {
    return 'Europallet';
  }
  return undefined;
}

function normalizePlateText(raw = '') {
  const clean = String(raw || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
  const m = /^([A-Z]{1,2})(\d{2,3})([A-Z]{2,3})$/.exec(clean);
  if (m) return `${m[1]} ${m[2]} ${m[3]}`;
  return String(raw || '').trim();
}

function buildConfidenceFields(item) {
  const fields = [];
  if (item.client) fields.push('Client');
  if (item.fromCity) fields.push('Încărcare');
  if (item.toCity) fields.push('Descărcare');
  if (item.deliveryDateTime) fields.push('Data descărcării');
  if (item.ldm != null) fields.push('LDM');
  if (item.weightTons != null) fields.push('Tonaj');
  if (item.pallets != null) fields.push('Paleți');
  if (item.tempCelsius != null) fields.push('Temp');
  if (item.revenueEur != null) fields.push('Tarif EUR');
  if (item.clientRef) fields.push('Ref');
  return fields;
}

/**
 * MODEL 1: Multi-stop Laadlijst / Loslijst (H.Z. Logistics, Wolter Koops, FloraHolland, etc.)
 * Uses exact PDF (x, y) spatial zoning so Left/Middle/Right columns inside each lot NEVER mix.
 */
function tryParseLaadlijstPdf(pages, rawFullText) {
  const isLaadlijst =
    /laadlijst\s*\/\s*loslijst/i.test(rawFullText) ||
    ((/comanda\s+vanzari|verkooporder|sales\s*order/i.test(rawFullText)) &&
      (/cumparator|cump[ăa]r[ăa]tor|sursa|ruta\s+de\s+tranzit/i.test(rawFullText)));

  if (!isLaadlijst) return null;

  // Header metadata from page 1 (isolated by left column so middle Tel/Fax never attaches)
  const tripHeader = {};
  const p1LeftHeader = (pages[0] ? buildPageVisualRows(pages[0]) : [])
    .slice(0, 14)
    .flatMap((r) =>
      r.segments
        .filter((seg) => seg.xStart < (pages[0]?.width || 800) * 0.36)
        .map((seg) => seg.text)
    )
    .join('\n');
  const mTrip = /Cursa\s*[:\-]?\s*(\d{3,8})/i.exec(p1LeftHeader || rawFullText);
  if (mTrip) tripHeader.tripRef = mTrip[1];
  const mDate = /Data\s*[:\-]?\s*(\d{2}\/\d{2}\/\d{4}(?:\s+\d{2}:\d{2})?)/i.exec(p1LeftHeader || rawFullText);
  if (mDate) tripHeader.tripDate = mDate[1];
  const mTruck = /Autocamion\s*[:\-]?\s*([A-Z]{1,2}\s?\d{2,3}\s?[A-Z]{2,3}|[A-Z0-9-]{5,10})/i.exec(
    p1LeftHeader || rawFullText
  );
  if (mTruck) tripHeader.truckPlate = normalizePlateText(mTruck[1]);
  const mTrailer = /Semiremorca\s*[:\-]?\s*([A-Z]{1,2}\s?\d{2,3}\s?[A-Z]{2,3}|[A-Z0-9-]{5,10})/i.exec(
    p1LeftHeader || rawFullText
  );
  if (mTrailer) tripHeader.trailerPlate = normalizePlateText(mTrailer[1]);
  const mSub = /Subcontractor\s*[:\-]?\s*([^\n]+)/i.exec(p1LeftHeader || rawFullText);
  if (mSub) tripHeader.subcontractor = cleanLineStr(mSub[1]);

  // Extract issuer company (top center/right header on page 1 if not Blue Trans)
  let issuerCompany = '';
  const p1Rows = pages[0] ? buildPageVisualRows(pages[0]) : [];
  for (const r of p1Rows.slice(0, 10)) {
    for (const seg of r.segments) {
      if (
        seg.xStart >= (pages[0]?.width || 800) * 0.3 &&
        /(?:s\.?r\.?l\.?|b\.?v\.?|gmbh|logistics|transport)/i.test(seg.text) &&
        !isOwnCarrierName(seg.text) &&
        !/^e-mail:/i.test(seg.text)
      ) {
        issuerCompany = seg.text;
        break;
      }
    }
    if (issuerCompany) break;
  }

  // Segment across all pages into individual "Comanda vanzari" lot records using y-bounds
  const lotRecords = [];
  for (const page of pages) {
    const w = page.width || 840;
    const rows = buildPageVisualRows(page);
    const startRowIndices = [];
    rows.forEach((r, idx) => {
      if (
        r.segments.some((s) =>
          /^(?:Comanda\s+vanzari|Verkooporder|Sales\s+Order)\s*:/i.test(s.text)
        )
      ) {
        startRowIndices.push(idx);
      }
    });

    for (let sIdx = 0; sIdx < startRowIndices.length; sIdx++) {
      const fromRowIdx = startRowIndices[sIdx];
      const nextStopRow = startRowIndices[sIdx + 1] ?? rows.length;
      // Stop before footer or totals line
      let endRowIdx = nextStopRow;
      for (let k = fromRowIdx + 1; k < nextStopRow; k++) {
        if (
          rows[k].segments.some((seg) =>
            /^(?:totaluri|Aantal\s+Europallets|8\s+points\s+to\s+check|\d{2}-\d{2}-\d{4}\s+\d{2}:\d{2}\s+rapport|Pagina\s+\d+)/i.test(
              seg.text
            )
          )
        ) {
          endRowIdx = k;
          break;
        }
      }

      const slice = rows.slice(fromRowIdx, endRowIdx);
      const leftSegs = [];
      const midSegs = [];
      const rightSegs = [];

      for (const r of slice) {
        for (const seg of r.segments) {
          const rx = seg.xStart / w;
          if (rx < 0.36) leftSegs.push(seg.text);
          else if (rx < 0.64) midSegs.push(seg.text);
          else rightSegs.push(seg.text);
        }
      }

      const leftText = leftSegs.join('\n');
      const midText = midSegs.join('\n');
      const rightText = rightSegs.join('\n');
      const lotFullText = `${leftText}\n${midText}\n${rightText}`;

      // Sales order & buyer
      const mOrderNo = /(?:Comanda\s+vanzari|Verkooporder|Sales\s+Order)\s*:\s*([A-Z0-9/_-]+)/i.exec(
        leftText
      );
      const mBuyer = /(?:Cumparator|Cump[ăa]r[ăa]tor|Buyer)\s*:\s*([^\n]+)/i.exec(rightText);
      const mLoadingDate = /Incarcare\s*:\s*([^\n]+)/i.exec(leftText);
      const mDeliveryDate = /Descarcare\s*:\s*([^\n]+)/i.exec(rightText);

      // Left Adresa block (up to pallets line or empty/Referinta/Note)
      const pickupBlock = extractBlockAfterLabel(leftSegs, /^Adresa\s*:/i, /^(?:\d+\s+(?:Euro|Blok|Eenmalig|CC)|Referinta|Note|Sursa)/i);
      const deliveryBlock = extractBlockAfterLabel(
        rightSegs,
        /^Adresa\s*:/i,
        (ln) =>
          /^(?:Referinta|Note|Unloading)/i.test(ln) ||
          /^[A-Z0-9_]{8,}$/.test(ln) ||
          /^x$/i.test(ln)
      );

      // Prefer Sursa city/company fallback if Adresa isn't populated on left
      let pickupParsed = parseCityAndCountryFromAddressLines(pickupBlock);
      if (!pickupParsed.city) {
        const sursaBlock = extractBlockAfterLabel(midSegs, /^Sursa\s*:/i, /^(?:Ruta|Colli|Temp|Information)/i);
        if (sursaBlock.length > 0) pickupParsed = parseCityAndCountryFromAddressLines(sursaBlock);
      }
      const deliveryParsed = parseCityAndCountryFromAddressLines(deliveryBlock);

      // Pallets + PalletType + Cargo desc on left
      let pallets = null;
      let palletType = undefined;
      let cargoDesc = '';
      for (const l of leftSegs) {
        const mp = /^(\d{1,2})\s+(Europallet|Blokpallet|Eenmalige\s+europal[a-z]*|CC\s*TAG\s*6)(?:\s+(.+))?$/i.exec(
          l
        );
        if (mp) {
          pallets = Number(mp[1]);
          palletType = mapPalletTypeFromText(mp[2]);
          if (mp[3]) cargoDesc = cleanLineStr(mp[3]);
          break;
        }
      }
      if (!cargoDesc) {
        const descHint = midSegs.find(
          (l) =>
            !/^(?:Sursa|Ruta|Colli|Temp|Information|ALWAYS|IN CASE|PLANNING)/i.test(l) &&
            !/\d+\.\d+\s*LDM/i.test(l) &&
            !/^\d{4}\s?[A-Z]{2}/i.test(l) &&
            !normalizeCountryCodeToken(l) &&
            /[A-Za-z]{4,}/.test(l)
        );
        if (descHint && pallets != null) cargoDesc = '';
      }

      // Colli
      const mColli = /Colli\s*:\s*(\d+)/i.exec(midText + '\n' + leftText);
      const colli = mColli && Number(mColli[1]) > 0 ? Number(mColli[1]) : null;

      // LDM (could be in midSegs or rightSegs depending on layout)
      const mLdm = /(\d+(?:[.,]\d+)?)\s*LDM/i.exec(lotFullText);
      const ldm = mLdm ? parseSimpleDecimal(mLdm[1]) : null;

      // Weight in kg/t
      const mKg = /(\d+(?:[.,]\d+)?)\s*kg\b/i.exec(lotFullText);
      const weightTons = mKg
        ? Math.max(0.05, Number(((parseLocaleDecimal(mKg[1]) || 0) / 1000).toFixed(2)))
        : null;

      // Temperature (e.g. "Temp : +15°C inclusiv +16°C")
      const mTemp = /Temp\s*:\s*([+-]?\s*\d{1,2}(?:[.,]\d)?)\s*°?\s*C(?:\s*(?:inclusiv|tot|\.\.|-|to)\s*([+-]?\s*\d{1,2}(?:[.,]\d)?)\s*°?\s*C)?/i.exec(
        lotFullText
      );
      const tempCelsius = mTemp ? parseSimpleDecimal(mTemp[1].replace(/\s+/g, '')) : null;
      const tempRangeText = mTemp
        ? mTemp[2]
          ? `${mTemp[1].replace(/\s+/g, '')}°C .. ${mTemp[2].replace(/\s+/g, '')}°C`
          : `${mTemp[1].replace(/\s+/g, '')}°C`
        : '';

      // References
      const mRef = /Referinta\s*:\s*([^\n]+)/i.exec(leftText + '\n' + rightText);
      const orderRef = mOrderNo ? mOrderNo[1].trim() : '';
      const extraRef = mRef ? cleanLineStr(mRef[1]) : '';
      const clientRef = [orderRef ? `Com. ${orderRef}` : '', extraRef]
        .filter(Boolean)
        .join(' · ')
        .slice(0, 80);

      // Notes / Doorcode
      const mDoor = /(?:Doorcode|DOORCODE)\s*:\s*([^\n]+)/i.exec(lotFullText);
      const notes = mDoor ? `Doorcode: ${cleanLineStr(mDoor[1])}` : '';

      const clientName =
        cleanLineStr(mBuyer?.[1] || '') || issuerCompany || 'Client PDF';

      const lotItem = sanitizeParsedOrderItem(
        {
          client: clientName,
          fromCity: pickupParsed.city,
          fromCountry: pickupParsed.country,
          pickupAddress: pickupParsed.address,
          toCity: deliveryParsed.city,
          toCountry: deliveryParsed.country,
          deliveryAddress: deliveryParsed.address,
          loadingDateTime: mLoadingDate ? cleanLineStr(mLoadingDate[1]) : '',
          deliveryDateTime: mDeliveryDate ? cleanLineStr(mDeliveryDate[1]) : '',
          ldm,
          weightTons,
          pallets,
          palletType,
          colli,
          tempCelsius,
          tempRangeText,
          revenueEur: null,
          clientRef,
          cargoDesc,
          notes,
        },
        lotRecords.length + 1
      );
      lotRecords.push(lotItem);
    }
  }

  // Extract footer totals from last page ("totaluri" block)
  const mTotalLdm = /Metrii\s+incarcati\s*:\s*(\d+(?:[.,]\d+)?)/i.exec(rawFullText);
  const mTotalKg = /Greutate\s*:\s*(\d+(?:[.,]\d+)?)\s*kg/i.exec(rawFullText);
  const mTotalEuro = /Europallet\s*:\s*(\d+)/i.exec(rawFullText);
  const mTotalBlok = /Blokpallet\s*:\s*(\d+)/i.exec(rawFullText);
  const mTotalEenm = /Eenmalige\s+europal[a-z]*\s*:\s*(\d+)/i.exec(rawFullText);

  const sumPalletsFromLots = lotRecords.reduce((acc, o) => acc + (o.pallets || 0), 0);
  const totalPalletsFooter =
    (mTotalEuro ? Number(mTotalEuro[1]) : 0) +
    (mTotalBlok ? Number(mTotalBlok[1]) : 0) +
    (mTotalEenm ? Number(mTotalEenm[1]) : 0);
  const totalPallets = totalPalletsFooter > 0 ? totalPalletsFooter : sumPalletsFromLots || null;

  const sumLdmFromLots = Number(
    lotRecords.reduce((acc, o) => acc + (o.ldm || 0), 0).toFixed(2)
  );
  const totalLdm = mTotalLdm
    ? parseSimpleDecimal(mTotalLdm[1])
    : sumLdmFromLots > 0
      ? Math.min(13.6, sumLdmFromLots)
      : null;

  const totalWeightTons = mTotalKg
    ? Number(((parseLocaleDecimal(mTotalKg[1]) || 0) / 1000).toFixed(2))
    : lotRecords.reduce((acc, o) => acc + (o.weightTons || 0), 0) || null;

  tripHeader.totalLdm = totalLdm;
  tripHeader.totalPallets = totalPallets;
  tripHeader.totalWeightTons = totalWeightTons;

  if (lotRecords.length === 0) return null;

  const first = lotRecords[0];
  const last = lotRecords[lotRecords.length - 1];
  const distinctBuyers = Array.from(new Set(lotRecords.map((o) => o.client).filter(Boolean)));
  const combinedClient =
    issuerCompany && distinctBuyers.length > 1
      ? issuerCompany
      : distinctBuyers[0] || issuerCompany || first.client;

  const sumColli = lotRecords.reduce((acc, o) => acc + (o.colli || 0), 0);
  const combinedSummary =
    lotRecords.length > 1
      ? sanitizeParsedOrderItem(
          {
            client: combinedClient,
            fromCity: first.fromCity,
            fromCountry: first.fromCountry,
            pickupAddress: first.pickupAddress,
            toCity: last.toCity || first.toCity,
            toCountry: last.toCountry || first.toCountry,
            deliveryAddress: last.deliveryAddress || first.deliveryAddress,
            loadingDateTime: first.loadingDateTime,
            deliveryDateTime: last.deliveryDateTime || first.deliveryDateTime,
            ldm: totalLdm,
            weightTons: totalWeightTons,
            pallets: totalPallets,
            palletType: 'Europallet',
            colli: sumColli > 0 ? sumColli : null,
            tempCelsius: first.tempCelsius,
            tempRangeText: first.tempRangeText,
            revenueEur: null,
            clientRef: tripHeader.tripRef
              ? `Cursa ${tripHeader.tripRef} (${lotRecords.length} partide)`
              : `${lotRecords.length} partide PDF`,
            cargoDesc: `${lotRecords.length} loturi grupaj (${distinctBuyers.slice(0, 3).join(', ')})`,
            notes: tripHeader.trailerPlate
              ? `Remorcă PDF: ${tripHeader.trailerPlate}`
              : '',
          },
          0
        )
      : null;

  return {
    detectedTemplate:
      lotRecords.length > 1
        ? `Laadlijst / Loslijst (${lotRecords.length} comenzi)`
        : 'Laadlijst / Loslijst',
    language: 'RO / NL',
    confidence: 'high',
    tripHeader,
    orders: lotRecords,
    combinedSummary,
  };
}

function extractBlockAfterLabel(lines, startRegex, stopCondition) {
  const out = [];
  let capturing = false;
  const shouldStop = (ln) =>
    typeof stopCondition === 'function' ? stopCondition(ln) : stopCondition.test(ln);
  for (const raw of lines) {
    const ln = cleanLineStr(raw);
    if (!ln) {
      if (capturing && out.length >= 2) break;
      continue;
    }
    if (!capturing) {
      if (startRegex.test(ln)) {
        capturing = true;
        const remainder = ln.replace(startRegex, '').trim();
        if (remainder) out.push(remainder);
      }
      continue;
    }
    if (shouldStop(ln) || startRegex.test(ln)) break;
    out.push(ln);
    if (out.length >= 6) break;
  }
  return out;
}

/**
 * Extract structured stop from AS Czech / tabular rows where the header splits across y-lines:
 * y=462: "Data si Ora | Tara | Judet | Localitate | Adresa | Companie"
 * y=456..444: "Locatie si data / 2026-11-27 / incarcare: | Hungary | 4552 | Napkor 4552 | Kalloi ut 58 | NATIVUS..."
 */
function extractTabularStopAfterLabel(rows, kind /* 'load' | 'unload' */) {
  const kindWord = kind === 'load' ? /incarcare|încărcare/i : /descarcare|descărcare/i;
  for (let i = 0; i < rows.length; i++) {
    const r = rows[i];
    if (!kindWord.test(r.text)) continue;
    const prevText = rows[i - 1]?.text || '';
    const prev2Text = rows[i - 2]?.text || '';
    const prev3Text = rows[i - 3]?.text || '';
    const hasTableContext =
      /locatie\s+si\s+data/i.test(`${prev2Text} ${prevText} ${r.text}`) ||
      /tara\s+.*localitate/i.test(`${prev3Text} ${prev2Text} ${prevText}`);
    if (!hasTableContext) continue;

    // Gather all segments around rows[i-2..i+1] separated from column 0 labels
    const nearby = [rows[i - 2], rows[i - 1], rows[i], rows[i + 1]].filter(Boolean);
    const allSegs = nearby.flatMap((nr) => nr.segments);
    const colSegs = nearby.flatMap((nr) =>
      nr.segments.filter((s) => !kindWord.test(s.text) && !/^locatie\s+si\s+data$/i.test(s.text))
    );

    const dateSeg = allSegs.find((s) => /^\d{4}-\d{2}-\d{2}$/.test(s.text));
    const timeSeg = allSegs.find((s) => /^\d{2}:\d{2}(?:\/\d{2}:\d{2})?$/.test(s.text));
    const countrySeg = colSegs.find(
      (s) =>
        s.xStart >= 130 &&
        s.xStart < 205 &&
        normalizeCountryCodeToken(s.text.replace(/\b\d{4,6}\b/g, '').trim())
    );
    const postalSeg = colSegs.find(
      (s) => s.xStart >= 200 && s.xStart < 260 && /^\d{4,6}$/.test(s.text)
    );
    const citySeg = colSegs.find((s) => s.xStart >= 255 && s.xStart < 338);
    const addrSeg = colSegs.find((s) => s.xStart >= 338 && s.xStart < 435);
    const compSegs = colSegs.filter((s) => s.xStart >= 435);

    if (countrySeg || citySeg) {
      const countryCleanText = countrySeg ? countrySeg.text.replace(/\b\d{4,6}\b/g, '').trim() : '';
      const country = countryCleanText ? normalizeCountryCodeToken(countryCleanText) : '';
      const postalFromCity = citySeg?.text.match(/\b(\d{4,6})\b/)?.[1] || '';
      const streetAfterPostal = citySeg?.text.match(/\b\d{4,6}\s+(.+)$/)?.[1] || '';
      const rawCity = (citySeg?.text || '').replace(/\s+\d{4,6}.*$/, '').trim();
      const city = cleanCityDisplayName(rawCity);
      const fullAddr = [
        compSegs.map((s) => s.text).join(' '),
        streetAfterPostal || addrSeg?.text,
        postalSeg?.text || postalFromCity,
        city,
        countryCleanText,
      ]
        .filter(Boolean)
        .join(', ');
      return {
        city,
        country,
        address: fullAddr,
        dateTime: [dateSeg?.text, timeSeg?.text].filter(Boolean).join(' '),
      };
    }
  }
  return null;
}

/**
 * Spatial extractor for Transportorder / Laadinstructie pages where LEFT column holds
 * addresses ("Laad adres:", "Los adres:", "Prijsafspraak:") and RIGHT column holds cargo metrics.
 */
function tryParseSingleTransportorderPage(page, pageIndex = 1) {
  const rows = buildPageVisualRows(page);
  const w = page?.width || 600;
  const mid = w * 0.48;
  const fullText = rows.map((r) => r.text).join('\n');
  if (!/transportorder/i.test(fullText) || !/\bladen\b/i.test(fullText) || !/\blossen\b/i.test(fullText)) {
    return null;
  }

  let client = '';
  for (const r of rows) {
    if (r.y >= 760) {
      const cand = r.segments.find(
        (s) =>
          s.xStart < mid + 20 &&
          /(?:b\.?v\.?|s\.?r\.?l\.?|gmbh|sp\.?\s*z|logistics|transport)/i.test(s.text) &&
          !isOwnCarrierName(s.text)
      );
      if (cand) {
        client = cleanLineStr(cand.text);
        break;
      }
    }
  }

  const leftOnlyLines = rows
    .filter((r) => !/transportorder|shipment\s+id|blz\s+\d|vervoerder|opdrachtgever/i.test(r.text))
    .map((r) =>
      r.segments
        .filter((s) => s.xStart < mid)
        .map((s) => s.text)
        .join(' ')
        .trim()
    )
    .filter(Boolean);

  const rightOnlyLines = rows
    .map((r) =>
      r.segments
        .filter((s) => s.xStart >= mid)
        .map((s) => s.text)
        .join(' ')
        .trim()
    )
    .filter(Boolean);

  const stopLeftRx =
    /^(?:laden\s+in\s+opdracht\s+van|lossen\s+in\s+opdracht\s+van|laad\s*datum|los\s*datum|laad\s*adres|los\s*adres|instructies|prijsafspraak|opmerkingen|lossen\b|laden\b)/i;

  const pickupLines = extractBlockAfterLabel(leftOnlyLines, /^laad\s*adres\s*:\s*/i, stopLeftRx);
  const deliveryLines = extractBlockAfterLabel(leftOnlyLines, /^los\s*adres\s*:\s*/i, stopLeftRx);
  const pickupParsed = parseCityAndCountryFromAddressLines(pickupLines);
  const deliveryParsed = parseCityAndCountryFromAddressLines(deliveryLines);

  const mShipId = /shipment\s*id\s*[:#]?\s*([A-Z0-9_-]{4,25})/i.exec(fullText);
  const mRefLoad = /referen(?:t|c)ie?\s+laden\s*:\s*([^\n]{2,40})/i.exec(rightOnlyLines.join('\n'));
  const refLoadClean = mRefLoad && /[0-9]/.test(mRefLoad[1]) ? cleanLineStr(mRefLoad[1]) : '';
  const clientRef = cleanLineStr([mShipId?.[1], refLoadClean].filter(Boolean).join(' / '));

  const mLoadDate = /laaddatum\s*:\s*(\d{1,2}[./-]\d{1,2}[./-]\d{2,4}(?:\s+\d{2}:\d{2}(?:\s+\d{2}:\d{2})?)?)/i.exec(fullText);
  const mDelivDate = /losdatum\s*:\s*(\d{1,2}[./-]\d{1,2}[./-]\d{2,4}(?:\s+\d{2}:\d{2}(?:\s+\d{2}:\d{2})?)?)/i.exec(fullText);

  const mLdm = /(?:laadmeters?|lademeter|ldm)\s*:\s*(\d{1,2}(?:[.,]\d{1,2})?)\s*(?:lm|ldm)?/i.exec(rightOnlyLines.join('\n'));
  const ldm = mLdm ? parseSimpleDecimal(mLdm[1]) : null;

  const mKg = /gewicht\s*:\s*(\d{1,3}(?:[.,]\d{3})*|\d+(?:[.,]\d+)?)\s*kg\b/i.exec(rightOnlyLines.join('\n'));
  const weightTons = mKg ? Number(Math.min(24.0, (parseLocaleDecimal(mKg[1]) || 0) / 1000).toFixed(2)) : null;

  let revenueEur = null;
  const priceLine = rows.find((r) => /prijsafspraak/i.test(r.text));
  if (priceLine) {
    const mEur = /(\d{1,3}(?:[.,]\d{3})*(?:[.,]\d{1,2})?)/.exec(priceLine.text);
    if (mEur) {
      const v = parseLocaleDecimal(mEur[1]);
      if (v != null && v >= 20 && v <= 25000) revenueEur = Math.round(v);
    }
  }

  const mGoods = /soort\s+goederen\s*:\s*([^\n]{2,50})/i.exec(rightOnlyLines.join('\n'));
  const mNotes = /opmerkingen\s*:\s*([^\n]{2,120})/i.exec(fullText);

  return sanitizeParsedOrderItem(
    {
      client,
      fromCity: pickupParsed.city,
      fromCountry: pickupParsed.country,
      pickupAddress: pickupParsed.address,
      toCity: deliveryParsed.city,
      toCountry: deliveryParsed.country,
      deliveryAddress: deliveryParsed.address,
      loadingDateTime: mLoadDate ? cleanLineStr(mLoadDate[1]) : '',
      deliveryDateTime: mDelivDate ? cleanLineStr(mDelivDate[1]) : '',
      ldm,
      weightTons,
      revenueEur,
      clientRef,
      cargoDesc: mGoods ? cleanLineStr(mGoods[1]) : '',
      notes: mNotes ? cleanLineStr(mNotes[1]) : '',
    },
    pageIndex
  );
}

/**
 * MODEL 2+: Universal European Single/Multi-Column Order Extractor
 * Covers German (Transportauftrag), Dutch (Transportopdracht), Polish (Zlecenie transportowe),
 * English (Transport Order / TimoCom / 123Cargo), Romanian (Comandă de Transport), French/Spanish/Italian.
 */
function parseUniversalEuropeanOrder(pages, rawFullText) {
  const detectedModel = detectTemplateAndLanguage(rawFullText);

  // Check if document is a multi-page Dutch/EU Transportorder (e.g., 1 drop per page)
  if (pages.length >= 1) {
    const pageDrops = pages
      .map((p, idx) => tryParseSingleTransportorderPage(p, idx + 1))
      .filter((it) => it && (it.fromCity || it.toCity));
    if (pageDrops.length > 0) {
      const totalRev = pageDrops.reduce((s, o) => s + (o.revenueEur || 0), 0);
      const firstDrop = pageDrops[0];
      const combinedSummary =
        pageDrops.length > 1
          ? sanitizeParsedOrderItem(
              {
                ...firstDrop,
                clientRef: firstDrop.clientRef,
                deliveryAddress: pageDrops.map((o) => o.toCity).filter(Boolean).join(' / '),
                toCity: pageDrops[pageDrops.length - 1].toCity || firstDrop.toCity,
                toCountry: pageDrops[pageDrops.length - 1].toCountry || firstDrop.toCountry,
                revenueEur: totalRev > 0 ? totalRev : firstDrop.revenueEur,
              },
              0
            )
          : null;
      return {
        detectedTemplate:
          pageDrops.length > 1
            ? `${detectedModel.template} (${pageDrops.length} opriri)`
            : detectedModel.template,
        language: detectedModel.language,
        confidence: firstDrop.fromCity && firstDrop.toCity ? 'high' : 'medium',
        orders: pageDrops,
        combinedSummary,
      };
    }
  }

  // Gather candidate left-column & right-column blocks + linear lines across pages
  const allRows = pages.flatMap((p) => buildPageVisualRows(p));
  const linearLines = allRows.map((r) => r.text).filter(Boolean);

  let columnLeftLines = [];
  let columnRightLines = [];
  for (const p of pages) {
    const cols = buildColumnsTextFromRows(buildPageVisualRows(p), p.width || 800);
    if (cols.leftText) columnLeftLines.push(...cols.leftText.split('\n'));
    if (cols.rightText) columnRightLines.push(...cols.rightText.split('\n'));
  }

  // Search labels in column-preserved view first, then fallback to linear view
  const loadingHeaderRx =
    /^(?:locatie\s+si\s+data\s+incarcare|înc[ăa]rcare|incarcare|loc(?:ul)?\s+(?:de\s+)?[îi]nc[ăa]rcare|adresa\s+[îi]nc[ăa]rcare|za[łl]adun(?:ek|ku)|miejsce\s+za[łl]adunku|expeditor|ridicare|beladestelle|ladestelle|ladeadresse|beladeadresse|abholung|absender|loading(?:\s+place|\s+address)?|pick-?up(?:\s+address|\s+place)?|collection(?:\s+address)?|shipper|origin|laad\s*adres|laad\s*plaats|afzender|lieu\s+d['’]?enl[èe]vement|chargement|exp[ée]diteur|lugar\s+de\s+carga|carico|mittente|from)\s*(?::|\b)/i;
  const deliveryHeaderRx =
    /^(?:locatie\s+si\s+data\s+descarcare|desc[ăa]rcare|descarcare|loc(?:ul)?\s+(?:de\s+)?desc[ăa]rcare|adresa\s+desc[ăa]rcare|roz[łl]adun(?:ek|ku)|miejsce\s+roz[łl]adunku|livrare|destinatar|destina[țt]ie|entladestelle|entladeadresse|abladestelle|lieferadresse|zustellung|empf[äa]nger|unloading(?:\s+place|\s+address)?|delivery(?:\s+address|\s+place)?|consignee|destination|los\s*adres|los\s*plaats|ontvanger|livraison|destinataire|lugar\s+de\s+entrega|scarico|destinatario|to)\s*(?::|->|→|\b)/i;
  const stopSectionRx =
    /^(?:locatie\s+si\s+data|adresa\s+(?:de\s+)?desc[ăa]rcare|adresa\s+(?:de\s+)?livrare|livrare\s*:|desc[ăa]rcare|descarcare|înc[ăa]rcare|incarcare|za[łl]adun|roz[łl]adun|data\s+(?:za|roz)[łl]adunku|nazwa\s+towaru|ilo[śs][ćc]|waga|odprawa|entladestelle|beladestelle|ladestelle|lieferadresse|delivery|unloading|loading|pick-?up|los\s*adres|laad\s*adres|laden\s+in\s+opdracht|lossen\s+in\s+opdracht|livraison|destinataire|chargement|enl[èe]vement|scarico|destinatario|descarga|marf[ăa]|m[ăa]rfuri|goods|cargo|ware|ladegut|tarif|pre[țt]|pret|freight|fracht|vrachtprijs|prix|precio|prezzo|agreed\s*rate|rate|total|ldm\b|lademeter|laadmeter|greutate|tonaj|weight|gewicht|brutto|pale[țt]i|pallets?|paletten|temp(?:eratur)?|numar\s+auto|tip\s+auto|\d{1,2}\s*(?:x\s*)?(?:europal|euro-?pal|epal|blok|block|eenmalig|pal\b|pallet|palet|cc[\s-]*tag|cc[-\s]*(?:container|trolley|kar)|trolley|colli)|observa[țt]ii|note|remarks|bemerkungen|referin[țt]|ref\.|po\s|data\s+emitere|conditions|conditii|diagrama|booking\s+ref|mentiuni)/i;

  const tabularLoadStop = extractTabularStopAfterLabel(allRows, 'load');
  const tabularDelivStop = extractTabularStopAfterLabel(allRows, 'unload');

  let pickupLines = extractBlockAfterLabel(columnLeftLines, loadingHeaderRx, stopSectionRx);
  if (pickupLines.length === 0) {
    pickupLines = extractBlockAfterLabel(columnRightLines, loadingHeaderRx, stopSectionRx);
  }
  if (pickupLines.length === 0) {
    pickupLines = extractBlockAfterLabel(linearLines, loadingHeaderRx, stopSectionRx);
  }
  // If loading header immediately followed by date ("Incarcare: Luni 23.11.2026 - 09:00" then "Sediu: comuna..."), strip leading date line for address extraction
  const pickupAddrOnly = pickupLines.filter(
    (l) => !/^(?:luni|mar[țt]i|miercuri|joi|vineri|s[âa]mb[ăa]t[ăa]|duminic[ăa]|mon|tue|wed|thu|fri|sat|sun)?\s*\d{1,2}[./-]\d{1,2}[./-]\d{2,4}/i.test(l)
  );
  // Look ahead for explicit address labels (handling "Adresa descarcare:", "Adresa de descarcare:", "Adresa livrare:")
  const explicitPickupAddr = extractBlockAfterLabel(
    linearLines,
    /^adresa\s+(?:de\s+)?(?:[îi]nc[ăa]rcare|preluare)\s*(?::|\b)\s*/i,
    stopSectionRx
  );
  const explicitDelivAddr = extractBlockAfterLabel(
    linearLines,
    /^(?:adresa\s+(?:de\s+)?(?:desc[ăa]rcare|livrare)|loc(?:\s+de)?\s+desc[ăa]rcare)\s*(?::|->|→|\b)\s*|^(?:livrare)\s*(?:->|→)\s*/i,
    stopSectionRx
  );

  let deliveryLines = extractBlockAfterLabel(columnRightLines, deliveryHeaderRx, stopSectionRx);
  if (deliveryLines.length === 0) {
    deliveryLines = extractBlockAfterLabel(columnLeftLines, deliveryHeaderRx, stopSectionRx);
  }
  if (deliveryLines.length === 0) {
    deliveryLines = extractBlockAfterLabel(linearLines, deliveryHeaderRx, stopSectionRx);
  }
  const deliveryAddrOnly = deliveryLines.filter(
    (l) => !/^(?:luni|mar[țt]i|miercuri|joi|vineri|s[âa]mb[ăa]t[ăa]|duminic[ăa]|mon|tue|wed|thu|fri|sat|sun)?\s*\d{1,2}[./-]\d{1,2}[./-]\d{2,4}/i.test(l) && !/\bBOOKING\s+REF\b/i.test(l)
  );

  const chosenPickupBlock =
    explicitPickupAddr.length > 0 ? explicitPickupAddr : pickupAddrOnly.length > 0 ? pickupAddrOnly : pickupLines;
  const chosenDelivBlock =
    explicitDelivAddr.length > 0 ? explicitDelivAddr : deliveryAddrOnly.length > 0 ? deliveryAddrOnly : deliveryLines;

  let pickupParsed = tabularLoadStop
    ? { city: tabularLoadStop.city, country: tabularLoadStop.country, address: tabularLoadStop.address }
    : parseCityAndCountryFromAddressLines(chosenPickupBlock);
  let deliveryParsed = tabularDelivStop
    ? { city: tabularDelivStop.city, country: tabularDelivStop.country, address: tabularDelivStop.address }
    : parseCityAndCountryFromAddressLines(chosenDelivBlock);

  // If explicit delivery/pickup address block has lines but city extraction didn't match a known hub/postal pattern,
  // extract a clean city/destination token directly from that block (excluding trailing country tokens & postal prefixes)
  const extractFallbackCityFromSegments = (addr) => {
    const segs = String(addr || '')
      .split(/[,–—\-/\n]+/)
      .map((s) => cleanCityDisplayName(s.replace(/^(?:[A-Z]{1,2}[-\s]+)?(?:\d{4,6}|\d{2}-\d{3}|\d{3}\s\d{3})\s+/, '')))
      .filter(
        (s) =>
          s &&
          !normalizeCountryCodeToken(s) &&
          !/^(?:str\.?|strada|street|road|lane|nr\.?\s*\d+|unit\s+\d+|parc|park|sediu|srl|ltd|gmbh|bv)$/i.test(s) &&
          !/^\d+$/.test(s)
      );
    return segs.length > 0 ? segs[segs.length - 1].slice(0, 48) : '';
  };
  if (!deliveryParsed.city && deliveryParsed.address) {
    const fallbackCity = extractFallbackCityFromSegments(deliveryParsed.address);
    if (fallbackCity) deliveryParsed.city = fallbackCity;
  }
  if (!pickupParsed.city && pickupParsed.address) {
    const fallbackCity = extractFallbackCityFromSegments(pickupParsed.address);
    if (fallbackCity) pickupParsed.city = fallbackCity;
  }

  // Strip Blue Trans carrier header & customer IBAN/bank branch lines when falling back to inline postal detection
  const nonCarrierLines = [];
  let skippingCarrierBlock = false;
  let skippingBankBranchWrap = false;
  for (const ln of linearLines) {
    if (isOwnCarrierName(ln) || /^transportator\s*:/i.test(ln) || /^przewo[źz]nik/i.test(ln)) {
      skippingCarrierBlock = true;
      continue;
    }
    if (skippingCarrierBlock && /^(?:cif|cui|nr\.?\s*reg|sediu|localitate|judet|tara|date\s+de\s+contact|cont\s+iban|calea\s+borsului|410605|nip\s+ro)/i.test(ln)) {
      continue;
    }
    skippingCarrierBlock = false;

    if (/(?:cont\s+iban|banca\s+|raiffeisen|unicredit|ing\s+bank|brd\b|bcr\b|sucursala)\b/i.test(ln)) {
      skippingBankBranchWrap = true;
      continue;
    }
    if (skippingBankBranchWrap) {
      skippingBankBranchWrap = false;
      if (ln.trim().split(/\s+/).length <= 3) {
        continue;
      }
    }
    nonCarrierLines.push(ln);
  }

  // Fallback EU postal+city pairs ONLY when address was NOT explicitly extracted above
  if (!pickupParsed.city || !deliveryParsed.city) {
    const detectedPlaces = [];
    for (const ln of nonCarrierLines) {
      if (/^(?:date\s+facturare|adresa\s+de\s+corespondenta|tip\s+auto|pret)/i.test(ln)) continue;
      const p = parseCityAndCountryFromAddressLines([ln]);
      if (p.city && !detectedPlaces.some((x) => x.city.toLowerCase() === p.city.toLowerCase())) {
        detectedPlaces.push(p);
      }
    }
    if (!pickupParsed.city && detectedPlaces[0]) {
      pickupParsed = pickupParsed.address
        ? { ...pickupParsed, city: detectedPlaces[0].city, country: pickupParsed.country || detectedPlaces[0].country }
        : detectedPlaces[0];
    }
    if (!deliveryParsed.city) {
      const alt = detectedPlaces.find(
        (x) => x.city.toLowerCase() !== (pickupParsed.city || '').toLowerCase()
      );
      if (alt) {
        deliveryParsed = deliveryParsed.address
          ? { ...deliveryParsed, city: alt.city, country: deliveryParsed.country || alt.country }
          : alt;
      }
    }
  }

  // Inline country pair fallback ("Ruta: HU-BE") when country code is missing
  const mRutaIso = /(?:rut[ăa]|relation)\s*[:\-]\s*([A-Z]{2})\s*[-–→>]+\s*([A-Z]{2})\b/.exec(rawFullText);
  if (mRutaIso) {
    if (!pickupParsed.country && VALID_EU_CODES.has(mRutaIso[1])) pickupParsed.country = mRutaIso[1];
    if (!deliveryParsed.country && VALID_EU_CODES.has(mRutaIso[2])) deliveryParsed.country = mRutaIso[2];
  }

  // Client / Customer extraction (never pick Blue Trans carrier line or address line!)
  let client = '';
  // First check multi-line Polish / German / Dutch ordering party column block (ZLECENIODAWCA / AUFTRAGGEBER / OPDRACHTGEVER)
  const zlecLines = extractBlockAfterLabel(
    columnLeftLines,
    /^(?:zleceniodawca|opdrachtgever|auftraggeber|besteller|donneur\s+d['’]?ordre)\s*:?\s*$/i,
    /^(?:nip|uid|btw|kvk|cui|tel|fax|email|iban|dane\s+relacji|za[łl]adunek|transport|$)/i
  );
  if (zlecLines.length > 0 && !isOwnCarrierName(zlecLines[0])) {
    const nameParts = zlecLines.filter(
      (l) => !/\b(?:\d{2}-\d{3}|\d{4,6})\b/.test(l) && !/(?:ul\.|str\.|loc\.|giuseppe|borsului|cal\.|nr\.)/i.test(l) && !/(?:sp\.?\s*z|s\.?r\.?l|gmbh|b\.?v\.?|company|logistics|forwarding)/i.test(l) ? false : true
    );
    const joinedClient = (nameParts.length > 0 ? nameParts.slice(0, 2) : zlecLines.slice(0, 2))
      .join(' ')
      .replace(/\s+\d{2}-\d{3}.*$/, '');
    if (joinedClient && !isOwnCarrierName(joinedClient)) {
      client = cleanLineStr(joinedClient);
    }
  }

  const clientRx =
    /(?:firma\s+plasare\s+comanda|client|beneficiar|ordonator|cump[ăa]r[ăa]tor|cumparator|auftraggeber|kunde|rechnungsempf[äa]nger|customer|bill\s*to|ordered\s*by|invoice\s*to|opdrachtgever|klant|donneur\s*d['’]?ordre|expeditor|absender|shipper)\s*[:\-]\s*([^\n]{2,90})/i;
  if (!client) {
    for (const ln of [...columnLeftLines, ...columnRightLines, ...nonCarrierLines]) {
      const m = clientRx.exec(ln);
      if (m) {
        const cand = cleanLineStr(m[1])
          .replace(/\s*\/\s*Din\s+data.*$/i, '')
          .replace(/\s+(?:CUI|VAT|UID|Tel|Fax).*$/i, '')
          .trim();
        if (
          cand &&
          !isOwnCarrierName(cand) &&
          !/^(?:ro|de|nl)?\d{6,}$/i.test(cand) &&
          !/^(?:adresa|date\s+facturare|sediu)\s*:/i.test(cand)
        ) {
          client = cand;
          break;
        }
      }
    }
  }
  if (!client) {
    const companyLine = nonCarrierLines
      .slice(0, 18)
      .find(
        (l) =>
          !isOwnCarrierName(l) &&
          !/^(?:adresa|date\s+facturare|sediu)\s*:/i.test(l) &&
          /(?:S\.?R\.?L\.?|S\.?R\.?O\.?|S\.?A\.?|GmbH|B\.?V\.?|AB\b|Sp\.\s*z\s*o\.o\.|Kft\.?|eG\b|S\.?p\.?A\.?|AG\b|Ltd\.?|SAS\b)/i.test(
            l
          )
      );
    if (companyLine) client = cleanLineStr(companyLine);
  }

  // Reference / PO / Order No (check right-column + full-text so multi-column headers don't interfere!)
  let clientRef = '';
  const rightColStr = columnRightLines.join('\n');
  const refPatterns = [
    /(?:zlecenie\s+transportowe\s*(?:nr\.?)?|comanda\s+de\s+transport(?:\s+rutier)?\s*(?:nr\.?)?|comanda\s+vanzari|auftrags(?:-|\s*)nr\.?|auftragsnummer|order\s*(?:no\.?|nr\.?|id|#)|booking\s*ref\.?|shipment\s*id)\s*[:#\-]?\s*([A-Z0-9][A-Z0-9/_.-]{1,39})/is,
    /(?:^|[\s(])(?:nr\.?\s*comand[ăa]|ref\.?\s*comand[ăa]|client\s*ref\.?|referin[țt][ăa]|klantreferentie|tour-?nr\.?|ritnr|po\s*(?:no\.?|nr\.?|#|:)|offer\s*id|load\s*id)\s*[:#\-]?\s*([A-Z0-9][A-Z0-9/_.-]{1,39})/i,
  ];
  for (const srcText of [rightColStr, rawFullText]) {
    if (!srcText) continue;
    for (const rx of refPatterns) {
      const mRef = rx.exec(srcText);
      if (mRef && /\d/.test(mRef[1])) {
        clientRef = mRef[1].trim();
        break;
      }
    }
    if (clientRef) break;
  }

  // Pallets & PalletType FIRST so per-pallet weight (e.g. "600kg/palet") & auto-LDM can multiply cleanly
  let pallets = null;
  let palletType = undefined;
  const mPalBefore =
    /\b(\d{1,2})\s*(?:x\s*)?(europallet|euro-?palet(?:i|ten)?|epal|ewp|blok-?pal(?:let(?:s|ten)?|et[aăi]?|s)?|block-?pallets?|eenmalige\s+europal[a-z]*|cc\s*tag(?:\s*6)?|cc[-\s]?(?:container|trolley|kar(?:ren)?)|deense\s*kar(?:ren)?|trolleys?|stellpl[äa]tze|pallets?|pale[țt]i?|pal\.?(?:\s|$|[,;]))/i.exec(
      rawFullText
    );
  const mPalAfter =
    /(?:aantal\s+pallets|nr\.?\s*pale[țt]i|pallets?|pale[țt]i|paletten|stellpl[äa]tze)\s*[:\-]\s*(\d{1,2})\b/i.exec(
      rawFullText
    );
  if (mPalBefore) {
    const n = Number(mPalBefore[1]);
    if (n >= 1 && n <= 66) {
      pallets = n;
      palletType = mapPalletTypeFromText(mPalBefore[2]);
    }
  } else if (mPalAfter) {
    const n = Number(mPalAfter[1]);
    if (n >= 1 && n <= 66) pallets = n;
  }
  if (!palletType) palletType = mapPalletTypeFromText(rawFullText);

  // LDM extraction (across formats including "6,80 LM", FTL, or auto-computed from pallets × palletType)
  let ldm = null;
  const ldmPatterns = [
    /(?:ldm|lademeter|laadmeter|laadmeters?|loading\s*met(?:er|re)s?|metri(?:i)?\s*(?:de\s*)?(?:podea|incarcati|încărcați)|m\.?\s*l\.?)\s*[:\-=]?\s*(\d{1,2}(?:[.,]\d{1,2})?)/i,
    /(\d{1,2}(?:[.,]\d{1,2})?)\s*(?:ldm|lademeter|laadmeter|loading\s*met(?:er|re)s?|lm)\b/i,
  ];
  for (const rx of ldmPatterns) {
    const m = rx.exec(rawFullText);
    if (m) {
      const val = parseSimpleDecimal(m[1]);
      if (val != null && val >= 0.2 && val <= 13.8) {
        ldm = Math.min(13.6, val);
        break;
      }
    }
  }
  if (ldm == null && /\bFTL\b|\bfull\s*load\b|\bcamion\s+complet\b/i.test(rawFullText)) {
    ldm = 13.6;
  }
  if (ldm == null && pallets != null) {
    ldm = computeAutoLdmFromPallets(pallets, palletType || 'Europallet');
  }

  // Weight extraction: handle multiplied ("26 paleti * 700 kg") & per-pallet ("600kg/palet" × 8 paleti = 4800 kg) FIRST!
  let weightTons = null;
  const mMultKg =
    /\b(\d{1,2})\s*(?:pal(?:eti|eți|lets?|etten|\.)?)\s*[*x×]\s*(\d{2,5}(?:[.,]\d+)?)\s*kg\b/i.exec(
      rawFullText
    );
  const mPerPalletKgA =
    /(\d{2,4}(?:[.,]\d+)?)\s*kg\s*(?:\/|per|pro|pe)\s*(?:pal(?:et[aăi]?|let[ts]?|ette|\.)?|epal|eur)\b/i.exec(
      rawFullText
    );
  const mPerPalletKgB =
    /(?:greutate|weight|peso|gewicht)\s*(?:\/|per|pe)\s*(?:pal(?:et[aăi]?|let)?)\s*[:\-=]?\s*(\d{2,4}(?:[.,]\d+)?)\s*kg\b/i.exec(
      rawFullText
    );
  const mMultTon =
    /\b(\d{1,2})\s*[*x×]\s*(\d{1,2}(?:[.,]\d+)?)\s*(?:t|to|tons?|tone)\b/i.exec(
      rawFullText
    );
  if (mMultKg) {
    const cnt = Number(mMultKg[1]);
    const perKg = parseLocaleDecimal(mMultKg[2]);
    if (cnt >= 1 && perKg != null && perKg > 0) {
      weightTons = Number(Math.min(24.0, (cnt * perKg) / 1000).toFixed(2));
    }
  } else if ((mPerPalletKgA || mPerPalletKgB) && pallets != null && pallets >= 1) {
    const rawPerKg = (mPerPalletKgA || mPerPalletKgB)[1];
    const perKg = parseLocaleDecimal(rawPerKg);
    if (perKg != null && perKg > 0 && perKg <= 2500) {
      weightTons = Number(Math.min(24.0, (pallets * perKg) / 1000).toFixed(2));
    }
  } else if (mMultTon) {
    const unitT = parseSimpleDecimal(mMultTon[2]);
    if (unitT != null && unitT >= 0.2 && unitT <= 24.0) {
      weightTons = Number(unitT.toFixed(2));
    }
  }

  if (weightTons == null) {
    const weightLineCandidates = linearLines.filter((l) =>
      /(?:greutate|tonaj|weight|gewicht|waga|brutto|nett|masa|kg\b|\bt\b|\bto\b|\btons?\b|\btone\b)/i.test(l)
    );
    for (const wl of [...weightLineCandidates, rawFullText]) {
      if (/(?:camion|truck|lkw|ce\s*561|autovehicul|gvw)/i.test(wl) && /40\s*t/i.test(wl)) {
        continue;
      }
      // Never mistake a standalone per-pallet unit like "600kg/palet" for total truck weight
      const wlCleaned = wl.replace(
        /\d{2,4}(?:[.,]\d+)?\s*kg\s*(?:\/|per|pro|pe)\s*(?:pal(?:et[aăi]?|let[ts]?|ette|\.)?|epal|eur)\b/gi,
        ''
      );
      const mKg =
        /(?:greutate|weight|gewicht|waga|brutto|payload|masa)?\s*[:\-]?\s*(\d{1,3}(?:[.,]\d{3})+|\d+(?:[.,]\d+)?)\s*kg\b/i.exec(
          wlCleaned
        );
      if (mKg) {
        const kgVal = parseLocaleDecimal(mKg[1]);
        if (kgVal != null && kgVal >= 50 && kgVal <= 28000) {
          weightTons = Number(Math.min(24.0, kgVal / 1000).toFixed(2));
          break;
        }
      }
      const mTon =
        /(?:greutate|tonaj|weight|gewicht|waga|brutto|payload)?\s*[:\-]?\s*(\d{1,2}(?:[.,]\d{1,2})?)\s*(?:t|to|ton(?:s|e|nen)?)\b/i.exec(
          wlCleaned
        );
      if (mTon) {
        const tVal = parseSimpleDecimal(mTon[1]);
        if (tVal != null && tVal >= 0.1 && tVal <= 24.0) {
          weightTons = Number(tVal.toFixed(2));
          break;
        }
      }
    }
  }

  // Colli
  const mColli = /(?:colli|colete|cartons|packages|packst[üu]cke|kisten)\s*[:\-]\s*(\d{1,4})/i.exec(
    rawFullText
  );
  const colli = mColli && Number(mColli[1]) > 0 ? Number(mColli[1]) : null;

  // Temperature (°C, including "minus 18 grade" & "temp 0/+4 Celsius")
  let tempCelsius = null;
  let tempRangeText = '';
  const mTempRangeC =
    /(?:temp(?:eratur[ăa]?|erature)?\s*[:\-]?\s*)?([+-]?\s*\d{1,2}(?:[.,]\d)?)\s*(?:\/|\.\.|bis|-)\s*([+-]?\s*\d{1,2}(?:[.,]\d)?)\s*(?:°\s*C|celsius|grade)\b/i.exec(
      rawFullText
    );
  const mTempMinusWord =
    /\bminus\s+(\d{1,2})\s*(?:°\s*C|grade|celsius|c\b)/i.exec(rawFullText);
  const mTempLabeled =
    /(?:temp(?:eratur[ăa]?|erature)?|regim(?:\s+termic)?|k[üu]hl[a-z]*|reefer)\s*[:\-]?\s*([+-]?\s*\d{1,2}(?:[.,]\d)?)\s*(?:°?\s*C|grade|celsius)\b/i.exec(
      rawFullText
    );
  const mTempSignedOrDegree =
    /(?:([+-]\s*\d{1,2}(?:[.,]\d)?)\s*(?:°?\s*C|grade|celsius)|(\d{1,2}(?:[.,]\d)?)\s*°\s*C)\b/i.exec(
      rawFullText
    );
  if (mTempRangeC) {
    const t1 = parseSimpleDecimal(mTempRangeC[1].replace(/\s+/g, ''));
    const t2 = parseSimpleDecimal(mTempRangeC[2].replace(/\s+/g, ''));
    if (t1 != null && t1 >= -30 && t1 <= 30) {
      tempCelsius = Math.round(t1);
      tempRangeText = `${mTempRangeC[1].replace(/\s+/g, '')}/${mTempRangeC[2].replace(/\s+/g, '')}°C`;
    }
  } else if (mTempMinusWord) {
    const val = -Math.abs(Number(mTempMinusWord[1]));
    if (val >= -30) {
      tempCelsius = val;
      tempRangeText = `${val}°C`;
    }
  } else {
    const rawSigned = mTempLabeled?.[1] || mTempSignedOrDegree?.[1] || mTempSignedOrDegree?.[2];
    if (rawSigned) {
      const parsedT = parseSimpleDecimal(rawSigned.replace(/\s+/g, ''));
      if (parsedT != null && parsedT >= -30 && parsedT <= 30) {
        tempCelsius = Math.round(parsedT);
        tempRangeText = `${tempCelsius > 0 ? '+' : ''}${tempCelsius}°C`;
      }
    }
  }

  // Agreed Freight Revenue in EUR (allow "+ TVA" / "EURO" on price-labeled lines)
  let revenueEur = null;
  const priceLineKeywords =
    /(?:tarif|pre[țt](?:\s+negociat)?|pret(?:\s+negociat)?|valoare|freight|fracht(?:preis)?|vrachtprijs|prijsafspraak|agreed\s*rate|rate|verg[üu]tung|prix|precio|prezzo|total\s*(?:net|netto|eur)|suma)/i;
  for (const ln of linearLines) {
    if (!priceLineKeywords.test(ln)) continue;
    if (/(?:eur\/km|€\/km|maut|iban|bank|cota\s+tva|vat\s+amount|valoare\s+tva)/i.test(ln)) {
      continue;
    }
    const mEurAfter =
      /(\d{1,3}(?:[.,]\d{3})*(?:[.,]\d{1,2})?|\d{2,5})\s*(?:,-)?\s*(?:EURO?|€)\b/i.exec(ln);
    const mEurBefore =
      /(?:EURO?|€)\s*(\d{1,3}(?:[.,]\d{3})*(?:[.,]\d{1,2})?|\d{2,5})/i.exec(ln);
    const rawNum = mEurAfter?.[1] || mEurBefore?.[1];
    if (rawNum) {
      const val = parseLocaleDecimal(rawNum);
      if (val != null && val >= 50 && val <= 25000) {
        revenueEur = Math.round(val);
        break;
      }
    }
  }
  if (revenueEur == null) {
    for (const ln of linearLines) {
      if (/(?:cota\s+tva|btw|capita|capital|amenda|penalty|eur\/km|€\/km)/i.test(ln)) continue;
      const m = /(?:^|\s)(\d{2,5}(?:[.,]\d{2})?)\s*(?:EURO?|€)(?:\s|$)/i.exec(ln);
      if (m) {
        const val = parseLocaleDecimal(m[1]);
        if (val != null && val >= 80 && val <= 15000) {
          revenueEur = Math.round(val);
          break;
        }
      }
    }
  }

  // Dates (supports DD.MM.YYYY, DD/MM/YYYY, and YYYY-MM-DD with optional day names & hours)
  const dateToken = '(?:\\d{4}-\\d{2}-\\d{2}|\\d{1,2}[./-]\\d{1,2}[./-]\\d{2,4})';
  const timeToken = '(?:\\s*[-,]?\\s*(?:godz\\.?)?\\s*\\d{2}:\\d{2}(?:\\s*[-/]\\s*\\d{2}:\\d{2})?(?:\\s*(?:am|pm|uur))?)?';
  const dayPrefix = '(?:(?:luni|mar[țt]i|marti|miercuri|joi|vineri|s[âa]mb[ăa]t[ăa]|sambata|duminic[ăa]|duminica|mon(?:day)?|tue(?:sday)?|wed(?:nesday)?|thu(?:rsday)?|fri(?:day)?|sat(?:urday)?|sun(?:day)?)[,\\s]+)?';
  const mLoadDt = new RegExp(
    `(?:data\\s+(?:za[łl]adunku|(?:de\\s+)?[îi]nc[ăa]rcar[ei])|înc[ăa]rcare|incarcare|loading\\s*(?:date|time)?|beladedatum|laaddatum|abholung)\\s*[:\\-]?\\s*${dayPrefix}(${dateToken}${timeToken})`,
    'i'
  ).exec(rawFullText);
  const mDelivDt = new RegExp(
    `(?:data\\s+(?:roz[łl]adunku|(?:de\\s+)?desc[ăa]rcar[ei]|(?:de\\s+)?livrare|estimat[ăa]\\s+(?:desc[ăa]rcare|livrare))|termin\\s+(?:de\\s+)?livrare|desc[ăa]rcare|descarcare|delivery\\s*(?:date|time)?|unloading\\s*(?:date|time)?|entlad(?:edatum|ung|etermin)|lieferdatum|losdatum|zustellung|livrare)\\s*[:\\-]?\\s*${dayPrefix}(${dateToken}${timeToken})`,
    'i'
  ).exec(rawFullText);

  const fallbackDelivBlockDateLine = deliveryLines.find((l) =>
    new RegExp(`^${dayPrefix}(${dateToken}${timeToken})`, 'i').test(cleanLineStr(l))
  );
  const mBlockDelivDt = fallbackDelivBlockDateLine
    ? new RegExp(`^${dayPrefix}(${dateToken}${timeToken})`, 'i').exec(cleanLineStr(fallbackDelivBlockDateLine))
    : null;

  const loadingDateTime = tabularLoadStop?.dateTime || (mLoadDt ? cleanLineStr(mLoadDt[1]) : '');
  const deliveryDateTime =
    tabularDelivStop?.dateTime ||
    (mDelivDt ? cleanLineStr(mDelivDt[1]) : '') ||
    (mBlockDelivDt ? cleanLineStr(mBlockDelivDt[1]) : '');

  // Cargo description (clean up AS Czech legal clause if empty after "Marfa:")
  let cargoDesc = '';
  const mCargo =
    /(?:marf[ăa]\s+transportata|marf[ăa]|m[ăa]rfuri|descriere\s+marf[ăa]|nazwa\s+towaru|goods|commodity|cargo|ware|omschrijving|goederen)\s*[:\-]\s*([^\n]{2,70})/i.exec(
      rawFullText
    );
  if (mCargo && !/(?:considerat\s+valabil|semnat\s+si\s+stampilat|or\s+any\s+cost)/i.test(mCargo[1])) {
    cargoDesc = cleanLineStr(mCargo[1]).replace(/\s*,?\s*Mentiuni:.*$/i, '').trim();
  }

  const item = sanitizeParsedOrderItem(
    {
      client,
      fromCity: pickupParsed.city,
      fromCountry: pickupParsed.country,
      pickupAddress: pickupParsed.address,
      toCity: deliveryParsed.city,
      toCountry: deliveryParsed.country,
      deliveryAddress: deliveryParsed.address,
      loadingDateTime,
      deliveryDateTime,
      ldm,
      weightTons,
      pallets,
      palletType,
      colli,
      tempCelsius,
      tempRangeText,
      revenueEur,
      clientRef,
      cargoDesc,
      notes: '',
    },
    1
  );

  const filled = item.confidenceFields.length;
  const confidence =
    item.fromCity && item.toCity && filled >= 4
      ? 'high'
      : item.fromCity || item.toCity || filled >= 2
        ? 'medium'
        : 'low';

  return {
    detectedTemplate: detectedModel.template,
    language: detectedModel.language,
    confidence,
    orders: [item],
    combinedSummary: null,
  };
}

function detectTemplateAndLanguage(raw = '') {
  const t = raw.toLowerCase();
  if (/timocom/.test(t)) return { template: 'TimoCom Transport Order', language: 'EU' };
  if (/123cargo|bursatransport/.test(t)) return { template: '123Cargo / Bursă Transport', language: 'RO/EU' };
  if (/zlecenie\s+transportowe|zleceniodawca|załadunek/.test(t)) {
    return { template: 'Zlecenie Transportowe (PL)', language: 'PL' };
  }
  if (/transportauftrag|ladeauftrag|speditionsauftrag|beladestelle|entladestelle/.test(t)) {
    return { template: 'Transportauftrag / Ladeauftrag (DE/AT)', language: 'DE' };
  }
  if (/transportopdracht|transportorder|laad\s*adres|los\s*adres|laadinstructie|opdrachtgever/.test(t)) {
    return { template: 'Transportopdracht / Transportorder (NL/BE)', language: 'NL' };
  }
  if (/comand[ăa]\s+(?:de\s+)?transport|înc[ăa]rcare|desc[ăa]rcare|beneficiar/.test(t)) {
    return { template: 'Comandă de Transport (RO)', language: 'RO' };
  }
  if (/ordre\s+de\s+transport|donneur\s*d['’]?ordre|enl[èe]vement/.test(t)) {
    return { template: 'Ordre de Transport (FR)', language: 'FR' };
  }
  if (/transport\s*order|loading\s*(?:place|address)|unloading|consignee|rate\s*confirmation/.test(t)) {
    return { template: 'Transport Order / Load Confirmation (EN)', language: 'EN' };
  }
  return { template: 'Comandă PDF (Detecție Universală)', language: 'EU' };
}

export function sanitizeParsedOrderItem(raw = {}, index = 1) {
  const fromCity = cleanLineStr(raw.fromCity || '').slice(0, 60);
  const toCity = cleanLineStr(raw.toCity || '').slice(0, 60);
  const fromCountry =
    normalizeCountryCodeToken(raw.fromCountry || '') ||
    (fromCity ? lookupHubCountry(fromCity, '') : '');
  const toCountry =
    normalizeCountryCodeToken(raw.toCountry || '') ||
    (toCity ? lookupHubCountry(toCity, '') : '');

  const rawLdm = typeof raw.ldm === 'number' ? raw.ldm : parseSimpleDecimal(raw.ldm);
  const ldm =
    rawLdm != null && Number.isFinite(rawLdm) && rawLdm > 0
      ? Number(Math.min(13.6, Math.max(0.1, rawLdm)).toFixed(2))
      : null;

  const rawW = typeof raw.weightTons === 'number' ? raw.weightTons : parseSimpleDecimal(raw.weightTons);
  const weightTons =
    rawW != null && Number.isFinite(rawW) && rawW > 0
      ? Number(Math.min(24.0, Math.max(0.05, rawW)).toFixed(2))
      : null;

  const rawPal = typeof raw.pallets === 'number' ? raw.pallets : Number(raw.pallets);
  const pallets =
    Number.isFinite(rawPal) && rawPal >= 1 && rawPal <= 66 ? Math.round(rawPal) : null;

  const palletType = PALLET_TYPES.has(raw.palletType)
    ? raw.palletType
    : mapPalletTypeFromText(raw.palletType || '');

  const rawColli = typeof raw.colli === 'number' ? raw.colli : Number(raw.colli);
  const colli =
    Number.isFinite(rawColli) && rawColli >= 1 && rawColli <= 9999
      ? Math.round(rawColli)
      : null;

  const rawTemp =
    typeof raw.tempCelsius === 'number' ? raw.tempCelsius : parseSimpleDecimal(raw.tempCelsius);
  const tempCelsius =
    rawTemp != null && Number.isFinite(rawTemp) && rawTemp >= -30 && rawTemp <= 30
      ? Math.round(rawTemp)
      : null;

  const rawRev = typeof raw.revenueEur === 'number' ? raw.revenueEur : parseLocaleDecimal(raw.revenueEur);
  const revenueEur =
    rawRev != null && Number.isFinite(rawRev) && rawRev >= 50 && rawRev <= 50000
      ? Math.round(rawRev)
      : null;

  const sanitized = {
    index,
    client: cleanLineStr(raw.client || '').slice(0, 90),
    fromCity,
    fromCountry,
    pickupAddress: cleanLineStr(raw.pickupAddress || '').slice(0, 180),
    toCity,
    toCountry,
    deliveryAddress: cleanLineStr(raw.deliveryAddress || '').slice(0, 180),
    loadingDateTime: cleanLineStr(raw.loadingDateTime || '').slice(0, 60),
    deliveryDateTime: cleanLineStr(raw.deliveryDateTime || '').slice(0, 60),
    ldm,
    weightTons,
    pallets,
    ...(palletType ? { palletType } : {}),
    colli,
    tempCelsius,
    tempRangeText: cleanLineStr(raw.tempRangeText || '').slice(0, 40),
    revenueEur,
    clientRef: cleanLineStr(raw.clientRef || '').slice(0, 80),
    cargoDesc: cleanLineStr(raw.cargoDesc || '').slice(0, 120),
    notes: cleanLineStr(raw.notes || '').slice(0, 180),
    confidenceFields: [],
  };
  sanitized.confidenceFields = buildConfidenceFields(sanitized);
  return sanitized;
}

export function parseOrderPdfStructured(payload = {}) {
  const pages = Array.isArray(payload.pages) ? payload.pages : [];
  const rawFromPages = buildAllPagesFullText(pages);
  const rawFullText = cleanLineStr(rawFromPages).length >= 20
    ? rawFromPages
    : String(payload.rawText || '');

  const normalizedChars = rawFullText.replace(/\s+/g, '').length;
  const isScannedLikely = normalizedChars < 45;

  const laadlijstRes = !isScannedLikely ? tryParseLaadlijstPdf(pages, rawFullText) : null;
  const parsed =
    laadlijstRes ||
    parseUniversalEuropeanOrder(
      pages.length > 0
        ? pages
        : [{ pageNumber: 1, width: 800, height: 1000, rawText: rawFullText }],
      rawFullText
    );

  return {
    ok: true,
    fileName: String(payload.fileName || 'comanda.pdf'),
    detectedTemplate: parsed.detectedTemplate,
    language: parsed.language,
    confidence: parsed.confidence,
    pageCount: Math.max(1, pages.length || 1),
    extractedChars: normalizedChars,
    isScannedLikely,
    rawTextPreview: rawFullText.slice(0, 1500),
    ...(parsed.tripHeader ? { tripHeader: parsed.tripHeader } : {}),
    orders: parsed.orders,
    combinedSummary: parsed.combinedSummary,
  };
}
