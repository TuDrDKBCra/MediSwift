/**
 * Persistencia Firestore/Storage del motor (colecciones `insurers/**`). El núcleo (src/engine/insurance)
 * decide QUÉ cambia; aquí solo se escribe, con transacciones y `rev` (concurrencia optimista).
 * NO se despliega nada: las reglas correspondientes están en docs/insurer-engine/*.draft.
 */
import {
  collection, deleteDoc, doc, getDoc, getDocs, onSnapshot, orderBy, query, runTransaction, setDoc, type Firestore,
} from 'firebase/firestore';
import { deleteObject, getBytes, ref as storageRef, uploadBytes, type FirebaseStorage } from 'firebase/storage';
import { storage } from '../lib/firebase';
import * as E from '../engine/insurance';
import { tenantService } from '../services/tenantService';
import { tenantDatabaseBridge } from '../services/tenantDatabaseBridge';
import { normalizeInstitutionId } from '../services/tenantStorage';

export interface FormatBundle { format: E.FormatDoc; versions: E.FormatVersion[] }

const clean = <T,>(o: T): T => JSON.parse(JSON.stringify(o)) as T; // Firestore no admite undefined

/** Resuelve la ruta canónica privada por institución (§5.1) */
export function resolveInstitutionId(instId?: string): string {
  return normalizeInstitutionId(instId || tenantService.getActiveTenant().id);
}

export function getInsPath(insurerId: string, instId?: string): string {
  return E.getInstitutionInsurerPath(resolveInstitutionId(instId), insurerId);
}

export function getFmtPath(insurerId: string, formatId: string, instId?: string): string {
  return E.getInstitutionFormatPath(resolveInstitutionId(instId), insurerId, formatId);
}

export function getVerPath(insurerId: string, formatId: string, v: number, instId?: string): string {
  return E.getInstitutionVersionPath(resolveInstitutionId(instId), insurerId, formatId, v);
}

export function subscribeInsurers(
  cb: (list: E.InsurerDoc[]) => void,
  onError?: (e: Error) => void,
  d?: Firestore,
  institutionId?: string,
) {
  const instId = resolveInstitutionId(institutionId);
  const targetDb = d ?? tenantDatabaseBridge.getFirestoreForTenant(instId);
  const colPath = E.getInstitutionInsurersPath(instId);
  return onSnapshot(
    query(collection(targetDb, colPath), orderBy('sortOrder')),
    async (snap) => {
      const list = snap.docs.map((x) => x.data() as E.InsurerDoc);
      // Migración de rescate transparente: si la colección de la institución está vacía, rescatar de legacy
      if (list.length === 0) {
        void rescueMigrateLegacyInsurersToInstitution(instId, targetDb);
      }
      cb(list);
    },
    onError,
  );
}

export function subscribeFormats(
  insurerId: string,
  cb: (list: E.FormatDoc[]) => void,
  onError?: (e: Error) => void,
  d?: Firestore,
  institutionId?: string,
) {
  const instId = resolveInstitutionId(institutionId);
  const targetDb = d ?? tenantDatabaseBridge.getFirestoreForTenant(instId);
  return onSnapshot(
    collection(targetDb, getInsPath(insurerId, instId), 'formats'),
    (snap) => cb(snap.docs.map((x) => x.data() as E.FormatDoc)),
    onError,
  );
}

export function subscribeVersions(
  insurerId: string,
  formatId: string,
  cb: (list: E.FormatVersion[]) => void,
  onError?: (e: Error) => void,
  d?: Firestore,
  institutionId?: string,
) {
  const instId = resolveInstitutionId(institutionId);
  const targetDb = d ?? tenantDatabaseBridge.getFirestoreForTenant(instId);
  return onSnapshot(
    collection(targetDb, getFmtPath(insurerId, formatId, instId), 'versions'),
    (snap) => cb(snap.docs.map((x) => x.data() as E.FormatVersion).sort((a, b) => a.version - b.version)),
    onError,
  );
}

