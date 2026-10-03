import type { TransformSpec } from './schema.ts';

/** Textos cortos que el autollenado de la HC inyecta cuando el médico no escribió nada y que NO deben salir en un informe oficial. */
export const DEFAULT_PLACEHOLDERS: readonly string[] = [
  'Pendiente de integrar',
  'Bueno',
  'Ninguno por el momento',
  'Medidas generales, vigilancia y revaloración',
  'Según hallazgos clínicos actuales',
];

/** Frases largas de relleno automático de la HC (autorellenar negados). Igualdad exacta (sin acentos/puntuación final). */
export const AUTO_BOILERPLATE: readonly string[] = [
  'Patologías crónico-degenerativas, quirúrgicos, traumáticos, alérgicos y transfusionales interrogados y negados.',
  'Heredofamiliares interrogados y negados para diabetes mellitus, hipertensión arterial, cardiopatías, nefropatías, neoplasias o enfermedades infectocontagiosas de relevancia.',
  'Habitación con servicios básicos completos. Hábitos higiénico-dietéticos adecuados. Toxicomanías interrogadas y negadas (tabaquismo, alcoholismo, drogas ilícitas negados).',
  'Interrogatorio por aparatos y sistemas sin sintomatología aguda ni antecedentes de relevancia referidos (NEGADO en todos los sistemas).',
  'Habitus exterior: edad aparente igual a cronológica. Exploración física segmentaria sin alteraciones.',
  'Edad aparente igual a cronológica, marcha normal, actitud libre, cooperador, orientado en tiempo, persona y espacio. Estado general bueno.',
  'G:0 P:0 C:0 A:0. Sin antecedentes gineco-obstétricos patológicos.',
];

/** Todos los textos automáticos que no deben llegar a un informe. */
export const AUTO_TEXTS: readonly string[] = [...DEFAULT_PLACEHOLDERS, ...AUTO_BOILERPLATE];

/** pdf-lib (fuentes estándar WinAnsi) no codifica estos caracteres. */
export function sanitizeWinAnsi(text: string): string {
  if (!text) return text;
  return text
    .replace(/₂/g, '2')
    .replace(/₁/g, '1')
    .replace(/₃/g, '3')
    .replace(/₀/g, '0')
    .replace(/[—–]/g, '-')
    .replace(/[“”]/g, '"')
    .replace(/[‘’]/g, "'")
    .replace(/•/g, '-');
}

export function norm(s: string): string {
  return s.trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[.\s]+$/g, '');
}

const AUTO_SET = new Set(AUTO_TEXTS.map((t) => norm(t)));
/** ¿El valor es exactamente un texto automático de la HC (p. ej. «Pendiente de integrar», «Bueno»)? */
export function isAutoText(value: string | undefined | null): boolean {
  return AUTO_SET.has(norm(String(value ?? '')));
}

export function applyTransform(value: string, spec: TransformSpec): string {
  switch (spec.op) {
    case 'trim':
      return value.trim();
    case 'upper':
      return value.toLocaleUpperCase('es-MX');
    case 'lower':
      return value.toLocaleLowerCase('es-MX');
    case 'singleLine':
      return value.replace(/\s*\n+\s*/g, '; ').replace(/\s{2,}/g, ' ').trim();
    case 'truncate': {
      const n = Number(spec.arg);
      return Number.isFinite(n) && n > 0 && value.length > n ? value.slice(0, n).trimEnd() : value;
    }
    case 'dropPlaceholders': {
      const list = typeof spec.arg === 'string' && spec.arg ? spec.arg.split('|') : DEFAULT_PLACEHOLDERS;
      const n = norm(value);
      return list.some((p) => norm(p) === n) ? '' : value;
    }
    case 'defaultIfEmpty':
      return value.trim() ? value : String(spec.arg ?? '');
    case 'prefix':
      return value ? `${spec.arg ?? ''}${value}` : value;
    case 'suffix':
      return value ? `${value}${spec.arg ?? ''}` : value;
    default:
      return value;
  }
}

export function applyTransforms(value: string, specs?: TransformSpec[]): string {
  let out = value;
  for (const s of specs || []) out = applyTransform(out, s);
  return out;
}

/** Marca de casilla: 'X' encendida, 'NO' decidida apagada, '' sin dato. */
export const MARK_ON = 'X';
export const MARK_OFF = 'NO';

export function isMarkOn(value: string | undefined): boolean {
  return /^(x|true|1|si|sí)$/i.test((value || '').trim());
}
