import { exportRowsToExcel, type ExcelColumn } from './exportExcel';
import type { CargoOrder } from '../data/mockData';

export type ImportEntityType = 'fleet' | 'drivers' | 'clients' | 'orders';

export type DuplicatePolicy = 'update' | 'skip';

export interface ParsedSpreadsheet {
  fileName: string;
  format: 'xlsx' | 'csv';
  sheetName: string;
  headers: string[];
  rows: string[][];
}

export interface ImportFieldDef {
  key: string;
  label: string;
  required?: boolean;
  isDate?: boolean;
  aliases: string[];
  sampleValue: string;
}

export interface ImportEntitySchema {
  type: ImportEntityType;
  title: string;
  subtitle: string;
  templateFileName: string;
  sheetName: string;
  fields: ImportFieldDef[];
}

export interface MappedPreviewRow {
  rowNumber: number;
  mapped: Record<string, string>;
  status: 'new' | 'update' | 'skip_duplicate' | 'invalid';
  reason?: string;
}

const utf8Decoder = new TextDecoder('utf-8');

export function normalizeHeaderKey(raw: string): string {
  return String(raw || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-zA-Z0-9]+/g, ' ')
    .trim()
    .toLowerCase();
}

function normalizePlate(raw: string): string {
  return String(raw || '')
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '');
}

function formatNumberPlateWithSpaces(raw: string): string {
  const cleaned = String(raw || '')
    .toUpperCase()
    .replace(/\s+/g, ' ')
    .trim();
  const compact = cleaned.replace(/[^A-Z0-9]/g, '');
  const m = /^([A-Z]{1,2})(\d{2,3})([A-Z]{2,3})$/.exec(compact);
  if (m) return `${m[1]} ${m[2]} ${m[3]}`;
  return cleaned;
}

function excelSerialToRoDate(serial: number): string {
  if (!Number.isFinite(serial) || serial < 25000 || serial > 80000) return '';
  const utcMs = Date.UTC(1899, 11, 30) + Math.round(serial) * 86400000;
  const d = new Date(utcMs);
  const dd = String(d.getUTCDate()).padStart(2, '0');
  const mm = String(d.getUTCMonth() + 1).padStart(2, '0');
  const yyyy = d.getUTCFullYear();
  return `${dd}.${mm}.${yyyy}`;
}

export function normalizeImportedDateText(raw: string): string {
  const trimmed = String(raw || '').trim();
  if (!trimmed) return '';
  if (/^\d{5}(\.\d+)?$/.test(trimmed)) {
    const converted = excelSerialToRoDate(Number(trimmed));
    if (converted) return converted;
  }
  const iso = /^(\d{4})-(\d{2})-(\d{2})$/.exec(trimmed);
  if (iso) {
    return `${iso[3]}.${iso[2]}.${iso[1]}`;
  }
  const slash = /^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/.exec(trimmed);
  if (slash) {
    return `${slash[1].padStart(2, '0')}.${slash[2].padStart(2, '0')}.${slash[3]}`;
  }
  return trimmed;
}

function parseLocaleNumber(raw: string, fallback: number): number {
  const normalized = String(raw || '')
    .replace(/[^\d.,-]/g, '')
    .replace(',', '.');
  const n = Number(normalized);
  return Number.isFinite(n) ? n : fallback;
}

function colLettersToZeroIndex(letters: string): number {
  let idx = 0;
  for (let i = 0; i < letters.length; i++) {
    idx = idx * 26 + (letters.charCodeAt(i) - 64);
  }
  return Math.max(0, idx - 1);
}

