import fs from 'fs';
import path from 'path';

function walk(dir, queries) {
  try {
    for (const f of fs.readdirSync(dir)) {
      if (f === 'node_modules' || f === '.git' || f === 'dist') continue;
      const full = path.join(dir, f);
      const stat = fs.statSync(full);
      if (stat.isDirectory()) walk(full, queries);
      else if (stat.isFile() && (f.endsWith('.tsx') || f.endsWith('.ts') || f.endsWith('.jsx') || f.endsWith('.js') || f.endsWith('.html'))) {
        const c = fs.readFileSync(full, 'utf8');
        for (const q of queries) {
          if (c.toLowerCase().includes(q.toLowerCase())) {
            console.log(`Found "${q}" in:`, full);
          }
        }
      }
    }
  } catch (e) {}
}

const queries = ['Placas recibidas', 'Llegan solas', 'Fuji / PACS', 'Orthanc recibe'];
walk('C:/Users/Jose/Desktop/Proyectos/MedicaCiudad', queries);
walk('C:/Users/Jose/OneDrive/Desktop/ache-swift', queries);
