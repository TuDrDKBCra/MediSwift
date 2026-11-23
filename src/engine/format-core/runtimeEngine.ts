/**
 * Motor en Tiempo de Ejecución format-core (NOM-004-SSA3-2012 & NOM-024-SSA3-2012)
 * Pipeline estricto de captura clínica:
 * 1. Normalización clínica (PA, edad, IMC, reglas de género M).
 * 2. Bindings protegidos con applyAcheSwiftIdentityGuards.
 * 3. Expansión de macros clínicos.
 * 4. Autollenado negativo no destructivo.
 * 5. Resguardo automático de claves no mapeadas dentro de orphanedValues.
 */

import type {
  ClinicalDocumentRecord,
  FieldProvenanceSource,
  FormatResolvedSchema,
  MasterSchema,
} from './types';
import type { Patient } from '../../types';
import { applyAcheSwiftIdentityGuards } from '../../utils/hydrateAcheSwiftSheet';

/** Catálogo de abreviaturas y macros clínicos expandibles */
export const CLINICAL_MACROS: Record<string, string> = {
  '.norm': 'Sin alteraciones evidentes',
  '.cp': 'Campos pulmonares bien ventilados, murmullo vesicular presente sin estertores ni sibilancias',
  '.neg': 'Interrogados y negados',
  '.ref': 'Reflejos osteotendinosos presentes y simétricos',
  '.abd': 'Abdomen blando, depresible, no doloroso a la palpación, sin visceromegalias ni irritación peritoneal',
  '.neuro': 'Consciente, orientado en sus tres esferas, funciones mentales superiores íntegras, sin déficit focal',
  '.taq': 'Ruidos cardiacos rítmicos de buen tono e intensidad, con presencia de taquicardia',
  '.euf': 'Paciente eufórico, orientado',
  '.alerta': 'Paciente consciente, alerta y cooperador al interrogatorio',
  '.habitus': 'Edad aparente concuerda con la cronológica, íntegro, bien conformado, marcha normal',
  '.sv': 'Signos vitales dentro de parámetros normales',
  '.diab': 'Monitoreo glucémico, control metabólico estricto y apego terapéutico',
  '.hiper': 'Monitoreo de tensión arterial, restricción de sodio y apego a tratamiento antihipertensivo',
  '.orl': 'Faringe no hiperémica, amígdalas sin exudado, conductos auditivos permeables, membranas timpánicas íntegras',
  '.ext': 'Extremidades íntegras, simétricas, arcos de movilidad conservados, pulsos periféricos presentes',
};

/** Claves gineco-obstétricas de AcheSwift (Section07GinecoObstetricos) */
export const ACHESWIFT_GYNECO_KEYS = [
  'go_menarca',
  'go_ciclos',
  'go_fum',
  'go_ivsa',
  'go_g',
  'go_p',
  'go_c',
  'go_a',
  'go_ect',
  'go_parejas',
  'go_mac',
  'go_meno',
  'go_pap',
  'go_pap_res',
  'go_emb',
  'go_fpp',
  'go_otros',
] as const;

