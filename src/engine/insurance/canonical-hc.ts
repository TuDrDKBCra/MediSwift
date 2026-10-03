/**
 * Campos de la historia clínica nativa (184 + ficha HIS) como claves canónicas `hc.<clave>`.
 * La fuente es el catálogo de datos puros `constants/hcFieldCatalog.ts` (sin React/Firebase).
 * Al extraer el núcleo a paquete, ese catálogo viaja con él.
 */
import { HC_FIELD_CATALOG } from '../../constants/hcFieldCatalog.ts';
import { registerCanonicalFields, type CanonicalField } from './canonical.ts';

export const HC_KEY_PREFIX = 'hc.';

export function hcCanonicalKey(nativeKey: string): string {
  return `${HC_KEY_PREFIX}${nativeKey}`;
}

export function registerHcNativeFields(): number {
  const list: CanonicalField[] = HC_FIELD_CATALOG.map((f) => ({
    key: hcCanonicalKey(f.key),
    label: f.label,
    group: `hc:${f.groupLabel}`,
    type: f.kind === 'boolean' ? 'mark' : 'text',
    synonyms: [f.key.replace(/_/g, ' '), ...(f.aliases || [])],
    status: 'active',
  }));
  registerCanonicalFields(list);
  return list.length;
}

registerHcNativeFields();
