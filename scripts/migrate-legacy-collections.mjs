import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL, fileURLToPath } from 'node:url';
import { initializeApp, applicationDefault, getApps } from 'firebase-admin/app';
import { getFirestore, Timestamp, GeoPoint } from 'firebase-admin/firestore';
import {
  buildMigratedDocPayload,
  classifyRootCollection,
  computeDocHash,
  decodeFirestoreValue,
  encodeFirestoreValue,
  evaluateDocumentMigration,
  normalizeTenantId,
  resolveTargetTenant,
} from './legacy-migration/rules.mjs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const REPO_ROOT = path.resolve(__dirname, '..');

const MANAGED_DEST_SUBCOLLECTIONS = new Set([
  'patients',
  'ache_queue',
  'employees',
  'agenda',
  'audit_logs',
  'auxiliary_requests',
  'beds',
  'chat_messages',
  'insurers',
  'med_stock_movements',
  'meds',
  'pharmacy_requests',
  'presence',
  'purchase_orders',
  'radiografias',
  'staff',
  'suppliers',
]);

function sha256Text(text) {
  return crypto.createHash('sha256').update(text, 'utf8').digest('hex');
}

function getOrInitAdminFirestore(projectId, emulatorHost) {
  if (emulatorHost) {
    process.env.FIRESTORE_EMULATOR_HOST = emulatorHost;
  }
  const activeEmulator = process.env.FIRESTORE_EMULATOR_HOST || '';
  const appName = `mediswift-migration-${projectId}-${activeEmulator || 'live'}`;
  let app = getApps().find((a) => a.name === appName);
  if (!app) {
    app = activeEmulator
      ? initializeApp({ projectId }, appName)
      : initializeApp({ credential: applicationDefault(), projectId }, appName);
  }
  return getFirestore(app);
}

async function mapWithConcurrency(items, concurrency, fn) {
  if (!items.length) return [];
  const results = new Array(items.length);
  let nextIdx = 0;
  const workerCount = Math.min(Math.max(1, concurrency), items.length);
  const workers = Array.from({ length: workerCount }, async () => {
    while (true) {
      const idx = nextIdx++;
      if (idx >= items.length) break;
      results[idx] = await fn(items[idx], idx);
    }
  });
  await Promise.all(workers);
  return results;
}

async function listSubdocsRecursively(docRef, baseRelPath = '') {
  const results = [];
  const subcols = await docRef.listCollections();
  for (const subcol of subcols) {
    const subSnap = await subcol.get();
    for (const subDoc of subSnap.docs) {
      const relPath = baseRelPath ? `${baseRelPath}/${subcol.id}/${subDoc.id}` : `${subcol.id}/${subDoc.id}`;
      results.push({
        subcollection: subcol.id,
        docId: subDoc.id,
        relPath,
        data: subDoc.data() || {},
      });
      const nested = await listSubdocsRecursively(subDoc.ref, relPath);
      results.push(...nested);
    }
  }
  return results;
}

async function fetchCollectionDocsRecursive(colRef) {
  const snap = await colRef.get();
  return mapWithConcurrency(snap.docs, 20, async (d) => {
    const subdocs = await listSubdocsRecursively(d.ref, '');
    return {
      id: d.id,
      data: d.data() || {},
      subdocs,
    };
  });
}

async function buildPeerInstitutionPatientIndex(db, institutionIds) {
  const index = new Map();
  for (const instId of institutionIds) {
    const snap = await db.collection(`institutions/${instId}/patients`).select().get();
    for (const d of snap.docs) {
      if (!index.has(d.id)) index.set(d.id, new Set());
      index.get(d.id).add(instId);
    }
  }
  return index;
}

async function loadDestinationCache(db, targetPathKeys) {
  const cache = new Map();
  for (const colPath of targetPathKeys) {
    const snap = await db.collection(colPath).get();
    const map = new Map();
    const rows = await mapWithConcurrency(snap.docs, 20, async (d) => {
      const subdocs = await listSubdocsRecursively(d.ref, '');
      const subMap = new Map();
      for (const sd of subdocs) {
        subMap.set(sd.relPath, sd.data);
      }
      return [d.id, { data: d.data() || {}, subdocs: subMap }];
    });
    for (const [id, entry] of rows) {
      map.set(id, entry);
    }
    cache.set(colPath, map);
  }
  return cache;
}

