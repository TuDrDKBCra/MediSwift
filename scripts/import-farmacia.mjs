import XLSX from 'xlsx';
import { readFileSync, writeFileSync, mkdirSync, copyFileSync } from 'fs';
import { dirname, join } from 'path';
import { fileURLToPath } from 'url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const excelPath = process.argv[2] || 'C:\\Users\\jf\\OneDrive\\Desktop\\Inventario_Farmacia_MedicaDeLaCiudad_v001.xlsx';

function excelDate(serial) {
  if (!serial || typeof serial !== 'number') return undefined;
  const utc = (serial - 25569) * 86400 * 1000;
  return new Date(utc).toISOString().slice(0, 10);
}

function slugify(code) {
  return String(code).toLowerCase().replace(/\s+/g, '-').replace(/[^a-z0-9-]/g, '');
}

function parseInventario(wb) {
  const sheet = wb.Sheets['Inventario_Stock'];
  if (!sheet) return [];
  const rows = XLSX.utils.sheet_to_json(sheet, { header: 1, defval: '' });
  const headerIdx = rows.findIndex((r) => String(r[1]).trim() === 'Código');
  if (headerIdx < 0) return [];

  const meds = [];
  for (let i = headerIdx + 1; i < rows.length; i++) {
    const r = rows[i];
    const codigo = String(r[1] ?? '').trim();
    const nombre = String(r[2] ?? '').trim();
    if (!codigo || !nombre) continue;

    meds.push({
      id: slugify(codigo),
      codigo,
      nombre,
      categoria: String(r[3] ?? 'General').trim() || 'General',
      presentacion: String(r[4] ?? '').trim() || 'Sin presentación',
      lote: String(r[5] ?? '').trim() || undefined,
      fechaCaducidad: excelDate(r[6]),
      stock: Number(r[7]) || 0,
      unidad: String(r[8] ?? 'uds').trim(),
      diasRestantes: Number(r[11]) || undefined,
      estadoSemaforo: String(r[12] ?? '').trim() || undefined,
      stockMinimo: Number(r[13]) || 10,
      alertaStock: String(r[14] ?? '').trim() || undefined,
      ubicacion: String(r[15] ?? '').trim() || undefined,
      esControlado: ['sí', 'si', 'yes'].includes(String(r[16] ?? '').toLowerCase()),
      observaciones: String(r[20] ?? '').trim() || undefined,
      updatedAt: new Date().toISOString(),
    });
  }
  return meds;
}

const wb = XLSX.read(readFileSync(excelPath));
const meds = parseInventario(wb);
const outDir = join(__dirname, '..', 'src', 'data');
const publicDir = join(__dirname, '..', 'public', 'data');
mkdirSync(outDir, { recursive: true });
mkdirSync(publicDir, { recursive: true });
writeFileSync(join(outDir, 'pharmacy-inventory.json'), JSON.stringify(meds, null, 2), 'utf8');
try {
  copyFileSync(excelPath, join(publicDir, 'inventario-farmacia.xlsx'));
} catch (e) {
  console.warn('Could not copy xlsx to public:', e.message);
}
console.log(`Exported ${meds.length} medicamentos`);