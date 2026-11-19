import { useEffect, useState, useCallback, useRef } from 'react';
import { collection, doc, setDoc, onSnapshot, writeBatch, serverTimestamp, deleteField } from 'firebase/firestore';
import type { User } from 'firebase/auth';
import { db } from '../lib/firebase';
import type { Patient } from '../types';
import type { SessionIdentity } from '../types/comms';
import type { UserProfile } from '../types/auth';
import { firestoreErrorMessage, stripUndefined } from '../utils/firestore';
import { AcheSwiftSyncService, getAcheClinicNamespace } from '../services/acheSwiftSyncService';
import { acheSwiftToMediSwiftPatient, mediSwiftToAcheSwiftFormData, type AcheSwiftFormData } from '../utils/acheSwiftAdapter';
import { appendAudit, actorFromProfile } from '../utils/auditLog';
import type { AuditAction } from '../types';
import { tenantDatabaseBridge } from '../services/tenantDatabaseBridge';
import { tenantService } from '../services/tenantService';
import { releaseBedForDischargedPatient } from '../services/bedService';
import { logClinicalEvent } from '../services/clinicalAuditService';
import { createTenantStorage, normalizeInstitutionId } from '../services/tenantStorage';

const PRIORITY_ORDER = { Rojo: 1, Naranja: 2, Amarillo: 3, Verde: 4, Azul: 5 } as const;

/**
 * Ordena la lista de expedientes clínicos sin agrupar ni fusionar registros en memoria.
 * Cada `patientId` es un expediente soberano e independiente.
 */
function sortPatients(list: Patient[]): Patient[] {
  return [...list].sort((a, b) => {
    // 1. Pacientes activos primero, anulados al final
    if (Boolean(a.anulado) !== Boolean(b.anulado)) {
      return a.anulado ? 1 : -1;
    }
    // 2. Prioridad médica de triage (Rojo > Naranja > Amarillo > Verde > Azul)
    const pa = PRIORITY_ORDER[a.prioridad] ?? 4;
    const pb = PRIORITY_ORDER[b.prioridad] ?? 4;
    if (pa !== pb) return pa - pb;

    // 3. Fecha más reciente primero
    const getTime = (val: unknown): number => {
      if (!val) return 0;
      if (typeof val === 'string' || typeof val === 'number') return new Date(val).getTime();
      if (val instanceof Date) return val.getTime();
      return 0;
    };
    return getTime(b.fechaIngreso || b.lastModifiedAt) - getTime(a.fechaIngreso || a.lastModifiedAt);
  });
}

function syncPatientToLocalStorageHistorial(patient: Patient, tenantId: string, rev?: number) {
  try {
    const instId = normalizeInstitutionId(tenantId);
    const storage = createTenantStorage(instId);
    const asData = mediSwiftToAcheSwiftFormData(patient);
    const id = patient.id;
    const entry = {
      id: id,
      clinicId: instId,
      institutionId: instId,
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
      papelera: Boolean(patient.anulado),
    };

    const list = storage.getJSON<Record<string, unknown>[]>('historial') || [];
    const filtered = list.filter((item) => String(item.id) !== String(id));
    filtered.unshift(entry);
    const capped = filtered.slice(0, 400);
    storage.setJSON('historial', capped);
  } catch (e) {
    console.warn('[usePatients] syncPatientToLocalStorageHistorial error', e);
  }
}

interface ScopedPatientState {
  uid: string;
  tenantId: string;
  items: Patient[];
}

