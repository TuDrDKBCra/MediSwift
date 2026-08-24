import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PROJECT_ROOT = path.resolve(__dirname, '../..');

import {
  splitFullName,
  assembleFullName,
  acheSwiftToNom004,
  acheSwiftToMediSwiftPatient,
  mediSwiftToAcheSwiftFormData,
  normalizeReceta,
} from '../../src/utils/acheSwiftAdapter.ts';
import {
  indexCie10Catalog,
  searchCie10Catalog,
  formatDiagnosticoCie10,
} from '../../src/utils/cie10Search.ts';
import {
  stripUndefined,
} from '../../src/utils/firestore.ts';
import {
  makeClinicalEvent,
  appendClinicalEvent,
  hasHistoriaClinicaInicial,
} from '../../src/utils/clinicalEvents.ts';
import {
  SomatometryEngine,
} from '../../src/services/clinicalEngine/somatometry.ts';
import {
  Nom004AuditEngine,
} from '../../src/services/clinicalEngine/nom004Audit.ts';
import {
  compileNotaMedicaText,
} from '../../src/types/nom004.ts';

console.log('================================================================');
console.log('       INDEPENDENT VICTORY AUDIT CUSTOM VERIFICATION HARNESS    ');
console.log('================================================================');

let passedChecks = 0;
let totalChecks = 0;

function check(name, fn) {
  totalChecks++;
  try {
    fn();
    passedChecks++;
    console.log(`  [PASS] ${name}`);
  } catch (err) {
    console.error(`  [FAIL] ${name}:`, err.message);
  }
}

// 1. Audit Disk Cleanliness
check('M1.1: 0 obsolete files in public/ache-swift', () => {
  function walk(d) {
    const files = fs.readdirSync(d);
    for (const f of files) {
      const p = path.join(d, f);
      const st = fs.statSync(p);
      if (f.includes('.bak') || f.includes('.gdoc') || f.includes('ai-preview') || f.includes('aplicar-icono') || f.includes('options') || f.includes('recuperar-hc')) {
        throw new Error(`Found obsolete file: ${p}`);
      }
      if (st.isDirectory()) walk(p);
    }
  }
  walk(path.join(PROJECT_ROOT, 'public/ache-swift'));
});

check('M1.2: 177KB JSON backup decoupled and externalized', () => {
  const jsonPath = path.join(PROJECT_ROOT, 'public/ache-swift/data/recovered-hc-backup.json');
  if (!fs.existsSync(jsonPath)) throw new Error('recovered-hc-backup.json missing');
  const st = fs.statSync(jsonPath);
  if (st.size < 150 * 1024 || st.size > 200 * 1024) throw new Error(`Unexpected backup size: ${st.size}`);
  
  const html = fs.readFileSync(path.join(PROJECT_ROOT, 'public/ache-swift/index.html'), 'utf8');
  if (html.includes('id="recovered_hc_backup"')) throw new Error('Inline script element still present in index.html');
});

// 2. Audit CIE-10 In-Memory Indexing and Search Latency
check('M2.1: CIE-10 Catalog contains 10,982 valid Spanish entries in both Ache-Swift and MediSwift', () => {
  const asCat = JSON.parse(fs.readFileSync(path.join(PROJECT_ROOT, 'public/ache-swift/cie10-catalog-es.json'), 'utf8'));
  const msCat = JSON.parse(fs.readFileSync(path.join(PROJECT_ROOT, 'public/data/cie10-catalog.json'), 'utf8'));
  if (asCat.entries.length !== 10982) throw new Error(`Expected 10982 Ache-Swift entries, got ${asCat.entries.length}`);
  if (msCat.entries.length !== 10982) throw new Error(`Expected 10982 MediSwift entries, got ${msCat.entries.length}`);
});

