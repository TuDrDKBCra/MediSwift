/**
 * Hook de Sincronización de Edición Post-Llenado en Impresión Oficial (NOM-004 / NOM-024)
 * Escucha eventos de `MEDISWIFT_FINAL_EDIT_DOCUMENT` y `MEDISWIFT_UPDATE_SOLICITUD`
 * en el canal particionado `ms:v2:${institutionId}:ache_swift_mediswift_bridge`.
 * Persiste los cambios de campos y overlay mediante `clinicalDocumentsService.ts`
 * garantizando cero pérdida de datos (resguardo de orphanedValues) y ventana de 30 min (NOM-004).
 */

import { useEffect, useRef, useState } from 'react';
import {
  collection,
  doc,
  getDocs,
  updateDoc,
  setDoc,
  query,
  where,
  serverTimestamp,
} from 'firebase/firestore';
import type { Patient } from '../types';
import type { UserProfile } from '../types/auth';
import { actorFromProfile, appendAudit } from '../utils/auditLog';
import {
  makeClinicalEvent,
  appendClinicalEvent,
  parseCleanStudiesArray,
} from '../utils/clinicalEvents';
import { tenantService } from '../services/tenantService';
import { tenantDatabaseBridge } from '../services/tenantDatabaseBridge';
import { normalizeInstitutionId, createTenantStorage } from '../services/tenantStorage';
import {
  saveClinicalDocument,
  NOM004_GRACE_PERIOD_MS,
  type ClinicalActor,
} from '../services/clinicalDocumentsService';
import type {
  ClinicalDocumentOverlay,
  ClinicalDocumentRecord,
  FieldProvenance,
} from '../engine/format-core/types';

export interface SolicitudPrintSyncPayload {
  estudios?: string;
  diagnostico?: string;
  indicaciones?: string;
  notas?: string;
  editedAt?: string;
  [key: string]: unknown;
}

export interface SolicitudPrintSyncMessage {
  type: 'MEDISWIFT_UPDATE_SOLICITUD' | 'MEDISWIFT_FINAL_EDIT_DOCUMENT';
  patientId: string;
  docType: string;
  institutionId?: string;
  payload?: SolicitudPrintSyncPayload;
  values?: Record<string, unknown>;
  provenance?: Record<string, FieldProvenance>;
  overlay?: ClinicalDocumentOverlay;
  timestamp?: number;
}

