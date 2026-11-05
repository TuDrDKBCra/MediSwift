import { useEffect, useRef } from 'react';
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
import { db } from '../lib/firebase';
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

export interface SolicitudPrintSyncPayload {
  estudios?: string;
  diagnostico?: string;
  indicaciones?: string;
  notas?: string;
  editedAt?: string;
}

export interface SolicitudPrintSyncMessage {
  type: 'MEDISWIFT_UPDATE_SOLICITUD';
  patientId: string;
  docType: string;
  payload: SolicitudPrintSyncPayload;
}

const FIFTEEN_MINUTES_MS = 15 * 60 * 1000;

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

  useEffect(() => {
    const handleSync = async (data: SolicitudPrintSyncMessage) => {
      if (!data || data.type !== 'MEDISWIFT_UPDATE_SOLICITUD' || !data.patientId) return;

      const { patientId, docType, payload } = data;
      const currentPatient = patientsRef.current.find((p) => p.id === patientId);
      if (!currentPatient) {
        console.warn(`[SolicitudPrintSync] Paciente ${patientId} no encontrado en memoria.`);
        return;
      }

      const isLab =
        docType === 'solicitud_laboratorio' ||
        docType === 'sol_lab' ||
        docType.toLowerCase().includes('lab');
      const isImg =
        docType === 'solicitud_imagenologia' ||
        docType === 'sol_imagen' ||
        docType.toLowerCase().includes('imagen') ||
        docType.toLowerCase().includes('radio');

      const nextSolicitudes = { ...(currentPatient.solicitudes || {}) };
      if (isLab) {
        if (payload.estudios !== undefined) {
          nextSolicitudes.lab = payload.estudios;
        }
        if (payload.indicaciones || payload.notas) {
          nextSolicitudes.labNotas = payload.indicaciones || payload.notas;
        }
      } else if (isImg) {
        if (payload.estudios !== undefined) {
          nextSolicitudes.imaging = payload.estudios;
        }
        if (payload.indicaciones || payload.notas) {
          nextSolicitudes.imagingNotas = payload.indicaciones || payload.notas;
        }
      }

      const isRx = docType === 'receta' || docType.toLowerCase().includes('receta');
      let updatedReceta = currentPatient.receta;
      if (isRx && payload.estudios) {
        updatedReceta = payload.estudios;
      }

      const actor = actorFromProfile(profileRef.current);
      const docLabel = isLab
        ? 'Solicitud de Laboratorio Clínico'
        : isImg
          ? 'Solicitud de Imagenología'
          : isRx
            ? 'Receta Médica Oficial'
            : 'Solicitud Médica';

      const nextBitacora = appendAudit(currentPatient, {
        ...actor,
        action: 'edicion',
        detalle: `Edición de campos en vista de impresión (${docLabel}) dentro de ventana de 15 min`,
      });

      // Sincronización en auxiliary_requests aislada por hospital
      if (isLab || isImg) {
        const cleanList = parseCleanStudiesArray(payload.estudios);
        const reqType = isLab ? 'laboratorio' : 'imagenologia';
        const tenant = tenantService.getActiveTenant();
        const targetCol = tenantDatabaseBridge.getCollectionNamespace('auxiliary_requests', tenant);
        try {
          const q = query(
            collection(db, targetCol),
            where('patientId', '==', patientId),
            where('type', '==', reqType),
            where('status', '==', 'pendiente'),
          );
          const snap = await getDocs(q);
          if (!snap.empty) {
            const targetDoc = snap.docs[0];
            await updateDoc(targetDoc.ref, {
              studies: cleanList.length > 0 ? cleanList : [payload.estudios || 'Estudios actualizados'],
              notes: payload.indicaciones || payload.notas || '',
              updatedAt: serverTimestamp(),
              editedAt: payload.editedAt || new Date().toISOString(),
            });
          } else if (cleanList.length > 0) {
            const reqId = crypto.randomUUID();
            await setDoc(doc(db, targetCol, reqId), {
              patientId: patientId,
              patientNombre: currentPatient.nombreCompleto || currentPatient.nombre,
              type: reqType,
              studies: cleanList,
              priority: 'rutina',
              status: 'pendiente',
              tenantId: tenant.id,
              clinicId: tenant.id,
              requestedBy: actor.actorNombre,
              requestedAt: new Date().toISOString(),
              updatedAt: serverTimestamp(),
              notes: payload.indicaciones || payload.notas || '',
            });
          }
        } catch (err) {
          console.warn(`[SolicitudPrintSync] Error al actualizar ${targetCol}:`, err);
        }
      }

      // Sincronización de eventos clínicos
      const eventType = isLab ? 'solicitud_laboratorio' : isImg ? 'solicitud_radiologia' : 'otro';
      const templateId = isLab ? 'sol_lab' : isImg ? 'sol_imagen' : 'formato';
      const bodyPayload = {
        __templateId: templateId,
        estudios: payload.estudios || '',
        diagnostico: payload.diagnostico || currentPatient.diagnostico || '',
        indicacionesMuestra: payload.indicaciones || '',
        indicacionesPreparacion: payload.indicaciones || '',
        notas: payload.notas || '',
        editedAt: payload.editedAt || new Date().toISOString(),
      };

      const now = Date.now();
      let updatedEvents = [...(currentPatient.eventosClinicos || [])];
      const recentIndex = updatedEvents
        .slice()
        .reverse()
        .findIndex(
          (e) =>
            e.type === eventType &&
            now - new Date(e.createdAt).getTime() <= FIFTEEN_MINUTES_MS,
        );

      if (recentIndex !== -1) {
        const actualIdx = updatedEvents.length - 1 - recentIndex;
        updatedEvents[actualIdx] = {
          ...updatedEvents[actualIdx],
          body: JSON.stringify(bodyPayload),
          title: `${docLabel} (Modificada en vista)`,
        };
      } else {
        const newEv = makeClinicalEvent({
          type: eventType as any,
          title: `${docLabel} (Edición rápida)`,
          body: JSON.stringify(bodyPayload),
          createdBy: actor.actorNombre,
        });
        updatedEvents = appendClinicalEvent(currentPatient, newEv);
      }

      // Persistir en Firestore y estado reactivo de React
      try {
        await savePatientRef.current({
          id: patientId,
          solicitudes: nextSolicitudes,
          ...(isRx && updatedReceta ? { receta: updatedReceta } : {}),
          eventosClinicos: updatedEvents,
          bitacora: nextBitacora,
        });

        // Actualizar borradores locales de plantillas para que FormatoEditorModal y vistas muestren los cambios
        try {
          localStorage.setItem(
            `mediswift_patient_formato_${patientId}_${templateId}`,
            JSON.stringify(bodyPayload),
          );
          localStorage.setItem(
            `mediswift_draft_formato_${patientId}_${templateId}`,
            JSON.stringify(bodyPayload),
          );
        } catch {}

        if (onNotify) {
          onNotify(
            `✅ ${docLabel} actualizada y guardada permanentemente en el expediente.`,
            'success',
          );
        }
      } catch (err) {
        console.error('[SolicitudPrintSync] Error al guardar en paciente:', err);
      }
    };

    const onMessage = (event: MessageEvent) => {
      if (event.data && event.data.type === 'MEDISWIFT_UPDATE_SOLICITUD') {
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

    const onStorage = (event: StorageEvent) => {
      if (event.key === 'mediswift_print_edit_sync' && event.newValue) {
        try {
          const parsed = JSON.parse(event.newValue);
          if (parsed && parsed.payload) {
            void handleSync({
              type: 'MEDISWIFT_UPDATE_SOLICITUD',
              patientId: parsed.patientId,
              docType: parsed.docType,
              payload: parsed.payload,
            });
          }
        } catch (e) {
          console.warn('[SolicitudPrintSync] Error al deserializar storage event:', e);
        }
      }
    };

    window.addEventListener('message', onMessage);
    window.addEventListener('storage', onStorage);

    return () => {
      window.removeEventListener('message', onMessage);
      window.removeEventListener('storage', onStorage);
    };
  }, []);
}
