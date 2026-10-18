import { useState, useRef, useCallback, useEffect } from 'react';
import { useExclusiveOverlay } from '../../hooks/useExclusiveOverlay';
import { useFocusTrap } from '../../hooks/useFocusTrap';
import type { Theme } from '../../types';
import {
  X,
  Eye,
  Type,
  Maximize,
  CheckCircle,
  Sun,
  Sparkles,
  SlidersHorizontal,
  RotateCcw,
} from '../../constants/icons';
import { ThemeToggle } from '../ThemeToggle';
import type { ThemeMode } from '../../hooks/useThemeMode';
import {
  type UserAccessibilitySettings,
  TEXT_SIZE_OPTIONS,
  CONTRAST_OPTIONS,
  WEIGHT_OPTIONS,
  DENSITY_OPTIONS,
  ACCESSIBILITY_FONT_OPTIONS,
  ensureFontLoaded,
} from '../../types/accessibility';

interface Props {
  isOpen: boolean;
  onClose: () => void;
  theme: Theme;
  isDark: boolean;
  onToggleTheme: () => void;
  themeMode?: ThemeMode;
  onSetThemeMode?: (mode: ThemeMode) => void;
  settings: UserAccessibilitySettings;
  onUpdateSettings: (partial: Partial<UserAccessibilitySettings>) => Promise<void>;
  onResetToDefaults: () => Promise<void>;
}

