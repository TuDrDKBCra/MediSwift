import { useState } from 'react';
import type { FC, FormEvent } from 'react';
import type { Theme, Patient } from '../types';
import { Input, Select } from './forms';
import { ASEGURADORAS } from '../constants/catalogs';
import { BrandLogo } from './BrandLogo';
import { PatientDocumentPicker } from './PatientDocumentPicker';
import { getReceptionTimeNow, ageFromBirthDate } from '../utils/datetime';
import { ageLabel } from '../utils/patientAge';
import { useBedContext } from '../contexts/BedContext';
import { HOSPITAL_CLINICAL_AREAS } from '../types/beds';

export interface ReceptionSubmitPayload {
  patient: Patient;
  identificacionFile: File | null;
  paseMedicoFile: File | null;
}

interface Props {
  onClose: () => void;
  onAddPatient: (payload: ReceptionSubmitPayload) => Promise<void>;
  theme: Theme;
}

const generatePatientId = () => {
  const now = new Date();
  const date = now.toISOString().slice(0, 10).replace(/-/g, '');
  const time = now.toTimeString().slice(0, 5).replace(':', '');
  const random = Math.floor(Math.random() * 900 + 100);
  return `MC-${date}-${time}-${random}`;
};

export const ReceptionModal: FC<Props> = ({ onClose, onAddPatient, theme }) => {
  const { beds, assignPatientToBed } = useBedContext();
  const [nombre, setNombre] = useState('');
  const [fechaNacimiento, setFechaNacimiento] = useState('');
  const [edad, setEdad] = useState('');
  const [aseguradora, setAseguradora] = useState('Particular');
  const [prioridad, setPrioridad] = useState<Patient['prioridad']>('Verde');
  const [selectedBedId, setSelectedBedId] = useState('');
  const [poliza, setPoliza] = useState('');
  const [siniestro, setSiniestro] = useState('');
  const [mecanismo, setMecanismo] = useState('');
  const [sexo, setSexo] = useState<'M' | 'F' | ''>('');
  const [esAmbulatorio, setEsAmbulatorio] = useState(false);
  const [identificacionFile, setIdentificacionFile] = useState<File | null>(null);
  const [paseMedicoFile, setPaseMedicoFile] = useState<File | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [ocrNotice, setOcrNotice] = useState<string | null>(null);

  const availableBeds = beds.filter((b) => b.status === 'disponible');

  const handleIdDataExtracted = (data: import('../utils/ineOcrParser').ExtractedIdData) => {
    let count = 0;
    if (data.nombre) {
      setNombre(data.nombre);
      count++;
    }
    if (data.fechaNacimiento) {
      setFechaNacimiento(data.fechaNacimiento);
      if (data.edad !== undefined) setEdad(String(data.edad));
      else {
        const calc = ageFromBirthDate(data.fechaNacimiento);
        if (calc !== null) setEdad(String(calc));
      }
      count++;
    }
    if (data.sexo) {
      setSexo(data.sexo);
      count++;
    }
    if (count > 0 || data.curp) {
      setOcrNotice(
        `✓ Datos extraídos de la identificación: ${data.nombre ? `Nombre: ${data.nombre} · ` : ''}${data.curp ? `CURP: ${data.curp} · ` : ''}${data.fechaNacimiento ? `Fecha Nac: ${data.fechaNacimiento} · ` : ''}${data.edad !== undefined ? `Edad: ${data.edad} años · ` : ''}${data.sexo ? `Sexo: ${data.sexo}` : ''}`
      );
    }
  };

  const handleBirthDateChange = (value: string) => {
    setFechaNacimiento(value);
    const calculated = value ? ageFromBirthDate(value) : null;
    if (calculated !== null) setEdad(String(calculated));
    else if (!value) setEdad('');
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!nombre.trim() || submitting) return;

    setSubmitting(true);
    setSubmitError(null);

    const horaRecepcion = getReceptionTimeNow();
    const selectedBed = selectedBedId ? beds.find((b) => b.id === selectedBedId) : null;

    const patient: Patient = {
      id: generatePatientId(),
      nombre: nombre.trim(),
      fechaIngreso: new Date().toISOString(),
      horaRecepcion,
      prioridad,
      estado: 'Registrado',
      aseguradora,
      camaId: selectedBed?.id,
      camaLabel: selectedBed?.label,
      habitacion: selectedBed?.room,
      areaId: selectedBed?.areaId,
      fechaAsignacionCama: selectedBed ? new Date().toISOString() : undefined,
      edad: fechaNacimiento
        ? (ageFromBirthDate(fechaNacimiento) ?? 0)
        : (parseInt(edad, 10) || 0),
      fechaNacimiento: fechaNacimiento || undefined,
      sexo: sexo || undefined,
      poliza: poliza.trim() || undefined,
      siniestro: siniestro.trim() || undefined,
      mecanismo: mecanismo.trim() || undefined,
      esAmbulatorio: esAmbulatorio || undefined,
      historiaClinicaCompleta: false,
      eventosClinicos: [],
    };

    try {
      await onAddPatient({
        patient,
        identificacionFile,
        paseMedicoFile,
      });

      if (selectedBedId) {
        try {
          await assignPatientToBed(selectedBedId, patient, 'Recepción');
        } catch (e) {
          console.warn('Could not assign bed during reception:', e);
        }
      }

      onClose();
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : 'No se pudo registrar al paciente.');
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
      aria-labelledby="reception-title"
    >
      <div
        className={`p-6 lg:p-8 rounded-2xl border max-w-xl w-full max-h-[90vh] overflow-y-auto ${theme.panel}`}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-4 mb-6">
          <BrandLogo className="h-12" alt="" />
          <div>
            <h2 id="reception-title" className={`text-xl font-black ${theme.text}`}>Recepción — Nuevo Ingreso</h2>
            <p className={`text-sm ${theme.muted}`}>Registro de paciente en urgencias</p>
          </div>
        </div>

        <div className={`mb-4 px-4 py-3 rounded-lg border flex items-center gap-3 ${theme.panelAlt}`}>
          <svg className="w-5 h-5 text-mdc-gold shrink-0" fill="currentColor" viewBox="0 0 20 20" aria-hidden>
            <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm1-12a1 1 0 10-2 0v4a1 1 0 00.293.707l2.828 2.829a1 1 0 101.415-1.415L11 9.586V6z" clipRule="evenodd" />
          </svg>
          <div>
            <div className={`text-xs font-bold uppercase ${theme.muted}`}>Hora de registro en recepción</div>
            <div className="text-lg font-black text-mdc-gold">{getReceptionTimeNow()}</div>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <Input
            label="Nombre completo"
            name="nombre"
            value={nombre}
            onChange={(e) => setNombre(e.target.value)}
            theme={theme}
            required
            placeholder="Apellidos y nombre"
          />

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="fechaNacimiento" className={`block text-sm font-semibold ${theme.muted}`}>
                Fecha de nacimiento
              </label>
              <input
                id="fechaNacimiento"
                name="fechaNacimiento"
                type="date"
                value={fechaNacimiento}
                max={new Date().toISOString().slice(0, 10)}
                onChange={(e) => handleBirthDateChange(e.target.value)}
                className={`mt-1.5 block w-full rounded-lg border min-h-[44px] px-3 focus:ring-2 focus:ring-mdc-blue ${theme.input}`}
              />
            </div>
            {fechaNacimiento ? (
              <div>
                <label className={`block text-sm font-semibold ${theme.muted}`}>Edad (calculada hoy)</label>
                <div className={`mt-1.5 min-h-[44px] px-3 py-2.5 rounded-lg border font-bold text-mdc-blue ${theme.panelAlt} ${theme.border}`}>
                  {ageLabel({ fechaNacimiento, edad: parseInt(edad, 10) || 0 })}
                </div>
              </div>
            ) : (
              <Input
                label="Edad (años)"
                name="edad"
                type="number"
                value={edad}
                onChange={(e) => setEdad(e.target.value)}
                theme={theme}
                placeholder="Años (si no hay fecha de nacimiento)"
              />
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="sexo" className={`block text-sm font-semibold ${theme.muted}`}>
                Sexo
              </label>
              <select
                id="sexo"
                value={sexo}
                onChange={(e) => setSexo(e.target.value as 'M' | 'F' | '')}
                className={`mt-1.5 block w-full rounded-lg border min-h-[44px] px-3 focus:ring-2 focus:ring-mdc-blue ${theme.input}`}
              >
                <option value="">—</option>
                <option value="M">Masculino</option>
                <option value="F">Femenino</option>
              </select>
            </div>
            <div>
              <label htmlFor="prioridad" className={`block text-sm font-semibold ${theme.muted}`}>
                Prioridad Triage
              </label>
              <select
                id="prioridad"
                value={prioridad}
                onChange={(e) => setPrioridad(e.target.value as Patient['prioridad'])}
                className={`mt-1.5 block w-full rounded-lg border min-h-[44px] px-3 focus:ring-2 focus:ring-mdc-blue ${theme.input}`}
              >
                <option value="Rojo">Rojo — Urgente</option>
                <option value="Amarillo">Amarillo — Moderado</option>
                <option value="Verde">Verde — Leve</option>
              </select>
            </div>
          </div>

          <div>
            <label htmlFor="asignacion-cama" className={`block text-sm font-semibold ${theme.muted}`}>
              🛏️ Asignar Cama / Camilla (Opcional)
            </label>
            <select
              id="asignacion-cama"
              value={selectedBedId}
              onChange={(e) => setSelectedBedId(e.target.value)}
              className={`mt-1.5 block w-full rounded-lg border min-h-[44px] px-3 focus:ring-2 focus:ring-mdc-blue font-medium ${theme.input}`}
            >
              <option value="">— Sin asignar cama (Pendiente) —</option>
              {availableBeds.map((b) => {
                const area = HOSPITAL_CLINICAL_AREAS.find((a) => a.id === b.areaId);
                return (
                  <option key={b.id} value={b.id}>
                    {b.code} · {b.label} ({b.room} - {area?.shortName || b.areaId})
                  </option>
                );
              })}
            </select>
            {availableBeds.length === 0 && (
              <p className="text-[11px] text-amber-600 dark:text-amber-400 mt-1">
                No hay camas desocupadas actualmente. El paciente puede registrarse y asignarse cama posteriormente.
              </p>
            )}
          </div>

          <Select
            label="Aseguradora"
            name="aseguradora"
            value={aseguradora}
            onChange={(e) => setAseguradora(e.target.value)}
            theme={theme}
            options={ASEGURADORAS}
          />

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input label="Póliza" name="poliza" value={poliza} onChange={(e) => setPoliza(e.target.value)} theme={theme} />
            <Input label="Siniestro" name="siniestro" value={siniestro} onChange={(e) => setSiniestro(e.target.value)} theme={theme} />
          </div>

          <Input
            label="Mecanismo de lesión"
            name="mecanismo"
            value={mecanismo}
            onChange={(e) => setMecanismo(e.target.value)}
            theme={theme}
            placeholder="Ej. Colisión frontal, caída…"
          />

          <label className="flex items-start gap-3 cursor-pointer">
            <input
              type="checkbox"
              className="mt-1 accent-[var(--mdc-teal)]"
              checked={esAmbulatorio}
              onChange={(e) => setEsAmbulatorio(e.target.checked)}
            />
            <span>
              <span className={`block text-sm font-semibold ${theme.text}`}>Atención ambulatoria</span>
              <span className={`block text-xs ${theme.muted}`}>
                No exige nota de alta hospitalaria al egresar. Tras registrar puede iniciar la historia clínica o
                omitirla (quedará marcada como pendiente).
              </span>
            </span>
          </label>

          <div className="space-y-3">
            <p className={`text-xs font-bold uppercase ${theme.muted}`}>
              Documentos escaneados (opcionales)
            </p>

            {ocrNotice && (
              <div className="p-3 rounded-xl bg-teal-500/10 border border-teal-500/30 text-teal-700 dark:text-teal-300 text-xs font-bold flex items-start gap-2">
                <span className="text-base">✨</span>
                <span>{ocrNotice}</span>
              </div>
            )}

            <PatientDocumentPicker
              label="Identificación oficial (INE / Pasaporte)"
              hint="Foto o PDF. Extrae y rellena automáticamente Nombre, CURP, Fecha de Nacimiento y Sexo"
              theme={theme}
              file={identificacionFile}
              onChange={setIdentificacionFile}
              isOcrEnabled
              onExtractData={handleIdDataExtracted}
            />
            <PatientDocumentPicker
              label="Pase médico"
              hint="Tarjeta o documento de la aseguradora (foto o PDF)"
              theme={theme}
              file={paseMedicoFile}
              onChange={setPaseMedicoFile}
            />
          </div>

          {submitError && (
            <p className="text-sm text-red-600 bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800 rounded-lg px-3 py-2">
              {submitError}
            </p>
          )}

          <div className={`flex justify-end gap-3 pt-4 border-t ${theme.border}`}>
            <button
              type="button"
              onClick={onClose}
              disabled={submitting}
              className="px-5 py-2.5 rounded-lg text-sm font-bold text-slate-600 hover:bg-slate-100 min-h-[44px] disabled:opacity-50"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={!nombre.trim() || submitting}
              className={`${theme.accent} px-6 py-2.5 rounded-lg text-sm font-bold disabled:opacity-50 min-h-[44px]`}
            >
              {submitting ? 'Registrando…' : 'Registrar Paciente'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};