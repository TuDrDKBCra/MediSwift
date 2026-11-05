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

    // Limpieza inmediata en render para evitar cualquier fuga de solicitudes entre hospitales
    setScopedRequests({ tenantId: currentTenantId, items: [] });
    setLoading(true);

    let q = query(collection(db, colName));

    if (patientId && type) {
      q = query(
        collection(db, colName),
        where('patientId', '==', patientId),
        where('type', '==', type),
        orderBy('requestedAt', 'desc')
      );
    } else if (patientId) {
      q = query(
        collection(db, colName),
        where('patientId', '==', patientId),
        orderBy('requestedAt', 'desc')
      );
    } else if (type) {
      q = query(
        collection(db, colName),
        where('type', '==', type),
        orderBy('requestedAt', 'desc')
      );
    } else {
      q = query(collection(db, colName), orderBy('requestedAt', 'desc'));
    }

    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        // Garantizar que no hubo cambio de hospital en vuelo
        if (currentTenantId !== tenantService.getActiveTenant().id) return;

        const reqs: AuxiliaryRequest[] = [];
        snapshot.docs.forEach((docSnap) => {
          const data = docSnap.data() as AuxiliaryRequest;
          // Doble filtro de seguridad por hospital
          if (data.tenantId && data.tenantId !== currentTenantId) return;
          if (data.clinicId && data.clinicId !== currentTenantId) return;
          reqs.push({
            ...data,
            id: docSnap.id,
          });
        });

        setScopedRequests({ tenantId: currentTenantId, items: reqs });
        setLoading(false);
      },
      (err) => {
        console.error(`[useAuxiliaryRequests] Error fetching auxiliary requests (${colName}):`, err);
        setLoading(false);
      }
    );

    return () => unsubscribe();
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
        tenantId: tenant.id,
        clinicId: tenant.id,
        status: 'pendiente',
        requestedAt: new Date().toISOString(),
        updatedAt: serverTimestamp(),
      };
      await setDoc(doc(db, colName, id), payload);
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
      await updateDoc(doc(db, colName, id), {
        status: 'completado',
        completedBy,
        completedAt: new Date().toISOString(),
        resultsText,
        resultAttachments,
        updatedAt: serverTimestamp(),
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
