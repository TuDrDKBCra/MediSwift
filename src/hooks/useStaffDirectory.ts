import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { collection, doc, onSnapshot, setDoc, updateDoc, deleteDoc, serverTimestamp } from 'firebase/firestore';
import { db } from '../lib/firebase';
import { getAcheSwiftBridge } from '../lib/acheSwiftFirebase';
import { tenantService } from '../services/tenantService';
import type { UserRole } from '../types/auth';
import type { StaffMember, StaffMemberInput, StaffRole } from '../types/staff';
import {
  DEFAULT_STAFF_MEMBERS,
  normalizeStaffMember,
  mapStaffRoleToUserRole,
  STAFF_ROLE_LABELS,
} from '../types/staff';
import {
  getHospitalDoctorsFirestoreDocId,
  getHospitalDoctorsStorageKey,
  loadStoredHospitalDoctors,
  type HospitalDoctor,
} from './useHospitalDoctors';

export const STAFF_STORAGE_KEY = 'mediswift_staff_directory_v2';
export const STAFF_CHANNEL_NAME = 'mediswift_staff_sync';
const DOCTORS_SYNC_CHANNEL = 'mediswift_doctors_sync';

export { DEFAULT_STAFF_MEMBERS, normalizeStaffMember };

function staffStorageKeyForTenant(tenantId: string): string {
  return tenantId === 'medicaciudad' ? STAFF_STORAGE_KEY : `${STAFF_STORAGE_KEY}:${tenantId}`;
}

function staffCollectionForTenant(tenantId: string): string {
  if (tenantId === 'medicaciudad') return 'staff';
  if (tenantId === 'mediswift-flagship') return 'mediswift_staff';
  return `hosp_${tenantId}_staff`;
}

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
      // Si ya existe en staff, completar cédula o especialidad si faltaban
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

function loadLocalStaff(tenantId: string): StaffMember[] {
  const storageKey = staffStorageKeyForTenant(tenantId);
  const storedDoctors = loadStoredHospitalDoctors(tenantId);
  try {
    const raw = localStorage.getItem(storageKey);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) {
        return mergeStaffAndDoctorsCatalog(parsed.map(normalizeStaffMember), storedDoctors);
      }
    }
  } catch (err) {
    console.warn('[useStaffDirectory] Error reading LocalStorage staff:', err);
  }
  if (tenantId === 'medicaciudad' || tenantId === 'mediswift-flagship') {
    return mergeStaffAndDoctorsCatalog(DEFAULT_STAFF_MEMBERS, storedDoctors);
  }
  return mergeStaffAndDoctorsCatalog([], storedDoctors);
}

function saveLocalStaff(staffList: StaffMember[], tenantId: string) {
  try {
    localStorage.setItem(staffStorageKeyForTenant(tenantId), JSON.stringify(staffList));
  } catch (err) {
    console.warn('[useStaffDirectory] Error saving to LocalStorage:', err);
  }
}

