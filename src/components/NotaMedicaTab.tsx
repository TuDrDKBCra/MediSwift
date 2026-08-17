import { useState, useEffect, useMemo } from 'react';
import { SectionLockActions } from './SectionLockActions';
import { useSectionLock } from '../hooks/useSectionLock';
import { hasNotaData } from '../utils/sectionData';
import type { Patient, Theme } from '../types';
import { HisPanel } from './ui/HisPanel';
import { generateInformeMedicoPdf } from '../utils/informeFill';
import { downloadHistoriaClinicaDocx } from '../utils/historiaClinicaDocx';
import type { UserProfile } from '../types/auth';
import { FileText, Download } from '../constants/icons';
import { Cie10Search } from './Cie10Search';
import {
  NOM004_SECTIONS,
  compileNotaMedicaText,
  parseNotaFromPatient,
  type NotaMedicaNom004,
} from '../types/nom004';


interface Props {
  patient: Patient;
  onSave: (patient: Partial<Patient> & { id: string }) => void;
  theme: Theme;
  readOnly?: boolean;
  profile?: UserProfile | null;
}

export const NotaMedicaTab = ({ patient, onSave, theme, readOnly, profile }: Props) => {
  const [nota, setNota] = useState<NotaMedicaNom004>(() =>
    parseNotaFromPatient(patient.historiaClinicaNom004, typeof patient.notaMedica === 'string' ? patient.notaMedica : ''),
  );
  const legacyNota = typeof patient.notaMedica === 'string' ? patient.notaMedica : '';
  const hasData = useMemo(
    () => hasNotaData(patient.historiaClinicaNom004, legacyNota),
    [patient.historiaClinicaNom004, legacyNota],
  );
  const lock = useSectionLock(hasData, readOnly, patient.id);

  useEffect(() => {
    setNota(parseNotaFromPatient(patient.historiaClinicaNom004, legacyNota));
  }, [patient.id, patient.historiaClinicaNom004, legacyNota]);

  const fieldsLocked = lock.isLocked;

  const updateField = (key: keyof NotaMedicaNom004, value: string) => {
    setNota((prev) => ({ ...prev, [key]: value }));
  };

  const handleCie10Select = (codigo: string, diagnosticoLine: string) => {
    setNota((prev) => {
      const existing = prev.diagnostico?.trim() ?? '';
      const nextDiag = existing ? `${existing}\n${diagnosticoLine}` : diagnosticoLine;
      return { ...prev, codigoCie10: codigo, diagnostico: nextDiag };
    });
  };

  const handleSave = () => {
    const compiled = compileNotaMedicaText(nota);
    const complete = Object.values(nota).some((v) => String(v ?? '').trim().length > 0);
    onSave({
      id: patient.id,
      historiaClinicaNom004: nota,
      notaMedica: compiled,
      historiaClinicaCompleta: complete,
    });
    lock.lock();
  };

  const handleCancel = () => {
    setNota(parseNotaFromPatient(patient.historiaClinicaNom004, legacyNota));
    lock.cancelEdit();
  };

  return (
    <div className="space-y-4 max-w-6xl">
      <HisPanel
        title="Nota médica de urgencias"
        subtitle={fieldsLocked && hasData ? 'Nota guardada — pulse Editar para modificar' : 'NOM-004-SSA3-2012 — Historia clínica estructurada'}
        actions={
          <SectionLockActions
            isLocked={lock.isLocked}
            canEdit={lock.canEdit}
            editing={lock.editing}
            onEdit={lock.startEdit}
            onCancel={handleCancel}
            onSave={handleSave}
            extra={
              <>
                <button
                  type="button"
                  onClick={() =>
                    downloadHistoriaClinicaDocx(
                      { ...patient, historiaClinicaNom004: nota },
                      profile,
                      nota,
                    )
                  }
                  className="his-btn-primary"
                  title="Historia clínica hospitalaria en Word, llena con los campos de la nota"
                >
                  <Download className="w-4 h-4" strokeWidth={1.75} />
                  Historia clínica (Word)
                </button>
                <button
                  type="button"
                  onClick={() => generateInformeMedicoPdf(patient, nota, profile)}
                  className="his-btn-print"
                  title="Resumen en prosa para la unidad de derechohabiencia (siniestro/padecimiento actual)"
                >
                  <FileText className="w-4 h-4" strokeWidth={1.75} />
                  Resumen derechohabiencia (PDF)
                </button>
              </>
            }
          />
        }
      >
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {NOM004_SECTIONS.map((section) => (
            <div
              key={section.key}
              className={`block ${section.key === 'diagnostico' ? 'lg:col-span-2' : ''}`}
            >
              <span className={`text-xs font-bold uppercase block mb-1.5 ${theme.text}`}>{section.label}</span>
              <textarea
                value={nota[section.key]}
                onChange={(e) => updateField(section.key, e.target.value)}
                readOnly={fieldsLocked}
                rows={section.rows}
                className={`w-full px-3 py-2 border rounded-lg text-sm ${theme.input}`}
                placeholder={section.label}
              />
              {section.key === 'diagnostico' && (
                <div className="mt-3">
                  <Cie10Search
                    theme={theme}
                    readOnly={fieldsLocked}
                    codigoActual={nota.codigoCie10}
                    onSelect={handleCie10Select}
                  />
                  {nota.codigoCie10 && (
                    <p className={`text-[11px] mt-2 ${theme.muted}`}>
                      CIE-10 seleccionado:{' '}
                      <span className="font-mono font-bold text-mdc-blue">{nota.codigoCie10}</span>
                    </p>
                  )}
                </div>
              )}
            </div>
          ))}
        </div>
      </HisPanel>

    </div>
  );
};
