import { useRef, useState } from 'react';
import type { Theme } from '../types';
import { Upload, X, FileText, Image as ImageIcon, Sparkles } from '../constants/icons';
import { SCAN_ACCEPT, validateScanFile } from '../utils/patientDocuments';
import { extractTextFromScan } from '../utils/imageOcr';
import type { ExtractedIdData } from '../utils/ineOcrParser';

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
  const [error, setError] = useState<string | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [isScanning, setIsScanning] = useState(false);
  const cameraRef = useRef<HTMLInputElement>(null);
  const [ocrHint, setOcrHint] = useState<string | null>(null);

  const handleFile = async (next: File | undefined) => {
    setError(null);
    if (!next) return;
    const validation = validateScanFile(next);
    if (validation) {
      setError(validation);
      return;
    }
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    const url = next.type.startsWith('image/') ? URL.createObjectURL(next) : null;
    setPreviewUrl(url);
    onChange(next);

    if (isOcrEnabled && onExtractData) {
      setIsScanning(true);
      setOcrHint(null);
      try {
        const extracted = await extractTextFromScan(next);
        onExtractData(extracted);
        if (!extracted.nombre && !extracted.curp && !extracted.fechaNacimiento) {
          setOcrHint(
            next.type === 'application/pdf'
              ? 'Para extraer datos use una foto de la INE (frente), no un PDF.'
              : 'No se leyeron datos. Tome la foto de frente, con buena luz y sin reflejos.',
          );
        } else {
          setOcrHint(null);
        }
      } catch {
        setOcrHint('No se pudo leer la identificación. Intente otra foto.');
      } finally {
        setIsScanning(false);
      }
    }
  };

  const clear = () => {
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    setPreviewUrl(null);
    setError(null);
    onChange(null);
    if (inputRef.current) inputRef.current.value = '';
  };

  const isPdf = file?.type === 'application/pdf';

  return (
    <div className={`rounded-xl border p-3 ${theme.border} ${theme.panelAlt}`}>
      <div className="flex items-start justify-between gap-2 mb-2">
        <div>
          <p className={`text-sm font-semibold ${theme.text}`}>{label}</p>
          <p className={`text-[11px] ${theme.muted}`}>{hint}</p>
        </div>
        {file && (
          <button type="button" onClick={clear} className={`p-1 rounded ${theme.muted} hover:text-red-500`} aria-label="Quitar archivo">
            <X className="w-4 h-4" strokeWidth={1.75} />
          </button>
        )}
      </div>

      {file ? (
        <div className="flex items-center gap-3">
          {previewUrl ? (
            <img src={previewUrl} alt="" className="w-16 h-16 object-cover rounded-lg border" />
          ) : (
            <div className={`w-16 h-16 rounded-lg border flex items-center justify-center ${theme.panel}`}>
              {isPdf ? (
                <FileText className="w-7 h-7 text-mdc-blue" strokeWidth={1.5} />
              ) : (
                <ImageIcon className="w-7 h-7 text-mdc-teal" strokeWidth={1.5} />
              )}
            </div>
          )}
          <div className="min-w-0 flex-1">
            <p className={`text-xs font-medium truncate ${theme.text}`}>{file.name}</p>
            <p className={`text-[10px] ${theme.muted}`}>{(file.size / 1024).toFixed(0)} KB</p>
            {isScanning && (
              <div className="flex items-center gap-1.5 text-[10px] font-bold text-teal-600 dark:text-teal-400 mt-1 animate-pulse">
                <Sparkles className="w-3.5 h-3.5" />
                <span>Extrayendo datos de la identificación…</span>
              </div>
            )}
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => cameraRef.current?.click()}
            className={`flex items-center justify-center gap-2 py-3 border-2 border-dashed rounded-lg text-sm font-semibold min-h-[44px] hover:border-mdc-teal hover:bg-mdc-teal/5 ${theme.border} ${theme.text}`}
          >
            <Sparkles className="w-4 h-4 text-mdc-teal" strokeWidth={1.75} />
            Tomar foto
          </button>
          <button
            type="button"
            onClick={() => inputRef.current?.click()}
            className={`flex items-center justify-center gap-2 py-3 border-2 border-dashed rounded-lg text-sm font-semibold min-h-[44px] hover:border-mdc-teal hover:bg-mdc-teal/5 ${theme.border} ${theme.text}`}
          >
            <Upload className="w-4 h-4 text-mdc-teal" strokeWidth={1.75} />
            Adjuntar archivo
          </button>
        </div>
      )}

      {file && isOcrEnabled && onExtractData && !isScanning && (
        <button
          type="button"
          onClick={() => void handleFile(file)}
          className="mt-2 text-xs font-bold text-mdc-teal"
        >
          Volver a extraer datos
        </button>
      )}

      <input
        ref={inputRef}
        type="file"
        accept={SCAN_ACCEPT}
        className="hidden"
        onChange={(e) => handleFile(e.target.files?.[0])}
      />
      <input
        ref={cameraRef}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        capture="environment"
        className="hidden"
        onChange={(e) => handleFile(e.target.files?.[0])}
      />

      {ocrHint && <p className="text-xs text-amber-700 dark:text-amber-300 mt-2">{ocrHint}</p>}
      {error && <p className="text-xs text-red-600 mt-2">{error}</p>}
    </div>
  );
}