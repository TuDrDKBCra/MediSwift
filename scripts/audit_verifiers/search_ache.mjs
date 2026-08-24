import fs from 'fs';
import path from 'path';

function searchInDir(dir, terms) {
  const results = [];
  function walk(d) {
    const files = fs.readdirSync(d);
    for (const f of files) {
      const p = path.join(d, f);
      const st = fs.statSync(p);
      if (st.isDirectory()) {
        walk(p);
      } else if (f.endsWith('.js') || f.endsWith('.ts') || f.endsWith('.tsx') || f.endsWith('.html') || f.endsWith('.json')) {
        const content = fs.readFileSync(p, 'utf8');
        terms.forEach(term => {
          if (content.toLowerCase().includes(term.toLowerCase())) {
            results.push({ file: p.replace(/\\/g, '/'), term });
          }
        });
      }
    }
  }
  walk(dir);
  return results;
}

const terms = ['cie10', 'cie-10', 'debounce', '_cachedHistorial', 'autogrowtextarea'];
console.table(searchInDir('public/ache-swift', terms));