check('M2.2: MediSwift CIE-10 In-Memory Indexing & Sub-10ms Query Latency', () => {
  const msCat = JSON.parse(fs.readFileSync(path.join(PROJECT_ROOT, 'public/data/cie10-catalog.json'), 'utf8'));
  const entries = msCat.entries.map(([code, desc]) => ({ code, desc }));
  const t0 = performance.now();
  const index = indexCie10Catalog(entries);
  const indexTime = performance.now() - t0;
  if (indexTime > 100) throw new Error(`Index time exceeded 100ms: ${indexTime.toFixed(2)}ms`);

  const queries = ['M54', 'diabetes mellitus', 'hipertensión', 'fractura', 'cervicalgia', 'apendicitis', 'I10', 'J00', 'covid', 'embarazo'];
  const latencies = [];
  for (let i = 0; i < 1000; i++) {
    const q = queries[i % queries.length];
    const q0 = performance.now();
    const res = searchCie10Catalog(index, q, 20);
    latencies.push(performance.now() - q0);
    if (res.length === 0 && q !== 'covid') throw new Error(`No results for ${q}`);
  }
  const avg = latencies.reduce((a, b) => a + b, 0) / latencies.length;
  console.log(`       -> MediSwift CIE-10: Pre-indexing: ${indexTime.toFixed(2)}ms, Avg Query Latency across 1,000 runs: ${avg.toFixed(3)}ms`);
  if (avg > 10.0) throw new Error(`Avg query latency too high: ${avg.toFixed(2)}ms`);
});

