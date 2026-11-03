import { useCallback, useEffect, useRef, useState } from 'react';
import type { BrandingAssetKind, BrandingCatalog } from '../types/branding';
import { EMPTY_BRANDING_CATALOG } from '../types/branding';
import {
  addHospitalSlot,
  fetchBrandingCatalog,
  flushPendingUploads,
  removeBrandingAsset,
  reorderAssets,
  saveUrlReferenceAsset,
  setHospitalLogo,
  updateAssetAlt,
  uploadBrandingFile,
  type BrandingSaveStatus,
  type BrandingCloudErrorKind,
} from '../services/brandingStorageService';
import { persistBootBrandingSnapshot } from '../utils/bootBrandingSync';

export function useBrandingAssets(enabled: boolean) {
  const [catalog, setCatalogState] = useState<BrandingCatalog>(EMPTY_BRANDING_CATALOG);
  const catalogRef = useRef(catalog);
  const blobUrlsRef = useRef<Set<string>>(new Set());

  const trackBlobUrls = useCallback((next: BrandingCatalog) => {
    const nextUrls = new Set<string>();
    const consider = (url: string | undefined) => {
      if (url && url.startsWith('blob:')) nextUrls.add(url);
    };
    for (const h of next.hospitalLogos) consider(h.logo?.url);
    for (const a of next.icons) consider(a.url);
    for (const a of next.thumbnails) consider(a.url);
    for (const u of blobUrlsRef.current) {
      if (!nextUrls.has(u)) URL.revokeObjectURL(u);
    }
    blobUrlsRef.current = nextUrls;
  }, []);

  const setCatalog = useCallback(
    (next: BrandingCatalog) => {
      trackBlobUrls(next);
      catalogRef.current = next;
      setCatalogState(next);
    },
    [trackBlobUrls],
  );

  const [loading, setLoading] = useState(() => enabled);
  const [persistStatus, setPersistStatus] = useState<'cloud' | 'pending' | 'merged' | 'unknown'>('unknown');
  const [pendingCount, setPendingCount] = useState(0);
  const [cloudError, setCloudError] = useState<BrandingCloudErrorKind | undefined>();
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [statusTone, setStatusTone] = useState<'error' | 'warning' | 'success' | 'info'>('info');

  const announce = useCallback((msg: string, tone: 'error' | 'warning' | 'success' | 'info' = 'info') => {
    setStatusMessage(msg);
    setStatusTone(tone);
  }, []);

  const refresh = useCallback(async () => {
    const { catalog: c, pending, source, cloudError: ce } = await fetchBrandingCatalog();
    setCatalog(c);
    setPendingCount(pending.length);
    setCloudError(ce);
    setPersistStatus(source === 'merged' ? 'merged' : source === 'cloud' ? 'cloud' : 'pending');
    setLoading(false);
    return { catalog: c, pending };
  }, [setCatalog]);

  useEffect(() => {
    if (!enabled) return;
    let cancelled = false;
    void (async () => {
      await refresh();
      if (cancelled) return;
      // Attempt flush when online / on open
      if (typeof navigator === 'undefined' || navigator.onLine) {
        const result = await flushPendingUploads();
        if (cancelled) return;
        setCatalog(result.catalog);
        if (result.uploaded > 0 || result.failed > 0) {
          announce(
            result.failed
              ? `Se subieron ${result.uploaded} pendientes; ${result.failed} fallaron.`
              : `Se subieron ${result.uploaded} pendientes.`,
            result.failed ? 'warning' : 'success',
          );
        }
        await refresh();
      }
    })();

    const onOnline = () => {
      void flushPendingUploads().then(async (r) => {
        setCatalog(r.catalog);
        if (r.uploaded) announce(`Cola sincronizada: ${r.uploaded} archivo(s) subidos.`, 'success');
        await refresh();
      });
    };
    window.addEventListener('online', onOnline);
    return () => {
      cancelled = true;
      window.removeEventListener('online', onOnline);
    };
  }, [enabled, refresh, setCatalog, announce]);

  useEffect(() => {
    return () => {
      for (const u of blobUrlsRef.current) URL.revokeObjectURL(u);
      blobUrlsRef.current = new Set();
    };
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
      const { catalog: next, persist, errorMessage } = await setHospitalLogo({
        catalog: catalogRef.current,
        hospitalId,
        hospitalName,
        file,
        alt,
      });
      setCatalog(next);
      const uploadedUrl = next.hospitalLogos.find((h) => h.hospitalId === hospitalId)?.logo?.url;
      if (uploadedUrl && !uploadedUrl.startsWith('blob:')) {
        persistBootBrandingSnapshot(hospitalId, {
          logoUrl: uploadedUrl,
          displayName: hospitalName,
          hydrated: true,
        });
      }
      if (typeof window !== 'undefined' && uploadedUrl) {
        window.dispatchEvent(
          new CustomEvent('mediswift_branding_updated', {
            detail: { id: hospitalId, name: hospitalName, logoUrl: uploadedUrl },
          }),
        );
      }
      if (persist === 'pending') {
        setPendingCount((n) => n + 1);
        setPersistStatus('pending');
        announce(errorMessage || 'Logo pendiente de subir a la nube.', 'warning');
      } else {
        announce(errorMessage || 'Logo guardado en la nube.', errorMessage ? 'warning' : 'success');
      }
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
          if (result.errorMessage) errors.push(result.errorMessage);
        } catch (e) {
          errors.push(e instanceof Error ? e.message : String(e));
        }
      }
      setCatalog(current);
      const kindLabel = kind === 'icon' ? 'íconos' : 'miniaturas';
      if (lastPersist === 'pending') {
        setPersistStatus('pending');
        announce(
          `${ok} ${kindLabel} en cola (pendiente de subir)${errors[0] ? `: ${errors[0]}` : '.'}`,
          'warning',
        );
      } else if (ok && !errors.length) {
        announce(`${ok} ${kindLabel} cargados.`, 'success');
      } else if (errors.length) {
        announce(errors[0], 'error');
      }
      await refresh();
    },
    [announce, setCatalog, refresh],
  );

  const removeAsset = useCallback(
    async (kind: BrandingAssetKind, assetId: string, hospitalId?: string) => {
      const { catalog: next, warning } = await removeBrandingAsset({
        catalog: catalogRef.current,
        kind,
        assetId,
        hospitalId,
      });
      setCatalog(next);
      if (warning) announce(warning, 'warning');
      else announce('Imagen eliminada.', 'success');
      await refresh();
    },
    [announce, setCatalog, refresh],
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
      announce('Texto alternativo actualizado.', 'success');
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
      try {
        const { catalog: next } = await saveUrlReferenceAsset({ catalog: catalogRef.current, ...opts });
        setCatalog(next);
        if (opts.kind === 'logo' && opts.hospitalId && opts.url && !opts.url.startsWith('blob:')) {
          persistBootBrandingSnapshot(opts.hospitalId, {
            logoUrl: opts.url,
            displayName: opts.hospitalName,
            hydrated: true,
          });
          if (typeof window !== 'undefined') {
            window.dispatchEvent(
              new CustomEvent('mediswift_branding_updated', {
                detail: { id: opts.hospitalId, name: opts.hospitalName, logoUrl: opts.url },
              }),
            );
          }
        }
        announce('Referencia URL guardada en metadatos.', 'success');
      } catch (e) {
        const msg = e instanceof Error ? e.message : String(e);
        announce(msg, /permission|denegado/i.test(msg) ? 'error' : 'warning');
      }
    },
    [announce, setCatalog],
  );

  const retryPending = useCallback(async () => {
    announce('Reintentando subida de pendientes…', 'info');
    const result = await flushPendingUploads();
    setCatalog(result.catalog);
    await refresh();
    if (result.uploaded && !result.failed) {
      announce(`Se subieron ${result.uploaded} archivo(s) pendientes.`, 'success');
    } else if (result.failed) {
      announce(result.lastError || `Fallaron ${result.failed} pendientes.`, 'error');
    } else {
      announce('No hay pendientes por subir.', 'info');
    }
  }, [announce, setCatalog, refresh]);

  const clearStatus = useCallback(() => setStatusMessage(null), []);

  return {
    catalog,
    setCatalog,
    loading,
    persistStatus,
    pendingCount,
    cloudError,
    statusMessage,
    statusTone,
    clearStatus,
    announce,
    ensureHospital,
    uploadLogo,
    uploadMulti,
    removeAsset,
    setAlt,
    reorder,
    saveRemoteUrl,
    retryPending,
    refresh,
  };
}
