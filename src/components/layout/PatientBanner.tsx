import { useMemo } from 'react';
import type { Patient } from '../../types';
import type { UserProfile } from '../../types/auth';
import { formatReceptionDateTime } from '../../utils/datetime';
import { DateValue } from '../ui/DateValue';
import {
  ArrowRight,
  CheckCircle,
  FileText,
  ChevronLeft,
  ChevronRight,
  Users,
  Bed,
  LogOut,
  AlertTriangle,
} from '../../constants/icons';
import { PanelRight } from 'lucide-react';
import {
  getWorkflowTransitions,
  statusChoicesFor,
} from '../../constants/patientStatus';
import { dischargeActionFor } from '../../constants/clinicalWorkflow';
import { displayFolio } from '../../utils/patientFolio';
import { allergyAlertText } from '../../utils/patientAllergies';

interface Props {
  patient: Patient;
  isDark?: boolean;
  canChangeStatus: boolean;
  canDelete?: boolean;
  canEditDemographics?: boolean;
  profile?: UserProfile | null;
  onStatusChange: (estado: Patient['estado']) => void;
  /** Hospitalizados: abre la nota de egreso. Ambulatorio / consulta general usan Alta directa. */
  onOpenAltaNote?: () => void;
  /** Finalizar consulta ambulatoria: actualiza automáticamente a Alta por consulta ambulatoria. */
  onFinalizeConsult?: () => void;
  /** Hospitalizar paciente y abrir Nota de ingreso a hospitalización. */
  onHospitalize?: () => void;
  onDelete?: () => void;
  onEditDemographics?: () => void;
  onClosePatient?: () => void;
  onToggleQueue?: () => void;
  queueOpen?: boolean;
  onToggleTools?: () => void;
  toolsOpen?: boolean;
  onNavigateClinicalTab?: (tab: string) => void;
  onPrevPatient?: () => void;
  onNextPatient?: () => void;
  hasPrevPatient?: boolean;
  hasNextPatient?: boolean;
  /** Banner corto al editar historia clínica: nombre, estado, sin herramientas extra. */
  compact?: boolean;
  /** Persiste médico / enfermería asignados. */
  onSavePatient?: (patch: Partial<Patient> & { id: string }) => void | Promise<void>;
}

const TRIAGE_BADGE_MAP: Record<Patient['prioridad'], { chip: string; dot: string }> = {
  Rojo: {
    chip: 'bg-rose-500/15 text-rose-700 dark:bg-rose-500/20 dark:text-rose-200 border border-rose-500/30',
    dot: 'bg-rose-600 dark:bg-rose-400',
  },
  Naranja: {
    chip: 'bg-orange-500/15 text-orange-800 dark:bg-orange-500/20 dark:text-orange-200 border border-orange-500/30',
    dot: 'bg-orange-500 dark:bg-orange-400',
  },
  Amarillo: {
    chip: 'bg-amber-500/15 text-amber-800 dark:bg-amber-500/20 dark:text-amber-200 border border-amber-500/30',
    dot: 'bg-amber-500 dark:bg-amber-400',
  },
  Verde: {
    chip: 'bg-emerald-500/15 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-200 border border-emerald-500/30',
    dot: 'bg-emerald-600 dark:bg-emerald-400',
  },
  Azul: {
    chip: 'bg-sky-500/15 text-sky-700 dark:bg-sky-500/20 dark:text-sky-200 border border-sky-500/30',
    dot: 'bg-sky-600 dark:bg-sky-400',
  },
};

function getTriageBadge(prioridad?: Patient['prioridad'] | string | null): {
  chip: string;
  dot: string;
  label: string;
} {
  if (prioridad && Object.prototype.hasOwnProperty.call(TRIAGE_BADGE_MAP, prioridad)) {
    const key = prioridad as Patient['prioridad'];
    return { ...TRIAGE_BADGE_MAP[key], label: key };
  }
  const cleanLabel = typeof prioridad === 'string' ? prioridad.trim() : '';
  return {
    chip: 'bg-[var(--ms-surface-alt)] text-[var(--ms-muted)] border border-[var(--ms-border)]',
    dot: 'bg-slate-400',
    label: cleanLabel || 'Sin triage',
  };
}