/** Normaliza la Presión Arterial (ej. '12080' -> '120/80', '13085' -> '130/85', '110 70' -> '110/70') */
export function normalizeBloodPressure(raw: unknown): string {
  if (typeof raw !== 'string') return typeof raw === 'number' ? String(raw) : '';
  const trimmed = raw.trim();
  if (!trimmed) return '';

  // Formato ya con diagonal estándar: '120/80', ' 120 / 80 '
  if (trimmed.includes('/')) {
    const parts = trimmed.split('/').map((s) => s.trim());
    if (parts.length === 2 && parts[0] && parts[1]) {
      return `${parts[0]}/${parts[1]}`;
    }
    return trimmed;
  }

  // Dígitos continuos sin separador (ej. 12080 -> 120/80, 11070 -> 110/70, 9060 -> 90/60)
  const digitsOnly = trimmed.replace(/\D/g, '');
  if (digitsOnly.length === 4) {
    // 12 80 o 90 60 -> sistólica de 2 o 3 dígitos:
    // Si inicia en 9 o menos: 90/60; si inicia con 12: 120/80 no aplica para 4 dígitos a menos que sea 90/60
    if (/^[1-2][0-9]{3}$/.test(digitsOnly)) {
      // Ej. 1280 podría ser 120/80 mal digitado o 120/80? Normal: 3 dígitos sistólica y 2 diastólica son 5 dígitos
      // Pero 9060 es 90/60
      if (digitsOnly.startsWith('90') || digitsOnly.startsWith('80') || digitsOnly.startsWith('70')) {
        return `${digitsOnly.slice(0, 2)}/${digitsOnly.slice(2)}`;
      }
    }
  } else if (digitsOnly.length === 5) {
    // 12080 -> 120 / 80, 13085 -> 130 / 85, 11070 -> 110 / 70
    return `${digitsOnly.slice(0, 3)}/${digitsOnly.slice(3)}`;
  } else if (digitsOnly.length === 6) {
    // 120100 -> 120 / 100
    return `${digitsOnly.slice(0, 3)}/${digitsOnly.slice(3)}`;
  }

  // Separación por espacio: '120 80'
  const spaceParts = trimmed.split(/\s+/).filter(Boolean);
  if (spaceParts.length === 2 && /^\d+$/.test(spaceParts[0]) && /^\d+$/.test(spaceParts[1])) {
    return `${spaceParts[0]}/${spaceParts[1]}`;
  }

  return trimmed;
}

/** Calcula la edad en años cumplidos a partir de una fecha de nacimiento (YYYY-MM-DD o ISO) */
export function calculateAge(fnac: unknown): number | undefined {
  if (!fnac) return undefined;
  const str = String(fnac).trim();
  if (!str) return undefined;

  const birthDate = new Date(str.includes('T') ? str : `${str}T00:00:00`);
  if (isNaN(birthDate.getTime())) return undefined;

  const today = new Date();
  let age = today.getFullYear() - birthDate.getFullYear();
  const m = today.getMonth() - birthDate.getMonth();
  if (m < 0 || (m === 0 && today.getDate() < birthDate.getDate())) {
    age--;
  }
  return age >= 0 ? age : 0;
}

/** Calcula el IMC redondeado a 1 decimal a partir de peso (kg) y talla (m o cm) */
export function calculateImc(peso: unknown, talla: unknown): number | undefined {
  const p = typeof peso === 'number' ? peso : parseFloat(String(peso || '').replace(/[^\d.]/g, ''));
  const tRaw = typeof talla === 'number' ? talla : parseFloat(String(talla || '').replace(/[^\d.]/g, ''));

  if (!p || !tRaw || isNaN(p) || isNaN(tRaw) || p <= 0 || tRaw <= 0) {
    return undefined;
  }

  // Si talla > 30 asumimos que está en centímetros (ej. 170 cm -> 1.70 m)
  const tMetros = tRaw > 30 ? tRaw / 100 : tRaw;
  if (tMetros <= 0) return undefined;

  const rawImc = p / (tMetros * tMetros);
  if (isNaN(rawImc) || !isFinite(rawImc) || rawImc <= 0 || rawImc > 200) {
    return undefined;
  }

  return Math.round(rawImc * 10) / 10;
}

/** Determina si un valor representa género masculino */
export function isMaleGender(val: unknown): boolean {
  if (!val) return false;
  const s = String(val).trim().toUpperCase();
  return s === 'M' || s === 'MASCULINO' || s === 'HOMBRE' || s === 'MALE';
}

/** Expande macros clínicos si el texto contiene atajos tipo .cp, .norm, etc. */
export function expandClinicalMacros(text: string): { expandedText: string; hasExpanded: boolean } {
  if (!text || typeof text !== 'string') {
    return { expandedText: text, hasExpanded: false };
  }

  let result = text;
  let hasExpanded = false;

  // Coincidencia exacta de atajo: '.norm'
  const trimmed = text.trim().toLowerCase();
  if (CLINICAL_MACROS[trimmed]) {
    return { expandedText: CLINICAL_MACROS[trimmed], hasExpanded: true };
  }

  // Reemplazo de macros embebidos dentro de la cadena: '.cp', '.neuro'
  for (const [shortcut, replacement] of Object.entries(CLINICAL_MACROS)) {
    // Busca el shortcut como palabra completa o al inicio/fin
    const regex = new RegExp(`(^|\\s)${shortcut.replace('.', '\\.')}(?=$|\\s|[.,;])`, 'gi');
    if (regex.test(result)) {
      result = result.replace(regex, `$1${replacement}`);
      hasExpanded = true;
    }
  }

  return { expandedText: result, hasExpanded };
}

