import type { Patient } from '../types';

export type HospitalShift = 'matutino' | 'vespertino' | 'nocturno';

export const SHIFT_LABELS: Record<HospitalShift, string> = {
  matutino: 'Matutino (07:00 – 14:59)',
  vespertino: 'Vespertino (15:00 – 21:59)',
  nocturno: 'Nocturno (22:00 – 06:59)',
};

export const SHIFT_ORDER: HospitalShift[] = ['nocturno', 'matutino', 'vespertino'];

/** Minutos desde medianoche a partir de hora en formato es-MX (ej. "10:30 a.m.") */
export function parseHoraRecepcion(hora: string): number | null {
  const normalized = hora.trim().toLowerCase().replace(/\s+/g, ' ');
  const match = normalized.match(/^(\d{1,2}):(\d{2})\s*(a\.?\s*m\.?|p\.?\s*m\.?|am|pm)$/i);
  if (!match) return null;

  let hours = parseInt(match[1], 10);
  const minutes = parseInt(match[2], 10);
  const period = match[3].replace(/\./g, '').replace(/\s/g, '');

  if (period.startsWith('p') && hours !== 12) hours += 12;
  if (period.startsWith('a') && hours === 12) hours = 0;

  return hours * 60 + minutes;
}

export function getShiftFromMinutes(minutes: number): HospitalShift {
  const h = Math.floor(minutes / 60);
  if (h >= 7 && h < 15) return 'matutino';
  if (h >= 15 && h < 22) return 'vespertino';
  return 'nocturno';
}

export function getPatientReceptionDate(patient: Patient): Date {
  const base = new Date(patient.fechaIngreso);
  if (Number.isNaN(base.getTime())) return new Date();

  const mins = patient.horaRecepcion ? parseHoraRecepcion(patient.horaRecepcion) : null;
  const d = new Date(base);
  if (mins != null) {
    d.setHours(Math.floor(mins / 60), mins % 60, 0, 0);
  }
  return d;
}

export function getPatientDayKey(patient: Patient): string {
  const d = getPatientReceptionDate(patient);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function getPatientShift(patient: Patient): HospitalShift {
  const d = getPatientReceptionDate(patient);
  return getShiftFromMinutes(d.getHours() * 60 + d.getMinutes());
}

export function formatDayLabel(dayKey: string): string {
  const [y, m, d] = dayKey.split('-').map(Number);
  const date = new Date(y, m - 1, d);
  const today = new Date();
  const todayKey = getDayKeyFromDate(today);
  const yesterday = new Date(today);
  yesterday.setDate(yesterday.getDate() - 1);
  const yesterdayKey = getDayKeyFromDate(yesterday);

  const label = date.toLocaleDateString('es-MX', {
    weekday: 'long',
    day: '2-digit',
    month: 'long',
    year: 'numeric',
  });

  if (dayKey === todayKey) return `Hoy — ${label}`;
  if (dayKey === yesterdayKey) return `Ayer — ${label}`;
  return label.charAt(0).toUpperCase() + label.slice(1);
}

export function getDayKeyFromDate(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function patientMatchesSearch(patient: Patient, query: string): boolean {
  const q = query.trim().toLowerCase();
  if (!q) return true;
  const fields = [
    patient.nombre,
    patient.id,
    patient.aseguradora,
    patient.estado,
    patient.poliza,
    patient.siniestro,
    patient.mecanismo,
    String(patient.edad),
  ];
  return fields.some((f) => (f ?? '').toLowerCase().includes(q));
}

export interface DayGroup {
  dayKey: string;
  label: string;
  shifts: Record<HospitalShift, Patient[]>;
  total: number;
}

export function groupPatientsByDayAndShift(
  patients: Patient[],
  options: { dayFilter?: string; shiftFilter?: HospitalShift | 'todos'; search?: string },
): DayGroup[] {
  const { dayFilter, shiftFilter = 'todos', search = '' } = options;

  let filtered = patients.filter((p) => patientMatchesSearch(p, search));
  if (dayFilter) {
    filtered = filtered.filter((p) => getPatientDayKey(p) === dayFilter);
  }
  if (shiftFilter !== 'todos') {
    filtered = filtered.filter((p) => getPatientShift(p) === shiftFilter);
  }

  const byDay = new Map<string, Patient[]>();
  for (const p of filtered) {
    const key = getPatientDayKey(p);
    const list = byDay.get(key) ?? [];
    list.push(p);
    byDay.set(key, list);
  }

  return Array.from(byDay.entries())
    .sort(([a], [b]) => b.localeCompare(a))
    .map(([dayKey, list]) => {
      const shifts: Record<HospitalShift, Patient[]> = {
        matutino: [],
        vespertino: [],
        nocturno: [],
      };
      for (const p of list) {
        shifts[getPatientShift(p)].push(p);
      }
      for (const shift of SHIFT_ORDER) {
        shifts[shift].sort(
          (a, b) => getPatientReceptionDate(b).getTime() - getPatientReceptionDate(a).getTime(),
        );
      }
      return {
        dayKey,
        label: formatDayLabel(dayKey),
        shifts,
        total: list.length,
      };
    });
}

export function countByShift(patients: Patient[]): Record<HospitalShift, number> {
  const counts: Record<HospitalShift, number> = { matutino: 0, vespertino: 0, nocturno: 0 };
  for (const p of patients) {
    counts[getPatientShift(p)] += 1;
  }
  return counts;
}