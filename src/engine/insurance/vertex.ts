/**
 * Gemini en Vertex AI — construcción de la petición y lectura de la respuesta (PURO: sin red, sin claves).
 * Lo usa la Cloud Function `suggestMappingAI` (servidor). El cliente NUNCA habla con Vertex.
 *
 * Privacidad: la petición solo contiene ESTRUCTURA del formato (nombre/etiqueta/tipo/longitud de casillas)
 * y el catálogo de claves genéricas. `sanitizeStructureOnly` la vuelve a validar en el servidor: rechaza
 * propiedades desconocidas, cadenas con patrones de PII y tamaños fuera de rango, sin confiar en el cliente.
 */
import { containsPii, type AiMappingItem, type AiMappingRequest } from './ai.ts';
import { isActiveKey } from './canonical.ts';

export const VERTEX_DEFAULTS = {
  provider: 'gemini-vertex',
  /** Confirmar disponibilidad del modelo en la región antes de activar (ver docs/insurer-engine/IA-MAPEO.md). */
  model: 'gemini-2.5-flash',
  location: 'us-central1',
  temperature: 0,
  maxOutputTokens: 8192,
} as const;

export const AI_LIMITS = { maxFields: 400, maxCatalog: 600, maxString: 160 } as const;

export class AiPayloadRejected extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'AiPayloadRejected';
  }
}

const REQ_KEYS = new Set(['insurerName', 'formatName', 'fields', 'catalog']);
const FIELD_KEYS = new Set(['id', 'name', 'label', 'kind', 'maxLen']);
const CAT_KEYS = new Set(['key', 'label', 'group', 'synonyms']);

function assertKeys(obj: unknown, allowed: Set<string>, where: string): asserts obj is Record<string, unknown> {
  if (!obj || typeof obj !== 'object' || Array.isArray(obj)) throw new AiPayloadRejected(`${where}: no es un objeto`);
  for (const k of Object.keys(obj)) {
    if (!allowed.has(k)) throw new AiPayloadRejected(`${where}: propiedad no permitida «${k}»`);
  }
}

function safeStr(v: unknown, where: string, required = false): string | undefined {
  if (v === undefined || v === null || v === '') {
    if (required) throw new AiPayloadRejected(`${where}: falta`);
    return undefined;
  }
  if (typeof v !== 'string') throw new AiPayloadRejected(`${where}: debe ser texto`);
  if (v.length > AI_LIMITS.maxString) throw new AiPayloadRejected(`${where}: demasiado largo`);
  if (containsPii(v)) throw new AiPayloadRejected(`${where}: parece contener datos personales`);
  return v;
}

/** Valida y devuelve una copia limpia de la petición. Lanza AiPayloadRejected si algo no es estructura pura. */
export function sanitizeStructureOnly(input: unknown): AiMappingRequest {
  assertKeys(input, REQ_KEYS, 'petición');
  const fieldsIn = input.fields;
  const catIn = input.catalog;
  if (!Array.isArray(fieldsIn) || !fieldsIn.length) throw new AiPayloadRejected('petición: sin casillas');
  if (fieldsIn.length > AI_LIMITS.maxFields) throw new AiPayloadRejected('petición: demasiadas casillas');
  if (!Array.isArray(catIn) || catIn.length > AI_LIMITS.maxCatalog) throw new AiPayloadRejected('petición: catálogo inválido');
  const fields = fieldsIn.map((f, i) => {
    assertKeys(f, FIELD_KEYS, `casilla ${i}`);
    const kind = safeStr(f.kind, `casilla ${i}.kind`) ?? 'text';
    const maxLen = f.maxLen === undefined ? undefined : Number(f.maxLen);
    if (maxLen !== undefined && !(Number.isFinite(maxLen) && maxLen >= 0 && maxLen < 100000)) throw new AiPayloadRejected(`casilla ${i}.maxLen`);
    return {
      id: safeStr(f.id, `casilla ${i}.id`, true)!,
      name: safeStr(f.name, `casilla ${i}.name`, true)!,
      label: safeStr(f.label, `casilla ${i}.label`),
      kind,
      maxLen,
    };
  });
  const catalog = catIn.map((c, i) => {
    assertKeys(c, CAT_KEYS, `catálogo ${i}`);
    const syn = Array.isArray(c.synonyms) ? c.synonyms.map((x, j) => safeStr(x, `catálogo ${i}.sin${j}`, true)!) : [];
    return { key: safeStr(c.key, `catálogo ${i}.key`, true)!, label: safeStr(c.label, `catálogo ${i}.label`, true)!, group: safeStr(c.group, `catálogo ${i}.group`) ?? '', synonyms: syn };
  });
  return {
    insurerName: safeStr(input.insurerName, 'insurerName', true)!,
    formatName: safeStr(input.formatName, 'formatName', true)!,
    fields,
    catalog,
  };
}

