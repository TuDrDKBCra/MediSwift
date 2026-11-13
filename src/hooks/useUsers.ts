import { assertNotDemo } from '../lib/demoSession';
import { useCallback, useEffect, useState } from 'react';
import {
  collection,
  doc,
  deleteDoc,
  onSnapshot,
  setDoc,
  updateDoc,
  serverTimestamp,
} from 'firebase/firestore';
import { initializeApp, deleteApp } from 'firebase/app';
import { getAuth, createUserWithEmailAndPassword, signInWithEmailAndPassword, setPersistence, inMemoryPersistence } from 'firebase/auth';
import { db, firebaseConfig } from '../lib/firebase';
import type { UserProfile, UserProfileInput } from '../types/auth';
import { requiresCedulaProfesional } from '../constants/permissions';
import {
  assertInstitutionalEmail,
  usernameToInstitutionalEmail,
  emailToUsername,
} from '../constants/institution';
import { stripUndefined } from '../utils/firestore';

function toFirestoreProfile(data: UserProfileInput) {
  const medical = requiresCedulaProfesional(data.role);
  return stripUndefined({
    username: data.username ? data.username.trim().toLowerCase() : null,
    nombre: data.nombre.trim(),
    role: data.role,
    especialidad: medical ? data.especialidad?.trim() || null : null,
    cedulaProfesional: medical ? data.cedulaProfesional?.trim() || null : null,
    telefono: data.telefono?.trim() || null,
    area: data.area?.trim() || null,
    activo: data.activo,
    canDeleteStaff: !!data.canDeleteStaff,
    canDeletePatient: !!data.canDeletePatient,
    canAssignDoctor: !!data.canAssignDoctor,
  });
}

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
        snap.forEach((d) => {
          const data = d.data() as UserProfile;
          list.push({
            ...data,
            uid: d.id,
            username: data.username || emailToUsername(data.email || ''),
            canDeleteStaff: data.role === 'administradora' ? true : !!data.canDeleteStaff,
          });
        });
        list.sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));
        setUsers(list);
        setLoading(false);
      },
      () => setLoading(false),
    );

    return unsub;
  }, [enabled]);

  const createUser = useCallback(
    async (data: {
      username?: string;
      email?: string;
      password: string;
    } & UserProfileInput) => {
      assertNotDemo('users.create');
      const secondary = initializeApp(firebaseConfig, `Secondary-${Date.now()}`);
      const secondaryAuth = getAuth(secondary);
      await setPersistence(secondaryAuth, inMemoryPersistence);

      const rawIdentifier = data.username || data.email || '';
      const email = assertInstitutionalEmail(usernameToInstitutionalEmail(rawIdentifier));
      const username = data.username?.trim().toLowerCase() || emailToUsername(email);

      try {
        let uid = '';
        try {
          const cred = await createUserWithEmailAndPassword(secondaryAuth, email, data.password);
          uid = cred.user.uid;
        } catch (err: unknown) {
          const code = (err as { code?: string }).code;
          if (code === 'auth/email-already-in-use') {
            try {
              const signinCred = await signInWithEmailAndPassword(secondaryAuth, email, data.password);
              uid = signinCred.user.uid;
            } catch {
              throw new Error('Ese nombre de usuario ya está registrado en el sistema. Ingrese con la contraseña correcta o seleccione otro nombre.');
            }
          } else {
            throw err;
          }
        }

        await setDoc(
          doc(db, 'users', uid),
          {
            ...toFirestoreProfile({ ...data, username, activo: true }),
            uid,
            email,
            username,
            createdAt: new Date().toISOString(),
            updatedAt: serverTimestamp(),
          },
          { merge: true },
        );
        return uid;
      } finally {
        await deleteApp(secondary);
      }
    },
    [],
  );

  const updateUser = useCallback(async (uid: string, patch: Partial<UserProfile>) => {
    assertNotDemo('users.update');
    await updateDoc(doc(db, 'users', uid), { ...patch, updatedAt: serverTimestamp() });
  }, []);

  const editUserProfile = useCallback(async (uid: string, data: UserProfileInput) => {
    assertNotDemo('users.edit');
    await updateDoc(doc(db, 'users', uid), {
      ...toFirestoreProfile(data),
      updatedAt: serverTimestamp(),
    });
  }, []);

  const deleteUser = useCallback(async (uid: string) => {
    assertNotDemo('users.delete');
    await deleteDoc(doc(db, 'users', uid));
  }, []);

  return { users, loading, createUser, updateUser, editUserProfile, deleteUser };
}