/**
 * Lógica del servidor de `suggestMappingAI` (Cloud Function) con TODAS sus dependencias inyectadas.
 * Así se prueba sin red y sin credenciales; `functions/src/index.ts` solo conecta Firestore y Vertex reales.
 *
 * Orden: autenticación → rol (administradora | coordinadora_seguros) → interruptor y tope mensual
 * (settings/insurance_ai) → validación estructura-pura (sin PII) → Vertex → validación contra el catálogo
 * → registro de auditoría SIN contenido (ai_mapping_runs).
 */
import type { AiMappingItem } from './ai.ts';
import {
  AiPayloadRejected, VERTEX_DEFAULTS, buildVertexEndpoint, buildVertexRequestBody, parseVertexResponse, sanitizeStructureOnly,
} from './vertex.ts';

export type AiErrorCode =
  | 'unauthenticated' | 'permission-denied' | 'failed-precondition' | 'invalid-argument' | 'resource-exhausted' | 'internal';

export class AiServerError extends Error {
  code: AiErrorCode;
  constructor(code: AiErrorCode, message: string) {
    super(message);
    this.name = 'AiServerError';
    this.code = code;
  }
}

export interface InsuranceAiConfig {
  enabled: boolean;
  monthlyLimit: number;
  model?: string;
  location?: string;
}

export interface AiRunRecord {
  uid: string;
  at: number;
  insurerName: string;
  formatName: string;
  fieldsSent: number;
  catalogSize: number;
  provider: string;
  model: string;
  location: string;
  ok: boolean;
  itemsReturned: number;
  error?: string;
}

export interface AiServerDeps {
  project: string;
  getUserRole(uid: string): Promise<string | undefined>;
  getConfig(): Promise<InsuranceAiConfig | undefined>;
  countRunsThisMonth(): Promise<number>;
  /** POST autenticado (ADC de la cuenta de servicio) a Vertex. Aquí se inyecta; en pruebas es un simulacro. */
  callVertex(url: string, body: unknown): Promise<unknown>;
  recordRun(r: AiRunRecord): Promise<void>;
  now(): number;
}

export const AI_ALLOWED_ROLES = ['administradora', 'coordinadora_seguros'] as const;

export async function handleSuggestMappingAI(
  deps: AiServerDeps,
  uid: string | undefined,
  data: unknown,
): Promise<{ items: AiMappingItem[]; provider: string; model: string }> {
  if (!uid) throw new AiServerError('unauthenticated', 'Inicia sesión.');
  const role = await deps.getUserRole(uid);
  if (!role || !(AI_ALLOWED_ROLES as readonly string[]).includes(role)) {
    throw new AiServerError('permission-denied', 'Tu rol no puede usar la IA de mapeo.');
  }
  const cfg = await deps.getConfig();
  if (!cfg?.enabled) throw new AiServerError('failed-precondition', 'La IA de mapeo está desactivada.');
  if ((await deps.countRunsThisMonth()) >= (cfg.monthlyLimit ?? 0)) {
    throw new AiServerError('resource-exhausted', 'Se agotó el límite mensual de llamadas de IA.');
  }

  let req;
  try {
    req = sanitizeStructureOnly(data);
  } catch (e) {
    if (e instanceof AiPayloadRejected) throw new AiServerError('invalid-argument', `Petición rechazada: ${e.message}`);
    throw e;
  }

  const model = cfg.model || VERTEX_DEFAULTS.model;
  const location = cfg.location || VERTEX_DEFAULTS.location;
  const base: Omit<AiRunRecord, 'ok' | 'itemsReturned' | 'error'> = {
    uid, at: deps.now(), insurerName: req.insurerName, formatName: req.formatName,
    fieldsSent: req.fields.length, catalogSize: req.catalog.length, provider: VERTEX_DEFAULTS.provider, model, location,
  };
  try {
    const url = buildVertexEndpoint({ project: deps.project, location, model });
    const json = await deps.callVertex(url, buildVertexRequestBody(req));
    const items = parseVertexResponse(json, req);
    await deps.recordRun({ ...base, ok: true, itemsReturned: items.length });
    return { items, provider: VERTEX_DEFAULTS.provider, model };
  } catch (e) {
    const msg = e instanceof Error ? e.message : 'fallo de IA';
    await deps.recordRun({ ...base, ok: false, itemsReturned: 0, error: msg.slice(0, 200) });
    throw new AiServerError('internal', 'La IA no pudo sugerir el mapeo; se usan las reglas locales.');
  }
}
