import { useState } from 'react';
import type { Theme } from '../../types';
import type { MarkdownFormat } from '../../utils/clinicalEditor';
import {
  CheckCircle,
  AlertTriangle,
  Loader2,
  Printer,
  Sparkles,
  ChevronDown,
  ChevronUp,
  Check,
} from '../../constants/icons';

export interface ClinicalEditorToolbarProps {
  /** Clave o etiqueta del campo clínico actualmente enfocado */
  activeFieldKey?: string;
  activeFieldLabel?: string;
  readOnly?: boolean;

  /** Deshacer / Rehacer */
  canUndo?: boolean;
  canRedo?: boolean;
  onUndo?: () => void;
  onRedo?: () => void;

  /** Formato de texto con manipulación de selección */
  onApplyFormat: (type: MarkdownFormat | 'upper' | 'h2' | 'h3') => void;

  /** 4 Inserciones Clínicas Clave */
  onInsertVitals: () => void;
  onOpenCie10: () => void;
  onInsertEfNormal: (variant?: 'adulto' | 'pediatrico' | 'rn') => void;
  onInsertPrescription: () => void;

  /** Acción rápida NEG */
  onAutorellenarNeg?: () => void;

  /** Estado de autoguardado */
  autosaveStatus: 'idle' | 'saving' | 'saved' | 'error';
  lastSavedAt?: Date | null;

  /** Guardado Manual Asíncrono */
  onManualSave?: () => void | Promise<void>;
  isManualSaving?: boolean;

  /** Impresión / PDF */
  onPrint?: () => void;

  /** Modalidad activa para EF Normal */
  modalidad?: 'adulto' | 'pediatrico' | 'rn';

  /** Posición de anclaje (fondo o arriba) */
  dockPosition?: 'bottom' | 'top';
  onToggleDock?: () => void;

  /** Estado de colapso controlado (opcional) */
  isCollapsed?: boolean;
  onToggleCollapse?: () => void;

  /** Tema visual */
  theme?: Theme;
  className?: string;
}

/**
 * ClinicalEditorToolbar — Barra de Herramientas de Edición Médica Contextual
 *
 * Colapsable y reubicable (arriba / fondo) para no estorbar la visión de formatos.
 * Proporciona controles de formato Markdown sin pérdida de foco (`onMouseDown={e => e.preventDefault()}`),
 * inserciones clínicas de 1-click (Signos vitales, CIE-10, EF normal, Receta), feedback de autoguardado
 * y guardado manual asíncrono con tolerancia a fallos.
 */
