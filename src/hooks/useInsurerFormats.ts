import { useCallback, useEffect, useRef, useState } from 'react';
import { doc, onSnapshot, setDoc, serverTimestamp } from 'firebase/firestore';
import { ref, uploadBytes, getDownloadURL, deleteObject } from 'firebase/storage';
import { db, storage } from '../lib/firebase';
import { ASEGURADORAS_CON_FORMATOS } from '../constants/aseguradoras';
import { saveActiveAseguradoras } from '../constants/catalogs';
import type { InsurerConfig } from '../types/settings';
import {
  addFormatToInsurer,
  formatAssetStoragePath,
  removeFormatAssetFromInsurer,
  removeFormatFromInsurer,
  type InsurerFormatAssetKind,
} from '../utils/insurerFormatOps';

const REF = doc(db, 'settings', 'hc_aseguradoras_cat');
const DELETED_IDS_STORAGE_KEY = 'hc_aseguradoras_deleted_ids';

const UNWANTED_IDS = new Set([
  'qualitas-salud',
  'axa',
  'banorte',
  'metlife',
  'gnp',
  'seguros-monterrey',
  'monterrey',
  'inbursa',
]);

function isBannedInsurer(a: { id?: string; nombre?: string }): boolean {
  const id = String(a?.id || '').toLowerCase().trim();
  const nom = String(a?.nombre || '').toLowerCase();
  if (UNWANTED_IDS.has(id)) return true;
  return ['axa', 'gnp', 'inbursa', 'banorte', 'metlife', 'monterrey'].some(
    (k) => nom.includes(k) || id.includes(k),
  );
}

