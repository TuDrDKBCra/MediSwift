import { initializeApp } from 'firebase/app';
import { getAuth, signInWithEmailAndPassword } from 'firebase/auth';
import { getFirestore, collection, getDocs } from 'firebase/firestore';

const firebaseConfig = {
  apiKey: 'AIzaSyDXdYJitkWce4HGzw-o0Pw9dZuuyoKTVuA',
  authDomain: 'mediswift-hospital.firebaseapp.com',
  projectId: 'mediswift-hospital',
  storageBucket: 'mediswift-hospital.firebasestorage.app',
  messagingSenderId: '286501352631',
  appId: '1:286501352631:web:fc414c9599c0d210b2c932',
};

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);

console.log('=== Probando demo@mediswift.com ===');
try {
  const cred = await signInWithEmailAndPassword(auth, 'demo@mediswift.com', 'Demo-446339f2!');
  console.log('Demo Auth OK! UID:', cred.user.uid);
} catch (e) {
  console.log('Demo Auth Error:', e.code, e.message);
}

console.log('\n=== Probando admin@mediswift.com ===');
const passwordsToTry = ['administrador!', 'Demo-446339f2!', 'Admin123!', 'admin123', 'admin'];
for (const p of passwordsToTry) {
  try {
    const cred = await signInWithEmailAndPassword(auth, 'admin@mediswift.com', p);
    console.log(`Admin Auth OK con password "${p}"! UID:`, cred.user.uid);
    break;
  } catch (e) {
    console.log(`Admin Auth con "${p}" falló:`, e.code);
  }
}

console.log('\n=== Leyendo Firestore users ===');
try {
  const snap = await getDocs(collection(db, 'users'));
  console.log('Total usuarios en Firestore:', snap.size);
  snap.forEach((d) => {
    console.log('User doc:', d.id, JSON.stringify(d.data()));
  });
} catch (e) {
  console.error('Error al leer Firestore:', e.code, e.message);
}
