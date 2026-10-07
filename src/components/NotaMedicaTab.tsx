import React from 'react';
import type { Patient, Theme } from '../types';
import type { UserProfile } from '../types/auth';
import { HistoriaClinicaSuite } from './clinical/HistoriaClinicaSuite';

interface Props {
  patient: Patient;
  onSave: (patient: Partial<Patient> & { id: string }) => void;
  theme: Theme;
  readOnly?: boolean;
  profile?: UserProfile | null;
  initialDocTipo?: string;
}

/**
 * Historia clínica embebida: hoja AcheSwift dentro del expediente, sin ventana aparte.
 */
export const NotaMedicaTab = ({ patient, onSave, theme, readOnly, profile, initialDocTipo }: Props) => {
  return (
    <HistoriaClinicaSuite
      patient={patient}
      onSave={onSave}
      theme={theme}
      readOnly={readOnly}
      profile={profile}
      // Note: HistoriaClinicaSuite no acepta initialDocTipo directamente en sus Props,
      // la modalidad de UI ("hc", "evol", etc) se maneja internamente.
    />
  );
};
