import type { Patient, SignosVitales, RecetaItem } from '../types.ts';
export { patientToExpediente, expedienteToAcheSwiftData, type Expediente } from '../types/expediente.ts';
import type {
  DemograficosExtra,
  NotaMedicaNom004,
  PediatricoInfo,
  SiniestroAseguradoraInfo,
  SomatometriaInfo,
} from '../types/nom004.ts';
import { compileNotaMedicaText } from '../types/nom004.ts';
import { stripUndefined } from './firestore.ts';
import { makeClinicalEvent, appendClinicalEvent, hasHistoriaClinicaInicial } from './clinicalEvents.ts';
import { localDateISO } from './datetime.ts';
import { applyInformeToHc, extractInformeClinical } from './informeHcMap.ts';
import { parseMexicanFullName, formatPatientFullName, clinicalNameParts } from './pdfFormHelpers.ts';
import { firstClinicalText, firstNonEmpty, mergePatientSignos, acheSwiftVitalsFromSignos } from './hydrateAcheSwiftSheet.ts';
import { stayFlagsFromAcheSwift } from '../constants/clinicalWorkflow.ts';

/**
 * Interfaz de la estructura de datos nativa de Ache-Swift (form data y cloud data)
 */
export interface AcheSwiftFormData {
  // Identificación
  id?: string;
  folio?: string;
  nombres?: string;
  apellido_paterno?: string;
  apellido_materno?: string;
  nombre?: string;
  fnac?: string;
  fechaNacimiento?: string;
  edad?: string | number;
  genero?: string;
  sexo?: string;
  curp?: string;
  alergias_lista?: string;
  tel?: string;
  direccion?: string;
  correo?: string;
  etnico?: string;
  origen?: string;
  ocupacion?: string;
  ecivil?: string;
  religion?: string;
  escolaridad?: string;
  hemotipo?: string;
  fuente?: string;
  servicio?: string;

  // Aseguradora / Siniestro
  expediente?: string;
  aseguradora?: string;
  n_siniestro?: string;
  n_poliza?: string;
  n_reporte?: string;
  n_inciso?: string;
  fecha_ocurrido?: string;
  fecha_hc?: string;
  cinematica?: string;
  plan_tipo?: string;
  causa_atencion_chubb?: string;
  tipo_padecimiento?: string;
  referido?: string;
  cie10?: string;
  codigoCie10?: string;
  relacionado_otro?: string;
  relacionado_otro_cual?: string;
  cpt?: string;
  complicaciones?: string;
  incapacidad_tipo?: string;
  incapacidad_inicio?: string;
  incapacidad_termino?: string;
  terapias_inicio?: string;
  ped_gesta?: string | number;
  ped_cpn?: string;

  // Clínica NOM-004
  motivo?: string;
  motivo_consulta?: string;
  motivoConsulta?: string;
  padecimiento?: string;
  padecimiento_actual?: string;
  padecimientoActual?: string;
  padecimiento_informe?: string;
  ic_resumen_clinico?: string;
  rm_texto?: string;

  // Antecedentes Heredofamiliares
  ahf_dm?: string;
  ahf_hta?: string;
  ahf_cardio?: string;
  ahf_tiroides?: string;
  ahf_ca?: string;
  ahf_nefro?: string;
  ahf_mental?: string;
  ahf_tb?: string;
  ahf_asma?: string;
  ahf_otros?: string;
  antecedentesHeredofamiliares?: string;

  // Antecedentes Personales No Patológicos
  apnp_higiene?: string;
  apnp_alim?: string;
  apnp_bano?: string;
  apnp_dientes?: string;
  apnp_ropa?: string;
  apnp_vivienda?: string;
  apnp_hab?: string;
  apnp_zona?: string;
  apnp_tabaco?: string;
  apnp_alcohol?: string;
  apnp_drogas?: string;
  apnp_otros?: string;
  antecedentesPersonalesNoPatologicos?: string;

  // Antecedentes Personales Patológicos
  app_cirugias?: string;
  app_hosp?: string;
  app_dm?: string;
  app_hta?: string;
  app_tiroides?: string;
  app_ca?: string;
  app_alergias?: string;
  app_trauma?: string;
  app_transf?: string;
  app_infec?: string;
  app_meds?: string;
  app_otros?: string;
  antecedentesPersonalesPatologicos?: string;

  // Alergias
  alergias?: string;

  // Ginecobstétricos (AGO)
  go_menarca?: string;
  go_ciclos?: string;
  go_fum?: string;
  go_ivsa?: string;
  go_g?: string;
  go_p?: string;
  go_c?: string;
  go_a?: string;
  go_ect?: string;
  go_parejas?: string;
  go_mac?: string;
  go_meno?: string;
  go_pap?: string;
  antecedentesGinecoObstetricos?: string;
  ago?: string;

  // Pediátrico / Recién Nacido
  tutorNombre?: string;
  tutor_nombre?: string;
  tutor?: string;
  tutorParentesco?: string;
  tutor_parentesco?: string;
  tutor_edad?: string;
  tutor_ocupacion?: string;
  tutor_escolaridad?: string;
  tutorTel?: string;
  tutor_tel?: string;
  ped_eg_sem?: string;
  ped_parto?: string;
  ped_peso_nacer?: string | number;
  ped_apgar?: string;
  ped_perinatal_comp?: string;
  ped_ablactacion?: string;
  ped_desarrollo?: string;
  ped_escuela?: string;
  ped_sueno?: string;
  ped_vacunas?: string;
  ped_pc?: string;
  ped_percentiles?: string;
  pronostico_ped?: string;
  semanasGestacion?: string;
  sdg?: string;
  semanas_gestacion?: string;
  tipoParto?: string;
  tipo_parto?: string;
  apgar?: string;
  apgar_1?: number | string;
  apgar_5?: number | string;
  silverman?: number | string;
  pesoNacer?: string | number;
  peso_nacer?: string | number;
  tallaNacer?: string | number;
  talla_nacer?: string | number;
  complicacionesPerinatales?: string;
  complicaciones_perinatales?: string;
  alimentacion?: string;
  ped_alimentacion?: string;
  vacunacion?: string;
  ped_vacunacion?: string;
  desarrolloPsicomotor?: string;
  desarrollo_psicomotor?: string;
  // Recién Nacido (36 campos completos)
  rn_madre_nombre?: string;
  rn_madre_edad?: string;
  rn_gesta?: string;
  rn_madre_grupo?: string;
  rn_cpn?: string;
  rn_madre_pat?: string;
  rn_madre_meds?: string;
  rn_fecha_nac?: string;
  rn_lugar?: string;
  rn_parto?: string;
  rn_presentacion?: string;
  rn_la?: string;
  rn_eg?: string;
  rn_peso?: string;
  rn_talla?: string;
  rn_pc?: string;
  rn_clasif?: string;
  rn_apgar1?: string;
  rn_apgar5?: string;
  rn_apgar10?: string;
  rn_silverman?: string;
  rn_reanim?: string;
  rn_metodo_eg?: string;
  rn_reanim_obs?: string;
  rn_vitk?: string;
  rn_oftal?: string;
  rn_vacunas_nac?: string;
  rn_tamiz_met?: string;
  rn_tamiz_aud?: string;
  rn_tamiz_card?: string;
  rn_tamiz_obs?: string;
  rn_lactancia?: string;
  rn_orina_mec?: string;
  rn_cuidados?: string;
  rn_pc_act?: string;
  rn_ictericia?: string;
  pronostico_rn?: string;
  pediatrico?: PediatricoInfo;
  tipoModalidad?: 'adulto' | 'pediatrico' | 'rn';

  // Signos vitales & Somatometría
  pa?: string;
  sv_ta?: string;
  fc?: string;
  sv_fc?: string;
  fr?: string;
  sv_fr?: string;
  temp?: string;
  sv_temp?: string;
  sato2?: string;
  sv_sato2?: string;
  sv_spo2?: string;
  satO2?: string;
  glucosa?: string;
  sv_glucosa?: string;
  peso?: string | number;
  sv_peso?: string | number;
  talla?: string | number;
  sv_talla?: string | number;
  imc?: string | number;
  sv_imc?: string | number;
  cintura?: string | number;
  cintura_abd?: string | number;
  perimetroCefalico?: string | number;
  perimetro_cefalico?: string | number;

  // Interrogatorio por aparatos y sistemas
  interrogatorio?: string;
  interrogatorioAparatosSistemas?: string;
  interrogatorio_sistemas?: string;

  // Exploración Física
  habitus?: string;
  ef_piel?: string;
  ef_cabeza?: string;
  ef_torax?: string;
  ef_cv?: string;
  ef_abd?: string;
  ef_gen?: string;
  ef_ext?: string;
  ef_neuro?: string;
  ef_columna?: string;
  exploracionFisica?: string;
  exploracion_fisica?: string;

  // Conclusión, Diagnóstico, Pronóstico y Plan
  estudios?: string;
  estudios_auxiliares?: string;
  estudiosAuxiliares?: string;
  estudiosParaclinicos?: string;
  diagnostico?: string;
  dx?: string;
  pronostico?: string;
  pronostico_fund?: string;
  plan_tratamiento?: string;
  plan?: string;
  tratamientoPlan?: string;

  // Firma y Médico Tratante
  med_firmante_id?: string;
  med_nombre?: string;
  med_cedula?: string;
  med_universidad?: string;
  med_caracter?: string;
  med_firma?: string;
  med_fecha?: string;
  med_estab?: string;
  med_dom?: string;
  med_clues?: string;

  // Receta Farmacológica
  receta?: Array<{ med?: string; medicamento?: string; ind?: string; indicacion?: string; cantidad?: number; medId?: string } | string> | string | RecetaItem[];
  _rx_items?: Array<Record<string, unknown>>;
  receta_medica?: string;
  papelera?: boolean;

  // Meta y Documentos Cloud Storage
  _doc_tipo?: string;
  tipo_documento?: string;
  ne_titulo?: string;
  ne_resumen?: string;
  ne_subjetivo?: string;
  ne_objetivo?: string;
  ne_dx?: string;
  ne_plan?: string;
  ne_pronostico?: string;
  ne_folio?: string;
  ne_fecha?: string;
  ne_hora?: string;
  ne_cama?: string;
  medico_nombre?: string;
  medico?: string;
  rev?: number;
  timestamp?: number;
  identificacionScan?: Patient['identificacionScan'];
  paseMedicoScan?: Patient['paseMedicoScan'];

