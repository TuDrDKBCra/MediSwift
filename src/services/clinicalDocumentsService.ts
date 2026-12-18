/**
 * Servicio de Persistencia y Gobernanza de Documentos Clínicos (NOM-004 / NOM-024)
 * Maneja el ciclo de vida inmutable de documentos clínicos:
 * 1. Persistencia transaccional en `/institutions/{institutionId}/patients/{patientId}/clinicalDocuments/{docId}`
 * 2. Bitácora append-only de versiones en `/revisions/{n}`
 * 3. Doble escritura transaccional a `patient.historiaClinicaNom004` y `patient.acheSwift.data` conservando orphanedValues intacto (0.00% pérdida de datos)
 * 4. Ventana de gracia estricta de 30 minutos post-firma (NOM-004). Expirada la ventana, sólo se permiten notas intercaladas / adendas.
 */

import {
  collection,
  doc,
  getDoc,
  getDocs,
  orderBy,
  query,
  runTransaction,
  serverTimestamp,
} from 'firebase/firestore';
import { tenantDatabaseBridge } from './tenantDatabaseBridge';
import { stripUndefined } from '../utils/firestore';
import { normalizeInstitutionId } from './tenantStorage';
import { logClinicalEvent } from './clinicalAuditService';
import { extractServerOrIsoMs } from './clinicalNoteGrace';
import type {
  BlockEditOverlay,
  ClinicalDocumentRecord,
  IntercalatedNote,
} from '../engine/format-core/types';
import type { Patient, SignosVitales } from '../types';
import type { NotaMedicaNom004 } from '../types/nom004';
import { parseNotaFromPatient } from '../types/nom004';
import {
  hydrateNotaFromAcheSwift,
  mergePatientSignos,
} from '../utils/hydrateAcheSwiftSheet';

function getTenantDb() {
  return tenantDatabaseBridge.getFirestoreForTenant();
}

/** Ventana de gracia de 30 minutos exactos según NOM-004-SSA3-2012 */
export const NOM004_GRACE_PERIOD_MS = 30 * 60 * 1000;

export interface ClinicalActor {
  uid: string;
  name: string;
  role?: string;
  cedula?: string;
}

export interface SaveDocumentOptions {
  reason?: string;
  signDocument?: boolean;
  isAddenda?: boolean;
}

export interface ClinicalDocumentRevision {
  revisionNumber: number;
  docId: string;
  patientId: string;
  institutionId: string;
  snapshot: ClinicalDocumentRecord;
  changedByUid: string;
  changedByName: string;
  changedByRole?: string;
  changedByCedula?: string;
  reason?: string;
  timestamp: string;
}

/**
 * Guarda transaccionalmente un documento clínico con doble escritura y registro de revisión.
 */
