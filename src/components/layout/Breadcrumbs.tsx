import type { AppSection } from '../../constants/navigation';
import { APP_SECTIONS, ACCOUNT_SECTIONS } from '../../constants/navigation';
import type { Patient, Theme } from '../../types';
import { displayFolio } from '../../utils/patientFolio';
import { ChevronRight, Home } from '../../constants/icons';

interface Props {
  activeSection: AppSection;
  patient?: Patient | null;
  clinicalTab?: string | null;
  theme?: Theme;
  onNavigateSection: (section: AppSection) => void;
  onClearPatient?: () => void;
  /** Modo compacto embebido en la barra superior de 56px */
  inline?: boolean;
}

const CLINICAL_TAB_LABELS: Record<string, string> = {
  hub: 'Resumen',
  nota: 'Notas y HC',
  solicitudes: 'Órdenes y Recetas',
  resultados: 'Resultados',
  seguros: 'Aseguradora y Caja',
  signos: 'Signos',
  receta: 'Receta',
  nom004: 'Expediente',
  informe: 'Informe médico',
  finanzas: 'Finanzas',
};

const FOCUS_LINK =
  'rounded-lg px-1.5 py-1 min-h-[44px] lg:min-h-[32px] inline-flex items-center transition cursor-pointer focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700 dark:focus-visible:outline-sky-300';

export function Breadcrumbs({
  activeSection,
  patient,
  clinicalTab,
  theme,
  onNavigateSection,
  onClearPatient,
  inline = true,
}: Props) {
  const currentSectionMeta = [...APP_SECTIONS, ...ACCOUNT_SECTIONS].find((s) => s.id === activeSection);
  const sectionLabel =
    ('shortLabel' in (currentSectionMeta || {}) && (currentSectionMeta as { shortLabel?: string }).shortLabel) ||
    currentSectionMeta?.label ||
    activeSection;

  const wrapperClass = inline
    ? 'hidden md:flex items-center gap-1 text-xs min-w-[120px] flex-1 overflow-hidden whitespace-nowrap select-none text-[var(--ms-muted)]'
    : `hidden md:flex px-3 py-1.5 text-xs items-center gap-1.5 overflow-x-auto whitespace-nowrap shrink-0 h-9 min-h-[36px] max-h-[36px] no-scrollbar border-b border-[var(--ms-border)] bg-[var(--ms-surface)] text-[var(--ms-muted)] select-none ${theme?.border || ''}`;

  return (
    <nav aria-label="Ruta de navegación (Breadcrumbs)" className={wrapperClass}>
      {/* 1. Inicio */}
      <button
        type="button"
        onClick={() => onNavigateSection('inicio')}
        className={`inline-flex items-center gap-1.5 shrink-0 hover:text-[var(--ms-text)] ${
          activeSection === 'inicio' && !patient
            ? 'text-[var(--ms-text)] font-semibold'
            : 'font-medium text-[var(--ms-muted)]'
        } ${FOCUS_LINK}`}
        title="Ir al Inicio"
        aria-current={activeSection === 'inicio' && !patient ? 'page' : undefined}
      >
        <Home className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
        <span className="hidden lg:inline">Inicio</span>
      </button>

      {/* 2. Sección actual */}
      {activeSection !== 'inicio' && (
        <>
          <ChevronRight className="w-3.5 h-3.5 opacity-55 shrink-0" aria-hidden="true" />
          <button
            type="button"
            onClick={() => {
              if (patient && onClearPatient) onClearPatient();
              onNavigateSection(activeSection);
            }}
            className={`shrink-0 hover:text-[var(--ms-text)] ${
              !patient
                ? 'text-[var(--ms-text)] font-semibold'
                : 'font-medium text-[var(--ms-muted)]'
            } ${FOCUS_LINK}`}
            aria-current={!patient ? 'page' : undefined}
          >
            {sectionLabel}
          </button>
        </>
      )}

      {/* 3. Paciente activo */}
      {patient && (
        <>
          <ChevronRight className="w-3.5 h-3.5 opacity-55 shrink-0" aria-hidden="true" />
          <span
            className={`inline-flex items-center gap-1 truncate max-w-[140px] xl:max-w-[200px] px-1 ${
              !clinicalTab ? 'text-[var(--ms-text)] font-semibold' : 'font-medium text-[var(--ms-text)]'
            }`}
            title={`${patient.nombre} (${displayFolio(patient)})`}
            aria-current={!clinicalTab ? 'page' : undefined}
          >
            <span className="truncate">{patient.nombre}</span>
            <span className="hidden 2xl:inline text-[11px] font-mono text-[var(--ms-muted)] shrink-0">
              · {displayFolio(patient)}
            </span>
          </span>
        </>
      )}

      {/* 4. Submódulo clínico */}
      {patient && clinicalTab && (
        <>
          <ChevronRight className="w-3.5 h-3.5 opacity-55 shrink-0" aria-hidden="true" />
          <span
            className="font-semibold text-[var(--ms-text)] truncate max-w-[150px]"
            aria-current="page"
          >
            {CLINICAL_TAB_LABELS[clinicalTab] || clinicalTab}
          </span>
        </>
      )}
    </nav>
  );
}
