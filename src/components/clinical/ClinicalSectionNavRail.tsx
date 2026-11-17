import type { ReactNode } from 'react';
import type { Theme, Patient } from '../../types';
import { CheckCircle, ShieldCheck, Check } from '../../constants/icons';
import { PanelLeftClose, Pin, PinOff, Save, X } from 'lucide-react';
import { allergyAlertText } from '../../utils/patientAllergies';

export interface SectionNavItem {
  id: string;
  nomKey?: string;
  num: number;
  label: string;
  shortLabel: string;
  isComplete: boolean;
  isPartial?: boolean;
  isVisible: boolean;
}

export interface ClinicalSectionNavRailProps {
  sections: SectionNavItem[];
  activeSectionId: string;
  onSectionClick: (id: string) => void;
  completedCount: number;
  totalCount: number;
  completionPercentage: number;
  patient?: Patient;
  extraControls?: ReactNode;
  theme?: Theme;
  className?: string;
  onCollapse?: () => void;
  pinned?: boolean;
  onTogglePin?: () => void;
  isMobileDrawer?: boolean;
  onCloseMobile?: () => void;
}

/**
 * ClinicalSectionNavRail — Ache-Swift Left Navigation Rail
 *
 * Responsive sidebar that indexes all clinical sections, displays real-time
 * completion status, total completion progress gauge, and lateralizes patient data
 * and quick clinical actions to maximize vertical workspace for the white sheet.
 */
