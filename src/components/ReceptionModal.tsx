import { useEffect, useMemo, useState } from 'react';
import type { FC, FormEvent, KeyboardEvent } from 'react';
import type { Theme, Patient } from '../types';
import { Input, Select } from './forms';
import {
  addActiveAseguradora,
  getAcheSwiftInsurerCatalog,
  resolveSelectInsurerOptions,
  type CanonicalInsurerEntry,
} from '../constants/catalogs';
import { PatientDocumentPicker } from './PatientDocumentPicker';
import { getReceptionTimeNow, ageFromBirthDate, formatBirthDate } from '../utils/datetime';
import { DateValue } from './ui/DateValue';
import { ageLabel } from '../utils/patientAge';
import { useBedContext } from '../contexts/BedContext';
import { HOSPITAL_CLINICAL_AREAS } from '../types/beds';
import { isInUrgenciasQueue, STATUS_CONFIG } from '../constants/patientStatus';
import { isAnulado } from '../utils/auditLog';
import {
  findAdmissionDuplicates,
  hasBlockingDuplicate,
  type DuplicateCandidate,
} from '../utils/patientDuplicateMatch';
import { parseMexicanFullName, formatPatientFullName } from '../utils/pdfFormHelpers';
import { Search, X } from '../constants/icons';
import { FolioSerialFields } from './patients/FolioSerialFields';
import { FolioConflictDialog } from './patients/FolioConflictDialog';
import {
  composeFolio,
  describeFolioAdvice,
  folioAdvice,
  folioAssignmentMessage,
  nextFolioSerial,
  padFolioSerial,
  prefixForInsurer,
} from '../utils/patientFolio';
import { stayFlagsForAdmission } from '../constants/clinicalWorkflow';
import {
  validateCurp,
  generateCompleteCurp,
  ESTADOS_MEXICO_OPTIONS,
} from '../utils/curpValidator';
import { CheckCircle2, Calculator, Globe } from 'lucide-react';
import { useAppConfig, saveAppConfig } from '../hooks/useAppConfig';
import { tenantService } from '../services/tenantService';

export interface ReceptionSubmitPayload {
  patient: Patient;
  identificacionFile: File | null;
  paseMedicoFile: File | null;
}

interface Props {
  onClose: () => void;
  onAddPatient: (payload: ReceptionSubmitPayload) => Promise<void>;
  onOpenExisting: (patient: Patient) => void;
  patients: Patient[];
  theme: Theme;
}

const generatePatientId = () => {
  const now = new Date();
  const date = now.toISOString().slice(0, 10).replace(/-/g, '');
  const time = now.toTimeString().slice(0, 5).replace(':', '');
  const random = Math.floor(Math.random() * 900 + 100);
  return `MS-${date}-${time}-${random}`;
};

