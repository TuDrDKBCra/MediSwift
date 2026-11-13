/**
 * Capa de datos del MODO OBSERVADOR para Firestore.
 *
 * Vite resuelve `firebase/firestore` a este módulo (ver vite.config.ts). Fuera del modo observador
 * todo es idéntico al SDK. En modo observador:
 *   - lecturas (getDoc/getDocs/onSnapshot/…): devuelven vacío sin tocar la red,
 *   - escrituras (setDoc/updateDoc/addDoc/deleteDoc/writeBatch/runTransaction): no envían nada.
 * Así ninguna pantalla lee ni escribe datos reales, aunque algún componente lo intente.
 */
import * as real from '@firebase/firestore';
import { isDemoSession } from './demoSession';

export * from '@firebase/firestore';

type AnyRef = { id?: string; path?: string; type?: string };

const demoMetadata = { fromCache: true, hasPendingWrites: false, isEqual: () => true };

function demoLog(op: string, ref?: AnyRef) {
  try {
    console.info(`[modo observador] Firestore ${op} bloqueado${ref?.path ? ` (${ref.path})` : ''}`);
  } catch {
    /* ignore */
  }
}

export function demoEmptyDocSnapshot(ref: AnyRef) {
  return {
    id: ref?.id ?? '',
    ref,
    metadata: demoMetadata,
    exists: () => false,
    data: () => undefined,
    get: () => undefined,
  };
}

export function demoEmptyQuerySnapshot(query: unknown) {
  return {
    query,
    docs: [] as unknown[],
    empty: true,
    size: 0,
    metadata: demoMetadata,
    forEach: () => {},
    docChanges: () => [] as unknown[],
  };
}

function isDocRef(ref: AnyRef | null | undefined): boolean {
  return !!ref && ref.type === 'document';
}

function emptyFor(ref: AnyRef) {
  return isDocRef(ref) ? demoEmptyDocSnapshot(ref) : demoEmptyQuerySnapshot(ref);
}

type Fn = (...args: never[]) => unknown;
function guard<F extends Fn>(realFn: F, demoFn: (...args: Parameters<F>) => unknown): F {
  return ((...args: Parameters<F>) => (isDemoSession() ? demoFn(...args) : realFn(...args))) as unknown as F;
}

export const getDoc = guard(real.getDoc, (ref) => {
  demoLog('getDoc', ref as AnyRef);
  return Promise.resolve(demoEmptyDocSnapshot(ref as AnyRef));
});
export const getDocFromServer = guard(real.getDocFromServer, (ref) => Promise.resolve(demoEmptyDocSnapshot(ref as AnyRef)));
export const getDocFromCache = guard(real.getDocFromCache, (ref) => Promise.resolve(demoEmptyDocSnapshot(ref as AnyRef)));
export const getDocs = guard(real.getDocs, (q) => {
  demoLog('getDocs', q as AnyRef);
  return Promise.resolve(demoEmptyQuerySnapshot(q));
});
export const getDocsFromServer = guard(real.getDocsFromServer, (q) => Promise.resolve(demoEmptyQuerySnapshot(q)));
export const getDocsFromCache = guard(real.getDocsFromCache, (q) => Promise.resolve(demoEmptyQuerySnapshot(q)));
export const getCountFromServer = guard(real.getCountFromServer, () => Promise.resolve({ data: () => ({ count: 0 }) }));
export const getAggregateFromServer = guard(real.getAggregateFromServer, () => Promise.resolve({ data: () => ({}) }));

export const onSnapshot = guard(real.onSnapshot as unknown as Fn, (...raw: never[]) => {
  const args = raw as unknown[];
  const ref = args[0] as AnyRef;
  const rest = args.slice(1);
  if (rest[0] && typeof rest[0] === 'object' && typeof (rest[0] as { next?: unknown }).next !== 'function' && typeof rest[1] !== 'undefined') {
    rest.shift(); // SnapshotListenOptions
  }
  const first = rest[0] as ((snap: unknown) => void) | { next?: (snap: unknown) => void } | undefined;
  const next = typeof first === 'function' ? first : first?.next?.bind(first);
  let active = true;
  queueMicrotask(() => {
    if (active && next) next(emptyFor(ref));
  });
  return () => {
    active = false;
  };
}) as unknown as typeof real.onSnapshot;

export const setDoc = guard(real.setDoc as unknown as Fn, (...a: never[]) => {
  demoLog('setDoc', (a as unknown[])[0] as AnyRef);
  return Promise.resolve();
}) as unknown as typeof real.setDoc;
export const updateDoc = guard(real.updateDoc as unknown as Fn, (...a: never[]) => {
  demoLog('updateDoc', (a as unknown[])[0] as AnyRef);
  return Promise.resolve();
}) as unknown as typeof real.updateDoc;
export const deleteDoc = guard(real.deleteDoc, (ref) => {
  demoLog('deleteDoc', ref as AnyRef);
  return Promise.resolve();
});
export const addDoc = guard(real.addDoc, (col) => {
  demoLog('addDoc', col as AnyRef);
  // doc(colRef) genera un id local; no hay red.
  return Promise.resolve(real.doc(col as never));
});

function demoBatch() {
  const batch = {
    set: () => batch,
    update: () => batch,
    delete: () => batch,
    commit: () => {
      demoLog('writeBatch.commit');
      return Promise.resolve();
    },
  };
  return batch;
}
export const writeBatch = guard(real.writeBatch, () => demoBatch());

export const runTransaction = guard(real.runTransaction as unknown as Fn, (...a: never[]) => {
  const fn = (a as unknown[])[1] as (tx: unknown) => Promise<unknown>;
  const tx = {
    get: (ref: AnyRef) => Promise.resolve(demoEmptyDocSnapshot(ref)),
    set: () => tx,
    update: () => tx,
    delete: () => tx,
  };
  demoLog('runTransaction');
  return Promise.resolve().then(() => fn(tx));
}) as unknown as typeof real.runTransaction;
