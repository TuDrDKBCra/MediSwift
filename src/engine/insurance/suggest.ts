import { listCanonicalFields, type CanonicalField } from './canonical.ts';
import type { MappingOrigin } from './schema.ts';

/** Entrada: solo ESTRUCTURA del formato (nunca datos de pacientes). */
export interface SuggestInput {
  id: string;
  pdfField?: string;
  label?: string;
  kind?: string;
  maxLen?: number;
}

export interface Suggestion {
  fieldId: string;
  key: string | null;
  confidence: number;
  origin: MappingOrigin;
  reason: string;
}

export const AUTO_SELECT_THRESHOLD = 0.85;

export function normalizeText(raw: string): string {
  return String(raw || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

function levenshtein(a: string, b: string): number {
  if (a === b) return 0;
  if (!a.length) return b.length;
  if (!b.length) return a.length;
  const row = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i += 1) {
    let prev = i - 1;
    row[0] = i;
    for (let j = 1; j <= b.length; j += 1) {
      const cur = row[j];
      row[j] = Math.min(row[j] + 1, row[j - 1] + 1, prev + (a[i - 1] === b[j - 1] ? 0 : 1));
      prev = cur;
    }
  }
  return row[b.length];
}

function similarity(q: string, t: string): number {
  if (!q || !t) return 0;
  if (q === t) return 1;
  if (t.includes(q) || q.includes(t)) {
    const s = Math.min(q.length, t.length);
    const l = Math.max(q.length, t.length);
    return 0.72 + 0.2 * (s / l);
  }
  const qt = q.split(' ');
  const tt = t.split(' ');
  const set = new Set(tt);
  const hit = qt.filter((x) => set.has(x)).length;
  const union = new Set([...qt, ...tt]).size;
  const jac = union ? hit / union : 0;
  if (jac >= 0.4) return 0.5 + jac * 0.4;
  if (q.length <= 48 && t.length <= 48) {
    const sim = 1 - levenshtein(q, t) / Math.max(q.length, t.length);
    if (sim >= 0.72) return sim * 0.85;
  }
  return 0;
}

function candidates(f: CanonicalField): string[] {
  return [f.key.replace(/[._]/g, ' '), f.label, ...(f.synonyms || [])].map(normalizeText).filter(Boolean);
}

/** Capa (a)+(b): exactos, sinónimos y similitud difusa contra el registro canónico (solo activas). */
export function suggestByCanonical(input: SuggestInput, fields = listCanonicalFields()): Suggestion {
  const q = normalizeText(input.label || input.pdfField || '');
  let best: { f: CanonicalField; score: number; exact: boolean } | null = null;
  if (q) {
    for (const f of fields) {
      for (const c of candidates(f)) {
        const s = similarity(q, c);
        if (!best || s > best.score) best = { f, score: s, exact: s === 1 };
      }
    }
  }
  if (!best || best.score < 0.48) {
    return { fieldId: input.id, key: null, confidence: 0, origin: 'rule', reason: 'sin coincidencia' };
  }
  // Una coincidencia exacta con sinónimo es confiable; las parciales se capan por debajo del auto-aceptar.
  const confidence = best.exact ? 0.95 : Math.min(best.score, 0.84);
  return {
    fieldId: input.id,
    key: best.f.key,
    confidence: Number(confidence.toFixed(2)),
    origin: 'rule',
    reason: best.exact ? 'coincidencia exacta/sinónimo' : 'similitud de texto',
  };
}

/** Capa (c): reglas por etiqueta/tipo (conserva la idea de la tabla regex v1, sin ids de plantilla). */
const LABEL_RULES: Array<[RegExp, string, number]> = [
  [/^apellidos? (del )?paciente|^apellidos$/, 'apellidos', 0.92],
  [/^nombre\(?s?\)? (del )?paciente$|^nombres?( paciente)?$/, 'nombres', 0.92],
  [/nombre completo/, 'nombre', 0.9],
  [/n[o°]? de siniestro|^siniestro$/, 'siniestro', 0.92],
  [/n[o°]? de poliza|^poliza$/, 'poliza', 0.92],
  [/n[o°]? de reporte|^reporte$/, 'reporte', 0.92],
  [/n[o°]? de inciso|^inciso$/, 'inciso', 0.92],
  [/^edad$/, 'edad', 0.95],
  [/^ocupacion$/, 'ocupacion', 0.94],
  [/^sexo f$/, 'sexoF', 0.94],
  [/^sexo m$/, 'sexoM', 0.94],
  [/^sexo$/, 'sexo', 0.9],
  [/^causa embarazo$/, 'causaAtencionEmbarazo', 0.94],
  [/^causa enfermedad$/, 'causaAtencionEnfermedad', 0.94],
  [/^causa accidente$/, 'causaAtencionAccidente', 0.94],
  [/^referido si$/, 'referidoSi', 0.94],
  [/^referido no$/, 'referidoNo', 0.94],
  [/^referido cual$/, 'referidoCual', 0.94],
  [/referido por otro medico/, 'referidoPor', 0.9],
  [/no patologicos/, 'antecedentesPersonalesNoPatologicos', 0.92],
  [/^antecedentes (personales )?patologicos$/, 'antecedentesPersonalesPatologicos', 0.9],
  [/gineco/, 'antecedentesGinecoObstetricos', 0.92],
  [/perinatales/, 'antecedentesPerinatales', 0.9],
  [/heredo/, 'antecedentesHeredofamiliares', 0.9],
  [/signos y sintomas/, 'signosYSintomas', 0.9],
  [/inicio sintomas dia/, 'fechaInicioDd', 0.92],
  [/inicio sintomas mes/, 'fechaInicioMm', 0.92],
  [/inicio sintomas an[io]o/, 'fechaInicioYyyy', 0.92],
  [/resumen medico/, 'resumenMedico', 0.92],
  [/impresion diagnostica|^diagnostico$/, 'diagnostico', 0.9],
  [/cie ?10/, 'codigoCie10', 0.92],
  [/^dx dia$/, 'fechaDiagnosticoDd', 0.92],
  [/^dx mes$/, 'fechaDiagnosticoMm', 0.92],
  [/^dx an[io]o$/, 'fechaDiagnosticoYyyy', 0.92],
  [/^tipo congenito$/, 'tipoPadecimientoCongenito', 0.94],
  [/^tipo adquirido$/, 'tipoPadecimientoAdquirido', 0.94],
  [/^tipo agudo$/, 'tipoPadecimientoAgudo', 0.94],
  [/^tipo cronico$/, 'tipoPadecimientoCronico', 0.94],
  [/^relacionado si$/, 'relacionadoOtroSi', 0.94],
  [/^relacionado no$/, 'relacionadoOtroNo', 0.94],
  [/^relacionado cual$/, 'relacionadoOtroCual', 0.94],
  [/estudios (de )?laboratorio|estudios auxiliares/, 'estudiosAuxiliares', 0.92],
  [/codigo c[tp][tp]?4|\bcpt\b/, 'codigoCpt', 0.92],
  [/^tratamiento$|plan de manejo|plan de tratamiento/, 'tratamientoPlan', 0.9],
  [/^tx inicio dia$/, 'tratamientoInicioDd', 0.92],
  [/^tx inicio mes$/, 'tratamientoInicioMm', 0.92],
  [/^tx inicio an[io]o$/, 'tratamientoInicioYyyy', 0.92],
  [/^complicaciones$/, 'complicaciones', 0.92],
  [/pronostico/, 'pronostico', 0.88],
  [/^incapacidad temporal$/, 'incapacidadTemporal', 0.94],
  [/^incapacidad permanente$/, 'incapacidadPermanente', 0.94],
  [/^incapacidad inicio dia$/, 'incapacidadInicioDd', 0.92],
  [/^incapacidad inicio mes$/, 'incapacidadInicioMm', 0.92],
  [/^incapacidad inicio an[io]o$/, 'incapacidadInicioYyyy', 0.92],
  [/^incapacidad termino dia$/, 'incapacidadTerminoDd', 0.92],
  [/^incapacidad termino mes$/, 'incapacidadTerminoMm', 0.92],
  [/^incapacidad termino an[io]o$/, 'incapacidadTerminoYyyy', 0.92],
  [/^terapias inicio dia$/, 'terapiasInicioDd', 0.92],
  [/^terapias inicio mes$/, 'terapiasInicioMm', 0.92],
  [/^terapias inicio an[io]o$/, 'terapiasInicioYyyy', 0.92],
  [/nombre (del )?hospital|lugar de atencion/, 'hospital', 0.92],
  [/^hosp ingreso dia$/, 'hospIngresoDd', 0.92],
  [/^hosp ingreso mes$/, 'hospIngresoMm', 0.92],
  [/^hosp ingreso an[io]o$/, 'hospIngresoYyyy', 0.92],
  [/^hosp ingreso hora$/, 'hospIngresoHora', 0.92],
  [/^hosp ingreso minutos?$/, 'hospIngresoMin', 0.92],
  [/^hosp egreso dia$/, 'hospEgresoDd', 0.92],
  [/^hosp egreso mes$/, 'hospEgresoMm', 0.92],
  [/^hosp egreso an[io]o$/, 'hospEgresoYyyy', 0.92],
  [/^hosp egreso hora$/, 'hospEgresoHora', 0.92],
  [/^hosp egreso minutos?$/, 'hospEgresoMin', 0.92],
  [/lugar de residencia/, 'residenciaPaciente', 0.9],
  [/lugar y fecha/, 'lugarFecha', 0.92],
  [/lugar o ciudad de emision/, 'lugar', 0.88],
  [/codigo profesional|cedula/, 'medicoCedula', 0.92],
  [/especialidad$/, 'medicoEspecialidad', 0.92],
  [/rfc$|^r f c$/, 'medicoRfc', 0.92],
  [/email$|e mail|correo/, 'medicoEmail', 0.9],
  [/telefonos?$/, 'medicoTelefono', 0.88],
  [/celular$/, 'medicoCelular', 0.88],
  [/^medico nombre$|firma del medico|nombre del medico|apellido paterno materno y nombre/, 'medicoNombre', 0.9],
  [/^dia$|^dd$/, 'fechaInicioDd', 0.6],
  [/^mes$|^mm$/, 'fechaInicioMm', 0.6],
  [/^a[nñ]o$|^aa$/, 'fechaInicioYyyy', 0.6],
];

export function suggestByLabelRules(input: SuggestInput): Suggestion {
  const q = normalizeText(input.label || input.pdfField || '').replace(/ /g, ' ');
  const raw = normalizeText(input.label || input.pdfField || '');
  for (const [re, key, conf] of LABEL_RULES) {
    if (re.test(raw) || re.test(q)) {
      return { fieldId: input.id, key, confidence: conf, origin: 'rule', reason: 'regla por etiqueta' };
    }
  }
  return { fieldId: input.id, key: null, confidence: 0, origin: 'rule', reason: 'sin regla' };
}

/** Reglas locales: combina capas; si dos capas concuerdan sube la confianza. */
export function suggestLocal(input: SuggestInput): Suggestion {
  const a = suggestByLabelRules(input);
  const b = suggestByCanonical(input);
  if (a.key && b.key && a.key === b.key) {
    return { ...a, confidence: Number(Math.min(0.99, Math.max(a.confidence, b.confidence) + 0.03).toFixed(2)), reason: 'regla + sinónimo' };
  }
  if (a.key && (!b.key || a.confidence >= b.confidence)) return a;
  return b;
}

export function suggestAllLocal(inputs: SuggestInput[]): Suggestion[] {
  return inputs.map(suggestLocal);
}
