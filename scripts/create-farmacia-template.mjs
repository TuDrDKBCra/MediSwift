/**
 * Genera plantilla Excel de inventario para importar en MediSwift Farmacia.
 * Uso: node scripts/create-farmacia-template.mjs
 */
import * as XLSX from 'xlsx';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const outDir = path.join(__dirname, '..', 'public', 'data');
const outPath = path.join(outDir, 'Plantilla_Inventario_Farmacia_MediSwift.xlsx');

const headers = [
  'N°',
  'Código',
  'Nombre',
  'Categoría',
  'Presentación',
  'Lote',
  'Fecha caducidad',
  'Stock',
  'Unidad',
  'Reserva1',
  'Reserva2',
  'Días restantes',
  'Estado semáforo',
  'Stock mínimo',
  'Alerta stock',
  'Ubicación',
  'Controlado (sí/no)',
  'Reserva3',
  'Reserva4',
  'Reserva5',
  'Observaciones',
];

const example = [
  1,
  'N02BE01',
  'Paracetamol 500 mg',
  'Analgésicos',
  'Caja 20 tabletas',
  'Lote-A01',
  '2027-12-31',
  120,
  'uds',
  '',
  '',
  400,
  'Verde',
  20,
  'OK',
  'Anaquel A-1',
  'no',
  '',
  '',
  '',
  'ATC N02BE01 — ejemplo',
];

const example2 = [
  2,
  'J01CA04',
  'Amoxicilina 500 mg',
  'Antibióticos',
  'Caja 12 cápsulas',
  'Lote-B02',
  '2026-08-15',
  45,
  'uds',
  '',
  '',
  60,
  'Amarillo',
  15,
  'Revisar',
  'Anaquel B-2',
  'no',
  '',
  '',
  '',
  'ATC J01CA04',
];

const rows = [headers, example, example2];
const wb = XLSX.utils.book_new();
const ws = XLSX.utils.aoa_to_sheet(rows);

// Anchos de columna legibles
ws['!cols'] = headers.map((_, i) => ({ wch: i === 2 ? 28 : i === 4 ? 22 : 14 }));

XLSX.utils.book_append_sheet(wb, ws, 'Inventario_Stock');

const help = [
  ['Instrucciones plantilla inventario MediSwift'],
  [''],
  ['1. No renombre la hoja: debe llamarse exactamente Inventario_Stock'],
  ['2. La fila de encabezados debe incluir la palabra Código en la columna B'],
  ['3. Columnas obligatorias: Código (B), Nombre (C), Stock (H)'],
  ['4. Código: use código ATC o internacional cuando exista (ej. N02BE01)'],
  ['5. Fecha caducidad: puede ser texto AAAA-MM-DD o fecha de Excel'],
  ['6. Controlado: escriba sí o no'],
  ['7. Guarde como .xlsx e impórtelo en Farmacia → Importar Excel'],
  ['8. Filas sin código o sin nombre se ignoran (no marcan error)'],
];
const wsHelp = XLSX.utils.aoa_to_sheet(help);
wsHelp['!cols'] = [{ wch: 80 }];
XLSX.utils.book_append_sheet(wb, wsHelp, 'Instrucciones');

fs.mkdirSync(outDir, { recursive: true });
XLSX.writeFile(wb, outPath);
console.log('Plantilla creada:', outPath);
