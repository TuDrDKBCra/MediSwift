/**
 * Crea o actualiza la cuenta de demostración en Firebase Auth + Firestore.
 * Uso: npm run create:demo
 * Contraseña: DEMO_PASSWORD en .env.local o se genera una aleatoria.
 */
import { readFileSync, existsSync } from 'fs';
import { dirname, join } from 'path';
import { fileURLToPath } from 'url';
import { randomBytes } from 'crypto';
import { initializeApp, deleteApp } from 'firebase/app';
import {
  getAuth,
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  fetchSignInMethodsForEmail,
} from 'firebase/auth';
import { getFirestore, doc, setDoc, serverTimestamp } from 'firebase/firestore';

const __dirname = dirname(fileURLToPath(import.meta.url));
const root = join(__dirname, '..');

function loadEnvFile(name) {
  const path = join(root, name);
  if (!existsSync(path)) return {};
  const out = {};
  for (const line of readFileSync(path, 'utf8').split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eq = trimmed.indexOf('=');
    if (eq < 0) continue;
    out[trimmed.slice(0, eq).trim()] = trimmed.slice(eq + 1).trim();
  }
  return out;
}

const env = { ...loadEnvFile('.env'), ...loadEnvFile('.env.local') };

const firebaseConfig = {
  apiKey: env.VITE_FIREBASE_API_KEY,
  authDomain: env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: env.VITE_FIREBASE_PROJECT_ID,
  storageBucket: env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: env.VITE_FIREBASE_APP_ID,
};

const DEMO_EMAIL = (env.VITE_DEMO_EMAIL || 'demo@mediswift.com').trim().toLowerCase();
const DEMO_PASSWORD = (env.DEMO_PASSWORD || env.VITE_DEMO_PASSWORD || '').trim()
  || `Demo-${randomBytes(4).toString('hex')}!`;

if (!firebaseConfig.apiKey || !firebaseConfig.projectId) {
  console.error('Faltan variables Firebase en .env.local');
  process.exit(1);
}

const app = initializeApp(firebaseConfig, `demo-setup-${Date.now()}`);
const auth = getAuth(app);
const db = getFirestore(app);

try {
  let uid;
  const methods = await fetchSignInMethodsForEmail(auth, DEMO_EMAIL);

  if (methods.length === 0) {
    const cred = await createUserWithEmailAndPassword(auth, DEMO_EMAIL, DEMO_PASSWORD);
    uid = cred.user.uid;
    console.log('Cuenta Auth creada:', DEMO_EMAIL);
  } else {
    const cred = await signInWithEmailAndPassword(auth, DEMO_EMAIL, DEMO_PASSWORD);
    uid = cred.user.uid;
    console.log('Cuenta Auth ya existía — perfil actualizado:', DEMO_EMAIL);
  }

  await setDoc(
    doc(db, 'users', uid),
    {
      uid,
      email: DEMO_EMAIL,
      nombre: 'Exploración — Demostración',
      role: 'administradora',
      activo: true,
      isDemoAccount: true,
      area: 'Demostración HIS',
      updatedAt: serverTimestamp(),
      createdAt: new Date().toISOString(),
    },
    { merge: true },
  );

  console.log('\n=== Cuenta de demostración lista ===');
  console.log('Correo:    ', DEMO_EMAIL);
  console.log('Contraseña:', DEMO_PASSWORD);
  console.log('Rol:        administradora (acceso completo + vista previa de roles)');
  console.log('\nAgregue a .env.local para el botón en login:');
  console.log('VITE_ENABLE_DEMO_LOGIN=true');
  console.log(`VITE_DEMO_EMAIL=${DEMO_EMAIL}`);
  console.log(`VITE_DEMO_PASSWORD=${DEMO_PASSWORD}`);
  console.log('\nLuego: npm run build && desplegar hosting');
} catch (err) {
  console.error('Error:', err?.message || err);
  if (err?.code === 'auth/email-already-in-use') {
    console.error('El correo ya existe con otra contraseña. Restablézcala en Firebase Console o defina DEMO_PASSWORD.');
  }
  process.exit(1);
} finally {
  await deleteApp(app);
}