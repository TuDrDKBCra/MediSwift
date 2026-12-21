import { useEffect, useState } from 'react';
import { Scissors } from 'lucide-react';
import { SmartTextarea } from './SmartTextarea';
import { DiagnosticOrderConfigurator } from './DiagnosticOrderConfigurator';
import type { Patient } from '../../types';
import type { UserProfile } from '../../types/auth';
import type { ClinicalTemplateDef } from '../../constants/clinicalTemplates';
import {
  HOSPITAL_NAME,
  HOSPITAL_TAGLINE,
  HOSPITAL_ADDRESS,
  HOSPITAL_PHONE,
} from '../../constants/hospitalBranding';
import {
  clinicalInstitutionService,
  INSTITUTION_CHANGED_EVENT,
  FORMAT_CHANGED_EVENT,
  type ClinicalInstitution,
  type ClinicalFormatSettings,
} from '../../services/clinicalInstitutionService';
import { tenantService } from '../../services/tenantService';
import {
  isCustomHospitalLogoUrl,
  normalizeSwiftTenantId,
  resolveInitialSessionTenantId,
} from '../../utils/bootBrandingSync';
import { ageLabel } from '../../utils/patientAge';
import { displayFolio } from '../../utils/patientFolio';
import { formatReceptionDateTime } from '../../utils/datetime';
import { parseNotaFromPatient } from '../../types/nom004';
import { resolveClinicalDoctor } from '../../utils/resolveClinicalDoctor';

function formatAgeYears(edad?: string | number | null): string {
  if (edad == null || edad === '') return '—';
  const clean = String(edad).replace(/\s*a[ñn]os?/i, '').trim();
  if (!clean) return '—';
  return clean === '1' ? '1 año' : `${clean} años`;
}

function resolveSheetLogoUrl(inst: ClinicalInstitution): string {
  const activeTenantId = normalizeSwiftTenantId(
    tenantService.getActiveTenant()?.id || inst?.id || resolveInitialSessionTenantId(),
  );
  if (isCustomHospitalLogoUrl(inst?.logoUrl)) {
    return inst.logoUrl;
  }
  return activeTenantId === 'mediswift-flagship' ? '/logo-mediswift.png' : '';
}

function useActiveInstitution(): ClinicalInstitution {
  const [inst, setInst] = useState<ClinicalInstitution>(() =>
    clinicalInstitutionService.getActiveInstitution(),
  );
  useEffect(() => {
    const sync = () => setInst(clinicalInstitutionService.getActiveInstitution());
    window.addEventListener(INSTITUTION_CHANGED_EVENT, sync);
    window.addEventListener('mediswift_tenant_changed', sync);
    window.addEventListener('mediswift_branding_updated', sync);
    return () => {
      window.removeEventListener(INSTITUTION_CHANGED_EVENT, sync);
      window.removeEventListener('mediswift_tenant_changed', sync);
      window.removeEventListener('mediswift_branding_updated', sync);
    };
  }, []);
  return inst;
}

function useFormatSettings(): ClinicalFormatSettings {
  const [fmt, setFmt] = useState<ClinicalFormatSettings>(() =>
    clinicalInstitutionService.getFormatSettings(),
  );
  useEffect(() => {
    const sync = () => setFmt(clinicalInstitutionService.getFormatSettings());
    window.addEventListener(FORMAT_CHANGED_EVENT, sync);
    return () => window.removeEventListener(FORMAT_CHANGED_EVENT, sync);
  }, []);
  return fmt;
}

interface Props {
  template: ClinicalTemplateDef;
  values: Record<string, string>;
  patient: Patient;
  profile?: UserProfile | null;
  onChange: (key: string, value: string) => void;
  readOnly?: boolean;
}

const IC_SERVICES = [
  'Traumatología y Ortopedia',
  'Cirugía General',
  'Radiología',
  'Urología',
  'Ginecología y Obstetricia',
  'Oftalmología',
  'Medicina Interna',
  'Neumología',
  'Radiología e Imagen',
  'Urgencias / Cuidados Intensivos',
  'Cardiología',
  'Neurología / Neurocirugía',
  'Otorrinolaringología',
  'Anestesiología / Clínica del Dolor',
  'Pediatría',
  'Otro',
];

function txt(v: unknown): string {
  if (v == null) return '';
  if (typeof v === 'string') return v;
  if (typeof v === 'number' || typeof v === 'boolean') return String(v);
  return '';
}

function Field({
  label,
  value,
  onChange,
  rows,
  readOnly,
  full,
}: {
  label: string;
  value: string;
  onChange?: (v: string) => void;
  rows?: number;
  readOnly?: boolean;
  full?: boolean;
}) {
  return (
    <div className={`as-field ${full ? 'as-full' : ''}`}>
      <label>{label}</label>
      {rows && rows > 1 ? (
        <SmartTextarea
          value={value}
          rows={rows}
          readOnly={readOnly || !onChange}
          onChange={(e) => onChange?.(e.target.value)}
        />
      ) : (
        <input
          type="text"
          value={value}
          readOnly={readOnly || !onChange}
          onChange={(e) => onChange?.(e.target.value)}
        />
      )}
    </div>
  );
}

function Letterhead({ title, sub }: { title: string; sub?: string }) {
  const inst = useActiveInstitution();
  const fmt = useFormatSettings();
  const logo = resolveSheetLogoUrl(inst);
  const name = inst.name || HOSPITAL_NAME;
  const tagline = inst.tagline || HOSPITAL_TAGLINE.split('—')[0].trim();
  const h = fmt.logoHeight || 98;
  return (
    <div className="as-header">
      {logo ? (
        <div className="flex justify-center mb-1">
          <img
            src={logo}
            alt={name}
            style={{ height: `${h}px`, maxHeight: `${h + 12}px`, maxWidth: '380px', width: 'auto', objectFit: 'contain' }}
          />
        </div>
      ) : null}
      <h2>{title}</h2>
      <p>
        {name}{tagline ? ` — ${tagline}` : ''}
      </p>
      {sub ? <p>{sub}</p> : null}
    </div>
  );
}

function PatientId({ patient }: { patient: Patient }) {
  const { fecha, hora } = formatReceptionDateTime(patient.fechaIngreso, patient.horaRecepcion);
  const sexo =
    patient.sexo === 'M' ? 'Masculino' : patient.sexo === 'F' ? 'Femenino' : patient.sexo || '—';
  return (
    <>
      <div className="as-sec">Identificación del paciente</div>
      <div className="as-grid as-g3">
        <Field label="Apellido paterno" value={txt(patient.apellidoPaterno)} readOnly />
        <Field label="Apellido materno" value={txt(patient.apellidoMaterno)} readOnly />
        <Field
          label="Nombre(s)"
          value={txt(patient.primerNombre) || txt(patient.nombre)}
          readOnly
        />
      </div>
      <div className="as-grid as-g4">
        <Field label="Folio" value={displayFolio(patient)} readOnly />
        <Field label="CURP" value={txt(patient.curp) || '—'} readOnly />
        <Field label="Edad" value={ageLabel(patient)} readOnly />
        <Field label="Sexo" value={sexo} readOnly />
      </div>
      <div className="as-grid as-g3">
        <Field label="Fecha" value={fecha} readOnly />
        <Field label="Hora" value={hora} readOnly />
        <Field label="Cama / cuarto" value={txt(patient.camaLabel || patient.habitacion) || 'Ambulatorio'} readOnly />
      </div>
    </>
  );
}