/**
 * Migración segura de rescate (§5.1):
 * Lectura inicial de solo lectura desde colecciones legacy (settings/hc_aseguradoras_cat)
 * para copiar los formatos previamente configurados hacia la institución, sin tocar ni borrar la fuente.
 */
let rescueRunning = false;
export async function rescueMigrateLegacyInsurersToInstitution(institutionId: string, d?: Firestore): Promise<void> {
  if (rescueRunning) return;
  rescueRunning = true;
  try {
    const instId = resolveInstitutionId(institutionId);
    const targetDb = d ?? tenantDatabaseBridge.getFirestoreForTenant(instId);
    const existingSnap = await getDocs(collection(targetDb, E.getInstitutionInsurersPath(instId)));
    if (!existingSnap.empty) return; // ya poblada

    // Leer legado (solo lectura)
    const settingsDb = d ?? tenantDatabaseBridge.getGlobalPlatformFirestore('settings');
    const legSnap = await getDoc(doc(settingsDb, 'settings', 'hc_aseguradoras_cat'));
    let legacyList: E.LegacyInsurer[] = [];
    if (legSnap.exists()) {
      const data = legSnap.data();
      if (Array.isArray(data?.insurers)) legacyList = data.insurers;
      else if (Array.isArray(data?.list)) legacyList = data.list;
    }

    const now = Date.now();
    const plan = E.planMigration(legacyList, { now, actor: 'rescue-migration-v1' });

    for (const ins of plan.insurers) {
      await setDoc(doc(targetDb, getInsPath(ins.id, instId)), clean(ins), { merge: true });
    }
    for (const fmt of plan.formats) {
      await setDoc(doc(targetDb, getFmtPath(fmt.insurerId, fmt.id, instId)), clean(fmt), { merge: true });
    }
    for (const ver of plan.versions) {
      await setDoc(doc(targetDb, getVerPath(ver.insurerId, ver.formatId, ver.version.version, instId)), clean(ver.version), { merge: true });
    }
  } catch (err) {
    console.warn('[rescueMigrateLegacyInsurersToInstitution] No se pudo ejecutar rescate:', err);
  } finally {
    rescueRunning = false;
  }
}


export async function getMigrationStatus(d?: Firestore): Promise<E.MigrationStatus> {
  try {
    const settingsDb = d ?? tenantDatabaseBridge.getGlobalPlatformFirestore('settings');
    const s = await getDoc(doc(settingsDb, 'settings', 'insurers_migration'));
    return (s.exists() ? (s.data().status as E.MigrationStatus) : 'legacy') ?? 'legacy';
  } catch {
    return 'legacy';
  }
}

async function writeHistory(path: string, entry: E.HistoryEntry, d: Firestore) {
  const id = `${entry.at}-${entry.action}-${Math.random().toString(36).slice(2, 7)}`;
  await setDoc(doc(d, path, 'history', id), clean(entry));
}

/** Alta de aseguradora fuera del catálogo base (si es SuperAdmin/coordinadora queda activa). */
export async function createInsurer(
  args: { id?: string; nombre: string; tipo?: E.InsurerDoc['tipo']; actor: string; role: string; isSuperAdmin?: boolean; institutionId?: string; activa?: boolean },
  d?: Firestore,
) {
  E.assertCan(args.role, 'createInsurer', args.isSuperAdmin);
  const instId = resolveInstitutionId(args.institutionId);
  const targetDb = d ?? tenantDatabaseBridge.getFirestoreForTenant(instId);
  const now = Date.now();
  const cat = E.findCatalogInsurer(args.id || args.nombre) ?? E.findCatalogInsurer(args.nombre);
  const canActivate = E.can(args.role, 'toggleActive', args.isSuperAdmin);
  const id = (args.id && args.id.trim()) ? args.id.trim() : (cat ? cat.id : E.slugify(args.nombre));
  const base: E.InsurerDoc = cat && (!args.id || args.id === cat.id)
    ? E.insurerFromCatalog(cat, now)
    : {
        id, nombre: args.nombre.trim(), aliases: [], tipo: args.tipo ?? 'aseguradora',
        activa: args.activa ?? canActivate,
        priority: 'normal', sortOrder: 50, integrationStatus: 'por_agregar', products: ['mediswift', 'acheswift'],
        camposExtra: [], rev: 1, createdAt: now, updatedAt: now,
      };
  const r = doc(targetDb, getInsPath(base.id, instId));
  await runTransaction(targetDb, async (tx) => {
    if ((await tx.get(r)).exists()) throw new Error('Esa aseguradora ya existe.');
    tx.set(r, clean(base));
  });
  await writeHistory(getInsPath(base.id, instId), { action: 'create', by: args.actor, at: now }, targetDb);
  return base;
}

