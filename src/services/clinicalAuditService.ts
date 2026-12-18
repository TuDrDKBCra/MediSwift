/**
 * Servicio Centralizado de Auditoría Inmutable (NOM-024-SSA3-2012)
 * Registra de forma inalterable (append-only) accesos y modificaciones en la colección `/institutions/{institutionId}/audit_logs`.
 */

import { collection, addDoc, serverTimestamp } from 'firebase/firestore';
import { stripUndefined } from '../utils/firestore';
import { computeSha256 } from '../utils/cryptoHash';
import { tenantService } from './tenantService';
import { tenantDatabaseBridge } from './tenantDatabaseBridge';
import { normalizeInstitutionId } from './tenantStorage';
import type { UserProfile } from '../types/auth';

export type ClinicalAuditAction =
  | 'create'
  | 'read_sensitive'
  | 'update'
  | 'sign_close'
  | 'addenda'
  | 'export_pdf'
  | 'stock_adjustment'
  | 'ceo_config_change'
  | 'delete_attempt_blocked';

export interface AuditLogEntry {
  id?: string;
  action: ClinicalAuditAction | string;
  module: 'expediente' | 'triage' | 'farmacia' | 'aseguradoras' | 'imagenologia' | 'admin' | string;
  recordId: string;
  metadata?: Record<string, unknown>;
  actorUid?: string;
  actorNombre: string;
  actorRol?: string;
  actorCedula?: string;
  clientTimestamp: string;
  integrityHash?: string;
  tenantId?: string;
  tenantClues?: string;
  institutionId?: string;
  clinicId?: string;
}

/**
 * Interceptor central para registro de eventos clínicos y administrativos (NOM-024).
 * Es seguro contra fallos de red: si Firestore no responde o estamos offline, nunca rompe el flujo clínico.
 */
export async function logClinicalEvent(
  action: ClinicalAuditAction | string,
  module: string,
  recordId: string,
  metadata?: Record<string, unknown>,
  profile?: Partial<UserProfile> | null,
): Promise<string | null> {
  try {
    const clientTimestamp = new Date().toISOString();
    const actorNombre = profile?.nombre?.trim() || 'Sistema / Personal';
    const actorUid = profile?.uid;
    const actorRol = profile?.role;
    const actorCedula = profile?.cedulaProfesional;

    // Normaliza variantes de acción para concordancia estricta con diccionario NOM-024
    const normalizedAction = action === 'read_sensitive_record' ? 'read_sensitive' : action;

    const activeTenant = tenantService.getActiveTenant();
    const instId = normalizeInstitutionId(activeTenant.id);
    const tenantClues = activeTenant.clues || '';

    // Genera hash de integridad SHA-256 para la entrada de auditoría (inalterabilidad NOM-024)
    const payloadForHash = `${normalizedAction}:${module}:${recordId}:${clientTimestamp}:${actorUid || ''}:${instId}:${JSON.stringify(metadata || {})}`;
    const integrityHash = await computeSha256(payloadForHash);

    const docData = stripUndefined({
      action: normalizedAction,
      module,
      recordId,
      metadata: metadata || {},
      actorUid,
      actorNombre,
      actorRol,
      actorCedula,
      clientTimestamp,
      integrityHash,
      institutionId: instId,
      tenantId: instId,
      clinicId: instId,
      tenantClues,
      serverTimestamp: serverTimestamp(),
    });

    const colPath = tenantDatabaseBridge.getCollectionNamespace('audit_logs', instId);
    const targetDb = tenantDatabaseBridge.getFirestoreForTenant(instId);
    const docRef = await addDoc(collection(targetDb, colPath), docData);
    return docRef.id;
  } catch (err) {
    // NOM-024 requiere registro pero la falla de auditoría remota no debe colapsar la atención médica en urgencias
    console.warn('[AuditLog NOM-024] Registro en cola local o diferido:', err);
    return null;
  }
}
