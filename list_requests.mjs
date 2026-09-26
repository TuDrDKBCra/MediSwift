
import { initializeApp } from 'firebase/app';
import { getFirestore, collection, getDocs } from 'firebase/firestore';

const firebaseConfig = {
  apiKey: 'AIzaSyDXdYJitkWce4HGzw-o0Pw9dZuuyoKTVuA',
  projectId: 'mediswift-hospital',
};

const app = initializeApp(firebaseConfig);
const db = getFirestore(app);

async function run() {
  const querySnapshot = await getDocs(collection(db, 'pharmacy_requests'));
  querySnapshot.forEach((doc) => {
    const data = doc.data();
    if (data.status === 'pendiente' || data.status === 'aceptada') {
      console.log('ID:', doc.id);
      console.log('Paciente:', data.patientNombre);
      console.log('Status:', data.status);
      console.log('Items:', JSON.stringify(data.items));
      console.log('---');
    }
  });
}
run();