function Vitals({ patient }: { patient: Patient }) {
  const sv = patient.signosVitales || {};
  const soma = parseNotaFromPatient(patient.historiaClinicaNom004).somatometria || {};
  return (
    <>
      <div className="as-sec">Signos vitales</div>
      <div className="as-sv">
        <Field label="Peso" value={txt(soma.peso || (sv as { peso?: string }).peso)} readOnly />
        <Field label="Talla" value={txt(soma.talla)} readOnly />
        <Field label="IMC" value={txt(soma.imc)} readOnly />
        <Field label="TA" value={txt(sv.ta)} readOnly />
        <Field label="FC" value={txt(sv.fc)} readOnly />
        <Field label="FR" value={txt(sv.fr)} readOnly />
        <Field label="Temp" value={txt(sv.temp)} readOnly />
        <Field label="SpO2" value={txt(sv.satO2)} readOnly />
      </div>
    </>
  );
}

function Block({
  label,
  field,
  values,
  onChange,
  readOnly,
  rows = 3,
}: {
  label: string;
  field: string;
  values: Record<string, string>;
  onChange: (k: string, v: string) => void;
  readOnly?: boolean;
  rows?: number;
}) {
  return (
    <>
      <div className="as-block-label">{label}</div>
      <div className="as-block-body">
        <SmartTextarea
          value={values[field] || ''}
          rows={rows}
          readOnly={readOnly}
          onChange={(e) => onChange(field, e.target.value)}
        />
      </div>
    </>
  );
}

function Signs({
  patient,
  values,
  profile,
  left,
  right,
  sealSha256: _sealSha256,
}: {
  patient?: Patient;
  values?: Record<string, string>;
  profile?: UserProfile | null;
  left: string;
  right: string;
  sealSha256?: string;
}) {
  const doc = patient
    ? resolveClinicalDoctor({
        patient,
        profile,
        vals: values,
      })
    : null;

  const doctorName = doc?.nombre || profile?.nombre || '';
  const doctorCedula = doc?.cedula && doc.cedula !== '—' ? doc.cedula : profile?.cedulaProfesional;

  return (
    <div>
      <div className="as-grid as-g2" style={{ border: 'none', marginTop: 22 }}>
        <div className="text-center pt-6">
          <div className="border-t border-slate-800 w-[80%] mx-auto" />
          {doctorName ? <div className="mt-1 font-bold text-[12px]">{doctorName}</div> : null}
          {doctorCedula ? (
            <div className="text-[10px] text-slate-600">Cédula: {doctorCedula}</div>
          ) : null}
          <div className="text-[11px] text-slate-600 mt-0.5">{left}</div>
        </div>
        <div className="text-center pt-6">
          <div className="border-t border-slate-800 w-[80%] mx-auto" />
          <div className="text-[11px] text-slate-600 mt-1.5">{right && !right.toLowerCase().includes("sello") ? right : ""}</div>
        </div>
      </div>

    </div>
  );
}

function Footer() {
  const inst = useActiveInstitution();
  const name = inst.name || HOSPITAL_NAME || 'MediSwift Clinical Platform';
  const tagline = inst.tagline || '';
  const address = inst.address ?? HOSPITAL_ADDRESS;
  const phone = inst.phone ?? HOSPITAL_PHONE;
  const contact = [phone, address].filter(Boolean).join(' · ');
  return (
    <div className="as-footer text-center" style={{ marginTop: '12px', paddingTop: '8px', borderTop: '1px solid #cbd5e1' }}>
      <div className="font-bold text-slate-800 text-[11px] uppercase tracking-wide">{name}</div>
      {tagline ? <div className="font-semibold text-slate-700 text-[10px] mt-0.5">{tagline}</div> : null}
      {contact ? <div className="text-[9px] text-slate-500 mt-0.5">{contact}</div> : null}
    </div>
  );
}

function NomHeader({ title, subtitle, folio }: { title: string; subtitle: string; folio: string }) {
  const inst = useActiveInstitution();
  const logo = resolveSheetLogoUrl(inst);
  const name = inst.name || HOSPITAL_NAME;
  const tagline = inst.tagline || HOSPITAL_TAGLINE;
  const address = inst.address ?? HOSPITAL_ADDRESS;
  const phone = inst.phone ?? HOSPITAL_PHONE;
  const fecha = new Date().toLocaleString('es-MX', { dateStyle: 'long', timeStyle: 'short' });
  return (
    <div className="nom-header">
      <div className="nom-header-left">
        {logo ? <img src={logo} alt={name} style={{ maxHeight: '64px', width: 'auto', objectFit: 'contain' }} /> : null}
        <div>
          <h1>{name}</h1>
          {tagline ? <p>{tagline}</p> : null}
          {address || phone ? (
            <p>
              {address}
              {address && phone ? ' · ' : ''}
              {phone}
            </p>
          ) : null}
        </div>
      </div>
      <div className="nom-header-right">
        <div className="nom-doc-title">{title}</div>
        <div className="nom-doc-sub">{subtitle}</div>
        <div className="nom-folio">Folio: {folio}</div>
        <div className="nom-doc-sub">Emisión: {fecha}</div>
      </div>
    </div>
  );
}

function NomPatientBar({ patient }: { patient: Patient }) {
  const alergias = txt((patient as { alergias?: string }).alergias) || txt(patient.antecedentes) || '___';
  return (
    <div className="nom-patient-bar">
      <div>
        <span className="lbl">Nombre completo</span>
        <span className="val">{patient.nombre || '—'}</span>
      </div>
      <div>
        <span className="lbl">Expediente / Folio</span>
        <span className="val">{displayFolio(patient)}</span>
      </div>
      <div>
        <span className="lbl">CURP</span>
        <span className="val">{txt(patient.curp) || '—'}</span>
      </div>
      <div>
        <span className="lbl">Fecha de ingreso</span>
        <span className="val">{patient.fechaIngreso || '—'}</span>
      </div>
      <div>
        <span className="lbl">Edad / Sexo</span>
        <span className="val">
          {formatAgeYears(patient.edad)} · {patient.sexo || '—'}
        </span>
      </div>
      <div>
        <span className="lbl">Servicio / Área</span>
        <span className="val">{txt(patient.especialidad) || '—'}</span>
      </div>
      <div>
        <span className="lbl">Cama / Habitación</span>
        <span className="val">{txt(patient.camaLabel || patient.habitacion) || '—'}</span>
      </div>
      <div>
        <span className="lbl">Aseguradora</span>
        <span className="val">{patient.aseguradora || 'Particular'}</span>
      </div>
      <div>
        <span className="lbl">Póliza / Siniestro</span>
        <span className="val">
          {txt(patient.poliza) || '—'} / {txt(patient.siniestro) || '—'}
        </span>
      </div>
      <div>
        <span className="lbl">Alergias</span>
        <span className="val" style={{ color: '#dc2626' }}>
          {alergias}
        </span>
      </div>
    </div>
  );
}

