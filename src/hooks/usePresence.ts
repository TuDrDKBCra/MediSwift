import { useCallback, useEffect, useState } from 'react';
import { collection, doc, onSnapshot, setDoc, serverTimestamp, type Firestore } from 'firebase/firestore';
import type { User } from 'firebase/auth';
import type { UserProfile } from '../types/auth';
import type { PresenceRecord, SessionIdentity } from '../types/comms';
import { tenantService } from '../services/tenantService';
import { tenantDatabaseBridge } from '../services/tenantDatabaseBridge';
import { normalizeInstitutionId } from '../services/tenantStorage';

export function usePresence(
  user: User | null,
  profile: UserProfile | null,
  identity: SessionIdentity | null,
) {
  const [scopedPresence, setScopedPresence] = useState<{
    tenantId: string;
    items: PresenceRecord[];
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

  const updatePresence = useCallback(async () => {
    if (!user || !profile) return;
    try {
      const instId = normalizeInstitutionId(tenantService.getActiveTenant().id);
      const targetDb = tenantDatabaseBridge.getFirestoreForTenant(instId);
      const colPath = tenantDatabaseBridge.getCollectionNamespace('presence', instId);

      await setDoc(
        doc(targetDb, colPath, user.uid),
        {
          uid: user.uid,
          accountNombre: profile.nombre,
          role: profile.role,
          staffId: identity?.staffId ?? null,
          staffNombre: identity?.staffNombre ?? profile.nombre,
          area: identity?.area ?? profile.area ?? null,
          online: true,
          lastSeen: new Date().toISOString(),
          institutionId: instId,
          tenantId: instId,
          clinicId: instId,
          updatedAt: serverTimestamp(),
        },
        { merge: true },
      );
    } catch (err) {
      console.warn('[usePresence] No se pudo actualizar presencia:', err);
    }
  }, [user, profile, identity]);

  useEffect(() => {
    if (!user || !profile) {
      setScopedPresence({ tenantId: activeTenantId, items: [] });
      return;
    }

    const instId = normalizeInstitutionId(tenantService.getActiveTenant().id);
    const colPath = tenantDatabaseBridge.getCollectionNamespace('presence', instId);

    setScopedPresence({ tenantId: instId, items: [] });

    let targetDb: Firestore;
    try {
      targetDb = tenantDatabaseBridge.getFirestoreForTenant(instId);
    } catch (err) {
      console.error(`[usePresence] Error de aislamiento (${instId}):`, err);
      return;
    }

    void updatePresence();
    const interval = setInterval(() => void updatePresence(), 90000);
    let lastPresenceSig = '';

    const unsub = onSnapshot(
      collection(targetDb, colPath),
      (snap) => {
        if (instId !== normalizeInstitutionId(tenantService.getActiveTenant().id)) return;
        if (snap.docChanges().length === 0) return;

        const list: PresenceRecord[] = [];
        snap.forEach((d) => {
          const data = d.data() as PresenceRecord & { tenantId?: string; clinicId?: string; institutionId?: string };
          if (data.institutionId && normalizeInstitutionId(data.institutionId) !== instId) return;
          if (data.tenantId && normalizeInstitutionId(data.tenantId) !== instId) return;
          if (data.clinicId && normalizeInstitutionId(data.clinicId) !== instId) return;
          list.push(data);
        });
        list.sort((a, b) =>
          (a.staffNombre ?? a.accountNombre).localeCompare(b.staffNombre ?? b.accountNombre, 'es'),
        );

        const nextSig = list
          .map((r) => `${r.uid}:${r.online ? 1 : 0}:${r.staffNombre ?? ''}:${r.accountNombre ?? ''}:${r.role ?? ''}:${r.area ?? ''}`)
          .join('|');
        if (nextSig === lastPresenceSig) return;
        lastPresenceSig = nextSig;

        setScopedPresence({ tenantId: instId, items: list });
      },
      (err) => {
        console.error(`[usePresence] Error fetching presence (${colPath}):`, err);
      }
    );

    return () => {
      clearInterval(interval);
      unsub();
      if (user) {
        setDoc(
          doc(targetDb, colPath, user.uid),
          { online: false, lastSeen: new Date().toISOString() },
          { merge: true },
        ).catch(() => undefined);
      }
    };
  }, [user, profile, updatePresence, activeTenantId]);

  const presenceList =
    normalizeInstitutionId(scopedPresence.tenantId) === normalizeInstitutionId(activeTenantId)
      ? scopedPresence.items
      : [];

  return { presenceList, updatePresence };
}
