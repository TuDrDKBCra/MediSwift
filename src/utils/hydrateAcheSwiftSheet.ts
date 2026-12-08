import type { Patient, SignosVitales } from '../types';
import type { NotaMedicaNom004 } from '../types/nom004';
import { parseNotaFromPatient } from '../types/nom004';
import { clinicalNameParts } from './pdfFormHelpers';
import { findCanonicalInsurerEntry } from '../constants/catalogs';

/**
 * Copia claves con valor útil. Cadenas vacías no pisan el destino.
 * Booleanos (checks de aparatos y sistemas) sí se copian, incluido false.
 */
export function overlayNonEmpty<T extends Record<string, unknown>>(
  base: T,
  overlay?: Record<string, unknown> | null,
): T {
  if (!overlay) return { ...base };
  const next: Record<string, unknown> = { ...base };
  for (const [key, value] of Object.entries(overlay)) {
    if (value === undefined || value === null) continue;
    if (typeof value === 'string' && value.trim() === '') continue;
    if (typeof value === 'string' && /^[-–—]$/.test(value.trim())) continue;
    next[key] = value;
  }
  return next as T;
}

export function firstNonEmpty(...vals: unknown[]): string {
  for (const value of vals) {
    if (value == null) continue;
    const text = typeof value === 'string' ? value.trim() : String(value).trim();
    if (text) return typeof value === 'string' ? value : text;
  }
  return '';
}

/** Guiones de placeholder de AcheSwift no son un signo vital. */
export function firstVitalText(...vals: unknown[]): string {
  for (const value of vals) {
    const text = firstNonEmpty(value);
    if (!text) continue;
    if (text === '-' || text === '—' || text === '–' || text === '.') continue;
    return text;
  }
  return '';
}

function foldNameToken(value: string): string {
  return value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
}

function nameTokens(value: string): string[] {
  return value.split(/\s+/).map((part) => part.trim()).filter(Boolean);
}

/**
 * El segundo nombre (u otra partícula de la ficha) no es motivo clínico.
 * Pasa cuando MediSwift arma la HC y un token de nombre cae en motivoConsulta.
 */
export function isPatientNameLeak(text: unknown, patient?: Patient | null): boolean {
  const raw = typeof text === 'string' ? text.trim() : text == null ? '' : String(text).trim();
  if (!raw || !patient) return false;
  const parts = clinicalNameParts(patient);
  const bag = [
    parts.nombres,
    parts.apellidoPaterno,
    parts.apellidoMaterno,
    parts.nombreCompleto,
    patient.primerNombre,
    patient.segundoNombre,
    patient.apellidoPaterno,
    patient.apellidoMaterno,
    patient.nombre,
  ]
    .flatMap((value) => nameTokens(String(value || '')))
    .map(foldNameToken)
    .filter(Boolean);
  const known = new Set(bag);
  if (known.size === 0) return false;
  const tokens = nameTokens(raw).map(foldNameToken);
  if (tokens.length === 0 || tokens.length > 4) return false;
  return tokens.every((token) => known.has(token));
}

export function firstClinicalText(patient: Patient | null | undefined, ...vals: unknown[]): string {
  for (const value of vals) {
    const text = firstNonEmpty(value);
    if (text && !isPatientNameLeak(text, patient)) return text;
  }
  return '';
}

/**
 * Nombres completos (primer + segundo) y Motivo sin fugas de ficha.
 * Se aplica al hidratar, al guardar y al pintar la hoja nativa.
 */
export function applyAcheSwiftIdentityGuards(
  data: Record<string, unknown>,
  patient: Patient | null | undefined,
  extraMotivo: unknown[] = [],
): Record<string, unknown> {
  const next: Record<string, unknown> = { ...data };
  if (patient) {
    const names = clinicalNameParts(patient);
    const sheetNombres = String(next.nombres || '').trim();
    if (
      names.nombres &&
      (!sheetNombres || foldNameToken(sheetNombres) === foldNameToken(names.nombreCompleto))
    ) {
      next.nombres = names.nombres;
    }
    if (names.apellidoPaterno && !String(next.apellido_paterno || '').trim()) {
      next.apellido_paterno = names.apellidoPaterno;
    }
    if (next.apellido_materno === undefined || next.apellido_materno === null) {
      next.apellido_materno = names.apellidoMaterno || '';
    }
    const derivedFull = [next.nombres, next.apellido_paterno, next.apellido_materno]
      .map((s) => String(s || '').trim())
      .filter(Boolean)
      .join(' ');
    next.nombre = derivedFull || names.nombreCompleto || '';
  }
  const motivo = firstClinicalText(
    patient,
    next.motivo,
    next.motivoConsulta,
    ...extraMotivo,
  );
  if (motivo) {
    next.motivo = motivo;
    next.motivoConsulta = motivo;
  } else {
    next.motivo = '';
    delete next.motivoConsulta;
  }
  return next;
}

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === 'object' ? (value as Record<string, unknown>) : {};
}

