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
    const tenant = tenantService.getActiveTenant();
    const currentTenantId = tenant.id;
    const colName = tenantDatabaseBridge.getCollectionNamespace('auxiliary_requests', tenant);
    let cancelled = false;
    let bridgeUnsub: (() => void) | null = null;
    const mergedMap = new Map<string, AuxiliaryRequest>();

    // Limpieza inmediata en render para evitar cualquier fuga de solicitudes entre hospitales
    setScopedRequests({ tenantId: currentTenantId, items: [] });
    setLoading(true);

    const publishMerged = () => {
      if (cancelled || currentTenantId !== tenantService.getActiveTenant().id) return;
      const items = Array.from(mergedMap.values()).filter((r) => {
        if (patientId && r.patientId !== patientId) return false;
        if (type && r.type !== type) return false;
        return true;
      });
      items.sort((a, b) => String(b.requestedAt || '').localeCompare(String(a.requestedAt || '')));
      setScopedRequests({ tenantId: currentTenantId, items });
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
        if (cancelled || currentTenantId !== tenantService.getActiveTenant().id) return;
        snapshot.docs.forEach((docSnap) => {
          const data = docSnap.data() as AuxiliaryRequest;
          if (data.tenantId && data.tenantId !== currentTenantId) return;
          if (data.clinicId && data.clinicId !== currentTenantId) return;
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
            if (cancelled || currentTenantId !== tenantService.getActiveTenant().id) return;
            snap.docs.forEach((docSnap) => {
              const data = docSnap.data() as AuxiliaryRequest;
              if (data.tenantId && data.tenantId !== currentTenantId) return;
              if (data.clinicId && data.clinicId !== currentTenantId) return;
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
      const tenant = tenantService.getActiveTenant();
      const colName = tenantDatabaseBridge.getCollectionNamespace('auxiliary_requests', tenant);
      const id = crypto.randomUUID();
      const payload = {
        ...req,
        id,
        tenantId: tenant.id,
        clinicId: tenant.id,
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
      const tenant = tenantService.getActiveTenant();
      const colName = tenantDatabaseBridge.getCollectionNamespace('auxiliary_requests', tenant);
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

      const entryId = id.startsWith('aux_') ? id.slice(4) : id;
      const hcCol = tenantDatabaseBridge.getCollectionNamespace('hc_pacientes_global', tenant);
      const hcPatch = {
        'data.aux_estado': 'completado',
        'data.aux_resultado_texto': resultsText,
        'data.aux_completado_por': completedBy,
        'data.aux_completado_en': completedAt,
        'data.aux_adjuntos': resultAttachments,
        rev: Date.now(),
        guardado_local: completedAt,
      };

      // Sincronizar resultado tanto en mediswift-hospital como en ache-swift
      try {
        await updateDoc(doc(db, hcCol, entryId), {
          ...hcPatch,
          actualizado_server: serverTimestamp(),
        }).catch(() => {});
      } catch {}

      void getAcheSwiftBridge().then((bridge) => {
        if (!bridge?.db) return;
        setDoc(doc(bridge.db, colName, id), patch, { merge: true }).catch(() => {});
        updateDoc(doc(bridge.db, hcCol, entryId), hcPatch).catch(() => {});
      });
    },
    []
  );

  const cancelRequest = useCallback(
    async (id: string, cancelledBy: string, notes?: string) => {
      const tenant = tenantService.getActiveTenant();
      const colName = tenantDatabaseBridge.getCollectionNamespace('auxiliary_requests', tenant);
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
      const tenant = tenantService.getActiveTenant();
      const colName = tenantDatabaseBridge.getCollectionNamespace('auxiliary_requests', tenant);
      const payload: Record<string, unknown> = {
        ...patch,
        updatedAt: serverTimestamp(),
      };
      await updateDoc(doc(db, colName, id), payload);
    },
    []
  );

  // Aislamiento estricto: solo retornar solicitudes si coinciden con el hospital activo
  const requests = scopedRequests.tenantId === activeTenantId ? scopedRequests.items : [];

  return {
    requests,
    loading,
    createRequest,
    completeRequest,
    cancelRequest,
    updateRequest,
  };
}
