
import { initializeApp } from 'firebase/app';
import { getFirestore, doc, getDoc } from 'firebase/firestore';

const firebaseConfig = {
  apiKey: 'AIzaSyDXdYJitkWce4HGzw-o0Pw9dZuuyoKTVuA',
  projectId: 'mediswift-hospital',
};

const app = initializeApp(firebaseConfig);
const db = getFirestore(app);

const medIds = [
  'ondansetrón-8-mg/4-ml-sol-iny',
  'metoclopramida-10-mg/2-ml-sol-iny',
  'ceftriaxona-1-g-sol-iny',
  'metronidazol-500-mg/100-ml-sol-iny'
];

async function run() {
  for (const id of medIds) {
    const d = await getDoc(doc(db, 'med_stock', id));
    if (d.exists()) {
      console.log(id, d.data().stock);
    } else {
      console.log(id, 'NOT FOUND');
    }
  }
}
run();

