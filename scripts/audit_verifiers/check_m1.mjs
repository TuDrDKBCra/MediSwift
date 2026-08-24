import fs from 'fs';
import path from 'path';

console.log("=== CHECK 1: File Cleanup & Asset Optimization ===");
const html = fs.readFileSync('public/ache-swift/index.html', 'utf8');
const backupPath = 'public/ache-swift/data/recovered-hc-backup.json';
const backupExists = fs.existsSync(backupPath);
const backupStat = backupExists ? fs.statSync(backupPath) : null;

console.log('index.html size:', (html.length / 1024).toFixed(2), 'KB');
console.log('recovered-hc-backup.json exists:', backupExists, backupStat ? `(${(backupStat.size / 1024).toFixed(2)} KB)` : '');
console.log('Includes inline id="recovered_hc_backup":', html.includes('id="recovered_hc_backup"'));

// Check for base64 inline images in index.html
const b64Matches = html.match(/data:image\/[a-zA-Z]+;base64,[A-Za-z0-9+/=]{100,}/g) || [];
console.log('Large base64 images remaining in index.html:', b64Matches.length);

console.log("\n=== CHECK 2: Obsolete Files ===");
function findObsolete(dir) {
  const found = [];
  function walk(d) {
    const files = fs.readdirSync(d);
    for (const f of files) {
      const p = path.join(d, f);
      const st = fs.statSync(p);
      if (f.includes('.bak') || f.includes('.gdoc') || f.includes('ai-preview') || f.includes('aplicar-icono') || f.includes('options') || f.includes('recuperar-hc')) {
        found.push(p);
      }
      if (st.isDirectory()) walk(p);
    }
  }
  walk(dir);
  return found;
}
const obsolete = findObsolete('public/ache-swift');
console.log('Obsolete files found:', obsolete);