function getLocalDeletedIds(): string[] {
  try {
    const raw = localStorage.getItem(DELETED_IDS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.map(String) : [];
  } catch {
    return [];
  }
}

function setLocalDeletedIds(ids: string[]): void {
  try {
    localStorage.setItem(DELETED_IDS_STORAGE_KEY, JSON.stringify(Array.from(new Set(ids))));
  } catch {
    // ignore
  }
}

function seedInsurers(): InsurerConfig[] {
  return ASEGURADORAS_CON_FORMATOS.map((a) => ({
    id: a.id,
    nombre: a.nombre,
    formatos: a.formatos.map((nombre) => ({
      id: crypto.randomUUID(),
      nombre,
    })),
  }));
}

export function useInsurerFormats(enabled: boolean) {
  const [insurers, setInsurers] = useState<InsurerConfig[]>([]);
  const [loading, setLoading] = useState(enabled);
  const acheListMetaRef = useRef<Map<string, Record<string, unknown>>>(new Map());

  useEffect(() => {
    if (!enabled) return;

    const toAcheList = (items: InsurerConfig[]) =>
      items.map((item) => {
        const prev = acheListMetaRef.current.get(item.id) || {};
        return {
          ...prev,
          id: item.id,
          nombre: item.nombre,
          alias: item.nombre,
          color: typeof prev.color === 'string' ? prev.color : '#0284c7',
          isDefault: typeof prev.isDefault === 'boolean' ? prev.isDefault : false,
        };
      });

    const unsub = onSnapshot(
      REF,
      async (snap) => {
        if (snap.exists()) {
          const data = snap.data();
          if (Array.isArray(data.list)) {
            const nextMeta = new Map<string, Record<string, unknown>>();
            for (const row of data.list as Array<Record<string, unknown>>) {
              const id = String(row?.id || '').trim();
              if (id) nextMeta.set(id, row);
            }
            acheListMetaRef.current = nextMeta;
          }

          const cloudDeleted: string[] = Array.isArray(data.deletedIds)
            ? data.deletedIds.map(String)
            : [];
          const mergedDeleted = Array.from(new Set([...getLocalDeletedIds(), ...cloudDeleted]));
          setLocalDeletedIds(mergedDeleted);
          const deletedSet = new Set(mergedDeleted);

          let loaded: InsurerConfig[] = [];
          const hasExplicitArray = Array.isArray(data.insurers) || Array.isArray(data.list);
          if (Array.isArray(data.insurers) && data.insurers.length > 0) {
            loaded = data.insurers as InsurerConfig[];
          } else if (Array.isArray(data.list) && data.list.length > 0) {
            loaded = (data.list as Array<Record<string, unknown>>).map((a) => ({
              id: String(a.id || ''),
              nombre: String(a.alias || a.nombre || ''),
              formatos:
                Array.isArray(a.formatos) && a.formatos.length > 0
                  ? (a.formatos as InsurerConfig['formatos'])
                  : [{ id: 'fmt_' + String(a.id || ''), nombre: 'Informe médico' }],
            }));
          }

          const filtered = loaded.filter(
            (a) => !isBannedInsurer(a) && !deletedSet.has(a.id),
          );

          if (filtered.length === 0 && !data.seeded && !hasExplicitArray && mergedDeleted.length === 0) {
            const seed = seedInsurers();
            const acheList = seed.map((item) => ({
              id: item.id,
              nombre: item.nombre,
              alias: item.nombre,
              color: '#0284c7',
              isDefault: true,
            }));
            await setDoc(
              REF,
              { insurers: seed, list: acheList, deletedIds: [], seeded: true, updatedAt: serverTimestamp() },
              { merge: true },
            );
            setInsurers(seed);
            saveActiveAseguradoras(seed.map((s) => s.nombre));
          } else {
            if (filtered.length !== loaded.length) {
              const acheList = toAcheList(filtered);
              await setDoc(
                REF,
                { insurers: filtered, list: acheList, deletedIds: mergedDeleted, seeded: true, updatedAt: serverTimestamp() },
                { merge: true },
              );
            }
            setInsurers(filtered);
            saveActiveAseguradoras(filtered.map((f) => f.nombre));
          }
        } else {
          const deletedSet = new Set(getLocalDeletedIds());
          const seed = seedInsurers().filter((s) => !deletedSet.has(s.id));
          const acheList = seed.map((item) => ({
            id: item.id,
            nombre: item.nombre,
            alias: item.nombre,
            color: '#0284c7',
            isDefault: true,
          }));
          await setDoc(
            REF,
            { insurers: seed, list: acheList, deletedIds: Array.from(deletedSet), seeded: true, updatedAt: serverTimestamp() },
            { merge: true },
          );
          setInsurers(seed);
          saveActiveAseguradoras(seed.map((s) => s.nombre));
        }
        setLoading(false);
      },
      () => setLoading(false),
    );

    return unsub;
  }, [enabled]);

  const saveInsurers = useCallback(async (list: InsurerConfig[], explicitDeletedIds?: string[]) => {
    const deletedIds = explicitDeletedIds ?? getLocalDeletedIds();
    setLocalDeletedIds(deletedIds);
    const deletedSet = new Set(deletedIds);
    const cleanList = list.filter((a) => !isBannedInsurer(a) && !deletedSet.has(a.id));
    const acheList = cleanList.map((item) => {
      const prev = acheListMetaRef.current.get(item.id) || {};
      return {
        ...prev,
        id: item.id,
        nombre: item.nombre,
        alias: item.nombre,
        color: typeof prev.color === 'string' ? prev.color : '#0284c7',
        isDefault: typeof prev.isDefault === 'boolean' ? prev.isDefault : false,
      };
    });
    try {
      localStorage.setItem('hc_aseguradoras_cat', JSON.stringify(acheList));
    } catch {
      // ignore
    }
    await setDoc(
      REF,
      { insurers: cleanList, list: acheList, deletedIds, seeded: true, updatedAt: serverTimestamp() },
      { merge: true },
    );
    setInsurers(cleanList);
    saveActiveAseguradoras(cleanList.map((f) => f.nombre));
  }, []);

  const updateFormatName = useCallback(
    async (insurerId: string, formatId: string, nombre: string) => {
      const next = insurers.map((ins) =>
        ins.id !== insurerId
          ? ins
          : {
              ...ins,
              formatos: ins.formatos.map((f) => (f.id === formatId ? { ...f, nombre: nombre.trim() } : f)),
            },
      );
      await saveInsurers(next);
    },
    [insurers, saveInsurers],
  );

  const addFormat = useCallback(
    async (insurerId: string, nombre: string) => {
      const next = addFormatToInsurer(insurers, insurerId, nombre);
      await saveInsurers(next);
    },
    [insurers, saveInsurers],
  );

  const removeFormat = useCallback(
    async (insurerId: string, formatId: string) => {
      const insurer = insurers.find((i) => i.id === insurerId);
      const format = insurer?.formatos.find((f) => f.id === formatId);
      if (format?.pdfStoragePath) {
        try {
          await deleteObject(ref(storage, format.pdfStoragePath));
        } catch {
          /* archivo ya eliminado */
        }
      }
      if (format?.docxStoragePath) {
        try {
          await deleteObject(ref(storage, format.docxStoragePath));
        } catch {
          /* archivo ya eliminado */
        }
      }
      if (format?.hcStoragePath) {
        try {
          await deleteObject(ref(storage, format.hcStoragePath));
        } catch {
          /* archivo ya eliminado */
        }
      }
      const next = removeFormatFromInsurer(insurers, insurerId, formatId);
      await saveInsurers(next);
    },
    [insurers, saveInsurers],
  );

  const removeFormatFile = useCallback(
    async (insurerId: string, formatId: string, kind: InsurerFormatAssetKind) => {
      const insurer = insurers.find((i) => i.id === insurerId);
      const format = insurer?.formatos.find((f) => f.id === formatId);
      const storagePath = format ? formatAssetStoragePath(format, kind) : undefined;
      if (storagePath) {
        try {
          await deleteObject(ref(storage, storagePath));
        } catch {
          /* archivo ya eliminado */
        }
      }
      const next = removeFormatAssetFromInsurer(insurers, insurerId, formatId, kind);
      await saveInsurers(next);
    },
    [insurers, saveInsurers],
  );

  const uploadTemplate = useCallback(
    async (insurerId: string, formatId: string, file: File, kind: 'pdf' | 'docx' | 'hc') => {
      const ext = kind === 'pdf' ? 'pdf' : 'docx';
      const storagePath = `aseguradoras/${insurerId}/${formatId}/${kind === 'hc' ? 'historia' : 'plantilla'}.${ext}`;
      const storageRef = ref(storage, storagePath);
      await uploadBytes(storageRef, file, { contentType: file.type });
      const url = await getDownloadURL(storageRef);

      const next = insurers.map((ins) =>
        ins.id !== insurerId
          ? ins
          : {
              ...ins,
              formatos: ins.formatos.map((f) => {
                if (f.id !== formatId) return f;
                if (kind === 'pdf') {
                  return {
                    ...f,
                    pdfUrl: url,
                    pdfFileName: file.name,
                    pdfStoragePath: storagePath,
                  };
                }
                if (kind === 'docx') {
                  return {
                    ...f,
                    docxUrl: url,
                    docxFileName: file.name,
                    docxStoragePath: storagePath,
                  };
                }
                return {
                  ...f,
                  hcUrl: url,
                  hcFileName: file.name,
                  hcStoragePath: storagePath,
                };
              }),
            },
      );
      await saveInsurers(next);
    },
    [insurers, saveInsurers],
  );

  const updateFormatPatch = useCallback(
    async (insurerId: string, formatId: string, patch: Partial<InsurerConfig['formatos'][number]>) => {
      const next = insurers.map((ins) =>
        ins.id !== insurerId
          ? ins
          : {
              ...ins,
              formatos: ins.formatos.map((f) => (f.id === formatId ? { ...f, ...patch } : f)),
            },
      );
      await saveInsurers(next);
    },
    [insurers, saveInsurers],
  );

  const uploadPdfBytes = useCallback(
    async (
      insurerId: string,
      formatId: string,
      bytes: Uint8Array,
      fileName: string,
      extra?: Partial<InsurerConfig['formatos'][number]>,
    ) => {
      const storagePath = `aseguradoras/${insurerId}/${formatId}/plantilla.pdf`;
      const storageRef = ref(storage, storagePath);
      await uploadBytes(storageRef, bytes, { contentType: 'application/pdf' });
      const url = await getDownloadURL(storageRef);
      const next = insurers.map((ins) =>
        ins.id !== insurerId
          ? ins
          : {
              ...ins,
              formatos: ins.formatos.map((f) =>
                f.id !== formatId
                  ? f
                  : {
                      ...f,
                      pdfUrl: url,
                      pdfFileName: fileName,
                      pdfStoragePath: storagePath,
                      ...extra,
                    },
              ),
            },
      );
      await saveInsurers(next);
    },
    [insurers, saveInsurers],
  );

  const addInsurer = useCallback(
    async (nombre: string, formatoInicial?: string) => {
      const cleanName = nombre.trim();
      if (!cleanName) return;
      const id =
        cleanName
          .toLowerCase()
          .normalize('NFD')
          .replace(/[\u0300-\u036f]/g, '')
          .replace(/[^a-z0-9]+/g, '-')
          .replace(/^-+|-+$/g, '') || `convenio-${Date.now()}`;

      if (insurers.some((i) => i.id === id || i.nombre.toLowerCase() === cleanName.toLowerCase())) {
        throw new Error(`La aseguradora o convenio "${cleanName}" ya está registrado.`);
      }

      const nextDeleted = getLocalDeletedIds().filter((d) => d !== id);
      const newEntry: InsurerConfig = {
        id,
        nombre: cleanName,
        formatos: [
          {
            id: crypto.randomUUID(),
            nombre: (formatoInicial || 'Informe médico').trim(),
          },
        ],
      };

      const next = [...insurers, newEntry];
      await saveInsurers(next, nextDeleted);
      setInsurers(next);
      saveActiveAseguradoras(next.map((i) => i.nombre));
    },
    [insurers, saveInsurers],
  );

  const removeInsurer = useCallback(
    async (insurerId: string) => {
      const nextDeleted = Array.from(new Set([...getLocalDeletedIds(), insurerId]));
      const next = insurers.filter((i) => i.id !== insurerId);
      await saveInsurers(next, nextDeleted);
      setInsurers(next);
      saveActiveAseguradoras(next.map((i) => i.nombre));
    },
    [insurers, saveInsurers],
  );

  const restoreDefaultInsurers = useCallback(async () => {
    const seed = seedInsurers();
    const byId = new Map<string, InsurerConfig>(insurers.map((i) => [i.id, i]));
    for (const def of seed) {
      if (!byId.has(def.id)) {
        byId.set(def.id, def);
      }
    }
    const merged = Array.from(byId.values());
    await saveInsurers(merged, []);
  }, [insurers, saveInsurers]);

  return {
    insurers: enabled ? insurers : [],
    loading: enabled ? loading : false,
    saveInsurers,
    addInsurer,
    removeInsurer,
    restoreDefaultInsurers,
    updateFormatName,
    addFormat,
    removeFormat,
    removeFormatFile,
    uploadTemplate,
    updateFormatPatch,
    uploadPdfBytes,
  };
}
