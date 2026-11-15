import type { Patient } from '../types.ts';
import type { NotaMedicaNom004 } from '../types/nom004.ts';
import type { UserProfile } from '../types/auth.ts';
import type { AcheSwiftFormData } from './acheSwiftAdapter.ts';
import { calendarDateParts, localDateISO } from './datetime.ts';
import {
  buildResumenMedico,
  buildTratamientoCompleto,
  formatPatientFullName,
  formatSignosVitales,
  patientSexo,
  physicianFields,
} from './pdfFormHelpers.ts';
import { BRAND_LOCATION, BRAND_NAME } from '../constants/brandMeta.ts';

/** Origen clínico o de ficha que se puede volcar a un campo del PDF. */
export type HcSourceKey =
  | ''
  | 'nombre'
  | 'edad'
  | 'sexo'
  | 'sexoM'
  | 'sexoF'
  | 'siniestro'
  | 'poliza'
  | 'folio'
  | 'fechaHoyDd'
  | 'fechaHoyMm'
  | 'fechaHoyYyyy'
  | 'fechaIngresoDd'
  | 'fechaIngresoMm'
  | 'fechaIngresoYyyy'
  | 'fechaNacimientoDd'
  | 'fechaNacimientoMm'
  | 'fechaNacimientoYyyy'
  | 'motivoConsulta'
  | 'padecimientoActual'
  | 'tratamientoPlan'
  | 'diagnostico'
  | 'codigoCie10'
  | 'diagnosticoCie'
  | 'pronostico'
  | 'estudiosAuxiliares'
  | 'exploracionFisica'
  | 'antecedentesPersonalesPatologicos'
  | 'antecedentesPersonalesNoPatologicos'
  | 'antecedentesHeredofamiliares'
  | 'antecedentesGinecoObstetricos'
  | 'alergias'
  | 'interrogatorioAparatosSistemas'
  | 'antecedentesResumen'
  | 'resumenMedico'
  | 'signosVitales'
  | 'medicoNombre'
  | 'medicoCedula'
  | 'medicoEspecialidad'
  | 'medicoEmail'
  | 'medicoTelefono'
  | 'hospital'
  | 'lugar'
  | 'lugarFecha'
  | 'marcaX';

export interface PdfFieldBinding {
  pdfField: string;
  hcKey: HcSourceKey;
  fontSize?: number;
  x?: number;
  y?: number;
  pageIndex?: number;
  width?: number;
}

