import { useState, useEffect, useCallback } from 'react';
import { collection, doc, onSnapshot, setDoc, deleteDoc } from 'firebase/firestore';
import { db } from '../lib/firebase';
import type { Supplier } from '../types/purchases';
import { tenantService } from '../services/tenantService';
import { tenantDatabaseBridge } from '../services/tenantDatabaseBridge';

export function useSuppliers() {
  const [scopedSuppliers, setScopedSuppliers] = useState<{
    tenantId: string;
    items: Supplier[];
  }>({
    tenantId: '',
    items: [],
  });
  const [loading, setLoading] = useState(true);
  const [activeTenantId, setActiveTenantId] = useState<string>(() => tenantService.getActiveTenant().id);

  // Escuchar cambios síncronos de inquilino/hospital
  useEffect(() => {
    return tenantService.subscribe((t) => setActiveTenantId(t.id));
  }, []);

  useEffect(() => {
    const tenant = tenantService.getActiveTenant();
    const currentTenantId = tenant.id;
    const colName = tenantDatabaseBridge.getCollectionNamespace('suppliers', tenant);

    setScopedSuppliers({ tenantId: currentTenantId, items: [] });
    setLoading(true);

    const unsub = onSnapshot(
      collection(db, colName),
      (snap) => {
        if (currentTenantId !== tenantService.getActiveTenant().id) return;

        const list: Supplier[] = [];
        snap.forEach((d) => {
          const data = d.data() as Supplier & { tenantId?: string; clinicId?: string };
          if (data.tenantId && data.tenantId !== currentTenantId) return;
          if (data.clinicId && data.clinicId !== currentTenantId) return;
          list.push({ ...data, id: d.id } as Supplier);
        });
        list.sort((a, b) => a.nombre.localeCompare(b.nombre));

        setScopedSuppliers({ tenantId: currentTenantId, items: list });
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
      const tenant = tenantService.getActiveTenant();
      const colName = tenantDatabaseBridge.getCollectionNamespace('suppliers', tenant);
      const isNew = !id;
      const docRef = id ? doc(db, colName, id) : doc(collection(db, colName));

      const payload: any = {
        ...supplier,
        tenantId: tenant.id,
        clinicId: tenant.id,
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
      const tenant = tenantService.getActiveTenant();
      const colName = tenantDatabaseBridge.getCollectionNamespace('suppliers', tenant);
      await deleteDoc(doc(db, colName, id));
    },
    []
  );

  const suppliers = scopedSuppliers.tenantId === activeTenantId ? scopedSuppliers.items : [];

  return { suppliers, loading, saveSupplier, deleteSupplier };
}