function emptyCounts() {
  return {
    total: 0,
    CREATE: 0,
    UPDATE_NEWER: 0,
    SKIP_IDENTICAL: 0,
    SKIP_TARGET_NEWER: 0,
    CONFLICT_CROSS_TENANT_DUPLICATE: 0,
    CONFLICT_IDENTITY_MISMATCH: 0,
    CONFLICT_UNKNOWN_TENANT: 0,
    subdocsTotal: 0,
    subdocsCREATE: 0,
    subdocsUPDATE_NEWER: 0,
    subdocsSKIP_IDENTICAL: 0,
    subdocsSKIP_TARGET_NEWER: 0,
  };
}

function makePlanSummaryDigest(entries) {
  const normalized = entries
    .map((e) => `${e.sourceCollection}:${e.docId}->${e.targetPath}:${e.action}:${e.sourceHash}`)
    .sort()
    .join('\n');
  return sha256Text(normalized);
}

function verifyBackupManifest(manifestPath) {
  if (!manifestPath) {
    throw new Error('Se requiere --backup-manifest=<ruta> para ejecutar esta operación.');
  }
  const absManifest = path.resolve(REPO_ROOT, manifestPath);
  if (!fs.existsSync(absManifest)) {
    throw new Error(`No existe el manifiesto de respaldo en ${absManifest}`);
  }
  const manifest = JSON.parse(fs.readFileSync(absManifest, 'utf8'));
  const manifestDir = path.dirname(absManifest);
  if (!manifest || !manifest.checksums || typeof manifest.checksums !== 'object') {
    throw new Error('Manifiesto de respaldo inválido: faltan checksums SHA-256.');
  }
  for (const [relFile, expectedHash] of Object.entries(manifest.checksums)) {
    const filePath = path.join(manifestDir, relFile);
    if (!fs.existsSync(filePath)) {
      throw new Error(`Falta archivo de respaldo verificado: ${relFile}`);
    }
    const actualHash = sha256Text(fs.readFileSync(filePath, 'utf8'));
    if (actualHash !== expectedHash) {
      throw new Error(`Checksum SHA-256 inválido en archivo de respaldo: ${relFile}`);
    }
  }
  return { absManifest, manifestDir, manifest };
}

async function runBackup({ db, projectId, backupDir, includeUsers, collectionsFilter }) {
  const ts = new Date().toISOString().replace(/[:.]/g, '-');
  const rootDir = path.resolve(REPO_ROOT, backupDir || '.migration-backups', `${projectId}-${ts}`);
  const colOutDir = path.join(rootDir, 'collections');
  const destOutDir = path.join(rootDir, 'destinations');
  fs.mkdirSync(colOutDir, { recursive: true });
  fs.mkdirSync(destOutDir, { recursive: true });

  const checksums = {};
  const collectionCounts = {};
  const destinationCounts = {};
  let totalDocsExported = 0;

  const rootCols = await db.listCollections();
  const filterSet = collectionsFilter?.length ? new Set(collectionsFilter) : null;

  for (const col of rootCols) {
    if (filterSet && !filterSet.has(col.id)) continue;
    const spec = classifyRootCollection(col.id, { includeUsers });
    if (!spec) continue;

    const docs = await fetchCollectionDocsRecursive(col);
    const serialized = docs.map((d) => ({
      id: d.id,
      data: encodeFirestoreValue(d.data),
      subdocs: d.subdocs.map((sd) => ({
        relPath: sd.relPath,
        subcollection: sd.subcollection,
        docId: sd.docId,
        data: encodeFirestoreValue(sd.data),
      })),
    }));

    const relFile = `collections/${col.id}.json`;
    const jsonText = JSON.stringify(serialized, null, 2);
    fs.writeFileSync(path.join(rootDir, relFile), jsonText, 'utf8');
    checksums[relFile] = sha256Text(jsonText);
    collectionCounts[col.id] = docs.length;
    totalDocsExported += docs.length + docs.reduce((acc, item) => acc + item.subdocs.length, 0);
  }

  const instSnap = await db.collection('institutions').get();
  for (const instDoc of instSnap.docs) {
    const instId = normalizeTenantId(instDoc.id);
    const instRecords = [];
    const subs = await instDoc.ref.listCollections();
    for (const sc of subs) {
      if (!MANAGED_DEST_SUBCOLLECTIONS.has(sc.id)) continue;
      const docs = await fetchCollectionDocsRecursive(sc);
      for (const d of docs) {
        instRecords.push({
          subcollection: sc.id,
          docId: d.id,
          relPath: '',
          data: encodeFirestoreValue(d.data),
        });
        for (const sd of d.subdocs) {
          instRecords.push({
            subcollection: sc.id,
            docId: d.id,
            relPath: sd.relPath,
            data: encodeFirestoreValue(sd.data),
          });
        }
      }
    }

    const relFile = `destinations/${instId}.json`;
    const jsonText = JSON.stringify({ institutionId: instId, records: instRecords }, null, 2);
    fs.writeFileSync(path.join(rootDir, relFile), jsonText, 'utf8');
    checksums[relFile] = sha256Text(jsonText);
    destinationCounts[instId] = instRecords.length;
    totalDocsExported += instRecords.length;
  }

  const manifest = {
    version: 1,
    projectId,
    createdAt: new Date().toISOString(),
    mode: 'backup',
    managedSubcollections: Array.from(MANAGED_DEST_SUBCOLLECTIONS).sort(),
    collectionCounts,
    destinationCounts,
    totalDocsExported,
    checksums,
  };
  const manifestPath = path.join(rootDir, 'manifest.json');
  fs.writeFileSync(manifestPath, JSON.stringify(manifest, null, 2), 'utf8');

  return {
    ok: true,
    mode: 'backup',
    projectId,
    manifestPath,
    filesCount: Object.keys(checksums).length,
    collectionCounts,
    destinationCounts,
    totalDocsExported,
  };
}

