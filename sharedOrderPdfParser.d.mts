export type ParsedPalletType =
  | 'Europallet'
  | 'Blokpallet'
  | 'Eenmalige'
  | 'CC TAG 6';

export interface PdfTextToken {
  str: string;
  x: number;
  y: number;
  width?: number;
  height?: number;
}

export interface PdfExtractedPageInput {
  pageNumber: number;
  width: number;
  height: number;
  items?: PdfTextToken[];
  rawText?: string;
}

export interface ParsedPdfOrderItem {
  index: number;
  client: string;
  fromCity: string;
  fromCountry: string;
  pickupAddress: string;
  toCity: string;
  toCountry: string;
  deliveryAddress: string;
  loadingDateTime: string;
  deliveryDateTime: string;
  ldm: number | null;
  weightTons: number | null;
  pallets: number | null;
  palletType?: ParsedPalletType;
  colli: number | null;
  tempCelsius: number | null;
  tempRangeText: string;
  revenueEur: number | null;
  clientRef: string;
  cargoDesc: string;
  notes: string;
  confidenceFields: string[];
}

export interface ParsedOrderPdfResult {
  ok: boolean;
  fileName: string;
  detectedTemplate: string;
  language: string;
  confidence: 'high' | 'medium' | 'low';
  pageCount: number;
  extractedChars: number;
  isScannedLikely: boolean;
  rawTextPreview: string;
  tripHeader?: {
    tripRef?: string;
    truckPlate?: string;
    trailerPlate?: string;
    tripDate?: string;
    subcontractor?: string;
    totalLdm?: number | null;
    totalPallets?: number | null;
    totalWeightTons?: number | null;
  };
  orders: ParsedPdfOrderItem[];
  combinedSummary: ParsedPdfOrderItem | null;
}

export function parseOrderPdfStructured(payload: {
  fileName?: string;
  pages?: PdfExtractedPageInput[];
  rawText?: string;
}): ParsedOrderPdfResult;

export function sanitizeParsedOrderItem(
  raw: Record<string, unknown>,
  index?: number
): ParsedPdfOrderItem;
