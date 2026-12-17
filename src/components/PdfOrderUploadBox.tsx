import React, { useRef, useState } from 'react';
import {
  FileText,
  FileUp,
  Loader2,
  Sparkles,
  CheckCircle2,
  AlertCircle,
  X,
  Layers,
} from 'lucide-react';
import {
  analyzeOrderPdfFile,
  type PdfOrderAnalyzeOutput,
  type ParsedPdfOrderItem,
} from '../utils/pdfOrderParser';

interface PdfOrderUploadBoxProps {
  onApplyParsedOrder: (
    order: ParsedPdfOrderItem,
    meta: {
      fileName: string;
      detectedTemplate: string;
      language: string;
      totalOrdersInPdf: number;
    }
  ) => void;
  onImportAllOrders?: (
    orders: ParsedPdfOrderItem[],
    meta: { fileName: string; detectedTemplate: string }
  ) => void;
  onPdfFileReady?: (file: { fileName: string; base64: string }) => void;
  compact?: boolean;
  className?: string;
}

export const PdfOrderUploadBox: React.FC<PdfOrderUploadBoxProps> = ({
  onApplyParsedOrder,
  onImportAllOrders,
  onPdfFileReady,
  compact = false,
  className = '',
}) => {
  const inputRef = useRef<HTMLInputElement>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [isParsing, setIsParsing] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [parsedResult, setParsedResult] = useState<PdfOrderAnalyzeOutput | null>(
    null
  );
  // 0 = combinedSummary (when multiple orders exist), 1..N = individual lot index
  const [selectedSlotIdx, setSelectedSlotIdx] = useState<number>(1);

  const handleProcessFile = async (file: File | null | undefined) => {
    if (!file) return;
    setErrorMsg(null);
    setIsParsing(true);
    if (onPdfFileReady) {
      const reader = new FileReader();
      reader.onload = () => {
        const b64 = String(reader.result || '');
        if (b64) onPdfFileReady({ fileName: file.name, base64: b64 });
      };
      reader.readAsDataURL(file);
    }
    try {
      const result = await analyzeOrderPdfFile(file);
      setParsedResult(result);

      if (result.isScannedLikely && result.orders[0]?.confidenceFields.length === 0) {
        setErrorMsg(
          result.aiAvailable
            ? 'Documentul pare scanat cu text neclar. Încearcă un PDF/imagine mai clară sau completează manual.'
            : 'OCR local nu a detectat suficiente câmpuri din imagine. Poți completa manual mai jos sau configura o cheie AI (GEMINI/GROQ/OPENAI) în .env.'
        );
        return;
      }

      const defaultOrder =
        result.combinedSummary || result.orders[0];
      const defaultIdx = result.combinedSummary ? 0 : 1;
      setSelectedSlotIdx(defaultIdx);

      if (defaultOrder) {
        onApplyParsedOrder(defaultOrder, {
          fileName: result.fileName,
          detectedTemplate: result.detectedTemplate,
          language: result.language,
          totalOrdersInPdf: result.orders.length,
        });
      }
    } catch (err) {
      setParsedResult(null);
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'Nu am putut citi fișierul PDF.'
      );
    } finally {
      setIsParsing(false);
      if (inputRef.current) inputRef.current.value = '';
    }
  };

  const handleSelectOrderIndex = (idx: number) => {
    if (!parsedResult) return;
    setSelectedSlotIdx(idx);
    const chosen =
      idx === 0 && parsedResult.combinedSummary
        ? parsedResult.combinedSummary
        : parsedResult.orders[idx - 1];
    if (chosen) {
      onApplyParsedOrder(chosen, {
        fileName: parsedResult.fileName,
        detectedTemplate: parsedResult.detectedTemplate,
        language: parsedResult.language,
        totalOrdersInPdf: parsedResult.orders.length,
      });
    }
  };

  const activeOrder =
    parsedResult &&
    (selectedSlotIdx === 0 && parsedResult.combinedSummary
      ? parsedResult.combinedSummary
      : parsedResult.orders[selectedSlotIdx - 1] || parsedResult.orders[0]);

  const hasExpandedContent = Boolean(parsedResult || errorMsg || isDragging);

  return (
    <div
      data-testid="pdf-order-upload-box"
      onDragOver={(e) => {
        e.preventDefault();
        setIsDragging(true);
      }}
      onDragLeave={() => setIsDragging(false)}
      onDrop={(e) => {
        e.preventDefault();
        setIsDragging(false);
        const f = e.dataTransfer.files?.[0];
        void handleProcessFile(f);
      }}
      className={
        hasExpandedContent
          ? `rounded-2xl tahoe-card-inner border transition-colors ${
              isDragging
                ? 'border-[#0A84FF] bg-[#0A84FF]/10'
                : 'border-[#0A84FF]/35'
            } ${compact ? 'p-2.5' : 'p-3'} space-y-2 ${className}`
          : `flex items-center ${className}`
      }
    >
      <input
        ref={inputRef}
        type="file"
        accept="application/pdf,.pdf,image/png,image/jpeg,image/webp,.png,.jpg,.jpeg,.webp"
        aria-label="Încarcă comandă PDF"
        onChange={(e) => void handleProcessFile(e.target.files?.[0])}
        className="hidden"
      />

      <div className="flex flex-wrap items-center justify-between gap-2 w-full">
        <div className="flex items-center gap-2 min-w-0">
          <button
            type="button"
            disabled={isParsing}
            data-testid="upload-order-pdf-btn"
            onClick={() => inputRef.current?.click()}
            className="px-3.5 py-2 rounded-full bg-[#0A84FF]/15 hover:bg-[#0A84FF]/25 border border-[#0A84FF]/45 text-[#64D2FF] text-[11px] font-extrabold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60 transition-colors shrink-0"
          >
            {isParsing ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin shrink-0" />
            ) : (
              <FileUp className="w-3.5 h-3.5 shrink-0" />
            )}
            <span>
              {isParsing
                ? 'Se citește...'
                : parsedResult
                  ? 'Alt PDF'
                  : 'Încarcă PDF'}
            </span>
          </button>

          {parsedResult && (
            <div className="flex items-center gap-1.5 min-w-0">
              <FileText className="w-3.5 h-3.5 text-[#64D2FF] shrink-0" />
              <span className="text-[11px] font-bold text-white truncate max-w-[180px] sm:max-w-[230px]">
                {parsedResult.fileName}
              </span>
            </div>
          )}
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {parsedResult && (
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#0A84FF]/12 border border-[#0A84FF]/30 text-[10px] font-bold text-[#64D2FF]">
              <Sparkles className="w-3 h-3 shrink-0" />
              <span className="truncate max-w-[175px]">
                {parsedResult.detectedTemplate}
              </span>
            </span>
          )}
          {parsedResult && (
            <button
              type="button"
              onClick={() => {
                setParsedResult(null);
                setErrorMsg(null);
              }}
              aria-label="Ascunde sumarul PDF"
              className="w-6 h-6 rounded-full tahoe-card-inner border border-white/15 flex items-center justify-center text-white/60 hover:text-white cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Multi-stop PDF selector (e.g., Laadlijst with multiple Comanda vanzari) */}
      {parsedResult && parsedResult.orders.length > 1 && (
        <div className="flex flex-wrap items-center gap-1.5 pt-1 border-t border-white/10">
          <span className="text-[10px] font-bold text-white/65 inline-flex items-center gap-1 shrink-0">
            <Layers className="w-3 h-3 text-[#64D2FF]" />
            {parsedResult.orders.length} comenzi în PDF:
          </span>
          <select
            aria-label="Selectează comanda extrasă din PDF"
            value={selectedSlotIdx}
            onChange={(e) => handleSelectOrderIndex(Number(e.target.value))}
            className="flex-1 min-w-[180px] tahoe-card-inner rounded-full px-3 py-1 text-[11px] font-bold text-white border border-white/15"
          >
            {parsedResult.combinedSummary && (
              <option value={0} className="bg-slate-900 text-white">
                Tot PDF-ul cumulat · {parsedResult.combinedSummary.fromCity || '—'} →{' '}
                {parsedResult.combinedSummary.toCity || '—'} (
                {parsedResult.combinedSummary.ldm ?? '—'} LDM ·{' '}
                {parsedResult.combinedSummary.pallets ?? '—'} pal.)
              </option>
            )}
            {parsedResult.orders.map((ord) => (
              <option
                key={`${ord.index}-${ord.clientRef}`}
                value={ord.index}
                className="bg-slate-900 text-white"
              >
                #{ord.index} · {ord.client || 'Client'} ({ord.fromCity || '—'} →{' '}
                {ord.toCity || '—'}
                {ord.ldm != null ? ` · ${ord.ldm} LDM` : ''})
              </option>
            ))}
          </select>

          {onImportAllOrders && (
            <button
              type="button"
              data-testid="pdf-import-all-orders-btn"
              onClick={() =>
                onImportAllOrders(parsedResult.orders, {
                  fileName: parsedResult.fileName,
                  detectedTemplate: parsedResult.detectedTemplate,
                })
              }
              className="px-2.5 py-1 rounded-full bg-emerald-500/18 hover:bg-emerald-500/28 border border-emerald-500/40 text-emerald-300 text-[10.5px] font-extrabold cursor-pointer shrink-0"
            >
              + Importă toate ({parsedResult.orders.length})
            </button>
          )}
        </div>
      )}

      {/* Extracted fields chips */}
      {parsedResult && activeOrder && !errorMsg && (
        <div className="flex flex-wrap items-center gap-1.5 text-[10px]">
          <span className="inline-flex items-center gap-1 text-emerald-400 font-bold">
            <CheckCircle2 className="w-3 h-3 shrink-0" />
            Câmpuri completate automat:
          </span>
          {activeOrder.confidenceFields.length > 0 ? (
            activeOrder.confidenceFields.map((fld) => (
              <span
                key={fld}
                className="px-2 py-0.5 rounded-full bg-emerald-500/12 border border-emerald-500/30 text-emerald-300 font-semibold"
              >
                {fld}
              </span>
            ))
          ) : (
            <span className="text-white/60">
              Nicio potrivire clară — verifică și completează manual.
            </span>
          )}
        </div>
      )}

      {errorMsg && (
        <div
          role="alert"
          className="px-2.5 py-1.5 rounded-xl bg-amber-500/15 border border-amber-500/35 text-amber-300 text-[10.5px] font-semibold flex items-start gap-1.5"
        >
          <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
          <span>{errorMsg}</span>
        </div>
      )}
    </div>
  );
};