async function buildMigrationPlan({
  db,
  includeUsers,
  tenantMap,
  defaultTenant,
  allowNewInstitution,
  allowCrossTenantIds,
  collectionsFilter,
}) {
  const instSnap = await db.collection('institutions').select().get();
  const knownInstitutions = new Set(instSnap.docs.map((d) => normalizeTenantId(d.id)));
  const peerIndex = await buildPeerInstitutionPatientIndex(db, knownInstitutions);
  const crossAllowedSet = new Set(allowCrossTenantIds || []);

  const rootCols = await db.listCollections();
  const filterSet = collectionsFilter?.length ? new Set(collectionsFilter) : null;

  const classified = [];
  for (const col of rootCols) {
    if (filterSet && !filterSet.has(col.id)) continue;
    const spec = classifyRootCollection(col.id, { includeUsers });
    if (!spec) continue;
    classified.push({ col, spec });
  }
  classified.sort((a, b) => a.col.id.localeCompare(b.col.id));

  const sourceCache = new Map();
  const targetCollectionPaths = new Set();

  for (const { col, spec } of classified) {
    const docs = await fetchCollectionDocsRecursive(col);
    sourceCache.set(col.id, docs);
    for (const d of docs) {
      const tenantRes = resolveTargetTenant({
        collectionId: col.id,
        spec,
        docData: d.data,
        tenantMap,
        defaultTenant,
        knownInstitutions,
        allowNewInstitution,
      });
      if (tenantRes.ok) {
        targetCollectionPaths.add(`institutions/${tenantRes.tenantId}/${spec.targetSubcollection}`);
      }
    }
  }

  const destCache = await loadDestinationCache(db, targetCollectionPaths);

  const summaryRows = [];
  const operations = [];
  const conflictDetails = [];

  for (const { col, spec } of classified) {
    const docs = sourceCache.get(col.id) || [];
    const byTargetBucket = new Map();

    const getBucket = (bucketKey, targetPath, targetTenant) => {
      if (!byTargetBucket.has(bucketKey)) {
        byTargetBucket.set(bucketKey, {
          sourceCollection: col.id,
          targetTenant: targetTenant || '<unknown>',
          targetSubcollection: spec.targetSubcollection,
          targetPath,
          counts: emptyCounts(),
          entries: [],
        });
      }
      return byTargetBucket.get(bucketKey);
    };

    for (const d of docs) {
      const tenantRes = resolveTargetTenant({
        collectionId: col.id,
        spec,
        docData: d.data,
        tenantMap,
        defaultTenant,
        knownInstitutions,
        allowNewInstitution,
      });

      if (!tenantRes.ok) {
        const targetPath = `institutions/${tenantRes.tenantId || '<empty>'}/${spec.targetSubcollection}`;
        const bucket = getBucket(targetPath, targetPath, tenantRes.tenantId || '<unknown>');
        const hash = computeDocHash(d.data);
        bucket.counts.total += 1;
        bucket.counts.CONFLICT_UNKNOWN_TENANT += 1;
        bucket.entries.push({
          sourceCollection: col.id,
          docId: d.id,
          targetPath,
          action: 'CONFLICT_UNKNOWN_TENANT',
          sourceHash: hash,
        });
        conflictDetails.push({
          sourceCollection: col.id,
          docId: d.id,
          targetTenant: tenantRes.tenantId,
          targetSubcollection: spec.targetSubcollection,
          action: 'CONFLICT_UNKNOWN_TENANT',
          sourceHash: hash,
        });
        continue;
      }

      const targetTenant = tenantRes.tenantId;
      const targetPath = `institutions/${targetTenant}/${spec.targetSubcollection}`;
      const bucket = getBucket(targetPath, targetPath, targetTenant);
      const destColMap = destCache.get(targetPath) || new Map();
      const targetRecord = destColMap.get(d.id);

      const evaluation = evaluateDocumentMigration({
        docId: d.id,
        sourceCollection: col.id,
        spec,
        sourceData: d.data,
        targetData: targetRecord?.data || null,
        targetTenant,
        peerInstitutionPatientIndex: peerIndex,
        allowCrossTenantIds: crossAllowedSet,
      });

      bucket.counts.total += 1;
      bucket.counts[evaluation.action] += 1;
      bucket.entries.push({
        sourceCollection: col.id,
        docId: d.id,
        targetPath,
        action: evaluation.action,
        sourceHash: evaluation.sourceHash,
      });

      const isConflict = evaluation.action.startsWith('CONFLICT_');
      if (isConflict) {
        conflictDetails.push({
          sourceCollection: col.id,
          docId: d.id,
          targetTenant,
          targetSubcollection: spec.targetSubcollection,
          action: evaluation.action,
          existingInTenants: evaluation.existingInTenants || null,
          sourceHash: evaluation.sourceHash,
          targetHash: evaluation.targetHash,
        });
        continue;
      }

      if (evaluation.action === 'CREATE' || evaluation.action === 'UPDATE_NEWER') {
        if (spec.isPatient) {
          if (!peerIndex.has(d.id)) peerIndex.set(d.id, new Set());
          peerIndex.get(d.id).add(targetTenant);
        }
        const payload = buildMigratedDocPayload(d.data, {
          targetTenant,
          sourceCollection: col.id,
          sourceHash: evaluation.sourceHash,
          targetData: evaluation.action === 'UPDATE_NEWER' ? (targetRecord?.data || null) : null,
        });
        operations.push({
          kind: 'root',
          action: evaluation.action,
          sourceCollection: col.id,
          docId: d.id,
          targetPath: `${targetPath}/${d.id}`,
          targetTenant,
          targetSubcollection: spec.targetSubcollection,
          sourceHash: evaluation.sourceHash,
          payload,
        });
        destColMap.set(d.id, {
          data: payload,
          subdocs: targetRecord?.subdocs || new Map(),
        });
        destCache.set(targetPath, destColMap);
      }

      // Evaluar subcolecciones recursivas (solo si el documento padre no tuvo conflicto)
      for (const sd of d.subdocs) {
        const targetSubDocPath = `${targetPath}/${d.id}/${sd.relPath}`;
        const existingSubData = targetRecord?.subdocs?.get(sd.relPath) || null;
        const subEval = evaluateDocumentMigration({
          docId: sd.docId,
          sourceCollection: `${col.id}/${d.id}/${sd.subcollection}`,
          spec: { isPatient: false },
          sourceData: sd.data,
          targetData: existingSubData,
          targetTenant,
          peerInstitutionPatientIndex: null,
        });
        bucket.counts.subdocsTotal += 1;
        if (subEval.action === 'CREATE') bucket.counts.subdocsCREATE += 1;
        if (subEval.action === 'UPDATE_NEWER') bucket.counts.subdocsUPDATE_NEWER += 1;
        if (subEval.action === 'SKIP_IDENTICAL') bucket.counts.subdocsSKIP_IDENTICAL += 1;
        if (subEval.action === 'SKIP_TARGET_NEWER') bucket.counts.subdocsSKIP_TARGET_NEWER += 1;

        if (subEval.action === 'CREATE' || subEval.action === 'UPDATE_NEWER') {
          const subPayload = buildMigratedDocPayload(sd.data, {
            targetTenant,
            sourceCollection: `${col.id}/${d.id}/${sd.relPath}`,
            sourceHash: subEval.sourceHash,
            targetData: subEval.action === 'UPDATE_NEWER' ? existingSubData : null,
          });
          operations.push({
            kind: 'subdoc',
            action: subEval.action,
            sourceCollection: col.id,
            docId: `${d.id}/${sd.relPath}`,
            targetPath: targetSubDocPath,
            targetTenant,
            targetSubcollection: spec.targetSubcollection,
            sourceHash: subEval.sourceHash,
            payload: subPayload,
          });
        }
      }
    }

    for (const bucket of byTargetBucket.values()) {
      summaryRows.push({
        sourceCollection: bucket.sourceCollection,
        targetTenant: bucket.targetTenant,
        targetSubcollection: bucket.targetSubcollection,
        targetPath: bucket.targetPath,
        ...bucket.counts,
        digest: makePlanSummaryDigest(bucket.entries),
      });
    }
  }

  const totals = emptyCounts();
  for (const row of summaryRows) {
    for (const key of Object.keys(totals)) {
      totals[key] += row[key];
    }
  }

  return {
    knownInstitutions: Array.from(knownInstitutions).sort(),
    summaryRows,
    totals,
    operations,
    conflictDetails,
  };
}

