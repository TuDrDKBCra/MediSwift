import { useCallback, useEffect, useId, useRef, useState } from 'react';
import type { Theme } from '../../types';
import type { BrandingAsset, BrandingAssetKind, HospitalLogoEntry } from '../../types/branding';
import { BRANDING_FILE_ACCEPT, BRANDING_MAX_BYTES } from '../../types/branding';
import {
  AlertTriangle,
  Building2,
  CheckCircle,
  Image as ImageIcon,
  Loader2,
  Trash2,
  Upload,
  X,
} from '../../constants/icons';
import { Link2, Globe, GripVertical, ChevronUp, ChevronDown } from 'lucide-react';
import { useBrandingAssets } from '../../hooks/useBrandingAssets';
import { useAppConfig } from '../../hooks/useAppConfig';
import { importImageFromWeb, tryFetchFavicon } from '../../services/brandingStorageService';
import { slugifyHospitalId, validateBrandingFile } from '../../utils/brandingImageValidation';
import { isOriginLockedToSingleTenant, normalizeSwiftTenantId } from '../../utils/bootBrandingSync';
import { useTenant } from '../../hooks/useTenant';
import { BRANDING_PHASE_LOAD_NOTE } from '../../constants/brandingPhase';

interface Props {
  theme: Theme;
  isDark: boolean;
  /** Si false, no carga ni escribe (modal cerrado). */
  active: boolean;
  /** Solo administradora puede editar (Storage rules). */
  canEdit?: boolean;
}