function NomFilled({
  label,
  field,
  values,
  onChange,
  readOnly,
  rows = 3,
}: {
  label: string;
  field: string;
  values: Record<string, string>;
  onChange: (k: string, v: string) => void;
  readOnly?: boolean;
  rows?: number;
}) {
  return (
    <div className="mb-2">
      {label ? <div className="nom-field-label">{label}</div> : null}
      <SmartTextarea
        className="nom-filled"
        value={values[field] || ''}
        rows={rows}
        readOnly={readOnly}
        onChange={(e) => onChange(field, e.target.value)}
      />
    </div>
  );
}

function NomSigns({
  patient,
  values,
  profile,
  left,
  right,
}: {
  patient?: Patient;
  values?: Record<string, string>;
  profile?: UserProfile | null;
  left: string;
  right: string;
}) {
  const doc = patient
    ? resolveClinicalDoctor({
        patient,
        profile,
        vals: values,
      })
    : null;

  const doctorName = doc?.nombre || profile?.nombre || '';
  const doctorCedula = doc?.cedula && doc.cedula !== '—' ? doc.cedula : profile?.cedulaProfesional;

  return (
    <div className="nom-sign-row">
      <div>
        <div className="nom-sign-rule" />
        {doctorName ? <div className="nom-sign-name">{doctorName}</div> : null}
        {doctorCedula ? (
          <div className="nom-sign-hint">Cédula Prof.: {doctorCedula}</div>
        ) : null}
        <div className="nom-sign-hint">{left}</div>
      </div>
      <div>
        <div className="nom-sign-rule" />
        <div className="nom-sign-hint">{right}</div>
      </div>
    </div>
  );
}

function NomFooter() {
  const inst = useActiveInstitution();
  const name = inst.name || HOSPITAL_NAME || 'MediSwift Clinical Platform';
  const tagline = inst.tagline || '';
  const address = inst.address ?? HOSPITAL_ADDRESS;
  const phone = inst.phone ?? HOSPITAL_PHONE;
  const contact = [phone, address].filter(Boolean).join(' · ');
  return (
    <div className="nom-footer text-center" style={{ marginTop: '12px', paddingTop: '8px', borderTop: '1px solid #cbd5e1' }}>
      <div className="font-bold text-slate-800 text-[11px] uppercase tracking-wide">{name}</div>
      {tagline ? <div className="font-semibold text-slate-700 text-[10px] mt-0.5">{tagline}</div> : null}
      {contact ? <div className="text-[9px] text-slate-500 mt-0.5">{contact}</div> : null}
    </div>
  );
}

function LabImagenSheet({
  id,
  values,
  patient,
  profile,
  onChange,
  readOnly,
}: {
  id: 'sol_lab' | 'sol_imagen';
  values: Record<string, string>;
  patient: Patient;
  profile?: UserProfile | null;
  onChange: (k: string, v: string) => void;
  readOnly?: boolean;
}) {
  const isLab = id === 'sol_lab';
  return (
    <div className="w-full max-w-[1020px] mx-auto">
      <DiagnosticOrderConfigurator
        mode={id}
        values={values}
        onChange={onChange}
        readOnly={readOnly}
      />
      <div className="nom-sheet hc-sheet w-full p-4 sm:p-6">
        <NomHeader
          title={
            isLab ? 'Solicitud de Laboratorio Clínico' : 'Solicitud de Imagenología y Radiología'
          }
          subtitle={
            isLab
              ? 'Estudios de laboratorio y análisis clínicos'
              : 'Estudios de gabinete, rayos X y ultrasonido'
          }
          folio={displayFolio(patient)}
        />
        <NomPatientBar patient={patient} />
        <div className="nom-section-title">Estudios Solicitados (Vista Previa de Impresión)</div>
        <NomFilled
          label=""
          field="estudios"
          values={values}
          onChange={onChange}
          readOnly={readOnly}
          rows={6}
        />
        <div className="nom-grid-2">
          {isLab ? (
            <>
              <NomFilled
                label="Diagnóstico presuntivo / justificación"
                field="diagnostico"
                values={values}
                onChange={onChange}
                readOnly={readOnly}
                rows={3}
              />
              <NomFilled
                label="Prioridad"
                field="prioridad"
                values={values}
                onChange={onChange}
                readOnly={readOnly}
                rows={2}
              />
            </>
          ) : (
            <>
              <NomFilled
                label="Región anatómica"
                field="regionAnatomica"
                values={values}
                onChange={onChange}
                readOnly={readOnly}
                rows={2}
              />
              <NomFilled
                label="Diagnóstico presuntivo"
                field="diagnosticoPresuntivo"
                values={values}
                onChange={onChange}
                readOnly={readOnly}
                rows={3}
              />
            </>
          )}
        </div>
        <NomFilled
          label={isLab ? 'Indicaciones para toma de muestra' : 'Preparación del paciente'}
          field={isLab ? 'indicacionesMuestra' : 'indicacionesPreparacion'}
          values={values}
          onChange={onChange}
          readOnly={readOnly}
          rows={3}
        />
        <NomSigns
          patient={patient}
          values={values}
          profile={profile}
          left="Nombre, firma y cédula del médico"
          right={isLab ? 'Recibido laboratorio' : 'Recibido imagenología'}
        />
        <NomFooter />
      </div>
    </div>
  );
}

