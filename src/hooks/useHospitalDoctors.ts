import { useState, useEffect, useCallback, useMemo } from 'react';
import { doc, onSnapshot, setDoc } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { getAcheSwiftBridge } from '../lib/acheSwiftFirebase';
import { useTenant } from './useTenant';
import { tenantService } from '../services/tenantService';

export interface HospitalDoctor {
  id: string;
  nombre: string;
  cedula?: string;
  universidad?: string;
  caracter?: string;
  activo?: boolean;
  createdAt?: string;
}

const DEFAULT_MEDICACIUDAD_DOCTORS: HospitalDoctor[] = [
  {
    id: 'med-medica-1',
    nombre: 'Dra. Betzabé Gómez Morales',
    caracter: 'Médico Urgenciólogo',
    cedula: '7483920',
    activo: true,
  },
  {
    id: 'med-medica-2',
    nombre: 'Dr. José Manuel Figueroa',
    caracter: 'Medicina Interna',
    cedula: '6592814',
    activo: true,
  },
  {
    id: 'med-medica-3',
    nombre: 'Dra. Carmen Valenzuela',
    caracter: 'Cirugía General',
    cedula: '8192034',
    activo: true,
  },
];

export function getHospitalDoctorsStorageKey(tenantId: string): string {
  return `hc_medicos_catalog_v1:${tenantId}`;
}

export function getHospitalDoctorsFirestoreDocId(tenantId: string): string {
  return tenantId === 'medicaciudad' ? 'hc_medicos_catalog' : `hc_medicos_catalog_${tenantId}`;
}

export function loadStoredHospitalDoctors(tenantId: string): HospitalDoctor[] {
  try {
    const raw =
      localStorage.getItem(getHospitalDoctorsStorageKey(tenantId)) ||
      (tenantId === 'medicaciudad' ? localStorage.getItem('hc_medicos_catalog_v1') : null);
    if (raw) {
      const list = JSON.parse(raw);
      if (Array.isArray(list) && list.length > 0) return list;
    }
  } catch {}

  // Defaults exclusivos para sede heredada medicaciudad
  if (tenantId === 'medicaciudad') {
    return DEFAULT_MEDICACIUDAD_DOCTORS;
  }
  return [];
}

const DOCTORS_SYNC_CHANNEL = 'mediswift_doctors_sync';

export function useHospitalDoctors(targetTenantId?: string) {
  const { activeTenant } = useTenant();
  const tenantId = targetTenantId || activeTenant.id;
  const hospitalName = useMemo(() => {
    if (activeTenant.id === tenantId && activeTenant.name) return activeTenant.name;
    const found = tenantService.getRegistry().find((t) => t.id === tenantId);
    return found?.name || activeTenant.name || 'MediSwift';
  }, [activeTenant, tenantId]);

  const [doctors, setDoctors] = useState<HospitalDoctor[]>(() =>
    loadStoredHospitalDoctors(tenantId),
  );
  const [loading, setLoading] = useState(true);

  // Broadcast channel para sincronizar en tiempo real entre ventanas
  const broadcastChannel = useMemo(() => {
    if (typeof window === 'undefined' || !('BroadcastChannel' in window)) return null;
    try {
      return new BroadcastChannel(DOCTORS_SYNC_CHANNEL);
    } catch {
      return null;
    }
  }, []);

  // Carga inicial y escucha Firestore en tiempo real para el tenant específico
  useEffect(() => {
    setDoctors(loadStoredHospitalDoctors(tenantId));
    setLoading(true);

    const docId = getHospitalDoctorsFirestoreDocId(tenantId);
    let isSubscribed = true;

    try {
      const unsub = onSnapshot(
        doc(db, 'settings', docId),
        (snap) => {
          if (!isSubscribed) return;
          if (snap.exists()) {
            const data = snap.data();
            if (Array.isArray(data?.list)) {
              setDoctors(data.list);
              try {
                localStorage.setItem(
                  getHospitalDoctorsStorageKey(tenantId),
                  JSON.stringify(data.list),
                );
                if (tenantId === 'medicaciudad') {
                  localStorage.setItem('hc_medicos_catalog_v1', JSON.stringify(data.list));
                }
              } catch {}
            }
          } else {
            // Si no existe aún en Firestore, persistir la lista inicial exclusiva si hay
            const initialList = loadStoredHospitalDoctors(tenantId);
            if (initialList.length > 0) {
              setDoc(doc(db, 'settings', docId), { list: initialList }, { merge: true }).catch(() => {});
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
  }, [tenantId]);

  // Escucha mensajes de broadcast
  useEffect(() => {
    if (!broadcastChannel) return;
    const handleMsg = (ev: MessageEvent) => {
      if (ev.data?.type === 'DOCTORS_UPDATED' && ev.data?.tenantId === tenantId) {
        setDoctors(loadStoredHospitalDoctors(tenantId));
      }
    };
    broadcastChannel.addEventListener('message', handleMsg);
    return () => {
      broadcastChannel.removeEventListener('message', handleMsg);
    };
  }, [broadcastChannel, tenantId]);

  // Agregar nuevo médico exclusivamente a este hospital
  const addDoctor = useCallback(
    async (newDocData: {
      nombre: string;
      cedula?: string;
      caracter?: string;
      universidad?: string;
    }): Promise<HospitalDoctor> => {
      const trimmedNombre = newDocData.nombre.trim();
      const newDoc: HospitalDoctor = {
        id: `med-${tenantId}-${Date.now()}`,
        nombre: trimmedNombre,
        cedula: newDocData.cedula?.trim() || '',
        caracter: newDocData.caracter?.trim() || 'Médico Tratante',
        universidad: newDocData.universidad?.trim() || '',
        activo: true,
        createdAt: new Date().toISOString(),
      };

      const currentList = loadStoredHospitalDoctors(tenantId);
      // Evitar duplicados exactos por nombre
      const exists = currentList.some(
        (d) => d.nombre.toLowerCase() === trimmedNombre.toLowerCase(),
      );
      const nextList = exists ? currentList : [...currentList, newDoc];

      setDoctors(nextList);

      try {
        localStorage.setItem(getHospitalDoctorsStorageKey(tenantId), JSON.stringify(nextList));
        if (tenantId === 'medicaciudad') {
          localStorage.setItem('hc_medicos_catalog_v1', JSON.stringify(nextList));
        }

        const docId = getHospitalDoctorsFirestoreDocId(tenantId);
        await setDoc(doc(db, 'settings', docId), { list: nextList }, { merge: true });
        void getAcheSwiftBridge().then((bridge) => {
          if (bridge?.db) {
            void setDoc(doc(bridge.db, 'settings', docId), { list: nextList }, { merge: true }).catch(() => {});
          }
        });

        if (broadcastChannel) {
          broadcastChannel.postMessage({
            type: 'DOCTORS_UPDATED',
            tenantId,
            timestamp: Date.now(),
          });
        }
      } catch (err) {
        console.warn('[useHospitalDoctors] Error guardando médico:', err);
      }

      return newDoc;
    },
    [tenantId, broadcastChannel],
  );

  return {
    doctors,
    loading,
    tenantId,
    hospitalName,
    addDoctor,
  };
}
