import { useCallback, useEffect, useRef, useState } from 'react';
import { ref, uploadBytes, getDownloadURL, deleteObject } from 'firebase/storage';
import { storage } from '../lib/firebase';
import {
  ACHE_SWIFT_CANONICAL_DEFAULT_ENTRIES,
  findCanonicalInsurerEntry,
  getInsurerDisplayLabel,
  normalizeInsurerLookup,
  saveInsurerCatalogToBothClouds,
  subscribeAcheSwiftInsurerCatalog,
  updateInsurerDisplayName,
  type CanonicalInsurerEntry,
} from '../constants/catalogs';
import type { InsurerConfig } from '../types/settings';
import {
  addFormatToInsurer,
  formatAssetStoragePath,
  removeFormatAssetFromInsurer,
  removeFormatFromInsurer,
  type InsurerFormatAssetKind,
} from '../utils/insurerFormatOps';

const DELETED_IDS_STORAGE_KEY = 'hc_aseguradoras_deleted_ids';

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

function toInsurerConfig(entry: CanonicalInsurerEntry): InsurerConfig {
  return {
    id: entry.id,
    nombre: getInsurerDisplayLabel(entry),
    formatos:
      Array.isArray(entry.formatos) && entry.formatos.length > 0
        ? entry.formatos
        : [{ id: `fmt_${entry.id}`, nombre: 'Informe médico' }],
  };
}

export function useInsurerFormats(enabled: boolean) {
  const [insurers, setInsurers] = useState<InsurerConfig[]>([]);
  const [loading, setLoading] = useState(enabled);
  const catalogMetaRef = useRef<Map<string, CanonicalInsurerEntry>>(new Map());

  useEffect(() => {
    if (!enabled) return;
    const unsub = subscribeAcheSwiftInsurerCatalog((entries) => {
      const nextMeta = new Map<string, CanonicalInsurerEntry>();
      entries.forEach((e) => nextMeta.set(e.id, e));
      catalogMetaRef.current = nextMeta;
      setInsurers(entries.map(toInsurerConfig));
      setLoading(false);
    });
    return unsub;
  }, [enabled]);

  const saveInsurers = useCallback(async (list: InsurerConfig[], explicitDeletedIds?: string[]) => {
    const deletedIds = explicitDeletedIds ?? getLocalDeletedIds();
    const deletedSet = new Set(deletedIds.map((d) => String(d).toLowerCase()));
    const cleanList = list.filter((a) => !deletedSet.has(a.id.toLowerCase()));

    const canonicalEntries: CanonicalInsurerEntry[] = cleanList.map((item) => {
      const prev = catalogMetaRef.current.get(item.id);
      const display = item.nombre.trim();
      return {
        id: item.id,
        nombre: prev?.nombre && prev.nombre !== prev.alias ? prev.nombre : display,
        alias: display,
        ...(Array.isArray(prev?.previousAliases) && prev.previousAliases.length > 0
          ? { previousAliases: prev.previousAliases }
          : {}),
        color: prev?.color || '#0284c7',
        isDefault: prev?.isDefault ?? false,
        tenantId: prev?.clinicPrivate && prev.tenantId ? prev.tenantId : null,
        ...(prev?.clinicPrivate ? { clinicPrivate: true } : {}),
        ...(prev?.tplMeta ? { tplMeta: prev.tplMeta } : {}),
        formatos: item.formatos,
      };
    });

    const saved = await saveInsurerCatalogToBothClouds(canonicalEntries, deletedIds);
    const nextMeta = new Map<string, CanonicalInsurerEntry>();
    saved.forEach((e) => nextMeta.set(e.id, e));
    catalogMetaRef.current = nextMeta;
    setInsurers(saved.map(toInsurerConfig));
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

      const curCatalog: CanonicalInsurerEntry[] = insurers.map((i) => ({
        ...(catalogMetaRef.current.get(i.id) || {}),
        id: i.id,
        nombre: i.nombre,
        alias: i.nombre,
        formatos: i.formatos,
      }));
      const matchedExisting = findCanonicalInsurerEntry(cleanName, curCatalog);
      if (matchedExisting) {
        throw new Error(`La aseguradora o convenio "${cleanName}" ya está registrado.`);
      }

      const fromDefault = findCanonicalInsurerEntry(cleanName, ACHE_SWIFT_CANONICAL_DEFAULT_ENTRIES);
      const id =
        fromDefault?.id ||
        `aseg_${normalizeInsurerLookup(cleanName).replace(/\s+/g, '_') || 'custom'}_${Math.floor(1000 + Math.random() * 9000)}`;

      const nextDeleted = getLocalDeletedIds().filter(
        (d) => d !== id && normalizeInsurerLookup(d) !== normalizeInsurerLookup(cleanName),
      );
      const newEntry: InsurerConfig = {
        id,
        nombre: fromDefault ? getInsurerDisplayLabel(fromDefault) : cleanName,
        formatos: [
          {
            id: `fmt_${id}`,
            nombre: (formatoInicial || 'Informe médico').trim(),
          },
        ],
      };

      const next = [...insurers, newEntry];
      await saveInsurers(next, nextDeleted);
    },
    [insurers, saveInsurers],
  );

  const removeInsurer = useCallback(
    async (insurerId: string) => {
      const nextDeleted = Array.from(new Set([...getLocalDeletedIds(), insurerId]));
      const next = insurers.filter((i) => i.id !== insurerId);
      await saveInsurers(next, nextDeleted);
    },
    [insurers, saveInsurers],
  );

  const restoreDefaultInsurers = useCallback(async () => {
    const byId = new Map<string, InsurerConfig>(insurers.map((i) => [i.id, i]));
    for (const def of ACHE_SWIFT_CANONICAL_DEFAULT_ENTRIES) {
      if (!byId.has(def.id)) {
        const cfg = toInsurerConfig({ ...def });
        byId.set(def.id, cfg);
        catalogMetaRef.current.set(def.id, { ...def });
      }
    }
    const merged = Array.from(byId.values());
    await saveInsurers(merged, []);
  }, [insurers, saveInsurers]);

  const renameInsurer = useCallback(
    async (insurerId: string, newDisplayName: string, newOfficialName?: string) => {
      const saved = await updateInsurerDisplayName(insurerId, newDisplayName, newOfficialName);
      const nextMeta = new Map<string, CanonicalInsurerEntry>();
      saved.forEach((e) => nextMeta.set(e.id, e));
      catalogMetaRef.current = nextMeta;
      setInsurers(saved.map(toInsurerConfig));
    },
    [],
  );

  return {
    insurers: enabled ? insurers : [],
    loading: enabled ? loading : false,
    saveInsurers,
    addInsurer,
    removeInsurer,
    renameInsurer,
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
