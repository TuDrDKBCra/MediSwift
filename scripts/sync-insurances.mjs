import { initializeApp } from 'firebase/app';
import { getFirestore, doc, setDoc, getDocs, collection, deleteDoc } from 'firebase/firestore';
import crypto from 'crypto';

const firebaseConfig = { projectId: 'mediswift-hospital' };
const app = initializeApp(firebaseConfig);
const db = getFirestore(app);

const ASEGURADORAS_CON_FORMATOS = [
  { id: 'qualitas', nombre: 'Quálitas Compañía de Seguros', alias: 'Quálitas', formatos: ['Informe médico'], autoFill: true },
  { id: 'chubb', nombre: 'CHUBB Seguros México', alias: 'CHUBB', formatos: ['Informe médico'], autoFill: true },
  { id: 'banorte', nombre: 'Grupo Financiero Banorte', alias: 'Banorte', formatos: ['Informe médico'], autoFill: false },
  { id: 'metlife', nombre: 'MetLife México', alias: 'MetLife', formatos: ['Informe médico'], autoFill: false },
  { id: 'axa', nombre: 'AXA Seguros México', alias: 'AXA', formatos: ['Informe médico'], autoFill: false },
  { id: 'gnp', nombre: 'GNP Seguros', alias: 'GNP', formatos: ['Informe médico'], autoFill: true },
  { id: 'monterrey', nombre: 'Seguros Monterrey New York Life', alias: 'Seguros Monterrey', formatos: ['Informe médico'], autoFill: false },
  { id: 'mapfre', nombre: 'Mapfre México', alias: 'Mapfre', formatos: ['Informe médico'], autoFill: false },
  { id: 'inbursa', nombre: 'Seguros Inbursa', alias: 'Inbursa', formatos: ['Informe médico'], autoFill: false },
  { id: 'particular', nombre: 'Consultas Privadas / Particular', alias: 'Particular', formatos: ['Historia clínica'], onlyHistoriaClinica: true }
];

async function sync() {
  try {
    // 1. Force the legacy hc_aseguradoras_cat
    // But wait, earlier I saw hc_aseguradoras_cat stores an array directly? 
    // Or a document containing list? In useInsurerFormats, we write directly? 
    // No, useInsurerFormats does:
    // await setDoc(REF, { insurers });
    await setDoc(doc(db, 'settings', 'hc_aseguradoras_cat'), { 
      insurers: ASEGURADORAS_CON_FORMATOS.map(a => ({
        id: a.id,
        nombre: a.nombre,
        formatos: a.formatos.map(f => ({ id: crypto.randomUUID(), nombre: f }))
      }))
    });
    console.log('Updated settings/hc_aseguradoras_cat');
    
    // 2. Clear old templates that aren't the 9 default
    const snap = await getDocs(collection(db, 'insurance_templates'));
    const keepKeys = ['qualitas', 'chubb', 'banorte', 'metlife', 'axa', 'gnp', 'monterrey', 'mapfre', 'inbursa'];
    for (const d of snap.docs) {
      if (!keepKeys.includes(d.data().insurerKey)) {
        await deleteDoc(d.ref);
        console.log('Deleted extra template:', d.id, d.data().insurerKey);
      }
    }
    
    process.exit(0);
  } catch (err) {
    console.error(err);
    process.exit(1);
  }
}
sync();
