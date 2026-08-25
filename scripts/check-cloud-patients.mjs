import { initializeApp } from 'firebase/app';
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
const db = getFirestore(app);

console.log('=== Consultando /patients ===');
try {
  const snap = await getDocs(collection(db, 'patients'));
  console.log(`Total pacientes en /patients: ${snap.size}`);
  snap.forEach((d) => {
    const p = d.data();
    console.log(`- Patient: [${d.id}] ${p.nombre} (HC: ${!!p.historiaClinicaNom004})`);
  });
} catch (e) {
  console.error('Error reading /patients:', e);
}

console.log('\n=== Consultando /hc_pacientes_global ===');
try {
  const snap = await getDocs(collection(db, 'hc_pacientes_global'));
  console.log(`Total pacientes en /hc_pacientes_global: ${snap.size}`);
  snap.forEach((d) => {
    const p = d.data();
    console.log(`- HC Global: [${d.id}] ${p.nombre} (Data: ${!!p.data})`);
  });
} catch (e) {
  console.error('Error reading /hc_pacientes_global:', e);
}
