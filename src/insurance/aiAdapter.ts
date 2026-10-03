import type { AiMappingAdapter, AiMappingItem, AiMappingRequest } from '../engine/insurance/ai';
import { VERTEX_DEFAULTS } from '../engine/insurance/vertex';

/**
 * Proveedor de IA para el mapeo: **Gemini en Vertex AI**, SIEMPRE a través de la Cloud Function callable
 * `suggestMappingAI` (functions/src/index.ts). El navegador no tiene claves ni habla con Vertex.
 *
 * Estado: IMPLEMENTADO pero APAGADO y SIN DESPLEGAR. No se invoca ningún servicio real mientras
 * `AI_MAPPING_ENABLED` sea false (se activa con VITE_INSURER_AI_ENABLED=true una vez desplegada la función
 * y activado `settings/insurance_ai.enabled` por la coordinadora). Ver docs/insurer-engine/IA-MAPEO.md.
 */
export const AI_MAPPING_ENABLED: boolean = import.meta.env?.VITE_INSURER_AI_ENABLED === 'true';

export const AI_FUNCTION_NAME = 'suggestMappingAI';
export const AI_FUNCTION_REGION: string = import.meta.env?.VITE_INSURER_AI_REGION || 'us-central1';

export type AiCallable = (req: AiMappingRequest) => Promise<{ items: AiMappingItem[]; provider?: string; model?: string }>;

/** Adaptador sobre una función callable (inyectable para pruebas). */
export function createCallableAiAdapter(call: AiCallable, label: { provider: string; model: string } = { provider: VERTEX_DEFAULTS.provider, model: VERTEX_DEFAULTS.model }): AiMappingAdapter {
  let last = label;
  return {
    id: 'gemini-vertex-callable',
    describe: () => last,
    async suggest(req) {
      const res = await call(req);
      last = { provider: res.provider ?? label.provider, model: res.model ?? label.model };
      return res.items;
    },
  };
}

/** Carga perezosa de firebase/functions: no entra al bundle principal ni se usa si la IA está apagada. */
async function firebaseCallable(): Promise<AiCallable> {
  const [{ getFunctions, httpsCallable }, { app }] = await Promise.all([import('firebase/functions'), import('../lib/firebase')]);
  const fn = httpsCallable<AiMappingRequest, { items: AiMappingItem[]; provider?: string; model?: string }>(
    getFunctions(app, AI_FUNCTION_REGION), AI_FUNCTION_NAME,
  );
  return async (req) => (await fn(req)).data;
}

export function getMappingAiAdapter(): AiMappingAdapter | null {
  if (!AI_MAPPING_ENABLED) return null;
  return createCallableAiAdapter(async (req) => (await firebaseCallable())(req));
}