export async function saveClinicalDocument(
  institutionId: string,
  patientId: string,
  documentRecord: ClinicalDocumentRecord,
  actor: ClinicalActor,
  options?: SaveDocumentOptions,
): Promise<{ success: boolean; revisionNumber: number; docRecord: ClinicalDocumentRecord }> {
  const instId = normalizeInstitutionId(institutionId);
  const pid = String(patientId || '').trim();
  const docId = String(documentRecord.id || '').trim();

  if (!instId || !pid || !docId) {
    throw new Error('[ClinicalDocumentsService] Faltan identificadores requeridos (institutionId, patientId, docId)');
  }

  const tenantDb = getTenantDb();
  const patientDocRef = doc(tenantDb, 'institutions', instId, 'patients', pid);
  const clinicalDocRef = doc(tenantDb, 'institutions', instId, 'patients', pid, 'clinicalDocuments', docId);

  let updatedRecord: ClinicalDocumentRecord = { ...documentRecord };
  let finalRevisionNumber = 1;

  await runTransaction(tenantDb, async (tx) => {
    const existingDocSnap = await tx.get(clinicalDocRef);
    const existingPatientSnap = await tx.get(patientDocRef);

    const nowIso = new Date().toISOString();
    const nowMs = Date.now();

    // 1. Verificación de la ventana de gracia NOM-004 (30 minutos post-firma)
    if (existingDocSnap.exists()) {
      const existing = existingDocSnap.data() as ClinicalDocumentRecord;
      const isSigned = existing.status === 'final' || existing.locked || Boolean(existing.signedAt);

      if (isSigned && !options?.isAddenda) {
        const existingWithServer = existing as ClinicalDocumentRecord & { signedAtServer?: unknown };
        const signedTimestamp =
          extractServerOrIsoMs(existingWithServer.signedAtServer) ||
          extractServerOrIsoMs(existing.signedAt);
        const elapsed = signedTimestamp > 0 ? nowMs - signedTimestamp : NOM004_GRACE_PERIOD_MS + 1;

        if (elapsed > NOM004_GRACE_PERIOD_MS) {
          throw new Error(
            'Tiempo de edición concluido (30 min). Agregue una nota aclaratoria.',
          );
        }
      }

      finalRevisionNumber = (existing.revisionNumber || 0) + 1;
    } else {
      finalRevisionNumber = 1;
    }

    // 2. Preparar el snapshot del documento actualizado
    const isSigningNow = Boolean(options?.signDocument);
    const status = isSigningNow ? 'final' : documentRecord.status || 'draft';
    const locked = isSigningNow ? true : Boolean(documentRecord.locked);

    updatedRecord = {
      ...documentRecord,
      institutionId: instId,
      patientId: pid,
      revisionNumber: finalRevisionNumber,
      updatedAt: nowIso,
      status,
      locked,
      signedAt: isSigningNow ? nowIso : documentRecord.signedAt,
      signedByUid: isSigningNow ? actor.uid : documentRecord.signedByUid,
      signedByName: isSigningNow ? actor.name : documentRecord.signedByName,
      signedByCedula: isSigningNow ? actor.cedula : documentRecord.signedByCedula,
    };

    // 3. Escribir documento clínico en `/institutions/{instId}/patients/{pid}/clinicalDocuments/{docId}`
    tx.set(
      clinicalDocRef,
      stripUndefined({
        ...updatedRecord,
        updatedAtServer: serverTimestamp(),
        ...(!existingDocSnap.exists() ? { createdAtServer: serverTimestamp() } : {}),
        ...(isSigningNow ? { signedAtServer: serverTimestamp() } : {}),
      }),
      { merge: true },
    );

    // 4. Escribir bitácora append-only de revisión en `/revisions/{revisionNumber}`
    const revisionDocRef = doc(
      tenantDb,
      'institutions',
      instId,
      'patients',
      pid,
      'clinicalDocuments',
      docId,
      'revisions',
      String(finalRevisionNumber),
    );

    const revisionEntry: ClinicalDocumentRevision = {
      revisionNumber: finalRevisionNumber,
      docId,
      patientId: pid,
      institutionId: instId,
      snapshot: updatedRecord,
      changedByUid: actor.uid,
      changedByName: actor.name,
      changedByRole: actor.role,
      changedByCedula: actor.cedula,
      reason: options?.reason || (isSigningNow ? 'Firma electrónica' : 'Guardado de documento clínico'),
      timestamp: nowIso,
    };

    tx.set(revisionDocRef, stripUndefined(revisionEntry));

    // 5. Doble escritura transaccional hacia el paciente:
    //    `patient.historiaClinicaNom004` y `patient.acheSwift.data`
    //    conservando orphanedValues intacto (cero pérdida de datos).
    if (existingPatientSnap.exists()) {
      const existingPatient = existingPatientSnap.data() as Patient;
      const values = updatedRecord.values || {};
      const orphaned = updatedRecord.orphanedValues || {};

      // Combinación exhaustiva con resguardo total de claves huérfanas
      const combinedAcheData: Record<string, unknown> = {
        ...(existingPatient.acheSwift?.data || {}),
        ...values,
        ...orphaned,
      };

      // Fusión de signos vitales capturados en el formato
      const mergedSignos: SignosVitales = mergePatientSignos(
        {
          ...existingPatient,
          acheSwift: {
            data: combinedAcheData,
            rev: nowMs,
            savedAt: nowIso,
            source: 'medi-swift',
          },
        },
        null,
      );

      // Proyección hacia NotaMedicaNom004 estándar
      const baseNota: NotaMedicaNom004 = parseNotaFromPatient(existingPatient.historiaClinicaNom004);

      const projectedNota: NotaMedicaNom004 = hydrateNotaFromAcheSwift(
        baseNota,
        {
          ...existingPatient,
          acheSwift: {
            data: combinedAcheData,
            rev: nowMs,
            savedAt: nowIso,
            source: 'medi-swift',
          },
        },
      );

      // Garantizar resguardo de orphanedValues dentro de acheSwiftData de la nota
      projectedNota.acheSwiftData = combinedAcheData;

      const patientUpdates: Record<string, unknown> = {
        historiaClinicaNom004: projectedNota,
        acheSwift: {
          data: combinedAcheData,
          rev: nowMs,
          savedAt: nowIso,
          source: existingPatient.acheSwift?.source || 'medi-swift',
        },
        signosVitales: mergedSignos,
        updatedAt: nowIso,
      };

      // Actualizar diagnóstico principal si el formato capturó dx/diagnostico
      if (values.dx || values.diagnostico) {
        patientUpdates.diagnostico = String(values.dx || values.diagnostico);
      }

      tx.update(patientDocRef, stripUndefined(patientUpdates));
    }
  });

  // 6. Registro de Auditoría Inmutable NOM-024 (asíncrono, no bloqueante)
  void logClinicalEvent(
    options?.signDocument ? 'sign_close' : options?.isAddenda ? 'addenda' : 'update',
    'expediente',
    docId,
    {
      formatId: updatedRecord.formatId,
      revisionNumber: finalRevisionNumber,
      status: updatedRecord.status,
      reason: options?.reason,
    },
    {
      uid: actor.uid,
      nombre: actor.name,
      role: actor.role as any,
      cedulaProfesional: actor.cedula,
    },
  );

  return {
    success: true,
    revisionNumber: finalRevisionNumber,
    docRecord: updatedRecord,
  };
}