export function AccessibilityModal({
  isOpen,
  onClose,
  theme,
  isDark,
  onToggleTheme,
  themeMode = isDark ? 'dark' : 'light',
  onSetThemeMode,
  settings,
  onUpdateSettings,
  onResetToDefaults,
}: Props) {
  const [localSettings, setLocalSettings] = useState<UserAccessibilitySettings>(settings);
  const [savedSuccess, setSavedSuccess] = useState(false);
  const dialogPanelRef = useRef<HTMLDivElement>(null);
  const closeBtnRef = useRef<HTMLButtonElement>(null);
  const close = useCallback(() => onClose(), [onClose]);
  useExclusiveOverlay('accessibility-modal', isOpen, close);
  useFocusTrap(isOpen, dialogPanelRef, { onEscape: close, initialFocusRef: closeBtnRef });

  useEffect(() => {
    if (isOpen) {
      setLocalSettings(settings);
      ACCESSIBILITY_FONT_OPTIONS.forEach((f) => ensureFontLoaded(f.id));
    }
  }, [isOpen, settings]);

  if (!isOpen) return null;

  const handleChange = (partial: Partial<UserAccessibilitySettings>) => {
    const next = { ...localSettings, ...partial };
    setLocalSettings(next);
    void onUpdateSettings(partial);
  };

  const handleReset = async () => {
    await onResetToDefaults();
    setLocalSettings({
      textSize: 'normal',
      contrast: 'standard',
      textWeight: 'standard',
      layoutDensity: 'standard',
      fontFamily: 'plus-jakarta',
      themeMode: 'system',
    });
    if (onSetThemeMode) onSetThemeMode('system');
  };

  const handleSaveAndClose = async () => {
    await onUpdateSettings(localSettings);
    setSavedSuccess(true);
    setTimeout(() => {
      setSavedSuccess(false);
      onClose();
    }, 400);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-stretch sm:items-center justify-center p-0 sm:p-4 bg-black/60 backdrop-blur-sm animate-fade-in"
      role="dialog"
      aria-modal="true"
      aria-labelledby="a11y-title"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        ref={dialogPanelRef}
        tabIndex={-1}
        className={`w-full max-w-3xl h-[100dvh] max-h-[100dvh] sm:h-auto sm:max-h-[92vh] min-h-0 flex flex-col rounded-none sm:rounded-2xl shadow-2xl border ${theme.panel} overflow-hidden`}
      >
        {/* Encabezado */}
        <header className="px-4 sm:px-5 py-3 sm:py-4 border-b border-slate-300 dark:border-slate-700 flex items-center justify-between bg-slate-100 dark:bg-slate-800/90 shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-mdc-blue text-white flex items-center justify-center shadow-sm">
              <SlidersHorizontal className="w-5 h-5" strokeWidth={2} />
            </div>
            <div>
              <h2 id="a11y-title" className="text-base sm:text-lg font-bold text-slate-950 dark:text-white uppercase tracking-wide flex items-center gap-2">
                Accesibilidad y Pantalla Personal
              </h2>
              <p className="text-xs text-slate-600 dark:text-slate-300">
                Ajusta el tamaño de letra, contraste y espaciado según tu preferencia personal.
              </p>
            </div>
          </div>
          <button
            ref={closeBtnRef}
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl text-slate-500 hover:text-slate-900 dark:hover:text-white hover:bg-slate-200 dark:hover:bg-slate-700 transition min-h-[44px] min-w-[44px] flex items-center justify-center"
            aria-label="Cerrar ventana de accesibilidad"
          >
            <X className="w-5 h-5" />
          </button>
        </header>

        {/* Cuerpo del modal con scroll */}
        <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain p-4 sm:p-6 space-y-6" data-testid="a11y-modal-body">
          {/* 1. Modo de Color (Claro / Oscuro / Sistema) */}
          <section className="space-y-2">
            <label className="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 flex items-center gap-2">
              <Sun className="w-4 h-4 text-amber-500" />
              Tema de Color
            </label>
            <ThemeToggle
              mode={themeMode}
              onChange={(m) => {
                if (onSetThemeMode) onSetThemeMode(m);
                else if ((m === 'dark') !== isDark) onToggleTheme();
                handleChange({ themeMode: m });
              }}
            />
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              Sistema sigue la preferencia del dispositivo (prefers-color-scheme) y se guarda en este navegador.
            </p>
          </section>

          {/* 2. Tamaño de Letra (Text Size / Scale) */}
          <section className="space-y-2">
            <label className="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 flex items-center gap-2">
              <Type className="w-4 h-4 text-mdc-blue" />
              Tamaño de Letra en Pantalla
            </label>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              {TEXT_SIZE_OPTIONS.map((opt) => {
                const isSelected = localSettings.textSize === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => handleChange({ textSize: opt.id })}
                    className={`flex flex-col items-center justify-center p-3 rounded-xl border-2 text-center transition min-h-[72px] ${
                      isSelected
                        ? 'border-mdc-blue bg-blue-50 dark:bg-blue-950/50 text-mdc-navy dark:text-blue-200 font-black shadow-sm ring-2 ring-mdc-blue/30'
                        : 'border-slate-300 dark:border-slate-700 hover:border-slate-400 text-slate-800 dark:text-slate-200'
                    }`}
                  >
                    <span className="text-sm font-bold">{opt.label}</span>
                    <span className="text-[11px] font-medium text-slate-600 dark:text-slate-400 mt-0.5">
                      {opt.sublabel}
                    </span>
                  </button>
                );
              })}
            </div>
          </section>

          {/* 3. Contraste de Color */}
          <section className="space-y-2">
            <label className="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 flex items-center gap-2">
              <Eye className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
              Nivel de Contraste
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {CONTRAST_OPTIONS.map((opt) => {
                const isSelected = localSettings.contrast === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => handleChange({ contrast: opt.id })}
                    className={`flex flex-col items-start p-3.5 rounded-xl border-2 text-left transition ${
                      isSelected
                        ? 'border-emerald-600 dark:border-emerald-400 bg-emerald-50/70 dark:bg-emerald-950/40 text-emerald-950 dark:text-emerald-200 shadow-sm ring-2 ring-emerald-500/20'
                        : 'border-slate-300 dark:border-slate-700 hover:border-slate-400 text-slate-800 dark:text-slate-200'
                    }`}
                  >
                    <div className="flex items-center justify-between w-full">
                      <span className="text-sm font-bold">{opt.label}</span>
                      {isSelected && <CheckCircle className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />}
                    </div>
                    <span className="text-xs text-slate-600 dark:text-slate-300 mt-1 font-normal">
                      {opt.desc}
                    </span>
                  </button>
                );
              })}
            </div>
          </section>

          {/* 4. Grosor de Letra y Densidad */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {/* Grosor de letra */}
            <section className="space-y-2">
              <label className="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300">
                Grosor de Letras
              </label>
              <div className="grid grid-cols-2 gap-2">
                {WEIGHT_OPTIONS.map((opt) => {
                  const isSelected = localSettings.textWeight === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => handleChange({ textWeight: opt.id })}
                      className={`p-2.5 rounded-xl border-2 text-center text-xs font-bold transition min-h-[46px] ${
                        isSelected
                          ? 'border-mdc-blue bg-blue-50 dark:bg-blue-950/40 text-mdc-navy dark:text-blue-200 shadow-sm'
                          : 'border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300'
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            </section>

            {/* Densidad */}
            <section className="space-y-2">
              <label className="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
                <Maximize className="w-3.5 h-3.5 text-mdc-blue" />
                Espaciado de Componentes
              </label>
              <div className="grid grid-cols-2 gap-2">
                {DENSITY_OPTIONS.map((opt) => {
                  const isSelected = localSettings.layoutDensity === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => handleChange({ layoutDensity: opt.id })}
                      className={`p-2.5 rounded-xl border-2 text-center text-xs font-bold transition min-h-[46px] ${
                        isSelected
                          ? 'border-mdc-blue bg-blue-50 dark:bg-blue-950/40 text-mdc-navy dark:text-blue-200 shadow-sm'
                          : 'border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-300'
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            </section>
          </div>

          {/* 5. Tipografía de Alta Legibilidad */}
          <section className="space-y-2">
            <label className="text-xs font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-amber-500" />
              Tipografía Recomendada para Pantallas Médicas
            </label>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {ACCESSIBILITY_FONT_OPTIONS.map((f) => {
                const isSelected = localSettings.fontFamily === f.id;
                return (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => handleChange({ fontFamily: f.id })}
                    className={`p-2.5 rounded-xl border-2 text-left transition ${
                      isSelected
                        ? 'border-mdc-blue bg-blue-50 dark:bg-blue-950/40 text-mdc-navy dark:text-blue-200 shadow-sm'
                        : 'border-slate-300 dark:border-slate-700 text-slate-800 dark:text-slate-200'
                    }`}
                  >
                    <span className="block text-xs font-bold" style={{ fontFamily: f.css }}>
                      {f.name}
                    </span>
                    <span className="block text-[10px] text-slate-500 dark:text-slate-400 truncate mt-0.5" style={{ fontFamily: f.css }}>
                      {f.desc}
                    </span>
                  </button>
                );
              })}
            </div>
          </section>

          {/* 6. Caja de Vista Previa en Vivo */}
          <div
            className="p-4 rounded-xl border-2 border-dashed border-slate-300 dark:border-slate-600 bg-slate-50 dark:bg-slate-900/80 space-y-2 transition-all"
            style={{ fontFamily: ACCESSIBILITY_FONT_OPTIONS.find((f) => f.id === localSettings.fontFamily)?.css || 'var(--app-font)' }}
          >
            <div className="flex items-center justify-between text-xs font-bold uppercase tracking-wide text-slate-600 dark:text-slate-400">
              <span>Vista previa en vivo</span>
              <span className="text-mdc-teal font-semibold">
                {typeof window !== 'undefined' && localStorage.getItem('mediswift_active_tenant_id') === 'medicaciudad'
                  ? 'Hospital Médica de la Ciudad'
                  : 'MediSwift Clinical Platform'}
              </span>
            </div>
            <div className="space-y-1 text-slate-950 dark:text-white">
              <p className="font-bold text-base">
                Paciente: <span className="text-mdc-blue dark:text-blue-300">GARCÍA LÓPEZ, ROBERTO</span> · Folio: #10492
              </p>
              <p className="text-sm">
                <span className="font-semibold">Signos Vitales:</span> PA: 120/80 mmHg · FC: 74 lpm · FR: 18 rpm · Temp: 36.6 °C · SpO2: 98%
              </p>
              <p className="text-xs text-slate-700 dark:text-slate-300">
                Diagnóstico CIE-10: <span className="font-medium">K29.7 Gastritis no especificada</span> · Indicaciones: Dieta blanda + Omeprazol 40mg IV c/24h.
              </p>
            </div>
          </div>
        </div>

        {/* Pie de modal */}
        <footer className="px-5 py-3.5 border-t border-slate-300 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 flex items-center justify-between gap-3 shrink-0">
          <button
            type="button"
            onClick={handleReset}
            className="flex items-center gap-1.5 px-3 py-2 text-xs font-bold text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white rounded-lg hover:bg-slate-200 dark:hover:bg-slate-700 transition"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Restablecer valores
          </button>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 rounded-xl border border-slate-300 dark:border-slate-600 text-slate-800 dark:text-slate-200 text-sm font-bold hover:bg-slate-200 dark:hover:bg-slate-700 transition min-h-[44px]"
            >
              Cancelar
            </button>
            <button
              type="button"
              onClick={handleSaveAndClose}
              className="px-5 py-2.5 rounded-xl bg-mdc-navy hover:bg-mdc-blue text-white text-sm font-bold shadow-md transition flex items-center gap-2 min-h-[44px]"
            >
              {savedSuccess ? (
                <>
                  <CheckCircle className="w-4 h-4 text-emerald-300" />
                  Guardado
                </>
              ) : (
                'Guardar y Aplicar'
              )}
            </button>
          </div>
        </footer>
      </div>
    </div>
  );
}
