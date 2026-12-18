import { useState, useEffect, useCallback } from 'react';
import { collection, doc, onSnapshot, setDoc, updateDoc, type Firestore } from 'firebase/firestore';
import type { PurchaseOrder, PurchaseOrderStatus } from '../types/purchases';
import { tenantService } from '../services/tenantService';
import { tenantDatabaseBridge } from '../services/tenantDatabaseBridge';
import { normalizeInstitutionId } from '../services/tenantStorage';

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
    const instId = normalizeInstitutionId(tenantService.getActiveTenant().id);
    const colName = tenantDatabaseBridge.getCollectionNamespace('purchase_orders', instId);

    setScopedOrders({ tenantId: instId, items: [] });
    setLoading(true);

    let targetDb: Firestore;
    try {
      targetDb = tenantDatabaseBridge.getFirestoreForTenant(instId);
    } catch (err) {
      console.error(`[usePurchaseOrders] Error de aislamiento (${instId}):`, err);
      setLoading(false);
      return;
    }

    const unsub = onSnapshot(
      collection(targetDb, colName),
      (snap) => {
        if (instId !== normalizeInstitutionId(tenantService.getActiveTenant().id)) return;

        const list: PurchaseOrder[] = [];
        snap.forEach((d) => {
          const data = d.data() as PurchaseOrder & { tenantId?: string; clinicId?: string; institutionId?: string };
          if (data.institutionId && normalizeInstitutionId(data.institutionId) !== instId) return;
          if (data.tenantId && normalizeInstitutionId(data.tenantId) !== instId) return;
          if (data.clinicId && normalizeInstitutionId(data.clinicId) !== instId) return;
          list.push({ ...data, id: d.id } as PurchaseOrder);
        });
        list.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

        setScopedOrders({ tenantId: instId, items: list });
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
      const instId = normalizeInstitutionId(tenantService.getActiveTenant().id);
      const targetDb = tenantDatabaseBridge.getFirestoreForTenant(instId);
      const colName = tenantDatabaseBridge.getCollectionNamespace('purchase_orders', instId);
      const isNew = !id;
      const docRef = id ? doc(targetDb, colName, id) : doc(collection(targetDb, colName));

      const payload: any = {
        ...order,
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

  const updateOrderStatus = useCallback(
    async (id: string, status: PurchaseOrderStatus, additionalData?: any) => {
      const instId = normalizeInstitutionId(tenantService.getActiveTenant().id);
      const targetDb = tenantDatabaseBridge.getFirestoreForTenant(instId);
      const colName = tenantDatabaseBridge.getCollectionNamespace('purchase_orders', instId);
      const payload: any = {
        status,
        updatedAt: new Date().toISOString(),
        ...additionalData,
      };
      if (status === 'Enviada') payload.sentAt = new Date().toISOString();
      if (status === 'Completada') payload.receivedAt = new Date().toISOString();

      await updateDoc(doc(targetDb, colName, id), payload);
    },
    []
  );

  const orders = normalizeInstitutionId(scopedOrders.tenantId) === normalizeInstitutionId(activeTenantId) ? scopedOrders.items : [];

  return { orders, loading, saveOrder, updateOrderStatus };
}
