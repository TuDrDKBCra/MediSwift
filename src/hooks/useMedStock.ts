import { useEffect, useState, useRef, useCallback } from 'react';
import { collection, doc, onSnapshot, setDoc, getDocs, writeBatch, updateDoc, increment, addDoc } from 'firebase/firestore';
import type { User } from 'firebase/auth';
import { db } from '../lib/firebase';
import { getAcheSwiftBridge } from '../lib/acheSwiftFirebase';
import type { Med } from '../types';
import pharmacyData from '../data/pharmacy-inventory.json';
import { medDocId } from '../utils/pharmacyId';
import { stripUndefined } from '../utils/firestore';
import { tenantService } from '../services/tenantService';
import { tenantDatabaseBridge } from '../services/tenantDatabaseBridge';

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

async function publishPharmacyStockMirror(tenantId: string, list: Med[]): Promise<void> {
  try {
    const compactItems = list.slice(0, 800).map((m) => ({
      id: m.id,
      codigo: m.codigo,
      nombre: m.nombre,
      presentacion: m.presentacion,
      categoria: m.categoria,
      stock: m.stock,
      unidad: m.unidad,
      stockMinimo: m.stockMinimo ?? 10,
      esControlado: Boolean(m.esControlado),
      fechaCaducidad: m.fechaCaducidad ?? '',
    }));
    const mirrorPayload = {
      clinicId: tenantId,
      items: compactItems,
      updatedAt: new Date().toISOString(),
    };
    const docId = `farmacia_stock_mirror_${tenantId}`;
    await setDoc(doc(db, 'settings', docId), mirrorPayload, { merge: true });
    if (tenantId === 'medicaciudad') {
      await setDoc(doc(db, 'settings', 'farmacia_stock_mirror'), mirrorPayload, { merge: true });
    }
    const bridge = await getAcheSwiftBridge();
    if (bridge?.db) {
      await setDoc(doc(bridge.db, 'settings', docId), mirrorPayload, { merge: true });
      if (tenantId === 'medicaciudad') {
        await setDoc(doc(bridge.db, 'settings', 'farmacia_stock_mirror'), mirrorPayload, { merge: true });
      }
    }
  } catch {
    /* espejo no bloqueante */
  }
}

export function useMedStock(user: User | null) {
  const [scopedMeds, setScopedMeds] = useState<{ uid: string; tenantId: string; items: Med[] }>({
    uid: '',
    tenantId: '',
    items: [],
  });
  const [loading, setLoading] = useState(true);
  const [activeTenantId, setActiveTenantId] = useState<string>(() => tenantService.getActiveTenant().id);
  const seededTenants = useRef<Set<string>>(new Set());
  const mirrorDebounceRef = useRef<number | null>(null);

  useEffect(() => {
    return tenantService.subscribe((t) => setActiveTenantId(t.id));
  }, []);

  useEffect(() => {
    if (!user) {
      setScopedMeds({ uid: '', tenantId: '', items: [] });
      setLoading(false);
      return;
    }

    const tenant = tenantService.getActiveTenant();
    const currentTenantId = tenant.id;
    const currentUid = user.uid;
    const medsCol = tenantDatabaseBridge.getCollectionNamespace('meds', tenant);
    let cancelled = false;

    setLoading(true);
    setScopedMeds({ uid: currentUid, tenantId: currentTenantId, items: [] });

    const seedIfEmpty = async () => {
      if (seededTenants.current.has(currentTenantId)) return;
      const snap = await getDocs(collection(db, medsCol));
      if (snap.empty) {
        seededTenants.current.add(currentTenantId);
        const batch = writeBatch(db);
        for (const item of pharmacyData as Med[]) {
          const ref = doc(db, medsCol, item.id || medDocId(item));
          batch.set(ref, { ...item, updatedAt: new Date().toISOString() });
        }
        await batch.commit();
      } else {
        seededTenants.current.add(currentTenantId);
      }
    };

    seedIfEmpty().catch(console.error);

    const unsub = onSnapshot(collection(db, medsCol), (snapshot) => {
      if (cancelled) return;
      const list: Med[] = [];
      snapshot.forEach((d) => list.push(mapDoc(d.id, d.data() as Record<string, unknown>)));
      list.sort((a, b) => a.nombre.localeCompare(b.nombre));
      setScopedMeds({ uid: currentUid, tenantId: currentTenantId, items: list });
      setLoading(false);

      if (mirrorDebounceRef.current) window.clearTimeout(mirrorDebounceRef.current);
      mirrorDebounceRef.current = window.setTimeout(() => {
        void publishPharmacyStockMirror(currentTenantId, list);
      }, 900);
    });

    return () => {
      cancelled = true;
      if (mirrorDebounceRef.current) window.clearTimeout(mirrorDebounceRef.current);
      unsub();
    };
  }, [user, activeTenantId]);

  const updateMed = useCallback(async (med: Med) => {
    const tenant = tenantService.getActiveTenant();
    const medsCol = tenantDatabaseBridge.getCollectionNamespace('meds', tenant);
    const payload = stripUndefined({ ...med, updatedAt: new Date().toISOString() } as Record<string, unknown>);
    await setDoc(doc(db, medsCol, med.id), payload, { merge: true });
  }, []);

  const decrementMedStock = useCallback(
    async (
      medId: string,
      cantidad: number,
      details?: { patientId?: string; patientNombre?: string; requestedBy?: string; dispatchedBy?: string },
    ) => {
      if (cantidad <= 0) return;
      const tenant = tenantService.getActiveTenant();
      const medsCol = tenantDatabaseBridge.getCollectionNamespace('meds', tenant);
      const movCol = tenantDatabaseBridge.getCollectionNamespace('med_stock_movements', tenant);
      try {
        const medRef = doc(db, medsCol, medId);
        await updateDoc(medRef, {
          stock: increment(-cantidad),
          updatedAt: new Date().toISOString(),
        });
      } catch (err) {
        console.warn('Error updating med stock, likely invalid ID format:', err);
      }

      try {
        await addDoc(collection(db, movCol), {
          medId,
          clinicId: tenant.id,
          tipo: 'despacho_receta',
          cantidad: -cantidad,
          timestamp: new Date().toISOString(),
          patientId: details?.patientId ?? null,
          patientNombre: details?.patientNombre ?? null,
          requestedBy: details?.requestedBy ?? null,
          dispatchedBy: details?.dispatchedBy ?? null,
        });
      } catch (err) {
        console.warn(`No se pudo registrar movimiento en ${movCol}:`, err);
      }
    },
    [],
  );

  const importMeds = useCallback(async (meds: Omit<Med, 'id'>[]) => {
    const tenant = tenantService.getActiveTenant();
    const medsCol = tenantDatabaseBridge.getCollectionNamespace('meds', tenant);
    const batch = writeBatch(db);
    for (const m of meds) {
      const id = medDocId(m);
      batch.set(
        doc(db, medsCol, id),
        stripUndefined({ ...m, id, updatedAt: new Date().toISOString() } as Record<string, unknown>),
        { merge: true },
      );
    }
    await batch.commit();
  }, []);

  const isolatedMedStock =
    user && scopedMeds.uid === user.uid && scopedMeds.tenantId === activeTenantId ? scopedMeds.items : [];

  return { medStock: isolatedMedStock, loading, updateMed, decrementMedStock, importMeds };
}
