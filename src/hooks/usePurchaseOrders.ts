import { useState, useEffect, useCallback } from 'react';
import { collection, doc, onSnapshot, setDoc, updateDoc } from 'firebase/firestore';
import { db } from '../lib/firebase';
import type { PurchaseOrder, PurchaseOrderStatus } from '../types/purchases';
import { tenantService } from '../services/tenantService';
import { tenantDatabaseBridge } from '../services/tenantDatabaseBridge';

export function usePurchaseOrders() {
  const [scopedOrders, setScopedOrders] = useState<{
    tenantId: string;
    items: PurchaseOrder[];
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
    const colName = tenantDatabaseBridge.getCollectionNamespace('purchase_orders', tenant);

    setScopedOrders({ tenantId: currentTenantId, items: [] });
    setLoading(true);

    const unsub = onSnapshot(
      collection(db, colName),
      (snap) => {
        if (currentTenantId !== tenantService.getActiveTenant().id) return;

        const list: PurchaseOrder[] = [];
        snap.forEach((d) => {
          const data = d.data() as PurchaseOrder & { tenantId?: string; clinicId?: string };
          if (data.tenantId && data.tenantId !== currentTenantId) return;
          if (data.clinicId && data.clinicId !== currentTenantId) return;
          list.push({ ...data, id: d.id } as PurchaseOrder);
        });
        list.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

        setScopedOrders({ tenantId: currentTenantId, items: list });
        setLoading(false);
      },
      (err) => {
        console.error(`[usePurchaseOrders] Error fetching orders (${colName}):`, err);
        setLoading(false);
      }
    );
    return unsub;
  }, [activeTenantId]);

  const saveOrder = useCallback(
    async (order: Omit<PurchaseOrder, 'id' | 'createdAt' | 'updatedAt'>, id?: string) => {
      const tenant = tenantService.getActiveTenant();
      const colName = tenantDatabaseBridge.getCollectionNamespace('purchase_orders', tenant);
      const isNew = !id;
      const docRef = id ? doc(db, colName, id) : doc(collection(db, colName));

      const payload: any = {
        ...order,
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

  const updateOrderStatus = useCallback(
    async (id: string, status: PurchaseOrderStatus, additionalData?: any) => {
      const tenant = tenantService.getActiveTenant();
      const colName = tenantDatabaseBridge.getCollectionNamespace('purchase_orders', tenant);
      const payload: any = {
        status,
        updatedAt: new Date().toISOString(),
        ...additionalData,
      };
      if (status === 'Enviada') payload.sentAt = new Date().toISOString();
      if (status === 'Completada') payload.receivedAt = new Date().toISOString();

      await updateDoc(doc(db, colName, id), payload);
    },
    []
  );

  const orders = scopedOrders.tenantId === activeTenantId ? scopedOrders.items : [];

  return { orders, loading, saveOrder, updateOrderStatus };
}
