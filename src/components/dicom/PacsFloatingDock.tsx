import { useRef } from 'react';
import {
  Contrast,
  ZoomIn,
  Move,
  Ruler,
  Sliders,
  Play,
  Pause,
  SkipBack,
  SkipForward,
} from 'lucide-react';
import { PACS_WINDOW_PRESETS } from './pacsPresets';
import { PacsToolsPopover } from './PacsToolsPopover';

interface PacsFloatingDockProps {
  activeTool: 'wl' | 'pan' | 'zoom' | 'magnify' | 'ruler' | 'ctr';
  onSelectTool: (tool: 'wl' | 'pan' | 'zoom' | 'magnify' | 'ruler' | 'ctr') => void;
  onActivateCtr: () => void;
  isToolsOpen: boolean;
  onToggleTools: () => void;
  onCloseTools: () => void;
  windowWidth: number;
  windowCenter: number;
  isInverted: boolean;
  onToggleInvert: () => void;
  onApplyPreset: (wc: number, ww: number, invert: boolean) => void;
  onRotate: () => void;
  onFit: () => void;
  viewMode: 'single' | 'dual';
  onToggleViewMode: () => void;
  syncViewports: boolean;
  onToggleSyncViewports: () => void;
  hasPatientStudy: boolean;
  onDownloadCapture: () => void;
  onReset: () => void;
  totalSlices: number;
  currentSliceIndex: number;
  sliceLocation?: number;
  onGoToSlice: (idx: number) => void;
  onPrevSlice: () => void;
  onNextSlice: () => void;
  isPlayingCine: boolean;
  onToggleCine: () => void;
  cineFps: number;
  onChangeCineFps: (fps: number) => void;
}

const FOCUS_BTN =
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 disabled:opacity-50 disabled:cursor-not-allowed';

