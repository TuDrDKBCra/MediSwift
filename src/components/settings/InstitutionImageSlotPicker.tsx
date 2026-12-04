import { useState } from 'react';
import { Upload, Clipboard, RotateCcw, Loader2, Globe, Smartphone, Image as ImageIcon } from 'lucide-react';
import type { Theme } from '../../types';
import {
  uploadInstitutionBrandAsset,
  type InstitutionBrandSlot,
  type UploadedBrandAssetResult,
} from '../../services/institutionIconsService';
import { cleanImageSource, pasteImageOrUrlFromClipboard } from '../../utils/imageInputHelper';

interface Props {
  theme: Theme;
  institutionId: string;
  slot: InstitutionBrandSlot;
  title: string;
  description: string;
  value: string;
  fallbackPreview?: string;
  hospitalName?: string;
  compact?: boolean;
  onChange: (result: UploadedBrandAssetResult) => void;
  onClear?: () => void;
  onNotify?: (msg: string, type: 'success' | 'error' | 'warning') => void;
}

export function InstitutionImageSlotPicker({
  theme,
  institutionId,
  slot,
  title,
  description,
  value,
  fallbackPreview,
  hospitalName,
  compact = false,
  onChange,
  onClear,
  onNotify,
}: Props) {
  const [uploading, setUploading] = useState(false);

  const previewSrc = value.trim() || fallbackPreview || '';
  const isCustom = Boolean(value.trim());

  const processInput = async (input: File | string) => {
    if (typeof input !== 'string' && input.size > 2 * 1024 * 1024) {
      onNotify?.('El archivo supera los 2 MB. Elige una imagen más ligera.', 'error');
      return;
    }
    setUploading(true);
    try {
      const targetId = institutionId.trim() || 'clinica';
      const result = await uploadInstitutionBrandAsset(targetId, slot, input);
      onChange(result);
      onNotify?.(
        result.storedInCloud
          ? `${title}: imagen guardada en la nube y optimizada.`
          : `${title}: imagen cargada y lista para guardar.`,
        'success',
      );
    } catch (err) {
      onNotify?.(err instanceof Error ? err.message : 'No se pudo procesar la imagen.', 'error');
    } finally {
      setUploading(false);
    }
  };

  const handlePaste = async () => {
    const res = await pasteImageOrUrlFromClipboard();
    if (!res?.value) {
      onNotify?.('No se detectó ninguna imagen o enlace en el portapapeles.', 'warning');
      return;
    }
    if (res.value.startsWith('data:image/')) {
      await processInput(res.value);
    } else {
      onChange({ url: res.value, storedInCloud: res.value.startsWith('https://') });
      onNotify?.(`${title}: enlace asignado.`, 'success');
    }
  };

  return (
    <div
      className={`rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/50 ${
        compact ? 'p-3 space-y-2' : 'p-3.5 space-y-2.5'
      }`}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="text-[11px] font-bold uppercase tracking-wider text-slate-700 dark:text-slate-200 flex items-center gap-1.5">
            {slot === 'favicon' ? (
              <Globe className="w-3.5 h-3.5 text-sky-600 shrink-0" aria-hidden />
            ) : slot === 'appIcon' ? (
              <Smartphone className="w-3.5 h-3.5 text-emerald-600 shrink-0" aria-hidden />
            ) : (
              <ImageIcon className="w-3.5 h-3.5 text-indigo-600 shrink-0" aria-hidden />
            )}
            <span>{title}</span>
          </div>
          <p className={`text-[11px] mt-0.5 ${theme.muted}`}>{description}</p>
        </div>

        {/* Vista previa contextual */}
        {slot === 'favicon' ? (
          <div
            className="shrink-0 flex items-center gap-1.5 px-2.5 py-1 rounded-t-lg border border-b-0 border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 shadow-2xs max-w-[140px]"
            title="Vista previa en pestaña del navegador"
          >
            {previewSrc ? (
              <img src={previewSrc} alt="Icono pestaña" className="w-4 h-4 object-contain shrink-0 rounded-xs" />
            ) : (
              <Globe className="w-3.5 h-3.5 text-slate-400 shrink-0" aria-hidden />
            )}
            <span className="text-[10px] font-semibold text-slate-700 dark:text-slate-200 truncate">
              {hospitalName || 'Pestaña web'}
            </span>
          </div>
        ) : slot === 'appIcon' ? (
          <div className="shrink-0 flex flex-col items-center gap-0.5" title="Vista previa de icono de escritorio / celular">
            <div className="w-11 h-11 rounded-2xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 shadow-sm flex items-center justify-center overflow-hidden p-1">
              {previewSrc ? (
                <img src={previewSrc} alt="Icono de app" className="w-full h-full object-contain rounded-xl" />
              ) : (
                <Smartphone className="w-5 h-5 text-slate-400" aria-hidden />
              )}
            </div>
            <span className="text-[9px] font-semibold text-slate-500 dark:text-slate-400 max-w-[60px] truncate">
              {hospitalName || 'Web App'}
            </span>
          </div>
        ) : (
          <div className="shrink-0 h-10 min-w-[76px] max-w-[140px] px-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 flex items-center justify-center overflow-hidden">
            {previewSrc ? (
              <img src={previewSrc} alt="Logotipo" className="h-8 max-w-full object-contain" />
            ) : (
              <ImageIcon className="w-4 h-4 text-slate-400" aria-hidden />
            )}
          </div>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-1.5">
        <label className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-sky-600 hover:bg-sky-700 text-white text-[11px] font-bold cursor-pointer transition shadow-2xs">
          {uploading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Upload className="w-3.5 h-3.5" />}
          <span>{uploading ? 'Procesando…' : 'Subir archivo'}</span>
          <input
            type="file"
            accept="image/png,image/svg+xml,image/jpeg,image/webp,image/x-icon,.png,.svg,.jpg,.jpeg,.webp,.ico"
            className="hidden"
            disabled={uploading}
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) void processInput(f);
              e.target.value = '';
            }}
          />
        </label>

        <button
          type="button"
          disabled={uploading}
          onClick={() => void handlePaste()}
          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-200 dark:bg-slate-700 hover:bg-slate-300 dark:hover:bg-slate-600 text-slate-800 dark:text-slate-100 text-[11px] font-bold cursor-pointer transition"
          title="Pegar imagen o enlace desde portapapeles"
        >
          <Clipboard className="w-3.5 h-3.5" />
          <span>Pegar</span>
        </button>

        {isCustom && onClear && (
          <button
            type="button"
            disabled={uploading}
            onClick={onClear}
            className="inline-flex items-center gap-1 px-2 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300 text-[11px] font-semibold cursor-pointer transition"
          >
            <RotateCcw className="w-3 h-3" />
            <span>Quitar</span>
          </button>
        )}
      </div>

      <input
        type="text"
        value={value.startsWith('data:') ? 'Imagen cargada (optimizada)' : value}
        onChange={(e) => {
          const cleaned = cleanImageSource(e.target.value);
          onChange({ url: cleaned, storedInCloud: cleaned.startsWith('https://') });
        }}
        placeholder="O pega un enlace directo (https://...)"
        className={`w-full px-2.5 py-1.5 border rounded-lg text-[11px] font-mono ${theme.input}`}
      />
    </div>
  );
}
