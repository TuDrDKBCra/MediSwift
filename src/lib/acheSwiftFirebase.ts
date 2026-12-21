import type { Auth } from 'firebase/auth';
import type { Firestore } from 'firebase/firestore';
import { auth, firebaseConfig } from './firebase';
import { tenantDatabaseBridge } from '../services/tenantDatabaseBridge';

/**
 * Opción 1A (Firestore Canónico Compartido):
 * MediSwift (mediswift-hospital.web.app) y AcheSwift (ache-swift.web.app) conservan
 * sus dos hostings independientes, pero operan sobre el mismo Firestore canónico
 * (`mediswift-hospital`, `/institutions/{institutionId}/...`) con autenticación nominal.
 * Prohibido `signInAnonymously()` para cumplir reglas `isNotAnonymous()`.
 */
export const ACHE_SWIFT_FIREBASE_CONFIG = firebaseConfig;

export function getAcheSwiftBridge(): Promise<{ db: Firestore; auth: Auth } | null> {
  if (!auth.currentUser || auth.currentUser.isAnonymous) {
    return Promise.resolve(null);
  }
  try {
    const db = tenantDatabaseBridge.getFirestoreForTenant();
    return Promise.resolve({ db, auth });
  } catch (err) {
    console.warn('Puente AcheSwift (Firestore canónico):', err);
    return Promise.resolve(null);
  }
}
