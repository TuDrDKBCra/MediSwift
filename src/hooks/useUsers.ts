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
import { tenantDatabaseBridge } from '../services/tenantDatabaseBridge';
import { normalizeInstitutionId } from '../services/tenantStorage';
import { tenantService } from '../services/tenantService';

function toFirestoreProfile(data: UserProfileInput, fallbackInstitutionId?: string) {
  const medical = requiresCedulaProfesional(data.role);
  const resolvedInstitutionId = normalizeInstitutionId(
    data.institutionId || fallbackInstitutionId || tenantService.getActiveTenant().id,
  );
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
    institutionId: resolvedInstitutionId,
    tenantId: resolvedInstitutionId,
  });
}

export function useUsers(enabled: boolean, institutionId?: string) {
  const activeInstitutionId = normalizeInstitutionId(institutionId || tenantService.getActiveTenant().id);
  const [users, setUsers] = useState<UserProfile[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!enabled) {
      setUsers([]);
      setLoading(false);
      return;
    }

    const employeesColPath = tenantDatabaseBridge.getInstitutionCollectionPath('employees', activeInstitutionId);
    const unsub = onSnapshot(
      collection(db, employeesColPath),
      (snap) => {
        const list: UserProfile[] = [];
        snap.forEach((d) => {
          const data = d.data() as UserProfile;
          list.push({
            ...data,
            uid: d.id,
            institutionId: activeInstitutionId,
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
  }, [enabled, activeInstitutionId]);

  const createUser = useCallback(
    async (data: {
      username?: string;
      email?: string;
      password: string;
    } & UserProfileInput) => {
      const targetInstId = normalizeInstitutionId(data.institutionId || activeInstitutionId);
      const employeesColPath = tenantDatabaseBridge.getInstitutionCollectionPath('employees', targetInstId);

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
          doc(db, employeesColPath, uid),
          {
            ...toFirestoreProfile({ ...data, username, activo: true, institutionId: targetInstId }, targetInstId),
            uid,
            email,
            username,
            institutionId: targetInstId,
            tenantId: targetInstId,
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
    [activeInstitutionId],
  );

  const updateUser = useCallback(async (uid: string, patch: Partial<UserProfile>) => {
    const employeesColPath = tenantDatabaseBridge.getInstitutionCollectionPath('employees', activeInstitutionId);
    await updateDoc(doc(db, employeesColPath, uid), { ...patch, updatedAt: serverTimestamp() });
  }, [activeInstitutionId]);

  const editUserProfile = useCallback(async (uid: string, data: UserProfileInput) => {
    const targetInstId = normalizeInstitutionId(data.institutionId || activeInstitutionId);
    const employeesColPath = tenantDatabaseBridge.getInstitutionCollectionPath('employees', targetInstId);
    await updateDoc(doc(db, employeesColPath, uid), {
      ...toFirestoreProfile(data, targetInstId),
      updatedAt: serverTimestamp(),
    });
  }, [activeInstitutionId]);

  const deleteUser = useCallback(async (uid: string) => {
    const employeesColPath = tenantDatabaseBridge.getInstitutionCollectionPath('employees', activeInstitutionId);
    await deleteDoc(doc(db, employeesColPath, uid));
  }, [activeInstitutionId]);

  return { users, loading, createUser, updateUser, editUserProfile, deleteUser };
}