export async function updateInsurer(
  insurerId: string,
  patch: Parameters<typeof E.updateInsurerDoc>[1],
  expectedRev: number,
  actor: string,
  role: string,
  d?: Firestore,
  isSuperAdmin?: boolean,
  institutionId?: string,
) {
  const instId = resolveInstitutionId(institutionId);
  const targetDb = d ?? tenantDatabaseBridge.getFirestoreForTenant(instId);
  const r = doc(targetDb, getInsPath(insurerId, instId));
  const now = Date.now();
  const hist = await runTransaction(targetDb, async (tx) => {
    const cur = (await tx.get(r)).data() as E.InsurerDoc | undefined;
    if (!cur) throw new Error('La aseguradora no existe.');
    const { doc: next, history } = E.updateInsurerDoc(cur, patch, actor, role, now, expectedRev, isSuperAdmin);
    tx.set(r, clean(next));
    return history;
  });
  await writeHistory(getInsPath(insurerId, instId), hist, targetDb);
}

/** Elimina un formato (plantilla) y todas sus versiones, historial y PDFs en Storage. */
export async function deleteFormat(
  args: { insurerId: string; formatId: string; actor: string; role: string; isSuperAdmin?: boolean; institutionId?: string },
  d?: Firestore,
  st: FirebaseStorage = storage,
): Promise<void> {
  E.assertCan(args.role, 'deleteFormat', args.isSuperAdmin);
  const instId = resolveInstitutionId(args.institutionId);
  const targetDb = d ?? tenantDatabaseBridge.getFirestoreForTenant(instId);
  const fmtPath = getFmtPath(args.insurerId, args.formatId, instId);

  const versionsSnap = await getDocs(collection(targetDb, fmtPath, 'versions'));
  for (const vDoc of versionsSnap.docs) {
    const vData = vDoc.data() as E.FormatVersion;
    if (vData.storagePath) {
      try {
        await deleteObject(storageRef(st, vData.storagePath));
      } catch {
        /* archivo ya ausente en Storage */
      }
    }
    await deleteDoc(vDoc.ref);
  }

  const fmtHistSnap = await getDocs(collection(targetDb, fmtPath, 'history'));
  for (const hDoc of fmtHistSnap.docs) {
    await deleteDoc(hDoc.ref);
  }

  // Limpiar borrador residual en Storage si existía
  try {
    await deleteObject(storageRef(st, `institutions/${instId}/insurers/${args.insurerId}/formats/${args.formatId}/draft/plantilla.pdf`));
  } catch {
    /* sin borrador en Storage */
  }

  await deleteDoc(doc(targetDb, fmtPath));
  try {
    await writeHistory(getInsPath(args.insurerId, instId), {
      action: 'update',
      by: args.actor,
      at: Date.now(),
      note: `Plantilla eliminada: ${args.formatId}`,
    }, targetDb);
  } catch {
    /* aseguradora pudo haberse eliminado simultáneamente */
  }
}