export function useStaffDirectory(enabled: boolean) {
  const [tenantId, setTenantId] = useState<string>(() => tenantService.getActiveTenant().id);
  const [staff, setStaff] = useState<StaffMember[]>(() =>
    enabled ? loadLocalStaff(tenantService.getActiveTenant().id) : [],
  );
  const [loading, setLoading] = useState(true);
  const doctorsCatalogRef = useRef<HospitalDoctor[]>(loadStoredHospitalDoctors(tenantService.getActiveTenant().id));
  const rawStaffRef = useRef<StaffMember[]>([]);

  useEffect(() => {
    return tenantService.subscribe((t) => {
      setTenantId(t.id);
    });
  }, []);

  // BroadcastChannel para sincronización instantánea entre pestañas y con Ache-Swift
  const broadcastChannel = useMemo(() => {
    if (typeof window === 'undefined' || typeof window.BroadcastChannel === 'undefined') return null;
    try {
      return new BroadcastChannel(STAFF_CHANNEL_NAME);
    } catch {
      return null;
    }
  }, []);

  const doctorsBroadcastChannel = useMemo(() => {
    if (typeof window === 'undefined' || typeof window.BroadcastChannel === 'undefined') return null;
    try {
      return new BroadcastChannel(DOCTORS_SYNC_CHANNEL);
    } catch {
      return null;
    }
  }, []);

  const notifyBroadcast = useCallback(
    (action: string, payload?: unknown) => {
      if (broadcastChannel) {
        try {
          broadcastChannel.postMessage({
            type: 'STAFF_SYNC',
            action,
            tenantId,
            payload,
            timestamp: Date.now(),
          });
        } catch (err) {
          console.warn('[useStaffDirectory] BroadcastChannel postMessage failed:', err);
        }
      }
    },
    [broadcastChannel, tenantId],
  );

  const pushDoctorsCatalog = useCallback(
    async (nextStaffList: StaffMember[]) => {
      const mergedDoctors = extractDoctorsCatalogFromStaff(nextStaffList, doctorsCatalogRef.current);
      doctorsCatalogRef.current = mergedDoctors;
      const docStorageKey = getHospitalDoctorsStorageKey(tenantId);
      const firestoreDocId = getHospitalDoctorsFirestoreDocId(tenantId);
      try {
        localStorage.setItem(docStorageKey, JSON.stringify(mergedDoctors));
        if (tenantId === 'medicaciudad') {
          localStorage.setItem('hc_medicos_catalog_v1', JSON.stringify(mergedDoctors));
        }
      } catch {}

      try {
        doctorsBroadcastChannel?.postMessage({
          type: 'DOCTORS_UPDATED',
          tenantId,
          timestamp: Date.now(),
        });
      } catch {}

      try {
        await setDoc(doc(db, 'settings', firestoreDocId), { list: mergedDoctors }, { merge: true });
        void getAcheSwiftBridge().then((bridge) => {
          if (bridge?.db) {
            void setDoc(doc(bridge.db, 'settings', firestoreDocId), { list: mergedDoctors }, { merge: true }).catch(() => {});
          }
        });
      } catch (err) {
        console.warn('[useStaffDirectory] Error syncing hc_medicos_catalog:', err);
      }
    },
    [tenantId, doctorsBroadcastChannel],
  );

  // Setup cross-tab sync listener
  useEffect(() => {
    if (!broadcastChannel) return;
    const handleMessage = (event: MessageEvent) => {
      if (event.data?.type === 'STAFF_SYNC' && (!event.data.tenantId || event.data.tenantId === tenantId)) {
        const fresh = loadLocalStaff(tenantId);
        setStaff(fresh);
      }
    };
    broadcastChannel.addEventListener('message', handleMessage);
    return () => {
      broadcastChannel.removeEventListener('message', handleMessage);
    };
  }, [broadcastChannel, tenantId]);

  // Firestore real-time listener + fusión con catálogo de médicos (hc_medicos_catalog*)
  useEffect(() => {
    if (!enabled) {
      setStaff([]);
      setLoading(false);
      return;
    }

    let isSubscribed = true;
    const targetStaffCol = staffCollectionForTenant(tenantId);
    const doctorsDocId = getHospitalDoctorsFirestoreDocId(tenantId);
    doctorsCatalogRef.current = loadStoredHospitalDoctors(tenantId);
    setStaff(loadLocalStaff(tenantId));
    setLoading(true);

    const publishMerged = (baseStaff: StaffMember[]) => {
      if (!isSubscribed) return;
      const merged = mergeStaffAndDoctorsCatalog(baseStaff, doctorsCatalogRef.current);
      setStaff(merged);
      saveLocalStaff(merged, tenantId);
      setLoading(false);
    };

    let unsubStaff: (() => void) | null = null;
    let unsubDoctors: (() => void) | null = null;
    let unsubFallbackDoctors: (() => void) | null = null;

    try {
      unsubStaff = onSnapshot(
        collection(db, targetStaffCol),
        (snap) => {
          if (!isSubscribed) return;
          if (snap.empty) {
            const seedList =
              tenantId === 'medicaciudad' || tenantId === 'mediswift-flagship'
                ? DEFAULT_STAFF_MEMBERS
                : [];
            rawStaffRef.current = seedList;
            publishMerged(seedList);
            seedList.forEach((member) => {
              setDoc(doc(db, targetStaffCol, member.id), {
                ...member,
                updatedAt: serverTimestamp(),
              }).catch(() => {});
            });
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
            const cached = loadLocalStaff(tenantId);
            setStaff(cached);
            setLoading(false);
          }
        },
      );

      unsubDoctors = onSnapshot(
        doc(db, 'settings', doctorsDocId),
        (snap) => {
          if (!isSubscribed) return;
          if (snap.exists() && Array.isArray(snap.data()?.list)) {
            doctorsCatalogRef.current = snap.data().list as HospitalDoctor[];
            publishMerged(rawStaffRef.current);
          }
        },
        () => {},
      );

      if (tenantId === 'mediswift-flagship') {
        unsubFallbackDoctors = onSnapshot(
          doc(db, 'settings', 'hc_medicos_catalog'),
          (snap) => {
            if (!isSubscribed) return;
            if (snap.exists() && Array.isArray(snap.data()?.list) && snap.data().list.length > 0) {
              const baseDocs = snap.data().list as HospitalDoctor[];
              const seen = new Set(doctorsCatalogRef.current.map((d) => normalizePersonKey(d.nombre)));
              const combined = [...doctorsCatalogRef.current];
              for (const docItem of baseDocs) {
                if (docItem?.nombre && !seen.has(normalizePersonKey(docItem.nombre))) {
                  combined.push(docItem);
                }
              }
              doctorsCatalogRef.current = combined;
              publishMerged(rawStaffRef.current);
            }
          },
          () => {},
        );
      }
    } catch (err) {
      console.warn('[useStaffDirectory] Error connecting to Firestore:', err);
      const cached = loadLocalStaff(tenantId);
      setStaff(cached);
      setLoading(false);
    }

    return () => {
      isSubscribed = false;
      unsubStaff?.();
      unsubDoctors?.();
      unsubFallbackDoctors?.();
    };
  }, [enabled, tenantId]);

  // Add staff member
  const addStaff = useCallback(
    async (input: StaffMemberInput | Omit<StaffMember, 'id'>) => {
      const id = (input as { id?: string }).id || `staff-${crypto.randomUUID()}`;
      const now = new Date().toISOString();
      const targetStaffCol = staffCollectionForTenant(tenantId);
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
        saveLocalStaff(nextListForSync, tenantId);
        return nextListForSync;
      });

      notifyBroadcast('ADD_STAFF', newMember);

      try {
        await setDoc(doc(db, targetStaffCol, id), {
          ...newMember,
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
    [notifyBroadcast, tenantId, pushDoctorsCatalog],
  );

  // Update staff member
  const updateStaff = useCallback(
    async (id: string, patch: Partial<StaffMember>) => {
      const now = new Date().toISOString();
      const targetStaffCol = staffCollectionForTenant(tenantId);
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
        saveLocalStaff(next, tenantId);
        return next;
      });

      const resolvedMember = updatedHolder.member;
      notifyBroadcast('UPDATE_STAFF', { id, patch });

      try {
        await setDoc(
          doc(db, targetStaffCol, id),
          resolvedMember
            ? { ...resolvedMember, updatedAt: serverTimestamp() }
            : { ...patch, updatedAt: serverTimestamp() },
          { merge: true },
        );
      } catch (err) {
        console.warn('[useStaffDirectory] Firestore update failed:', err);
        try {
          await updateDoc(doc(db, targetStaffCol, id), {
            ...patch,
            updatedAt: serverTimestamp(),
          });
        } catch {}
      }

      if (resolvedMember && isMedicalStaffRole(resolvedMember.rol)) {
        void pushDoctorsCatalog(nextListForSync);
      }
    },
    [notifyBroadcast, tenantId, pushDoctorsCatalog],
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
      const targetStaffCol = staffCollectionForTenant(tenantId);
      const removed = staff.find((s) => s.id === id);
      let nextList: StaffMember[] = [];

      setStaff((prev) => {
        nextList = prev.filter((s) => s.id !== id);
        saveLocalStaff(nextList, tenantId);
        return nextList;
      });

      notifyBroadcast('DELETE_STAFF', { id });

      try {
        await deleteDoc(doc(db, targetStaffCol, id));
      } catch (err) {
        console.warn('[useStaffDirectory] Firestore deleteDoc failed:', err);
      }

      if (removed && isMedicalStaffRole(removed.rol)) {
        // Remover también del catálogo de médicos sincronizado
        doctorsCatalogRef.current = doctorsCatalogRef.current.filter(
          (d) =>
            d.id !== removed.id &&
            normalizePersonKey(d.nombre) !== normalizePersonKey(removed.nombre),
        );
        void pushDoctorsCatalog(nextList);
      }
    },
    [notifyBroadcast, tenantId, staff, pushDoctorsCatalog],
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

  // Reset to default seed
  const resetStaffToDefaults = useCallback(async () => {
    const targetStaffCol = staffCollectionForTenant(tenantId);
    const defaults = tenantId === 'medicaciudad' ? DEFAULT_STAFF_MEMBERS : [];
    setStaff(defaults);
    saveLocalStaff(defaults, tenantId);
    notifyBroadcast('RESET_STAFF', defaults);
    for (const member of defaults) {
      try {
        await setDoc(doc(db, targetStaffCol, member.id), {
          ...member,
          updatedAt: serverTimestamp(),
        });
      } catch {
        // Ignore offline errors
      }
    }
  }, [notifyBroadcast, tenantId]);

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
