import { useEffect, useState, useCallback, useRef } from 'react';
import { collection, doc, setDoc, onSnapshot, deleteDoc, writeBatch, serverTimestamp } from 'firebase/firestore';
import type { User } from 'firebase/auth';
import { db } from '../lib/firebase';
import type { Patient } from '../types';
import type { SessionIdentity } from '../types/comms';
import type { UserProfile } from '../types/auth';
import { firestoreErrorMessage, stripUndefined } from '../utils/firestore';
import { AcheSwiftSyncService } from '../services/acheSwiftSyncService';
import { acheSwiftToMediSwiftPatient, mediSwiftToAcheSwiftFormData, type AcheSwiftFormData } from '../utils/acheSwiftAdapter';

const PRIORITY_ORDER = { Rojo: 1, Amarillo: 2, Verde: 3 } as const;

function sortPatients(list: Patient[]): Patient[] {
  const map = new Map<string, Patient>();
  // Deduplicar por ID conservando la versión más reciente
  for (const p of list) {
    if (!p.id) continue;
    const existing = map.get(p.id);
    if (!existing || (p.rev ?? 0) >= (existing.rev ?? 0)) {
      map.set(p.id, p);
    }
  }

  return Array.from(map.values()).sort((a, b) => {
    const pa = PRIORITY_ORDER[a.prioridad] ?? 4;
    const pb = PRIORITY_ORDER[b.prioridad] ?? 4;
    if (pa !== pb) return pa - pb;
    const getTime = (val: unknown): number => {
      if (!val) return 0;
      if (typeof val === 'string' || typeof val === 'number') return new Date(val).getTime();
      if (val instanceof Date) return val.getTime();
      return 0;
    };
    return getTime(b.fechaIngreso || b.lastModifiedAt) - getTime(a.fechaIngreso || a.lastModifiedAt);
  });
}

function syncPatientToLocalStorageHistorial(patient: Patient, rev?: number) {
  try {
    const asData = mediSwiftToAcheSwiftFormData(patient);
    const id = patient.id;
    const entry = {
      id: id,
      fecha: patient.fechaIngreso ? String(patient.fechaIngreso).slice(0, 10) : new Date().toISOString().slice(0, 10),
      nombre: patient.nombre,
      edad: String(patient.edad ?? ''),
      genero: patient.sexo === 'M' ? 'Masculino' : patient.sexo === 'F' ? 'Femenino' : '',
      aseguradora: patient.aseguradora || 'Particular',
      dx: patient.diagnostico || patient.historiaClinicaNom004?.diagnostico || '',
      tipo: 'HC',
      patientKey: (patient.nombre || '').trim().toLowerCase(),
      data: asData,
      estado: patient.estado || 'en_consulta',
      rev: rev ?? patient.rev ?? Date.now(),
      guardado_local: new Date().toISOString(),
      papelera: false,
    };

    ['hc_historial', 'hc_historial_v1'].forEach((k) => {
      const raw = localStorage.getItem(k);
      let list: Record<string, unknown>[] = [];
      if (raw) {
        try { list = JSON.parse(raw) || []; } catch (e) {}
      }
      list = list.filter((item) => String(item.id) !== String(id));
      list.unshift(entry);
      if (list.length > 400) list = list.slice(0, 400);
      localStorage.setItem(k, JSON.stringify(list));
    });
  } catch (e) {
    console.warn('syncPatientToLocalStorageHistorial error', e);
  }
}

