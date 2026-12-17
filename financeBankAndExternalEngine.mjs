import path from 'node:path';
import zlib from 'node:zlib';

const RO_MONTHS = {
  ianuarie: '01',
  februarie: '02',
  martie: '03',
  aprilie: '04',
  mai: '05',
  iunie: '06',
  iulie: '07',
  august: '08',
  septembrie: '09',
  octombrie: '10',
  noiembrie: '11',
  decembrie: '12',
  ian: '01',
  feb: '02',
  mar: '03',
  apr: '04',
  iun: '06',
  iul: '07',
  aug: '08',
  sep: '09',
  sept: '09',
  oct: '10',
  noi: '11',
  nov: '11',
  dec: '12',
  jan: '01',
  may: '05',
  jun: '06',
  jul: '07',
};

export function escapeXml(raw) {
  return String(raw || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

export function normalizeFinText(raw) {
  return String(raw || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

export function parseStatementAmount(raw) {
  if (raw === null || raw === undefined) return null;
  if (typeof raw === 'number') return Number.isFinite(raw) ? Number(raw.toFixed(2)) : null;
  let s = String(raw).trim().replace(/\s+/g, '');
  if (!s) return null;
  const neg = s.startsWith('-') || (s.startsWith('(') && s.endsWith(')'));
  s = s.replace(/^[+-]/, '').replace(/[()]/g, '').replace(/[^0-9.,]/g, '');
  if (!s) return null;

  const lastComma = s.lastIndexOf(',');
  const lastDot = s.lastIndexOf('.');
  if (lastComma > -1 && lastDot > -1) {
    if (lastComma > lastDot) {
      s = s.replace(/\./g, '').replace(',', '.');
    } else {
      s = s.replace(/,/g, '');
    }
  } else if (lastComma > -1) {
    const after = s.length - lastComma - 1;
    s = after === 3 ? s.replace(/,/g, '') : s.replace(',', '.');
  } else if (lastDot > -1) {
    const parts = s.split('.');
    if (parts.length > 2) {
      const dec = parts.pop();
      s = `${parts.join('')}.${dec}`;
    } else if (parts[1]?.length === 3 && parts[0].length >= 1) {
      s = parts.join('');
    }
  }

  const num = Number(s);
  if (!Number.isFinite(num)) return null;
  return Number((neg ? -num : num).toFixed(2));
}

export function parseBankTxDate(raw) {
  if (!raw) return null;
  const clean = String(raw).trim().replace(/\s+/g, ' ');
  const roMatch = clean.toLowerCase().match(/^(\d{1,2})\s+([a-zăâîșț.]+)\s+(20\d{2})$/i);
  if (roMatch) {
    const mKey = roMatch[2].replace(/\.$/, '');
    if (RO_MONTHS[mKey]) {
      return `${roMatch[3]}-${RO_MONTHS[mKey]}-${roMatch[1].padStart(2, '0')}`;
    }
  }
  const dmy = clean.match(/^(\d{1,2})[./-](\d{1,2})[./-](20\d{2})$/);
  if (dmy) {
    return `${dmy[3]}-${dmy[2].padStart(2, '0')}-${dmy[1].padStart(2, '0')}`;
  }
  const dmyShort = clean.match(/^(\d{2})[./-](\d{2})[./-](\d{2})$/);
  if (dmyShort) {
    return `20${dmyShort[3]}-${dmyShort[2]}-${dmyShort[1]}`;
  }
  const iso = clean.match(/^(20\d{2})-(\d{2})-(\d{2})/);
  if (iso) {
    return `${iso[1]}-${iso[2]}-${iso[3]}`;
  }
  return null;
}

export function ensureExtendedFinanceWorkspace(ws) {
  if (!ws || typeof ws !== 'object') return ws;
  if (!Array.isArray(ws.externalInvoices)) ws.externalInvoices = [];
  if (!Array.isArray(ws.bankStatements)) ws.bankStatements = [];
  if (!Array.isArray(ws.bankTransactions)) ws.bankTransactions = [];
  if (!Array.isArray(ws.cashReceipts)) ws.cashReceipts = [];
  if (!Array.isArray(ws.cashRegisterEntries)) ws.cashRegisterEntries = [];
  if (!Array.isArray(ws.recurringTemplates)) ws.recurringTemplates = [];
  if (!Array.isArray(ws.spvMessages)) ws.spvMessages = [];
  if (!Array.isArray(ws.accountantPortalLinks)) ws.accountantPortalLinks = [];
  return ws;
}

function enrichTransactionDetails(rawDescription, direction) {
  const desc = String(rawDescription || '').replace(/\s+/g, ' ').trim();
  let operationType = direction === 'credit' ? 'incasare' : 'plata';
  let counterparty = null;
  let counterpartyCui = null;
  let counterpartyIban = null;
  let counterpartyBank = null;
  let reference = null;
  let operationRef = null;

  const ibanMatch = desc.match(
    /\b(?:CONT\s+)?(RO\d{2}[A-Z]{4}[A-Z0-9]{16}|[A-Z]{2}\d{2}[A-Z0-9]{10,28})\b/
  );
  if (ibanMatch && /^[A-Z]{2}\d{2}/.test(ibanMatch[1])) {
    counterpartyIban = ibanMatch[1];
  }
  const cuiMatch = desc.match(/\b(?:CUI|CIF)\s*[:.]?\s*(RO?\s*\d{4,10}|\d{4,10})\b/i);
  if (cuiMatch) {
    counterpartyCui = cuiMatch[1].replace(/\s+/g, '').toUpperCase();
  }

  if (
    /\b(?:Package\s+Fee|COM\.\s*SENT|COMISION|DOBANDA\s+APLICATA|Account\s+Fee|Monthly\s+Fee)\b/i.test(desc)
  ) {
    operationType = 'comision';
    counterparty = 'Comision / Dobândă bancară';
    reference = desc;
    return { operationType, counterparty, counterpartyCui, counterpartyIban, counterpartyBank, reference, operationRef };
  }

  if (/^compensare\s+/i.test(desc) || /\b(?:schimb\s+valutar|FX\s+conversion)\b/i.test(desc)) {
    operationType = 'schimb_valutar';
    counterparty = 'Compensare / Schimb valutar';
    reference = desc;
    return { operationType, counterparty, counterpartyCui, counterpartyIban, counterpartyBank, reference, operationRef };
  }

  if (/\bCard\s+\d{4}[-*X0-9]+/i.test(desc) || /\bCUMPARARE\s+PRIN\s+POS\b/i.test(desc)) {
    operationType = 'card';
    const merchM = desc.match(
      /\b20\d{2}[./-]\d{2}[./-]\d{2}\s+(.+?)(?:\s+ROM-[A-Z-]+|\s+[A-Z]{2,3}-[A-Z-]+|\s+\d{6,}\s*Auth|\s+Auth\s+code)/i
    );
    if (merchM) counterparty = merchM[1].trim();
    reference = desc;
    return { operationType, counterparty, counterpartyCui, counterpartyIban, counterpartyBank, reference, operationRef };
  }

  const domPrefix = desc.match(
    /^(?:Incasare|Plata)(?:\s+(?:Instant|electronica|interbancara|intrabancara))*\s+in\s+[A-Z]{3}\s+(\d{6,15})\s+([\s\S]+)$/i
  );
  if (domPrefix) {
    operationRef = domPrefix[1];
    const body = domPrefix[2];
    const beforeCuiOrCont = body.match(/^(.+?)(?:\s+CUI\s*:|\s+CIF\s*:|\s+CONT\s+[A-Z]{2}\d{2})/i);
    if (beforeCuiOrCont) {
      counterparty = beforeCuiOrCont[1].replace(/\bS\s+R\s+L\b/gi, 'SRL').replace(/\bS\s+A\b/gi, 'SA').trim();
    }
    reference = body.slice(0, 180);
    return { operationType, counterparty, counterpartyCui, counterpartyIban, counterpartyBank, reference, operationRef };
  }

  // Fallback counterparty from leading tokens
  if (!counterparty) {
    const cleanHead = desc
      .replace(/^(?:Plată|Plata|Încasare|Incasare|Transfer|OP|SEPA)\s+/i, '')
      .split(/\s+(?:CUI|CIF|IBAN|RO\d{2}|Ref\.?|Factura|Inv)/i)[0]
      .trim();
    if (cleanHead && cleanHead.length >= 2) {
      counterparty = cleanHead.slice(0, 80);
    }
  }
  reference = desc.slice(0, 220);

  return { operationType, counterparty, counterpartyCui, counterpartyIban, counterpartyBank, reference, operationRef };
}

function parsePdfToUnicodeCmap(s) {
  const cmap = new Map();
  const charBlocks = s.match(/beginbfchar([\s\S]*?)endbfchar/g) || [];
  for (const b of charBlocks) {
    const pairs = b.match(/<([0-9A-Fa-f]+)>\s*<([0-9A-Fa-f]+)>/g) || [];
    for (const p of pairs) {
      const m = p.match(/<([0-9A-Fa-f]+)>\s*<([0-9A-Fa-f]+)>/);
      if (m) {
        const src = parseInt(m[1], 16);
        const dstHex = m[2];
        let str = '';
        for (let i = 0; i < dstHex.length; i += 4) {
          str += String.fromCharCode(parseInt(dstHex.slice(i, i + 4), 16));
        }
        cmap.set(src, str);
      }
    }
  }
  const rangeBlocks = s.match(/beginbfrange([\s\S]*?)endbfrange/g) || [];
  for (const b of rangeBlocks) {
    for (const line of b.split(/[\r\n]+/)) {
      const m = line.match(/<([0-9A-Fa-f]+)>\s*<([0-9A-Fa-f]+)>\s*<([0-9A-Fa-f]+)>/);
      if (m) {
        const start = parseInt(m[1], 16);
        const end = parseInt(m[2], 16);
        let dst = parseInt(m[3], 16);
        for (let code = start; code <= end; code++) {
          cmap.set(code, String.fromCharCode(dst++));
        }
      }
    }
  }
  return cmap;
}

function extractPositionedPdfItems(buf) {
  const raw = buf.toString('latin1');
  const objMap = new Map();
  const objStreamMap = new Map();
  const objRegex = /(\d+)\s+0\s+obj\b([\s\S]*?)endobj/g;
  let om;
  while ((om = objRegex.exec(raw)) !== null) {
    const id = Number(om[1]);
    const body = om[2];
    objMap.set(id, body);
    const sm = body.match(/stream[\r\n]+([\s\S]*?)[\r\n]+endstream/);
    if (sm) {
      let dec = null;
      const bytes = Buffer.from(sm[1], 'latin1');
      try {
        dec = zlib.inflateSync(bytes, { maxOutputLength: 32 * 1024 * 1024 }).toString('latin1');
      } catch {
        try {
          dec = zlib.inflateRawSync(bytes, { maxOutputLength: 32 * 1024 * 1024 }).toString('latin1');
        } catch {
          dec = sm[1];
        }
      }
      if (dec !== null) objStreamMap.set(id, dec);
    }
  }

  const globalCmap = new Map();
  for (const [, body] of objMap.entries()) {
    const tu = body.match(/\/ToUnicode\s+(\d+)\s+0\s+R/);
    if (tu) {
      const cs = objStreamMap.get(Number(tu[1]));
      if (cs && (cs.includes('beginbfchar') || cs.includes('beginbfrange'))) {
        parsePdfToUnicodeCmap(cs).forEach((v, k) => {
          if (!globalCmap.has(k)) globalCmap.set(k, v);
        });
      }
    }
  }

  const decodeToken = (tok) => {
    if (tok.startsWith('<')) {
      const hex = tok.slice(1, -1);
      const step = globalCmap.size > 0 && hex.length % 4 === 0 ? 4 : 2;
      let out = '';
      for (let i = 0; i < hex.length; i += step) {
        const code = parseInt(hex.slice(i, i + step), 16);
        if (globalCmap.has(code)) out += globalCmap.get(code);
        else if (code >= 32 && code <= 126) out += String.fromCharCode(code);
      }
      return out;
    }
    const inner = tok.slice(1, -1).replace(/\\([()\\])/g, '$1');
    return inner;
  };

  const items = [];
  let pageNum = 1;
  for (const [, cs] of objStreamMap.entries()) {
    if (!cs.includes('BT')) continue;
    const btBlocks = cs.match(/BT[\s\S]*?ET/g) || [];
    for (const block of btBlocks) {
      let x = 0;
      let y = 0;
      const opRegex =
        /([-\d.]+)\s+([-\d.]+)\s+([-\d.]+)\s+([-\d.]+)\s+([-\d.]+)\s+([-\d.]+)\s+Tm|([-\d.]+)\s+([-\d.]+)\s+T[dD]|(\[(?:[^[\]]|\((?:\\.|[^\\)])*\))*\]|\((?:\\.|[^\\)])*\)|<[0-9A-Fa-f]+>)\s*T[jJ]/g;
      let m;
      while ((m = opRegex.exec(block)) !== null) {
        if (m[5] !== undefined && m[6] !== undefined) {
          x = parseFloat(m[5]);
          y = parseFloat(m[6]);
        } else if (m[7] !== undefined && m[8] !== undefined) {
          x += parseFloat(m[7]);
          y += parseFloat(m[8]);
        } else if (m[9]) {
          let txt = '';
          const sub = /\((?:\\.|[^\\)])*\)|<[0-9A-Fa-f]+>/g;
          let st;
          while ((st = sub.exec(m[9])) !== null) txt += decodeToken(st[0]);
          txt = txt.normalize('NFKC').replace(/\s+/g, ' ').trim();
          if (txt) items.push({ page: pageNum, x, y, text: txt });
        }
      }
    }
    pageNum++;
  }
  return items;
}

function parsePlainBankLines(plainText, openingBalance = null) {
  const lines = String(plainText || '')
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  const transactions = [];
  let running = openingBalance;

  const ibanM = plainText.match(/\b(RO\d{2}[A-Z]{4}[A-Z0-9]{16}|[A-Z]{2}\d{2}[A-Z0-9]{12,26})\b/);
  let bankName = null;
  if (/Banca\s+Transilvania|BTRLRO/i.test(plainText)) bankName = 'Banca Transilvania';
  else if (/UniCredit/i.test(plainText)) bankName = 'UniCredit Bank';
  else if (/ING\s+Bank/i.test(plainText)) bankName = 'ING Bank';
  else if (/Raiffeisen/i.test(plainText)) bankName = 'Raiffeisen Bank';
  else if (/BCR/i.test(plainText)) bankName = 'BCR (Banca Comercială Română)';
  else if (/Revolut/i.test(plainText)) bankName = 'Revolut Bank';
  else if (/Salt\s+Bank/i.test(plainText)) bankName = 'Salt Bank';

  const curM = plainText.match(/\b(?:Moneda|Currency|Valuta)\s*:?\s*(RON|EUR|USD|GBP|CHF)\b/i);

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const dateMatch = line.match(/^(\d{2}[./-]\d{2}[./-]20\d{2}|20\d{2}-\d{2}-\d{2})\b(.*)$/);
    if (!dateMatch) continue;
    const txDate = parseBankTxDate(dateMatch[1]);
    if (!txDate) continue;

    let combined = dateMatch[2].trim();
    // Join next 1-2 continuation lines if current line doesn't contain amount
    let j = i + 1;
    while (j < lines.length && j <= i + 2 && !/[-+]?\d[\d.,]*[.,]\d{2}\b/.test(combined)) {
      if (/^(\d{2}[./-]\d{2}[./-]20\d{2}|20\d{2}-\d{2}-\d{2})\b/.test(lines[j])) break;
      combined += ` ${lines[j]}`;
      j++;
    }
    i = j - 1;

    const amtMatches = [...combined.matchAll(/([+-]?\s*\d{1,3}(?:[.,]\d{3})*[.,]\d{2}|[+-]?\s*\d+[.,]\d{2})\b/g)];
    if (amtMatches.length === 0) continue;
    const lastToken = amtMatches[amtMatches.length - 1][1];
    const parsedVal = parseStatementAmount(lastToken);
    if (!parsedVal || parsedVal === 0) continue;

    const lowerDesc = combined.toLowerCase();
    const looksCredit =
      parsedVal > 0 &&
      (lastToken.trim().startsWith('+') ||
        /\b(?:incasare|credit|încasare|crdt|refund)\b/i.test(lowerDesc) ||
        (!lastToken.trim().startsWith('-') && !/\b(?:plata|plată|debit|pos|comision|card)\b/i.test(lowerDesc)));

    const debit = looksCredit ? 0 : Math.abs(parsedVal);
    const credit = looksCredit ? Math.abs(parsedVal) : 0;
    if (running !== null) running = Number((running + credit - debit).toFixed(2));
    const direction = credit > 0 ? 'credit' : 'debit';
    const enriched = enrichTransactionDetails(combined, direction);

    transactions.push({
      txIndex: transactions.length + 1,
      txDate,
      rawDate: dateMatch[1],
      direction,
      operationType: enriched.operationType,
      amount: credit > 0 ? credit : debit,
      debit: debit > 0 ? debit : null,
      credit: credit > 0 ? credit : null,
      runningBalance: running,
      counterparty: enriched.counterparty,
      counterpartyCui: enriched.counterpartyCui,
      counterpartyIban: enriched.counterpartyIban,
      counterpartyBank: enriched.counterpartyBank,
      reference: enriched.reference,
      rawDescription: combined,
    });
  }

  return {
    header: {
      bankName,
      iban: ibanM ? ibanM[1].toUpperCase() : null,
      currency: curM ? curM[1].toUpperCase() : null,
      periodStart: transactions[0]?.txDate || null,
      periodEnd: transactions[transactions.length - 1]?.txDate || null,
      openingBalance,
      totalDebit: transactions.length > 0 ? Number(transactions.reduce((s, t) => s + (t.debit || 0), 0).toFixed(2)) : null,
      totalCredit: transactions.length > 0 ? Number(transactions.reduce((s, t) => s + (t.credit || 0), 0).toFixed(2)) : null,
      closingBalance: running,
    },
    transactions,
  };
}

