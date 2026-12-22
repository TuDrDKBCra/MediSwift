import { useEffect, useRef, useState } from 'react';
import {
  Camera,
  Eye,
  FileText,
  Image as ImageIcon,
  RefreshCw,
  Upload,
  X, Loader2, ScanLine } from 'lucide-react';
import type { Theme } from '../types';
import { SCAN_ACCEPT, validateScanFile } from '../utils/patientDocuments';
import { extractTextFromScan, type ScanProgress } from '../utils/imageOcr';
import type { ExtractedIdData } from '../utils/ineOcrParser';
import { IdDocumentScannerModal } from './IdDocumentScannerModal';

interface Props {
  label: string;
  hint: string;
  theme: Theme;
  file: File | null;
  onChange: (file: File | null) => void;
  isOcrEnabled?: boolean;
  onExtractData?: (data: ExtractedIdData) => void;
}

export function PatientDocumentPicker({
  label,
  hint,
  theme,
  file,
  onChange,
  isOcrEnabled,
  onExtractData,
}: Props) {
  const inputRef = useRef<HTMLInputElement>(null);
  const cameraRef = useRef<HTMLInputElement>(null);

  const [error, setError] = useState<string | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [isScanning, setIsScanning] = useState(false);
  const [scanProgress, setScanProgress] = useState<ScanProgress>({ stage: '', pct: 0 });
  const [ocrHint, setOcrHint] = useState<string | null>(null);
  const [lastExtracted, setLastExtracted] = useState<ExtractedIdData | null>(null);

  const [scannerOpen, setScannerOpen] = useState(false);
  const [scannerMode, setScannerMode] = useState<'viewer' | 'camera'>('viewer');

  useEffect(() => {
    return () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
    };
  }, [previewUrl]);

  const updatePreviewUrl = (nextFile: File | null) => {
    setPreviewUrl((prev) => {
      if (prev) URL.revokeObjectURL(prev);
      return nextFile && nextFile.type.startsWith('image/')
        ? URL.createObjectURL(nextFile)
        : null;
    });
  };

  const applyScannedResult = (nextFile: File, extracted: ExtractedIdData) => {
    updatePreviewUrl(nextFile);
    onChange(nextFile);
    setLastExtracted(extracted);
    onExtractData?.(extracted);

    if (!extracted.nombre && !extracted.curp && !extracted.fechaNacimiento) {
      setOcrHint(
        'No se detectaron datos automáticos. Abra "Visor y ajustar" para rotar, recortar o activar alto contraste.',
      );
    } else {
      setOcrHint(null);
    }
  };

  const handleFile = async (next: File | undefined) => {
    setError(null);
    if (!next) return;
    const validation = validateScanFile(next);
    if (validation) {
      setError(validation);
      return;
    }

    updatePreviewUrl(next);
    onChange(next);
    setLastExtracted(null);

    if (isOcrEnabled && onExtractData) {
      setIsScanning(true);
      setOcrHint(null);
      setScanProgress({ stage: 'Preparando lectura…', pct: 5 });
      try {
        const extracted = await extractTextFromScan(next, {
          onProgress: (p) => setScanProgress(p),
        });
        setLastExtracted(extracted);
        onExtractData(extracted);
        if (!extracted.nombre && !extracted.curp && !extracted.fechaNacimiento) {
          setOcrHint(
            'No se leyeron datos suficientes. Pulse "Visor y ajustar" para rotar, recortar el área o mejorar el contraste.',
          );
        } else {
          setOcrHint(null);
        }
      } catch (err) {
        console.warn('[Picker OCR]', err);
        setOcrHint(
          'El lector encontró un problema con esta toma. Abra "Visor y ajustar" para recortar o reintentar.',
        );
      } finally {
        setIsScanning(false);
      }
    }
  };

  const clear = () => {
    updatePreviewUrl(null);
    setError(null);
    setOcrHint(null);
    setLastExtracted(null);
    onChange(null);
    if (inputRef.current) inputRef.current.value = '';
    if (cameraRef.current) cameraRef.current.value = '';
  };

  const isPdf = file?.type === 'application/pdf' || /\.pdf$/i.test(file?.name || '');
  const canUseLiveCamera =
    typeof navigator !== 'undefined' &&
    Boolean(navigator.mediaDevices && typeof navigator.mediaDevices.getUserMedia === 'function');

  return (
    <div className={`rounded-xl border p-3.5 ${theme.border} ${theme.panelAlt}`}>
      <div className="flex items-start justify-between gap-2 mb-2.5">
        <div>
          <p className={`text-sm font-semibold ${theme.text}`}>{label}</p>
          <p className={`text-[11px] ${theme.muted}`}>{hint}</p>
        </div>
        {file && (
          <button
            type="button"
            onClick={clear}
            className={`p-1.5 rounded-lg ${theme.muted} hover:text-red-500 hover:bg-red-500/10`}
            aria-label="Quitar archivo"
            title="Quitar archivo"
          >
            <X className="w-4 h-4" strokeWidth={1.75} />
          </button>
        )}
      </div>

      {file ? (
        <div className="space-y-2.5">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => {
                setScannerMode('viewer');
                setScannerOpen(true);
              }}
              className="group relative w-24 h-16 rounded-lg border overflow-hidden shrink-0 bg-slate-900/10 hover:ring-2 hover:ring-teal-500 transition"
              title="Abrir visor ampliado"
            >
              {previewUrl ? (
                <img src={previewUrl} alt="" className="w-full h-full object-cover" />
              ) : (
                <div className={`w-full h-full flex items-center justify-center ${theme.panel}`}>
                  {isPdf ? (
                    <FileText className="w-7 h-7 text-mdc-blue" strokeWidth={1.5} />
                  ) : (
                    <ImageIcon className="w-7 h-7 text-mdc-teal" strokeWidth={1.5} />
                  )}
                </div>
              )}
              <span className="absolute inset-0 bg-slate-950/45 opacity-0 group-hover:opacity-100 transition flex items-center justify-center text-white">
                <Eye className="w-4 h-4" />
              </span>
            </button>

            <div className="min-w-0 flex-1">
              <p className={`text-xs font-semibold truncate ${theme.text}`}>{file.name}</p>
              <p className={`text-[10px] ${theme.muted}`}>
                {(file.size / 1024).toFixed(0)} KB {isPdf ? '· PDF' : '· Imagen'}
              </p>

              {isScanning ? (
                <div className="mt-1.5 space-y-1">
                  <div className="flex items-center justify-between gap-2 text-[10px] font-bold text-teal-600 dark:text-teal-400">
                    <span className="flex items-center gap-1 truncate">
                      <Loader2 className="w-3.5 h-3.5 shrink-0 animate-spin" />
                      {scanProgress.stage || 'Leyendo identificación…'}
                    </span>
                    <span className="font-mono shrink-0">{scanProgress.pct}%</span>
                  </div>
                  <div className="w-full h-1 rounded-full bg-slate-300/40 dark:bg-slate-700 overflow-hidden">
                    <div
                      className="h-full bg-teal-500 transition-[width] duration-200"
                      style={{ width: `${Math.max(10, scanProgress.pct)}%` }}
                    />
                  </div>
                </div>
              ) : (
                <div className="flex flex-wrap items-center gap-2 mt-2">
                  <button
                    type="button"
                    onClick={() => {
                      setScannerMode('viewer');
                      setScannerOpen(true);
                    }}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-teal-600/15 border border-teal-600/30 text-teal-700 dark:text-teal-300 text-[11px] font-bold hover:bg-teal-600/25 min-h-[30px]"
                  >
                    <Eye className="w-3.5 h-3.5" />
                    {isOcrEnabled ? 'Visor y ajustar' : 'Ver documento'}
                  </button>

                  {isOcrEnabled && onExtractData && (
                    <button
                      type="button"
                      onClick={() => void handleFile(file)}
                      className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border text-[11px] font-semibold min-h-[30px] ${theme.border} ${theme.text} hover:bg-slate-500/10`}
                    >
                      <RefreshCw className="w-3 h-3" />
                      Re-escanear
                    </button>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      ) : (
        <div
          className={`grid grid-cols-1 ${
            isOcrEnabled && canUseLiveCamera ? 'sm:grid-cols-3' : 'sm:grid-cols-2'
          } gap-2`}
        >
          {isOcrEnabled && canUseLiveCamera && (
            <button
              type="button"
              onClick={() => {
                setScannerMode('camera');
                setScannerOpen(true);
              }}
              className={`flex items-center justify-center gap-1.5 py-2.5 px-2 border-2 border-dashed rounded-lg text-xs sm:text-sm font-semibold min-h-[44px] hover:border-teal-500 hover:bg-teal-500/5 ${theme.border} ${theme.text}`}
            >
              <ScanLine className="w-4 h-4 text-teal-600 dark:text-teal-400 shrink-0" strokeWidth={1.75} />
              <span>Visor cámara</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => cameraRef.current?.click()}
            className={`flex items-center justify-center gap-1.5 py-2.5 px-2 border-2 border-dashed rounded-lg text-xs sm:text-sm font-semibold min-h-[44px] hover:border-mdc-teal hover:bg-mdc-teal/5 ${theme.border} ${theme.text}`}
          >
            <Camera className="w-4 h-4 text-mdc-teal shrink-0" strokeWidth={1.75} />
            <span>Tomar foto</span>
          </button>
          <button
            type="button"
            onClick={() => inputRef.current?.click()}
            className={`flex items-center justify-center gap-1.5 py-2.5 px-2 border-2 border-dashed rounded-lg text-xs sm:text-sm font-semibold min-h-[44px] hover:border-mdc-teal hover:bg-mdc-teal/5 ${theme.border} ${theme.text}`}
          >
            <Upload className="w-4 h-4 text-mdc-teal shrink-0" strokeWidth={1.75} />
            <span>Adjuntar archivo</span>
          </button>
        </div>
      )}

      <input
        ref={inputRef}
        type="file"
        accept={SCAN_ACCEPT}
        className="hidden"
        onChange={(e) => void handleFile(e.target.files?.[0])}
      />
      <input
        ref={cameraRef}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        capture="environment"
        className="hidden"
        onChange={(e) => void handleFile(e.target.files?.[0])}
      />

      {ocrHint && (
        <div className="mt-2 rounded-lg bg-amber-500/10 border border-amber-500/30 px-2.5 py-2 text-xs text-amber-800 dark:text-amber-200 flex items-center justify-between gap-2">
          <span>{ocrHint}</span>
          {file && (
            <button
              type="button"
              onClick={() => {
                setScannerMode('viewer');
                setScannerOpen(true);
              }}
              className="shrink-0 font-bold underline"
            >
              Abrir visor
            </button>
          )}
        </div>
      )}
      {error && <p className="text-xs text-red-600 mt-2">{error}</p>}

      {scannerOpen && (
        <IdDocumentScannerModal
          isOpen={scannerOpen}
          initialMode={scannerMode}
          file={file}
          theme={theme}
          initialExtracted={lastExtracted}
          onClose={() => setScannerOpen(false)}
          onApplyFileAndData={(appliedFile, appliedData) => {
            applyScannedResult(appliedFile, appliedData);
          }}
        />
      )}
    </div>
  );
}
