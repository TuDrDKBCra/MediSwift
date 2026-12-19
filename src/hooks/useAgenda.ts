import { useCallback, useEffect, useState } from 'react';
import {
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  serverTimestamp,
  setDoc,
  type Firestore,
} from 'firebase/firestore';
import { stripUndefined, firestoreErrorMessage } from '../utils/firestore';
import type { AgendaEvent, AgendaKind, AgendaStatus } from '../types/agenda';
import { tenantService } from '../services/tenantService';
import { tenantDatabaseBridge } from '../services/tenantDatabaseBridge';
import { normalizeInstitutionId } from '../services/tenantStorage';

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
    institutionId: raw.institutionId ? String(raw.institutionId) : undefined,
    tenantId: raw.tenantId ? String(raw.tenantId) : undefined,
    clinicId: raw.clinicId ? String(raw.clinicId) : undefined,
  };
}

const agendaCacheByTenant = new Map<string, AgendaEvent[]>();

export function useAgenda(enabled: boolean) {
  const initialTenantId = normalizeInstitutionId(tenantService.getActiveTenant().id);
  const initialCached = enabled ? agendaCacheByTenant.get(initialTenantId) : undefined;
  const [scopedEvents, setScopedEvents] = useState<{
    tenantId: string;
    items: AgendaEvent[];
  }>(() => ({
    tenantId: initialCached ? initialTenantId : '',
    items: initialCached ?? [],
  }));
  const [loading, setLoading] = useState(() => !initialCached);
  const [error, setError] = useState<string | null>(null);
  const [activeTenantId, setActiveTenantId] = useState<string>(initialTenantId);

  // Escuchar cambios síncronos de inquilino/hospital para re-aislar al instante (0.00 ms)
  useEffect(() => {
    return tenantService.subscribe((t) => setActiveTenantId(normalizeInstitutionId(t.id)));
  }, []);

  useEffect(() => {
    if (!enabled) {
      setLoading(false);
      return;
    }

    const instId = normalizeInstitutionId(tenantService.getActiveTenant().id);
    const colName = tenantDatabaseBridge.getCollectionNamespace('agenda', instId);
    const cached = agendaCacheByTenant.get(instId);

    setScopedEvents({ tenantId: instId, items: cached ?? [] });
    setLoading(!cached);

    let targetDb: Firestore;
    try {
      targetDb = tenantDatabaseBridge.getFirestoreForTenant(instId);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo conectar a la base de datos.');
      setLoading(false);
      return;
    }

    const eventMap = new Map<string, AgendaEvent>();
    const unsub = onSnapshot(
      collection(targetDb, colName),
      (snap) => {
        if (instId !== normalizeInstitutionId(tenantService.getActiveTenant().id)) return;
        const changes = snap.docChanges();
        if (changes.length === 0 && eventMap.size > 0) {
          setError(null);
          setLoading(false);
          return;
        }

        changes.forEach((ch) => {
          const d = ch.doc;
          if (ch.type === 'removed') {
            eventMap.delete(d.id);
            return;
          }
          const raw = d.data() as Record<string, unknown>;
          if (raw.institutionId && normalizeInstitutionId(String(raw.institutionId)) !== instId) return;
          if (raw.tenantId && normalizeInstitutionId(String(raw.tenantId)) !== instId) return;
          if (raw.clinicId && normalizeInstitutionId(String(raw.clinicId)) !== instId) return;
          eventMap.set(d.id, fromDoc(d.id, raw));
        });

        const list = Array.from(eventMap.values()).sort((a, b) => a.start.localeCompare(b.start));
        agendaCacheByTenant.set(instId, list);
        setScopedEvents({ tenantId: instId, items: list });
        setError(null);
        setLoading(false);
      },
      (err) => {
        console.error(`[useAgenda] Error fetching agenda (${colName}):`, err);
        setError(firestoreErrorMessage(err, 'No se pudo leer la agenda.'));
        setLoading(false);
      },
    );
    return () => unsub();
  }, [enabled, activeTenantId]);

  const saveEvent = useCallback(async (event: AgendaEvent) => {
    const instId = normalizeInstitutionId(tenantService.getActiveTenant().id);
    const targetDb = tenantDatabaseBridge.getFirestoreForTenant(instId);
    const colName = tenantDatabaseBridge.getCollectionNamespace('agenda', instId);
    const id = event.id || `ag-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
    const now = new Date().toISOString();
    const payload = stripUndefined({
      ...event,
      id,
      institutionId: instId,
      tenantId: instId,
      clinicId: instId,
      updatedAt: now,
      createdAt: event.createdAt || now,
      serverUpdatedAt: serverTimestamp(),
    } as Record<string, unknown>);
    await setDoc(doc(targetDb, colName, id), payload, { merge: true });
    return id;
  }, []);

  const moveEvent = useCallback(async (id: string, start: string, end: string) => {
    const instId = normalizeInstitutionId(tenantService.getActiveTenant().id);
    const targetDb = tenantDatabaseBridge.getFirestoreForTenant(instId);
    const colName = tenantDatabaseBridge.getCollectionNamespace('agenda', instId);
    await setDoc(
      doc(targetDb, colName, id),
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
    const instId = normalizeInstitutionId(tenantService.getActiveTenant().id);
    const targetDb = tenantDatabaseBridge.getFirestoreForTenant(instId);
    const colName = tenantDatabaseBridge.getCollectionNamespace('agenda', instId);
    const start = new Date(event.start);
    const end = new Date(event.end || event.start);
    start.setDate(start.getDate() + days);
    end.setDate(end.getDate() + days);
    await setDoc(
      doc(targetDb, colName, event.id),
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
    const instId = normalizeInstitutionId(tenantService.getActiveTenant().id);
    const targetDb = tenantDatabaseBridge.getFirestoreForTenant(instId);
    const colName = tenantDatabaseBridge.getCollectionNamespace('agenda', instId);
    await deleteDoc(doc(targetDb, colName, id));
  }, []);

  const events =
    normalizeInstitutionId(scopedEvents.tenantId) === normalizeInstitutionId(activeTenantId)
      ? scopedEvents.items
      : [];

  return { events, loading, error, saveEvent, moveEvent, postponeEvent, deleteEvent };
}
