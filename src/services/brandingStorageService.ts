import { doc, getDoc, serverTimestamp, runTransaction } from 'firebase/firestore';
import { ref, uploadBytes, getDownloadURL, deleteObject } from 'firebase/storage';
import { storage } from '../lib/firebase';
import { tenantDatabaseBridge } from './tenantDatabaseBridge';
import type {
  BrandingAsset,
  BrandingAssetKind,
  BrandingCatalog,
  HospitalLogoEntry,
  PendingBrandingItem,
} from '../types/branding';
import { EMPTY_BRANDING_CATALOG } from '../types/branding';
import {
  extFromContentType,
  prepareImageFile,
  readImageDimensions,
  validateBrandingFile,
  validateHttpsImageUrl,
  normalizeContentType,
  getFileExtension,
  isAllowedImageMime,
  isAllowedImageExt,
  faviconCandidateUrls,
} from '../utils/brandingImageValidation';
import {
  listPendingBranding,
  putPendingBranding,
  removePendingBranding,
  previewUrlFromPending,
} from '../utils/brandingPendingQueue';

function getSettingsDb() {
  return tenantDatabaseBridge.getGlobalPlatformFirestore('settings');
}

function getBrandingDocRef() {
  return doc(getSettingsDb(), 'settings', 'branding');
}

export type BrandingCloudErrorKind = 'permission' | 'unavailable' | 'other';

export type BrandingSaveStatus = 'cloud' | 'pending' | 'error';

/**
 * Map Storage/Firestore failures to UI copy.
 * Note: unauthenticated preview harness gets permission-denied on
 * settings/branding read (rules require isActiveUser). A signed-in
 * administradora / active user can read; that case will not surface as
 * permission here unless rules actually deny them.
 */
export function classifyBrandingError(err: unknown): {
  kind: BrandingCloudErrorKind;
  message: string;
} {
  const code =
    err && typeof err === 'object' && 'code' in err
      ? String((err as { code?: string }).code || '')
      : '';
  const raw = err instanceof Error ? err.message : String(err ?? '');
  if (
    code.includes('permission-denied') ||
    /permission|insufficient|unauthorized|PERMISSION/i.test(raw + code)
  ) {
    return {
      kind: 'permission',
      message:
        'Permiso denegado: solo la administradora puede subir o borrar archivos de marca en la nube.',
    };
  }
  if (
    code.includes('unavailable') ||
    code.includes('network') ||
    /offline|network|Failed to fetch|unavailable/i.test(raw + code)
  ) {
    return {
      kind: 'unavailable',
      message: 'La nube no está disponible. El archivo quedó pendiente de subir en este dispositivo.',
    };
  }
  return {
    kind: 'other',
    message: raw || 'Error al sincronizar la marca con la nube.',
  };
}

