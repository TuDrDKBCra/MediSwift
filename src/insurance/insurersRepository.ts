/**
 * Persistencia Firestore/Storage del motor (colecciones `insurers/**`). El núcleo (src/engine/insurance)
 * decide QUÉ cambia; aquí solo se escribe, con transacciones y `rev` (concurrencia optimista).
 * NO se despliega nada: las reglas correspondientes están en docs/insurer-engine/*.draft.
 */
import {
  collection, doc, getDoc, getDocs, onSnapshot, orderBy, query, runTransaction, setDoc, type Firestore,
} from 'firebase/firestore';
import { getBytes, ref as storageRef, uploadBytes, type FirebaseStorage } from 'firebase/storage';
import { db, storage } from '../lib/firebase';
import * as E from '../engine/insurance';

export interface FormatBundle { format: E.FormatDoc; versions: E.FormatVersion[] }

const clean = <T,>(o: T): T => JSON.parse(JSON.stringify(o)) as T; // Firestore no admite undefined

export function subscribeInsurers(cb: (list: E.InsurerDoc[]) => void, onError?: (e: Error) => void, d: Firestore = db) {
  return onSnapshot(query(collection(d, E.INSURERS_COLLECTION), orderBy('sortOrder')), (snap) => cb(snap.docs.map((x) => x.data() as E.InsurerDoc)), onError);
}

export function subscribeFormats(insurerId: string, cb: (list: E.FormatDoc[]) => void, onError?: (e: Error) => void, d: Firestore = db) {
  return onSnapshot(collection(d, E.insurerPath(insurerId), 'formats'), (snap) => cb(snap.docs.map((x) => x.data() as E.FormatDoc)), onError);
}

export function subscribeVersions(insurerId: string, formatId: string, cb: (list: E.FormatVersion[]) => void, onError?: (e: Error) => void, d: Firestore = db) {
  return onSnapshot(collection(d, E.formatPath(insurerId, formatId), 'versions'), (snap) => cb(snap.docs.map((x) => x.data() as E.FormatVersion).sort((a, b) => a.version - b.version)), onError);
}

export async function getMigrationStatus(d: Firestore = db): Promise<E.MigrationStatus> {
  try {
    const s = await getDoc(doc(d, 'settings', 'insurers_migration'));
    return (s.exists() ? (s.data().status as E.MigrationStatus) : 'legacy') ?? 'legacy';
  } catch {
    return 'legacy';
  }
}

async function writeHistory(path: string, entry: E.HistoryEntry, d: Firestore) {
  const id = `${entry.at}-${entry.action}-${Math.random().toString(36).slice(2, 7)}`;
  await setDoc(doc(d, path, 'history', id), clean(entry));
}

/** Alta de aseguradora fuera del catálogo base (queda 'por_agregar'; la coordinadora la activa). */
export async function createInsurer(args: { id: string; nombre: string; tipo?: E.InsurerDoc['tipo']; actor: string; role: string }, d: Firestore = db) {
  E.assertCan(args.role, 'createInsurer');
  const now = Date.now();
  const cat = E.findCatalogInsurer(args.id) ?? E.findCatalogInsurer(args.nombre);
  const base: E.InsurerDoc = cat
    ? E.insurerFromCatalog(cat, now)
    : {
        id: E.slugify(args.nombre), nombre: args.nombre.trim(), aliases: [], tipo: args.tipo ?? 'aseguradora', activa: false,
        priority: 'baja', sortOrder: 200, integrationStatus: 'por_agregar', products: ['mediswift', 'acheswift'],
        camposExtra: [], rev: 1, createdAt: now, updatedAt: now,
      };
  const r = doc(d, E.insurerPath(base.id));
  await runTransaction(d, async (tx) => {
    if ((await tx.get(r)).exists()) throw new Error('Esa aseguradora ya existe.');
    tx.set(r, clean(base));
  });
  await writeHistory(E.insurerPath(base.id), { action: 'create', by: args.actor, at: now }, d);
  return base;
}

export async function updateInsurer(
  insurerId: string, patch: Parameters<typeof E.updateInsurerDoc>[1], expectedRev: number, actor: string, role: string, d: Firestore = db,
) {
  const r = doc(d, E.insurerPath(insurerId));
  const now = Date.now();
  const hist = await runTransaction(d, async (tx) => {
    const cur = (await tx.get(r)).data() as E.InsurerDoc | undefined;
    if (!cur) throw new Error('La aseguradora no existe.');
    const { doc: next, history } = E.updateInsurerDoc(cur, patch, actor, role, now, expectedRev);
    tx.set(r, clean(next));
    return history;
  });
  await writeHistory(E.insurerPath(insurerId), hist, d);
}

