import { useState, useCallback, useEffect } from 'react';
import {
  collection,
  query,
  where,
  orderBy,
  limit,
  onSnapshot,
  doc,
  getDoc,
  setDoc,
  updateDoc,
  serverTimestamp,
  type Firestore,
} from 'firebase/firestore';
import { onAuthStateChanged, type User } from 'firebase/auth';
import { auth } from '../lib/firebase';
import { getAcheSwiftBridge } from '../lib/acheSwiftFirebase';
import type {
  AuxiliaryRequest,
  AuxiliaryRequestStatus,
  AuxiliaryRequestType,
} from '../types/auxiliary';
import type { AuditAction, Patient } from '../types';
import { appendAudit } from '../utils/auditLog';
import { tenantService } from '../services/tenantService';
import { tenantDatabaseBridge } from '../services/tenantDatabaseBridge';
import { normalizeInstitutionId } from '../services/tenantStorage';

export interface UseAuxiliaryRequestsOptions {
  enabled?: boolean;
  verifiedUser?: User | null;
  allowUnauthenticated?: boolean;
}

export type CreateAuxiliaryRequestInput = Omit<
  AuxiliaryRequest,
  'id' | 'status' | 'requestedAt'
> & {
  status?: AuxiliaryRequestStatus;
  requestedAt?: string;
};

async function appendPatientAuditEntry(
  targetDb: Firestore,
  instId: string,
  patientId: string,
  action: AuditAction,
  actorNombre: string,
  detalle: string,
) {
  if (!patientId) return;
  try {
    const patientsCol = tenantDatabaseBridge.getCollectionNamespace('patients', instId);
    const patientDocRef = doc(targetDb, patientsCol, patientId);
    const snap = await getDoc(patientDocRef);
    const existingPatient = snap.exists() ? (snap.data() as Patient) : null;
    const nextBitacora = appendAudit(existingPatient, {
      action,
      actorNombre: actorNombre || 'Personal',
      detalle,
    });
    await setDoc(
      patientDocRef,
      { bitacora: nextBitacora, updatedAt: serverTimestamp() },
      { merge: true },
    );
  } catch (err) {
    console.warn('[useAuxiliaryRequests] No se pudo registrar bitácora en paciente:', err);
  }
}

const auxiliaryCacheByScope = new Map<string, AuxiliaryRequest[]>();