function parseTabularRowsTransactions(rows, openingBalance = null) {
  if (rows.length < 2) return [];
  let headerIdx = -1;
  for (let i = 0; i < Math.min(rows.length, 25); i++) {
    const joined = rows[i].join(' ').toLowerCase();
    if (/\bdata\b|\bdate\b/.test(joined) && /\bdebit\b|\bcredit\b|\bsuma\b|\bamount\b|\bdetalii\b|\bdescriere\b/.test(joined)) {
      headerIdx = i;
      break;
    }
  }
  if (headerIdx < 0) return [];

  const headers = rows[headerIdx].map((h) => String(h || '').trim().toLowerCase());
  const dateCol = headers.findIndex((h) => /\bdata\b|\bdate\b/.test(h));
  const descCol = headers.findIndex((h) => /descriere|detalii|explica|description|details|narrative/.test(h));
  const partnerCol = headers.findIndex((h) => /beneficiar|platitor|partener|ordonator|counterparty|name/.test(h));
  const ibanCol = headers.findIndex((h) => /\biban\b|\bcont\b/.test(h));
  const debitCol = headers.findIndex((h) => /\bdebit\b|pl[aă][tț]i|ie[sș]iri/.test(h));
  const creditCol = headers.findIndex((h) => /\bcredit\b|[iî]ncas[aă]ri|intr[aă]ri/.test(h));
  const amountCol = headers.findIndex((h) => /\bsum[aă]\b|\bamount\b|\bvaloare\b/.test(h));
  const balCol = headers.findIndex((h) => /\bsold\b|\bbalance\b/.test(h));

  let running = openingBalance;
  const results = [];
  for (let r = headerIdx + 1; r < rows.length; r++) {
    const cols = rows[r];
    if (!cols || cols.length < 2) continue;
    const rawDate = dateCol >= 0 ? String(cols[dateCol] || '').trim() : '';
    const txDate = parseBankTxDate(rawDate);
    if (!txDate) continue;

    let debit = 0;
    let credit = 0;
    if (debitCol >= 0 || creditCol >= 0) {
      debit = Math.abs(parseStatementAmount(debitCol >= 0 ? cols[debitCol] : null) || 0);
      credit = Math.abs(parseStatementAmount(creditCol >= 0 ? cols[creditCol] : null) || 0);
    } else if (amountCol >= 0) {
      const signed = parseStatementAmount(cols[amountCol]) || 0;
      if (signed < 0) debit = Math.abs(signed);
      else credit = signed;
    }
    if (debit === 0 && credit === 0) continue;

    const explicitBal = balCol >= 0 ? parseStatementAmount(cols[balCol]) : null;
    if (explicitBal !== null) running = explicitBal;
    else if (running !== null) running = Number((running + credit - debit).toFixed(2));

    const desc =
      (descCol >= 0 ? String(cols[descCol] || '').trim() : '') ||
      cols.filter((_, ci) => ci !== dateCol && ci !== debitCol && ci !== creditCol && ci !== amountCol).join(' ').trim();
    const direction = credit > 0 ? 'credit' : 'debit';
    const enriched = enrichTransactionDetails(desc, direction);

    results.push({
      txIndex: results.length + 1,
      txDate,
      rawDate,
      direction,
      operationType: enriched.operationType,
      amount: direction === 'credit' ? credit : debit,
      debit: debit > 0 ? debit : null,
      credit: credit > 0 ? credit : null,
      runningBalance: running,
      counterparty: (partnerCol >= 0 && String(cols[partnerCol] || '').trim()) || enriched.counterparty,
      counterpartyCui: enriched.counterpartyCui,
      counterpartyIban: (ibanCol >= 0 && String(cols[ibanCol] || '').trim()) || enriched.counterpartyIban,
      counterpartyBank: enriched.counterpartyBank,
      reference: enriched.reference,
      rawDescription: desc,
    });
  }
  return results;
}

