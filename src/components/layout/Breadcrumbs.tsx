import type { AppSection } from '../../constants/navigation';
import { APP_SECTIONS } from '../../constants/navigation';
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
}

const CLINICAL_TAB_LABELS: Record<string, string> = {
  signos: '1. Triage y Signos',
  nota: '2. Consulta NOM-004',
  solicitudes: '3. Solicitudes Médicas',
  receta: '4. Receta y Farmacia',
  nom004: '5. Expediente Digital',
  finanzas: '6. Finanzas y Cobro',
  informe: '7. Informe Aseguradora',
};

export function Breadcrumbs({
  activeSection,
  patient,
  clinicalTab,
  theme,
  onNavigateSection,
  onClearPatient,
}: Props) {
  const currentSectionMeta = APP_SECTIONS.find((s) => s.id === activeSection);
  const sectionLabel = currentSectionMeta?.label || activeSection;

  return (
    <nav
      aria-label="Ruta de navegación (Breadcrumbs)"
      className={`px-3 py-1.5 text-xs flex items-center gap-1.5 overflow-x-auto whitespace-nowrap border-b border-slate-200/80 dark:border-slate-800/80 bg-slate-50/90 dark:bg-slate-900/60 text-slate-600 dark:text-slate-400 select-none ${theme?.border || ''}`}
    >
      {/* 1. Inicio */}
      <button
        type="button"
        onClick={() => onNavigateSection('inicio')}
        className="inline-flex items-center gap-1 hover:text-blue-600 dark:hover:text-teal-400 font-semibold transition"
        title="Ir al Inicio"
      >
        <Home className="w-3.5 h-3.5" />
        <span className="hidden sm:inline">Inicio</span>
      </button>

      {/* 2. Sección Actual */}
      {activeSection !== 'inicio' && (
        <>
          <ChevronRight className="w-3 h-3 text-slate-400 shrink-0" />
          <button
            type="button"
            onClick={() => {
              if (patient && onClearPatient) onClearPatient();
              onNavigateSection(activeSection);
            }}
            className={`font-bold transition hover:text-blue-600 dark:hover:text-teal-400 ${
              !patient ? 'text-blue-600 dark:text-teal-400' : ''
            }`}
          >
            {sectionLabel}
          </button>
        </>
      )}

      {/* 3. Paciente Activo */}
      {patient && (
        <>
          <ChevronRight className="w-3 h-3 text-slate-400 shrink-0" />
          <button
            type="button"
            onClick={() => onNavigateSection('urgencias')}
            className={`font-bold transition truncate max-w-[200px] sm:max-w-xs hover:text-blue-600 dark:hover:text-teal-400 ${
              !clinicalTab ? 'text-blue-600 dark:text-teal-400' : ''
            }`}
            title={`${patient.nombre} (${displayFolio(patient)})`}
          >
            <span>{patient.nombre}</span>
            <span className="ml-1 text-[11px] font-mono opacity-70">({displayFolio(patient)})</span>
          </button>
        </>
      )}

      {/* 4. Pestaña o Submódulo Clínico */}
      {patient && clinicalTab && (
        <>
          <ChevronRight className="w-3 h-3 text-slate-400 shrink-0" />
          <span className="font-extrabold text-blue-600 dark:text-teal-400">
            {CLINICAL_TAB_LABELS[clinicalTab] || clinicalTab}
          </span>
        </>
      )}

      {/* Botón de escape rápido en la esquina derecha */}
      {patient && onClearPatient && (
        <div className="ml-auto pl-3 shrink-0">
          <button
            type="button"
            onClick={() => onClearPatient()}
            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[11px] font-bold text-slate-600 dark:text-slate-300 hover:text-rose-600 dark:hover:text-rose-400 bg-white/70 dark:bg-slate-800/80 hover:bg-rose-50 dark:hover:bg-rose-950/40 border border-slate-300 dark:border-slate-700 transition shadow-2xs"
            title="Deseleccionar paciente y regresar a la lista"
          >
            <span>← Volver a lista de pacientes</span>
          </button>
        </div>
      )}
    </nav>
  );
}
