import type { Patient } from '../types';
import type { AgendaEvent } from '../types/agenda';
import { parseFlexibleDate, isSameLocalDay } from './datetime';
import { isAnulado } from './auditLog';

export type DayVisitKind = 'consulta_general' | 'consulta_especialista' | 'urgencias' | 'quirofano';

export interface DayVisit {
  id: string;
  kind: DayVisitKind;
  timeMs: number;
  timeLabel: string;
  patientId?: string;
  patientName: string;
  summary: string;
  motivo?: string;
  clinician?: string;
  specialty?: string;
  procedure?: string;
  location?: string;
  statusLabel?: string;
  source: 'patient' | 'agenda';
}

export const DAY_VISIT_LABEL: Record<DayVisitKind, string> = {
  consulta_general: 'Consulta de medicina general',
  consulta_especialista: 'Consulta de especialista',
  urgencias: 'Ingreso a urgencias',
  quirofano: 'Ingreso a quirófano',
};

const GENERAL_SPEC = /medicina\s*general|medicina\s*familiar|consulta\s*privada|generalista|^general$/i;

export function formatClinicianName(name?: string): string {
  const n = (name || '').trim();
  if (!n) return 'Sin médico asignado';
  if (/^dra\.?\b/i.test(n)) return n.replace(/^dra\.?\s*/i, 'Dra. ');
  if (/^dr\.?\b/i.test(n)) return n.replace(/^dr\.?\s*/i, 'Dr. ');
  return `Dr./Dra. ${n}`;
}

function isGeneralSpecialty(spec?: string): boolean {
  const s = (spec || '').trim();
  if (!s) return true;
  return GENERAL_SPEC.test(s);
}

function timeLabelFromDate(d: Date): string {
  return d.toLocaleTimeString('es-MX', { hour: '2-digit', minute: '2-digit', hour12: true });
}

function patientTime(p: Patient): Date {
  const base = parseFlexibleDate(p.fechaIngreso) || new Date();
  if (p.horaRecepcion) {
    const m = p.horaRecepcion.match(/(\d{1,2}):(\d{2})/);
    if (m) {
      const d = new Date(base);
      let h = Number(m[1]);
      const min = Number(m[2]);
      if (/p\.?\s*m\.?/i.test(p.horaRecepcion) && h < 12) h += 12;
      if (/a\.?\s*m\.?/i.test(p.horaRecepcion) && h === 12) h = 0;
      d.setHours(h, min, 0, 0);
      return d;
    }
  }
  return base;
}

function patientMotivo(p: Patient): string | undefined {
  const fromHc = p.historiaClinicaNom004?.motivoConsulta?.trim();
  if (fromHc) return fromHc;
  const triage = p.signosVitales?.notasTriage?.trim();
  if (triage) return triage;
  return p.mecanismo?.trim() || undefined;
}

/** Hora a mostrar si la cita o la intervención tocan el día local. */
function timeIfTouchesDay(iso: string | undefined, now: Date): Date | null {
  const d = parseFlexibleDate(iso);
  return d && isSameLocalDay(d, now) ? d : null;
}

const URGENCIAS_AREAS = new Set(['urgencias', 'choque', 'obs_adultos', 'obs_pediatria']);
const CONSULTA_ESTADOS = new Set<Patient['estado']>([
  'En consulta',
  'En Consulta',
  'Ambulatorio',
  'En sala de espera',
  'En toma de signos vitales',
  'Registrado',
]);

function classifyWalkIn(p: Patient): DayVisitKind {
  const area = (p.areaId || '').toLowerCase();
  if (URGENCIAS_AREAS.has(area) || p.prioridad === 'Rojo' || p.estado === 'Espera Triage') {
    return 'urgencias';
  }
  if (CONSULTA_ESTADOS.has(p.estado) && !p.hospitalizado) {
    return isGeneralSpecialty(p.especialidad) ? 'consulta_general' : 'consulta_especialista';
  }
  return 'urgencias';
}

function isPatientToday(p: Patient, now = new Date()): boolean {
  const d = parseFlexibleDate(p.fechaIngreso);
  return !!d && isSameLocalDay(d, now);
}