export const HC_SOURCE_OPTIONS: Array<{ key: HcSourceKey; label: string; group: string }> = [
  { key: '', label: '(sin asignar)', group: '' },
  { key: 'nombre', label: 'Nombre del paciente', group: 'Paciente' },
  { key: 'edad', label: 'Edad', group: 'Paciente' },
  { key: 'sexo', label: 'Sexo (texto)', group: 'Paciente' },
  { key: 'sexoM', label: 'Marca sexo masculino (X)', group: 'Paciente' },
  { key: 'sexoF', label: 'Marca sexo femenino (X)', group: 'Paciente' },
  { key: 'siniestro', label: 'N° siniestro', group: 'Siniestro' },
  { key: 'poliza', label: 'N° póliza', group: 'Siniestro' },
  { key: 'folio', label: 'Folio / ID', group: 'Siniestro' },
  { key: 'fechaHoyDd', label: 'Hoy — día', group: 'Fechas' },
  { key: 'fechaHoyMm', label: 'Hoy — mes', group: 'Fechas' },
  { key: 'fechaHoyYyyy', label: 'Hoy — año', group: 'Fechas' },
  { key: 'fechaIngresoDd', label: 'Ingreso / atención — día', group: 'Fechas' },
  { key: 'fechaIngresoMm', label: 'Ingreso / atención — mes', group: 'Fechas' },
  { key: 'fechaIngresoYyyy', label: 'Ingreso / atención — año', group: 'Fechas' },
  { key: 'fechaNacimientoDd', label: 'Nacimiento — día', group: 'Fechas' },
  { key: 'fechaNacimientoMm', label: 'Nacimiento — mes', group: 'Fechas' },
  { key: 'fechaNacimientoYyyy', label: 'Nacimiento — año', group: 'Fechas' },
  { key: 'motivoConsulta', label: 'Motivo de consulta', group: 'Historia clínica' },
  { key: 'padecimientoActual', label: 'Padecimiento actual', group: 'Historia clínica' },
  { key: 'tratamientoPlan', label: 'Tratamiento e indicaciones', group: 'Historia clínica' },
  { key: 'diagnostico', label: 'Diagnóstico', group: 'Historia clínica' },
  { key: 'codigoCie10', label: 'CIE-10', group: 'Historia clínica' },
  { key: 'diagnosticoCie', label: 'Diagnóstico + CIE-10', group: 'Historia clínica' },
  { key: 'pronostico', label: 'Pronóstico / complicaciones', group: 'Historia clínica' },
  { key: 'estudiosAuxiliares', label: 'Estudios auxiliares', group: 'Historia clínica' },
  { key: 'exploracionFisica', label: 'Exploración física', group: 'Historia clínica' },
  { key: 'signosVitales', label: 'Signos vitales', group: 'Historia clínica' },
  { key: 'antecedentesPersonalesPatologicos', label: 'Antecedentes personales patológicos', group: 'Historia clínica' },
  { key: 'antecedentesPersonalesNoPatologicos', label: 'Antecedentes personales no patológicos', group: 'Historia clínica' },
  { key: 'antecedentesHeredofamiliares', label: 'Antecedentes heredo-familiares', group: 'Historia clínica' },
  { key: 'antecedentesGinecoObstetricos', label: 'Antecedentes gineco-obstétricos', group: 'Historia clínica' },
  { key: 'alergias', label: 'Alergias', group: 'Historia clínica' },
  { key: 'interrogatorioAparatosSistemas', label: 'Interrogatorio por aparatos y sistemas', group: 'Historia clínica' },
  { key: 'antecedentesResumen', label: 'Antecedentes combinados', group: 'Historia clínica' },
  { key: 'resumenMedico', label: 'Resumen médico (motivo + PA + EF + estudios)', group: 'Historia clínica' },
  { key: 'medicoNombre', label: 'Médico — nombre', group: 'Médico / hospital' },
  { key: 'medicoCedula', label: 'Médico — cédula', group: 'Médico / hospital' },
  { key: 'medicoEspecialidad', label: 'Médico — especialidad', group: 'Médico / hospital' },
  { key: 'medicoEmail', label: 'Médico — correo', group: 'Médico / hospital' },
  { key: 'medicoTelefono', label: 'Médico — teléfono', group: 'Médico / hospital' },
  { key: 'hospital', label: 'Nombre del hospital', group: 'Médico / hospital' },
  { key: 'lugar', label: 'Lugar (ciudad)', group: 'Médico / hospital' },
  { key: 'lugarFecha', label: 'Lugar y fecha', group: 'Médico / hospital' },
  { key: 'marcaX', label: 'Marca fija «X»', group: 'Otros' },
];

function firstText(...vals: unknown[]): string {
  for (const v of vals) {
    const s = String(v ?? '').trim();
    if (s) return s;
  }
  return '';
}

