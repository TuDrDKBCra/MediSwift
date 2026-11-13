import { initializeApp, getApps } from 'firebase/app';
import { getAuth, signInAnonymously, type Auth } from 'firebase/auth';
import { getFirestore, type Firestore } from 'firebase/firestore';
import { isDemoSession } from './demoSession';

/** Proyecto original de AcheSwift (ache-swift.web.app). Ahí viven las HC del consultorio. */
export const ACHE_SWIFT_FIREBASE_CONFIG = {
  apiKey: 'AIzaSyBXgBv9L1nN6nHDmMpIbYrHfqus5YL9Eow',
  authDomain: 'ache-swift.firebaseapp.com',
  projectId: 'ache-swift',
  storageBucket: 'ache-swift.firebasestorage.app',
  messagingSenderId: '1052390128114',
  appId: '1:1052390128114:web:8ad1d4ad83cd6807d4936b',
  measurementId: 'G-DVP22V4EFG',
};

const APP_NAME = 'ache-swift-bridge';

let ready: Promise<{ db: Firestore; auth: Auth } | null> | null = null;

export function getAcheSwiftBridge(): Promise<{ db: Firestore; auth: Auth } | null> {
  // Modo observador: ni sesión anónima ni lectura del proyecto ache-swift.
  if (isDemoSession()) return Promise.resolve(null);
  if (ready) return ready;
  ready = (async () => {
    try {
      const existing = getApps().find((a) => a.name === APP_NAME);
      const app = existing ?? initializeApp(ACHE_SWIFT_FIREBASE_CONFIG, APP_NAME);
      const auth = getAuth(app);
      if (!auth.currentUser) {
        await signInAnonymously(auth);
      }
      return { db: getFirestore(app), auth };
    } catch (err) {
      console.warn('Puente AcheSwift (proyecto ache-swift):', err);
      ready = null;
      return null;
    }
  })();
  return ready;
}