/** Elimina una aseguradora completa del motor institucional (formatos, versiones, historial y PDFs). */
export async function deleteInsurer(
  args: { insurerId: string; actor: string; role: string; isSuperAdmin?: boolean; institutionId?: string },
  d?: Firestore,
  st: FirebaseStorage = storage,
): Promise<void> {
  E.assertCan(args.role, 'deleteInsurer', args.isSuperAdmin);
  const instId = resolveInstitutionId(args.institutionId);
  const targetDb = d ?? tenantDatabaseBridge.getFirestoreForTenant(instId);
  const insPath = getInsPath(args.insurerId, instId);

  const fmtsSnap = await getDocs(collection(targetDb, insPath, 'formats'));
  for (const fDoc of fmtsSnap.docs) {
    await deleteFormat({
      insurerId: args.insurerId,
      formatId: fDoc.id,
      actor: args.actor,
      role: args.role,
      isSuperAdmin: args.isSuperAdmin,
      institutionId: instId,
    }, targetDb, st);
  }

  const histSnap = await getDocs(collection(targetDb, insPath, 'history'));
  for (const hDoc of histSnap.docs) {
    await deleteDoc(hDoc.ref);
  }

  await deleteDoc(doc(targetDb, insPath));
}

/** Crea el documento del formato y su versión 1 en borrador. */
export async function createFormat(
  args: {
    insurerId: string;
    nombre: string;
    fields: E.FormatField[];
    actor: string;
    role: string;
    storagePath?: string;
    sha256?: string;
    pageCount?: number;
    formatId?: string;
    isSuperAdmin?: boolean;
    institutionId?: string;
  },
  d?: Firestore,
) {
  E.assertCan(args.role, 'createFormat', args.isSuperAdmin);
  const instId = resolveInstitutionId(args.institutionId);
  const targetDb = d ?? tenantDatabaseBridge.getFirestoreForTenant(instId);
  const now = Date.now();
  const formatId = args.formatId ?? `${E.slugify(args.nombre)}-${Math.random().toString(36).slice(2, 8)}`;
  const fmt = E.newFormatDoc({ insurerId: args.insurerId, formatId, nombre: args.nombre, now });
  const v1 = E.newDraftVersion({ version: 1, fields: args.fields, by: args.actor, now, storagePath: args.storagePath, sha256: args.sha256, pageCount: args.pageCount, changeNote: 'Versión inicial' });
  const fr = doc(targetDb, getFmtPath(args.insurerId, formatId, instId));
  await runTransaction(targetDb, async (tx) => {
    if ((await tx.get(fr)).exists()) throw new Error('Ese formato ya existe.');
    tx.set(fr, clean(fmt));
    tx.set(doc(targetDb, getVerPath(args.insurerId, formatId, 1, instId)), clean(v1));
  });
  await writeHistory(getFmtPath(args.insurerId, formatId, instId), { action: 'create', by: args.actor, at: now, toVersion: 1 }, targetDb);
  return { format: fmt, version: v1 };
}

/** Guarda campos: edita el borrador abierto o crea una versión nueva si la última está publicada/archivada. */
export async function saveDraftFields(
  args: {
    insurerId: string;
    formatId: string;
    baseVersion: number;
    fields: E.FormatField[];
    actor: string;
    role: string;
    note?: string;
    isSuperAdmin?: boolean;
    institutionId?: string;
  },
  d?: Firestore,
): Promise<number> {
  const instId = resolveInstitutionId(args.institutionId);
  const targetDb = d ?? tenantDatabaseBridge.getFirestoreForTenant(instId);
  const now = Date.now();
  const fr = doc(targetDb, getFmtPath(args.insurerId, args.formatId, instId));
  const vcol = collection(targetDb, getFmtPath(args.insurerId, args.formatId, instId), 'versions');
  const all = (await getDocs(vcol)).docs.map((x) => x.data() as E.FormatVersion);
  const base = all.find((v) => v.version === args.baseVersion) || all[0];
  let target: E.FormatVersion;
  if (base && (base.status === 'draft' || base.status === 'proposed' || base.status === 'rejected')) {
    target = E.editDraftFields(base, args.fields, args.role, args.note, args.isSuperAdmin);
  } else {
    E.assertCan(args.role, 'versionize', args.isSuperAdmin);
    target = E.newDraftVersion({
      version: E.nextVersionNumber(all),
      fields: args.fields,
      by: args.actor,
      now,
      storagePath: base?.storagePath,
      sha256: base?.sha256,
      pageCount: base?.pageCount,
      changeNote: args.note ?? (base ? `Basada en v${base.version}` : 'Versión inicial'),
    });
  }
  await runTransaction(targetDb, async (tx) => {
    const f = await tx.get(fr);
    if (!f.exists()) {
      // Si el formato no existe aún, inicializarlo de inmediato
      const newFmt = E.newFormatDoc({ insurerId: args.insurerId, formatId: args.formatId, nombre: args.formatId, now });
      tx.set(fr, clean(newFmt));
    } else {
      tx.set(fr, clean(E.bumpRev(f.data() as E.FormatDoc, now)));
    }
    const vr = doc(targetDb, getVerPath(args.insurerId, args.formatId, target.version, instId));
    tx.set(vr, clean(target));
  });
  await writeHistory(getFmtPath(args.insurerId, args.formatId, instId), { action: 'draft_save', by: args.actor, at: now, toVersion: target.version, note: args.note }, targetDb);
  return target.version;
}

