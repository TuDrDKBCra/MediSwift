import { useState, useEffect } from 'react';
import type { FC } from 'react';
import type { Patient, Theme, SignosVitales } from '../types';
import { Input, TextArea } from './forms';
import { HisPanel } from './ui/HisPanel';

interface Props {
  patient: Patient;
  onSave: (patient: Partial<Patient> & { id: string }) => void;
  theme: Theme;
  readOnly?: boolean;
}

export const SignosVitalesTab: FC<Props> = ({ patient, onSave, theme, readOnly }) => {
  const [signos, setSignos] = useState<SignosVitales>(patient.signosVitales || {});

  useEffect(() => {
    setSignos(patient.signosVitales || {});
  }, [patient.signosVitales]);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    const { name, value } = e.target;
    setSignos((prev) => ({ ...prev, [name]: value }));
  };

  return (
    <HisPanel
      title="Signos vitales y triage"
      subtitle="Evaluación inicial — Escala Manchester"
      actions={
        !readOnly && (
          <button onClick={() => onSave({ id: patient.id, signosVitales: signos })} className="his-btn-primary">
            Guardar
          </button>
        )
      }
    >
      <div className="grid grid-cols-2 lg:grid-cols-3 gap-4">
        <Input label="T/A (mmHg)" name="ta" value={signos.ta || ''} onChange={handleChange} theme={theme} placeholder="120/80" readOnly={readOnly} />
        <Input label="FC (lpm)" name="fc" value={signos.fc || ''} onChange={handleChange} theme={theme} readOnly={readOnly} />
        <Input label="FR (rpm)" name="fr" value={signos.fr || ''} onChange={handleChange} theme={theme} readOnly={readOnly} />
        <Input label="Temp (°C)" name="temp" value={signos.temp || ''} onChange={handleChange} theme={theme} readOnly={readOnly} />
        <Input label="Glucosa" name="glucosa" value={signos.glucosa || ''} onChange={handleChange} theme={theme} readOnly={readOnly} />
        <Input label="Sat O₂ (%)" name="satO2" value={signos.satO2 || ''} onChange={handleChange} theme={theme} readOnly={readOnly} />
      </div>
      <div className="mt-4">
        <TextArea label="Notas de triage" name="notasTriage" value={signos.notasTriage || ''} onChange={handleChange} theme={theme} rows={4} readOnly={readOnly} />
      </div>
    </HisPanel>
  );
};