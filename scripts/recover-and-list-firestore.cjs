/**
 * Lista colecciones Firestore y restaura historial HC desde backup JSON.
 * Firebase Admin modular (v14+).
 */
const path = require('path');
const fs = require('fs');
const { initializeApp, getApps, cert } = require('firebase-admin/app');
const { getFirestore, FieldValue } = require('firebase-admin/firestore');

const root = path.join(__dirname, '..');
const sa = require(path.join(root, 'serviceAccountKey.json'));
const backupPath =
  process.argv[2] ||
  path.join('C:', 'Users', 'Jose', 'Desktop', 'Backup_HCI_MedicaCiudad_2026-08-02.json');

if (!getApps().length) {
  initializeApp({
    credential: cert(sa),
    storageBucket: 'mediswift-hospital.firebasestorage.app',
  });
}
const db = getFirestore();

function stripUndefined(obj) {
  return JSON.parse(JSON.stringify(obj));
}

async function listCollections() {
  const cols = await db.listCollections();
  console.log('=== COLLECTIONS ===');
  if (!cols.length) console.log(' (none)');
  for (const c of cols) {
    const snap = await c.limit(5).get();
    console.log(` - ${c.id} (sample ${snap.size})`);
    snap.docs.forEach((d) => {
      const data = d.data();
      const label = data.nombre || data.name || data.fullName || data.paciente || data.displayName || '';
      console.log(`    ${d.id} | ${Object.keys(data).slice(0, 8).join(',')} | ${label}`);
    });
  }
}

async function countCollection(name) {
  const snap = await db.collection(name).limit(200).get();
  return snap.size;
}

async function restoreFromBackup() {
  if (!fs.existsSync(backupPath)) {
    console.error('Backup not found:', backupPath);
    return { restored: 0, cola: 0 };
  }
  const raw = JSON.parse(fs.readFileSync(backupPath, 'utf8'));
  const hist = Array.isArray(raw.historial) ? raw.historial : [];
  const cola = Array.isArray(raw.cola) ? raw.cola : [];
  console.log(`Backup: ${hist.length} historial, ${cola.length} cola, exported ${raw.exportedAt || '?'}`);

  let n = 0;
  const batchSize = 400;
  let batch = db.batch();
  let ops = 0;

  for (const entry of hist) {
    if (!entry || !entry.id) continue;
    const docId = String(entry.id);
    const payload = stripUndefined({
      id: docId,
      fecha: entry.fecha || '',
      nombre: entry.nombre || '',
      edad: entry.edad || '',
      genero: entry.genero || '',
      aseguradora: entry.aseguradora || '',
      dx: entry.dx || '',
      tipo: entry.tipo || 'HC',
      patientKey: entry.patientKey || String(entry.nombre || '').trim().toLowerCase(),
      data: entry.data || null,
      restoredFrom: 'Backup_HCI_MedicaCiudad_2026-08-02.json',
      restoredAt: new Date().toISOString(),
      actualizado_server: FieldValue.serverTimestamp(),
    });
    batch.set(db.collection('hc_pacientes_global').doc(docId), payload, { merge: true });
    ops++;
    n++;
    if (ops >= batchSize) {
      await batch.commit();
      batch = db.batch();
      ops = 0;
      console.log('  committed batch…', n);
    }
  }
  if (ops) await batch.commit();

  let c = 0;
  batch = db.batch();
  ops = 0;
  for (const item of cola) {
    if (!item) continue;
    const id = String(item.id || `cola_${Date.now()}_${c}`);
    const payload = stripUndefined({
      ...item,
      id,
      restoredFrom: 'Backup_HCI_MedicaCiudad_2026-08-02.json',
      actualizado_server: FieldValue.serverTimestamp(),
    });
    batch.set(db.collection('cola_recepcion').doc(id), payload, { merge: true });
    ops++;
    c++;
    if (ops >= batchSize) {
      await batch.commit();
      batch = db.batch();
      ops = 0;
    }
  }
  if (ops) await batch.commit();

  console.log(`Restored historial=${n} cola=${c} → project mediswift-hospital`);
  return { restored: n, cola: c };
}

(async () => {
  await listCollections();
  console.log('\n=== RESTORE ===');
  const r = await restoreFromBackup();
  console.log('hc_pacientes_global count~', await countCollection('hc_pacientes_global'));
  console.log('cola_recepcion count~', await countCollection('cola_recepcion'));
  console.log('DONE', JSON.stringify(r));
  process.exit(0);
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
