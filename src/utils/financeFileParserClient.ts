import { extractPdfPagesForOrder } from './pdfOrderParser';

export interface ReadFinanceFileResult {
  fileName: string;
  rawContent: string;
  extractedText: string;
  base64?: string;
}

export async function readFinanceDocumentForImport(file: File): Promise<ReadFinanceFileResult> {
  const fileName = file.name || 'document';
  const lower = fileName.toLowerCase();

  if (lower.endsWith('.zip') || file.type === 'application/zip' || file.type === 'application/x-zip-compressed') {
    const buf = await file.arrayBuffer();
    let binary = '';
    const bytes = new Uint8Array(buf);
    const chunk = 8192;
    for (let i = 0; i < bytes.length; i += chunk) {
      binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
    }
    return {
      fileName,
      rawContent: '',
      extractedText: '',
      base64: btoa(binary),
    };
  }

  if (lower.endsWith('.pdf') || file.type === 'application/pdf') {
    let extractedText = '';
    try {
      const pdfRes = await extractPdfPagesForOrder(file);
      extractedText = pdfRes.rawText || '';
    } catch {
      extractedText = '';
    }
    const buf = await file.arrayBuffer();
    let binary = '';
    const bytes = new Uint8Array(buf);
    const chunk = 8192;
    for (let i = 0; i < bytes.length; i += chunk) {
      binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
    }
    const base64 = btoa(binary);
    return {
      fileName,
      rawContent: '',
      extractedText,
      base64,
    };
  }

  const text = await file.text();
  return {
    fileName,
    rawContent: text,
    extractedText: text,
  };
}

export function triggerXmlDownload(xmlContent: string, fileName: string) {
  const blob = new Blob([xmlContent], { type: 'application/xml;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