async function commitBatchedWrites(db, ops) {
  const BATCH_LIMIT = 400;
  let committed = 0;
  for (let i = 0; i < ops.length; i += BATCH_LIMIT) {
    const chunk = ops.slice(i, i + BATCH_LIMIT);
    const batch = db.batch();
    for (const op of chunk) {
      if (op.type === 'delete') {
        batch.delete(db.doc(op.targetPath));
      } else {
        batch.set(db.doc(op.targetPath), op.payload, { merge: false });
      }
    }
    await batch.commit();
    committed += chunk.length;
  }
  return committed;
}

async function runRollback({ db, projectId, manifestPath, confirmRollback }) {
  const { manifestDir, manifest } = verifyBackupManifest(manifestPath);
  if (manifest.projectId && manifest.projectId !== projectId) {
    throw new Error(
      `El manifiesto pertenece al proyecto "${manifest.projectId}" y no a "${projectId}".`,
    );
  }

  const managedSet = new Set(manifest.managedSubcollections || Array.from(MANAGED_DEST_SUBCOLLECTIONS));
  const writeOps = [];
  const summary = [];

  const instFiles = Object.keys(manifest.checksums)
    .filter((f) => f.startsWith('destinations/') && f.endsWith('.json'))
    .sort();

  for (const relFile of instFiles) {
    const rawJson = JSON.parse(fs.readFileSync(path.join(manifestDir, relFile), 'utf8'));
    const instId = normalizeTenantId(rawJson.institutionId);
    const backupMap = new Map();

    for (const rec of rawJson.records || []) {
      const fullPath = rec.relPath
        ? `institutions/${instId}/${rec.subcollection}/${rec.docId}/${rec.relPath}`
        : `institutions/${instId}/${rec.subcollection}/${rec.docId}`;
      const decoded = decodeFirestoreValue(rec.data, { Timestamp, GeoPoint, db });
      backupMap.set(fullPath, decoded);
    }

    const currentMap = new Map();
    const instRef = db.doc(`institutions/${instId}`);
    const cols = await instRef.listCollections();
    for (const sc of cols) {
      if (!managedSet.has(sc.id)) continue;
      const docs = await fetchCollectionDocsRecursive(sc);
      for (const d of docs) {
        currentMap.set(`institutions/${instId}/${sc.id}/${d.id}`, d.data);
        for (const sd of d.subdocs) {
          currentMap.set(`institutions/${instId}/${sc.id}/${d.id}/${sd.relPath}`, sd.data);
        }
      }
    }

    let toRestore = 0;
    let toDelete = 0;
    let unchanged = 0;

    for (const [docPath, backupData] of backupMap.entries()) {
      const cur = currentMap.get(docPath);
      if (!cur || computeDocHash(cur) !== computeDocHash(backupData) || cur.institutionId !== backupData.institutionId) {
        toRestore += 1;
        writeOps.push({ type: 'set', targetPath: docPath, payload: backupData });
      } else {
        unchanged += 1;
      }
    }

    for (const curPath of currentMap.keys()) {
      if (!backupMap.has(curPath)) {
        toDelete += 1;
        writeOps.push({ type: 'delete', targetPath: curPath });
      }
    }

    summary.push({
      institutionId: instId,
      backupDocs: backupMap.size,
      currentDocs: currentMap.size,
      toRestore,
      toDelete,
      unchanged,
    });
  }

  let writesExecuted = 0;
  if (confirmRollback && writeOps.length > 0) {
    writesExecuted = await commitBatchedWrites(db, writeOps);
  }

  return {
    ok: true,
    mode: confirmRollback ? 'rollback-applied' : 'rollback-dry-run',
    projectId,
    confirmRollback: Boolean(confirmRollback),
    plannedOps: writeOps.length,
    writesExecuted,
    summary,
  };
}

