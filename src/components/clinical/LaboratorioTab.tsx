import { useState, useEffect } from 'react';
import type { Patient, Theme, Solicitudes } from '../../types';
import { SectionLockActions } from '../SectionLockActions';
import { useSectionLock } from '../../hooks/useSectionLock';
import { TextArea } from '../forms';
import { HisPanel } from '../ui/HisPanel';
import { ESTUDIOS_LAB } from '../../constants/catalogs';
import type { UserProfile } from '../../types/auth';
import { FormatoEditorModal } from './FormatoEditorModal';

interface Props {
  patient: Patient;
  onSave: (patient: Partial<Patient> & { id: string }) => void;
  theme: Theme;
  readOnly?: boolean;
  profile?: UserProfile | null;
}

function parseStudies(text?: string): string[] {
  if (!text) return [];
  return text
    .split('\n')
    .map((l) => l.replace(/^[•\-\d.)\s]+/, '').trim())
    .filter(Boolean);
}

function studiesToText(list: string[]): string {
  if (list.length === 0) return '';
  return list.map((l) => `• ${l}`).join('\n');
}

export function LaboratorioTab({ patient, onSave, theme, readOnly, profile }: Props) {
  const lock = useSectionLock(
    !!patient.solicitudes?.lab,
    readOnly,
    patient.id
  );
  const fieldsLocked = lock.isLocked || (!lock.editing && lock.canEdit);

  const [solicitudes, setSolicitudes] = useState<Solicitudes>(patient.solicitudes || {});
  const [labSelected, setLabSelected] = useState<string[]>(parseStudies(solicitudes.lab));
  
  const [showFormatEditor, setShowFormatEditor] = useState(false);

  useEffect(() => {
    setSolicitudes(patient.solicitudes || {});
    setLabSelected(parseStudies(patient.solicitudes?.lab));
  }, [patient]);

  const handleChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>
  ) => {
    const { name, value } = e.target;
    setSolicitudes((prev) => ({ ...prev, [name]: value }));
  };

  const toggleStudy = (study: string) => {
    setLabSelected((prev) => {
      if (prev.includes(study)) return prev.filter((s) => s !== study);
      return [...prev, study];
    });
  };

  const handleSave = () => {
    const updated = {
      ...solicitudes,
      lab: studiesToText(labSelected),
    };
    onSave({
      id: patient.id,
      solicitudes: updated,
    });
    lock.lock();
  };

  const handleGuardarImprimir = () => {
    handleSave();
    setShowFormatEditor(true);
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
        extra={
          <button
            type="button"
            onClick={handleGuardarImprimir}
            className="text-xs bg-[#0B2F64] hover:bg-[#1F4E79] text-white px-3 py-2 rounded-lg font-bold transition flex items-center gap-2"
          >
            Guardar e Imprimir
          </button>
        }
      />

      <HisPanel title="Solicitud de Laboratorio Clínico">
        <div className="p-4 space-y-4">
          <fieldset className="m-0 p-0 border-0">
            <legend className={`text-xs font-semibold uppercase ${theme.muted} mb-2`}>
              Catálogo de estudios
            </legend>
            <div className="his-study-grid" role="group" aria-label="Estudios de laboratorio">
              {ESTUDIOS_LAB.map((study) => (
                <label
                  key={study}
                  className="his-study-item min-h-[44px] flex items-center gap-2.5 p-2 rounded-xl hover:bg-slate-100 dark:hover:bg-slate-800/60 cursor-pointer transition"
                >
                  <input
                    type="checkbox"
                    checked={labSelected.includes(study)}
                    onChange={() => toggleStudy(study)}
                    disabled={fieldsLocked}
                    className="rounded border-slate-300 text-mdc-blue focus:ring-mdc-blue"
                  />
                  <span>{study}</span>
                </label>
              ))}
            </div>
          </fieldset>

          <TextArea
            label="Otros estudios de laboratorio no listados / Notas"
            name="labNotas"
            value={solicitudes.labNotas || ''}
            onChange={handleChange}
            theme={theme}
            rows={3}
            placeholder="Estudios adicionales o notas para el laboratorista..."
            readOnly={fieldsLocked}
          />

          {labSelected.length > 0 && (
            <div className="text-xs bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 rounded-xl p-3 mt-4">
              <span className={`font-bold ${theme.text}`}>
                {labSelected.length} estudio(s) seleccionado(s)
              </span>
              <pre className={`mt-1 whitespace-pre-wrap font-sans ${theme.muted}`}>
                {studiesToText(labSelected)}
              </pre>
            </div>
          )}
        </div>
      </HisPanel>

      <FormatoEditorModal
        isOpen={showFormatEditor}
        onClose={() => setShowFormatEditor(false)}
        patient={patient}
        profile={profile}
        theme={theme}
        initialFormatId="sol_lab"
        onSavePatient={onSave}
      />
    </div>
  );
}