/** Campos clínicos del informe de aseguradora → HC NOM-004. */
export function extractInformeClinical(asData: AcheSwiftFormData): Partial<NotaMedicaNom004> {
  const out: Partial<NotaMedicaNom004> = {};
  const pad = firstText(
    asData.padecimiento,
    asData.padecimiento_actual,
    asData.padecimientoActual,
    asData.padecimiento_informe,
  );
  if (pad) out.padecimientoActual = pad;
  const motivo = firstText(asData.motivo, asData.motivo_consulta, asData.motivoConsulta);
  if (motivo) out.motivoConsulta = motivo;
  const tx = firstText(asData.plan_tratamiento, asData.plan, asData.tratamientoPlan, asData.tratamiento);
  if (tx) out.tratamientoPlan = tx;
  const dx = firstText(asData.diagnostico, asData.dx, asData.ic_diagnostico);
  if (dx) out.diagnostico = dx;
  const cie = firstText(asData.cie10, asData.codigoCie10);
  if (cie) out.codigoCie10 = cie;
  const pron = firstText(asData.pronostico);
  if (pron) out.pronostico = pron;
  const est = firstText(asData.estudios, asData.estudios_auxiliares, asData.estudiosAuxiliares);
  if (est) out.estudiosAuxiliares = est;
  const app = firstText(asData.antecedentesPersonalesPatologicos, asData.app_otros, asData.app);
  if (app && app.toLowerCase() !== 'negado') out.antecedentesPersonalesPatologicos = app;
  const apnp = firstText(asData.antecedentesPersonalesNoPatologicos, asData.apnp_otros, asData.apnp);
  if (apnp && apnp.toLowerCase() !== 'negado') out.antecedentesPersonalesNoPatologicos = apnp;
  const ahf = firstText(asData.antecedentesHeredofamiliares, asData.ahf_otros);
  if (ahf) out.antecedentesHeredofamiliares = ahf;
  const ago = firstText(asData.antecedentesGinecoObstetricos, asData.ago);
  if (ago) out.antecedentesGinecoObstetricos = ago;
  const alerg = firstText(asData.alergias, asData.alergias_lista);
  if (alerg) out.alergias = alerg;
  const ef = firstText(asData.exploracionFisica, asData.exploracion_fisica);
  if (ef) out.exploracionFisica = ef;
  return out;
}

export function applyInformeToHc(
  existing: NotaMedicaNom004 | undefined,
  patch: Partial<NotaMedicaNom004>,
): NotaMedicaNom004 {
  const base = { ...(existing || ({} as NotaMedicaNom004)) };
  (Object.keys(patch) as (keyof NotaMedicaNom004)[]).forEach((k) => {
    const val = patch[k];
    if (typeof val === 'string' && val.trim()) {
      (base as unknown as Record<string, unknown>)[k] = val.trim();
    }
  });
  return base;
}

