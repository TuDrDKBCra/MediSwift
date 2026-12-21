import { useEffect, useState, useCallback, useRef } from 'react';
import { collection, doc, setDoc, onSnapshot, writeBatch, serverTimestamp, deleteField, query, limit, type Firestore } from 'firebase/firestore';
import type { User } from 'firebase/auth';
import type { Patient } from '../types';
import type { SessionIdentity } from '../types/comms';
import type { UserProfile } from '../types/auth';
import { firestoreErrorMessage, stripUndefined } from '../utils/firestore';
import {
  AcheSwiftSyncService,
  clearPatientTombstone,
  getAcheClinicNamespace,
  getPatientEffectiveRev,
  getPatientTombstones,
  isPatientDeletedOrPurged,
  recordPatientTombstone,
} from '../services/acheSwiftSyncService';
import { mediSwiftToAcheSwiftFormData } from '../utils/acheSwiftAdapter';
import { appendAudit, actorFromProfile } from '../utils/auditLog';
import type { AuditAction } from '../types';
import { tenantDatabaseBridge } from '../services/tenantDatabaseBridge';
import { enqueuePatientSyncOp } from '../services/acheSwiftOutboxService';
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
    if (!patient.purgado) {
      filtered.unshift({
        ...entry,
        deleted: Boolean(patient.anulado || patient.deleted),
        anulado: Boolean(patient.anulado),
        purgado: false,
      });
    }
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

const INITIAL_PATIENTS_LIMIT = 300;