function formatBytes(n?: number): string {
  if (n == null) return '';
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(0)} KB`;
  return `${(n / (1024 * 1024)).toFixed(1)} MB`;
}

function AssetCard({
  asset,
  theme,
  onRemove,
  onAltBlur,
  altRequired,
  onMoveUp,
  onMoveDown,
  canMoveUp,
  canMoveDown,
  hideActions,
  altReadOnly,
}: {
  asset: BrandingAsset;
  theme: Theme;
  onRemove: () => void;
  onAltBlur: (alt: string) => void;
  altRequired?: boolean;
  onMoveUp?: () => void;
  onMoveDown?: () => void;
  canMoveUp?: boolean;
  canMoveDown?: boolean;
  hideActions?: boolean;
  altReadOnly?: boolean;
}) {
  const [alt, setAlt] = useState(asset.alt);
  const altId = useId();

  // Revoke object URLs created for pending IndexedDB blobs when this card leaves.
  useEffect(() => {
    setAlt(asset.alt);
  }, [asset.alt, asset.id]);

  return (
    <li
      className={`flex flex-col sm:flex-row gap-3 p-3 rounded-xl border ${theme.border} ${theme.panelAlt}`}
    >
      <div className="flex items-start gap-3 min-w-0 flex-1">
        <div className="w-16 h-16 sm:w-20 sm:h-20 shrink-0 rounded-lg border border-slate-300 dark:border-slate-600 overflow-hidden bg-white dark:bg-slate-900 flex items-center justify-center">
          <img
            src={asset.url}
            alt={asset.alt || asset.fileName}
            className="max-w-full max-h-full object-contain"
            loading="lazy"
          />
        </div>
        <div className="min-w-0 flex-1 space-y-2">
          <p className={`text-sm font-semibold truncate ${theme.text}`} title={asset.fileName}>
            {asset.fileName}
          </p>
          <p className={`text-[11px] ${theme.muted}`}>
            {[
              asset.contentType,
              formatBytes(asset.sizeBytes),
              asset.width && asset.height ? `${asset.width}×${asset.height}px` : null,
              asset.pendingUpload || asset.source === 'local'
                ? 'pendiente de subir'
                : asset.source === 'url-ref'
                  ? 'URL'
                  : 'nube',
            ]
              .filter(Boolean)
              .join(' · ')}
          </p>
          <div>
            <label htmlFor={altId} className={`block text-[11px] font-bold uppercase tracking-wide mb-1 ${theme.muted}`}>
              Texto alternativo{altRequired ? ' *' : ''}
            </label>
            <input
              id={altId}
              type="text"
              value={alt}
              onChange={(e) => setAlt(e.target.value)}
              onBlur={() => {
                if (alt.trim() !== asset.alt) onAltBlur(alt);
              }}
              required={altRequired}
              aria-required={altRequired ? true : undefined}
              readOnly={altReadOnly}
              className={`w-full min-h-[44px] px-3 rounded-lg border text-sm ${theme.border} ${theme.panel} ${theme.text} focus:outline-none focus-visible:ring-2 focus-visible:ring-mdc-blue focus-visible:ring-offset-2 dark:focus-visible:ring-offset-slate-900`}
              placeholder={altRequired ? 'Describa el logo (obligatorio)' : 'Descripción breve de la imagen'}
            />
          </div>
        </div>
      </div>
      {!hideActions && (
      <div className="flex sm:flex-col items-center gap-1 shrink-0">
        {onMoveUp && (
          <button
            type="button"
            onClick={onMoveUp}
            disabled={!canMoveUp}
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-lg hover:bg-slate-200 dark:hover:bg-slate-700 disabled:opacity-40 focus:outline-none focus-visible:ring-2 focus-visible:ring-mdc-blue"
            aria-label="Subir en el orden"
          >
            <ChevronUp className="w-4 h-4" />
          </button>
        )}
        {onMoveDown && (
          <button
            type="button"
            onClick={onMoveDown}
            disabled={!canMoveDown}
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-lg hover:bg-slate-200 dark:hover:bg-slate-700 disabled:opacity-40 focus:outline-none focus-visible:ring-2 focus-visible:ring-mdc-blue"
            aria-label="Bajar en el orden"
          >
            <ChevronDown className="w-4 h-4" />
          </button>
        )}
        <button
          type="button"
          onClick={onRemove}
          className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-lg text-red-700 dark:text-red-300 border border-red-400/80 dark:border-red-400/70 bg-red-50/80 dark:bg-red-950/50 hover:bg-red-100 dark:hover:bg-red-900/60 focus:outline-none focus-visible:ring-2 focus-visible:ring-red-500"
          aria-label={`Eliminar ${asset.fileName}`}
        >
          <Trash2 className="w-4 h-4" strokeWidth={1.75} />
        </button>
      </div>
      )}
    </li>
  );
}

function DropZone({
  id,
  label,
  hint,
  multiple,
  theme,
  disabled,
  onFiles,
}: {
  id: string;
  label: string;
  hint: string;
  multiple?: boolean;
  theme: Theme;
  disabled?: boolean;
  onFiles: (files: FileList) => void;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragOver, setDragOver] = useState(false);

  const handleFiles = (files: FileList | null) => {
    if (!files?.length) return;
    onFiles(files);
    if (inputRef.current) inputRef.current.value = '';
  };

  return (
    <div
      onDragOver={(e) => {
        e.preventDefault();
        setDragOver(true);
      }}
      onDragLeave={() => setDragOver(false)}
      onDrop={(e) => {
        e.preventDefault();
        setDragOver(false);
        handleFiles(e.dataTransfer.files);
      }}
      className={`rounded-xl border-2 border-dashed p-4 transition focus-within:ring-2 focus-within:ring-mdc-blue focus-within:ring-offset-2 dark:focus-within:ring-offset-slate-900 ${
        dragOver
          ? 'border-mdc-teal bg-mdc-teal/10'
          : `${theme.border} ${theme.panelAlt}`
      }`}
    >
      <input
        ref={inputRef}
        id={id}
        type="file"
        accept={BRANDING_FILE_ACCEPT}
        multiple={multiple}
        className="sr-only"
        tabIndex={-1}
        disabled={disabled}
        onChange={(e) => handleFiles(e.target.files)}
      />
      <label
        htmlFor={id}
        className={`flex flex-col sm:flex-row items-center justify-center gap-3 cursor-pointer min-h-[88px] rounded-lg focus-within:outline-none ${
          disabled ? 'opacity-50 pointer-events-none' : ''
        }`}
      >
        <span className="min-h-[44px] min-w-[44px] rounded-xl bg-mdc-teal/15 text-mdc-teal flex items-center justify-center shrink-0">
          <Upload className="w-5 h-5" strokeWidth={1.75} aria-hidden />
        </span>
        <span className="text-center sm:text-left">
          <span className={`block text-sm font-bold ${theme.text}`}>{label}</span>
          <span className={`block text-xs mt-0.5 ${theme.muted}`}>{hint}</span>
          <span className={`block text-[11px] mt-1 ${theme.muted}`}>
            PNG, JPG, WebP, SVG, GIF, AVIF, ICO · máx. {(BRANDING_MAX_BYTES / (1024 * 1024)).toFixed(0)} MB
          </span>
        </span>
      </label>
      {/* Botón explícito para teclado (además del label) */}
      <div className="mt-2 flex justify-center">
        <button
          type="button"
          disabled={disabled}
          onClick={() => inputRef.current?.click()}
          className="min-h-[44px] px-4 rounded-xl border border-slate-300 dark:border-slate-600 text-sm font-bold hover:bg-slate-200 dark:hover:bg-slate-700 focus:outline-none focus:ring-2 focus:ring-mdc-blue focus:ring-offset-2 focus-visible:ring-2 focus-visible:ring-mdc-blue focus-visible:ring-offset-2 dark:focus:ring-offset-slate-900 dark:focus-visible:ring-offset-slate-900 disabled:opacity-50"
        >
          Elegir archivo{multiple ? 's' : ''}
        </button>
      </div>
    </div>
  );
}


function EmptyPlaceholderSlot({
  label,
  dimensions,
  description,
  aspectRatio = 'aspect-[3/1]',
}: {
  label: string;
  dimensions: string;
  description: string;
  aspectRatio?: string;
}) {
  return (
    <div
      className={`w-full ${aspectRatio} max-h-32 rounded-xl border-2 border-dashed border-slate-300 dark:border-slate-600 bg-slate-50/60 dark:bg-slate-900/40 flex flex-col items-center justify-center p-3 text-center select-none`}
      aria-hidden="true"
    >
      <ImageIcon className="w-5 h-5 text-slate-400 mb-1" strokeWidth={1.5} />
      <span className="text-xs font-bold text-slate-700 dark:text-slate-200">{label}</span>
      <span className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">{description}</span>
      <span className="text-[10px] text-slate-400 dark:text-slate-500 font-mono mt-0.5 tracking-tight">{dimensions}</span>
    </div>
  );
}

export function BrandingUploadsSection({ theme, active, canEdit = false }: Props) {
  const { config } = useAppConfig();
  const { activeTenant } = useTenant();
  const originLocked = isOriginLockedToSingleTenant();
  const branding = useBrandingAssets(active);
  const [busy, setBusy] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);
  const [newHospitalName, setNewHospitalName] = useState('');
  const [logoAltDraft, setLogoAltDraft] = useState<Record<string, string>>({});
  const [webUrl, setWebUrl] = useState('');
  const [webKind, setWebKind] = useState<BrandingAssetKind>('icon');
  const [webAlt, setWebAlt] = useState('');
  const [webHospitalId, setWebHospitalId] = useState('');
  const [webPreview, setWebPreview] = useState<{
    mode: 'fetched' | 'url-ref';
    previewUrl: string;
    file?: File;
    url?: string;
    message?: string;
  } | null>(null);
  const [faviconDomain, setFaviconDomain] = useState('');

  const statusId = useId();
  const hospitalNameId = useId();
  const webUrlId = useId();
  const webKindId = useId();
  const webAltId = useId();
  const webHospitalIdField = useId();

  const run = useCallback(
    async (fn: () => Promise<void>) => {
      setBusy(true);
      setLocalError(null);
      try {
        await fn();
      } catch (e) {
        const msg = e instanceof Error ? e.message : String(e);
        setLocalError(msg);
        branding.announce(msg, 'error');
      } finally {
        setBusy(false);
      }
    },
    [branding],
  );

  const handleAddHospital = () => {
    if (!canEdit) return;
    const name = newHospitalName.trim() || config.hospitalDisplayName || 'Hospital';
    const id = slugifyHospitalId(name);
    void run(async () => {
      await branding.ensureHospital(id, name);
      setNewHospitalName('');
      setLogoAltDraft((p) => ({ ...p, [id]: p[id] || `Logo de ${name}` }));
      branding.announce(`Hospital «${name}» agregado para logo.`, 'success');
    });
  };

  const hospitals: HospitalLogoEntry[] = (() => {
    const raw = branding.catalog.hospitalLogos.length > 0 ? branding.catalog.hospitalLogos : [];
    if (!originLocked) return raw;
    const normActive = normalizeSwiftTenantId(activeTenant.id);
    const matching = raw.filter(
      (h) => normalizeSwiftTenantId(h.hospitalId) === normActive,
    );
    if (matching.length > 0) return matching;
    return [
      {
        hospitalId: normActive,
        hospitalName: config.hospitalDisplayName || activeTenant.name || normActive,
        logo: null,
      },
    ];
  })();

  const handleLogoFiles = (entry: HospitalLogoEntry, files: FileList) => {
    if (!canEdit) return;
    const file = files[0];
    if (!file) return;
    const err = validateBrandingFile(file);
    if (err) {
      setLocalError(err);
      branding.announce(err, 'error');
      return;
    }
    const alt = (logoAltDraft[entry.hospitalId] || entry.logo?.alt || `Logo de ${entry.hospitalName}`).trim();
    if (!alt) {
      const msg = 'Indique el texto alternativo del logo antes de subir.';
      setLocalError(msg);
      branding.announce(msg, 'error');
      return;
    }
    void run(async () => {
      await branding.uploadLogo(entry.hospitalId, entry.hospitalName, file, alt);
    });
  };

  const handleMulti = (kind: 'icon' | 'thumbnail', files: FileList) => {
    if (!canEdit) return;
    // Validar primero para mostrar error claro
    for (const file of Array.from(files)) {
      const err = validateBrandingFile(file);
      if (err) {
        setLocalError(err);
        branding.announce(err, 'error');
        return;
      }
    }
    void run(async () => {
      await branding.uploadMulti(kind, files);
    });
  };

  const handleWebPreview = () => {
    if (!canEdit) return;
    void run(async () => {
      setWebPreview(null);
      const result = await importImageFromWeb(webUrl);
      if (!result.ok) {
        setLocalError(result.error);
        branding.announce(result.error, 'error');
        return;
      }
      if (result.mode === 'fetched') {
        setWebPreview({ mode: 'fetched', previewUrl: result.previewUrl, file: result.file });
        branding.announce('Imagen obtenida. Revise la vista previa y guarde.', 'success');
      } else {
        setWebPreview({
          mode: 'url-ref',
          previewUrl: result.previewUrl,
          url: result.url,
          message: result.message,
        });
        branding.announce(result.message, 'warning');
      }
    });
  };

  const handleWebSave = () => {
    if (!canEdit) return;
    void run(async () => {
      if (!webPreview) return;
      if (webKind === 'logo' && !webAlt.trim()) {
        throw new Error('El texto alternativo es obligatorio para logos.');
      }
      if (webPreview.mode === 'fetched' && webPreview.file) {
        if (webKind === 'logo') {
          const hid = webHospitalId || slugifyHospitalId(config.hospitalDisplayName || 'default');
          const hname =
            hospitals.find((h) => h.hospitalId === hid)?.hospitalName ||
            config.hospitalDisplayName ||
            'Hospital';
          await branding.ensureHospital(hid, hname);
          await branding.uploadLogo(hid, hname, webPreview.file, webAlt);
        } else {
          await branding.uploadMulti(webKind, [webPreview.file], webAlt || webPreview.file.name);
        }
      } else if (webPreview.mode === 'url-ref' && webPreview.url) {
        await branding.saveRemoteUrl({
          kind: webKind,
          url: webPreview.url,
          alt: webAlt || 'Imagen remota',
          hospitalId: webHospitalId || undefined,
          hospitalName: config.hospitalDisplayName,
        });
      }
      if (webPreview.previewUrl.startsWith('blob:')) URL.revokeObjectURL(webPreview.previewUrl);
      setWebPreview(null);
      setWebUrl('');
      setWebAlt('');
    });
  };


  const handleFavicon = () => {
    if (!canEdit) return;
    void run(async () => {
      const result = await tryFetchFavicon(faviconDomain);
      if (!result.ok) {
        setLocalError(result.error);
        branding.announce(result.error, 'error');
        return;
      }
      if (result.mode === 'fetched') {
        setWebKind('icon');
        setWebPreview({ mode: 'fetched', previewUrl: result.previewUrl, file: result.file });
        setWebAlt(`Favicon ${faviconDomain}`);
        branding.announce('Favicon obtenido. Revise y guarde como ícono.');
      } else {
        setWebKind('icon');
        setWebPreview({
          mode: 'url-ref',
          previewUrl: result.previewUrl,
          url: result.url,
          message: result.message,
        });
        branding.announce(result.message, 'warning');
      }
    });
  };

  const moveItem = (kind: 'icon' | 'thumbnail', index: number, dir: -1 | 1) => {
    const list = kind === 'icon' ? branding.catalog.icons : branding.catalog.thumbnails;
    const nextIdx = index + dir;
    if (nextIdx < 0 || nextIdx >= list.length) return;
    const ids = list.map((a) => a.id);
    const tmp = ids[index];
    ids[index] = ids[nextIdx];
    ids[nextIdx] = tmp;
    void branding.reorder(kind, ids);
  };

  const displayMessage = localError || branding.statusMessage;
  const displayTone: 'error' | 'warning' | 'success' | 'info' = localError
    ? 'error'
    : branding.statusTone;

  const pendingHint =
    branding.pendingCount > 0
      ? `${branding.pendingCount} archivo(s) pendiente(s) de subir a la nube.`
      : branding.persistStatus === 'merged'
        ? 'Catálogo combinado: nube + pendientes locales.'
        : null;

  const cloudHint =
    branding.cloudError === 'permission'
      ? 'Permiso denegado al leer la marca en la nube. Solo la administradora puede gestionar archivos de Storage.'
      : branding.cloudError === 'unavailable'
        ? 'La nube no está disponible. Se muestran los pendientes locales de este dispositivo.'
        : null;

  const combinedHint =
    !displayMessage && (cloudHint || pendingHint)
      ? [cloudHint, pendingHint].filter(Boolean).join(' ')
      : null;

  const bannerText = displayMessage || combinedHint;
  const bannerTone: 'error' | 'warning' | 'success' | 'info' = displayMessage
    ? displayTone
    : branding.cloudError === 'permission'
      ? 'error'
      : cloudHint || pendingHint
        ? 'warning'
        : displayTone;

  const toneClass =
    bannerTone === 'error'
      ? 'border-red-400 dark:border-red-700 bg-red-50 dark:bg-red-950/50 text-red-900 dark:text-red-100'
      : bannerTone === 'warning'
        ? 'border-amber-500 dark:border-amber-600 bg-amber-50 dark:bg-amber-950/45 text-amber-950 dark:text-amber-100'
        : bannerTone === 'success'
          ? 'border-emerald-400 dark:border-emerald-700 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-950 dark:text-emerald-100'
          : 'border-slate-300 dark:border-slate-600 bg-slate-50 dark:bg-slate-900/60 text-slate-800 dark:text-slate-100';

  return (
    <section
      className="space-y-4"
      aria-labelledby="branding-section-title"
      data-testid="branding-uploads-section"
    >
      <div className="flex items-start gap-3">
        <div className="w-10 h-10 rounded-xl bg-mdc-teal/15 text-mdc-teal flex items-center justify-center shrink-0">
          <ImageIcon className="w-5 h-5" strokeWidth={1.75} aria-hidden />
        </div>
        <div className="min-w-0">
          <h3
            id="branding-section-title"
            className="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300"
          >
            Imágenes y marca
          </h3>
          <p className={`text-xs mt-1 ${theme.muted}`}>
            Aplica a todo el hospital. Logos, íconos y miniaturas. No modifica los íconos del lanzador.
          </p>
        </div>
      </div>

      <p
        className="text-xs px-3 py-2 rounded-lg border border-slate-300 dark:border-slate-600 bg-slate-50 dark:bg-slate-900/70 text-slate-800 dark:text-slate-200"
        data-testid="branding-phase-note"
      >
        {BRANDING_PHASE_LOAD_NOTE}
      </p>

      {!canEdit && (
        <p
          className="text-xs px-3 py-2.5 rounded-xl border border-slate-400 dark:border-slate-500 bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-slate-100"
          data-testid="branding-readonly-note"
        >
          Solo la administradora puede editar la marca del hospital.
        </p>
      )}

      {bannerText && (
        <div
          id={statusId}
          role="status"
          aria-live="polite"
          aria-atomic="true"
          className={`flex flex-col sm:flex-row sm:items-start gap-2 text-xs px-3 py-2.5 rounded-xl border ${toneClass}`}
          data-testid="branding-status"
          data-tone={bannerTone}
        >
          <div className="flex items-start gap-2 min-w-0 flex-1">
            {bannerTone === 'success' ? (
              <CheckCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden />
            ) : (
              <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden />
            )}
            <span className="min-w-0">{bannerText}</span>
          </div>
          <div className="flex items-center gap-1 shrink-0">
            {canEdit && branding.pendingCount > 0 && (
              <button
                type="button"
                onClick={() => void run(async () => branding.retryPending())}
                disabled={busy || !canEdit}
                className="min-h-[44px] px-3 rounded-lg border border-current/40 text-xs font-bold hover:bg-black/5 dark:hover:bg-white/10 focus:outline-none focus-visible:ring-2 focus-visible:ring-mdc-blue disabled:opacity-50"
              >
                Reintentar subida
              </button>
            )}
            <button
              type="button"
              className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-lg hover:bg-black/5 dark:hover:bg-white/10 focus:outline-none focus-visible:ring-2 focus-visible:ring-mdc-blue"
              aria-label="Cerrar mensaje"
              onClick={() => {
                setLocalError(null);
                branding.clearStatus();
              }}
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {busy && (
        <p className={`text-[11px] flex items-center gap-1.5 ${theme.muted}`}>
          <Loader2 className="w-3.5 h-3.5 animate-spin motion-reduce:animate-none" aria-hidden />
          Procesando…
        </p>
      )}

      {/* Logos por hospital */}
      <div className={`rounded-xl border p-4 space-y-3 ${theme.border} ${theme.panel}`}>
        <div className="flex items-center gap-2">
          <Building2 className="w-4 h-4 text-mdc-blue" aria-hidden />
          <h4 className={`text-sm font-bold ${theme.text}`}>Logo del hospital</h4>
        </div>
        <p className={`text-xs ${theme.muted}`}>Identidad principal en encabezado y membrete de notas médicas e impresión.</p>

        {!originLocked && (
        <div className="flex flex-col sm:flex-row gap-2">
          <label htmlFor={hospitalNameId} className="sr-only">
            Nombre del hospital
          </label>
          <input
            id={hospitalNameId}
            type="text"
            value={newHospitalName}
            onChange={(e) => setNewHospitalName(e.target.value)}
            disabled={!canEdit}
            placeholder={config.hospitalDisplayName || 'Nombre del hospital'}
            className={`flex-1 min-h-[44px] px-3 rounded-xl border text-sm ${theme.border} ${theme.panelAlt} ${theme.text} focus:outline-none focus-visible:ring-2 focus-visible:ring-mdc-blue`}
          />
          <button
            type="button"
            onClick={handleAddHospital}
            disabled={busy || !canEdit}
            className="min-h-[44px] px-4 rounded-xl bg-mdc-navy hover:bg-mdc-blue text-white text-sm font-bold border border-slate-700/50 dark:border-white/35 focus:outline-none focus-visible:ring-2 focus-visible:ring-mdc-blue focus-visible:ring-offset-2 disabled:opacity-50"
          >
            Agregar hospital
          </button>
        </div>
        )}

        {hospitals.length === 0 && (
          <div className="space-y-2">
            <EmptyPlaceholderSlot
              label="Espacio para logo institucional"
              dimensions="Recomendado: 240×80 px (PNG/SVG)"
              description="Aparecerá en el encabezado de la app y en el membrete de notas médicas."
            />
            <p className={`text-xs ${theme.muted}`}>
              Agregue el nombre arriba y pulse «Agregar hospital» para habilitar la carga.
            </p>
          </div>
        )}

        <ul className="space-y-4">
          {hospitals.map((entry) => (
            <li key={entry.hospitalId} className="space-y-2">
              <p className={`text-xs font-bold uppercase tracking-wide ${theme.muted}`}>
                {entry.hospitalName}{' '}
                <span className="font-normal normal-case">({entry.hospitalId})</span>
              </p>
              {!entry.logo && (
                <>
                  <label
                    htmlFor={`logo-alt-${entry.hospitalId}`}
                    className={`block text-[11px] font-bold uppercase mb-1 ${theme.muted}`}
                  >
                    Texto alternativo del logo *
                  </label>
                  <input
                    id={`logo-alt-${entry.hospitalId}`}
                    type="text"
                    value={logoAltDraft[entry.hospitalId] ?? ''}
                    onChange={(e) =>
                      setLogoAltDraft((p) => ({ ...p, [entry.hospitalId]: e.target.value }))
                    }
                    required
                    aria-required="true"
                    className={`w-full min-h-[44px] px-3 rounded-lg border text-sm mb-2 ${theme.border} ${theme.panelAlt} ${theme.text} focus:outline-none focus-visible:ring-2 focus-visible:ring-mdc-blue`}
                    placeholder={`Logo de ${entry.hospitalName}`}
                  />
                </>
              )}
              {entry.logo ? (
                <AssetCard
                  asset={entry.logo}
                  theme={theme}
                  altRequired
                  hideActions={!canEdit}
                  altReadOnly={!canEdit}
                  onRemove={() =>
                    void run(async () => {
                      await branding.removeAsset('logo', entry.logo!.id, entry.hospitalId);
                    })
                  }
                  onAltBlur={(alt) =>
                    void run(async () => {
                      await branding.setAlt('logo', entry.logo!.id, alt, entry.hospitalId);
                    })
                  }
                />
              ) : (
                <div className="space-y-2">
                  <EmptyPlaceholderSlot
                    label={`Espacio para logo de ${entry.hospitalName}`}
                    dimensions="Recomendado: 240×80 px (PNG/SVG)"
                    description="Se usará en la esquina superior y en la impresión oficial."
                  />
                  <DropZone
                    id={`logo-drop-${entry.hospitalId}`}
                  label="Subir logo del hospital"
                  hint="Arrastre una imagen o pulse para elegir (un archivo)"
                  theme={theme}
                  disabled={busy || !canEdit}
                  onFiles={(files) => handleLogoFiles(entry, files)}
                  />
                </div>
              )}
              {entry.logo && (
                <DropZone
                  id={`logo-replace-${entry.hospitalId}`}
                  label="Reemplazar logo"
                  hint="Elija otra imagen para sustituir el logo actual"
                  theme={theme}
                  disabled={busy || !canEdit}
                  onFiles={(files) => handleLogoFiles(entry, files)}
                />
              )}
            </li>
          ))}
        </ul>
      </div>

      {/* Íconos */}
      <div className={`rounded-xl border p-4 space-y-3 ${theme.border} ${theme.panel}`}>
        <div className="space-y-0.5">
          <h4 className={`text-sm font-bold flex items-center gap-2 ${theme.text}`}>
            <GripVertical className="w-4 h-4 text-slate-400" aria-hidden />
            Íconos de marca
          </h4>
          <p className={`text-xs ${theme.muted}`}>Isotipo para barra lateral colapsada, widgets y notificaciones.</p>
        </div>
        <DropZone
          id="branding-icons-drop"
          label="Subir íconos"
          hint="Selección múltiple y arrastre de varios archivos a la vez"
          multiple
          theme={theme}
          disabled={busy || !canEdit}
          onFiles={(files) => handleMulti('icon', files)}
        />
        {branding.catalog.icons.length === 0 && (
          <EmptyPlaceholderSlot
            label="Sin íconos de marca cargados"
            dimensions="Recomendado: 64×64 px (cuadrado)"
            description="Espacio reservado para el menú lateral minimizado y widgets."
            aspectRatio="aspect-[4/1]"
          />
        )}
        {branding.catalog.icons.length > 0 && (
          <ul className="space-y-2" aria-label="Lista de íconos">
            {branding.catalog.icons.map((asset, i) => (
              <AssetCard
                key={asset.id}
                asset={asset}
                theme={theme}
                hideActions={!canEdit}
                altReadOnly={!canEdit}
                onRemove={() =>
                  void run(async () => {
                    await branding.removeAsset('icon', asset.id);
                  })
                }
                onAltBlur={(alt) =>
                  void run(async () => {
                    await branding.setAlt('icon', asset.id, alt);
                  })
                }
                onMoveUp={() => moveItem('icon', i, -1)}
                onMoveDown={() => moveItem('icon', i, 1)}
                canMoveUp={i > 0}
                canMoveDown={i < branding.catalog.icons.length - 1}
              />
            ))}
          </ul>
        )}
      </div>

      {/* Miniaturas */}
      <div className={`rounded-xl border p-4 space-y-3 ${theme.border} ${theme.panel}`}>
        <div className="space-y-0.5">
          <h4 className={`text-sm font-bold ${theme.text}`}>Miniaturas de apoyo</h4>
          <p className={`text-xs ${theme.muted}`}>Imágenes para tarjetas de bienvenida, portal de pacientes y reportes.</p>
        </div>
        <DropZone
          id="branding-thumbs-drop"
          label="Subir miniaturas"
          hint="Varias imágenes a la vez; útiles para vistas previas clínicas"
          multiple
          theme={theme}
          disabled={busy || !canEdit}
          onFiles={(files) => handleMulti('thumbnail', files)}
        />
        {branding.catalog.thumbnails.length === 0 && (
          <EmptyPlaceholderSlot
            label="Sin miniaturas registradas"
            dimensions="Recomendado: 320×180 px (16:9)"
            description="Espacio reservado para vistas previas de módulos y reportes."
            aspectRatio="aspect-[4/1]"
          />
        )}
        {branding.catalog.thumbnails.length > 0 && (
          <ul className="space-y-2" aria-label="Lista de miniaturas">
            {branding.catalog.thumbnails.map((asset, i) => (
              <AssetCard
                key={asset.id}
                asset={asset}
                theme={theme}
                hideActions={!canEdit}
                altReadOnly={!canEdit}
                onRemove={() =>
                  void run(async () => {
                    await branding.removeAsset('thumbnail', asset.id);
                  })
                }
                onAltBlur={(alt) =>
                  void run(async () => {
                    await branding.setAlt('thumbnail', asset.id, alt);
                  })
                }
                onMoveUp={() => moveItem('thumbnail', i, -1)}
                onMoveDown={() => moveItem('thumbnail', i, 1)}
                canMoveUp={i > 0}
                canMoveDown={i < branding.catalog.thumbnails.length - 1}
              />
            ))}
          </ul>
        )}
      </div>

      {/* Traer desde la web */}
      <div className={`rounded-xl border p-4 space-y-3 ${theme.border} ${theme.panel}`}>
        <h4 className={`text-sm font-bold flex items-center gap-2 ${theme.text}`}>
          <Link2 className="w-4 h-4 text-mdc-teal" aria-hidden />
          Traer desde la web
        </h4>
        <p className={`text-xs ${theme.muted}`}>
          Solo https. Si CORS bloquea la descarga, se guarda la URL como referencia con vista previa.
        </p>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
          <div className="sm:col-span-2">
            <label htmlFor={webUrlId} className={`block text-[11px] font-bold uppercase mb-1 ${theme.muted}`}>
              URL de la imagen
            </label>
            <input
              id={webUrlId}
              type="url"
              disabled={!canEdit}
              inputMode="url"
              value={webUrl}
              onChange={(e) => setWebUrl(e.target.value)}
              placeholder=""
              className={`w-full min-h-[44px] px-3 rounded-xl border text-sm ${theme.border} ${theme.panelAlt} ${theme.text} focus:outline-none focus-visible:ring-2 focus-visible:ring-mdc-blue`}
            />
          </div>
          <div>
            <label htmlFor={webKindId} className={`block text-[11px] font-bold uppercase mb-1 ${theme.muted}`}>Destino</label>
            <select
              id={webKindId}
              value={webKind}
              onChange={(e) => setWebKind(e.target.value as BrandingAssetKind)}
              disabled={!canEdit}
              className={`w-full min-h-[44px] px-3 rounded-xl border text-sm ${theme.border} ${theme.panelAlt} ${theme.text} focus:outline-none focus-visible:ring-2 focus-visible:ring-mdc-blue`}
            >
              <option value="logo">Logo de hospital</option>
              <option value="icon">Ícono</option>
              <option value="thumbnail">Miniatura</option>
            </select>
          </div>
          <div>
            <label htmlFor={webAltId} className={`block text-[11px] font-bold uppercase mb-1 ${theme.muted}`}>
              Texto alt{webKind === 'logo' ? ' *' : ''}
            </label>
            <input
              id={webAltId}
              type="text"
              value={webAlt}
              onChange={(e) => setWebAlt(e.target.value)}
              disabled={!canEdit}
              required={webKind === 'logo'}
              aria-required={webKind === 'logo' ? true : undefined}
              className={`w-full min-h-[44px] px-3 rounded-xl border text-sm ${theme.border} ${theme.panelAlt} ${theme.text} focus:outline-none focus-visible:ring-2 focus-visible:ring-mdc-blue`}
              placeholder=""
            />
          </div>
          {webKind === 'logo' && hospitals.length > 0 && (
            <div className="sm:col-span-2">
              <label htmlFor={webHospitalIdField} className={`block text-[11px] font-bold uppercase mb-1 ${theme.muted}`}>
                Hospital destino
              </label>
              <select
                id={webHospitalIdField}
                value={webHospitalId}
                onChange={(e) => setWebHospitalId(e.target.value)}
                disabled={!canEdit}
                className={`w-full min-h-[44px] px-3 rounded-xl border text-sm ${theme.border} ${theme.panelAlt} ${theme.text} focus:outline-none focus-visible:ring-2 focus-visible:ring-mdc-blue`}
              >
                <option value="">— Seleccione —</option>
                {hospitals.map((h) => (
                  <option key={h.hospitalId} value={h.hospitalId}>
                    {h.hospitalName}
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={handleWebPreview}
            disabled={busy || !canEdit || !webUrl.trim()}
            className="min-h-[44px] px-4 rounded-xl border border-slate-300 dark:border-slate-600 text-sm font-bold hover:bg-slate-200 dark:hover:bg-slate-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-mdc-blue disabled:opacity-50"
          >
            Vista previa
          </button>
          <button
            type="button"
            onClick={handleWebSave}
            disabled={busy || !canEdit || !webPreview}
            className="min-h-[44px] px-4 rounded-xl bg-mdc-teal hover:bg-teal-600 text-white text-sm font-bold border border-teal-800/50 dark:border-white/40 focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-400 disabled:opacity-50"
          >
            Guardar imagen
          </button>
        </div>
        {webPreview && (
          <div className={`p-3 rounded-xl border ${theme.border} ${theme.panelAlt} space-y-2`}>
            <p className={`text-xs font-bold ${theme.text}`}>
              Vista previa {webPreview.mode === 'url-ref' ? '(referencia URL)' : '(descargada)'}
            </p>
            {webPreview.message && (
              <p
                className="flex items-start gap-2 text-xs px-2.5 py-2 rounded-lg border border-amber-500 dark:border-amber-600 bg-amber-50 dark:bg-amber-950/45 text-amber-950 dark:text-amber-100"
              >
                <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" aria-hidden />
                <span>{webPreview.message}</span>
              </p>
            )}
            <img
              src={webPreview.previewUrl}
              alt={webAlt || 'Vista previa desde la web'}
              className="max-h-32 max-w-full object-contain rounded-lg border border-slate-200 dark:border-slate-700 bg-white"
            />
          </div>
        )}

        {/* Favicon opcional */}
        <div className={`pt-3 border-t ${theme.border} space-y-2`}>
          <div className="space-y-0.5">
            <h5 className={`text-xs font-bold uppercase tracking-wide flex items-center gap-1.5 ${theme.muted}`}>
              <Globe className="w-3.5 h-3.5" aria-hidden />
              Favicon del navegador
            </h5>
            <p className={`text-xs ${theme.muted}`}>Micro-ícono para la pestaña del navegador, accesos directos y marcadores.</p>
          </div>
          <EmptyPlaceholderSlot
            label="Espacio para Favicon"
            dimensions="Recomendado: 32×32 o 48×48 px (ICO/PNG)"
            description="Micro-ícono visible en la pestaña del navegador junto al título."
            aspectRatio="aspect-[5/1]"
          />
          <div className="flex flex-col sm:flex-row gap-2">
            <input
              type="text"
              value={faviconDomain}
              onChange={(e) => setFaviconDomain(e.target.value)}
              disabled={!canEdit}
              placeholder=""
              className={`flex-1 min-h-[44px] px-3 rounded-xl border text-sm ${theme.border} ${theme.panelAlt} ${theme.text} focus:outline-none focus-visible:ring-2 focus-visible:ring-mdc-blue`}
              aria-label="Dominio para favicon"
            />
            <button
              type="button"
              onClick={handleFavicon}
              disabled={busy || !canEdit || !faviconDomain.trim()}
              aria-disabled={busy || !canEdit || !faviconDomain.trim()}
              className="min-h-[44px] px-4 rounded-xl border border-slate-400 dark:border-slate-500 text-sm font-bold text-slate-900 dark:text-white bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-mdc-blue disabled:opacity-45 disabled:text-slate-500 dark:disabled:text-slate-500"
            >
              Buscar favicon
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
