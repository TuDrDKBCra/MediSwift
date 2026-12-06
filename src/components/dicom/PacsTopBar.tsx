import { useEffect, useRef } from 'react';
import {
  ChevronLeft,
  Eye,
  EyeOff,
  FileUp,
  FolderOpen,
  BookOpen,
  Download,
  Monitor,
  Layers,
  SlidersHorizontal,
  Columns,
  X,
} from 'lucide-react';
import { PACS_WINDOW_PRESETS, type PacsTab } from './pacsPresets';

interface PacsTopBarProps {
  patientLabel: string;
  studyTitle?: string;
  modality?: string;
  decoderUsed: 'native_dicom' | 'image' | null;
  totalSlices: number;
  currentSliceIndex: number;
  activeTab: PacsTab;
  onTabChange: (tab: PacsTab) => void;
  viewerMode: 'integrated' | 'stone';
  onViewerModeChange: (mode: 'integrated' | 'stone') => void;
  viewMode: 'single' | 'dual';
  onToggleViewMode: () => void;
  showHud: boolean;
  onToggleHud: () => void;
  isOptionsOpen: boolean;
  onToggleOptions: () => void;
  onCloseOptions: () => void;
  onTriggerLoadFile: () => void;
  onTriggerLoadFolder: () => void;
  onLoadDidacticSample: () => void;
  onDownloadCapture: () => void;
  onApplyPreset: (wc: number, ww: number, invert: boolean) => void;
  dicomPixelSpacing?: [number, number];
  manualMmPerPx: number | null;
  onChangeManualMmPerPx: (val: number | null) => void;
  hasPatientStudy: boolean;
  onClose: () => void;
}

const FOCUS_BTN =
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400 disabled:opacity-50 disabled:cursor-not-allowed';

