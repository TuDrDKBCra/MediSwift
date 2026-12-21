/**
 * Motor de almacenamiento local 100% particionado por institución (`ms:v2:${institutionId}:`).
 * Encapsula localStorage, sessionStorage, IndexedDB, BroadcastChannel y borradores clínicos.
 */

const IDB_NAME = 'mediswift_tenant_storage_v2';
const IDB_STORE = 'kv';
const IDB_VERSION = 1;

let idbPromise: Promise<IDBDatabase | null> | null = null;

function openTenantIDB(): Promise<IDBDatabase | null> {
  if (typeof window === 'undefined' || !('indexedDB' in window)) {
    return Promise.resolve(null);
  }
  if (idbPromise) return idbPromise;

  idbPromise = new Promise((resolve) => {
    try {
      const req = window.indexedDB.open(IDB_NAME, IDB_VERSION);
      req.onupgradeneeded = () => {
        try {
          const database = req.result;
          if (!database.objectStoreNames.contains(IDB_STORE)) {
            database.createObjectStore(IDB_STORE, { keyPath: 'fullKey' });
          }
        } catch {
          // ignore upgrade error
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => {
        idbPromise = null;
        resolve(null);
      };
    } catch {
      idbPromise = null;
      resolve(null);
    }
  });

  return idbPromise;
}

async function runIdbTx<T>(
  mode: IDBTransactionMode,
  fallback: T,
  executor: (
    store: IDBObjectStore,
    resolve: (value: T) => void,
    tx: IDBTransaction,
  ) => void,
): Promise<T> {
  try {
    const database = await openTenantIDB();
    if (!database) return fallback;
    return await new Promise<T>((resolve) => {
      try {
        const tx = database.transaction(IDB_STORE, mode);
        const store = tx.objectStore(IDB_STORE);
        tx.onerror = () => resolve(fallback);
        tx.onabort = () => resolve(fallback);
        executor(store, resolve, tx);
      } catch {
        resolve(fallback);
      }
    });
  } catch {
    return fallback;
  }
}

function safeParseJSON<T>(raw: string | null, fallback?: T): T | null {
  if (raw === null) return fallback !== undefined ? fallback : null;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback !== undefined ? fallback : null;
  }
}

function getWebStorage(kind: 'local' | 'session'): Storage | null {
  if (typeof window === 'undefined') return null;
  try {
    return kind === 'local' ? window.localStorage : window.sessionStorage;
  } catch {
    return null;
  }
}

function clearWebStoragePrefix(kind: 'local' | 'session', prefix: string): void {
  const storage = getWebStorage(kind);
  if (!storage) return;
  try {
    const keysToRemove: string[] = [];
    for (let i = 0; i < storage.length; i++) {
      const k = storage.key(i);
      if (k && k.startsWith(prefix)) keysToRemove.push(k);
    }
    for (const k of keysToRemove) storage.removeItem(k);
  } catch {
    // ignore storage errors
  }
}

/** Normaliza el identificador de institución al estándar canónico. */
export function normalizeInstitutionId(raw?: string | null): string {
  const clean = String(raw || '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_-]/g, '');

  if (
    !clean ||
    clean === 'mediswift' ||
    clean === 'mediswift-general' ||
    clean === 'mediswift-flagship'
  ) {
    return 'mediswift-flagship';
  }
  if (
    clean === 'medicaciudad' ||
    clean === 'medica-ciudad' ||
    clean === 'medica-de-la-ciudad'
  ) {
    return 'medicaciudad';
  }
  return clean;
}

/** Prefijo canónico de almacenamiento particionado: `ms:v2:${institutionId}:` */
export function getTenantStoragePrefix(institutionId: string): string {
  return `ms:v2:${normalizeInstitutionId(institutionId)}:`;
}

/** Clave canónica de borrador clínico: `swift_doc_draft:${institutionId}:${patientId}:${docId}` */
export function getDraftStorageKey(
  institutionId: string,
  patientId: string,
  docId: string,
): string {
  const inst = normalizeInstitutionId(institutionId);
  const pid = String(patientId || '').trim();
  const did = String(docId || '').trim();
  return `swift_doc_draft:${inst}:${pid}:${did}`;
}

export interface SafeBroadcastChannel {
  name: string;
  postMessage: (message: unknown) => void;
  subscribe: (handler: (data: unknown, event: MessageEvent) => void) => () => void;
  close: () => void;
}

export interface TenantDraftEnvelope<T> {
  data: T;
  updatedAt: number;
  institutionId: string;
  patientId: string;
  docId: string;
}

export interface TenantStorage {
  institutionId: string;
  prefix: string;
  keyFor: (key: string) => string;

  // localStorage
  getItem: (key: string) => string | null;
  setItem: (key: string, value: string) => boolean;
  removeItem: (key: string) => void;
  getJSON: <T>(key: string, fallback?: T) => T | null;
  setJSON: <T>(key: string, value: T) => boolean;
  listKeys: () => string[];
  clearTenantKeys: () => void;

  // sessionStorage
  getSessionItem: (key: string) => string | null;
  setSessionItem: (key: string, value: string) => boolean;
  removeSessionItem: (key: string) => void;
  getSessionJSON: <T>(key: string, fallback?: T) => T | null;
  setSessionJSON: <T>(key: string, value: T) => boolean;

  // IndexedDB
  idbGet: <T>(key: string) => Promise<T | null>;
  idbSet: <T>(key: string, value: T) => Promise<boolean>;
  idbRemove: (key: string) => Promise<boolean>;
  idbClearTenant: () => Promise<boolean>;

  // BroadcastChannel
  createChannel: (channelBaseName: string) => SafeBroadcastChannel;

  // Borradores clínicos (`swift_doc_draft:${institutionId}:${patientId}:${docId}`)
  getDraft: <T>(patientId: string, docId: string) => TenantDraftEnvelope<T> | null;
  setDraft: <T>(patientId: string, docId: string, data: T) => Promise<boolean>;
  getDraftAsync: <T>(patientId: string, docId: string) => Promise<TenantDraftEnvelope<T> | null>;
  removeDraft: (patientId: string, docId: string) => Promise<void>;
}

/**
 * Crea un cliente de almacenamiento estrictamente particionado para una institución.
 */
export function createTenantStorage(institutionId: string): TenantStorage {
  const normalizedId = normalizeInstitutionId(institutionId);
  const prefix = getTenantStoragePrefix(normalizedId);

  const keyFor = (key: string): string => {
    const cleanKey = String(key || '').trim();
    return cleanKey.startsWith(prefix) ? cleanKey : `${prefix}${cleanKey}`;
  };

  const readStr = (kind: 'local' | 'session', key: string): string | null => {
    try {
      return getWebStorage(kind)?.getItem(keyFor(key)) ?? null;
    } catch {
      return null;
    }
  };

  const writeStr = (kind: 'local' | 'session', key: string, value: string): boolean => {
    try {
      const storage = getWebStorage(kind);
      if (!storage) return false;
      storage.setItem(keyFor(key), value);
      return true;
    } catch {
      return false;
    }
  };

  const deleteStr = (kind: 'local' | 'session', key: string): void => {
    try {
      getWebStorage(kind)?.removeItem(keyFor(key));
    } catch {
      // ignore
    }
  };

  const getItem = (key: string) => readStr('local', key);
  const setItem = (key: string, value: string) => writeStr('local', key, value);
  const removeItem = (key: string) => deleteStr('local', key);
  const getJSON = <T>(key: string, fallback?: T) => safeParseJSON<T>(getItem(key), fallback);
  const setJSON = <T>(key: string, value: T): boolean => {
    try {
      return setItem(key, JSON.stringify(value));
    } catch {
      return false;
    }
  };

  const listKeys = (): string[] => {
    const storage = getWebStorage('local');
    if (!storage) return [];
    const keys: string[] = [];
    try {
      for (let i = 0; i < storage.length; i++) {
        const k = storage.key(i);
        if (k && k.startsWith(prefix)) keys.push(k.slice(prefix.length));
      }
    } catch {
      // ignore
    }
    return keys;
  };

  const clearTenantKeys = (): void => {
    clearWebStoragePrefix('local', prefix);
    clearWebStoragePrefix('session', prefix);
  };

  const getSessionItem = (key: string) => readStr('session', key);
  const setSessionItem = (key: string, value: string) => writeStr('session', key, value);
  const removeSessionItem = (key: string) => deleteStr('session', key);
  const getSessionJSON = <T>(key: string, fallback?: T) =>
    safeParseJSON<T>(getSessionItem(key), fallback);
  const setSessionJSON = <T>(key: string, value: T): boolean => {
    try {
      return setSessionItem(key, JSON.stringify(value));
    } catch {
      return false;
    }
  };

  const idbGet = <T>(key: string): Promise<T | null> =>
    runIdbTx<T | null>('readonly', null, (store, resolve) => {
      const req = store.get(keyFor(key));
      req.onsuccess = () => {
        const record = req.result as { fullKey: string; val: T } | undefined;
        resolve(record ? record.val : null);
      };
      req.onerror = () => resolve(null);
    });

  const idbSet = <T>(key: string, value: T): Promise<boolean> =>
    runIdbTx<boolean>('readwrite', false, (store, resolve, tx) => {
      store.put({
        fullKey: keyFor(key),
        institutionId: normalizedId,
        val: value,
        updatedAt: Date.now(),
      });
      tx.oncomplete = () => resolve(true);
    });

  const idbRemove = (key: string): Promise<boolean> =>
    runIdbTx<boolean>('readwrite', false, (store, resolve, tx) => {
      store.delete(keyFor(key));
      tx.oncomplete = () => resolve(true);
    });

  const idbClearTenant = (): Promise<boolean> =>
    runIdbTx<boolean>('readwrite', false, (store, resolve, tx) => {
      const cursorReq = store.openCursor();
      cursorReq.onsuccess = () => {
        const cursor = cursorReq.result;
        if (!cursor) return;
        if (String(cursor.key || '').startsWith(prefix)) {
          cursor.delete();
        }
        cursor.continue();
      };
      tx.oncomplete = () => resolve(true);
    });

  const createChannel = (channelBaseName: string): SafeBroadcastChannel => {
    const fullChannelName = keyFor(channelBaseName);
    let ch: BroadcastChannel | null = null;
    try {
      if (typeof window !== 'undefined' && 'BroadcastChannel' in window) {
        ch = new window.BroadcastChannel(fullChannelName);
      }
    } catch {
      ch = null;
    }

    return {
      name: fullChannelName,
      postMessage: (message: unknown) => {
        try {
          ch?.postMessage(message);
        } catch {
          // ignore
        }
      },
      subscribe: (handler: (data: unknown, event: MessageEvent) => void) => {
        if (!ch) return () => {};
        const listener = (event: MessageEvent) => {
          try {
            handler(event.data, event);
          } catch {
            // ignore
          }
        };
        try {
          ch.addEventListener('message', listener);
        } catch {
          // ignore
        }
        return () => {
          try {
            ch?.removeEventListener('message', listener);
          } catch {
            // ignore
          }
        };
      },
      close: () => {
        try {
          ch?.close();
        } catch {
          // ignore
        }
      },
    };
  };

  const getDraft = <T>(patientId: string, docId: string): TenantDraftEnvelope<T> | null =>
    getJSON<TenantDraftEnvelope<T>>(getDraftStorageKey(normalizedId, patientId, docId));

  const setDraft = async <T>(
    patientId: string,
    docId: string,
    data: T,
  ): Promise<boolean> => {
    const draftKey = getDraftStorageKey(normalizedId, patientId, docId);
    const envelope: TenantDraftEnvelope<T> = {
      data,
      updatedAt: Date.now(),
      institutionId: normalizedId,
      patientId: String(patientId || '').trim(),
      docId: String(docId || '').trim(),
    };
    // Capa 1: IndexedDB prioritario (0 ms + sin límite estricto de 5 MB de localStorage)
    const idbOk = await idbSet(draftKey, envelope);
    let lsOk: boolean;
    try {
      lsOk = setJSON(draftKey, envelope);
    } catch {
      lsOk = false;
    }
    return idbOk || lsOk;
  };

  const getDraftAsync = async <T>(
    patientId: string,
    docId: string,
  ): Promise<TenantDraftEnvelope<T> | null> => {
    const draftKey = getDraftStorageKey(normalizedId, patientId, docId);
    const local = getDraft<T>(patientId, docId);
    const idb = await idbGet<TenantDraftEnvelope<T>>(draftKey);
    if (local && idb) {
      return idb.updatedAt >= local.updatedAt ? idb : local;
    }
    return idb || local;
  };

  const removeDraft = async (patientId: string, docId: string): Promise<void> => {
    const draftKey = getDraftStorageKey(normalizedId, patientId, docId);
    removeItem(draftKey);
    await idbRemove(draftKey);
  };

  return {
    institutionId: normalizedId,
    prefix,
    keyFor,
    getItem,
    setItem,
    removeItem,
    getJSON,
    setJSON,
    listKeys,
    clearTenantKeys,
    getSessionItem,
    setSessionItem,
    removeSessionItem,
    getSessionJSON,
    setSessionJSON,
    idbGet,
    idbSet,
    idbRemove,
    idbClearTenant,
    createChannel,
    getDraft,
    setDraft,
    getDraftAsync,
    removeDraft,
  };
}
