import { collection, doc, getDocs, query, where, writeBatch } from 'firebase/firestore';
import { db } from '../lib/firebase';
import type { HospitalBed } from '../types/beds';
import { BEDS_LOCAL_STORAGE_KEY, BED_SYNC_CHANNEL_NAME } from '../hooks/useBeds';
import { stripUndefined } from '../utils/firestore';
import { tenantService } from './tenantService';
import { tenantDatabaseBridge } from './tenantDatabaseBridge';

/**
 * Libera de forma inmediata e integral la cama que ocupaba un paciente dado de alta.
 * Actualiza el caché local, la colección 'beds' en Firestore y emite por BroadcastChannel
 * para que el Censo de Camas, Triage y Recepción reflejen la cama disponible al instante.
 */
export async function releaseBedForDischargedPatient(
  patientId: string,
  bedId?: string | null,
  staffName?: string,
): Promise<{ releasedBedIds: string[] }> {
  if (!patientId && !bedId) return { releasedBedIds: [] };

  const tenant = tenantService.getActiveTenant();
  const bedsKey = tenant.id === 'medicaciudad' ? BEDS_LOCAL_STORAGE_KEY : `${BEDS_LOCAL_STORAGE_KEY}:${tenant.id}`;
  const bedsCol = tenantDatabaseBridge.getCollectionNamespace('beds', tenant);
  const now = new Date().toISOString();
  const affectedBedIds = new Set<string>();
  if (bedId && typeof bedId === 'string' && bedId.trim()) {
    affectedBedIds.add(bedId.trim());
  }

  // 1. Identificar camas asignadas en caché local y actualizarlas
  let cachedBeds: HospitalBed[] = [];
  try {
    const tenant = tenantService.getActiveTenant();
  const bedsKey = tenant.id === 'medicaciudad' ? BEDS_LOCAL_STORAGE_KEY : `${BEDS_LOCAL_STORAGE_KEY}:${tenant.id}`;
  const raw = localStorage.getItem(bedsKey);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        cachedBeds = parsed;
      }
    }
  } catch (e) {
    console.warn('[bedService] Error al leer camas de localStorage:', e);
  }

  if (cachedBeds.length > 0) {
    cachedBeds.forEach((b) => {
      if ((patientId && b.patientId === patientId) || (bedId && b.id === bedId)) {
        affectedBedIds.add(b.id);
      }
    });

    if (affectedBedIds.size > 0) {
      const updatedCached = cachedBeds.map((b) => {
        if (affectedBedIds.has(b.id)) {
          return {
            ...b,
            status: 'disponible' as const,
            patientId: null,
            patientNombre: null,
            patientPrioridad: null,
            patientEstado: null,
            assignedAt: null,
            notes: 'Liberada por alta médica',
            updatedAt: now,
            updatedBy: staffName || 'Alta Médica',
          };
        }
        return b;
      });

      try {
        localStorage.setItem(bedsKey, JSON.stringify(updatedCached));
        if (typeof window !== 'undefined' && 'BroadcastChannel' in window) {
          const channel = new BroadcastChannel(BED_SYNC_CHANNEL_NAME);
          channel.postMessage({
            type: 'BEDS_UPDATED',
            beds: updatedCached,
            timestamp: Date.now(),
          });
          channel.close();
        }
      } catch (e) {
        console.warn('[bedService] Error al emitir sincronización de camas en canal local:', e);
      }
    }
  }

  // 2. Persistir en Firestore collection 'beds'
  try {
    const batch = writeBatch(db);
    let operationCount = 0;

    // Actualizar las camas identificadas directamente
    for (const bId of affectedBedIds) {
      const bedRef = doc(db, bedsCol, bId);
      batch.set(
        bedRef,
        stripUndefined({
          status: 'disponible',
          patientId: null,
          patientNombre: null,
          patientPrioridad: null,
          patientEstado: null,
          assignedAt: null,
          notes: 'Liberada por alta médica',
          updatedAt: now,
          updatedBy: staffName || 'Alta Médica',
        }),
        { merge: true },
      );
      operationCount++;
    }

    // Consultar en Firestore si existe alguna otra cama con este patientId
    if (patientId) {
      const bedsCol = tenantDatabaseBridge.getCollectionNamespace('beds', tenant);
      const q = query(collection(db, bedsCol), where('patientId', '==', patientId));
      const snap = await getDocs(q);
      snap.forEach((docSnap) => {
        if (!affectedBedIds.has(docSnap.id)) {
          affectedBedIds.add(docSnap.id);
          batch.set(
            docSnap.ref,
            stripUndefined({
              status: 'disponible',
              patientId: null,
              patientNombre: null,
              patientPrioridad: null,
              patientEstado: null,
              assignedAt: null,
              notes: 'Liberada por alta médica',
              updatedAt: now,
              updatedBy: staffName || 'Alta Médica',
            }),
            { merge: true },
          );
          operationCount++;
        }
      });
    }

    if (operationCount > 0) {
      await batch.commit();
    }
  } catch (err) {
    console.warn('[bedService] Error actualizando camas en Firestore tras alta:', err);
  }

  return { releasedBedIds: Array.from(affectedBedIds) };
}
