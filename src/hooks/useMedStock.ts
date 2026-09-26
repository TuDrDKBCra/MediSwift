import { useEffect, useState, useRef, useCallback } from 'react';
import { collection, doc, onSnapshot, setDoc, getDocs, writeBatch, updateDoc, increment, addDoc } from 'firebase/firestore';
import type { User } from 'firebase/auth';
import { db } from '../lib/firebase';
import type { Med } from '../types';
import pharmacyData from '../data/pharmacy-inventory.json';
import { medDocId } from '../utils/pharmacyId';
import { stripUndefined } from '../utils/firestore';

function mapDoc(id: string, data: Record<string, unknown>): Med {
  return {
    id,
    codigo: String(data.codigo ?? id),
    nombre: String(data.nombre ?? id),
    presentacion: String(data.presentacion ?? 'Sin presentación'),
    categoria: String(data.categoria ?? 'General'),
    stock: typeof data.stock === 'number' ? data.stock : Number(data.stock) || 0,
    unidad: String(data.unidad ?? 'uds'),
    lote: data.lote ? String(data.lote) : undefined,
    fechaCaducidad: data.fechaCaducidad ? String(data.fechaCaducidad) : undefined,
    diasRestantes: typeof data.diasRestantes === 'number' ? data.diasRestantes : undefined,
    estadoSemaforo: data.estadoSemaforo ? String(data.estadoSemaforo) : undefined,
    stockMinimo: typeof data.stockMinimo === 'number' ? data.stockMinimo : 10,
    alertaStock: data.alertaStock ? String(data.alertaStock) : undefined,
    ubicacion: data.ubicacion ? String(data.ubicacion) : undefined,
    esControlado: Boolean(data.esControlado),
    observaciones: data.observaciones ? String(data.observaciones) : undefined,
    imagenUrl: data.imagenUrl ? String(data.imagenUrl) : undefined,
    updatedAt: data.updatedAt ? String(data.updatedAt) : undefined,
  };
}

export function useMedStock(user: User | null) {
  const [medStock, setMedStock] = useState<Med[]>([]);
  const [loading, setLoading] = useState(true);
  const seeded = useRef(false);

  useEffect(() => {
    if (!user) {
      setMedStock([]);
      setLoading(false);
      return;
    }

    const seedIfEmpty = async () => {
      if (seeded.current) return;
      const snap = await getDocs(collection(db, 'meds'));
      if (snap.empty) {
        seeded.current = true;
        const batch = writeBatch(db);
        for (const item of pharmacyData as Med[]) {
          const ref = doc(db, 'meds', item.id || medDocId(item));
          batch.set(ref, { ...item, updatedAt: new Date().toISOString() });
        }
        await batch.commit();
      }
    };

    seedIfEmpty().catch(console.error);

    const unsub = onSnapshot(collection(db, 'meds'), (snapshot) => {
      const list: Med[] = [];
      snapshot.forEach((d) => list.push(mapDoc(d.id, d.data() as Record<string, unknown>)));
      list.sort((a, b) => a.nombre.localeCompare(b.nombre));
      setMedStock(list);
      setLoading(false);
    });

    return unsub;
  }, [user]);

  const updateMed = useCallback(async (med: Med) => {
    const payload = stripUndefined({ ...med, updatedAt: new Date().toISOString() } as Record<string, unknown>);
    await setDoc(doc(db, 'meds', med.id), payload, { merge: true });
  }, []);

  const decrementMedStock = useCallback(
    async (
      medId: string,
      cantidad: number,
      details?: { patientId?: string; patientNombre?: string; requestedBy?: string; dispatchedBy?: string },
    ) => {
      if (cantidad <= 0) return;
      try {
        const medRef = doc(db, 'meds', medId);
        await updateDoc(medRef, {
          stock: increment(-cantidad),
          updatedAt: new Date().toISOString(),
        });
      } catch (err) {
        console.warn('Error updating med stock, likely invalid ID format:', err);
      }

      try {
        await addDoc(collection(db, 'med_stock_movements'), {
          medId,
          tipo: 'despacho_receta',
          cantidad: -cantidad,
          timestamp: new Date().toISOString(),
          patientId: details?.patientId ?? null,
          patientNombre: details?.patientNombre ?? null,
          requestedBy: details?.requestedBy ?? null,
          dispatchedBy: details?.dispatchedBy ?? null,
        });
      } catch (err) {
        console.warn('No se pudo registrar movimiento en med_stock_movements:', err);
      }
    },
    [],
  );

  const importMeds = useCallback(async (meds: Omit<Med, 'id'>[]) => {
    const batch = writeBatch(db);
    for (const m of meds) {
      const id = medDocId(m);
      batch.set(
        doc(db, 'meds', id),
        stripUndefined({ ...m, id, updatedAt: new Date().toISOString() } as Record<string, unknown>),
        { merge: true },
      );
    }
    await batch.commit();
  }, []);

  return { medStock, loading, updateMed, decrementMedStock, importMeds };
}