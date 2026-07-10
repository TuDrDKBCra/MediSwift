import { initializeApp } from 'firebase/app';
import { getAuth } from 'firebase/auth';
import { getFirestore } from 'firebase/firestore';

export const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY ?? 'AIzaSyDXdYJitkWce4HGzw-o0Pw9dZuuyoKTVuA',
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN ?? 'mediswift-hospital.firebaseapp.com',
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID ?? 'mediswift-hospital',
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET ?? 'mediswift-hospital.firebasestorage.app',
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID ?? '286501352631',
  appId: import.meta.env.VITE_FIREBASE_APP_ID ?? '1:286501352631:web:fc414c9599c0d210b2c932',
  measurementId: import.meta.env.VITE_FIREBASE_MEASUREMENT_ID ?? 'G-K18DHBWB7C',
};

export const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const db = getFirestore(app);