function newId(): string {
  return typeof crypto !== 'undefined' && 'randomUUID' in crypto
    ? crypto.randomUUID()
    : `b_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;
}

function nowIso(): string {
  return new Date().toISOString();
}

function isDataUrl(url: string | undefined): boolean {
  return !!url && url.startsWith('data:');
}

/** Strip data URLs and pending flags before writing Firestore (metadata only). */
export function toCloudSafeCatalog(catalog: BrandingCatalog): BrandingCatalog {
  const scrub = (a: BrandingAsset | null): BrandingAsset | null => {
    if (!a) return null;
    if (a.pendingUpload || isDataUrl(a.url)) return null;
    if (a.source === 'local') return null;
    return {
      ...a,
      pendingUpload: undefined,
      url: a.source === 'url-ref' ? a.remoteUrl || a.url : a.url,
    };
  };
  return {
    hospitalLogos: catalog.hospitalLogos.map((h) => ({
      hospitalId: h.hospitalId,
      hospitalName: h.hospitalName,
      logo: scrub(h.logo),
    })),
    icons: catalog.icons.map((a) => scrub(a)).filter(Boolean) as BrandingAsset[],
    thumbnails: catalog.thumbnails.map((a) => scrub(a)).filter(Boolean) as BrandingAsset[],
    updatedAt: catalog.updatedAt,
  };
}

function pendingToAsset(p: PendingBrandingItem): BrandingAsset {
  return {
    id: p.id,
    kind: p.kind,
    fileName: p.fileName,
    contentType: p.contentType,
    // Object URL from IndexedDB blob, or data URL from localStorage fallback
    url: previewUrlFromPending(p),
    alt: p.alt,
    width: p.width,
    height: p.height,
    sizeBytes: p.sizeBytes,
    source: 'local',
    pendingUpload: true,
    createdAt: p.createdAt,
    updatedAt: p.createdAt,
  };
}

export function mergeCatalogWithPending(
  cloud: BrandingCatalog,
  pending: PendingBrandingItem[],
): BrandingCatalog {
  const next: BrandingCatalog = {
    hospitalLogos: cloud.hospitalLogos.map((h) => ({ ...h, logo: h.logo ? { ...h.logo } : null })),
    icons: [...cloud.icons],
    thumbnails: [...cloud.thumbnails],
    updatedAt: cloud.updatedAt,
  };

  for (const p of pending) {
    const asset = pendingToAsset(p);
    if (p.kind === 'logo') {
      const hid = p.hospitalId || 'default';
      const idx = next.hospitalLogos.findIndex((h) => h.hospitalId === hid);
      const entry: HospitalLogoEntry = {
        hospitalId: hid,
        hospitalName: p.hospitalName || hid,
        logo: asset,
      };
      if (idx >= 0) next.hospitalLogos[idx] = entry;
      else next.hospitalLogos.push(entry);
    } else if (p.kind === 'icon') {
      if (!next.icons.some((a) => a.id === p.id)) next.icons.push(asset);
    } else if (!next.thumbnails.some((a) => a.id === p.id)) {
      next.thumbnails.push(asset);
    }
  }
  return next;
}

function parseCloudSnap(data: Partial<BrandingCatalog> | undefined): BrandingCatalog {
  return {
    hospitalLogos: Array.isArray(data?.hospitalLogos) ? data!.hospitalLogos : [],
    icons: Array.isArray(data?.icons) ? data!.icons : [],
    thumbnails: Array.isArray(data?.thumbnails) ? data!.thumbnails : [],
    updatedAt: typeof data?.updatedAt === 'string' ? data.updatedAt : undefined,
  };
}

export async function fetchBrandingCatalog(): Promise<{
  catalog: BrandingCatalog;
  cloud: BrandingCatalog;
  pending: PendingBrandingItem[];
  source: 'cloud' | 'local' | 'merged';
  cloudError?: BrandingCloudErrorKind;
}> {
  const pending = await listPendingBranding();
  let cloud: BrandingCatalog = { ...EMPTY_BRANDING_CATALOG, hospitalLogos: [] };
  let cloudError: BrandingCloudErrorKind | undefined;
  let gotCloud = false;

  try {
    const snap = await getDoc(getBrandingDocRef());
    if (snap.exists()) {
      cloud = parseCloudSnap(snap.data() as Partial<BrandingCatalog>);
      // Never trust data URLs from Firestore if somehow present
      cloud = toCloudSafeCatalog(cloud);
      gotCloud = true;
    } else {
      gotCloud = true;
    }
  } catch (e) {
    cloudError = classifyBrandingError(e).kind;
  }

  const catalog = mergeCatalogWithPending(cloud, pending);
  return {
    catalog,
    cloud,
    pending,
    source: gotCloud ? (pending.length ? 'merged' : 'cloud') : 'local',
    cloudError,
  };
}

/** Atomic-ish rewrite of cloud metadata arrays (no data URLs). */
export async function persistCloudCatalog(catalog: BrandingCatalog): Promise<void> {
  const safe = toCloudSafeCatalog(catalog);
  const refDoc = getBrandingDocRef();
  await runTransaction(getSettingsDb(), async (tx) => {
    const snap = await tx.get(refDoc);
    const payload = {
      hospitalLogos: safe.hospitalLogos,
      icons: safe.icons,
      thumbnails: safe.thumbnails,
      updatedAt: serverTimestamp(),
    };
    if (snap.exists()) tx.update(refDoc, payload);
    else tx.set(refDoc, payload);
  });
}

function storagePathFor(
  hospitalKey: string,
  kind: BrandingAssetKind,
  contentType: string,
  id: string,
): string {
  const ext = extFromContentType(contentType);
  return `branding/${hospitalKey}/${kind}/${id}.${ext}`;
}

async function fileToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(new Error('No se pudo leer el archivo localmente.'));
    reader.readAsDataURL(file);
  });
}

async function dataUrlToFile(dataUrl: string, fileName: string, contentType: string): Promise<File> {
  const res = await fetch(dataUrl);
  const blob = await res.blob();
  return new File([blob], fileName, { type: contentType || blob.type });
}

async function deleteStoragePath(path: string | undefined): Promise<void> {
  if (!path) return;
  await deleteObject(ref(storage, path));
}

async function uploadPreparedFile(
  prepared: File,
  contentType: string,
  kind: BrandingAssetKind,
  hospitalKey: string,
  id: string,
): Promise<{ url: string; storagePath: string }> {
  const path = storagePathFor(hospitalKey || 'default', kind, contentType, id);
  const storageRef = ref(storage, path);
  await uploadBytes(storageRef, prepared, { contentType });
  const url = await getDownloadURL(storageRef);
  return { url, storagePath: path };
}

export async function flushPendingUploads(): Promise<{
  uploaded: number;
  failed: number;
  lastError?: string;
  catalog: BrandingCatalog;
}> {
  const pending = await listPendingBranding();
  let uploaded = 0;
  let failed = 0;
  let lastError: string | undefined;
  const { cloud } = await fetchBrandingCatalog();
  const working = { ...cloud, hospitalLogos: [...cloud.hospitalLogos], icons: [...cloud.icons], thumbnails: [...cloud.thumbnails] };

  for (const p of pending) {
    try {
      const file = p.blob
        ? new File([p.blob], p.fileName, { type: p.contentType || p.blob.type })
        : p.dataUrl
          ? await dataUrlToFile(p.dataUrl, p.fileName, p.contentType)
          : (() => {
              throw new Error('Pendiente sin blob ni dataUrl');
            })();
      const { file: prepared, contentType } = await prepareImageFile(file);
      const hospitalKey = p.hospitalId || 'default';
      const { url, storagePath } = await uploadPreparedFile(
        prepared,
        contentType,
        p.kind,
        hospitalKey,
        p.id,
      );

      if (p.replacesStoragePath) {
        try {
          await deleteStoragePath(p.replacesStoragePath);
        } catch (delErr) {
          // Surface but continue — new file is already up
          lastError = classifyBrandingError(delErr).message;
        }
      }

      const asset: BrandingAsset = {
        id: p.id,
        kind: p.kind,
        fileName: p.fileName,
        contentType,
        url,
        storagePath,
        alt: p.alt,
        width: p.width,
        height: p.height,
        sizeBytes: p.sizeBytes ?? prepared.size,
        source: 'cloud',
        createdAt: p.createdAt,
        updatedAt: nowIso(),
      };

      if (p.kind === 'logo') {
        const hid = hospitalKey;
        const entry: HospitalLogoEntry = {
          hospitalId: hid,
          hospitalName: p.hospitalName || hid,
          logo: asset,
        };
        const idx = working.hospitalLogos.findIndex((h) => h.hospitalId === hid);
        if (idx >= 0) working.hospitalLogos[idx] = entry;
        else working.hospitalLogos.push(entry);
      } else if (p.kind === 'icon') {
        working.icons = [...working.icons.filter((a) => a.id !== p.id), asset];
      } else {
        working.thumbnails = [...working.thumbnails.filter((a) => a.id !== p.id), asset];
      }

      await persistCloudCatalog(working);
      await removePendingBranding(p.id);
      uploaded += 1;
    } catch (e) {
      failed += 1;
      lastError = classifyBrandingError(e).message;
    }
  }

  const merged = await fetchBrandingCatalog();
  return { uploaded, failed, lastError, catalog: merged.catalog };
}

async function enqueuePending(item: PendingBrandingItem): Promise<void> {
  await putPendingBranding(item);
}

export async function setHospitalLogo(opts: {
  catalog: BrandingCatalog;
  hospitalId: string;
  hospitalName: string;
  file: File;
  alt: string;
}): Promise<{ catalog: BrandingCatalog; asset: BrandingAsset; persist: BrandingSaveStatus; errorMessage?: string }> {
  if (!opts.alt.trim()) {
    throw new Error('El texto alternativo (alt) es obligatorio para el logo del hospital.');
  }
  const validation = validateBrandingFile(opts.file);
  if (validation) throw new Error(validation);

  const hospitalId = opts.hospitalId.trim() || 'default';
  const { file: prepared, contentType } = await prepareImageFile(opts.file);
  const id = newId();
  const existing = opts.catalog.hospitalLogos.find((h) => h.hospitalId === hospitalId);
  const replacesStoragePath = existing?.logo?.storagePath;

  let width: number | undefined;
  let height: number | undefined;
  const previewUrl = URL.createObjectURL(prepared);
  try {
    const dims = await readImageDimensions(previewUrl);
    width = dims.width;
    height = dims.height;
  } catch {
    /* ignore */
  } finally {
    URL.revokeObjectURL(previewUrl);
  }

  try {
    const { url, storagePath } = await uploadPreparedFile(
      prepared,
      contentType,
      'logo',
      hospitalId,
      id,
    );
    if (replacesStoragePath) {
      try {
        await deleteStoragePath(replacesStoragePath);
      } catch (delErr) {
        const classified = classifyBrandingError(delErr);
        // New logo is up; warn about old object
        const asset: BrandingAsset = {
          id,
          kind: 'logo',
          fileName: prepared.name,
          contentType,
          url,
          storagePath,
          alt: opts.alt.trim(),
          width,
          height,
          sizeBytes: prepared.size,
          source: 'cloud',
          createdAt: nowIso(),
          updatedAt: nowIso(),
        };
        const entry: HospitalLogoEntry = {
          hospitalId,
          hospitalName: opts.hospitalName.trim() || hospitalId,
          logo: asset,
        };
        const hospitalLogos = existing
          ? opts.catalog.hospitalLogos.map((h) => (h.hospitalId === hospitalId ? entry : h))
          : [...opts.catalog.hospitalLogos, entry];
        const next = { ...opts.catalog, hospitalLogos, updatedAt: nowIso() };
        await persistCloudCatalog(next);
        const pending = await listPendingBranding();
        return {
          catalog: mergeCatalogWithPending(toCloudSafeCatalog(next), pending),
          asset,
          persist: 'cloud',
          errorMessage: `Logo subido, pero no se pudo borrar el anterior: ${classified.message}`,
        };
      }
    }

    const asset: BrandingAsset = {
      id,
      kind: 'logo',
      fileName: prepared.name,
      contentType,
      url,
      storagePath,
      alt: opts.alt.trim(),
      width,
      height,
      sizeBytes: prepared.size,
      source: 'cloud',
      createdAt: nowIso(),
      updatedAt: nowIso(),
    };
    const entry: HospitalLogoEntry = {
      hospitalId,
      hospitalName: opts.hospitalName.trim() || hospitalId,
      logo: asset,
    };
    const hospitalLogos = existing
      ? opts.catalog.hospitalLogos.map((h) => (h.hospitalId === hospitalId ? entry : h))
      : [...opts.catalog.hospitalLogos, entry];
    const next = { ...opts.catalog, hospitalLogos, updatedAt: nowIso() };
    await persistCloudCatalog(next);
    const pending = await listPendingBranding();
    return {
      catalog: mergeCatalogWithPending(toCloudSafeCatalog(next), pending),
      asset,
      persist: 'cloud',
    };
  } catch (e) {
    const classified = classifyBrandingError(e);
    const dataUrl = await fileToDataUrl(prepared);
    const pendingItem: PendingBrandingItem = {
      id,
      kind: 'logo',
      hospitalId,
      hospitalName: opts.hospitalName.trim() || hospitalId,
      fileName: prepared.name,
      contentType,
      alt: opts.alt.trim(),
      blob: prepared,
      dataUrl,
      width,
      height,
      sizeBytes: prepared.size,
      createdAt: nowIso(),
      replacesStoragePath,
      replacesAssetId: existing?.logo?.id,
    };
    await enqueuePending(pendingItem);
    const { catalog } = await fetchBrandingCatalog();
    return {
      catalog,
      asset: pendingToAsset(pendingItem),
      persist: 'pending',
      errorMessage: classified.message,
    };
  }
}

export async function uploadBrandingFile(opts: {
  file: File;
  kind: 'icon' | 'thumbnail';
  alt: string;
  catalog: BrandingCatalog;
}): Promise<{ catalog: BrandingCatalog; asset: BrandingAsset; persist: BrandingSaveStatus; errorMessage?: string }> {
  const validation = validateBrandingFile(opts.file);
  if (validation) throw new Error(validation);
  const { file: prepared, contentType } = await prepareImageFile(opts.file);
  const id = newId();
  let width: number | undefined;
  let height: number | undefined;
  const previewUrl = URL.createObjectURL(prepared);
  try {
    const dims = await readImageDimensions(previewUrl);
    width = dims.width;
    height = dims.height;
  } catch {
    /* ignore */
  } finally {
    URL.revokeObjectURL(previewUrl);
  }

  try {
    const { url, storagePath } = await uploadPreparedFile(
      prepared,
      contentType,
      opts.kind,
      'default',
      id,
    );
    const asset: BrandingAsset = {
      id,
      kind: opts.kind,
      fileName: prepared.name,
      contentType,
      url,
      storagePath,
      alt: opts.alt.trim() || prepared.name.replace(/\.[^.]+$/, ''),
      width,
      height,
      sizeBytes: prepared.size,
      source: 'cloud',
      createdAt: nowIso(),
      updatedAt: nowIso(),
    };
    const next: BrandingCatalog =
      opts.kind === 'icon'
        ? { ...opts.catalog, icons: [...opts.catalog.icons, asset], updatedAt: nowIso() }
        : { ...opts.catalog, thumbnails: [...opts.catalog.thumbnails, asset], updatedAt: nowIso() };
    await persistCloudCatalog(next);
    const pending = await listPendingBranding();
    return {
      catalog: mergeCatalogWithPending(toCloudSafeCatalog(next), pending),
      asset,
      persist: 'cloud',
    };
  } catch (e) {
    const classified = classifyBrandingError(e);
    const dataUrl = await fileToDataUrl(prepared);
    const pendingItem: PendingBrandingItem = {
      id,
      kind: opts.kind,
      fileName: prepared.name,
      contentType,
      alt: opts.alt.trim() || prepared.name.replace(/\.[^.]+$/, ''),
      blob: prepared,
      dataUrl,
      width,
      height,
      sizeBytes: prepared.size,
      createdAt: nowIso(),
    };
    await enqueuePending(pendingItem);
    const { catalog } = await fetchBrandingCatalog();
    return {
      catalog,
      asset: pendingToAsset(pendingItem),
      persist: 'pending',
      errorMessage: classified.message,
    };
  }
}

export async function addHospitalSlot(
  catalog: BrandingCatalog,
  hospitalName: string,
  hospitalId: string,
): Promise<BrandingCatalog> {
  if (catalog.hospitalLogos.some((h) => h.hospitalId === hospitalId)) return catalog;
  const next: BrandingCatalog = {
    ...catalog,
    hospitalLogos: [
      ...catalog.hospitalLogos,
      { hospitalId, hospitalName: hospitalName.trim() || hospitalId, logo: null },
    ],
    updatedAt: nowIso(),
  };
  try {
    await persistCloudCatalog(next);
  } catch {
    /* slot can exist only in merged view until cloud works */
  }
  const pending = await listPendingBranding();
  return mergeCatalogWithPending(toCloudSafeCatalog(next), pending);
}

export async function removeBrandingAsset(opts: {
  catalog: BrandingCatalog;
  kind: BrandingAssetKind;
  assetId: string;
  hospitalId?: string;
}): Promise<{ catalog: BrandingCatalog; warning?: string }> {
  // Pending local?
  const pending = await listPendingBranding();
  const pendingHit = pending.find((p) => p.id === opts.assetId);
  if (pendingHit) {
    await removePendingBranding(opts.assetId);
    const refreshed = await fetchBrandingCatalog();
    return { catalog: refreshed.catalog };
  }

  let storagePath: string | undefined;
  let next: BrandingCatalog = { ...opts.catalog };

  if (opts.kind === 'logo' && opts.hospitalId) {
    const entry = next.hospitalLogos.find((h) => h.hospitalId === opts.hospitalId);
    storagePath = entry?.logo?.storagePath;
    next = {
      ...next,
      hospitalLogos: next.hospitalLogos.map((h) =>
        h.hospitalId === opts.hospitalId ? { ...h, logo: null } : h,
      ),
      updatedAt: nowIso(),
    };
  } else if (opts.kind === 'icon') {
    const asset = next.icons.find((a) => a.id === opts.assetId);
    storagePath = asset?.storagePath;
    next = { ...next, icons: next.icons.filter((a) => a.id !== opts.assetId), updatedAt: nowIso() };
  } else {
    const asset = next.thumbnails.find((a) => a.id === opts.assetId);
    storagePath = asset?.storagePath;
    next = {
      ...next,
      thumbnails: next.thumbnails.filter((a) => a.id !== opts.assetId),
      updatedAt: nowIso(),
    };
  }

  let warning: string | undefined;
  if (storagePath) {
    try {
      await deleteStoragePath(storagePath);
    } catch (e) {
      warning = `No se pudo borrar el archivo en Storage: ${classifyBrandingError(e).message}`;
    }
  }

  await persistCloudCatalog(next);
  const remaining = await listPendingBranding();
  return { catalog: mergeCatalogWithPending(toCloudSafeCatalog(next), remaining), warning };
}

export async function updateAssetAlt(opts: {
  catalog: BrandingCatalog;
  kind: BrandingAssetKind;
  assetId: string;
  alt: string;
  hospitalId?: string;
}): Promise<BrandingCatalog> {
  const alt = opts.alt.trim();
  if (opts.kind === 'logo' && !alt) {
    throw new Error('El texto alternativo (alt) es obligatorio para el logo del hospital.');
  }

  const pending = await listPendingBranding();
  const pend = pending.find((p) => p.id === opts.assetId);
  if (pend) {
    await putPendingBranding({ ...pend, alt });
    return (await fetchBrandingCatalog()).catalog;
  }

  let next: BrandingCatalog;
  if (opts.kind === 'logo' && opts.hospitalId) {
    next = {
      ...opts.catalog,
      hospitalLogos: opts.catalog.hospitalLogos.map((h) =>
        h.hospitalId === opts.hospitalId && h.logo
          ? { ...h, logo: { ...h.logo, alt, updatedAt: nowIso() } }
          : h,
      ),
    };
  } else if (opts.kind === 'icon') {
    next = {
      ...opts.catalog,
      icons: opts.catalog.icons.map((a) =>
        a.id === opts.assetId ? { ...a, alt, updatedAt: nowIso() } : a,
      ),
    };
  } else {
    next = {
      ...opts.catalog,
      thumbnails: opts.catalog.thumbnails.map((a) =>
        a.id === opts.assetId ? { ...a, alt, updatedAt: nowIso() } : a,
      ),
    };
  }
  await persistCloudCatalog(next);
  return mergeCatalogWithPending(toCloudSafeCatalog(next), pending);
}

export async function reorderAssets(opts: {
  catalog: BrandingCatalog;
  kind: 'icon' | 'thumbnail';
  orderedIds: string[];
}): Promise<BrandingCatalog> {
  const list = opts.kind === 'icon' ? opts.catalog.icons : opts.catalog.thumbnails;
  const map = new Map(list.map((a) => [a.id, a]));
  const ordered = opts.orderedIds.map((id) => map.get(id)).filter(Boolean) as BrandingAsset[];
  const remaining = list.filter((a) => !opts.orderedIds.includes(a.id));
  const nextList = [...ordered, ...remaining];
  const next: BrandingCatalog =
    opts.kind === 'icon'
      ? { ...opts.catalog, icons: nextList }
      : { ...opts.catalog, thumbnails: nextList };
  // Only persist cloud-safe order (pending stay merged after)
  await persistCloudCatalog(next);
  const pending = await listPendingBranding();
  return mergeCatalogWithPending(toCloudSafeCatalog(next), pending);
}

export type WebImportResult =
  | { ok: true; mode: 'fetched'; file: File; previewUrl: string }
  | { ok: true; mode: 'url-ref'; url: string; previewUrl: string; message: string }
  | { ok: false; error: string };

export async function importImageFromWeb(rawUrl: string): Promise<WebImportResult> {
  const urlError = validateHttpsImageUrl(rawUrl);
  if (urlError) return { ok: false, error: urlError };
  const url = rawUrl.trim();

  try {
    const res = await fetch(url, { mode: 'cors' });
    if (!res.ok) {
      return {
        ok: true,
        mode: 'url-ref',
        url,
        previewUrl: url,
        message: `No se pudo descargar la imagen (HTTP ${res.status}). Se guardará la URL como referencia.`,
      };
    }
    const contentTypeHeader = (res.headers.get('content-type') || '').split(';')[0].trim().toLowerCase();
    const blob = await res.blob();
    const ext =
      getFileExtension(new URL(url).pathname) ||
      `.${extFromContentType(contentTypeHeader || blob.type)}`;
    const mime = normalizeContentType(contentTypeHeader || blob.type, ext);

    if (!isAllowedImageMime(mime) && !isAllowedImageExt(ext)) {
      return {
        ok: false,
        error: `El contenido no es una imagen permitida (${mime || 'desconocido'}).`,
      };
    }
    if (blob.size > 2 * 1024 * 1024) {
      return { ok: false, error: 'La imagen remota supera 2 MB.' };
    }

    const fileName = (new URL(url).pathname.split('/').pop() || `web-image${ext}`).slice(0, 80);
    const file = new File([blob], fileName, { type: mime || blob.type || 'image/png' });
    const previewUrl = URL.createObjectURL(file);
    return { ok: true, mode: 'fetched', file, previewUrl };
  } catch {
    return {
      ok: true,
      mode: 'url-ref',
      url,
      previewUrl: url,
      message:
        'El navegador bloqueó la descarga (CORS). Se guardará la URL como referencia y se mostrará la vista previa con <img>.',
    };
  }
}

export async function saveUrlReferenceAsset(opts: {
  catalog: BrandingCatalog;
  kind: BrandingAssetKind;
  url: string;
  alt: string;
  hospitalId?: string;
  hospitalName?: string;
  fileName?: string;
}): Promise<{ catalog: BrandingCatalog; asset: BrandingAsset; persist: BrandingSaveStatus }> {
  if (opts.kind === 'logo' && !opts.alt.trim()) {
    throw new Error('El texto alternativo (alt) es obligatorio para el logo del hospital.');
  }

  const ts = nowIso();
  let width: number | undefined;
  let height: number | undefined;
  try {
    const dims = await readImageDimensions(opts.url);
    width = dims.width;
    height = dims.height;
  } catch {
    /* remote may fail CORS for dims */
  }

  const asset: BrandingAsset = {
    id: newId(),
    kind: opts.kind,
    fileName: opts.fileName || opts.url.split('/').pop()?.slice(0, 80) || 'remote-image',
    contentType: 'image/*',
    url: opts.url,
    alt: opts.alt.trim(),
    width,
    height,
    source: 'url-ref',
    remoteUrl: opts.url,
    createdAt: ts,
    updatedAt: ts,
  };

  let next: BrandingCatalog;
  if (opts.kind === 'logo') {
    const hospitalId = opts.hospitalId?.trim() || 'default';
    const entry: HospitalLogoEntry = {
      hospitalId,
      hospitalName: opts.hospitalName?.trim() || hospitalId,
      logo: asset,
    };
    const hospitalLogos = opts.catalog.hospitalLogos.some((h) => h.hospitalId === hospitalId)
      ? opts.catalog.hospitalLogos.map((h) => (h.hospitalId === hospitalId ? entry : h))
      : [...opts.catalog.hospitalLogos, entry];
    next = { ...opts.catalog, hospitalLogos };
  } else if (opts.kind === 'icon') {
    next = { ...opts.catalog, icons: [...opts.catalog.icons, asset] };
  } else {
    next = { ...opts.catalog, thumbnails: [...opts.catalog.thumbnails, asset] };
  }

  await persistCloudCatalog(next);
  const pending = await listPendingBranding();
  return {
    catalog: mergeCatalogWithPending(toCloudSafeCatalog(next), pending),
    asset,
    persist: 'cloud',
  };
}

export async function tryFetchFavicon(domainOrUrl: string): Promise<WebImportResult> {
  const candidates = faviconCandidateUrls(domainOrUrl);
  if (!candidates.length) return { ok: false, error: 'Dominio inválido.' };
  let last: WebImportResult = { ok: false, error: 'No se encontró favicon.' };
  for (const url of candidates) {
    const result = await importImageFromWeb(url);
    if (result.ok && result.mode === 'fetched') return result;
    if (result.ok) last = result;
  }
  return last;
}
