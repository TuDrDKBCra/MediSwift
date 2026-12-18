import { useCallback, useEffect, useState } from 'react';
import {
  collection,
  addDoc,
  onSnapshot,
  updateDoc,
  setDoc,
  doc,
  query,
  orderBy,
  serverTimestamp,
  type Firestore,
} from 'firebase/firestore';
import type { User } from 'firebase/auth';
import { getAcheSwiftBridge } from '../lib/acheSwiftFirebase';
import type { PharmacyRequest, PharmacyRequestItem, RequestArea } from '../types/pharmacy';
import type { UserRole } from '../types/auth';
import { tenantService } from '../services/tenantService';
import { tenantDatabaseBridge } from '../services/tenantDatabaseBridge';
import { normalizeInstitutionId } from '../services/tenantStorage';

export function usePharmacyRequests(user: User | null, enabled: boolean) {
  const [scopedRequests, setScopedRequests] = useState<{
    uid: string;
    tenantId: string;
    items: PharmacyRequest[];
  }>({
    uid: '',
    tenantId: '',
    items: [],
  });
  const [loading, setLoading] = useState(true);
  const [activeTenantId, setActiveTenantId] = useState<string>(() => tenantService.getActiveTenant().id);

  // Escuchar cambios síncronos de inquilino/hospital para re-aislar al instante (0.00 ms)
  useEffect(() => {
    return tenantService.subscribe((t) => setActiveTenantId(t.id));
  }, []);

  useEffect(() => {
    if (!user || !enabled) {
      setScopedRequests({ uid: '', tenantId: '', items: [] });
      setLoading(false);
      return;
    }

    const currentUid = user.uid;
    const instId = normalizeInstitutionId(tenantService.getActiveTenant().id);
    const colName = tenantDatabaseBridge.getCollectionNamespace('pharmacy_requests', instId);
    let cancelled = false;
    let bridgeUnsub: (() => void) | null = null;
    const mergedMap = new Map<string, PharmacyRequest>();

    // Limpieza inmediata en render para evitar cualquier fuga de solicitudes entre hospitales
    setScopedRequests({ uid: currentUid, tenantId: instId, items: [] });
    setLoading(true);

    let targetDb: Firestore;
    try {
      targetDb = tenantDatabaseBridge.getFirestoreForTenant(instId);
    } catch (err) {
      console.error(`[usePharmacyRequests] Error de aislamiento (${instId}):`, err);
      setLoading(false);
      return;
    }

    const publishMerged = () => {
      if (cancelled || instId !== normalizeInstitutionId(tenantService.getActiveTenant().id)) return;
      const list = Array.from(mergedMap.values()).sort((a, b) =>
        String(b.createdAt || '').localeCompare(String(a.createdAt || ''))
      );
      setScopedRequests({ uid: currentUid, tenantId: instId, items: list });
      setLoading(false);
    };

    const q = query(collection(targetDb, colName), orderBy('createdAt', 'desc'));
    const unsub = onSnapshot(
      q,
      (snap) => {
        if (cancelled || instId !== normalizeInstitutionId(tenantService.getActiveTenant().id)) return;
        snap.forEach((d) => {
          const data = d.data() as PharmacyRequest & { institutionId?: string };
          if (data.institutionId && normalizeInstitutionId(data.institutionId) !== instId) return;
          if (data.tenantId && normalizeInstitutionId(data.tenantId) !== instId) return;
          if (data.clinicId && normalizeInstitutionId(data.clinicId) !== instId) return;
          mergedMap.set(d.id, { ...data, id: d.id });
        });
        publishMerged();
      },
      (err) => {
        console.warn(`[usePharmacyRequests] Error en snapshot (${colName}):`, err);
        setLoading(false);
      },
    );

    // Puente en tiempo real con proyecto AcheSwift para recetas emitidas desde AcheSwift (Web o APK)
    void getAcheSwiftBridge().then((bridge) => {
      if (!bridge?.db || cancelled) return;
      try {
        bridgeUnsub = onSnapshot(
          collection(bridge.db, colName),
          (snap) => {
            if (cancelled || instId !== normalizeInstitutionId(tenantService.getActiveTenant().id)) return;
            snap.forEach((d) => {
              const data = d.data() as PharmacyRequest & { institutionId?: string };
              if (data.institutionId && normalizeInstitutionId(data.institutionId) !== instId) return;
              if (data.tenantId && normalizeInstitutionId(data.tenantId) !== instId) return;
              if (data.clinicId && normalizeInstitutionId(data.clinicId) !== instId) return;
              const prev = mergedMap.get(d.id);
              if (prev?.status === 'despachado' && data.status !== 'despachado') return;
              mergedMap.set(d.id, { ...data, id: d.id });
            });
            publishMerged();
          },
          () => {}
        );
      } catch {}
    });

    return () => {
      cancelled = true;
      unsub();
      try { bridgeUnsub?.(); } catch {}
    };
  }, [user, enabled, activeTenantId]);

  const createRequest = useCallback(
    async (data: {
      patientId: string;
      patientNombre: string;
      area: RequestArea;
      items: PharmacyRequestItem[];
      requestedBy: string;
      requestedByUid: string;
      requestedStaffId?: string | null;
      requesterRole: UserRole;
    }) => {
      if (!user || !data.items.length) return;
      const instId = normalizeInstitutionId(tenantService.getActiveTenant().id);
      const targetDb = tenantDatabaseBridge.getFirestoreForTenant(instId);
      const colName = tenantDatabaseBridge.getCollectionNamespace('pharmacy_requests', instId);
      const createdAt = new Date().toISOString();

      const docRef = await addDoc(collection(targetDb, colName), {
        ...data,
        tenantId: instId,
        clinicId: instId,
        institutionId: instId,
        status: 'pendiente',
        createdAt,
        sentAt: serverTimestamp(),
      });
      void getAcheSwiftBridge().then((bridge) => {
        if (bridge?.db) {
          setDoc(doc(bridge.db, colName, docRef.id), {
            ...data,
            id: docRef.id,
            tenantId: instId,
            clinicId: instId,
            institutionId: instId,
            status: 'pendiente',
            createdAt,
          }, { merge: true }).catch(() => {});
        }
      });
    },
    [user],
  );

  const markDispatched = useCallback(
    async (requestId: string, dispatchedBy: string) => {
      const instId = normalizeInstitutionId(tenantService.getActiveTenant().id);
      const targetDb = tenantDatabaseBridge.getFirestoreForTenant(instId);
      const colName = tenantDatabaseBridge.getCollectionNamespace('pharmacy_requests', instId);
      const dispatchedAt = new Date().toISOString();
      const payload = {
        status: 'despachado' as const,
        dispatchedAt,
        dispatchedBy,
        updatedAt: serverTimestamp(),
      };
      try {
        await updateDoc(doc(targetDb, colName, requestId), payload);
      } catch {
        await setDoc(doc(targetDb, colName, requestId), payload, { merge: true });
      }
      void getAcheSwiftBridge().then((bridge) => {
        if (bridge?.db) {
          setDoc(doc(bridge.db, colName, requestId), {
            status: 'despachado',
            dispatchedAt,
            dispatchedBy,
          }, { merge: true }).catch(() => {});
        }
      });
      setScopedRequests((prev) => ({
        ...prev,
        items: prev.items.map((r) => (r.id === requestId ? { ...r, ...payload } : r)),
      }));
    },
    [],
  );

  const markAccepted = useCallback(
    async (requestId: string, acceptedBy: string, notes?: string) => {
      const instId = normalizeInstitutionId(tenantService.getActiveTenant().id);
      const targetDb = tenantDatabaseBridge.getFirestoreForTenant(instId);
      const colName = tenantDatabaseBridge.getCollectionNamespace('pharmacy_requests', instId);
      const nowIso = new Date().toISOString();
      const payload: Record<string, unknown> = {
        status: 'aceptada',
        acceptedAt: nowIso,
        acceptedBy,
        updatedAt: serverTimestamp(),
      };
      if (notes !== undefined) payload.notes = notes;

      try {
        await updateDoc(doc(targetDb, colName, requestId), payload);
      } catch (err) {
        console.warn('updateDoc failed, attempting setDoc merge:', err);
        await setDoc(doc(targetDb, colName, requestId), payload, { merge: true });
      }

      setScopedRequests((prev) => ({
        ...prev,
        items: prev.items.map((r) =>
          r.id === requestId
            ? {
                ...r,
                status: 'aceptada',
                acceptedAt: nowIso,
                acceptedBy,
                ...(notes !== undefined ? { notes } : {}),
              }
            : r,
        ),
      }));
    },
    [],
  );

  const markRejected = useCallback(
    async (requestId: string, rejectedBy: string, notes?: string) => {
      const instId = normalizeInstitutionId(tenantService.getActiveTenant().id);
      const targetDb = tenantDatabaseBridge.getFirestoreForTenant(instId);
      const colName = tenantDatabaseBridge.getCollectionNamespace('pharmacy_requests', instId);
      const nowIso = new Date().toISOString();
      const payload: Record<string, unknown> = {
        status: 'rechazada',
        rejectedAt: nowIso,
        rejectedBy,
        updatedAt: serverTimestamp(),
      };
      if (notes !== undefined) payload.notes = notes;

      try {
        await updateDoc(doc(targetDb, colName, requestId), payload);
      } catch (err) {
        console.warn('updateDoc failed, attempting setDoc merge for rejection:', err);
        await setDoc(doc(targetDb, colName, requestId), payload, { merge: true });
      }

      setScopedRequests((prev) => ({
        ...prev,
        items: prev.items.map((r) =>
          r.id === requestId
            ? {
                ...r,
                status: 'rechazada',
                rejectedAt: nowIso,
                rejectedBy,
                ...(notes !== undefined ? { notes } : {}),
              }
            : r,
        ),
      }));
    },
    [],
  );

  const markCancelled = useCallback(
    async (requestId: string, cancelledBy: string, notes?: string) => {
      const instId = normalizeInstitutionId(tenantService.getActiveTenant().id);
      const targetDb = tenantDatabaseBridge.getFirestoreForTenant(instId);
      const colName = tenantDatabaseBridge.getCollectionNamespace('pharmacy_requests', instId);
      const nowIso = new Date().toISOString();
      const payload: Record<string, unknown> = {
        status: 'cancelado',
        cancelledAt: nowIso,
        cancelledBy,
        updatedAt: serverTimestamp(),
      };
      if (notes !== undefined) payload.notes = notes;

      try {
        await updateDoc(doc(targetDb, colName, requestId), payload);
      } catch (err) {
        console.warn('updateDoc failed, attempting setDoc merge for cancellation:', err);
        await setDoc(doc(targetDb, colName, requestId), payload, { merge: true });
      }

      setScopedRequests((prev) => ({
        ...prev,
        items: prev.items.map((r) =>
          r.id === requestId
            ? {
                ...r,
                status: 'cancelado',
                cancelledAt: nowIso,
                cancelledBy,
                ...(notes !== undefined ? { notes } : {}),
              }
            : r,
        ),
      }));
    },
    [],
  );

  // Aislamiento estricto: solo retornar solicitudes si coinciden síncronamente con usuario y hospital activo
  const requests =
    user && scopedRequests.uid === user.uid && normalizeInstitutionId(scopedRequests.tenantId) === normalizeInstitutionId(activeTenantId)
      ? scopedRequests.items
      : [];

  const pendingCount = requests.filter((r) => r.status === 'pendiente').length;
  const acceptedCount = requests.filter((r) => r.status === 'aceptada').length;
  const rejectedCount = requests.filter((r) => r.status === 'rechazada').length;

  return { requests, loading, pendingCount, acceptedCount, createRequest, markAccepted, markRejected, markDispatched, markCancelled, rejectedCount };
}

