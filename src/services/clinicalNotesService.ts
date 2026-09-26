import {
  arrayUnion,
  collection,
  deleteDoc,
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
<<<<<<< HEAD
  if (docTipo === 'urgencias') return 'urgencias';
  if (docTipo === 'ingreso') return 'ingreso';
  if (docTipo === 'egreso') return 'egreso';
=======
>>>>>>> origin/nom-004-freeze-consent-rules
  return 'historia_clinica';
}