export function usePatients(user: User | null) {
  const [scopedState, setScopedState] = useState<ScopedPatientState>({
    uid: '',
    tenantId: '',
    items: [],
  });
  const [loading, setLoading] = useState(true);
  const [syncError, setSyncError] = useState<string | null>(null);
  const [patientsLimit, setPatientsLimit] = useState<number>(INITIAL_PATIENTS_LIMIT);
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
      const visible = items.filter((p) => !p.purgado);
      setScopedState({
        uid: currentUid,
        tenantId: currentTenantId,
        items: sortPatients(visible),
      });
    };

    const normalizeIncomingDoc = (docId: string, rawData: Record<string, unknown>): Patient => {
      const purged = Boolean(rawData.purgado === true);
      const deleted = purged || isPatientDeletedOrPurged(rawData);
      const rev = getPatientEffectiveRev(rawData);
      return {
        id: docId,
        ...rawData,
        rev: rev || Number(rawData.rev || 0),
        purgado: purged,
        anulado: deleted,
        papelera: deleted,
        deleted: deleted,
      } as Patient;
    };

    setLoading(true);
    patientMapRef.current.clear();
    setScopedState({ uid: currentUid, tenantId: currentTenantId, items: [] });

    let targetDb: Firestore;
    try {
      targetDb = tenantDatabaseBridge.getFirestoreForTenant(tenant);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'No se pudo inicializar la base de datos de la clínica.';
      console.error(`[usePatients] Error de aislamiento para ${currentTenantId}:`, err);
      setSyncError(msg);
      setLoading(false);
      return;
    }

    // 0. Cargar cache aislado de patients_cache respetando tombstones locales (sin leer historial legado)
    const instId = normalizeInstitutionId(currentTenantId);
    const storage = createTenantStorage(instId);
    try {
      const tombstones = getPatientTombstones(instId);
      const cachedPatients = storage.getJSON<Patient[]>('patients_cache');
      if (Array.isArray(cachedPatients) && cachedPatients.length > 0) {
        cachedPatients.forEach((rawP) => {
          if (!rawP?.id) return;
          const p = normalizeIncomingDoc(rawP.id, rawP as unknown as Record<string, unknown>);
          const tomb = tombstones[p.id];
          if (tomb) {
            if (tomb.purgado) return;
            const pRev = getPatientEffectiveRev(p);
            if (!p.anulado && pRev <= tomb.rev) {
              p.anulado = true;
              p.papelera = true;
              p.deleted = true;
              p.anuladoAt = tomb.deletedAt || p.anuladoAt;
              p.rev = tomb.rev;
            }
          }
          if (!p.purgado) {
            patientMapRef.current.set(p.id, p);
          }
        });
      }
      commitScopedItems(Array.from(patientMapRef.current.values()));
    } catch {}

    let cachePersistTimer: number | null = null;
    const schedulePersistPatientsCache = (items: Patient[]) => {
      if (cachePersistTimer !== null) window.clearTimeout(cachePersistTimer);
      cachePersistTimer = window.setTimeout(() => {
        cachePersistTimer = null;
        if (cancelled) return;
        const persist = () => {
          if (cancelled) return;
          try {
            storage.setJSON('patients_cache', items);
          } catch {
            /* localStorage lleno o no disponible */
          }
        };
        if (typeof window !== 'undefined' && 'requestIdleCallback' in window) {
          (window as Window & { requestIdleCallback: (cb: () => void, opts?: { timeout: number }) => number }).requestIdleCallback(
            persist,
            { timeout: 2000 },
          );
        } else {
          persist();
        }
      }, 900);
    };

    // 1. Escuchar la colección correspondiente a la institución activa: /institutions/{institutionId}/patients (con límite seguro)
    const patientsQuery = query(collection(targetDb, targetCollection), limit(patientsLimit));
    const unsubPatients = onSnapshot(
      patientsQuery,
      (snapshot) => {
        if (cancelled) return;
        const isFromCache = Boolean(snapshot.metadata?.fromCache);
        const changes = snapshot.docChanges();
        if (changes.length === 0 && patientMapRef.current.size > 0) {
          setSyncError(null);
          setLoading(false);
          return;
        }

        const tombstones = getPatientTombstones(currentTenantId);

        changes.forEach((ch) => {
          const d = ch.doc;
          if (ch.type === 'removed') {
            if (!isFromCache) {
              recordPatientTombstone(
                d.id,
                { rev: Date.now(), purgado: true, purgedAt: new Date().toISOString(), pendingSync: false },
                currentTenantId,
              );
              patientMapRef.current.delete(d.id);
            }
            return;
          }

          const nextP = normalizeIncomingDoc(d.id, d.data() as Record<string, unknown>);
          const nextRev = getPatientEffectiveRev(nextP);
          const tomb = tombstones[d.id];

          if (nextP.anulado || nextP.purgado) {
            const existingT = tombstones[d.id];
            if (!existingT || nextRev >= existingT.rev || (nextP.purgado && !existingT.purgado)) {
              recordPatientTombstone(
                d.id,
                {
                  rev: nextRev || Date.now(),
                  purgado: Boolean(nextP.purgado),
                  deletedAt: nextP.anuladoAt || nextP.deletedAt,
                  purgedAt: nextP.purgedAt || null,
                  pendingSync: false,
                },
                currentTenantId,
              );
            }
            if (nextP.purgado) {
              patientMapRef.current.delete(d.id);
              return;
            }
            patientMapRef.current.set(d.id, nextP);
            return;
          }

          // Protección anti-resurrección si la copia remota es anterior o igual al tombstone local
          if (tomb && nextRev <= tomb.rev) {
            if (tomb.purgado) {
              patientMapRef.current.delete(d.id);
            } else {
              const cur = patientMapRef.current.get(d.id) || nextP;
              patientMapRef.current.set(d.id, {
                ...cur,
                anulado: true,
                papelera: true,
                deleted: true,
                anuladoAt: tomb.deletedAt || cur.anuladoAt,
                rev: tomb.rev,
              });
            }
            return;
          }

          if (tomb && nextRev > tomb.rev) {
            clearPatientTombstone(d.id, nextRev, currentTenantId);
          }
          patientMapRef.current.set(d.id, nextP);
        });

        const currentItems = Array.from(patientMapRef.current.values()).filter((p) => !p.purgado);
        schedulePersistPatientsCache(currentItems);
        commitScopedItems(currentItems);
        setSyncError(null);
        setLoading(false);
        if (didReconcileRef.current !== currentTenantId) {
          didReconcileRef.current = currentTenantId;
          AcheSwiftSyncService.reconcileAllAcheSwiftPatients(targetDb, currentItems, currentTenantId).catch((err) => {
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

    let cloudFlushTimer: number | null = null;
    const flushCloudPatients = () => {
      cloudFlushTimer = null;
      if (cancelled) return;
      const nextItems = Array.from(patientMapRef.current.values()).filter((p) => !p.purgado);
      schedulePersistPatientsCache(nextItems);
      commitScopedItems(nextItems);
    };

    const applyCloudPatient = (patient: Patient) => {
      if (cancelled) return;
      if (patient.purgado) {
        patientMapRef.current.delete(patient.id);
      } else {
        patientMapRef.current.set(patient.id, patient);
      }
      if (cloudFlushTimer === null) {
        cloudFlushTimer = window.setTimeout(flushCloudPatients, 80);
      }
    };

    let unsubHcGlobal: (() => void) | null = null;
    if (ns.pacientesGlobalCol !== targetCollection) {
      unsubHcGlobal = onSnapshot(
        collection(targetDb, ns.pacientesGlobalCol),
        (snapshot) => {
          if (cancelled) return;
          snapshot.docChanges().forEach((change) => {
            if (change.type === 'removed') return;
            const patientId = change.doc.id;
            const raw = change.doc.data() as Record<string, unknown>;
            const existing = patientMapRef.current.get(patientId);
            void AcheSwiftSyncService.ingestAcheSwiftCloudPayload(
              targetDb,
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
    }

    const unsubAcheCloud = AcheSwiftSyncService.startAcheSwiftCloudListener(
      targetDb,
      (id) => patientMapRef.current.get(id),
      applyCloudPatient,
      currentTenantId,
    );

    // 3. Listener de BroadcastChannel filtrado estrictamente a la institución activa
    const unsubGlobalSync = AcheSwiftSyncService.startGlobalSyncListener(
      targetDb,
      applyCloudPatient,
      currentTenantId,
    );

    return () => {
      cancelled = true;
      if (cachePersistTimer !== null) window.clearTimeout(cachePersistTimer);
      if (cloudFlushTimer !== null) window.clearTimeout(cloudFlushTimer);
      unsubPatients();
      unsubHcGlobal?.();
      unsubAcheCloud();
      unsubGlobalSync();
    };
  }, [user, activeTenantId, patientsLimit]);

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
      const targetDb = tenantDatabaseBridge.getFirestoreForTenant(tenant);

      try {
        await setDoc(doc(targetDb, targetCollection, updatedPatient.id), payload, { merge: true });
        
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
        void enqueuePatientSyncOp({
          institutionId: tenant.id,
          patientId: updatedPatient.id,
          rev,
          opType: 'upsert_patient',
          createdByUid: user.uid,
        }).catch((errSync) => {
          console.warn('[usePatients] Error encolando sincronización durable:', errSync);
        });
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
        throw new Error(firestoreErrorMessage(err), { cause: err });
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
      const rev = Math.max(Date.now(), getPatientEffectiveRev(existing) + 1);
      const actorNombre = meta?.actorNombre || 'Personal';
      const bitacora = appendAudit(existing, {
        action: 'anulacion',
        actorNombre,
        actorUid: meta?.actorUid || user.uid,
        detalle: meta?.motivo || 'Expediente enviado a papelera',
      });
      const patch: Partial<Patient> = {
        anulado: true,
        papelera: true,
        deleted: true,
        purgado: false,
        anuladoAt: at,
        deletedAt: at,
        anuladoPor: actorNombre,
        anuladoMotivo: meta?.motivo || 'Anulado por el usuario',
        rev,
        bitacora,
      };
      const tenant = tenantService.getActiveTenant();
      const targetCollection = tenantDatabaseBridge.getCollectionNamespace('patients', tenant);
      const targetDb = tenantDatabaseBridge.getFirestoreForTenant(tenant);

      try {
        await setDoc(doc(targetDb, targetCollection, id), stripUndefined({ ...patch, updatedAt: serverTimestamp() }), { merge: true });
        if (existing.camaId || existing.hospitalizado) {
          void releaseBedForDischargedPatient(id, existing.camaId, actorNombre);
        }

        const merged = { ...existing, ...patch } as Patient;
        patientMapRef.current.set(id, merged);
        const nextItems = sortPatients(Array.from(patientMapRef.current.values()).filter((p) => !p.purgado));
        createTenantStorage(tenant.id).setJSON('patients_cache', nextItems);
        syncPatientToLocalStorageHistorial(merged, tenant.id, rev);
        setScopedState((prev) =>
          prev.uid === user.uid && prev.tenantId === tenant.id
            ? { ...prev, items: nextItems }
            : prev,
        );

        await enqueuePatientSyncOp({
          institutionId: tenant.id,
          patientId: id,
          rev,
          opType: 'trash_patient',
          createdByUid: user.uid,
          actorNombre,
          motivo: meta?.motivo,
        }).catch((errSync) => {
          console.warn('[usePatients] Error encolando anulación durable:', errSync);
        });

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
        throw new Error(firestoreErrorMessage(err), { cause: err });
      }
    },
    [user],
  );

  const restorePatient = useCallback(
    async (id: string, meta?: { actorNombre?: string; actorUid?: string }) => {
      if (!user) throw new Error('Sin sesión activa. Vuelva a iniciar sesión.');
      const existing = patientMapRef.current.get(id);
      if (!existing) throw new Error('Expediente no encontrado.');
      const rev = Math.max(Date.now(), getPatientEffectiveRev(existing) + 1);
      const actorNombre = meta?.actorNombre || 'Personal';
      const bitacora = appendAudit(existing, {
        action: 'restauracion',
        actorNombre,
        actorUid: meta?.actorUid || user.uid,
        detalle: 'Restauró el expediente anulado',
      });
      const patch: Partial<Patient> = {
        anulado: false,
        papelera: false,
        deleted: false,
        purgado: false,
        anuladoAt: undefined,
        deletedAt: undefined,
        purgedAt: undefined,
        anuladoPor: undefined,
        anuladoMotivo: undefined,
        rev,
        bitacora,
      };

      const tenant = tenantService.getActiveTenant();
      const targetCollection = tenantDatabaseBridge.getCollectionNamespace('patients', tenant);
      const targetDb = tenantDatabaseBridge.getFirestoreForTenant(tenant);

      await setDoc(
        doc(targetDb, targetCollection, id),
        {
          anulado: false,
          papelera: false,
          deleted: false,
          purgado: false,
          anuladoAt: deleteField(),
          deletedAt: deleteField(),
          purgedAt: deleteField(),
          anuladoPor: deleteField(),
          anuladoMotivo: deleteField(),
          bitacora,
          rev,
          updatedAt: serverTimestamp(),
        },
        { merge: true },
      );

      const merged = { ...existing, ...patch, anulado: false, papelera: false, deleted: false, purgado: false } as Patient;
      delete merged.anuladoAt;
      delete merged.deletedAt;
      delete merged.purgedAt;
      delete merged.anuladoPor;
      delete merged.anuladoMotivo;
      patientMapRef.current.set(id, merged);
      const nextItems = sortPatients(Array.from(patientMapRef.current.values()).filter((p) => !p.purgado));
      createTenantStorage(tenant.id).setJSON('patients_cache', nextItems);
      syncPatientToLocalStorageHistorial(merged, tenant.id, rev);
      setScopedState((prev) =>
        prev.uid === user.uid && prev.tenantId === tenant.id
          ? { ...prev, items: nextItems }
          : prev,
      );

      clearPatientTombstone(id, rev, tenant.id);
      await enqueuePatientSyncOp({
        institutionId: tenant.id,
        patientId: id,
        rev,
        opType: 'restore_patient',
        createdByUid: user.uid,
        actorNombre,
      }).catch((errSync) => {
        console.warn('[usePatients] Error encolando restauración durable:', errSync);
      });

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
      const targetDb = tenantDatabaseBridge.getFirestoreForTenant(tenant);
      const baseRev = Date.now();
      const revById = new Map<string, number>();

      // Firestore limita los batches a 500 operaciones
      const BATCH_SIZE = 250;
      for (let i = 0; i < ids.length; i += BATCH_SIZE) {
        const chunk = ids.slice(i, i + BATCH_SIZE);
        const batch = writeBatch(targetDb);
        const at = new Date().toISOString();
        chunk.forEach((id, idx) => {
          const existing = patientMapRef.current.get(id);
          const rev = Math.max(baseRev + i + idx, getPatientEffectiveRev(existing) + 1);
          revById.set(id, rev);
          const bitacora = appendAudit(existing, {
            action: 'anulacion',
            actorNombre: user.email || 'Personal',
            actorUid: user.uid,
            detalle: 'Anulación masiva (enviado a papelera)',
          });
          batch.set(
            doc(targetDb, targetCollection, id),
            stripUndefined({
              anulado: true,
              papelera: true,
              deleted: true,
              purgado: false,
              anuladoAt: at,
              deletedAt: at,
              anuladoPor: user.email || 'Personal',
              anuladoMotivo: 'Anulación masiva',
              bitacora,
              rev,
              updatedAt: serverTimestamp(),
            }),
            { merge: true },
          );
        });
        await batch.commit();
        await Promise.all(
          chunk.map((id) => {
            const rev = revById.get(id) || baseRev;
            AcheSwiftSyncService.markPatientRevSeen(id, rev, tenant.id);
            recordPatientTombstone(id, { rev, purgado: false, deletedAt: at, pendingSync: false }, tenant.id);
            return enqueuePatientSyncOp({
              institutionId: tenant.id,
              patientId: id,
              rev,
              opType: 'trash_patient',
              createdByUid: user.uid,
              actorNombre: user.email || 'Personal',
              motivo: 'Anulación masiva',
            }).catch((errSync) => {
              console.warn('[usePatients] Error encolando anulación masiva durable:', errSync);
            });
          }),
        );
      }

      const atDone = new Date().toISOString();
      ids.forEach((id) => {
        const existing = patientMapRef.current.get(id);
        if (!existing) return;
        const rev = revById.get(id) || baseRev;
        const merged = {
          ...existing,
          anulado: true,
          papelera: true,
          deleted: true,
          purgado: false,
          anuladoAt: atDone,
          deletedAt: atDone,
          anuladoPor: user.email || 'Personal',
          anuladoMotivo: 'Anulación masiva',
          rev,
        } as Patient;
        patientMapRef.current.set(id, merged);
        syncPatientToLocalStorageHistorial(merged, tenant.id, rev);
      });
      const nextItems = sortPatients(Array.from(patientMapRef.current.values()).filter((p) => !p.purgado));
      createTenantStorage(tenant.id).setJSON('patients_cache', nextItems);
      setScopedState({
        uid: user.uid,
        tenantId: tenant.id,
        items: nextItems,
      });
    },
    [user],
  );

  const purgePatient = useCallback(
    async (
      id: string,
      meta?: { actorNombre?: string; actorUid?: string; motivo?: string },
    ) => {
      if (!user) throw new Error('Sin sesión activa. Vuelva a iniciar sesión.');
      const existing = patientMapRef.current.get(id);
      const at = new Date().toISOString();
      const rev = Math.max(Date.now(), getPatientEffectiveRev(existing) + 1);
      const actorNombre = meta?.actorNombre || user.email || 'Personal';
      const bitacora = appendAudit(existing, {
        action: 'purga',
        actorNombre,
        actorUid: meta?.actorUid || user.uid,
        detalle: meta?.motivo || 'Eliminación definitiva desde Papelera',
      });
      const tenant = tenantService.getActiveTenant();
      const targetCollection = tenantDatabaseBridge.getCollectionNamespace('patients', tenant);
      const targetDb = tenantDatabaseBridge.getFirestoreForTenant(tenant);

      recordPatientTombstone(
        id,
        { rev, purgado: true, deletedAt: existing?.anuladoAt || at, purgedAt: at, pendingSync: true },
        tenant.id,
      );

      if (existing?.camaId || existing?.hospitalizado) {
        void releaseBedForDischargedPatient(id, existing.camaId, actorNombre);
      }

      await setDoc(
        doc(targetDb, targetCollection, id),
        stripUndefined({
          anulado: true,
          papelera: true,
          deleted: true,
          purgado: true,
          purgedAt: at,
          anuladoAt: existing?.anuladoAt || at,
          deletedAt: existing?.deletedAt || existing?.anuladoAt || at,
          anuladoPor: actorNombre,
          anuladoMotivo: meta?.motivo || 'Eliminado definitivamente desde Papelera',
          bitacora,
          rev,
          updatedAt: serverTimestamp(),
        }),
        { merge: true },
      );

      patientMapRef.current.delete(id);
      const nextItems = sortPatients(Array.from(patientMapRef.current.values()).filter((p) => !p.purgado));
      createTenantStorage(tenant.id).setJSON('patients_cache', nextItems);
      syncPatientToLocalStorageHistorial(
        {
          ...(existing || { id, nombre: '', fechaIngreso: at, prioridad: 'Verde', estado: 'Ambulatorio', aseguradora: 'Particular', edad: 0 }),
          id,
          purgado: true,
        } as Patient,
        tenant.id,
        rev,
      );
      setScopedState((prev) =>
        prev.uid === user.uid && prev.tenantId === tenant.id
          ? { ...prev, items: nextItems }
          : prev,
      );

      await enqueuePatientSyncOp({
        institutionId: tenant.id,
        patientId: id,
        rev,
        opType: 'purge_patient',
        createdByUid: user.uid,
        actorNombre,
        motivo: meta?.motivo || 'Eliminado definitivamente desde Papelera',
        purgado: true,
      }).catch((errSync) => {
        console.warn('[usePatients] Error encolando purga durable:', errSync);
      });

      void logClinicalEvent(
        'delete_attempt_blocked',
        'expediente',
        id,
        {
          accion: 'purga_definitiva',
          paciente: existing?.nombre,
          motivo: meta?.motivo || 'Eliminado definitivamente desde Papelera',
          actor: actorNombre,
        },
        undefined,
      );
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

  const loadAllPatients = useCallback(() => {
    setPatientsLimit(2000);
  }, []);

  return {
    patients: isolatedPatients,
    loading: isolatedLoading,
    syncError,
    hasMorePatients: isolatedPatients.length >= patientsLimit,
    loadAllPatients,
    savePatient,
    deletePatient,
    deletePatientsBulk,
    restorePatient,
    purgePatient,
  };
}