export interface ApplyChangeOptions {
  patient?: Patient | null;
  schema?: FormatResolvedSchema | MasterSchema | null;
  actor?: { uid: string; name: string };
  triggerNegativeAutofill?: boolean;
}

/**
 * Aplica una modificación atómica sobre el estado del documento clínico
 * respetando el orden inquebrantable de 5 pasos:
 * 1. Normalización clínica
 * 2. Bindings protegidos con applyAcheSwiftIdentityGuards
 * 3. Expansión de macros clínicos
 * 4. Autollenado negativo no destructivo
 * 5. Resguardo automático de claves no mapeadas dentro de orphanedValues
 */
export function applyChange(
  docState: ClinicalDocumentRecord,
  fieldKey: string,
  value: unknown,
  src: FieldProvenanceSource = 'input',
  options?: ApplyChangeOptions,
): ClinicalDocumentRecord {
  const nextValues: Record<string, unknown> = { ...docState.values };
  const nextOrphaned: Record<string, unknown> = { ...(docState.orphanedValues || {}) };
  const nextProvenance = { ...(docState.provenance || {}) };
  const previousValue = nextValues[fieldKey] ?? nextOrphaned[fieldKey];
  let finalSource = src;

  // --------------------------------------------------------------------------
  // PASO 1: Normalización clínica
  // --------------------------------------------------------------------------
  let normalizedValue = value;

  // 1.1 Presión arterial (pa, sv_ta, ta)
  if (fieldKey === 'pa' || fieldKey === 'sv_ta' || fieldKey === 'ta') {
    normalizedValue = normalizeBloodPressure(value);
  }

  // 1.2 Cálculo automático de edad si cambia la fecha de nacimiento (fnac, fechaNacimiento)
  if (fieldKey === 'fnac' || fieldKey === 'fechaNacimiento') {
    const calculatedAge = calculateAge(value);
    if (calculatedAge !== undefined) {
      const prevEdad = nextValues.edad;
      nextValues.edad = calculatedAge;
      nextProvenance.edad = {
        src: 'binding',
        at: new Date().toISOString(),
        byUid: options?.actor?.uid,
        byName: options?.actor?.name,
        previousVal: prevEdad,
      };
    }
  }

  // 1.3 Cálculo automático de IMC si cambia peso o talla
  if (fieldKey === 'peso' || fieldKey === 'talla') {
    const pesoVal = fieldKey === 'peso' ? normalizedValue : nextValues.peso;
    const tallaVal = fieldKey === 'talla' ? normalizedValue : nextValues.talla;
    const calculatedImc = calculateImc(pesoVal, tallaVal);
    if (calculatedImc !== undefined) {
      const prevImc = nextValues.imc;
      nextValues.imc = calculatedImc;
      nextProvenance.imc = {
        src: 'binding',
        at: new Date().toISOString(),
        byUid: options?.actor?.uid,
        byName: options?.actor?.name,
        previousVal: prevImc,
      };
    }
  }

  // 1.4 Reglas de género masculino: go_* = 'No aplica' sin borrar datos capturados
  const currentGender = nextValues.genero || nextValues.sexo || options?.patient?.genero || options?.patient?.sexo;
  const isMale = isMaleGender(fieldKey === 'genero' || fieldKey === 'sexo' ? normalizedValue : currentGender);

  if (isMale) {
    if (fieldKey.startsWith('go_')) {
      // Si el campo gineco-obstétrico está vacío, se fija en 'No aplica'
      const valStr = String(normalizedValue || '').trim();
      if (!valStr) {
        normalizedValue = 'No aplica';
      }
      // Si ya contiene un valor capturado diferente de vacío, NO se sobreescribe ni se borra
    } else if (fieldKey === 'genero' || fieldKey === 'sexo') {
      // Al cambiar género a masculino, establecer 'No aplica' en los go_* que estén vacíos
      for (const gynKey of ACHESWIFT_GYNECO_KEYS) {
        const existingVal = String(nextValues[gynKey] || '').trim();
        if (!existingVal) {
          nextValues[gynKey] = 'No aplica';
          nextProvenance[gynKey] = {
            src: 'binding',
            at: new Date().toISOString(),
            byUid: options?.actor?.uid,
            byName: options?.actor?.name,
            previousVal: existingVal,
          };
        }
      }
    }
  }

  // --------------------------------------------------------------------------
  // PASO 2: Bindings protegidos con applyAcheSwiftIdentityGuards
  // --------------------------------------------------------------------------
  const identityFields = [
    'nombres',
    'apellido_paterno',
    'apellido_materno',
    'nombre',
    'motivo',
    'motivoConsulta',
  ];
  if (options?.patient || identityFields.includes(fieldKey)) {
    const guardedTemp: Record<string, unknown> = {
      ...nextValues,
      [fieldKey]: normalizedValue,
    };
    const guarded = applyAcheSwiftIdentityGuards(
      guardedTemp,
      options?.patient,
      [guardedTemp.motivoConsulta, guardedTemp.motivo].filter(Boolean),
    );
    // Extraer el valor correspondiente normalizado por los guards
    if (guarded[fieldKey] !== undefined) {
      normalizedValue = guarded[fieldKey];
    }
    // Si los guards calcularon nombre completo derivado, sincronizarlo
    if (guarded.nombre && guarded.nombre !== nextValues.nombre) {
      nextValues.nombre = guarded.nombre;
    }
  }

  // --------------------------------------------------------------------------
  // PASO 3: Expansión de macros clínicos
  // --------------------------------------------------------------------------
  if (typeof normalizedValue === 'string') {
    const macroRes = expandClinicalMacros(normalizedValue);
    if (macroRes.hasExpanded) {
      normalizedValue = macroRes.expandedText;
      if (finalSource === 'input') {
        finalSource = 'macro';
      }
    }
  }

  // --------------------------------------------------------------------------
  // PASO 4: Autollenado negativo no destructivo
  // --------------------------------------------------------------------------
  if (src === 'neg_autofill' || options?.triggerNegativeAutofill) {
    applyNegativeAutofillInPlace(nextValues, nextProvenance, options?.actor);
  }

  // --------------------------------------------------------------------------
  // PASO 5: Resguardo automático de cualquier clave no mapeada en orphanedValues
  // --------------------------------------------------------------------------
  const schema = options?.schema;
  let isFieldKnown = true;

  if (schema && Array.isArray(schema.fields) && schema.fields.length > 0) {
    isFieldKnown = schema.fields.some((f) => f.id === fieldKey);
  }

  if (isFieldKnown) {
    nextValues[fieldKey] = normalizedValue;
    // Si estaba previamente en orphanedValues por falta de esquema previo, limpiarlo de orphaned
    if (fieldKey in nextOrphaned) {
      delete nextOrphaned[fieldKey];
    }
  } else {
    // Clave huérfana o de extensión desconocida: se resguarda intacta en orphanedValues
    nextOrphaned[fieldKey] = normalizedValue;
  }

  // Registro de procedencia NOM-024 / NOM-004
  nextProvenance[fieldKey] = {
    src: finalSource,
    byUid: options?.actor?.uid,
    byName: options?.actor?.name,
    at: new Date().toISOString(),
    previousVal: previousValue,
  };

  return {
    ...docState,
    values: nextValues,
    orphanedValues: nextOrphaned,
    provenance: nextProvenance,
    updatedAt: new Date().toISOString(),
  };
}

