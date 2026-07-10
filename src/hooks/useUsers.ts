import { useCallback, useEffect, useState } from 'react';
import {
  collection,
  doc,
  onSnapshot,
  setDoc,
  updateDoc,
  serverTimestamp,
} from 'firebase/firestore';
import { initializeApp, deleteApp } from 'firebase/app';
import { getAuth, createUserWithEmailAndPassword } from 'firebase/auth';
import { db, firebaseConfig } from '../lib/firebase';
import type { UserProfile, UserRole } from '../types/auth';

export function useUsers(enabled: boolean) {
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!enabled) {
      setUsers([]);
      setLoading(false);
      return;
    }

    const unsub = onSnapshot(
      collection(db, 'users'),
      (snap) => {
        const list: UserProfile[] = [];
        snap.forEach((d) => list.push({ uid: d.id, ...d.data() } as UserProfile));
        list.sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));
        setUsers(list);
        setLoading(false);
      },
      () => setLoading(false),
    );

    return unsub;
  }, [enabled]);

  const createUser = useCallback(
    async (data: { email: string; password: string; nombre: string; role: UserRole; especialidad?: string }) => {
      const secondary = initializeApp(firebaseConfig, `Secondary-${Date.now()}`);
      const secondaryAuth = getAuth(secondary);

      try {
        const cred = await createUserWithEmailAndPassword(secondaryAuth, data.email.trim(), data.password);
        await setDoc(doc(db, 'users', cred.user.uid), {
          uid: cred.user.uid,
          email: data.email.trim().toLowerCase(),
          nombre: data.nombre.trim(),
          role: data.role,
          especialidad: data.especialidad?.trim() || null,
          activo: true,
          createdAt: new Date().toISOString(),
          updatedAt: serverTimestamp(),
        });
        return cred.user.uid;
      } finally {
        await deleteApp(secondary);
      }
    },
    [],
  );

  const updateUser = useCallback(async (uid: string, patch: Partial<UserProfile>) => {
    await updateDoc(doc(db, 'users', uid), { ...patch, updatedAt: serverTimestamp() });
  }, []);

  return { users, loading, createUser, updateUser };
}