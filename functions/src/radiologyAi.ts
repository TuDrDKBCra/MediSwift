import { onCall, HttpsError } from 'firebase-functions/v2/https';
import { getApps, initializeApp } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';

const REGION = process.env.MEDISWIFT_AI_REGION || 'us-central1';
const GEMINI_MODEL = process.env.GEMINI_RADIOLOGY_MODEL || 'gemini-4-hydrogen';
const MAX_IMAGE_B64_LEN = 4_000_000;

if (!getApps().length) initializeApp();
const db = getFirestore();

export interface AnalyzeRadiographInput {
  institutionId?: string;
  selectedPattern?: string;
  patternTitle?: string;
  patientImageB64: string;
  referenceImageB64?: string;
}

export interface AnalyzeRadiographResult {
  viaAerea: string;
  pulmonesPleura: string;
  siluetaCardiaca: string;
  marcoOseo: string;
  otrosDispositivos: string;
  impresionDiagnostica: string;
  model: string;
}

export const analyzeRadiographAbcde = onCall(
  { region: REGION, timeoutSeconds: 60, memory: '512MiB', maxInstances: 5 },
  async (request): Promise<AnalyzeRadiographResult> => {
    const uid = request.auth?.uid;
    if (!uid || request.auth?.token?.firebase?.sign_in_provider === 'anonymous') {
      throw new HttpsError('unauthenticated', 'Debes iniciar sesión nominal para usar el cotejo radiológico.');
    }

    const data = (request.data || {}) as Partial<AnalyzeRadiographInput>;
    const institutionId = String(data.institutionId || 'mediswift-flagship').trim();
    const patientImageB64 = String(data.patientImageB64 || '').trim();
    const referenceImageB64 = String(data.referenceImageB64 || '').trim();
    const patternTitle = String(data.patternTitle || 'Estándar').slice(0, 120);

    if (!patientImageB64 || patientImageB64.length > MAX_IMAGE_B64_LEN) {
      throw new HttpsError('invalid-argument', 'La imagen del paciente es inválida o excede el tamaño máximo.');
    }
    if (referenceImageB64.length > MAX_IMAGE_B64_LEN) {
      throw new HttpsError('invalid-argument', 'La imagen de referencia excede el tamaño máximo.');
    }

    // Verificar membresía activa en la institución solicitada (multi-tenant zero-trust)
    const empSnap = await db.doc(`institutions/${institutionId}/employees/${uid}`).get();
    const isActiveMember = empSnap.exists && empSnap.data()?.activo !== false;
    if (!isActiveMember) {
      const legacyUserSnap = await db.doc(`users/${uid}`).get();
      if (!legacyUserSnap.exists || legacyUserSnap.data()?.activo !== true) {
        throw new HttpsError('permission-denied', 'Sin membresía activa en la institución para cotejo con IA.');
      }
    }

    const serverApiKey = String(process.env.GEMINI_API_KEY || '').trim();
    if (!serverApiKey) {
      throw new HttpsError(
        'failed-precondition',
        'El servicio de IA en servidor (GEMINI_API_KEY) aún no está configurado por el administrador.',
      );
    }

    const prompt = [
      'Eres un médico radiólogo especialista. Analiza la placa radiológica siguiendo la sistemática ABCDE.',
      `Patrón de referencia seleccionado: ${patternTitle}.`,
      'Devuelve EXCLUSIVAMENTE un JSON válido con las claves exactas:',
      'viaAerea, pulmonesPleura, siluetaCardiaca, marcoOseo, otrosDispositivos, impresionDiagnostica.',
    ].join(' ');

    const content: Array<Record<string, unknown>> = [
      { type: 'text', text: prompt },
      { type: 'image', mime_type: 'image/jpeg', data: patientImageB64 },
    ];
    if (referenceImageB64) {
      content.push({ type: 'image', mime_type: 'image/jpeg', data: referenceImageB64 });
    }

    const response = await fetch('https://generativelanguage.googleapis.com/v1beta/interactions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-goog-api-key': serverApiKey,
      },
      body: JSON.stringify({
        model: GEMINI_MODEL,
        input: content,
        response_mime_type: 'application/json',
      }),
    });

    if (!response.ok) {
      const errText = await response.text().catch(() => '');
      throw new HttpsError('internal', `Error del proveedor Gemini (${response.status}): ${errText.slice(0, 200)}`);
    }

    const resJson = (await response.json()) as {
      output_text?: string;
      outputs?: Array<{ text?: string }>;
    };
    const rawText =
      resJson.output_text ||
      (Array.isArray(resJson.outputs) ? resJson.outputs.map((o) => o.text || '').join('') : '');
    let parsed: Partial<AnalyzeRadiographResult> = {};
    try {
      parsed = JSON.parse(rawText) as Partial<AnalyzeRadiographResult>;
    } catch {
      throw new HttpsError('internal', 'El modelo no devolvió un JSON estructurado válido.');
    }

    return {
      viaAerea: String(parsed.viaAerea || ''),
      pulmonesPleura: String(parsed.pulmonesPleura || ''),
      siluetaCardiaca: String(parsed.siluetaCardiaca || ''),
      marcoOseo: String(parsed.marcoOseo || ''),
      otrosDispositivos: String(parsed.otrosDispositivos || ''),
      impresionDiagnostica: String(parsed.impresionDiagnostica || ''),
      model: GEMINI_MODEL,
    };
  },
);