export function parseBankStatementContent(rawContent, fileName = 'extras.csv', fallbackMeta = {}) {
  const ext = path.extname(fileName || '').toLowerCase();
  const fallbackOpen = parseStatementAmount(fallbackMeta?.openingBalance);
  const fallbackClose = parseStatementAmount(fallbackMeta?.closingBalance);
  const buf = Buffer.isBuffer(rawContent) ? rawContent : Buffer.from(String(rawContent || ''), 'utf8');
  const text = Buffer.isBuffer(rawContent) ? rawContent.toString('utf8') : String(rawContent || '');

  // If browser sent extracted PDF text, parse it directly when ext is .pdf
  if (ext === '.pdf' && fallbackMeta?.extractedText && String(fallbackMeta.extractedText).trim().length > 20) {
    const fromPdfJs = parsePlainBankLines(fallbackMeta.extractedText, fallbackOpen);
    if (fromPdfJs.transactions.length > 0 || fromPdfJs.header.iban) {
      return {
        header: {
          ...fromPdfJs.header,
          currency: fromPdfJs.header.currency || fallbackMeta?.currency || 'RON',
        },
        transactions: fromPdfJs.transactions,
      };
    }
  }

  // MT940 SWIFT
  if (text.includes(':20:') && (text.includes(':60F:') || text.includes(':60M:'))) {
    const m60 = text.match(/:60[FM]:([CD])(\d{2})(\d{2})(\d{2})([A-Z]{3})([0-9,]+)/);
    const m62 = text.match(/:62[FM]:([CD])(\d{2})(\d{2})(\d{2})([A-Z]{3})([0-9,]+)/);
    const open = m60 ? (m60[1] === 'D' ? -1 : 1) * (parseStatementAmount(m60[6]) || 0) : fallbackOpen;
    const close = m62 ? (m62[1] === 'D' ? -1 : 1) * (parseStatementAmount(m62[6]) || 0) : fallbackClose;
    const transactions = [];
    const blockRegex = /:61:([^\r\n]+)[\r\n]+(?::86:([\s\S]*?)(?=\r?\n:(?:61|62[FM]|64|65):|$))?/g;
    let m;
    let running = open;
    let idx = 1;
    while ((m = blockRegex.exec(text)) !== null) {
      const line61 = m[1].trim();
      const raw86 = (m[2] || '').replace(/[\r\n]+/g, ' ').replace(/\s+/g, ' ').trim();
      const t61 = line61.match(/^(\d{2})(\d{2})(\d{2})(?:\d{4})?(R?[CD])([0-9,]+)/);
      if (!t61) continue;
      const txDate = `20${t61[1]}-${t61[2]}-${t61[3]}`;
      const isCredit = t61[4] === 'C' || t61[4] === 'RD';
      const val = Math.abs(parseStatementAmount(t61[5]) || 0);
      const debit = isCredit ? 0 : val;
      const credit = isCredit ? val : 0;
      if (running !== null) running = Number((running + credit - debit).toFixed(2));
      const direction = isCredit ? 'credit' : 'debit';
      const desc = raw86 || line61;
      const enriched = enrichTransactionDetails(desc, direction);
      transactions.push({
        txIndex: idx++,
        txDate,
        rawDate: txDate,
        direction,
        operationType: enriched.operationType,
        amount: val,
        debit: debit > 0 ? debit : null,
        credit: credit > 0 ? credit : null,
        runningBalance: running,
        counterparty: enriched.counterparty,
        counterpartyCui: enriched.counterpartyCui,
        counterpartyIban: enriched.counterpartyIban,
        counterpartyBank: enriched.counterpartyBank,
        reference: enriched.reference,
        rawDescription: desc,
      });
    }
    return {
      header: {
        bankName: fallbackMeta?.bankName || 'MT940 Bank',
        iban: text.match(/:25:([A-Z0-9/\-]+)/)?.[1]?.replace(/[^A-Z0-9]/gi, '') || fallbackMeta?.iban || null,
        currency: m60?.[5] || fallbackMeta?.currency || 'RON',
        periodStart: m60 ? `20${m60[2]}-${m60[3]}-${m60[4]}` : transactions[0]?.txDate || null,
        periodEnd: m62 ? `20${m62[2]}-${m62[3]}-${m62[4]}` : transactions[transactions.length - 1]?.txDate || null,
        openingBalance: open,
        totalDebit: Number(transactions.reduce((s, t) => s + (t.debit || 0), 0).toFixed(2)),
        totalCredit: Number(transactions.reduce((s, t) => s + (t.credit || 0), 0).toFixed(2)),
        closingBalance: close ?? running,
      },
      transactions,
    };
  }

  // CAMT.053 XML
  if (ext === '.xml' || text.includes('<BkToCstmrStmt')) {
    const entries = text.match(/<Ntry\b[\s\S]*?<\/Ntry>/gi) || [];
    let running = fallbackOpen;
    const transactions = [];
    entries.forEach((ntry, i) => {
      const amtStr = ntry.match(/<Amt[^>]*>\s*([0-9.,]+)\s*<\/Amt>/i)?.[1];
      const ind = ntry.match(/<CdtDbtInd>\s*(CRDT|DBIT)\s*<\/CdtDbtInd>/i)?.[1]?.toUpperCase();
      const dt =
        ntry.match(/<BookgDt>[\s\S]*?<Dt>\s*(\d{4}-\d{2}-\d{2})\s*<\/Dt>/i)?.[1] ||
        ntry.match(/<ValDt>[\s\S]*?<Dt>\s*(\d{4}-\d{2}-\d{2})\s*<\/Dt>/i)?.[1] ||
        '';
      const ustrd = (ntry.match(/<Ustrd>([\s\S]*?)<\/Ustrd>/gi) || [])
        .map((u) => u.replace(/<\/?Ustrd>/gi, '').trim())
        .join(' ');
      const dbtrName = ntry.match(/<Dbtr>[\s\S]*?<Nm>([\s\S]*?)<\/Nm>/i)?.[1]?.trim();
      const cdtrName = ntry.match(/<Cdtr>[\s\S]*?<Nm>([\s\S]*?)<\/Nm>/i)?.[1]?.trim();
      const partyIban = ntry.match(/<(?:DbtrAcct|CdtrAcct)>[\s\S]*?<IBAN>\s*([A-Z0-9]+)\s*<\/IBAN>/i)?.[1]?.trim();

      const val = Math.abs(parseStatementAmount(amtStr) || 0);
      const isCredit = ind === 'CRDT';
      const debit = isCredit ? 0 : val;
      const credit = isCredit ? val : 0;
      if (running !== null) running = Number((running + credit - debit).toFixed(2));
      const direction = isCredit ? 'credit' : 'debit';
      const partner = isCredit ? dbtrName : cdtrName;
      const rawDescription = [partner, partyIban, ustrd].filter(Boolean).join(' · ') || 'Tranzacție CAMT.053';
      const enriched = enrichTransactionDetails(rawDescription, direction);
      transactions.push({
        txIndex: i + 1,
        txDate: dt || new Date().toISOString().slice(0, 10),
        rawDate: dt || '—',
        direction,
        operationType: enriched.operationType,
        amount: val,
        debit: debit > 0 ? debit : null,
        credit: credit > 0 ? credit : null,
        runningBalance: running,
        counterparty: partner || enriched.counterparty,
        counterpartyCui: enriched.counterpartyCui,
        counterpartyIban: partyIban || enriched.counterpartyIban,
        counterpartyBank: enriched.counterpartyBank,
        reference: ustrd || enriched.reference,
        rawDescription,
      });
    });

    return {
      header: {
        bankName: fallbackMeta?.bankName || 'CAMT.053 ISO 20022',
        iban: text.match(/<IBAN>\s*([A-Z0-9]+)\s*<\/IBAN>/i)?.[1] || fallbackMeta?.iban || null,
        currency: text.match(/<Ccy>\s*([A-Z]{3})\s*<\/Ccy>/i)?.[1] || fallbackMeta?.currency || 'RON',
        periodStart: text.match(/<FrDtTm>\s*(\d{4}-\d{2}-\d{2})/i)?.[1] || transactions[0]?.txDate || null,
        periodEnd: text.match(/<ToDtTm>\s*(\d{4}-\d{2}-\d{2})/i)?.[1] || transactions[transactions.length - 1]?.txDate || null,
        openingBalance: fallbackOpen,
        totalDebit: Number(transactions.reduce((s, t) => s + (t.debit || 0), 0).toFixed(2)),
        totalCredit: Number(transactions.reduce((s, t) => s + (t.credit || 0), 0).toFixed(2)),
        closingBalance: fallbackClose ?? running,
      },
      transactions,
    };
  }

  // Raw binary PDF fallback
  if (ext === '.pdf' && text.startsWith('%PDF-')) {
    const items = extractPositionedPdfItems(buf);
    const joinedText = items.map((it) => it.text).join('\n');
    const fromPdf = parsePlainBankLines(joinedText, fallbackOpen);
    return {
      header: {
        ...fromPdf.header,
        currency: fromPdf.header.currency || fallbackMeta?.currency || 'RON',
      },
      transactions: fromPdf.transactions,
    };
  }

  // CSV / TSV / TXT
  const lines = text.split(/\r?\n/).filter((l) => l.trim().length > 0);
  const sample = lines.slice(0, 10).join('\n');
  const delim = (sample.match(/;/g)?.length || 0) > (sample.match(/,/g)?.length || 0) ? ';' : ',';
  const splitCsvLine = (line) => {
    const cols = [];
    let cur = '';
    let inQ = false;
    for (let i = 0; i < line.length; i++) {
      const ch = line[i];
      if (ch === '"') {
        if (inQ && line[i + 1] === '"') {
          cur += '"';
          i++;
        } else {
          inQ = !inQ;
        }
      } else if (ch === delim && !inQ) {
        cols.push(cur.trim());
        cur = '';
      } else {
        cur += ch;
      }
    }
    cols.push(cur.trim());
    return cols;
  };
  const rows = lines.map(splitCsvLine);
  const openCsvM = text.match(/(?:sold\s*ini[tț]ial|opening\s*balance)\s*[:;\s]+(-?[0-9][0-9.,]*)/i);
  const closeCsvM = text.match(/(?:sold\s*final|closing\s*balance)\s*[:;\s]+(-?[0-9][0-9.,]*)/i);
  const csvOpen = fallbackOpen ?? (openCsvM ? parseStatementAmount(openCsvM[1]) : null);
  const csvClose = fallbackClose ?? (closeCsvM ? parseStatementAmount(closeCsvM[1]) : null);
  const csvIban = text.match(/\b([A-Z]{2}\d{2}[A-Z0-9]{12,26})\b/)?.[1] || fallbackMeta?.iban || null;
  let csvBankName = fallbackMeta?.bankName || '';
  if (!csvBankName) {
    if (csvIban && /BTRL/i.test(csvIban)) csvBankName = 'Banca Transilvania';
    else if (csvIban && /INGB/i.test(csvIban)) csvBankName = 'ING Bank';
    else if (csvIban && /RNCB/i.test(csvIban)) csvBankName = 'BCR';
    else if (csvIban && /RZBR/i.test(csvIban)) csvBankName = 'Raiffeisen Bank';
    else if (csvIban && /BACX/i.test(csvIban)) csvBankName = 'UniCredit Bank';
    else csvBankName = 'Extras CSV';
  }
  const csvTx = parseTabularRowsTransactions(rows, csvOpen);
  if (csvTx.length > 0) {
    const totalDebit = Number(csvTx.reduce((s, t) => s + (t.debit || 0), 0).toFixed(2));
    const totalCredit = Number(csvTx.reduce((s, t) => s + (t.credit || 0), 0).toFixed(2));
    return {
      header: {
        bankName: csvBankName,
        iban: csvIban,
        currency: fallbackMeta?.currency || (/\bEUR\b/.test(sample) ? 'EUR' : 'RON'),
        periodStart: csvTx[0]?.txDate || null,
        periodEnd: csvTx[csvTx.length - 1]?.txDate || null,
        openingBalance: csvOpen ?? 0,
        totalDebit,
        totalCredit,
        closingBalance:
          csvClose ??
          csvTx[csvTx.length - 1]?.runningBalance ??
          Number(((csvOpen || 0) + totalCredit - totalDebit).toFixed(2)),
      },
      transactions: csvTx,
    };
  }

  return parsePlainBankLines(text, csvOpen ?? fallbackOpen);
}