  [key: string]: unknown;
}

export type ImportMatchReason = 'id' | 'name_dob' | 'name' | 'new';

/** Quita acentos y unifica espacios para comparar nombres de expediente. */
export function normalizePersonName(nombre?: string): string {
  return (nombre || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim()
    .toLowerCase()
    .replace(/\s+/g, ' ');
}

export function nameDobKey(nombre?: string, dob?: string | null): string {
  return `${normalizePersonName(nombre)}|${String(dob || '').slice(0, 10)}`;
}

/**
 * Empareja una historia de AcheSwift con un paciente MediSwift.
 * Prioridad: mismo id/folio → nombre + fecha de nacimiento → nombre único (sin DOB).
 */
export function resolveImportedPatientId(opts: {
  incomingId: string;
  nombre: string;
  fechaNacimiento?: string;
  existingIds: { has: (id: string) => boolean };
  nameDobIndex: Map<string, string>;
  nameIndex?: Map<string, string>;
}): { targetId: string; reason: ImportMatchReason } {
  const incomingId = String(opts.incomingId || '').trim();
  if (incomingId && opts.existingIds.has(incomingId)) {
    return { targetId: incomingId, reason: 'id' };
  }
  const dob = String(opts.fechaNacimiento || '').slice(0, 10);
  if ((opts.nombre || '').trim() && dob) {
    const existing = opts.nameDobIndex.get(nameDobKey(opts.nombre, dob));
    if (existing) return { targetId: existing, reason: 'name_dob' };
  }
  const nameKey = normalizePersonName(opts.nombre);
  if (nameKey && opts.nameIndex) {
    const existing = opts.nameIndex.get(nameKey);
    if (existing) return { targetId: existing, reason: 'name' };
  }
  return { targetId: incomingId, reason: 'new' };
}

const PROTECTED_IDENTITY_KEYS = new Set(['id', 'folio', 'nombre', 'fecha_hc', 'rev']);
const SKIP_NESTED_META_KEYS = new Set([
  'data',
  'actualizado_server',
  'updatedAt',
  'identificacionScan',
  'paseMedicoScan',
  'cargos_servicios',
]);

function isSparseAuxPayload(asData: AcheSwiftFormData): boolean {
  const docTipo = String(asData._doc_tipo || asData.tipo_documento || '').toLowerCase();
  if (
    docTipo === 'nota_evolucion' ||
    docTipo === 'interconsulta_medica' ||
    docTipo === 'resumen_medico'
  ) {
    return true;
  }
  return Object.keys(asData).length <= 8;
}

function sanitizeAcheSwiftFields(raw: AcheSwiftFormData): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(raw)) {
    if (SKIP_NESTED_META_KEYS.has(k)) continue;
    if (v === undefined || v === null) continue;
    out[k] = v;
  }
  return out;
}

function attachAcheSwiftPayload(
  patient: Patient,
  asData: AcheSwiftFormData,
  source: NonNullable<Patient['acheSwift']>['source'],
): Patient {
  const prev = (patient.acheSwift?.data || {}) as Record<string, unknown>;
  const incoming = { ...asData } as Record<string, unknown>;
  const sparseAux = isSparseAuxPayload(asData);
  const data: Record<string, unknown> = { ...prev };
  for (const [k, v] of Object.entries(incoming)) {
    if (SKIP_NESTED_META_KEYS.has(k)) continue;
    if (v === undefined || v === null) continue;
    if (v === '' && (PROTECTED_IDENTITY_KEYS.has(k) || sparseAux)) continue;
    data[k] = v;
  }
  const rev = Number(asData.rev || patient.acheSwift?.rev || Date.now());
  patient.acheSwift = {
    data,
    rev,
    savedAt: new Date().toISOString(),
    source,
  };
  return patient;
}

/**
 * Separa un nombre completo en partes: Paterno, Materno y Nombres
 */
export function splitFullName(full: string): { nombres: string; paterno: string; materno: string } {
  const parsed = parseMexicanFullName(full || '');
  return {
    nombres: parsed.nombres,
    paterno: parsed.apellidoPaterno,
    materno: parsed.apellidoMaterno,
  };
}

/**
 * Reconstruye el nombre completo a partir de campos separados o completos en orden natural
 */
export function assembleFullName(data: AcheSwiftFormData): string {
  if (data.nombre && data.nombre.trim().length > 0) return data.nombre.trim();
  const structured = [data.nombres, data.apellido_paterno, data.apellido_materno]
    .filter(Boolean)
    .map((s) => String(s).trim())
    .filter(Boolean)
    .join(' ');
  if (structured) return structured;
  return 'Paciente sin nombre';
}

/** Padecimiento capturado en HC o en el informe (interconsulta / resumen / campo del formato). */
export function extractPadecimiento(asData: AcheSwiftFormData): string {
  const direct = [
    asData.padecimiento,
    asData.padecimiento_actual,
    asData.padecimientoActual,
    asData.padecimiento_informe,
    asData.ne_subjetivo,
    asData.ne_resumen,
  ]
    .map((v) => String(v || '').trim())
    .find(Boolean);
  if (direct) return direct;
  const ic = String(asData.ic_resumen_clinico || '').trim();
  if (ic) {
    const m = ic.match(/PADECIMIENTO ACTUAL:\s*([\s\S]*?)(?:\n\n[A-ZÁÉÍÓÚÑÜ ]{4,}:|$)/i);
    const block = (m?.[1] || '').trim();
    if (block && !/se prellenar/i.test(block) && block !== '(Sin descripción de padecimiento capturada en HC)') {
      return block;
    }
  }
  return String(asData.rm_texto || '').trim();
}

const NOM004_CLEAR_SOURCE_KEYS: Partial<Record<keyof NotaMedicaNom004, string[]>> = {
  motivoConsulta: ['motivo', 'motivo_consulta', 'motivoConsulta'],
  padecimientoActual: ['padecimiento', 'padecimiento_actual', 'padecimientoActual'],
  antecedentesHeredofamiliares: ['ahf_dm', 'ahf_hta', 'ahf_otros', 'antecedentesHeredofamiliares'],
  antecedentesPersonalesNoPatologicos: ['apnp_higiene', 'apnp_vivienda', 'apnp_otros', 'antecedentesPersonalesNoPatologicos'],
  antecedentesPersonalesPatologicos: ['app_cirugias', 'app_dm', 'app_otros', 'antecedentesPersonalesPatologicos'],
  alergias: ['alergias_lista', 'app_alergias', 'alergias'],
  antecedentesGinecoObstetricos: ['go_menarca', 'go_fum', 'antecedentesGinecoObstetricos', 'ago'],
  interrogatorioAparatosSistemas: ['interrogatorio', 'interrogatorioAparatosSistemas', 'interrogatorio_sistemas'],
  exploracionFisica: ['habitus', 'ef_piel', 'ef_cabeza', 'ef_torax', 'exploracionFisica', 'exploracion_fisica'],
  estudiosAuxiliares: ['estudios', 'estudios_auxiliares', 'estudiosAuxiliares'],
  diagnostico: ['dx', 'diagnostico'],
  codigoCie10: ['cie10', 'codigoCie10'],
  pronostico: ['pronostico', 'pronostico_ped', 'pronostico_rn'],
  tratamientoPlan: ['plan', 'plan_tratamiento', 'tratamientoPlan'],
};

function mergeNom004(
  incoming: NotaMedicaNom004,
  existing?: NotaMedicaNom004 | null,
  explicitSource?: AcheSwiftFormData,
): NotaMedicaNom004 {
  if (!existing) return incoming;
  const out: NotaMedicaNom004 = { ...existing };
  const allowClear = Boolean(explicitSource && !isSparseAuxPayload(explicitSource));
  const srcObj = (explicitSource || {}) as Record<string, unknown>;

  (Object.keys(incoming) as (keyof NotaMedicaNom004)[]).forEach((key) => {
    const val = incoming[key];
    if (key === 'acheSwiftData' && val && typeof val === 'object') {
      const mergedAs: Record<string, unknown> = { ...((existing.acheSwiftData as Record<string, unknown>) || {}) };
      for (const [ak, av] of Object.entries(val as Record<string, unknown>)) {
        if (av === undefined || av === null) continue;
        if (av === '' && (!allowClear || PROTECTED_IDENTITY_KEYS.has(ak))) continue;
        mergedAs[ak] = av;
      }
      out.acheSwiftData = mergedAs;
      return;
    }
    if (typeof val === 'string') {
      if (val.trim()) {
        (out as unknown as Record<string, unknown>)[key] = val;
      } else if (allowClear && val === '') {
        const sourceKeys = NOM004_CLEAR_SOURCE_KEYS[key];
        if (sourceKeys && sourceKeys.some((sk) => Object.prototype.hasOwnProperty.call(srcObj, sk))) {
          (out as unknown as Record<string, unknown>)[key] = '';
        }
      }
    } else if (val && typeof val === 'object' && !Array.isArray(val)) {
      (out as unknown as Record<string, unknown>)[key] = { ...((existing[key] as object) || {}), ...val };
    }
  });
  return out;
}

const RN_FIELD_KEYS = [
  'rn_madre_nombre', 'rn_madre_edad', 'rn_gesta', 'rn_madre_grupo', 'rn_cpn', 'rn_madre_pat', 'rn_madre_meds',
  'rn_fecha_nac', 'rn_lugar', 'rn_parto', 'rn_presentacion', 'rn_la', 'rn_eg', 'rn_peso', 'rn_talla', 'rn_pc', 'rn_clasif',
  'rn_apgar1', 'rn_apgar5', 'rn_apgar10', 'rn_silverman', 'rn_reanim', 'rn_metodo_eg', 'rn_reanim_obs',
  'rn_vitk', 'rn_oftal', 'rn_vacunas_nac', 'rn_tamiz_met', 'rn_tamiz_aud', 'rn_tamiz_card', 'rn_tamiz_obs',
  'rn_lactancia', 'rn_orina_mec', 'rn_cuidados', 'rn_pc_act', 'rn_ictericia',
] as const;