/** Ficha y siniestro: se conservan al abrir una nota nueva (NOM-004 5.10). */
export const ACHESWIFT_FICHA_KEYS = [
  'apellido_paterno',
  'apellido_materno',
  'nombres',
  'nombre',
  'expediente',
  'aseguradora',
  'fecha_hc',
  'fnac',
  'fechaNacimiento',
  'edad',
  'curp',
  'alergias_lista',
  'n_siniestro',
  'n_poliza',
  'n_reporte',
  'n_inciso',
  'fecha_ocurrido',
  'cinematica',
  'plan_tipo',
  'causa_atencion_chubb',
  'tipo_padecimiento',
  'referido',
  'cie10',
  'relacionado_otro',
  'relacionado_otro_cual',
  'cpt',
  'complicaciones',
  'incapacidad_tipo',
  'incapacidad_inicio',
  'incapacidad_termino',
  'terapias_inicio',
  'genero',
  'sexo',
  'tel',
  'direccion',
  'correo',
  'etnico',
  'origen',
  'ocupacion',
  'ecivil',
  'religion',
  'escolaridad',
  'hemotipo',
  'fuente',
  'servicio',
  'id',
  'folio',
] as const;

export function retainAcheSwiftFicha(
  data?: Record<string, unknown> | null,
): Record<string, unknown> {
  const src = asRecord(data);
  const next: Record<string, unknown> = {};
  for (const key of ACHESWIFT_FICHA_KEYS) {
    const value = src[key];
    if (value === undefined || value === null) continue;
    if (typeof value === 'string' && value.trim() === '') continue;
    if (typeof value === 'string' && /^[-–—]$/.test(value.trim())) continue;
    next[key] = value;
  }
  return next;
}

/**
 * Une signos de MediSwift (pestaña) con los de AcheSwift (hoja).
 * Un lado llena al otro; si ambos tienen valor, gana la pestaña de signos y luego la hoja abierta.
 */
export function mergePatientSignos(
  patient: Patient,
  nota?: NotaMedicaNom004 | null,
  prefer: 'sheet' | 'ms' = 'sheet',
): SignosVitales {
  const hc = nota || patient.historiaClinicaNom004;
  const as = overlayNonEmpty(asRecord(patient.acheSwift?.data), asRecord(hc?.acheSwiftData));
  const sv = patient.signosVitales || {};
  const soma = hc?.somatometria || {};
  const pick = (sheetVal: unknown, msVal: unknown) =>
    prefer === 'ms' ? firstVitalText(msVal, sheetVal) : firstVitalText(sheetVal, msVal);
  return {
    ta: pick(firstNonEmpty(as.pa, as.sv_ta), sv.ta),
    fc: pick(firstNonEmpty(as.fc, as.sv_fc), sv.fc),
    fr: pick(firstNonEmpty(as.fr, as.sv_fr), sv.fr),
    temp: pick(firstNonEmpty(as.temp, as.sv_temp), sv.temp),
    satO2: pick(firstNonEmpty(as.sato2, as.satO2, as.sv_sato2), sv.satO2),
    glucosa: pick(firstNonEmpty(as.glucosa, as.sv_glucosa, as.dxt), sv.glucosa),
    peso: pick(firstNonEmpty(as.peso, soma.peso), sv.peso),
    talla: pick(firstNonEmpty(as.talla, soma.talla), sv.talla),
    notasTriage: firstNonEmpty(sv.notasTriage),
  };
}

/** Claves AcheSwift de signos/somatometría para empujar lo capturado en MediSwift. */
export function acheSwiftVitalsFromSignos(sv: SignosVitales | null | undefined): Record<string, unknown> {
  const next: Record<string, unknown> = {};
  const ta = firstVitalText(sv?.ta);
  const fc = firstVitalText(sv?.fc);
  const fr = firstVitalText(sv?.fr);
  const temp = firstVitalText(sv?.temp);
  const sat = firstVitalText(sv?.satO2);
  const gluc = firstVitalText(sv?.glucosa);
  const peso = firstVitalText(sv?.peso);
  const talla = firstVitalText(sv?.talla);
  if (ta) {
    next.pa = ta;
    next.sv_ta = ta;
  }
  if (fc) {
    next.fc = fc;
    next.sv_fc = fc;
  }
  if (fr) {
    next.fr = fr;
    next.sv_fr = fr;
  }
  if (temp) {
    next.temp = temp;
    next.sv_temp = temp;
  }
  if (sat) {
    next.sato2 = sat;
    next.satO2 = sat;
    next.sv_sato2 = sat;
  }
  if (gluc) {
    next.glucosa = gluc;
    next.sv_glucosa = gluc;
  }
  if (peso) next.peso = peso;
  if (talla) next.talla = talla;
  return next;
}

function applyVitalsToAcheSwiftData(
  data: Record<string, unknown>,
  patient: Patient,
  nota?: NotaMedicaNom004 | null,
): Record<string, unknown> {
  const sv = mergePatientSignos({ ...patient, acheSwift: { data, rev: 0, savedAt: '', source: 'medi-swift' } }, nota);
  return overlayNonEmpty(data, acheSwiftVitalsFromSignos(sv));
}

