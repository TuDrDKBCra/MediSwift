// Verifica que la ventana de impresión de los formatos hospitalarios muestre lo capturado
// en el editor (vals), no el expediente vacío. Uso: npx tsx scripts/test-print-formatos.mjs
import assert from 'node:assert/strict';

let lastHtml = '';
globalThis.alert = () => {};
globalThis.localStorage = { getItem: () => null, setItem() {}, removeItem() {} };
globalThis.window = globalThis;
globalThis.open = () => ({
  document: { open() { lastHtml = ''; }, write(h) { lastHtml += h; }, close() {} },
  focus() {}, print() {},
});

const { printOfficialByTemplateId } = await import('../src/utils/printOfficialClinical.ts');

const patient = { id: 'p1', nombre: 'Juan Pérez', primerNombre: 'Juan', apellidoPaterno: 'Pérez', sexo: 'M' }; // expediente VACÍO
const cases = {
  nota_hc: { motivoConsulta: 'MOTIVO-XYZ-1', padecimientoActual: 'PADEC-XYZ-2', exploracionFisica: 'EXPL-XYZ-3', estudiosAuxiliares: 'EST-XYZ-4', diagnostico: 'DX-XYZ-5', tratamientoPlan: 'PLAN-XYZ-6', antecedentesHeredofamiliares: 'AHF-XYZ-7' },
  nota_hc_ped: { motivoConsulta: 'MOTIVO-XYZ-1', padecimientoActual: 'PADEC-XYZ-2', estudiosAuxiliares: 'EST-XYZ-4', diagnostico: 'DX-XYZ-5', tratamientoPlan: 'PLAN-XYZ-6' },
  nota_hc_rn: { diagnostico: 'DX-XYZ-5', tratamientoPlan: 'PLAN-XYZ-6' },
  nota_evolucion: { subjetivo: 'EVOL-XYZ-1', objetivo: 'LABS-XYZ-2', analisis: 'DX-XYZ-3', plan: 'PLAN-XYZ-4', pronostico: 'PRON-XYZ-5' },
  nota_resumen: { cuerpoResumen: 'RESUMEN-XYZ-1', diasReposo: 'REPOSO-XYZ-2', observaciones: 'OBS-XYZ-3' },
  sol_lab: { estudios: 'LAB-XYZ-1', diagnostico: 'DX-XYZ-2' },
};
let fails = 0;
const check = (name, cond, detail = '') => {
  if (!cond) fails++;
  console.log(`${cond ? 'OK  ' : 'FAIL'} ${name}${!cond && detail ? ' → ' + detail : ''}`);
};
const run = (pat, id, vals) => { lastHtml = ''; const ok = printOfficialByTemplateId(pat, id, vals, {}); return ok; };

// 1) Expediente vacío + valores del editor => se imprimen
for (const [id, vals] of Object.entries(cases)) {
  const ok = run(patient, id, vals);
  const missing = Object.values(vals).filter((v) => !lastHtml.includes(v));
  check(`editor → impresión: ${id}`, ok && missing.length === 0, 'faltan: ' + missing.join(','));
}

// 2) Expediente LLENO + editor vacío => se imprime lo guardado
const filled = {
  ...patient,
  acheSwift: { rev: 1, savedAt: '', source: 'medi-swift', data: { motivo: 'GUARDADO-MOTIVO', dx: 'GUARDADO-DX', ne_evolucion: 'GUARDADO-EVOL' } },
  historiaClinicaNom004: { motivoConsulta: 'GUARDADO-MOTIVO-NOTA', padecimientoActual: 'GUARDADO-PADEC', diagnostico: 'GUARDADO-DX-NOTA', tratamientoPlan: 'GUARDADO-PLAN', exploracionFisica: 'GUARDADO-EXPL' },
};
const emptyHc = { motivoConsulta: '', padecimientoActual: '', exploracionFisica: '', diagnostico: '', tratamientoPlan: '' };
run(filled, 'nota_hc', emptyHc);
check('expediente lleno + editor vacío (HC): imprime guardado', ['GUARDADO-MOTIVO-NOTA', 'GUARDADO-PADEC', 'GUARDADO-DX-NOTA', 'GUARDADO-PLAN', 'GUARDADO-EXPL'].every((t) => lastHtml.includes(t)));
check('editor vacío: conserva textos por defecto de exploración (comportamiento previo)', lastHtml.includes('Normocéfalo'));
run(filled, 'nota_evolucion', { subjetivo: '', objetivo: '', analisis: '', plan: '', pronostico: '' });
check('expediente lleno + editor vacío (evolución): imprime guardado', lastHtml.includes('GUARDADO-PADEC') && lastHtml.includes('GUARDADO-DX-NOTA'));

// 3) Escape HTML de < y &
const evil = 'A<b>x</b> & <script>alert(1)</script>';
for (const id of ['nota_hc', 'nota_hc_ped', 'nota_hc_rn', 'nota_evolucion', 'nota_resumen', 'sol_lab']) {
  const vals = { motivoConsulta: evil, diagnostico: evil, exploracionFisica: evil, tratamientoPlan: evil, subjetivo: evil, objetivo: evil, analisis: evil, plan: evil, cuerpoResumen: evil, diasReposo: evil, observaciones: evil, titulo: evil, destinatario: evil, estudios: evil };
  run(patient, id, vals);
  check(`escapa HTML: ${id}`, !lastHtml.includes('<script>alert(1)</script>') && !lastHtml.includes('<b>x</b>') && lastHtml.includes('&lt;script&gt;'));
}

