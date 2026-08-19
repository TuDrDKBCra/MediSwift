import type { Patient, Theme } from '../types';
import type { UserProfile } from '../types/auth';
import { HistoriaClinicaSuite } from './clinical/HistoriaClinicaSuite';

interface Props {
  patient: Patient;
  onSave: (patient: Partial<Patient> & { id: string }) => void;
  theme: Theme;
  readOnly?: boolean;
  profile?: UserProfile | null;
}

/**
 * Pestaña de Historia Clínica y Nota Médica.
 * Reemplazada por la nueva suite avanzada interactiva de Ache-Swift para Medi-Swift.
 */
export const NotaMedicaTab = ({ patient, onSave, theme, readOnly, profile }: Props) => {
  return (
    <HistoriaClinicaSuite
      patient={patient}
      onSave={onSave}
      theme={theme}
      readOnly={readOnly}
      profile={profile}
    />
  );
};