function RecetaSheet({
  values,
  patient,
  profile,
  onChange,
  readOnly,
}: {
  values: Record<string, string>;
  patient: Patient;
  profile?: UserProfile | null;
  onChange: (k: string, v: string) => void;
  readOnly?: boolean;
}) {
  const { fecha } = formatReceptionDateTime(patient.fechaIngreso, patient.horaRecepcion);
  const inst = useActiveInstitution();
  const logo = resolveSheetLogoUrl(inst);
  const instName = inst.name || HOSPITAL_NAME;
  const instTagline = inst.tagline || HOSPITAL_TAGLINE;
  const rxContact = [inst.address ?? HOSPITAL_ADDRESS, inst.phone ?? HOSPITAL_PHONE].filter(Boolean).join(' · ');
  const slip = (copy: string, editable: boolean) => (
    <section className="rx-edit-slip">
      <div className="rx-edit-copy">{copy}</div>
      <div className="nom-header" style={{ marginBottom: 8, paddingBottom: 6 }}>
        <div className="nom-header-left">
          {logo ? <img src={logo} alt={instName} style={{ height: 38 }} /> : null}
          <div>
            <h1 style={{ fontSize: 13 }}>{instName}</h1>
            {instTagline ? <p>{instTagline}</p> : null}
          </div>
        </div>
        <div className="nom-doc-title" style={{ fontSize: 13 }}>
          Receta Médica
        </div>
      </div>
      <div className="rm-patient-block" style={{ marginBottom: 8, padding: '6px 10px' }}>
        <div>
          Paciente: <strong>{patient.nombre}</strong>
        </div>
        <div className="text-[11px] text-slate-600 mt-0.5">
          Edad: {formatAgeYears(patient.edad)} · Folio: {displayFolio(patient)} · Fecha: {fecha}
        </div>
      </div>
      <div className="nom-section-title" style={{ marginTop: 4 }}>
        Prescripción e Indicaciones
      </div>
      {editable ? (
        <>
          <NomFilled
            label=""
            field="prescripcion"
            values={values}
            onChange={onChange}
            readOnly={readOnly}
            rows={6}
          />
          <NomFilled
            label="Indicaciones higiénico-dietéticas"
            field="indicacionesGenerales"
            values={values}
            onChange={onChange}
            readOnly={readOnly}
            rows={2}
          />
          <NomFilled
            label="Vigencia"
            field="vigencia"
            values={values}
            onChange={onChange}
            readOnly={readOnly}
            rows={1}
          />
        </>
      ) : (
        <div className="text-[12.5px] whitespace-pre-wrap font-semibold min-h-[90px]">
          {values.prescripcion}
          {values.indicacionesGenerales ? `\n\n${values.indicacionesGenerales}` : ''}
        </div>
      )}
      <div className="text-center mt-6">
        <div className="border-t border-slate-800 w-[180px] mx-auto" />
        {profile?.nombre ? <div className="font-extrabold text-[12px] mt-1">{profile.nombre}</div> : null}
        {profile?.cedulaProfesional ? (
          <div className="text-[10px] text-slate-600">Cédula: {profile.cedulaProfesional}</div>
        ) : (
          <div className="text-[10px] text-slate-500">Nombre y cédula del médico que prescribe</div>
        )}
      </div>
      {rxContact ? (
        <div className="text-center text-[10px] text-slate-400 mt-2">{rxContact}</div>
      ) : null}
    </section>
  );

  return (
    <div className="rx-edit-sheet nom-sheet hc-sheet w-full max-w-[1020px] mx-auto p-3 sm:p-4">
      {slip('Original — Paciente', true)}
      <div className="rx-edit-cut">
        <span className="inline-flex items-center gap-1.5"><Scissors className="w-3.5 h-3.5 text-slate-500" /> Recortar por aquí — media carta (2 por hoja)</span>
      </div>
      {slip('Copia — Expediente', false)}
    </div>
  );
}

function ResumenSheet({
  values,
  patient,
  profile,
  onChange,
  readOnly,
}: {
  values: Record<string, string>;
  patient: Patient;
  profile?: UserProfile | null;
  onChange: (k: string, v: string) => void;
  readOnly?: boolean;
}) {
  const { fecha } = formatReceptionDateTime(patient.fechaIngreso, patient.horaRecepcion);
  const inst = useActiveInstitution();
  const logo = resolveSheetLogoUrl(inst);
  const instName = inst.name || HOSPITAL_NAME;
  const instTagline = inst.tagline || HOSPITAL_TAGLINE;
  return (
    <div className="nom-sheet hc-sheet w-full max-w-[1020px] mx-auto p-4 sm:p-6">
      <div className="nom-header">
        <div className="nom-header-left">
          {logo ? <img src={logo} alt={instName} /> : null}
          <div>
            <h1>{instName}</h1>
            {instTagline ? <p>{instTagline}</p> : null}
          </div>
        </div>
        <div className="nom-header-right">
          <div className="nom-doc-title">Resumen Médico de Atención</div>
          <div className="nom-doc-sub">A quien corresponda</div>
        </div>
      </div>
      <div className="rm-patient-block">
        <div>
          <span className="text-slate-500 font-semibold">Nombre completo: </span>
          <strong>{patient.nombre}</strong>
        </div>
        <div>
          <span className="text-slate-500 font-semibold">Edad: </span>
          <strong>{formatAgeYears(patient.edad)}</strong>
        </div>
        <div>
          <span className="text-slate-500 font-semibold">Fecha de atención: </span>
          <strong>{fecha}</strong>
        </div>
      </div>
      <SmartTextarea
        className="rm-prose"
        value={values.cuerpoResumen || ''}
        readOnly={readOnly}
        onChange={(e) => onChange('cuerpoResumen', e.target.value)}
        rows={12}
      />
      {values.diasReposo ? (
        <NomFilled
          label="Reposo"
          field="diasReposo"
          values={values}
          onChange={onChange}
          readOnly={readOnly}
          rows={1}
        />
      ) : null}
      <div className="text-center mt-8">
        <div className="border-t border-slate-800 w-[280px] mx-auto" />
        {profile?.nombre ? <div className="font-extrabold mt-1">{profile.nombre}</div> : null}
        {profile?.cedulaProfesional ? (
          <div className="text-[11px] text-slate-600">Cédula: {profile.cedulaProfesional}</div>
        ) : (
          <div className="text-[11px] text-slate-500">Nombre y cédula del médico tratante</div>
        )}
      </div>
      <NomFooter />
    </div>
  );
}