/** Crea el documento del formato y su versión 1 en borrador. */
export async function createFormat(
  args: { insurerId: string; nombre: string; fields: E.FormatField[]; actor: string; role: string; storagePath?: string; sha256?: string; pageCount?: number; formatId?: string },
  d: Firestore = db,
) {
  E.assertCan(args.role, 'createFormat');
  const now = Date.now();
  const formatId = args.formatId ?? `${E.slugify(args.nombre)}-${Math.random().toString(36).slice(2, 8)}`;
  const fmt = E.newFormatDoc({ insurerId: args.insurerId, formatId, nombre: args.nombre, now });
  const v1 = E.newDraftVersion({ version: 1, fields: args.fields, by: args.actor, now, storagePath: args.storagePath, sha256: args.sha256, pageCount: args.pageCount, changeNote: 'Versión inicial' });
  const fr = doc(d, E.formatPath(args.insurerId, formatId));
  await runTransaction(d, async (tx) => {
    if ((await tx.get(fr)).exists()) throw new Error('Ese formato ya existe.');
    tx.set(fr, clean(fmt));
    tx.set(doc(d, E.versionPath(args.insurerId, formatId, 1)), clean(v1));
  });
  await writeHistory(E.formatPath(args.insurerId, formatId), { action: 'create', by: args.actor, at: now, toVersion: 1 }, d);
  return { format: fmt, version: v1 };
}

/** Guarda campos: edita el borrador abierto o crea una versión nueva si la última está publicada/archivada. */
export async function saveDraftFields(
  args: { insurerId: string; formatId: string; baseVersion: number; fields: E.FormatField[]; actor: string; role: string; note?: string },
  d: Firestore = db,
): Promise<number> {
  const now = Date.now();
  const fr = doc(d, E.formatPath(args.insurerId, args.formatId));
  const vcol = collection(d, E.formatPath(args.insurerId, args.formatId), 'versions');
  const all = (await getDocs(vcol)).docs.map((x) => x.data() as E.FormatVersion);
  const base = all.find((v) => v.version === args.baseVersion);
  if (!base) throw new Error('Versión base inexistente.');
  let target: E.FormatVersion;
  if (base.status === 'draft' || base.status === 'proposed' || base.status === 'rejected') {
    target = E.editDraftFields(base, args.fields, args.role, args.note);
  } else {
    E.assertCan(args.role, 'versionize');
    target = E.newDraftVersion({ version: E.nextVersionNumber(all), fields: args.fields, by: args.actor, now, storagePath: base.storagePath, sha256: base.sha256, pageCount: base.pageCount, changeNote: args.note ?? `Basada en v${base.version}` });
  }
  await runTransaction(d, async (tx) => {
    const f = await tx.get(fr);
    if (!f.exists()) throw new Error('El formato no existe.');
    const vr = doc(d, E.versionPath(args.insurerId, args.formatId, target.version));
    const existing = await tx.get(vr);
    if (existing.exists() && target.version !== args.baseVersion) throw new Error('Otra persona creó esa versión. Recarga.');
    tx.set(vr, clean(target));
    tx.set(fr, clean(E.bumpRev(f.data() as E.FormatDoc, now)));
  });
  await writeHistory(E.formatPath(args.insurerId, args.formatId), { action: 'draft_save', by: args.actor, at: now, toVersion: target.version, note: args.note }, d);
  return target.version;
}

async function transitionVersion(
  args: { insurerId: string; formatId: string; version: number; actor: string; role: string; expectedFormatRev: number; note?: string },
  step: (v: E.FormatVersion, f: E.FormatDoc, now: number) => E.TransitionResult,
  d: Firestore,
) {
  const now = Date.now();
  const fr = doc(d, E.formatPath(args.insurerId, args.formatId));
  const vr = doc(d, E.versionPath(args.insurerId, args.formatId, args.version));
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
  await writeHistory(E.formatPath(args.insurerId, args.formatId), hist, d);
}

export const proposeFormatVersion = (a: Parameters<typeof transitionVersion>[0], d: Firestore = db) =>
  transitionVersion(a, (v, _f, now) => E.proposeVersion(v, a.actor, a.role, now, a.note), d);
export const rejectFormatVersion = (a: Parameters<typeof transitionVersion>[0] & { comment: string }, d: Firestore = db) =>
  transitionVersion(a, (v, _f, now) => E.rejectVersion(v, a.actor, a.role, now, a.comment), d);
export const archiveFormatVersion = (a: Parameters<typeof transitionVersion>[0], d: Firestore = db) =>
  transitionVersion(a, (v, f, now) => E.archiveVersion(v, f, a.actor, a.role, now, a.note), d);

/**
 * Publicar: solo coordinadora. Copia el PDF de `.../draft/` a `.../v{n}/` (Storage no lee Firestore,
 * por eso las rutas separan borradores de publicadas) y mueve currentVersion.
 */
export async function publishFormatVersion(
  a: Parameters<typeof transitionVersion>[0], d: Firestore = db, st: FirebaseStorage = storage,
) {
  E.assertCan(a.role, 'publish');
  const vs = await getDoc(doc(d, E.versionPath(a.insurerId, a.formatId, a.version)));
  const v = vs.data() as E.FormatVersion | undefined;
  let storagePath = v?.storagePath;
  if (v?.storagePath && v.storagePath.includes('/draft/')) {
    const bytes = await getBytes(storageRef(st, v.storagePath));
    storagePath = `aseguradoras/${a.insurerId}/${a.formatId}/v${a.version}/plantilla.pdf`;
    await uploadBytes(storageRef(st, storagePath), bytes, { contentType: 'application/pdf' });
  }
  await transitionVersion(a, (ver, f, now) => {
    const res = E.publishVersion({ ...ver, storagePath }, f, a.actor, a.role, now, a.note);
    return res;
  }, d);
}