export function parseExternalInvoiceContent(rawContent, fileName = 'factura.xml') {
  const text = String(rawContent || '');
  const isXml = /\.xml$/i.test(fileName) || /<(?:[a-z]+:)?(?:Invoice|CreditNote)\b/i.test(text);

  if (isXml) {
    const supplierBlock = text.match(/<cac:AccountingSupplierParty>([\s\S]*?)<\/cac:AccountingSupplierParty>/i)?.[1] || '';
    const supplierName =
      supplierBlock.match(/<cbc:RegistrationName[^>]*>([\s\S]*?)<\/cbc:RegistrationName>/i)?.[1]?.trim() ||
      supplierBlock.match(/<cbc:Name[^>]*>([\s\S]*?)<\/cbc:Name>/i)?.[1]?.trim() ||
      '';
    const supplierCUI =
      supplierBlock.match(/<cbc:CompanyID[^>]*>([\s\S]*?)<\/cbc:CompanyID>/i)?.[1]?.trim() || '';
    const supplierIban =
      text.match(/<cac:PayeeFinancialAccount>[\s\S]*?<cbc:ID[^>]*>([\s\S]*?)<\/cbc:ID>/i)?.[1]?.trim() || '';

    const invoiceNumber = text.match(/<Invoice\b[^>]*>[\s\S]{0,1200}?<cbc:ID[^>]*>([\s\S]*?)<\/cbc:ID>/i)?.[1]?.trim() || '';
    const issueDate = text.match(/<cbc:IssueDate[^>]*>\s*(\d{4}-\d{2}-\d{2})\s*<\/cbc:IssueDate>/i)?.[1] || '';
    const dueDate = text.match(/<cbc:DueDate[^>]*>\s*(\d{4}-\d{2}-\d{2})\s*<\/cbc:DueDate>/i)?.[1] || issueDate;
    const currency = text.match(/<cbc:DocumentCurrencyCode[^>]*>\s*([A-Z]{3})\s*<\/cbc:DocumentCurrencyCode>/i)?.[1] || 'RON';
    const netAmount = parseStatementAmount(
      text.match(/<cbc:TaxExclusiveAmount[^>]*>([\s\S]*?)<\/cbc:TaxExclusiveAmount>/i)?.[1]
    );
    const vatAmount = parseStatementAmount(
      text.match(/<cac:TaxTotal>[\s\S]*?<cbc:TaxAmount[^>]*>([\s\S]*?)<\/cbc:TaxAmount>/i)?.[1]
    );
    const total = parseStatementAmount(
      text.match(/<cbc:PayableAmount[^>]*>([\s\S]*?)<\/cbc:PayableAmount>/i)?.[1]
    );

    return {
      fileType: 'xml',
      source: 'xml_manual',
      supplierName,
      supplierCUI,
      supplierIban,
      invoiceNumber,
      issueDate,
      dueDate,
      currency: currency.toUpperCase(),
      netAmount: netAmount ?? (total !== null && vatAmount !== null ? Number((total - vatAmount).toFixed(2)) : total || 0),
      vatAmount: vatAmount ?? 0,
      total: total ?? 0,
      rawXml: text,
    };
  }

  // Plain extracted PDF / OCR text heuristics
  const cuiM = text.match(/\b(?:CUI|CIF|VAT(?:\s+ID)?)\s*[:.]?\s*((?:RO|DE|NL|BE|FR|IT|AT|HU|PL|BG|IE|LU|DK|SE)\s*[A-Z0-9]{4,14}|\d{6,10})\b/i);
  const ibanM = text.match(/\b(RO\d{2}[A-Z]{4}[A-Z0-9]{16}|[A-Z]{2}\d{2}[A-Z0-9]{12,26})\b/);
  const invNoM = text.match(/\b(?:Factura|Invoice|Seria|Nr\.?|No\.?)\s*(?:nr\.?|no\.?|#|:)?\s*([A-Z0-9][A-Z0-9\-/]{2,24})\b/i);
  const dates = [...text.matchAll(/\b(\d{2}[./-]\d{2}[./-]20\d{2}|20\d{2}-\d{2}-\d{2})\b/g)]
    .map((m) => parseBankTxDate(m[1]))
    .filter(Boolean);
  const totalM =
    text.match(/(?:Total\s*(?:de\s*plat[ăa]|cu\s*TVA|Amount\s*Due|Gross|Payable)?)\s*[:=]?\s*([0-9.,]+)\s*(EUR|RON|USD|GBP|LEI)?/i) ||
    text.match(/\b([0-9]{1,3}(?:[.,][0-9]{3})*[.,][0-9]{2})\s*(EUR|RON|USD|GBP|LEI)\b/i);
  const vatM = text.match(/(?:\bTVA\b|\bVAT\b)\s*(?:\d+%)?\s*[:=]?\s*([0-9.,]+)\b/i);
  const curM = totalM?.[2] || text.match(/\b(EUR|RON|USD|GBP)\b/i)?.[1] || 'EUR';
  const normCur = curM.toUpperCase() === 'LEI' ? 'RON' : curM.toUpperCase();

  const lines = text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  const firstSupplier =
    lines.find((l) => /\b(?:SRL|S\.R\.L\.|SA|GmbH|B\.V\.|BV|AG|Ltd|Limited|OMV|Petrom|Rompetrol|MOL|DKV|AS24|Shell|Amazon|Google|Anthropic|OpenAI|Hetzner)\b/i.test(l) && !/BLUE\s+TRANS/i.test(l)) ||
    '';

  const parsedTotal = parseStatementAmount(totalM?.[1]) || 0;
  const parsedVat = parseStatementAmount(vatM?.[1]) || 0;

  return {
    fileType: 'pdf',
    source: 'pdf_manual',
    supplierName: firstSupplier.slice(0, 100),
    supplierCUI: cuiM ? cuiM[1].replace(/\s+/g, '').toUpperCase() : '',
    supplierIban: ibanM ? ibanM[1].toUpperCase() : '',
    invoiceNumber: invNoM ? invNoM[1] : '',
    issueDate: dates[0] || new Date().toISOString().slice(0, 10),
    dueDate: dates[1] || dates[0] || new Date().toISOString().slice(0, 10),
    currency: normCur,
    netAmount: Math.max(0, Number((parsedTotal - parsedVat).toFixed(2))),
    vatAmount: parsedVat,
    total: parsedTotal,
    rawXml: null,
  };
}

export function buildBankReconciliationAndBalances(ws, bnrRateEur = 5.05) {
  ensureExtendedFinanceWorkspace(ws);
  const statements = ws.bankStatements || [];
  const txs = ws.bankTransactions || [];

  // Latest statement balance per IBAN
  const accountMap = new Map();
  const sortedStmts = [...statements].sort((a, b) => String(b.statementMonth || '').localeCompare(String(a.statementMonth || '')) || String(b.createdAt || '').localeCompare(String(a.createdAt || '')));
  for (const st of sortedStmts) {
    const key = String(st.iban || `${st.bankName}-${st.currency}`).trim().toUpperCase();
    if (!accountMap.has(key)) {
      accountMap.set(key, {
        iban: st.iban || key,
        bankName: st.bankName || 'Cont Bancar',
        currency: (st.currency || 'RON').toUpperCase(),
        closingBalance: Number(st.closingBalance ?? 0),
        statementMonth: st.statementMonth || '',
        totalCredit: Number(st.totalCredit ?? 0),
        totalDebit: Number(st.totalDebit ?? 0),
      });
    }
  }
  const balancesStrip = Array.from(accountMap.values());

  const totalBankRon = balancesStrip.reduce((sum, acc) => {
    const mult = acc.currency === 'EUR' ? bnrRateEur : 1;
    return sum + Number(acc.closingBalance || 0) * mult;
  }, 0);

  // Suggested matches for unreconciled txs
  const openEmitted = (ws.invoices || []).filter((i) => !i.isDraft);
  const extInvoices = ws.externalInvoices || [];

  let matchedCount = 0;
  let suggestionsCount = 0;
  const enrichedTransactions = txs.map((tx) => {
    if (tx.matchedInvoiceId) {
      matchedCount++;
      return tx;
    }
    let suggested = null;
    const descUpper = String(tx.rawDescription || '').toUpperCase();
    const normPartner = normalizeFinText(tx.counterparty || tx.rawDescription);

    if (tx.direction === 'credit' && tx.operationType === 'incasare') {
      const hit = openEmitted.find((inv) => {
        const invNoUpper = String(inv.invoiceNo || '').toUpperCase();
        if (invNoUpper && descUpper.includes(invNoUpper)) return true;
        const amtMatch = Math.abs(Number(inv.grossTotal || inv.revenueEur || 0) - Number(tx.amount || 0)) <= 1.0;
        const cliTokens = normalizeFinText(inv.client).split(' ').filter((w) => w.length >= 4);
        const nameMatch = cliTokens.some((tok) => normPartner.includes(tok));
        return amtMatch && nameMatch;
      });
      if (hit) {
        suggested = { type: 'emitted', id: hit.invoiceNo, label: `${hit.invoiceNo} · ${hit.client}`, amount: Number(hit.grossTotal || hit.revenueEur) };
        suggestionsCount++;
      }
    } else if (tx.direction === 'debit' && (tx.operationType === 'plata' || tx.operationType === 'card')) {
      const hitExt = extInvoices.find((ext) => {
        const extNoUpper = String(ext.invoiceNumber || '').toUpperCase();
        if (extNoUpper && extNoUpper.length >= 3 && descUpper.includes(extNoUpper)) return true;
        const amtMatch = Math.abs(Number(ext.total || 0) - Number(tx.amount || 0)) <= 1.0;
        const supTokens = normalizeFinText(ext.supplierName).split(' ').filter((w) => w.length >= 4);
        const nameMatch = supTokens.some((tok) => normPartner.includes(tok));
        return amtMatch && nameMatch;
      });
      if (hitExt) {
        suggested = { type: 'external', id: hitExt.id, label: `${hitExt.invoiceNumber} · ${hitExt.supplierName}`, amount: Number(hitExt.total) };
        suggestionsCount++;
      }
    }

    return { ...tx, suggestedMatch: suggested };
  });

  return {
    balancesStrip,
    totalBankRon: Number(totalBankRon.toFixed(2)),
    transactions: enrichedTransactions,
    matchedCount,
    suggestionsCount,
  };
}

export function detectMissingBankDocuments(ws, bnrRateEur = 5.05) {
  ensureExtendedFinanceWorkspace(ws);
  const txs = (ws.bankTransactions || []).filter(
    (tx) => tx.direction === 'debit' && (tx.operationType === 'plata' || tx.operationType === 'card')
  );

  const items = txs.map((tx) => {
    const isMatched = Boolean(tx.matchedInvoiceId && tx.matchedInvoiceType && tx.matchedInvoiceType !== 'exempt');
    const isExempt = tx.matchedInvoiceType === 'exempt';
    const cur = (tx.currency || 'RON').toUpperCase();
    const amountRonApprox = Number((Number(tx.amount || 0) * (cur === 'EUR' ? bnrRateEur : 1)).toFixed(2));
    return {
      ...tx,
      status: isExempt ? 'exempt' : isMatched ? 'matched' : 'missing',
      amountRonApprox,
    };
  });

  const missingOnly = items.filter((i) => i.status === 'missing');
  const matchedOnly = items.filter((i) => i.status === 'matched');
  const exemptOnly = items.filter((i) => i.status === 'exempt');
  const totalCommercial = items.length;
  const coveragePercent =
    totalCommercial > 0 ? Math.round(((matchedOnly.length + exemptOnly.length) / totalCommercial) * 100) : 100;

  return {
    items,
    summary: {
      totalCommercialCount: totalCommercial,
      missingCount: missingOnly.length,
      matchedCount: matchedOnly.length,
      exemptCount: exemptOnly.length,
      coveragePercent,
      missingTotalRonApprox: Number(missingOnly.reduce((s, i) => s + i.amountRonApprox, 0).toFixed(2)),
    },
  };
}

export function buildSepaPain001Xml({ debtorName, debtorIban, debtorBic = 'BTRLRO22', invoices = [] }) {
  const validRows = invoices.filter((inv) => String(inv.supplierIban || '').replace(/\s+/g, '').length >= 14 && Number(inv.total || 0) > 0);
  const msgId = `BT-SEPA-${Date.now()}`;
  const nowIso = new Date().toISOString().slice(0, 19);
  const reqExecDate = new Date().toISOString().slice(0, 10);
  const ctrlSum = validRows.reduce((s, r) => s + Number(r.total || 0), 0).toFixed(2);
  const cleanDebtorIban = String(debtorIban || '').replace(/\([^)]*\)/g, '').replace(/[^A-Z0-9]/gi, '').toUpperCase();

  const txBlocks = validRows
    .map((inv, idx) => {
      const credIban = String(inv.supplierIban || '').replace(/[^A-Z0-9]/gi, '').toUpperCase();
      const amt = Number(inv.total || 0).toFixed(2);
      const cur = (inv.currency || 'EUR').toUpperCase();
      return `      <CdtTrfTxInf>
        <PmtId><EndToEndId>${escapeXml(`${inv.invoiceNumber}-${idx + 1}`.slice(0, 35))}</EndToEndId></PmtId>
        <Amt><InstdAmt Ccy="${escapeXml(cur)}">${amt}</InstdAmt></Amt>
        <Cdtr><Nm>${escapeXml(String(inv.supplierName || 'Furnizor').slice(0, 70))}</Nm></Cdtr>
        <CdtrAcct><Id><IBAN>${escapeXml(credIban)}</IBAN></Id></CdtrAcct>
        <RmtInf><Ustrd>${escapeXml(`Plata factura ${inv.invoiceNumber}`.slice(0, 140))}</Ustrd></RmtInf>
      </CdtTrfTxInf>`;
    })
    .join('\n');

  return `<?xml version="1.0" encoding="UTF-8"?>
<Document xmlns="urn:iso:std:iso:20022:tech:xsd:pain.001.001.03">
  <CstmrCdtTrfInitn>
    <GrpHdr>
      <MsgId>${escapeXml(msgId)}</MsgId>
      <CreDtTm>${escapeXml(nowIso)}</CreDtTm>
      <NbOfTxs>${validRows.length}</NbOfTxs>
      <CtrlSum>${ctrlSum}</CtrlSum>
      <InitgPty><Nm>${escapeXml(String(debtorName || 'BLUE TRANS SPEDITION SRL').slice(0, 70))}</Nm></InitgPty>
    </GrpHdr>
    <PmtInf>
      <PmtInfId>${escapeXml(`${msgId}-LOT`)}</PmtInfId>
      <PmtMtd>TRF</PmtMtd>
      <NbOfTxs>${validRows.length}</NbOfTxs>
      <CtrlSum>${ctrlSum}</CtrlSum>
      <ReqdExctnDt>${escapeXml(reqExecDate)}</ReqdExctnDt>
      <Dbtr><Nm>${escapeXml(String(debtorName || 'BLUE TRANS SPEDITION SRL').slice(0, 70))}</Nm></Dbtr>
      <DbtrAcct><Id><IBAN>${escapeXml(cleanDebtorIban)}</IBAN></Id></DbtrAcct>
      <DbtrAgt><FinInstnId><BIC>${escapeXml(debtorBic)}</BIC></FinInstnId></DbtrAgt>
${txBlocks}
    </PmtInf>
  </CstmrCdtTrfInitn>
</Document>
`;
}

export function buildSagaAccountingXml(ws, enrichedInvoices = [], bnrRateEur = 5.05, monthKey = '') {
  ensureExtendedFinanceWorkspace(ws);
  const targetPrefix = monthKey && /^\d{4}-\d{2}$/.test(monthKey) ? monthKey : '';

  const outRows = (enrichedInvoices || []).filter(
    (inv) => !inv.isDraft && inv.docType !== 'proforma' && (!targetPrefix || String(inv.issueDate || '').startsWith(targetPrefix))
  );
  const inRows = (ws.externalInvoices || []).filter(
    (ext) => !targetPrefix || String(ext.issueDate || '').startsWith(targetPrefix)
  );

  const outXml = outRows
    .map((inv) => {
      const rate = Number(inv.bnrRateUsed || bnrRateEur || 5.05);
      const net = Number(inv.revenueEur || 0);
      const vat = Number(inv.vatAmount || 0);
      return `  <Factura>
    <Antet>
      <TipDocument>IESIRE</TipDocument>
      <FurnizorNume>${escapeXml(ws.legalProfile?.companyName || 'BLUE TRANS SPEDITION SRL')}</FurnizorNume>
      <FurnizorCIF>${escapeXml(ws.legalProfile?.companyCif || 'RO31894510')}</FurnizorCIF>
      <ClientNume>${escapeXml(inv.client)}</ClientNume>
      <ClientCIF>${escapeXml(inv.clientVat || '')}</ClientCIF>
      <FacturaNumar>${escapeXml(inv.invoiceNo)}</FacturaNumar>
      <FacturaData>${escapeXml(inv.issueDate)}</FacturaData>
      <FacturaScadenta>${escapeXml(inv.dueDate)}</FacturaScadenta>
      <FacturaMoneda>${escapeXml(inv.currency || 'EUR')}</FacturaMoneda>
      <Curs>${rate.toFixed(4)}</Curs>
    </Antet>
    <Detalii>
      <Linie>
        <Descriere>${escapeXml(inv.route || 'Servicii transport marfă')}</Descriere>
        <Cont>704</Cont>
        <Valoare>${net.toFixed(2)}</Valoare>
        <TVA>${vat.toFixed(2)}</TVA>
        <ProcentTVA>${Number(inv.vatPct || 0)}</ProcentTVA>
      </Linie>
    </Detalii>
  </Factura>`;
    })
    .join('\n');

  const inXml = inRows
    .map((ext) => {
      const net = Number(ext.netAmount ?? Number(ext.total || 0) - Number(ext.vatAmount || 0));
      const vat = Number(ext.vatAmount || 0);
      return `  <Factura>
    <Antet>
      <TipDocument>INTRARE</TipDocument>
      <FurnizorNume>${escapeXml(ext.supplierName)}</FurnizorNume>
      <FurnizorCIF>${escapeXml(ext.supplierCUI || '')}</FurnizorCIF>
      <ClientNume>${escapeXml(ws.legalProfile?.companyName || 'BLUE TRANS SPEDITION SRL')}</ClientNume>
      <ClientCIF>${escapeXml(ws.legalProfile?.companyCif || 'RO31894510')}</ClientCIF>
      <FacturaNumar>${escapeXml(ext.invoiceNumber)}</FacturaNumar>
      <FacturaData>${escapeXml(ext.issueDate)}</FacturaData>
      <FacturaScadenta>${escapeXml(ext.dueDate || ext.issueDate)}</FacturaScadenta>
      <FacturaMoneda>${escapeXml(ext.currency || 'EUR')}</FacturaMoneda>
    </Antet>
    <Detalii>
      <Linie>
        <Descriere>${escapeXml(ext.category || 'Achiziții externe / Servicii')}</Descriere>
        <Cont>628</Cont>
        <Valoare>${net.toFixed(2)}</Valoare>
        <TVA>${vat.toFixed(2)}</TVA>
      </Linie>
    </Detalii>
  </Factura>`;
    })
    .join('\n');

  return `<?xml version="1.0" encoding="UTF-8"?>
<Facturi>
${[outXml, inXml].filter(Boolean).join('\n')}
</Facturi>
`;
}

export function buildVatAndCashFlowRadar(ws, enrichedInvoices = [], bnrRateEur = 5.05, vatMonth = '', horizonDays = 30) {
  ensureExtendedFinanceWorkspace(ws);
  const todayIso = new Date().toISOString().slice(0, 10);
  const activeMonth = vatMonth && /^\d{4}-\d{2}$/.test(vatMonth) ? vatMonth : todayIso.slice(0, 7);
  const [yr, mo] = activeMonth.split('-').map(Number);
  const nextMonthDate = new Date(yr, mo, 25);
  const vatDueDate = `${nextMonthDate.getFullYear()}-${String(nextMonthDate.getMonth() + 1).padStart(2, '0')}-25`;

  // TVA Colectat (din facturi emise în luna activă)
  const monthEmitted = enrichedInvoices.filter(
    (i) => !i.isDraft && i.docType !== 'proforma' && String(i.issueDate || '').startsWith(activeMonth)
  );
  const collectedVatRon = monthEmitted.reduce((s, i) => {
    const mult = i.currency === 'RON' ? 1 : Number(i.bnrRateUsed || bnrRateEur);
    return s + Number(i.vatAmount || 0) * mult;
  }, 0);
  const collectedBaseNetRon = monthEmitted.reduce((s, i) => {
    const mult = i.currency === 'RON' ? 1 : Number(i.bnrRateUsed || bnrRateEur);
    return s + Number(i.revenueEur || 0) * mult;
  }, 0);

  // TVA Deductibil (din facturi externe + bonuri cabină aprobate/în așteptare cu TVA)
  const monthExt = (ws.externalInvoices || []).filter((e) => String(e.issueDate || '').startsWith(activeMonth));
  const deductibleVatExtRon = monthExt.reduce((s, e) => {
    const mult = e.currency === 'EUR' ? bnrRateEur : 1;
    return s + Number(e.vatAmount || 0) * mult;
  }, 0);

  const monthDriverBon = (ws.driverExpenses || []).filter(
    (d) => d.status !== 'Respins' && String(d.createdAt || d.date || '').slice(0, 7) === activeMonth
  );
  const deductibleVatReceiptsRon = monthDriverBon.reduce((s, d) => {
    const amtRon = Number(d.amount || 0) * ((d.currency || 'EUR').toUpperCase() === 'RON' ? 1 : bnrRateEur);
    return s + amtRon * (19 / 119); // estimare TVA deductibil din bonuri
  }, 0);

  const totalDeductibleVatRon = deductibleVatExtRon + deductibleVatReceiptsRon;
  const netVatPayableRon = collectedVatRon - totalDeductibleVatRon;

  // Cash + Bank balances
  const bankInfo = buildBankReconciliationAndBalances(ws, bnrRateEur);
  const cashByCurrency = {};
  for (const row of ws.cashRegisterEntries || []) {
    const cur = (row.currency || 'RON').toUpperCase();
    cashByCurrency[cur] = (cashByCurrency[cur] || 0) + (row.direction === 'in' ? Number(row.amount || 0) : -Number(row.amount || 0));
  }
  const totalCashRon = Object.entries(cashByCurrency).reduce(
    (s, [cur, amt]) => s + amt * (cur === 'EUR' ? bnrRateEur : 1),
    0
  );
  const startingAvailableRon = bankInfo.totalBankRon + totalCashRon;

  // Cash flow horizon timeline
  const horizon = horizonDays === 60 ? 60 : 30;
  const endHorizonDate = new Date();
  endHorizonDate.setDate(endHorizonDate.getDate() + horizon);
  const endHorizonIso = endHorizonDate.toISOString().slice(0, 10);

  const events = [];
  for (const inv of enrichedInvoices) {
    if (inv.isDraft || inv.docType === 'proforma' || inv.paymentState === 'paid') continue;
    const due = String(inv.dueDate || inv.issueDate || todayIso).slice(0, 10);
    if (due > endHorizonIso) continue;
    const ronAmt = Number(inv.remainingRon || Number(inv.remainingAmount || 0) * (inv.currency === 'RON' ? 1 : bnrRateEur));
    if (ronAmt <= 0) continue;
    events.push({
      id: `in-${inv.invoiceNo}`,
      date: due < todayIso ? todayIso : due,
      kind: 'inflow_invoice',
      title: `Încasare ${inv.invoiceNo}`,
      partnerName: inv.client,
      amountOriginal: Number(inv.remainingAmount || 0),
      currency: inv.currency,
      amountRon: Number(ronAmt.toFixed(2)),
      signedImpactRon: Number(ronAmt.toFixed(2)),
      isOverdue: due < todayIso,
    });
  }

  for (const ext of ws.externalInvoices || []) {
    if (ext.isPaid) continue;
    const due = String(ext.dueDate || ext.issueDate || todayIso).slice(0, 10);
    if (due > endHorizonIso) continue;
    const ronAmt = Number(ext.total || 0) * ((ext.currency || 'RON').toUpperCase() === 'EUR' ? bnrRateEur : 1);
    if (ronAmt <= 0) continue;
    events.push({
      id: `out-${ext.id}`,
      date: due < todayIso ? todayIso : due,
      kind: 'outflow_supplier',
      title: `Plată ${ext.invoiceNumber || 'Furnizor'}`,
      partnerName: ext.supplierName,
      amountOriginal: Number(ext.total || 0),
      currency: ext.currency || 'EUR',
      amountRon: Number(ronAmt.toFixed(2)),
      signedImpactRon: -Number(ronAmt.toFixed(2)),
      isOverdue: due < todayIso,
    });
  }

  if (netVatPayableRon > 1 && vatDueDate <= endHorizonIso && vatDueDate >= todayIso) {
    events.push({
      id: `vat-${vatDueDate}`,
      date: vatDueDate,
      kind: 'outflow_vat',
      title: `Plată TVA ${activeMonth}`,
      partnerName: 'Bugetul de Stat (ANAF)',
      amountOriginal: Number(netVatPayableRon.toFixed(2)),
      currency: 'RON',
      amountRon: Number(netVatPayableRon.toFixed(2)),
      signedImpactRon: -Number(netVatPayableRon.toFixed(2)),
      isOverdue: false,
    });
  }

  events.sort((a, b) => a.date.localeCompare(b.date));
  let running = startingAvailableRon;
  const upcomingEvents = events.map((ev) => {
    running = Number((running + ev.signedImpactRon).toFixed(2));
    return { ...ev, projectedBalanceAfterRon: running };
  });

  const timeline = [];
  let pointBal = startingAvailableRon;
  const baseDate = new Date();
  for (let d = 0; d <= horizon; d += 3) {
    const dt = new Date(baseDate);
    dt.setDate(dt.getDate() + d);
    const iso = dt.toISOString().slice(0, 10);
    const prevDt = new Date(baseDate);
    prevDt.setDate(prevDt.getDate() + Math.max(0, d - 3));
    const prevIso = d === 0 ? '' : prevDt.toISOString().slice(0, 10);
    const slice = events.filter((ev) => (d === 0 ? ev.date <= iso : ev.date > prevIso && ev.date <= iso));
    const inflowsRon = slice.filter((s) => s.signedImpactRon > 0).reduce((acc, s) => acc + s.signedImpactRon, 0);
    const outflowsRon = slice.filter((s) => s.signedImpactRon < 0).reduce((acc, s) => acc + Math.abs(s.signedImpactRon), 0);
    pointBal = Number((pointBal + inflowsRon - outflowsRon).toFixed(2));
    timeline.push({
      date: iso,
      shortDate: `${iso.slice(8, 10)}.${iso.slice(5, 7)}`,
      projectedBalanceRon: pointBal,
      inflowsRon: Number(inflowsRon.toFixed(2)),
      outflowsRon: Number(outflowsRon.toFixed(2)),
    });
  }

  return {
    vatMonth: activeMonth,
    vatDueDate,
    horizonDays: horizon,
    vatRadar: {
      collectedVatRon: Number(collectedVatRon.toFixed(2)),
      collectedBaseNetRon: Number(collectedBaseNetRon.toFixed(2)),
      deductibleVatSpvRon: Number(deductibleVatExtRon.toFixed(2)),
      deductibleVatReceiptsRon: Number(deductibleVatReceiptsRon.toFixed(2)),
      totalDeductibleVatRon: Number(totalDeductibleVatRon.toFixed(2)),
      netVatPayableRon: Number(netVatPayableRon.toFixed(2)),
      direction: netVatPayableRon > 1 ? 'payable' : netVatPayableRon < -1 ? 'recoverable' : 'zero',
    },
    availableBalances: {
      totalBankRon: bankInfo.totalBankRon,
      totalCashRon: Number(totalCashRon.toFixed(2)),
      startingAvailableRon: Number(startingAvailableRon.toFixed(2)),
      expectedInflowsRon: Number(events.filter((e) => e.signedImpactRon > 0).reduce((s, e) => s + e.signedImpactRon, 0).toFixed(2)),
      expectedOutflowsRon: Number(events.filter((e) => e.signedImpactRon < 0).reduce((s, e) => s + Math.abs(e.signedImpactRon), 0).toFixed(2)),
      projectedEndRon: Number(running.toFixed(2)),
    },
    timeline,
    upcomingEvents,
  };
}

export function buildMonthEndClosingChecklist(ws, enrichedInvoices = [], bnrRateEur = 5.05, monthKey = '') {
  ensureExtendedFinanceWorkspace(ws);
  const activeMonth = monthKey && /^\d{4}-\d{2}$/.test(monthKey) ? monthKey : new Date().toISOString().slice(0, 7);

  const monthRoPendingSpv = enrichedInvoices.filter(
    (i) => i.isDomesticRo && !i.isDraft && i.docType !== 'proforma' && i.spvStatus !== 'validat' && String(i.issueDate || '').startsWith(activeMonth)
  );
  const monthStatements = (ws.bankStatements || []).filter((s) => s.statementMonth === activeMonth);
  const missingInfo = detectMissingBankDocuments(ws, bnrRateEur);
  const monthMissingDocs = missingInfo.items.filter((i) => i.status === 'missing' && String(i.statementMonth || i.txDate || '').startsWith(activeMonth));
  const unpaidOverdue = enrichedInvoices.filter((i) => !i.isDraft && i.isOverdue && i.paymentState !== 'paid');

  const checks = [
    {
      id: 'spv',
      title: 'Facturi RO transmise & validate în ANAF SPV (OUG 120/2021)',
      passed: monthRoPendingSpv.length === 0,
      detail:
        monthRoPendingSpv.length === 0
          ? 'Toate facturile interne din lună sunt validate SPV.'
          : `${monthRoPendingSpv.length} facturi interne încă netrimise în SPV.`,
    },
    {
      id: 'statements',
      title: 'Extrase bancare lunare încărcate (RON / EUR)',
      passed: monthStatements.length > 0,
      detail:
        monthStatements.length > 0
          ? `${monthStatements.length} extrase încărcate pentru ${activeMonth}.`
          : `Niciun extras bancar încărcat încă pentru ${activeMonth}.`,
    },
    {
      id: 'missing_docs',
      title: 'Acoperire documente pe plățile din bancă (Facturi Externe / Bonuri)',
      passed: monthMissingDocs.length === 0,
      detail:
        monthMissingDocs.length === 0
          ? 'Toate plățile comerciale au document justificativ asociat.'
          : `${monthMissingDocs.length} plăți bancare nu au încă factură externă sau bon atașat.`,
    },
    {
      id: 'overdue',
      title: 'Restanțe clienți & notificări de sold',
      passed: unpaidOverdue.length === 0,
      detail:
        unpaidOverdue.length === 0
          ? 'Nicio factură restantă neîncasată.'
          : `${unpaidOverdue.length} facturi restante deschise (${unpaidOverdue.reduce((s, i) => s + i.remainingEur, 0).toFixed(0)} EUR).`,
    },
  ];

  const passedCount = checks.filter((c) => c.passed).length;
  const readinessPct = Math.round((passedCount / checks.length) * 100);

  return {
    monthKey: activeMonth,
    readinessPct,
    passedCount,
    totalChecks: checks.length,
    checks,
  };
}

const round2 = (v) => Math.round((Number(v) || 0) * 100) / 100;

export function normalizeSpvCif(raw = '') {
  return String(raw || '')
    .trim()
    .toUpperCase()
    .replace(/^RO/i, '')
    .replace(/[^A-Z0-9]/g, '');
}

/**
 * Extrage fișierele XML UBL dintr-o arhivă ZIP descărcată din ANAF SPV
 * (parsează Central Directory 0x02014b50, compatibil cu ZIP-urile Java cu Data Descriptor 0x08).
 */
export function extractXmlStringsFromZipBuffer(zipBuf) {
  const buf = Buffer.isBuffer(zipBuf) ? zipBuf : Buffer.from(zipBuf || '');
  if (buf.length < 22) return [];

  const minOffset = Math.max(0, buf.length - 65558);
  let eocdOffset = -1;
  for (let i = buf.length - 22; i >= minOffset; i--) {
    if (buf.readUInt32LE(i) === 0x06054b50) {
      eocdOffset = i;
      break;
    }
  }
  if (eocdOffset < 0) return [];

  const totalEntries = buf.readUInt16LE(eocdOffset + 10);
  const cdOffset = buf.readUInt32LE(eocdOffset + 16);
  if (cdOffset >= buf.length || totalEntries === 0) return [];

  const xmlFiles = [];
  let ptr = cdOffset;
  const maxEntries = Math.min(totalEntries, 200);
  const MAX_UNCOMPRESSED_BYTES = 10 * 1024 * 1024;

  for (let i = 0; i < maxEntries && ptr + 46 <= buf.length; i++) {
    if (buf.readUInt32LE(ptr) !== 0x02014b50) break;
    const compression = buf.readUInt16LE(ptr + 10);
    const compSize = buf.readUInt32LE(ptr + 20);
    const uncompSize = buf.readUInt32LE(ptr + 24);
    const nameLen = buf.readUInt16LE(ptr + 28);
    const extraLen = buf.readUInt16LE(ptr + 30);
    const commentLen = buf.readUInt16LE(ptr + 32);
    const localHeaderOffset = buf.readUInt32LE(ptr + 42);
    const entryName = buf.toString('utf8', ptr + 46, Math.min(buf.length, ptr + 46 + nameLen));
    ptr += 46 + nameLen + extraLen + commentLen;

    const lower = entryName.toLowerCase();
    if (
      !lower.endsWith('.xml') ||
      lower.includes('semnatura') ||
      lower.startsWith('__macosx/') ||
      uncompSize > MAX_UNCOMPRESSED_BYTES ||
      compSize > MAX_UNCOMPRESSED_BYTES
    ) {
      continue;
    }

    if (localHeaderOffset + 30 > buf.length || buf.readUInt32LE(localHeaderOffset) !== 0x04034b50) {
      continue;
    }
    const lNameLen = buf.readUInt16LE(localHeaderOffset + 26);
    const lExtraLen = buf.readUInt16LE(localHeaderOffset + 28);
    const dataStart = localHeaderOffset + 30 + lNameLen + lExtraLen;
    const dataEnd = dataStart + compSize;
    if (dataStart < 0 || dataEnd > buf.length) continue;

    const compressedSlice = buf.subarray(dataStart, dataEnd);
    let outBuf = null;
    if (compression === 0) {
      outBuf = compressedSlice;
    } else if (compression === 8) {
      outBuf = zlib.inflateRawSync(compressedSlice, { maxOutputLength: MAX_UNCOMPRESSED_BYTES });
    } else {
      continue;
    }

    const xml = outBuf.toString('utf8').replace(/^\uFEFF/, '');
    if (xml.includes('<') && /<(?:[a-z0-9_-]+:)?(?:Invoice|CreditNote)\b/i.test(xml)) {
      xmlFiles.push({ entryName, xml });
    }
    if (xmlFiles.length >= 50) break;
  }

  return xmlFiles;
}

function decodeXmlEntities(raw = '') {
  return String(raw || '')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .trim();
}

function extractUblPartyInfo(partyBlock = '') {
  const block = String(partyBlock || '');
  const registrationName = decodeXmlEntities(
    block.match(/<(?:[a-z0-9_-]+:)?RegistrationName[^>]*>([\s\S]*?)<\/(?:[a-z0-9_-]+:)?RegistrationName>/i)?.[1] || ''
  );
  const partyName = decodeXmlEntities(
    block.match(/<(?:[a-z0-9_-]+:)?PartyName[^>]*>[\s\S]*?<(?:[a-z0-9_-]+:)?Name[^>]*>([\s\S]*?)<\/(?:[a-z0-9_-]+:)?Name>/i)?.[1] ||
      block.match(/<(?:[a-z0-9_-]+:)?Name[^>]*>([\s\S]*?)<\/(?:[a-z0-9_-]+:)?Name>/i)?.[1] ||
      ''
  );
  const companyIds = Array.from(
    block.matchAll(/<(?:[a-z0-9_-]+:)?CompanyID[^>]*>([\s\S]*?)<\/(?:[a-z0-9_-]+:)?CompanyID>/gi)
  )
    .map((m) => decodeXmlEntities(m[1]))
    .filter(Boolean);
  const normCifs = Array.from(new Set(companyIds.map(normalizeSpvCif).filter(Boolean)));
  return {
    name: registrationName || partyName || '',
    cui: companyIds[0] || '',
    normCifs,
  };
}

function inferExternalCategoryFromText(text = '') {
  const low = normalizeFinText(text);
  if (/(dkv|omv|petrom|rompetrol|mol|as24|shell|motorina|diesel|adblue|combustibil|fuel)/i.test(low)) {
    return 'Combustibil';
  }
  if (/(cnair|roviniet|vigneta|vignette|maut|toll|taxe\s+drum|autostrad)/i.test(low)) {
    return 'Taxe Drum / Vignete';
  }
  if (/(service|reparat|anvelope|piese|schmitz|volvo|scania|thermo\s*king|carrier)/i.test(low)) {
    return 'Service Flotă';
  }
  if (/(asigur|rca|casco|cmr|omniasig|allianz|groupama)/i.test(low)) {
    return 'Asigurări / RCA / CMR';
  }
  if (/(aws|amazon|google|azure|cloudflare|soft|cloud|abonament|orange|vodafone|digi)/i.test(low)) {
    return 'Cloud & Software';
  }
  return 'General';
}

export function parseSpvUblXmlDetailed(xmlText, opts = {}) {
  const text = String(xmlText || '').replace(/^\uFEFF/, '').trim();
  const rootMatch = text.match(/<(?:[a-z0-9_-]+:)?(Invoice|CreditNote)\b/i);
  if (!rootMatch) return null;

  const isCreditNoteRoot = /creditnote/i.test(rootMatch[1]);
  const typeCode =
    text.match(/<(?:[a-z0-9_-]+:)?(?:InvoiceTypeCode|CreditNoteTypeCode)[^>]*>([\s\S]*?)<\/(?:[a-z0-9_-]+:)?(?:InvoiceTypeCode|CreditNoteTypeCode)>/i)?.[1]?.trim() ||
    '';
  const isCreditNote = isCreditNoteRoot || typeCode === '381';

  const supBlock =
    text.match(/<(?:[a-z0-9_-]+:)?AccountingSupplierParty\b[^>]*>([\s\S]*?)<\/(?:[a-z0-9_-]+:)?AccountingSupplierParty>/i)?.[1] ||
    '';
  const cusBlock =
    text.match(/<(?:[a-z0-9_-]+:)?AccountingCustomerParty\b[^>]*>([\s\S]*?)<\/(?:[a-z0-9_-]+:)?AccountingCustomerParty>/i)?.[1] ||
    '';
  const supInfo = extractUblPartyInfo(supBlock);
  const cusInfo = extractUblPartyInfo(cusBlock);

  const cleanTenantCif = normalizeSpvCif(opts.tenantCif || '');
  let direction = opts.direction === 'out' ? 'out' : opts.direction === 'in' ? 'in' : 'in';
  if (!opts.direction && cleanTenantCif) {
    if (supInfo.normCifs.includes(cleanTenantCif) && !cusInfo.normCifs.includes(cleanTenantCif)) {
      direction = 'out';
    } else if (cusInfo.normCifs.includes(cleanTenantCif)) {
      direction = 'in';
    }
  }

  // Extragem numărul facturii din root (înainte de blocurile Party/Line)
  const headerPrefix = text.slice(0, Math.min(text.length, 2400)).replace(/<(?:[a-z0-9_-]+:)?(?:UBLExtensions|AccountingSupplierParty|AccountingCustomerParty)[\s\S]*?<\/(?:[a-z0-9_-]+:)?(?:UBLExtensions|AccountingSupplierParty|AccountingCustomerParty)>/gi, '');
  const invoiceNumber =
    decodeXmlEntities(
      headerPrefix.match(/<(?:[a-z0-9_-]+:)?ID[^>]*>([\s\S]*?)<\/(?:[a-z0-9_-]+:)?ID>/i)?.[1] || ''
    ) || `SPV-${Date.now().toString().slice(-6)}`;
  const issueDate =
    text.match(/<(?:[a-z0-9_-]+:)?IssueDate[^>]*>\s*(\d{4}-\d{2}-\d{2})\s*<\/(?:[a-z0-9_-]+:)?IssueDate>/i)?.[1] ||
    new Date().toISOString().slice(0, 10);
  const dueDate =
    text.match(/<(?:[a-z0-9_-]+:)?DueDate[^>]*>\s*(\d{4}-\d{2}-\d{2})\s*<\/(?:[a-z0-9_-]+:)?DueDate>/i)?.[1] ||
    issueDate;
  const currency = (
    text.match(/<(?:[a-z0-9_-]+:)?DocumentCurrencyCode[^>]*>\s*([A-Z]{3})\s*<\/(?:[a-z0-9_-]+:)?DocumentCurrencyCode>/i)?.[1] ||
    'RON'
  ).toUpperCase();

  const monetaryBlock =
    text.match(/<(?:[a-z0-9_-]+:)?LegalMonetaryTotal\b[^>]*>([\s\S]*?)<\/(?:[a-z0-9_-]+:)?LegalMonetaryTotal>/i)?.[1] || text;
  const rawNet = parseStatementAmount(
    monetaryBlock.match(/<(?:[a-z0-9_-]+:)?TaxExclusiveAmount[^>]*>([\s\S]*?)<\/(?:[a-z0-9_-]+:)?TaxExclusiveAmount>/i)?.[1]
  );
  const rawTotal =
    parseStatementAmount(
      monetaryBlock.match(/<(?:[a-z0-9_-]+:)?TaxInclusiveAmount[^>]*>([\s\S]*?)<\/(?:[a-z0-9_-]+:)?TaxInclusiveAmount>/i)?.[1]
    ) ??
    parseStatementAmount(
      monetaryBlock.match(/<(?:[a-z0-9_-]+:)?PayableAmount[^>]*>([\s\S]*?)<\/(?:[a-z0-9_-]+:)?PayableAmount>/i)?.[1]
    ) ??
    0;

  // Alegem TaxTotal în moneda documentului (UBL RO în valută are 2 blocuri TaxTotal)
  const taxBlocks = Array.from(
    text.matchAll(/<(?:[a-z0-9_-]+:)?TaxTotal\b[^>]*>([\s\S]*?)<\/(?:[a-z0-9_-]+:)?TaxTotal>/gi)
  ).map((m) => m[1]);
  const preferredTaxBlock =
    taxBlocks.find((b) => new RegExp(`currencyID=["']${currency}["']`, 'i').test(b)) || taxBlocks[0] || '';
  const rawVat =
    parseStatementAmount(
      preferredTaxBlock.match(/<(?:[a-z0-9_-]+:)?TaxAmount[^>]*>([\s\S]*?)<\/(?:[a-z0-9_-]+:)?TaxAmount>/i)?.[1]
    ) ?? 0;

  const sign = isCreditNote ? -1 : 1;
  const signedTotal = round2((rawTotal || 0) * sign * (rawTotal < 0 && sign < 0 ? -1 : 1));
  const signedVat = round2((rawVat || 0) * sign * (rawVat < 0 && sign < 0 ? -1 : 1));
  const signedNet =
    rawNet !== null
      ? round2(rawNet * sign * (rawNet < 0 && sign < 0 ? -1 : 1))
      : round2(signedTotal - signedVat);

  const supplierIban = decodeXmlEntities(
    text.match(/<(?:[a-z0-9_-]+:)?PayeeFinancialAccount\b[^>]*>[\s\S]*?<(?:[a-z0-9_-]+:)?ID[^>]*>([\s\S]*?)<\/(?:[a-z0-9_-]+:)?ID>/i)?.[1] ||
      ''
  ).replace(/\s+/g, '').toUpperCase();

  const itemNames = Array.from(
    text.matchAll(/<(?:[a-z0-9_-]+:)?Item\b[^>]*>[\s\S]*?<(?:[a-z0-9_-]+:)?Name[^>]*>([\s\S]*?)<\/(?:[a-z0-9_-]+:)?Name>/gi)
  )
    .map((m) => decodeXmlEntities(m[1]))
    .filter(Boolean)
    .slice(0, 6);

  const partnerInfo = direction === 'out' ? cusInfo : supInfo;
  const category = inferExternalCategoryFromText(`${partnerInfo.name} ${itemNames.join(' ')}`);

  return {
    direction,
    isCreditNote,
    invoiceNumber,
    issueDate,
    dueDate,
    currency,
    netAmount: signedNet,
    vatAmount: signedVat,
    total: signedTotal,
    partnerName: partnerInfo.name || (direction === 'out' ? 'Client SPV ANAF' : 'Furnizor SPV ANAF'),
    partnerCui: partnerInfo.cui || '',
    supCifs: supInfo.normCifs,
    cusCifs: cusInfo.normCifs,
    supplierIban,
    itemsSummary: itemNames.join('; '),
    category,
    rawXml: text,
  };
}

export function importSpvXmlIntoWorkspace(
  ws,
  {
    xmlText,
    direction,
    tenantCif = '',
    downloadId = '',
    spvIndex = '',
    fileName = 'spv.xml',
    createdBy = 'SPV ANAF Sync',
  }
) {
  ensureExtendedFinanceWorkspace(ws);
  const parsed = parseSpvUblXmlDetailed(xmlText, { direction, tenantCif, fileName });
  if (!parsed) {
    return { imported: false, duplicate: false, updatedEmitted: false, error: 'XML invalid (lipsește Invoice / CreditNote UBL).' };
  }

  const cleanTenantCif = normalizeSpvCif(tenantCif);
  if (cleanTenantCif && (parsed.supCifs.length > 0 || parsed.cusCifs.length > 0)) {
    const cifMatchesExpected =
      parsed.direction === 'in'
        ? parsed.cusCifs.includes(cleanTenantCif) || parsed.cusCifs.length === 0
        : parsed.supCifs.includes(cleanTenantCif) || parsed.supCifs.length === 0;
    if (!cifMatchesExpected && optsHasStrictTenantMismatch(parsed, cleanTenantCif)) {
      return {
        imported: false,
        duplicate: true,
        updatedEmitted: false,
        reason: `CIF diferit de ${cleanTenantCif}`,
      };
    }
  }

  const normNum = (s) =>
    String(s || '')
      .replace(/[^A-Za-z0-9]/g, '')
      .toUpperCase()
      .replace(/^0+/, '');
  const cleanNum = normNum(parsed.invoiceNumber);
  const cleanPartnerCui = normalizeSpvCif(parsed.partnerCui);

  // Dacă este factură emisă de noi (`out`), actualizăm statusul SPV pe factura emisă fără dublare în Facturi Externe
  if (parsed.direction === 'out' && cleanNum) {
    const emittedIdx = (ws.invoices || []).findIndex((inv) => {
      if (!inv) return false;
      const eNum = normNum(inv.invoiceNo);
      if (!eNum || eNum !== cleanNum) return false;
      const eCui = normalizeSpvCif(inv.clientVat || '');
      return !cleanPartnerCui || !eCui || eCui === cleanPartnerCui;
    });
    if (emittedIdx >= 0) {
      const target = ws.invoices[emittedIdx];
      ws.invoices[emittedIdx] = {
        ...target,
        spvStatus: 'validat',
        spvIndex: target.spvIndex || String(spvIndex || downloadId || ''),
        spvSentAt: target.spvSentAt || new Date().toISOString(),
      };
      return { imported: false, duplicate: false, updatedEmitted: true, invoiceNumber: target.invoiceNo };
    }
  }

  // Deduplicare pe `spvDownloadId` sau `(număr factură + CUI furnizor)`
  const dup = (ws.externalInvoices || []).find((ext) => {
    if (!ext) return false;
    if (downloadId && ext.spvDownloadId && String(ext.spvDownloadId) === String(downloadId)) return true;
    const exNum = normNum(ext.invoiceNumber);
    if (!exNum || !cleanNum || exNum !== cleanNum) return false;
    const exCui = normalizeSpvCif(ext.supplierCUI || '');
    if (cleanPartnerCui && exCui) return cleanPartnerCui === exCui;
    return normalizeFinText(ext.supplierName) === normalizeFinText(parsed.partnerName);
  });

  if (dup) {
    if (downloadId && !dup.spvDownloadId) dup.spvDownloadId = String(downloadId);
    if (spvIndex && !dup.spvIndex) dup.spvIndex = String(spvIndex);
    return { imported: false, duplicate: true, updatedEmitted: false, record: dup };
  }

  const rec = {
    id: `ext-spv-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    direction: parsed.direction,
    source: 'spv_anaf',
    supplierName: parsed.partnerName,
    supplierCUI: parsed.partnerCui,
    supplierIban: parsed.supplierIban,
    invoiceNumber: parsed.invoiceNumber,
    issueDate: parsed.issueDate,
    dueDate: parsed.dueDate,
    currency: parsed.currency,
    netAmount: parsed.netAmount,
    vatAmount: parsed.vatAmount,
    total: parsed.total,
    category: parsed.category,
    trailerId: '',
    fileName: fileName || (downloadId ? `SPV_${downloadId}.zip` : `${parsed.invoiceNumber}.xml`),
    fileType: 'xml',
    notes: parsed.itemsSummary ? `SPV UBL: ${parsed.itemsSummary}` : 'Importat din RO e-Factura SPV ANAF',
    rawXml: xmlText,
    isPaid: false,
    paidAt: '',
    isRead: false,
    spvIndex: String(spvIndex || downloadId || ''),
    spvDownloadId: String(downloadId || ''),
    createdAt: new Date().toISOString(),
    createdBy,
  };

  ws.externalInvoices.unshift(rec);

  const msgId = `spv-${downloadId || `${cleanNum}-${cleanPartnerCui || Date.now()}`}`;
  if (!(ws.spvMessages || []).some((m) => m && m.id === msgId)) {
    ws.spvMessages.unshift({
      id: msgId,
      direction: parsed.direction === 'out' ? 'trimis' : 'primit',
      invoiceNo: rec.invoiceNumber,
      partnerName: rec.supplierName,
      partnerCui: rec.supplierCUI,
      spvIndex: rec.spvIndex,
      date: rec.issueDate,
      amount: rec.total,
      currency: rec.currency,
      status: 'Importată din SPV ANAF',
    });
    if (ws.spvMessages.length > 500) ws.spvMessages = ws.spvMessages.slice(0, 500);
  }

  return { imported: true, duplicate: false, updatedEmitted: false, record: rec };
}

function optsHasStrictTenantMismatch(parsed, cleanTenantCif) {
  if (!cleanTenantCif) return false;
  if (parsed.supCifs.includes(cleanTenantCif) || parsed.cusCifs.includes(cleanTenantCif)) return false;
  return parsed.supCifs.length > 0 && parsed.cusCifs.length > 0;
}
