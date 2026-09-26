import { useState, useEffect, useCallback } from 'react';
import { collection, doc, onSnapshot, setDoc, updateDoc } from 'firebase/firestore';
import { db } from '../lib/firebase';
import type { PurchaseOrder, PurchaseOrderStatus } from '../types/purchases';

export function usePurchaseOrders() {
  const [orders, setOrders] = useState<PurchaseOrder[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const unsub = onSnapshot(collection(db, 'purchase_orders'), (snap) => {
      const list: PurchaseOrder[] = [];
      snap.forEach(d => list.push({ id: d.id, ...d.data() } as PurchaseOrder));
      list.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
      setOrders(list);
      setLoading(false);
    });
    return unsub;
  }, []);

  const saveOrder = useCallback(async (order: Omit<PurchaseOrder, 'id' | 'createdAt' | 'updatedAt'>, id?: string) => {
    const isNew = !id;
    const docRef = id ? doc(db, 'purchase_orders', id) : doc(collection(db, 'purchase_orders'));
    
    const payload: any = {
      ...order,
      updatedAt: new Date().toISOString()
    };
    if (isNew) {
      payload.createdAt = new Date().toISOString();
    }
    
    await setDoc(docRef, payload, { merge: true });
    return docRef.id;
  }, []);

  const updateOrderStatus = useCallback(async (id: string, status: PurchaseOrderStatus, additionalData?: any) => {
    const payload: any = {
      status,
      updatedAt: new Date().toISOString(),
      ...additionalData,
    };
    if (status === 'Enviada') payload.sentAt = new Date().toISOString();
    if (status === 'Completada') payload.receivedAt = new Date().toISOString();
    
    await updateDoc(doc(db, 'purchase_orders', id), payload);
  }, []);

  return { orders, loading, saveOrder, updateOrderStatus };
}