export function resolveHcValue(
  key: HcSourceKey,
  patient: Patient,
  profile?: UserProfile | null,
): string {
  if (!key) return '';
  const hc = patient.historiaClinicaNom004;
  const today = calendarDateParts(new Date())!;
  const ing = calendarDateParts(patient.fechaIngreso) || today;
  const nac = calendarDateParts(patient.fechaNacimiento, false);
  const sexo = patientSexo(patient);
  const medico = physicianFields(profile);
  const fullName = formatPatientFullName(patient) || patient.nombre;

  switch (key) {
    case 'nombre':
      return fullName;
    case 'edad':
      return String(patient.edad ?? '');
    case 'sexo':
      return sexo;
    case 'sexoM':
      return sexo === 'M' ? 'X' : '';
    case 'sexoF':
      return sexo === 'F' ? 'X' : '';
    case 'siniestro':
      return patient.siniestro || '';
    case 'poliza':
      return patient.poliza || '';
    case 'folio':
      return patient.id ? patient.id.slice(-10) : '';
    case 'fechaHoyDd':
      return today.dd;
    case 'fechaHoyMm':
      return today.mm;
    case 'fechaHoyYyyy':
      return today.yyyy;
    case 'fechaIngresoDd':
      return ing.dd;
    case 'fechaIngresoMm':
      return ing.mm;
    case 'fechaIngresoYyyy':
      return ing.yyyy;
    case 'fechaNacimientoDd':
      return nac?.dd || '';
    case 'fechaNacimientoMm':
      return nac?.mm || '';
    case 'fechaNacimientoYyyy':
      return nac?.yyyy || '';
    case 'motivoConsulta':
      return hc?.motivoConsulta || patient.mecanismo || '';
    case 'padecimientoActual':
      return hc?.padecimientoActual || '';
    case 'tratamientoPlan':
      return buildTratamientoCompleto(patient, hc);
    case 'diagnostico':
      return hc?.diagnostico || (typeof patient.diagnostico === 'string' ? patient.diagnostico : '') || '';
    case 'codigoCie10':
      return hc?.codigoCie10 || '';
    case 'diagnosticoCie': {
      const d = hc?.diagnostico?.trim() || '';
      const c = hc?.codigoCie10?.trim() || '';
      if (d && c) return `${d}\nCIE-10: ${c}`;
      return d || (c ? `CIE-10: ${c}` : '');
    }
    case 'pronostico':
      return hc?.pronostico || '';
    case 'estudiosAuxiliares':
      return hc?.estudiosAuxiliares || '';
    case 'exploracionFisica':
      return hc?.exploracionFisica || '';
    case 'antecedentesPersonalesPatologicos':
      return hc?.antecedentesPersonalesPatologicos || '';
    case 'antecedentesPersonalesNoPatologicos':
      return hc?.antecedentesPersonalesNoPatologicos || '';
    case 'antecedentesHeredofamiliares':
      return hc?.antecedentesHeredofamiliares || '';
    case 'antecedentesGinecoObstetricos':
      return hc?.antecedentesGinecoObstetricos || '';
    case 'alergias':
      return hc?.alergias || '';
    case 'interrogatorioAparatosSistemas':
      return hc?.interrogatorioAparatosSistemas || '';
    case 'antecedentesResumen':
      return [
        hc?.antecedentesPersonalesPatologicos,
        hc?.antecedentesPersonalesNoPatologicos,
        hc?.antecedentesHeredofamiliares,
      ]
        .filter((s) => s?.trim())
        .join(' | ');
    case 'resumenMedico':
      return [
        formatSignosVitales(patient) ? `Signos vitales: ${formatSignosVitales(patient)}` : '',
        buildResumenMedico(patient, hc),
      ]
        .filter(Boolean)
        .join('\n\n');
    case 'signosVitales':
      return formatSignosVitales(patient);
    case 'medicoNombre':
      return medico.nombre;
    case 'medicoCedula':
      return medico.cedula;
    case 'medicoEspecialidad':
      return medico.especialidad || 'Médico General';
    case 'medicoEmail':
      return profile?.email || '';
    case 'medicoTelefono':
      return profile?.telefono || '';
    case 'hospital':
      return BRAND_NAME;
    case 'lugar':
      return BRAND_LOCATION;
    case 'lugarFecha':
      return [BRAND_LOCATION, new Date().toLocaleDateString('es-MX')].filter(Boolean).join(', ');
    case 'marcaX':
      return 'X';
    default:
      return '';
  }
}

function norm(s: string): string {
  return s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[_-]+/g, ' ')
    .trim();
}