export function PatientBanner({
  patient,
  canChangeStatus,
  onStatusChange,
  onOpenAltaNote,
  onFinalizeConsult,
  onHospitalize,
  onClosePatient,
  onToggleQueue,
  queueOpen = false,
  onToggleTools,
  toolsOpen = false,
  onPrevPatient,
  onNextPatient,
  hasPrevPatient = false,
  hasNextPatient = false,
}: Props) {
  const { hora } = formatReceptionDateTime(patient.fechaIngreso, patient.horaRecepcion);
  const transitions = getWorkflowTransitions(patient);
  const statusChoices = statusChoicesFor(patient);
  const discharge = dischargeActionFor(patient);
  const triage = getTriageBadge(patient.prioridad);
  const { text: alergiasTexto, isAlert: tieneAlergias } = allergyAlertText(patient);

  const inlineVitals = useMemo(() => {
    const sv = patient.signosVitales;
    if (!sv) return null;
    const parts: string[] = [];
    if (sv.ta) parts.push(`T/A ${sv.ta}`);
    if (sv.fc) parts.push(`FC ${sv.fc}`);
    if (sv.satO2) parts.push(`SpO₂ ${sv.satO2}%`);
    if (sv.temp) parts.push(`${sv.temp}°C`);
    return parts.length > 0 ? parts.slice(0, 3).join(' · ') : null;
  }, [patient.signosVitales]);

  const bedLabel = patient.camaLabel || patient.camaId || '';

  return (
    <div
      className="his-banner-data bg-[var(--ms-surface)] text-[var(--ms-text)] border-b border-[var(--ms-border)] shrink-0 px-2.5 sm:px-3 lg:px-4 py-1 min-h-[52px] flex flex-wrap lg:flex-nowrap items-center justify-between gap-2 min-w-0"
      role="region"
      aria-label="Datos del paciente"
    >
      {/* Bloque izquierdo: identidad, navegación anterior/siguiente, folio, triage, alergias, signos en línea y cama */}
      <div className="flex items-center gap-1.5 sm:gap-2 min-w-0 flex-1 flex-wrap lg:flex-nowrap">
        <div className="flex items-center gap-1.5 min-w-0">
          <h2 className="text-sm sm:text-[15px] font-semibold truncate tracking-tight text-[var(--ms-text)] max-w-[165px] sm:max-w-[240px] xl:max-w-[300px]">
            {patient.nombre}
          </h2>
          {(onPrevPatient || onNextPatient) && (
            <div className="inline-flex items-center rounded-xl border border-[var(--ms-border)] bg-[var(--ms-bg-canvas)] p-0.5 shrink-0">
              <button
                type="button"
                onClick={onPrevPatient}
                disabled={!hasPrevPatient}
                className="p-1 min-h-[40px] min-w-[40px] lg:min-h-[28px] lg:min-w-[28px] rounded-lg text-[var(--ms-text)] hover:bg-[var(--ms-surface-alt)] disabled:opacity-30 disabled:hover:bg-transparent flex items-center justify-center transition cursor-pointer disabled:cursor-not-allowed"
                title="Paciente anterior en la lista"
                aria-label="Paciente anterior"
              >
                <ChevronLeft className="w-3.5 h-3.5" aria-hidden />
              </button>
              <span className="w-px h-3.5 bg-[var(--ms-border)]" aria-hidden />
              <button
                type="button"
                onClick={onNextPatient}
                disabled={!hasNextPatient}
                className="p-1 min-h-[40px] min-w-[40px] lg:min-h-[28px] lg:min-w-[28px] rounded-lg text-[var(--ms-text)] hover:bg-[var(--ms-surface-alt)] disabled:opacity-30 disabled:hover:bg-transparent flex items-center justify-center transition cursor-pointer disabled:cursor-not-allowed"
                title="Siguiente paciente en la lista"
                aria-label="Siguiente paciente"
              >
                <ChevronRight className="w-3.5 h-3.5" aria-hidden />
              </button>
            </div>
          )}
        </div>

        <span
          className="hidden sm:inline-flex items-center px-2 py-0.5 rounded-lg border border-[var(--ms-border)] bg-[var(--ms-bg-canvas)] text-[11px] font-mono tabular-nums text-[var(--ms-muted)] shrink-0"
          title={`Ingreso ${hora}`}
        >
          {displayFolio(patient)}
        </span>

        <span
          className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-medium shrink-0 ${triage.chip}`}
          title={`Prioridad Triage: ${triage.label}`}
        >
          <span className={`w-1.5 h-1.5 rounded-full ${triage.dot}`} aria-hidden />
          <span>{triage.label}</span>
        </span>

        {tieneAlergias ? (
          <span
            className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-medium bg-rose-500/15 text-rose-700 dark:bg-rose-500/20 dark:text-rose-200 border border-rose-500/30 max-w-[170px] sm:max-w-[220px] truncate shrink-0"
            title={`Alergias registradas: ${alergiasTexto}`}
          >
            <AlertTriangle className="w-3 h-3 shrink-0" aria-hidden />
            <span className="truncate">Alergias: {alergiasTexto}</span>
          </span>
        ) : (
          <span
            className="hidden xl:inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-normal bg-[var(--ms-surface-alt)] text-[var(--ms-muted)] border border-[var(--ms-border)] shrink-0"
            title="Sin alergias registradas o negadas"
          >
            Sin alergias
          </span>
        )}

        {inlineVitals && (
          <span
            className="hidden 2xl:inline-flex items-center px-2 py-0.5 rounded-lg bg-[var(--ms-bg-canvas)] border border-[var(--ms-border)] text-[11px] font-normal tabular-nums text-[var(--ms-muted)] shrink-0"
            title="Signos vitales en línea"
          >
            {inlineVitals}
          </span>
        )}

        {bedLabel && (
          <span
            className="hidden xl:inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-[var(--ms-surface-alt)] border border-[var(--ms-border)] text-[11px] font-medium font-mono text-[var(--ms-text)] shrink-0"
            title="Cama o ubicación asignada"
          >
            <Bed className="w-3 h-3 text-[var(--ms-muted)] shrink-0" aria-hidden />
            <span>{bedLabel}</span>
          </span>
        )}
      </div>

      {/* Bloque derecho: recepción/estado, flujo siguiente, Cola, Herramientas y Salir */}
      <div className="flex items-center gap-1.5 shrink-0 flex-wrap sm:flex-nowrap max-w-full">
        <span className="hidden 2xl:inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-[var(--ms-bg-canvas)] border border-[var(--ms-border)] text-[11px] text-[var(--ms-muted)] tabular-nums shrink-0">
          <DateValue value={hora} />
        </span>

        {canChangeStatus ? (
          <select
            id="estado-paciente"
            value={patient.estado}
            onChange={(e) => onStatusChange(e.target.value as Patient['estado'])}
            className="text-xs font-medium bg-[var(--ms-bg-canvas)] border border-[var(--ms-border)] text-[var(--ms-text)] rounded-xl px-2.5 py-1 min-h-[44px] lg:min-h-[34px] max-w-[165px] focus:outline-none focus:ring-2 focus:ring-[var(--ms-primary)] cursor-pointer"
            aria-label="Estado del paciente"
          >
            {statusChoices.map((st) => (
              <option key={st} value={st}>
                {st}
              </option>
            ))}
          </select>
        ) : (
          <span className="text-xs font-medium text-[var(--ms-muted)] px-2.5 py-1 border border-[var(--ms-border)] bg-[var(--ms-bg-canvas)] rounded-xl">
            {patient.estado}
          </span>
        )}

        {canChangeStatus && discharge?.kind === 'quick' && (
          <button
            type="button"
            onClick={() => (onFinalizeConsult ? onFinalizeConsult() : onStatusChange('Alta'))}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-white px-3 py-1 rounded-xl bg-emerald-700 hover:bg-emerald-800 shrink-0 transition cursor-pointer min-h-[44px] lg:min-h-[34px]"
            title="Finalizar consulta y actualizar a Alta por consulta ambulatoria"
          >
            <CheckCircle className="w-3.5 h-3.5" aria-hidden />
            <span>Finalizar consulta</span>
          </button>
        )}

        {canChangeStatus && !patient.anulado && patient.estado !== 'Alta' && discharge?.kind !== 'withNote' && onHospitalize && (
          <button
            type="button"
            onClick={onHospitalize}
            className="inline-flex items-center gap-1.5 text-xs font-semibold px-2.5 py-1 rounded-xl border border-sky-300 dark:border-sky-700 bg-sky-50 dark:bg-sky-950/60 text-sky-800 dark:text-sky-200 hover:bg-sky-100 dark:hover:bg-sky-900/70 shrink-0 transition cursor-pointer min-h-[44px] lg:min-h-[34px]"
            title="Hospitalizar paciente y abrir Nota de ingreso a hospitalización"
          >
            <Bed className="w-3.5 h-3.5" aria-hidden />
            <span className="hidden sm:inline">Hospitalizar</span>
          </button>
        )}

        {canChangeStatus && discharge?.kind === 'withNote' && (
          <button
            type="button"
            onClick={() => onOpenAltaNote?.()}
            disabled={!onOpenAltaNote}
            className="his-btn-primary !py-1 !px-3 !text-xs !min-h-[44px] lg:!min-h-[34px] shrink-0 disabled:opacity-50"
            title="Alta hospitalaria: requiere Nota de egreso"
          >
            <FileText className="w-3.5 h-3.5" aria-hidden />
            <span>Alta con nota</span>
          </button>
        )}

        {canChangeStatus && !discharge && transitions.primaryNext && transitions.primaryNext.status !== 'Alta' && (
          <button
            type="button"
            onClick={() => onStatusChange(transitions.primaryNext!.status)}
            className="hidden xl:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl text-xs font-medium border border-[var(--ms-border)] bg-[var(--ms-surface-alt)] hover:bg-[var(--ms-bg-canvas)] text-[var(--ms-text)] shrink-0 transition cursor-pointer min-h-[34px]"
            title={`Avanzar al siguiente estatus: ${transitions.primaryNext.status}`}
          >
            <span className="max-w-[150px] truncate">{transitions.primaryNext.label}</span>
            <ArrowRight className="w-3 h-3 text-[var(--ms-muted)] shrink-0" aria-hidden />
          </button>
        )}

        {onToggleQueue && (
          <button
            type="button"
            onClick={onToggleQueue}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl text-xs font-medium border shrink-0 min-h-[44px] lg:min-h-[34px] transition cursor-pointer ${
              queueOpen
                ? 'bg-[var(--ms-brand-soft)] text-[var(--ms-primary)] dark:bg-sky-500/20 dark:text-sky-200 border-[var(--ms-primary)] dark:border-sky-400/40'
                : 'bg-[var(--ms-bg-canvas)] hover:bg-[var(--ms-surface-alt)] text-[var(--ms-text)] border-[var(--ms-border)]'
            }`}
            title="Abrir o cerrar cola de pacientes"
            aria-label="Abrir o cerrar cola de pacientes"
            aria-expanded={queueOpen}
          >
            <Users className="w-3.5 h-3.5 shrink-0" aria-hidden />
            <span className="hidden xl:inline">Cola</span>
          </button>
        )}

        {onToggleTools && (
          <button
            type="button"
            onClick={onToggleTools}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl text-xs font-medium shrink-0 min-h-[44px] lg:min-h-[34px] transition cursor-pointer border ${
              toolsOpen
                ? 'bg-[var(--ms-brand-soft)] text-[var(--ms-primary)] dark:bg-sky-500/20 dark:text-sky-200 border-[var(--ms-primary)] dark:border-sky-400/40'
                : 'bg-[var(--ms-bg-canvas)] hover:bg-[var(--ms-surface-alt)] text-[var(--ms-text)] border-[var(--ms-border)]'
            }`}
            title={toolsOpen ? 'Cerrar panel de herramientas clínicas' : 'Abrir herramientas y ficha del paciente'}
            aria-label={toolsOpen ? 'Cerrar herramientas del paciente' : 'Abrir herramientas del paciente'}
            aria-expanded={toolsOpen}
          >
            <PanelRight className="w-3.5 h-3.5 shrink-0" aria-hidden />
            <span className="hidden md:inline">Herramientas</span>
          </button>
        )}

        {onClosePatient && (
          <button
            type="button"
            onClick={onClosePatient}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-[var(--ms-muted)] hover:text-[var(--ms-text)] px-2.5 py-1 rounded-xl bg-[var(--ms-bg-canvas)] hover:bg-[var(--ms-surface-alt)] border border-[var(--ms-border)] shrink-0 min-h-[44px] lg:min-h-[34px] transition cursor-pointer"
            title="Salir del expediente y volver a la lista"
            aria-label="Salir del expediente"
          >
            <LogOut className="w-3.5 h-3.5 shrink-0" aria-hidden />
            <span className="hidden sm:inline">Salir</span>
          </button>
        )}
      </div>
    </div>
  );
}
