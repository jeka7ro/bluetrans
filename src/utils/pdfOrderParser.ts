import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import { loadStoredAuthSession } from '../data/authClient';
import {
  parseOrderPdfStructured,
  type ParsedOrderPdfResult,
  type ParsedPdfOrderItem,
  type PdfExtractedPageInput,
} from '../../sharedOrderPdfParser.mjs';

export type { ParsedOrderPdfResult, ParsedPdfOrderItem };

const MAX_PDF_BYTES = 20 * 1024 * 1024;
const MAX_PDF_PAGES = 25;

export interface PdfOrderAnalyzeOutput extends ParsedOrderPdfResult {
  parseSource?: 'heuristic' | 'ai+heuristic' | 'tesseract+heuristic';
  aiAvailable?: boolean;
}

function isImageOrderFile(file: File): boolean {
  const mime = (file.type || '').toLowerCase();
  const lower = (file.name || '').toLowerCase();
  return (
    mime.startsWith('image/') ||
    /\.(png|jpe?g|webp)$/i.test(lower)
  );
}

async function imageFileToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = typeof reader.result === 'string' ? reader.result : '';
      if (!dataUrl) {
        reject(new Error('Nu am putut citi imaginea încărcată.'));
        return;
      }
      if (typeof document === 'undefined') {
        resolve(dataUrl);
        return;
      }
      const img = new Image();
      img.onload = () => {
        const scale = Math.min(1, 1400 / Math.max(1, img.width));
        const canvas = document.createElement('canvas');
        canvas.width = Math.round(img.width * scale);
        canvas.height = Math.round(img.height * scale);
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(dataUrl);
          return;
        }
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL('image/jpeg', 0.86));
      };
      img.onerror = () => resolve(dataUrl);
      img.src = dataUrl;
    };
    reader.onerror = () => reject(new Error('Eroare la citirea fișierului imagine.'));
    reader.readAsDataURL(file);
  });
}

async function runLocalTesseractOcr(images: string[]): Promise<string> {
  if (!images || images.length === 0) return '';
  try {
    const { createWorker } = await import('tesseract.js');
    const worker = await createWorker('eng');
    const chunks: string[] = [];
    try {
      for (const img of images.slice(0, 2)) {
        const res = await worker.recognize(img);
        const text = String(res?.data?.text || '').trim();
        if (text) chunks.push(text);
      }
    } finally {
      await worker.terminate();
    }
    return chunks.join('\n\n').trim();
  } catch {
    return '';
  }
}

async function verifyPdfMagicBytes(file: File): Promise<void> {
  if (file.size === 0) {
    throw new Error('Fișierul PDF selectat este gol.');
  }
  if (file.size > MAX_PDF_BYTES) {
    throw new Error('Fișierul PDF depășește limita de 20 MB.');
  }
  const headSlice = await file.slice(0, 16).text();
  if (!headSlice.includes('%PDF')) {
    throw new Error('Fișierul selectat nu este un document PDF valid.');
  }
}

/**
 * Extracts spatial text coordinates `(x, y, width, height)` per page from any PDF file
 * using bundled `pdfjs-dist`, plus JPEG raster fallback ONLY when the PDF has no text layer (scanned).
 */
export async function extractPdfPagesForOrder(file: File): Promise<{
  pages: PdfExtractedPageInput[];
  rawText: string;
  pageImages: string[];
}> {
  await verifyPdfMagicBytes(file);
  const buffer = await file.arrayBuffer();
  const pdfjsLib = await import('pdfjs-dist');
  if (pdfjsLib.GlobalWorkerOptions.workerSrc !== pdfWorkerUrl) {
    pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;
  }

  const loadingTask = pdfjsLib.getDocument({
    data: new Uint8Array(buffer),
    verbosity: 0,
  });
  const doc = await loadingTask.promise;

  const pageLimit = Math.min(doc.numPages, MAX_PDF_PAGES);
  const pages: PdfExtractedPageInput[] = [];
  let totalChars = 0;

  for (let p = 1; p <= pageLimit; p++) {
    const page = await doc.getPage(p);
    const viewport = page.getViewport({ scale: 1 });
    const textContent = await page.getTextContent();
    const items = textContent.items
      .filter((it): it is typeof it & { str: string; transform: number[] } =>
        Boolean(it && 'str' in it && 'transform' in it)
      )
      .map((it) => ({
        str: String(it.str ?? ''),
        x: Number(it.transform[4]) || 0,
        y: Number(it.transform[5]) || 0,
        width: Number((it as { width?: number }).width) || 0,
        height: Number((it as { height?: number }).height) || 10,
      }));

    const pageChars = items.reduce((acc, it) => acc + it.str.trim().length, 0);
    totalChars += pageChars;
    pages.push({
      pageNumber: p,
      width: viewport.width,
      height: viewport.height,
      items,
    });
  }

  // Only render page thumbnails for Vision OCR when PDF appears scanned (little/no text layer)
  const pageImages: string[] = [];
  if (totalChars < 45 && typeof document !== 'undefined') {
    const renderLimit = Math.min(doc.numPages, 3);
    for (let p = 1; p <= renderLimit; p++) {
      const page = await doc.getPage(p);
      const baseVp = page.getViewport({ scale: 1 });
      const targetScale = Math.min(1.5, 1300 / Math.max(1, baseVp.width));
      const vp = page.getViewport({ scale: targetScale });
      const canvas = document.createElement('canvas');
      canvas.width = Math.round(vp.width);
      canvas.height = Math.round(vp.height);
      const ctx = canvas.getContext('2d');
      if (ctx) {
        await page.render({ canvasContext: ctx, viewport: vp, canvas }).promise;
        pageImages.push(canvas.toDataURL('image/jpeg', 0.84));
      }
    }
  }

  await loadingTask.destroy();
  const rawText = pages
    .map((pg) => (pg.items || []).map((i) => i.str).join(' '))
    .join('\n');

  return { pages, rawText, pageImages };
}