/** Restablece coordenadas maestras de fábrica (§5.2) */
export async function resetFactoryBuiltinFormat(args: {
  insurerId: string;
  formatId?: string;
  actor: string;
  role: string;
  isSuperAdmin?: boolean;
  institutionId?: string;
  d?: Firestore;
}): Promise<number> {
  const instId = resolveInstitutionId(args.institutionId);
  const d = args.d ?? tenantDatabaseBridge.getFirestoreForTenant(instId);
  const fid = args.formatId || 'informe-medico';
  const builtin = E.getBuiltinTemplate(args.insurerId, fid);
  if (!builtin) {
    throw new Error(`No existe plantilla de fábrica con coordenadas para ${args.insurerId}.`);
  }
  return await saveDraftFields({
    insurerId: args.insurerId,
    formatId: fid,
    baseVersion: 1,
    fields: builtin.fields,
    actor: args.actor,
    role: args.role,
    isSuperAdmin: args.isSuperAdmin,
    institutionId: instId,
    note: 'Restablecida a coordenadas maestras de fábrica',
  }, d);
}

async function transitionVersion(
  args: {
    insurerId: string;
    formatId: string;
    version: number;
    actor: string;
    role: string;
    expectedFormatRev: number;
    note?: string;
    isSuperAdmin?: boolean;
    institutionId?: string;
  },
  step: (v: E.FormatVersion, f: E.FormatDoc, now: number) => E.TransitionResult,
  d: Firestore,
) {
  const instId = resolveInstitutionId(args.institutionId);
  const now = Date.now();
  const fr = doc(d, getFmtPath(args.insurerId, args.formatId, instId));
  const vr = doc(d, getVerPath(args.insurerId, args.formatId, args.version, instId));
  const hist = await runTransaction(d, async (tx) => {
    const [fs, vs] = await Promise.all([tx.get(fr), tx.get(vr)]);
    if (!fs.exists() || !vs.exists()) throw new Error('No existe el formato o la versión.');
    const f = fs.data() as E.FormatDoc;
    E.assertRev(args.expectedFormatRev, f.rev);
    const res = step(vs.data() as E.FormatVersion, f, now);
    tx.set(vr, clean(res.version));
    if (res.format) tx.set(fr, clean(res.format));
    return res.history;
  });
  await writeHistory(getFmtPath(args.insurerId, args.formatId, instId), hist, d);
}

export const proposeFormatVersion = (a: Parameters<typeof transitionVersion>[0], d?: Firestore) =>
  transitionVersion(a, (v, _f, now) => E.proposeVersion(v, a.actor, a.role, now, a.note, a.isSuperAdmin), d ?? tenantDatabaseBridge.getFirestoreForTenant(resolveInstitutionId(a.institutionId)));