/** Sugiere el campo de HC a partir del nombre del campo PDF. */
export function suggestHcKey(pdfField: string): HcSourceKey {
  const n = norm(pdfField);
  const table: Array<[RegExp, HcSourceKey]> = [
    [/^text113$|siniestro|reporte/, 'siniestro'],
    [/^text114$|poliza/, 'poliza'],
    [/^text116$|folio|expediente/, 'folio'],
    [/^text117$|nombre (del )?paciente|nombre completo|^nombres paciente$|^apellidos paciente$/, 'nombre'],
    [/^apellidos del paciente/, 'nombre'],
    [/^text118$|^edad$/, 'edad'],
    [/^text119$|sexo m|masculino/, 'sexoM'],
    [/^text120$|sexo f|femenino/, 'sexoF'],
    [/^sexo$/, 'sexo'],
    [/^text121$|fecha.*emision.*d[ií]a|^d[ií]a$/, 'fechaHoyDd'],
    [/^text122$|^mes$/, 'fechaHoyMm'],
    [/^text123$|^a[nñ]o$/, 'fechaHoyYyyy'],
    [/^text124$|inicio sintomas dia|dx dia|tx inicio dia/, 'fechaIngresoDd'],
    [/^text125$|inicio sintomas mes|dx mes|tx inicio mes/, 'fechaIngresoMm'],
    [/^text126$|inicio sintomas an(?:io|[ñn]o)|dx an(?:io|[ñn]o)|tx inicio an(?:io|[ñn]o)/, 'fechaIngresoYyyy'],
    [/^text127$/, 'fechaNacimientoDd'],
    [/^text128$/, 'fechaNacimientoMm'],
    [/^text129$/, 'fechaNacimientoYyyy'],
    [/^text130$|nombre (del )?hospital/, 'hospital'],
    [/^text131$|direccion/, 'lugar'],
    [/^text138$|antecedentes (personales )?patologicos/, 'antecedentesPersonalesPatologicos'],
    [/no patologicos/, 'antecedentesPersonalesNoPatologicos'],
    [/gineco|gineco-obst/, 'antecedentesGinecoObstetricos'],
    [/perinatales|heredo/, 'antecedentesHeredofamiliares'],
    [/^text139$|signos y sintomas|padecimiento|resumen medico/, 'resumenMedico'],
    [/^text140$|^diagnostico$/, 'diagnosticoCie'],
    [/cie ?10/, 'codigoCie10'],
    [/^text145$|^tratamiento$|plan de (manejo|tratamiento)/, 'tratamientoPlan'],
    [/^text141$|^text132$/, 'marcaX'],
    [/^text146$|^medico nombre$|apellido paterno, materno y nombre|firma (del )?medico/, 'medicoNombre'],
    [/^text147$|especialidad$/, 'medicoEspecialidad'],
    [/^text148$|email$/, 'medicoEmail'],
    [/^text149$|telefono/, 'medicoTelefono'],
    [/^text151$|codigo profesional|cedula/, 'medicoCedula'],
    [/^text152$|lugar y fecha/, 'lugarFecha'],
    [/^text153$/, 'medicoNombre'],
    [/^text154$/, 'nombre'],
    [/^text1$|estudios/, 'estudiosAuxiliares'],
    [/complicaciones|pronostico/, 'pronostico'],
    [/causas de atencion|motivo/, 'motivoConsulta'],
    [/alergias/, 'alergias'],
  ];
  for (const [re, key] of table) {
    if (re.test(n)) return key;
  }
  return '';
}

export function suggestFieldMap(pdfFieldNames: string[]): PdfFieldBinding[] {
  return pdfFieldNames.map((pdfField) => ({
    pdfField,
    hcKey: suggestHcKey(pdfField),
  }));
}

export const QUALITAS_FIELD_MAP: PdfFieldBinding[] = [
  { pdfField: 'Text113', hcKey: 'siniestro' },
  { pdfField: 'Text114', hcKey: 'poliza' },
  { pdfField: 'Text116', hcKey: 'folio' },
  { pdfField: 'Text117', hcKey: 'nombre' },
  { pdfField: 'Text118', hcKey: 'edad' },
  { pdfField: 'Text119', hcKey: 'sexoM' },
  { pdfField: 'Text120', hcKey: 'sexoF' },
  { pdfField: 'Text121', hcKey: 'fechaHoyDd' },
  { pdfField: 'Text122', hcKey: 'fechaHoyMm' },
  { pdfField: 'Text123', hcKey: 'fechaHoyYyyy' },
  { pdfField: 'Text124', hcKey: 'fechaIngresoDd' },
  { pdfField: 'Text125', hcKey: 'fechaIngresoMm' },
  { pdfField: 'Text126', hcKey: 'fechaIngresoYyyy' },
  { pdfField: 'Text127', hcKey: 'fechaNacimientoDd' },
  { pdfField: 'Text128', hcKey: 'fechaNacimientoMm' },
  { pdfField: 'Text129', hcKey: 'fechaNacimientoYyyy' },
  { pdfField: 'Text130', hcKey: 'hospital' },
  { pdfField: 'Text131', hcKey: 'lugar' },
  { pdfField: 'Text132', hcKey: 'marcaX' },
  { pdfField: 'Text138', hcKey: 'antecedentesResumen' },
  { pdfField: 'Text139', hcKey: 'resumenMedico' },
  { pdfField: 'Text140', hcKey: 'diagnosticoCie' },
  { pdfField: 'Text141', hcKey: 'marcaX' },
  { pdfField: 'Text145', hcKey: 'tratamientoPlan' },
  { pdfField: 'Text146', hcKey: 'medicoNombre' },
  { pdfField: 'Text147', hcKey: 'medicoEspecialidad' },
  { pdfField: 'Text148', hcKey: 'medicoEmail' },
  { pdfField: 'Text149', hcKey: 'medicoTelefono' },
  { pdfField: 'Text151', hcKey: 'medicoCedula' },
  { pdfField: 'Text152', hcKey: 'lugarFecha' },
  { pdfField: 'Text153', hcKey: 'medicoNombre' },
  { pdfField: 'Text154', hcKey: 'nombre' },
];

