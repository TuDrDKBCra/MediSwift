import { useCallback, useEffect, useState } from 'react';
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
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!enabled) {
      setInsurers([]);
      setLoading(false);
      return;
    }

    const unsub = onSnapshot(
      REF,
      async (snap) => {
        if (snap.exists()) {
          const loaded = (snap.data().insurers as InsurerConfig[]) ?? [];
          const unwantedIds = new Set([
            'qualitas-salud',
            'axa',
            'banorte',
            'metlife',
            'gnp',
            'seguros-monterrey',
            'monterrey',
            'inbursa',
          ]);
          // Filtrar las no autorizadas
          const filtered = loaded.filter((a) => !unwantedIds.has(a.id));

          // Preservar base oficial y conservar agregados del usuario
          const map = new Map(filtered.map((a) => [a.id, a]));
          let needsUpdate = loaded.length !== filtered.length;

          for (const base of ASEGURADORAS_CON_FORMATOS) {
            if (!map.has(base.id)) {
              map.set(base.id, {
                id: base.id,
                nombre: base.nombre,
                formatos: base.formatos.map((nombre) => ({
                  id: crypto.randomUUID(),
                  nombre,
                })),
              });
              needsUpdate = true;
            }
          }

          const finalized = Array.from(map.values());
          if (needsUpdate) {
            await setDoc(REF, { insurers: finalized, updatedAt: serverTimestamp() }, { merge: true });
          }
          setInsurers(finalized);
          saveActiveAseguradoras(finalized.map((f) => f.nombre));
        } else {
          const seed = seedInsurers();
          await setDoc(REF, { insurers: seed, updatedAt: serverTimestamp() }, { merge: true });
          setInsurers(seed);
          saveActiveAseguradoras(seed.map((s) => s.nombre));
        }
        setLoading(false);
      },
      () => setLoading(false),
    );

    return unsub;
  }, [enabled]);

  const saveInsurers = useCallback(async (list: InsurerConfig[]) => {
    await setDoc(REF, { insurers: list, updatedAt: serverTimestamp() }, { merge: true });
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
      await saveInsurers(next);
      setInsurers(next);
      saveActiveAseguradoras(next.map((i) => i.nombre));
    },
    [insurers, saveInsurers],
  );

  const removeInsurer = useCallback(
    async (insurerId: string) => {
      if (insurerId === 'particular') {
        throw new Error('No se puede eliminar la opción Particular.');
      }
      const next = insurers.filter((i) => i.id !== insurerId);
      await saveInsurers(next);
      setInsurers(next);
      saveActiveAseguradoras(next.map((i) => i.nombre));
    },
    [insurers, saveInsurers],
  );

  return {
    insurers,
    loading,
    saveInsurers,
    addInsurer,
    removeInsurer,
    updateFormatName,
    addFormat,
    removeFormat,
    removeFormatFile,
    uploadTemplate,
    updateFormatPatch,
    uploadPdfBytes,
  };
}