export type AgendaKind = 'cirugia' | 'cita' | 'recordatorio';

export type AgendaStatus = 'programada' | 'confirmada' | 'pospuesta' | 'cancelada' | 'realizada';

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

export const AGENDA_KIND_COLOR: Record<AgendaKind, string> = {
  cirugia: '#9f1239',
  cita: '#006a6a',
  recordatorio: '#b45309',
};

export function agendaEventColor(ev: Pick<AgendaEvent, 'kind' | 'status'>): string {
  if (ev.status === 'cancelada') return '#64748b';
  if (ev.status === 'pospuesta') return '#a16207';
  if (ev.status === 'realizada') return '#166534';
  return AGENDA_KIND_COLOR[ev.kind] || AGENDA_KIND_COLOR.cita;
}
