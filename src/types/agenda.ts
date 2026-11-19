export type AgendaKind = 'cirugia' | 'cita' | 'recordatorio';

export type AgendaStatus = 'programada' | 'confirmada' | 'pospuesta' | 'cancelada' | 'realizada';

/** Estado operativo de la intervención (independiente de la cita en agenda). */
export type SurgeryProcedureStatus = 'programada' | 'en_curso' | 'finalizada' | 'suspendida';

export interface AgendaEvent {
  id: string;
  title: string;
  kind: AgendaKind;
  status: AgendaStatus;
  start: string;
  end: string;
  allDay?: boolean;
  patientId?: string;
  patientNombre?: string;
  location?: string;
  notes?: string;
  createdBy?: string;
  createdAt?: string;
  updatedAt?: string;
  postponeReason?: string;
  /** Médico tratante de una cita de consulta. */
  clinicianName?: string;
  clinicianSpecialty?: string;
  /** Nombre de la intervención (p. ej. colecistectomía). */
  interventionName?: string;
  surgeonName?: string;
  surgeonSpecialty?: string;
  procedureStatus?: SurgeryProcedureStatus;
  /** Hora real de inicio de la intervención (ISO). */
  interventionStart?: string;
  /** Hora real de fin de la intervención (ISO). */
  interventionEnd?: string;
  institutionId?: string;
  tenantId?: string;
  clinicId?: string;
}

export const AGENDA_KIND_LABEL: Record<AgendaKind, string> = {
  cirugia: 'Cirugía',
  cita: 'Cita',
  recordatorio: 'Recordatorio',
};

export const AGENDA_STATUS_LABEL: Record<AgendaStatus, string> = {
  programada: 'Programada',
  confirmada: 'Confirmada',
  pospuesta: 'Pospuesta',
  cancelada: 'Cancelada',
  realizada: 'Realizada',
};

export const SURGERY_PROCEDURE_LABEL: Record<SurgeryProcedureStatus, string> = {
  programada: 'Programada',
  en_curso: 'En curso',
  finalizada: 'Finalizada',
  suspendida: 'Suspendida',
};

export const SURGERY_PROCEDURE_BADGE: Record<SurgeryProcedureStatus, string> = {
  programada: 'bg-slate-200 text-slate-800 dark:bg-slate-700 dark:text-slate-100',
  en_curso: 'bg-amber-500 text-white',
  finalizada: 'bg-emerald-600 text-white',
  suspendida: 'bg-slate-500 text-white',
};

export const AGENDA_KIND_COLOR: Record<AgendaKind, string> = {
  cirugia: '#9f1239',
  cita: '#006a6a',
  recordatorio: '#b45309',
};

export function agendaEventColor(ev: Pick<AgendaEvent, 'kind' | 'status' | 'procedureStatus'>): string {
  if (ev.status === 'cancelada' || ev.procedureStatus === 'suspendida') return '#64748b';
  if (ev.status === 'pospuesta') return '#a16207';
  if (ev.procedureStatus === 'en_curso') return '#c2410c';
  if (ev.status === 'realizada' || ev.procedureStatus === 'finalizada') return '#166534';
  return AGENDA_KIND_COLOR[ev.kind] || AGENDA_KIND_COLOR.cita;
}