export function usePatients(user: User | null) {
  const [scopedState, setScopedState] = useState<ScopedPatientState>({
    uid: '',
    tenantId: '',
    items: [],
  });
  const [loading, setLoading] = useState(true);
  const [syncError, setSyncError] = useState<string | null>(null);
  const [activeTenantId, setActiveTenantId] = useState<string>(() => tenantService.getActiveTenant().id);
  const patientMapRef = useRef<Map<string, Patient>>(new Map());
  const didReconcileRef = useRef<string>('');

  // Escuchar cambios de hospital/marca seleccionada en el sistema
  useEffect(() => {
    return tenantService.subscribe((t) => {
      setActiveTenantId(t.id);
    });
  }, []);

  useEffect(() => {
    if (!user) {
      patientMapRef.current.clear();
      setScopedState({ uid: '', tenantId: '', items: [] });
      setLoading(false);
      didReconcileRef.current = '';
      return;
    }

    const currentUid = user.uid;
    const tenant = tenantService.getActiveTenant();
    const currentTenantId = tenant.id;
    const ns = getAcheClinicNamespace(currentTenantId);
    const targetCollection = tenantDatabaseBridge.getCollectionNamespace('patients', tenant);
    let cancelled = false;

    const commitScopedItems = (items: Patient[]) => {
      if (cancelled) return;
      setScopedState({
        uid: currentUid,
        tenantId: currentTenantId,
        items: sortPatients(items),
      });
    };

    setLoading(true);
    patientMapRef.current.clear();
    setScopedState({ uid: currentUid, tenantId: currentTenantId, items: [] });

    // 0. Cargar inicialmente datos locales ESTRICTAMENTE aislados a la institución activa
    const instId = normalizeInstitutionId(currentTenantId);
    const storage = createTenantStorage(instId);
    try {
      const cachedPatients = storage.getJSON<Patient[]>('patients_cache');
      if (Array.isArray(cachedPatients) && cachedPatients.length > 0) {
        cachedPatients.forEach((p) => {
          if (p?.id) patientMapRef.current.set(p.id, p);
        });
      }
      const cachedHistorial = storage.getJSON<Record<string, unknown>[]>('historial');
      if (Array.isArray(cachedHistorial)) {
        cachedHistorial.forEach((item) => {
          if (item && (item.id || item.folio)) {
            const id = String(item.id || item.folio);
            if (!patientMapRef.current.has(id)) {
              const asData = { ...item, ...((item.data as Record<string, unknown>) || {}) } as AcheSwiftFormData;
              asData.id = id;
              if (item.paciente && !asData.nombre) asData.nombre = String(item.paciente);
              const converted = acheSwiftToMediSwiftPatient(asData);
              converted.id = id;
              patientMapRef.current.set(id, converted);
            }
          }
        });
      }
      commitScopedItems(Array.from(patientMapRef.current.values()));
    } catch {}

    // 1. Escuchar la colección correspondiente a la institución activa: /institutions/{institutionId}/patients
    const unsubPatients = onSnapshot(
      collection(db, targetCollection),
      (snapshot) => {
        if (cancelled) return;
        snapshot.forEach((d) => {
          patientMapRef.current.set(d.id, { id: d.id, ...d.data() } as Patient);
        });
        const currentItems = Array.from(patientMapRef.current.values());
        storage.setJSON('patients_cache', currentItems);
        commitScopedItems(currentItems);
        setSyncError(null);
        setLoading(false);
        if (didReconcileRef.current !== currentTenantId) {
          didReconcileRef.current = currentTenantId;
          const snapshotPatients = Array.from(patientMapRef.current.values());
          AcheSwiftSyncService.reconcileAllAcheSwiftPatients(db, snapshotPatients, currentTenantId).catch((err) => {
            console.warn('Auto-reconcile AcheSwift:', err);
          });
        }
      },
      (err) => {
        if (cancelled) return;
        console.error(`Firestore ${targetCollection}:`, err);
        setSyncError(
          firestoreErrorMessage(
            err,
            'No se pudo leer pacientes. Verifique las reglas de Firestore y la base de datos.',
          ),
        );
        setLoading(false);
      },
    );

    // 2. Espejo bidireccional con AcheSwift aislado por institución (/institutions/{institutionId}/ache_queue)
    const applyCloudPatient = (patient: Patient) => {
      if (cancelled) return;
      patientMapRef.current.set(patient.id, patient);
      commitScopedItems(Array.from(patientMapRef.current.values()));
    };

    const unsubHcGlobal = onSnapshot(
      collection(db, ns.pacientesGlobalCol),
      (snapshot) => {
        if (cancelled) return;
        snapshot.docChanges().forEach((change) => {
          if (change.type === 'removed') return;
          const patientId = change.doc.id;
          const raw = change.doc.data() as Record<string, unknown>;
          const existing = patientMapRef.current.get(patientId);
          void AcheSwiftSyncService.ingestAcheSwiftCloudPayload(
            db,
            patientId,
            raw,
            existing || null,
            currentTenantId,
          )
            .then((converted) => {
              if (converted) applyCloudPatient(converted);
            })
            .catch((err) => {
              console.warn(`Persistir HC AcheSwift en /${targetCollection}:`, err);
            });
        });
      },
      (err) => {
        console.warn(`Firestore ${ns.pacientesGlobalCol} listener:`, err);
      },
    );

    const unsubAcheCloud = AcheSwiftSyncService.startAcheSwiftCloudListener(
      db,
      (id) => patientMapRef.current.get(id),
      applyCloudPatient,
      currentTenantId,
    );

    // 3. Listener de BroadcastChannel filtrado estrictamente a la institución activa
    const unsubGlobalSync = AcheSwiftSyncService.startGlobalSyncListener(
      db,
      (updatedPatient) => {
        if (cancelled) return;
        patientMapRef.current.set(updatedPatient.id, updatedPatient);
        commitScopedItems(Array.from(patientMapRef.current.values()));
      },
      currentTenantId,
    );

    return () => {
      cancelled = true;
      unsubPatients();
      unsubHcGlobal();
      unsubAcheCloud();
      unsubGlobalSync();
    };
  }, [user, activeTenantId]);

  const savePatient = useCallback(
    async (
      updatedPatient: Partial<Patient> & { id: string },
      audit?: { profile: UserProfile; identity: SessionIdentity | null },
    ) => {
      if (!user) throw new Error('Sin sesión activa. Vuelva a iniciar sesión.');
      if (!updatedPatient.id?.trim()) throw new Error('Paciente sin identificador.');

      const existing = patientMapRef.current.get(updatedPatient.id);
      const auditFields = audit
        ? {
            lastModifiedBy: audit.identity?.staffNombre ?? audit.profile.nombre,
            lastModifiedStaffId: audit.identity?.staffId ?? null,
            lastModifiedUid: user.uid,
            lastModifiedRole: audit.profile.role,
            lastModifiedAt: new Date().toISOString(),
          }
        : {};

      const providedBitacora = updatedPatient.bitacora;
      const onlyBitacora =
        Object.keys(updatedPatient).every((k) => k === 'id' || k === 'bitacora') &&
        Array.isArray(providedBitacora);

      let bitacora = providedBitacora;
      if (audit && !onlyBitacora && !providedBitacora) {
        const isNew = !existing;
        const action: AuditAction = isNew ? 'alta' : 'edicion';
        bitacora = appendAudit(existing, {
          ...actorFromProfile(audit.profile),
          actorNombre: audit.identity?.staffNombre ?? audit.profile.nombre,
          action,
          detalle: isNew
            ? 'Alta de expediente en recepción'
            : 'Actualizó el expediente',
        });
      }

      const rev = Date.now();
      const payload = stripUndefined({
        ...updatedPatient,
        ...auditFields,
        ...(bitacora ? { bitacora } : {}),
        rev,
        updatedAt: serverTimestamp(),
      } as Record<string, unknown>);

      const tenant = tenantService.getActiveTenant();
      const targetCollection = tenantDatabaseBridge.getCollectionNamespace('patients', tenant);

      try {
        await setDoc(doc(db, targetCollection, updatedPatient.id), payload, { merge: true });
        
        // Si el estado es Alta y el paciente tenía cama asignada o estaba hospitalizado, liberar la cama
        if (updatedPatient.estado === 'Alta') {
          const targetBedId = (updatedPatient as any).camaId || existing?.camaId;
          if (targetBedId || existing?.camaLabel || existing?.hospitalizado) {
            void releaseBedForDischargedPatient(
              updatedPatient.id,
              targetBedId,
              audit?.identity?.staffNombre || audit?.profile?.nombre,
            );
          }
        }
        
        // Sincronización continua con Ache-Swift aislada a la clínica activa
        const fullMerged = {
          ...patientMapRef.current.get(updatedPatient.id),
          ...updatedPatient,
          ...auditFields,
          ...(bitacora ? { bitacora } : {}),
          rev,
        } as Patient;
        void AcheSwiftSyncService.syncPatientToAcheSwiftCloud(db, fullMerged, rev, tenant.id);
        if (!AcheSwiftSyncService.isEmbedPatient(updatedPatient.id)) {
          AcheSwiftSyncService.broadcastPatientToAcheSwift(fullMerged, rev, tenant.id);
        }
        syncPatientToLocalStorageHistorial(fullMerged, tenant.id, rev);

        const isNew = !existing;
        void logClinicalEvent(
          isNew ? 'create' : 'update',
          'recepcion',
          updatedPatient.id,
          {
            folio: updatedPatient.id,
            paciente: updatedPatient.nombre,
            prioridad: updatedPatient.prioridad,
            estado: updatedPatient.estado,
          },
          audit?.profile,
        );
      } catch (err) {
        console.error('savePatient failed:', err);
        throw new Error(firestoreErrorMessage(err));
      }

      const optimistic = {
        ...(existing || {}),
        ...updatedPatient,
        ...(bitacora ? { bitacora } : {}),
        rev,
      } as Patient;
      patientMapRef.current.set(updatedPatient.id, optimistic);
      setScopedState((prev) => {
        if (prev.uid !== user.uid || prev.tenantId !== tenant.id) {
          return { uid: user.uid, tenantId: tenant.id, items: [optimistic] };
        }
        const has = prev.items.some((p) => p.id === updatedPatient.id);
        const next = has
          ? prev.items.map((p) => (p.id === updatedPatient.id ? optimistic : p))
          : [...prev.items, optimistic];
        return { uid: user.uid, tenantId: tenant.id, items: sortPatients(next) };
      });
    },
    [user],
  );

  const deletePatient = useCallback(
    async (
      id: string,
      meta?: { actorNombre?: string; actorUid?: string; motivo?: string },
    ) => {
      if (!user) throw new Error('Sin sesión activa. Vuelva a iniciar sesión.');
      const existing = patientMapRef.current.get(id);
      if (!existing) throw new Error('Expediente no encontrado.');
      const at = new Date().toISOString();
      const actorNombre = meta?.actorNombre || 'Personal';
      const bitacora = appendAudit(existing, {
        action: 'anulacion',
        actorNombre,
        actorUid: meta?.actorUid || user.uid,
        detalle: meta?.motivo || 'Expediente anulado (no se destruyó el registro)',
      });
      const patch: Partial<Patient> = {
        anulado: true,
        anuladoAt: at,
        anuladoPor: actorNombre,
        anuladoMotivo: meta?.motivo || 'Anulado por el usuario',
        bitacora,
      };
      const tenant = tenantService.getActiveTenant();
      const targetCollection = tenantDatabaseBridge.getCollectionNamespace('patients', tenant);

      try {
        await setDoc(doc(db, targetCollection, id), stripUndefined({ ...patch, rev: Date.now() }), { merge: true });
        if (existing.camaId || existing.hospitalizado) {
          void releaseBedForDischargedPatient(id, existing.camaId, actorNombre);
        }
        // Sincronización bidireccional con Ache-Swift (papelera)
        void AcheSwiftSyncService.syncPatientPapeleraToAcheSwiftCloud(db, id, true, tenant.id, {
          actorNombre,
          motivo: meta?.motivo,
        });

        const merged = { ...existing, ...patch } as Patient;
        patientMapRef.current.set(id, merged);
        setScopedState((prev) =>
          prev.uid === user.uid && prev.tenantId === tenant.id
            ? { ...prev, items: prev.items.map((p) => (p.id === id ? merged : p)) }
            : prev,
        );

        void logClinicalEvent(
          'delete_attempt_blocked',
          'expediente',
          id,
          {
            paciente: existing.nombre,
            motivo: meta?.motivo || 'Anulación lógica de expediente',
            actor: actorNombre,
          },
          undefined,
        );
      } catch (err) {
        console.error('deletePatient (anular) failed:', err);
        throw new Error(firestoreErrorMessage(err));
      }
    },
    [user],
  );

  const restorePatient = useCallback(
    async (id: string, meta?: { actorNombre?: string; actorUid?: string }) => {
      if (!user) throw new Error('Sin sesión activa. Vuelva a iniciar sesión.');
      const existing = patientMapRef.current.get(id);
      if (!existing) throw new Error('Expediente no encontrado.');
      const actorNombre = meta?.actorNombre || 'Personal';
      const bitacora = appendAudit(existing, {
        action: 'restauracion',
        actorNombre,
        actorUid: meta?.actorUid || user.uid,
        detalle: 'Restauró el expediente anulado',
      });
      const patch: Partial<Patient> = {
        anulado: false,
        anuladoAt: undefined,
        anuladoPor: undefined,
        anuladoMotivo: undefined,
        bitacora,
      };

      const tenant = tenantService.getActiveTenant();
      const targetCollection = tenantDatabaseBridge.getCollectionNamespace('patients', tenant);

      await setDoc(
        doc(db, targetCollection, id),
        {
          anulado: false,
          anuladoAt: deleteField(),
          anuladoPor: deleteField(),
          anuladoMotivo: deleteField(),
          bitacora,
          rev: Date.now(),
        },
        { merge: true },
      );
      // Sincronización bidireccional con Ache-Swift (restauración)
      void AcheSwiftSyncService.syncPatientPapeleraToAcheSwiftCloud(db, id, false, tenant.id, {
        actorNombre,
      });

      const merged = { ...existing, ...patch, anulado: false } as Patient;
      delete merged.anuladoAt;
      delete merged.anuladoPor;
      delete merged.anuladoMotivo;
      patientMapRef.current.set(id, merged);
      setScopedState((prev) =>
        prev.uid === user.uid && prev.tenantId === tenant.id
          ? { ...prev, items: prev.items.map((p) => (p.id === id ? merged : p)) }
          : prev,
      );

      void logClinicalEvent(
        'update',
        'expediente',
        id,
        {
          accion: 'restauracion_expediente',
          paciente: existing?.nombre,
          actor: actorNombre,
        },
        undefined,
      );
    },
    [user],
  );

  const deletePatientsBulk = useCallback(
    async (ids: string[]) => {
      if (!user) throw new Error('Sin sesión activa. Vuelva a iniciar sesión.');
      if (!ids || ids.length === 0) return;

      const tenant = tenantService.getActiveTenant();
      const targetCollection = tenantDatabaseBridge.getCollectionNamespace('patients', tenant);

      // Firestore limita los batches a 500 operaciones
      const BATCH_SIZE = 250;
      for (let i = 0; i < ids.length; i += BATCH_SIZE) {
        const chunk = ids.slice(i, i + BATCH_SIZE);
        const batch = writeBatch(db);
        const at = new Date().toISOString();
        for (const id of chunk) {
          const existing = patientMapRef.current.get(id);
          const bitacora = appendAudit(existing, {
            action: 'anulacion',
            actorNombre: user.email || 'Personal',
            actorUid: user.uid,
            detalle: 'Anulación masiva (el registro se conserva)',
          });
          batch.set(
            doc(db, targetCollection, id),
            stripUndefined({
              anulado: true,
              anuladoAt: at,
              anuladoPor: user.email || 'Personal',
              anuladoMotivo: 'Anulación masiva',
              bitacora,
              rev: Date.now(),
            }),
            { merge: true },
          );
        }
        await batch.commit();
        // Sincronización bidireccional con Ache-Swift (papelera masiva)
        chunk.forEach((id) => {
          void AcheSwiftSyncService.syncPatientPapeleraToAcheSwiftCloud(db, id, true, tenant.id, {
            actorNombre: user.email || 'Personal',
            motivo: 'Anulación masiva',
          });
        });
      }

      const atDone = new Date().toISOString();
      ids.forEach((id) => {
        const existing = patientMapRef.current.get(id);
        if (!existing) return;
        const merged = {
          ...existing,
          anulado: true,
          anuladoAt: atDone,
          anuladoPor: user.email || 'Personal',
          anuladoMotivo: 'Anulación masiva',
        } as Patient;
        patientMapRef.current.set(id, merged);
      });
      setScopedState({
        uid: user.uid,
        tenantId: tenant.id,
        items: sortPatients(Array.from(patientMapRef.current.values())),
      });
    },
    [user],
  );

  // GARANTÍA SÍNCRONA 0.00ms EN TIEMPO DE RENDERIZADO:
  // Si `user` cambia, cierra sesión o se cambia de hospital, `patients` evalúa instantáneamente `[]`
  // sin esperar a que corra `useEffect` después del pintado. Cero frames de filtración entre clínicas.
  const isolatedPatients =
    user && scopedState.uid === user.uid && scopedState.tenantId === activeTenantId
      ? scopedState.items
      : [];
  const isolatedLoading = Boolean(
    user && (loading || scopedState.uid !== user.uid || scopedState.tenantId !== activeTenantId),
  );

  return {
    patients: isolatedPatients,
    loading: isolatedLoading,
    syncError,
    savePatient,
    deletePatient,
    deletePatientsBulk,
    restorePatient,
  };
}
