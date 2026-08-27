/**
 * Una sola vez: marca todos los pacientes de MediSwift como Alta
 * y libera camas ocupadas. Los expedientes quedan en el historial.
 */
import { initializeApp } from 'firebase/app';
import {
  getFirestore,
  collection,
  getDocs,
  writeBatch,
  doc,
  serverTimestamp,
} from 'firebase/firestore';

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
const now = new Date().toISOString();

async function commitChunks(refsAndData, label) {
  const CHUNK = 400;
  let n = 0;
  for (let i = 0; i < refsAndData.length; i += CHUNK) {
    const batch = writeBatch(db);
    const slice = refsAndData.slice(i, i + CHUNK);
    for (const { ref, data } of slice) {
      batch.set(ref, data, { merge: true });
    }
    await batch.commit();
    n += slice.length;
    console.log(`  ${label}: ${n}/${refsAndData.length}`);
  }
  return n;
}

const patientsSnap = await getDocs(collection(db, 'patients'));
const toDischarge = [];
patientsSnap.forEach((d) => {
  const p = d.data();
  if (p.anulado) return;
  if (p.estado === 'Alta') return;
  toDischarge.push({
    ref: doc(db, 'patients', d.id),
    data: {
      estado: 'Alta',
      hospitalizado: false,
      altaMotivo: p.altaMotivo || 'alta_domicilio',
      camaId: null,
      camaLabel: null,
      areaId: null,
      fechaAsignacionCama: null,
      lastModifiedAt: now,
      updatedAt: serverTimestamp(),
    },
  });
});

console.log(`Pacientes a dar de alta: ${toDischarge.length} (de ${patientsSnap.size})`);
await commitChunks(toDischarge, 'patients');

const bedsSnap = await getDocs(collection(db, 'beds'));
const toFree = [];
bedsSnap.forEach((d) => {
  const b = d.data();
  if (b.status !== 'ocupada' && !b.patientId) return;
  toFree.push({
    ref: doc(db, 'beds', d.id),
    data: {
      status: 'disponible',
      patientId: null,
      patientNombre: null,
      patientPrioridad: null,
      patientEstado: null,
      assignedAt: null,
      updatedAt: now,
      notes: 'Liberada por alta masiva a historial',
    },
  });
});

console.log(`Camas a liberar: ${toFree.length} (de ${bedsSnap.size})`);
await commitChunks(toFree, 'beds');

console.log('Listo: todos los expedientes activos pasaron a Alta / historial.');
process.exit(0);
