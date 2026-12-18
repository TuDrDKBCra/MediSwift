import { useState, useEffect, useCallback, useMemo } from 'react';
import { doc, onSnapshot, setDoc } from 'firebase/firestore';
import { getAcheSwiftBridge } from '../lib/acheSwiftFirebase';
import { useTenant } from './useTenant';
import { tenantService } from '../services/tenantService';
import { tenantDatabaseBridge } from '../services/tenantDatabaseBridge';
import { createTenantStorage, normalizeInstitutionId } from '../services/tenantStorage';

export interface HospitalDoctor {
  id: string;
  nombre: string;
  cedula?: string;
  universidad?: string;
  caracter?: string;
  activo?: boolean;
  createdAt?: string;
}

export const DEFAULT_MEDICACIUDAD_DOCTORS: HospitalDoctor[] = [];

export function getHospitalDoctorsStorageKey(tenantId: string): string {
  return `hc_medicos_catalog_v1:${normalizeInstitutionId(tenantId)}`;
}

export function getHospitalDoctorsFirestoreDocId(tenantId: string): string {
  return tenantDatabaseBridge.getInstitutionConfigDocPath('catalogs', tenantId);
}

export function loadStoredHospitalDoctors(tenantId: string): HospitalDoctor[] {
  const instId = normalizeInstitutionId(tenantId);
  try {
    const storage = createTenantStorage(instId);
    const list = storage.getJSON<HospitalDoctor[]>('doctors_catalog');
    if (Array.isArray(list) && list.length > 0) return list;
  } catch {}

  try {
    const raw = localStorage.getItem(getHospitalDoctorsStorageKey(instId));
    if (raw) {
      const list = JSON.parse(raw);
      if (Array.isArray(list) && list.length > 0) return list;
    }
  } catch {}

  return [];
}

const DOCTORS_SYNC_CHANNEL = 'mediswift_doctors_sync';

export function useHospitalDoctors(targetTenantId?: string) {
  const { activeTenant } = useTenant();
  const tenantId = normalizeInstitutionId(targetTenantId || activeTenant.id);
  const hospitalName = useMemo(() => {
    if (normalizeInstitutionId(activeTenant.id) === tenantId && activeTenant.name) return activeTenant.name;
    const found = tenantService.getRegistry().find((t) => normalizeInstitutionId(t.id) === tenantId);
    return found?.name || activeTenant.name || 'MediSwift';
  }, [activeTenant, tenantId]);

  const [doctors, setDoctors] = useState<HospitalDoctor[]>(() =>
    loadStoredHospitalDoctors(tenantId),
  );
  const [loading, setLoading] = useState(true);

  const tenantStorage = useMemo(() => createTenantStorage(tenantId), [tenantId]);

  // Broadcast channel particionado para sincronizar en tiempo real entre ventanas
  const broadcastChannel = useMemo(() => {
    return tenantStorage.createChannel(DOCTORS_SYNC_CHANNEL);
  }, [tenantStorage]);

  // Carga inicial y escucha Firestore en tiempo real para el tenant específico
  useEffect(() => {
    setDoctors(loadStoredHospitalDoctors(tenantId));
    setLoading(true);

    const docPath = tenantDatabaseBridge.getInstitutionConfigDocPath('catalogs', tenantId);
    let isSubscribed = true;

    try {
      const targetDb = tenantDatabaseBridge.getFirestoreForTenant(tenantId);
      const unsub = onSnapshot(
        doc(targetDb, docPath),
        (snap) => {
          if (!isSubscribed) return;
          if (snap.exists()) {
            const data = snap.data();
            const list = Array.isArray(data?.doctors)
              ? data.doctors
              : Array.isArray(data?.list)
              ? data.list
              : null;
            if (Array.isArray(list)) {
              setDoctors(list);
              try {
                tenantStorage.setJSON('doctors_catalog', list);
                localStorage.setItem(getHospitalDoctorsStorageKey(tenantId), JSON.stringify(list));
              } catch {}
            }
          }
          setLoading(false);
        },
        () => {
          if (isSubscribed) setLoading(false);
        },
      );

      return () => {
        isSubscribed = false;
        unsub();
      };
    } catch {
      setLoading(false);
    }
  }, [tenantId, tenantStorage]);

  // Escuchar eventos de sincronización entre pestañas
  useEffect(() => {
    const unsub = broadcastChannel.subscribe((data) => {
      const msg = data as { type?: string; institutionId?: string; tenantId?: string } | null;
      if (
        msg?.type === 'DOCTORS_UPDATED' &&
        (!msg.institutionId || normalizeInstitutionId(msg.institutionId) === tenantId)
      ) {
        setDoctors(loadStoredHospitalDoctors(tenantId));
      }
    });
    return unsub;
  }, [broadcastChannel, tenantId]);

  const addDoctor = useCallback(
    async (doctor: Omit<HospitalDoctor, 'id' | 'createdAt'>): Promise<HospitalDoctor> => {
      const trimmedNombre = doctor.nombre.trim();
      const newDoc: HospitalDoctor = {
        ...doctor,
        nombre: trimmedNombre,
        id: `med_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
        activo: doctor.activo !== false,
        createdAt: new Date().toISOString(),
      };

      const currentList = loadStoredHospitalDoctors(tenantId);
      const exists = currentList.some(
        (d) => d.nombre.toLowerCase() === trimmedNombre.toLowerCase(),
      );
      const nextList = exists ? currentList : [...currentList, newDoc];

      setDoctors(nextList);

      try {
        tenantStorage.setJSON('doctors_catalog', nextList);
        localStorage.setItem(getHospitalDoctorsStorageKey(tenantId), JSON.stringify(nextList));

        const docPath = tenantDatabaseBridge.getInstitutionConfigDocPath('catalogs', tenantId);
        const targetDb = tenantDatabaseBridge.getFirestoreForTenant(tenantId);
        await setDoc(
          doc(targetDb, docPath),
          { doctors: nextList, list: nextList, updatedAt: new Date().toISOString() },
          { merge: true },
        );
        void getAcheSwiftBridge().then((bridge) => {
          if (bridge?.db) {
            void setDoc(
              doc(bridge.db, docPath),
              { doctors: nextList, list: nextList, updatedAt: new Date().toISOString() },
              { merge: true },
            ).catch(() => {});
          }
        });

        broadcastChannel.postMessage({
          type: 'DOCTORS_UPDATED',
          institutionId: tenantId,
          tenantId,
          timestamp: Date.now(),
        });
      } catch (err) {
        console.warn('[useHospitalDoctors] Error guardando médico:', err);
      }

      return newDoc;
    },
    [tenantId, tenantStorage, broadcastChannel],
  );

  return {
    doctors,
    loading,
    tenantId,
    hospitalName,
    addDoctor,
  };
}
