/**
 * Motor de Borradores Clínicos de Doble Capa (§1.1 y §1.2)
 * Capa 1: IndexedDB Local (0 ms + Offline, libre de QuotaExceededError)
 * Capa 2: Firestore Puente (/institutions/{institutionId}/clinical_drafts/{patientKey}__{formatType})
 *         Debounce 3 - 5 s con serverTimestamp(), TTL 48h y validación de propiedad (assertDraftOwnership).
 */

import { doc, getDoc, setDoc, deleteDoc, serverTimestamp, type Firestore } from 'firebase/firestore';
import { tenantDatabaseBridge } from './tenantDatabaseBridge';
import { normalizeInstitutionId, createTenantStorage } from './tenantStorage';
import { tenantService } from './tenantService';

export const DRAFT_TTL_MS = 48 * 60 * 60 * 1000; // 48 Horas TTL

export interface ClinicalDraftEnvelope<T = Record<string, unknown>> {
  data: T;
  patientKey: string;
  formatType: string;
  institutionId: string;
  authorUid?: string;
  authorName?: string;
  updatedAt: number;
  expiresAt: number;
  isDirty?: boolean;
}

const _idbDebounceTimers = new Map<string, number>();
const cloudDebounceTimers = new Map<string, number>();

function draftDocKey(patientKey: string, formatType: string): string {
  const cleanP = String(patientKey || '').trim().replace(/[^a-zA-Z0-9_-]/g, '_');
  const cleanF = String(formatType || 'general').trim().replace(/[^a-zA-Z0-9_-]/g, '_');
  return `${cleanP}__${cleanF}`;
}

/**
 * Validador de propiedad (§1.1):
 * Impide estrictamente que un borrador se mezcle si el médico cambia de paciente.
 */
export function assertDraftOwnership(draft: ClinicalDraftEnvelope<unknown> | null | undefined, expectedPatientKey: string): boolean {
  if (!draft) return false;
  if (!expectedPatientKey) return false;
  const cleanExpected = String(expectedPatientKey).trim();
  const cleanActual = String(draft.patientKey).trim();
  return cleanExpected === cleanActual;
}

/**
 * Guarda un borrador en la arquitectura de 2 capas:
 * 1. IndexedDB local inmediatamente (0 ms).
 * 2. Firestore puente con debounce relajado de 3.5 segundos.
 */
export async function saveClinicalDraft<T = Record<string, unknown>>(
  patientKey: string,
  formatType: string,
  data: T,
  opts?: {
    institutionId?: string;
    authorUid?: string;
    authorName?: string;
    d?: Firestore;
    forceCloudSync?: boolean;
  },
): Promise<void> {
  const instId = normalizeInstitutionId(opts?.institutionId || tenantService.getActiveTenant().id);
  const firestoreDb = opts?.d || tenantDatabaseBridge.getFirestoreForTenant(instId);
  const pKey = String(patientKey || '').trim();
  const fType = String(formatType || 'hc').trim();
  if (!pKey) return;

  const docKey = draftDocKey(pKey, fType);
  const now = Date.now();
  const envelope: ClinicalDraftEnvelope<T> = {
    data,
    patientKey: pKey,
    formatType: fType,
    institutionId: instId,
    authorUid: opts?.authorUid,
    authorName: opts?.authorName,
    updatedAt: now,
    expiresAt: now + DRAFT_TTL_MS,
    isDirty: true,
  };

  // Capa 1: IndexedDB Local (0 ms)
  const storage = createTenantStorage(instId);
  await storage.idbSet(`clinical_draft:${docKey}`, envelope);

  // Capa 2: Firestore Puente con Debounce relajado (3500 ms) o inmediato si forceCloudSync
  const timerKey = `${instId}:${docKey}`;
  if (cloudDebounceTimers.has(timerKey)) {
    window.clearTimeout(cloudDebounceTimers.get(timerKey));
    cloudDebounceTimers.delete(timerKey);
  }

  const pushToFirestore = async () => {
    try {
      const draftRef = doc(firestoreDb, 'institutions', instId, 'clinical_drafts', docKey);
      await setDoc(
        draftRef,
        {
          ...envelope,
          serverTimestamp: serverTimestamp(),
        },
        { merge: true },
      );
    } catch (err) {
      // Fallback tolerante si no hay conexión o reglas en despliegue
      console.warn('[ClinicalDrafts] Error silencioso al sincronizar Capa 2 (Firestore):', err);
    }
  };

  if (opts?.forceCloudSync) {
    await pushToFirestore();
  } else {
    const timer = window.setTimeout(() => {
      cloudDebounceTimers.delete(timerKey);
      void pushToFirestore();
    }, 3500);
    cloudDebounceTimers.set(timerKey, timer);
  }
}

