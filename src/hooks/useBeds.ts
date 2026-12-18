import { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { collection, doc, setDoc, deleteDoc, onSnapshot, getDocs, writeBatch, type Firestore } from 'firebase/firestore';
import type { HospitalBed, BedMaintenanceStatus, ClinicalAreaId } from '../types/beds';
import { HOSPITAL_CLINICAL_AREAS } from '../types/beds';
import { createTenantStorage, normalizeInstitutionId } from '../services/tenantStorage';
import type { Patient } from '../types';
import { stripUndefined, firestoreErrorMessage } from '../utils/firestore';
import { makeClinicalEvent, appendClinicalEvent } from '../utils/clinicalEvents';
import { tenantService } from '../services/tenantService';
import { tenantDatabaseBridge } from '../services/tenantDatabaseBridge';

export const BEDS_LOCAL_STORAGE_KEY = 'mediswift_hospital_beds_v2';
export const BED_SYNC_CHANNEL_NAME = 'mediswift_bed_sync';

export interface CensusStats {
  totalBeds: number;
  occupiedBeds: number;
  availableBeds: number;
  cleaningBeds: number;
  maintenanceBeds: number;
  reservedBeds: number;
  occupancyRate: number;
}

export function useBeds() {
  const [activeTenantId, setActiveTenantId] = useState<string>(() => tenantService.getActiveTenant().id);

  useEffect(() => {
    return tenantService.subscribe((t) => setActiveTenantId(t.id));
  }, []);
  // Initialize state from tenant storage cache for instant zero-latency rendering
  const [beds, setBeds] = useState<HospitalBed[]>(() => {
    try {
      const storage = createTenantStorage(normalizeInstitutionId(tenantService.getActiveTenant().id));
      const cached = storage.getJSON<HospitalBed[]>('beds');
      if (Array.isArray(cached) && cached.length > 0) {
        return cached;
      }
    } catch (e) {
      console.warn('Error reading beds from tenant storage:', e);
    }
    return [];
  });

  const [loading, setLoading] = useState<boolean>(true);
  const [syncError, setSyncError] = useState<string | null>(null);

  // Broadcast channel for multi-tab sync
  const broadcastChannelRef = useRef<BroadcastChannel | null>(null);

  useEffect(() => {
    try {
      if (typeof window !== 'undefined' && 'BroadcastChannel' in window) {
        const channel = new BroadcastChannel(BED_SYNC_CHANNEL_NAME);
        broadcastChannelRef.current = channel;

        channel.onmessage = (event: MessageEvent<{ type: string; institutionId?: string; beds?: HospitalBed[] }>) => {
          if (event.data?.type === 'BEDS_UPDATED' && Array.isArray(event.data.beds)) {
            const currentInst = normalizeInstitutionId(tenantService.getActiveTenant().id);
            if (event.data.institutionId && normalizeInstitutionId(event.data.institutionId) !== currentInst) {
              return;
            }
            setBeds(event.data.beds);
            try {
              const storage = createTenantStorage(currentInst);
              storage.setJSON('beds', event.data.beds);
            } catch {
              // Ignore storage quotas
            }
          }
        };
      }
    } catch (e) {
      console.warn('BroadcastChannel not supported or failed to initialize:', e);
    }

    return () => {
      try {
        broadcastChannelRef.current?.close();
      } catch {
        // cleanup
      }
    };
  }, []);

  const broadcastBeds = useCallback((updatedBeds: HospitalBed[]) => {
    try {
      const instId = normalizeInstitutionId(tenantService.getActiveTenant().id);
      const storage = createTenantStorage(instId);
      storage.setJSON('beds', updatedBeds);
      broadcastChannelRef.current?.postMessage({
        type: 'BEDS_UPDATED',
        institutionId: instId,
        beds: updatedBeds,
        timestamp: Date.now(),
      });
    } catch (e) {
      console.warn('Failed to broadcast beds update:', e);
    }
  }, []);

  // Sync with Firestore collection /institutions/{institutionId}/beds
  useEffect(() => {
    let isMounted = true;
    setLoading(true);
    setBeds([]);

    const instId = normalizeInstitutionId(activeTenantId);
    try {
      const cached = createTenantStorage(instId).getJSON<HospitalBed[]>('beds');
      if (Array.isArray(cached) && cached.length > 0) {
        setBeds(cached);
      }
    } catch {
      /* ignore cache read error */
    }

    let targetDb: Firestore;
    try {
      targetDb = tenantDatabaseBridge.getFirestoreForTenant(instId);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'No se pudo conectar al servidor de camas.';
      setSyncError(msg);
      setBeds([]);
      setLoading(false);
      return;
    }

    const bedsCol = tenantDatabaseBridge.getCollectionNamespace('beds', instId);
    const bedsCollection = collection(targetDb, bedsCol);

    const unsubscribe = onSnapshot(
      bedsCollection,
      (snapshot) => {
        if (!isMounted) return;

        if (snapshot.empty) {
          if (isMounted) {
            setBeds([]);
            broadcastBeds([]);
            setSyncError(null);
            setLoading(false);
          }
          return;
        }

        const remoteBeds: HospitalBed[] = [];
        snapshot.forEach((docSnap) => {
          remoteBeds.push({
            id: docSnap.id,
            ...(docSnap.data() as Omit<HospitalBed, 'id'>),
          });
        });

        // Sort by area and order/code
        remoteBeds.sort((a, b) => (a.order ?? 0) - (b.order ?? 0) || a.code.localeCompare(b.code));

        if (isMounted) {
          setBeds(remoteBeds);
          broadcastBeds(remoteBeds);
          setSyncError(null);
          setLoading(false);
        }
      },
      (error) => {
        console.error(`Firestore ${bedsCol} listener error:`, error);
        if (isMounted) {
          setSyncError(firestoreErrorMessage(error, 'No se pudo sincronizar el mapa de camas'));
          setLoading(false);
        }
      },
    );

    return () => {
      isMounted = false;
      unsubscribe();
    };
  }, [broadcastBeds, activeTenantId]);

  // CRUD Actions
  const addBed = useCallback(
    async (bedData: Omit<HospitalBed, 'id' | 'updatedAt'> & { id?: string }): Promise<HospitalBed> => {
      const id = bedData.id || `bed_${bedData.areaId}_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`;
      const newBed: HospitalBed = {
        ...bedData,
        id,
        status: bedData.status || 'disponible',
        equipment: bedData.equipment || {
          oxigeno: false,
          monitor: false,
          ventilador: false,
          bombaInfusion: false,
          aspirador: false,
        },
        order: bedData.order ?? beds.length + 1,
        updatedAt: new Date().toISOString(),
      };

      // Optimistic update
      setBeds((prev) => {
        const next = [...prev, newBed];
        broadcastBeds(next);
        return next;
      });

      try {
        const tenant = tenantService.getActiveTenant();
        const targetDb = tenantDatabaseBridge.getFirestoreForTenant(tenant);
        const bedsCol = tenantDatabaseBridge.getCollectionNamespace('beds', tenant);
        await setDoc(doc(targetDb, bedsCol, id), stripUndefined(newBed), { merge: true });
      } catch (err) {
        console.error('Error adding bed to Firestore:', err);
        throw err;
      }

      return newBed;
    },
    [beds.length, broadcastBeds],
  );

  const updateBed = useCallback(
    async (id: string, updates: Partial<HospitalBed>): Promise<void> => {
      const updatedAt = new Date().toISOString();
      let updatedList: HospitalBed[] = [];

      setBeds((prev) => {
        updatedList = prev.map((b) => (b.id === id ? { ...b, ...updates, updatedAt } : b));
        broadcastBeds(updatedList);
        return updatedList;
      });

      try {
        const tenant = tenantService.getActiveTenant();
        const targetDb = tenantDatabaseBridge.getFirestoreForTenant(tenant);
        const bedsCol = tenantDatabaseBridge.getCollectionNamespace('beds', tenant);
        await setDoc(doc(targetDb, bedsCol, id), stripUndefined({ ...updates, updatedAt }), { merge: true });
      } catch (err) {
        console.error('Error updating bed in Firestore:', err);
        throw err;
      }
    },
    [broadcastBeds],
  );

  const deleteBed = useCallback(
    async (id: string): Promise<void> => {
      setBeds((prev) => {
        const next = prev.filter((b) => b.id !== id);
        broadcastBeds(next);
        return next;
      });

      try {
        const tenant = tenantService.getActiveTenant();
        const targetDb = tenantDatabaseBridge.getFirestoreForTenant(tenant);
        const bedsCol = tenantDatabaseBridge.getCollectionNamespace('beds', tenant);
        await deleteDoc(doc(targetDb, bedsCol, id));
      } catch (err) {
        console.error('Error deleting bed in Firestore:', err);
        throw err;
      }
    },
    [broadcastBeds],
  );

  const deleteBedsBulk = useCallback(
    async (ids: string[]): Promise<void> => {
      if (!ids || ids.length === 0) return;
      const idsSet = new Set(ids);

      setBeds((prev) => {
        const next = prev.filter((b) => !idsSet.has(b.id));
        broadcastBeds(next);
        return next;
      });

      try {
        const tenant = tenantService.getActiveTenant();
        const targetDb = tenantDatabaseBridge.getFirestoreForTenant(tenant);
        const bedsCol = tenantDatabaseBridge.getCollectionNamespace('beds', tenant);
        const BATCH_SIZE = 250;
        for (let i = 0; i < ids.length; i += BATCH_SIZE) {
          const chunk = ids.slice(i, i + BATCH_SIZE);
          const batch = writeBatch(targetDb);
          chunk.forEach((id) => batch.delete(doc(targetDb, bedsCol, id)));
          await batch.commit();
        }
      } catch (err) {
        console.error('Error deleting beds bulk in Firestore:', err);
        throw err;
      }
    },
    [broadcastBeds],
  );

  const setBedStatus = useCallback(
    async (id: string, status: BedMaintenanceStatus, notes?: string): Promise<void> => {
      const updates: Partial<HospitalBed> = {
        status,
        ...(notes !== undefined ? { notes } : {}),
      };
      if (status !== 'ocupada') {
        updates.patientId = null;
        updates.patientNombre = null;
        updates.patientPrioridad = null;
        updates.patientEstado = null;
        updates.assignedAt = null;
      }
      await updateBed(id, updates);
    },
    [updateBed],
  );

  const setBedsStatusBulk = useCallback(
    async (ids: string[], status: BedMaintenanceStatus, notes?: string): Promise<void> => {
      if (!ids || ids.length === 0) return;
      const now = new Date().toISOString();
      const idsSet = new Set(ids);

      let updatedList: HospitalBed[] = [];
      setBeds((prev) => {
        updatedList = prev.map((b) => {
          if (!idsSet.has(b.id)) return b;
          const updates: HospitalBed = {
            ...b,
            status,
            ...(notes !== undefined ? { notes } : {}),
            updatedAt: now,
          };
          if (status !== 'ocupada') {
            updates.patientId = null;
            updates.patientNombre = null;
            updates.patientPrioridad = null;
            updates.patientEstado = null;
            updates.assignedAt = null;
          }
          return updates;
        });
        broadcastBeds(updatedList);
        return updatedList;
      });

      try {
        const tenant = tenantService.getActiveTenant();
        const targetDb = tenantDatabaseBridge.getFirestoreForTenant(tenant);
        const bedsCol = tenantDatabaseBridge.getCollectionNamespace('beds', tenant);
        const BATCH_SIZE = 250;
        for (let i = 0; i < ids.length; i += BATCH_SIZE) {
          const chunk = ids.slice(i, i + BATCH_SIZE);
          const batch = writeBatch(targetDb);
          chunk.forEach((id) => {
            const payload: Record<string, unknown> = {
              status,
              updatedAt: now,
            };
            if (notes !== undefined) payload.notes = notes;
            if (status !== 'ocupada') {
              payload.patientId = null;
              payload.patientNombre = null;
              payload.patientPrioridad = null;
              payload.patientEstado = null;
              payload.assignedAt = null;
            }
            batch.set(doc(targetDb, bedsCol, id), stripUndefined(payload), { merge: true });
          });
          await batch.commit();
        }
      } catch (err) {
        console.error('Error setting beds status bulk in Firestore:', err);
        throw err;
      }
    },
    [broadcastBeds],
  );

  const unassignPatientsFromBedsBulk = useCallback(
    async (ids: string[], nextStatus: BedMaintenanceStatus = 'limpieza', staffName?: string): Promise<void> => {
      if (!ids || ids.length === 0) return;
      const now = new Date().toISOString();
      const idsSet = new Set(ids);
      const bedsToUnassign = beds.filter((b) => idsSet.has(b.id));

      let updatedList: HospitalBed[] = [];
      setBeds((prev) => {
        updatedList = prev.map((b) => {
          if (!idsSet.has(b.id)) return b;
          return {
            ...b,
            status: nextStatus,
            patientId: null,
            patientNombre: null,
            patientPrioridad: null,
            patientEstado: null,
            assignedAt: null,
            notes: nextStatus === 'limpieza' ? 'Desocupada en lote. Pendiente de sanitización' : b.notes,
            updatedAt: now,
            updatedBy: staffName || 'Personal Clínico',
          };
        });
        broadcastBeds(updatedList);
        return updatedList;
      });

      try {
        const tenant = tenantService.getActiveTenant();
        const targetDb = tenantDatabaseBridge.getFirestoreForTenant(tenant);
        const bedsCol = tenantDatabaseBridge.getCollectionNamespace('beds', tenant);
        const patientsCol = tenantDatabaseBridge.getCollectionNamespace('patients', tenant);
        const batch = writeBatch(targetDb);
        bedsToUnassign.forEach((b) => {
          batch.set(
            doc(targetDb, bedsCol, b.id),
            stripUndefined({
              status: nextStatus,
              patientId: null,
              patientNombre: null,
              patientPrioridad: null,
              patientEstado: null,
              assignedAt: null,
              notes: nextStatus === 'limpieza' ? 'Desocupada en lote. Pendiente de sanitización' : b.notes,
              updatedAt: now,
              updatedBy: staffName || 'Personal Clínico',
            }),
            { merge: true },
          );

          if (b.patientId) {
            batch.set(
              doc(targetDb, patientsCol, b.patientId),
              stripUndefined({
                camaId: null,
                camaLabel: null,
                areaId: null,
                habitacion: null,
                fechaAsignacionCama: null,
              }),
              { merge: true },
            );
          }
        });
        await batch.commit();
      } catch (err) {
        console.error('Error unassigning beds bulk in Firestore:', err);
        throw err;
      }
    },
    [beds, broadcastBeds],
  );

  const assignPatientToBed = useCallback(
    async (bedId: string, patient: Patient, staffName?: string): Promise<void> => {
      const targetBed = beds.find((b) => b.id === bedId);
      if (!targetBed) throw new Error(`Cama con ID ${bedId} no encontrada`);

      const assignedAt = new Date().toISOString();

      // 1. Update Bed in state and Firestore
      const bedUpdates: Partial<HospitalBed> = {
        status: 'ocupada',
        patientId: patient.id,
        patientNombre: patient.nombre,
        patientPrioridad: patient.prioridad,
        patientEstado: patient.estado,
        assignedAt,
        assignedBy: staffName || 'Personal de Turno',
        updatedAt: assignedAt,
      };

      await updateBed(bedId, bedUpdates);

      // 2. Update Patient document in Firestore with bed attribution
      try {
        const tenant = tenantService.getActiveTenant();
        const targetDb = tenantDatabaseBridge.getFirestoreForTenant(tenant);
        const patientsCol = tenantDatabaseBridge.getCollectionNamespace('patients', tenant);
        const patientDocRef = doc(targetDb, patientsCol, patient.id);
        const event = makeClinicalEvent({
          type: 'otro',
          title: `Asignación de Cama: ${targetBed.label} (${targetBed.room})`,
          body: `Paciente asignado a ${targetBed.label} en el área ${targetBed.areaLabel || targetBed.areaId}.`,
          createdBy: staffName || 'Sistema Hospitalario',
        });

        const updatedEvents = appendClinicalEvent(patient, event);

        await setDoc(
          patientDocRef,
          stripUndefined({
            camaId: bedId,
            camaLabel: targetBed.label,
            areaId: targetBed.areaId,
            habitacion: targetBed.room,
            fechaAsignacionCama: assignedAt,
            eventosClinicos: updatedEvents,
          }),
          { merge: true },
        );
      } catch (patErr) {
        console.warn('Error updating patient bed attribution in Firestore:', patErr);
      }
    },
    [beds, updateBed],
  );

  const transferPatientBed = useCallback(
    async (
      fromBedId: string,
      toBedId: string,
      patient: Patient,
      staffName?: string,
      reason?: string,
    ): Promise<void> => {
      const fromBed = beds.find((b) => b.id === fromBedId);
      const toBed = beds.find((b) => b.id === toBedId);
      if (!toBed) throw new Error(`Cama destino con ID ${toBedId} no encontrada`);

      const transferTimestamp = new Date().toISOString();

      // 1. Release Source Bed and mark as 'limpieza'
      if (fromBed) {
        await updateBed(fromBedId, {
          status: 'limpieza',
          patientId: null,
          patientNombre: null,
          patientPrioridad: null,
          patientEstado: null,
          assignedAt: null,
          notes: `Traslado a ${toBed.label}. Pendiente de sanitización.`,
          updatedAt: transferTimestamp,
        });
      }

      // 2. Occupy Destination Bed
      await updateBed(toBedId, {
        status: 'ocupada',
        patientId: patient.id,
        patientNombre: patient.nombre,
        patientPrioridad: patient.prioridad,
        patientEstado: patient.estado,
        assignedAt: transferTimestamp,
        assignedBy: staffName || 'Personal de Turno',
        updatedAt: transferTimestamp,
      });

      // 3. Update Patient record and record clinical transfer event
      try {
        const tenant = tenantService.getActiveTenant();
        const targetDb = tenantDatabaseBridge.getFirestoreForTenant(tenant);
        const patientsCol = tenantDatabaseBridge.getCollectionNamespace('patients', tenant);
        const patientDocRef = doc(targetDb, patientsCol, patient.id);
        const fromLabel = fromBed ? fromBed.label : 'Cama previa';
        const event = makeClinicalEvent({
          type: 'otro',
          title: `Traslado de Cama: ${fromLabel} a ${toBed.label}`,
          body: `Paciente trasladado de ${fromLabel} a ${toBed.label} (${toBed.room} - ${toBed.areaLabel || toBed.areaId}). ${reason ? `Motivo: ${reason}` : ''}`,
          createdBy: staffName || 'Personal Clínico',
        });

        const updatedEvents = appendClinicalEvent(patient, event);

        await setDoc(
          patientDocRef,
          stripUndefined({
            camaId: toBedId,
            camaLabel: toBed.label,
            areaId: toBed.areaId,
            habitacion: toBed.room,
            fechaAsignacionCama: transferTimestamp,
            eventosClinicos: updatedEvents,
          }),
          { merge: true },
        );
      } catch (patErr) {
        console.warn('Error updating patient transfer in Firestore:', patErr);
      }
    },
    [beds, updateBed],
  );

  const unassignPatientFromBed = useCallback(
    async (
      bedId: string,
      nextStatus: BedMaintenanceStatus = 'limpieza',
      staffName?: string,
    ): Promise<void> => {
      const targetBed = beds.find((b) => b.id === bedId);
      if (!targetBed) return;

      const patientId = targetBed.patientId;
      const now = new Date().toISOString();

      // 1. Update Bed
      await updateBed(bedId, {
        status: nextStatus,
        patientId: null,
        patientNombre: null,
        patientPrioridad: null,
        patientEstado: null,
        assignedAt: null,
        notes: nextStatus === 'limpieza' ? 'Desocupada. Pendiente de sanitización' : targetBed.notes,
        updatedAt: now,
        updatedBy: staffName || 'Personal Clínico',
      });

      // 2. Remove bed attribution from Patient if present
      if (patientId) {
        try {
          const tenant = tenantService.getActiveTenant();
          const targetDb = tenantDatabaseBridge.getFirestoreForTenant(tenant);
          const patientsCol = tenantDatabaseBridge.getCollectionNamespace('patients', tenant);
          const patientDocRef = doc(targetDb, patientsCol, patientId);
          await setDoc(
            patientDocRef,
            stripUndefined({
              camaId: null,
              camaLabel: null,
              areaId: null,
              habitacion: null,
              fechaAsignacionCama: null,
            }),
            { merge: true },
          );
        } catch (patErr) {
          console.warn('Error unassigning bed from patient in Firestore:', patErr);
        }
      }
    },
    [beds, updateBed],
  );

  const resetToDefaultBeds = useCallback(async (): Promise<void> => {
    try {
      const instId = normalizeInstitutionId(activeTenantId);
      const targetDb = tenantDatabaseBridge.getFirestoreForTenant(instId);
      const bedsCol = tenantDatabaseBridge.getCollectionNamespace('beds', instId);
      const snapshot = await getDocs(collection(targetDb, bedsCol));
      const batch = writeBatch(targetDb);
      snapshot.forEach((d) => batch.delete(d.ref));
      await batch.commit();
      setBeds([]);
      broadcastBeds([]);
    } catch (err) {
      console.error('Error clearing beds in Firestore:', err);
      throw err;
    }
  }, [activeTenantId, broadcastBeds]);

  // Census statistics
  const censusStats: CensusStats = useMemo(() => {
    const totalBeds = beds.length;
    const occupiedBeds = beds.filter((b) => b.status === 'ocupada').length;
    const availableBeds = beds.filter((b) => b.status === 'disponible').length;
    const cleaningBeds = beds.filter((b) => b.status === 'limpieza').length;
    const maintenanceBeds = beds.filter((b) => b.status === 'mantenimiento').length;
    const reservedBeds = beds.filter((b) => b.status === 'reservada').length;
    const occupancyRate = totalBeds > 0 ? Math.min(100, Math.round((occupiedBeds / totalBeds) * 100)) : 0;

    return {
      totalBeds,
      occupiedBeds,
      availableBeds,
      cleaningBeds,
      maintenanceBeds,
      reservedBeds,
      occupancyRate,
    };
  }, [beds]);

  const getBedById = useCallback((id: string) => beds.find((b) => b.id === id), [beds]);
  const getBedsByArea = useCallback(
    (areaId: ClinicalAreaId | string) => beds.filter((b) => b.areaId === areaId),
    [beds],
  );
  const getBedForPatient = useCallback(
    (patientId: string) => beds.find((b) => b.patientId === patientId),
    [beds],
  );

  return {
    beds,
    areas: HOSPITAL_CLINICAL_AREAS,
    loading,
    syncError,
    censusStats,
    addBed,
    updateBed,
    deleteBed,
    deleteBedsBulk,
    setBedStatus,
    setBedsStatusBulk,
    assignPatientToBed,
    transferPatientBed,
    unassignPatientFromBed,
    unassignPatientsFromBedsBulk,
    resetToDefaultBeds,
    getBedById,
    getBedsByArea,
    getBedForPatient,
  };
}
