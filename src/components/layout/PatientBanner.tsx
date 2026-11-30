import { useState, useMemo } from 'react';
import type { Patient } from '../../types';
import type { UserProfile } from '../../types/auth';
import { prioridadStyles } from '../../theme/hospitalTheme';
import { formatBirthDate, formatReceptionDateTime } from '../../utils/datetime';
import { DateValue } from '../ui/DateValue';
import { ageLabel } from '../../utils/patientAge';
import { PatientScanLinks } from '../PatientScanLinks';
import {
  ArrowRight,
  Clock,
  CheckCircle,
  FileText,
  X,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  ChevronUp,
  Users,
} from '../../constants/icons.tsx';
import { PanelRight } from 'lucide-react';
import {
  getWorkflowTransitions,
  statusChoicesFor,
} from '../../constants/patientStatus';
import { dischargeActionFor } from '../../constants/clinicalWorkflow';
import { displayFolio } from '../../utils/patientFolio';
import { allergyAlertText } from '../../utils/patientAllergies';
import { StaffAssignmentBar } from '../StaffAssignmentBar';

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
  onDelete?: () => void;
  onEditDemographics?: () => void;
  onClosePatient?: () => void;
  onToggleQueue?: () => void;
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

export function PatientBanner({
  patient,
  isDark,
  canChangeStatus,
  canDelete: _canDelete,
  canEditDemographics: _canEditDemographics,
  profile,
  onStatusChange,
  onOpenAltaNote,
  onDelete: _onDelete,
  onEditDemographics: _onEditDemographics,
  onClosePatient,
  onToggleQueue,
  onToggleTools,
  toolsOpen = false,
  onNavigateClinicalTab: _onNavigateClinicalTab,
  onPrevPatient,
  onNextPatient,
  hasPrevPatient = false,
  hasNextPatient = false,
  compact,
  onSavePatient,
}: Props) {
  const [showFullDetails, setShowFullDetails] = useState<boolean>(() => {
    try {
      return localStorage.getItem('mediswift_banner_expanded') === 'true';
    } catch {
      return false;
    }
  });

  const toggleDetails = () => {
    setShowFullDetails((prev) => {
      const next = !prev;
      try {
        localStorage.setItem('mediswift_banner_expanded', String(next));
      } catch {}
      return next;
    });
  };
  const { fecha, hora } = formatReceptionDateTime(patient.fechaIngreso, patient.horaRecepcion);
  const transitions = getWorkflowTransitions(patient);
  const statusChoices = statusChoicesFor(patient);
  const discharge = dischargeActionFor(patient);

  const { text: alergiasTexto, isAlert: tieneAlergias } = allergyAlertText(patient);

  // Cálculo de tiempo transcurrido desde la recepción
  const tiempoTranscurrido = useMemo(() => {
    try {
      const baseDate = new Date(patient.fechaIngreso);
      if (patient.horaRecepcion) {
        const timeMatch = patient.horaRecepcion.match(/(\d{1,2}):(\d{2})(?::(\d{2}))?\s*(am|pm)?/i);
        if (timeMatch) {
          let h = parseInt(timeMatch[1], 10);
          const m = parseInt(timeMatch[2], 10);
          const meridian = timeMatch[4]?.toLowerCase();
          if (meridian === 'pm' && h < 12) h += 12;
          if (meridian === 'am' && h === 12) h = 0;
          baseDate.setHours(h, m, 0, 0);
        }
      }
      const diffMs = Date.now() - baseDate.getTime();
      if (diffMs < 0 || Number.isNaN(diffMs)) return null;
      const totalMinutes = Math.floor(diffMs / 60000);
      const hours = Math.floor(totalMinutes / 60);
      const minutes = totalMinutes % 60;
      if (hours > 24) {
        const days = Math.floor(hours / 24);
        return `${days}d ${hours % 24}h`;
      }
      return `${hours}h ${minutes}m`;
    } catch {
      return null;
    }
  }, [patient.fechaIngreso, patient.horaRecepcion]);

  const fields = [
    { label: 'Folio', value: displayFolio(patient), mono: true },
    ...(patient.camaLabel || patient.camaId
      ? [
          { label: 'Cama', value: patient.camaLabel || patient.camaId || '—', highlight: true },
          { label: 'Ubicación', value: patient.habitacion || patient.areaId || '—' },
        ]
      : []),
    { label: 'Edad', value: ageLabel(patient) },
    { label: 'Nacimiento', value: formatBirthDate(patient.fechaNacimiento), date: true },
    { label: 'Sexo', value: patient.sexo === 'M' ? 'Masc.' : patient.sexo === 'F' ? 'Fem.' : '—' },
    { label: 'Hora recepción', value: hora, highlight: true, date: true },
    { label: 'Fecha ingreso', value: fecha, date: true },
    { label: 'Aseguradora', value: patient.aseguradora },
    { label: 'Póliza', value: patient.poliza || '—' },
    { label: 'Siniestro', value: patient.siniestro || '—' },
  ];

  return (
    <div className="his-banner-data border-b shrink-0" role="region" aria-label="Datos del paciente">
      {/* Barra superior con paciente, estado y herramientas */}
      <div className="bg-gradient-to-r from-[#071322] via-mdc-navy to-[#0a1f38] text-white px-2.5 sm:px-3 lg:px-4 py-1.5 flex flex-wrap items-center justify-between gap-1.5 border-b border-slate-700/60 min-w-0">
        <div className="flex items-center gap-1.5 sm:gap-2.5 min-w-0 flex-1 flex-wrap">
          <div className="flex items-center gap-1.5 min-w-0">
            <h2 className="text-sm sm:text-base lg:text-lg font-black truncate tracking-tight max-w-[200px] sm:max-w-[380px] md:max-w-none">{patient.nombre}</h2>
            {(onPrevPatient || onNextPatient) && (
              <div className="inline-flex items-center rounded-lg border border-slate-700 bg-slate-800/80 p-0.5 shadow-xs shrink-0">
                <button
                  type="button"
                  onClick={onPrevPatient}
                  disabled={!hasPrevPatient}
                  className="px-1.5 sm:px-2 py-1 text-[11px] font-bold rounded-md text-slate-200 hover:bg-slate-700 disabled:opacity-30 disabled:hover:bg-transparent flex items-center gap-1 transition"
                  title="Paciente anterior (en la lista activa)"
                >
                  <ChevronLeft className="w-3.5 h-3.5" />
                  <span className="hidden md:inline">Anterior</span>
                </button>
                <div className="w-px h-3 bg-slate-700 mx-0.5" />
                <button
                  type="button"
                  onClick={onNextPatient}
                  disabled={!hasNextPatient}
                  className="px-1.5 sm:px-2 py-1 text-[11px] font-bold rounded-md text-slate-200 hover:bg-slate-700 disabled:opacity-30 disabled:hover:bg-transparent flex items-center gap-1 transition"
                  title="Siguiente paciente (en la lista activa)"
                >
                  <span className="hidden md:inline">Siguiente</span>
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>
            )}
          </div>
          <span className="text-[11px] font-mono text-slate-300 hidden sm:inline shrink-0">{displayFolio(patient)}</span>
          <span className={`px-2.5 py-0.5 text-xs rounded-full font-black shadow-sm shrink-0 ${prioridadStyles[patient.prioridad]}`}>
            {patient.prioridad}
          </span>

          {/* Chip de Alergias Prominente de Seguridad */}
          <span
            className={`text-xs px-2.5 py-0.5 rounded-lg font-black shadow-sm border inline-flex items-center gap-1 shrink-0 ${
              tieneAlergias
                ? 'bg-red-600/30 text-red-200 border-red-500 ring-1 ring-red-400/50'
                : 'bg-slate-800 text-slate-300 border-slate-700'
            }`}
            title={tieneAlergias ? `Alergias registradas: ${alergiasTexto}` : 'Sin alergias registradas o negadas'}
          >
            {tieneAlergias ? `Alergias: ${alergiasTexto}` : 'Sin alergias'}
          </span>

          {/* Tiempo transcurrido en hospital */}
          {tiempoTranscurrido && (
            <span
              className="text-[11px] font-bold px-2 py-0.5 rounded-md bg-slate-800/90 text-amber-300 border border-slate-700 inline-flex items-center gap-1 shrink-0"
              title="Tiempo transcurrido desde la recepción"
            >
              <Clock className="w-3 h-3 text-amber-400" />
              <span>{tiempoTranscurrido}</span>
            </span>
          )}

          {onSavePatient && (
            <div className="w-full basis-full sm:basis-auto sm:w-auto order-last sm:order-none">
              <StaffAssignmentBar
                patient={patient}
                canEdit={Boolean(profile?.canAssignDoctor) || profile?.role === 'administradora'}
                compact
                onAssign={onSavePatient}
              />
            </div>
          )}

        </div>

        <div className="flex flex-wrap items-center gap-1.5 sm:gap-2 shrink-0 max-w-full">
          {onToggleQueue && (
            <button
              type="button"
              onClick={onToggleQueue}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold bg-slate-800/90 hover:bg-slate-700 text-slate-200 border border-slate-700 shrink-0 min-h-[40px] sm:min-h-[36px] max-w-full transition cursor-pointer"
              title="Abrir o cerrar cola de pacientes"
              aria-label="Abrir o cerrar cola de pacientes"
            >
              <Users className="w-3.5 h-3.5 text-cyan-400" />
              <span className="hidden sm:inline">Cola de pacientes</span>
            </button>
          )}
          {onToggleTools && (
            <button
              type="button"
              onClick={onToggleTools}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold shrink-0 min-h-[40px] sm:min-h-[36px] max-w-full transition cursor-pointer border ${
                toolsOpen
                  ? 'bg-cyan-500/20 text-cyan-200 border-cyan-400/60 shadow-xs'
                  : 'bg-slate-800/90 hover:bg-slate-700 text-slate-200 border-slate-700'
              }`}
              title={toolsOpen ? 'Cerrar panel de herramientas clínicas' : 'Abrir herramientas del paciente'}
              aria-label={toolsOpen ? 'Cerrar herramientas del paciente' : 'Abrir herramientas del paciente'}
              aria-expanded={toolsOpen}
            >
              <PanelRight className={`w-3.5 h-3.5 ${toolsOpen ? 'text-cyan-300' : 'text-teal-400'}`} aria-hidden />
              <span className="hidden sm:inline">Herramientas</span>
            </button>
          )}
          <div className="flex items-center gap-1.5 text-xs bg-slate-800/90 px-2.5 py-1.5 rounded-xl border border-slate-700">
            <span className="text-mdc-gold font-black"><DateValue value={hora} /></span>
            <span className="text-slate-300 hidden sm:inline">recepción</span>
          </div>

          {canChangeStatus ? (
            <select
              id="estado-paciente"
              value={patient.estado}
              onChange={(e) => onStatusChange(e.target.value as Patient['estado'])}
              className="text-xs font-bold bg-slate-800 border border-slate-600 text-white rounded-xl px-2.5 py-1.5 focus:ring-2 focus:ring-mdc-teal flex-1 sm:flex-none min-w-[9.5rem]"
              aria-label="Estado del paciente"
            >
              {statusChoices.map((st) => (
                <option key={st} value={st}>
                  {st}
                </option>
              ))}
            </select>
          ) : (
            <span className="text-xs text-slate-300 px-2 py-1 border border-slate-600 rounded">{patient.estado}</span>
          )}

          {canChangeStatus && discharge?.kind === 'quick' && (
            <button
              type="button"
              onClick={() => onStatusChange('Alta')}
              className="inline-flex items-center gap-1.5 text-xs font-black text-emerald-50 px-2.5 py-1.5 rounded-xl bg-emerald-700 hover:bg-emerald-600 border border-emerald-500/80 shrink-0 transition shadow-xs cursor-pointer active:scale-95 min-h-[40px] sm:min-h-[36px] max-w-full"
              title="Dar de alta: consulta de medicina general o atención ambulatoria"
            >
              <CheckCircle className="w-3.5 h-3.5" />
              <span>Alta</span>
            </button>
          )}
          {canChangeStatus && discharge?.kind === 'withNote' && (
            <button
              type="button"
              onClick={() => onOpenAltaNote?.()}
              disabled={!onOpenAltaNote}
              className="inline-flex items-center gap-1.5 text-xs font-black text-white px-2.5 py-1.5 rounded-xl bg-[#0B2F64] hover:bg-[#163a73] border border-sky-400/50 shrink-0 transition shadow-xs cursor-pointer active:scale-95 min-h-[40px] sm:min-h-[36px] max-w-full disabled:opacity-50"
              title="Alta hospitalaria: primero la nota de egreso"
            >
              <FileText className="w-3.5 h-3.5 text-sky-200" />
              <span>Alta con nota</span>
            </button>
          )}

          {/* Botón Cerrar Expediente (navegación segura y neutra) */}
          {onClosePatient && (
            <button
              type="button"
              onClick={onClosePatient}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-200 hover:text-white px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 border border-white/20 shrink-0 min-h-[40px] sm:min-h-[36px] max-w-full transition shadow-xs cursor-pointer active:scale-95"
              title="Cerrar expediente y volver a la lista de pacientes"
              aria-label="Cerrar expediente"
            >
              <X className="w-4 h-4 text-slate-300" />
              <span className="hidden sm:inline">Cerrar</span>
            </button>
          )}
        </div>
      </div>

      {/* Barra compacta de Transición de Estatus & Ficha Técnica */}
      {!compact && (
        <div
          className={`px-3 lg:px-4 py-1.5 flex flex-wrap items-center justify-between gap-x-4 gap-y-1.5 text-xs border-b transition-all ${
            isDark
              ? 'bg-[#081524] text-slate-200 border-slate-700/80'
              : 'bg-slate-50 text-slate-800 border-slate-200 shadow-2xs'
          }`}
        >
          {/* Datos clínicos primarios inline */}
          <div className="flex items-center gap-x-3 gap-y-1 flex-wrap text-xs">
            <div className="flex items-center gap-1">
              <span className={`text-[10px] uppercase tracking-wider font-extrabold ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>Edad/Sexo:</span>
              <span className="font-bold text-slate-900 dark:text-white">{ageLabel(patient)} · {patient.sexo === 'M' ? 'Masc.' : patient.sexo === 'F' ? 'Fem.' : '—'}</span>
            </div>

            <div className="flex items-center gap-1">
              <span className={`text-[10px] uppercase tracking-wider font-extrabold ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>Ingreso:</span>
              <span className="font-bold text-slate-900 dark:text-white"><DateValue value={fecha} /></span>
            </div>

            <div className="flex items-center gap-1">
              <span className={`text-[10px] uppercase tracking-wider font-extrabold ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>Aseguradora:</span>
              <span className="font-bold text-teal-700 dark:text-teal-300">{patient.aseguradora || 'Particular'}</span>
            </div>

            {(patient.camaLabel || patient.camaId) && (
              <div className="flex items-center gap-1">
                <span className={`text-[10px] uppercase tracking-wider font-extrabold ${isDark ? 'text-slate-400' : 'text-slate-500'}`}>Cama:</span>
                <span className="font-bold text-amber-700 dark:text-amber-400 font-mono">{patient.camaLabel || patient.camaId}</span>
              </div>
            )}

            {/* Toggle para ficha expandida y escaneos */}
            <button
              type="button"
              onClick={toggleDetails}
              className={`inline-flex items-center gap-1 text-[11px] font-bold px-2 py-0.5 rounded-md transition ${
                showFullDetails
                  ? 'bg-slate-200 dark:bg-slate-800 text-slate-900 dark:text-slate-100'
                  : 'text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white hover:bg-slate-200/60 dark:hover:bg-slate-800/60'
              }`}
              title={showFullDetails ? 'Ocultar datos secundarios' : 'Ver póliza, siniestro, escaneos y fecha de nacimiento'}
            >
              <span>{showFullDetails ? 'Menos datos' : '+ Ficha y anexos'}</span>
              {showFullDetails ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
            </button>
          </div>

          {/* Transición de flujo rápida (a la derecha) */}
          {canChangeStatus && (
            <div className="flex items-center gap-1.5 ml-auto flex-wrap">
              {transitions.waitingRoomOption && (
                <button
                  type="button"
                  onClick={() => onStatusChange(transitions.waitingRoomOption!.status)}
                  className="px-2.5 py-1 rounded-lg text-[11px] font-bold bg-slate-200 dark:bg-slate-800 hover:bg-slate-300 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-200 transition"
                  title="Pasar al paciente a sala de espera"
                >
                  Sala espera
                </button>
              )}
              {transitions.authRequiredOption && (
                <button
                  type="button"
                  onClick={() => onStatusChange(transitions.authRequiredOption!.status)}
                  className="px-2.5 py-1 rounded-lg text-[11px] font-bold bg-amber-100 dark:bg-amber-950/70 hover:bg-amber-200 dark:hover:bg-amber-900 text-amber-900 dark:text-amber-200 border border-amber-300 dark:border-amber-700/80 transition"
                  title="Marcar como pendiente de autorización"
                >
                  {transitions.authRequiredOption.label}
                </button>
              )}
              {transitions.primaryNext && transitions.primaryNext.status !== 'Alta' && (
                <button
                  type="button"
                  onClick={() => onStatusChange(transitions.primaryNext!.status)}
                  className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-black bg-gradient-to-r from-teal-600 to-mdc-blue hover:from-teal-500 hover:to-sky-500 text-white shadow-xs transition active:scale-95"
                  title={`Avanzar al siguiente estatus: ${transitions.primaryNext.status}`}
                >
                  <CheckCircle className="w-3.5 h-3.5 text-teal-200" />
                  <span>{transitions.primaryNext.label}</span>
                  <ArrowRight className="w-3 h-3 text-white/80" />
                </button>
              )}
            </div>
          )}
        </div>
      )}

      {/* Ficha técnica expandida (solo visible al presionar el toggle o cuando no está en compact) */}
      {!compact && showFullDetails && (
        <div
          className={`px-3 lg:px-4 py-2 flex flex-wrap items-center gap-x-5 gap-y-1.5 text-xs border-b animate-in fade-in duration-100 ${
            isDark
              ? 'bg-slate-900/95 text-slate-100 border-slate-700'
              : 'bg-white text-slate-950 border-slate-300 shadow-2xs'
          }`}
        >
          {fields.map(({ label, value, mono, highlight, date }) => (
            <div key={label} className="flex items-baseline gap-1">
              <span
                className={`text-[10px] uppercase tracking-wider font-extrabold ${
                  isDark ? 'text-slate-400' : 'text-slate-600'
                }`}
              >
                {label}:
              </span>
              <span
                className={`font-semibold ${mono ? 'font-mono text-xs' : ''} ${
                  highlight
                    ? isDark
                      ? 'text-mdc-gold font-bold'
                      : 'text-amber-700 font-extrabold'
                    : isDark
                      ? 'text-slate-100'
                      : 'text-slate-900 font-bold'
                }`}
              >
                {date ? <DateValue value={value} /> : value}
              </span>
            </div>
          ))}

          <PatientScanLinks patient={patient} />
        </div>
      )}
    </div>
  );
}