export function useAuxiliaryRequests(
  patientId?: string,
  type?: AuxiliaryRequestType,
  options?: UseAuxiliaryRequestsOptions,
) {
  const enabled = options?.enabled !== false;
  const allowUnauthenticated = options?.allowUnauthenticated === true;
  const hasExplicitVerifiedUser = options !== undefined && 'verifiedUser' in options;

  const [authUid, setAuthUid] = useState<string | null>(() => auth.currentUser?.uid ?? null);
  const [scopedRequests, setScopedRequests] = useState<{
    uid: string;
    tenantId: string;
    items: AuxiliaryRequest[];
  }>({
    uid: '',
    tenantId: '',
    items: [],
  });
  const [loading, setLoading] = useState(true);
  const [activeTenantId, setActiveTenantId] = useState<string>(() =>
    normalizeInstitutionId(tenantService.getActiveTenant().id),
  );

  useEffect(() => {
    if (hasExplicitVerifiedUser) return;
    return onAuthStateChanged(auth, (u) => {
      setAuthUid(u?.uid ?? null);
    });
  }, [hasExplicitVerifiedUser]);

  const effectiveUid = hasExplicitVerifiedUser
    ? options?.verifiedUser?.uid ?? null
    : authUid;
  const scopeUid = effectiveUid || (allowUnauthenticated ? '__portal__' : '');
  const canSubscribe = enabled && Boolean(scopeUid);

  // Escuchar cambios síncronos de inquilino/hospital para re-aislar al instante (0.00 ms)
  useEffect(() => {
    return tenantService.subscribe((t) => setActiveTenantId(normalizeInstitutionId(t.id)));
  }, []);

  useEffect(() => {
    if (!canSubscribe) {
      setScopedRequests({ uid: '', tenantId: '', items: [] });
      setLoading(false);
      return;
    }

    const instId = normalizeInstitutionId(activeTenantId);
    const colName = tenantDatabaseBridge.getCollectionNamespace('auxiliary_requests', instId);
    const cacheKey = `${scopeUid}::${instId}::${patientId ?? '*'}::${type ?? '*'}`;
    const cached = auxiliaryCacheByScope.get(cacheKey);
    let cancelled = false;
    let bridgeUnsub: (() => void) | null = null;
    const primaryMap = new Map<string, AuxiliaryRequest>();
    const bridgeMap = new Map<string, AuxiliaryRequest>();

    // Hidratación instantánea (0ms) solo si el caché pertenece al mismo uid + hospital + filtros
    setScopedRequests({ uid: scopeUid, tenantId: instId, items: cached ?? [] });
    setLoading(!cached);

    let targetDb: Firestore;
    try {
      targetDb = tenantDatabaseBridge.getFirestoreForTenant(instId);
    } catch (err) {
      console.error(`[useAuxiliaryRequests] Error de aislamiento (${instId}):`, err);
      setLoading(false);
      return;
    }

    const publishMerged = () => {
      if (cancelled || instId !== normalizeInstitutionId(tenantService.getActiveTenant().id)) return;
      const merged = new Map<string, AuxiliaryRequest>();
      primaryMap.forEach((val, key) => merged.set(key, val));
      bridgeMap.forEach((val, key) => {
        const prev = merged.get(key);
        if (prev?.status === 'completado' && val.status !== 'completado') return;
        merged.set(key, val);
      });

      const items = Array.from(merged.values()).filter((r) => {
        if (patientId && r.patientId !== patientId) return false;
        if (type && r.type !== type) return false;
        return true;
      });
      items.sort((a, b) => String(b.requestedAt || '').localeCompare(String(a.requestedAt || '')));
      auxiliaryCacheByScope.set(cacheKey, items);
      setScopedRequests({ uid: scopeUid, tenantId: instId, items });
      setLoading(false);
    };

    const buildQuery = (firestoreInstance: Firestore) => {
      if (patientId && type) {
        return query(
          collection(firestoreInstance, colName),
          where('patientId', '==', patientId),
          where('type', '==', type),
          orderBy('requestedAt', 'desc'),
          limit(100),
        );
      } else if (patientId) {
        return query(
          collection(firestoreInstance, colName),
          where('patientId', '==', patientId),
          orderBy('requestedAt', 'desc'),
          limit(100),
        );
      } else if (type) {
        return query(
          collection(firestoreInstance, colName),
          where('type', '==', type),
          orderBy('requestedAt', 'desc'),
          limit(150),
        );
      }
      return query(collection(firestoreInstance, colName), orderBy('requestedAt', 'desc'), limit(150));
    };

    const belongsToActiveTenant = (data: AuxiliaryRequest & { institutionId?: string }) => {
      if (data.institutionId && normalizeInstitutionId(data.institutionId) !== instId) return false;
      if (data.tenantId && normalizeInstitutionId(data.tenantId) !== instId) return false;
      if (data.clinicId && normalizeInstitutionId(data.clinicId) !== instId) return false;
      return true;
    };

    const unsubscribe = onSnapshot(
      buildQuery(targetDb),
      (snapshot) => {
        if (cancelled || instId !== normalizeInstitutionId(tenantService.getActiveTenant().id)) return;
        // Reconstruir mapa completo para purgar inmediatamente documentos eliminados
        primaryMap.clear();
        snapshot.docs.forEach((docSnap) => {
          const data = docSnap.data() as AuxiliaryRequest & { institutionId?: string };
          if (!belongsToActiveTenant(data)) return;
          primaryMap.set(docSnap.id, { ...data, id: docSnap.id });
        });
        publishMerged();
      },
      (err) => {
        console.error(`[useAuxiliaryRequests] Error fetching auxiliary requests (${colName}):`, err);
        setLoading(false);
      },
    );

    // Puente en tiempo real filtrado con proyecto AcheSwift para solicitudes de Lab/Imagen
    void getAcheSwiftBridge().then((bridge) => {
      if (!bridge?.db || cancelled) return;
      try {
        bridgeUnsub = onSnapshot(
          buildQuery(bridge.db),
          (snap) => {
            if (cancelled || instId !== normalizeInstitutionId(tenantService.getActiveTenant().id)) return;
            bridgeMap.clear();
            snap.docs.forEach((docSnap) => {
              const data = docSnap.data() as AuxiliaryRequest & { institutionId?: string };
              if (!belongsToActiveTenant(data)) return;
              bridgeMap.set(docSnap.id, { ...data, id: docSnap.id });
            });
            publishMerged();
          },
          () => {},
        );
      } catch {
        // ignore bridge errors
      }
    });

    return () => {
      cancelled = true;
      unsubscribe();
      try {
        bridgeUnsub?.();
      } catch {
        // ignore
      }
    };
  }, [patientId, type, activeTenantId, canSubscribe, scopeUid]);

  const createRequest = useCallback(async (req: CreateAuxiliaryRequestInput) => {
    const instId = normalizeInstitutionId(tenantService.getActiveTenant().id);
    const targetDb = tenantDatabaseBridge.getFirestoreForTenant(instId);
    const colName = tenantDatabaseBridge.getCollectionNamespace('auxiliary_requests', instId);
    const id = crypto.randomUUID();
    const nowIso = new Date().toISOString();
    const initialStatus: AuxiliaryRequestStatus = req.status || 'pendiente';
    const payload: Record<string, unknown> = {
      ...req,
      id,
      tenantId: instId,
      clinicId: instId,
      institutionId: instId,
      status: initialStatus,
      requestedAt: req.requestedAt || nowIso,
      ...(initialStatus === 'completado' && !req.completedAt ? { completedAt: nowIso } : {}),
      updatedAt: serverTimestamp(),
    };
    await setDoc(doc(targetDb, colName, id), payload, { merge: true });
    void getAcheSwiftBridge().then((bridge) => {
      if (bridge?.db) {
        setDoc(doc(bridge.db, colName, id), { ...payload, updatedAt: nowIso }, { merge: true }).catch(
          () => {},
        );
      }
    });
    if (req.patientId) {
      await appendPatientAuditEntry(
        targetDb,
        instId,
        req.patientId,
        'nota',
        req.completedBy || req.requestedBy || 'Personal',
        `${initialStatus === 'completado' ? 'Registro directo' : 'Solicitud'} de ${
          req.type === 'laboratorio' ? 'Laboratorio' : 'Imagenología'
        }: ${(req.studies || []).join(', ')}`,
      );
    }
    return id;
  }, []);

  const completeRequest = useCallback(
    async (
      id: string,
      completedBy: string,
      resultsText: string,
      resultAttachments: { url: string; name: string }[] = [],
    ) => {
      const instId = normalizeInstitutionId(tenantService.getActiveTenant().id);
      const targetDb = tenantDatabaseBridge.getFirestoreForTenant(instId);
      const colName = tenantDatabaseBridge.getCollectionNamespace('auxiliary_requests', instId);
      const completedAt = new Date().toISOString();
      const patch = {
        status: 'completado' as const,
        completedBy,
        completedAt,
        resultsText,
        resultAttachments,
      };
      await setDoc(
        doc(targetDb, colName, id),
        {
          ...patch,
          updatedAt: serverTimestamp(),
        },
        { merge: true },
      );

      const req = scopedRequests.items.find((r) => r.id === id);
      const targetPatientId = req?.patientId || (id.startsWith('aux_') ? id.slice(4) : '');
      const patientsCol = tenantDatabaseBridge.getCollectionNamespace('patients', instId);
      const acheQueueCol = tenantDatabaseBridge.getCollectionNamespace('ache_queue', instId);

      // Sincronizar resultado conservando historial previo de estudiosAuxiliares + bitácora NOM-004
      if (targetPatientId) {
        const patientDocRef = doc(targetDb, patientsCol, targetPatientId);
        let prevPatient: Patient | null = null;
        let prevHistorial: Record<string, unknown>[] = [];
        try {
          const existingSnap = await getDoc(patientDocRef);
          if (existingSnap.exists()) {
            prevPatient = existingSnap.data() as Patient;
            const rawAux = (existingSnap.data() as any)?.estudiosAuxiliares;
            if (Array.isArray(rawAux?.historial)) {
              prevHistorial = rawAux.historial;
            } else if (rawAux && (rawAux.resultadoTexto || (rawAux.adjuntos && rawAux.adjuntos.length > 0))) {
              prevHistorial = [
                {
                  requestId: rawAux.requestId || `legacy_${rawAux.completadoEn || 'prev'}`,
                  tipo: rawAux.tipo || 'auxiliar',
                  estudios: rawAux.estudios || [],
                  estado: rawAux.estado || 'completado',
                  resultadoTexto: rawAux.resultadoTexto || '',
                  completadoPor: rawAux.completadoPor || '',
                  completadoEn: rawAux.completadoEn || '',
                  adjuntos: rawAux.adjuntos || [],
                },
              ];
            }
          }
        } catch {
          // continuar con historial vacío si falla lectura previa
        }

        const newHistEntry = {
          requestId: id,
          tipo: req?.type || 'auxiliar',
          estudios: req?.studies || [],
          estado: 'completado',
          resultadoTexto: resultsText,
          completadoPor: completedBy,
          completadoEn: completedAt,
          adjuntos: resultAttachments,
        };
        const mergedHistorial = [
          newHistEntry,
          ...prevHistorial.filter((h) => String((h as any)?.requestId || '') !== id),
        ].slice(0, 100);

        const nextBitacora = appendAudit(prevPatient, {
          action: 'nota',
          actorNombre: completedBy || 'Personal',
          detalle: `Resultado completado (${req?.type === 'imagenologia' ? 'Imagenología' : 'Laboratorio'}): ${(req?.studies || []).join(', ') || id}`,
        });

        const patientPatch = {
          estudiosAuxiliares: {
            requestId: id,
            tipo: req?.type || 'auxiliar',
            estudios: req?.studies || [],
            estado: 'completado',
            resultadoTexto: resultsText,
            completadoPor: completedBy,
            completadoEn: completedAt,
            adjuntos: resultAttachments,
            historial: mergedHistorial,
          },
          bitacora: nextBitacora,
          updatedAt: serverTimestamp(),
        };
        try {
          await setDoc(patientDocRef, patientPatch, { merge: true });
        } catch (e) {
          console.warn('[useAuxiliaryRequests] Error actualizando resultado en paciente:', e);
        }

        // Sincronizar espejo en ache_queue para AcheSwift
        const queueDocRef = doc(targetDb, acheQueueCol, targetPatientId);
        const hcPatch = {
          'data.aux_estado': 'completado',
          'data.aux_resultado_texto': resultsText,
          'data.aux_completado_por': completedBy,
          'data.aux_completado_en': completedAt,
          'data.aux_adjuntos': resultAttachments,
          actualizado_server: serverTimestamp(),
          guardado_local: completedAt,
          rev: Date.now(),
        };
        try {
          await setDoc(queueDocRef, hcPatch, { merge: true });
        } catch {
          // ignore
        }

        void getAcheSwiftBridge().then((bridge) => {
          if (!bridge?.db) return;
          setDoc(doc(bridge.db, colName, id), patch, { merge: true }).catch(() => {});
          setDoc(doc(bridge.db, patientsCol, targetPatientId), patientPatch, { merge: true }).catch(
            () => {},
          );
          setDoc(doc(bridge.db, acheQueueCol, targetPatientId), hcPatch, { merge: true }).catch(
            () => {},
          );
        });
      }
    },
    [scopedRequests.items],
  );

  const cancelRequest = useCallback(
    async (id: string, cancelledBy: string, notes?: string) => {
      const instId = normalizeInstitutionId(tenantService.getActiveTenant().id);
      const targetDb = tenantDatabaseBridge.getFirestoreForTenant(instId);
      const colName = tenantDatabaseBridge.getCollectionNamespace('auxiliary_requests', instId);
      const nowIso = new Date().toISOString();
      const payload: Record<string, unknown> = {
        status: 'cancelado',
        completedBy: cancelledBy,
        completedAt: nowIso,
        updatedAt: serverTimestamp(),
      };
      if (notes) payload.notes = notes;

      await updateDoc(doc(targetDb, colName, id), payload);
      void getAcheSwiftBridge().then((bridge) => {
        if (bridge?.db) {
          setDoc(doc(bridge.db, colName, id), { ...payload, updatedAt: nowIso }, { merge: true }).catch(
            () => {},
          );
        }
      });

      const req = scopedRequests.items.find((r) => r.id === id);
      if (req?.patientId) {
        await appendPatientAuditEntry(
          targetDb,
          instId,
          req.patientId,
          'anulacion',
          cancelledBy,
          `Anulación de solicitud (${req.type === 'imagenologia' ? 'Imagenología' : 'Laboratorio'}): ${req.studies.join(', ')}${notes ? ` — Motivo: ${notes}` : ''}`,
        );
      }
    },
    [scopedRequests.items],
  );

  const updateRequest = useCallback(
    async (id: string, patch: Partial<AuxiliaryRequest>) => {
      const instId = normalizeInstitutionId(tenantService.getActiveTenant().id);
      const targetDb = tenantDatabaseBridge.getFirestoreForTenant(instId);
      const colName = tenantDatabaseBridge.getCollectionNamespace('auxiliary_requests', instId);
      const nowIso = new Date().toISOString();
      const payload: Record<string, unknown> = {
        ...patch,
        updatedAt: serverTimestamp(),
      };
      await updateDoc(doc(targetDb, colName, id), payload);
      void getAcheSwiftBridge().then((bridge) => {
        if (bridge?.db) {
          setDoc(doc(bridge.db, colName, id), { ...patch, updatedAt: nowIso }, { merge: true }).catch(
            () => {},
          );
        }
      });

      const req = scopedRequests.items.find((r) => r.id === id);
      const targetPatientId = patch.patientId || req?.patientId;
      if (targetPatientId) {
        await appendPatientAuditEntry(
          targetDb,
          instId,
          targetPatientId,
          'edicion',
          patch.completedBy || patch.validatedBy || req?.completedBy || 'Personal',
          `Actualización de estudio (${req?.type === 'imagenologia' ? 'Imagenología' : 'Laboratorio'}): ${(patch.studies || req?.studies || []).join(', ') || id}`,
        );
      }
    },
    [scopedRequests.items],
  );

  // Aislamiento estricto: solo retornar solicitudes si coinciden con el usuario y hospital activos
  const requests =
    canSubscribe &&
    scopedRequests.uid === scopeUid &&
    normalizeInstitutionId(scopedRequests.tenantId) === normalizeInstitutionId(activeTenantId)
      ? scopedRequests.items
      : [];

  return {
    requests,
    loading,
    createRequest,
    completeRequest,
    cancelRequest,
    updateRequest,
  };
}
