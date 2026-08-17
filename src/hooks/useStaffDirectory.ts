import { useCallback, useEffect, useState } from 'react';
import { collection, doc, onSnapshot, setDoc, updateDoc, serverTimestamp } from 'firebase/firestore';
import { db } from '../lib/firebase';
import type { UserRole } from '../types/auth';
import type { StaffMember } from '../types/comms';

export function useStaffDirectory(enabled: boolean) {
  const [staff, setStaff] = useState<StaffMember[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!enabled) {
      setStaff([]);
      setLoading(false);
      return;
    }
    const unsub = onSnapshot(
      collection(db, 'staff'),
      (snap) => {
        const list: StaffMember[] = [];
        snap.forEach((d) => list.push({ id: d.id, ...d.data() } as StaffMember));
        list.sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));
        setStaff(list);
        setLoading(false);
      },
      () => setLoading(false),
    );
    return unsub;
  }, [enabled]);

  const addStaff = useCallback(async (data: Omit<StaffMember, 'id'>) => {
    const id = crypto.randomUUID();
    await setDoc(doc(db, 'staff', id), { ...data, id, updatedAt: serverTimestamp() });
    return id;
  }, []);

  const updateStaff = useCallback(async (id: string, patch: Partial<StaffMember>) => {
    await updateDoc(doc(db, 'staff', id), { ...patch, updatedAt: serverTimestamp() });
  }, []);

  const staffForRole = useCallback(
    (role: UserRole) => staff.filter((s) => s.activo && s.role === role),
    [staff],
  );

  const setStaffPin = useCallback(async (staffId: string, pinHash: string) => {
    await updateDoc(doc(db, 'staff', staffId), { pinHash, updatedAt: serverTimestamp() });
  }, []);

  return { staff, loading, addStaff, updateStaff, setStaffPin, staffForRole };
}