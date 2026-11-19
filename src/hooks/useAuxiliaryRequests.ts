import { useState, useCallback, useEffect } from 'react';
import {
  collection,
  query,
  where,
  orderBy,
  onSnapshot,
  doc,
  setDoc,
  updateDoc,
  serverTimestamp,
} from 'firebase/firestore';
import { db } from '../lib/firebase';
import { getAcheSwiftBridge } from '../lib/acheSwiftFirebase';
import type { AuxiliaryRequest, AuxiliaryRequestType } from '../types/auxiliary';
import { tenantService } from '../services/tenantService';
import { tenantDatabaseBridge } from '../services/tenantDatabaseBridge';
import { normalizeInstitutionId } from '../services/tenantStorage';

export function useAuxiliaryRequests(patientId?: string, type?: AuxiliaryRequestType) {
  const [scopedRequests, setScopedRequests] = useState<{
    tenantId: string;
    items: AuxiliaryRequest[];
  }>({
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
    const instId = normalizeInstitutionId(tenantService.getActiveTenant().id);
    const colName = tenantDatabaseBridge.getCollectionNamespace('auxiliary_requests', instId);
    let cancelled = false;
    let bridgeUnsub: (() => void) | null = null;
    const mergedMap = new Map<string, AuxiliaryRequest>();

    // Limpieza inmediata en render para evitar cualquier fuga de solicitudes entre hospitales
    setScopedRequests({ tenantId: instId, items: [] });
    setLoading(true);

    const publishMerged = () => {
      if (cancelled || instId !== normalizeInstitutionId(tenantService.getActiveTenant().id)) return;
      const items = Array.from(mergedMap.values()).filter((r) => {
        if (patientId && r.patientId !== patientId) return false;
        if (type && r.type !== type) return false;
        return true;
      });
      items.sort((a, b) => String(b.requestedAt || '').localeCompare(String(a.requestedAt || '')));
      setScopedRequests({ tenantId: instId, items });
      setLoading(false);
    };

    const buildQuery = (firestoreInstance: typeof db) => {
      if (patientId && type) {
        return query(
          collection(firestoreInstance, colName),
          where('patientId', '==', patientId),
          where('type', '==', type),
          orderBy('requestedAt', 'desc')
        );
      } else if (patientId) {
        return query(
          collection(firestoreInstance, colName),
          where('patientId', '==', patientId),
          orderBy('requestedAt', 'desc')
        );
      } else if (type) {
        return query(
          collection(firestoreInstance, colName),
          where('type', '==', type),
          orderBy('requestedAt', 'desc')
        );
      }
      return query(collection(firestoreInstance, colName), orderBy('requestedAt', 'desc'));
    };

    const unsubscribe = onSnapshot(
      buildQuery(db),
      (snapshot) => {
        if (cancelled || instId !== normalizeInstitutionId(tenantService.getActiveTenant().id)) return;
        snapshot.docs.forEach((docSnap) => {
          const data = docSnap.data() as AuxiliaryRequest & { institutionId?: string };
          if (data.institutionId && normalizeInstitutionId(data.institutionId) !== instId) return;
          if (data.tenantId && normalizeInstitutionId(data.tenantId) !== instId) return;
          if (data.clinicId && normalizeInstitutionId(data.clinicId) !== instId) return;
          mergedMap.set(docSnap.id, { ...data, id: docSnap.id });
        });
        publishMerged();
      },
      (err) => {
        console.error(`[useAuxiliaryRequests] Error fetching auxiliary requests (${colName}):`, err);
        setLoading(false);
      }
    );

    // Puente en tiempo real con proyecto AcheSwift para solicitudes de Lab/Imagen emitidas desde AcheSwift (Web o APK)
    void getAcheSwiftBridge().then((bridge) => {
      if (!bridge?.db || cancelled) return;
      try {
        bridgeUnsub = onSnapshot(
          collection(bridge.db, colName),
          (snap) => {
            if (cancelled || instId !== normalizeInstitutionId(tenantService.getActiveTenant().id)) return;
            snap.docs.forEach((docSnap) => {
              const data = docSnap.data() as AuxiliaryRequest & { institutionId?: string };
              if (data.institutionId && normalizeInstitutionId(data.institutionId) !== instId) return;
              if (data.tenantId && normalizeInstitutionId(data.tenantId) !== instId) return;
              if (data.clinicId && normalizeInstitutionId(data.clinicId) !== instId) return;
              const prev = mergedMap.get(docSnap.id);
              // Conservar completado si uno de los dos espejos ya está completado
              if (prev?.status === 'completado' && data.status !== 'completado') return;
              mergedMap.set(docSnap.id, { ...data, id: docSnap.id });
            });
            publishMerged();
          },
          () => {}
        );
      } catch {}
    });

    return () => {
      cancelled = true;
      unsubscribe();
      try { bridgeUnsub?.(); } catch {}
    };
  }, [patientId, type, activeTenantId]);

  const createRequest = useCallback(
    async (
      req: Omit<AuxiliaryRequest, 'id' | 'status' | 'requestedAt'>
    ) => {
      const instId = normalizeInstitutionId(tenantService.getActiveTenant().id);
      const colName = tenantDatabaseBridge.getCollectionNamespace('auxiliary_requests', instId);
      const id = crypto.randomUUID();
      const payload = {
        ...req,
        id,
        tenantId: instId,
        clinicId: instId,
        institutionId: instId,
        status: 'pendiente',
        requestedAt: new Date().toISOString(),
        updatedAt: serverTimestamp(),
      };
      await setDoc(doc(db, colName, id), payload, { merge: true });
      void getAcheSwiftBridge().then((bridge) => {
        if (bridge?.db) {
          setDoc(doc(bridge.db, colName, id), { ...payload, updatedAt: new Date().toISOString() }, { merge: true }).catch(() => {});
        }
      });
      return id;
    },
    []
  );

  const completeRequest = useCallback(
    async (
      id: string,
      completedBy: string,
      resultsText: string,
      resultAttachments: { url: string; name: string }[] = []
    ) => {
      const instId = normalizeInstitutionId(tenantService.getActiveTenant().id);
      const colName = tenantDatabaseBridge.getCollectionNamespace('auxiliary_requests', instId);
      const completedAt = new Date().toISOString();
      const patch = {
        status: 'completado' as const,
        completedBy,
        completedAt,
        resultsText,
        resultAttachments,
      };
      await setDoc(doc(db, colName, id), {
        ...patch,
        updatedAt: serverTimestamp(),
      }, { merge: true });

      const req = scopedRequests.items.find((r) => r.id === id);
      const targetPatientId = req?.patientId || (id.startsWith('aux_') ? id.slice(4) : '');
      const patientsCol = tenantDatabaseBridge.getCollectionNamespace('patients', instId);
      const acheQueueCol = tenantDatabaseBridge.getCollectionNamespace('ache_queue', instId);

      // Sincronizar resultado directamente en /institutions/{institutionId}/patients/{patientId}
      if (targetPatientId) {
        const patientDocRef = doc(db, patientsCol, targetPatientId);
        const patientPatch = {
          estudiosAuxiliares: {
            estado: 'completado',
            resultadoTexto: resultsText,
            completadoPor: completedBy,
            completadoEn: completedAt,
            adjuntos: resultAttachments,
          },
          updatedAt: serverTimestamp(),
        };
        try {
          await setDoc(patientDocRef, patientPatch, { merge: true });
        } catch (e) {
          console.warn('[useAuxiliaryRequests] Error actualizando resultado en paciente:', e);
        }

        // Sincronizar espejo en ache_queue para AcheSwift
        const queueDocRef = doc(db, acheQueueCol, targetPatientId);
        const hcPatch = {
          'data.aux_estado': 'completado',
          'data.aux_resultado_texto': resultsText,
          'data.aux_completado_por': completedBy,
          'data.aux_completado_en': completedAt,
          'data.aux_adjuntos': resultAttachments,
          actualizado_server: serverTimestamp(),
          guardado_local: completedAt,
          rev: Date.now(),
        };
        try {
          await setDoc(queueDocRef, hcPatch, { merge: true });
        } catch {}

        void getAcheSwiftBridge().then((bridge) => {
          if (!bridge?.db) return;
          setDoc(doc(bridge.db, colName, id), patch, { merge: true }).catch(() => {});
          setDoc(doc(bridge.db, patientsCol, targetPatientId), patientPatch, { merge: true }).catch(() => {});
          setDoc(doc(bridge.db, acheQueueCol, targetPatientId), hcPatch, { merge: true }).catch(() => {});
        });
      }
    },
    [scopedRequests.items]
  );

  const cancelRequest = useCallback(
    async (id: string, cancelledBy: string, notes?: string) => {
      const instId = normalizeInstitutionId(tenantService.getActiveTenant().id);
      const colName = tenantDatabaseBridge.getCollectionNamespace('auxiliary_requests', instId);
      const payload: Record<string, unknown> = {
        status: 'cancelado',
        completedBy: cancelledBy,
        completedAt: new Date().toISOString(),
        updatedAt: serverTimestamp(),
      };
      if (notes) payload.notes = notes;

      await updateDoc(doc(db, colName, id), payload);
    },
    []
  );

  const updateRequest = useCallback(
    async (id: string, patch: Partial<AuxiliaryRequest>) => {
      const instId = normalizeInstitutionId(tenantService.getActiveTenant().id);
      const colName = tenantDatabaseBridge.getCollectionNamespace('auxiliary_requests', instId);
      const payload: Record<string, unknown> = {
        ...patch,
        updatedAt: serverTimestamp(),
      };
      await updateDoc(doc(db, colName, id), payload);
    },
    []
  );

  // Aislamiento estricto: solo retornar solicitudes si coinciden con el hospital activo
  const requests = normalizeInstitutionId(scopedRequests.tenantId) === normalizeInstitutionId(activeTenantId) ? scopedRequests.items : [];

  return {
    requests,
    loading,
    createRequest,
    completeRequest,
    cancelRequest,
    updateRequest,
  };
}
