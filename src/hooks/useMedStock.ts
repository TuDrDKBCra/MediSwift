import { useEffect, useState, useRef, useCallback } from 'react';
import { collection, doc, onSnapshot, setDoc, writeBatch, updateDoc, increment, addDoc, type Firestore } from 'firebase/firestore';
import type { User } from 'firebase/auth';
import type { Med } from '../types';
import { medDocId } from '../utils/pharmacyId';
import { stripUndefined } from '../utils/firestore';
import { tenantService } from '../services/tenantService';
import { tenantDatabaseBridge } from '../services/tenantDatabaseBridge';
import { createTenantStorage, normalizeInstitutionId } from '../services/tenantStorage';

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
    const instId = normalizeInstitutionId(tenantId);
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
      clinicId: instId,
      institutionId: instId,
      items: compactItems,
      updatedAt: new Date().toISOString(),
    };
    const storage = createTenantStorage(instId);
    storage.setJSON('pharmacy_stock_mirror', mirrorPayload);
  } catch {
    /* espejo no bloqueante */
  }
}

export function useMedStock(user: User | null, enabled = true) {
  const [scopedMeds, setScopedMeds] = useState<{ uid: string; tenantId: string; items: Med[] }>({
    uid: '',
    tenantId: '',
    items: [],
  });
  const [loading, setLoading] = useState(true);
  const [activeTenantId, setActiveTenantId] = useState<string>(() => tenantService.getActiveTenant().id);
  const mirrorDebounceRef = useRef<number | null>(null);

  useEffect(() => {
    return tenantService.subscribe((t) => setActiveTenantId(t.id));
  }, []);

  useEffect(() => {
    if (!user || !enabled) {
      setScopedMeds({ uid: '', tenantId: '', items: [] });
      setLoading(false);
      return;
    }

    const tenant = tenantService.getActiveTenant();
    const currentTenantId = tenant.id;
    const currentUid = user.uid;
    const instId = normalizeInstitutionId(currentTenantId);
    const medsCol = tenantDatabaseBridge.getCollectionNamespace('meds', instId);
    let cancelled = false;

    setLoading(true);
    setScopedMeds({ uid: currentUid, tenantId: instId, items: [] });

    let targetDb: Firestore;
    try {
      targetDb = tenantDatabaseBridge.getFirestoreForTenant(instId);
    } catch (err) {
      console.error(`[useMedStock] Error de aislamiento para ${instId}:`, err);
      setLoading(false);
      return;
    }

    const medMap = new Map<string, Med>();

    const unsub = onSnapshot(collection(targetDb, medsCol), (snapshot) => {
      if (cancelled) return;
      const changes = snapshot.docChanges();
      if (changes.length === 0 && medMap.size > 0) {
        setLoading(false);
        return;
      }

      changes.forEach((ch) => {
        if (ch.type === 'removed') {
          medMap.delete(ch.doc.id);
        } else {
          medMap.set(ch.doc.id, mapDoc(ch.doc.id, ch.doc.data() as Record<string, unknown>));
        }
      });

      const list = Array.from(medMap.values()).sort((a, b) => a.nombre.localeCompare(b.nombre));
      setScopedMeds({ uid: currentUid, tenantId: instId, items: list });
      setLoading(false);

      if (mirrorDebounceRef.current) window.clearTimeout(mirrorDebounceRef.current);
      mirrorDebounceRef.current = window.setTimeout(() => {
        void publishPharmacyStockMirror(instId, list);
      }, 900);
    }, (err) => {
      if (cancelled) return;
      console.warn(`[useMedStock] Error leyendo ${medsCol}:`, err);
      setLoading(false);
    });

    return () => {
      cancelled = true;
      if (mirrorDebounceRef.current) window.clearTimeout(mirrorDebounceRef.current);
      unsub();
    };
  }, [user, activeTenantId, enabled]);

  const updateMed = useCallback(async (med: Med) => {
    const instId = normalizeInstitutionId(tenantService.getActiveTenant().id);
    const targetDb = tenantDatabaseBridge.getFirestoreForTenant(instId);
    const medsCol = tenantDatabaseBridge.getCollectionNamespace('meds', instId);
    const payload = stripUndefined({ ...med, updatedAt: new Date().toISOString() } as Record<string, unknown>);
    await setDoc(doc(targetDb, medsCol, med.id), payload, { merge: true });
  }, []);

  const decrementMedStock = useCallback(
    async (
      medId: string,
      cantidad: number,
      details?: { patientId?: string; patientNombre?: string; requestedBy?: string; dispatchedBy?: string },
    ) => {
      if (cantidad <= 0) return;
      const instId = normalizeInstitutionId(tenantService.getActiveTenant().id);
      const targetDb = tenantDatabaseBridge.getFirestoreForTenant(instId);
      const medsCol = tenantDatabaseBridge.getCollectionNamespace('meds', instId);
      const movCol = tenantDatabaseBridge.getCollectionNamespace('med_stock_movements', instId);
      try {
        const medRef = doc(targetDb, medsCol, medId);
        await updateDoc(medRef, {
          stock: increment(-cantidad),
          updatedAt: new Date().toISOString(),
        });
      } catch (err) {
        console.warn('Error updating med stock, likely invalid ID format:', err);
      }

      try {
        await addDoc(collection(targetDb, movCol), {
          medId,
          clinicId: instId,
          institutionId: instId,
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
    const instId = normalizeInstitutionId(tenantService.getActiveTenant().id);
    const targetDb = tenantDatabaseBridge.getFirestoreForTenant(instId);
    const medsCol = tenantDatabaseBridge.getCollectionNamespace('meds', instId);
    const batch = writeBatch(targetDb);
    for (const m of meds) {
      const id = medDocId(m);
      batch.set(
        doc(targetDb, medsCol, id),
        stripUndefined({ ...m, id, updatedAt: new Date().toISOString() } as Record<string, unknown>),
        { merge: true },
      );
    }
    await batch.commit();
  }, []);

  const isolatedMedStock =
    user && scopedMeds.uid === user.uid && scopedMeds.tenantId === normalizeInstitutionId(activeTenantId) ? scopedMeds.items : [];

  return { medStock: isolatedMedStock, loading, updateMed, decrementMedStock, importMeds };
}
