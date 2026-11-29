/**
 * Mapeo asistido por IA — interfaz/adaptador. NO llama proveedores reales ni lleva claves.
 *
 * Garantías de privacidad (diseño):
 *  1. El tipo de entrada (`AiMappingRequest`) solo puede contener ESTRUCTURA del formato:
 *     nombres de casillas, etiquetas, tipo, maxLen y el catálogo canónico. No existe ningún
 *     campo para datos de paciente/médico/valores y las funciones de este módulo no reciben
 *     un CanonicalContext.
 *  2. `buildAiRequest` filtra cadenas con patrones de PII (CURP, RFC, correo, teléfono,
 *     fechas, cifras largas) y descarta los valores prellenados de la plantilla.
 *  3. Reglas locales corren SIEMPRE primero; la IA solo ve lo que quedó sin sugerencia o con
 *     confianza < umbral. Si falla/no hay proveedor, se siguen usando las reglas locales.
 *  4. Una clave que la IA invente se descarta (se valida contra el registro canónico activo).
 *  5. Nada se aplica aquí: se devuelven sugerencias `pending`; `applySuggestions` exige
 *     confirmación explícita (ids elegidos o «aceptar ≥ umbral» pedido por el usuario).
 */
import { isActiveKey, listCanonicalFields } from './canonical.ts';
import { AUTO_SELECT_THRESHOLD, suggestLocal, type SuggestInput, type Suggestion } from './suggest.ts';
import type { FormatField, MappingOrigin } from './schema.ts';

export interface AiFieldDescriptor {
  id: string;
  name: string;
  label?: string;
  kind: string;
  maxLen?: number;
}

export interface AiCatalogEntry {
  key: string;
  label: string;
  group: string;
  synonyms: string[];
}

export interface AiMappingRequest {
  insurerName: string;
  formatName: string;
  fields: AiFieldDescriptor[];
  catalog: AiCatalogEntry[];
}

export interface AiMappingItem {
  fieldId: string;
  key: string;
  confidence: number;
  reason?: string;
}

export interface AiMappingAdapter {
  id: string;
  /** Proveedor/modelo para el registro de auditoría (ai_mapping_runs). */
  describe(): { provider: string; model: string };
  suggest(request: AiMappingRequest): Promise<AiMappingItem[]>;
}

const PII_PATTERNS: RegExp[] = [
  /\b[A-Z][AEIOUX][A-Z]{2}\d{6}[HM][A-Z]{5}[0-9A-Z]\d\b/i, // CURP
  /\b[A-ZÑ&]{3,4}\d{6}[0-9A-Z]{3}\b/i, // RFC
  /[\w.+-]+@[\w-]+\.[\w.-]+/, // correo
  /\b\d{2}[/-]\d{2}[/-]\d{2,4}\b/, // fecha dd/mm/aaaa
  /\b\d{4}-\d{2}-\d{2}\b/, // fecha ISO
  /(\+?\d[\s-]?){10,}/, // teléfonos / cifras largas
];

export function containsPii(s: string): boolean {
  return PII_PATTERNS.some((re) => re.test(s));
}

/** Devuelve la cadena o undefined si parece PII. */
export function redactForAi(s: string | undefined): string | undefined {
  if (!s) return s;
  return containsPii(s) ? undefined : s.slice(0, 160);
}

export function buildAiRequest(args: {
  insurerName: string;
  formatName: string;
  fields: SuggestInput[];
}): AiMappingRequest {
  const fields: AiFieldDescriptor[] = args.fields.map((f) => ({
    id: f.id,
    name: redactForAi(f.pdfField) ?? '[redactado]',
    label: redactForAi(f.label),
    kind: f.kind || 'text',
    maxLen: f.maxLen,
  }));
  const catalog: AiCatalogEntry[] = listCanonicalFields().map((c) => ({
    key: c.key, label: c.label, group: c.group, synonyms: c.synonyms || [],
  }));
  return { insurerName: args.insurerName, formatName: args.formatName, fields, catalog };
}

/** Texto exacto que se muestra al usuario antes de confirmar el envío. */
export function summarizeAiRequest(req: AiMappingRequest): string {
  return `Se enviarán ${req.fields.length} casillas (nombre, etiqueta, tipo y longitud) y el catálogo de ${req.catalog.length} claves genéricas. Sin datos de pacientes ni de médicos.`;
}

/** Proveedor de prueba: no llama a nadie. Responde vacío (o lo que se le inyecte). */
export function createStubAiAdapter(canned: AiMappingItem[] = []): AiMappingAdapter {
  return {
    id: 'stub',
    describe: () => ({ provider: 'stub', model: 'none' }),
    async suggest(): Promise<AiMappingItem[]> {
      return canned;
    },
  };
}

export type MappingMode = 'manual' | 'ai';

export interface SuggestionSetItem extends Suggestion {
  /** Nunca 'applied': aplicar es un paso explícito aparte. */
  status: 'pending' | 'preselected';
}