const PED_EXTRA_FIELD_KEYS = [
  'tutor_nombre', 'tutor_parentesco', 'tutor_edad', 'tutor_ocupacion', 'tutor_escolaridad', 'tutor_tel',
  'ped_gesta', 'ped_cpn', 'ped_eg_sem', 'ped_parto', 'ped_peso_nacer', 'ped_apgar', 'ped_perinatal_comp',
  'ped_alimentacion', 'ped_ablactacion', 'ped_desarrollo', 'ped_escuela', 'ped_sueno', 'ped_vacunas',
  'ped_pc', 'ped_percentiles',
] as const;

function resolveModalidadFromAcheSwift(asData: AcheSwiftFormData, hasPedData: boolean): 'adulto' | 'pediatrico' | 'rn' {
  if (asData.tipoModalidad === 'adulto' || asData.tipoModalidad === 'pediatrico' || asData.tipoModalidad === 'rn') {
    return asData.tipoModalidad;
  }
  const docTipo = String(asData._doc_tipo || asData.tipo_documento || '').toLowerCase().trim();
  if (docTipo === 'hc_rn' || docTipo === 'nota_hc_rn' || docTipo === 'historia_clinica_rn' || docTipo === 'rn') {
    return 'rn';
  }
  if (
    docTipo === 'hc_ped' ||
    docTipo === 'nota_hc_ped' ||
    docTipo === 'historia_clinica_pediatrica' ||
    docTipo === 'pediatrico'
  ) {
    return 'pediatrico';
  }
  if (docTipo === 'hc' || docTipo === 'nota_hc' || docTipo === 'historia_clinica' || docTipo === 'adulto') {
    return 'adulto';
  }
  const hasRnData = RN_FIELD_KEYS.some((k) => {
    const v = asData[k];
    return v !== undefined && v !== null && String(v).trim().length > 0;
  });
  if (hasRnData) return 'rn';
  const hasExplicitPedField = PED_EXTRA_FIELD_KEYS.some((k) => {
    const v = asData[k];
    return v !== undefined && v !== null && String(v).trim().length > 0;
  });
  if (hasExplicitPedField || hasPedData) return 'pediatrico';
  return 'adulto';
}

/**
 * Convierte el formulario/documento de Ache-Swift a la estructura NOM-004 de Medi-Swift (11 Secciones)
 */