/** Dock flotante Obsidian de 2 niveles centrado en la base del lienzo DICOM. */
export function PacsFloatingDock({
  activeTool,
  onSelectTool,
  onActivateCtr,
  isToolsOpen,
  onToggleTools,
  onCloseTools,
  windowWidth,
  windowCenter,
  isInverted,
  onToggleInvert,
  onApplyPreset,
  onRotate,
  onFit,
  viewMode,
  onToggleViewMode,
  syncViewports,
  onToggleSyncViewports,
  hasPatientStudy,
  onDownloadCapture,
  onReset,
  totalSlices,
  currentSliceIndex,
  sliceLocation,
  onGoToSlice,
  onPrevSlice,
  onNextSlice,
  isPlayingCine,
  onToggleCine,
  cineFps,
  onChangeCineFps,
}: PacsFloatingDockProps) {
  const toolsTriggerRef = useRef<HTMLButtonElement>(null);

  const secondaryActive =
    activeTool === 'magnify' || activeTool === 'ctr' || isInverted || isToolsOpen;

  const primaryTools: {
    id: 'wl' | 'zoom' | 'pan' | 'ruler';
    label: string;
    icon: typeof Contrast;
    title: string;
  }[] = [
    {
      id: 'wl',
      label: 'W/L',
      icon: Contrast,
      title: 'Ajustar Ventana: Contraste y Brillo (arrastrar)',
    },
    {
      id: 'zoom',
      label: 'Zoom',
      icon: ZoomIn,
      title: 'Acercar o alejar imagen (arrastrar)',
    },
    {
      id: 'pan',
      label: 'Mover',
      icon: Move,
      title: 'Desplazar imagen en el lienzo',
    },
    {
      id: 'ruler',
      label: 'Regla',
      icon: Ruler,
      title: 'Caliper milimétrico / píxel',
    },
  ];

  return (
    <div
      style={{
        backgroundColor: 'rgba(15, 23, 42, 0.88)',
        backdropFilter: 'blur(12px)',
      }}
      className="relative w-auto max-w-[calc(100vw-1rem)] rounded-2xl border border-white/15 px-2.5 py-2 shadow-2xl flex flex-col gap-2 pointer-events-auto"
    >
      <PacsToolsPopover
        open={isToolsOpen}
        onClose={() => {
          onCloseTools();
          toolsTriggerRef.current?.focus();
        }}
        activeTool={activeTool}
        onSelectMagnify={() => onSelectTool('magnify')}
        onActivateCtr={onActivateCtr}
        isInverted={isInverted}
        onToggleInvert={onToggleInvert}
        onRotate={onRotate}
        onFit={onFit}
        viewMode={viewMode}
        onToggleViewMode={onToggleViewMode}
        syncViewports={syncViewports}
        onToggleSyncViewports={onToggleSyncViewports}
        hasPatientStudy={hasPatientStudy}
        onDownloadCapture={onDownloadCapture}
        onReset={onReset}
        triggerRef={toolsTriggerRef}
      />

      {/* Nivel Contextual: Cine/Cortes (si multicorte) + Ventanas rápidas W/L */}
      <div className="flex flex-col gap-1.5 border-b border-white/10 pb-1.5">
        {totalSlices > 1 && (
          <div className="flex items-center gap-2 text-xs text-slate-200">
            <button
              type="button"
              onClick={onPrevSlice}
              className={`p-1.5 min-h-[36px] min-w-[36px] rounded-lg bg-white/5 hover:bg-white/15 text-slate-200 flex items-center justify-center cursor-pointer ${FOCUS_BTN}`}
              title="Corte anterior"
              aria-label="Corte anterior"
            >
              <SkipBack className="w-3.5 h-3.5" />
            </button>

            <button
              type="button"
              onClick={onToggleCine}
              className={`inline-flex items-center gap-1 px-2.5 py-1 min-h-[36px] rounded-lg text-xs font-medium transition cursor-pointer shrink-0 ${FOCUS_BTN} ${
                isPlayingCine
                  ? 'bg-amber-400 text-slate-950 font-semibold'
                  : 'bg-white/10 hover:bg-white/15 text-sky-300'
              }`}
              title={isPlayingCine ? 'Pausar cine' : 'Reproducir cortes (Cine)'}
            >
              {isPlayingCine ? (
                <Pause className="w-3.5 h-3.5" />
              ) : (
                <Play className="w-3.5 h-3.5" />
              )}
              <span>{isPlayingCine ? 'Pausa' : 'Cine'}</span>
            </button>

            <input
              type="range"
              aria-label="Selector de corte"
              min={0}
              max={totalSlices - 1}
              value={currentSliceIndex}
              onChange={(e) => onGoToSlice(Number(e.target.value))}
              className="flex-1 min-w-[88px] accent-sky-400 cursor-pointer h-1.5 bg-slate-700 rounded-lg"
            />

            <span className="tabular-nums text-xs text-slate-300 shrink-0">
              {currentSliceIndex + 1}/{totalSlices}
              {sliceLocation !== undefined ? ` · ${sliceLocation.toFixed(1)}mm` : ''}
            </span>

            <select
              aria-label="Velocidad cine FPS"
              value={cineFps}
              onChange={(e) => onChangeCineFps(Number(e.target.value))}
              className={`min-h-[36px] bg-[#090D16] text-slate-200 text-xs rounded-lg px-2 border border-white/15 tabular-nums ${FOCUS_BTN}`}
            >
              <option value={5}>5 fps</option>
              <option value={10}>10 fps</option>
              <option value={15}>15 fps</option>
              <option value={20}>20 fps</option>
            </select>

            <button
              type="button"
              onClick={onNextSlice}
              className={`p-1.5 min-h-[36px] min-w-[36px] rounded-lg bg-white/5 hover:bg-white/15 text-slate-200 flex items-center justify-center cursor-pointer ${FOCUS_BTN}`}
              title="Corte siguiente"
              aria-label="Corte siguiente"
            >
              <SkipForward className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        <div className="flex items-center gap-1 overflow-x-auto">
          {PACS_WINDOW_PRESETS.map((preset) => {
            const isPresetActive =
              !isInverted &&
              Math.round(windowCenter) === preset.wc &&
              Math.round(windowWidth) === preset.ww;
            return (
              <button
                key={preset.id}
                type="button"
                onClick={() => onApplyPreset(preset.wc, preset.ww, preset.invert)}
                title={preset.title}
                className={`px-2.5 py-1 min-h-[32px] rounded-lg text-xs font-medium whitespace-nowrap transition cursor-pointer shrink-0 ${FOCUS_BTN} ${
                  isPresetActive
                    ? 'bg-sky-500/20 text-sky-200 border border-sky-400/35'
                    : 'text-slate-300 hover:text-white hover:bg-white/10 border border-transparent'
                }`}
              >
                {preset.shortLabel}
              </button>
            );
          })}
        </div>
      </div>

      {/* Nivel Principal: 5 herramientas core */}
      <div className="flex items-center justify-center gap-1 sm:gap-1.5">
        {primaryTools.map((tool) => {
          const Icon = tool.icon;
          const active = activeTool === tool.id;
          return (
            <button
              key={tool.id}
              type="button"
              onClick={() => onSelectTool(tool.id)}
              title={tool.title}
              aria-pressed={active}
              className={`inline-flex items-center justify-center gap-1.5 px-2.5 sm:px-3.5 py-2 min-h-[44px] rounded-xl text-xs sm:text-sm font-medium transition cursor-pointer shrink-0 ${FOCUS_BTN} ${
                active
                  ? 'bg-sky-500 text-slate-950 font-semibold'
                  : 'text-slate-200 hover:bg-white/10 hover:text-white'
              }`}
            >
              <Icon className="w-4 h-4 shrink-0" />
              <span>{tool.label}</span>
            </button>
          );
        })}

        <div className="w-px h-6 bg-white/10 mx-0.5 shrink-0" />

        <button
          ref={toolsTriggerRef}
          type="button"
          onClick={onToggleTools}
          aria-expanded={isToolsOpen}
          aria-haspopup="dialog"
          title="Más herramientas de análisis y vista"
          className={`inline-flex items-center justify-center gap-1.5 px-2.5 sm:px-3.5 py-2 min-h-[44px] rounded-xl text-xs sm:text-sm font-medium transition cursor-pointer shrink-0 ${FOCUS_BTN} ${
            secondaryActive
              ? 'bg-sky-500/25 text-sky-200 border border-sky-400/40 font-semibold'
              : 'text-slate-200 bg-white/5 hover:bg-white/10 border border-white/10'
          }`}
        >
          <Sliders className="w-4 h-4 shrink-0" />
          <span className="hidden sm:inline">Herramientas +</span>
          <span className="sm:hidden">Más</span>
        </button>
      </div>
    </div>
  );
}