/**
 * Autollenado negativo no destructivo en el objeto de valores.
 * Rellena exclusivamente antecedentes y sistemas (IPAS) que estén vacíos,
 * sin fabricar motivo de consulta, exploración física, diagnósticos ni plan.
 */
function applyNegativeAutofillInPlace(
  values: Record<string, unknown>,
  provenance: Record<string, import('./types').FieldProvenance>,
  actor?: { uid: string; name: string },
): void {
  const fillIfEmpty = (key: string, text: string) => {
    const current = values[key];
    if (current === undefined || current === null || String(current).trim() === '') {
      values[key] = text;
      provenance[key] = {
        src: 'neg_autofill',
        byUid: actor?.uid,
        byName: actor?.name,
        at: new Date().toISOString(),
        previousVal: current,
      };
    }
  };

  // 4. Antecedentes Heredofamiliares (AHF)
  for (const k of [
    'ahf_dm', 'ahf_hta', 'ahf_cardio', 'ahf_tiroides', 'ahf_ca',
    'ahf_nefro', 'ahf_mental', 'ahf_tb', 'ahf_asma',
  ]) {
    fillIfEmpty(k, 'Negado');
  }
  fillIfEmpty('ahf_otros', 'Interrogados y negados');

  // 5. Antecedentes Personales No Patológicos (APNP — solo toxicomanías/otros negativos)
  fillIfEmpty('apnp_tabaco', 'Negado');
  fillIfEmpty('apnp_alcohol', 'Negado');
  fillIfEmpty('apnp_drogas', 'Negado');
  fillIfEmpty('apnp_otros', 'Interrogados y negados');

  // 6. Antecedentes Personales Patológicos (APP)
  for (const k of [
    'app_cirugias', 'app_hosp', 'app_dm', 'app_hta', 'app_tiroides',
    'app_ca', 'app_alergias', 'app_trauma', 'app_transf', 'app_infec', 'app_meds',
  ]) {
    fillIfEmpty(k, 'Negado');
  }
  fillIfEmpty('app_otros', 'Interrogados y negados');

  // 8. Interrogatorio por Aparatos y Sistemas (IPAS — claves reales *_det)
  fillIfEmpty('dig_det', 'Interrogado y negado');
  fillIfEmpty('resp_det', 'Interrogado y negado');
  fillIfEmpty('cv_det', 'Interrogado y negado');
  fillIfEmpty('gu_det', 'Interrogado y negado');
  fillIfEmpty('sn_det', 'Interrogado y negado');
  fillIfEmpty('me_det', 'Interrogado y negado');
  fillIfEmpty('en_det', 'Interrogado y negado');
  fillIfEmpty('piel_det', 'Interrogado y negado');
  fillIfEmpty('hem_det', 'Interrogado y negado');
}

