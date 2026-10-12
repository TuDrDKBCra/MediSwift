import {
  arrayUnion,
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  serverTimestamp,
  setDoc,
  updateDoc,
} from 'firebase/firestore';
import { db } from '../lib/firebase';
import { stripUndefined } from '../utils/firestore';
import { tenantDatabaseBridge } from './tenantDatabaseBridge';
import type {
  ClinicalAddendum,
  ClinicalNoteKind,
  ClinicalNoteRecord,
  ConsentimientoInformado,
} from '../types/clinicalNote';

function notesCol(patientId: string) {
  const col = tenantDatabaseBridge.getCollectionNamespace('patients');
  return collection(db, col, patientId, 'clinicalNotes');
}

function consentsCol(patientId: string) {
  const col = tenantDatabaseBridge.getCollectionNamespace('patients');
  return collection(db, col, patientId, 'consentimientos');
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
  const ref = doc(db, 'patients', input.patientId, 'clinicalNotes', id);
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
}): Promise<void> {
  const ref = doc(db, 'patients', input.patientId, 'clinicalNotes', input.noteId);
  const now = new Date().toISOString();
  await updateDoc(
    ref,
    stripUndefined({
      status: 'cerrada',
      closedAt: now,
      updatedAt: now,
      autorNombre: input.autorNombre,
      autorCedula: input.autorCedula,
      autorUid: input.autorUid,
      ...(input.body != null ? { body: input.body } : {}),
    }),
  );
}

export async function createClosedNote(input: {
  patientId: string;
  kind: ClinicalNoteKind;
  title: string;
  body: string;
  autorNombre: string;
  autorCedula?: string;
  autorUid?: string;
}): Promise<string> {
  const id = `nt-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  const now = new Date().toISOString();
  await setDoc(
    doc(db, 'patients', input.patientId, 'clinicalNotes', id),
    stripUndefined({
      id,
      patientId: input.patientId,
      kind: input.kind,
      status: 'cerrada',
      title: input.title,
      body: input.body,
      createdAt: now,
      closedAt: now,
      updatedAt: now,
      autorNombre: input.autorNombre,
      autorCedula: input.autorCedula,
      autorUid: input.autorUid,
      addenda: [],
      createdAtServer: serverTimestamp(),
    }),
  );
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
}): Promise<void> {
  const now = new Date().toISOString();
  await updateDoc(
    doc(db, 'patients', input.patientId, 'clinicalNotes', input.noteId),
    stripUndefined({
      body: input.body,
      ...(input.title ? { title: input.title } : {}),
      updatedAt: now,
      revisions: arrayUnion({
        at: now,
        autorNombre: input.autorNombre,
        autorCedula: input.autorCedula,
        autorUid: input.autorUid,
        detalle: 'Edición del documento dentro de los 30 minutos',
      }),
    }),
  );
}

export async function softDeleteNoteInGrace(input: {
  patientId: string;
  noteId: string;
  autorNombre: string;
  autorUid?: string;
}): Promise<void> {
  const now = new Date().toISOString();
  await updateDoc(
    doc(db, 'patients', input.patientId, 'clinicalNotes', input.noteId),
    stripUndefined({
      deleted: true,
      deletedAt: now,
      deletedBy: input.autorNombre,
      updatedAt: now,
      revisions: arrayUnion({
        at: now,
        autorNombre: input.autorNombre,
        autorUid: input.autorUid,
        detalle: 'Eliminación (huella) dentro de los 30 minutos',
      }),
    }),
  );
}

export async function hardDeleteNote(patientId: string, noteId: string): Promise<void> {
  await deleteDoc(doc(db, 'patients', patientId, 'clinicalNotes', noteId));
}

export async function appendNoteAddendum(input: {
  patientId: string;
  noteId: string;
  autorNombre: string;
  autorCedula?: string;
  autorUid?: string;
  texto: string;
}): Promise<void> {
  const entry: ClinicalAddendum = {
    id: `ad-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    at: new Date().toISOString(),
    autorNombre: input.autorNombre,
    autorCedula: input.autorCedula,
    autorUid: input.autorUid,
    texto: input.texto,
  };
  await updateDoc(doc(db, 'patients', input.patientId, 'clinicalNotes', input.noteId), {
    addenda: arrayUnion(entry),
    updatedAt: entry.at,
  });
}

export async function saveConsentimiento(docu: ConsentimientoInformado): Promise<void> {
  await setDoc(
    doc(db, 'patients', docu.patientId, 'consentimientos', docu.id),
    stripUndefined({ ...docu, updatedAt: serverTimestamp() }),
    { merge: true },
  );
}

export function kindFromDocTipo(docTipo: string): ClinicalNoteKind {
  if (docTipo === 'evol') return 'evolucion';
  if (docTipo === 'interconsulta') return 'interconsulta';
  if (docTipo === 'urgencias') return 'urgencias';
  if (docTipo === 'ingreso') return 'ingreso';
  if (docTipo === 'egreso') return 'egreso';
  return 'historia_clinica';
}
