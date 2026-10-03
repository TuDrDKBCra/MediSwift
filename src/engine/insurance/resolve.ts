import { getCanonicalField } from './canonical.ts';
import type { CanonicalContext, FormatField, SourceExpr } from './schema.ts';
import { applyTransforms, isAutoText } from './transforms.ts';

export interface ResolvedValue {
  value: string;
  /** La clave existe pero está en standby o no se conoce: devuelve vacío, nunca error. */
  inactiveKey?: string;
}

/** Resuelve una expresión de origen contra el contexto plano. Nunca lanza. */
export function resolveSource(expr: SourceExpr, ctx: CanonicalContext): ResolvedValue {
  switch (expr.type) {
    case 'const':
      return { value: expr.value };
    case 'canonical': {
      const def = getCanonicalField(expr.key);
      if (def && def.status === 'standby') return { value: '', inactiveKey: expr.key };
      return { value: (ctx[expr.key] ?? '').toString() };
    }
    case 'enumMap': {
      const def = getCanonicalField(expr.key);
      if (def && def.status === 'standby') return { value: '', inactiveKey: expr.key };
      const raw = (ctx[expr.key] ?? '').toString().trim();
      return { value: expr.map[raw] ?? expr.map[raw.toLowerCase()] ?? expr.fallback ?? '' };
    }
    case 'concat': {
      const parts = expr.parts.map((p) => resolveSource(p, ctx).value).filter((s) => s.trim());
      return { value: parts.join(expr.sep) };
    }
    default:
      return { value: '' };
  }
}

export function resolveField(field: FormatField, ctx: CanonicalContext): ResolvedValue {
  const r = resolveSource(field.source, ctx);
  let value = applyTransforms(r.value, field.transforms);
  // Los textos automáticos de la HC («Pendiente de integrar», «Bueno»…) nunca llegan al informe.
  if (field.kind !== 'mark' && field.kind !== 'checkbox' && field.source.type !== 'const' && isAutoText(value)) value = '';
  return { ...r, value };
}

export function resolveAll(fields: FormatField[], ctx: CanonicalContext): Map<string, ResolvedValue> {
  const out = new Map<string, ResolvedValue>();
  for (const f of fields) out.set(f.id, resolveField(f, ctx));
  return out;
}

/** Claves canónicas usadas por una lista de campos (para validar adaptadores). */
export function collectKeys(expr: SourceExpr): string[] {
  switch (expr.type) {
    case 'canonical':
    case 'enumMap':
      return [expr.key];
    case 'concat':
      return expr.parts.flatMap(collectKeys);
    default:
      return [];
  }
}