function InterconsultaSheet({
  values,
  patient,
  profile,
  onChange,
  readOnly,
}: {
  values: Record<string, string>;
  patient: Patient;
  profile?: UserProfile | null;
  onChange: (k: string, v: string) => void;
  readOnly?: boolean;
}) {
  const sexo =
    patient.sexo === 'M' ? 'Masculino' : patient.sexo === 'F' ? 'Femenino' : patient.sexo || '';
  const prio = (values.prioridadConsulta || 'URGENTE').toUpperCase();
  return (
    <div className="as-doc hc-sheet w-full max-w-[1020px] mx-auto p-4 sm:p-6">
      <Letterhead title="Solicitud formal de interconsulta" />
      <div className="as-sec">1. Datos generales del paciente y la consulta</div>
      <div className="as-grid as-g3">
        <Field label="Apellido paterno" value={txt(patient.apellidoPaterno)} readOnly />
        <Field label="Apellido materno" value={txt(patient.apellidoMaterno)} readOnly />
        <Field label="Nombre(s)" value={txt(patient.primerNombre) || txt(patient.nombre)} readOnly />
      </div>
      <div className="as-grid as-g4">
        <Field label="Edad" value={ageLabel(patient)} readOnly />
        <Field label="Género" value={sexo} readOnly />
        <Field label="Expediente / aseguradora" value={txt(patient.aseguradora) || 'Particular'} readOnly />
        <Field
          label="Fecha y hora de solicitud"
          value={values.fechaSolicitud || ''}
          onChange={(x) => onChange('fechaSolicitud', x)}
          readOnly={readOnly}
        />
      </div>
      <div className="as-grid as-g2">
        <div className="as-field">
          <label>Servicio al que solicita interconsulta</label>
          <select
            value={values.servicioConsultado || ''}
            disabled={readOnly}
            onChange={(e) => onChange('servicioConsultado', e.target.value)}
          >
            <option value="">— Seleccione —</option>
            {IC_SERVICES.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </div>
        <Field
          label="Diagnóstico presuntivo / CIE-10"
          value={values.diagnosticoPresuntivo || values.motivoInterconsulta || ''}
          onChange={(x) => onChange('diagnosticoPresuntivo', x)}
          readOnly={readOnly}
        />
      </div>
      <div className="as-sec">2. Motivo por el que el paciente requiere la interconsulta</div>
      <div className="as-block-body">
        <SmartTextarea
          value={values.resumenClinico || ''}
          rows={6}
          readOnly={readOnly}
          onChange={(e) => onChange('resumenClinico', e.target.value)}
        />
      </div>
      <div className="as-sec">3. Tipo / prioridad de la consulta</div>
      <div className="as-prio">
        <span>La consulta es:</span>
        {['PROGRAMADA', 'URGENTE'].map((opt) => (
          <label key={opt}>
            <input
              type="radio"
              name="ic_prioridad"
              checked={prio === opt}
              disabled={readOnly}
              onChange={() => onChange('prioridadConsulta', opt)}
            />
            {opt === 'PROGRAMADA' ? 'Programada' : 'Urgente'}
          </label>
        ))}
      </div>
      <div className="as-sec">4. Médico que solicita la interconsulta</div>
      <div className="as-grid as-g2">
        <Field label="Médico que solicita" value={txt(profile?.nombre) || values.servicioSolicitante} readOnly />
        <Field label="Cédula profesional" value={txt(profile?.cedulaProfesional)} readOnly />
        <Field label="Servicio solicitante" value={values.servicioSolicitante || ''} onChange={(x) => onChange('servicioSolicitante', x)} readOnly={readOnly} />
        <Field label="Especialidad" value={txt(profile?.especialidad)} readOnly />
      </div>
      <div className="as-sec as-reserved">5. Reservado para programación y atención de interconsulta</div>
      <div className="as-grid as-g2">
        <Field label="Se programa para el día" value={values.progDia || ''} onChange={(x) => onChange('progDia', x)} readOnly={readOnly} />
        <Field label="Hora" value={values.progHora || ''} onChange={(x) => onChange('progHora', x)} readOnly={readOnly} />
        <Field label="Médico que atenderá la consulta" value={values.medicoAtiende || ''} onChange={(x) => onChange('medicoAtiende', x)} readOnly={readOnly} />
        <Field label="Programó" value={values.personaProgramo || ''} onChange={(x) => onChange('personaProgramo', x)} readOnly={readOnly} />
      </div>
      <Footer />
    </div>
  );
}

function pamAndShock(patient: Patient): { pam: string; shock: string } {
  const sv = patient.signosVitales || {};
  if (sv.ta && sv.ta.includes('/')) {
    const [pas, pad] = sv.ta.split('/').map(Number);
    if (!Number.isNaN(pas) && !Number.isNaN(pad) && pas > 0 && pad > 0) {
      const pam = `${Math.round((2 * pad + pas) / 3)} mmHg`;
      const shock =
        sv.fc && !Number.isNaN(Number(sv.fc)) ? (Number(sv.fc) / pas).toFixed(2) : '—';
      return { pam, shock };
    }
  }
  return { pam: '—', shock: '—' };
}

export function AcheSwiftDocumentSheet({
  template,
  values,
  patient,
  profile,
  onChange,
  readOnly = false,
}: Props) {
  const id = template.id;
  const title = (values.titulo || template.headerTitle || template.title)
    .replace(/\s*\(derechohabiencia\)/i, '')
    .replace(/\s*\(SOAP\)/i, '');
  const v = (k: string) => values[k] || '';
  const { pam, shock } = pamAndShock(patient);

  if (id === 'sol_lab' || id === 'sol_imagen') {
    return (
      <LabImagenSheet
        id={id}
        values={values}
        patient={patient}
        profile={profile}
        onChange={onChange}
        readOnly={readOnly}
      />
    );
  }
  if (id === 'nota_receta') {
    return (
      <RecetaSheet
        values={values}
        patient={patient}
        profile={profile}
        onChange={onChange}
        readOnly={readOnly}
      />
    );
  }
  if (id === 'nota_resumen') {
    return (
      <ResumenSheet
        values={values}
        patient={patient}
        profile={profile}
        onChange={onChange}
        readOnly={readOnly}
      />
    );
  }
  if (id === 'sol_interconsulta') {
    return (
      <InterconsultaSheet
        values={values}
        patient={patient}
        profile={profile}
        onChange={onChange}
        readOnly={readOnly}
      />
    );
  }

  return (
    <div className="as-doc hc-sheet w-full max-w-[1020px] mx-auto p-4 sm:p-6">
      <Letterhead title={title} />

      {id === 'nota_evolucion' && (
        <>
          <PatientId patient={patient} />
          <Vitals patient={patient} />
          <Block
            label="Evolución y actualización del cuadro clínico"
            field="subjetivo"
            values={values}
            onChange={onChange}
            readOnly={readOnly}
            rows={3}
          />
          <Block
            label="Resultados de estudios de laboratorio y gabinete"
            field="objetivo"
            values={values}
            onChange={onChange}
            readOnly={readOnly}
            rows={3}
          />
          <Block
            label="Diagnóstico"
            field="analisis"
            values={values}
            onChange={onChange}
            readOnly={readOnly}
            rows={2}
          />
          <Block
            label="Tratamiento e indicaciones médicas"
            field="plan"
            values={values}
            onChange={onChange}
            readOnly={readOnly}
            rows={3}
          />
          <Block
            label="Pronóstico"
            field="pronostico"
            values={values}
            onChange={onChange}
            readOnly={readOnly}
            rows={1}
          />
          <div className="as-sec">Médico tratante</div>
          <div className="as-grid as-g3">
            <Field label="Nombre" value={txt(profile?.nombre)} readOnly />
            <Field label="Cédula" value={txt(profile?.cedulaProfesional)} readOnly />
            <Field label="Especialidad" value={txt(profile?.especialidad)} readOnly />
          </div>
        </>
      )}

      {(id === 'nota_ingreso' || id === 'nota_hc') && (
        <>
          <div className="as-sec">1. Ficha de identificación</div>
          <div className="as-grid as-g3">
            <Field label="Apellido paterno" value={txt(patient.apellidoPaterno)} readOnly />
            <Field label="Apellido materno" value={txt(patient.apellidoMaterno)} readOnly />
            <Field label="Nombre(s)" value={txt(patient.primerNombre) || txt(patient.nombre)} readOnly />
          </div>
          <div className="as-grid as-g6">
            <Field label="Folio" value={displayFolio(patient)} readOnly />
            <Field label="Edad" value={ageLabel(patient)} readOnly />
            <Field
              label="Sexo"
              value={
                patient.sexo === 'M' ? 'Masculino' : patient.sexo === 'F' ? 'Femenino' : patient.sexo || '—'
              }
              readOnly
            />
            <Field label="Aseguradora" value={txt(patient.aseguradora) || 'Particular'} readOnly />
            <Field label="Póliza" value={txt(patient.poliza)} readOnly />
            <Field label="Cama / cuarto" value={txt(patient.camaLabel || patient.habitacion)} readOnly />
          </div>
          <Vitals patient={patient} />
          <div className="as-sec">2. Motivo de consulta</div>
          <Block
            label="Motivo principal"
            field={id === 'nota_hc' ? 'motivoConsulta' : 'motivoIngreso'}
            values={values}
            onChange={onChange}
            readOnly={readOnly}
            rows={2}
          />
          <div className="as-sec">3. Padecimiento actual</div>
          <Block
            label="Principio y evolución"
            field={id === 'nota_hc' ? 'padecimientoActual' : 'resumenPadecimiento'}
            values={values}
            onChange={onChange}
            readOnly={readOnly}
            rows={4}
          />
          {id === 'nota_hc' && (
            <>
              <div className="as-sec">4. Antecedentes heredofamiliares</div>
              <Block
                label="AHF"
                field="antecedentesHeredofamiliares"
                values={values}
                onChange={onChange}
                readOnly={readOnly}
              />
              <div className="as-sec">5. Antecedentes personales no patológicos</div>
              <Block
                label="APNP"
                field="antecedentesPersonalesNoPatologicos"
                values={values}
                onChange={onChange}
                readOnly={readOnly}
              />
              <div className="as-sec">6. Antecedentes personales patológicos</div>
              <Block
                label="APP y alergias"
                field="antecedentesPersonalesPatologicos"
                values={values}
                onChange={onChange}
                readOnly={readOnly}
              />
              <div className="as-sec">8. Interrogatorio por aparatos y sistemas</div>
              <Block
                label="Aparatos y sistemas"
                field="interrogatorioAparatosSistemas"
                values={values}
                onChange={onChange}
                readOnly={readOnly}
              />
            </>
          )}
          <div className="as-sec">{id === 'nota_hc' ? '9. Exploración física' : 'Exploración física'}</div>
          <Block
            label="Exploración física"
            field="exploracionFisica"
            values={values}
            onChange={onChange}
            readOnly={readOnly}
            rows={4}
          />
          {id === 'nota_hc' && (
            <>
              <div className="as-sec">10. Estudios de laboratorio, gabinete y otros</div>
              <Block
                label="Estudios"
                field="estudiosAuxiliares"
                values={values}
                onChange={onChange}
                readOnly={readOnly}
              />
            </>
          )}
          <div className="as-sec">{id === 'nota_hc' ? '11. Diagnósticos o problemas clínicos' : 'Diagnóstico de ingreso'}</div>
          <Block
            label="Diagnóstico"
            field={id === 'nota_hc' ? 'diagnostico' : 'diagnosticoIngreso'}
            values={values}
            onChange={onChange}
            readOnly={readOnly}
          />
          <div className="as-sec">{id === 'nota_hc' ? '13. Plan de manejo e indicación terapéutica' : 'Plan de manejo'}</div>
          <Block
            label="Plan de tratamiento"
            field={id === 'nota_hc' ? 'tratamientoPlan' : 'planManejo'}
            values={values}
            onChange={onChange}
            readOnly={readOnly}
          />
          <div className="as-sec">Médico tratante</div>
          <div className="as-grid as-g3">
            <Field label="Nombre" value={txt(profile?.nombre)} readOnly />
            <Field label="Cédula" value={txt(profile?.cedulaProfesional)} readOnly />
            <Field label="Especialidad" value={txt(profile?.especialidad)} readOnly />
          </div>
        </>
      )}

      {id === 'nota_hc_ped' && (
        <>
          <div className="as-sec">1. Ficha de identificación</div>
          <div className="as-grid as-g3">
            <Field label="Apellido paterno" value={txt(patient.apellidoPaterno)} readOnly />
            <Field label="Apellido materno" value={txt(patient.apellidoMaterno)} readOnly />
            <Field label="Nombre(s)" value={txt(patient.primerNombre) || txt(patient.nombre)} readOnly />
          </div>
          <div className="as-grid as-g6">
            <Field label="Folio" value={displayFolio(patient)} readOnly />
            <Field label="Edad" value={ageLabel(patient)} readOnly />
            <Field label="Sexo" value={patient.sexo === 'M' ? 'Masculino' : patient.sexo === 'F' ? 'Femenino' : patient.sexo || '—'} readOnly />
            <Field label="Aseguradora" value={txt(patient.aseguradora) || 'Particular'} readOnly />
            <Field label="Póliza" value={txt(patient.poliza)} readOnly />
            <Field label="Cama / cuarto" value={txt(patient.camaLabel || patient.habitacion)} readOnly />
          </div>
          <div className="as-sec">1b. Madre / Padre / Tutor responsable</div>
          <div className="as-grid as-g3">
            <Field label="Nombre del tutor" value={v('tutor_nombre')} onChange={(x) => onChange('tutor_nombre', x)} readOnly={readOnly} />
            <Field label="Parentesco" value={v('tutor_parentesco')} onChange={(x) => onChange('tutor_parentesco', x)} readOnly={readOnly} />
            <Field label="Edad" value={v('tutor_edad')} onChange={(x) => onChange('tutor_edad', x)} readOnly={readOnly} />
            <Field label="Ocupación" value={v('tutor_ocupacion')} onChange={(x) => onChange('tutor_ocupacion', x)} readOnly={readOnly} />
            <Field label="Escolaridad" value={v('tutor_escolaridad')} onChange={(x) => onChange('tutor_escolaridad', x)} readOnly={readOnly} />
            <Field label="Teléfono alterno" value={v('tutor_tel')} onChange={(x) => onChange('tutor_tel', x)} readOnly={readOnly} />
          </div>
          <div className="as-sec">2. Motivo de consulta</div>
          <Block label="Motivo (referido por tutor / paciente)" field="motivoConsulta" values={values} onChange={onChange} readOnly={readOnly} rows={2} />
          <div className="as-sec">3. Padecimiento actual</div>
          <Block label="Inicio, evolución, tratamientos previos" field="padecimientoActual" values={values} onChange={onChange} readOnly={readOnly} rows={3} />
          <div className="as-sec">4. Antecedentes perinatales</div>
          <div className="as-grid as-g3">
            <Field label="G P A C" value={v('ped_gesta')} onChange={(x) => onChange('ped_gesta', x)} readOnly={readOnly} />
            <Field label="Control prenatal" value={v('ped_cpn')} onChange={(x) => onChange('ped_cpn', x)} readOnly={readOnly} />
            <Field label="Edad gestacional al nacer (sem)" value={v('ped_eg_sem')} onChange={(x) => onChange('ped_eg_sem', x)} readOnly={readOnly} />
            <Field label="Tipo de parto" value={v('ped_parto')} onChange={(x) => onChange('ped_parto', x)} readOnly={readOnly} />
            <Field label="Peso al nacer (g)" value={v('ped_peso_nacer')} onChange={(x) => onChange('ped_peso_nacer', x)} readOnly={readOnly} />
            <Field label="APGAR (1/5 min)" value={v('ped_apgar')} onChange={(x) => onChange('ped_apgar', x)} readOnly={readOnly} />
          </div>
          <Block label="Complicaciones perinatales / UCIN" field="ped_perinatal_comp" values={values} onChange={onChange} readOnly={readOnly} />
          <div className="as-sec">5. Alimentación y desarrollo</div>
          <div className="as-grid as-g2">
            <Field label="Alimentación actual" value={v('ped_alimentacion')} onChange={(x) => onChange('ped_alimentacion', x)} readOnly={readOnly} />
            <Field label="Destete / ablactación" value={v('ped_ablactacion')} onChange={(x) => onChange('ped_ablactacion', x)} readOnly={readOnly} />
          </div>
          <Block label="Desarrollo psicomotor (hitos)" field="ped_desarrollo" values={values} onChange={onChange} readOnly={readOnly} rows={2} />
          <div className="as-sec">6. Esquema de vacunación</div>
          <Block label="Vacunas" field="ped_vacunas" values={values} onChange={onChange} readOnly={readOnly} rows={2} />
          <div className="as-sec">7. Antecedentes heredofamiliares</div>
          <Block label="AHF" field="antecedentesHeredofamiliares" values={values} onChange={onChange} readOnly={readOnly} />
          <div className="as-sec">8. Antecedentes personales patológicos</div>
          <Block label="APP" field="antecedentesPersonalesPatologicos" values={values} onChange={onChange} readOnly={readOnly} />
          <Vitals patient={patient} />
          <div className="as-sec">9. Exploración física pediátrica</div>
          <Block label="Exploración física por regiones" field="exploracionFisica" values={values} onChange={onChange} readOnly={readOnly} rows={4} />
          <div className="as-sec">10. Estudios de laboratorio y gabinete</div>
          <Block label="Estudios auxiliares" field="estudiosAuxiliares" values={values} onChange={onChange} readOnly={readOnly} />
          <div className="as-sec">11. Diagnósticos o problemas clínicos</div>
          <Block label="Diagnóstico(s)" field="diagnostico" values={values} onChange={onChange} readOnly={readOnly} />
          <div className="as-sec">13. Plan de manejo e indicación terapéutica</div>
          <Block label="Plan" field="tratamientoPlan" values={values} onChange={onChange} readOnly={readOnly} />
          <div className="as-sec">Médico tratante</div>
          <div className="as-grid as-g3">
            <Field label="Nombre" value={txt(profile?.nombre)} readOnly />
            <Field label="Cédula" value={txt(profile?.cedulaProfesional)} readOnly />
            <Field label="Carácter" value="Médico Pediatra" readOnly />
          </div>
        </>
      )}

      {id === 'nota_hc_rn' && (
        <>
          <div className="as-sec">1. Ficha de identificación</div>
          <div className="as-grid as-g3">
            <Field label="Apellido paterno" value={txt(patient.apellidoPaterno)} readOnly />
            <Field label="Apellido materno" value={txt(patient.apellidoMaterno)} readOnly />
            <Field label="Nombre(s)" value={txt(patient.primerNombre) || txt(patient.nombre)} readOnly />
          </div>
          <div className="as-grid as-g6">
            <Field label="Folio" value={displayFolio(patient)} readOnly />
            <Field label="Edad" value={ageLabel(patient)} readOnly />
            <Field label="Sexo" value={patient.sexo === 'M' ? 'Masculino' : patient.sexo === 'F' ? 'Femenino' : patient.sexo || '—'} readOnly />
            <Field label="Aseguradora" value={txt(patient.aseguradora) || 'Particular'} readOnly />
            <Field label="Póliza" value={txt(patient.poliza)} readOnly />
            <Field label="Cama / cuarto" value={txt(patient.camaLabel || patient.habitacion)} readOnly />
          </div>
          <div className="as-sec">1b. Datos de la madre</div>
          <div className="as-grid as-g3">
            <Field label="Nombre de la madre" value={v('rn_madre_nombre')} onChange={(x) => onChange('rn_madre_nombre', x)} readOnly={readOnly} />
            <Field label="Edad materna" value={v('rn_madre_edad')} onChange={(x) => onChange('rn_madre_edad', x)} readOnly={readOnly} />
            <Field label="Gesta / Para / Abortos / Cesáreas" value={v('rn_gesta')} onChange={(x) => onChange('rn_gesta', x)} readOnly={readOnly} />
            <Field label="Grupo y Rh materno" value={v('rn_madre_grupo')} onChange={(x) => onChange('rn_madre_grupo', x)} readOnly={readOnly} />
            <Field label="Control prenatal" value={v('rn_cpn')} onChange={(x) => onChange('rn_cpn', x)} readOnly={readOnly} />
            <Field label="Patologías maternas" value={v('rn_madre_pat')} onChange={(x) => onChange('rn_madre_pat', x)} readOnly={readOnly} />
          </div>
          <div className="as-sec">2. Datos del parto y nacimiento</div>
          <div className="as-grid as-g3">
            <Field label="Fecha y hora de nacimiento" value={v('rn_fecha_nac')} onChange={(x) => onChange('rn_fecha_nac', x)} readOnly={readOnly} />
            <Field label="Lugar de nacimiento" value={v('rn_lugar')} onChange={(x) => onChange('rn_lugar', x)} readOnly={readOnly} />
            <Field label="Tipo de parto" value={v('rn_parto')} onChange={(x) => onChange('rn_parto', x)} readOnly={readOnly} />
            <Field label="Presentación" value={v('rn_presentacion')} onChange={(x) => onChange('rn_presentacion', x)} readOnly={readOnly} />
            <Field label="Líquido amniótico" value={v('rn_la')} onChange={(x) => onChange('rn_la', x)} readOnly={readOnly} />
            <Field label="Edad gestacional" value={v('rn_eg')} onChange={(x) => onChange('rn_eg', x)} readOnly={readOnly} />
            <Field label="Peso al nacer (g)" value={v('rn_peso')} onChange={(x) => onChange('rn_peso', x)} readOnly={readOnly} />
            <Field label="Longitud (cm)" value={v('rn_talla')} onChange={(x) => onChange('rn_talla', x)} readOnly={readOnly} />
            <Field label="Perímetro cefálico (cm)" value={v('rn_pc')} onChange={(x) => onChange('rn_pc', x)} readOnly={readOnly} />
          </div>
          <div className="as-sec">3. Valoración inmediata del RN</div>
          <div className="as-grid as-g3">
            <Field label="APGAR 1 min" value={v('rn_apgar1')} onChange={(x) => onChange('rn_apgar1', x)} readOnly={readOnly} />
            <Field label="APGAR 5 min" value={v('rn_apgar5')} onChange={(x) => onChange('rn_apgar5', x)} readOnly={readOnly} />
            <Field label="APGAR 10 min" value={v('rn_apgar10')} onChange={(x) => onChange('rn_apgar10', x)} readOnly={readOnly} />
            <Field label="Silverman-Andersen" value={v('rn_silverman')} onChange={(x) => onChange('rn_silverman', x)} readOnly={readOnly} />
            <Field label="Reanimación" value={v('rn_reanim')} onChange={(x) => onChange('rn_reanim', x)} readOnly={readOnly} />
            <Field label="Método EG clínica" value={v('rn_metodo_eg')} onChange={(x) => onChange('rn_metodo_eg', x)} readOnly={readOnly} />
          </div>
          <Block label="Observaciones de reanimación / transición" field="rn_reanim_obs" values={values} onChange={onChange} readOnly={readOnly} />
          <div className="as-sec">4. Tamizajes y profilaxis</div>
          <div className="as-grid as-g3">
            <Field label="Vitamina K" value={v('rn_vitk')} onChange={(x) => onChange('rn_vitk', x)} readOnly={readOnly} />
            <Field label="Profilaxis oftálmica" value={v('rn_oftal')} onChange={(x) => onChange('rn_oftal', x)} readOnly={readOnly} />
            <Field label="Vacunas RN" value={v('rn_vacunas_nac')} onChange={(x) => onChange('rn_vacunas_nac', x)} readOnly={readOnly} />
          </div>
          <div className="as-sec">5. Alimentación y cuidados</div>
          <div className="as-grid as-g2">
            <Field label="Lactancia / alimentación" value={v('rn_lactancia')} onChange={(x) => onChange('rn_lactancia', x)} readOnly={readOnly} />
            <Field label="Primera orina / meconio" value={v('rn_orina_mec')} onChange={(x) => onChange('rn_orina_mec', x)} readOnly={readOnly} />
          </div>
          <Block label="Cuidados / alojamiento conjunto" field="rn_cuidados" values={values} onChange={onChange} readOnly={readOnly} />
          <Vitals patient={patient} />
          <div className="as-sec">7. Exploración física del recién nacido</div>
          <Block label="Exploración física detallada" field="exploracionFisica" values={values} onChange={onChange} readOnly={readOnly} rows={4} />
          <div className="as-sec">8. Diagnósticos</div>
          <Block label="Diagnósticos" field="diagnostico" values={values} onChange={onChange} readOnly={readOnly} />
          <div className="as-sec">9. Plan de manejo</div>
          <Block label="Plan" field="tratamientoPlan" values={values} onChange={onChange} readOnly={readOnly} />
          <div className="as-sec">Médico tratante</div>
          <div className="as-grid as-g3">
            <Field label="Nombre" value={txt(profile?.nombre)} readOnly />
            <Field label="Cédula" value={txt(profile?.cedulaProfesional)} readOnly />
            <Field label="Carácter" value="Médico Neonatólogo / Pediatra" readOnly />
          </div>
        </>
      )}

      {id === 'nota_egreso' && (
        <>
          <PatientId patient={patient} />
          <div className="as-sec">Datos del egreso</div>
          <div className="as-grid as-g2">
            <Field
              label="Motivo / condición al alta"
              value={v('motivoEgreso')}
              onChange={(x) => onChange('motivoEgreso', x)}
              rows={2}
              readOnly={readOnly}
            />
            <Field
              label="Días de estancia"
              value={v('diasEstancia')}
              onChange={(x) => onChange('diasEstancia', x)}
              readOnly={readOnly}
            />
          </div>
          <Block
            label="Diagnóstico(s) de egreso"
            field="diagnosticoFinal"
            values={values}
            onChange={onChange}
            readOnly={readOnly}
          />
          <Block
            label="Resumen de estancia"
            field="resumenEstancia"
            values={values}
            onChange={onChange}
            readOnly={readOnly}
            rows={4}
          />
          <Block
            label="Medicamentos al alta"
            field="medicamentosAlta"
            values={values}
            onChange={onChange}
            readOnly={readOnly}
          />
          <Block
            label="Recomendaciones"
            field="recomendacionesGenerales"
            values={values}
            onChange={onChange}
            readOnly={readOnly}
          />
          <Block
            label="Datos de alarma y cita"
            field="datosAlarma"
            values={values}
            onChange={onChange}
            readOnly={readOnly}
          />
          <Signs patient={patient} values={values} profile={profile} left="Médico tratante" right="Firma de conformidad del paciente" />
        </>
      )}

      {id === 'nota_triage' && (
        <>
          <PatientId patient={patient} />
          <Vitals patient={patient} />
          <div className="as-sec">Clasificación de triage</div>
          <div className="as-grid as-g2">
            <Field
              label="Nivel de gravedad"
              value={v('nivelUrgencia')}
              onChange={(x) => onChange('nivelUrgencia', x)}
              readOnly={readOnly}
            />
            <Field label="Prioridad HIS" value={patient.prioridad || 'Verde'} readOnly />
            <Field label="PAM calculada" value={pam} readOnly />
            <Field label="Índice de choque" value={shock} readOnly />
          </div>
          <Block
            label="Motivo de consulta"
            field="motivoConsultaTriage"
            values={values}
            onChange={onChange}
            readOnly={readOnly}
          />
          <Block
            label="Constantes vitales en recepción"
            field="signosVitales"
            values={values}
            onChange={onChange}
            readOnly={readOnly}
            rows={2}
          />
          <Block
            label="Evaluación primaria (ABCDE)"
            field="evaluacionPrimaria"
            values={values}
            onChange={onChange}
            readOnly={readOnly}
          />
          <Block
            label="Área asignada"
            field="destinoAsignado"
            values={values}
            onChange={onChange}
            readOnly={readOnly}
            rows={1}
          />
          <Signs patient={patient} values={values} profile={profile} left="Triage / médico" right="Sello" />
        </>
      )}

      {!['sol_lab', 'sol_imagen', 'sol_interconsulta', 'nota_evolucion', 'nota_ingreso', 'nota_hc', 'nota_hc_ped', 'nota_hc_rn', 'nota_egreso', 'nota_triage', 'nota_receta', 'nota_resumen'].includes(
        id,
      ) && (
        <>
          <PatientId patient={patient} />
          {template.fields
            .filter((f) => f.id !== 'titulo')
            .map((f) => (
              <Block
                key={f.id}
                label={f.label}
                field={f.id}
                values={values}
                onChange={onChange}
                readOnly={readOnly}
                rows={f.isMultiline ? 4 : 2}
              />
            ))}
          <Signs patient={patient} values={values} profile={profile} left="Médico tratante" right="Sello" />
        </>
      )}

      {id !== 'sol_lab' && id !== 'sol_imagen' && id !== 'nota_receta' && id !== 'nota_resumen' && id !== 'sol_interconsulta' ? (
        <Footer />
      ) : null}
    </div>
  );
}