export function ClinicalEditorToolbar({
  activeFieldKey,
  activeFieldLabel,
  readOnly = false,
  canUndo = false,
  canRedo = false,
  onUndo,
  onRedo,
  onApplyFormat,
  onInsertVitals,
  onOpenCie10,
  onInsertEfNormal,
  onInsertPrescription,
  onAutorellenarNeg,
  autosaveStatus,
  lastSavedAt,
  onManualSave,
  isManualSaving = false,
  onPrint,
  modalidad = 'adulto',
  dockPosition = 'top',
  onToggleDock,
  isCollapsed: controlledCollapsed,
  onToggleCollapse,
  theme,
  className = '',
}: ClinicalEditorToolbarProps) {
  void activeFieldKey;
  const [showEfDropdown, setShowEfDropdown] = useState(false);
  const [internalCollapsed, setInternalCollapsed] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem('mediswift_toolbar_collapsed');
      if (saved !== null) return saved === 'true';
      return true; // por defecto colapsada: menos estorbo sobre el lienzo
    } catch {
      return false;
    }
  });

  const effectiveCollapsed = controlledCollapsed !== undefined ? controlledCollapsed : internalCollapsed;

  const handleToggleCollapse = () => {
    if (onToggleCollapse) {
      onToggleCollapse();
    } else {
      setInternalCollapsed((prev) => {
        const next = !prev;
        try {
          localStorage.setItem('mediswift_toolbar_collapsed', String(next));
        } catch {}
        return next;
      });
    }
  };

  // Evita que los clics en la barra de herramientas roben el foco del textarea activo
  const preventBlur = (e: React.MouseEvent) => {
    e.preventDefault();
  };

  const handleEfSelect = (variant: 'adulto' | 'pediatrico' | 'rn') => {
    setShowEfDropdown(false);
    onInsertEfNormal(variant);
  };

  // Vista compacta colapsada
  if (effectiveCollapsed) {
    return (
      <div
        role="toolbar"
        aria-label="Barra de herramientas de edición médica (Colapsada)"
        className={`clinical-editor-toolbar ${
          dockPosition === 'bottom' ? 'sticky bottom-2 z-20 max-w-4xl mx-auto' : 'sticky top-2 z-20 max-w-4xl mx-auto'
        } bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border border-slate-300 dark:border-slate-700 shadow-md rounded-xl px-3 py-1.5 transition-all flex items-center justify-between gap-2 ${
          theme?.border ? theme.border : ''
        } ${className}`}
      >
        <div className="flex items-center gap-2 min-w-0">
          <span className="text-[11px] font-bold text-slate-700 dark:text-slate-200 flex items-center gap-1.5 shrink-0">
            <span>✏️</span>
            <span>Herramientas de edición</span>
          </span>
          {activeFieldLabel && (
            <span className="hidden sm:inline-block text-[11px] font-semibold text-[#1F4E79] dark:text-blue-300 truncate max-w-[160px]">
              ({activeFieldLabel})
            </span>
          )}
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <div className="text-[11px] text-slate-500 mr-1 hidden xs:block">
            {autosaveStatus === 'saving' && <span className="text-amber-500 font-bold">Guardando…</span>}
            {autosaveStatus === 'saved' && <span className="text-emerald-500 font-bold">✓ Guardado</span>}
            {autosaveStatus === 'idle' && <span>☁️ Autoguardado</span>}
          </div>

          {onManualSave && (
            <button
              type="button"
              onMouseDown={preventBlur}
              onClick={onManualSave}
              disabled={isManualSaving || readOnly}
              className="px-2.5 py-1 rounded-md font-black text-xs bg-emerald-700 hover:bg-emerald-800 text-white transition flex items-center gap-1 min-h-[30px] shadow-xs"
              title="Guardar expediente formalmente"
            >
              {isManualSaving ? <Loader2 className="w-3 h-3 animate-spin" /> : <Check className="w-3 h-3" />}
              <span>Guardar</span>
            </button>
          )}

          {onPrint && (
            <button
              type="button"
              onMouseDown={preventBlur}
              onClick={onPrint}
              className="px-2 py-1 rounded-md text-xs font-bold border border-slate-400 dark:border-slate-600 text-slate-800 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition flex items-center gap-1 min-h-[30px]"
              title="Previsualizar / Imprimir PDF"
            >
              <Printer className="w-3 h-3 text-[#1F4E79] dark:text-blue-400" />
              <span>PDF</span>
            </button>
          )}

          {onToggleDock && (
            <button
              type="button"
              onMouseDown={preventBlur}
              onClick={onToggleDock}
              className="px-2 py-1 rounded text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 border border-slate-300 dark:border-slate-700 text-xs min-h-[30px] flex items-center gap-1 font-semibold"
              title={dockPosition === 'bottom' ? 'Mover barra arriba' : 'Mover barra al fondo'}
            >
              <span>{dockPosition === 'bottom' ? '⬆ Arriba' : '⬇ Al fondo'}</span>
            </button>
          )}

          <button
            type="button"
            onMouseDown={preventBlur}
            onClick={handleToggleCollapse}
            className="px-2.5 py-1 rounded-lg text-xs font-bold bg-[#1F4E79] hover:bg-[#153655] text-white flex items-center gap-1 transition min-h-[30px] shadow-xs"
            title="Desplegar barra de herramientas completa"
          >
            <ChevronDown className="w-3.5 h-3.5" />
            <span>Mostrar herramientas</span>
          </button>
        </div>
      </div>
    );
  }

  return (
    <div
      role="toolbar"
      aria-label="Barra de herramientas de edición médica"
      className={`clinical-editor-toolbar ${
        dockPosition === 'bottom' ? 'sticky bottom-2 z-20 max-w-4xl mx-auto' : 'sticky top-2 z-20 max-w-4xl mx-auto'
      } bg-white/95 dark:bg-slate-900/95 backdrop-blur-md border border-slate-300 dark:border-slate-700 shadow-md rounded-lg p-1 transition-all ${
        theme?.border ? theme.border : ''
      } ${className}`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        {/* =====================================================================
            LADO IZQUIERDO: FORMATO + INSERCIONES CLÍNICAS
            ===================================================================== */}
        <div className="flex flex-wrap items-center gap-1.5">
          {/* Indicador Contextual de Campo Activo */}
          {activeFieldLabel && (
            <div className="hidden sm:flex items-center gap-1 px-2 py-1 rounded bg-blue-50 dark:bg-blue-950/60 border border-blue-200 dark:border-blue-800 text-[11px] font-bold text-[#1F4E79] dark:text-blue-300 shrink-0">
              <span className="w-1.5 h-1.5 rounded-full bg-[#1F4E79] dark:bg-blue-400 animate-pulse" />
              <span className="truncate max-w-[140px]">{activeFieldLabel}</span>
            </div>
          )}

          {/* Grupo 1: Deshacer / Rehacer */}
          <div className="flex items-center rounded-md border border-slate-400 dark:border-slate-500 bg-slate-100 dark:bg-slate-800 p-0.5 shrink-0">
            <button
              type="button"
              onMouseDown={preventBlur}
              onClick={onUndo}
              disabled={!canUndo || readOnly}
              className="px-2 py-1 min-h-[36px] rounded text-xs font-black text-slate-900 dark:text-white hover:bg-white dark:hover:bg-slate-700 disabled:opacity-40 disabled:hover:bg-transparent transition flex items-center justify-center"
              title="Deshacer (Ctrl+Z)"
            >
              ↺
            </button>
            <button
              type="button"
              onMouseDown={preventBlur}
              onClick={onRedo}
              disabled={!canRedo || readOnly}
              className="px-2 py-1 min-h-[36px] rounded text-xs font-black text-slate-900 dark:text-white hover:bg-white dark:hover:bg-slate-700 disabled:opacity-40 disabled:hover:bg-transparent transition flex items-center justify-center"
              title="Rehacer (Ctrl+Y)"
            >
              ↻
            </button>
          </div>

          <span className="hidden sm:inline-block w-px h-5 bg-slate-200 dark:bg-slate-700" />

          {/* Grupo 2: Formato Markdown */}
          <div className="flex items-center rounded-md border border-slate-400 dark:border-slate-500 bg-slate-100 dark:bg-slate-800 p-0.5 shrink-0">
            <button
              type="button"
              onMouseDown={preventBlur}
              onClick={() => onApplyFormat('bold')}
              disabled={readOnly}
              className="px-2.5 py-1 min-h-[36px] rounded text-xs font-black text-slate-900 dark:text-white hover:bg-white dark:hover:bg-slate-700 disabled:opacity-50 transition"
              title="Negrita (**texto**)"
            >
              B
            </button>
            <button
              type="button"
              onMouseDown={preventBlur}
              onClick={() => onApplyFormat('italic')}
              disabled={readOnly}
              className="px-2.5 py-1 min-h-[36px] rounded text-xs italic font-serif font-black text-slate-900 dark:text-white hover:bg-white dark:hover:bg-slate-700 disabled:opacity-50 transition"
              title="Cursiva (*texto*)"
            >
              I
            </button>
            <button
              type="button"
              onMouseDown={preventBlur}
              onClick={() => onApplyFormat('bullet')}
              disabled={readOnly}
              className="px-2.5 py-1 min-h-[36px] rounded text-xs font-black text-slate-900 dark:text-white hover:bg-white dark:hover:bg-slate-700 disabled:opacity-50 transition"
              title="Lista con viñetas (• )"
            >
              • Lista
            </button>
            <button
              type="button"
              onMouseDown={preventBlur}
              onClick={() => onApplyFormat('number')}
              disabled={readOnly}
              className="px-2.5 py-1 min-h-[36px] rounded text-xs font-black text-slate-900 dark:text-white hover:bg-white dark:hover:bg-slate-700 disabled:opacity-50 transition"
              title="Lista numerada (1. )"
            >
              1.
            </button>
            <button
              type="button"
              onMouseDown={preventBlur}
              onClick={() => onApplyFormat('h2')}
              disabled={readOnly}
              className="px-2 py-1 min-h-[36px] rounded text-xs font-black text-slate-900 dark:text-white hover:bg-white dark:hover:bg-slate-700 disabled:opacity-50 transition"
              title="Encabezado H2 (## )"
            >
              H2
            </button>
            <button
              type="button"
              onMouseDown={preventBlur}
              onClick={() => onApplyFormat('h3')}
              disabled={readOnly}
              className="px-2 py-1 min-h-[36px] rounded text-xs font-black text-slate-900 dark:text-white hover:bg-white dark:hover:bg-slate-700 disabled:opacity-50 transition"
              title="Encabezado H3 (### )"
            >
              H3
            </button>
          </div>

          <span className="hidden sm:inline-block w-px h-5 bg-slate-200 dark:bg-slate-700" />

          {/* Grupo 3: 4 Inserciones Clínicas Clave + NEG */}
          <div className="flex items-center gap-1 shrink-0">
            {/* 1. Atajo de Signos Vitales */}
            <button
              type="button"
              onMouseDown={preventBlur}
              onClick={onInsertVitals}
              disabled={readOnly}
              className="px-2.5 py-1.5 min-h-[36px] rounded-md font-bold text-xs bg-rose-50 dark:bg-rose-950/50 hover:bg-rose-100 dark:hover:bg-rose-900/60 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800 transition flex items-center gap-1 disabled:opacity-50"
              title="Insertar Signos Vitales y Somatometría"
            >
              <span>💓</span>
              <span>SV</span>
            </button>

            {/* 2. Selector Contextual CIE-10 */}
            <button
              type="button"
              onMouseDown={preventBlur}
              onClick={onOpenCie10}
              disabled={readOnly}
              className="px-2.5 py-1.5 min-h-[36px] rounded-md font-bold text-xs bg-blue-50 dark:bg-blue-950/50 hover:bg-blue-100 dark:hover:bg-blue-900/60 text-[#1F4E79] dark:text-blue-300 border border-blue-200 dark:border-blue-800 transition flex items-center gap-1 disabled:opacity-50"
              title="Buscador Contextual CIE-10 (11,000 códigos)"
            >
              <span>🔍</span>
              <span>CIE-10</span>
            </button>

            {/* 3. Plantillas de Exploración Física Normal */}
            <div className="relative">
              <div className="inline-flex rounded-md shadow-xs">
                <button
                  type="button"
                  onMouseDown={preventBlur}
                  onClick={() => onInsertEfNormal(modalidad)}
                  disabled={readOnly}
                  className="px-2.5 py-1.5 min-h-[36px] rounded-l-md font-bold text-xs bg-teal-50 dark:bg-teal-950/50 hover:bg-teal-100 dark:hover:bg-teal-900/60 text-teal-800 dark:text-teal-200 border border-teal-200 dark:border-teal-800 transition flex items-center gap-1 disabled:opacity-50"
                  title="Insertar Exploración Física Normal (Adulto / Ped / RN)"
                >
                  <span>🩺</span>
                  <span>EF Normal</span>
                </button>
                <button
                  type="button"
                  onMouseDown={preventBlur}
                  onClick={() => setShowEfDropdown((prev) => !prev)}
                  disabled={readOnly}
                  className="px-1.5 py-1.5 min-h-[36px] rounded-r-md font-bold text-xs bg-teal-50 dark:bg-teal-950/50 hover:bg-teal-100 dark:hover:bg-teal-900/60 text-teal-800 dark:text-teal-200 border border-l-0 border-teal-200 dark:border-teal-800 transition flex items-center justify-center disabled:opacity-50"
                  title="Seleccionar variante de Exploración Física"
                >
                  <ChevronDown className="w-3.5 h-3.5" />
                </button>
              </div>

              {/* Menú desplegable de variantes EF */}
              {showEfDropdown && (
                <div className="absolute left-0 top-full mt-1 w-48 bg-white dark:bg-slate-800 rounded-lg shadow-lg border border-slate-200 dark:border-slate-700 py-1 z-50 text-xs animate-in fade-in">
                  <button
                    type="button"
                    onMouseDown={preventBlur}
                    onClick={() => handleEfSelect('adulto')}
                    className="w-full px-3 py-2 text-left hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 font-medium flex items-center justify-between"
                  >
                    <span>EF Adulto Completo</span>
                    {modalidad === 'adulto' && <Check className="w-3.5 h-3.5 text-teal-600" />}
                  </button>
                  <button
                    type="button"
                    onMouseDown={preventBlur}
                    onClick={() => handleEfSelect('pediatrico')}
                    className="w-full px-3 py-2 text-left hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 font-medium flex items-center justify-between"
                  >
                    <span>EF Pediátrico</span>
                    {modalidad === 'pediatrico' && <Check className="w-3.5 h-3.5 text-teal-600" />}
                  </button>
                  <button
                    type="button"
                    onMouseDown={preventBlur}
                    onClick={() => handleEfSelect('rn')}
                    className="w-full px-3 py-2 text-left hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 font-medium flex items-center justify-between"
                  >
                    <span>EF Recién Nacido (RN)</span>
                    {modalidad === 'rn' && <Check className="w-3.5 h-3.5 text-teal-600" />}
                  </button>
                </div>
              )}
            </div>

            {/* 4. Tabla de Medicamentos / Receta */}
            <button
              type="button"
              onMouseDown={preventBlur}
              onClick={onInsertPrescription}
              disabled={readOnly}
              className="px-2.5 py-1.5 min-h-[36px] rounded-md font-bold text-xs bg-indigo-50 dark:bg-indigo-950/50 hover:bg-indigo-100 dark:hover:bg-indigo-900/60 text-indigo-700 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800 transition flex items-center gap-1 disabled:opacity-50"
              title="Insertar Tabla de Receta Médica en el Plan"
            >
              <span>💊</span>
              <span>Receta</span>
            </button>

            {/* Atajo Maestro NEG */}
            {onAutorellenarNeg && (
              <button
                type="button"
                onMouseDown={preventBlur}
                onClick={onAutorellenarNeg}
                disabled={readOnly}
                className="px-2.5 py-1.5 min-h-[36px] rounded-md font-bold text-xs bg-gradient-to-r from-[#0B2F64] to-[#1F4E79] hover:from-[#1F4E79] hover:to-[#2E75B6] text-white transition flex items-center gap-1 shadow-xs disabled:opacity-50"
                title="Autorellenar antecedentes negativos estándar en 1-click"
              >
                <Sparkles className="w-3 h-3 text-amber-300" />
                <span>NEG</span>
              </button>
            )}
          </div>
        </div>

        {/* =====================================================================
            LADO DERECHO: AUTOSAVE STATUS + GUARDADO MANUAL ASÍNCRONO + IMPRESIÓN
            ===================================================================== */}
        <div className="flex items-center gap-2 shrink-0">
          {/* Badge de Estado de Autoguardado */}
          <div className="text-xs font-medium">
            {autosaveStatus === 'saving' && (
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full font-bold bg-amber-500/10 border border-amber-500/30 text-amber-600 dark:text-amber-400 animate-pulse text-[11px]">
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                <span>Sincronizando...</span>
              </span>
            )}
            {autosaveStatus === 'saved' && (
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full font-bold bg-emerald-500/10 border border-emerald-500/30 text-emerald-600 dark:text-emerald-400 text-[11px]">
                <CheckCircle className="w-3.5 h-3.5" />
                <span>
                  Guardado {lastSavedAt && `(${lastSavedAt.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })})`}
                </span>
              </span>
            )}
            {autosaveStatus === 'error' && (
              <span
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full font-bold bg-rose-500/10 border border-rose-500/30 text-rose-600 dark:text-rose-400 text-[11px]"
                title="Error al guardar en el servidor"
              >
                <AlertTriangle className="w-3.5 h-3.5 text-rose-600 dark:text-rose-400" />
                <span>Error al guardar</span>
              </span>
            )}
            {autosaveStatus === 'idle' && (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-slate-500 text-[11px]">
                ☁️ Autoguardado activo
              </span>
            )}
          </div>

          {/* Botón Manual de Guardado Asíncrono */}
          {onManualSave && (
            <button
              type="button"
              onClick={onManualSave}
              disabled={isManualSaving || readOnly}
              className="px-3.5 py-1.5 rounded-md font-black text-xs bg-emerald-700 hover:bg-emerald-800 text-white shadow-md transition flex items-center gap-1.5 disabled:opacity-50 min-h-[36px] active:scale-95"
              title="Guardar expediente formalmente en la nube"
            >
              {isManualSaving ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  <span>Guardando...</span>
                </>
              ) : (
                <>
                  <Check className="w-3.5 h-3.5" />
                  <span>Guardar</span>
                </>
              )}
            </button>
          )}

          {/* Botón Rápido de Impresión / PDF */}
          {onPrint && (
            <button
              type="button"
              onMouseDown={preventBlur}
              onClick={onPrint}
              className="px-2.5 py-1.5 rounded-md text-xs font-black border-2 border-slate-500 dark:border-slate-300 text-slate-900 dark:text-white hover:bg-slate-100 dark:hover:bg-slate-700 flex items-center gap-1.5 min-h-[36px]"
              title="Generar y previsualizar expediente clínico en PDF"
            >
              <Printer className="w-3.5 h-3.5 text-[#1F4E79] dark:text-blue-400" />
              <span>PDF</span>
            </button>
          )}

          {/* Botón Mover Barra (Arriba / Al Fondo) */}
          {onToggleDock && (
            <button
              type="button"
              onMouseDown={preventBlur}
              onClick={onToggleDock}
              className="px-2 py-1.5 rounded-md text-xs font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 border border-slate-300 dark:border-slate-600 transition flex items-center gap-1 min-h-[36px]"
              title={dockPosition === 'bottom' ? 'Mover barra al inicio (arriba)' : 'Mover barra al fondo (abajo)'}
            >
              <span>{dockPosition === 'bottom' ? '⬆ Arriba' : '⬇ Al fondo'}</span>
            </button>
          )}

          {/* Botón Ocultar / Colapsar Barra */}
          <button
            type="button"
            onMouseDown={preventBlur}
            onClick={handleToggleCollapse}
            className="px-2.5 py-1.5 rounded-md text-xs font-bold text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 border border-slate-300 dark:border-slate-600 transition flex items-center gap-1 min-h-[36px]"
            title="Ocultar barra de herramientas para despejar la vista"
          >
            <ChevronUp className={`w-3.5 h-3.5 transition-transform ${dockPosition === 'bottom' ? 'rotate-180' : ''}`} />
            <span className="hidden sm:inline">Ocultar</span>
          </button>
        </div>
      </div>
    </div>
  );
}
