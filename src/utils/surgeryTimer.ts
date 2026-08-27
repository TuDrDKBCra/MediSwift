import type { AgendaEvent, SurgeryProcedureStatus } from '../types/agenda';

export function resolveProcedureStatus(ev: Pick<AgendaEvent, 'procedureStatus' | 'interventionStart' | 'interventionEnd' | 'status'>): SurgeryProcedureStatus {
  if (ev.procedureStatus) return ev.procedureStatus;
  if (ev.interventionStart && ev.interventionEnd) return 'finalizada';
  if (ev.interventionStart) return 'en_curso';
  if (ev.status === 'cancelada') return 'suspendida';
  if (ev.status === 'realizada') return 'finalizada';
  return 'programada';
}

export function elapsedMs(startIso?: string, endIso?: string, now = Date.now()): number {
  if (!startIso) return 0;
  const start = new Date(startIso).getTime();
  if (!Number.isFinite(start)) return 0;
  const end = endIso ? new Date(endIso).getTime() : now;
  if (!Number.isFinite(end)) return 0;
  return Math.max(0, end - start);
}

export function formatElapsed(ms: number): string {
  const total = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function toLocalInput(iso?: string): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function fromLocalInput(value: string): string {
  if (!value) return '';
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? '' : d.toISOString();
}

export function formatClock(iso?: string): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleString('es-MX', { hour: '2-digit', minute: '2-digit', day: 'numeric', month: 'short' });
}