/**
 * Firma y sella electrónicamente un documento clínico (NOM-004),
 * activando la ventana de gracia de 30 minutos.
 */
export async function signAndLockDocument(
  institutionId: string,
  patientId: string,
  documentRecord: ClinicalDocumentRecord,
  actor: ClinicalActor,
): Promise<{ success: boolean; revisionNumber: number; docRecord: ClinicalDocumentRecord }> {
  return saveClinicalDocument(institutionId, patientId, documentRecord, actor, {
    signDocument: true,
    reason: 'Firma electrónica y cierre de documento',
  });
}

/**
 * Añade una nota intercalada o adenda médica sobre un documento sellado (NOM-004).
 * Funciona de manera transaccional e inmutable incluso después de transcurridos los 30 minutos.
 */
export async function addIntercalatedNote(
  institutionId: string,
  patientId: string,
  docId: string,
  note: Omit<IntercalatedNote, 'id' | 'createdAt'>,
  actor: ClinicalActor,
): Promise<ClinicalDocumentRecord> {
  const instId = normalizeInstitutionId(institutionId);
  const pid = String(patientId || '').trim();
  const did = String(docId || '').trim();

  const tenantDb = getTenantDb();
  const docRef = doc(tenantDb, 'institutions', instId, 'patients', pid, 'clinicalDocuments', did);

  let updatedRecord: ClinicalDocumentRecord | null = null;

  await runTransaction(tenantDb, async (tx) => {
    const snap = await tx.get(docRef);
    if (!snap.exists()) {
      throw new Error(`[ClinicalDocumentsService] Documento ${did} no encontrado`);
    }

    const currentDoc = snap.data() as ClinicalDocumentRecord;
    const nowIso = new Date().toISOString();
    const newNoteId = `note_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;

    const newIntercalatedNote: IntercalatedNote = {
      ...note,
      id: newNoteId,
      createdAt: nowIso,
      authorUid: actor.uid,
      authorName: actor.name,
      authorRole: actor.role,
      authorCedula: actor.cedula,
    };

    const currentOverlay = currentDoc.overlay || {};
    const updatedNotes = [...(currentOverlay.intercalatedNotes || []), newIntercalatedNote];

    const nextRev = (currentDoc.revisionNumber || 0) + 1;

    updatedRecord = {
      ...currentDoc,
      overlay: {
        ...currentOverlay,
        intercalatedNotes: updatedNotes,
      },
      status: 'amended',
      revisionNumber: nextRev,
      updatedAt: nowIso,
    };

    tx.set(
      docRef,
      stripUndefined({
        ...updatedRecord,
        updatedAtServer: serverTimestamp(),
      }),
      { merge: true },
    );

    // Guardar revisión append-only
    const revRef = doc(
      tenantDb,
      'institutions',
      instId,
      'patients',
      pid,
      'clinicalDocuments',
      did,
      'revisions',
      String(nextRev),
    );

    const revisionEntry: ClinicalDocumentRevision = {
      revisionNumber: nextRev,
      docId: did,
      patientId: pid,
      institutionId: instId,
      snapshot: updatedRecord,
      changedByUid: actor.uid,
      changedByName: actor.name,
      changedByRole: actor.role,
      changedByCedula: actor.cedula,
      reason: 'Nota aclaratoria',
      timestamp: nowIso,
    };

    tx.set(revRef, stripUndefined(revisionEntry));
  });

  if (!updatedRecord) {
    throw new Error('[ClinicalDocumentsService] Fallo al añadir nota intercalada');
  }

  void logClinicalEvent(
    'addenda',
    'expediente',
    did,
    { noteText: note.text, afterFieldId: note.afterFieldId },
    {
      uid: actor.uid,
      nombre: actor.name,
      role: actor.role as any,
      cedulaProfesional: actor.cedula,
    },
  );

  return updatedRecord;
}

/**
 * Añade una anotación de bloque (BlockEditOverlay) sobre un campo de un documento sellado.
 */
export async function addBlockEditOverlay(
  institutionId: string,
  patientId: string,
  docId: string,
  blockEdit: Omit<BlockEditOverlay, 'at' | 'byUid' | 'byName'>,
  actor: ClinicalActor,
): Promise<ClinicalDocumentRecord> {
  const instId = normalizeInstitutionId(institutionId);
  const pid = String(patientId || '').trim();
  const did = String(docId || '').trim();

  const tenantDb = getTenantDb();
  const docRef = doc(tenantDb, 'institutions', instId, 'patients', pid, 'clinicalDocuments', did);
  let updatedRecord: ClinicalDocumentRecord | null = null;

  await runTransaction(tenantDb, async (tx) => {
    const snap = await tx.get(docRef);
    if (!snap.exists()) {
      throw new Error(`[ClinicalDocumentsService] Documento ${did} no encontrado`);
    }

    const currentDoc = snap.data() as ClinicalDocumentRecord;
    const nowIso = new Date().toISOString();

    const fullEdit: BlockEditOverlay = {
      ...blockEdit,
      at: nowIso,
      byUid: actor.uid,
      byName: actor.name,
    };

    const currentOverlay = currentDoc.overlay || {};
    const existingEdits = currentOverlay.blockEdits || {};
    const fieldEdits = [...(existingEdits[blockEdit.fieldId] || []), fullEdit];

    const nextRev = (currentDoc.revisionNumber || 0) + 1;

    updatedRecord = {
      ...currentDoc,
      overlay: {
        ...currentOverlay,
        blockEdits: {
          ...existingEdits,
          [blockEdit.fieldId]: fieldEdits,
        },
      },
      status: 'amended',
      revisionNumber: nextRev,
      updatedAt: nowIso,
    };

    tx.set(
      docRef,
      stripUndefined({
        ...updatedRecord,
        updatedAtServer: serverTimestamp(),
      }),
      { merge: true },
    );

    const revRef = doc(
      tenantDb,
      'institutions',
      instId,
      'patients',
      pid,
      'clinicalDocuments',
      did,
      'revisions',
      String(nextRev),
    );

    const revisionEntry: ClinicalDocumentRevision = {
      revisionNumber: nextRev,
      docId: did,
      patientId: pid,
      institutionId: instId,
      snapshot: updatedRecord,
      changedByUid: actor.uid,
      changedByName: actor.name,
      changedByRole: actor.role,
      changedByCedula: actor.cedula,
      reason: `Adición de edición de bloque sobre campo ${blockEdit.fieldId}`,
      timestamp: nowIso,
    };

    tx.set(revRef, stripUndefined(revisionEntry));
  });

  if (!updatedRecord) {
    throw new Error('[ClinicalDocumentsService] Fallo al añadir edición de bloque');
  }

  void logClinicalEvent(
    'update',
    'expediente',
    did,
    { fieldId: blockEdit.fieldId, action: blockEdit.action },
    {
      uid: actor.uid,
      nombre: actor.name,
      role: actor.role as any,
      cedulaProfesional: actor.cedula,
    },
  );

  return updatedRecord;
}

/**
 * Obtiene un documento clínico por ID.
 */
export async function getClinicalDocument(
  institutionId: string,
  patientId: string,
  docId: string,
): Promise<ClinicalDocumentRecord | null> {
  const instId = normalizeInstitutionId(institutionId);
  const docRef = doc(getTenantDb(), 'institutions', instId, 'patients', patientId, 'clinicalDocuments', docId);
  const snap = await getDoc(docRef);
  if (!snap.exists()) return null;
  return snap.data() as ClinicalDocumentRecord;
}

/**
 * Lista todos los documentos clínicos de un paciente.
 */
export async function listClinicalDocuments(
  institutionId: string,
  patientId: string,
): Promise<ClinicalDocumentRecord[]> {
  const instId = normalizeInstitutionId(institutionId);
  const colRef = collection(getTenantDb(), 'institutions', instId, 'patients', patientId, 'clinicalDocuments');
  const snap = await getDocs(colRef);
  return snap.docs.map((d) => d.data() as ClinicalDocumentRecord);
}

/**
 * Lista el historial completo de revisiones append-only de un documento clínico.
 */
export async function listDocumentRevisions(
  institutionId: string,
  patientId: string,
  docId: string,
): Promise<ClinicalDocumentRevision[]> {
  const instId = normalizeInstitutionId(institutionId);
  const colRef = collection(
    getTenantDb(),
    'institutions',
    instId,
    'patients',
    patientId,
    'clinicalDocuments',
    docId,
    'revisions',
  );
  const q = query(colRef, orderBy('revisionNumber', 'asc'));
  const snap = await getDocs(q);
  return snap.docs.map((d) => d.data() as ClinicalDocumentRevision);
}
