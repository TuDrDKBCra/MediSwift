import { useState, useEffect, useMemo } from 'react';
import type { FC } from 'react';
import type { Patient, Theme, SignosVitales } from '../types';
import { Input, TextArea } from './forms';
import { HisPanel } from './ui/HisPanel';
import { SectionLockActions } from './SectionLockActions';
import { useSectionLock } from '../hooks/useSectionLock';
import { hasSignosData } from '../utils/sectionData';

interface Props {
  patient: Patient;
  onSave: (patient: Partial<Patient> & { id: string }) => void;
  theme: Theme;
  readOnly?: boolean;
}

export const SignosVitalesTab: FC<Props> = ({ patient, onSave, theme, readOnly }) => {
  const [signos, setSignos] = useState<SignosVitales>(patient.signosVitales || {});
  const hasData = useMemo(() => hasSignosData(patient.signosVitales), [patient.signosVitales]);
  const lock = useSectionLock(hasData, readOnly, patient.id);

  useEffect(() => {
    setSignos(patient.signosVitales || {});
  }, [patient.signosVitales, patient.id]);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    const { name, value } = e.target;
    setSignos((prev) => ({ ...prev, [name]: value }));
  };

  const handleSave = () => {
    onSave({ id: patient.id, signosVitales: signos });
    lock.lock();
  };

  const handleCancel = () => {
    setSignos(patient.signosVitales || {});
    lock.cancelEdit();
  };

  const fieldsLocked = lock.isLocked;

  return (
    <HisPanel
      title="Signos vitales y triage"
      subtitle={fieldsLocked && hasData ? 'Datos guardados — pulse Editar para modificar' : 'Evaluación inicial — Escala Manchester'}
      actions={
        <SectionLockActions
          isLocked={lock.isLocked}
          canEdit={lock.canEdit}
          editing={lock.editing}
          onEdit={lock.startEdit}
          onCancel={handleCancel}
          onSave={handleSave}
        />
      }
    >
      <div className={`grid grid-cols-2 lg:grid-cols-3 gap-4 ${fieldsLocked ? 'opacity-95' : ''}`}>
        <Input label="T/A (mmHg)" name="ta" value={signos.ta || ''} onChange={handleChange} theme={theme} placeholder="120/80" readOnly={fieldsLocked} />
        <Input label="FC (lpm)" name="fc" value={signos.fc || ''} onChange={handleChange} theme={theme} readOnly={fieldsLocked} />
        <Input label="FR (rpm)" name="fr" value={signos.fr || ''} onChange={handleChange} theme={theme} readOnly={fieldsLocked} />
        <Input label="Temp (°C)" name="temp" value={signos.temp || ''} onChange={handleChange} theme={theme} readOnly={fieldsLocked} />
        <Input label="Glucosa" name="glucosa" value={signos.glucosa || ''} onChange={handleChange} theme={theme} readOnly={fieldsLocked} />
        <Input label="Sat O₂ (%)" name="satO2" value={signos.satO2 || ''} onChange={handleChange} theme={theme} readOnly={fieldsLocked} />
      </div>
      <div className="mt-4">
        <TextArea label="Notas de triage" name="notasTriage" value={signos.notasTriage || ''} onChange={handleChange} theme={theme} rows={4} readOnly={fieldsLocked} />
      </div>
    </HisPanel>
  );
};