import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { collection, doc, onSnapshot, setDoc, updateDoc, deleteDoc, serverTimestamp } from 'firebase/firestore';
import { getAcheSwiftBridge } from '../lib/acheSwiftFirebase';
import { tenantService } from '../services/tenantService';
import { tenantDatabaseBridge } from '../services/tenantDatabaseBridge';
import {
  createTenantStorage,
  normalizeInstitutionId,
  type TenantStorage,
} from '../services/tenantStorage';
import type { UserRole } from '../types/auth';
import type { StaffMember, StaffMemberInput, StaffRole } from '../types/staff';
import {
  normalizeStaffMember,
  mapStaffRoleToUserRole,
  STAFF_ROLE_LABELS,
} from '../types/staff';
import {
  loadStoredHospitalDoctors,
  type HospitalDoctor,
} from './useHospitalDoctors';

export const DEFAULT_STAFF_MEMBERS: StaffMember[] = [];
export { normalizeStaffMember };

export const STAFF_STORAGE_KEY = 'staff_directory';
export const STAFF_CHANNEL_NAME = 'staff_sync';
const DOCTORS_SYNC_CHANNEL = 'doctors_sync';

function isMedicalStaffRole(rol?: string): boolean {
  return rol === 'medico' || rol === 'cirujano' || rol === 'especialista';
}

function normalizePersonKey(name?: string): string {
  return String(name || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/^(dr\.?|dra\.?)\s+/i, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function mergeStaffAndDoctorsCatalog(
  staffList: StaffMember[],
  doctorsCatalog: HospitalDoctor[],
): StaffMember[] {
  const result = staffList.map(normalizeStaffMember);
  const byId = new Set(result.map((s) => s.id));
  const byName = new Map(result.map((s) => [normalizePersonKey(s.nombre), s]));
  const now = new Date().toISOString();

  for (const d of doctorsCatalog) {
    if (!d?.nombre?.trim()) continue;
    const key = normalizePersonKey(d.nombre);
    if (byId.has(d.id) || (key && byName.has(key))) {
      const existing = byName.get(key);
      if (existing) {
        if (!existing.cedulaProfesional && d.cedula) existing.cedulaProfesional = d.cedula;
        if (!existing.especialidad && d.caracter) existing.especialidad = d.caracter;
      }
      continue;
    }

    const fromCat = normalizeStaffMember({
      id: d.id,
      nombre: d.nombre.trim(),
      rol: 'medico',
      role: 'medico',
      especialidad: d.caracter || 'Médico Tratante',
      cedulaProfesional: d.cedula || '',
      areasAsignadas: ['urgencias'],
      area: 'urgencias',
      activo: d.activo !== false,
      isQuickSwitch: true,
      createdAt: d.createdAt || now,
      updatedAt: now,
    });
    result.push(fromCat);
    byId.add(fromCat.id);
    if (key) byName.set(key, fromCat);
  }

  return result.sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));
}

function extractDoctorsCatalogFromStaff(
  staffList: StaffMember[],
  existingDoctors: HospitalDoctor[],
): HospitalDoctor[] {
  const map = new Map<string, HospitalDoctor>();
  for (const d of existingDoctors) {
    if (!d?.nombre?.trim()) continue;
    map.set(normalizePersonKey(d.nombre) || d.id, d);
  }
  for (const member of staffList) {
    if (!isMedicalStaffRole(member.rol) || !member.nombre?.trim()) continue;
    const nameKey = normalizePersonKey(member.nombre) || member.id;
    const prev = map.get(nameKey);
    map.set(nameKey, {
      id: prev?.id || member.id,
      nombre: member.nombre.trim(),
      cedula: member.cedulaProfesional || prev?.cedula || '',
      universidad: prev?.universidad || '',
      caracter: member.especialidad || prev?.caracter || STAFF_ROLE_LABELS[member.rol] || 'Médico Tratante',
      activo: member.activo !== false,
      createdAt: prev?.createdAt || member.createdAt,
    });
  }
  return Array.from(map.values()).sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));
}

function loadLocalStaff(institutionId: string, storage: TenantStorage): StaffMember[] {
  let storedDoctors = storage.getJSON<HospitalDoctor[]>('doctors_catalog');
  if (!storedDoctors || !Array.isArray(storedDoctors)) {
    storedDoctors = loadStoredHospitalDoctors(institutionId);
  }
  try {
    const cachedStaff = storage.getJSON<StaffMember[]>('staff_directory');
    if (Array.isArray(cachedStaff) && cachedStaff.length > 0) {
      return mergeStaffAndDoctorsCatalog(cachedStaff.map(normalizeStaffMember), storedDoctors);
    }
  } catch (err) {
    console.warn('[useStaffDirectory] Error reading partitioned storage staff:', err);
  }
  return mergeStaffAndDoctorsCatalog([], storedDoctors);
}

