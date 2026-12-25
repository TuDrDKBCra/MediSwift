import { useEffect, useState, useCallback, useRef } from 'react';
import {
  collection,
  doc,
  getDocs,
  setDoc,
  onSnapshot,
  orderBy,
  writeBatch,
  serverTimestamp,
  deleteField,
  query,
  limit,
  type Firestore,
  type QuerySnapshot,
  type DocumentData,
} from 'firebase/firestore';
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

const INITIAL_PATIENTS_LIMIT = 800;
const EXPANDED_PATIENTS_LIMIT = 3000;
const CATALOG_CACHE_KEY = 'patients_catalog_v2';
const FULL_IDB_CACHE_KEY = 'patients_cache_idb_v2';
const LEGACY_LS_CACHE_KEY = 'patients_cache';
const LOADING_CEILING_MS = 8000;

function belongsToInstitution(rawData: Record<string, unknown>, expectedInstId: string): boolean {
  const rawTenant = rawData.institutionId ?? rawData.tenantId ?? rawData.clinicId;
  if (typeof rawTenant === 'string' && rawTenant.trim()) {
    return normalizeInstitutionId(rawTenant) === expectedInstId;
  }
  return true;
}

function compactPatientCatalogStub(p: Patient, instId: string): Patient {
  const hc = p.historiaClinicaNom004;
  const acheAlergia = (p.acheSwift?.data as Record<string, unknown> | undefined)?.alergias_lista;
  const compactHc =
    hc || acheAlergia
      ? {
          ...(hc?.codigoCie10 ? { codigoCie10: hc.codigoCie10 } : {}),
          ...(hc?.diagnostico ? { diagnostico: hc.diagnostico } : {}),
          ...((hc?.alergias || acheAlergia)
            ? { alergias: String(hc?.alergias || acheAlergia || '') }
            : {}),
          ...(hc?.tratamientoPlan
            ? { tratamientoPlan: String(hc.tratamientoPlan).slice(0, 300) }
            : {}),
        }
      : undefined;

  const stub: Record<string, unknown> = {
    id: p.id,
    institutionId: instId,
    folio: p.folio,
    folioPrefijo: p.folioPrefijo,
    folioNumero: p.folioNumero,
    nombre: p.nombre,
    apellidoPaterno: p.apellidoPaterno,
    apellidoMaterno: p.apellidoMaterno,
    edad: p.edad,
    sexo: p.sexo,
    fechaNacimiento: p.fechaNacimiento,
    curp: p.curp,
    telefono: p.telefono,
    fechaIngreso: p.fechaIngreso,
    horaRecepcion: p.horaRecepcion,
    prioridad: p.prioridad,
    estado: p.estado,
    esAmbulatorio: p.esAmbulatorio,
    hospitalizado: p.hospitalizado,
    camaId: p.camaId,
    camaLabel: p.camaLabel,
    habitacion: p.habitacion,
    aseguradora: p.aseguradora,
    poliza: p.poliza,
    siniestro: p.siniestro,
    diagnostico: p.diagnostico,
    medicoAtencion: p.medicoAtencion,
    medicoTratante: p.medicoTratante,
    enfermeraAtencion: p.enfermeraAtencion,
    signosVitales: p.signosVitales,
    finanzas: p.finanzas,
    ...(compactHc ? { historiaClinicaNom004: compactHc } : {}),
    anulado: Boolean(p.anulado),
    papelera: Boolean(p.papelera),
    deleted: Boolean(p.deleted),
    purgado: Boolean(p.purgado),
    anuladoAt: p.anuladoAt,
    deletedAt: p.deletedAt,
    anuladoPor: p.anuladoPor,
    anuladoMotivo: p.anuladoMotivo,
    lastModifiedAt: p.lastModifiedAt,
    notaMedicaUpdatedAt: p.notaMedicaUpdatedAt,
    rev: p.rev,
  };
  return stripUndefined(stub) as unknown as Patient;
}

function persistTenantPatientsSnapshot(rawTenantId: string, items: Patient[]): void {
  const instId = normalizeInstitutionId(rawTenantId);
  const storage = createTenantStorage(instId);
  try {
    storage.removeItem(LEGACY_LS_CACHE_KEY);
    const catalogStubs = items.slice(0, EXPANDED_PATIENTS_LIMIT).map((p) => compactPatientCatalogStub(p, instId));
    storage.setJSON(CATALOG_CACHE_KEY, catalogStubs);
  } catch {
    /* localStorage lleno o restringido */
  }
  void storage.idbSet(FULL_IDB_CACHE_KEY, items).catch(() => {});
}