/**
 * Payload canónico de la hoja: AcheSwift del paciente, con la nota abierta encima.
 * Las ediciones de la sesión ganan; los vacíos no borran lo ya capturado en AcheSwift.
 * Signos de MediSwift se copian a pa/fc/fr/temp/sato2/peso/talla si la hoja aún no los tiene.
 */
export function mergeAcheSwiftForSave(
  patient: Patient,
  nota: NotaMedicaNom004,
): Record<string, unknown> {
  const notaAs = asRecord(nota.acheSwiftData);
  const merged = overlayNonEmpty(asRecord(patient.acheSwift?.data), notaAs);
  if (notaAs.apellido_materno === '') merged.apellido_materno = '';
  if (notaAs.med_dom === '') merged.med_dom = '';
  if (notaAs.med_estab !== undefined) merged.med_estab = notaAs.med_estab;
  if (!String(merged.expediente || '').trim()) {
    const rawPtAseg = String(patient.aseguradora || patient.expediente || '').trim();
    if (rawPtAseg) {
      const matched = findCanonicalInsurerEntry(rawPtAseg);
      merged.expediente = matched ? matched.id : rawPtAseg;
    }
  }
  return applyAcheSwiftIdentityGuards(
    applyVitalsToAcheSwiftData(merged, patient, nota),
    patient,
    [nota.motivoConsulta, patient.mecanismo],
  );
}

/**
 * La hoja nativa lee el formulario AcheSwift (184 campos) y proyecta NOM-004.
 * Orden: ficha HIS → nota.acheSwiftData → patient.acheSwift.data.
 */
export function hydrateNotaFromAcheSwift(
  nota: NotaMedicaNom004,
  patient: Patient,
): NotaMedicaNom004 {
  const rawAs = overlayNonEmpty(asRecord(nota.acheSwiftData), asRecord(patient.acheSwift?.data));
  if (!String(rawAs.expediente || '').trim()) {
    const rawPtAseg = String(patient.aseguradora || patient.expediente || '').trim();
    if (rawPtAseg) {
      const matched = findCanonicalInsurerEntry(rawPtAseg);
      rawAs.expediente = matched ? matched.id : rawPtAseg;
    }
  }
  const as = applyAcheSwiftIdentityGuards(
    rawAs,
    patient,
    [nota.motivoConsulta, patient.mecanismo],
  );
  const motivo = firstNonEmpty(as.motivo);
  const withVitals = applyVitalsToAcheSwiftData(as, patient, nota);
  const sv = mergePatientSignos(
    { ...patient, acheSwift: { data: withVitals, rev: patient.acheSwift?.rev || 0, savedAt: patient.acheSwift?.savedAt || '', source: patient.acheSwift?.source || 'medi-swift' } },
    nota,
  );

  return {
    ...nota,
    motivoConsulta: motivo,
    somatometria: {
      ...(nota.somatometria || {}),
      peso: firstNonEmpty(sv.peso, nota.somatometria?.peso),
      talla: firstNonEmpty(sv.talla, nota.somatometria?.talla),
      imc: firstNonEmpty(withVitals.imc, nota.somatometria?.imc),
    },
    padecimientoActual: firstNonEmpty(
      as.padecimiento,
      as.padecimientoActual,
      as.padecimiento_informe,
      nota.padecimientoActual,
    ),
    exploracionFisica: firstNonEmpty(as.habitus, nota.exploracionFisica),
    diagnostico: firstNonEmpty(as.dx, nota.diagnostico),
    codigoCie10: firstNonEmpty(as.cie10, nota.codigoCie10),
    tratamientoPlan: firstNonEmpty(as.plan, nota.tratamientoPlan),
    pronostico: firstNonEmpty(as.pronostico, nota.pronostico),
    estudiosAuxiliares: firstNonEmpty(as.estudios, nota.estudiosAuxiliares),
    alergias: firstNonEmpty(as.alergias_lista, as.alergias, nota.alergias),
    antecedentesHeredofamiliares: firstNonEmpty(
      as.ahf_otros,
      nota.antecedentesHeredofamiliares,
    ),
    antecedentesPersonalesNoPatologicos: firstNonEmpty(
      as.apnp_otros,
      nota.antecedentesPersonalesNoPatologicos,
    ),
    antecedentesPersonalesPatologicos: firstNonEmpty(
      as.app_otros,
      nota.antecedentesPersonalesPatologicos,
    ),
    antecedentesGinecoObstetricos: firstNonEmpty(
      as.go_otros,
      nota.antecedentesGinecoObstetricos,
    ),
    interrogatorioAparatosSistemas: firstNonEmpty(
      as.ipas_otros,
      nota.interrogatorioAparatosSistemas,
    ),
    acheSwiftData: withVitals,
  };
}

export function parseNotaHydratedFromPatient(
  patient: Patient,
  legacyNota?: string,
): NotaMedicaNom004 {
  return hydrateNotaFromAcheSwift(
    parseNotaFromPatient(patient.historiaClinicaNom004, legacyNota),
    patient,
  );
}
