import { useMemo, useState } from 'react';
import type { FormEvent } from 'react';
import type { Patient, Theme } from '../types';
import { Input, Select } from './forms';
import { ASEGURADORAS } from '../constants/catalogs';
import { BrandLogo } from './BrandLogo';
import { PatientDocumentPicker } from './PatientDocumentPicker';
import { PatientScanLinks } from './PatientScanLinks';
import { ageFromBirthDate, formatBirthDate } from '../utils/datetime';
import { ageLabel, withSyncedAge } from '../utils/patientAge';
import { uploadPatientDocument } from '../utils/patientDocuments';
import { FolioSerialFields } from './patients/FolioSerialFields';
import { FolioConflictDialog } from './patients/FolioConflictDialog';
import {
  composeFolio,
  displayFolio,
  findFolioConflict,
  nextFolioSerial,
  padFolioSerial,
  prefixForInsurer,
} from '../utils/patientFolio';

export interface PatientEditPayload {
  updates: Partial<Patient> & { id: string };
  identificacionFile: File | null;
  paseMedicoFile: File | null;
}

interface Props {
  patient: Patient;
  patients?: Patient[];
  theme: Theme;
  onClose: () => void;
  onSave: (payload: PatientEditPayload) => Promise<void>;
}

export function PatientEditModal({ patient, patients = [], theme, onClose, onSave }: Props) {
  const [nombre, setNombre] = useState(patient.nombre);
  const [fechaNacimiento, setFechaNacimiento] = useState(patient.fechaNacimiento ?? '');
  const [sexo, setSexo] = useState<'M' | 'F' | ''>((patient.sexo as 'M' | 'F') ?? '');
  const [aseguradora, setAseguradora] = useState(patient.aseguradora);
  const [prioridad, setPrioridad] = useState(patient.prioridad);
  const [poliza, setPoliza] = useState(patient.poliza ?? '');
  const [siniestro, setSiniestro] = useState(patient.siniestro ?? '');
  const [mecanismo, setMecanismo] = useState(patient.mecanismo ?? '');
  const [identificacionFile, setIdentificacionFile] = useState<File | null>(null);
  const [paseMedicoFile, setPaseMedicoFile] = useState<File | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [folioPrefix, setFolioPrefix] = useState(
    patient.folioPrefijo || prefixForInsurer(patient.aseguradora),
  );
  const [folioSerial, setFolioSerial] = useState(
    patient.folioNumero || nextFolioSerial(patients.filter((p) => p.id !== patient.id), prefixForInsurer(patient.aseguradora)),
  );
  const [folioLocked, setFolioLocked] = useState(true);
  const [folioDraft, setFolioDraft] = useState({ prefix: '', serial: '' });
  const [folioConflict, setFolioConflict] = useState<Patient | null>(null);

  const edadCalculada = useMemo(() => {
    if (!fechaNacimiento) return patient.edad;
    return ageFromBirthDate(fechaNacimiento) ?? patient.edad;
  }, [fechaNacimiento, patient.edad]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!nombre.trim() || submitting) return;
    setSubmitting(true);
    setError(null);

    const serialReady = padFolioSerial(folioSerial);
    const conflict = findFolioConflict(patients, {
      prefix: folioPrefix,
      serial: serialReady,
      excludeId: patient.id,
    });
    if (conflict) {
      setFolioConflict(conflict);
      setSubmitting(false);
      return;
    }

    const updates: Partial<Patient> & { id: string } = withSyncedAge({
      id: patient.id,
      nombre: nombre.trim(),
      fechaNacimiento: fechaNacimiento || undefined,
      sexo: sexo || undefined,
      aseguradora,
      folioPrefijo: folioPrefix.trim().toUpperCase(),
      folioNumero: serialReady,
      prioridad,
      poliza: poliza.trim() || undefined,
      siniestro: siniestro.trim() || undefined,
      mecanismo: mecanismo.trim() || undefined,
    });

    try {
      if (identificacionFile) {
        updates.identificacionScan = await uploadPatientDocument(patient.id, 'identificacion', identificacionFile);
      }
      if (paseMedicoFile) {
        updates.paseMedicoScan = await uploadPatientDocument(patient.id, 'pase-medico', paseMedicoFile);
      }
      await onSave({ updates, identificacionFile: null, paseMedicoFile: null });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo guardar los cambios.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 bg-mdc-navy/50 flex items-center justify-center z-50 p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="patient-edit-title"
    >
      <div
        className={`p-6 lg:p-8 rounded-2xl border max-w-xl w-full max-h-[90vh] overflow-y-auto ${theme.panel}`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-4 mb-6">
          <BrandLogo className="h-10" alt="" />
          <div>
            <h2 id="patient-edit-title" className={`text-xl font-black ${theme.text}`}>Editar paciente</h2>
            <p className={`text-sm ${theme.muted}`}>Folio {displayFolio(patient)}</p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <Input label="Nombre completo" name="nombre" value={nombre} onChange={(e) => setNombre(e.target.value)} theme={theme} required />

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="edit-fechaNac" className={`block text-sm font-semibold ${theme.muted}`}>Fecha de nacimiento</label>
              <input
                id="edit-fechaNac"
                type="date"
                value={fechaNacimiento}
                max={new Date().toISOString().slice(0, 10)}
                onChange={(e) => setFechaNacimiento(e.target.value)}
                className={`mt-1.5 block w-full rounded-lg border min-h-[44px] px-3 focus:ring-2 focus:ring-mdc-blue ${theme.input}`}
              />
            </div>
            <div>
              <label className={`block text-sm font-semibold ${theme.muted}`}>Edad (calculada hoy)</label>
              <div className={`mt-1.5 min-h-[44px] px-3 py-2.5 rounded-lg border font-bold text-mdc-blue ${theme.panelAlt} ${theme.border}`}>
                {fechaNacimiento ? ageLabel({ fechaNacimiento, edad: edadCalculada }) : `${patient.edad} años`}
              </div>
              {fechaNacimiento && (
                <p className={`text-[10px] mt-1 ${theme.muted}`}>Nac. {formatBirthDate(fechaNacimiento)}</p>
              )}
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="edit-sexo" className={`block text-sm font-semibold ${theme.muted}`}>Sexo</label>
              <select
                id="edit-sexo"
                value={sexo}
                onChange={(e) => setSexo(e.target.value as 'M' | 'F' | '')}
                className={`mt-1.5 block w-full rounded-lg border min-h-[44px] px-3 ${theme.input}`}
              >
                <option value="">—</option>
                <option value="M">Masculino</option>
                <option value="F">Femenino</option>
              </select>
            </div>
            <div>
              <label htmlFor="edit-prioridad" className={`block text-sm font-semibold ${theme.muted}`}>Prioridad triage</label>
              <select
                id="edit-prioridad"
                value={prioridad}
                onChange={(e) => setPrioridad(e.target.value as Patient['prioridad'])}
                className={`mt-1.5 block w-full rounded-lg border min-h-[44px] px-3 ${theme.input}`}
              >
                <option value="Rojo">Rojo</option>
                <option value="Amarillo">Amarillo</option>
                <option value="Verde">Verde</option>
              </select>
            </div>
          </div>

          <Select
            label="Aseguradora"
            name="aseguradora"
            value={aseguradora}
            onChange={(e) => {
              const next = e.target.value;
              setAseguradora(next);
              if (folioLocked && !patient.folioPrefijo) {
                const pref = prefixForInsurer(next);
                setFolioPrefix(pref);
                setFolioSerial(nextFolioSerial(patients.filter((p) => p.id !== patient.id), pref));
              }
            }}
            theme={theme}
            options={ASEGURADORAS}
          />

          <FolioSerialFields
            theme={theme}
            prefix={folioPrefix}
            serial={folioSerial}
            locked={folioLocked}
            onPrefixChange={setFolioPrefix}
            onSerialChange={setFolioSerial}
            onStartEdit={() => {
              setFolioDraft({ prefix: folioPrefix, serial: folioSerial });
              setFolioLocked(false);
            }}
            onSave={() => {
              const serialReady = padFolioSerial(folioSerial);
              const conflict = findFolioConflict(patients, {
                prefix: folioPrefix,
                serial: serialReady,
                excludeId: patient.id,
              });
              if (conflict) {
                setFolioConflict(conflict);
                return;
              }
              setFolioSerial(serialReady);
              setFolioLocked(true);
            }}
            onCancel={() => {
              setFolioPrefix(folioDraft.prefix || folioPrefix);
              setFolioSerial(folioDraft.serial || folioSerial);
              setFolioLocked(true);
            }}
          />

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input label="Póliza" name="poliza" value={poliza} onChange={(e) => setPoliza(e.target.value)} theme={theme} />
            <Input label="Siniestro" name="siniestro" value={siniestro} onChange={(e) => setSiniestro(e.target.value)} theme={theme} />
          </div>

          <Input label="Mecanismo de lesión" name="mecanismo" value={mecanismo} onChange={(e) => setMecanismo(e.target.value)} theme={theme} />

          <div className="space-y-2">
            <p className={`text-xs font-bold uppercase ${theme.muted}`}>Documentos actuales</p>
            <PatientScanLinks patient={patient} />
          </div>

          <div className="space-y-3">
            <p className={`text-xs font-bold uppercase ${theme.muted}`}>Reemplazar documentos (opcional)</p>
            <PatientDocumentPicker label="Identificación oficial" hint="Nuevo escaneo de ID" theme={theme} file={identificacionFile} onChange={setIdentificacionFile} />
            <PatientDocumentPicker label="Pase médico" hint="Nuevo escaneo de pase" theme={theme} file={paseMedicoFile} onChange={setPaseMedicoFile} />
          </div>

          {error && <p className="text-sm text-red-600">{error}</p>}

          <div className={`flex justify-end gap-3 pt-4 border-t ${theme.border}`}>
            <button type="button" onClick={onClose} disabled={submitting} className="px-5 py-2.5 rounded-lg text-sm font-bold text-slate-600 hover:bg-slate-100 min-h-[44px]">
              Cancelar
            </button>
            <button type="submit" disabled={submitting || !nombre.trim()} className={`${theme.accent} px-6 py-2.5 rounded-lg text-sm font-bold disabled:opacity-50 min-h-[44px]`}>
              {submitting ? 'Guardando…' : 'Guardar cambios'}
            </button>
          </div>
        </form>
        {folioConflict && (
          <FolioConflictDialog
            theme={theme}
            folio={composeFolio(folioPrefix, folioSerial)}
            other={folioConflict}
            onClose={() => setFolioConflict(null)}
          />
        )}
      </div>
    </div>
  );
}