export function ClinicalSectionNavRail({
  sections,
  activeSectionId,
  onSectionClick,
  completedCount,
  totalCount,
  completionPercentage,
  patient,
  extraControls,
  theme,
  className = '',
  onCollapse,
  pinned,
  onTogglePin,
  isMobileDrawer = false,
  onCloseMobile,
}: ClinicalSectionNavRailProps) {
  const visibleSections = sections.filter((s) => s.isVisible);
  const total = totalCount || visibleSections.length || 1;
  const is100Percent = completionPercentage === 100;

  const { text: alergiasText, isAlert: tieneAlergias } = allergyAlertText(patient);
  const camaText = typeof patient?.cama === 'string' || typeof patient?.cama === 'number' ? String(patient.cama) : (patient?.camaLabel || '');

  return (
    <nav
      aria-label="Navegación de secciones clínicas"
      className={`clinical-nav-rail bg-white dark:bg-slate-900 border border-[#cbd5e1] dark:border-slate-800 rounded-lg shadow-sm p-2 sm:p-3 space-y-2.5 ${
        theme?.border ? theme.border : ''
      } ${className}`}
    >
      {/* 1. FICHA LATERALIZADA DEL PACIENTE (Ahorro de Espacio Vertical) */}
      {patient && (
        <div className={`p-2 rounded-lg bg-slate-50 dark:bg-slate-800/70 border border-slate-200 dark:border-slate-700/80 text-xs space-y-1.5 ${isMobileDrawer ? 'block' : 'hidden md:block'}`}>
          <div className="flex items-start justify-between gap-1">
            <div className="min-w-0">
              <span className="font-black text-slate-900 dark:text-white truncate block text-[12px]">
                {patient.nombre}
              </span>
              <span className="text-[10.5px] text-slate-500 dark:text-slate-400 font-medium">
                {patient.edad ? `${patient.edad} años` : '—'} · {patient.sexo || '—'}
                {camaText && ` · Cama ${camaText}`}
              </span>
            </div>
            <span className="text-[9.5px] font-bold px-1.5 py-0.5 rounded bg-blue-100 dark:bg-blue-900/60 text-[#1F4E79] dark:text-blue-300 shrink-0">
              {patient.aseguradora || 'Particular'}
            </span>
          </div>

          {tieneAlergias && (
            <div className="p-1 rounded bg-rose-50 dark:bg-rose-950/60 border border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-[10px] font-bold truncate">
              Alergia: {alergiasText}
            </div>
          )}

          {/* Signos Vitales resumidos en lateral */}
          {patient.signosVitales && (
            <div className="grid grid-cols-2 gap-1 text-[10px] text-slate-600 dark:text-slate-300 pt-1 border-t border-slate-200 dark:border-slate-700">
              <div>TA: <span className="font-bold text-slate-900 dark:text-white">{patient.signosVitales.ta || '—'}</span></div>
              <div>FC: <span className="font-bold text-slate-900 dark:text-white">{patient.signosVitales.fc ? `${patient.signosVitales.fc} lpm` : '—'}</span></div>
              <div>Temp: <span className="font-bold text-slate-900 dark:text-white">{patient.signosVitales.temp ? `${patient.signosVitales.temp}°C` : '—'}</span></div>
              <div>SatO₂: <span className="font-bold text-slate-900 dark:text-white">{patient.signosVitales.satO2 ? `${patient.signosVitales.satO2}%` : '—'}</span></div>
            </div>
          )}
        </div>
      )}

      {/* 2. ACCIONES Y CONTROLES LATERALIZADOS */}
      {extraControls && (
        <div className={`pt-0.5 pb-1 border-b border-slate-200 dark:border-slate-800 space-y-1.5 ${isMobileDrawer ? 'block' : 'hidden md:block'}`}>
          {extraControls}
        </div>
      )}
      {/* Cabecera del Rail con Indicador Global de Progreso */}
      <div className={`mb-2.5 pb-2.5 border-b border-slate-200 dark:border-slate-800 ${isMobileDrawer ? 'block' : 'hidden md:block'}`}>
        <div className="flex items-center justify-between text-xs font-bold text-[#1F4E79] dark:text-blue-300 mb-1.5">
          <span className="flex items-center gap-1.5">
            <ShieldCheck className="w-4 h-4 text-[#1F4E79] dark:text-blue-400" />
            <span className="uppercase tracking-wider text-[11px]">Progreso HC</span>
          </span>
          <div className="flex items-center gap-1">
            <span className="font-mono text-[11px] font-black">
              {completedCount}/{total} ({completionPercentage}%)
            </span>
            {onTogglePin && !isMobileDrawer && (
              <button
                type="button"
                onClick={onTogglePin}
                className={`p-1 rounded-md cursor-pointer transition ${
                  pinned
                    ? 'text-[#1F4E79] dark:text-sky-300 bg-sky-100 dark:bg-sky-900/40'
                    : 'text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
                title={pinned ? 'Desanclar panel (auto-ocultar y abrir con cursor)' : 'Fijar panel lateral visible'}
                aria-label={pinned ? 'Desanclar panel lateral de secciones' : 'Fijar panel lateral de secciones'}
                aria-pressed={Boolean(pinned)}
              >
                {pinned ? <PinOff className="w-3.5 h-3.5" /> : <Pin className="w-3.5 h-3.5" />}
              </button>
            )}
            {!onTogglePin && onCollapse && !isMobileDrawer && (
              <button
                type="button"
                onClick={onCollapse}
                className="p-1 rounded-md text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer transition"
                title="Colapsar panel lateral de secciones"
                aria-label="Colapsar panel lateral de secciones"
              >
                <PanelLeftClose className="w-3.5 h-3.5" />
              </button>
            )}
            {isMobileDrawer && onCloseMobile && (
              <button
                type="button"
                onClick={onCloseMobile}
                className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer transition min-w-[36px] min-h-[36px] flex items-center justify-center"
                title="Cerrar índice de secciones"
                aria-label="Cerrar índice de secciones"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>
        </div>

        {/* Barra de Progreso */}
        <div className="w-full bg-slate-100 dark:bg-slate-800 h-2 rounded-full overflow-hidden border border-slate-200 dark:border-slate-700">
          <div
            className={`h-full transition-all duration-300 rounded-full ${
              is100Percent ? 'bg-emerald-500' : 'bg-[#1F4E79] dark:bg-blue-500'
            }`}
            style={{ width: `${Math.min(100, Math.max(0, completionPercentage))}%` }}
          />
        </div>

        {/* Estado 100% Listo para Firma */}
        {is100Percent ? (
          <div className="mt-2 px-2 py-1 rounded bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-300 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300 text-[10.5px] font-black flex items-center justify-center gap-1">
            <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
            <span>100% Completada · Lista para Firma</span>
          </div>
        ) : (
          <div className="mt-1 flex items-center justify-between text-[10px] font-semibold text-slate-500 dark:text-slate-400">
            <span className="inline-flex items-center gap-1 text-teal-600 dark:text-teal-400 font-bold" title="Los cambios se guardan localmente como borrador y sólo se asientan formalmente al presionar Guardar">
              <Save className="w-3.5 h-3.5 text-teal-600 dark:text-teal-400" /> Borrador seguro
            </span>
            <span>{total - completedCount} pendientes</span>
          </div>
        )}
      </div>

      {/* Contenedor Responsivo: Mobile Drawer o Desktop = flex-col vertical; Strip compacto móvil = flex-row */}
      <div className={`flex ${isMobileDrawer ? 'flex-col' : 'flex-row md:flex-col'} overflow-x-auto md:overflow-x-visible gap-1 scrollbar-thin scrollbar-thumb-slate-300 dark:scrollbar-thumb-slate-700`}>
        {visibleSections.map((sec, index) => {
          const isActive = activeSectionId === sec.id;
          return (
            <button
              key={sec.id}
              type="button"
              onClick={() => {
                onSectionClick(sec.id);
                if (isMobileDrawer) onCloseMobile?.();
              }}
              className={`shrink-0 ${isMobileDrawer ? 'w-full whitespace-normal min-h-[42px]' : 'md:w-full whitespace-nowrap md:whitespace-normal min-h-[34px]'} px-2.5 py-1.5 rounded-md text-xs font-semibold transition flex items-center justify-between gap-2 text-left focus-visible:outline focus-visible:outline-2 focus-visible:outline-blue-500 focus-visible:-outline-offset-1 ${
                isActive
                  ? 'bg-[#1F4E79] text-white shadow-xs font-bold border-l-4 border-cyan-400'
                  : 'text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800/70 border border-transparent'
              }`}
              title={sec.label}
              aria-current={isActive ? 'true' : undefined}
            >
              <div className="flex items-center gap-2 min-w-0">
                <span
                  className={`w-4 h-4 rounded flex items-center justify-center text-[10px] font-black shrink-0 ${
                    isActive
                      ? 'bg-white/20 text-white'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400'
                  }`}
                >
                  {index + 1}
                </span>
                <span className="truncate text-[11.5px]">{sec.shortLabel}</span>
              </div>

              <div className="shrink-0 flex items-center">
                {sec.isComplete ? (
                  <CheckCircle
                    className={`w-3.5 h-3.5 ${
                      isActive ? 'text-emerald-300' : 'text-emerald-600 dark:text-emerald-400'
                    }`}
                  />
                ) : sec.isPartial ? (
                  <div
                    className={`w-2 h-2 rounded-full ${
                      isActive ? 'bg-amber-300' : 'bg-amber-500'
                    }`}
                    title="Sección parcialmente capturada"
                  />
                ) : null}
              </div>
            </button>
          );
        })}
      </div>
    </nav>
  );
}
