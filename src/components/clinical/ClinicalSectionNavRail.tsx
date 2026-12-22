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
  /** Cuando se renderiza dentro de un panel unificado que ya muestra cabecera/ficha, simplifica el bloque superior. */
  compactRailMode?: boolean;
}

/**
 * ClinicalSectionNavRail — Índice de secciones clínicas con progreso en vivo.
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
  className = '',
  onCollapse,
  pinned,
  onTogglePin,
  isMobileDrawer = false,
  onCloseMobile,
  compactRailMode = false,
}: ClinicalSectionNavRailProps) {
  const visibleSections = sections.filter((s) => s.isVisible);
  const total = totalCount || visibleSections.length || 1;
  const is100Percent = completionPercentage === 100;

  const { text: alergiasText, isAlert: tieneAlergias } = allergyAlertText(patient);
  const camaText =
    typeof patient?.cama === 'string' || typeof patient?.cama === 'number'
      ? String(patient.cama)
      : patient?.camaLabel || '';

  return (
    <nav
      aria-label="Navegación de secciones clínicas"
      className={`clinical-nav-rail bg-[var(--ms-surface)] text-[var(--ms-text)] border border-[var(--ms-border)] rounded-2xl p-2.5 sm:p-3 space-y-2.5 ${className}`}
    >
      {/* Ficha compacta del paciente */}
      {patient && !compactRailMode && (
        <div
          className={`p-2.5 rounded-xl bg-[var(--ms-bg-canvas)] border border-[var(--ms-border)] text-xs space-y-1.5 ${
            isMobileDrawer ? 'block' : 'hidden md:block'
          }`}
        >
          <div className="flex items-start justify-between gap-1.5">
            <div className="min-w-0">
              <span className="font-semibold text-[var(--ms-text)] truncate block text-xs">
                {patient.nombre}
              </span>
              <span className="text-[11px] text-[var(--ms-muted)] font-normal">
                {patient.edad ? `${patient.edad} años` : '—'} · {patient.sexo || '—'}
                {camaText && ` · Cama ${camaText}`}
              </span>
            </div>
            <span className="text-[10px] font-medium px-2 py-0.5 rounded-full bg-[var(--ms-brand-soft)] text-[var(--ms-primary)] dark:bg-sky-500/20 dark:text-sky-200 shrink-0">
              {patient.aseguradora || 'Particular'}
            </span>
          </div>

          {tieneAlergias && (
            <div className="px-2 py-1 rounded-lg bg-rose-500/15 border border-rose-500/30 text-rose-700 dark:text-rose-200 text-[11px] font-medium truncate">
              Alergia: {alergiasText}
            </div>
          )}

          {patient.signosVitales && (
            <div className="grid grid-cols-2 gap-1 text-[11px] text-[var(--ms-muted)] pt-1.5 border-t border-[var(--ms-border)] tabular-nums">
              <div>
                TA:{' '}
                <span className="font-medium text-[var(--ms-text)]">
                  {patient.signosVitales.ta || '—'}
                </span>
              </div>
              <div>
                FC:{' '}
                <span className="font-medium text-[var(--ms-text)]">
                  {patient.signosVitales.fc ? `${patient.signosVitales.fc} lpm` : '—'}
                </span>
              </div>
              <div>
                Temp:{' '}
                <span className="font-medium text-[var(--ms-text)]">
                  {patient.signosVitales.temp ? `${patient.signosVitales.temp}°C` : '—'}
                </span>
              </div>
              <div>
                SatO₂:{' '}
                <span className="font-medium text-[var(--ms-text)]">
                  {patient.signosVitales.satO2 ? `${patient.signosVitales.satO2}%` : '—'}
                </span>
              </div>
            </div>
          )}
        </div>
      )}

      {extraControls && (
        <div
          className={`pt-0.5 pb-1 border-b border-[var(--ms-border)] space-y-1.5 ${
            isMobileDrawer ? 'block' : 'hidden md:block'
          }`}
        >
          {extraControls}
        </div>
      )}

      {/* Indicador Global de Progreso */}
      <div
        className={`pb-2.5 border-b border-[var(--ms-border)] ${
          isMobileDrawer || compactRailMode ? 'block' : 'hidden md:block'
        }`}
      >
        <div className="flex items-center justify-between text-xs font-semibold text-[var(--ms-text)] mb-1.5">
          <span className="flex items-center gap-1.5">
            <ShieldCheck className="w-4 h-4 text-[var(--ms-primary)] dark:text-sky-300" aria-hidden />
            <span className="uppercase tracking-wider text-[11px] text-[var(--ms-muted)]">Progreso HC</span>
          </span>
          <div className="flex items-center gap-1">
            <span className="font-mono text-[11px] font-semibold tabular-nums text-[var(--ms-text)]">
              {completedCount}/{total} ({completionPercentage}%)
            </span>
            {onTogglePin && !isMobileDrawer && !compactRailMode && (
              <button
                type="button"
                onClick={onTogglePin}
                className={`p-1 rounded-lg cursor-pointer transition ${
                  pinned
                    ? 'bg-[var(--ms-brand-soft)] text-[var(--ms-primary)] dark:bg-sky-500/20 dark:text-sky-200'
                    : 'text-[var(--ms-muted)] hover:text-[var(--ms-text)] hover:bg-[var(--ms-surface-alt)]'
                }`}
                title={pinned ? 'Desanclar panel' : 'Fijar panel lateral visible'}
                aria-label={pinned ? 'Desanclar panel lateral de secciones' : 'Fijar panel lateral de secciones'}
                aria-pressed={Boolean(pinned)}
              >
                {pinned ? <PinOff className="w-3.5 h-3.5" aria-hidden /> : <Pin className="w-3.5 h-3.5" aria-hidden />}
              </button>
            )}
            {!onTogglePin && onCollapse && !isMobileDrawer && !compactRailMode && (
              <button
                type="button"
                onClick={onCollapse}
                className="p-1 rounded-lg text-[var(--ms-muted)] hover:text-[var(--ms-text)] hover:bg-[var(--ms-surface-alt)] cursor-pointer transition"
                title="Colapsar panel lateral de secciones"
                aria-label="Colapsar panel lateral de secciones"
              >
                <PanelLeftClose className="w-3.5 h-3.5" aria-hidden />
              </button>
            )}
            {isMobileDrawer && onCloseMobile && !compactRailMode && (
              <button
                type="button"
                onClick={onCloseMobile}
                className="p-1.5 rounded-xl text-[var(--ms-muted)] hover:text-[var(--ms-text)] hover:bg-[var(--ms-surface-alt)] cursor-pointer transition min-w-[44px] min-h-[44px] flex items-center justify-center"
                title="Cerrar índice de secciones"
                aria-label="Cerrar índice de secciones"
              >
                <X className="w-4 h-4" aria-hidden />
              </button>
            )}
          </div>
        </div>

        <div className="w-full bg-[var(--ms-surface-alt)] h-2 rounded-full overflow-hidden border border-[var(--ms-border)]">
          <div
            className={`h-full transition-[width] duration-300 rounded-full ${
              is100Percent ? 'bg-emerald-600' : 'bg-[var(--ms-primary)] dark:bg-[var(--ms-primary-dark)]'
            }`}
            style={{ width: `${Math.min(100, Math.max(0, completionPercentage))}%` }}
          />
        </div>

        {is100Percent ? (
          <div className="mt-2 px-2 py-1 rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-800 dark:text-emerald-200 text-[11px] font-semibold flex items-center justify-center gap-1">
            <Check className="w-3.5 h-3.5" aria-hidden />
            <span>100% completada</span>
          </div>
        ) : (
          <div className="mt-1.5 flex items-center justify-between text-[11px] font-normal text-[var(--ms-muted)]">
            <span
              className="inline-flex items-center gap-1 text-[var(--ms-text)] font-medium"
              title="Los cambios permanecen en borrador hasta confirmar creación"
            >
              <Save className="w-3 h-3 text-[var(--ms-muted)]" aria-hidden />
              <span>Borrador seguro</span>
            </span>
            <span className="tabular-nums">{total - completedCount} pendientes</span>
          </div>
        )}
      </div>

      {/* Lista de secciones */}
      <div
        className={`flex ${
          isMobileDrawer || compactRailMode ? 'flex-col' : 'flex-row md:flex-col'
        } overflow-x-auto md:overflow-x-visible gap-1`}
      >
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
              className={`shrink-0 ${
                isMobileDrawer || compactRailMode
                  ? 'w-full whitespace-normal min-h-[44px] lg:min-h-[34px]'
                  : 'md:w-full whitespace-nowrap md:whitespace-normal min-h-[44px] lg:min-h-[34px]'
              } px-2.5 py-1.5 rounded-xl text-xs transition flex items-center justify-between gap-2 text-left cursor-pointer focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--ms-primary)] focus-visible:-outline-offset-1 ${
                isActive
                  ? 'bg-[var(--ms-brand-soft)] text-[var(--ms-primary)] dark:bg-sky-500/20 dark:text-sky-200 font-semibold border-l-2 border-[var(--ms-primary)] dark:border-sky-400'
                  : 'text-[var(--ms-muted)] hover:text-[var(--ms-text)] hover:bg-[var(--ms-surface-alt)] font-medium border border-transparent'
              }`}
              title={sec.label}
              aria-current={isActive ? 'true' : undefined}
            >
              <div className="flex items-center gap-2 min-w-0">
                <span
                  className={`w-5 h-5 rounded-md flex items-center justify-center text-[10px] font-semibold tabular-nums shrink-0 ${
                    isActive
                      ? 'bg-[var(--ms-primary)] text-[var(--ms-on-primary)] dark:bg-[var(--ms-primary-dark)] dark:text-[var(--ms-on-primary-dark)]'
                      : 'bg-[var(--ms-surface-alt)] text-[var(--ms-muted)]'
                  }`}
                >
                  {index + 1}
                </span>
                <span className="truncate text-xs">{sec.shortLabel}</span>
              </div>

              <div className="shrink-0 flex items-center">
                {sec.isComplete ? (
                  <CheckCircle
                    className={`w-3.5 h-3.5 ${
                      isActive ? 'text-emerald-600 dark:text-emerald-300' : 'text-emerald-600 dark:text-emerald-400'
                    }`}
                    aria-hidden
                  />
                ) : sec.isPartial ? (
                  <div
                    className="w-2 h-2 rounded-full bg-amber-500"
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
