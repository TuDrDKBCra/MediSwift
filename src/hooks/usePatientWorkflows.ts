import { useCallback, useState } from 'react';
import type { User } from 'firebase/auth';
import type { Patient, Notification } from '../types';
import type { UserProfile } from '../types/auth';
import type { SessionIdentity } from '../types/comms';
import { requiresAltaNote } from '../constants/clinicalWorkflow';
import {
  hasHistoriaClinicaInicial,
  makeClinicalEvent,
  appendClinicalEvent,
} from '../utils/clinicalEvents';
import { syncPatientFinanzas } from '../services/billingEngine';
import { releaseBedForDischargedPatient } from '../services/bedService';

export interface UsePatientWorkflowsOptions {
  user: User | null;
  profile: UserProfile | null;
  patients: Patient[];
  senderName: string;
  sessionIdentity?: SessionIdentity | null;
  savePatient: (
    patient: Partial<Patient> & { id: string },
    audit?: { profile: UserProfile; identity: SessionIdentity | null },
  ) => Promise<void>;
  deletePatient: (
    patientId: string,
    meta?: { actorNombre?: string; actorUid?: string; motivo?: string },
  ) => Promise<void>;
  deletePatientsBulk?: (patientIds: string[]) => Promise<void>;
  restorePatient?: (
    patientId: string,
    meta?: { actorNombre?: string; actorUid?: string },
  ) => Promise<void>;
  purgePatient?: (
    patientId: string,
    meta?: { actorNombre?: string; actorUid?: string; motivo?: string },
  ) => Promise<void>;
  triggerNotification: (text: string, type?: Notification['type']) => void;
  setSelectedPatientId: (id: string | null) => void;
  setShowDeleteConfirmation: (show: boolean) => void;
}