export function acheSwiftToNom004(asData: AcheSwiftFormData): NotaMedicaNom004 {
  // 1. Combinar AHF (Antecedentes Heredofamiliares)
  const ahfBits: string[] = [];
  if (asData.ahf_dm) ahfBits.push(`DM: ${asData.ahf_dm}`);
  if (asData.ahf_hta) ahfBits.push(`HTA: ${asData.ahf_hta}`);
  if (asData.ahf_cardio) ahfBits.push(`Cardiopatías: ${asData.ahf_cardio}`);
  if (asData.ahf_tiroides) ahfBits.push(`Tiroides: ${asData.ahf_tiroides}`);
  if (asData.ahf_ca) ahfBits.push(`Cáncer: ${asData.ahf_ca}`);
  if (asData.ahf_nefro) ahfBits.push(`Nefropatías: ${asData.ahf_nefro}`);
  if (asData.ahf_mental) ahfBits.push(`Mentales: ${asData.ahf_mental}`);
  if (asData.ahf_tb) ahfBits.push(`TB: ${asData.ahf_tb}`);
  if (asData.ahf_asma) ahfBits.push(`Asma/Alergias: ${asData.ahf_asma}`);
  if (asData.ahf_otros) ahfBits.push(`Otros: ${asData.ahf_otros}`);
  const ahf = ahfBits.join(' · ') || (asData.antecedentesHeredofamiliares as string) || '';

  // 2. Combinar APNP (Antecedentes Personales No Patológicos)
  const apnpBits: string[] = [];
  if (asData.apnp_higiene) apnpBits.push(`Higiene: ${asData.apnp_higiene}`);
  if (asData.apnp_alim) apnpBits.push(`Alimentación: ${asData.apnp_alim}`);
  if (asData.apnp_bano) apnpBits.push(`Baño: ${asData.apnp_bano}`);
  if (asData.apnp_dientes) apnpBits.push(`Aseo dental: ${asData.apnp_dientes}`);
  if (asData.apnp_ropa) apnpBits.push(`Cambio de ropa: ${asData.apnp_ropa}`);
  if (asData.apnp_vivienda) apnpBits.push(`Vivienda: ${asData.apnp_vivienda}`);
  if (asData.apnp_hab) apnpBits.push(`Habitantes: ${asData.apnp_hab}`);
  if (asData.apnp_zona) apnpBits.push(`Zona: ${asData.apnp_zona}`);
  if (asData.apnp_tabaco) apnpBits.push(`Tabaco: ${asData.apnp_tabaco}`);
  if (asData.apnp_alcohol) apnpBits.push(`Alcohol: ${asData.apnp_alcohol}`);
  if (asData.apnp_drogas) apnpBits.push(`Drogas: ${asData.apnp_drogas}`);
  if (asData.apnp_otros) apnpBits.push(`Otros: ${asData.apnp_otros}`);
  const apnp = apnpBits.join(' · ') || (asData.antecedentesPersonalesNoPatologicos as string) || '';

  // 3. Combinar APP (Antecedentes Personales Patológicos)
  const appBits: string[] = [];
  if (asData.app_cirugias) appBits.push(`Cirugías: ${asData.app_cirugias}`);
  if (asData.app_hosp) appBits.push(`Hospitalizaciones: ${asData.app_hosp}`);
  if (asData.app_dm) appBits.push(`DM: ${asData.app_dm}`);
  if (asData.app_hta) appBits.push(`HTA: ${asData.app_hta}`);
  if (asData.app_tiroides) appBits.push(`Tiroides: ${asData.app_tiroides}`);
  if (asData.app_ca) appBits.push(`Cáncer: ${asData.app_ca}`);
  if (asData.app_trauma) appBits.push(`Traumatismos: ${asData.app_trauma}`);
  if (asData.app_transf) appBits.push(`Transfusiones: ${asData.app_transf}`);
  if (asData.app_infec) appBits.push(`Infecciones: ${asData.app_infec}`);
  if (asData.app_meds) appBits.push(`Meds actuales: ${asData.app_meds}`);
  if (asData.app_otros) appBits.push(`Otros: ${asData.app_otros}`);
  const app = appBits.join(' · ') || (asData.antecedentesPersonalesPatologicos as string) || '';

  // 4. Combinar Alergias
  const alergias = asData.alergias_lista || asData.app_alergias || (asData.alergias as string) || '';

  // 5. Combinar AGO (Antecedentes Gineco-Obstétricos)
  const goBits: string[] = [];
  if (asData.go_menarca) goBits.push(`Menarca: ${asData.go_menarca}`);
  if (asData.go_ciclos) goBits.push(`Ciclos: ${asData.go_ciclos}`);
  if (asData.go_fum) goBits.push(`FUM: ${asData.go_fum}`);
  if (asData.go_ivsa) goBits.push(`IVSA: ${asData.go_ivsa}`);
  if (asData.go_g || asData.go_p || asData.go_c || asData.go_a) {
    goBits.push(`Fórmula: G:${asData.go_g || '0'} P:${asData.go_p || '0'} C:${asData.go_c || '0'} A:${asData.go_a || '0'}${asData.go_ect ? ` Ect:${asData.go_ect}` : ''}`);
  }
  if (asData.go_parejas) goBits.push(`Parejas: ${asData.go_parejas}`);
  if (asData.go_mac) goBits.push(`MPF: ${asData.go_mac}`);
  if (asData.go_meno) goBits.push(`Menopausia: ${asData.go_meno}`);
  if (asData.go_pap) goBits.push(`Pap/Mamografía: ${asData.go_pap}`);
  if (asData.go_pap_res) goBits.push(`Resultado Pap: ${asData.go_pap_res}`);
  if (asData.go_emb) goBits.push(`Embarazo actual: ${asData.go_emb}`);
  if (asData.go_fpp) goBits.push(`FPP: ${asData.go_fpp}`);
  if (asData.go_otros) goBits.push(`Otros AGO: ${asData.go_otros}`);
  const ago = goBits.join(' · ') || (asData.antecedentesGinecoObstetricos as string) || (asData.ago as string) || '';

  // 6. Combinar Exploración Física Segmentaria
  const efBits: string[] = [];
  if (asData.habitus) efBits.push(`Habitus: ${asData.habitus}`);
  if (asData.ef_piel) efBits.push(`Piel: ${asData.ef_piel}`);
  if (asData.ef_cabeza) efBits.push(`Cabeza/Cuello: ${asData.ef_cabeza}`);
  if (asData.ef_torax) efBits.push(`Tórax: ${asData.ef_torax}`);
  if (asData.ef_cv) efBits.push(`CV: ${asData.ef_cv}`);
  if (asData.ef_abd) efBits.push(`Abdomen: ${asData.ef_abd}`);
  if (asData.ef_gen) efBits.push(`Genitales: ${asData.ef_gen}`);
  if (asData.ef_ext) efBits.push(`Extremidades: ${asData.ef_ext}`);
  if (asData.ef_neuro) efBits.push(`Neurológico: ${asData.ef_neuro}`);
  if (asData.ef_columna) efBits.push(`Columna: ${asData.ef_columna}`);
  const exploracionFisica =
    efBits.join(' · ') ||
    (asData.exploracionFisica as string) ||
    (asData.exploracion_fisica as string) ||
    (asData.ne_objetivo as string) ||
    '';

  const efStructuredRaw = stripUndefined({
    habitus: asData.habitus ? String(asData.habitus) : undefined,
    piel: asData.ef_piel ? String(asData.ef_piel) : undefined,
    cabeza: asData.ef_cabeza ? String(asData.ef_cabeza) : undefined,
    torax: asData.ef_torax ? String(asData.ef_torax) : undefined,
    cardiovascular: asData.ef_cv ? String(asData.ef_cv) : undefined,
    abdomen: asData.ef_abd ? String(asData.ef_abd) : undefined,
    genitales: asData.ef_gen ? String(asData.ef_gen) : undefined,
    extremidades: asData.ef_ext ? String(asData.ef_ext) : undefined,
    neurologico: asData.ef_neuro ? String(asData.ef_neuro) : undefined,
    columna: asData.ef_columna ? String(asData.ef_columna) : undefined,
  });
  const efStructured = Object.keys(efStructuredRaw).length > 0 ? efStructuredRaw : undefined;

  // 7. Somatometría y Cálculo de IMC
  const rawPeso = asData.peso ?? asData.sv_peso;
  const rawTalla = asData.talla ?? asData.sv_talla;
  const rawImc = asData.imc ?? asData.sv_imc;
  const pesoStr = rawPeso != null ? String(rawPeso) : '';
  const tallaStr = rawTalla != null ? String(rawTalla) : '';
  let imcStr = rawImc != null ? String(rawImc) : '';
  if (!imcStr && pesoStr && tallaStr) {
    const p = parseFloat(pesoStr);
    const t = parseFloat(tallaStr);
    if (p > 0 && t > 0) {
      const tm = t > 3 ? t / 100 : t;
      imcStr = (p / (tm * tm)).toFixed(2);
    }
  }
  const cinturaStr = (asData.cintura || asData.cintura_abd) != null ? String(asData.cintura || asData.cintura_abd) : '';
  const perimCefRaw = asData.perimetroCefalico || asData.perimetro_cefalico || asData.ped_pc || asData.rn_pc_act || asData.rn_pc;
  const perimCefStr = perimCefRaw != null ? String(perimCefRaw) : '';

  const somatometria: SomatometriaInfo | undefined =
    pesoStr || tallaStr || imcStr || cinturaStr || perimCefStr
      ? {
          peso: pesoStr || undefined,
          talla: tallaStr || undefined,
          imc: imcStr || undefined,
          cintura: cinturaStr || undefined,
          perimetroCefalico: perimCefStr || undefined,
        }
      : undefined;

  // 8. Pediátrico / Recién Nacido
  const asStr = (v: unknown): string | undefined => {
    if (v == null) return undefined;
    const t = String(v).trim();
    return t ? t : undefined;
  };
  const apgarVal =
    asStr(asData.ped_apgar) ||
    asStr(asData.apgar) ||
    (asData.rn_apgar1 || asData.rn_apgar5 ? `${asData.rn_apgar1 ?? '-'}/${asData.rn_apgar5 ?? '-'}` : undefined) ||
    (asData.apgar_1 != null || asData.apgar_5 != null ? `${asData.apgar_1 ?? '-'}/${asData.apgar_5 ?? '-'}` : undefined);

  const pedInfo: PediatricoInfo = stripUndefined({
    tutorNombre: asStr(asData.tutorNombre || asData.tutor_nombre || asData.tutor),
    tutorParentesco: asStr(asData.tutorParentesco || asData.tutor_parentesco),
    tutorTel: asStr(asData.tutorTel || asData.tutor_tel),
    gesta: asStr(asData.ped_gesta ?? asData.rn_gesta),
    cpn: asStr(asData.ped_cpn || asData.rn_cpn),
    semanasGestacion: asStr(asData.ped_eg_sem || asData.rn_eg || asData.semanasGestacion || asData.sdg || asData.semanas_gestacion),
    tipoParto: asStr(asData.ped_parto || asData.rn_parto || asData.tipoParto || asData.tipo_parto),
    apgar: apgarVal,
    silverman: asStr(asData.rn_silverman ?? asData.silverman),
    pesoNacer: asStr(asData.ped_peso_nacer ?? asData.rn_peso ?? asData.pesoNacer ?? asData.peso_nacer),
    tallaNacer: asStr(asData.rn_talla ?? asData.tallaNacer ?? asData.talla_nacer),
    complicacionesPerinatales: asStr(asData.ped_perinatal_comp || asData.complicacionesPerinatales || asData.complicaciones_perinatales),
    alimentacion: asStr(asData.ped_alimentacion || asData.rn_lactancia || asData.alimentacion),
    ablactacion: asStr(asData.ped_ablactacion),
    vacunacion: asStr(asData.ped_vacunas || asData.ped_vacunacion || asData.rn_vacunas_nac || asData.vacunacion),
    desarrolloPsicomotor: asStr(asData.ped_desarrollo || asData.desarrolloPsicomotor || asData.desarrollo_psicomotor),
    escolaridad: asStr(asData.ped_escuela),
    maternoEdad: asStr(asData.rn_madre_edad),
    maternoGrupoyRh: asStr(asData.rn_madre_grupo),
    maternoCpn: asStr(asData.rn_cpn),
    maternoPatologias: asStr(asData.rn_madre_pat),
    nacimientoLugar: asStr(asData.rn_lugar),
    nacimientoHora: asStr(asData.rn_fecha_nac),
    presentacion: asStr(asData.rn_presentacion),
    liquidoAmniotico: asStr(asData.rn_la),
    clasificacionPeso: asStr(asData.rn_clasif),
    reanimacion: asStr(asData.rn_reanim),
    apgar1Min: asStr(asData.rn_apgar1),
    apgar5Min: asStr(asData.rn_apgar5),
    apgar10Min: asStr(asData.rn_apgar10),
    vitaminaK: asStr(asData.rn_vitk),
    profilaxisOftalmica: asStr(asData.rn_oftal),
    vacunaBcg: asStr(asData.rn_vacunas_nac),
    tamizMetabolico: asStr(asData.rn_tamiz_met),
    tamizAuditivo: asStr(asData.rn_tamiz_aud),
    tamizCardiaco: asStr(asData.rn_tamiz_card),
    lactanciaMaterna: asStr(asData.rn_lactancia),
    primeraMiccion: asStr(asData.rn_orina_mec),
    alojamientoConjunto: asStr(asData.rn_cuidados),
    ...(asData.pediatrico || {}),
  });

  const hasPedData = Object.values(pedInfo).some((v) => v !== undefined && String(v).trim().length > 0);
  const tipoModalidad = resolveModalidadFromAcheSwift(asData, hasPedData);
  const siniestroRaw = stripUndefined<SiniestroAseguradoraInfo>({
    aseguradora: asStr(asData.expediente || asData.aseguradora),
    nSiniestro: asStr(asData.n_siniestro),
    nPoliza: asStr(asData.n_poliza),
    nReporte: asStr(asData.n_reporte),
    nInciso: asStr(asData.n_inciso),
    fechaOcurrido: asStr(asData.fecha_ocurrido),
    cinematica: asStr(asData.cinematica),
    planTipo: asStr(asData.plan_tipo),
    causaAtencion: asStr(asData.causa_atencion_chubb),
    tipoPadecimiento: asStr(asData.tipo_padecimiento),
    referido: asStr(asData.referido),
    cie10: asStr(asData.cie10 || asData.codigoCie10),
    relacionadoOtro: asStr(asData.relacionado_otro),
    relacionadoOtroCual: asStr(asData.relacionado_otro_cual),
    cpt: asStr(asData.cpt),
    complicaciones: asStr(asData.complicaciones),
    incapacidadTipo: asStr(asData.incapacidad_tipo),
    incapacidadInicio: asStr(asData.incapacidad_inicio),
    incapacidadTermino: asStr(asData.incapacidad_termino),
    terapiasInicio: asStr(asData.terapias_inicio),
  });
  const siniestro = Object.keys(siniestroRaw).length > 0 ? siniestroRaw : undefined;

  const demograficosRaw = stripUndefined<DemograficosExtra>({
    apellidoPaterno: asStr(asData.apellido_paterno),
    apellidoMaterno: asStr(asData.apellido_materno),
    nombres: asStr(asData.nombres),
    genero: asStr(asData.genero || asData.sexo),
    tel: asStr(asData.tel),
    direccion: asStr(asData.direccion),
    correo: asStr(asData.correo),
    etnico: asStr(asData.etnico),
    origen: asStr(asData.origen),
    ocupacion: asStr(asData.ocupacion),
    ecivil: asStr(asData.ecivil),
    religion: asStr(asData.religion),
    escolaridad: asStr(asData.escolaridad),
    hemotipo: asStr(asData.hemotipo),
    fuente: asStr(asData.fuente),
    servicio: asStr(asData.servicio),
  });
  const demograficos = Object.keys(demograficosRaw).length > 0 ? demograficosRaw : undefined;

  return {
    motivoConsulta: asData.motivo || asData.motivo_consulta || asData.motivoConsulta || '',
    padecimientoActual: extractPadecimiento(asData),
    antecedentesHeredofamiliares: ahf,
    antecedentesPersonalesNoPatologicos: apnp,
    antecedentesPersonalesPatologicos: app,
    alergias,
    antecedentesGinecoObstetricos: ago || undefined,
    interrogatorioAparatosSistemas:
      (asData.interrogatorio as string) ||
      (asData.interrogatorioAparatosSistemas as string) ||
      (asData.interrogatorio_sistemas as string) ||
      '',
    exploracionFisica,
    somatometria,
    estudiosAuxiliares: [
      asData.estudios ||
        asData.estudios_auxiliares ||
        (asData.estudiosAuxiliares as string) ||
        (asData.estudiosParaclinicos as string) ||
        '',
      asData.aux_resultado_texto ? `Resultado reportado: ${String(asData.aux_resultado_texto).trim()}` : '',
    ]
      .filter(Boolean)
      .join('\n'),
    diagnostico: asData.diagnostico || asData.dx || asData.ne_dx || '',
    codigoCie10: asData.cie10 || (asData.codigoCie10 as string) || '',
    pronostico: asData.pronostico || asData.pronostico_ped || asData.pronostico_rn || asData.ne_pronostico || '',
    tratamientoPlan: asData.plan_tratamiento || asData.plan || asData.ne_plan || (asData.tratamientoPlan as string) || '',
    tipoModalidad,
    pediatrico: hasPedData ? pedInfo : undefined,
    ...(efStructured ? { efStructured } : {}),
    ...(siniestro ? { siniestro } : {}),
    ...(demograficos ? { demograficos } : {}),
    acheSwiftData: sanitizeAcheSwiftFields(asData),
  };
}

/**
 * Normaliza y convierte un arreglo o cadena de receta a `RecetaItem[]`
 */