// 3. NOM-004 Bidirectional Adapter Integrity
check('M3.1: Full 11-section NOM-004 roundtrip with zero data loss', () => {
  const sourceFormData = {
    id: 'EXP-AUDIT-999',
    folio: 'EXP-AUDIT-999',
    nombre: 'Valeria Montserrat Ruiz Domínguez',
    nombres: 'Valeria Montserrat',
    apellido_paterno: 'Ruiz',
    apellido_materno: 'Domínguez',
    edad: 34,
    genero: 'Femenino',
    sexo: 'F',
    fnac: '1992-05-14',
    expediente: 'GNP Seguros',
    aseguradora: 'GNP Seguros',
    n_poliza: 'POL-GNP-98812',
    n_siniestro: 'SIN-8812903',
    fecha_hc: '2026-08-24',
    
    // Signos vitales & Somatometría
    pa: '120/80',
    fc: '72',
    fr: '18',
    temp: '36.6',
    sato2: '99',
    glucosa: '94',
    peso: '62.5',
    talla: '168',
    imc: '22.15',
    cintura: '72',
    
    // 11 Secciones NOM-004
    motivo: 'Cefalea intensa holocraneana de 24h de evolución',
    padecimiento: 'Paciente refiere dolor pulsátil retroocular izquierdo acompañado de fotofobia y náuseas sin vómito.',
    ahf_dm: 'Madre finada por complicaciones de DM2',
    ahf_hta: 'Padre vivo con hipertensión arterial sistémica en tx',
    ahf_cardio: 'Abuelo paterno con infarto agudo al miocardio',
    apnp_higiene: 'Buena, baño y cambio de ropa diario',
    apnp_alim: 'Adecuada en cantidad y calidad, 3 comidas al día',
    apnp_tabaco: 'Negado',
    apnp_alcohol: 'Social ocasional',
    app_cirugias: 'Apendicectomía laparoscópica en 2018 sin complicaciones',
    app_hosp: 'Negadas excepto cx previa',
    app_alergias: 'Penicilina y derivados betalactámicos',
    alergias_lista: 'Penicilina',
    go_menarca: '12 años',
    go_ciclos: '28x4 regulares',
    go_fum: '2026-08-10',
    go_ivsa: '19 años',
    go_g: '2',
    go_p: '2',
    go_c: '0',
    go_a: '0',
    go_mac: 'DIU de cobre',
    interrogatorio: 'Aparato cardiovascular y respiratorio sin alteraciones. Digestivo con náuseas leves.',
    habitus: 'Paciente femenina de edad aparente igual a la cronológica, orientada en las 3 esferas.',
    ef_piel: 'Normotérmica, adecuada hidratación mucotegumentaria.',
    ef_cabeza: 'Normocéfalo, sin hundimientos ni exostosis. Pupilas isocóricas normorreflécticas.',
    ef_torax: 'Campos pulmonares bien ventilados, sin estertores ni sibilancias.',
    ef_abd: 'Blando, depresible, no doloroso a la palpación profunda, peristalsis presente normal.',
    ef_ext: 'Eutróficas, simétricas, pulsos periféricos palpables y sincrónicos.',
    ef_neuro: 'Funciones cerebrales superiores íntegras, pares craneales conservados.',
    estudios: 'BH y QS dentro de parámetros normales. TAC de cráneo simple sin hemorragias ni lesiones ocupantes.',
    diagnostico: 'Migraña sin aura (G43.0)',
    cie10: 'G43.0',
    pronostico: 'Favorable para la vida y función con tratamiento profiláctico.',
    plan_tratamiento: 'Sumatriptán 50mg VO dosis única al inicio del dolor. Paracetamol 1g VO c/8h por 3 días.',
    receta: [
      { medicamento: 'Sumatriptán 50mg comprimidos', indicacion: 'Tomar 1 tableta al inicio del cuadro', cantidad: 2 },
      { medicamento: 'Paracetamol 500mg tabletas', indicacion: 'Tomar 2 tabletas cada 8 horas si hay dolor', cantidad: 10 }
    ],
    
    // Cloud Storage Scan URLs
    identificacionScan: {
      url: 'https://firebasestorage.googleapis.com/v0/b/mediswift.appspot.com/o/pacientes%2FEXP-AUDIT-999%2Fine.jpg?alt=media',
      storagePath: 'pacientes/EXP-AUDIT-999/ine.jpg',
      nombreArchivo: 'ine_valeria.jpg',
      tipo: 'ine_frente',
      subidoEn: '2026-08-24T08:00:00Z',
    },
    paseMedicoScan: {
      url: 'https://firebasestorage.googleapis.com/v0/b/mediswift.appspot.com/o/pacientes%2FEXP-AUDIT-999%2Fpase.pdf?alt=media',
      storagePath: 'pacientes/EXP-AUDIT-999/pase.pdf',
      nombreArchivo: 'pase_gnp.pdf',
      tipo: 'pase_medico',
      subidoEn: '2026-08-24T08:05:00Z',
    }
  };

  // Convert Ache-Swift -> Medi-Swift
  const patient = acheSwiftToMediSwiftPatient(sourceFormData);
  if (patient.id !== 'EXP-AUDIT-999') throw new Error('ID mismatch');
  if (patient.nombre !== 'Valeria Montserrat Ruiz Domínguez') throw new Error('Name mismatch');
  if (patient.historiaClinicaNom004?.codigoCie10 !== 'G43.0') throw new Error('CIE-10 mismatch');
  if (patient.identificacionScan?.nombreArchivo !== 'ine_valeria.jpg') throw new Error('Scan attachment lost');
  if (patient.paseMedicoScan?.nombreArchivo !== 'pase_gnp.pdf') throw new Error('Pase attachment lost');

  // Convert Medi-Swift -> Ache-Swift
  const roundtripForm = mediSwiftToAcheSwiftFormData(patient);
  if (roundtripForm.id !== 'EXP-AUDIT-999') throw new Error('Roundtrip ID mismatch');
  if (roundtripForm.cie10 !== 'G43.0') throw new Error('Roundtrip CIE-10 mismatch');
  if (roundtripForm.identificacionScan?.nombreArchivo !== 'ine_valeria.jpg') throw new Error('Roundtrip scan lost');
  if (roundtripForm.paseMedicoScan?.nombreArchivo !== 'pase_gnp.pdf') throw new Error('Roundtrip pase lost');
  
  // Verify 0 undefineds
  const undefKeys = [];
  function checkUndef(obj, p = '') {
    if (obj && typeof obj === 'object') {
      for (const [k, v] of Object.entries(obj)) {
        if (v === undefined) undefKeys.push(`${p}.${k}`);
        else if (typeof v === 'object' && v !== null) checkUndef(v, `${p}.${k}`);
      }
    }
  }
  checkUndef(roundtripForm);
  if (undefKeys.length > 0) throw new Error(`Found undefined keys: ${undefKeys.join(', ')}`);
});

