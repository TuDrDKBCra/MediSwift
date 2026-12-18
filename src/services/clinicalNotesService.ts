import {
  arrayUnion,
  collection,
  deleteDoc,
  doc,
  getDoc,
  onSnapshot,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import { stripUndefined } from '../utils/firestore';
import { generateClinicalSeal, computeSha256 } from '../utils/cryptoHash';
import { tenantDatabaseBridge } from './tenantDatabaseBridge';
import { logClinicalEvent } from './clinicalAuditService';
import { evaluateClinicalNoteGrace } from './clinicalNoteGrace';
import type {
  ClinicalAddendum,
  ClinicalNoteKind,
  ClinicalNoteRecord,
  ConsentimientoInformado,
} from '../types/clinicalNote';

function notesCol(patientId: string) {
  const col = tenantDatabaseBridge.getCollectionNamespace('patients');
  const targetDb = tenantDatabaseBridge.getFirestoreForTenant();
  return collection(targetDb, col, patientId, 'clinicalNotes');
}

function noteDoc(patientId: string, noteId: string) {
  const col = tenantDatabaseBridge.getCollectionNamespace('patients');
  const targetDb = tenantDatabaseBridge.getFirestoreForTenant();
  return doc(targetDb, col, patientId, 'clinicalNotes', noteId);
}

function consentsCol(patientId: string) {
  const col = tenantDatabaseBridge.getCollectionNamespace('patients');
  const targetDb = tenantDatabaseBridge.getFirestoreForTenant();
  return collection(targetDb, col, patientId, 'consentimientos');
}

function consentDoc(patientId: string, consentId: string) {
  const col = tenantDatabaseBridge.getCollectionNamespace('patients');
  const targetDb = tenantDatabaseBridge.getFirestoreForTenant();
  return doc(targetDb, col, patientId, 'consentimientos', consentId);
}

export function subscribeClinicalNotes(
  patientId: string,
  onData: (notes: ClinicalNoteRecord[]) => void,
): () => void {
  return onSnapshot(notesCol(patientId), (snap) => {
    const notes = snap.docs.map((d) => ({ id: d.id, ...d.data() } as ClinicalNoteRecord));
    notes.sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
    onData(notes);
  });
}

export function subscribeConsentimientos(
  patientId: string,
  onData: (items: ConsentimientoInformado[]) => void,
): () => void {
  return onSnapshot(consentsCol(patientId), (snap) => {
    const items = snap.docs.map((d) => ({ id: d.id, ...d.data() } as ConsentimientoInformado));
    items.sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
    onData(items);
  });
}

export async function upsertDraftNote(input: {
  patientId: string;
  kind: ClinicalNoteKind;
  title: string;
  body: string;
  autorNombre: string;
  autorCedula?: string;
  autorUid?: string;
  existingDraftId?: string;
}): Promise<string> {
  const id = input.existingDraftId || `nt-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  const ref = noteDoc(input.patientId, id);
  const payload: Partial<ClinicalNoteRecord> = {
    id,
    patientId: input.patientId,
    kind: input.kind,
    status: 'borrador',
    title: input.title,
    body: input.body,
    autorNombre: input.autorNombre,
    autorCedula: input.autorCedula,
    autorUid: input.autorUid,
    addenda: [],
    updatedAt: new Date().toISOString(),
  };
  if (!input.existingDraftId) {
    payload.createdAt = new Date().toISOString();
  }
  await setDoc(
    ref,
    stripUndefined({
      ...payload,
      updatedAtServer: serverTimestamp(),
      ...(!input.existingDraftId ? { createdAtServer: serverTimestamp() } : {}),
    }),
    { merge: true },
  );
  return id;
}

export async function closeClinicalNote(input: {
  patientId: string;
  noteId: string;
  body?: string;
  autorNombre: string;
  autorCedula?: string;
  autorUid?: string;
  authorRole?: string;
}): Promise<void> {
  const ref = noteDoc(input.patientId, input.noteId);
  const now = new Date().toISOString();
  
  // Genera sello de integridad SHA-256 para el cierre definitivo
  const hashIntegridad = await generateClinicalSeal({
    recordId: input.noteId,
    patientId: input.patientId,
    timestamp: now,
    authorId: input.autorUid,
    authorName: input.autorNombre,
    body: input.body || '',
  });

  await updateDoc(
    ref,
    stripUndefined({
      status: 'cerrada',
      isLocked: true,
      closedAt: now,
      signedAtServer: serverTimestamp(),
      updatedAt: now,
      updatedAtServer: serverTimestamp(),
      autorNombre: input.autorNombre,
      autorCedula: input.autorCedula,
      autorUid: input.autorUid,
      hashIntegridad,
      ...(input.body != null ? { body: input.body } : {}),
    }),
  );

  void logClinicalEvent('sign_close', 'expediente', input.patientId, {
    noteId: input.noteId,
    autor: input.autorNombre,
    cedula: input.autorCedula,
    hashIntegridad,
  });
}

export async function createClosedNote(input: {
  patientId: string;
  kind: ClinicalNoteKind;
  title: string;
  body: string;
  autorNombre: string;
  autorCedula?: string;
  autorUid?: string;
  authorRole?: string;
}): Promise<string> {
  const id = `nt-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  const now = new Date().toISOString();

  // Genera sello de integridad SHA-256
  const hashIntegridad = await generateClinicalSeal({
    recordId: id,
    patientId: input.patientId,
    timestamp: now,
    authorId: input.autorUid,
    authorName: input.autorNombre,
    body: input.body,
  });

  await setDoc(
    noteDoc(input.patientId, id),
    stripUndefined({
      id,
      patientId: input.patientId,
      kind: input.kind,
      status: 'cerrada',
      isLocked: true,
      title: input.title,
      body: input.body,
      createdAt: now,
      closedAt: now,
      updatedAt: now,
      autorNombre: input.autorNombre,
      autorCedula: input.autorCedula,
      autorUid: input.autorUid,
      hashIntegridad,
      addenda: [],
      createdAtServer: serverTimestamp(),
      updatedAtServer: serverTimestamp(),
      signedAtServer: serverTimestamp(),
    }),
  );

  void logClinicalEvent('sign_close', 'expediente', input.patientId, {
    noteId: id,
    autor: input.autorNombre,
    cedula: input.autorCedula,
    hashIntegridad,
  });

  return id;
}

export async function updateNoteInGrace(input: {
  patientId: string;
  noteId: string;
  body: string;
  title?: string;
  autorNombre: string;
  autorCedula?: string;
  autorUid?: string;
  isAdmin?: boolean;
}): Promise<void> {
  const ref = noteDoc(input.patientId, input.noteId);
  const snap = await getDoc(ref);
  const existing = snap.exists() ? (snap.data() as Partial<ClinicalNoteRecord>) : null;
  if (existing) {
    const grace = evaluateClinicalNoteGrace(existing, Date.now(), { isAdmin: input.isAdmin });
    if (!grace.canEdit) {
      throw new Error(
        'Tiempo de edición concluido (30 min desde la firma). Para registrar información adicional utilice una nota aclaratoria (adenda).',
      );
    }
  }

  const now = new Date().toISOString();
  const hashIntegridad = await generateClinicalSeal({
    recordId: input.noteId,
    patientId: input.patientId,
    timestamp: now,
    authorId: input.autorUid,
    authorName: input.autorNombre,
    body: input.body,
  });

  await updateDoc(
    ref,
    stripUndefined({
      body: input.body,
      ...(input.title ? { title: input.title } : {}),
      hashIntegridad,
      updatedAt: now,
      updatedAtServer: serverTimestamp(),
      revisions: arrayUnion({
        at: now,
        autorNombre: input.autorNombre,
        autorCedula: input.autorCedula,
        autorUid: input.autorUid,
        detalle: input.isAdmin
          ? 'Corrección administrativa registrada'
          : 'Edición dentro del plazo de 30 min desde la firma',
      }),
    }),
  );

  void logClinicalEvent('update', 'expediente', input.patientId, {
    noteId: input.noteId,
    autor: input.autorNombre,
  });
}

export async function softDeleteNoteInGrace(input: {
  patientId: string;
  noteId: string;
  autorNombre: string;
  autorUid?: string;
  isAdmin?: boolean;
}): Promise<void> {
  const ref = noteDoc(input.patientId, input.noteId);
  const snap = await getDoc(ref);
  const existing = snap.exists() ? (snap.data() as Partial<ClinicalNoteRecord>) : null;
  if (existing) {
    const grace = evaluateClinicalNoteGrace(existing, Date.now(), { isAdmin: input.isAdmin });
    if (!grace.canSoftDelete) {
      throw new Error(
        'Tiempo de anulación concluido (30 min desde la firma). Para registrar una corrección utilice una nota aclaratoria (adenda).',
      );
    }
  }

  const now = new Date().toISOString();
  await updateDoc(
    ref,
    stripUndefined({
      deleted: true,
      deletedAt: now,
      deletedBy: input.autorNombre,
      updatedAt: now,
      updatedAtServer: serverTimestamp(),
      revisions: arrayUnion({
        at: now,
        autorNombre: input.autorNombre,
        autorUid: input.autorUid,
        detalle: input.isAdmin
          ? 'Anulación administrativa registrada'
          : 'Anulación (huella) dentro de 30 min desde la firma',
      }),
    }),
  );

  void logClinicalEvent('delete_attempt_blocked', 'expediente', input.patientId, {
    noteId: input.noteId,
    autor: input.autorNombre,
    motivo: 'Anulación de nota en período de gracia',
  });
}

export async function hardDeleteNote(patientId: string, noteId: string): Promise<void> {
  const ref = noteDoc(patientId, noteId);
  const snap = await getDoc(ref);
  if (snap.exists()) {
    const data = snap.data();
    if (data?.status === 'cerrada' || data?.isLocked) {
      throw new Error('Las notas clínicas firmadas no pueden eliminarse de forma permanente.');
    }
  }
  await deleteDoc(ref);
}

export async function appendNoteAddendum(input: {
  patientId: string;
  noteId: string;
  autorNombre: string;
  autorCedula?: string;
  autorUid?: string;
  authorRole?: string;
  texto: string;
}): Promise<ClinicalAddendum> {
  const id = `ad-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  const at = new Date().toISOString();

  // Genera hash de integridad SHA-256 para la adenda NOM-004
  const payloadForHash = `ADDENDA:${id}:${input.noteId}:${at}:${input.autorUid || ''}:${input.texto}`;
  const sha256Hash = await computeSha256(payloadForHash);

  const entry: ClinicalAddendum = {
    id,
    at,
    autorNombre: input.autorNombre,
    autorCedula: input.autorCedula,
    autorUid: input.autorUid,
    authorId: input.autorUid,
    authorRole: input.authorRole,
    cedulaProfesional: input.autorCedula,
    sha256Hash,
    serverTimestamp: serverTimestamp(),
    texto: input.texto,
  };

  await updateDoc(noteDoc(input.patientId, input.noteId), {
    addenda: arrayUnion(stripUndefined(entry)),
    updatedAt: entry.at,
    updatedAtServer: serverTimestamp(),
  });

  void logClinicalEvent('addenda', 'expediente', input.patientId, {
    noteId: input.noteId,
    autor: input.autorNombre,
    addendaId: id,
    sha256Hash,
  });

  return entry;
}

export async function saveConsentimiento(docu: ConsentimientoInformado): Promise<void> {
  await setDoc(
    consentDoc(docu.patientId, docu.id),
    stripUndefined({ ...docu, updatedAt: serverTimestamp() }),
    { merge: true },
  );

  void logClinicalEvent('sign_close', 'consentimiento', docu.patientId, {
    consentimientoId: docu.id,
    actoAutorizado: docu.actoAutorizado,
    firmante: docu.firmanteNombre,
    medico: docu.medicoNombre,
  });
}

export function kindFromDocTipo(docTipo: string): ClinicalNoteKind {
  if (docTipo === 'evol') return 'evolucion';
  if (docTipo === 'interconsulta') return 'interconsulta';
  if (docTipo === 'urgencias') return 'urgencias';
  if (docTipo === 'ingreso') return 'ingreso';
  if (docTipo === 'egreso') return 'egreso';
  return 'historia_clinica';
}
