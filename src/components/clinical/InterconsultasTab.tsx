import { useState, useEffect } from 'react';
import type { Patient, Theme, Solicitudes } from '../../types';
import { SectionLockActions } from '../SectionLockActions';
import { useSectionLock } from '../../hooks/useSectionLock';
import { TextArea, Select } from '../forms';
import { HisPanel } from '../ui/HisPanel';
import { getActiveEspecialidades } from '../../constants/catalogs';
import type { UserProfile } from '../../types/auth';
import { Stethoscope } from '../../constants/icons';
import { FormatoEditorModal } from './FormatoEditorModal';
import { printNotaInterconsulta, physicianFromProfile } from '../../utils/clinicalPrint';

interface Props {
  patient: Patient;
  onSave: (patient: Partial<Patient> & { id: string }) => void;
  theme: Theme;
  readOnly?: boolean;
  profile?: UserProfile | null;
}
export function InterconsultasTab({ patient, onSave, theme, readOnly, profile }: Props) {
  const lock = useSectionLock(
    !!patient.solicitudes?.especialidad,
    readOnly,
    patient.id
  );
  const fieldsLocked = lock.isLocked || (!lock.editing && lock.canEdit);

  const [solicitudes, setSolicitudes] = useState<Solicitudes>(patient.solicitudes || {});
  const [showFormatEditor, setShowFormatEditor] = useState(false);
  
  const especialidadesOptions = getActiveEspecialidades();

  useEffect(() => {
    setSolicitudes(patient.solicitudes || {});
  }, [patient]);

  const handleChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>
  ) => {
    const { name, value } = e.target;
    setSolicitudes((prev) => ({ ...prev, [name]: value }));
  };

  const handleSave = () => {
    onSave({
      id: patient.id,
      solicitudes,
    });
    lock.lock();
    printNotaInterconsulta(
      { ...patient, solicitudes },
      {
        servicioConsultado: solicitudes.especialidad || '',
        resumenClinico: solicitudes.motivoInterconsulta || '',
        diagnosticoPresuntivo: patient.diagnostico || '',
        prioridadConsulta: patient.prioridad === 'Rojo' ? 'URGENTE' : 'PROGRAMADA',
      },
      undefined,
      physicianFromProfile(profile),
    );
  };

  const handleGuardarImprimir = () => {
    handleSave();
  };

  return (
    <div className="space-y-4 animate-in fade-in duration-300">
      <SectionLockActions
        isLocked={lock.isLocked}
        canEdit={lock.canEdit}
        editing={lock.editing}
        onEdit={lock.startEdit}
        onCancel={lock.cancelEdit}
        onSave={handleSave}
        saveLabel="Confirmar creación"
        extra={
          solicitudes.especialidad ? (
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleGuardarImprimir}
                className="text-xs bg-[#0B2F64] hover:bg-[#1F4E79] text-white px-3.5 py-2 min-h-[44px] rounded-lg font-bold transition flex items-center gap-2 cursor-pointer"
              >
                Confirmar e Imprimir
              </button>
              <button
                type="button"
                onClick={() => setShowFormatEditor(true)}
                className="text-xs border border-slate-300 dark:border-slate-600 bg-white dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 px-3 py-2 min-h-[44px] rounded-lg font-semibold transition cursor-pointer"
              >
                Editor Avanzado
              </button>
            </div>
          ) : undefined
        }
      />

      <HisPanel 
        title="Interconsulta Médica Especializada"
        subtitle="Valoración diagnóstica y terapéutica interdepartamental"
      >
        <div className="p-4 rounded-xl border border-teal-500/30 bg-teal-500/5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <div className="p-2 rounded-lg bg-teal-500/15 text-teal-600 dark:text-teal-400">
                <Stethoscope className="w-5 h-5" />
              </div>
              <div>
                <h4 className="text-xs font-bold uppercase tracking-wider text-slate-800 dark:text-slate-100">
                  Solicitud Formal de Interconsulta Médica
                </h4>
                <p className={`text-[11px] ${theme.muted}`}>
                  Solicite valoración diagnóstica y terapéutica por especialistas del cuerpo médico hospitalario.
                </p>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <Select
              label="Servicio / Especialidad Solicitada"
              name="especialidad"
              value={solicitudes.especialidad || ''}
              onChange={handleChange}
              theme={theme}
              options={['', ...especialidadesOptions]}
              readOnly={fieldsLocked}
            />
            <div>
              <label className={`block text-xs font-bold uppercase tracking-wider mb-1 ${theme.muted}`}>
                Carácter / Prioridad de la Solicitud
              </label>
              <div className="p-2.5 rounded-lg border bg-white dark:bg-slate-900 border-slate-300 dark:border-slate-700 text-xs font-bold flex items-center gap-2">
                <span
                  className={`px-2 py-0.5 rounded text-[10px] text-white ${
                    patient.prioridad === 'Rojo' ? 'bg-red-600' : patient.prioridad === 'Amarillo' ? 'bg-amber-500' : 'bg-emerald-600'
                  }`}
                >
                  {patient.prioridad === 'Rojo' ? 'URGENTE / ROJO' : patient.prioridad === 'Amarillo' ? 'PRIORITARIA' : 'ORDINARIA'}
                </span>
                <span className="text-slate-600 dark:text-slate-300">
                  Definida por Triage.
                </span>
              </div>
            </div>
          </div>

          <TextArea
            label="Motivo de Interconsulta / Resumen Clínico"
            name="motivoInterconsulta"
            value={solicitudes.motivoInterconsulta || ''}
            onChange={handleChange}
            theme={theme}
            rows={4}
            placeholder=""
            readOnly={fieldsLocked}
          />
        </div>
      </HisPanel>

      <FormatoEditorModal
        isOpen={showFormatEditor}
        onClose={() => setShowFormatEditor(false)}
        patient={patient}
        profile={profile}
        theme={theme}
        initialFormatId="sol_interconsulta"
        onSavePatient={onSave}
      />
    </div>
  );
}
