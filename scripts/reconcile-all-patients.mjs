import { initializeApp } from 'firebase/app';
import { getFirestore, collection, doc, getDocs, setDoc, serverTimestamp } from 'firebase/firestore';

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

function stripUndefined(obj) {
  if (obj === undefined) return null;
  if (obj === null || typeof obj !== 'object') return obj;
  if (obj instanceof Date) return obj;
  if (Array.isArray(obj)) {
    return obj.filter((x) => x !== undefined).map(stripUndefined);
  }
  const out = {};
  for (const [k, v] of Object.entries(obj)) {
    if (v !== undefined) {
      out[k] = stripUndefined(v);
    }
  }
  return out;
}

function parseNombre(fullName, data) {
  if (fullName && fullName.trim()) return fullName.trim();
  if (data?.nombres) {
    return `${data.nombres} ${data.apellido_paterno || ''} ${data.apellido_materno || ''}`.trim();
  }
  return 'Paciente';
}

async function reconcile() {
  console.log('Iniciando reconciliación de /hc_pacientes_global a /patients...');
  const snap = await getDocs(collection(db, 'hc_pacientes_global'));
  console.log(`Encontrados ${snap.size} documentos en /hc_pacientes_global`);

  let count = 0;
  for (const d of snap.docs) {
    const raw = d.data();
    const data = raw.data || raw;
    const docId = d.id;
    const nombre = parseNombre(raw.nombre, data);

    const edadNum = Number(raw.edad || data.edad) || 0;
    const genero = (raw.genero === 'Masculino' || data.genero === 'Masculino' || raw.sexo === 'M') ? 'M' : 'F';

    const patientDoc = {
      id: docId,
      nombre,
      edad: edadNum,
      sexo: genero,
      fechaNacimiento: data.fnac || data.fechaNacimiento || '',
      prioridad: data.triage_prioridad || 'Verde',
      estado: data.estado || 'En consulta',
      area: data.area || 'Urgencias',
      cama: data.cama || '',
      aseguradora: raw.aseguradora || data.expediente || data.aseguradora || 'Particular',
      poliza: data.n_poliza || '',
      siniestro: data.n_siniestro || '',
      diagnostico: raw.dx || data.diagnostico || '',
      fechaIngreso: raw.fecha ? `${raw.fecha}T00:00:00.000Z` : (raw.guardado_local || new Date().toISOString()),
      signosVitales: {
        ta: data.pa || '',
        fc: Number(data.fc) || 0,
        fr: Number(data.fr) || 0,
        temp: Number(data.temp) || 0,
        satO2: Number(data.sato2) || 0,
        glucosa: Number(data.glucosa) || 0,
        peso: Number(data.peso) || 0,
        talla: Number(data.talla) || 0,
        imc: Number(data.imc) || 0,
      },
      historiaClinicaNom004: {
        motivoConsulta: data.motivo || '',
        padecimientoActual: data.padecimiento || '',
        antecedentesHeredofamiliares: data.ahf_otros || '',
        antecedentesPersonalesNoPatologicos: data.apnp_otros || '',
        antecedentesPersonalesPatologicos: data.app_otros || '',
        alergias: data.alergias_lista || '',
        interrogatorioAparatosSistemas: data.interrogatorio || '',
        exploracionFisica: data.ef_piel || data.exploracion || '',
        estudiosParaclinicos: data.estudios || '',
        diagnostico: raw.dx || data.diagnostico || '',
        codigoCie10: data.cie10 || '',
        pronostico: data.pronostico || '',
        tratamientoPlan: data.plan_tratamiento || '',
        elaboradoPor: data.medicoTratante || '',
        cedulaProfesional: data.cedulaTratante || '',
      },
      notaMedica: data.padecimiento || data.motivo || '',
      syncedFromAcheSwift: true,
      updatedAt: serverTimestamp(),
      lastModifiedAt: new Date().toISOString(),
    };

    await setDoc(doc(db, 'patients', docId), stripUndefined(patientDoc), { merge: true });
    count++;
    console.log(`[${count}/${snap.size}] Sincronizado: ${docId} - ${nombre}`);
  }

  console.log(`\nReconciliación completada exitosamente. ${count} pacientes ahora en /patients!`);
}

reconcile().catch(console.error);
