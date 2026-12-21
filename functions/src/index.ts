/**
 * Cloud Function callable `suggestMappingAI` — Gemini en Vertex AI.
 * ESTADO: código listo, SIN DESPLEGAR y sin ejecutarse nunca contra servicios reales en este hito.
 *
 * - Sin claves: Vertex se autentica con la cuenta de servicio de la función (ADC, rol roles/aiplatform.user).
 * - Solo recibe ESTRUCTURA del formato (se revalida en handleSuggestMappingAI) — nunca datos de pacientes.
 * - Configuración en Firestore `settings/insurance_ai`: { enabled, monthlyLimit, model, location }.
 * - Auditoría sin contenido en `ai_mapping_runs` (solo escribe el servidor).
 */
import { onCall, HttpsError } from 'firebase-functions/v2/https';
import { initializeApp, getApps } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
import { GoogleAuth } from 'google-auth-library';
import { AiServerError, handleSuggestMappingAI, type AiServerDeps } from '../../src/engine/insurance/aiServer.ts';

if (!getApps().length) initializeApp();
const db = getFirestore();
const auth = new GoogleAuth({ scopes: ['https://www.googleapis.com/auth/cloud-platform'] });

const REGION = process.env.INSURER_AI_REGION || 'us-central1';

async function buildDeps(institutionId = 'mediswift-flagship'): Promise<AiServerDeps> {
  const project = process.env.GCLOUD_PROJECT || (await auth.getProjectId());
  const cleanInst = String(institutionId || 'mediswift-flagship').trim();
  return {
    project,
    async getUserRole(uid) {
      const empSnap = await db.doc(`institutions/${cleanInst}/employees/${uid}`).get();
      if (empSnap.exists && empSnap.data()?.activo !== false) {
        return empSnap.data()?.role as string | undefined;
      }
      const s = await db.doc(`users/${uid}`).get();
      return s.exists && s.data()?.activo === true ? (s.data()?.role as string | undefined) : undefined;
    },
    async getConfig() {
      const instCfg = await db.doc(`institutions/${cleanInst}/config/insurance_ai`).get();
      if (instCfg.exists) {
        return instCfg.data() as { enabled: boolean; monthlyLimit: number; model?: string; location?: string };
      }
      const s = await db.doc('settings/insurance_ai').get();
      return s.exists ? (s.data() as { enabled: boolean; monthlyLimit: number; model?: string; location?: string }) : undefined;
    },
    async countRunsThisMonth() {
      const start = new Date(); start.setUTCDate(1); start.setUTCHours(0, 0, 0, 0);
      const q = await db.collection(`institutions/${cleanInst}/ai_mapping_runs`).where('at', '>=', start.getTime()).where('ok', '==', true).count().get();
      return q.data().count;
    },
    async callVertex(url, body) {
      const client = await auth.getClient();
      const res = await client.request({ url, method: 'POST', data: body });
      return res.data;
    },
    async recordRun(r) {
      await db.collection(`institutions/${cleanInst}/ai_mapping_runs`).add(r);
    },
    now: () => Date.now(),
  };
}

export const suggestMappingAI = onCall({ region: REGION, timeoutSeconds: 60, memory: '256MiB', maxInstances: 5 }, async (request) => {
  try {
    const raw = (request.data || {}) as { institutionId?: string; [k: string]: unknown };
    const institutionId = typeof raw.institutionId === 'string' && raw.institutionId.trim() ? raw.institutionId.trim() : 'mediswift-flagship';
    const payload = { ...raw };
    delete payload.institutionId;
    return await handleSuggestMappingAI(await buildDeps(institutionId), request.auth?.uid, payload);
  } catch (e) {
    if (e instanceof AiServerError) throw new HttpsError(e.code, e.message);
    throw new HttpsError('internal', 'Error inesperado en la IA de mapeo.');
  }
});

export {
  onAcheSwiftOutboxCreated,
  processAcheSwiftSyncRetries,
  retryAcheSwiftSyncOp,
} from './acheSwiftSyncWorker';

export { verifyPublicPortalPin } from './publicPortalPin';
export { analyzeRadiographAbcde } from './radiologyAi';
