import { build } from 'esbuild';
import { mkdirSync } from 'fs';

mkdirSync('public/ache-swift/assets', { recursive: true });

const entryCode = `
export {
  initializeApp,
  getApps,
  getApp,
  deleteApp
} from 'firebase/app';

export {
  getFirestore,
  collection,
  doc,
  setDoc,
  updateDoc,
  getDoc,
  deleteDoc,
  onSnapshot,
  query,
  orderBy,
  limit,
  serverTimestamp,
  getDocs
} from 'firebase/firestore';

export {
  getAuth,
  signInAnonymously,
  signInWithEmailAndPassword,
  onAuthStateChanged
} from 'firebase/auth';

export {
  getStorage,
  ref,
  uploadBytes,
  getBytes,
  deleteObject
} from 'firebase/storage';
`;

try {
  await build({
    stdin: {
      contents: entryCode,
      resolveDir: process.cwd(),
      loader: 'js',
    },
    bundle: true,
    format: 'esm',
    minify: true,
    target: 'es2020',
    outfile: 'public/ache-swift/assets/firebase-bundle.js',
  });
  console.log('Firebase bundle created successfully at public/ache-swift/assets/firebase-bundle.js');
} catch (e) {
  console.error('Error bundling Firebase:', e);
}
