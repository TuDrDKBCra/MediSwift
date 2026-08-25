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
 * Integra el Clinical Command Center, Telemetría en vivo, navegación fluida por anclas y suite NOM-004.
 */
export const NotaMedicaTab = ({ patient, onSave, theme, readOnly, profile }: Props) => {
  return (
    <div className="w-full">
      <HistoriaClinicaSuite
        patient={patient}
        onSave={onSave}
        theme={theme}
        readOnly={readOnly}
        profile={profile}
      />
    </div>
  );
};