function writeReportIfRequested(reportOut, report) {
  if (!reportOut) return null;
  const abs = path.resolve(REPO_ROOT, reportOut);
  fs.mkdirSync(path.dirname(abs), { recursive: true });
  fs.writeFileSync(abs, JSON.stringify(report, null, 2), 'utf8');
  return abs;
}

function printSummaryTable(report) {
  if (report.summaryRows) {
    console.log(`\n=== ${report.mode.toUpperCase()} (${report.projectId}) ===`);
    console.log('Instituciones conocidas:', (report.knownInstitutions || []).join(', ') || '(ninguna)');
    const rows = report.summaryRows.map((r) => ({
      Origen: r.sourceCollection,
      Destino: `${r.targetTenant}/${r.targetSubcollection}`,
      Total: r.total,
      Create: r.CREATE,
      Update: r.UPDATE_NEWER,
      SkipId: r.SKIP_IDENTICAL,
      SkipNewer: r.SKIP_TARGET_NEWER,
      ConfCross: r.CONFLICT_CROSS_TENANT_DUPLICATE,
      ConfId: r.CONFLICT_IDENTITY_MISMATCH,
      ConfTenant: r.CONFLICT_UNKNOWN_TENANT,
      SubOps: r.subdocsCREATE + r.subdocsUPDATE_NEWER,
    }));
    console.table(rows);
    console.log('Totales:', report.totals);
    if (typeof report.writesExecuted === 'number') {
      console.log('Escrituras ejecutadas:', report.writesExecuted);
    }
    if (report.verified !== undefined) {
      console.log('Reconciliación limpia:', report.verified);
    }
  } else {
    console.log(JSON.stringify(report, null, 2));
  }
}