/**
 * Full hybrid pipeline:
 * 1) Extracts PDF spatial text + fallback raster pages OR loads dropped order image.
 * 2) Spatial local Multi-Model parser runs immediately (< 30ms, offline-ready).
 * 3) Queries `POST /api/tms/parse-order-pdf` (Gemini / OpenAI / Anthropic / Groq) when scanned or non-high confidence.
 * 4) If still scanned/low-confidence without cloud Vision, runs bundled local `tesseract.js` OCR automatically.
 */
export async function analyzeOrderPdfFile(
  file: File
): Promise<PdfOrderAnalyzeOutput> {
  if (file.size === 0) {
    throw new Error('Fișierul selectat este gol.');
  }
  if (file.size > MAX_PDF_BYTES) {
    throw new Error('Fișierul selectat depășește limita de 20 MB.');
  }

  let pages: PdfExtractedPageInput[] = [];
  let rawText = '';
  let pageImages: string[] = [];

  if (isImageOrderFile(file)) {
    const dataUrl = await imageFileToDataUrl(file);
    pageImages = dataUrl ? [dataUrl] : [];
  } else {
    const extracted = await extractPdfPagesForOrder(file);
    pages = extracted.pages;
    rawText = extracted.rawText;
    pageImages = extracted.pageImages;
  }

  const localResult = parseOrderPdfStructured({
    fileName: file.name,
    pages,
    rawText,
  });

  const queryBackendParser = async (
    textPayload: string,
    pagesPayload: PdfExtractedPageInput[],
    imagesPayload: string[]
  ): Promise<PdfOrderAnalyzeOutput | null> => {
    try {
      const session = loadStoredAuthSession();
      if (!session?.token) return null;
      const res = await fetch('/api/tms/parse-order-pdf', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${session.token}`,
        },
        body: JSON.stringify({
          fileName: file.name,
          pages: pagesPayload,
          rawText: textPayload,
          pageImages: imagesPayload,
        }),
        signal: AbortSignal.timeout(22000),
      });
      if (!res.ok) return null;
      const serverPayload = (await res.json()) as PdfOrderAnalyzeOutput;
      if (serverPayload?.ok && Array.isArray(serverPayload.orders)) {
        return serverPayload;
      }
    } catch {
      // Graceful fallback
    }
    return null;
  };

  const shouldQueryBackend =
    localResult.isScannedLikely ||
    localResult.confidence !== 'high' ||
    pageImages.length > 0;

  let backendResponse: PdfOrderAnalyzeOutput | null = null;
  if (shouldQueryBackend) {
    backendResponse = await queryBackendParser(rawText, pages, pageImages);
    if (backendResponse && backendResponse.parseSource === 'ai+heuristic') {
      return backendResponse;
    }
  }

  // Local offline Tesseract OCR fallback for scanned PDFs / images when cloud Vision isn't available
  if (pageImages.length > 0 && (rawText.trim().length < 45 || localResult.confidence !== 'high')) {
    const ocrText = await runLocalTesseractOcr(pageImages);
    if (ocrText.length >= 12) {
      const combinedText = [rawText, ocrText].filter(Boolean).join('\n');
      const ocrParsed = parseOrderPdfStructured({
        fileName: file.name,
        pages: [],
        rawText: combinedText,
      });

      if (ocrParsed.confidence !== 'high' && backendResponse?.aiAvailable) {
        const aiFromOcr = await queryBackendParser(combinedText, [], []);
        if (aiFromOcr && aiFromOcr.parseSource === 'ai+heuristic') {
          return aiFromOcr;
        }
      }

      if ((ocrParsed.orders[0]?.confidenceFields?.length ?? 0) > 0) {
        return {
          ...ocrParsed,
          isScannedLikely: false,
          detectedTemplate: `${ocrParsed.detectedTemplate} (OCR Local)`,
          parseSource: 'tesseract+heuristic',
          aiAvailable: backendResponse?.aiAvailable ?? false,
        };
      }
    }
  }

  if (backendResponse) {
    return backendResponse;
  }

  return {
    ...localResult,
    parseSource: 'heuristic',
    aiAvailable: false,
  };
}