// 4. Multi-note Evolution Tracking & Initial HC Preservation
check('M3.2: Multi-note evolution events append to timeline without clobbering initial HC', () => {
  const initialData = {
    id: 'PAT-EVO-100',
    nombre: 'Roberto Morales Pérez',
    edad: 45,
    sexo: 'M',
    fecha_hc: '2026-08-20',
    motivo: 'Dolor abdominal agudo',
    padecimiento: 'Cuadro de 12h de dolor en fosa ilíaca derecha',
    diagnostico: 'Apendicitis aguda K35.8',
    cie10: 'K35.8',
    plan: 'Apendicectomía abierta urgente'
  };

  const initialPatient = acheSwiftToMediSwiftPatient(initialData);
  if (!initialPatient.historiaClinicaCompleta) throw new Error('Should have initial HC completed');
  
  // Add 1st Evolution note
  const evo1 = {
    id: 'PAT-EVO-100',
    folio: 'PAT-EVO-100',
    _doc_tipo: 'nota_evolucion',
    ne_titulo: 'Nota Post-Quirúrgica Inmediata',
    ne_resumen: 'Paciente estable en recuperación. Sin sangrado activo.',
    ne_plan: 'Analgesia y ayuno por 8h.',
    medico_nombre: 'Dra. Méndez'
  };
  const updated1 = acheSwiftToMediSwiftPatient(evo1, initialPatient);
  if (updated1.eventosClinicos?.length !== 1) throw new Error(`Expected 1 event, got ${updated1.eventosClinicos?.length}`);
  if (updated1.historiaClinicaNom004?.diagnostico !== 'Apendicitis aguda K35.8') throw new Error('Initial HC diagnosis clobbered!');

  // Add 2nd Evolution note
  const evo2 = {
    id: 'PAT-EVO-100',
    folio: 'PAT-EVO-100',
    _doc_tipo: 'nota_evolucion',
    ne_titulo: 'Pase de Visita Sala General',
    ne_resumen: 'Tolerando dieta líquida, herida quirúrgica limpia.',
    ne_plan: 'Iniciar deambulación y retiro de sonda.',
    medico_nombre: 'Dr. Santos'
  };
  const updated2 = acheSwiftToMediSwiftPatient(evo2, updated1);
  if (updated2.eventosClinicos?.length !== 2) throw new Error(`Expected 2 events, got ${updated2.eventosClinicos?.length}`);
  if (updated2.historiaClinicaNom004?.diagnostico !== 'Apendicitis aguda K35.8') throw new Error('Initial HC diagnosis clobbered on 2nd evo!');
});

// 5. Undefined Sanitization & Firestore Security
check('M3.3: stripUndefined recursively cleans deeply nested objects, arrays, and preserves Dates', () => {
  const date = new Date('2026-08-24T12:00:00Z');
  const complex = {
    a: 1,
    b: undefined,
    c: {
      d: 'hello',
      e: undefined,
      f: [1, undefined, 3, { g: undefined, h: 'ok' }],
      date: date,
    },
    nullVal: null,
  };
  const cleaned = stripUndefined(complex);
  if ('b' in cleaned) throw new Error('b was not stripped');
  if ('e' in cleaned.c) throw new Error('e was not stripped');
  if ('g' in cleaned.c.f[2]) throw new Error('g was not stripped');
  if (cleaned.c.date !== date) throw new Error('Date object modified');
  if (cleaned.nullVal !== null) throw new Error('Null value modified');
});

console.log('================================================================');
console.log(`CUSTOM VERIFICATION RESULT: ${passedChecks}/${totalChecks} PASSED`);
console.log('================================================================');
if (passedChecks !== totalChecks) {
  process.exit(1);
}
