import type { Patient, SignosVitales, RecetaItem } from '../types.ts';
import type { ClinicalEvent } from '../types/clinical.ts';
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
  tutorTel?: string;
  tutor_tel?: string;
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
  satO2?: string;
  glucosa?: string;
  sv_glucosa?: string;
  peso?: string | number;
  talla?: string | number;
  imc?: string | number;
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
  plan_tratamiento?: string;
  plan?: string;
  tratamientoPlan?: string;

  // Receta Farmacológica
  receta?: Array<{ med?: string; medicamento?: string; ind?: string; indicacion?: string; cantidad?: number; medId?: string } | string> | string | RecetaItem[];
  receta_medica?: string;

  // Meta y Documentos Cloud Storage
  _doc_tipo?: string;
  tipo_documento?: string;
  ne_titulo?: string;
  ne_resumen?: string;
  ne_plan?: string;
  medico_nombre?: string;
  medico?: string;
  rev?: number;
  timestamp?: number;
  identificacionScan?: Patient['identificacionScan'];
  paseMedicoScan?: Patient['paseMedicoScan'];

  [key: string]: unknown;
}

export type ImportMatchReason = 'id' | 'name_dob' | 'name' | 'new';

/**
 * Sexo con mapa exacto (mismo mapa que AcheSwift `acheNormalizeSexo`).
 * {f, fem, femenino, mujer} → F; {m, masc, masculino, hombre} → M; lo demás → '' (se conserva lo que ya había).
 */