export function buildDailyItinerary(patients: Patient[], events: AgendaEvent[], now = new Date()): DayVisit[] {
  const items: DayVisit[] = [];
  const linked = new Set<string>();

  for (const ev of events) {
    if (ev.status === 'cancelada') continue;

    if (ev.kind === 'cirugia') {
      const start =
        timeIfTouchesDay(ev.start, now) ||
        timeIfTouchesDay(ev.interventionStart, now) ||
        timeIfTouchesDay(ev.interventionEnd, now);
      if (!start) continue;
      const linkedPatient = patients.find((p) => p.id === ev.patientId);
      const clinician = formatClinicianName(ev.surgeonName);
      const procedure = ev.interventionName || ev.title;
      items.push({
        id: `ag-${ev.id}`,
        kind: 'quirofano',
        timeMs: start.getTime(),
        timeLabel: timeLabelFromDate(start),
        patientId: ev.patientId,
        patientName: ev.patientNombre || linkedPatient?.nombre || 'Paciente por confirmar',
        summary: procedure,
        procedure,
        clinician,
        specialty: ev.surgeonSpecialty || undefined,
        location: ev.location,
        statusLabel:
          ev.procedureStatus === 'en_curso'
            ? 'En curso'
            : ev.procedureStatus === 'finalizada' || ev.status === 'realizada'
              ? 'Realizada'
              : ev.status === 'pospuesta'
                ? 'Pospuesta'
                : undefined,
        motivo: ev.notes?.trim() || undefined,
        source: 'agenda',
      });
      if (ev.patientId) linked.add(ev.patientId);
      continue;
    }

    if (ev.kind === 'cita') {
      const start = timeIfTouchesDay(ev.start, now);
      if (!start) continue;
      const linkedPatient = patients.find((p) => p.id === ev.patientId);
      const specialty = ev.clinicianSpecialty || linkedPatient?.especialidad;
      const clinicianRaw = ev.clinicianName || linkedPatient?.medicoAtencion;
      const general = isGeneralSpecialty(specialty);
      const kind: DayVisitKind = general ? 'consulta_general' : 'consulta_especialista';
      items.push({
        id: `ag-${ev.id}`,
        kind,
        timeMs: start.getTime(),
        timeLabel: timeLabelFromDate(start),
        patientId: ev.patientId,
        patientName: ev.patientNombre || linkedPatient?.nombre || 'Paciente por confirmar',
        summary: ev.title || DAY_VISIT_LABEL[kind],
        motivo: ev.notes || (linkedPatient ? patientMotivo(linkedPatient) : undefined),
        clinician: clinicianRaw ? formatClinicianName(clinicianRaw) : general ? undefined : 'Sin médico asignado',
        specialty: specialty || (general ? 'Medicina general' : undefined),
        location: ev.location,
        statusLabel: ev.status === 'realizada' ? 'Realizada' : ev.status === 'confirmada' ? 'Confirmada' : undefined,
        source: 'agenda',
      });
      if (ev.patientId) linked.add(`cita:${ev.patientId}`);
    }
  }

  for (const p of patients) {
    if (isAnulado(p) || !isPatientToday(p, now)) continue;
    if (linked.has(`cita:${p.id}`)) continue;
    const t = patientTime(p);
    const motivo = patientMotivo(p);
    const specialty = p.especialidad?.trim();
    const kind = classifyWalkIn(p);
    const hasQx = items.some((i) => i.patientId === p.id && i.kind === 'quirofano');
    const clinicianRaw = p.medicoAtencion;

    items.push({
      id: `p-${p.id}`,
      kind,
      timeMs: t.getTime(),
      timeLabel: timeLabelFromDate(t),
      patientId: p.id,
      patientName: p.nombre || 'Sin nombre',
      summary: motivo || DAY_VISIT_LABEL[kind],
      motivo,
      clinician: clinicianRaw
        ? formatClinicianName(clinicianRaw)
        : kind === 'consulta_especialista'
          ? 'Sin médico asignado'
          : undefined,
      specialty: specialty || (kind === 'consulta_general' ? 'Medicina general' : undefined),
      location: p.camaLabel || p.habitacion,
      statusLabel: hasQx ? `${p.estado} · también en quirófano` : p.estado,
      source: 'patient',
    });
  }

  items.sort((a, b) => a.timeMs - b.timeMs);
  return items;
}