export async function rollbackFormatVersion(
  a: { insurerId: string; formatId: string; toVersion: number; mode: 'pointer' | 'copy'; actor: string; role: string; expectedFormatRev: number; note?: string },
  d: Firestore = db,
) {
  const now = Date.now();
  const fr = doc(d, E.formatPath(a.insurerId, a.formatId));
  const versions = (await getDocs(collection(d, E.formatPath(a.insurerId, a.formatId), 'versions'))).docs.map((x) => x.data() as E.FormatVersion);
  const hist = await runTransaction(d, async (tx) => {
    const fs = await tx.get(fr);
    const f = fs.data() as E.FormatDoc;
    E.assertRev(a.expectedFormatRev, f.rev);
    const res = E.rollbackFormat({ format: f, versions, toVersion: a.toVersion, mode: a.mode, actor: a.actor, role: a.role, now, note: a.note });
    tx.set(fr, clean(res.format));
    if (res.newVersion) tx.set(doc(d, E.versionPath(a.insurerId, a.formatId, res.newVersion.version)), clean(res.newVersion));
    return res.history;
  });
  await writeHistory(E.formatPath(a.insurerId, a.formatId), hist, d);
}

/** Sube la plantilla base al área de BORRADORES. */
export async function uploadDraftPdf(insurerId: string, formatId: string, bytes: Uint8Array, st: FirebaseStorage = storage) {
  const path = `aseguradoras/${insurerId}/${formatId}/draft/plantilla.pdf`;
  await uploadBytes(storageRef(st, path), bytes, { contentType: 'application/pdf' });
  return path;
}

export async function downloadStoragePdf(path: string, st: FirebaseStorage = storage): Promise<Uint8Array> {
  return new Uint8Array(await getBytes(storageRef(st, path)));
}

/** Importa un paquete: crea el formato (si no existe) y deja la versión como 'proposed'. */
export async function importPackageAsProposed(
  args: { insurerId: string; formatId?: string; importResult: E.ImportResult; actor: string; role: string },
  d: Firestore = db,
) {
  E.assertCan(args.role, 'importPackage');
  if (!args.importResult.ok || !args.importResult.version || !args.importResult.manifest) throw new Error('Paquete inválido.');
  const m = args.importResult.manifest;
  const formatId = args.formatId ?? m.formatId;
  const fr = doc(d, E.formatPath(args.insurerId, formatId));
  const now = Date.now();
  let storagePath: string | undefined;
  if (args.importResult.pdfBytes) storagePath = await uploadDraftPdf(args.insurerId, formatId, args.importResult.pdfBytes);
  const exists = (await getDoc(fr)).exists();
  const versions = exists ? (await getDocs(collection(d, E.formatPath(args.insurerId, formatId), 'versions'))).docs.map((x) => x.data() as E.FormatVersion) : [];
  const n = E.nextVersionNumber(versions);
  const ver: E.FormatVersion = { ...args.importResult.version, version: n, createdBy: args.actor, createdAt: now, storagePath } as E.FormatVersion;
  await runTransaction(d, async (tx) => {
    if (!exists) tx.set(fr, clean(E.newFormatDoc({ insurerId: args.insurerId, formatId, nombre: m.formatName, now })));
    else tx.set(fr, clean(E.bumpRev((await tx.get(fr)).data() as E.FormatDoc, now)));
    tx.set(doc(d, E.versionPath(args.insurerId, formatId, n)), clean(ver));
  });
  await writeHistory(E.formatPath(args.insurerId, formatId), { action: 'import', by: args.actor, at: now, toVersion: n, note: `desde ${m.exportedFrom}` }, d);
  return { formatId, version: n };
}

/**
 * Formato de INFORME publicado y activo de una aseguradora (versión vigente), o null.
 * Mejor esfuerzo: si las colecciones no existen / las reglas aún no están desplegadas / no hay red,
 * devuelve null y el llamador usa el mapa legado o el mapa de fábrica corregido.
 */
export async function loadPublishedInformeFormat(
  insurerId: string, d: Firestore = db,
): Promise<{ formatId: string; version: number; fields: E.FormatField[]; storagePath?: string } | null> {
  try {
    const fs = await getDocs(collection(d, `${E.insurerPath(insurerId)}/formats`));
    const docs = fs.docs.map((x) => x.data() as E.FormatDoc);
    const f =
      docs.find((x) => x.kind === 'informe' && x.active && !x.archived && x.currentVersion != null) ??
      docs.find((x) => x.active && !x.archived && x.currentVersion != null);
    if (!f || f.currentVersion == null) return null;
    const v = await getDoc(doc(d, E.versionPath(insurerId, f.id, f.currentVersion)));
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
