import fs from 'fs';
import path from 'path';
import crypto from 'crypto';

const masterDir = 'C:\\Users\\Jose\\OneDrive\\Desktop\\ache-swift';
const replicaDir = 'C:\\Users\\Jose\\Desktop\\Proyectos\\MedicaCiudad\\public\\ache-swift';

function sha256(filePath) {
  const buf = fs.readFileSync(filePath);
  return crypto.createHash('sha256').update(buf).digest('hex');
}

function getAllFiles(dir, base = '') {
  let results = [];
  const entries = fs.readdirSync(dir);
  for (const entry of entries) {
    if (entry === '.git' || entry === 'node_modules' || entry === '.firebase' || entry === 'test-results') continue;
    const full = path.join(dir, entry);
    const rel = base ? `${base}/${entry}` : entry;
    const stat = fs.statSync(full);
    if (stat.isDirectory()) {
      results = results.concat(getAllFiles(full, rel));
    } else if (stat.isFile()) {
      results.push(rel);
    }
  }
  return results;
}

const masterFiles = getAllFiles(masterDir);
const replicaFiles = getAllFiles(replicaDir);

console.log(`Total Master files: ${masterFiles.length}`);
console.log(`Total Replica files: ${replicaFiles.length}`);

const onlyInMaster = masterFiles.filter(f => !replicaFiles.includes(f));
const onlyInReplica = replicaFiles.filter(f => !masterFiles.includes(f));
const commonFiles = masterFiles.filter(f => replicaFiles.includes(f));

console.log(`\nFiles only in Master (${onlyInMaster.length}):`);
onlyInMaster.forEach(f => console.log(`  - ${f}`));

console.log(`\nFiles only in Replica (${onlyInReplica.length}):`);
onlyInReplica.forEach(f => console.log(`  - ${f}`));

console.log(`\nComparing ${commonFiles.length} common files...`);
const mismatches = [];
for (const rel of commonFiles) {
  const mPath = path.join(masterDir, rel);
  const rPath = path.join(replicaDir, rel);
  const mHash = sha256(mPath);
  const rHash = sha256(rPath);
  if (mHash !== rHash) {
    mismatches.push({
      file: rel,
      masterHash: mHash,
      replicaHash: rHash,
      masterSize: fs.statSync(mPath).size,
      replicaSize: fs.statSync(rPath).size
    });
  }
}

if (mismatches.length > 0) {
  console.log(`\nMISMATCHES FOUND (${mismatches.length}):`);
  mismatches.forEach(m => {
    console.log(`  - ${m.file}:`);
    console.log(`      Master : size=${m.masterSize}, sha256=${m.masterHash}`);
    console.log(`      Replica: size=${m.replicaSize}, sha256=${m.replicaHash}`);
  });
} else {
  console.log('\nAll common files match 100% byte-for-byte!');
}