export function buildVertexEndpoint(a: { project: string; location?: string; model?: string }): string {
  const location = a.location ?? VERTEX_DEFAULTS.location;
  const model = a.model ?? VERTEX_DEFAULTS.model;
  return `https://${location}-aiplatform.googleapis.com/v1/projects/${a.project}/locations/${location}/publishers/google/models/${model}:generateContent`;
}

export const SYSTEM_INSTRUCTION = [
  'Eres un asistente que mapea CASILLAS de un formulario PDF de una aseguradora mexicana a claves de un catálogo canónico.',
  'Recibes solo estructura: nombre, etiqueta, tipo y longitud de cada casilla, y el catálogo de claves (key, label, synonyms).',
  'NO recibes datos de pacientes y NO debes pedirlos ni inventarlos.',
  'Para cada casilla devuelve la mejor clave del catálogo; si ninguna aplica, omite la casilla. Usa SOLO claves del catálogo.',
  'Casillas tipo mark/checkbox solo aceptan claves de tipo marca (X). Fechas separadas (día/mes/año) usan claves datePart.',
  'confidence es un número de 0 a 1; reason es una frase corta en español.',
].join(' ');

export function buildVertexRequestBody(req: AiMappingRequest, opts: { temperature?: number; maxOutputTokens?: number } = {}) {
  return {
    systemInstruction: { role: 'system', parts: [{ text: SYSTEM_INSTRUCTION }] },
    contents: [{
      role: 'user',
      parts: [{ text: JSON.stringify({ aseguradora: req.insurerName, formato: req.formatName, casillas: req.fields, catalogo: req.catalog }) }],
    }],
    generationConfig: {
      temperature: opts.temperature ?? VERTEX_DEFAULTS.temperature,
      maxOutputTokens: opts.maxOutputTokens ?? VERTEX_DEFAULTS.maxOutputTokens,
      responseMimeType: 'application/json',
      responseSchema: {
        type: 'ARRAY',
        items: {
          type: 'OBJECT',
          properties: {
            fieldId: { type: 'STRING', description: 'id de la casilla recibida' },
            key: { type: 'STRING', description: 'clave del catálogo' },
            confidence: { type: 'NUMBER', description: '0 a 1' },
            reason: { type: 'STRING', description: 'frase corta' },
          },
          required: ['fieldId', 'key', 'confidence'],
        },
      },
    },
  };
}

/** Extrae y valida la respuesta de generateContent. Descarta ids ajenos y claves que no existen/inactivas. */
export function parseVertexResponse(json: unknown, req: AiMappingRequest): AiMappingItem[] {
  const root = json as { candidates?: Array<{ finishReason?: string; content?: { parts?: Array<{ text?: string }> } }> };
  const cand = root?.candidates?.[0];
  if (!cand) throw new Error('Vertex no devolvió candidatos');
  if (cand.finishReason && !['STOP', 'MAX_TOKENS'].includes(cand.finishReason)) throw new Error(`Vertex terminó con ${cand.finishReason}`);
  const text = (cand.content?.parts ?? []).map((p) => p.text ?? '').join('').trim();
  if (!text) throw new Error('Vertex devolvió respuesta vacía');
  let arr: unknown;
  try { arr = JSON.parse(text); } catch { throw new Error('Vertex devolvió JSON inválido'); }
  if (!Array.isArray(arr)) throw new Error('Vertex devolvió un formato inesperado');
  const ids = new Set(req.fields.map((f) => f.id));
  const catalogKeys = new Set(req.catalog.map((c) => c.key));
  const out: AiMappingItem[] = [];
  for (const it of arr as Array<Record<string, unknown>>) {
    const fieldId = String(it?.fieldId ?? ''); const key = String(it?.key ?? '');
    if (!ids.has(fieldId) || !catalogKeys.has(key) || !isActiveKey(key)) continue;
    const confidence = Math.max(0, Math.min(1, Number(it.confidence) || 0));
    const reason = typeof it.reason === 'string' ? it.reason.slice(0, 200) : undefined;
    out.push({ fieldId, key, confidence, reason });
  }
  return out;
}
