import { initializeApp } from 'firebase/app';
import { getAuth, setPersistence, browserLocalPersistence } from 'firebase/auth';
import { getFirestore } from 'firebase/firestore';
import { getStorage } from 'firebase/storage';

const env = (typeof import.meta !== 'undefined' && import.meta && import.meta.env) ? import.meta.env : (typeof process !== 'undefined' && process.env ? process.env : {} as Record<string, string | undefined>);

export const firebaseConfig = {
  apiKey: env.VITE_FIREBASE_API_KEY ?? 'AIzaSyDXdYJitkWce4HGzw-o0Pw9dZuuyoKTVuA',
  authDomain: env.VITE_FIREBASE_AUTH_DOMAIN ?? 'mediswift-hospital.firebaseapp.com',
  projectId: env.VITE_FIREBASE_PROJECT_ID ?? 'mediswift-hospital',
  storageBucket: env.VITE_FIREBASE_STORAGE_BUCKET ?? 'mediswift-hospital.firebasestorage.app',
  messagingSenderId: env.VITE_FIREBASE_MESSAGING_SENDER_ID ?? '286501352631',
  appId: env.VITE_FIREBASE_APP_ID ?? '1:286501352631:web:fc414c9599c0d210b2c932',
  measurementId: env.VITE_FIREBASE_MEASUREMENT_ID ?? 'G-K18DHBWB7C',
};

export const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);

/** 
 * Persistencia local de sesión (browserLocalPersistence):
 * Mantiene la sesión iniciada para evitar tener que registrarse o reingresar credenciales repetidamente.
 */
void setPersistence(auth, browserLocalPersistence).catch((err) => {
  console.warn('No se pudo aplicar persistencia de sesión local:', err);
});

export const db = getFirestore(app);
export const storage = getStorage(app);