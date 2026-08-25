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
  deletePatient: (patientId: string) => Promise<void>;
  deletePatientsBulk?: (patientIds: string[]) => Promise<void>;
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

      // Al pasar a Alta desde hospitalización (no ambulatorio) exigir nota de alta en eventos
      if (
        payload.estado === 'Alta' &&
        current &&
        requiresAltaNote(current) &&
        !(current.eventosClinicos ?? []).some((e) => e.type === 'nota_alta') &&
        !(payload.eventosClinicos ?? []).some((e) => e.type === 'nota_alta')
      ) {
        const msg =
          'Para dar de alta a un hospitalizado debe registrar la nota de alta con motivo (panel del paciente → Solicitudes / notas).';
        triggerNotification(msg, 'warning');
        throw new Error(msg);
      }

      if (payload.estado === 'Hospitalizado') {
        payload = { ...payload, hospitalizado: true, esAmbulatorio: false };
      }
      if (payload.estado === 'Ambulatorio') {
        payload = { ...payload, esAmbulatorio: true, hospitalizado: false };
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

      setIsSaving(true);
      try {
        await savePatient(payload, { profile, identity: sessionIdentity });
        setLastSavedId(updatedPatient.id);
        triggerNotification(`Guardado: ${updatedPatient.nombre ?? current?.nombre ?? 'Paciente'}`);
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
      try {
        await deletePatient(patientId);
        triggerNotification('Paciente eliminado');
        setSelectedPatientId(null);
      } catch (e) {
        console.error(e);
        triggerNotification('Error al eliminar', 'error');
      }
      setShowDeleteConfirmation(false);
    },
    [deletePatient, triggerNotification, setSelectedPatientId, setShowDeleteConfirmation],
  );

  const handleDeletePatientsBulk = useCallback(
    async (patientIds: string[]) => {
      if (!deletePatientsBulk) return;
      try {
        await deletePatientsBulk(patientIds);
        triggerNotification(`${patientIds.length} paciente(s) eliminado(s) correctamente`);
        setSelectedPatientId(null);
      } catch (e) {
        console.error(e);
        triggerNotification('Error al eliminar pacientes seleccionados', 'error');
      }
    },
    [deletePatientsBulk, triggerNotification, setSelectedPatientId],
  );

  return {
    handleSavePatient,
    handleDeletePatient,
    handleDeletePatientsBulk,
    isSaving,
    lastSavedId,
  };
}
