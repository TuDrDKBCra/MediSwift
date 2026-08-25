import { useCallback, useEffect, useMemo, useState } from 'react';
import { collection, doc, onSnapshot, setDoc, updateDoc, deleteDoc, serverTimestamp } from 'firebase/firestore';
import { db } from '../lib/firebase';
import type { UserRole } from '../types/auth';
import type { StaffMember, StaffMemberInput, StaffRole } from '../types/staff';
import {
  DEFAULT_STAFF_MEMBERS,
  normalizeStaffMember,
  mapStaffRoleToUserRole,
} from '../types/staff';

export const STAFF_STORAGE_KEY = 'mediswift_staff_directory_v2';
export const STAFF_CHANNEL_NAME = 'mediswift_staff_sync';

export { DEFAULT_STAFF_MEMBERS, normalizeStaffMember };

function loadLocalStaff(): StaffMember[] {
  try {
    const raw = localStorage.getItem(STAFF_STORAGE_KEY);
    if (!raw) return DEFAULT_STAFF_MEMBERS;
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed) && parsed.length > 0) {
      return parsed.map(normalizeStaffMember);
    }
  } catch (err) {
    console.warn('[useStaffDirectory] Error reading LocalStorage staff:', err);
  }
  return DEFAULT_STAFF_MEMBERS;
}

function saveLocalStaff(staffList: StaffMember[]) {
  try {
    localStorage.setItem(STAFF_STORAGE_KEY, JSON.stringify(staffList));
  } catch (err) {
    console.warn('[useStaffDirectory] Error saving to LocalStorage:', err);
  }
}

export function useStaffDirectory(enabled: boolean) {
  const [staff, setStaff] = useState<StaffMember[]>(() => (enabled ? loadLocalStaff() : []));
  const [loading, setLoading] = useState(true);

  // BroadcastChannel for instant cross-tab / cross-window synchronization
  const broadcastChannel = useMemo(() => {
    if (typeof window === 'undefined' || typeof window.BroadcastChannel === 'undefined') return null;
    try {
      return new BroadcastChannel(STAFF_CHANNEL_NAME);
    } catch {
      return null;
    }
  }, []);

  const notifyBroadcast = useCallback(
    (action: string, payload?: any) => {
      if (broadcastChannel) {
        try {
          broadcastChannel.postMessage({ type: 'STAFF_SYNC', action, payload, timestamp: Date.now() });
        } catch (err) {
          console.warn('[useStaffDirectory] BroadcastChannel postMessage failed:', err);
        }
      }
    },
    [broadcastChannel],
  );

  // Setup cross-tab sync listener
  useEffect(() => {
    if (!broadcastChannel) return;
    const handleMessage = (event: MessageEvent) => {
      if (event.data?.type === 'STAFF_SYNC') {
        const fresh = loadLocalStaff();
        setStaff(fresh);
      }
    };
    broadcastChannel.addEventListener('message', handleMessage);
    return () => {
      broadcastChannel.removeEventListener('message', handleMessage);
    };
  }, [broadcastChannel]);

  // Firestore real-time listener + LocalStorage fallback & auto-seeding
  useEffect(() => {
    if (!enabled) {
      setStaff([]);
      setLoading(false);
      return;
    }

    let isSubscribed = true;

    try {
      const unsub = onSnapshot(
        collection(db, 'staff'),
        (snap) => {
          if (!isSubscribed) return;
          if (snap.empty) {
            // Auto-seed default staff if Firestore collection is empty
            const seedList = loadLocalStaff();
            setStaff(seedList);
            saveLocalStaff(seedList);
            // Optionally persist seed records to Firestore in background
            seedList.forEach((member) => {
              setDoc(doc(db, 'staff', member.id), {
                ...member,
                updatedAt: serverTimestamp(),
              }).catch(() => {});
            });
            setLoading(false);
            return;
          }

          const list: StaffMember[] = [];
          snap.forEach((d) => {
            const data = d.data();
            list.push(normalizeStaffMember({ id: d.id, ...data }));
          });

          list.sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));
          setStaff(list);
          saveLocalStaff(list);
          setLoading(false);
        },
        (error) => {
          console.warn('[useStaffDirectory] Firestore onSnapshot fallback to local storage:', error);
          if (isSubscribed) {
            const cached = loadLocalStaff();
            setStaff(cached);
            setLoading(false);
          }
        },
      );

      return () => {
        isSubscribed = false;
        unsub();
      };
    } catch (err) {
      console.warn('[useStaffDirectory] Error connecting to Firestore:', err);
      const cached = loadLocalStaff();
      setStaff(cached);
      setLoading(false);
    }
  }, [enabled]);

  // Add staff member
  const addStaff = useCallback(
    async (input: StaffMemberInput | Omit<StaffMember, 'id'>) => {
      const id = (input as any).id || `staff-${crypto.randomUUID()}`;
      const now = new Date().toISOString();
      const newMember = normalizeStaffMember({
        ...input,
        id,
        createdAt: now,
        updatedAt: now,
      });

      // 1. Optimistic local state update
      setStaff((prev) => {
        const next = [...prev.filter((s) => s.id !== id), newMember].sort((a, b) =>
          a.nombre.localeCompare(b.nombre, 'es'),
        );
        saveLocalStaff(next);
        return next;
      });

      // 2. Broadcast sync
      notifyBroadcast('ADD_STAFF', newMember);

      // 3. Firestore persistence
      try {
        await setDoc(doc(db, 'staff', id), {
          ...newMember,
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        console.warn('[useStaffDirectory] Firestore setDoc failed (offline mode):', err);
      }

      return id;
    },
    [notifyBroadcast],
  );

  // Update staff member
  const updateStaff = useCallback(
    async (id: string, patch: Partial<StaffMember>) => {
      const now = new Date().toISOString();

      // 1. Optimistic local update
      setStaff((prev) => {
        const index = prev.findIndex((s) => s.id === id);
        if (index === -1) return prev;
        const updated = normalizeStaffMember({
          ...prev[index],
          ...patch,
          id,
          updatedAt: now,
        });
        const next = [...prev];
        next[index] = updated;
        next.sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));
        saveLocalStaff(next);
        return next;
      });

      // 2. Broadcast sync
      notifyBroadcast('UPDATE_STAFF', { id, patch });

      // 3. Firestore persistence
      try {
        await updateDoc(doc(db, 'staff', id), {
          ...patch,
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        console.warn('[useStaffDirectory] Firestore updateDoc failed:', err);
      }
    },
    [notifyBroadcast],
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
      // 1. Optimistic local removal
      setStaff((prev) => {
        const next = prev.filter((s) => s.id !== id);
        saveLocalStaff(next);
        return next;
      });

      // 2. Broadcast sync
      notifyBroadcast('DELETE_STAFF', { id });

      // 3. Firestore delete
      try {
        await deleteDoc(doc(db, 'staff', id));
      } catch (err) {
        console.warn('[useStaffDirectory] Firestore deleteDoc failed:', err);
      }
    },
    [notifyBroadcast],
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
    setStaff(DEFAULT_STAFF_MEMBERS);
    saveLocalStaff(DEFAULT_STAFF_MEMBERS);
    notifyBroadcast('RESET_STAFF', DEFAULT_STAFF_MEMBERS);
    for (const member of DEFAULT_STAFF_MEMBERS) {
      try {
        await setDoc(doc(db, 'staff', member.id), {
          ...member,
          updatedAt: serverTimestamp(),
        });
      } catch {
        // Ignore offline errors
      }
    }
  }, [notifyBroadcast]);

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
