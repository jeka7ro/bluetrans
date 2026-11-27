import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  RefreshCw,
  SkipForward,
  Upload,
  X,
} from 'lucide-react';
import {
  autoMapColumns,
  downloadImportTemplateExcel,
  IMPORT_SCHEMAS,
  parseSpreadsheetFile,
  prepareImportResult,
  type DuplicatePolicy,
  type ImportEntityType,
  type ParsedSpreadsheet,
} from '../utils/importSpreadsheet';
import {
  TAHOE_CELL_BORDER_STYLE,
  TAHOE_HEADER_STICKY_STYLE,
  TAHOE_TABLE_STYLE,
} from './ListViewControls';

export interface SpreadsheetImportApplyPayload<T> {
  mergedRecords: T[];
  addedCount: number;
  updatedCount: number;
  skippedCount: number;
  invalidCount: number;
  fileName: string;
  importedPlatesToRestore?: string[];
}

interface SpreadsheetImportModalProps<T extends Record<string, any>> {
  open: boolean;
  entityType: ImportEntityType;
  existingRecords: readonly T[];
  onClose: () => void;
  onApplyImport: (payload: SpreadsheetImportApplyPayload<T>) => void;
}

export function SpreadsheetImportModal<T extends Record<string, any>>({
  open,
  entityType,
  existingRecords,
  onClose,
  onApplyImport,
}: SpreadsheetImportModalProps<T>) {
  const schema = IMPORT_SCHEMAS[entityType];
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [spreadsheet, setSpreadsheet] = useState<ParsedSpreadsheet | null>(null);
  const [columnMap, setColumnMap] = useState<Record<string, number | null>>({});
  const [duplicatePolicy, setDuplicatePolicy] = useState<DuplicatePolicy>('update');
  const [isDragging, setIsDragging] = useState(false);
  const [isParsing, setIsParsing] = useState(false);
  const [parseError, setParseError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setSpreadsheet(null);
    setColumnMap({});
    setDuplicatePolicy('update');
    setParseError(null);
    setIsParsing(false);
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, entityType, onClose]);

  const handleSelectedFile = async (file: File | undefined | null) => {
    if (!file) return;
    setIsParsing(true);
    setParseError(null);
    try {
      const parsed = await parseSpreadsheetFile(file);
      const mapped = autoMapColumns(parsed.headers, schema);
      setSpreadsheet(parsed);
      setColumnMap(mapped);
    } catch (err) {
      setSpreadsheet(null);
      setParseError(
        err instanceof Error ? err.message : 'Nu s-a putut citi fișierul selectat.'
      );
    } finally {
      setIsParsing(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const importPreview = useMemo(() => {
    if (!spreadsheet) return null;
    return prepareImportResult<T>({
      entityType,
      spreadsheet,
      columnMap,
      duplicatePolicy,
      existingRecords,
    });
  }, [spreadsheet, entityType, columnMap, duplicatePolicy, existingRecords]);

  if (!open) return null;

  const missingRequiredMappings = schema.fields.filter(
    (f) => f.required && (columnMap[f.key] === null || columnMap[f.key] === undefined)
  );
  const actionableCount = importPreview
    ? importPreview.addedCount + importPreview.updatedCount
    : 0;

  return (
    <div
      onClick={onClose}
      className="modal-backdrop-lock fixed inset-0 z-[9999] bg-black/70 backdrop-blur-md flex items-center justify-center p-3 sm:p-4 overflow-y-auto overscroll-contain"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="spreadsheet-import-title"
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-4xl rounded-[26px] tahoe-glass border border-white/15 shadow-2xl overflow-hidden my-auto max-h-[92vh] flex flex-col"
      >
        {/* Header */}
        <div className="px-4 sm:px-6 py-4 border-b border-white/10 flex items-start justify-between gap-3 shrink-0">
          <div className="min-w-0">
            <div className="inline-flex items-center gap-1.5 text-[10.5px] font-extrabold uppercase tracking-wider text-[#64D2FF]">
              <FileSpreadsheet className="w-3.5 h-3.5 shrink-0" />
              <span>Import Excel (.xlsx) &amp; CSV</span>
            </div>
            <h3
              id="spreadsheet-import-title"
              className="text-base sm:text-lg font-extrabold text-white mt-0.5 truncate"
            >
              {schema.title}
            </h3>
            <p className="text-xs text-white/65 mt-0.5">{schema.subtitle}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Închide importul"
            className="tps-modal-close"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="p-4 sm:p-6 space-y-4 overflow-y-auto flex-1">
          {/* Upload + Template row */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
            <div className="flex flex-wrap items-center gap-2">
              <input
                ref={fileInputRef}
                type="file"
                accept=".xlsx,.csv,.tsv,.txt"
                onChange={(e) => void handleSelectedFile(e.target.files?.[0])}
                className="hidden"
                data-testid="spreadsheet-import-file-input"
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                disabled={isParsing}
                className="px-4 py-2 rounded-full bg-[#0A84FF] hover:bg-[#0071E3] text-white text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer shadow-sm shadow-[#0A84FF]/30 disabled:opacity-50"
              >
                {isParsing ? (
                  <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Upload className="w-3.5 h-3.5" />
                )}
                <span>{spreadsheet ? 'Încarcă alt fișier (.xlsx / .csv)' : 'Alege fișier .xlsx / .csv'}</span>
              </button>

              <button
                type="button"
                onClick={() => downloadImportTemplateExcel(entityType)}
                className="tahoe-btn-secondary px-3.5 py-2 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5 text-emerald-400" />
                <span>Descarcă șablon .xlsx</span>
              </button>
            </div>

            {spreadsheet && (
              <div className="text-xs font-semibold text-white/80 flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4 text-[#30D158] shrink-0" />
                <span className="truncate max-w-[260px]">{spreadsheet.fileName}</span>
                <span className="px-2 py-0.5 rounded-full bg-white/10 text-[10px] font-bold uppercase">
                  {spreadsheet.format} · {spreadsheet.rows.length} rânduri
                </span>
              </div>
            )}
          </div>

          {!spreadsheet && (
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setIsDragging(true);
              }}
              onDragLeave={() => setIsDragging(false)}
              onDrop={(e) => {
                e.preventDefault();
                setIsDragging(false);
                void handleSelectedFile(e.dataTransfer.files?.[0]);
              }}
              onClick={() => fileInputRef.current?.click()}
              className={`rounded-2xl border-2 border-dashed p-6 sm:p-8 text-center cursor-pointer transition ${
                isDragging
                  ? 'border-[#0A84FF] bg-[#0A84FF]/15'
                  : 'border-white/20 tahoe-card-inner hover:border-white/35'
              }`}
            >
              <Upload className="w-8 h-8 text-[#64D2FF] mx-auto mb-2 opacity-90" />
              <div className="text-sm font-bold text-white">
                Trage aici fișierul Excel (`.xlsx`) sau `.csv`
              </div>
              <p className="text-xs text-white/60 mt-1 max-w-lg mx-auto">
                Anteturile sunt recunoscute automat (Română / Engleză), iar datele calendaristice și numerele sunt normalizate curat înainte de salvare.
              </p>
            </div>
          )}

          {parseError && (
            <div className="p-3 rounded-2xl bg-rose-500/15 border border-rose-500/35 text-xs font-semibold text-rose-300 flex items-start gap-2">
              <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
              <span>{parseError}</span>
            </div>
          )}

          {/* Column Mapping & Duplicate Options */}
          {spreadsheet && importPreview && (
            <>
              <div className="tahoe-card-inner rounded-2xl p-3.5 sm:p-4 border border-white/10 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="text-xs font-extrabold uppercase tracking-wider text-white/80">
                    Potrivire coloane din fișier ({spreadsheet.headers.length} coloane detectate)
                  </div>
                  <div className="flex items-center gap-1.5 text-[11px]">
                    <span className="text-white/60 font-semibold">Duplicate existente:</span>
                    <button
                      type="button"
                      onClick={() => setDuplicatePolicy('update')}
                      className={`px-2.5 py-1 rounded-full font-bold cursor-pointer transition ${
                        duplicatePolicy === 'update'
                          ? 'bg-[#0A84FF] text-white'
                          : 'tahoe-btn-secondary text-white/75'
                      }`}
                    >
                      Actualizează
                    </button>
                    <button
                      type="button"
                      onClick={() => setDuplicatePolicy('skip')}
                      className={`px-2.5 py-1 rounded-full font-bold cursor-pointer transition ${
                        duplicatePolicy === 'skip'
                          ? 'bg-[#0A84FF] text-white'
                          : 'tahoe-btn-secondary text-white/75'
                      }`}
                    >
                      Sari peste ele
                    </button>
                  </div>
                </div>

                {missingRequiredMappings.length > 0 && (
                  <div className="px-3 py-2 rounded-xl bg-amber-500/15 border border-amber-500/35 text-xs font-bold text-amber-300 flex items-center gap-2">
                    <AlertCircle className="w-4 h-4 shrink-0" />
                    <span>
                      Selectează coloana sursă pentru câmpurile obligatorii:{' '}
                      {missingRequiredMappings.map((f) => f.label).join(', ')}
                    </span>
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                  {schema.fields.map((field) => {
                    const mappedCol = columnMap[field.key];
                    const isMapped = mappedCol !== null && mappedCol !== undefined;
                    return (
                      <div
                        key={field.key}
                        className="rounded-xl px-2.5 py-2 border border-white/10 bg-black/20 flex flex-col gap-1"
                      >
                        <div className="flex items-center justify-between gap-1 text-[11px]">
                          <span className="font-bold text-white/90 truncate">
                            {field.label}
                            {field.required && <span className="text-rose-400 ml-0.5">*</span>}
                          </span>
                          <span
                            className={`text-[10px] font-bold shrink-0 ${
                              isMapped ? 'text-[#30D158]' : 'text-white/40'
                            }`}
                          >
                            {isMapped ? 'Mapat' : 'Omis'}
                          </span>
                        </div>
                        <select
                          aria-label={`Coloană pentru ${field.label}`}
                          value={isMapped ? String(mappedCol) : ''}
                          onChange={(e) => {
                            const val = e.target.value;
                            setColumnMap((prev) => ({
                              ...prev,
                              [field.key]: val === '' ? null : Number(val),
                            }));
                          }}
                          className="w-full rounded-lg px-2 py-1 text-[11px] bg-black/40 border border-white/15 text-white cursor-pointer"
                        >
                          <option value="">— Nu importa —</option>
                          {spreadsheet.headers.map((h, idx) => (
                            <option key={`${h}-${idx}`} value={idx}>
                              {h}
                            </option>
                          ))}
                        </select>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Preview summary */}
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <span className="px-3 py-1 rounded-full bg-[#30D158]/20 border border-[#30D158]/40 text-[#30D158] font-extrabold tabular-nums">
                  + {importPreview.addedCount} noi
                </span>
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#0A84FF]/20 border border-[#0A84FF]/40 text-[#64D2FF] font-extrabold tabular-nums">
                  <RefreshCw className="w-3 h-3 shrink-0" />
                  <span>{importPreview.updatedCount} actualizate</span>
                </span>
                {importPreview.skippedCount > 0 && (
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/10 border border-white/15 text-white/75 font-bold tabular-nums">
                    <SkipForward className="w-3 h-3 shrink-0" />
                    <span>{importPreview.skippedCount} duplicate omise</span>
                  </span>
                )}
                {importPreview.invalidCount > 0 && (
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-rose-500/20 border border-rose-500/40 text-rose-300 font-bold tabular-nums">
                    <AlertCircle className="w-3 h-3 shrink-0" />
                    <span>{importPreview.invalidCount} incomplete</span>
                  </span>
                )}
              </div>

              {/* Preview Table */}
              <div className="tps-tahoe-table-wrap tahoe-card-inner rounded-2xl border border-white/15 overflow-hidden">
                <div className="tps-tahoe-table-scroll overflow-x-auto max-h-60 overflow-y-auto">
                  <table className="w-full text-left" style={{ ...TAHOE_TABLE_STYLE, fontSize: 12 }}>
                    <thead>
                      <tr className="text-[10.5px] uppercase">
                        <th className="fleet-list-th px-3 py-2 font-semibold" style={TAHOE_HEADER_STICKY_STYLE}>#</th>
                        <th className="fleet-list-th px-3 py-2 font-semibold" style={TAHOE_HEADER_STICKY_STYLE}>Status</th>
                        {schema.fields
                          .filter((f) => columnMap[f.key] !== null && columnMap[f.key] !== undefined)
                          .slice(0, 6)
                          .map((f) => (
                            <th key={f.key} className="fleet-list-th px-3 py-2 font-semibold whitespace-nowrap" style={TAHOE_HEADER_STICKY_STYLE}>
                              {f.label}
                            </th>
                          ))}
                      </tr>
                    </thead>
                    <tbody>
                      {importPreview.previewRows.slice(0, 12).map((row) => (
                        <tr key={row.rowNumber}>
                          <td className="px-3 py-2 text-white/50 tabular-nums" style={TAHOE_CELL_BORDER_STYLE}>{row.rowNumber}</td>
                          <td className="px-3 py-2 whitespace-nowrap" style={TAHOE_CELL_BORDER_STYLE}>
                            {row.status === 'new' && (
                              <span className="px-2 py-0.5 rounded-full bg-[#30D158]/20 text-[#30D158] text-[10px] font-bold">
                                Nou
                              </span>
                            )}
                            {row.status === 'update' && (
                              <span className="px-2 py-0.5 rounded-full bg-[#0A84FF]/20 text-[#64D2FF] text-[10px] font-bold">
                                Actualizare
                              </span>
                            )}
                            {row.status === 'skip_duplicate' && (
                              <span className="px-2 py-0.5 rounded-full bg-white/10 text-white/65 text-[10px] font-bold">
                                Omis
                              </span>
                            )}
                            {row.status === 'invalid' && (
                              <span
                                title={row.reason}
                                className="px-2 py-0.5 rounded-full bg-rose-500/20 text-rose-300 text-[10px] font-bold"
                              >
                                {row.reason || 'Invalid'}
                              </span>
                            )}
                          </td>
                          {schema.fields
                            .filter((f) => columnMap[f.key] !== null && columnMap[f.key] !== undefined)
                            .slice(0, 6)
                            .map((f) => (
                              <td
                                key={f.key}
                                className="px-3 py-2 text-white/90 whitespace-nowrap max-w-[180px] truncate"
                              >
                                {row.mapped[f.key] || '—'}
                              </td>
                            ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </>
          )}
        </div>

        {/* Footer */}
        <div className="px-4 sm:px-6 py-3.5 border-t border-white/10 flex items-center justify-end gap-2.5 shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="tahoe-btn-secondary px-4 py-2 text-xs font-bold cursor-pointer"
          >
            Renunță
          </button>
          <button
            type="button"
            disabled={!importPreview || actionableCount === 0 || missingRequiredMappings.length > 0}
            data-testid="spreadsheet-import-confirm-btn"
            onClick={() => {
              if (!importPreview || !spreadsheet) return;
              onApplyImport({
                mergedRecords: importPreview.mergedRecords,
                addedCount: importPreview.addedCount,
                updatedCount: importPreview.updatedCount,
                skippedCount: importPreview.skippedCount,
                invalidCount: importPreview.invalidCount,
                fileName: spreadsheet.fileName,
                importedPlatesToRestore: importPreview.importedPlatesToRestore,
              });
              onClose();
            }}
            className="px-5 py-2 rounded-full bg-[#30D158] hover:bg-[#28b84b] text-white text-xs font-extrabold cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed shadow-sm"
          >
            Importă {actionableCount > 0 ? `(${actionableCount})` : ''}
          </button>
        </div>
      </div>
    </div>
  );
}