export const rejectFormatVersion = (a: Parameters<typeof transitionVersion>[0] & { comment: string }, d?: Firestore) =>
  transitionVersion(a, (v, _f, now) => E.rejectVersion(v, a.actor, a.role, now, a.comment, a.isSuperAdmin), d ?? tenantDatabaseBridge.getFirestoreForTenant(resolveInstitutionId(a.institutionId)));
export const archiveFormatVersion = (a: Parameters<typeof transitionVersion>[0], d?: Firestore) =>
  transitionVersion(a, (v, f, now) => E.archiveVersion(v, f, a.actor, a.role, now, a.note, a.isSuperAdmin), d ?? tenantDatabaseBridge.getFirestoreForTenant(resolveInstitutionId(a.institutionId)));

/**
 * Publicar: solo coordinadora o SuperAdmin (§5.2). Copia el PDF de borradores a versión pública.
 */
export async function publishFormatVersion(
  a: Parameters<typeof transitionVersion>[0], d?: Firestore, st: FirebaseStorage = storage,
) {
  E.assertCan(a.role, 'publish', a.isSuperAdmin);
  const instId = resolveInstitutionId(a.institutionId);
  const targetDb = d ?? tenantDatabaseBridge.getFirestoreForTenant(instId);
  const vs = await getDoc(doc(targetDb, getVerPath(a.insurerId, a.formatId, a.version, instId)));
  const v = vs.data() as E.FormatVersion | undefined;
  let storagePath = v?.storagePath;
  if (v?.storagePath && v.storagePath.includes('/draft/')) {
    const bytes = await getBytes(storageRef(st, v.storagePath));
    storagePath = `institutions/${instId}/insurers/${a.insurerId}/formats/${a.formatId}/v${a.version}/plantilla.pdf`;
    await uploadBytes(storageRef(st, storagePath), bytes, { contentType: 'application/pdf' });
  }
  await transitionVersion(a, (ver, f, now) => {
    const res = E.publishVersion({ ...ver, storagePath }, f, a.actor, a.role, now, a.note, a.isSuperAdmin);
    return res;
  }, targetDb);
}

export async function rollbackFormatVersion(
  a: {
    insurerId: string;
    formatId: string;
    toVersion: number;
    mode: 'pointer' | 'copy';
    actor: string;
    role: string;
    expectedFormatRev: number;
    note?: string;
    isSuperAdmin?: boolean;
    institutionId?: string;
  },
  d?: Firestore,
) {
  const instId = resolveInstitutionId(a.institutionId);
  const targetDb = d ?? tenantDatabaseBridge.getFirestoreForTenant(instId);
  const now = Date.now();
  const fr = doc(targetDb, getFmtPath(a.insurerId, a.formatId, instId));
  const versions = (await getDocs(collection(targetDb, getFmtPath(a.insurerId, a.formatId, instId), 'versions'))).docs.map((x) => x.data() as E.FormatVersion);
  const hist = await runTransaction(targetDb, async (tx) => {
    const fs = await tx.get(fr);
    const f = fs.data() as E.FormatDoc;
    E.assertRev(a.expectedFormatRev, f.rev);
    const res = E.rollbackFormat({ format: f, versions, toVersion: a.toVersion, mode: a.mode, actor: a.actor, role: a.role, now, note: a.note, isSuperAdmin: a.isSuperAdmin });
    tx.set(fr, clean(res.format));
    if (res.newVersion) tx.set(doc(targetDb, getVerPath(a.insurerId, a.formatId, res.newVersion.version, instId)), clean(res.newVersion));
    return res.history;
  });
  await writeHistory(getFmtPath(a.insurerId, a.formatId, instId), hist, targetDb);
}

/** Sube la plantilla base al área de BORRADORES aislada por institución (§5.1). */
export async function uploadDraftPdf(
  insurerId: string,
  formatId: string,
  bytes: Uint8Array,
  st: FirebaseStorage = storage,
  institutionId?: string,
) {
  const instId = resolveInstitutionId(institutionId);
  const path = `institutions/${instId}/insurers/${insurerId}/formats/${formatId}/draft/plantilla.pdf`;
  await uploadBytes(storageRef(st, path), bytes, { contentType: 'application/pdf' });
  return path;
}