export function usePatientWorkflows({
  user,
  profile,
  patients,
  senderName,
  sessionIdentity = null,
  savePatient,
  deletePatient,
  deletePatientsBulk,
  restorePatient,
  purgePatient,
  triggerNotification,
  setSelectedPatientId,
  setShowDeleteConfirmation,
}: UsePatientWorkflowsOptions) {
  const [isSaving, setIsSaving] = useState(false);
  const [lastSavedId, setLastSavedId] = useState<string | null>(null);

  const handleSavePatient = useCallback(
    async (updatedPatient: Partial<Patient> & { id: string }) => {
      if (!profile) {
        const msg = 'Sesión incompleta: no se puede guardar. Cierre sesión y vuelva a entrar.';
        triggerNotification(msg, 'error');
        throw new Error(msg);
      }
      if (!user) {
        const msg = 'Sin sesión de Firebase. Vuelva a iniciar sesión.';
        triggerNotification(msg, 'error');
        throw new Error(msg);
      }

      const current = patients.find((p) => p.id === updatedPatient.id);
      let payload = { ...updatedPatient };

      // Al pasar a Alta desde hospitalización (no ambulatorio) exigir nota de egreso / alta (NOM-004 y NOM-024)
      const hasNotaEgreso = (p?: Partial<Patient>) => {
        const notasRaw = (p as any)?.notasClinicas;
        const notasList = Array.isArray(notasRaw)
          ? notasRaw
          : (notasRaw && typeof notasRaw === 'object' ? Object.values(notasRaw) : []);
        return Boolean(
          (p?.eventosClinicos ?? []).some((e) => e.type === 'nota_alta' || (e.type as string) === 'nota_egreso') ||
          notasList.some((n: any) =>
            String(n?.tipo || n?.docType || '').toLowerCase().includes('egreso') ||
            String(n?.tipo || n?.docType || '').toLowerCase().includes('alta'),
          ),
        );
      };
      if (
        payload.estado === 'Alta' &&
        current &&
        requiresAltaNote(current) &&
        !hasNotaEgreso(current) &&
        !hasNotaEgreso(payload)
      ) {
        const msg =
          'Para dar de alta a un paciente hospitalizado por cualquier motivo es obligatorio registrar primero la Nota de Egreso (NOM-004-SSA3-2012).';
        triggerNotification(msg, 'warning');
        throw new Error(msg);
      }

      if (
        (payload.estado === 'En consulta' || payload.estado === 'En Consulta') &&
        current &&
        !payload.medicoAtencion &&
        !current.medicoAtencion
      ) {
        const role = profile?.role || '';
        const isMedico = ['medico', 'cirujano', 'especialista', 'director'].includes(String(role));
        if (isMedico || !current.medicoAtencion) {
          payload = { ...payload, medicoAtencion: senderName };
        }
      }
      // enfermeraAtencion has been removed per user request
      if (payload.estado === 'Hospitalizado') {
        payload = { ...payload, hospitalizado: true, esAmbulatorio: false };
      }
      if (payload.estado === 'Ambulatorio') {
        payload = { ...payload, esAmbulatorio: true, hospitalizado: false };
      }
      if (payload.estado === 'Alta') {
        const targetBedId = payload.camaId || current?.camaId;
        const hadBed = Boolean(targetBedId || current?.camaLabel || current?.hospitalizado);

        if (hadBed) {
          try {
            await releaseBedForDischargedPatient(
              updatedPatient.id,
              targetBedId,
              senderName || profile?.nombre,
            );
          } catch (bedErr) {
            console.warn('[usePatientWorkflows] Error al liberar cama del paciente dado de alta:', bedErr);
          }
        }

        payload = {
          ...payload,
          hospitalizado: false,
          camaId: '',
          camaLabel: '',
          areaId: '',
          habitacion: '',
          fechaAsignacionCama: '',
        };
      }

      // Registrar eventos al completar HC / signos / solicitudes
      if (current && payload.historiaClinicaCompleta && !hasHistoriaClinicaInicial(current)) {
        const ev = makeClinicalEvent({
          type: 'historia_clinica',
          createdBy: senderName,
          body: 'Historia clínica / nota médica inicial capturada',
        });
        payload.eventosClinicos = appendClinicalEvent(
          { ...current, ...payload } as Patient,
          ev,
        );
      }

      // Si no viene finanzas explícito y hay cambios clínicos o de estado, mantener finanzas sincronizado
      const fullPatient: Patient = { ...current, ...payload } as Patient;
      if (
        !payload.finanzas &&
        (payload.solicitudes ||
          payload.estado ||
          payload.camaId ||
          payload.historiaClinicaCompleta ||
          payload.eventosClinicos ||
          current?.solicitudes)
      ) {
        const synced = syncPatientFinanzas(fullPatient);
        payload.finanzas = synced.finanzas;
      }

      setIsSaving(true);
      try {
        const silent = Object.keys(updatedPatient).every((k) => k === 'id' || k === 'bitacora');
        await savePatient(payload, { profile, identity: sessionIdentity });
        setLastSavedId(updatedPatient.id);
        if (!silent) {
          triggerNotification(`Guardado: ${updatedPatient.nombre ?? current?.nombre ?? 'Paciente'}`);
        }
      } catch (e) {
        console.error(e);
        const offline = typeof navigator !== 'undefined' && !navigator.onLine;
        const msg =
          offline
            ? 'Sin internet: no se pudo guardar. Reintente al recuperar la red.'
            : e instanceof Error
              ? e.message
              : 'Error al guardar en Firebase';
        triggerNotification(msg, 'error');
        throw e instanceof Error ? e : new Error(msg);
      } finally {
        setIsSaving(false);
      }
    },
    [savePatient, triggerNotification, profile, user, sessionIdentity, patients, senderName],
  );

  const handleDeletePatient = useCallback(
    async (patientId: string) => {
      const patient = patients.find((p) => p.id === patientId);
      if (patient?.camaId || patient?.hospitalizado) {
        try {
          await releaseBedForDischargedPatient(patientId, patient.camaId, profile?.nombre);
        } catch (bedErr) {
          console.warn('[usePatientWorkflows] Error al liberar cama al anular paciente:', bedErr);
        }
      }
      try {
        await deletePatient(patientId, {
          actorNombre: profile?.nombre,
          actorUid: profile?.uid,
          motivo: 'Anulado desde el expediente',
        });
        triggerNotification('Expediente anulado. Queda en papelera con rastro.');
        setSelectedPatientId(null);
      } catch (e) {
        console.error(e);
        triggerNotification('Error al anular el expediente', 'error');
      }
      setShowDeleteConfirmation(false);
    },
    [deletePatient, triggerNotification, setSelectedPatientId, setShowDeleteConfirmation, profile],
  );

  const handleDeletePatientsBulk = useCallback(
    async (patientIds: string[]) => {
      if (!deletePatientsBulk) return;
      try {
        await deletePatientsBulk(patientIds);
        triggerNotification(`${patientIds.length} expediente(s) anulados (se conservan en papelera)`);
        setSelectedPatientId(null);
      } catch (e) {
        console.error(e);
        triggerNotification('Error al anular los expedientes seleccionados', 'error');
      }
    },
    [deletePatientsBulk, triggerNotification, setSelectedPatientId],
  );

  const handleRestorePatient = useCallback(
    async (patientId: string) => {
      if (!restorePatient) return;
      try {
        await restorePatient(patientId, {
          actorNombre: profile?.nombre,
          actorUid: profile?.uid,
        });
        triggerNotification('Expediente restaurado');
      } catch (e) {
        console.error(e);
        triggerNotification('Error al restaurar', 'error');
      }
    },
    [restorePatient, triggerNotification, profile],
  );

  const handlePurgePatient = useCallback(
    async (patientId: string) => {
      if (!purgePatient) return;
      try {
        await purgePatient(patientId, {
          actorNombre: profile?.nombre,
          actorUid: profile?.uid,
          motivo: 'Eliminado definitivamente desde Papelera',
        });
        triggerNotification('Expediente eliminado definitivamente en ambos sistemas');
        setSelectedPatientId(null);
      } catch (e) {
        console.error(e);
        triggerNotification('Error al eliminar definitivamente el expediente', 'error');
      }
    },
    [purgePatient, triggerNotification, setSelectedPatientId, profile],
  );

  return {
    handleSavePatient,
    handleDeletePatient,
    handleDeletePatientsBulk,
    handleRestorePatient,
    handlePurgePatient,
    isSaving,
    lastSavedId,
  };
}