export function usePatients(user: User | null) {
  const [patients, setPatients] = useState<Patient[]>([]);
  const [loading, setLoading] = useState(true);
  const [syncError, setSyncError] = useState<string | null>(null);
  const patientMapRef = useRef<Map<string, Patient>>(new Map());

  useEffect(() => {
    if (!user) {
      setPatients([]);
      setLoading(false);
      return;
    }

    setLoading(true);

    // 0. Cargar y combinar inicialmente cualquier paciente guardado en localStorage de Ache-Swift
    try {
      ['hc_historial', 'hc_historial_v1', 'mediswift_patients', 'cola_recepcion'].forEach((k) => {
        const stored = localStorage.getItem(k);
        if (stored) {
          try {
            const arr = JSON.parse(stored);
            if (Array.isArray(arr)) {
              arr.forEach((item: Record<string, unknown>) => {
                if (item && (item.id || item.folio)) {
                  const id = String(item.id || item.folio);
                  const asData = { ...item, ...((item.data as Record<string, unknown>) || {}) } as AcheSwiftFormData;
                  asData.id = id;
                  if (item.paciente && !asData.nombre) asData.nombre = String(item.paciente);
                  const existing = patientMapRef.current.get(id);
                  const converted = acheSwiftToMediSwiftPatient(asData, existing);
                  converted.id = id;
                  patientMapRef.current.set(id, converted);
                }
              });
            }
          } catch (e) {}
        }
      });
      setPatients(sortPatients(Array.from(patientMapRef.current.values())));
    } catch (e) {}

    // 1. Escuchar la colección principal /patients
    const unsubPatients = onSnapshot(
      collection(db, 'patients'),
      (snapshot) => {
        snapshot.forEach((d) => {
          patientMapRef.current.set(d.id, { id: d.id, ...d.data() } as Patient);
        });
        setPatients(sortPatients(Array.from(patientMapRef.current.values())));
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

    // 2. Escuchar en tiempo real la colección de Ache-Swift /hc_pacientes_global
    const unsubHcGlobal = onSnapshot(
      collection(db, 'hc_pacientes_global'),
      (snapshot) => {
        let changed = false;
        snapshot.forEach((d) => {
          const raw = d.data() as Record<string, unknown>;
          const asData = { ...raw, ...((raw.data as Record<string, unknown>) || {}) } as AcheSwiftFormData;
          const patientId = d.id;
          asData.id = patientId;
          const existing = patientMapRef.current.get(patientId);
          
          const acheRev = Number(raw.rev) || 0;
          const existingRev = Number(existing?.rev) || 0;
          if (!existing || acheRev >= existingRev) {
            const converted = acheSwiftToMediSwiftPatient(asData, existing);
            converted.id = patientId;
            patientMapRef.current.set(patientId, converted);
            changed = true;
          }
        });
        if (changed) {
          setPatients(sortPatients(Array.from(patientMapRef.current.values())));
        }
      },
      (err) => {
        console.warn('Firestore hc_pacientes_global listener:', err);
      },
    );

    // 3. Escuchar en tiempo real la colección /cola_recepcion
    const unsubCola = onSnapshot(
      collection(db, 'cola_recepcion'),
      (snapshot) => {
        let changed = false;
        snapshot.forEach((d) => {
          const raw = d.data() as Record<string, unknown>;
          const asData = { ...raw, ...((raw.data as Record<string, unknown>) || {}) } as AcheSwiftFormData;
          const patientId = d.id;
          asData.id = patientId;
          if (raw.paciente && !asData.nombre) asData.nombre = String(raw.paciente);
          const existing = patientMapRef.current.get(patientId);
          if (!existing) {
            const converted = acheSwiftToMediSwiftPatient(asData, existing);
            converted.id = patientId;
            patientMapRef.current.set(patientId, converted);
            changed = true;
          }
        });
        if (changed) {
          setPatients(sortPatients(Array.from(patientMapRef.current.values())));
        }
      },
      (err) => {
        console.warn('Firestore cola_recepcion listener:', err);
      },
    );

    // 4. Iniciar el listener global de BroadcastChannel para Ache-Swift
    const unsubGlobalSync = AcheSwiftSyncService.startGlobalSyncListener(db, (updatedPatient) => {
      patientMapRef.current.set(updatedPatient.id, updatedPatient);
      setPatients(sortPatients(Array.from(patientMapRef.current.values())));
    });

    return () => {
      unsubPatients();
      unsubHcGlobal();
      unsubCola();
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
        
        // Sincronización continua de base de datos con Ache-Swift (hc_pacientes_global y localStorage)
        const fullMerged = {
          ...patientMapRef.current.get(updatedPatient.id),
          ...updatedPatient,
          ...auditFields,
          rev,
        } as Patient;
        AcheSwiftSyncService.syncPatientToAcheSwiftCloud(db, fullMerged, rev);
        AcheSwiftSyncService.broadcastPatientToAcheSwift(fullMerged, rev);
        syncPatientToLocalStorageHistorial(fullMerged, rev);
      } catch (err) {
        console.error('savePatient failed:', err);
        throw new Error(firestoreErrorMessage(err));
      }

      // Actualización optimista
      setPatients((prev) => {
        const next = prev.map((p) => (p.id === updatedPatient.id ? { ...p, ...updatedPatient, rev } : p));
        return sortPatients(next);
      });
    },
    [user],
  );

  const deletePatient = useCallback(
    async (id: string) => {
      if (!user) throw new Error('Sin sesión activa. Vuelva a iniciar sesión.');
      try {
        await deleteDoc(doc(db, 'patients', id));
        try {
          await deleteDoc(doc(db, 'hc_pacientes_global', id));
        } catch (e) {}
        try {
          await deleteDoc(doc(db, 'cola_recepcion', id));
        } catch (e) {}
        ['hc_historial', 'hc_historial_v1'].forEach((k) => {
          try {
            const raw = localStorage.getItem(k);
            if (raw) {
              const list = (JSON.parse(raw) as { id: string }[]).filter((x) => String(x.id) !== String(id));
              localStorage.setItem(k, JSON.stringify(list));
            }
          } catch (e) {}
        });
        patientMapRef.current.delete(id);
        setPatients((prev) => prev.filter((p) => p.id !== id));
      } catch (err) {
        console.error('deletePatient failed:', err);
        throw new Error(firestoreErrorMessage(err));
      }
    },
    [user],
  );

  const deletePatientsBulk = useCallback(
    async (ids: string[]) => {
      if (!user) throw new Error('Sin sesión activa. Vuelva a iniciar sesión.');
      if (!ids || ids.length === 0) return;

      // Firestore limita los batches a 500 operaciones
      const BATCH_SIZE = 250;
      for (let i = 0; i < ids.length; i += BATCH_SIZE) {
        const chunk = ids.slice(i, i + BATCH_SIZE);
        const batch = writeBatch(db);
        for (const id of chunk) {
          batch.delete(doc(db, 'patients', id));
          batch.delete(doc(db, 'hc_pacientes_global', id));
          batch.delete(doc(db, 'cola_recepcion', id));
        }
        await batch.commit();
      }

      ['hc_historial', 'hc_historial_v1'].forEach((k) => {
        try {
          const raw = localStorage.getItem(k);
          if (raw) {
            const list = (JSON.parse(raw) as { id: string }[]).filter((x) => !ids.includes(String(x.id)));
            localStorage.setItem(k, JSON.stringify(list));
          }
        } catch (e) {}
      });

      ids.forEach((id) => patientMapRef.current.delete(id));
      setPatients((prev) => prev.filter((p) => !ids.includes(p.id)));
    },
    [user],
  );

  return {
    patients,
    loading,
    syncError,
    savePatient,
    deletePatient,
    deletePatientsBulk,
  };
}