export function usePatients(user: User | null) {
  const [scopedState, setScopedState] = useState<ScopedPatientState>({
    uid: '',
    tenantId: '',
    items: [],
  });
  const [loading, setLoading] = useState(true);
  const [syncError, setSyncError] = useState<string | null>(null);
  const [patientsLimit, setPatientsLimit] = useState<number>(INITIAL_PATIENTS_LIMIT);
  const [reloadNonce, setReloadNonce] = useState(0);
  const [activeTenantId, setActiveTenantId] = useState<string>(() =>
    normalizeInstitutionId(tenantService.getActiveTenant().id),
  );
  const patientMapRef = useRef<Map<string, Patient>>(new Map());
  const legacyCatchupDoneRef = useRef<string>('');

  // Escuchar cambios de hospital/marca seleccionada en el sistema
  useEffect(() => {
    return tenantService.subscribe((t) => {
      setActiveTenantId(normalizeInstitutionId(t.id));
    });
  }, []);

  useEffect(() => {
    if (!user) {
      patientMapRef.current.clear();
      setScopedState({ uid: '', tenantId: '', items: [] });
      setLoading(false);
      setSyncError(null);
      legacyCatchupDoneRef.current = '';
      return;
    }

    const currentUid = user.uid;
    const tenant = tenantService.getActiveTenant();
    const resolvedInstitutionId = normalizeInstitutionId(tenantDatabaseBridge.getInstitutionId(tenant));
    if (resolvedInstitutionId !== activeTenantId) {
      setActiveTenantId(resolvedInstitutionId);
    }
    const currentTenantId = resolvedInstitutionId;
    const ns = getAcheClinicNamespace(currentTenantId);
    const targetCollection = tenantDatabaseBridge.getCollectionNamespace('patients', currentTenantId);
    let cancelled = false;
    const liveServerIds = new Set<string>();

    const commitScopedItems = (items: Patient[]) => {
      if (cancelled) return;
      const visible = items.filter((p) => !p.purgado);
      setScopedState({
        uid: currentUid,
        tenantId: currentTenantId,
        items: sortPatients(visible),
      });
    };

    const normalizeIncomingDoc = (docId: string, rawData: Record<string, unknown>): Patient | null => {
      if (!belongsToInstitution(rawData, currentTenantId)) {
        return null;
      }
      const purged = Boolean(rawData.purgado === true);
      const deleted = purged || isPatientDeletedOrPurged(rawData);
      const rev = getPatientEffectiveRev(rawData);
      return {
        id: docId,
        ...rawData,
        institutionId: currentTenantId,
        rev: rev || Number(rawData.rev || 0),
        purgado: purged,
        anulado: deleted,
        papelera: deleted,
        deleted: deleted,
      } as unknown as Patient;
    };

    const applyTombstoneGuard = (p: Patient, tombstones: Record<string, ReturnType<typeof getPatientTombstones>[string]>): Patient | null => {
      const tomb = tombstones[p.id];
      if (tomb) {
        if (tomb.purgado && getPatientEffectiveRev(p) <= tomb.rev) return null;
        const pRev = getPatientEffectiveRev(p);
        if (!p.anulado && pRev <= tomb.rev) {
          return {
            ...p,
            anulado: true,
            papelera: true,
            deleted: true,
            anuladoAt: tomb.deletedAt || p.anuladoAt,
            rev: tomb.rev,
          };
        }
      }
      return p.purgado ? null : p;
    };

    setLoading(true);
    setSyncError(null);
    patientMapRef.current.clear();
    setScopedState({ uid: currentUid, tenantId: currentTenantId, items: [] });

    let targetDb: Firestore;
    try {
      targetDb = tenantDatabaseBridge.getFirestoreForTenant(currentTenantId);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'No se pudo inicializar la base de datos de la clínica.';
      console.error(`[usePatients] Error de aislamiento para ${currentTenantId}:`, err);
      setSyncError(msg);
      setLoading(false);
      return;
    }

    // 0. Hidratación instantánea (0 ms) desde índice compacto particionado + hidratación completa desde IndexedDB
    const instId = normalizeInstitutionId(currentTenantId);
    const storage = createTenantStorage(instId);
    try {
      const tombstones = getPatientTombstones(instId);
      const cachedCatalog =
        storage.getJSON<Patient[]>(CATALOG_CACHE_KEY) ||
        storage.getJSON<Patient[]>(LEGACY_LS_CACHE_KEY);
      if (Array.isArray(cachedCatalog) && cachedCatalog.length > 0) {
        cachedCatalog.forEach((rawP) => {
          if (!rawP?.id) return;
          const normalized = normalizeIncomingDoc(rawP.id, rawP as unknown as Record<string, unknown>);
          if (!normalized) return;
          const guarded = applyTombstoneGuard(normalized, tombstones);
          if (guarded) {
            patientMapRef.current.set(guarded.id, guarded);
          }
        });
        if (patientMapRef.current.size > 0) {
          commitScopedItems(Array.from(patientMapRef.current.values()));
          setLoading(false);
        }
      }
    } catch {}

    void storage
      .idbGet<Patient[]>(FULL_IDB_CACHE_KEY)
      .then((idbPatients) => {
        if (cancelled || !Array.isArray(idbPatients) || idbPatients.length === 0) return;
        const tombstones = getPatientTombstones(instId);
        let hydratedAny = false;
        for (const rawP of idbPatients) {
          if (!rawP?.id || liveServerIds.has(rawP.id)) continue;
          const normalized = normalizeIncomingDoc(rawP.id, rawP as unknown as Record<string, unknown>);
          if (!normalized) continue;
          const guarded = applyTombstoneGuard(normalized, tombstones);
          if (!guarded) continue;
          const cur = patientMapRef.current.get(guarded.id);
          if (!cur || getPatientEffectiveRev(guarded) >= getPatientEffectiveRev(cur)) {
            patientMapRef.current.set(guarded.id, guarded);
            hydratedAny = true;
          }
        }
        if (hydratedAny && !cancelled) {
          commitScopedItems(Array.from(patientMapRef.current.values()));
          setLoading(false);
        }
      })
      .catch(() => {});

    // Techo de seguridad para impedir que cualquier corte de red deje la interfaz bloqueada en carga
    const loadingCeilingTimer = window.setTimeout(() => {
      if (!cancelled) {
        setLoading(false);
      }
    }, LOADING_CEILING_MS);

    let cachePersistTimer: number | null = null;
    const schedulePersistPatientsCache = (items: Patient[]) => {
      if (cachePersistTimer !== null) window.clearTimeout(cachePersistTimer);
      cachePersistTimer = window.setTimeout(() => {
        cachePersistTimer = null;
        if (cancelled) return;
        const persist = () => {
          if (cancelled) return;
          persistTenantPatientsSnapshot(instId, items);
        };
        if (typeof window !== 'undefined' && 'requestIdleCallback' in window) {
          (window as Window & { requestIdleCallback: (cb: () => void, opts?: { timeout: number }) => number }).requestIdleCallback(
            persist,
            { timeout: 2000 },
          );
        } else {
          persist();
        }
      }, 700);
    };

    const ingestFirestoreDoc = (
      docId: string,
      rawData: Record<string, unknown>,
      tombstones: Record<string, ReturnType<typeof getPatientTombstones>[string]>,
    ) => {
      const nextP = normalizeIncomingDoc(docId, rawData);
      if (!nextP) {
        patientMapRef.current.delete(docId);
        return;
      }
      const nextRev = getPatientEffectiveRev(nextP);
      const tomb = tombstones[docId];

      if (nextP.anulado || nextP.purgado) {
        const existingT = tombstones[docId];
        if (!existingT || nextRev >= existingT.rev || (nextP.purgado && !existingT.purgado)) {
          recordPatientTombstone(
            docId,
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
          patientMapRef.current.delete(docId);
          return;
        }
        patientMapRef.current.set(docId, nextP);
        return;
      }

      if (tomb && nextRev <= tomb.rev) {
        if (tomb.purgado) {
          patientMapRef.current.delete(docId);
        } else {
          const cur = patientMapRef.current.get(docId) || nextP;
          patientMapRef.current.set(docId, {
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
        clearPatientTombstone(docId, nextRev, currentTenantId);
      }
      patientMapRef.current.set(docId, nextP);
    };

    const runLegacyGapFillAndPurgeStale = async () => {
      const catchupKey = `${currentTenantId}:${patientsLimit}:${reloadNonce}`;
      if (legacyCatchupDoneRef.current === catchupKey || cancelled) return;
      legacyCatchupDoneRef.current = catchupKey;
      try {
        const fullSnap = await getDocs(query(collection(targetDb, targetCollection), limit(patientsLimit)));
        if (cancelled) return;
        const tombstones = getPatientTombstones(currentTenantId);
        const authoritativeIds = new Set<string>();
        let changed = false;

        fullSnap.forEach((d) => {
          authoritativeIds.add(d.id);
          liveServerIds.add(d.id);
          if (!patientMapRef.current.has(d.id)) {
            ingestFirestoreDoc(d.id, d.data() as Record<string, unknown>, tombstones);
            changed = true;
          }
        });

        // Si la colección completa cupo dentro del límite, limpiar cualquier ID fantasma de caché local antiguo
        if (!fullSnap.metadata?.fromCache && fullSnap.size < patientsLimit) {
          for (const cachedId of Array.from(patientMapRef.current.keys())) {
            if (!authoritativeIds.has(cachedId) && !liveServerIds.has(cachedId)) {
              patientMapRef.current.delete(cachedId);
              changed = true;
            }
          }
        }

        if (changed && !cancelled) {
          const updatedItems = Array.from(patientMapRef.current.values()).filter((p) => !p.purgado);
          schedulePersistPatientsCache(updatedItems);
          commitScopedItems(updatedItems);
        }
      } catch {
        /* catchup opcional sin bloquear catálogo principal */
      }
    };

    const handleSnapshot = (snapshot: QuerySnapshot<DocumentData>) => {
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
            patientMapRef.current.delete(d.id);
            liveServerIds.delete(d.id);
          }
          return;
        }
        if (!isFromCache) {
          liveServerIds.add(d.id);
        }
        ingestFirestoreDoc(d.id, d.data() as Record<string, unknown>, tombstones);
      });

      const currentItems = Array.from(patientMapRef.current.values()).filter((p) => !p.purgado);
      schedulePersistPatientsCache(currentItems);
      commitScopedItems(currentItems);
      setSyncError(null);
      setLoading(false);

      if (!isFromCache && snapshot.size < patientsLimit) {
        void runLegacyGapFillAndPurgeStale();
      }
    };

    // 1. Escuchar pacientes ordenados por revisión más reciente primero (/institutions/{institutionId}/patients)
    // para que ningún paciente nuevo ni folio prefijado (MC-*, PAC-*) quede fuera del catálogo inicial.
    let unsubFallback: (() => void) | null = null;
    const orderedPatientsQuery = query(
      collection(targetDb, targetCollection),
      orderBy('rev', 'desc'),
      limit(patientsLimit),
    );

    const unsubPatients = onSnapshot(
      orderedPatientsQuery,
      handleSnapshot,
      (err) => {
        if (cancelled) return;
        const code = (err as { code?: string })?.code || '';
        // Respaldo automático sin orderBy si una base dedicada externa carece de índice automático en `rev`
        if (code === 'failed-precondition' && !unsubFallback) {
          unsubFallback = onSnapshot(
            query(collection(targetDb, targetCollection), limit(patientsLimit)),
            handleSnapshot,
            (fallbackErr) => {
              if (cancelled) return;
              console.error(`Firestore ${targetCollection}:`, fallbackErr);
              setSyncError(
                firestoreErrorMessage(
                  fallbackErr,
                  'No se pudo leer el catálogo de pacientes de esta clínica.',
                ),
              );
              setLoading(false);
            },
          );
          return;
        }
        console.error(`Firestore ${targetCollection}:`, err);
        setSyncError(
          firestoreErrorMessage(
            err,
            'No se pudo leer pacientes. Verifique su conexión o permisos de la institución.',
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
      window.clearTimeout(loadingCeilingTimer);
      if (cachePersistTimer !== null) window.clearTimeout(cachePersistTimer);
      if (cloudFlushTimer !== null) window.clearTimeout(cloudFlushTimer);
      unsubPatients();
      unsubFallback?.();
      unsubHcGlobal?.();
      unsubAcheCloud();
      unsubGlobalSync();
    };
  }, [user, activeTenantId, patientsLimit, reloadNonce]);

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
      const targetTenantId = normalizeInstitutionId(tenantDatabaseBridge.getInstitutionId(tenant));
      const targetCollection = tenantDatabaseBridge.getCollectionNamespace('patients', targetTenantId);
      const targetDb = tenantDatabaseBridge.getFirestoreForTenant(targetTenantId);
      const stampedPayload = {
        ...payload,
        institutionId: targetTenantId,
      };

      try {
        await setDoc(doc(targetDb, targetCollection, updatedPatient.id), stampedPayload, { merge: true });
        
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
          institutionId: targetTenantId,
          rev,
        } as Patient;
        void enqueuePatientSyncOp({
          institutionId: targetTenantId,
          patientId: updatedPatient.id,
          rev,
          opType: 'upsert_patient',
          createdByUid: user.uid,
        }).catch((errSync) => {
          console.warn('[usePatients] Error encolando sincronización durable:', errSync);
        });
        if (!AcheSwiftSyncService.isEmbedPatient(updatedPatient.id)) {
          AcheSwiftSyncService.broadcastPatientToAcheSwift(fullMerged, rev, targetTenantId);
        }
        syncPatientToLocalStorageHistorial(fullMerged, targetTenantId, rev);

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
        institutionId: targetTenantId,
        rev,
      } as Patient;
      patientMapRef.current.set(updatedPatient.id, optimistic);
      const nextAll = sortPatients(Array.from(patientMapRef.current.values()).filter((p) => !p.purgado));
      persistTenantPatientsSnapshot(targetTenantId, nextAll);
      setScopedState((prev) => {
        if (prev.uid !== user.uid || prev.tenantId !== targetTenantId) {
          return { uid: user.uid, tenantId: targetTenantId, items: [optimistic] };
        }
        const has = prev.items.some((p) => p.id === updatedPatient.id);
        const next = has
          ? prev.items.map((p) => (p.id === updatedPatient.id ? optimistic : p))
          : [...prev.items, optimistic];
        return { uid: user.uid, tenantId: targetTenantId, items: sortPatients(next) };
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
        const normTid = normalizeInstitutionId(tenant.id);
        persistTenantPatientsSnapshot(normTid, nextItems);
        syncPatientToLocalStorageHistorial(merged, normTid, rev);
        setScopedState((prev) =>
          prev.uid === user.uid && prev.tenantId === normTid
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
          'soft_delete',
          'expediente',
          id,
          {
            paciente: existing.nombre,
            motivo: meta?.motivo || 'Anulación lógica de expediente',
            actor: actorNombre,
          },
          { uid: user.uid, nombre: actorNombre },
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
      const normTid = normalizeInstitutionId(tenant.id);
      persistTenantPatientsSnapshot(normTid, nextItems);
      syncPatientToLocalStorageHistorial(merged, normTid, rev);
      setScopedState((prev) =>
        prev.uid === user.uid && prev.tenantId === normTid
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
      const normTid = normalizeInstitutionId(tenant.id);
      persistTenantPatientsSnapshot(normTid, nextItems);
      setScopedState({
        uid: user.uid,
        tenantId: normTid,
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
      const normTid = normalizeInstitutionId(tenant.id);
      persistTenantPatientsSnapshot(normTid, nextItems);
      syncPatientToLocalStorageHistorial(
        {
          ...(existing || { id, nombre: '', fechaIngreso: at, prioridad: 'Verde', estado: 'Ambulatorio', aseguradora: 'Particular', edad: 0 }),
          id,
          purgado: true,
        } as Patient,
        normTid,
        rev,
      );
      setScopedState((prev) =>
        prev.uid === user.uid && prev.tenantId === normTid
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
        'soft_delete',
        'expediente',
        id,
        {
          accion: 'purga_definitiva',
          paciente: existing?.nombre,
          motivo: meta?.motivo || 'Eliminado definitivamente desde Papelera',
          actor: actorNombre,
        },
        { uid: user.uid, nombre: actorNombre },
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
    setPatientsLimit(EXPANDED_PATIENTS_LIMIT);
  }, []);

  const retrySync = useCallback(() => {
    legacyCatchupDoneRef.current = '';
    setReloadNonce((n) => n + 1);
  }, []);

  return {
    patients: isolatedPatients,
    loading: isolatedLoading,
    syncError,
    hasMorePatients: isolatedPatients.length >= patientsLimit,
    loadAllPatients,
    retrySync,
    savePatient,
    deletePatient,
    deletePatientsBulk,
    restorePatient,
    purgePatient,
  };
}
