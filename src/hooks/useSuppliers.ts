import { useState, useEffect, useCallback } from 'react';
import { collection, doc, onSnapshot, setDoc, deleteDoc, type Firestore } from 'firebase/firestore';
import type { Supplier } from '../types/purchases';
import { tenantService } from '../services/tenantService';
import { tenantDatabaseBridge } from '../services/tenantDatabaseBridge';
import { normalizeInstitutionId } from '../services/tenantStorage';

export function useSuppliers() {
  const [scopedSuppliers, setScopedSuppliers] = useState<{
    tenantId: string;
    items: Supplier[];
  }>({
    tenantId: '',
    items: [],
  });
  const [loading, setLoading] = useState(true);
  const [activeTenantId, setActiveTenantId] = useState<string>(() =>
    normalizeInstitutionId(tenantService.getActiveTenant().id)
  );

  // Escuchar cambios síncronos de inquilino/hospital para re-aislar al instante (0.00 ms)
  useEffect(() => {
    return tenantService.subscribe((t) => setActiveTenantId(normalizeInstitutionId(t.id)));
  }, []);

  useEffect(() => {
    const instId = normalizeInstitutionId(tenantService.getActiveTenant().id);
    const colName = tenantDatabaseBridge.getCollectionNamespace('suppliers', instId);

    setScopedSuppliers({ tenantId: instId, items: [] });
    setLoading(true);

    let targetDb: Firestore;
    try {
      targetDb = tenantDatabaseBridge.getFirestoreForTenant(instId);
    } catch (err) {
      console.error(`[useSuppliers] Error de aislamiento (${instId}):`, err);
      setLoading(false);
      return;
    }

    const unsub = onSnapshot(
      collection(targetDb, colName),
      (snap) => {
        if (instId !== normalizeInstitutionId(tenantService.getActiveTenant().id)) return;

        const list: Supplier[] = [];
        snap.forEach((d) => {
          const data = d.data() as Supplier & { tenantId?: string; clinicId?: string; institutionId?: string };
          if (data.institutionId && normalizeInstitutionId(data.institutionId) !== instId) return;
          if (data.tenantId && normalizeInstitutionId(data.tenantId) !== instId) return;
          if (data.clinicId && normalizeInstitutionId(data.clinicId) !== instId) return;
          list.push({ ...data, id: d.id } as Supplier);
        });
        list.sort((a, b) => a.nombre.localeCompare(b.nombre));

        setScopedSuppliers({ tenantId: instId, items: list });
        setLoading(false);
      },
      (err) => {
        console.error(`[useSuppliers] Error fetching suppliers (${colName}):`, err);
        setLoading(false);
      }
    );
    return unsub;
  }, [activeTenantId]);

  const saveSupplier = useCallback(
    async (supplier: Omit<Supplier, 'id' | 'createdAt' | 'updatedAt'>, id?: string) => {
      const instId = normalizeInstitutionId(tenantService.getActiveTenant().id);
      const targetDb = tenantDatabaseBridge.getFirestoreForTenant(instId);
      const colName = tenantDatabaseBridge.getCollectionNamespace('suppliers', instId);
      const isNew = !id;
      const docRef = id ? doc(targetDb, colName, id) : doc(collection(targetDb, colName));

      const payload: any = {
        ...supplier,
        tenantId: instId,
        clinicId: instId,
        institutionId: instId,
        updatedAt: new Date().toISOString(),
      };
      if (isNew) {
        payload.createdAt = new Date().toISOString();
      }

      await setDoc(docRef, payload, { merge: true });
      return docRef.id;
    },
    []
  );

  const deleteSupplier = useCallback(
    async (id: string) => {
      const instId = normalizeInstitutionId(tenantService.getActiveTenant().id);
      const targetDb = tenantDatabaseBridge.getFirestoreForTenant(instId);
      const colName = tenantDatabaseBridge.getCollectionNamespace('suppliers', instId);
      await deleteDoc(doc(targetDb, colName, id));
    },
    []
  );

  const suppliers =
    normalizeInstitutionId(scopedSuppliers.tenantId) === normalizeInstitutionId(activeTenantId)
      ? scopedSuppliers.items
      : [];

  return { suppliers, loading, saveSupplier, deleteSupplier };
}