/**
 * Recupera el borrador activo verificando la Capa 1 (IndexedDB) y Capa 2 (Firestore).
 */
export async function getClinicalDraft<T = Record<string, unknown>>(
  patientKey: string,
  formatType: string,
  opts?: { institutionId?: string; d?: Firestore },
): Promise<ClinicalDraftEnvelope<T> | null> {
  const instId = normalizeInstitutionId(opts?.institutionId || tenantService.getActiveTenant().id);
  const firestoreDb = opts?.d || tenantDatabaseBridge.getFirestoreForTenant(instId);
  const pKey = String(patientKey || '').trim();
  const fType = String(formatType || 'hc').trim();
  if (!pKey) return null;

  const docKey = draftDocKey(pKey, fType);
  const storage = createTenantStorage(instId);

  // 1. Leer Capa 1 (Local IndexedDB)
  const localDraft = await storage.idbGet<ClinicalDraftEnvelope<T>>(`clinical_draft:${docKey}`);

  // Verificar si expiró el TTL local de 48 horas
  if (localDraft && Date.now() > localDraft.expiresAt) {
    await expungeClinicalDraft(pKey, fType, { institutionId: instId });
    return null;
  }

  if (localDraft && assertDraftOwnership(localDraft, pKey)) {
    return localDraft;
  }

  // 2. Si no hay local válido, consultar Capa 2 (Firestore Puente)
  try {
    const draftRef = doc(firestoreDb, 'institutions', instId, 'clinical_drafts', docKey);
    const snap = await getDoc(draftRef);
    if (snap.exists()) {
      const remote = snap.data() as ClinicalDraftEnvelope<T>;
      if (Date.now() <= remote.expiresAt && assertDraftOwnership(remote, pKey)) {
        // Hidratar Capa 1 localmente
        await storage.idbSet(`clinical_draft:${docKey}`, remote);
        return remote;
      } else {
        // Expirado o no coincide
        await expungeClinicalDraft(pKey, fType, { institutionId: instId, d: firestoreDb });
      }
    }
  } catch (err) {
    console.warn('[ClinicalDrafts] Error al consultar Firestore:', err);
  }

  return null;
}

/**
 * Eliminación Inmediata de Borrador (§1.1):
 * Al Guardar Definitivo o al Descartar Borrador, expunge el registro de ambas capas.
 */
export async function expungeClinicalDraft(
  patientKey: string,
  formatType: string,
  opts?: { institutionId?: string; d?: Firestore },
): Promise<void> {
  const instId = normalizeInstitutionId(opts?.institutionId || tenantService.getActiveTenant().id);
  const firestoreDb = opts?.d || tenantDatabaseBridge.getFirestoreForTenant(instId);
  const pKey = String(patientKey || '').trim();
  const fType = String(formatType || 'hc').trim();
  if (!pKey) return;

  const docKey = draftDocKey(pKey, fType);
  const timerKey = `${instId}:${docKey}`;
  if (cloudDebounceTimers.has(timerKey)) {
    window.clearTimeout(cloudDebounceTimers.get(timerKey));
    cloudDebounceTimers.delete(timerKey);
  }

  // Purgar Capa 1 (IndexedDB)
  const storage = createTenantStorage(instId);
  await storage.idbRemove(`clinical_draft:${docKey}`);

  // Purgar Capa 2 (Firestore)
  try {
    const draftRef = doc(firestoreDb, 'institutions', instId, 'clinical_drafts', docKey);
    await deleteDoc(draftRef);
  } catch {
    /* tolerante */
  }
}