export function normalizeSexo(raw: unknown): 'M' | 'F' | '' {
  const s = String(raw ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim()
    .toLowerCase();
  if (['f', 'fem', 'femenino', 'mujer'].includes(s)) return 'F';
  if (['m', 'masc', 'masculino', 'hombre'].includes(s)) return 'M';
  return '';
}

/** Documentos de AcheSwift que son historia clínica (crean/actualizan la ficha del paciente). */
export const ACHE_HC_DOC_TIPOS = ['historia_clinica', 'historia_clinica_pediatrica', 'historia_clinica_rn'] as const;
/** Documentos cuyo campo viejo `expediente` era el folio (no la aseguradora). */
export const ACHE_FOLIO_FIELD_DOC_TIPOS = ['receta_medica', 'solicitud_laboratorio', 'solicitud_imagenologia'] as const;

export function isAcheHcDocTipo(docTipo?: unknown): boolean {
  const t = String(docTipo ?? '').trim();
  return !t || (ACHE_HC_DOC_TIPOS as readonly string[]).includes(t);
}

/**
 * Aseguradora capturada en AcheSwift. Usa `aseguradora`; el campo viejo `expediente` solo cuenta
 * como aseguradora en documentos donde era el selector de aseguradora (HC, interconsulta…), nunca
 * en receta/laboratorio/imagen, donde era el folio.
 */
export function acheAseguradoraFrom(asData: AcheSwiftFormData | null | undefined): string {
  if (!asData) return '';
  const aseg = String(asData.aseguradora ?? '').trim();
  if (aseg) return aseg;
  const legacy = String(asData.expediente ?? '').trim();
  if (legacy && !(ACHE_FOLIO_FIELD_DOC_TIPOS as readonly string[]).includes(String(asData._doc_tipo ?? ''))) {
    return legacy;
  }
  return '';
}

/** Tipo de documento AcheSwift de un doc de hc_pacientes_global (o de un formulario). */
export function acheDocTipoOf(raw: Record<string, unknown> | null | undefined): string {
  if (!raw) return '';
  const nested = (raw.data && typeof raw.data === 'object' ? (raw.data as Record<string, unknown>) : {}) as Record<string, unknown>;
  const t = String(nested._doc_tipo || raw._doc_tipo || '').trim();
  if (t) return t;
  const label = String(raw.tipo || '').trim().toLowerCase();
  if (!label || label.startsWith('hc')) return '';
  if (label.startsWith('nota')) return 'nota_evolucion';
  if (label.startsWith('interconsulta')) return 'interconsulta_medica';
  if (label.startsWith('resumen')) return 'resumen_medico';
  if (label.startsWith('labor')) return 'solicitud_laboratorio';
  if (label.startsWith('imagen')) return 'solicitud_imagenologia';
  if (label.startsWith('receta')) return 'receta_medica';
  if (label.startsWith('consent')) return 'consentimiento_informado';
  return label;
}

/**
 * true si el documento actualiza la ficha del paciente (HC o el propio expediente que escribe MediSwift).
 * Notas, solicitudes, recetas, consentimientos y resúmenes NO son pacientes: son eventos del paciente.
 */
export function isAchePatientDocument(raw: Record<string, unknown> | null | undefined): boolean {
  if (!raw) return false;
  if (raw.syncedFrom === 'medi-swift') return true;
  return isAcheHcDocTipo(acheDocTipoOf(raw));
}

/**
 * Folio del PACIENTE al que pertenece un doc de AcheSwift.
 * `folio` explícito (raíz o data); sin folio, solo una HC usa su propio id (así se creó el paciente).
 * Un documento que no es HC y no trae folio no tiene paciente → ''.
 */
export function resolveAchePatientId(docId: string, raw: Record<string, unknown>): { patientId: string; isPatientDoc: boolean } {
  const nested = (raw?.data && typeof raw.data === 'object' ? (raw.data as Record<string, unknown>) : {}) as Record<string, unknown>;
  const isPatientDoc = isAchePatientDocument(raw);
  const folio = String(raw?.folio || nested.folio || '').trim();
  if (folio) return { patientId: folio, isPatientDoc };
  return { patientId: isPatientDoc ? String(docId || '').trim() : '', isPatientDoc };
}

const ACHE_EVENT_TYPE: Record<string, ClinicalEvent['type']> = {
  nota_evolucion: 'nota_evolucion',
  solicitud_laboratorio: 'solicitud_laboratorio',
  solicitud_imagenologia: 'solicitud_radiologia',
  receta_medica: 'receta',
  consentimiento_informado: 'consentimiento',
};
const ACHE_EVENT_TITLE: Record<string, string> = {
  nota_evolucion: 'Nota de evolución',
  solicitud_laboratorio: 'Solicitud de laboratorio',
  solicitud_imagenologia: 'Solicitud de imagenología',
  receta_medica: 'Receta médica',
  consentimiento_informado: 'Consentimiento informado',
  interconsulta_medica: 'Solicitud de interconsulta',
  resumen_medico: 'Resumen médico',
};

/**
 * Registra un documento de AcheSwift que NO es HC (nota, solicitud, receta…) como evento del paciente.
 * No toca la ficha, la HC, la aseguradora, el sexo ni la estancia del paciente.
 * Si el mismo documento ya estaba registrado, actualiza ese evento (no lo duplica).
 */
export function attachAcheDocumentAsEvent(existing: Patient, asData: AcheSwiftFormData, acheDocId: string): Patient {
  const docTipo = String(asData._doc_tipo || '').trim() || 'otro';
  const rev = Number(asData.rev || 0) || undefined;
  const body = [
    asData.ne_resumen,
    asData.ne_plan,
    asData.lab_estudios,
    asData.img_estudios,
    asData.ic_motivo,
    asData.ic_resumen_clinico,
    asData.rm_texto,
    asData.ci_procedimiento,
    asData.dx || asData.diagnostico || asData.ne_dx || asData.ic_diagnostico,
  ]
    .map((v) => String(v ?? '').trim())
    .filter(Boolean)
    .join('\n')
    .slice(0, 4000);
  const prevEvents = existing.eventosClinicos ? [...existing.eventosClinicos] : [];
  const idx = prevEvents.findIndex((ev) => ev.acheDocId === acheDocId);
  if (idx >= 0) {
    const prev = prevEvents[idx];
    if (rev && prev.acheRev && rev <= prev.acheRev) return existing;
    prevEvents[idx] = { ...prev, body: body || prev.body, acheRev: rev ?? prev.acheRev };
    return { ...existing, eventosClinicos: prevEvents };
  }
  const ev = makeClinicalEvent({
    type: ACHE_EVENT_TYPE[docTipo] || 'otro',
    title: ACHE_EVENT_TITLE[docTipo] || 'Documento AcheSwift',
    body: body || undefined,
    createdBy: String(asData.med_nombre || asData.medico_nombre || asData.medico || '').trim() || undefined,
  });
  ev.acheDocId = acheDocId;
  ev.acheDocTipo = docTipo;
  if (rev) ev.acheRev = rev;
  return { ...existing, eventosClinicos: [...prevEvents, stripUndefined(ev)] };
}

/** Compara nombres sin acentos ni orden (Ache guarda «Paterno Materno Nombres», MediSwift puede invertirlo). */
export function samePersonName(a?: string | null, b?: string | null): boolean {
  const ta = normalizePersonName(a || '').split(' ').filter(Boolean);
  const tb = normalizePersonName(b || '').split(' ').filter(Boolean);
  if (!ta.length || !tb.length) return true; // sin nombre no hay con qué comparar
  const sa = new Set(ta);
  const sb = new Set(tb);
  const aInB = ta.every((t) => sb.has(t));
  const bInA = tb.every((t) => sa.has(t));
  return aInB || bInA;
}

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

/** Llave de agrupación al reconciliar HC de AcheSwift: nombre + fecha de nacimiento + folio (nunca solo nombre). */
export function acheReconcileBucketKey(nombre?: string, dob?: string | null, folio?: string | null): string {
  return `${nameDobKey(nombre, dob)}|${String(folio || '').trim()}`;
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
  /** false: no unir solo por nombre (dos pacientes distintos pueden llamarse igual). */
  allowNameOnly?: boolean;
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
  if (nameKey && opts.nameIndex && opts.allowNameOnly !== false) {
    const existing = opts.nameIndex.get(nameKey);
    if (existing) return { targetId: existing, reason: 'name' };
  }
  return { targetId: incomingId, reason: 'new' };
}

function attachAcheSwiftPayload(
  patient: Patient,
  asData: AcheSwiftFormData,
  source: NonNullable<Patient['acheSwift']>['source'],
): Patient {
  const prev = (patient.acheSwift?.data || {}) as Record<string, unknown>;
  const incoming = { ...asData } as Record<string, unknown>;
  const data: Record<string, unknown> = { ...prev };
  for (const [k, v] of Object.entries(incoming)) {
    if (v === undefined || v === null || v === '') continue;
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

function mergeNom004(incoming: NotaMedicaNom004, existing?: NotaMedicaNom004 | null): NotaMedicaNom004 {
  if (!existing) return incoming;
  const out: NotaMedicaNom004 = { ...existing };
  (Object.keys(incoming) as (keyof NotaMedicaNom004)[]).forEach((key) => {
    const val = incoming[key];
    if (typeof val === 'string' && val.trim()) {
      (out as unknown as Record<string, unknown>)[key] = val;
    } else if (val && typeof val === 'object' && !Array.isArray(val)) {
      (out as unknown as Record<string, unknown>)[key] = { ...((existing[key] as object) || {}), ...val };
    }
  });
  return out;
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
  if (asData.apnp_vivienda) apnpBits.push(`Vivienda: ${asData.apnp_vivienda}`);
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
  const exploracionFisica = efBits.join(' · ') || (asData.exploracionFisica as string) || (asData.exploracion_fisica as string) || '';

  // 7. Somatometría y Cálculo de IMC
  const pesoStr = asData.peso != null ? String(asData.peso) : '';
  const tallaStr = asData.talla != null ? String(asData.talla) : '';
  let imcStr = asData.imc != null ? String(asData.imc) : '';
  if (!imcStr && pesoStr && tallaStr) {
    const p = parseFloat(pesoStr);
    const t = parseFloat(tallaStr);
    if (p > 0 && t > 0) {
      const tm = t > 3 ? t / 100 : t;
      imcStr = (p / (tm * tm)).toFixed(2);
    }
  }
  const cinturaStr = (asData.cintura || asData.cintura_abd) != null ? String(asData.cintura || asData.cintura_abd) : '';
  const perimCefStr = (asData.perimetroCefalico || asData.perimetro_cefalico) != null ? String(asData.perimetroCefalico || asData.perimetro_cefalico) : '';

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
  const apgarVal = asData.apgar || (asData.apgar_1 != null || asData.apgar_5 != null ? `${asData.apgar_1 ?? '-'}/${asData.apgar_5 ?? '-'}` : undefined);
  const pedInfo: PediatricoInfo = {
    tutorNombre: (asData.tutorNombre || asData.tutor_nombre || asData.tutor) as string | undefined,
    tutorParentesco: (asData.tutorParentesco || asData.tutor_parentesco) as string | undefined,
    tutorTel: (asData.tutorTel || asData.tutor_tel) as string | undefined,
    gesta: asData.ped_gesta != null ? String(asData.ped_gesta) : undefined,
    cpn: asData.ped_cpn ? String(asData.ped_cpn) : undefined,
    semanasGestacion: (asData.semanasGestacion || asData.sdg || asData.semanas_gestacion) as string | undefined,
    tipoParto: (asData.tipoParto || asData.tipo_parto) as string | undefined,
    apgar: apgarVal as string | undefined,
    silverman: asData.silverman != null ? String(asData.silverman) : undefined,
    pesoNacer: (asData.pesoNacer || asData.peso_nacer) != null ? String(asData.pesoNacer || asData.peso_nacer) : undefined,
    tallaNacer: (asData.tallaNacer || asData.talla_nacer) != null ? String(asData.tallaNacer || asData.talla_nacer) : undefined,
    complicacionesPerinatales: (asData.complicacionesPerinatales || asData.complicaciones_perinatales) as string | undefined,
    alimentacion: (asData.alimentacion || asData.ped_alimentacion) as string | undefined,
    vacunacion: (asData.vacunacion || asData.ped_vacunacion) as string | undefined,
    desarrolloPsicomotor: (asData.desarrolloPsicomotor || asData.desarrollo_psicomotor) as string | undefined,
    ...(asData.pediatrico || {}),
  };

  const hasPedData = Object.values(pedInfo).some((v) => v !== undefined && String(v).trim().length > 0);
  const tipoModalidad = (asData.tipoModalidad as 'adulto' | 'pediatrico' | 'rn') || (hasPedData ? (asData.tipoModalidad || 'pediatrico') : 'adulto');

  const asStr = (v: unknown): string | undefined => {
    if (v == null) return undefined;
    const t = String(v).trim();
    return t ? t : undefined;
  };
  const siniestroRaw = stripUndefined<SiniestroAseguradoraInfo>({
    aseguradora: asStr(acheAseguradoraFrom(asData)),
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
    diagnostico: asData.diagnostico || asData.dx || '',
    codigoCie10: asData.cie10 || (asData.codigoCie10 as string) || '',
    pronostico: asData.pronostico || '',
    tratamientoPlan: asData.plan_tratamiento || asData.plan || (asData.tratamientoPlan as string) || '',
    tipoModalidad,
    pediatrico: hasPedData ? pedInfo : undefined,
    ...(siniestro ? { siniestro } : {}),
    ...(demograficos ? { demograficos } : {}),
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
  
  let edadNum = typeof asData.edad === 'number' ? asData.edad : parseInt(String(asData.edad || '0'), 10);
  if (isNaN(edadNum)) edadNum = existing?.edad || 0;

  const sexoVal: 'M' | 'F' | '' = normalizeSexo(asData.genero) || normalizeSexo(asData.sexo);

  const nom004 = acheSwiftToNom004(asData);
  const notaMedicaCompiled = compileNotaMedicaText(nom004);

  const existingSv = existing?.signosVitales || {};
  const signosVitales: SignosVitales = {
    ta: firstNonEmpty(asData.pa, asData.sv_ta, existingSv.ta),
    fc: firstNonEmpty(asData.fc, asData.sv_fc, existingSv.fc),
    fr: firstNonEmpty(asData.fr, asData.sv_fr, existingSv.fr),
    temp: firstNonEmpty(asData.temp, asData.sv_temp, existingSv.temp),
    satO2: firstNonEmpty(asData.sato2, asData.satO2, asData.sv_sato2, existingSv.satO2),
    glucosa: firstNonEmpty(asData.glucosa, asData.sv_glucosa, asData.dxt, existingSv.glucosa),
    peso: firstNonEmpty(asData.peso, existingSv.peso),
    talla: firstNonEmpty(asData.talla, existingSv.talla),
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
    finalNom004 = applyInformeToHc(mergeNom004(nom004, existing?.historiaClinicaNom004), fromInforme);
  }

  const finalNotaMedica =
    isAuxDoc && existing?.notaMedica && existing.historiaClinicaCompleta && !informeHasClinica
      ? existing.notaMedica
      : compileNotaMedicaText(finalNom004) || notaMedicaCompiled;

  // Determinar estado hospitalario y área
  const rawEstado = String(asData.estado || '').toLowerCase().trim();
  const rawArea = String(asData.area || '').toLowerCase().trim();
  const rawCama = String(asData.cama || '').trim();

  // El alta se revisa ANTES que la cama: una cama vieja no debe re-hospitalizar a un paciente dado de alta.
  const incomingAlta = rawEstado.includes('alta') || rawEstado.includes('egres');
  let resolvedEstado = existing?.estado || 'En consulta';
  if (incomingAlta) {
    resolvedEstado = 'Alta';
  } else if (existing?.estado === 'Alta' && !rawEstado.includes('hosp')) {
    resolvedEstado = 'Alta';
  } else if (rawCama || rawArea.includes('hosp') || rawEstado.includes('hosp')) {
    resolvedEstado = 'Hospitalizado';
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

  const resolvedDx = String(asData.dx || asData.diagnostico || finalNom004.diagnostico || existing?.diagnostico || '').trim();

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

  const isAlta = resolvedEstado === 'Alta';
  const stay = stayFlagsFromAcheSwift({
    existing,
    resolvedEstado,
    hasHospitalBedOrArea: !isAlta && (Boolean(rawCama) || rawArea.includes('hosp')),
  });
  // Cama: solo cambia si AcheSwift la manda; si la manda vacía se libera.
  const resolvedCama = 'cama' in asData ? rawCama : existing?.cama;
  const resolvedAseguradora = acheAseguradoraFrom(asData) || existing?.aseguradora || 'Particular';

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
    area: !isAlta && (rawCama || rawArea.includes('hosp')) ? 'Hospitalización' : (String(asData.area || '').trim() || existing?.area || 'Urgencias'),
    cama: resolvedCama,
    aseguradora: String(resolvedAseguradora),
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
  return attachAcheSwiftPayload(merged, asData, existing?.acheSwift ? 'ache-swift' : 'import');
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
  const preserved = { ...((patient.acheSwift?.data || {}) as AcheSwiftFormData) };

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
  const keep = (next: unknown, fallback: unknown) => {
    const s = next == null ? '' : String(next);
    if (s.trim()) return s;
    if (fallback == null || fallback === '') return s;
    return fallback as typeof s;
  };

  const result: AcheSwiftFormData = {
    ...preserved,
    id: String(patient.id || preserved.id || ''),
    folio: String(patient.id || preserved.folio || ''),
    nombre: String(patient.nombre || formatPatientFullName(patient) || preserved.nombre || ''),
    nombres: String(names.nombres || preserved.nombres || ''),
    apellido_paterno: String(names.paterno || preserved.apellido_paterno || ''),
    apellido_materno: String(names.materno || preserved.apellido_materno || ''),
    edad: patient.edad || preserved.edad,
    genero: patient.sexo === 'M' ? 'Masculino' : patient.sexo === 'F' ? 'Femenino' : String(preserved.genero || ''),
    sexo: patient.sexo || preserved.sexo || '',
    fnac: keep(patient.fechaNacimiento, preserved.fnac),
    fechaNacimiento: keep(patient.fechaNacimiento, preserved.fechaNacimiento),
    curp: keep(patient.curp, preserved.curp),
    ocupacion: keep(hc.demograficos?.ocupacion || patient.ocupacion, preserved.ocupacion),
    tel: keep(hc.demograficos?.tel || patient.telefono, preserved.tel),
    direccion: keep(hc.demograficos?.direccion || patient.direccion, preserved.direccion),
    correo: keep(hc.demograficos?.correo, preserved.correo),
    aseguradora: keep(patient.aseguradora, acheAseguradoraFrom(preserved) || 'Particular'),
    // Estancia explícita para que AcheSwift no la adivine (cama vacía = sin cama).
    estado: String(patient.estado || ''),
    cama: String(patient.cama || patient.camaLabel || ''),
    area: String(patient.area || ''),
    n_poliza: keep(hc.siniestro?.nPoliza || patient.poliza, preserved.n_poliza),
    n_siniestro: keep(hc.siniestro?.nSiniestro || patient.siniestro, preserved.n_siniestro),
    n_reporte: keep(hc.siniestro?.nReporte, preserved.n_reporte),
    n_inciso: keep(hc.siniestro?.nInciso, preserved.n_inciso),
    fecha_ocurrido: keep(hc.siniestro?.fechaOcurrido, preserved.fecha_ocurrido),
    cinematica: keep(hc.siniestro?.cinematica || patient.mecanismo, preserved.cinematica),
    plan_tipo: keep(hc.siniestro?.planTipo, preserved.plan_tipo),
    causa_atencion_chubb: keep(hc.siniestro?.causaAtencion, preserved.causa_atencion_chubb),
    tipo_padecimiento: keep(hc.siniestro?.tipoPadecimiento, preserved.tipo_padecimiento),
    referido: keep(hc.siniestro?.referido, preserved.referido),
    relacionado_otro: keep(hc.siniestro?.relacionadoOtro, preserved.relacionado_otro),
    relacionado_otro_cual: keep(hc.siniestro?.relacionadoOtroCual, preserved.relacionado_otro_cual),
    cpt: keep(hc.siniestro?.cpt, preserved.cpt),
    complicaciones: keep(hc.siniestro?.complicaciones, preserved.complicaciones),
    incapacidad_tipo: keep(hc.siniestro?.incapacidadTipo, preserved.incapacidad_tipo),
    incapacidad_inicio: keep(hc.siniestro?.incapacidadInicio, preserved.incapacidad_inicio),
    incapacidad_termino: keep(hc.siniestro?.incapacidadTermino, preserved.incapacidad_termino),
    terapias_inicio: keep(hc.siniestro?.terapiasInicio, preserved.terapias_inicio),
    fecha_hc: patient.fechaIngreso ? String(patient.fechaIngreso).slice(0, 10) : localDateISO(),

    ...acheSwiftVitalsFromSignos(sv),
    pa: keep(sv.ta, preserved.pa || preserved.sv_ta),
    sv_ta: keep(sv.ta, preserved.sv_ta),
    fc: keep(sv.fc, preserved.fc || preserved.sv_fc),
    sv_fc: keep(sv.fc, preserved.sv_fc),
    fr: keep(sv.fr, preserved.fr || preserved.sv_fr),
    sv_fr: keep(sv.fr, preserved.sv_fr),
    temp: keep(sv.temp, preserved.temp || preserved.sv_temp),
    sv_temp: keep(sv.temp, preserved.sv_temp),
    sato2: keep(sv.satO2, preserved.sato2 || preserved.sv_sato2),
    satO2: keep(sv.satO2, preserved.satO2),
    sv_sato2: keep(sv.satO2, preserved.sv_sato2),
    glucosa: keep(sv.glucosa, preserved.glucosa || preserved.sv_glucosa),
    sv_glucosa: keep(sv.glucosa, preserved.sv_glucosa),
    peso: keep(sv.peso || hc.somatometria?.peso, preserved.peso),
    talla: keep(sv.talla || hc.somatometria?.talla, preserved.talla),
    imc: keep(hc.somatometria?.imc, preserved.imc),
    cintura: keep(hc.somatometria?.cintura, preserved.cintura),
    perimetroCefalico: keep(hc.somatometria?.perimetroCefalico, preserved.perimetroCefalico),

    motivo: firstClinicalText(
      patient,
      hc.motivoConsulta,
      preserved.motivo,
      preserved.motivoConsulta,
      patient.mecanismo,
    ),
    motivoConsulta: firstClinicalText(
      patient,
      hc.motivoConsulta,
      preserved.motivoConsulta,
      preserved.motivo,
      patient.mecanismo,
    ),
    padecimiento: keep(hc.padecimientoActual, preserved.padecimiento || preserved.padecimientoActual),
    padecimientoActual: keep(hc.padecimientoActual, preserved.padecimientoActual),
    padecimiento_informe: keep(hc.padecimientoActual, preserved.padecimiento_informe),
    ahf_otros: keep(hc.antecedentesHeredofamiliares, preserved.ahf_otros),
    antecedentesHeredofamiliares: keep(hc.antecedentesHeredofamiliares, preserved.antecedentesHeredofamiliares),
    apnp_otros: keep(hc.antecedentesPersonalesNoPatologicos, preserved.apnp_otros),
    antecedentesPersonalesNoPatologicos: keep(hc.antecedentesPersonalesNoPatologicos, preserved.antecedentesPersonalesNoPatologicos),
    app_otros: keep(hc.antecedentesPersonalesPatologicos, preserved.app_otros),
    antecedentesPersonalesPatologicos: keep(hc.antecedentesPersonalesPatologicos, preserved.antecedentesPersonalesPatologicos),
    alergias_lista: keep(hc.alergias, preserved.alergias_lista || preserved.alergias),
    alergias: keep(hc.alergias, preserved.alergias),
    antecedentesGinecoObstetricos: keep(hc.antecedentesGinecoObstetricos, preserved.antecedentesGinecoObstetricos),
    ago: keep(hc.antecedentesGinecoObstetricos, preserved.ago),
    interrogatorio: keep(hc.interrogatorioAparatosSistemas, preserved.interrogatorio),
    interrogatorioAparatosSistemas: keep(hc.interrogatorioAparatosSistemas, preserved.interrogatorioAparatosSistemas),
    habitus: keep(hc.efStructured?.habitus, preserved.habitus),
    ef_piel: keep(hc.exploracionFisica, preserved.ef_piel),
    exploracionFisica: keep(hc.exploracionFisica, preserved.exploracionFisica),
    estudios: keep(hc.estudiosAuxiliares, preserved.estudios),
    estudiosAuxiliares: keep(hc.estudiosAuxiliares, preserved.estudiosAuxiliares),
    diagnostico: keep(hc.diagnostico || patient.diagnostico, preserved.diagnostico),
    cie10: keep(hc.codigoCie10, preserved.cie10),
    codigoCie10: keep(hc.codigoCie10, preserved.codigoCie10),
    pronostico: keep(hc.pronostico, preserved.pronostico),
    plan_tratamiento: keep(hc.tratamientoPlan, preserved.plan_tratamiento),
    plan: keep(hc.tratamientoPlan, preserved.plan),
    tratamientoPlan: keep(hc.tratamientoPlan, preserved.tratamientoPlan),
    receta: recetaAs || preserved.receta,

    // Sección 14: Médico tratante (paridad con AcheSwift)
    med_firmante_id: keep(hc.acheSwiftData?.med_firmante_id, preserved.med_firmante_id),
    med_nombre: keep(hc.acheSwiftData?.med_nombre || patient.medicoAtencion || patient.medicoTratante, preserved.med_nombre),
    med_cedula: keep(hc.acheSwiftData?.med_cedula, preserved.med_cedula),
    med_universidad: keep(hc.acheSwiftData?.med_universidad, preserved.med_universidad),
    med_caracter: keep(hc.acheSwiftData?.med_caracter, preserved.med_caracter),
    med_firma: keep(hc.acheSwiftData?.med_firma, preserved.med_firma),
    med_fecha: keep(hc.acheSwiftData?.med_fecha, preserved.med_fecha),
    med_estab: keep(hc.acheSwiftData?.med_estab, preserved.med_estab),
    med_dom: keep(hc.acheSwiftData?.med_dom, preserved.med_dom),

    // Pediátrico / RN
    tipoModalidad: hc.tipoModalidad,
    tutorNombre: ped?.tutorNombre,
    tutorParentesco: ped?.tutorParentesco,
    tutorTel: ped?.tutorTel,
    ped_gesta: keep(ped?.gesta, preserved.ped_gesta),
    ped_cpn: keep(ped?.cpn, preserved.ped_cpn),
    semanasGestacion: ped?.semanasGestacion,
    tipoParto: ped?.tipoParto,
    apgar: ped?.apgar,
    silverman: ped?.silverman,
    pesoNacer: ped?.pesoNacer,
    tallaNacer: ped?.tallaNacer,
    complicacionesPerinatales: ped?.complicacionesPerinatales,
    alimentacion: ped?.alimentacion,
    vacunacion: ped?.vacunacion,
    desarrolloPsicomotor: ped?.desarrolloPsicomotor,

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

  // `expediente` ya no se usa como aseguradora: nunca se manda desde la aseguradora.
  delete result.expediente;
  return stripUndefined(result);
}