function saveLocalStaff(staffList: StaffMember[], storage: TenantStorage) {
  try {
    storage.setJSON('staff_directory', staffList);
  } catch (err) {
    console.warn('[useStaffDirectory] Error saving partitioned storage staff:', err);
  }
}

export function useStaffDirectory(enabled: boolean, targetTenantId?: string) {
  const [tenantId, setTenantId] = useState<string>(() =>
    normalizeInstitutionId(targetTenantId || tenantService.getActiveTenant().id),
  );

  useEffect(() => {
    if (targetTenantId) {
      setTenantId(normalizeInstitutionId(targetTenantId));
      return;
    }
    return tenantService.subscribe((t) => {
      setTenantId(normalizeInstitutionId(t.id));
    });
  }, [targetTenantId]);

  const tenantStorage = useMemo(() => createTenantStorage(tenantId), [tenantId]);

  const [staff, setStaff] = useState<StaffMember[]>(() =>
    enabled ? loadLocalStaff(tenantId, tenantStorage) : [],
  );
  const [loading, setLoading] = useState(true);
  const doctorsCatalogRef = useRef<HospitalDoctor[]>(loadStoredHospitalDoctors(tenantId));
  const rawStaffRef = useRef<StaffMember[]>([]);

  // Canales particionados por institución para sincronización segura
  const broadcastChannel = useMemo(
    () => tenantStorage.createChannel(STAFF_CHANNEL_NAME),
    [tenantStorage],
  );
  const doctorsBroadcastChannel = useMemo(
    () => tenantStorage.createChannel(DOCTORS_SYNC_CHANNEL),
    [tenantStorage],
  );

  const notifyBroadcast = useCallback(
    (action: string, payload?: unknown) => {
      try {
        broadcastChannel.postMessage({
          type: 'STAFF_SYNC',
          action,
          institutionId: tenantId,
          payload,
          timestamp: Date.now(),
        });
      } catch (err) {
        console.warn('[useStaffDirectory] BroadcastChannel postMessage failed:', err);
      }
    },
    [broadcastChannel, tenantId],
  );

  const pushDoctorsCatalog = useCallback(
    async (nextStaffList: StaffMember[]) => {
      const mergedDoctors = extractDoctorsCatalogFromStaff(nextStaffList, doctorsCatalogRef.current);
      doctorsCatalogRef.current = mergedDoctors;

      try {
        tenantStorage.setJSON('doctors_catalog', mergedDoctors);
      } catch {}

      try {
        doctorsBroadcastChannel.postMessage({
          type: 'DOCTORS_UPDATED',
          institutionId: tenantId,
          timestamp: Date.now(),
        });
      } catch {}

      const catalogsDocPath = tenantDatabaseBridge.getInstitutionConfigDocPath('catalogs', tenantId);
      try {
        const targetDb = tenantDatabaseBridge.getFirestoreForTenant(tenantId);
        await setDoc(
          doc(targetDb, catalogsDocPath),
          { doctors: mergedDoctors, list: mergedDoctors, updatedAt: serverTimestamp() },
          { merge: true },
        );
        void getAcheSwiftBridge().then((bridge) => {
          if (bridge?.db) {
            void setDoc(
              doc(bridge.db, catalogsDocPath),
              { doctors: mergedDoctors, list: mergedDoctors, updatedAt: serverTimestamp() },
              { merge: true },
            ).catch(() => {});
          }
        });
      } catch (err) {
        console.warn('[useStaffDirectory] Error syncing catalogs doc:', err);
      }
    },
    [tenantId, tenantStorage, doctorsBroadcastChannel],
  );

  // Setup cross-tab sync listener
  useEffect(() => {
    const unsub = broadcastChannel.subscribe((data) => {
      const msg = data as { type?: string; institutionId?: string } | null;
      if (msg?.type === 'STAFF_SYNC' && (!msg.institutionId || msg.institutionId === tenantId)) {
        const fresh = loadLocalStaff(tenantId, tenantStorage);
        setStaff(fresh);
      }
    });
    return unsub;
  }, [broadcastChannel, tenantId, tenantStorage]);

  // Firestore real-time listener + fusión con catálogo canónico de médicos (/institutions/{id}/config/catalogs)
  useEffect(() => {
    if (!enabled) {
      setStaff([]);
      setLoading(false);
      return;
    }

    let isSubscribed = true;
    const targetStaffCol = tenantDatabaseBridge.getInstitutionCollectionPath('staff', tenantId);
    const catalogsDocPath = tenantDatabaseBridge.getInstitutionConfigDocPath('catalogs', tenantId);

    const storedDocs = tenantStorage.getJSON<HospitalDoctor[]>('doctors_catalog') || loadStoredHospitalDoctors(tenantId);
    doctorsCatalogRef.current = storedDocs;
    setStaff(loadLocalStaff(tenantId, tenantStorage));
    setLoading(true);

    const publishMerged = (baseStaff: StaffMember[]) => {
      if (!isSubscribed) return;
      const merged = mergeStaffAndDoctorsCatalog(baseStaff, doctorsCatalogRef.current);
      setStaff(merged);
      saveLocalStaff(merged, tenantStorage);
      setLoading(false);
    };

    let unsubStaff: (() => void) | null = null;
    let unsubCatalogs: (() => void) | null = null;

    try {
      const targetDb = tenantDatabaseBridge.getFirestoreForTenant(tenantId);
      unsubStaff = onSnapshot(
        collection(targetDb, targetStaffCol),
        (snap) => {
          if (!isSubscribed) return;
          if (snap.empty) {
            rawStaffRef.current = [];
            publishMerged([]);
            return;
          }

          const list: StaffMember[] = [];
          snap.forEach((d) => {
            const data = d.data();
            list.push(normalizeStaffMember({ id: d.id, ...data }));
          });

          rawStaffRef.current = list;
          publishMerged(list);
        },
        (error) => {
          console.warn(`[useStaffDirectory] Firestore ${targetStaffCol} fallback:`, error);
          if (isSubscribed) {
            const cached = loadLocalStaff(tenantId, tenantStorage);
            setStaff(cached);
            setLoading(false);
          }
        },
      );

      unsubCatalogs = onSnapshot(
        doc(targetDb, catalogsDocPath),
        (snap) => {
          if (!isSubscribed) return;
          if (snap.exists()) {
            const data = snap.data();
            const docsList = (Array.isArray(data?.doctors)
              ? data.doctors
              : Array.isArray(data?.list)
              ? data.list
              : []) as HospitalDoctor[];
            if (docsList.length > 0) {
              doctorsCatalogRef.current = docsList;
              tenantStorage.setJSON('doctors_catalog', docsList);
              publishMerged(rawStaffRef.current);
            }
          }
        },
        () => {},
      );
    } catch (err) {
      console.warn('[useStaffDirectory] Error connecting to Firestore:', err);
      const cached = loadLocalStaff(tenantId, tenantStorage);
      setStaff(cached);
      setLoading(false);
    }

    return () => {
      isSubscribed = false;
      unsubStaff?.();
      unsubCatalogs?.();
    };
  }, [enabled, tenantId, tenantStorage]);

  // Add staff member
  const addStaff = useCallback(
    async (input: StaffMemberInput | Omit<StaffMember, 'id'>) => {
      const id = (input as { id?: string }).id || `staff-${crypto.randomUUID()}`;
      const now = new Date().toISOString();
      const targetStaffCol = tenantDatabaseBridge.getInstitutionCollectionPath('staff', tenantId);
      const newMember = normalizeStaffMember({
        ...input,
        id,
        createdAt: now,
        updatedAt: now,
      });

      let nextListForSync: StaffMember[] = [];
      setStaff((prev) => {
        nextListForSync = [...prev.filter((s) => s.id !== id), newMember].sort((a, b) =>
          a.nombre.localeCompare(b.nombre, 'es'),
        );
        saveLocalStaff(nextListForSync, tenantStorage);
        return nextListForSync;
      });

      notifyBroadcast('ADD_STAFF', newMember);

      try {
        const targetDb = tenantDatabaseBridge.getFirestoreForTenant(tenantId);
        await setDoc(doc(targetDb, targetStaffCol, id), {
          ...newMember,
          institutionId: tenantId,
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        console.warn(`[useStaffDirectory] Firestore setDoc failed (${targetStaffCol}):`, err);
      }

      if (isMedicalStaffRole(newMember.rol)) {
        void pushDoctorsCatalog(nextListForSync.length ? nextListForSync : [newMember]);
      }

      return id;
    },
    [notifyBroadcast, tenantId, tenantStorage, pushDoctorsCatalog],
  );

  // Update staff member
  const updateStaff = useCallback(
    async (id: string, patch: Partial<StaffMember>) => {
      const now = new Date().toISOString();
      const targetStaffCol = tenantDatabaseBridge.getInstitutionCollectionPath('staff', tenantId);
      let nextListForSync: StaffMember[] = [];
      const updatedHolder: { member: StaffMember | null } = { member: null };

      setStaff((prev) => {
        const index = prev.findIndex((s) => s.id === id);
        if (index === -1) return prev;
        const member = normalizeStaffMember({
          ...prev[index],
          ...patch,
          id,
          updatedAt: now,
        });
        updatedHolder.member = member;
        const next = [...prev];
        next[index] = member;
        next.sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));
        nextListForSync = next;
        saveLocalStaff(next, tenantStorage);
        return next;
      });

      const resolvedMember = updatedHolder.member;
      notifyBroadcast('UPDATE_STAFF', { id, patch });

      try {
        const targetDb = tenantDatabaseBridge.getFirestoreForTenant(tenantId);
        await setDoc(
          doc(targetDb, targetStaffCol, id),
          resolvedMember
            ? { ...resolvedMember, institutionId: tenantId, updatedAt: serverTimestamp() }
            : { ...patch, institutionId: tenantId, updatedAt: serverTimestamp() },
          { merge: true },
        );
      } catch (err) {
        console.warn('[useStaffDirectory] Firestore update failed:', err);
        try {
          const targetDb = tenantDatabaseBridge.getFirestoreForTenant(tenantId);
          await updateDoc(doc(targetDb, targetStaffCol, id), {
            ...patch,
            updatedAt: serverTimestamp(),
          });
        } catch {}
      }

      if (resolvedMember && isMedicalStaffRole(resolvedMember.rol)) {
        void pushDoctorsCatalog(nextListForSync);
      }
    },
    [notifyBroadcast, tenantId, tenantStorage, pushDoctorsCatalog],
  );

  // Toggle active status
  const toggleActive = useCallback(
    async (id: string) => {
      const member = staff.find((s) => s.id === id);
      if (!member) return;
      const nextActive = !member.activo;
      await updateStaff(id, { activo: nextActive });
    },
    [staff, updateStaff],
  );

  // Delete staff member
  const deleteStaff = useCallback(
    async (id: string) => {
      const targetStaffCol = tenantDatabaseBridge.getInstitutionCollectionPath('staff', tenantId);
      const removed = staff.find((s) => s.id === id);
      let nextList: StaffMember[] = [];

      setStaff((prev) => {
        nextList = prev.filter((s) => s.id !== id);
        saveLocalStaff(nextList, tenantStorage);
        return nextList;
      });

      notifyBroadcast('DELETE_STAFF', { id });

      try {
        const targetDb = tenantDatabaseBridge.getFirestoreForTenant(tenantId);
        await deleteDoc(doc(targetDb, targetStaffCol, id));
      } catch (err) {
        console.warn('[useStaffDirectory] Firestore deleteDoc failed:', err);
      }

      if (removed && isMedicalStaffRole(removed.rol)) {
        doctorsCatalogRef.current = doctorsCatalogRef.current.filter(
          (d) =>
            d.id !== removed.id &&
            normalizePersonKey(d.nombre) !== normalizePersonKey(removed.nombre),
        );
        void pushDoctorsCatalog(nextList);
      }
    },
    [notifyBroadcast, tenantId, tenantStorage, staff, pushDoctorsCatalog],
  );

  // Filter active staff by role
  const staffForRole = useCallback(
    (role: UserRole | string) =>
      staff.filter(
        (s) =>
          s.activo &&
          (s.role === role || s.rol === (role as StaffRole) || mapStaffRoleToUserRole(s.rol) === role),
      ),
    [staff],
  );

  // Quick switch identities
  const quickSwitchStaff = useMemo(
    () => staff.filter((s) => s.activo && s.isQuickSwitch),
    [staff],
  );

  // Set PIN hash
  const setStaffPin = useCallback(
    async (staffId: string, pinHash: string) => {
      await updateStaff(staffId, { pinHash });
    },
    [updateStaff],
  );

  // Get staff member by id
  const getStaffById = useCallback(
    (id: string) => staff.find((s) => s.id === id),
    [staff],
  );

  // Reset to empty list (zero dummy seeds)
  const resetStaffToDefaults = useCallback(async () => {
    setStaff([]);
    saveLocalStaff([], tenantStorage);
    notifyBroadcast('RESET_STAFF', []);
  }, [notifyBroadcast, tenantStorage]);

  return {
    staff,
    loading,
    addStaff,
    updateStaff,
    toggleActive,
    deleteStaff,
    staffForRole,
    quickSwitchStaff,
    setStaffPin,
    getStaffById,
    resetStaffToDefaults,
  };
}