export function normalizeReceta(recetaRaw: unknown): RecetaItem[] | string | undefined {
  if (!recetaRaw) return undefined;
  if (Array.isArray(recetaRaw)) {
    return recetaRaw
      .filter((r) => Boolean(r))
      .map((r) => {
        if (typeof r === 'string') {
          return { medicamento: r, indicacion: '' };
        }
        const obj = r as Record<string, unknown>;
        return {
          medicamento: String(obj.medicamento || obj.med || obj.nombre || ''),
          indicacion: String(obj.indicacion || obj.ind || obj.posologia || ''),
          medId: obj.medId ? String(obj.medId) : obj.id ? String(obj.id) : undefined,
          cantidad: obj.cantidad != null ? Number(obj.cantidad) : undefined,
        };
      });
  }
  if (typeof recetaRaw === 'string') {
    return recetaRaw.trim() ? recetaRaw : undefined;
  }
  return undefined;
}

/**
 * Convierte un documento o estado de paciente completo de Ache-Swift a Medi-Swift `Patient`
 */
export function acheSwiftToMediSwiftPatient(asData: AcheSwiftFormData, existing?: Patient | null): Patient {
  const nombre = assembleFullName(asData);
  const id = asData.folio || asData.id || existing?.id || `MC-${Date.now().toString(36).toUpperCase()}`;
  
  let edadNum: number;
  if (typeof asData.edad === 'number' && !isNaN(asData.edad)) {
    edadNum = asData.edad;
  } else {
    const edadMatch = String(asData.edad ?? '').match(/\d+/);
    const parsedEdad = edadMatch ? parseInt(edadMatch[0], 10) : NaN;
    edadNum = !isNaN(parsedEdad) ? parsedEdad : (existing?.edad || 0);
  }

  let sexoVal: 'M' | 'F' | '' = '';
  const g = String(asData.genero || asData.sexo || '').toLowerCase().trim();
  if (g.startsWith('m') || g === 'masculino' || g === 'hombre') sexoVal = 'M';
  else if (g.startsWith('f') || g === 'femenino' || g === 'mujer') sexoVal = 'F';

  const nom004 = acheSwiftToNom004(asData);
  const notaMedicaCompiled = compileNotaMedicaText(nom004);

  const existingSv = existing?.signosVitales || {};
  const signosVitales: SignosVitales = {
    ta: firstNonEmpty(asData.pa, asData.sv_ta, existingSv.ta),
    fc: firstNonEmpty(asData.fc, asData.sv_fc, existingSv.fc),
    fr: firstNonEmpty(asData.fr, asData.sv_fr, existingSv.fr),
    temp: firstNonEmpty(asData.temp, asData.sv_temp, existingSv.temp),
    satO2: firstNonEmpty(asData.sato2, asData.satO2, asData.sv_sato2, asData.sv_spo2, existingSv.satO2),
    glucosa: firstNonEmpty(asData.glucosa, asData.sv_glucosa, asData.dxt, existingSv.glucosa),
    peso: firstNonEmpty(asData.peso, asData.sv_peso, existingSv.peso),
    talla: firstNonEmpty(asData.talla, asData.sv_talla, existingSv.talla),
    notasTriage: firstNonEmpty(existingSv.notasTriage),
  };

  // Preservar y mapear receta
  const recetaParsed = normalizeReceta(asData.receta || asData.receta_medica) || existing?.receta;

  // Manejo de Nota de Evolución e Interconsulta (Trazabilidad Multi-Nota sin sobreescribir HC inicial)
  const isEvolution = asData._doc_tipo === 'nota_evolucion' || asData.tipo_documento === 'nota_evolucion';
  let eventosClinicos = existing?.eventosClinicos ? [...existing.eventosClinicos] : [];

  if (isEvolution) {
    const evoEvent = makeClinicalEvent({
      type: 'nota_evolucion',
      title: asData.ne_titulo || 'Nota de Evolución',
      body:
        asData.ne_resumen ||
        asData.ne_plan ||
        asData.padecimiento ||
        notaMedicaCompiled ||
        'Nota de evolución registrada desde Ache-Swift',
      createdBy: asData.medico_nombre || asData.medico || 'Médico Tratante',
    });
    eventosClinicos = appendClinicalEvent(existing || { id, nombre, fechaIngreso: '', prioridad: 'Verde', estado: 'En consulta', aseguradora: 'Particular', edad: edadNum }, evoEvent);
  }

  if (asData.notas_aclaratorias && String(asData.notas_aclaratorias).trim()) {
    const addendumText = String(asData.notas_aclaratorias).trim();
    const alreadyLogged = eventosClinicos.some((ev) => ev.body === addendumText);
    if (!alreadyLogged) {
      const addEvent = makeClinicalEvent({
        type: 'nota_evolucion',
        title: 'Nota Aclaratoria',
        body: addendumText,
        createdBy: String(asData.med_nombre || asData.medico_nombre || asData.medico || 'Médico Tratante'),
      });
      eventosClinicos = appendClinicalEvent(
        { ...(existing || { id, nombre, fechaIngreso: '', prioridad: 'Verde', estado: 'En consulta', aseguradora: 'Particular', edad: edadNum }), eventosClinicos },
        addEvent
      );
    }
  }

  const isAuxDoc =
    isEvolution ||
    asData._doc_tipo === 'interconsulta_medica' ||
    asData._doc_tipo === 'resumen_medico';
  const fromInforme = extractInformeClinical(asData);
  const informeHasClinica = Object.values(fromInforme).some((v) => typeof v === 'string' && v.trim());

  let finalNom004: NotaMedicaNom004;
  if (isAuxDoc && existing?.historiaClinicaNom004 && (isEvolution ? hasHistoriaClinicaInicial(existing) : true)) {
    finalNom004 = applyInformeToHc(existing.historiaClinicaNom004, fromInforme);
  } else {
    finalNom004 = applyInformeToHc(
      mergeNom004(nom004, existing?.historiaClinicaNom004, !isAuxDoc ? asData : undefined),
      fromInforme,
    );
  }

  const finalNotaMedica =
    isAuxDoc && existing?.notaMedica && existing.historiaClinicaCompleta && !informeHasClinica
      ? existing.notaMedica
      : compileNotaMedicaText(finalNom004) || notaMedicaCompiled;

  // Determinar estado hospitalario y área
  const rawEstado = String(asData.estado || '').toLowerCase().trim();
  const rawArea = String(asData.area || '').toLowerCase().trim();
  const rawCama = String(asData.cama || '').trim();

  let resolvedEstado = existing?.estado || 'En consulta';
  if (existing?.estado === 'Alta') {
    resolvedEstado = 'Alta';
  } else if (rawCama || rawArea.includes('hosp') || rawEstado.includes('hosp')) {
    resolvedEstado = 'Hospitalizado';
  } else if (rawEstado.includes('alta') || rawEstado.includes('egres')) {
    resolvedEstado = 'Alta';
  } else if (rawEstado.includes('urg') || rawEstado.includes('triage') || rawEstado.includes('signo')) {
    resolvedEstado = 'En toma de signos vitales';
  } else if (rawEstado.includes('reg') || rawEstado.includes('admision')) {
    resolvedEstado = 'Registrado';
  } else if (rawEstado.includes('medic') || rawEstado.includes('farm')) {
    resolvedEstado = 'En espera de medicamentos';
  } else if (rawEstado.includes('espera') || rawEstado.includes('sala')) {
    resolvedEstado = 'En sala de espera';
  } else if (existing?.estado) {
    resolvedEstado = existing.estado;
  } else {
    resolvedEstado = 'En consulta';
  }

  // Fecha y hora de recepción limpias
  const rawFecha = String(
    asData.fecha_hc || asData.fecha || asData.fechaIngreso || existing?.fechaIngreso || localDateISO(),
  ).slice(0, 10);
  
  let rawHora = existing?.horaRecepcion ? String(existing.horaRecepcion) : '';
  if (!rawHora && asData.guardado_local) {
    try {
      const dt = new Date(String(asData.guardado_local));
      if (!isNaN(dt.getTime())) {
        const hours = dt.getHours();
        const mins = String(dt.getMinutes()).padStart(2, '0');
        const period = hours >= 12 ? 'p.m.' : 'a.m.';
        const h12 = hours % 12 || 12;
        rawHora = `${h12}:${mins} ${period}`;
      }
    } catch (e) {}
  }
  if (!rawHora) {
    const now = new Date();
    const hours = now.getHours();
    const mins = String(now.getMinutes()).padStart(2, '0');
    const period = hours >= 12 ? 'p.m.' : 'a.m.';
    const h12 = hours % 12 || 12;
    rawHora = `${h12}:${mins} ${period}`;
  }

  const dxExplicitlyCleared =
    !isAuxDoc &&
    !isSparseAuxPayload(asData) &&
    (Object.prototype.hasOwnProperty.call(asData, 'dx') || Object.prototype.hasOwnProperty.call(asData, 'diagnostico')) &&
    String(asData.dx ?? asData.diagnostico ?? '').trim() === '';
  const resolvedDx = dxExplicitlyCleared
    ? ''
    : String(asData.dx || asData.diagnostico || finalNom004.diagnostico || existing?.diagnostico || '').trim();

  let primerNombre = existing?.primerNombre;
  let segundoNombre = existing?.segundoNombre;
  let apellidoPaterno = existing?.apellidoPaterno;
  let apellidoMaterno = existing?.apellidoMaterno;

  if (asData.apellido_paterno || asData.apellido_materno || asData.nombres) {
    apellidoPaterno = asData.apellido_paterno?.trim() || '';
    apellidoMaterno = asData.apellido_materno?.trim() || '';
    const nomTokens = (asData.nombres || '').trim().split(/\s+/).filter(Boolean);
    if (nomTokens.length > 1) {
      primerNombre = nomTokens[0];
      segundoNombre = nomTokens.slice(1).join(' ');
    } else {
      primerNombre = nomTokens[0] || '';
      segundoNombre = undefined;
    }
  } else if (asData.nombre && asData.nombre.trim()) {
    const parsed = parseMexicanFullName(asData.nombre);
    primerNombre = parsed.primerNombre || undefined;
    segundoNombre = parsed.segundoNombre || undefined;
    apellidoPaterno = parsed.apellidoPaterno || undefined;
    apellidoMaterno = parsed.apellidoMaterno || undefined;
  }

  const assembledNombre =
    (asData.nombre && asData.nombre.trim()) ||
    formatPatientFullName({ primerNombre, segundoNombre, apellidoPaterno, apellidoMaterno }) ||
    nombre ||
    existing?.nombre ||
    'Paciente';

  const stay = stayFlagsFromAcheSwift({
    existing,
    resolvedEstado,
    hasHospitalBedOrArea: Boolean(rawCama) || rawArea.includes('hosp'),
  });

  const merged: Patient = {
    ...(existing || {}),
    id,
    primerNombre: primerNombre || undefined,
    segundoNombre: segundoNombre || undefined,
    apellidoPaterno: apellidoPaterno || undefined,
    apellidoMaterno: apellidoMaterno !== undefined ? (apellidoMaterno.trim() || '') : (existing?.apellidoMaterno || ''),
    nombre: assembledNombre,
    edad: edadNum,
    sexo: sexoVal || existing?.sexo || undefined,
    fechaNacimiento: (asData.fnac || asData.fechaNacimiento) ? String(asData.fnac || asData.fechaNacimiento) : existing?.fechaNacimiento || undefined,
    ocupacion: firstNonEmpty(asData.ocupacion, existing?.ocupacion) || undefined,
    fechaIngreso: rawFecha,
    horaRecepcion: rawHora,
    prioridad: existing?.prioridad || 'Verde',
    estado: resolvedEstado,
    area: rawCama || rawArea.includes('hosp') ? 'Hospitalización' : (asData.area || existing?.area || 'Urgencias'),
    cama: rawCama || existing?.cama || undefined,
    aseguradora: String(asData.expediente || asData.aseguradora || existing?.aseguradora || 'Particular'),
    poliza: asData.n_poliza ? String(asData.n_poliza) : existing?.poliza || undefined,
    siniestro: asData.n_siniestro ? String(asData.n_siniestro) : existing?.siniestro || undefined,
    diagnostico: resolvedDx || undefined,
    signosVitales,
    historiaClinicaNom004: finalNom004,
    notaMedica: finalNotaMedica,
    historiaClinicaCompleta: Boolean(existing?.historiaClinicaCompleta || !isEvolution),
    receta: recetaParsed,
    medicoAtencion: (asData.med_nombre ? String(asData.med_nombre).trim() : undefined) || existing?.medicoAtencion,
    medicoTratante: (asData.med_nombre ? String(asData.med_nombre).trim() : undefined) || existing?.medicoTratante,
    esAmbulatorio: stay.esAmbulatorio,
    hospitalizado: stay.hospitalizado,
    eventosClinicos: eventosClinicos.length > 0 ? eventosClinicos : undefined,
    identificacionScan: asData.identificacionScan || existing?.identificacionScan,
    paseMedicoScan: asData.paseMedicoScan || existing?.paseMedicoScan,
    finanzas: (() => {
      const incomingCargos = Array.isArray(asData.cargos_servicios) ? (asData.cargos_servicios as Array<Record<string, unknown>>) : [];
      if (incomingCargos.length === 0) return existing?.finanzas;
      const prevFin = existing?.finanzas || {
        montoInicial: 0,
        numeroAutorizacion: '',
        estadoTramite: 'En revisión' as const,
        cargos: [],
        abonos: [],
      };
      const prevCargos = Array.isArray(prevFin.cargos) ? [...prevFin.cargos] : [];
      const seenIds = new Set(prevCargos.map((c) => c.id));
      for (const item of incomingCargos) {
        const cid = String(item.id || `srv_${item.descripcion || 'cargo'}`);
        if (seenIds.has(cid)) continue;
        seenIds.add(cid);
        const unit = Number(item.precio || 0);
        prevCargos.push({
          id: cid,
          concepto: String(item.descripcion || 'Servicio médico'),
          monto: unit,
          categoria: 'Consulta',
          cantidad: 1,
          precioUnitario: unit,
          sourceType: 'consulta',
        });
      }
      return {
        ...prevFin,
        cargos: prevCargos,
      };
    })(),
  };
  const attached = attachAcheSwiftPayload(merged, asData, existing?.acheSwift ? 'ache-swift' : 'import');
  if (attached.historiaClinicaNom004 && attached.acheSwift?.data) {
    attached.historiaClinicaNom004 = {
      ...attached.historiaClinicaNom004,
      acheSwiftData: { ...attached.acheSwift.data },
    };
  }
  return attached;
}