export const ReceptionModal: FC<Props> = ({
  onClose,
  onAddPatient,
  onOpenExisting,
  patients,
  theme,
}) => {
  const { beds, assignPatientToBed } = useBedContext();
  const [primerNombre, setPrimerNombre] = useState('');
  const [segundoNombre, setSegundoNombre] = useState('');
  const [apellidoPaterno, setApellidoPaterno] = useState('');
  const [apellidoMaterno, setApellidoMaterno] = useState('');
  const [nombre, setNombre] = useState('');
  const [fechaNacimiento, setFechaNacimiento] = useState('');
  const [edad, setEdad] = useState('');
  const [aseguradora, setAseguradora] = useState(() => {
    const first = getAcheSwiftInsurerCatalog()[0];
    return first ? (first.alias || first.nombre || 'Particular') : 'Particular';
  });
  const [prioridad, setPrioridad] = useState<Patient['prioridad']>('Verde');
  const [selectedBedId, setSelectedBedId] = useState('');
  const [poliza, setPoliza] = useState('');
  const [siniestro, setSiniestro] = useState('');
  const [mecanismo, setMecanismo] = useState('');
  const [sexo, setSexo] = useState<'M' | 'F' | ''>('');
  const [curp, setCurp] = useState('');
  const [estadoNacimiento, setEstadoNacimiento] = useState('');
  const [curpStatus, setCurpStatus] = useState<{ isValid: boolean; message: string } | null>(null);
  const [hospitalizado, setHospitalizado] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [identificacionFile, setIdentificacionFile] = useState<File | null>(null);
  const [paseMedicoFile, setPaseMedicoFile] = useState<File | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [ocrNotice, setOcrNotice] = useState<string | null>(null);
  const [linkedPatient, setLinkedPatient] = useState<Patient | null>(null);
  const [confirmDifferentPerson, setConfirmDifferentPerson] = useState(false);
  const [highlightIndex, setHighlightIndex] = useState(0);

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
      if (res.fechaNacimiento) {
        setFechaNacimiento(res.fechaNacimiento);
        if (res.edad !== undefined) setEdad(String(res.edad));
      }
      if (res.sexo) setSexo(res.sexo);
      if (res.estadoCodigo) {
        setEstadoNacimiento(res.estadoCodigo);
      } else if (res.estadoNacimiento) {
        setEstadoNacimiento(res.estadoNacimiento);
      }
    } else {
      setCurpStatus({
        isValid: false,
        message: res.error || (raw.length < 18 ? `Faltan ${18 - raw.length} caracteres (18 requeridos)` : 'CURP inválida'),
      });
    }
  };

  const handleAutoGenerateCurp = () => {
    const pNom = primerNombre.trim() || nombre.trim();
    const pPat = apellidoPaterno.trim();
    if (!pNom || !pPat || !fechaNacimiento || !sexo) {
      setSubmitError(
        'Para calcular la CURP se requiere al menos Primer Apellido, Primer Nombre, Fecha de Nacimiento y Sexo.',
      );
      return;
    }
    const entidadClave = estadoNacimiento || 'NE';
    const generated = generateCompleteCurp(
      pNom,
      pPat,
      apellidoMaterno.trim() || 'X',
      fechaNacimiento,
      sexo,
      entidadClave,
    );
    handleCurpChange(generated);
  };

  const handleSetForeignOrUnknownCurp = () => {
    const pName = primerNombre.trim() || 'PACIENTE';
    const pPat = apellidoPaterno.trim() || 'EXTRANJERO';
    const pMat = apellidoMaterno.trim() || 'X';
    const bDate = fechaNacimiento || '2000-01-01';
    const s = sexo || 'M';
    const generated = generateCompleteCurp(pName, pPat, pMat, bDate, s, 'NE');
    handleCurpChange(generated);
  };

  const { config: appConfig } = useAppConfig();
  const activeTenantId = tenantService.getActiveTenant().id || 'mediswift-flagship';
  const readAutoFolioLocal = (): { enabled: boolean; prefix: string } => {
    try {
      const raw = localStorage.getItem(`ms:v2:${activeTenantId}:auto_folio_cfg`);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === 'object') {
          return {
            enabled: parsed.enabled === true,
            prefix: String(parsed.prefix || '').trim().toUpperCase().replace(/\s+/g, ''),
          };
        }
      }
    } catch {
      /* ignore */
    }
    return {
      enabled: appConfig.autoFolioEnabled === true,
      prefix: String(appConfig.autoFolioPrefix || '').trim().toUpperCase().replace(/\s+/g, ''),
    };
  };

  const initialAutoCfg = useMemo(() => readAutoFolioLocal(), []);
  const initialPrefix = initialAutoCfg.prefix || prefixForInsurer(aseguradora || 'Particular');
  const [autoFolioEnabled, setAutoFolioEnabled] = useState<boolean>(initialAutoCfg.enabled);
  const [autoFolioPrefix, setAutoFolioPrefix] = useState<string>(initialAutoCfg.prefix);
  const [hasFolio, setHasFolio] = useState<boolean>(initialAutoCfg.enabled);
  const [folioPrefix, setFolioPrefix] = useState<string>(initialAutoCfg.enabled ? initialPrefix : '');
  // Folio no se asigna automáticamente si el interruptor está apagado (por defecto)
  const [folioSerial, setFolioSerial] = useState<string>(() =>
    initialAutoCfg.enabled ? nextFolioSerial(patients, initialPrefix) : '',
  );
  const [folioNotice, setFolioNotice] = useState<{ message: string; conflict: Patient | null } | null>(null);
  const [insurerCatalog, setInsurerCatalog] = useState<CanonicalInsurerEntry[]>(getAcheSwiftInsurerCatalog);

  const persistAutoFolioCfg = (nextEnabled: boolean, nextPrefix: string) => {
    const cleanPref = nextPrefix.trim().toUpperCase().replace(/\s+/g, '');
    setAutoFolioEnabled(nextEnabled);
    setAutoFolioPrefix(cleanPref);
    try {
      localStorage.setItem(
        `ms:v2:${activeTenantId}:auto_folio_cfg`,
        JSON.stringify({ enabled: nextEnabled, prefix: cleanPref }),
      );
    } catch {
      /* ignore */
    }
    void saveAppConfig({ ...appConfig, autoFolioEnabled: nextEnabled, autoFolioPrefix: cleanPref }, activeTenantId).catch(() => {});
  };

  const insurerSelect = useMemo(
    () => resolveSelectInsurerOptions(aseguradora, insurerCatalog, 'display'),
    [aseguradora, insurerCatalog],
  );

  const handleAutoSerial = () => {
    const pref = folioPrefix || initialPrefix;
    const next = nextFolioSerial(patients, pref);
    setFolioSerial(next);
  };

  useEffect(() => {
    const handler = () => setInsurerCatalog(getAcheSwiftInsurerCatalog());
    window.addEventListener('mediswift_aseguradoras_changed', handler);
    return () => window.removeEventListener('mediswift_aseguradoras_changed', handler);
  }, []);

  const availableBeds = beds.filter((b) => b.status === 'disponible');

  const matches = useMemo(
    () =>
      findAdmissionDuplicates(patients, { nombre, fechaNacimiento, poliza, siniestro, curp }),
    [patients, nombre, fechaNacimiento, poliza, siniestro, curp],
  );

  const needsMatchReview = !linkedPatient && !confirmDifferentPerson && matches.length > 0;
  const linkedInQueue = linkedPatient ? isInUrgenciasQueue(linkedPatient) && !isAnulado(linkedPatient) : false;
  const linkedIsAlta = linkedPatient?.estado === 'Alta';

  const applyExisting = (patient: Patient) => {
    setLinkedPatient(patient);
    setConfirmDifferentPerson(false);
    setSubmitError(null);
    const parsed = (patient.primerNombre || patient.apellidoPaterno)
      ? {
          primerNombre: patient.primerNombre || '',
          segundoNombre: patient.segundoNombre || '',
          apellidoPaterno: patient.apellidoPaterno || '',
          apellidoMaterno: patient.apellidoMaterno || '',
        }
      : parseMexicanFullName(patient.nombre || '');
    setPrimerNombre(parsed.primerNombre);
    setSegundoNombre(parsed.segundoNombre);
    setApellidoPaterno(parsed.apellidoPaterno);
    setApellidoMaterno(parsed.apellidoMaterno);
    setNombre(patient.nombre || formatPatientFullName(parsed));
    if (patient.fechaNacimiento) {
      const dob = String(patient.fechaNacimiento).slice(0, 10);
      setFechaNacimiento(dob);
      const calc = ageFromBirthDate(dob);
      if (calc !== null) setEdad(String(calc));
      else if (patient.edad) setEdad(String(patient.edad));
    }
    if (patient.sexo === 'M' || patient.sexo === 'F') setSexo(patient.sexo);
    if (patient.curp) {
      setCurp(patient.curp);
      const res = validateCurp(patient.curp);
      if (res.isValid) {
        setCurpStatus({ isValid: true, message: `CURP validada ante RENAPO (${res.estadoNacimiento})` });
        if (res.estadoNacimiento) setEstadoNacimiento(res.estadoNacimiento);
      }
    }
    if (patient.estadoNacimiento) setEstadoNacimiento(patient.estadoNacimiento);
    if (patient.aseguradora) {
      const resolvedAseg = resolveSelectInsurerOptions(
        patient.aseguradora,
        getAcheSwiftInsurerCatalog(),
        'display',
      );
      setAseguradora(resolvedAseg.value || patient.aseguradora);
    }
    if (patient.poliza) setPoliza(patient.poliza);
    if (patient.siniestro) setSiniestro(patient.siniestro);
    setHospitalizado(
      patient.hospitalizado === true || patient.estado === 'Hospitalizado',
    );
    if (patient.folioPrefijo) setFolioPrefix(patient.folioPrefijo);
    if (patient.folioNumero) setFolioSerial(patient.folioNumero);
    setHasFolio(Boolean(patient.folioPrefijo && patient.folioNumero));
  };

  const handleNombreChange = (value: string, parseToDiscrete = false) => {
    setNombre(value);
    if (parseToDiscrete && value.trim()) {
      const parsed = parseMexicanFullName(value);
      setPrimerNombre(parsed.primerNombre);
      setSegundoNombre(parsed.segundoNombre);
      setApellidoPaterno(parsed.apellidoPaterno);
      setApellidoMaterno(parsed.apellidoMaterno);
    }
    if (linkedPatient && value.trim() !== (linkedPatient.nombre || '').trim()) {
      setLinkedPatient(null);
    }
    setConfirmDifferentPerson(false);
    setHighlightIndex(0);
  };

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
    handleNombreChange(derived, false);
  };

  const handleIdDataExtracted = (data: import('../utils/ineOcrParser').ExtractedIdData) => {
    let count = 0;
    const hasStructuredName = Boolean(data.primerNombre || data.apellidoPaterno);
    if (hasStructuredName) {
      const pNom = data.primerNombre || '';
      const sNom = data.segundoNombre || '';
      const apPat = data.apellidoPaterno || '';
      const apMat = data.apellidoMaterno || '';
      setPrimerNombre(pNom);
      setSegundoNombre(sNom);
      setApellidoPaterno(apPat);
      setApellidoMaterno(apMat);
      setNombre(
        formatPatientFullName({
          primerNombre: pNom,
          segundoNombre: sNom,
          apellidoPaterno: apPat,
          apellidoMaterno: apMat,
        }) ||
          data.nombre ||
          '',
      );
      count++;
    } else if (data.nombre) {
      const parsed = parseMexicanFullName(data.nombre);
      setPrimerNombre(parsed.primerNombre);
      setSegundoNombre(parsed.segundoNombre);
      setApellidoPaterno(parsed.apellidoPaterno);
      setApellidoMaterno(parsed.apellidoMaterno);
      setNombre(parsed.nombreCompleto || data.nombre);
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
    if (data.entidad) {
      setEstadoNacimiento(data.entidad);
    }
    if (data.curp) {
      handleCurpChange(data.curp);
      count++;
    }
    if (count > 0 || data.curp) {
      const summary = [
        data.nombre ? `Nombre: ${data.nombre}` : '',
        data.curp ? `CURP: ${data.curp}` : '',
        data.fechaNacimiento ? `Fecha Nac: ${data.fechaNacimiento}` : '',
        data.edad !== undefined ? `Edad: ${data.edad} años` : '',
        data.sexo ? `Sexo: ${data.sexo === 'M' ? 'Masculino' : 'Femenino'}` : '',
      ]
        .filter(Boolean)
        .join(' · ');
      setOcrNotice(`Datos extraídos de la identificación: ${summary}`);
    }
  };

  const handleBirthDateChange = (value: string) => {
    setFechaNacimiento(value);
    const calculated = value ? ageFromBirthDate(value) : null;
    if (calculated !== null) setEdad(String(calculated));
    else if (!value) setEdad('');
  };

  const handleMatchKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    // La vinculación de expedientes existentes debe ser una acción explícita y consciente del usuario; jamás auto-seleccionar ni vincular al pulsar Enter.
    if (e.key === 'Enter') {
      return;
    }
    if (matches.length === 0) return;
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setHighlightIndex((i) => (i + 1) % matches.length);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setHighlightIndex((i) => (i - 1 + matches.length) % matches.length);
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!nombre.trim() || submitting) return;

    if (linkedPatient && linkedInQueue) {
      onOpenExisting(linkedPatient);
      return;
    }

    const liveMatches = findAdmissionDuplicates(patients, { nombre, fechaNacimiento, poliza, siniestro, curp });
    const liveBlocking = !linkedPatient && !confirmDifferentPerson && hasBlockingDuplicate(liveMatches);
    if (liveBlocking) {
      setSubmitError(
        'Ya existe un expediente con el mismo nombre y fecha de nacimiento. Ábralo para no duplicar folio, o confirme que es otra persona.',
      );
      return;
    }

    const prefixReady = hasFolio && folioPrefix ? folioPrefix.trim().toUpperCase() : '';
    const serialReady = hasFolio && folioSerial ? padFolioSerial(folioSerial) : '';

    if (hasFolio && prefixReady && serialReady) {
      const folioBlock = folioAssignmentMessage(patients, {
        prefix: prefixReady,
        serial: serialReady,
        excludeId: linkedPatient?.id,
      });
      if (folioBlock) {
        setFolioNotice(folioBlock);
        return;
      }
    }

    setSubmitting(true);
    setSubmitError(null);

    const horaRecepcion = getReceptionTimeNow();
    const selectedBed = selectedBedId ? beds.find((b) => b.id === selectedBedId) : null;
    const reusing = Boolean(linkedPatient);
    const patientId = linkedPatient?.id || generatePatientId();
    const canonicalNombre =
      formatPatientFullName({ primerNombre, segundoNombre, apellidoPaterno, apellidoMaterno }) ||
      nombre.trim();

    const patient: Patient = {
      ...(linkedPatient || {}),
      id: patientId,
      primerNombre: primerNombre.trim() || undefined,
      segundoNombre: segundoNombre.trim() || undefined,
      apellidoPaterno: apellidoPaterno.trim() || undefined,
      apellidoMaterno: apellidoMaterno.trim() || '',
      nombre: canonicalNombre,
      fechaIngreso: new Date().toISOString(),
      horaRecepcion,
      prioridad,
      estado: 'Registrado',
      aseguradora,
      folioPrefijo: prefixReady,
      folioNumero: serialReady,
      camaId: selectedBed?.id || '',
      camaLabel: selectedBed?.label || '',
      habitacion: selectedBed?.room || '',
      areaId: selectedBed?.areaId || '',
      fechaAsignacionCama: selectedBed ? new Date().toISOString() : '',
      anulado: false,
      edad: edad !== ''
        ? (parseInt(edad, 10) || 0)
        : (fechaNacimiento ? (ageFromBirthDate(fechaNacimiento) ?? 0) : 0),
      fechaNacimiento: fechaNacimiento || undefined,
      sexo: sexo || undefined,
      curp: curp.trim().toUpperCase() || undefined,
      estadoNacimiento: estadoNacimiento || undefined,
      poliza: poliza.trim() || undefined,
      siniestro: siniestro.trim() || undefined,
      mecanismo: mecanismo.trim() || undefined,
      ...stayFlagsForAdmission(hospitalizado),
      historiaClinicaCompleta: linkedPatient?.historiaClinicaCompleta ?? false,
      eventosClinicos: linkedPatient?.eventosClinicos ?? [],
    };

    if (!reusing) {
      patient.historiaClinicaCompleta = false;
      patient.eventosClinicos = [];
    }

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
        className={`relative p-6 lg:p-8 rounded-2xl border max-w-xl w-full max-h-[90vh] overflow-y-auto ${theme.panel}`}
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={onClose}
          className="absolute top-4 right-4 p-2 rounded-xl text-slate-400 hover:text-white hover:bg-white/10 transition"
          aria-label="Cerrar modal"
          title="Cerrar"
        >
          <X className="w-5 h-5" />
        </button>

        <div className="flex items-center gap-4 mb-6 pr-8">
          <div className="w-12 h-12 rounded-xl bg-sky-500/15 border border-sky-500/30 flex items-center justify-center text-sky-600 dark:text-sky-400 shrink-0">
            <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.25" strokeLinecap="round" strokeLinejoin="round"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><line x1="19" x2="19" y1="8" y2="14"/><line x1="22" x2="16" y1="11" y2="11"/></svg>
          </div>
          <div>
            <h2 id="reception-title" className={`text-xl font-bold ${theme.text}`}>Recepción: Nuevo ingreso</h2>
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
          <div className="space-y-2.5">
            <PatientDocumentPicker
              label="Identificación oficial (INE / Pasaporte / PDF)"
              hint="Escanee con cámara en vivo, tome foto o adjunte archivo para rellenar Nombre, CURP, Nacimiento y Sexo automáticamente"
              theme={theme}
              file={identificacionFile}
              onChange={(nextFile) => {
                setIdentificacionFile(nextFile);
                if (!nextFile) setOcrNotice(null);
              }}
              isOcrEnabled
              onExtractData={handleIdDataExtracted}
            />

            {ocrNotice && (
              <div className="p-3 rounded-xl bg-teal-500/10 border border-teal-500/30 text-teal-700 dark:text-teal-300 text-xs font-bold flex items-start gap-2">
                <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                <span>{ocrNotice}</span>
              </div>
            )}
          </div>

          <div className="space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label htmlFor="apellidoPaterno" className={`block text-xs font-bold uppercase tracking-wider ${theme.muted}`}>
                  Apellido Paterno <span className="text-red-500">*</span>
                </label>
                <input
                  id="apellidoPaterno"
                  name="apellidoPaterno"
                  type="text"
                  value={apellidoPaterno}
                  onChange={(e) => handleDiscreteNameChange({ apellidoPaterno: e.target.value })}
                  required
                  placeholder=""
                  autoComplete="family-name"
                  className={`mt-1 block w-full rounded-lg border shadow-sm sm:text-sm min-h-[42px] px-3 focus:ring-2 focus:ring-mdc-blue ${theme.input}`}
                />
              </div>
              <div>
                <label htmlFor="apellidoMaterno" className={`block text-xs font-bold uppercase tracking-wider ${theme.muted}`}>
                  Apellido Materno
                </label>
                <input
                  id="apellidoMaterno"
                  name="apellidoMaterno"
                  type="text"
                  value={apellidoMaterno}
                  onChange={(e) => handleDiscreteNameChange({ apellidoMaterno: e.target.value })}
                  placeholder=""
                  className={`mt-1 block w-full rounded-lg border shadow-sm sm:text-sm min-h-[42px] px-3 focus:ring-2 focus:ring-mdc-blue ${theme.input}`}
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label htmlFor="primerNombre" className={`block text-xs font-bold uppercase tracking-wider ${theme.muted}`}>
                  Primer Nombre <span className="text-red-500">*</span>
                </label>
                <input
                  id="primerNombre"
                  name="primerNombre"
                  type="text"
                  value={primerNombre}
                  onChange={(e) => handleDiscreteNameChange({ primerNombre: e.target.value })}
                  required
                  placeholder=""
                  autoComplete="given-name"
                  className={`mt-1 block w-full rounded-lg border shadow-sm sm:text-sm min-h-[42px] px-3 focus:ring-2 focus:ring-mdc-blue ${theme.input}`}
                />
              </div>
              <div>
                <label htmlFor="segundoNombre" className={`block text-xs font-bold uppercase tracking-wider ${theme.muted}`}>
                  Segundo Nombre
                </label>
                <input
                  id="segundoNombre"
                  name="segundoNombre"
                  type="text"
                  value={segundoNombre}
                  onChange={(e) => handleDiscreteNameChange({ segundoNombre: e.target.value })}
                  placeholder=""
                  autoComplete="additional-name"
                  className={`mt-1 block w-full rounded-lg border shadow-sm sm:text-sm min-h-[42px] px-3 focus:ring-2 focus:ring-mdc-blue ${theme.input}`}
                />
              </div>
            </div>

            <div>
              <label htmlFor="nombre" className={`block text-xs font-bold uppercase tracking-wider ${theme.muted}`}>
                Búsqueda rápida / Nombre completo derivado
              </label>
              <div className="relative mt-1">
                <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none" aria-hidden />
                <input
                  id="nombre"
                  name="nombre"
                  type="text"
                  value={nombre}
                  onChange={(e) => handleNombreChange(e.target.value, true)}
                  onKeyDown={handleMatchKeyDown}
                  autoComplete="off"
                  autoCorrect="off"
                  spellCheck={false}
                  placeholder=""
                  role="combobox"
                  aria-autocomplete="list"
                  aria-expanded={matches.length > 0 && !linkedPatient}
                  aria-controls="reception-matches"
                  aria-activedescendant={
                    matches[highlightIndex] ? `reception-match-${matches[highlightIndex].patient.id}` : undefined
                  }
                  className={`block w-full rounded-lg border shadow-sm sm:text-sm min-h-[40px] pl-9 pr-3 focus:ring-2 focus:ring-mdc-blue ${theme.input}`}
                />
              </div>
              <p className={`mt-1 text-[11px] ${theme.muted}`}>
                Actualización en tiempo real de pacientes y documentos para recepción.
              </p>
            </div>

            {linkedPatient && (
              <div className="mt-2 px-3 py-2.5 rounded-xl border border-teal-500/40 bg-teal-500/10 text-sm">
                <div className="font-bold text-teal-800 dark:text-teal-200">
                  Folio conservado: {linkedPatient.id}
                </div>
                <p className="text-xs text-teal-800/80 dark:text-teal-200/80 mt-0.5">
                  {linkedInQueue
                    ? 'Este paciente ya está en atención. No se creará un expediente nuevo.'
                    : linkedIsAlta
                      ? 'Expediente egresado. El reingreso usa el mismo folio e historia clínica.'
                      : 'Se reutilizará este expediente. No se genera un folio nuevo.'}
                </p>
                <div className="flex flex-wrap gap-2 mt-2">
                  {linkedInQueue && (
                    <button
                      type="button"
                      onClick={() => onOpenExisting(linkedPatient)}
                      className="px-3 py-1.5 rounded-lg text-xs font-bold bg-teal-700 text-white min-h-[36px]"
                    >
                      Abrir expediente
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      setLinkedPatient(null);
                      setConfirmDifferentPerson(false);
                    }}
                    className="px-3 py-1.5 rounded-lg text-xs font-bold text-slate-600 hover:bg-slate-100 dark:hover:bg-slate-800 min-h-[36px]"
                  >
                    No es esta persona
                  </button>
                </div>
              </div>
            )}

            {!linkedPatient && matches.length > 0 && (
              <ul
                id="reception-matches"
                role="listbox"
                aria-label="Expedientes coincidentes"
                className={`mt-2 rounded-xl border overflow-hidden divide-y max-h-56 overflow-y-auto ${theme.border} ${theme.panelAlt}`}
              >
                <li className={`px-3 py-1.5 text-[11px] font-bold uppercase tracking-wide ${theme.muted}`}>
                  {matches.length === 1
                    ? '1 expediente coincidente — use el folio existente'
                    : `${matches.length} expedientes coincidentes — evite duplicar folio`}
                </li>
                {matches.map((match, index) => (
                  <MatchRow
                    key={match.patient.id}
                    match={match}
                    theme={theme}
                    active={index === highlightIndex}
                    onHover={() => setHighlightIndex(index)}
                    onUse={() => applyExisting(match.patient)}
                    onOpen={() => onOpenExisting(match.patient)}
                  />
                ))}
              </ul>
            )}

            {!linkedPatient && matches.length > 0 && (
              <label className="mt-2 flex items-start gap-2 text-xs cursor-pointer">
                <input
                  type="checkbox"
                  className="mt-0.5 accent-[var(--mdc-teal)]"
                  checked={confirmDifferentPerson}
                  onChange={(e) => {
                    setConfirmDifferentPerson(e.target.checked);
                    if (e.target.checked) setSubmitError(null);
                  }}
                />
                <span className={theme.text}>
                  Confirmo que es otra persona y debe crearse un folio nuevo
                </span>
              </label>
            )}
          </div>

          <div>
            <div className="flex flex-wrap items-center justify-between gap-1.5">
              <label htmlFor="curp" className={`block text-xs font-bold uppercase tracking-wider ${theme.muted}`}>
                CURP (Clave Única de Registro de Población)
              </label>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleAutoGenerateCurp}
                  className="text-[11px] font-semibold text-blue-600 hover:text-blue-700 dark:text-blue-400 hover:underline flex items-center gap-1"
                  title="Calcular CURP estimada a partir de nombres, apellidos, fecha de nacimiento y sexo"
                >
                  <Calculator className="w-3 h-3" aria-hidden="true" />
                  Calcular
                </button>
                <span className="text-slate-300 dark:text-slate-600">|</span>
                <button
                  type="button"
                  onClick={handleSetForeignOrUnknownCurp}
                  className="text-[11px] font-semibold text-slate-500 hover:text-slate-700 dark:text-slate-400 hover:underline flex items-center gap-1"
                  title="Asignar clave provisional para personas extranjeras o sin CURP"
                >
                  <Globe className="w-3 h-3" />
                  Extranjero / Sin CURP
                </button>
                {curpStatus && (
                  <span
                    className={`text-[11px] font-bold px-2 py-0.5 rounded-full ${
                      curpStatus.isValid
                        ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'
                        : 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300'
                    }`}
                  >
                    {curpStatus.isValid ? 'RENAPO válido' : 'Revisión'}
                  </span>
                )}
              </div>
            </div>
            <input
              id="curp"
              name="curp"
              type="text"
              maxLength={18}
              value={curp}
              onChange={(e) => handleCurpChange(e.target.value)}
              placeholder=""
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
            <div>
              <div className="flex items-center justify-between">
                <label htmlFor="edad" className={`block text-sm font-semibold ${theme.muted}`}>
                  Edad (años)
                </label>
                {fechaNacimiento && (
                  <span className="text-[11px] font-bold text-sky-600 dark:text-sky-400">
                    {ageLabel({ fechaNacimiento, edad: parseInt(edad, 10) || 0 })}
                  </span>
                )}
              </div>
              <input
                id="edad"
                name="edad"
                type="number"
                min={0}
                max={130}
                value={edad}
                onChange={(e) => setEdad(e.target.value)}
                className={`mt-1.5 block w-full rounded-lg border min-h-[44px] px-3 focus:ring-2 focus:ring-mdc-blue font-bold ${theme.input}`}
                placeholder="Edad en años"
              />
              {fechaNacimiento && (
                <p className={`text-[10px] mt-1 ${theme.muted}`}>
                  Nac. <DateValue value={formatBirthDate(fechaNacimiento)} />
                </p>
              )}
            </div>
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
                className={`mt-1.5 block w-full rounded-lg border min-h-[44px] px-3 ${theme.input}`}
              >
                <option value="">—</option>
                <option value="M">Masculino</option>
                <option value="F">Femenino</option>
              </select>
            </div>
            <div>
              <label htmlFor="estadoNacimiento" className={`block text-sm font-semibold ${theme.muted}`}>
                Estado de nacimiento (Entidad federativa)
              </label>
              <select
                id="estadoNacimiento"
                value={estadoNacimiento}
                onChange={(e) => setEstadoNacimiento(e.target.value)}
                className={`mt-1.5 block w-full rounded-lg border min-h-[44px] px-3 font-medium ${theme.input}`}
              >
                <option value="">— Seleccionar entidad federativa —</option>
                {ESTADOS_MEXICO_OPTIONS.map((opt) => (
                  <option key={opt.code} value={opt.code}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label htmlFor="prioridad" className={`block text-sm font-semibold ${theme.muted}`}>
              Prioridad Triage
            </label>
            <select
              id="prioridad"
              value={prioridad}
              onChange={(e) => setPrioridad(e.target.value as Patient['prioridad'])}
              className={`mt-1.5 block w-full rounded-lg border min-h-[44px] px-3 ${theme.input}`}
            >
              <option value="Rojo">Rojo (Urgente)</option>
              <option value="Amarillo">Amarillo (Moderado)</option>
              <option value="Verde">Verde (Leve)</option>
            </select>
          </div>

          <div>
            <label htmlFor="asignacion-cama" className={`block text-sm font-semibold ${theme.muted}`}>
              Asignar Cama / Camilla (Opcional)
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

          <div className="space-y-1">
            <Select
              label="Aseguradora"
              name="aseguradora"
              value={insurerSelect.value}
              onChange={(e) => {
                const next = e.target.value;
                setAseguradora(next);
                if (hasFolio && !linkedPatient) {
                  const pref = prefixForInsurer(next);
                  setFolioPrefix(pref);
                }
              }}
              theme={theme}
              options={insurerSelect.options.map((o) => o.value)}
            />
            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => {
                  const nueva = prompt('Nombre de la nueva aseguradora o convenio:');
                  if (nueva && nueva.trim()) {
                    const trimmed = nueva.trim();
                    addActiveAseguradora(trimmed);
                    setInsurerCatalog(getAcheSwiftInsurerCatalog());
                    setAseguradora(trimmed);
                    if (hasFolio && !linkedPatient) {
                      const pref = prefixForInsurer(trimmed);
                      setFolioPrefix(pref);
                    }
                  }
                }}
                className="text-xs font-semibold text-sky-600 hover:text-sky-700 dark:text-sky-400 flex items-center gap-1 cursor-pointer"
              >
                + Agregar aseguradora o convenio
              </button>
            </div>
          </div>

          <div className={`rounded-xl border ${theme.border} bg-[var(--ms-bg-canvas)] p-3 space-y-2.5`}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label className="inline-flex items-center gap-2 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={autoFolioEnabled}
                  onChange={(e) => {
                    const checked = e.target.checked;
                    persistAutoFolioCfg(checked, autoFolioPrefix);
                    if (checked) {
                      const pref = autoFolioPrefix || prefixForInsurer(aseguradora) || initialPrefix;
                      setHasFolio(true);
                      setFolioPrefix(pref);
                      setFolioSerial(nextFolioSerial(patients, pref));
                    } else {
                      setHasFolio(false);
                      setFolioPrefix('');
                      setFolioSerial('');
                    }
                  }}
                  className="w-4 h-4 accent-sky-600 cursor-pointer"
                />
                <span className={`text-xs font-bold ${theme.text}`}>
                  Asignar folio / expediente automáticamente
                </span>
              </label>
              <span className={`text-[11px] font-semibold ${autoFolioEnabled ? 'text-emerald-600 dark:text-emerald-400' : theme.muted}`}>
                {autoFolioEnabled ? 'Automático activo' : 'Apagado (manual)'}
              </span>
            </div>
            {autoFolioEnabled && (
              <div className="flex items-center gap-2">
                <label htmlFor="reception-auto-folio-prefix" className={`text-xs font-semibold ${theme.muted} whitespace-nowrap`}>
                  Prefijo:
                </label>
                <input
                  id="reception-auto-folio-prefix"
                  type="text"
                  value={autoFolioPrefix}
                  onChange={(e) => {
                    const clean = e.target.value.toUpperCase().replace(/\s+/g, '');
                    persistAutoFolioCfg(true, clean);
                    const pref = clean || prefixForInsurer(aseguradora) || initialPrefix;
                    setHasFolio(true);
                    setFolioPrefix(pref);
                    setFolioSerial(nextFolioSerial(patients, pref));
                  }}
                  placeholder="Ej. EXP-, CLI, MDC"
                  className={`flex-1 px-2.5 py-1.5 rounded-lg border text-xs font-mono font-bold uppercase ${theme.input}`}
                />
              </div>
            )}
          </div>

          <FolioSerialFields
            theme={theme}
            prefix={folioPrefix}
            serial={folioSerial}
            hasFolio={hasFolio}
            onToggleHasFolio={(enabled) => {
              setHasFolio(enabled);
              if (!enabled) {
                setFolioPrefix('');
                setFolioSerial('');
              } else {
                const pref = folioPrefix || prefixForInsurer(aseguradora) || initialPrefix;
                setFolioPrefix(pref);
              }
            }}
            onPrefixChange={setFolioPrefix}
            onSerialChange={setFolioSerial}
            onAutoSerial={handleAutoSerial}
            hint={hasFolio && folioPrefix ? describeFolioAdvice(folioAdvice(patients, folioPrefix, linkedPatient?.id)) : undefined}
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
            placeholder=""
          />

          <label className="flex items-start gap-3 cursor-pointer" aria-label="Paciente hospitalizado">
            <input
              type="checkbox"
              className="mt-1 accent-[var(--mdc-teal)]"
              checked={hospitalizado}
              onChange={(e) => setHospitalizado(e.target.checked)}
              aria-label="Paciente hospitalizado"
            />
            <span>
              <span className={`block text-sm font-semibold ${theme.text}`}>Se quedará hospitalizado</span>
              <span className={`block text-xs ${theme.muted}`}>
                Déjelo sin marcar para ingresos ambulatorios.
              </span>
            </span>
          </label>

          <div className="space-y-3">
            <p className={`text-xs font-bold uppercase ${theme.muted}`}>
              Documentos adicionales (opcionales)
            </p>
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
              type="submit"
              disabled={!nombre.trim() || submitting || needsMatchReview}
              aria-disabled={!nombre.trim() || submitting || needsMatchReview}
              className={`${theme.accent} px-6 py-2.5 rounded-lg text-sm font-bold disabled:opacity-50 disabled:pointer-events-none min-h-[44px]`}
            >
              {submitting
                ? 'Registrando…'
                : linkedInQueue
                  ? 'Abrir expediente existente'
                  : linkedPatient
                    ? 'Reingresar con el mismo folio'
                    : 'Registrar Paciente'}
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
            onOpenOther={(p) => {
              setFolioNotice(null);
              onOpenExisting(p);
            }}
          />
        )}
      </div>
    </div>
  );
};

