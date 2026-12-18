import { useCallback, useEffect, useState } from 'react';
import {
  collection,
  addDoc,
  onSnapshot,
  query,
  orderBy,
  limit,
  serverTimestamp,
  doc,
  updateDoc,
  deleteDoc,
  type Firestore,
} from 'firebase/firestore';
import type { Announcement } from '../types/comms';
import { tenantService } from '../services/tenantService';
import { tenantDatabaseBridge } from '../services/tenantDatabaseBridge';
import { normalizeInstitutionId } from '../services/tenantStorage';

export function useAnnouncements(enabled: boolean) {
  const [scopedAnnouncements, setScopedAnnouncements] = useState<{
    tenantId: string;
    items: Announcement[];
  }>({
    tenantId: '',
    items: [],
  });
  const [activeTenantId, setActiveTenantId] = useState<string>(() =>
    normalizeInstitutionId(tenantService.getActiveTenant().id)
  );

  // Escuchar cambios síncronos de inquilino/hospital para re-aislar al instante (0.00 ms)
  useEffect(() => {
    return tenantService.subscribe((t) => setActiveTenantId(normalizeInstitutionId(t.id)));
  }, []);

  useEffect(() => {
    if (!enabled) {
      setScopedAnnouncements({ tenantId: activeTenantId, items: [] });
      return;
    }

    const instId = normalizeInstitutionId(tenantService.getActiveTenant().id);
    const colPath = tenantDatabaseBridge.getCollectionNamespace('announcements', instId);

    setScopedAnnouncements({ tenantId: instId, items: [] });

    let targetDb: Firestore;
    try {
      targetDb = tenantDatabaseBridge.getFirestoreForTenant(instId);
    } catch (err) {
      console.error(`[useAnnouncements] Error de aislamiento (${instId}):`, err);
      return;
    }

    const q = query(collection(targetDb, colPath), orderBy('createdAt', 'desc'), limit(20));
    const unsub = onSnapshot(
      q,
      (snap) => {
        if (instId !== normalizeInstitutionId(tenantService.getActiveTenant().id)) return;

        const list: Announcement[] = [];
        snap.forEach((d) => {
          const data = d.data() as Announcement & { tenantId?: string; clinicId?: string; institutionId?: string };
          if (data.institutionId && normalizeInstitutionId(data.institutionId) !== instId) return;
          if (data.tenantId && normalizeInstitutionId(data.tenantId) !== instId) return;
          if (data.clinicId && normalizeInstitutionId(data.clinicId) !== instId) return;
          list.push({ ...data, id: d.id } as Announcement);
        });

        setScopedAnnouncements({ tenantId: instId, items: list });
      },
      (err) => {
        console.error(`[useAnnouncements] Error fetching announcements (${colPath}):`, err);
      }
    );
    return unsub;
  }, [enabled, activeTenantId]);

  const broadcast = useCallback(async (title: string, body: string, fromUid: string, fromName: string) => {
    const instId = normalizeInstitutionId(tenantService.getActiveTenant().id);
    const targetDb = tenantDatabaseBridge.getFirestoreForTenant(instId);
    const colPath = tenantDatabaseBridge.getCollectionNamespace('announcements', instId);
    await addDoc(collection(targetDb, colPath), {
      title: title.trim(),
      body: body.trim(),
      fromUid,
      fromName,
      institutionId: instId,
      tenantId: instId,
      clinicId: instId,
      createdAt: new Date().toISOString(),
      active: true,
      sentAt: serverTimestamp(),
    });
  }, []);

  const removeAnnouncement = useCallback(async (id: string) => {
    const instId = normalizeInstitutionId(tenantService.getActiveTenant().id);
    const targetDb = tenantDatabaseBridge.getFirestoreForTenant(instId);
    const colPath = tenantDatabaseBridge.getCollectionNamespace('announcements', instId);
    await deleteDoc(doc(targetDb, colPath, id));
  }, []);

  const deactivateAnnouncement = useCallback(async (id: string) => {
    const instId = normalizeInstitutionId(tenantService.getActiveTenant().id);
    const targetDb = tenantDatabaseBridge.getFirestoreForTenant(instId);
    const colPath = tenantDatabaseBridge.getCollectionNamespace('announcements', instId);
    await updateDoc(doc(targetDb, colPath, id), { active: false, updatedAt: serverTimestamp() });
  }, []);

  const announcements =
    normalizeInstitutionId(scopedAnnouncements.tenantId) === normalizeInstitutionId(activeTenantId)
      ? scopedAnnouncements.items
      : [];
  const latest = announcements.find((a) => a.active) ?? null;

  return { announcements, latest, broadcast, removeAnnouncement, deactivateAnnouncement };
}
