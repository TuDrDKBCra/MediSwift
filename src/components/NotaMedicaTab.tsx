import { useState, useEffect } from 'react';
import type { Patient, Theme } from '../types';
import { TextArea } from './forms';
import { HisPanel } from './ui/HisPanel';
import { printResumenDerechohabiencia } from '../utils/print';
import { logoUrl } from '../assets/brand';
import { FileText } from '../constants/icons';

interface Props {
  patient: Patient;
  onSave: (patient: Partial<Patient> & { id: string }) => void;
  theme: Theme;
  readOnly?: boolean;
}

export const NotaMedicaTab = ({ patient, onSave, theme, readOnly }: Props) => {
  const [nota, setNota] = useState(typeof patient.notaMedica === 'string' ? patient.notaMedica : '');

  useEffect(() => {
    setNota(typeof patient.notaMedica === 'string' ? patient.notaMedica : '');
  }, [patient.notaMedica]);

  return (
    <HisPanel
      title="Nota médica de urgencias"
      subtitle="NOM-004-SSA3-2012"
      actions={
        <>
          <button
            type="button"
            onClick={() => printResumenDerechohabiencia({ ...patient, notaMedica: nota }, logoUrl)}
            className="his-btn-print"
            title="Generar resumen en prosa para derechohabiencia"
          >
            <FileText className="w-4 h-4" strokeWidth={1.75} />
            Resumen derechohabiencia
          </button>
          {!readOnly && (
            <button onClick={() => onSave({ id: patient.id, notaMedica: nota })} className="his-btn-primary">
              Guardar
            </button>
          )}
        </>
      }
    >
      <TextArea
        label="Evolución clínica"
        name="notaMedica"
        value={nota}
        onChange={(e) => setNota(e.target.value)}
        theme={theme}
        rows={14}
        placeholder="Motivo de consulta, interrogatorio, exploración física, diagnóstico, plan de tratamiento…"
        readOnly={readOnly}
      />
    </HisPanel>
  );
};