export async function runLegacyMigration(options = {}) {
  const projectId = String(options.project || 'mediswift-hospital').trim();
  const mode = String(options.mode || 'dry-run').trim().toLowerCase();
  const includeUsers = options.includeUsers !== false;
  const defaultTenant = normalizeTenantId(options.defaultTenant || 'medicaciudad');
  const db = options.db || getOrInitAdminFirestore(projectId, options.emulator);

  if (mode === 'backup') {
    const res = await runBackup({
      db,
      projectId,
      backupDir: options.backupDir,
      includeUsers,
      collectionsFilter: options.collections,
    });
    writeReportIfRequested(options.reportOut, res);
    if (!options.quiet) printSummaryTable(res);
    return res;
  }

  if (mode === 'rollback') {
    const res = await runRollback({
      db,
      projectId,
      manifestPath: options.backupManifest,
      confirmRollback: Boolean(options.confirmRollback),
    });
    writeReportIfRequested(options.reportOut, res);
    if (!options.quiet) printSummaryTable(res);
    return res;
  }

  if (mode === 'apply') {
    if (!options.confirmApply) {
      throw new Error('Para escribir en Firestore use --confirm-apply junto con --backup-manifest=<ruta>.');
    }
    const { manifest } = verifyBackupManifest(options.backupManifest);
    if (manifest.projectId && manifest.projectId !== projectId) {
      throw new Error(
        `El manifiesto pertenece a "${manifest.projectId}" y no a "${projectId}".`,
      );
    }
  }

  const plan = await buildMigrationPlan({
    db,
    includeUsers,
    tenantMap: options.tenantMap || {},
    defaultTenant,
    allowNewInstitution: Boolean(options.allowNewInstitution),
    allowCrossTenantIds: options.allowCrossTenantIds || [],
    collectionsFilter: options.collections,
  });

  if (mode === 'dry-run') {
    const report = {
      ok: true,
      mode: 'dry-run',
      projectId,
      knownInstitutions: plan.knownInstitutions,
      summaryRows: plan.summaryRows,
      totals: plan.totals,
      plannedWrites: plan.operations.length,
      conflictsCount: plan.conflictDetails.length,
      conflictsSample: plan.conflictDetails.slice(0, 25),
    };
    writeReportIfRequested(options.reportOut, report);
    if (!options.quiet) printSummaryTable(report);
    return report;
  }

  if (mode === 'apply') {
    const writesExecuted = await commitBatchedWrites(
      db,
      plan.operations.map((op) => ({
        type: 'set',
        targetPath: op.targetPath,
        payload: op.payload,
      })),
    );
    const report = {
      ok: true,
      mode: 'apply',
      projectId,
      knownInstitutions: plan.knownInstitutions,
      summaryRows: plan.summaryRows,
      totals: plan.totals,
      writesExecuted,
      conflictsCount: plan.conflictDetails.length,
    };
    writeReportIfRequested(options.reportOut, report);
    if (!options.quiet) printSummaryTable(report);
    return report;
  }

  if (mode === 'verify') {
    const pendingWrites = plan.operations.length;
    const verified = pendingWrites === 0;
    const report = {
      ok: verified,
      verified,
      mode: 'verify',
      projectId,
      knownInstitutions: plan.knownInstitutions,
      summaryRows: plan.summaryRows,
      totals: plan.totals,
      pendingWrites,
      pendingSample: plan.operations.slice(0, 25).map((op) => ({
        action: op.action,
        sourceCollection: op.sourceCollection,
        docId: op.docId,
        targetPath: op.targetPath,
      })),
      conflictsCount: plan.conflictDetails.length,
    };
    writeReportIfRequested(options.reportOut, report);
    if (!options.quiet) printSummaryTable(report);
    return report;
  }

  throw new Error(`Modo no soportado: "${mode}". Use backup | dry-run | apply | verify | rollback.`);
}

