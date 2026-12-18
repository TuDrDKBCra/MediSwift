import { getApps, initializeApp } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
import { onCall, HttpsError } from 'firebase-functions/v2/https';
import {
  PublicPortalPinError,
  handlePublicPortalPinLookup,
  type PortalPinAttemptState,
  type PublicPortalPinDeps,
} from '../../src/services/publicPortalPinCore';

const REGION = process.env.MEDISWIFT_SYNC_REGION || 'us-central1';

function buildAdminPortalDeps(): PublicPortalPinDeps {
  if (!getApps().length) initializeApp();
  const db = getFirestore();

  return {
    async getAttemptState(institutionId, attemptKey) {
      const snap = await db
        .doc(`institutions/${institutionId}/portal_pin_attempts/${attemptKey}`)
        .get();
      return snap.exists ? (snap.data() as PortalPinAttemptState) : null;
    },
    async saveAttemptState(institutionId, attemptKey, state) {
      await db
        .doc(`institutions/${institutionId}/portal_pin_attempts/${attemptKey}`)
        .set(state, { merge: true });
    },
    async clearAttemptState(institutionId, attemptKey) {
      await db
        .doc(`institutions/${institutionId}/portal_pin_attempts/${attemptKey}`)
        .delete();
    },
    async readPatient(institutionId, patientId) {
      const snap = await db
        .doc(`institutions/${institutionId}/patients/${patientId}`)
        .get();
      return snap.exists ? { ...(snap.data() as Record<string, unknown>), id: snap.id } : null;
    },
    async listCompletedAuxiliaryRequests(institutionId, patientId) {
      const snap = await db
        .collection(`institutions/${institutionId}/auxiliary_requests`)
        .where('patientId', '==', patientId)
        .where('status', '==', 'completado')
        .get();
      return snap.docs.map((d) => ({ ...(d.data() as Record<string, unknown>), id: d.id }));
    },
  };
}

export const verifyPublicPortalPin = onCall(
  {
    region: REGION,
    invoker: 'public',
    memory: '256MiB',
    timeoutSeconds: 30,
  },
  async (request) => {
    try {
      const deps = buildAdminPortalDeps();
      const input = (request.data || {}) as {
        institutionId?: unknown;
        patientId?: unknown;
        pin?: unknown;
      };
      return await handlePublicPortalPinLookup(deps, input, Date.now());
    } catch (err) {
      if (err instanceof PublicPortalPinError) {
        throw new HttpsError(err.code, err.message);
      }
      const errInfo =
        err instanceof Error
          ? { name: err.name, code: (err as { code?: unknown }).code ?? null, message: err.message }
          : { message: String(err) };
      console.error('[verifyPublicPortalPin] unexpected error:', errInfo);
      throw new HttpsError('internal', 'No se pudo verificar el código de acceso.');
    }
  },
);
