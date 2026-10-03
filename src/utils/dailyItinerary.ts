import type { Patient } from '../types';
import type { AgendaEvent } from '../types/agenda';
import { parseFlexibleDate, localDateISO } from './datetime';
import { isAnulado } from './auditLog';

export type DayVisitKind = 'consulta_general' | 'consulta_especialista' | 'urgencias' | 'quirofano';

export interface DateFilterOptions {
  mode: 'hoy' | 'ayer' | 'semana' | 'mes' | 'todos' | 'personalizado';
  startDate?: string;
  endDate?: string;
}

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
  dateIso?: string;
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

/** Sin fecha de ingreso válida devuelve null: NO se inventa «ahora» (el paciente se marca «Sin fecha»). */
function patientTime(p: Patient): Date | null {
  const createdAtStr = typeof p.createdAt === 'string' ? p.createdAt : undefined;
  const base = parseFlexibleDate(p.fechaIngreso) || parseFlexibleDate(createdAtStr);
  if (!base) return null;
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

export const NO_DATE_LABEL = 'Sin fecha';

/** Una línea para la tarjeta de Inicio. El expediente guarda el texto completo. */
export function shortAttentionLine(raw?: string): string | undefined {
  if (!raw) return undefined;
  let text = String(raw).replace(/\r/g, '\n');
  const cut = text.search(/receta m[eé]dica|\| medicamento \||_{4,}/i);
  if (cut > 0) text = text.slice(0, cut);
  text = text.replace(/\|/g, ' ').replace(/\s+/g, ' ').trim();
  if (!text) return undefined;
  const sentence = text.split(/(?<=[.!?])\s+/)[0] || text;
  const line = sentence.trim();
  if (line.length <= 88) return line;
  return `${line.slice(0, 87).trimEnd()}…`;
}

function patientMotivo(p: Patient): string | undefined {
  const mecanismo = shortAttentionLine(p.mecanismo);
  const fromHc = shortAttentionLine(p.historiaClinicaNom004?.motivoConsulta);
  const triage = shortAttentionLine(p.signosVitales?.notasTriage);
  if (mecanismo) return mecanismo;
  return fromHc || triage;
}

export function isDateInFilter(date: Date, options: DateFilterOptions = { mode: 'hoy' }): boolean {
  const dIso = localDateISO(date);
  const today = new Date();
  const todayIso = localDateISO(today);

  if (options.mode === 'hoy') {
    return dIso === todayIso;
  }
  if (options.mode === 'ayer') {
    const yesterday = new Date(today);
    yesterday.setDate(yesterday.getDate() - 1);
    return dIso === localDateISO(yesterday);
  }
  if (options.mode === 'semana') {
    const sevenDaysAgo = new Date(today);
    sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);
    return dIso >= localDateISO(sevenDaysAgo) && dIso <= todayIso;
  }
  if (options.mode === 'mes') {
    const monthStart = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-01`;
    return dIso >= monthStart && dIso <= todayIso;
  }
  if (options.mode === 'personalizado') {
    if (options.startDate && dIso < options.startDate) return false;
    if (options.endDate && dIso > options.endDate) return false;
    return true;
  }
  if (options.mode === 'todos') {
    return true;
  }
  return dIso === todayIso;
}

/** Hora a mostrar si la cita o la intervención tocan la fecha filtrada. */
function timeIfMatchesFilter(iso: string | undefined, filterOpts: DateFilterOptions): Date | null {
  const d = parseFlexibleDate(iso);
  return d && isDateInFilter(d, filterOpts) ? d : null;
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

function isPatientInDateFilter(p: Patient, filterOpts: DateFilterOptions): boolean {
  // «Hoy» es el censo vivo: quien sigue en casa entra aunque haya ingresado otro día.
  if (filterOpts.mode === 'hoy' && p.estado !== 'Alta') return true;
  const createdAtStr = typeof p.createdAt === 'string' ? p.createdAt : undefined;
  const d = parseFlexibleDate(p.fechaIngreso) || parseFlexibleDate(createdAtStr);
  return !!d && isDateInFilter(d, filterOpts);
}

export function buildDailyItinerary(
  patients: Patient[],
  events: AgendaEvent[],
  dateFilter: DateFilterOptions | Date = { mode: 'hoy' },
): DayVisit[] {
  const filterOpts: DateFilterOptions =
    dateFilter instanceof Date ? { mode: 'hoy' } : dateFilter;
  const items: DayVisit[] = [];
  const linked = new Set<string>();

  for (const ev of events) {
    if (ev.status === 'cancelada') continue;

    if (ev.kind === 'cirugia') {
      const start =
        timeIfMatchesFilter(ev.start, filterOpts) ||
        timeIfMatchesFilter(ev.interventionStart, filterOpts) ||
        timeIfMatchesFilter(ev.interventionEnd, filterOpts);
      if (!start) continue;
      const linkedPatient = patients.find((p) => p.id === ev.patientId);
      const clinician = formatClinicianName(ev.surgeonName);
      const procedure = ev.interventionName || ev.title;
      items.push({
        id: `ag-${ev.id}`,
        kind: 'quirofano',
        timeMs: start.getTime(),
        timeLabel: timeLabelFromDate(start),
        dateIso: localDateISO(start),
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
        motivo: shortAttentionLine(ev.notes),
        source: 'agenda',
      });
      if (ev.patientId) linked.add(ev.patientId);
      continue;
    }

    if (ev.kind === 'cita') {
      const start = timeIfMatchesFilter(ev.start, filterOpts);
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
        dateIso: localDateISO(start),
        patientId: ev.patientId,
        patientName: ev.patientNombre || linkedPatient?.nombre || 'Paciente por confirmar',
        summary: ev.title || DAY_VISIT_LABEL[kind],
        motivo: shortAttentionLine(ev.notes) || (linkedPatient ? patientMotivo(linkedPatient) : undefined),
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
    if (isAnulado(p) || !isPatientInDateFilter(p, filterOpts)) continue;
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
      timeMs: t ? t.getTime() : Number.MAX_SAFE_INTEGER, // sin fecha: al final de la lista
      timeLabel: t ? timeLabelFromDate(t) : NO_DATE_LABEL,
      dateIso: t ? localDateISO(t) : undefined,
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