export const CHUBB_FIELD_MAP: PdfFieldBinding[] = [
  { pdfField: 'Apellidos_Paciente', hcKey: 'nombre' },
  { pdfField: 'Nombres_Paciente', hcKey: 'nombre' },
  { pdfField: 'Edad', hcKey: 'edad' },
  { pdfField: 'Sexo_M', hcKey: 'sexoM' },
  { pdfField: 'Sexo_F', hcKey: 'sexoF' },
  { pdfField: 'Antecedentes_Patologicos', hcKey: 'antecedentesPersonalesPatologicos' },
  { pdfField: 'Antecedentes_No_Patologicos', hcKey: 'antecedentesPersonalesNoPatologicos' },
  { pdfField: 'Antecedentes_Gineco_Obstetricos', hcKey: 'antecedentesGinecoObstetricos' },
  { pdfField: 'Antecedentes_Perinatales', hcKey: 'antecedentesHeredofamiliares' },
  { pdfField: 'Signos_y_Sintomas', hcKey: 'padecimientoActual' },
  { pdfField: 'Inicio_Sintomas_Dia', hcKey: 'fechaIngresoDd' },
  { pdfField: 'Inicio_Sintomas_Mes', hcKey: 'fechaIngresoMm' },
  { pdfField: 'Inicio_Sintomas_Anio', hcKey: 'fechaIngresoYyyy' },
  { pdfField: 'Codigo_CIE10', hcKey: 'codigoCie10' },
  { pdfField: 'Diagnostico', hcKey: 'diagnostico' },
  { pdfField: 'Dx_Dia', hcKey: 'fechaIngresoDd' },
  { pdfField: 'Dx_Mes', hcKey: 'fechaIngresoMm' },
  { pdfField: 'Dx_Anio', hcKey: 'fechaIngresoYyyy' },
  { pdfField: 'Estudios_Laboratorio_Gabinete', hcKey: 'estudiosAuxiliares' },
  { pdfField: 'Tratamiento', hcKey: 'tratamientoPlan' },
  { pdfField: 'Tx_Inicio_Dia', hcKey: 'fechaIngresoDd' },
  { pdfField: 'Tx_Inicio_Mes', hcKey: 'fechaIngresoMm' },
  { pdfField: 'Tx_Inicio_Anio', hcKey: 'fechaIngresoYyyy' },
  { pdfField: 'Complicaciones', hcKey: 'pronostico' },
  { pdfField: 'Nombre_Hospital', hcKey: 'hospital' },
  { pdfField: 'Medico_Nombre', hcKey: 'medicoNombre' },
  { pdfField: 'Medico_Especialidad', hcKey: 'medicoEspecialidad' },
  { pdfField: 'Medico_Codigo_Profesional', hcKey: 'medicoCedula' },
  { pdfField: 'Medico_Telefono', hcKey: 'medicoTelefono' },
  { pdfField: 'Medico_Email', hcKey: 'medicoEmail' },
  { pdfField: 'Firma_Medico', hcKey: 'medicoNombre' },
  { pdfField: 'Lugar_y_Fecha', hcKey: 'lugarFecha' },
];

