import { useCallback, useEffect, useState } from 'react';
import {
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  serverTimestamp,
  setDoc,
} from 'firebase/firestore';
import { db } from '../lib/firebase';
import { stripUndefined, firestoreErrorMessage } from '../utils/firestore';
import type { AgendaEvent, AgendaKind, AgendaStatus } from '../types/agenda';

const COLLECTION = 'agenda';

function fromDoc(id: string, raw: Record<string, unknown>): AgendaEvent {
  return {
    id,
    title: String(raw.title || 'Sin título'),
    kind: (['cirugia', 'cita', 'recordatorio'].includes(String(raw.kind))
      ? raw.kind
      : 'cita') as AgendaKind,
    status: (['programada', 'confirmada', 'pospuesta', 'cancelada', 'realizada'].includes(
      String(raw.status),
    )
      ? raw.status
      : 'programada') as AgendaStatus,
    start: String(raw.start || ''),
    end: String(raw.end || raw.start || ''),
    allDay: raw.allDay === true,
    patientId: raw.patientId ? String(raw.patientId) : undefined,
    patientNombre: raw.patientNombre ? String(raw.patientNombre) : undefined,
    location: raw.location ? String(raw.location) : undefined,
    notes: raw.notes ? String(raw.notes) : undefined,
    createdBy: raw.createdBy ? String(raw.createdBy) : undefined,
    createdAt: raw.createdAt ? String(raw.createdAt) : undefined,
    updatedAt: raw.updatedAt ? String(raw.updatedAt) : undefined,
    postponeReason: raw.postponeReason ? String(raw.postponeReason) : undefined,
    clinicianName: raw.clinicianName ? String(raw.clinicianName) : undefined,
    clinicianSpecialty: raw.clinicianSpecialty ? String(raw.clinicianSpecialty) : undefined,
    interventionName: raw.interventionName ? String(raw.interventionName) : undefined,
    surgeonName: raw.surgeonName ? String(raw.surgeonName) : undefined,
    surgeonSpecialty: raw.surgeonSpecialty ? String(raw.surgeonSpecialty) : undefined,
    procedureStatus: (['programada', 'en_curso', 'finalizada', 'suspendida'].includes(String(raw.procedureStatus))
      ? raw.procedureStatus
      : undefined) as AgendaEvent['procedureStatus'],
    interventionStart: raw.interventionStart ? String(raw.interventionStart) : undefined,
    interventionEnd: raw.interventionEnd ? String(raw.interventionEnd) : undefined,
  };
}

export function useAgenda(enabled: boolean) {
  const [events, setEvents] = useState<AgendaEvent[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!enabled) {
      setLoading(false);
      return;
    }
    setLoading(true);
    const unsub = onSnapshot(
      collection(db, COLLECTION),
      (snap) => {
        const list: AgendaEvent[] = [];
        snap.forEach((d) => list.push(fromDoc(d.id, d.data() as Record<string, unknown>)));
        list.sort((a, b) => a.start.localeCompare(b.start));
        setEvents(list);
        setError(null);
        setLoading(false);
      },
      (err) => {
        setError(firestoreErrorMessage(err, 'No se pudo leer la agenda.'));
        setLoading(false);
      },
    );
    return () => unsub();
  }, [enabled]);

  const saveEvent = useCallback(async (event: AgendaEvent) => {
    const id = event.id || `ag-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    const now = new Date().toISOString();
    const payload = stripUndefined({
      ...event,
      id,
      updatedAt: now,
      createdAt: event.createdAt || now,
      serverUpdatedAt: serverTimestamp(),
    } as Record<string, unknown>);
    await setDoc(doc(db, COLLECTION, id), payload, { merge: true });
    return id;
  }, []);

  const moveEvent = useCallback(async (id: string, start: string, end: string) => {
    await setDoc(
      doc(db, COLLECTION, id),
      stripUndefined({
        start,
        end,
        status: 'programada',
        updatedAt: new Date().toISOString(),
        serverUpdatedAt: serverTimestamp(),
      }),
      { merge: true },
    );
  }, []);

  const postponeEvent = useCallback(async (event: AgendaEvent, days: number, reason?: string) => {
    const start = new Date(event.start);
    const end = new Date(event.end || event.start);
    start.setDate(start.getDate() + days);
    end.setDate(end.getDate() + days);
    await setDoc(
      doc(db, COLLECTION, event.id),
      stripUndefined({
        start: start.toISOString(),
        end: end.toISOString(),
        status: 'pospuesta' as AgendaStatus,
        postponeReason: reason || `Pospuesta ${days} día(s)`,
        updatedAt: new Date().toISOString(),
        serverUpdatedAt: serverTimestamp(),
      }),
      { merge: true },
    );
  }, []);

  const deleteEvent = useCallback(async (id: string) => {
    await deleteDoc(doc(db, COLLECTION, id));
  }, []);

  return { events, loading, error, saveEvent, moveEvent, postponeEvent, deleteEvent };
}