export interface SuggestionSet {
  mode: MappingMode;
  aiUsed: boolean;
  aiError?: string;
  /** Cuántas casillas se enviaron a la IA (0 si no se usó). */
  aiSentFields: number;
  items: SuggestionSetItem[];
}

export async function suggestMapping(args: {
  mode: MappingMode;
  fields: SuggestInput[];
  insurerName: string;
  formatName: string;
  ai?: AiMappingAdapter | null;
  threshold?: number;
}): Promise<SuggestionSet> {
  const threshold = args.threshold ?? AUTO_SELECT_THRESHOLD;
  // (1) Reglas locales SIEMPRE primero.
  const local = new Map<string, Suggestion>();
  for (const f of args.fields) local.set(f.id, suggestLocal(f));

  let aiUsed = false;
  let aiError: string | undefined;
  let aiSent = 0;
  const aiById = new Map<string, AiMappingItem>();

  if (args.mode === 'ai' && args.ai) {
    const doubtful = args.fields.filter((f) => (local.get(f.id)?.confidence ?? 0) < threshold);
    aiSent = doubtful.length;
    if (doubtful.length) {
      try {
        const req = buildAiRequest({ insurerName: args.insurerName, formatName: args.formatName, fields: doubtful });
        const res = await args.ai.suggest(req);
        aiUsed = true;
        const allowed = new Set(doubtful.map((d) => d.id));
        for (const it of res) {
          // clave inventada o inactiva → se descarta; id ajeno → se descarta
          if (!allowed.has(it.fieldId) || !isActiveKey(it.key)) continue;
          const conf = Math.max(0, Math.min(1, Number(it.confidence) || 0));
          const prev = aiById.get(it.fieldId);
          if (!prev || conf > prev.confidence) aiById.set(it.fieldId, { ...it, confidence: conf });
        }
      } catch (e) {
        aiError = e instanceof Error ? e.message : 'fallo de IA';
      }
    }
  }

  const items: SuggestionSetItem[] = args.fields.map((f) => {
    const l = local.get(f.id)!;
    const ai = aiById.get(f.id);
    let pick: Suggestion = l;
    if (ai) {
      let origin: MappingOrigin;
      if (l.key && l.key === ai.key) {
        origin = 'rule+ai';
        pick = { ...l, confidence: Number(Math.min(0.99, Math.max(l.confidence, ai.confidence) + 0.05).toFixed(2)), origin, reason: 'regla y IA concuerdan' };
      } else if (!l.key || ai.confidence > l.confidence) {
        origin = 'ai';
        pick = { fieldId: f.id, key: ai.key, confidence: Number(ai.confidence.toFixed(2)), origin, reason: ai.reason || 'sugerencia de IA' };
      }
    }
    return { ...pick, status: pick.key && pick.confidence >= threshold ? 'preselected' : 'pending' } as SuggestionSetItem;
  });

  return { mode: args.mode, aiUsed, aiError, aiSentFields: aiSent, items };
}

/**
 * Aplica sugerencias SOLO si el usuario las confirmó.
 * `accept` = ids elegidos uno por uno, o { aboveThreshold } para «Aceptar ≥ 85 %».
 */
export function applySuggestions(
  fields: FormatField[],
  set: SuggestionSet,
  accept: { ids: string[] } | { aboveThreshold: number },
): FormatField[] {
  const ids = 'ids' in accept ? new Set(accept.ids) : null;
  const min = 'aboveThreshold' in accept ? accept.aboveThreshold : null;
  const byId = new Map(set.items.map((i) => [i.fieldId, i]));
  return fields.map((f) => {
    const s = byId.get(f.id);
    if (!s || !s.key) return f;
    const ok = ids ? ids.has(f.id) : min !== null && s.confidence >= min;
    if (!ok) return f;
    return { ...f, source: { type: 'canonical', key: s.key }, origin: s.origin, confidence: s.confidence };
  });
}

export interface AiAvailability {
  available: boolean;
  reason?: string;
}

/** ¿Se puede ofrecer «Con IA»? (si no, el diálogo la muestra deshabilitada con el motivo). */
export function aiAvailability(args: {
  enabled: boolean;
  hasProvider: boolean;
  role: string | undefined;
  isSuperAdmin?: boolean;
  remainingQuota?: number;
}): AiAvailability {
  if (!args.enabled) return { available: false, reason: 'La IA está desactivada (la activa la coordinadora de seguros).' };
  if (!args.hasProvider) return { available: false, reason: 'No hay proveedor de IA configurado.' };
  if (!args.isSuperAdmin && args.role !== 'coordinadora_seguros' && args.role !== 'administradora') {
    return { available: false, reason: 'Tu rol no puede usar la IA.' };
  }
  if (args.remainingQuota !== undefined && args.remainingQuota <= 0) {
    return { available: false, reason: 'Se agotó el límite mensual de llamadas.' };
  }
  return { available: true };
}
