import { useEffect, useState, useCallback } from 'react';
import { collection, doc, setDoc, onSnapshot, deleteDoc, serverTimestamp } from 'firebase/firestore';
import type { User } from 'firebase/auth';
import { db } from '../lib/firebase';
import type { Patient } from '../types';
import type { SessionIdentity } from '../types/comms';
import type { UserProfile } from '../types/auth';
import { firestoreErrorMessage, stripUndefined } from '../utils/firestore';
import { AcheSwiftSyncService } from '../services/acheSwiftSyncService';

const PRIORITY_ORDER = { Rojo: 1, Amarillo: 2, Verde: 3 } as const;

function sortPatients(list: Patient[]): Patient[] {
  return [...list].sort((a, b) => {
    const pa = PRIORITY_ORDER[a.prioridad] ?? 4;
    const pb = PRIORITY_ORDER[b.prioridad] ?? 4;
    if (pa !== pb) return pa - pb;
    return new Date(b.fechaIngreso).getTime() - new Date(a.fechaIngreso).getTime();
  });
}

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
    const unsubSnapshot = onSnapshot(
      collection(db, 'patients'),
      (snapshot) => {
        const list: Patient[] = [];
        snapshot.forEach((d) => list.push({ id: d.id, ...d.data() } as Patient));
        setPatients(sortPatients(list));
        setSyncError(null);
        setLoading(false);
      },
      (err) => {
        console.error('Firestore patients:', err);
        setSyncError(
          firestoreErrorMessage(
            err,
            'No se pudo leer pacientes. Verifique las reglas de Firestore y la base de datos.',
          ),
        );
        setLoading(false);
      },
    );

    // Iniciar el listener global de fondo para Ache-Swift
    const unsubGlobalSync = AcheSwiftSyncService.startGlobalSyncListener(db, (updatedPatient) => {
      setPatients((prev) => {
        const idx = prev.findIndex((p) => p.id === updatedPatient.id);
        if (idx < 0) {
          return sortPatients([...prev, updatedPatient]);
        }
        const next = [...prev];
        next[idx] = { ...next[idx], ...updatedPatient };
        return sortPatients(next);
      });
    });

    return () => {
      unsubSnapshot();
      unsubGlobalSync();
    };
  }, [user]);

  const savePatient = useCallback(
    async (
      updatedPatient: Partial<Patient> & { id: string },
      audit?: { profile: UserProfile; identity: SessionIdentity | null },
    ) => {
      if (!user) throw new Error('Sin sesión activa. Vuelva a iniciar sesión.');
      if (!updatedPatient.id?.trim()) throw new Error('Paciente sin identificador.');

      const auditFields = audit
        ? {
            lastModifiedBy: audit.identity?.staffNombre ?? audit.profile.nombre,
            lastModifiedStaffId: audit.identity?.staffId ?? null,
            lastModifiedUid: user.uid,
            lastModifiedRole: audit.profile.role,
            lastModifiedAt: new Date().toISOString(),
          }
        : {};

      const rev = Date.now();
      const payload = stripUndefined({
        ...updatedPatient,
        ...auditFields,
        rev,
        updatedAt: serverTimestamp(),
      } as Record<string, unknown>);

      try {
        await setDoc(doc(db, 'patients', updatedPatient.id), payload, { merge: true });
        
        // Sincronización continua de base de datos con Ache-Swift (hc_pacientes_global)
        const fullMerged = {
          ...updatedPatient,
          ...auditFields,
          rev,
        } as Patient;
        AcheSwiftSyncService.syncPatientToAcheSwiftCloud(db, fullMerged, rev);
        AcheSwiftSyncService.broadcastPatientToAcheSwift(fullMerged, rev);
      } catch (err) {
        console.error('savePatient failed:', err);
        throw new Error(firestoreErrorMessage(err));
      }

      // Actualización optimista: la UI refleja el guardado de inmediato
      // (onSnapshot confirmará/refinará en cuanto llegue del servidor).
      setPatients((prev) => {
        const idx = prev.findIndex((p) => p.id === updatedPatient.id);
        if (idx < 0) {
          return sortPatients([...prev, { ...(updatedPatient as Patient), ...auditFields, rev }]);
        }
        const next = [...prev];
        next[idx] = {
          ...next[idx],
          ...updatedPatient,
          ...auditFields,
          rev,
        } as Patient;
        return sortPatients(next);
      });
    },
    [user],
  );

  const deletePatient = useCallback(
    async (patientId: string) => {
      if (!user) throw new Error('Sin sesión activa');
      try {
        await deleteDoc(doc(db, 'patients', patientId));
      } catch (err) {
        throw new Error(firestoreErrorMessage(err, 'Error al eliminar paciente'));
      }
      setPatients((prev) => prev.filter((p) => p.id !== patientId));
    },
    [user],
  );

  return { patients, loading, syncError, savePatient, deletePatient };
}