// 4) Exploración capturada => bloque único, sin textos normales por defecto
const DEFAULTS = ['Normocéfalo', 'Normotérmica', 'Campos pulmonares bien ventilados', 'Ruidos cardiacos rítmicos', 'Blando, depresible', 'Diferidos / acorde', 'Simétricas, pulsos', 'Funciones mentales conservadas', 'Sin deformidades ni dolor'];
for (const id of ['nota_hc', 'nota_hc_ped', 'nota_hc_rn']) {
  run(patient, id, { exploracionFisica: 'EXPL-CAPTURADA-ÚNICA' });
  const leaked = DEFAULTS.filter((d) => lastHtml.includes(d));
  check(`exploración capturada → bloque único: ${id}`, lastHtml.includes('EXPL-CAPTURADA-ÚNICA') && lastHtml.includes('Exploración física') && leaked.length === 0, 'defaults impresos: ' + leaked.join(' | '));
}
// exploración con campos sueltos explícitos guardados: se conservan (no se pierde información)
run({ ...patient, acheSwift: { rev: 1, savedAt: '', source: 'medi-swift', data: { ef_torax: 'TORAX-EXPLICITO' } } }, 'nota_hc', { exploracionFisica: 'EXPL-CAPTURADA-ÚNICA' });
check('exploración: campos sueltos explícitos guardados se conservan', lastHtml.includes('TORAX-EXPLICITO') && !lastHtml.includes('Normocéfalo'));

// 5) Resumen: reposo / validez por defecto no se imprimen; editados sí; título y destinatario sí
const { TEMPLATE_NOTA_RESUMEN } = await import('../src/constants/clinicalTemplates.ts');
const d = TEMPLATE_NOTA_RESUMEN.defaultFields;
run(patient, 'nota_resumen', { ...d, cuerpoResumen: 'CUERPO-XYZ', titulo: 'TITULO-XYZ', destinatario: 'DESTINATARIO-XYZ' });
check('resumen: reposo por defecto NO se imprime', !lastHtml.includes('3 a 5 días de reposo'));
check('resumen: cláusula de validez por defecto NO se imprime', !lastHtml.includes('fines legales, administrativos o laborales'));
check('resumen: título y destinatario capturados SÍ se imprimen', lastHtml.includes('TITULO-XYZ') && lastHtml.includes('DESTINATARIO-XYZ'));
check('resumen: cuerpo capturado se imprime', lastHtml.includes('CUERPO-XYZ'));
run(patient, 'nota_resumen', { ...d, cuerpoResumen: 'CUERPO-XYZ', diasReposo: 'REPOSO-EDITADO-7', observaciones: 'VALIDEZ-EDITADA' });
check('resumen: reposo y validez editados SÍ se imprimen', lastHtml.includes('REPOSO-EDITADO-7') && lastHtml.includes('VALIDEZ-EDITADA'));

// 6) defaultFields REALES de las plantillas no deben pisar lo guardado ni imprimirse como propios
const { TEMPLATE_NOTA_EVOLUCION } = await import('../src/constants/clinicalTemplates.ts');
const evDefaults = TEMPLATE_NOTA_EVOLUCION.defaultFields;
run(filled, 'nota_evolucion', { ...evDefaults });
check(
  'evolución con defaultFields completos + expediente lleno → imprime el expediente',
  lastHtml.includes('GUARDADO-PADEC') && lastHtml.includes('GUARDADO-DX-NOTA') && lastHtml.includes('GUARDADO-PLAN') &&
    !lastHtml.includes('adecuada evolución clínica') && !lastHtml.includes('campos pulmonares limpios') &&
    !lastHtml.includes('evolución clínica y hemodinámica favorable') && !lastHtml.includes('Valorar pase a manejo ambulatorio'),
);
run(patient, 'nota_evolucion', { ...evDefaults, plan: 'PLAN-REAL-EDITADO' });
check('evolución: defaults no impresos y lo editado sí (expediente vacío)', lastHtml.includes('PLAN-REAL-EDITADO') && !lastHtml.includes('adecuada evolución clínica'));

const { generateSoapSummary } = await import('../src/utils/generateSoapSummary.ts');
const soapPatient = { ...filled, edad: 40, diagnostico: 'DX-SOAP-AUTO' };
const auto = generateSoapSummary(soapPatient);
run(soapPatient, 'nota_resumen', { ...d });
const esc = (t) => t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#039;');
check(
  'resumen con cuerpoResumen por defecto → imprime el resumen automático',
  !lastHtml.includes('estabilidad hemodinámica satisfactoria') && auto.length > 0 && lastHtml.includes(esc(auto[0]).slice(0, 60)),
  'auto[0]=' + (auto[0] || '').slice(0, 60),
);

assert.equal(fails, 0, `${fails} verificación(es) fallaron`);
console.log('Todas las verificaciones de impresión pasaron.');