/** Ejecuta autollenado negativo sobre un documento completo de forma inmutable */
export function applyNegativeAutofill(
  docState: ClinicalDocumentRecord,
  actor?: { uid: string; name: string },
): ClinicalDocumentRecord {
  const nextValues = { ...docState.values };
  const nextProvenance = { ...(docState.provenance || {}) };
  applyNegativeAutofillInPlace(nextValues, nextProvenance, actor);

  return {
    ...docState,
    values: nextValues,
    provenance: nextProvenance,
    updatedAt: new Date().toISOString(),
  };
}

export interface CreateInitialDocumentParams {
  id: string;
  patientId: string;
  institutionId: string;
  formatId: string;
  schemaVersion: number;
  resolvedSchemaHash: string;
  createdBy: { uid: string; name: string };
  initialValues?: Record<string, unknown>;
  patient?: Patient | null;
}

/**
 * Genera un nuevo registro de documento clínico vacío inicializado con
 * metadatos y valores por defecto.
 */
export function createInitialClinicalDocument(
  params: CreateInitialDocumentParams,
): ClinicalDocumentRecord {
  const now = new Date().toISOString();
  let baseDoc: ClinicalDocumentRecord = {
    id: params.id,
    patientId: params.patientId,
    institutionId: params.institutionId,
    formatId: params.formatId,
    schemaVersion: params.schemaVersion,
    resolvedSchemaHash: params.resolvedSchemaHash,
    values: {},
    orphanedValues: {},
    provenance: {},
    createdAt: now,
    updatedAt: now,
    createdByUid: params.createdBy.uid,
    createdByName: params.createdBy.name,
    status: 'draft',
    locked: false,
  };

  if (params.initialValues) {
    for (const [key, val] of Object.entries(params.initialValues)) {
      baseDoc = applyChange(baseDoc, key, val, 'binding', {
        patient: params.patient,
        actor: params.createdBy,
      });
    }
  }

  return baseDoc;
}