async function inflateRawBytes(bytes: Uint8Array): Promise<Uint8Array> {
  if (typeof DecompressionStream !== 'function') {
    throw new Error(
      'Browserul nu suportă dezarhivare XLSX nativă. Salvează fișierul ca CSV UTF-8 (.csv) și încearcă din nou.'
    );
  }
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  const stream = new Blob([copy.buffer]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
  const ab = await new Response(stream).arrayBuffer();
  return new Uint8Array(ab);
}

async function readZipEntries(buffer: ArrayBuffer): Promise<Map<string, Uint8Array>> {
  const bytes = new Uint8Array(buffer);
  const view = new DataView(buffer);
  const minEocdOffset = Math.max(0, bytes.length - 65558);
  let eocdOffset = -1;
  for (let i = bytes.length - 22; i >= minEocdOffset; i--) {
    if (view.getUint32(i, true) === 0x06054b50) {
      eocdOffset = i;
      break;
    }
  }
  if (eocdOffset < 0) {
    throw new Error('Fișierul .xlsx nu are o structură ZIP validă.');
  }

  const cdOffset = view.getUint32(eocdOffset + 16, true);
  const totalEntries = view.getUint16(eocdOffset + 10, true);
  const out = new Map<string, Uint8Array>();

  let ptr = cdOffset;
  for (let n = 0; n < totalEntries && ptr + 46 <= bytes.length; n++) {
    if (view.getUint32(ptr, true) !== 0x02014b50) break;
    const method = view.getUint16(ptr + 10, true);
    const compressedSize = view.getUint32(ptr + 20, true);
    const nameLen = view.getUint16(ptr + 28, true);
    const extraLen = view.getUint16(ptr + 30, true);
    const commentLen = view.getUint16(ptr + 32, true);
    const localHeaderOffset = view.getUint32(ptr + 42, true);
    const name = utf8Decoder.decode(bytes.subarray(ptr + 46, ptr + 46 + nameLen));
    ptr += 46 + nameLen + extraLen + commentLen;

    if (
      !name ||
      name.endsWith('/') ||
      localHeaderOffset + 30 > bytes.length ||
      view.getUint32(localHeaderOffset, true) !== 0x04034b50
    ) {
      continue;
    }
    const lfNameLen = view.getUint16(localHeaderOffset + 26, true);
    const lfExtraLen = view.getUint16(localHeaderOffset + 28, true);
    const dataStart = localHeaderOffset + 30 + lfNameLen + lfExtraLen;
    const dataEnd = Math.min(bytes.length, dataStart + compressedSize);
    const rawSlice = bytes.subarray(dataStart, dataEnd);

    if (method === 0) {
      out.set(name, rawSlice);
    } else if (method === 8) {
      out.set(name, await inflateRawBytes(rawSlice));
    }
  }
  return out;
}

function parseXmlDoc(bytes: Uint8Array): Document {
  const xmlText = utf8Decoder.decode(bytes);
  return new DOMParser().parseFromString(xmlText, 'text/xml');
}

function resolveFirstSheetMeta(entries: Map<string, Uint8Array>): {
  sheetPath: string;
  sheetName: string;
} {
  let sheetName = 'Sheet1';
  let sheetPath = 'xl/worksheets/sheet1.xml';

  const workbookBytes = entries.get('xl/workbook.xml');
  const relsBytes = entries.get('xl/_rels/workbook.xml.rels');

  if (workbookBytes) {
    const wbDoc = parseXmlDoc(workbookBytes);
    const firstSheet = wbDoc.getElementsByTagNameNS('*', 'sheet')[0] || wbDoc.getElementsByTagName('sheet')[0];
    if (firstSheet) {
      const nAttr = firstSheet.getAttribute('name');
      if (nAttr) sheetName = nAttr;
      const rId =
        firstSheet.getAttribute('r:id') ||
        firstSheet.getAttributeNS('http://schemas.openxmlformats.org/officeDocument/2006/relationships', 'id') ||
        '';
      if (rId && relsBytes) {
        const relsDoc = parseXmlDoc(relsBytes);
        const rels = Array.from(relsDoc.getElementsByTagName('Relationship'));
        const matched = rels.find((r) => r.getAttribute('Id') === rId);
        const target = matched?.getAttribute('Target') || '';
        if (target) {
          const cleanTarget = target.replace(/^\/+/, '');
          sheetPath = cleanTarget.startsWith('xl/') ? cleanTarget : `xl/${cleanTarget}`;
        }
      }
    }
  }

  if (!entries.has(sheetPath)) {
    const fallbackKey = Array.from(entries.keys()).find((k) => /^xl\/worksheets\/sheet\d+\.xml$/i.test(k));
    if (fallbackKey) sheetPath = fallbackKey;
  }
  return { sheetPath, sheetName };
}

function parseSharedStrings(bytes?: Uint8Array): string[] {
  if (!bytes) return [];
  const doc = parseXmlDoc(bytes);
  const siList = Array.from(doc.getElementsByTagName('si'));
  return siList.map((si) => {
    const ts = Array.from(si.getElementsByTagName('t'));
    return ts.map((t) => t.textContent || '').join('');
  });
}

function parseDateStyleIndices(stylesBytes?: Uint8Array): Set<number> {
  const dateStyleIndices = new Set<number>();
  if (!stylesBytes) return dateStyleIndices;
  const doc = parseXmlDoc(stylesBytes);
  const customDateFmtIds = new Set<number>();
  for (const nf of Array.from(doc.getElementsByTagName('numFmt'))) {
    const id = Number(nf.getAttribute('numFmtId'));
    const code = (nf.getAttribute('formatCode') || '').toLowerCase();
    if (Number.isFinite(id) && /[dy]/.test(code) && !/h:m/.test(code)) {
      customDateFmtIds.add(id);
    }
  }
  const builtInDateFmtIds = new Set([14, 15, 16, 17, 22]);
  const cellXfs = doc.getElementsByTagName('cellXfs')[0];
  if (!cellXfs) return dateStyleIndices;
  Array.from(cellXfs.getElementsByTagName('xf')).forEach((xf, idx) => {
    const fmtId = Number(xf.getAttribute('numFmtId'));
    if (builtInDateFmtIds.has(fmtId) || customDateFmtIds.has(fmtId)) {
      dateStyleIndices.add(idx);
    }
  });
  return dateStyleIndices;
}

async function parseXlsxBuffer(buffer: ArrayBuffer, fileName: string): Promise<ParsedSpreadsheet> {
  const entries = await readZipEntries(buffer);
  const { sheetPath, sheetName } = resolveFirstSheetMeta(entries);
  const sheetBytes = entries.get(sheetPath);
  if (!sheetBytes) {
    throw new Error('Nu s-a găsit foaia de calcul principală în fișierul .xlsx.');
  }

  const sharedStrings = parseSharedStrings(entries.get('xl/sharedStrings.xml'));
  const dateStyleIndices = parseDateStyleIndices(entries.get('xl/styles.xml'));
  const doc = parseXmlDoc(sheetBytes);
  const rowNodes = Array.from(doc.getElementsByTagName('row'));

  const matrix: string[][] = [];
  for (const rNode of rowNodes) {
    const rowArr: string[] = [];
    const cells = Array.from(rNode.getElementsByTagName('c'));
    for (const cell of cells) {
      const ref = cell.getAttribute('r') || '';
      const colMatch = /^([A-Z]+)/i.exec(ref);
      const colIdx = colMatch ? colLettersToZeroIndex(colMatch[1].toUpperCase()) : rowArr.length;
      const cellType = cell.getAttribute('t') || '';
      const styleIdx = Number(cell.getAttribute('s') || '-1');
      let value = '';

      if (cellType === 'inlineStr') {
        const isNode = cell.getElementsByTagName('is')[0];
        if (isNode) {
          value = Array.from(isNode.getElementsByTagName('t'))
            .map((t) => t.textContent || '')
            .join('');
        }
      } else {
        const vNode = cell.getElementsByTagName('v')[0];
        const rawV = vNode?.textContent ?? '';
        if (cellType === 's') {
          const sIdx = Number(rawV);
          value = Number.isInteger(sIdx) && sharedStrings[sIdx] !== undefined ? sharedStrings[sIdx] : '';
        } else if (cellType === 'b') {
          value = rawV === '1' ? 'Da' : 'Nu';
        } else if (dateStyleIndices.has(styleIdx) && /^\d+(\.\d+)?$/.test(rawV)) {
          value = excelSerialToRoDate(Number(rawV)) || rawV;
        } else {
          value = rawV;
        }
      }

      while (rowArr.length <= colIdx) rowArr.push('');
      rowArr[colIdx] = value.trim();
    }
    if (rowArr.some((cell) => cell !== '')) {
      matrix.push(rowArr);
    }
  }

  return normalizeMatrixToSpreadsheet(matrix, fileName, 'xlsx', sheetName);
}

function detectCsvDelimiter(sampleText: string): string {
  const candidates = [';', ',', '\t'] as const;
  const lines = sampleText.split(/\r?\n/).filter((l) => l.trim()).slice(0, 5);
  let bestDelim = ';';
  let bestScore = -1;

  for (const delim of candidates) {
    let counts = 0;
    let inQuotes = false;
    for (const line of lines) {
      for (let i = 0; i < line.length; i++) {
        const ch = line[i];
        if (ch === '"') inQuotes = !inQuotes;
        else if (!inQuotes && ch === delim) counts++;
      }
    }
    if (counts > bestScore) {
      bestScore = counts;
      bestDelim = delim;
    }
  }
  return bestScore > 0 ? bestDelim : ',';
}

function parseDelimitedText(rawText: string, fileName: string): ParsedSpreadsheet {
  const cleaned = rawText.replace(/^\uFEFF/, '');
  const delim = detectCsvDelimiter(cleaned);
  const matrix: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let inQuotes = false;

  for (let i = 0; i < cleaned.length; i++) {
    const ch = cleaned[i];
    if (inQuotes) {
      if (ch === '"') {
        if (cleaned[i + 1] === '"') {
          cell += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        cell += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === delim) {
      row.push(cell.trim());
      cell = '';
    } else if (ch === '\r') {
      if (cleaned[i + 1] === '\n') i++;
      row.push(cell.trim());
      if (row.some((c) => c !== '')) matrix.push(row);
      row = [];
      cell = '';
    } else if (ch === '\n') {
      row.push(cell.trim());
      if (row.some((c) => c !== '')) matrix.push(row);
      row = [];
      cell = '';
    } else {
      cell += ch;
    }
  }
  row.push(cell.trim());
  if (row.some((c) => c !== '')) matrix.push(row);

  return normalizeMatrixToSpreadsheet(matrix, fileName, 'csv', 'CSV');
}

function normalizeMatrixToSpreadsheet(
  matrix: string[][],
  fileName: string,
  format: 'xlsx' | 'csv',
  sheetName: string
): ParsedSpreadsheet {
  if (matrix.length < 2) {
    throw new Error('Fișierul trebuie să conțină un rând de antet și cel puțin un rând de date.');
  }
  const rawHeaders = matrix[0];
  const width = Math.max(...matrix.map((r) => r.length));
  const headers = Array.from({ length: width }, (_, idx) => {
    const h = (rawHeaders[idx] || '').trim();
    return h || `Coloana ${idx + 1}`;
  });
  const rows = matrix.slice(1).map((r) =>
    Array.from({ length: width }, (_, idx) => (r[idx] || '').trim())
  );
  return { fileName, format, sheetName, headers, rows };
}

export async function parseSpreadsheetFile(file: File): Promise<ParsedSpreadsheet> {
  const buffer = await file.arrayBuffer();
  const bytes = new Uint8Array(buffer);
  const lowerName = file.name.toLowerCase();

  // Detecție format vechi binar .xls (OLE2 Compound File)
  if (
    bytes.length >= 4 &&
    bytes[0] === 0xd0 &&
    bytes[1] === 0xcf &&
    bytes[2] === 0x11 &&
    bytes[3] === 0xe0
  ) {
    throw new Error(
      'Fișierul este format vechi Excel (.xls). Salvează-l din Excel ca „.xlsx” sau „CSV UTF-8 (.csv)”.'
    );
  }

  const looksZip =
    bytes.length >= 4 &&
    bytes[0] === 0x50 &&
    bytes[1] === 0x4b &&
    bytes[2] === 0x03 &&
    bytes[3] === 0x04;

  if (looksZip || lowerName.endsWith('.xlsx')) {
    return parseXlsxBuffer(buffer, file.name);
  }

  if (bytes.length >= 2 && bytes[0] === 0xff && bytes[1] === 0xfe) {
    return parseDelimitedText(new TextDecoder('utf-16le').decode(bytes), file.name);
  }
  if (bytes.length >= 2 && bytes[0] === 0xfe && bytes[1] === 0xff) {
    return parseDelimitedText(new TextDecoder('utf-16be').decode(bytes), file.name);
  }

  return parseDelimitedText(utf8Decoder.decode(bytes), file.name);
}

export const IMPORT_SCHEMAS: Record<ImportEntityType, ImportEntitySchema> = {
  fleet: {
    type: 'fleet',
    title: 'Import Flotă (Camioane, Remorci & Polițe)',
    subtitle: 'Importă numere de înmatriculare, serii VIN, firme și date de expirare ITP / RCA / CASCO / CMR.',
    templateFileName: 'Sablon_Import_Flota_BlueTrans',
    sheetName: 'Flota',
    fields: [
      {
        key: 'plate',
        label: 'Număr Înmatriculare',
        required: true,
        aliases: ['numar inmatriculare', 'nr inmatriculare', 'nr auto', 'numar', 'plate', 'vehicul', 'nr'],
        sampleValue: 'BH 88 STS',
      },
      {
        key: 'kind',
        label: 'Tip Vehicul (Tractor / Semiremorcă)',
        aliases: ['tip vehicul', 'tip', 'categorie', 'kind', 'fel vehicul'],
        sampleValue: 'tractor',
      },
      {
        key: 'brand',
        label: 'Marcă',
        aliases: ['marca', 'brand', 'producator'],
        sampleValue: 'SCANIA',
      },
      {
        key: 'model',
        label: 'Model',
        aliases: ['model', 'descriere model', 'varianta'],
        sampleValue: 'SCANIA R500 NEXTGEN',
      },
      {
        key: 'year',
        label: 'An Fabricație',
        aliases: ['an', 'an fabricatie', 'year', 'anul'],
        sampleValue: '2024',
      },
      {
        key: 'vin',
        label: 'Serie Șasiu (VIN)',
        aliases: ['vin', 'serie sasiu', 'sasiu', 'nr identificare'],
        sampleValue: 'YS2R4X20005712345',
      },
      {
        key: 'companyName',
        label: 'Companie (BLUE TRANS / SCANDEXPRES)',
        aliases: ['companie', 'firma', 'societate', 'company'],
        sampleValue: 'BLUE TRANS SPEDITION',
      },
      {
        key: 'linkedTrailerId',
        label: 'Remorcă Cuplată',
        aliases: ['remorca cuplata', 'remorca', 'ansamblu', 'linked trailer'],
        sampleValue: 'BH 67 STS',
      },
      {
        key: 'itpExpiryDate',
        label: 'Expirare ITP',
        isDate: true,
        aliases: ['expirare itp', 'itp', 'valabilitate itp', 'data itp'],
        sampleValue: '15.09.2027',
      },
      {
        key: 'rcaInsurer',
        label: 'Asigurător RCA',
        aliases: ['asigurator rca', 'companie rca', 'rca insurer'],
        sampleValue: 'OMNIASIG',
      },
      {
        key: 'rcaExpiryDate',
        label: 'Expirare RCA',
        isDate: true,
        aliases: ['expirare rca', 'rca', 'valabilitate rca', 'data rca'],
        sampleValue: '30.11.2027',
      },
      {
        key: 'rcaPolicyNo',
        label: 'Nr. Poliță RCA',
        aliases: ['nr polita rca', 'polita rca'],
        sampleValue: 'RO/14/G14/009812',
      },
      {
        key: 'cascoInsurer',
        label: 'Asigurător CASCO',
        aliases: ['casco', 'asigurator casco'],
        sampleValue: 'GROUPAMA',
      },
      {
        key: 'cascoValidity',
        label: 'Expirare CASCO',
        isDate: true,
        aliases: ['expirare casco', 'valabilitate casco', 'data casco'],
        sampleValue: '30.11.2027',
      },
      {
        key: 'cmrPolicy',
        label: 'Poliță / Expirare CMR',
        isDate: true,
        aliases: ['cmr', 'polita cmr', 'expirare cmr'],
        sampleValue: 'LUTZ · W17 3531 12 (31.12.2027)',
      },
      {
        key: 'leasingContract',
        label: 'Credit / Leasing',
        aliases: ['leasing', 'credit', 'finantare'],
        sampleValue: 'BT LEASING · (până la 15.10.2028)',
      },
    ],
  },
  drivers: {
    type: 'drivers',
    title: 'Import Șoferi & Documente CE 561',
    subtitle: 'Importă lista de șoferi, telefoane, ansambluri și datele de expirare Permis, CPI/CPC, Tahograf, Medical.',
    templateFileName: 'Sablon_Import_Soferi_BlueTrans',
    sheetName: 'Soferi',
    fields: [
      {
        key: 'name',
        label: 'Nume Șofer',
        required: true,
        aliases: ['nume sofer', 'sofer', 'nume', 'driver', 'angajat'],
        sampleValue: 'Ionescu Mihai',
      },
      {
        key: 'phone',
        label: 'Telefon',
        aliases: ['telefon', 'tel', 'mobil', 'phone', 'gsm'],
        sampleValue: '+40 744 123 456',
      },
      {
        key: 'assignedAssembly',
        label: 'Ansamblu Alocat',
        aliases: ['ansamblu alocat', 'ansamblu', 'camion', 'vehicul', 'nr auto', 'remorca'],
        sampleValue: 'BH 46 STS + BH 67 STS',
      },
      {
        key: 'availabilityStatus',
        label: 'Status Disponibilitate',
        aliases: ['status disponibilitate', 'status', 'stare'],
        sampleValue: 'În cursă activă',
      },
      {
        key: 'licenseCategories',
        label: 'Categorii Permis',
        aliases: ['categorii permis', 'categorii', 'permis cat'],
        sampleValue: 'Cat. B, C, C+E (TIR)',
      },
      {
        key: 'licenseExpiry',
        label: 'Expirare Permis',
        isDate: true,
        aliases: ['expirare permis', 'permis', 'valabilitate permis'],
        sampleValue: '15.08.2030',
      },
      {
        key: 'cpiCpcCertExpiry',
        label: 'Atestat CPI / CPC',
        isDate: true,
        aliases: ['atestat cpi cpc', 'cpi', 'cpc', 'atestat'],
        sampleValue: '20.11.2029',
      },
      {
        key: 'tachoCardExpiry',
        label: 'Card Tahograf',
        isDate: true,
        aliases: ['card tahograf', 'tahograf', 'expirare card'],
        sampleValue: '12.09.2029',
      },
      {
        key: 'medicalPsychExpiry',
        label: 'Aviz Medical / Psiho',
        isDate: true,
        aliases: ['aviz medical psiho', 'medical', 'psiho', 'medicina muncii'],
        sampleValue: '01.06.2027',
      },
      {
        key: 'remainingDailyHours',
        label: 'Ore Rămase Azi',
        aliases: ['ore ramase azi', 'ore azi', 'ore condus'],
        sampleValue: '7.5',
      },
      {
        key: 'remainingWeeklyHours',
        label: 'Ore Rămase Săptămână',
        aliases: ['ore ramase saptamana', 'ore saptamana'],
        sampleValue: '42',
      },
    ],
  },
  clients: {
    type: 'clients',
    title: 'Import Clienți & Contracte Comerciale',
    subtitle: 'Importă companiile partenere cu CUI/VAT, rutele uzuale, temperaturile și tarifele negociate.',
    templateFileName: 'Sablon_Import_Clienti_BlueTrans',
    sheetName: 'Clienti',
    fields: [
      {
        key: 'name',
        label: 'Companie Client',
        required: true,
        aliases: ['companie client', 'client', 'firma', 'nume firma', 'companie', 'societate'],
        sampleValue: 'Lidl Stiftung DE',
      },
      {
        key: 'vatCode',
        label: 'CUI / VAT',
        aliases: ['cui vat', 'cui', 'cif', 'vat', 'cod fiscal'],
        sampleValue: 'DE813582901',
      },
      {
        key: 'countryCode',
        label: 'Țară (Cod ISO)',
        aliases: ['tara', 'cod tara', 'country'],
        sampleValue: 'DE',
      },
      {
        key: 'defaultFromCity',
        label: 'Oraș Încărcare Implicit',
        aliases: ['oras incarcare implicit', 'oras incarcare', 'origine', 'from'],
        sampleValue: 'Oradea',
      },
      {
        key: 'defaultToCity',
        label: 'Oraș Descărcare Implicit',
        aliases: ['oras descarcare implicit', 'oras descarcare', 'destinatie', 'to'],
        sampleValue: 'München',
      },
      {
        key: 'cargoCategory',
        label: 'Categorie Marfă',
        aliases: ['categorie marfa', 'marfa', 'tip marfa'],
        sampleValue: 'Produse Frigo (+4°C)',
      },
      {
        key: 'defaultTemp',
        label: 'Temperatură (°C)',
        aliases: ['temperatura c', 'temperatura', 'temp'],
        sampleValue: '4',
      },
      {
        key: 'defaultLdm',
        label: 'LDM Standard',
        aliases: ['ldm standard', 'ldm'],
        sampleValue: '4.2',
      },
      {
        key: 'defaultWeightTons',
        label: 'Tonaj Standard (t)',
        aliases: ['tonaj standard t', 'tonaj', 'greutate'],
        sampleValue: '6.5',
      },
      {
        key: 'rateEurPerKm',
        label: 'Tarif EUR/km',
        aliases: ['tarif eur km', 'eur km', 'tarif km'],
        sampleValue: '1.48',
      },
      {
        key: 'rateEurPerLdm',
        label: 'Tarif EUR/LDM',
        aliases: ['tarif eur ldm', 'eur ldm', 'tarif ldm'],
        sampleValue: '195',
      },
      {
        key: 'paymentTermDays',
        label: 'Scadență (zile)',
        aliases: ['scadenta zile', 'scadenta', 'termen plata'],
        sampleValue: '30',
      },
      {
        key: 'contactPerson',
        label: 'Persoană Contact',
        aliases: ['persoana contact', 'contact', 'responsabil'],
        sampleValue: 'Stefan Weber',
      },
      {
        key: 'email',
        label: 'Email',
        aliases: ['email', 'e mail', 'mail'],
        sampleValue: 'dispatch@lidl-logistics.de',
      },
      {
        key: 'phone',
        label: 'Telefon',
        aliases: ['telefon', 'tel', 'phone'],
        sampleValue: '+49 7132 300',
      },
    ],
  },
  orders: {
    type: 'orders',
    title: 'Import Comenzi de Transport (Neplanificate)',
    subtitle: 'Importă comenzi reale de la clienți direct în coada de alocare / Planning 7 Zile.',
    templateFileName: 'Sablon_Import_Comenzi_BlueTrans',
    sheetName: 'Comenzi',
    fields: [
      {
        key: 'client',
        label: 'Client',
        required: true,
        aliases: ['client', 'companie', 'expeditor'],
        sampleValue: 'Agrana Fruit Central',
      },
      {
        key: 'fromCity',
        label: 'Oraș Încărcare',
        required: true,
        aliases: ['oras incarcare', 'incarcare', 'origine', 'from'],
        sampleValue: 'Viena',
      },
      {
        key: 'fromCountry',
        label: 'Țară Încărcare',
        aliases: ['tara incarcare', 'from country'],
        sampleValue: 'AT',
      },
      {
        key: 'toCity',
        label: 'Oraș Descărcare',
        required: true,
        aliases: ['oras descarcare', 'descarcare', 'destinatie', 'to'],
        sampleValue: 'Rotterdam',
      },
      {
        key: 'toCountry',
        label: 'Țară Descărcare',
        aliases: ['tara descarcare', 'to country'],
        sampleValue: 'NL',
      },
      {
        key: 'ldm',
        label: 'LDM',
        aliases: ['ldm', 'metri podea'],
        sampleValue: '3.2',
      },
      {
        key: 'weightTons',
        label: 'Tonaj (t)',
        aliases: ['tonaj', 'greutate', 'tone', 'weight'],
        sampleValue: '5.4',
      },
      {
        key: 'pallets',
        label: 'Nr. Paleți',
        aliases: ['paleti', 'nr paleti', 'eur paleti'],
        sampleValue: '8',
      },
      {
        key: 'palletType',
        label: 'Tip Palet',
        aliases: ['tip palet', 'tip paleti', 'pallet type', 'pallet', 'ambalaj'],
        sampleValue: 'Europallet',
      },
      {
        key: 'colli',
        label: 'Nr. Colete',
        aliases: ['nr colete', 'colete', 'colli', 'baxuri', 'cartons'],
        sampleValue: '24',
      },
      {
        key: 'pickupAddress',
        label: 'Adresă Încărcare',
        aliases: ['adresa incarcare', 'adresa exacta incarcare', 'pickup address', 'strada incarcare', 'punct incarcare'],
        sampleValue: 'IZ NÖ-Süd, Straße 3, 2355 Wiener Neudorf',
      },
      {
        key: 'deliveryAddress',
        label: 'Adresă Descărcare',
        aliases: ['adresa descarcare', 'adresa exacta descarcare', 'delivery address', 'strada descarcare', 'punct descarcare'],
        sampleValue: 'Waalhaven Noordzijde 48, 3087 BL Rotterdam',
      },
      {
        key: 'clientRef',
        label: 'Referință Client',
        aliases: ['referinta client', 'ref client', 'ref comanda client', 'client ref', 'po', 'referinta', 'comanda nr'],
        sampleValue: 'PO-88412',
      },
      {
        key: 'tempReq',
        label: 'Temperatură (°C)',
        aliases: ['temperatura', 'temp'],
        sampleValue: '4',
      },
      {
        key: 'revenueEur',
        label: 'Tarif / Preț (EUR)',
        aliases: ['tarif', 'pret', 'venit', 'revenue', 'eur'],
        sampleValue: '620',
      },
      {
        key: 'cargoType',
        label: 'Descriere Marfă',
        aliases: ['descriere marfa', 'marfa', 'produs'],
        sampleValue: 'Preparate Fructe (+4°C)',
      },
      {
        key: 'loadingWindow',
        label: 'Fereastră Încărcare',
        aliases: ['fereastra incarcare', 'data incarcare', 'incarcare la'],
        sampleValue: 'Mâine 08:00 - 12:00',
      },
      {
        key: 'latestDelivery',
        label: 'Termen Livrare',
        aliases: ['termen livrare', 'data livrare', 'livrare'],
        sampleValue: 'Joi 14:00',
      },
    ],
  },
};

/** Potrivește automat anteturile din Excel/CSV la câmpurile țintă fără coliziuni. */
export function autoMapColumns(
  headers: string[],
  schema: ImportEntitySchema
): Record<string, number | null> {
  const normHeaders = headers.map((h) => normalizeHeaderKey(h));
  const usedCols = new Set<number>();
  const mapping: Record<string, number | null> = {};

  for (const field of schema.fields) {
    mapping[field.key] = null;
  }

  // Pass 1: exact alias match
  for (const field of schema.fields) {
    const idx = normHeaders.findIndex(
      (nh, colIdx) => !usedCols.has(colIdx) && nh && field.aliases.includes(nh)
    );
    if (idx >= 0) {
      mapping[field.key] = idx;
      usedCols.add(idx);
    }
  }

  // Pass 2: partial alias match (longest alias wins)
  for (const field of schema.fields) {
    if (mapping[field.key] !== null) continue;
    let bestCol = -1;
    let bestLen = 0;
    normHeaders.forEach((nh, colIdx) => {
      if (usedCols.has(colIdx) || !nh) return;
      for (const alias of field.aliases) {
        if (nh.includes(alias) || (nh.length >= 3 && alias.includes(nh))) {
          if (alias.length > bestLen) {
            bestLen = alias.length;
            bestCol = colIdx;
          }
        }
      }
    });
    if (bestCol >= 0) {
      mapping[field.key] = bestCol;
      usedCols.add(bestCol);
    }
  }

  return mapping;
}

export function downloadImportTemplateExcel(entityType: ImportEntityType): void {
  const schema = IMPORT_SCHEMAS[entityType];
  const sampleRow: Record<string, string> = {};
  schema.fields.forEach((f) => {
    sampleRow[f.key] = f.sampleValue;
  });
  const columns: ExcelColumn<Record<string, string>>[] = schema.fields.map((f) => ({
    header: f.label,
    value: (r) => r[f.key] || '',
    minWidth: Math.max(14, f.label.length + 3),
  }));
  exportRowsToExcel({
    fileName: schema.templateFileName,
    sheetName: schema.sheetName,
    rows: [sampleRow],
    columns,
  });
}

function normalizeImportedPalletType(raw: string): CargoOrder['palletType'] | undefined {
  const s = String(raw || '').trim();
  if (!s) return undefined;
  if (/blok/i.test(s)) return 'Blokpallet';
  if (/cc|tag\s*6/i.test(s)) return 'CC TAG 6';
  if (/eenmal|one\s*way|unic/i.test(s)) return 'Eenmalige';
  return 'Europallet';
}

function inferVehicleKind(rawKind: string, rawBrand: string, rawModel: string): 'tractor' | 'semitrailer' | 'express' | 'car' {
  const text = `${rawKind} ${rawBrand} ${rawModel}`.toLowerCase();
  if (/semiremorc|trailer|schmitz|krone|kogel|cargobull|frigo/i.test(text) && !/sprinter|crafter/i.test(text)) {
    return 'semitrailer';
  }
  if (/express|sprinter|crafter|duba|3\.5|furgon/i.test(text)) {
    return 'express';
  }
  if (/autoturism|car|logan|mercedes c|suv/i.test(text)) {
    return 'car';
  }
  return 'tractor';
}

function inferAvailability(raw: string): 'În cursă activă' | 'Pauză 45m / Odihnă' | 'Disponibil Bază Oradea' {
  const s = raw.toLowerCase();
  if (/pauz|odihn|repaus/i.test(s)) return 'Pauză 45m / Odihnă';
  if (/disponibil|baza|liber/i.test(s)) return 'Disponibil Bază Oradea';
  return 'În cursă activă';
}

export interface FleetImportTarget {
  existingItems: any[];
  deletedPlates?: string[];
}

export function prepareImportResult<T extends Record<string, any>>({
  entityType,
  spreadsheet,
  columnMap,
  duplicatePolicy,
  existingRecords,
}: {
  entityType: ImportEntityType;
  spreadsheet: ParsedSpreadsheet;
  columnMap: Record<string, number | null>;
  duplicatePolicy: DuplicatePolicy;
  existingRecords: readonly T[];
}): {
  previewRows: MappedPreviewRow[];
  mergedRecords: T[];
  addedCount: number;
  updatedCount: number;
  skippedCount: number;
  invalidCount: number;
  importedPlatesToRestore?: string[];
} {
  const schema = IMPORT_SCHEMAS[entityType];
  const previewRows: MappedPreviewRow[] = [];

  const getDedupKey = (rec: Record<string, string>): string => {
    if (entityType === 'fleet') return normalizePlate(rec.plate || '');
    if (entityType === 'drivers') {
      const n = normalizeHeaderKey(rec.name || '');
      const ph = String(rec.phone || '').replace(/\D/g, '').slice(-9);
      return n || ph;
    }
    if (entityType === 'clients') {
      const vat = normalizePlate(rec.vatCode || '');
      if (vat.length >= 4) return `vat:${vat}`;
      return `name:${normalizeHeaderKey(rec.name || '')}`;
    }
    return `order:${normalizeHeaderKey(rec.client || '')}|${normalizeHeaderKey(rec.fromCity || '')}|${normalizeHeaderKey(rec.toCity || '')}|${rec.loadingWindow || ''}`;
  };

  const existingIndexByKey = new Map<string, number>();
  existingRecords.forEach((item, idx) => {
    if (entityType === 'fleet') {
      const k = normalizePlate(item.plate || '');
      if (k) existingIndexByKey.set(k, idx);
    } else if (entityType === 'drivers') {
      const k = normalizeHeaderKey(item.name || '');
      if (k) existingIndexByKey.set(k, idx);
    } else if (entityType === 'clients') {
      const vat = normalizePlate(item.vatCode || '');
      if (vat.length >= 4) existingIndexByKey.set(`vat:${vat}`, idx);
      const n = normalizeHeaderKey(item.name || '');
      if (n) existingIndexByKey.set(`name:${n}`, idx);
    } else {
      const k = `order:${normalizeHeaderKey(item.client || '')}|${normalizeHeaderKey(item.fromCity || '')}|${normalizeHeaderKey(item.toCity || '')}|${item.loadingWindow || ''}`;
      existingIndexByKey.set(k, idx);
    }
  });

  const nextRecords: any[] = existingRecords.map((x) => ({ ...x }));
  const addedList: any[] = [];
  const restoredPlates: string[] = [];
  let addedCount = 0;
  let updatedCount = 0;
  let skippedCount = 0;
  let invalidCount = 0;

  spreadsheet.rows.forEach((rawRow, rowIdx) => {
    const mapped: Record<string, string> = {};
    for (const field of schema.fields) {
      const colIdx = columnMap[field.key];
      const rawVal = colIdx !== null && colIdx !== undefined && colIdx >= 0 ? rawRow[colIdx] || '' : '';
      mapped[field.key] = field.isDate ? normalizeImportedDateText(rawVal) : rawVal;
    }

    const missingRequired = schema.fields
      .filter((f) => f.required && !mapped[f.key]?.trim())
      .map((f) => f.label);

    if (missingRequired.length > 0) {
      invalidCount++;
      previewRows.push({
        rowNumber: rowIdx + 2,
        mapped,
        status: 'invalid',
        reason: `Lipsește: ${missingRequired.join(', ')}`,
      });
      return;
    }

    const key = getDedupKey(mapped);
    let existingIdx = existingIndexByKey.get(key);
    if (existingIdx === undefined && entityType === 'clients' && mapped.name) {
      existingIdx = existingIndexByKey.get(`name:${normalizeHeaderKey(mapped.name)}`);
    }

    if (existingIdx !== undefined) {
      if (duplicatePolicy === 'skip') {
        skippedCount++;
        previewRows.push({
          rowNumber: rowIdx + 2,
          mapped,
          status: 'skip_duplicate',
          reason: 'Există deja în sistem (omis)',
        });
        return;
      }

      const cur = nextRecords[existingIdx];
      nextRecords[existingIdx] = mergeEntityPatch(entityType, cur, mapped);
      updatedCount++;
      previewRows.push({
        rowNumber: rowIdx + 2,
        mapped,
        status: 'update',
        reason: 'Actualizează înregistrarea existentă',
      });
      return;
    }

    const created = createEntityRecord(entityType, mapped, addedCount);
    if (entityType === 'fleet' && created.plate) {
      restoredPlates.push(created.plate);
    }
    addedList.push(created);
    existingIndexByKey.set(key, -1); // evită duplicatele din același Excel
    addedCount++;
    previewRows.push({
      rowNumber: rowIdx + 2,
      mapped,
      status: 'new',
    });
  });

  return {
    previewRows,
    mergedRecords: [...addedList, ...nextRecords] as T[],
    addedCount,
    updatedCount,
    skippedCount,
    invalidCount,
    importedPlatesToRestore: restoredPlates,
  };
}

function createEntityRecord(
  entityType: ImportEntityType,
  m: Record<string, string>,
  seq: number
): any {
  const stamp = `${Date.now().toString().slice(-5)}-${seq + 1}`;
  if (entityType === 'fleet') {
    const plate = formatNumberPlateWithSpaces(m.plate);
    const kind = inferVehicleKind(m.kind, m.brand, m.model);
    const company: 'BLUE TRANS SPEDITION' | 'SCANDEXPRES' = /scandexpres/i.test(m.companyName || '')
      ? 'SCANDEXPRES'
      : 'BLUE TRANS SPEDITION';
    return {
      id: `mm-imp-${stamp}`,
      plate,
      brand: (m.brand || 'VOLVO').toUpperCase(),
      model: (m.model || m.brand || 'FH / Frigo').toUpperCase(),
      year: Math.round(parseLocaleNumber(m.year, 2024)),
      kind,
      vin: (m.vin || '').toUpperCase() || `IMP${stamp}VIN`,
      colorHex: kind === 'semitrailer' ? '#0f172a' : '#1d4ed8',
      colorName: 'Albastru Flotă',
      linkedTrailerId: formatNumberPlateWithSpaces(m.linkedTrailerId || '') || 'BH 67 STS',
      itpDays: 180,
      itpExpiryDate: m.itpExpiryDate || '-',
      rovLabel: kind === 'semitrailer' ? 'Semiremorcă' : 'Activ',
      rovExpiryDate: '-',
      rcaDays: 180,
      rcaExpiryDate: m.rcaExpiryDate || '-',
      licentaDays: kind === 'semitrailer' ? null : 365,
      licentaExpiryDate: kind === 'semitrailer' ? 'Semiremorcă' : '-',
      companyName: company,
      rcaInsurer: m.rcaInsurer || undefined,
      rcaPolicyNo: m.rcaPolicyNo
        ? m.rcaExpiryDate
          ? `${m.rcaPolicyNo} (${m.rcaExpiryDate})`
          : m.rcaPolicyNo
        : m.rcaExpiryDate || undefined,
      cascoInsurer: m.cascoInsurer || undefined,
      cascoValidity: m.cascoValidity || undefined,
      cmrPolicy: m.cmrPolicy || undefined,
      leasingContract: m.leasingContract || undefined,
      fleetStatus: 'ACTIV',
    };
  }

  if (entityType === 'drivers') {
    return {
      id: `drv-imp-${stamp}`,
      name: m.name,
      phone: m.phone || '+40 740 000 000',
      assignedAssembly: m.assignedAssembly || 'Nealocat',
      licenseCategories: m.licenseCategories || 'Cat. B, C, C+E (TIR)',
      licenseExpiry: m.licenseExpiry || '-',
      cpiCpcCertExpiry: m.cpiCpcCertExpiry || '-',
      tachoCardExpiry: m.tachoCardExpiry || '-',
      medicalPsychExpiry: m.medicalPsychExpiry || '-',
      availabilityStatus: inferAvailability(m.availabilityStatus || ''),
      remainingDailyHours: parseLocaleNumber(m.remainingDailyHours, 9.0),
      remainingWeeklyHours: parseLocaleNumber(m.remainingWeeklyHours, 45.0),
    };
  }

  if (entityType === 'clients') {
    return {
      id: `cli-imp-${stamp}`,
      name: m.name,
      countryCode: (m.countryCode || m.vatCode?.slice(0, 2) || 'RO').toUpperCase().slice(0, 2),
      vatCode: (m.vatCode || '-').toUpperCase(),
      defaultFromCity: m.defaultFromCity || 'Oradea',
      defaultToCity: m.defaultToCity || 'Rotterdam',
      defaultTemp: parseLocaleNumber(m.defaultTemp, 4),
      defaultLdm: parseLocaleNumber(m.defaultLdm, 4.2),
      defaultWeightTons: parseLocaleNumber(m.defaultWeightTons, 6.0),
      cargoCategory: m.cargoCategory || 'Marfă Frigo (+4°C)',
      contactPerson: m.contactPerson || undefined,
      email: m.email || undefined,
      phone: m.phone || undefined,
      rateEurPerKm: m.rateEurPerKm ? parseLocaleNumber(m.rateEurPerKm, 1.45) : undefined,
      rateEurPerLdm: m.rateEurPerLdm ? parseLocaleNumber(m.rateEurPerLdm, 195) : undefined,
      paymentTermDays: m.paymentTermDays ? Math.round(parseLocaleNumber(m.paymentTermDays, 30)) : undefined,
    };
  }

  const palletType = normalizeImportedPalletType(m.palletType);
  const parsedColli = m.colli?.trim() ? Math.round(parseLocaleNumber(m.colli, 0)) : 0;
  const tempReq = parseLocaleNumber(m.tempReq, 4);
  return {
    id: `CMD-IMP-${stamp}`,
    client: m.client,
    fromCity: m.fromCity,
    fromCountry: (m.fromCountry || 'RO').toUpperCase().slice(0, 2),
    toCity: m.toCity,
    toCountry: (m.toCountry || 'DE').toUpperCase().slice(0, 2),
    ldm: Math.min(13.6, Math.max(0.4, parseLocaleNumber(m.ldm, 3.2))),
    weightTons: parseLocaleNumber(m.weightTons, 5.0),
    tempReq,
    tempZone: tempReq <= -10 ? 'Zona 1 (Față)' : 'Zona 2 (Spate)',
    pallets: Math.max(1, Math.round(parseLocaleNumber(m.pallets, 8))),
    ...(palletType ? { palletType } : {}),
    ...(parsedColli > 0 ? { colli: parsedColli } : {}),
    ...(m.pickupAddress?.trim() ? { pickupAddress: m.pickupAddress.trim() } : {}),
    ...(m.deliveryAddress?.trim() ? { deliveryAddress: m.deliveryAddress.trim() } : {}),
    ...(m.clientRef?.trim() ? { clientRef: m.clientRef.trim() } : {}),
    cargoType: m.cargoType || 'Marfă Frigo Controlată',
    status: 'Nealocat',
    loadingWindow: m.loadingWindow || 'Azi / Mâine',
    deliveryDeadline: m.latestDelivery || '48h',
    latestDelivery: m.latestDelivery || '48h',
    stackable: true,
    palletExchange: false,
    revenueEur: Math.max(50, Math.round(parseLocaleNumber(m.revenueEur, 600))),
  };
}

function mergeEntityPatch(entityType: ImportEntityType, cur: any, m: Record<string, string>): any {
  const nonEmpty = (val?: string) => Boolean(val && val.trim());
  if (entityType === 'fleet') {
    return {
      ...cur,
      ...(nonEmpty(m.brand) ? { brand: m.brand.toUpperCase() } : {}),
      ...(nonEmpty(m.model) ? { model: m.model.toUpperCase() } : {}),
      ...(nonEmpty(m.year) ? { year: Math.round(parseLocaleNumber(m.year, cur.year)) } : {}),
      ...(nonEmpty(m.vin) ? { vin: m.vin.toUpperCase() } : {}),
      ...(nonEmpty(m.linkedTrailerId)
        ? { linkedTrailerId: formatNumberPlateWithSpaces(m.linkedTrailerId) }
        : {}),
      ...(nonEmpty(m.itpExpiryDate) ? { itpExpiryDate: m.itpExpiryDate } : {}),
      ...(nonEmpty(m.rcaInsurer) ? { rcaInsurer: m.rcaInsurer } : {}),
      ...(nonEmpty(m.rcaExpiryDate) ? { rcaExpiryDate: m.rcaExpiryDate } : {}),
      ...(nonEmpty(m.rcaPolicyNo)
        ? {
            rcaPolicyNo: nonEmpty(m.rcaExpiryDate)
              ? `${m.rcaPolicyNo} (${m.rcaExpiryDate})`
              : m.rcaPolicyNo,
          }
        : nonEmpty(m.rcaExpiryDate)
          ? { rcaPolicyNo: m.rcaExpiryDate }
          : {}),
      ...(nonEmpty(m.cascoInsurer) ? { cascoInsurer: m.cascoInsurer } : {}),
      ...(nonEmpty(m.cascoValidity) ? { cascoValidity: m.cascoValidity } : {}),
      ...(nonEmpty(m.cmrPolicy) ? { cmrPolicy: m.cmrPolicy } : {}),
      ...(nonEmpty(m.leasingContract) ? { leasingContract: m.leasingContract } : {}),
    };
  }
  if (entityType === 'drivers') {
    return {
      ...cur,
      ...(nonEmpty(m.phone) ? { phone: m.phone } : {}),
      ...(nonEmpty(m.assignedAssembly) ? { assignedAssembly: m.assignedAssembly } : {}),
      ...(nonEmpty(m.licenseCategories) ? { licenseCategories: m.licenseCategories } : {}),
      ...(nonEmpty(m.licenseExpiry) ? { licenseExpiry: m.licenseExpiry } : {}),
      ...(nonEmpty(m.cpiCpcCertExpiry) ? { cpiCpcCertExpiry: m.cpiCpcCertExpiry } : {}),
      ...(nonEmpty(m.tachoCardExpiry) ? { tachoCardExpiry: m.tachoCardExpiry } : {}),
      ...(nonEmpty(m.medicalPsychExpiry) ? { medicalPsychExpiry: m.medicalPsychExpiry } : {}),
      ...(nonEmpty(m.availabilityStatus)
        ? { availabilityStatus: inferAvailability(m.availabilityStatus) }
        : {}),
      ...(nonEmpty(m.remainingDailyHours)
        ? { remainingDailyHours: parseLocaleNumber(m.remainingDailyHours, cur.remainingDailyHours) }
        : {}),
      ...(nonEmpty(m.remainingWeeklyHours)
        ? { remainingWeeklyHours: parseLocaleNumber(m.remainingWeeklyHours, cur.remainingWeeklyHours) }
        : {}),
    };
  }
  if (entityType === 'clients') {
    return {
      ...cur,
      ...(nonEmpty(m.countryCode) ? { countryCode: m.countryCode.toUpperCase().slice(0, 2) } : {}),
      ...(nonEmpty(m.vatCode) ? { vatCode: m.vatCode.toUpperCase() } : {}),
      ...(nonEmpty(m.defaultFromCity) ? { defaultFromCity: m.defaultFromCity } : {}),
      ...(nonEmpty(m.defaultToCity) ? { defaultToCity: m.defaultToCity } : {}),
      ...(nonEmpty(m.cargoCategory) ? { cargoCategory: m.cargoCategory } : {}),
      ...(nonEmpty(m.contactPerson) ? { contactPerson: m.contactPerson } : {}),
      ...(nonEmpty(m.email) ? { email: m.email } : {}),
      ...(nonEmpty(m.phone) ? { phone: m.phone } : {}),
      ...(nonEmpty(m.defaultTemp) ? { defaultTemp: parseLocaleNumber(m.defaultTemp, cur.defaultTemp) } : {}),
      ...(nonEmpty(m.defaultLdm) ? { defaultLdm: parseLocaleNumber(m.defaultLdm, cur.defaultLdm) } : {}),
      ...(nonEmpty(m.defaultWeightTons)
        ? { defaultWeightTons: parseLocaleNumber(m.defaultWeightTons, cur.defaultWeightTons) }
        : {}),
      ...(nonEmpty(m.rateEurPerKm) ? { rateEurPerKm: parseLocaleNumber(m.rateEurPerKm, 1.45) } : {}),
      ...(nonEmpty(m.rateEurPerLdm) ? { rateEurPerLdm: parseLocaleNumber(m.rateEurPerLdm, 195) } : {}),
      ...(nonEmpty(m.paymentTermDays)
        ? { paymentTermDays: Math.round(parseLocaleNumber(m.paymentTermDays, 30)) }
        : {}),
    };
  }
  return {
    ...cur,
    ...(nonEmpty(m.ldm) ? { ldm: parseLocaleNumber(m.ldm, cur.ldm) } : {}),
    ...(nonEmpty(m.weightTons) ? { weightTons: parseLocaleNumber(m.weightTons, cur.weightTons) } : {}),
    ...(nonEmpty(m.pallets) ? { pallets: Math.max(1, Math.round(parseLocaleNumber(m.pallets, cur.pallets || 8))) } : {}),
    ...(nonEmpty(m.palletType) ? { palletType: normalizeImportedPalletType(m.palletType) } : {}),
    ...(nonEmpty(m.colli) ? { colli: Math.max(1, Math.round(parseLocaleNumber(m.colli, cur.colli || 1))) } : {}),
    ...(nonEmpty(m.pickupAddress) ? { pickupAddress: m.pickupAddress.trim() } : {}),
    ...(nonEmpty(m.deliveryAddress) ? { deliveryAddress: m.deliveryAddress.trim() } : {}),
    ...(nonEmpty(m.clientRef) ? { clientRef: m.clientRef.trim() } : {}),
    ...(nonEmpty(m.tempReq) ? { tempReq: parseLocaleNumber(m.tempReq, cur.tempReq) } : {}),
    ...(nonEmpty(m.revenueEur) ? { revenueEur: Math.round(parseLocaleNumber(m.revenueEur, cur.revenueEur)) } : {}),
  };
}