const AHF_STRUCTURED_KEYS = [
  'ahf_dm', 'ahf_hta', 'ahf_cardio', 'ahf_tiroides', 'ahf_ca',
  'ahf_nefro', 'ahf_mental', 'ahf_tb', 'ahf_asma',
] as const;

const APNP_STRUCTURED_KEYS = [
  'apnp_higiene', 'apnp_alim', 'apnp_bano', 'apnp_dientes', 'apnp_ropa',
  'apnp_vivienda', 'apnp_hab', 'apnp_zona', 'apnp_tabaco', 'apnp_alcohol', 'apnp_drogas',
] as const;

const APP_STRUCTURED_KEYS = [
  'app_cirugias', 'app_hosp', 'app_dm', 'app_hta', 'app_tiroides',
  'app_ca', 'app_trauma', 'app_transf', 'app_infec', 'app_meds',
] as const;

const COMPOSITE_SUMMARY_RE =
  /\b(?:DM|HTA|Cardiopatías|Tiroides|Cáncer|Nefropatías|Mentales|TB|Asma\/Alergias|Higiene|Alimentación|Baño|Vivienda|Tabaco|Alcohol|Drogas|Cirugías|Hospitalizaciones|Traumatismos|Transfusiones|Infecciones|Meds actuales|Habitus|Piel|Cabeza\/Cuello|Tórax|CV|Abdomen|Genitales|Extremidades|Neurológico|Columna|Otros):/;

function hasAnyStructuredField(src: Record<string, unknown>, keys: readonly string[]): boolean {
  return keys.some((k) => {
    const v = src[k];
    return v !== undefined && v !== null && String(v).trim().length > 0;
  });
}

function resolveOtrosWithoutDuplication(
  key: 'ahf_otros' | 'apnp_otros' | 'app_otros',
  hcAsData: Record<string, unknown>,
  preserved: Record<string, unknown>,
  compositeSummary: string | undefined,
  structuredKeys: readonly string[],
): string {
  if (Object.prototype.hasOwnProperty.call(hcAsData, key) && hcAsData[key] !== undefined && hcAsData[key] !== null) {
    return String(hcAsData[key]);
  }
  if (preserved[key] !== undefined && preserved[key] !== null) {
    return String(preserved[key]);
  }
  const summary = String(compositeSummary || '').trim();
  if (!summary) return '';
  if (hasAnyStructuredField(preserved, structuredKeys) || COMPOSITE_SUMMARY_RE.test(summary)) {
    return '';
  }
  return summary;
}

/**
 * Convierte un `Patient` de Medi-Swift a `AcheSwiftFormData` para envío a Ache-Swift
 */
