import { useState, useEffect, useCallback } from 'react';
import { collection, doc, onSnapshot, setDoc, deleteDoc } from 'firebase/firestore';
import { db } from '../lib/firebase';
import type { Supplier } from '../types/purchases';

export function useSuppliers() {
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const unsub = onSnapshot(collection(db, 'suppliers'), (snap) => {
      const list: Supplier[] = [];
      snap.forEach(d => list.push({ id: d.id, ...d.data() } as Supplier));
      list.sort((a, b) => a.nombre.localeCompare(b.nombre));
      setSuppliers(list);
      setLoading(false);
    });
    return unsub;
  }, []);

  const saveSupplier = useCallback(async (supplier: Omit<Supplier, 'id' | 'createdAt' | 'updatedAt'>, id?: string) => {
    const isNew = !id;
    const docRef = id ? doc(db, 'suppliers', id) : doc(collection(db, 'suppliers'));
    
    const payload: any = {
      ...supplier,
      updatedAt: new Date().toISOString()
    };
    if (isNew) {
      payload.createdAt = new Date().toISOString();
    }
    
    await setDoc(docRef, payload, { merge: true });
    return docRef.id;
  }, []);

  const deleteSupplier = useCallback(async (id: string) => {
    await deleteDoc(doc(db, 'suppliers', id));
  }, []);

  return { suppliers, loading, saveSupplier, deleteSupplier };
}
