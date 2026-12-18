import { doc, getDoc, setDoc, onSnapshot } from 'firebase/firestore';
import { tenantDatabaseBridge } from './tenantDatabaseBridge';

const IDB_NAME = 'mediswift_persistent_db';
const IDB_STORE = 'settings';
const IDB_VERSION = 1;

/**
 * Limpia recursivamente los valores `undefined` de un objeto o arreglo
 * para evitar que `setDoc` de Firestore falle con `Unsupported field value: undefined`.
 */
export function cleanFirestoreData<T>(obj: T): T {
  if (obj === null || obj === undefined) return obj;
  if (Array.isArray(obj)) {
    return obj
      .filter((v) => v !== undefined)
      .map((v) => cleanFirestoreData(v)) as unknown as T;
  }
  if (typeof obj === 'object' && obj.constructor === Object) {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(obj as Record<string, unknown>)) {
      if (v !== undefined) {
        out[k] = cleanFirestoreData(v);
      }
    }
    return out as T;
  }
  return obj;
}

function openSettingsIDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      return reject(new Error('IndexedDB not supported'));
    }
    try {
      const req = indexedDB.open(IDB_NAME, IDB_VERSION);
      req.onupgradeneeded = () => {
        const database = req.result;
        if (!database.objectStoreNames.contains(IDB_STORE)) {
          database.createObjectStore(IDB_STORE);
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    } catch (err) {
      reject(err);
    }
  });
}

export async function idbGetSetting<T>(key: string): Promise<T | null> {
  try {
    const database = await openSettingsIDB();
    return await new Promise<T | null>((resolve, reject) => {
      const tx = database.transaction(IDB_STORE, 'readonly');
      const store = tx.objectStore(IDB_STORE);
      const req = store.get(key);
      req.onsuccess = () => resolve((req.result as T) ?? null);
      req.onerror = () => reject(req.error);
    });
  } catch {
    return null;
  }
}

export async function idbSetSetting<T>(key: string, val: T): Promise<void> {
  try {
    const database = await openSettingsIDB();
    await new Promise<void>((resolve, reject) => {
      const tx = database.transaction(IDB_STORE, 'readwrite');
      const store = tx.objectStore(IDB_STORE);
      const req = store.put(val, key);
      req.onsuccess = () => resolve();
      req.onerror = () => reject(req.error);
    });
  } catch {
    // Non-fatal
  }
}

/**
 * Guarda una configuración en las 3 capas:
 * 1. localStorage (acceso síncrono inmediato)
 * 2. IndexedDB (sobrevive limpieza de localStorage y modo offline)
 * 3. Firestore `settings/{firestoreDocId}` (imborrable ante purga total de caché del navegador)
 */
export async function persistMultiLayerSetting<T>(opts: {
  localKey: string;
  idbKey?: string;
  firestoreDocId?: string;
  value: T;
  mergeFirestore?: boolean;
}): Promise<boolean> {
  const { localKey, idbKey = localKey, firestoreDocId, value, mergeFirestore = true } = opts;
  const cleaned = cleanFirestoreData(value);

  try {
    localStorage.setItem(localKey, JSON.stringify(cleaned));
  } catch {
    // ignore quota error
  }

  try {
    await idbSetSetting(idbKey, cleaned);
  } catch (e) {
    console.warn(`[persistentSettingsService] Error guardando ${idbKey} en IndexedDB:`, e);
  }

  if (firestoreDocId) {
    try {
      const globalDb = tenantDatabaseBridge.getGlobalPlatformFirestore('settings');
      const docRef = doc(globalDb, 'settings', firestoreDocId);
      const payload =
        cleaned && typeof cleaned === 'object' && !Array.isArray(cleaned)
          ? { ...(cleaned as Record<string, unknown>), updatedAt: new Date().toISOString() }
          : { value: cleaned, updatedAt: new Date().toISOString() };
      await setDoc(docRef, cleanFirestoreData(payload), { merge: mergeFirestore });
      return true;
    } catch (err) {
      console.warn(`[persistentSettingsService] No se pudo sincronizar ${firestoreDocId} en Firestore:`, err);
      return false;
    }
  }
  return true;
}

/**
 * Rehidrata una configuración desde IndexedDB y/o Firestore si localStorage fue borrado,
 * o cuando llega una actualización remota de la nube.
 */
export function subscribeMultiLayerSetting<T>(opts: {
  localKey: string;
  idbKey?: string;
  firestoreDocId?: string;
  extractFromFirestore?: (data: Record<string, unknown>) => T | null;
  onHydrate: (val: T, source: 'idb' | 'firestore') => void;
}): () => void {
  const { localKey, idbKey = localKey, firestoreDocId, extractFromFirestore, onHydrate } = opts;
  let cancelled = false;

  // 1. Rehidratar desde IndexedDB si no está en localStorage
  void idbGetSetting<T>(idbKey).then((idbVal) => {
    if (cancelled || idbVal === null || idbVal === undefined) return;
    try {
      if (!localStorage.getItem(localKey)) {
        localStorage.setItem(localKey, JSON.stringify(idbVal));
        onHydrate(idbVal, 'idb');
      }
    } catch {
      onHydrate(idbVal, 'idb');
    }
  });

  // 2. Suscribirse en tiempo real a Firestore
  let unsubFirestore: (() => void) | undefined;
  if (firestoreDocId) {
    try {
      const globalDb = tenantDatabaseBridge.getGlobalPlatformFirestore('settings');
      const docRef = doc(globalDb, 'settings', firestoreDocId);
      unsubFirestore = onSnapshot(
        docRef,
        (snap) => {
          if (cancelled || !snap.exists()) return;
          const raw = snap.data() as Record<string, unknown>;
          const extracted = extractFromFirestore
            ? extractFromFirestore(raw)
            : (('value' in raw ? raw.value : raw) as T);
          if (extracted !== null && extracted !== undefined) {
            try {
              localStorage.setItem(localKey, JSON.stringify(extracted));
            } catch {}
            void idbSetSetting(idbKey, extracted);
            onHydrate(extracted, 'firestore');
          }
        },
        () => {
          // Ignore snapshot permission error for anonymous pre-login state
        }
      );
    } catch {
      // Ignore
    }
  }

  return () => {
    cancelled = true;
    if (unsubFirestore) unsubFirestore();
  };
}

export async function fetchSettingFromCloudOrIdb<T>(opts: {
  localKey: string;
  idbKey?: string;
  firestoreDocId?: string;
  extractFromFirestore?: (data: Record<string, unknown>) => T | null;
}): Promise<T | null> {
  const { localKey, idbKey = localKey, firestoreDocId, extractFromFirestore } = opts;
  const idbVal = await idbGetSetting<T>(idbKey);
  if (idbVal !== null && idbVal !== undefined) {
    try {
      if (!localStorage.getItem(localKey)) {
        localStorage.setItem(localKey, JSON.stringify(idbVal));
      }
    } catch {}
    return idbVal;
  }
  if (firestoreDocId) {
    try {
      const globalDb = tenantDatabaseBridge.getGlobalPlatformFirestore('settings');
      const snap = await getDoc(doc(globalDb, 'settings', firestoreDocId));
      if (snap.exists()) {
        const raw = snap.data() as Record<string, unknown>;
        const extracted = extractFromFirestore
          ? extractFromFirestore(raw)
          : (('value' in raw ? raw.value : raw) as T);
        if (extracted !== null && extracted !== undefined) {
          try {
            localStorage.setItem(localKey, JSON.stringify(extracted));
          } catch {}
          void idbSetSetting(idbKey, extracted);
          return extracted;
        }
      }
    } catch {}
  }
  return null;
}
