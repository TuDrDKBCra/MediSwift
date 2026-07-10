import XLSX from 'xlsx';
import { readFileSync } from 'fs';

const path = process.argv[2] || 'C:\\Users\\jf\\OneDrive\\Desktop\\Inventario_Farmacia_MedicaDeLaCiudad_v001.xlsx';
const wb = XLSX.read(readFileSync(path));

for (const name of ['Inventario_Stock', 'Catalogo_Medicamentos']) {
  const sheet = wb.Sheets[name];
  if (!sheet) continue;
  const rows = XLSX.utils.sheet_to_json(sheet, { defval: '' });
  console.log('\n===', name, '===');
  console.log('Rows:', rows.length);
  console.log('Columns:', rows[0] ? Object.keys(rows[0]) : []);
  console.log('Sample:', JSON.stringify(rows.slice(0, 3), null, 2));
}