function parseCliArgs(argv) {
  const opts = {};
  for (const arg of argv) {
    if (!arg.startsWith('--')) continue;
    const eq = arg.indexOf('=');
    const key = eq === -1 ? arg.slice(2) : arg.slice(2, eq);
    const val = eq === -1 ? 'true' : arg.slice(eq + 1);
    switch (key) {
      case 'project':
        opts.project = val;
        break;
      case 'mode':
        opts.mode = val;
        break;
      case 'emulator':
        opts.emulator = val;
        break;
      case 'backup-dir':
        opts.backupDir = val;
        break;
      case 'backup-manifest':
        opts.backupManifest = val;
        break;
      case 'report-out':
        opts.reportOut = val;
        break;
      case 'default-tenant':
        opts.defaultTenant = val;
        break;
      case 'tenant-map': {
        if (val.trim().startsWith('{')) {
          opts.tenantMap = JSON.parse(val);
        } else {
          opts.tenantMap = Object.fromEntries(
            val
              .split(',')
              .map((pair) => pair.split(':').map((s) => s.trim()))
              .filter(([k, v]) => k && v),
          );
        }
        break;
      }
      case 'collections':
        opts.collections = val.split(',').map((s) => s.trim()).filter(Boolean);
        break;
      case 'allow-cross-tenant-ids':
        opts.allowCrossTenantIds = val.split(',').map((s) => s.trim()).filter(Boolean);
        break;
      case 'confirm-apply':
        opts.confirmApply = val !== 'false';
        break;
      case 'confirm-rollback':
        opts.confirmRollback = val !== 'false';
        break;
      case 'allow-new-institution':
        opts.allowNewInstitution = val !== 'false';
        break;
      case 'include-users':
        opts.includeUsers = val !== 'false';
        break;
      case 'quiet':
        opts.quiet = val !== 'false';
        break;
      default:
        break;
    }
  }
  return opts;
}

if (process.argv[1] && import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href) {
  const opts = parseCliArgs(process.argv.slice(2));
  runLegacyMigration(opts)
    .then((res) => {
      if (!res.ok) process.exitCode = 1;
      process.exit();
    })
    .catch((err) => {
      console.error('Error en migración:', err instanceof Error ? err.message : String(err));
      process.exit(1);
    });
}