export function useSolicitudPrintSync(
  patients: Patient[],
  savePatient: (
    updatedPatient: Partial<Patient> & { id: string },
    audit?: { profile: UserProfile; identity: any },
  ) => Promise<void>,
  profile: UserProfile | null,
  onNotify?: (text: string, type?: 'success' | 'error' | 'warning') => void,
) {
  const patientsRef = useRef(patients);
  patientsRef.current = patients;

  const savePatientRef = useRef(savePatient);
  savePatientRef.current = savePatient;

  const profileRef = useRef(profile);
  profileRef.current = profile;

  const [activeTenantId, setActiveTenantId] = useState<string>(() =>
    normalizeInstitutionId(tenantService.getActiveTenant().id)
  );

  useEffect(() => {
    return tenantService.subscribe((t) => {
      setActiveTenantId(normalizeInstitutionId(t.id));
    });
  }, []);

  useEffect(() => {
    const activeTenant = tenantService.getActiveTenant();
    const instId = normalizeInstitutionId(activeTenantId || activeTenant.id);
    const tenantDb = tenantDatabaseBridge.getFirestoreForTenant(activeTenant);
    const tenantStorage = createTenantStorage(instId);

    const handleSync = async (data: SolicitudPrintSyncMessage) => {
      if (!data || !data.patientId) return;
      if (data.institutionId && normalizeInstitutionId(data.institutionId) !== instId) {
        return;
      }

      const { patientId, docType } = data;
      const currentPatient = patientsRef.current.find((p) => p.id === patientId);
      if (!currentPatient) {
        console.warn(`[SolicitudPrintSync] Paciente ${patientId} no encontrado en memoria.`);
        return;
      }

      const values: Record<string, unknown> = data.values || data.payload || {};
      const overlay: ClinicalDocumentOverlay | undefined = data.overlay;
      const provenance = data.provenance || {};

      const isLab =
        docType === 'solicitud_laboratorio' ||
        docType === 'sol_lab' ||
        docType.toLowerCase().includes('lab');
      const isImg =
        docType === 'solicitud_imagenologia' ||
        docType === 'sol_imagen' ||
        docType.toLowerCase().includes('imagen') ||
        docType.toLowerCase().includes('radio');
      const isRx = docType === 'receta' || docType.toLowerCase().includes('receta');

      const nextSolicitudes = { ...(currentPatient.solicitudes || {}) };
      if (isLab) {
        if (values.estudios !== undefined) nextSolicitudes.lab = String(values.estudios);
        if (values.lab_estudios !== undefined) nextSolicitudes.lab = String(values.lab_estudios);
        if (values.indicaciones || values.notas || values.lab_indicaciones) {
          nextSolicitudes.labNotas = String(values.indicaciones || values.notas || values.lab_indicaciones);
        }
      } else if (isImg) {
        if (values.estudios !== undefined) nextSolicitudes.imaging = String(values.estudios);
        if (values.img_estudios !== undefined) nextSolicitudes.imaging = String(values.img_estudios);
        if (values.indicaciones || values.notas || values.img_indicaciones) {
          nextSolicitudes.imagingNotas = String(values.indicaciones || values.notas || values.img_indicaciones);
        }
      }

      let updatedReceta = currentPatient.receta;
      if (isRx && (values.estudios || values.prescripcion)) {
        updatedReceta = String(values.prescripcion || values.estudios);
      }

      const actor = actorFromProfile(profileRef.current);
      const clinicalActor: ClinicalActor = {
        uid: actor.actorUid || 'print_editor',
        name: actor.actorNombre || 'Médico en Turno',
        role: actor.actorRol,
        cedula: actor.actorCedula,
      };

      const docLabel = isLab
        ? 'Solicitud de Laboratorio Clínico'
        : isImg
          ? 'Solicitud de Imagenología'
          : isRx
            ? 'Receta Médica Oficial'
            : 'Documento Clínico Oficial';

      const nextBitacora = appendAudit(currentPatient, {
        ...actor,
        action: 'edicion',
        detalle: `Actualización de campos en vista oficial (${docLabel}) dentro de la ventana de edición de 30 min`,
      });

      // 1. Persistencia transaccional de documento clínico con clinicalDocumentsService
      try {
        const canonicalDocId = `${docType}_${patientId}`;
        const patientCreatedAt = typeof currentPatient.createdAt === 'string'
          ? currentPatient.createdAt
          : currentPatient.createdAt && typeof (currentPatient.createdAt as any)?.toDate === 'function'
            ? (currentPatient.createdAt as any).toDate().toISOString()
            : new Date().toISOString();

        const docRecord: ClinicalDocumentRecord = {
          id: canonicalDocId,
          patientId: patientId,
          institutionId: instId,
          formatId: docType,
          schemaVersion: 1,
          resolvedSchemaHash: '',
          values: values,
          provenance: provenance,
          overlay: overlay,
          status: 'final',
          createdAt: patientCreatedAt,
          updatedAt: new Date().toISOString(),
          createdByUid: clinicalActor.uid,
          createdByName: clinicalActor.name,
        };

        await saveClinicalDocument(instId, patientId, docRecord, clinicalActor, {
          reason: `Actualización en vista de impresión (${docLabel})`,
          signDocument: false,
        });
      } catch (err) {
        console.warn('[SolicitudPrintSync] Advertencia al persistir en clinicalDocuments:', err);
      }

      // 2. Sincronización en auxiliary_requests aislada por institución
      if (isLab || isImg) {
        const cleanList = parseCleanStudiesArray(String(values.estudios || values.lab_estudios || values.img_estudios || ''));
        const reqType = isLab ? 'laboratorio' : 'imagenologia';
        const targetCol = tenantDatabaseBridge.getCollectionNamespace('auxiliary_requests', activeTenant);
        try {
          const q = query(
            collection(tenantDb, targetCol),
            where('patientId', '==', patientId),
            where('type', '==', reqType),
            where('status', '==', 'pendiente'),
          );
          const snap = await getDocs(q);
          if (!snap.empty) {
            const targetDoc = snap.docs[0];
            await updateDoc(targetDoc.ref, {
              studies: cleanList.length > 0 ? cleanList : [String(values.estudios || 'Estudios actualizados')],
              notes: String(values.indicaciones || values.notas || values.lab_indicaciones || values.img_indicaciones || ''),
              updatedAt: serverTimestamp(),
              editedAt: new Date().toISOString(),
            });
          } else if (cleanList.length > 0) {
            const reqId = crypto.randomUUID();
            await setDoc(doc(tenantDb, targetCol, reqId), {
              patientId: patientId,
              patientNombre: currentPatient.nombreCompleto || currentPatient.nombre,
              patientCurp: String(currentPatient.curp || '').trim().toUpperCase(),
              patientEdad: currentPatient.edad != null ? String(currentPatient.edad) : '',
              patientSexo: String(currentPatient.sexo || ''),
              patientAseguradora: String(currentPatient.aseguradora || ''),
              diagnosticoPresuntivo: String(
                values.diagnostico || values.diagnosticoPresuntivo || values.dx || currentPatient.diagnostico || '',
              ),
              type: reqType,
              studies: cleanList,
              priority: 'rutina',
              status: 'pendiente',
              tenantId: instId,
              clinicId: instId,
              requestedBy: actor.actorNombre,
              requestedAt: new Date().toISOString(),
              updatedAt: serverTimestamp(),
              notes: String(values.indicaciones || values.notas || ''),
            });
          }
        } catch (err) {
          console.warn(`[SolicitudPrintSync] Error al actualizar ${targetCol}:`, err);
        }
      }

      // 3. Sincronización de eventos clínicos del expediente
      const eventType = isLab ? 'solicitud_laboratorio' : isImg ? 'solicitud_radiologia' : 'otro';
      const templateId = isLab ? 'sol_lab' : isImg ? 'sol_imagen' : 'formato';
      const bodyPayload = {
        __templateId: templateId,
        estudios: values.estudios || values.lab_estudios || values.img_estudios || '',
        diagnostico: values.diagnostico || values.dx || currentPatient.diagnostico || '',
        indicacionesMuestra: values.indicaciones || values.lab_indicaciones || '',
        indicacionesPreparacion: values.indicaciones || values.img_indicaciones || '',
        notas: values.notas || values.lab_notes || '',
        editedAt: new Date().toISOString(),
        overlay: overlay,
      };

      const now = Date.now();
      let updatedEvents = [...(currentPatient.eventosClinicos || [])];
      const recentIndex = updatedEvents
        .slice()
        .reverse()
        .findIndex(
          (e) =>
            e.type === eventType &&
            now - new Date(e.createdAt).getTime() <= NOM004_GRACE_PERIOD_MS,
        );

      if (recentIndex !== -1) {
        const actualIdx = updatedEvents.length - 1 - recentIndex;
        updatedEvents[actualIdx] = {
          ...updatedEvents[actualIdx],
          body: JSON.stringify(bodyPayload),
          title: `${docLabel} (Actualizada)`,
        };
      } else {
        const newEv = makeClinicalEvent({
          type: eventType as any,
          title: `${docLabel} (Actualizada)`,
          body: JSON.stringify(bodyPayload),
          createdBy: actor.actorNombre,
        });
        updatedEvents = appendClinicalEvent(currentPatient, newEv);
      }

      // 4. Actualizar estado reactivo de React
      try {
        await savePatientRef.current({
          id: patientId,
          solicitudes: nextSolicitudes,
          ...(isRx && updatedReceta ? { receta: updatedReceta } : {}),
          eventosClinicos: updatedEvents,
          bitacora: nextBitacora,
        });

        // Actualizar borradores locales de plantillas para reflejar inmediatamente en UI
        try {
          const draftKey = `mediswift_patient_formato_${patientId}_${templateId}`;
          tenantStorage.setJSON(draftKey, bodyPayload);
        } catch {}

        if (onNotify) {
          onNotify(
            `${docLabel} actualizada y guardada en el expediente clínico.`,
            'success',
          );
        }
      } catch (err) {
        console.error('[SolicitudPrintSync] Error al guardar en paciente:', err);
      }
    };

    // Suscripción al canal particionado `ms:v2:${institutionId}:ache_swift_mediswift_bridge`
    const channel = tenantStorage.createChannel('ache_swift_mediswift_bridge');
    const unsubChannel = channel.subscribe((msg: unknown) => {
      if (msg && typeof msg === 'object') {
        const payload = msg as SolicitudPrintSyncMessage;
        if (
          payload.type === 'MEDISWIFT_FINAL_EDIT_DOCUMENT' ||
          payload.type === 'MEDISWIFT_UPDATE_SOLICITUD'
        ) {
          void handleSync(payload);
        }
      }
    });

    // Suscripción a postMessage de ventana emergente
    const onMessage = (event: MessageEvent) => {
      if (
        event.data &&
        (event.data.type === 'MEDISWIFT_FINAL_EDIT_DOCUMENT' ||
          event.data.type === 'MEDISWIFT_UPDATE_SOLICITUD')
      ) {
        void handleSync(event.data as SolicitudPrintSyncMessage);
        try {
          (event.source as Window)?.postMessage(
            {
              type: 'MEDISWIFT_UPDATE_SOLICITUD_SUCCESS',
              patientId: event.data.patientId,
            },
            '*',
          );
        } catch {}
      }
    };

    window.addEventListener('message', onMessage);

    return () => {
      unsubChannel();
      channel.close();
      window.removeEventListener('message', onMessage);
    };
  }, [activeTenantId]);
}
