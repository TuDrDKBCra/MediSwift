import { useCallback, useEffect, useRef, useState } from 'react';
import type { BrandingAssetKind, BrandingCatalog } from '../types/branding';
import { EMPTY_BRANDING_CATALOG } from '../types/branding';
import {
  addHospitalSlot,
  fetchBrandingCatalog,
  removeBrandingAsset,
  reorderAssets,
  saveUrlReferenceAsset,
  setHospitalLogo,
  updateAssetAlt,
  uploadBrandingFile,
  type BrandingSaveStatus,
} from '../services/brandingStorageService';

export function useBrandingAssets(enabled: boolean) {
  const [catalog, setCatalogState] = useState<BrandingCatalog>(EMPTY_BRANDING_CATALOG);
  const catalogRef = useRef(catalog);
  const setCatalog = useCallback((next: BrandingCatalog) => {
    catalogRef.current = next;
    setCatalogState(next);
  }, []);

  const [loading, setLoading] = useState(() => enabled);
  const [persistStatus, setPersistStatus] = useState<'cloud' | 'local' | 'unknown'>('unknown');
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  useEffect(() => {
    if (!enabled) return;
    let cancelled = false;
    void fetchBrandingCatalog().then(({ catalog: c, source }) => {
      if (cancelled) return;
      setCatalog(c);
      setPersistStatus(source);
      setLoading(false);
    });
    return () => {
      cancelled = true;
    };
  }, [enabled, setCatalog]);

  const announce = useCallback((msg: string, status?: BrandingSaveStatus) => {
    setStatusMessage(msg);
    if (status === 'cloud') setPersistStatus('cloud');
    if (status === 'local') setPersistStatus('local');
  }, []);

  const ensureHospital = useCallback(
    async (hospitalId: string, hospitalName: string) => {
      const next = await addHospitalSlot(catalogRef.current, hospitalName, hospitalId);
      setCatalog(next);
      return next;
    },
    [setCatalog],
  );

  const uploadLogo = useCallback(
    async (hospitalId: string, hospitalName: string, file: File, alt: string) => {
      const { catalog: next, persist } = await setHospitalLogo({
        catalog: catalogRef.current,
        hospitalId,
        hospitalName,
        file,
        alt,
      });
      setCatalog(next);
      announce(
        persist === 'cloud'
          ? 'Logo guardado en la nube.'
          : 'Logo guardado en este dispositivo (modo local; la nube no estuvo disponible).',
        persist,
      );
    },
    [announce, setCatalog],
  );

  const uploadMulti = useCallback(
    async (kind: 'icon' | 'thumbnail', files: FileList | File[], defaultAlt = '') => {
      const list = Array.from(files);
      let current = catalogRef.current;
      let lastPersist: BrandingSaveStatus = 'cloud';
      let ok = 0;
      const errors: string[] = [];
      for (const file of list) {
        try {
          const result = await uploadBrandingFile({
            file,
            kind,
            alt: defaultAlt || file.name.replace(/\.[^.]+$/, ''),
            catalog: current,
          });
          current = result.catalog;
          lastPersist = result.persist;
          ok += 1;
        } catch (e) {
          errors.push(e instanceof Error ? e.message : String(e));
        }
      }
      setCatalog(current);
      const kindLabel = kind === 'icon' ? 'iconos' : 'miniaturas';
      if (ok && !errors.length) {
        announce(
          `${ok} ${kindLabel} cargados${lastPersist === 'local' ? ' (almacenamiento local)' : ''}.`,
          lastPersist,
        );
      } else if (ok && errors.length) {
        announce(`${ok} cargados; ${errors.length} con error: ${errors[0]}`, lastPersist);
      } else if (errors.length) {
        announce(errors[0]);
      }
    },
    [announce, setCatalog],
  );

  const removeAsset = useCallback(
    async (kind: BrandingAssetKind, assetId: string, hospitalId?: string) => {
      const next = await removeBrandingAsset({
        catalog: catalogRef.current,
        kind,
        assetId,
        hospitalId,
      });
      setCatalog(next);
      announce('Imagen eliminada.');
    },
    [announce, setCatalog],
  );

  const setAlt = useCallback(
    async (kind: BrandingAssetKind, assetId: string, alt: string, hospitalId?: string) => {
      const next = await updateAssetAlt({
        catalog: catalogRef.current,
        kind,
        assetId,
        alt,
        hospitalId,
      });
      setCatalog(next);
      announce('Texto alternativo actualizado.');
    },
    [announce, setCatalog],
  );

  const reorder = useCallback(
    async (kind: 'icon' | 'thumbnail', orderedIds: string[]) => {
      const next = await reorderAssets({ catalog: catalogRef.current, kind, orderedIds });
      setCatalog(next);
    },
    [setCatalog],
  );

  const saveRemoteUrl = useCallback(
    async (opts: {
      kind: BrandingAssetKind;
      url: string;
      alt: string;
      hospitalId?: string;
      hospitalName?: string;
      fileName?: string;
    }) => {
      const { catalog: next, persist } = await saveUrlReferenceAsset({
        catalog: catalogRef.current,
        ...opts,
      });
      setCatalog(next);
      announce(
        persist === 'cloud'
          ? 'Referencia URL guardada.'
          : 'Referencia URL guardada en este dispositivo.',
        persist,
      );
    },
    [announce, setCatalog],
  );

  const clearStatus = useCallback(() => setStatusMessage(null), []);

  return {
    catalog,
    setCatalog,
    loading,
    persistStatus,
    statusMessage,
    clearStatus,
    announce,
    ensureHospital,
    uploadLogo,
    uploadMulti,
    removeAsset,
    setAlt,
    reorder,
    saveRemoteUrl,
  };
}