export async function downloadStoragePdf(path: string, st: FirebaseStorage = storage): Promise<Uint8Array> {
  return new Uint8Array(await getBytes(storageRef(st, path)));
}

/** Importa un paquete: crea el formato (si no existe) y deja la versión como 'proposed'. */
export async function importPackageAsProposed(
  args: {
    insurerId: string;
    formatId?: string;
    importResult: E.ImportResult;
    actor: string;
    role: string;
    isSuperAdmin?: boolean;
    institutionId?: string;
  },
  d?: Firestore,
) {
  E.assertCan(args.role, 'importPackage', args.isSuperAdmin);
  const instId = resolveInstitutionId(args.institutionId);
  const targetDb = d ?? tenantDatabaseBridge.getFirestoreForTenant(instId);
  if (!args.importResult.ok || !args.importResult.version || !args.importResult.manifest) throw new Error('Paquete inválido.');
  const m = args.importResult.manifest;
  const formatId = args.formatId ?? m.formatId;
  const fr = doc(targetDb, getFmtPath(args.insurerId, formatId, instId));
  const now = Date.now();
  let storagePath: string | undefined;
  if (args.importResult.pdfBytes) storagePath = await uploadDraftPdf(args.insurerId, formatId, args.importResult.pdfBytes, storage, instId);
  const exists = (await getDoc(fr)).exists();
  const versions = exists ? (await getDocs(collection(targetDb, getFmtPath(args.insurerId, formatId, instId), 'versions'))).docs.map((x) => x.data() as E.FormatVersion) : [];
  const n = E.nextVersionNumber(versions);
  const ver: E.FormatVersion = { ...args.importResult.version, version: n, createdBy: args.actor, createdAt: now, storagePath } as E.FormatVersion;
  await runTransaction(targetDb, async (tx) => {
    if (!exists) tx.set(fr, clean(E.newFormatDoc({ insurerId: args.insurerId, formatId, nombre: m.formatName, now })));
    else tx.set(fr, clean(E.bumpRev((await tx.get(fr)).data() as E.FormatDoc, now)));
    tx.set(doc(targetDb, getVerPath(args.insurerId, formatId, n, instId)), clean(ver));
  });
  await writeHistory(getFmtPath(args.insurerId, formatId, instId), { action: 'import', by: args.actor, at: now, toVersion: n, note: `desde ${m.exportedFrom}` }, targetDb);
  return { formatId, version: n };
}

/**
 * Formato de INFORME publicado y activo de una aseguradora (versión vigente), o null.
 */
export async function loadPublishedInformeFormat(
  insurerId: string, d?: Firestore, institutionId?: string,
): Promise<{ formatId: string; version: number; fields: E.FormatField[]; storagePath?: string } | null> {
  try {
    const instId = resolveInstitutionId(institutionId);
    const targetDb = d ?? tenantDatabaseBridge.getFirestoreForTenant(instId);
    const fs = await getDocs(collection(targetDb, `${getInsPath(insurerId, instId)}/formats`));
    const docs = fs.docs.map((x) => x.data() as E.FormatDoc);
    const f =
      docs.find((x) => x.kind === 'informe' && x.active && !x.archived && x.currentVersion != null) ??
      docs.find((x) => x.active && !x.archived && x.currentVersion != null);
    if (!f || f.currentVersion == null) return null;
    const v = await getDoc(doc(targetDb, getVerPath(insurerId, f.id, f.currentVersion, instId)));
    if (!v.exists()) return null;
    const ver = v.data() as E.FormatVersion;
    if (ver.status !== 'published' || !ver.fields?.length) return null;
    return {
      formatId: f.id,
      version: ver.version,
      fields: ver.fields,
      storagePath: ver.storagePath || f.legacyAssets?.pdfStoragePath,
    };
  } catch {
    return null;
  }
}