/** Barra superior Obsidian del visor PACS con conmutador Visor | Estudio | Reporte y menú Opciones. */
export function PacsTopBar({
  patientLabel,
  studyTitle,
  modality,
  decoderUsed,
  totalSlices,
  currentSliceIndex,
  activeTab,
  onTabChange,
  viewerMode,
  onViewerModeChange,
  viewMode,
  onToggleViewMode,
  showHud,
  onToggleHud,
  isOptionsOpen,
  onToggleOptions,
  onCloseOptions,
  onTriggerLoadFile,
  onTriggerLoadFolder,
  onLoadDidacticSample,
  onDownloadCapture,
  onApplyPreset,
  dicomPixelSpacing,
  manualMmPerPx,
  onChangeManualMmPerPx,
  hasPatientStudy,
  onClose,
}: PacsTopBarProps) {
  const optionsWrapperRef = useRef<HTMLDivElement>(null);
  const optionsTriggerRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!isOptionsOpen) return;
    const handlePointerDown = (e: MouseEvent) => {
      if (
        optionsWrapperRef.current &&
        !optionsWrapperRef.current.contains(e.target as Node)
      ) {
        onCloseOptions();
      }
    };
    document.addEventListener('mousedown', handlePointerDown);
    return () => document.removeEventListener('mousedown', handlePointerDown);
  }, [isOptionsOpen, onCloseOptions]);

  const tabs: { id: PacsTab; label: string }[] = [
    { id: 'visor', label: 'Visor' },
    { id: 'estudio', label: 'Estudio' },
    { id: 'reporte', label: 'Reporte' },
  ];

  const handleSelectTab = (tab: PacsTab) => {
    if (viewerMode === 'stone') {
      onViewerModeChange('integrated');
    }
    onTabChange(tab);
  };

  return (
    <header className="min-h-[52px] px-2.5 sm:px-3.5 py-1.5 bg-[#090D16] border-b border-white/10 flex flex-wrap items-center justify-between gap-2 shrink-0 z-30">
      {/* Izquierda: Volver + Paciente + Modalidad + Corte */}
      <div className="flex items-center gap-2 min-w-0 flex-1 sm:flex-initial sm:max-w-[36%]">
        <button
          type="button"
          onClick={onClose}
          className={`inline-flex items-center gap-1 px-2.5 py-1.5 min-h-[44px] lg:min-h-[36px] rounded-xl bg-white/5 hover:bg-white/15 border border-white/10 text-slate-200 text-xs font-medium transition cursor-pointer shrink-0 ${FOCUS_BTN}`}
          title="Volver al expediente"
          aria-label="Cerrar visor PACS"
        >
          <ChevronLeft className="w-4 h-4 shrink-0" />
          <span className="hidden md:inline">Volver</span>
        </button>

        <div className="min-w-0 flex flex-col">
          <div className="flex items-center gap-1.5 min-w-0">
            <span
              className="text-sm font-semibold text-white truncate"
              title={`${patientLabel}${studyTitle ? ` · ${studyTitle}` : ''}`}
            >
              {patientLabel}
            </span>
            {modality && (
              <span className="px-1.5 py-0.5 rounded bg-sky-500/20 text-sky-300 border border-sky-400/30 text-[11px] font-semibold uppercase shrink-0">
                {modality}
              </span>
            )}
          </div>
          <div className="flex items-center gap-2 text-xs text-slate-400 truncate">
            {studyTitle && <span className="truncate">{studyTitle}</span>}
            {totalSlices > 1 && (
              <span className="tabular-nums text-sky-300 font-medium shrink-0">
                Corte {currentSliceIndex + 1} / {totalSlices}
              </span>
            )}
            {decoderUsed && totalSlices <= 1 && (
              <span className="hidden xl:inline text-slate-400 shrink-0">
                {decoderUsed === 'native_dicom' ? 'DICOM 16-bit' : 'Imagen'}
              </span>
            )}
          </div>
        </div>
      </div>

      {/* Centro: Segmented Tab Switcher (Visor | Estudio | Reporte) */}
      <nav
        role="tablist"
        aria-label="Vistas del visor PACS"
        className="order-3 sm:order-2 w-full sm:w-auto flex items-center justify-center bg-[#111827] border border-white/10 rounded-xl p-1 gap-1"
      >
        {tabs.map((tab) => {
          const isSelected = viewerMode === 'integrated' && activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={isSelected}
              onClick={() => handleSelectTab(tab.id)}
              className={`flex-1 sm:flex-initial px-3.5 py-1.5 min-h-[40px] lg:min-h-[32px] rounded-lg text-xs sm:text-sm font-medium transition cursor-pointer ${FOCUS_BTN} ${
                isSelected
                  ? 'bg-sky-500/20 text-sky-200 border border-sky-400/35 font-semibold'
                  : 'text-slate-300 hover:text-white hover:bg-white/10 border border-transparent'
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </nav>

      {/* Derecha: Stone PACS, Cargar Placa, Opciones */}
      <div className="order-2 sm:order-3 flex items-center gap-1.5 shrink-0" ref={optionsWrapperRef}>
        <button
          type="button"
          onClick={() =>
            onViewerModeChange(viewerMode === 'stone' ? 'integrated' : 'stone')
          }
          className={`hidden md:inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[40px] lg:min-h-[36px] rounded-xl border text-xs font-medium transition cursor-pointer ${FOCUS_BTN} ${
            viewerMode === 'stone'
              ? 'bg-sky-500 text-slate-950 border-sky-400 font-semibold'
              : 'bg-[#111827] hover:bg-white/10 text-slate-200 border-white/10'
          }`}
          title={
            viewerMode === 'stone'
              ? 'Regresar al Visor Multicorte Nativo'
              : 'Abrir Stone Web Viewer PACS (Orthanc)'
          }
        >
          {viewerMode === 'stone' ? (
            <Layers className="w-3.5 h-3.5 shrink-0" />
          ) : (
            <Monitor className="w-3.5 h-3.5 shrink-0" />
          )}
          <span>{viewerMode === 'stone' ? 'Visor Nativo' : 'Stone PACS'}</span>
        </button>

        <button
          type="button"
          onClick={onTriggerLoadFile}
          className={`inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[44px] lg:min-h-[36px] rounded-xl bg-sky-600 hover:bg-sky-500 text-white text-xs font-semibold transition cursor-pointer ${FOCUS_BTN}`}
          title="Cargar archivo(s) DICOM (.dcm), serie o imagen local"
        >
          <FileUp className="w-3.5 h-3.5 shrink-0" />
          <span className="hidden sm:inline">Cargar Placa</span>
        </button>

        <div className="relative">
          <button
            ref={optionsTriggerRef}
            type="button"
            onClick={onToggleOptions}
            aria-expanded={isOptionsOpen}
            aria-haspopup="dialog"
            className={`inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 min-h-[44px] min-w-[44px] lg:min-h-[36px] lg:min-w-[36px] rounded-xl border text-xs font-medium transition cursor-pointer ${FOCUS_BTN} ${
              isOptionsOpen
                ? 'bg-white/15 text-white border-white/25'
                : 'bg-[#111827] hover:bg-white/10 text-slate-200 border-white/10'
            }`}
            title="Opciones del visor PACS"
          >
            <SlidersHorizontal className="w-4 h-4 shrink-0" />
            <span className="hidden xl:inline">Opciones</span>
          </button>

          {isOptionsOpen && (
            <div
              role="dialog"
              aria-label="Opciones del visor PACS"
              style={{
                backgroundColor: 'rgba(17, 24, 39, 0.98)',
                backdropFilter: 'blur(12px)',
              }}
              className="fixed sm:absolute right-2 sm:right-0 top-[56px] sm:top-full sm:mt-2 w-[min(21rem,calc(100vw-1rem))] max-h-[calc(100vh-5rem)] overflow-y-auto rounded-2xl border border-white/15 shadow-2xl p-3 space-y-3 z-50 text-sm text-slate-200"
            >
              <div className="flex items-center justify-between pb-2 border-b border-white/10">
                <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                  Opciones del Visor
                </span>
                <button
                  type="button"
                  onClick={() => {
                    onCloseOptions();
                    optionsTriggerRef.current?.focus();
                  }}
                  className={`p-1.5 min-h-[36px] min-w-[36px] rounded-lg text-slate-400 hover:text-white hover:bg-white/10 flex items-center justify-center cursor-pointer ${FOCUS_BTN}`}
                  aria-label="Cerrar opciones"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* Acciones de estudio y carga */}
              <div className="space-y-1.5">
                <button
                  type="button"
                  onClick={() => {
                    onCloseOptions();
                    onTriggerLoadFolder();
                  }}
                  className={`w-full flex items-center gap-2.5 px-3 py-2 min-h-[44px] rounded-xl bg-white/5 hover:bg-white/10 text-left text-sm font-medium transition cursor-pointer ${FOCUS_BTN}`}
                >
                  <FolderOpen className="w-4 h-4 text-amber-400 shrink-0" />
                  <span>Cargar carpeta TC / serie</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    onCloseOptions();
                    onLoadDidacticSample();
                  }}
                  className={`w-full flex items-center gap-2.5 px-3 py-2 min-h-[44px] rounded-xl bg-white/5 hover:bg-white/10 text-left text-sm font-medium transition cursor-pointer ${FOCUS_BTN}`}
                >
                  <BookOpen className="w-4 h-4 text-sky-400 shrink-0" />
                  <span>Abrir muestra didáctica</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    onToggleViewMode();
                    onCloseOptions();
                  }}
                  className={`w-full flex items-center justify-between gap-2 px-3 py-2 min-h-[44px] rounded-xl border text-left text-sm font-medium transition cursor-pointer ${FOCUS_BTN} ${
                    viewMode === 'dual'
                      ? 'bg-sky-500/20 border-sky-400/35 text-sky-200'
                      : 'bg-white/5 hover:bg-white/10 border-transparent text-slate-200'
                  }`}
                >
                  <span className="flex items-center gap-2.5">
                    <Columns className="w-4 h-4 text-sky-400 shrink-0" />
                    <span>Comparativa Atlas Dual</span>
                  </span>
                  <span className="text-xs font-semibold uppercase text-slate-300">
                    {viewMode === 'dual' ? 'Activo' : 'Off'}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={onToggleHud}
                  className={`w-full flex items-center justify-between gap-2 px-3 py-2 min-h-[44px] rounded-xl border text-left text-sm font-medium transition cursor-pointer ${FOCUS_BTN} ${
                    showHud
                      ? 'bg-white/10 border-white/20 text-white'
                      : 'bg-white/5 hover:bg-white/10 border-transparent text-slate-300'
                  }`}
                >
                  <span className="flex items-center gap-2.5">
                    {showHud ? (
                      <Eye className="w-4 h-4 text-emerald-400 shrink-0" />
                    ) : (
                      <EyeOff className="w-4 h-4 text-slate-400 shrink-0" />
                    )}
                    <span>Datos HUD en esquinas</span>
                  </span>
                  <span className="text-xs font-semibold uppercase text-slate-300">
                    {showHud ? 'Visibles' : 'Ocultos'}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    onCloseOptions();
                    onViewerModeChange(viewerMode === 'stone' ? 'integrated' : 'stone');
                  }}
                  className={`md:hidden w-full flex items-center gap-2.5 px-3 py-2 min-h-[44px] rounded-xl bg-white/5 hover:bg-white/10 text-left text-sm font-medium transition cursor-pointer ${FOCUS_BTN}`}
                >
                  <Monitor className="w-4 h-4 text-sky-400 shrink-0" />
                  <span>
                    {viewerMode === 'stone' ? 'Cambiar a Visor Nativo' : 'Abrir Stone PACS'}
                  </span>
                </button>

                <button
                  type="button"
                  disabled={!hasPatientStudy}
                  onClick={() => {
                    onCloseOptions();
                    onDownloadCapture();
                  }}
                  className={`w-full flex items-center gap-2.5 px-3 py-2 min-h-[44px] rounded-xl bg-white/5 hover:bg-white/10 text-left text-sm font-medium transition cursor-pointer ${FOCUS_BTN}`}
                >
                  <Download className="w-4 h-4 text-teal-400 shrink-0" />
                  <span>Descargar captura PNG</span>
                </button>
              </div>

              {/* Ventanas W/L */}
              <div className="pt-2 border-t border-white/10 space-y-1.5">
                <div className="text-xs font-medium text-slate-400">
                  Preajustes de Ventana (W/L)
                </div>
                <div className="grid grid-cols-2 gap-1.5">
                  {PACS_WINDOW_PRESETS.map((preset) => (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => {
                        onApplyPreset(preset.wc, preset.ww, preset.invert);
                        onCloseOptions();
                      }}
                      className={`px-2.5 py-2 min-h-[40px] rounded-lg bg-white/5 hover:bg-white/15 border border-white/10 text-xs font-medium text-slate-200 text-left transition cursor-pointer ${FOCUS_BTN}`}
                      title={preset.title}
                    >
                      {preset.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Calibración local mm/px para regla */}
              <div className="pt-2 border-t border-white/10 space-y-1.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-medium text-slate-400">Calibración regla (mm/px)</span>
                  <span className="tabular-nums text-slate-300">
                    {dicomPixelSpacing
                      ? `DICOM ${dicomPixelSpacing[0].toFixed(2)}×${dicomPixelSpacing[1].toFixed(2)}`
                      : 'Sin DICOM'}
                  </span>
                </div>
                <div className="flex items-center gap-1.5">
                  <input
                    type="number"
                    step="0.01"
                    min="0.01"
                    value={manualMmPerPx ?? ''}
                    onChange={(e) => {
                      const raw = e.target.value.trim();
                      if (!raw) {
                        onChangeManualMmPerPx(null);
                        return;
                      }
                      const num = parseFloat(raw);
                      onChangeManualMmPerPx(Number.isFinite(num) && num > 0 ? num : null);
                    }}
                    placeholder={dicomPixelSpacing ? String(dicomPixelSpacing[0]) : 'Ej. 0.15'}
                    className={`w-full min-h-[40px] px-2.5 py-1.5 rounded-lg bg-[#090D16] border border-white/15 text-sm text-white placeholder:text-slate-500 tabular-nums ${FOCUS_BTN}`}
                  />
                  {manualMmPerPx !== null && (
                    <button
                      type="button"
                      onClick={() => onChangeManualMmPerPx(null)}
                      className={`px-2.5 min-h-[40px] rounded-lg bg-white/10 hover:bg-white/20 text-xs font-medium text-slate-200 cursor-pointer shrink-0 ${FOCUS_BTN}`}
                    >
                      Auto
                    </button>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
