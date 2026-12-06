import { useEffect, useRef } from 'react';
import {
  Search,
  Heart,
  SunMedium,
  RotateCw,
  Maximize2,
  Columns,
  Link2,
  Download,
  RotateCcw,
} from 'lucide-react';

interface PacsToolsPopoverProps {
  open: boolean;
  onClose: () => void;
  activeTool: 'wl' | 'pan' | 'zoom' | 'magnify' | 'ruler' | 'ctr';
  onSelectMagnify: () => void;
  onActivateCtr: () => void;
  isInverted: boolean;
  onToggleInvert: () => void;
  onRotate: () => void;
  onFit: () => void;
  viewMode: 'single' | 'dual';
  onToggleViewMode: () => void;
  syncViewports: boolean;
  onToggleSyncViewports: () => void;
  hasPatientStudy: boolean;
  onDownloadCapture: () => void;
  onReset: () => void;
  triggerRef?: React.RefObject<HTMLButtonElement | null>;
}

const FOCUS_BTN =
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 disabled:opacity-50 disabled:cursor-not-allowed';

/** Popover de herramientas secundarias reales del visor PACS, anclado sobre el dock inferior. */
export function PacsToolsPopover({
  open,
  onClose,
  activeTool,
  onSelectMagnify,
  onActivateCtr,
  isInverted,
  onToggleInvert,
  onRotate,
  onFit,
  viewMode,
  onToggleViewMode,
  syncViewports,
  onToggleSyncViewports,
  hasPatientStudy,
  onDownloadCapture,
  onReset,
  triggerRef,
}: PacsToolsPopoverProps) {
  const popoverRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (e: MouseEvent) => {
      const target = e.target as Node;
      if (
        popoverRef.current &&
        !popoverRef.current.contains(target) &&
        (!triggerRef?.current || !triggerRef.current.contains(target))
      ) {
        onClose();
      }
    };
    document.addEventListener('mousedown', onPointerDown);
    return () => document.removeEventListener('mousedown', onPointerDown);
  }, [open, onClose, triggerRef]);

  if (!open) return null;

  return (
    <div
      ref={popoverRef}
      role="dialog"
      aria-label="Herramientas avanzadas del visor"
      style={{
        backgroundColor: 'rgba(15, 23, 42, 0.96)',
        backdropFilter: 'blur(12px)',
      }}
      className="absolute bottom-full mb-2.5 right-0 w-72 max-w-[calc(100vw-1rem)] rounded-2xl border border-white/15 p-3 shadow-2xl space-y-2 z-40"
    >
      <div className="flex items-center justify-between text-xs text-slate-400 px-1 pb-1 border-b border-white/10">
        <span className="font-semibold uppercase tracking-wider">Herramientas de imagen</span>
      </div>

      <div className="grid grid-cols-2 gap-1.5">
        <button
          type="button"
          onClick={() => {
            onSelectMagnify();
            onClose();
          }}
          className={`flex items-center gap-2 px-3 py-2 min-h-[44px] rounded-xl border text-xs font-medium transition cursor-pointer ${FOCUS_BTN} ${
            activeTool === 'magnify'
              ? 'bg-sky-500/20 border-sky-400/40 text-sky-200 font-semibold'
              : 'bg-white/5 hover:bg-white/10 border-white/10 text-slate-200'
          }`}
          title="Lupa radiológica 2.5x para detalles sutiles"
        >
          <Search className="w-4 h-4 text-sky-400 shrink-0" />
          <span>Lupa 2.5x</span>
        </button>

        <button
          type="button"
          onClick={() => {
            onActivateCtr();
            onClose();
          }}
          className={`flex items-center gap-2 px-3 py-2 min-h-[44px] rounded-xl border text-xs font-medium transition cursor-pointer ${FOCUS_BTN} ${
            activeTool === 'ctr'
              ? 'bg-amber-500/20 border-amber-400/40 text-amber-200 font-semibold'
              : 'bg-white/5 hover:bg-white/10 border-white/10 text-slate-200'
          }`}
          title="Medición del Índice Cardiotorácico (Diámetro cardiaco / torácico)"
        >
          <Heart className="w-4 h-4 text-amber-400 shrink-0" />
          <span>Medir ICT</span>
        </button>

        <button
          type="button"
          onClick={onToggleInvert}
          className={`flex items-center gap-2 px-3 py-2 min-h-[44px] rounded-xl border text-xs font-medium transition cursor-pointer ${FOCUS_BTN} ${
            isInverted
              ? 'bg-amber-500/20 border-amber-400/40 text-amber-200 font-semibold'
              : 'bg-white/5 hover:bg-white/10 border-white/10 text-slate-200'
          }`}
          title="Invertir escala de grises (Positivo / Negativo)"
        >
          <SunMedium className="w-4 h-4 text-amber-300 shrink-0" />
          <span>Invertir LUT</span>
        </button>

        <button
          type="button"
          onClick={onRotate}
          className={`flex items-center gap-2 px-3 py-2 min-h-[44px] rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-medium text-slate-200 transition cursor-pointer ${FOCUS_BTN}`}
          title="Rotar imagen 90 grados"
        >
          <RotateCw className="w-4 h-4 text-slate-300 shrink-0" />
          <span>Rotar 90°</span>
        </button>

        <button
          type="button"
          onClick={() => {
            onFit();
            onClose();
          }}
          className={`flex items-center gap-2 px-3 py-2 min-h-[44px] rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-medium text-slate-200 transition cursor-pointer ${FOCUS_BTN}`}
          title="Ajustar imagen al tamaño del lienzo"
        >
          <Maximize2 className="w-4 h-4 text-slate-300 shrink-0" />
          <span>Ajustar</span>
        </button>

        <button
          type="button"
          onClick={() => {
            onToggleViewMode();
            onClose();
          }}
          className={`flex items-center gap-2 px-3 py-2 min-h-[44px] rounded-xl border text-xs font-medium transition cursor-pointer ${FOCUS_BTN} ${
            viewMode === 'dual'
              ? 'bg-sky-500/20 border-sky-400/40 text-sky-200 font-semibold'
              : 'bg-white/5 hover:bg-white/10 border-white/10 text-slate-200'
          }`}
          title="Alternar comparativa lado a lado con Atlas de Referencia"
        >
          <Columns className="w-4 h-4 text-sky-400 shrink-0" />
          <span>{viewMode === 'dual' ? 'Placa Única' : 'Atlas Dual'}</span>
        </button>

        {viewMode === 'dual' && (
          <button
            type="button"
            onClick={onToggleSyncViewports}
            className={`col-span-2 flex items-center justify-between px-3 py-2 min-h-[44px] rounded-xl border text-xs font-medium transition cursor-pointer ${FOCUS_BTN} ${
              syncViewports
                ? 'bg-sky-500/20 border-sky-400/40 text-sky-200 font-semibold'
                : 'bg-white/5 hover:bg-white/10 border-white/10 text-slate-300'
            }`}
            title="Sincronizar zoom y desplazamiento entre ambos visores"
          >
            <span className="flex items-center gap-2">
              <Link2 className="w-4 h-4 text-sky-400 shrink-0" />
              <span>Sincronizar visores</span>
            </span>
            <span className="uppercase text-[11px]">{syncViewports ? 'Activo' : 'Off'}</span>
          </button>
        )}

        <button
          type="button"
          disabled={!hasPatientStudy}
          onClick={() => {
            onDownloadCapture();
            onClose();
          }}
          className={`flex items-center gap-2 px-3 py-2 min-h-[44px] rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-medium text-slate-200 transition cursor-pointer ${FOCUS_BTN}`}
          title="Descargar captura PNG del lienzo"
        >
          <Download className="w-4 h-4 text-teal-400 shrink-0" />
          <span>Captura PNG</span>
        </button>

        <button
          type="button"
          onClick={() => {
            onReset();
            onClose();
          }}
          className={`flex items-center gap-2 px-3 py-2 min-h-[44px] rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-medium text-slate-200 transition cursor-pointer ${FOCUS_BTN}`}
          title="Restablecer ventana, zoom, rotación y mediciones"
        >
          <RotateCcw className="w-4 h-4 text-slate-300 shrink-0" />
          <span>Restablecer</span>
        </button>
      </div>
    </div>
  );
}