export const PEMEX_FIELD_MAP: PdfFieldBinding[] = [
  { pdfField: 'clave_afiliacion', hcKey: 'poliza' },
  { pdfField: 'derechohabiente_titular', hcKey: 'marcaX' },
  { pdfField: 'domicilio_telefono', hcKey: 'lugar' },
  { pdfField: 'fecha_dia', hcKey: 'fechaHoyDd' },
  { pdfField: 'fecha_mes', hcKey: 'fechaHoyMm' },
  { pdfField: 'fecha_anio', hcKey: 'fechaHoyYyyy' },
  { pdfField: 'nombre_paciente', hcKey: 'nombre' },
  { pdfField: 'edad', hcKey: 'edad' },
  { pdfField: 'sexo_masculino', hcKey: 'sexoM' },
  { pdfField: 'sexo_femenino', hcKey: 'sexoF' },
  { pdfField: 'causa_tx_medico', hcKey: 'marcaX' },
  { pdfField: 'antecedentes_patologicos', hcKey: 'antecedentesPersonalesPatologicos' },
  { pdfField: 'antecedentes_no_patologicos', hcKey: 'antecedentesPersonalesNoPatologicos' },
  { pdfField: 'antecedentes_gineco_obstetricos', hcKey: 'antecedentesGinecoObstetricos' },
  { pdfField: 'antecedentes_perinatales', hcKey: 'antecedentesHeredofamiliares' },
  { pdfField: 'signos_sintomas', hcKey: 'padecimientoActual' },
  { pdfField: 'inicio_sintomas_dia', hcKey: 'fechaIngresoDd' },
  { pdfField: 'inicio_sintomas_mes', hcKey: 'fechaIngresoMm' },
  { pdfField: 'inicio_sintomas_anio', hcKey: 'fechaIngresoYyyy' },
  { pdfField: 'codigo_cie10', hcKey: 'codigoCie10' },
  { pdfField: 'diagnostico', hcKey: 'diagnostico' },
  { pdfField: 'inicio_dx_dia', hcKey: 'fechaIngresoDd' },
  { pdfField: 'inicio_dx_mes', hcKey: 'fechaIngresoMm' },
  { pdfField: 'inicio_dx_anio', hcKey: 'fechaIngresoYyyy' },
  { pdfField: 'tipo_agudo', hcKey: 'marcaX' },
  { pdfField: 'exploracion_estudios', hcKey: 'exploracionFisica' },
  { pdfField: 'descripcion_procedimiento', hcKey: 'tratamientoPlan' },
  { pdfField: 'nombre_hospital', hcKey: 'hospital' },
  { pdfField: 'ciudad_hospital', hcKey: 'lugar' },
  { pdfField: 'estancia_ambulatoria', hcKey: 'marcaX' },
  { pdfField: 'ingreso_dia', hcKey: 'fechaIngresoDd' },
  { pdfField: 'ingreso_mes', hcKey: 'fechaIngresoMm' },
  { pdfField: 'ingreso_anio', hcKey: 'fechaIngresoYyyy' },
  { pdfField: 'medico_nombre', hcKey: 'medicoNombre' },
  { pdfField: 'medico_telefono', hcKey: 'medicoTelefono' },
  { pdfField: 'medico_especialidad', hcKey: 'medicoEspecialidad' },
  { pdfField: 'medico_cedula', hcKey: 'medicoCedula' },
  { pdfField: 'medico_email', hcKey: 'medicoEmail' },
  { pdfField: 'nombre_paciente_firma', hcKey: 'nombre' },
  { pdfField: 'nombre_medico_firma', hcKey: 'medicoNombre' },
  { pdfField: 'lugar_fecha', hcKey: 'lugarFecha' },
];

export function defaultMapForFileName(name: string): PdfFieldBinding[] | null {
  const n = norm(name);
  if (n.includes('qualitas')) return QUALITAS_FIELD_MAP;
  if (n.includes('chubb')) return CHUBB_FIELD_MAP;
  if (n.includes('pemex') || n.includes('amhi')) return PEMEX_FIELD_MAP;
  return null;
}

export function localDateStamp(): string {
  return localDateISO();
}