export function mediSwiftToAcheSwiftFormData(patient: Patient, nom004?: NotaMedicaNom004): AcheSwiftFormData {
  const hc = nom004 || patient.historiaClinicaNom004 || ({} as NotaMedicaNom004);
  const sv = mergePatientSignos(patient, hc);
  const nameParts = clinicalNameParts(patient);
  const names = (nameParts.nombres || nameParts.apellidoPaterno)
    ? {
        nombres: nameParts.nombres,
        paterno: nameParts.apellidoPaterno,
        materno: nameParts.apellidoMaterno,
      }
    : splitFullName(patient.nombre);
  const hcAsData = ((hc.acheSwiftData || {}) as AcheSwiftFormData);
  const prevAsData = ((patient.acheSwift?.data || {}) as AcheSwiftFormData);
  const preserved: AcheSwiftFormData = { ...prevAsData, ...hcAsData };

  // Formatear receta para Ache-Swift
  let recetaAs: AcheSwiftFormData['receta'] = undefined;
  if (Array.isArray(patient.receta)) {
    recetaAs = patient.receta.map((r) => ({
      med: r.medicamento,
      medicamento: r.medicamento,
      ind: r.indicacion,
      indicacion: r.indicacion,
      cantidad: r.cantidad,
      medId: r.medId,
    }));
  } else if (typeof patient.receta === 'string') {
    recetaAs = patient.receta;
  }

  const ped = hc.pediatrico;
  const hasHcAsKey = (k: string): boolean =>
    Object.prototype.hasOwnProperty.call(hcAsData, k) && hcAsData[k] !== undefined && hcAsData[k] !== null;

  const keep = (next: unknown, fallback: unknown, hcAsKey?: string): string => {
    const s = next == null ? '' : String(next);
    if (s.trim()) return s;
    if (hcAsKey && hasHcAsKey(hcAsKey)) {
      return String(hcAsData[hcAsKey] ?? '');
    }
    if (fallback == null || fallback === '') return s;
    return String(fallback);
  };

  const resolvedMotivo = hasHcAsKey('motivo') && String(hcAsData.motivo ?? '').trim() === '' && !String(hc.motivoConsulta || '').trim()
    ? ''
    : firstClinicalText(
        patient,
        hc.motivoConsulta,
        hcAsData.motivo,
        preserved.motivo,
        preserved.motivoConsulta,
        patient.mecanismo,
      );

  const resolvedDx = keep(hc.diagnostico || patient.diagnostico, preserved.dx || preserved.diagnostico, 'dx');
  const resolvedAlergias = keep(hc.alergias, preserved.alergias_lista || preserved.app_alergias || preserved.alergias, 'alergias_lista');
  const resolvedPronostico = keep(hc.pronostico, preserved.pronostico || preserved.pronostico_ped || preserved.pronostico_rn, 'pronostico');
  const resolvedModalidad = hc.tipoModalidad || resolveModalidadFromAcheSwift(preserved, Boolean(ped));
  const resolvedDocTipo =
    resolvedModalidad === 'rn'
      ? 'hc_rn'
      : resolvedModalidad === 'pediatrico'
        ? 'hc_ped'
        : String(hcAsData._doc_tipo || preserved._doc_tipo || 'hc');

  const resolvedEdad =
    hasHcAsKey('edad') && String(hcAsData.edad ?? '').trim() !== ''
      ? hcAsData.edad
      : patient.edad > 0
        ? patient.edad
        : preserved.edad !== undefined && String(preserved.edad).trim() !== ''
          ? preserved.edad
          : patient.edad === 0 && resolvedModalidad === 'rn'
            ? 0
            : '';

  const resolvedGenero =
    patient.sexo === 'M'
      ? 'Masculino'
      : patient.sexo === 'F'
        ? 'Femenino'
        : hasHcAsKey('genero')
          ? String(hcAsData.genero ?? '')
          : String(preserved.genero || '');

  const resolvedSexo =
    patient.sexo ||
    (resolvedGenero === 'Masculino' ? 'M' : resolvedGenero === 'Femenino' ? 'F' : '');

  const rnFieldsOut: Partial<AcheSwiftFormData> = {};
  for (const k of RN_FIELD_KEYS) {
    if (hasHcAsKey(k)) {
      rnFieldsOut[k] = String(hcAsData[k] ?? '');
    } else if (preserved[k] !== undefined && preserved[k] !== null) {
      rnFieldsOut[k] = String(preserved[k]);
    }
  }

  const pedFieldsOut: Partial<AcheSwiftFormData> = {};
  for (const k of PED_EXTRA_FIELD_KEYS) {
    if (hasHcAsKey(k)) {
      pedFieldsOut[k] = String(hcAsData[k] ?? '');
    } else if (preserved[k] !== undefined && preserved[k] !== null) {
      pedFieldsOut[k] = String(preserved[k]);
    }
  }

  const result: AcheSwiftFormData = {
    ...preserved,
    ...pedFieldsOut,
    ...rnFieldsOut,
    _doc_tipo: resolvedDocTipo,
    id: String(patient.id || preserved.id || ''),
    folio: String(patient.id || preserved.folio || ''),
    nombre: String(patient.nombre || formatPatientFullName(patient) || preserved.nombre || ''),
    nombres: String(names.nombres || preserved.nombres || ''),
    apellido_paterno: String(names.paterno || preserved.apellido_paterno || ''),
    apellido_materno: String(names.materno || preserved.apellido_materno || ''),
    edad: resolvedEdad,
    genero: resolvedGenero,
    sexo: resolvedSexo,
    fnac: keep(patient.fechaNacimiento, preserved.fnac, 'fnac'),
    fechaNacimiento: keep(patient.fechaNacimiento, preserved.fechaNacimiento, 'fnac'),
    curp: keep(patient.curp, preserved.curp, 'curp'),
    ocupacion: keep(hc.demograficos?.ocupacion || patient.ocupacion, preserved.ocupacion, 'ocupacion'),
    tel: keep(hc.demograficos?.tel || patient.telefono, preserved.tel, 'tel'),
    direccion: keep(hc.demograficos?.direccion || patient.direccion, preserved.direccion, 'direccion'),
    correo: keep(hc.demograficos?.correo, preserved.correo, 'correo'),
    etnico: keep(hc.demograficos?.etnico, preserved.etnico, 'etnico'),
    origen: keep(hc.demograficos?.origen, preserved.origen, 'origen'),
    ecivil: keep(hc.demograficos?.ecivil, preserved.ecivil, 'ecivil'),
    religion: keep(hc.demograficos?.religion, preserved.religion, 'religion'),
    escolaridad: keep(hc.demograficos?.escolaridad, preserved.escolaridad, 'escolaridad'),
    hemotipo: keep(hc.demograficos?.hemotipo, preserved.hemotipo, 'hemotipo'),
    fuente: keep(hc.demograficos?.fuente, preserved.fuente, 'fuente'),
    servicio: keep(hc.demograficos?.servicio, preserved.servicio, 'servicio'),
    expediente: keep(patient.aseguradora, preserved.expediente || preserved.aseguradora || 'Particular', 'expediente'),
    aseguradora: keep(patient.aseguradora, preserved.aseguradora || 'Particular', 'expediente'),
    n_poliza: keep(hc.siniestro?.nPoliza || patient.poliza, preserved.n_poliza, 'n_poliza'),
    n_siniestro: keep(hc.siniestro?.nSiniestro || patient.siniestro, preserved.n_siniestro, 'n_siniestro'),
    n_reporte: keep(hc.siniestro?.nReporte, preserved.n_reporte, 'n_reporte'),
    n_inciso: keep(hc.siniestro?.nInciso, preserved.n_inciso, 'n_inciso'),
    fecha_ocurrido: keep(hc.siniestro?.fechaOcurrido, preserved.fecha_ocurrido, 'fecha_ocurrido'),
    cinematica: keep(hc.siniestro?.cinematica || patient.mecanismo, preserved.cinematica, 'cinematica'),
    plan_tipo: keep(hc.siniestro?.planTipo, preserved.plan_tipo, 'plan_tipo'),
    causa_atencion_chubb: keep(hc.siniestro?.causaAtencion, preserved.causa_atencion_chubb, 'causa_atencion_chubb'),
    tipo_padecimiento: keep(hc.siniestro?.tipoPadecimiento, preserved.tipo_padecimiento, 'tipo_padecimiento'),
    referido: keep(hc.siniestro?.referido, preserved.referido, 'referido'),
    relacionado_otro: keep(hc.siniestro?.relacionadoOtro, preserved.relacionado_otro, 'relacionado_otro'),
    relacionado_otro_cual: keep(hc.siniestro?.relacionadoOtroCual, preserved.relacionado_otro_cual, 'relacionado_otro_cual'),
    cpt: keep(hc.siniestro?.cpt, preserved.cpt, 'cpt'),
    complicaciones: keep(hc.siniestro?.complicaciones, preserved.complicaciones, 'complicaciones'),
    incapacidad_tipo: keep(hc.siniestro?.incapacidadTipo, preserved.incapacidad_tipo, 'incapacidad_tipo'),
    incapacidad_inicio: keep(hc.siniestro?.incapacidadInicio, preserved.incapacidad_inicio, 'incapacidad_inicio'),
    incapacidad_termino: keep(hc.siniestro?.incapacidadTermino, preserved.incapacidad_termino, 'incapacidad_termino'),
    terapias_inicio: keep(hc.siniestro?.terapiasInicio, preserved.terapias_inicio, 'terapias_inicio'),
    fecha_hc: patient.fechaIngreso ? String(patient.fechaIngreso).slice(0, 10) : localDateISO(),

    ...acheSwiftVitalsFromSignos(sv),
    pa: keep(sv.ta, preserved.pa || preserved.sv_ta, 'pa'),
    sv_ta: keep(sv.ta, preserved.sv_ta, 'pa'),
    fc: keep(sv.fc, preserved.fc || preserved.sv_fc, 'fc'),
    sv_fc: keep(sv.fc, preserved.sv_fc, 'fc'),
    fr: keep(sv.fr, preserved.fr || preserved.sv_fr, 'fr'),
    sv_fr: keep(sv.fr, preserved.sv_fr, 'fr'),
    temp: keep(sv.temp, preserved.temp || preserved.sv_temp, 'temp'),
    sv_temp: keep(sv.temp, preserved.sv_temp, 'temp'),
    sato2: keep(sv.satO2, preserved.sato2 || preserved.sv_sato2, 'sato2'),
    satO2: keep(sv.satO2, preserved.satO2, 'sato2'),
    sv_sato2: keep(sv.satO2, preserved.sv_sato2, 'sato2'),
    sv_spo2: keep(sv.satO2, preserved.sv_spo2 || preserved.sv_sato2, 'sato2'),
    glucosa: keep(sv.glucosa, preserved.glucosa || preserved.sv_glucosa, 'glucosa'),
    sv_glucosa: keep(sv.glucosa, preserved.sv_glucosa, 'glucosa'),
    peso: keep(sv.peso || hc.somatometria?.peso, preserved.peso, 'peso'),
    talla: keep(sv.talla || hc.somatometria?.talla, preserved.talla, 'talla'),
    imc: keep(hc.somatometria?.imc, preserved.imc, 'imc'),
    sv_peso: keep(sv.peso || hc.somatometria?.peso, preserved.sv_peso || preserved.peso, 'peso'),
    sv_talla: keep(sv.talla || hc.somatometria?.talla, preserved.sv_talla || preserved.talla, 'talla'),
    sv_imc: keep(hc.somatometria?.imc, preserved.sv_imc || preserved.imc, 'imc'),
    cintura: keep(hc.somatometria?.cintura, preserved.cintura, 'cintura'),
    perimetroCefalico: keep(hc.somatometria?.perimetroCefalico, preserved.perimetroCefalico || preserved.ped_pc || preserved.rn_pc_act),

    motivo: resolvedMotivo,
    motivoConsulta: resolvedMotivo,
    padecimiento: keep(hc.padecimientoActual, preserved.padecimiento || preserved.padecimientoActual, 'padecimiento'),
    padecimientoActual: keep(hc.padecimientoActual, preserved.padecimientoActual, 'padecimiento'),
    padecimiento_informe: keep(hc.padecimientoActual, preserved.padecimiento_informe, 'padecimiento'),
    ahf_otros: resolveOtrosWithoutDuplication('ahf_otros', hcAsData, preserved, hc.antecedentesHeredofamiliares, AHF_STRUCTURED_KEYS),
    antecedentesHeredofamiliares: keep(hc.antecedentesHeredofamiliares, preserved.antecedentesHeredofamiliares),
    apnp_otros: resolveOtrosWithoutDuplication('apnp_otros', hcAsData, preserved, hc.antecedentesPersonalesNoPatologicos, APNP_STRUCTURED_KEYS),
    antecedentesPersonalesNoPatologicos: keep(hc.antecedentesPersonalesNoPatologicos, preserved.antecedentesPersonalesNoPatologicos),
    app_otros: resolveOtrosWithoutDuplication('app_otros', hcAsData, preserved, hc.antecedentesPersonalesPatologicos, APP_STRUCTURED_KEYS),
    antecedentesPersonalesPatologicos: keep(hc.antecedentesPersonalesPatologicos, preserved.antecedentesPersonalesPatologicos),
    alergias_lista: resolvedAlergias,
    app_alergias: keep(hcAsData.app_alergias, resolvedAlergias, 'app_alergias'),
    alergias: resolvedAlergias,
    antecedentesGinecoObstetricos: keep(hc.antecedentesGinecoObstetricos, preserved.antecedentesGinecoObstetricos),
    ago: keep(hc.antecedentesGinecoObstetricos, preserved.ago),
    interrogatorio: keep(hc.interrogatorioAparatosSistemas, preserved.interrogatorio, 'interrogatorio'),
    interrogatorioAparatosSistemas: keep(hc.interrogatorioAparatosSistemas, preserved.interrogatorioAparatosSistemas, 'interrogatorio'),

    // Exploración física 1:1 (sin volcar exploracionFisica en ef_piel)
    habitus: keep(hcAsData.habitus ?? hc.efStructured?.habitus, preserved.habitus, 'habitus'),
    ef_piel: keep(hcAsData.ef_piel ?? hc.efStructured?.piel, preserved.ef_piel, 'ef_piel'),
    ef_cabeza: keep(hcAsData.ef_cabeza ?? hc.efStructured?.cabeza, preserved.ef_cabeza, 'ef_cabeza'),
    ef_torax: keep(hcAsData.ef_torax ?? hc.efStructured?.torax, preserved.ef_torax, 'ef_torax'),
    ef_cv: keep(hcAsData.ef_cv ?? hc.efStructured?.cardiovascular, preserved.ef_cv, 'ef_cv'),
    ef_abd: keep(hcAsData.ef_abd ?? hc.efStructured?.abdomen, preserved.ef_abd, 'ef_abd'),
    ef_gen: keep(hcAsData.ef_gen ?? hc.efStructured?.genitales, preserved.ef_gen, 'ef_gen'),
    ef_ext: keep(hcAsData.ef_ext ?? hc.efStructured?.extremidades, preserved.ef_ext, 'ef_ext'),
    ef_neuro: keep(hcAsData.ef_neuro ?? hc.efStructured?.neurologico, preserved.ef_neuro, 'ef_neuro'),
    ef_columna: keep(hcAsData.ef_columna ?? hc.efStructured?.columna, preserved.ef_columna, 'ef_columna'),
    exploracionFisica: keep(hc.exploracionFisica, preserved.exploracionFisica),

    estudios: keep(hc.estudiosAuxiliares, preserved.estudios, 'estudios'),
    estudiosAuxiliares: keep(hc.estudiosAuxiliares, preserved.estudiosAuxiliares, 'estudios'),
    dx: resolvedDx,
    diagnostico: resolvedDx,
    cie10: keep(hc.codigoCie10, preserved.cie10, 'cie10'),
    codigoCie10: keep(hc.codigoCie10, preserved.codigoCie10, 'cie10'),
    pronostico: resolvedPronostico,
    pronostico_fund: keep(hcAsData.pronostico_fund, preserved.pronostico_fund, 'pronostico_fund'),
    ...(resolvedModalidad === 'pediatrico' ? { pronostico_ped: resolvedPronostico } : {}),
    ...(resolvedModalidad === 'rn' ? { pronostico_rn: resolvedPronostico } : {}),
    plan_tratamiento: keep(hc.tratamientoPlan, preserved.plan_tratamiento, 'plan'),
    plan: keep(hc.tratamientoPlan, preserved.plan, 'plan'),
    tratamientoPlan: keep(hc.tratamientoPlan, preserved.tratamientoPlan, 'plan'),
    ne_folio: keep(patient.id, preserved.ne_folio),
    ne_fecha: patient.fechaIngreso ? String(patient.fechaIngreso).slice(0, 10) : localDateISO(),
    ne_hora: keep(patient.horaRecepcion, preserved.ne_hora),
    ne_cama: keep(patient.cama || patient.camaLabel, preserved.ne_cama || preserved.cama),
    ne_subjetivo: keep(hc.padecimientoActual, preserved.ne_subjetivo, 'padecimiento'),
    ne_objetivo: keep(hc.exploracionFisica, preserved.ne_objetivo),
    ne_dx: resolvedDx,
    ne_plan: keep(hc.tratamientoPlan, preserved.ne_plan, 'plan'),
    ne_pronostico: resolvedPronostico,
    receta: recetaAs || preserved.receta,
    papelera: Boolean(patient.anulado),

    // Sección 14: Médico tratante (paridad con AcheSwift)
    med_firmante_id: keep(hcAsData.med_firmante_id, preserved.med_firmante_id, 'med_firmante_id'),
    med_nombre: keep(hcAsData.med_nombre || patient.medicoAtencion || patient.medicoTratante, preserved.med_nombre, 'med_nombre'),
    med_cedula: keep(hcAsData.med_cedula, preserved.med_cedula, 'med_cedula'),
    med_universidad: keep(hcAsData.med_universidad, preserved.med_universidad, 'med_universidad'),
    med_caracter: keep(hcAsData.med_caracter, preserved.med_caracter, 'med_caracter'),
    med_firma: keep(hcAsData.med_firma, preserved.med_firma, 'med_firma'),
    med_fecha: keep(hcAsData.med_fecha, preserved.med_fecha, 'med_fecha'),
    med_estab: keep(hcAsData.med_estab, preserved.med_estab, 'med_estab'),
    med_dom: keep(hcAsData.med_dom, preserved.med_dom, 'med_dom'),
    med_clues: keep(hcAsData.med_clues, preserved.med_clues, 'med_clues'),

    // Pediátrico / RN (armonizado con campos estructurados y PediatricoInfo)
    tipoModalidad: resolvedModalidad,
    tutor_nombre: keep(hcAsData.tutor_nombre ?? ped?.tutorNombre, preserved.tutor_nombre, 'tutor_nombre'),
    tutorNombre: keep(hcAsData.tutor_nombre ?? ped?.tutorNombre, preserved.tutorNombre || preserved.tutor_nombre, 'tutor_nombre'),
    tutor_parentesco: keep(hcAsData.tutor_parentesco ?? ped?.tutorParentesco, preserved.tutor_parentesco, 'tutor_parentesco'),
    tutorParentesco: keep(hcAsData.tutor_parentesco ?? ped?.tutorParentesco, preserved.tutorParentesco || preserved.tutor_parentesco, 'tutor_parentesco'),
    tutor_tel: keep(hcAsData.tutor_tel ?? ped?.tutorTel, preserved.tutor_tel, 'tutor_tel'),
    tutorTel: keep(hcAsData.tutor_tel ?? ped?.tutorTel, preserved.tutorTel || preserved.tutor_tel, 'tutor_tel'),
    ped_gesta: keep(hcAsData.ped_gesta ?? ped?.gesta, preserved.ped_gesta, 'ped_gesta'),
    ped_cpn: keep(hcAsData.ped_cpn ?? ped?.cpn, preserved.ped_cpn, 'ped_cpn'),
    ped_eg_sem: keep(hcAsData.ped_eg_sem ?? ped?.semanasGestacion, preserved.ped_eg_sem, 'ped_eg_sem'),
    semanasGestacion: keep(hcAsData.ped_eg_sem ?? hcAsData.rn_eg ?? ped?.semanasGestacion, preserved.semanasGestacion),
    ped_parto: keep(hcAsData.ped_parto ?? ped?.tipoParto, preserved.ped_parto, 'ped_parto'),
    tipoParto: keep(hcAsData.ped_parto ?? hcAsData.rn_parto ?? ped?.tipoParto, preserved.tipoParto),
    ped_apgar: keep(hcAsData.ped_apgar ?? ped?.apgar, preserved.ped_apgar, 'ped_apgar'),
    apgar: keep(hcAsData.ped_apgar ?? ped?.apgar, preserved.apgar),
    silverman: keep(hcAsData.rn_silverman ?? ped?.silverman, preserved.silverman),
    ped_peso_nacer: keep(hcAsData.ped_peso_nacer ?? ped?.pesoNacer, preserved.ped_peso_nacer, 'ped_peso_nacer'),
    pesoNacer: keep(hcAsData.ped_peso_nacer ?? hcAsData.rn_peso ?? ped?.pesoNacer, preserved.pesoNacer),
    tallaNacer: keep(hcAsData.rn_talla ?? ped?.tallaNacer, preserved.tallaNacer),
    ped_perinatal_comp: keep(hcAsData.ped_perinatal_comp ?? ped?.complicacionesPerinatales, preserved.ped_perinatal_comp, 'ped_perinatal_comp'),
    complicacionesPerinatales: keep(hcAsData.ped_perinatal_comp ?? ped?.complicacionesPerinatales, preserved.complicacionesPerinatales),
    ped_alimentacion: keep(hcAsData.ped_alimentacion ?? ped?.alimentacion, preserved.ped_alimentacion, 'ped_alimentacion'),
    alimentacion: keep(hcAsData.ped_alimentacion ?? hcAsData.rn_lactancia ?? ped?.alimentacion, preserved.alimentacion),
    ped_ablactacion: keep(hcAsData.ped_ablactacion ?? ped?.ablactacion, preserved.ped_ablactacion, 'ped_ablactacion'),
    ped_vacunas: keep(hcAsData.ped_vacunas ?? ped?.vacunacion, preserved.ped_vacunas, 'ped_vacunas'),
    vacunacion: keep(hcAsData.ped_vacunas ?? ped?.vacunacion, preserved.vacunacion),
    ped_desarrollo: keep(hcAsData.ped_desarrollo ?? ped?.desarrolloPsicomotor, preserved.ped_desarrollo, 'ped_desarrollo'),
    desarrolloPsicomotor: keep(hcAsData.ped_desarrollo ?? ped?.desarrolloPsicomotor, preserved.desarrolloPsicomotor),
    ped_escuela: keep(hcAsData.ped_escuela ?? ped?.escolaridad, preserved.ped_escuela, 'ped_escuela'),

    // Documentos Cloud Storage
    identificacionScan: patient.identificacionScan,
    paseMedicoScan: patient.paseMedicoScan,
    notas_aclaratorias: preserved.notas_aclaratorias,
    cargos_servicios: Array.isArray(patient.finanzas?.cargos) && patient.finanzas.cargos.length > 0
      ? patient.finanzas.cargos.map((c) => ({
          id: c.id || `srv_${c.concepto}`,
          descripcion: c.concepto,
          precio: c.monto,
        }))
      : preserved.cargos_servicios,
  };

  return stripUndefined(result);
}

