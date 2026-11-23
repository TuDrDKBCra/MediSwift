import type { Patient, AuditAction, AuditEntry, NotaFirma } from '../types';
import type { UserProfile } from '../types/auth';

export type { AuditAction, AuditEntry, NotaFirma };

const MAX_BITACORA = 200;

const ACTION_LABEL: Record<AuditAction, string> = {
  alta: 'Alta de expediente',
  consulta: 'Consulta',
  edicion: 'Edición',
  nota: 'Nota clínica',
  anulacion: 'Anulación',
  restauracion: 'Restauración',
  purga: 'Eliminación definitiva',
};

export function auditActionLabel(action: AuditAction): string {
  return ACTION_LABEL[action] ?? action;
}

export function actorFromProfile(profile?: UserProfile | null): Pick<
  AuditEntry,
  'actorNombre' | 'actorUid' | 'actorRol' | 'actorCedula'
> {
  return {
    actorNombre: profile?.nombre?.trim() || 'Personal',
    actorUid: profile?.uid,
    actorRol: profile?.role,
    actorCedula: profile?.cedulaProfesional,
  };
}

export function appendAudit(
  patient: Patient | null | undefined,
  partial: Omit<AuditEntry, 'id' | 'at'> & { at?: string },
): AuditEntry[] {
  const prev = Array.isArray(patient?.bitacora) ? patient!.bitacora! : [];
  const entry: AuditEntry = {
    id: `au-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    at: partial.at || new Date().toISOString(),
    action: partial.action,
    actorNombre: partial.actorNombre || 'Personal',
    actorUid: partial.actorUid,
    actorRol: partial.actorRol,
    actorCedula: partial.actorCedula,
    detalle: partial.detalle,
  };
  return [entry, ...prev].slice(0, MAX_BITACORA);
}

export function isAnulado(patient: { anulado?: boolean } | null | undefined): boolean {
  return Boolean(patient?.anulado);
}

export function activePatients<T extends { anulado?: boolean }>(list: T[]): T[] {
  return list.filter((p) => !isAnulado(p));
}

export function formatAuditWhen(iso: string): string {
  try {
    return new Date(iso).toLocaleString('es-MX', {
      day: '2-digit',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return iso;
  }
}
