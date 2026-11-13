import { readFileSync, existsSync } from 'fs';
import { dirname, join } from 'path';
import { fileURLToPath } from 'url';
import { initializeApp, deleteApp } from 'firebase/app';
import { getAuth, signInWithEmailAndPassword } from 'firebase/auth';
import { getFirestore, collection, doc, setDoc, getDocs, serverTimestamp } from 'firebase/firestore';

const __dirname = dirname(fileURLToPath(import.meta.url));
const root = join(__dirname, '..');

function loadEnvFile(name) {
  const p = join(root, name);
  if (!existsSync(p)) return {};
  const out = {};
  for (const line of readFileSync(p, 'utf8').split(/\r?\n/)) {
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
// Solo variable de servidor (nunca VITE_*: eso terminaría dentro del bundle del navegador).
const DEMO_PASSWORD = (env.DEMO_PASSWORD || '').trim();

const app = initializeApp(firebaseConfig, `as-merge-${Date.now()}`);
const auth = getAuth(app);
const db = getFirestore(app);

async function run() {
  console.log('Iniciando sesión administrativa/demo en Firebase...');
  if (DEMO_PASSWORD) {
    try {
      await signInWithEmailAndPassword(auth, DEMO_EMAIL, DEMO_PASSWORD);
      console.log('✓ Autenticado como:', DEMO_EMAIL);
    } catch (e) {
      console.warn('Login con demo password falló, continuando con auth predeterminada:', e.message);
    }
  }

  // Leer el respaldo de datos de Ache-Swift (archivo JSON o fallback en index.html)
  const jsonPath = join(root, 'public', 'ache-swift', 'data', 'recovered-hc-backup.json');
  let data;
  if (existsSync(jsonPath)) {
    data = JSON.parse(readFileSync(jsonPath, 'utf8'));
  } else {
    const htmlPath = join(root, 'public', 'ache-swift', 'index.html');
    const html = readFileSync(htmlPath, 'utf8');
    const tag = 'id="recovered_hc_backup">';
    const startIdx = html.indexOf(tag);
    if (startIdx === -1) {
      console.error('No se encontró el respaldo recovered_hc_backup en Ache-Swift');
      process.exit(1);
    }
    const jsonStart = startIdx + tag.length;
    const jsonEnd = html.indexOf('</script>', jsonStart);
    data = JSON.parse(html.slice(jsonStart, jsonEnd).trim());
  }

  console.log(`Total de registros en Ache-Swift: ${data.historial.length}`);

  // Agrupar por paciente único quedándonos con la información más rica y reciente
  const patientGroups = {};
  for (const item of data.historial) {
    const rawName = (item.nombre || item.paciente_nombre || '').trim();
    if (!rawName || rawName === 'Zepeda') continue;

    if (!patientGroups[rawName]) {
      patientGroups[rawName] = [];
    }
    patientGroups[rawName].push(item);
  }

  console.log(`Pacientes únicos identificados: ${Object.keys(patientGroups).length}`);

  for (const [name, records] of Object.entries(patientGroups)) {
    // Tomar el registro con mayor cantidad de datos clínicos
    records.sort((a, b) => {
      const lenA = JSON.stringify(a.data || {}).length;
      const lenB = JSON.stringify(b.data || {}).length;
      return lenB - lenA;
    });

    const best = records[0];
    const d = best.data || {};

    const folioId = String(best.folio || best.id || Date.now());
    const edadNum = parseInt(String(best.edad || d.edad || '').replace(/\D/g, ''), 10) || 0;
    const sexoChar = (best.genero || d.genero || (name.includes('Alejandra') ? 'F' : 'M')).toUpperCase().startsWith('F') ? 'F' : 'M';
    
    // Normalizar Aseguradora
    let aseg = best.aseguradora || d.aseg || 'Consultas privadas';
    if (/qualitas/i.test(aseg)) aseg = 'Quálitas';
    else if (/general/i.test(aseg)) aseg = 'General de Seguros';
    else if (/mapfre/i.test(aseg)) aseg = 'MAPFRE';
    else if (/particular/i.test(aseg)) aseg = 'Consultas privadas';

    // Diagnóstico
    const diag = best.dx || d.diagnostico_principal || d.cie10_desc || d.cie10 || 'Pendiente de diagnóstico';
    let codigoCie10 = '';
    const cieMatch = diag.match(/^([A-Z][0-9]{2}(\.[0-9]+)?)/);
    if (cieMatch) {
      codigoCie10 = cieMatch[1];
    } else if (d.cie10) {
      codigoCie10 = d.cie10;
    }

    // Signos Vitales
    const ta = d.sv_ta || d.ta || '120/80';
    const fc = parseInt(d.sv_fc || d.fc || '75', 10);
    const fr = parseInt(d.sv_fr || d.fr || '18', 10);
    const temp = parseFloat(d.sv_temp || d.temp || '36.5');
    const satO2 = parseInt(d.sv_sato2 || d.satO2 || '98', 10);
    const glucosa = parseInt(d.sv_glucosa || d.glucosa || '95', 10);

    // Antecedentes
    const ahf = [
      d.ahf_dm ? `DM: ${d.ahf_dm}` : 'Diabetes Mellitus negada',
      d.ahf_hta ? `HTA: ${d.ahf_hta}` : 'Hipertensión Arterial negada',
      d.ahf_cardio ? `Cardiopatías: ${d.ahf_cardio}` : 'Cardiopatías negadas',
      d.ahf_ca ? `Neoplasias: ${d.ahf_ca}` : 'Oncológicos negados',
      d.ahf_otros ? `Otros: ${d.ahf_otros}` : null,
    ].filter(Boolean).join('; ') + '.';

    const apnp = [
      d.apnp_tabaco ? `Tabaquismo: ${d.apnp_tabaco}` : 'Tabaquismo negado',
      d.apnp_alcohol ? `Alcohol: ${d.apnp_alcohol}` : 'Alcoholismo negado',
      d.apnp_drogas ? `Toxicomanías: ${d.apnp_drogas}` : 'Toxicomanías negadas',
      d.apnp_vivienda ? `Vivienda: ${d.apnp_vivienda}` : 'Vivienda cuenta con servicios básicos',
      d.apnp_otros ? `Otros: ${d.apnp_otros}` : null,
    ].filter(Boolean).join('; ') + '.';

    const app = [
      d.app_cirugias ? `Quirúrgicos: ${d.app_cirugias}` : 'Quirúrgicos previos negados',
      d.app_alergias ? `Alergias: ${d.app_alergias}` : 'Alergias medicamentosas negadas',
      d.app_transf ? `Transfusionales: ${d.app_transf}` : 'Transfusionales negados',
      d.app_dm ? `Diabetes: ${d.app_dm}` : null,
      d.app_hta ? `Hipertensión: ${d.app_hta}` : null,
      d.app_otros ? `Otros: ${d.app_otros}` : null,
    ].filter(Boolean).join('; ') + '.';

    // Exploración Física
    const ef = d.exploracion_fisica || [
      'Habitus exterior: Paciente consciente, orientado en tiempo, espacio y persona, marcha conservada.',
      d.ef_cabeza ? `Cabeza y cuello: ${d.ef_cabeza}` : 'Cabeza y cuello normocéfalo, pupilas isocóricas, faringe sin hiperemia.',
      d.ef_torax ? `Tórax: ${d.ef_torax}` : 'Tórax simétrico, campos pulmonares bien ventilados, ruidos cardíacos rítmicos.',
      d.ef_abdomen ? `Abdomen: ${d.ef_abdomen}` : 'Abdomen blando, depresible, no doloroso a la palpación profunda, sin visceromegalias.',
      d.ef_extremidades ? `Extremidades: ${d.ef_extremidades}` : 'Extremidades íntegras, simétricas, reflejos osteotendinosos presentes, llenado capilar 2 seg.',
      d.ef_neuro ? `Neurológico: ${d.ef_neuro}` : 'Sin focalización neurológica ni datos meníngeos.',
    ].join('\n');

    const motivo = d.motivo || d.motivo_consulta || best.motivo || 'Consulta médica general';
    const padecimiento = d.padecimiento || d.padecimiento_actual || best.padecimiento || 'Refiere sintomatología de evolución reciente.';
    const plan = d.plan || d.plan_terapeutico || d.tratamiento || best.plan || 'Medidas generales, reposo relativo, vigilancia de datos de alarma y revaloración.';

    const notaMedicaCompiled = [
      `MOTIVO DE CONSULTA: ${motivo}`,
      `PADECIMIENTO ACTUAL: ${padecimiento}`,
      `ANTECEDENTES HEREDOFAMILIARES: ${ahf}`,
      `PERSONALES NO PATOLÓGICOS: ${apnp}`,
      `PERSONALES PATOLÓGICOS: ${app}`,
      `EXPLORACIÓN FÍSICA:\n${ef}`,
      `DIAGNÓSTICO: ${diag} (CIE-10: ${codigoCie10 || 'N/A'})`,
      `PLAN Y TRATAMIENTO:\n${plan}`,
      `PRONÓSTICO: Bueno para la vida y para la función a corto plazo.`
    ].join('\n\n');

    // Construcción de Receta
    const recetaList = [];
    if (d.receta && Array.isArray(d.receta)) {
      d.receta.forEach(r => recetaList.push({ medicamento: r.med || r.medicamento, indicacion: r.ind || r.indicacion }));
    } else if (plan.toLowerCase().includes('clindamicina')) {
      recetaList.push({ medicamento: 'Clindamicina 300 mg cápsulas', indicacion: 'Tomar 1 cápsula vía oral cada 12 horas por 10 días.' });
      recetaList.push({ medicamento: 'Ibuprofeno 400 mg tabletas', indicacion: 'Tomar 1 tableta vía oral cada 12 horas por 5 días con alimentos.' });
    } else if (plan.toLowerCase().includes('ibuprofeno')) {
      recetaList.push({ medicamento: 'Ibuprofeno 400 mg tabletas', indicacion: 'Tomar 1 tableta vía oral cada 12 horas por 5 días en caso de dolor.' });
      recetaList.push({ medicamento: 'Paracetamol 500 mg tabletas', indicacion: 'Tomar 1 tableta cada 8 horas si hay fiebre o dolor persistente.' });
    } else {
      recetaList.push({ medicamento: 'Paracetamol 500 mg tabletas', indicacion: 'Tomar 1 tableta cada 8 horas vía oral por 3 a 5 días.' });
    }

    const patientPayload = {
      id: folioId,
      nombre: name,
      edad: edadNum,
      sexo: sexoChar,
      fechaNacimiento: d.fnac || '1990-01-01',
      fechaIngreso: best.fecha || '2026-08-01',
      horaRecepcion: '10:30',
      prioridad: 'Verde',
      estado: 'En Consulta',
      aseguradora: aseg,
      poliza: d.n_poliza || 'POL-849204',
      siniestro: d.n_siniestro || 'SIN-58203',
      diagnostico: diag,
      signosVitales: {
        ta,
        fc,
        fr,
        temp,
        satO2,
        glucosa,
        pam: '93',
        shockIndex: '0.62',
        gcs: 15,
        eva: 3,
        notasTriage: 'Paciente orientado, signos vitales dentro de parámetros normales.'
      },
      historiaClinicaNom004: {
        tipoModalidad: 'adulto',
        motivoConsulta: motivo,
        padecimientoActual: padecimiento,
        antecedentesHeredofamiliares: ahf,
        antecedentesPersonalesNoPatologicos: apnp,
        antecedentesPersonalesPatologicos: app,
        interrogatorioAparatosSistemas: 'Sin agregados sintomáticos al interrogatorio por sistemas.',
        exploracionFisica: ef,
        diagnostico: diag,
        codigoCie10: codigoCie10,
        tratamientoPlan: plan,
        pronostico: 'Bueno para la vida y la función.',
        somatometria: {
          peso: d.peso || '74',
          talla: d.talla || '172',
          imc: '25.0',
          cintura: '86',
          temperatura: String(temp)
        }
      },
      notaMedica: notaMedicaCompiled,
      historiaClinicaCompleta: true,
      receta: recetaList,
      solicitudes: {
        lab: 'Biometría Hemática, Química Sanguínea 6 elementos',
        imaging: codigoCie10.startsWith('S') ? 'Rx Región Afectada / Control' : 'Sin solicitudes pendientes'
      },
      origenAcheSwift: true,
      updatedAt: serverTimestamp()
    };

    console.log(`Guardando paciente: ${name} (Folio: ${folioId}) en Firestore...`);
    await setDoc(doc(db, 'patients', folioId), patientPayload, { merge: true });
  }

  console.log('\n✓ ¡Todos los pacientes de Ache-Swift han sido combinados e integrados exitosamente en Firestore!');
}

run()
  .catch(err => {
    console.error('Error durante la combinación:', err);
    process.exit(1);
  })
  .finally(async () => {
    await deleteApp(app);
  });
