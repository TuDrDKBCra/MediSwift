import { useEffect, useState, useCallback } from 'react';
import { collection, doc, setDoc, onSnapshot, deleteDoc, serverTimestamp } from 'firebase/firestore';
import type { User } from 'firebase/auth';
import { db } from '../lib/firebase';
import type { Patient } from '../types';

const PRIORITY_ORDER = { Rojo: 1, Amarillo: 2, Verde: 3 } as const;

export function usePatients(user: User | null) {
  const [patients, setPatients] = useState<Patient[]>([]);
  const [loading, setLoading] = useState(true);
  const [syncError, setSyncError] = useState<string | null>(null);

  useEffect(() => {
    if (!user) {
      setPatients([]);
      setLoading(false);
      return;
    }

    setLoading(true);
    const unsub = onSnapshot(
      collection(db, 'patients'),
      (snapshot) => {
        const list: Patient[] = [];
        snapshot.forEach((d) => list.push({ id: d.id, ...d.data() } as Patient));
        list.sort((a, b) => {
          const pa = PRIORITY_ORDER[a.prioridad] ?? 4;
          const pb = PRIORITY_ORDER[b.prioridad] ?? 4;
          if (pa !== pb) return pa - pb;
          return new Date(b.fechaIngreso).getTime() - new Date(a.fechaIngreso).getTime();
        });
        setPatients(list);
        setSyncError(null);
        setLoading(false);
      },
      (err) => {
        console.error('Firestore patients:', err);
        setSyncError(
          'No se pudo leer pacientes. Verifica las reglas de Firestore y que la base de datos esté creada.'
        );
        setLoading(false);
      }
    );

    return unsub;
  }, [user]);

  const savePatient = useCallback(
    async (updatedPatient: Partial<Patient> & { id: string }) => {
      if (!user) throw new Error('Sin sesión activa');
      await setDoc(
        doc(db, 'patients', updatedPatient.id),
        { ...updatedPatient, updatedAt: serverTimestamp() },
        { merge: true }
      );
    },
    [user]
  );

  const deletePatient = useCallback(
    async (patientId: string) => {
      if (!user) throw new Error('Sin sesión activa');
      await deleteDoc(doc(db, 'patients', patientId));
    },
    [user]
  );

  return { patients, loading, syncError, savePatient, deletePatient };
}