import {
  collection,
  doc,
  getDocs,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import type { Patient } from '../types';
import type { UserProfile } from '../types/auth';
import type { ClinicalEvent } from '../types/clinical';
import { getAcheSwiftBridge } from '../lib/acheSwiftFirebase';
import { tenantService } from '../services/tenantService';
import { tenantDatabaseBridge } from '../services/tenantDatabaseBridge';
import { normalizeInstitutionId } from '../services/tenantStorage';
import { extractEventTemplateValues, mapEventToTemplateId } from './clinicalEvents';
import { actorFromProfile, appendAudit } from './auditLog';

const DELETABLE_REQUEST_TYPES = new Set([
  'solicitud_laboratorio',
  'solicitud_radiologia',
  'interconsulta',
  'indicaciones',
  'nota_enfermeria',
  'consentimiento',
  'receta',
]);

export function isDeletableClinicalRequestEvent(ev?: ClinicalEvent | null): boolean {
  if (!ev || ev.deleted) return false;
  if (DELETABLE_REQUEST_TYPES.has(ev.type)) return true;
  const tplId = mapEventToTemplateId(ev) || '';
  return tplId.startsWith('sol_') || tplId === 'nota_receta';
}

function clearLocalFormatCache(patientId: string, formatId?: string): void {
  if (!formatId || typeof localStorage === 'undefined') return;
  try {
    localStorage.removeItem(`mediswift_patient_formato_${patientId}_${formatId}`);
    localStorage.removeItem(`mediswift_draft_formato_${patientId}_${formatId}`);
    localStorage.removeItem(`mediswift_wip_formato_${patientId}_${formatId}`);
  } catch {
    // ignore storage errors
  }
}

async function cancelFirestoreAuxRequests(
  patientId: string,
  auxKind: 'laboratorio' | 'imagenologia',
  actorName: string,
  explicitReqId?: string,
): Promise<void> {
  try {
    const tenant = tenantService.getActiveTenant();
    const instId = normalizeInstitutionId(tenant.id);
    const targetDb = tenantDatabaseBridge.getFirestoreForTenant(tenant);
    const colName = tenantDatabaseBridge.getCollectionNamespace('auxiliary_requests', instId);
    const nowIso = new Date().toISOString();
    const cancelPatch = {
      status: 'cancelado',
      completedBy: actorName,
      completedAt: nowIso,
      deleted: true,
      deletedAt: nowIso,
    };

    const idsToCancel = new Set<string>();
    if (explicitReqId) idsToCancel.add(explicitReqId);

    if (!explicitReqId) {
      const q = query(
        collection(targetDb, colName),
        where('patientId', '==', patientId),
        where('type', '==', auxKind),
      );
      const snap = await getDocs(q);
      snap.forEach((d) => {
        const st = String((d.data() as Record<string, unknown>)?.status || '');
        if (st !== 'cancelado') idsToCancel.add(d.id);
      });
    }

    for (const id of idsToCancel) {
      await updateDoc(doc(targetDb, colName, id), {
        ...cancelPatch,
        updatedAt: serverTimestamp(),
      }).catch(() => {});

      void getAcheSwiftBridge().then((bridge) => {
        if (bridge?.db) {
          setDoc(doc(bridge.db, colName, id), { ...cancelPatch, updatedAt: nowIso }, { merge: true }).catch(
            () => {},
          );
        }
      });
    }
  } catch (err) {
    console.warn('[clinicalDeleteRequest] Cancelación auxiliary_requests omitida:', err);
  }
}

export interface SoftDeleteRequestInput {
  patient: Patient;
  profile?: UserProfile | null;
  event?: ClinicalEvent | null;
  directSolicitudKind?: 'lab' | 'imaging' | null;
  motivo?: string;
}

/**
 * Construye el parche de eliminación lógica (NOM-004) para una solicitud o documento
 * creado y cancela en segundo plano cualquier registro vinculado en `auxiliary_requests`.
 */
export function buildRequestSoftDeletePatch(input: SoftDeleteRequestInput): Partial<Patient> & { id: string } {
  const { patient, profile, event, directSolicitudKind, motivo } = input;
  const reason = (motivo || '').trim() || 'Solicitud eliminada por el médico';
  const actor = actorFromProfile(profile);
  const nowIso = new Date().toISOString();

  const existingEvents = [...(patient.eventosClinicos ?? [])];
  const parsedEventVals = event ? extractEventTemplateValues(event) : null;
  const tplId = event
    ? mapEventToTemplateId(event)
    : directSolicitudKind === 'lab'
      ? 'sol_lab'
      : directSolicitudKind === 'imaging'
        ? 'sol_imagen'
        : undefined;

  const isLabTarget =
    directSolicitudKind === 'lab' ||
    event?.type === 'solicitud_laboratorio' ||
    tplId === 'sol_lab';
  const isImgTarget =
    directSolicitudKind === 'imaging' ||
    event?.type === 'solicitud_radiologia' ||
    tplId === 'sol_imagen';

  const updatedEvents = existingEvents.map((item) => {
    const shouldMark =
      (event && item.id === event.id) ||
      (!event &&
        !item.deleted &&
        ((isLabTarget && (item.type === 'solicitud_laboratorio' || mapEventToTemplateId(item) === 'sol_lab')) ||
          (isImgTarget && (item.type === 'solicitud_radiologia' || mapEventToTemplateId(item) === 'sol_imagen'))));
    if (!shouldMark) return item;
    return {
      ...item,
      deleted: true,
      deletedAt: nowIso,
      deletedBy: actor.actorNombre,
      revisions: [
        ...(item.revisions ?? []),
        {
          at: nowIso,
          actorNombre: actor.actorNombre,
          detalle: `Solicitud/documento eliminado (borrado lógico): ${reason}`,
        },
      ],
    };
  });

  const nextSolicitudes = { ...(patient.solicitudes || {}) };
  let touchSolicitudes = false;

  if (isLabTarget) {
    const hasRemainingLab = updatedEvents.some(
      (e) => !e.deleted && (e.type === 'solicitud_laboratorio' || mapEventToTemplateId(e) === 'sol_lab'),
    );
    if (!hasRemainingLab || directSolicitudKind === 'lab') {
      nextSolicitudes.lab = '';
      nextSolicitudes.labNotas = '';
      touchSolicitudes = true;
    }
    clearLocalFormatCache(patient.id, 'sol_lab');
    void cancelFirestoreAuxRequests(
      patient.id,
      'laboratorio',
      actor.actorNombre,
      parsedEventVals?.__auxRequestId,
    );
  }

  if (isImgTarget) {
    const hasRemainingImg = updatedEvents.some(
      (e) => !e.deleted && (e.type === 'solicitud_radiologia' || mapEventToTemplateId(e) === 'sol_imagen'),
    );
    if (!hasRemainingImg || directSolicitudKind === 'imaging') {
      nextSolicitudes.imaging = '';
      nextSolicitudes.imagingNotas = '';
      touchSolicitudes = true;
    }
    clearLocalFormatCache(patient.id, 'sol_imagen');
    void cancelFirestoreAuxRequests(
      patient.id,
      'imagenologia',
      actor.actorNombre,
      parsedEventVals?.__auxRequestId,
    );
  }

  if (tplId && tplId !== 'sol_lab' && tplId !== 'sol_imagen') {
    clearLocalFormatCache(patient.id, tplId);
  }

  const label =
    event?.title ||
    (isLabTarget ? 'Solicitud de Laboratorio' : isImgTarget ? 'Solicitud de Imagenología' : 'Documento clínico');

  const updatedBitacora = appendAudit(patient, {
    ...actor,
    action: 'anulacion',
    detalle: `${label} eliminado (${reason})`,
  });

  return {
    id: patient.id,
    eventosClinicos: updatedEvents,
    bitacora: updatedBitacora,
    ...(touchSolicitudes ? { solicitudes: nextSolicitudes } : {}),
  };
}
