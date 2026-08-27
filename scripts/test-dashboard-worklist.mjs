import { parseIneOcrText } from '../src/utils/ineOcrParser.ts';
import { buildDashboardWorklist } from '../src/utils/dashboardWorklist.ts';

let failed = 0;
let passed = 0;
function assert(cond, msg) {
  if (cond) {
    passed++;
    console.log(`  ok  ${msg}`);
  } else {
    failed++;
    console.error(`  FAIL ${msg}`);
  }
}

console.log('INE parser + dashboard');

const ine = parseIneOcrText(`INSTITUTO NACIONAL ELECTORAL
NOMBRE
GARCIA
LOPEZ
MARIA ELENA
CURP GALM850412MDFRRR09
SEXO M
FECHA DE NACIMIENTO 12/04/1985`);
assert(ine.curp?.startsWith('GALM850412'), 'CURP');
assert(ine.sexo === 'F', 'sexo de CURP (M en CURP = mujer)');
assert(ine.nombre && ine.nombre.includes('GARCIA'), 'nombre');
assert(ine.fechaNacimiento === '1985-04-12', 'fecha de CURP');

const items = buildDashboardWorklist({
  patients: [
    {
      id: '1',
      nombre: 'A',
      estado: 'En consulta',
      aseguradora: 'Quálitas',
      prioridad: 'Verde',
      fechaIngreso: '2026-01-01',
      edad: 30,
      finanzas: {
        montoInicial: 0,
        numeroAutorizacion: 'X',
        estadoTramite: 'Autorizado',
        cargos: [
          { concepto: 'Hospitalización', monto: 5000 },
          { concepto: 'Honorarios cirujano', monto: 2000 },
        ],
        abonos: [],
      },
    },
  ],
  pharmacyRequests: [
    { id: 'r1', status: 'pendiente', items: [{ cantidad: 3 }], patientId: '1', patientNombre: 'A', area: 'urgencias', requestedBy: 'x', requestedByUid: 'u', requesterRole: 'medico', createdAt: '' },
  ],
  medStock: [{ id: 'm', codigo: '1', nombre: 'Gasa', presentacion: 'pz', stock: 2, unidad: 'pz', categoria: 'c', stockMinimo: 10 }],
});
assert(items.some((i) => i.id === 'cobro-aseguradora' && i.count === 1), 'cobro aseguradora');
assert(items.some((i) => i.id === 'honorarios' && i.count === 1), 'honorarios');
assert(items.some((i) => i.id === 'consumibles' && i.count === 1), 'consumibles');
assert(items.some((i) => i.id === 'stock' && i.count === 1), 'stock bajo');

console.log(`\n${passed} passed, ${failed} failed`);
if (failed) process.exit(1);