function MatchRow({
  match,
  theme,
  active,
  onHover,
  onUse,
  onOpen,
}: {
  match: DuplicateCandidate;
  theme: Theme;
  active: boolean;
  onHover: () => void;
  onUse: () => void;
  onOpen: () => void;
}) {
  const p = match.patient;
  const inQueue = isInUrgenciasQueue(p) && !isAnulado(p);
  const status = STATUS_CONFIG[p.estado] || STATUS_CONFIG.Registrado;
  const dob = p.fechaNacimiento ? String(p.fechaNacimiento).slice(0, 10) : 's/f. nac.';
  const tone =
    match.severity === 'duplicate'
      ? 'border-l-4 border-l-amber-500'
      : match.severity === 'probable'
        ? 'border-l-4 border-l-teal-600'
        : '';

  return (
    <li
      id={`reception-match-${p.id}`}
      role="option"
      aria-selected={active}
      className={`px-3 py-2.5 ${tone} ${active ? 'bg-teal-500/10' : ''}`}
      onMouseEnter={onHover}
    >
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <div className={`text-sm font-bold truncate ${theme.text}`}>{p.nombre}</div>
          <div className={`text-[11px] font-mono ${theme.muted}`}>Folio {p.folioPrefijo && p.folioNumero ? `${p.folioPrefijo}${p.folioNumero}` : p.id}</div>
          <div className={`text-[11px] mt-0.5 ${theme.muted}`}>
            Nac. {dob}
            {p.sexo ? ` · ${p.sexo}` : ''}
            {p.aseguradora ? ` · ${p.aseguradora}` : ''}
          </div>
          <div className="flex flex-wrap items-center gap-1.5 mt-1">
            <span className={`text-[10px] font-bold px-1.5 py-0.5 rounded ${status.badgeClass}`}>
              {status.label}
            </span>
            {match.reasons.slice(0, 2).map((reason) => (
              <span key={reason} className={`text-[10px] ${theme.muted}`}>
                {reason}
              </span>
            ))}
          </div>
        </div>
        <div className="flex flex-col gap-1 shrink-0">
          <button
            type="button"
            onClick={onUse}
            className="px-2.5 py-1.5 rounded-lg text-[11px] font-bold bg-teal-700 text-white min-h-[32px]"
          >
            {inQueue ? 'Usar folio' : p.estado === 'Alta' ? 'Reingresar' : 'Usar folio'}
          </button>
          <button
            type="button"
            onClick={onOpen}
            className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold ${theme.muted} hover:underline`}
          >
            Solo abrir
          </button>
        </div>
      </div>
    </li>
  );
}