import { useEffect, useMemo, useState } from 'react';
import type { FormEvent } from 'react';
import type { Patient, Theme } from '../types';
import { Input, Select } from './forms';
import { getActiveAseguradoras, addActiveAseguradora } from '../constants/catalogs';
import { BrandLogo } from './BrandLogo';
import { PatientDocumentPicker } from './PatientDocumentPicker';
import { PatientScanLinks } from './PatientScanLinks';
import { ageFromBirthDate, formatBirthDate } from '../utils/datetime';
import { DateValue } from './ui/DateValue';
import { ageLabel, withSyncedAge } from '../utils/patientAge';
import { uploadPatientDocument } from '../utils/patientDocuments';
import { FolioSerialFields } from './patients/FolioSerialFields';
import { FolioConflictDialog } from './patients/FolioConflictDialog';
import {
  composeFolio,
  displayFolio,
  describeFolioAdvice,
  folioAdvice,
  folioAssignmentMessage,
  nextFolioSerial,
  padFolioSerial,
  prefixForInsurer,
} from '../utils/patientFolio';
import { parseMexicanFullName, formatPatientFullName } from '../utils/pdfFormHelpers';
import { validateCurp, generatePartialCurp } from '../utils/curpValidator';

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
  const initialParsed = useMemo(() => {
    if (patient.primerNombre || patient.apellidoPaterno) {
      return {
        primerNombre: patient.primerNombre || '',
        segundoNombre: patient.segundoNombre || '',
        apellidoPaterno: patient.apellidoPaterno || '',
        apellidoMaterno: patient.apellidoMaterno || '',
        nombres: [patient.primerNombre, patient.segundoNombre].filter(Boolean).join(' '),
        nombreCompleto: patient.nombre || '',
      };
    }
    return parseMexicanFullName(patient.nombre || '');
  }, [patient]);

  const [primerNombre, setPrimerNombre] = useState(initialParsed.primerNombre);
  const [segundoNombre, setSegundoNombre] = useState(initialParsed.segundoNombre);
  const [apellidoPaterno, setApellidoPaterno] = useState(initialParsed.apellidoPaterno);
  const [apellidoMaterno, setApellidoMaterno] = useState(initialParsed.apellidoMaterno);
  const [nombre, setNombre] = useState(patient.nombre || initialParsed.nombreCompleto);
  const [fechaNacimiento, setFechaNacimiento] = useState(patient.fechaNacimiento ?? '');
  const [sexo, setSexo] = useState<'M' | 'F' | ''>((patient.sexo as 'M' | 'F') ?? '');
  const [curp, setCurp] = useState(patient.curp ?? '');
  const [estadoNacimiento, setEstadoNacimiento] = useState(patient.estadoNacimiento ?? '');
  const [curpStatus, setCurpStatus] = useState<{ isValid: boolean; message: string } | null>(() => {
    if (!patient.curp) return null;
    const res = validateCurp(patient.curp);
    return res.isValid
      ? { isValid: true, message: `CURP validada ante RENAPO (${res.estadoNacimiento})` }
      : { isValid: false, message: res.error || 'CURP no válida' };
  });
  const [aseguradora, setAseguradora] = useState(patient.aseguradora);
  const [prioridad, setPrioridad] = useState(patient.prioridad);
  const [poliza, setPoliza] = useState(patient.poliza ?? '');
  const [siniestro, setSiniestro] = useState(patient.siniestro ?? '');
  const [mecanismo, setMecanismo] = useState(patient.mecanismo ?? '');
  const [identificacionFile, setIdentificacionFile] = useState<File | null>(null);
  const [paseMedicoFile, setPaseMedicoFile] = useState<File | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);


  const handleAutoGenerateCurp = () => {
    if (!nombre || !fechaNacimiento || !sexo || !estadoNacimiento) {
      setCurpStatus({ isValid: false, message: 'Falta nombre, fecha, sexo o estado para generar' });
      return;
    }
    const generated = generatePartialCurp(primerNombre || nombre, apellidoPaterno, apellidoMaterno, fechaNacimiento, sexo, estadoNacimiento);
    handleCurpChange(generated);
  };

  const handleCurpChange = (val: string) => {
    const raw = val.trim().toUpperCase();
    setCurp(raw);
    if (!raw) {
      setCurpStatus(null);
      return;
    }
    const res = validateCurp(raw);
    if (res.isValid) {
      setCurpStatus({ isValid: true, message: `CURP validada ante RENAPO (${res.estadoNacimiento})` });
      if (res.fechaNacimiento) setFechaNacimiento(res.fechaNacimiento);
      if (res.sexo) setSexo(res.sexo);
      if (res.estadoNacimiento) setEstadoNacimiento(res.estadoNacimiento);
    } else {
      setCurpStatus({
        isValid: false,
        message: res.error || (raw.length < 18 ? `Faltan ${18 - raw.length} caracteres (18 requeridos)` : 'CURP inválida'),
      });
    }
  };
  const [folioPrefix, setFolioPrefix] = useState(
    patient.folioPrefijo || prefixForInsurer(patient.aseguradora),
  );
  const [folioSerial, setFolioSerial] = useState(
    patient.folioNumero || nextFolioSerial(patients.filter((p) => p.id !== patient.id), prefixForInsurer(patient.aseguradora)),
  );
  const [folioLocked, setFolioLocked] = useState(true);
  const [folioDraft, setFolioDraft] = useState({ prefix: '', serial: '' });
  const [folioNotice, setFolioNotice] = useState<{ message: string; conflict: Patient | null } | null>(null);
  const [aseguradorasOptions, setAseguradorasOptions] = useState<string[]>(getActiveAseguradoras);

  useEffect(() => {
    const handler = () => setAseguradorasOptions(getActiveAseguradoras());
    window.addEventListener('mediswift_aseguradoras_changed', handler);
    return () => window.removeEventListener('mediswift_aseguradoras_changed', handler);
  }, []);

  const edadCalculada = useMemo(() => {
    if (!fechaNacimiento) return patient.edad;
    return ageFromBirthDate(fechaNacimiento) ?? patient.edad;
  }, [fechaNacimiento, patient.edad]);

  const handleDiscreteNameChange = (updates: {
    primerNombre?: string;
    segundoNombre?: string;
    apellidoPaterno?: string;
    apellidoMaterno?: string;
  }) => {
    const nextPrimer = updates.primerNombre !== undefined ? updates.primerNombre : primerNombre;
    const nextSegundo = updates.segundoNombre !== undefined ? updates.segundoNombre : segundoNombre;
    const nextPaterno = updates.apellidoPaterno !== undefined ? updates.apellidoPaterno : apellidoPaterno;
    const nextMaterno = updates.apellidoMaterno !== undefined ? updates.apellidoMaterno : apellidoMaterno;

    if (updates.primerNombre !== undefined) setPrimerNombre(updates.primerNombre);
    if (updates.segundoNombre !== undefined) setSegundoNombre(updates.segundoNombre);
    if (updates.apellidoPaterno !== undefined) setApellidoPaterno(updates.apellidoPaterno);
    if (updates.apellidoMaterno !== undefined) setApellidoMaterno(updates.apellidoMaterno);

    const derived = [nextPrimer, nextSegundo, nextPaterno, nextMaterno]
      .filter(Boolean)
      .map((s) => s.trim())
      .filter(Boolean)
      .join(' ');
    setNombre(derived);
  };

  const handleNombreChange = (val: string) => {
    setNombre(val);
    if (val.trim()) {
      const parsed = parseMexicanFullName(val);
      setPrimerNombre(parsed.primerNombre);
      setSegundoNombre(parsed.segundoNombre);
      setApellidoPaterno(parsed.apellidoPaterno);
      setApellidoMaterno(parsed.apellidoMaterno);
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!nombre.trim() || submitting) return;
    setSubmitting(true);
    setError(null);

    const serialReady = padFolioSerial(folioSerial);
    const folioBlock = folioAssignmentMessage(patients, {
      prefix: folioPrefix,
      serial: serialReady,
      excludeId: patient.id,
    });
    if (folioBlock) {
      setFolioNotice(folioBlock);
      setSubmitting(false);
      return;
    }

    const canonicalNombre =
      formatPatientFullName({ primerNombre, segundoNombre, apellidoPaterno, apellidoMaterno }) ||
      nombre.trim();

    const updates: Partial<Patient> & { id: string } = withSyncedAge({
      id: patient.id,
      primerNombre: primerNombre.trim() || undefined,
      segundoNombre: segundoNombre.trim() || undefined,
      apellidoPaterno: apellidoPaterno.trim() || undefined,
      apellidoMaterno: apellidoMaterno.trim() || undefined,
      nombre: canonicalNombre,
      fechaNacimiento: fechaNacimiento || undefined,
      sexo: sexo || undefined,
      curp: curp.trim().toUpperCase() || undefined,
      estadoNacimiento: estadoNacimiento || undefined,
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
          <div className="w-10 h-10 rounded-xl bg-sky-500/15 border border-sky-500/30 flex items-center justify-center text-sky-600 dark:text-sky-400 shrink-0">
            <svg xmlns="http://www.w3.org/2000/svg" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.25" strokeLinecap="round" strokeLinejoin="round"><path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>
          </div>
          <div>
            <h2 id="patient-edit-title" className={`text-xl font-black ${theme.text}`}>Editar paciente</h2>
            <p className={`text-sm ${theme.muted}`}>Folio {displayFolio(patient)}</p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label htmlFor="edit-apellidoPaterno" className={`block text-xs font-bold uppercase tracking-wider ${theme.muted}`}>
                  Apellido Paterno <span className="text-red-500">*</span>
                </label>
                <input
                  id="edit-apellidoPaterno"
                  name="apellidoPaterno"
                  type="text"
                  value={apellidoPaterno}
                  onChange={(e) => handleDiscreteNameChange({ apellidoPaterno: e.target.value })}
                  required
                  placeholder="Primer apellido"
                  autoComplete="family-name"
                  className={`mt-1 block w-full rounded-lg border min-h-[42px] px-3 focus:ring-2 focus:ring-mdc-blue ${theme.input}`}
                />
              </div>
              <div>
                <label htmlFor="edit-apellidoMaterno" className={`block text-xs font-bold uppercase tracking-wider ${theme.muted}`}>
                  Apellido Materno
                </label>
                <input
                  id="edit-apellidoMaterno"
                  name="apellidoMaterno"
                  type="text"
                  value={apellidoMaterno}
                  onChange={(e) => handleDiscreteNameChange({ apellidoMaterno: e.target.value })}
                  placeholder="Segundo apellido (opcional)"
                  className={`mt-1 block w-full rounded-lg border min-h-[42px] px-3 focus:ring-2 focus:ring-mdc-blue ${theme.input}`}
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label htmlFor="edit-primerNombre" className={`block text-xs font-bold uppercase tracking-wider ${theme.muted}`}>
                  Primer Nombre <span className="text-red-500">*</span>
                </label>
                <input
                  id="edit-primerNombre"
                  name="primerNombre"
                  type="text"
                  value={primerNombre}
                  onChange={(e) => handleDiscreteNameChange({ primerNombre: e.target.value })}
                  required
                  placeholder="Nombre de pila"
                  autoComplete="given-name"
                  className={`mt-1 block w-full rounded-lg border min-h-[42px] px-3 focus:ring-2 focus:ring-mdc-blue ${theme.input}`}
                />
              </div>
              <div>
                <label htmlFor="edit-segundoNombre" className={`block text-xs font-bold uppercase tracking-wider ${theme.muted}`}>
                  Segundo Nombre
                </label>
                <input
                  id="edit-segundoNombre"
                  name="segundoNombre"
                  type="text"
                  value={segundoNombre}
                  onChange={(e) => handleDiscreteNameChange({ segundoNombre: e.target.value })}
                  placeholder="Segundo nombre (opcional)"
                  autoComplete="additional-name"
                  className={`mt-1 block w-full rounded-lg border min-h-[42px] px-3 focus:ring-2 focus:ring-mdc-blue ${theme.input}`}
                />
              </div>
            </div>

            <div>
              <label htmlFor="edit-nombre" className={`block text-xs font-bold uppercase tracking-wider ${theme.muted}`}>
                Nombre completo canónico
              </label>
              <input
                id="edit-nombre"
                name="nombre"
                type="text"
                value={nombre}
                onChange={(e) => handleNombreChange(e.target.value)}
                required
                placeholder="Nombre completo..."
                className={`mt-1 block w-full rounded-lg border min-h-[40px] px-3 focus:ring-2 focus:ring-mdc-blue ${theme.input}`}
              />
            </div>
          </div>

          <div>
            
              <div className="flex items-center justify-between">
                <label htmlFor="edit-curp" className={`block text-xs font-bold uppercase tracking-wider ${theme.muted}`}>
                  CURP (Clave Única de Registro de Población)
                </label>
                <div className="flex items-center gap-2">
                  <button type="button" onClick={handleAutoGenerateCurp} className="text-[10px] font-bold bg-cyan-100 text-cyan-800 dark:bg-cyan-900/50 dark:text-cyan-300 px-2 py-0.5 rounded-full hover:bg-cyan-200 dark:hover:bg-cyan-800 transition">Generar primeros 16</button>
                  {curpStatus && (
                    <span
                      className={`text-[11px] font-bold px-2 py-0.5 rounded-full ${
                        curpStatus.isValid
                          ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'
                          : 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300'
                      }`}
                    >
                      {curpStatus.isValid ? '✓ RENAPO' : 'Revisión'}
                    </span>
                  )}
                </div>
              </div>
              <input
                id="edit-curp"
              name="curp"
              type="text"
              maxLength={18}
              value={curp}
              onChange={(e) => handleCurpChange(e.target.value)}
              placeholder="18 caracteres alfanuméricos (ej. ABCD900101HBCXYZ01)"
              autoComplete="off"
              spellCheck={false}
              className={`mt-1 font-mono uppercase tracking-wider block w-full rounded-lg border shadow-sm sm:text-sm min-h-[42px] px-3 focus:ring-2 focus:ring-mdc-blue ${theme.input}`}
            />
            {curpStatus && (
              <p
                className={`mt-1 text-xs font-semibold ${
                  curpStatus.isValid
                    ? 'text-emerald-600 dark:text-emerald-400'
                    : 'text-amber-600 dark:text-amber-400'
                }`}
              >
                {curpStatus.message}
              </p>
            )}
          </div>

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
                <p className={`text-[10px] mt-1 ${theme.muted}`}>Nac. <DateValue value={formatBirthDate(fechaNacimiento)} /></p>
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
            options={aseguradorasOptions}
          />
          <div className="flex justify-end -mt-2 mb-1">
            <button
              type="button"
              onClick={() => {
                const nueva = prompt('Nombre de la nueva aseguradora o convenio:');
                if (nueva && nueva.trim()) {
                  const trimmed = nueva.trim();
                  addActiveAseguradora(trimmed);
                  setAseguradora(trimmed);
                  if (folioLocked && !patient.folioPrefijo) {
                    const pref = prefixForInsurer(trimmed);
                    setFolioPrefix(pref);
                    setFolioSerial(nextFolioSerial(patients.filter((p) => p.id !== patient.id), pref));
                  }
                }
              }}
              className="text-xs font-semibold text-sky-600 hover:text-sky-700 dark:text-sky-400 flex items-center gap-1 cursor-pointer"
            >
              + Agregar aseguradora o convenio
            </button>
          </div>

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
            hint={describeFolioAdvice(folioAdvice(patients, folioPrefix, patient.id))}
            onSave={() => {
              const serialReady = padFolioSerial(folioSerial);
              const folioBlock = folioAssignmentMessage(patients, {
                prefix: folioPrefix,
                serial: serialReady,
                excludeId: patient.id,
              });
              if (folioBlock) {
                setFolioNotice(folioBlock);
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
        {folioNotice && (
          <FolioConflictDialog
            theme={theme}
            folio={composeFolio(folioPrefix, folioSerial)}
            other={folioNotice.conflict}
            message={folioNotice.message}
            onClose={() => setFolioNotice(null)}
          />
        )}
      </div>
    </div>
  );
}