import { doc, getDoc, setDoc, serverTimestamp } from 'firebase/firestore';
import { ref, uploadBytes, getDownloadURL, deleteObject } from 'firebase/storage';
import { db, storage } from '../lib/firebase';
import type {
  BrandingAsset,
  BrandingAssetKind,
  BrandingCatalog,
  HospitalLogoEntry,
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

const FIRESTORE_REF = doc(db, 'settings', 'branding');
const LOCAL_KEY = 'mediswift_branding_catalog_v1';

export type BrandingSaveStatus = 'cloud' | 'local' | 'error';

function newId(): string {
  return typeof crypto !== 'undefined' && 'randomUUID' in crypto
    ? crypto.randomUUID()
    : `b_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;
}

function nowIso(): string {
  return new Date().toISOString();
}

export function loadLocalBrandingCatalog(): BrandingCatalog {
  try {
    const raw = localStorage.getItem(LOCAL_KEY);
    if (!raw) return { ...EMPTY_BRANDING_CATALOG, hospitalLogos: [] };
    const parsed = JSON.parse(raw) as BrandingCatalog;
    return {
      hospitalLogos: Array.isArray(parsed.hospitalLogos) ? parsed.hospitalLogos : [],
      icons: Array.isArray(parsed.icons) ? parsed.icons : [],
      thumbnails: Array.isArray(parsed.thumbnails) ? parsed.thumbnails : [],
      updatedAt: parsed.updatedAt,
    };
  } catch {
    return { ...EMPTY_BRANDING_CATALOG, hospitalLogos: [] };
  }
}

export function saveLocalBrandingCatalog(catalog: BrandingCatalog): void {
  try {
    localStorage.setItem(LOCAL_KEY, JSON.stringify(catalog));
  } catch {
    /* quota */
  }
}

export async function fetchBrandingCatalog(): Promise<{
  catalog: BrandingCatalog;
  source: 'cloud' | 'local';
}> {
  try {
    const snap = await getDoc(FIRESTORE_REF);
    if (snap.exists()) {
      const data = snap.data() as Partial<BrandingCatalog>;
      const catalog: BrandingCatalog = {
        hospitalLogos: Array.isArray(data.hospitalLogos) ? data.hospitalLogos : [],
        icons: Array.isArray(data.icons) ? data.icons : [],
        thumbnails: Array.isArray(data.thumbnails) ? data.thumbnails : [],
        updatedAt: typeof data.updatedAt === 'string' ? data.updatedAt : undefined,
      };
      saveLocalBrandingCatalog(catalog);
      return { catalog, source: 'cloud' };
    }
  } catch {
    /* offline / rules */
  }
  return { catalog: loadLocalBrandingCatalog(), source: 'local' };
}

export async function persistBrandingCatalog(
  catalog: BrandingCatalog,
): Promise<{ status: BrandingSaveStatus; catalog: BrandingCatalog }> {
  const next: BrandingCatalog = { ...catalog, updatedAt: nowIso() };
  saveLocalBrandingCatalog(next);
  try {
    await setDoc(
      FIRESTORE_REF,
      {
        hospitalLogos: next.hospitalLogos,
        icons: next.icons,
        thumbnails: next.thumbnails,
        updatedAt: serverTimestamp(),
      },
      { merge: true },
    );
    return { status: 'cloud', catalog: next };
  } catch {
    return { status: 'local', catalog: next };
  }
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

async function uploadAssetFile(
  file: File,
  kind: BrandingAssetKind,
  hospitalKey: string,
  alt: string,
): Promise<{ asset: BrandingAsset; persist: BrandingSaveStatus }> {
  const validation = validateBrandingFile(file);
  if (validation) throw new Error(validation);

  const { file: prepared, contentType } = await prepareImageFile(file);
  const id = newId();
  const path = storagePathFor(hospitalKey || 'default', kind, contentType, id);

  let url: string;
  let storagePath: string | undefined;
  let source: BrandingAsset['source'] = 'cloud';
  let persist: BrandingSaveStatus = 'cloud';

  try {
    const storageRef = ref(storage, path);
    await uploadBytes(storageRef, prepared, { contentType });
    url = await getDownloadURL(storageRef);
    storagePath = path;
  } catch {
    url = await fileToDataUrl(prepared);
    source = 'local';
    persist = 'local';
  }

  let width: number | undefined;
  let height: number | undefined;
  try {
    const dims = await readImageDimensions(url);
    width = dims.width;
    height = dims.height;
  } catch {
    /* SVG / ICO sin dims */
  }

  const ts = nowIso();
  const asset: BrandingAsset = {
    id,
    kind,
    fileName: prepared.name,
    contentType,
    url,
    storagePath,
    alt: alt.trim(),
    width,
    height,
    sizeBytes: prepared.size,
    source,
    createdAt: ts,
    updatedAt: ts,
  };
  return { asset, persist };
}

export async function uploadBrandingFile(opts: {
  file: File;
  kind: BrandingAssetKind;
  hospitalId?: string;
  alt: string;
  catalog: BrandingCatalog;
}): Promise<{
  catalog: BrandingCatalog;
  asset: BrandingAsset;
  persist: BrandingSaveStatus;
}> {
  const hospitalKey = opts.hospitalId?.trim() || 'default';
  if (opts.kind === 'logo' && !opts.alt.trim()) {
    throw new Error('El texto alternativo (alt) es obligatorio para el logo del hospital.');
  }

  const { asset, persist: filePersist } = await uploadAssetFile(
    opts.file,
    opts.kind,
    hospitalKey,
    opts.alt,
  );

  if (opts.kind === 'logo') {
    return { catalog: opts.catalog, asset, persist: filePersist };
  }

  const next: BrandingCatalog =
    opts.kind === 'icon'
      ? { ...opts.catalog, icons: [...opts.catalog.icons, asset] }
      : { ...opts.catalog, thumbnails: [...opts.catalog.thumbnails, asset] };

  const saved = await persistBrandingCatalog(next);
  return {
    catalog: saved.catalog,
    asset,
    persist: filePersist === 'local' || saved.status === 'local' ? 'local' : 'cloud',
  };
}

export async function setHospitalLogo(opts: {
  catalog: BrandingCatalog;
  hospitalId: string;
  hospitalName: string;
  file: File;
  alt: string;
}): Promise<{ catalog: BrandingCatalog; asset: BrandingAsset; persist: BrandingSaveStatus }> {
  if (!opts.alt.trim()) {
    throw new Error('El texto alternativo (alt) es obligatorio para el logo del hospital.');
  }
  const hospitalId = opts.hospitalId.trim() || 'default';
  const { asset, persist: filePersist } = await uploadAssetFile(
    opts.file,
    'logo',
    hospitalId,
    opts.alt,
  );

  const existing = opts.catalog.hospitalLogos.find((h) => h.hospitalId === hospitalId);
  if (existing?.logo?.storagePath) {
    try {
      await deleteObject(ref(storage, existing.logo.storagePath));
    } catch {
      /* ignore */
    }
  }

  const entry: HospitalLogoEntry = {
    hospitalId,
    hospitalName: opts.hospitalName.trim() || hospitalId,
    logo: asset,
  };

  const hospitalLogos = existing
    ? opts.catalog.hospitalLogos.map((h) => (h.hospitalId === hospitalId ? entry : h))
    : [...opts.catalog.hospitalLogos, entry];

  const saved = await persistBrandingCatalog({ ...opts.catalog, hospitalLogos });
  return {
    catalog: saved.catalog,
    asset,
    persist: filePersist === 'local' || saved.status === 'local' ? 'local' : 'cloud',
  };
}

export async function addHospitalSlot(
  catalog: BrandingCatalog,
  hospitalName: string,
  hospitalId: string,
): Promise<BrandingCatalog> {
  if (catalog.hospitalLogos.some((h) => h.hospitalId === hospitalId)) {
    return catalog;
  }
  const next: BrandingCatalog = {
    ...catalog,
    hospitalLogos: [
      ...catalog.hospitalLogos,
      { hospitalId, hospitalName: hospitalName.trim() || hospitalId, logo: null },
    ],
  };
  const saved = await persistBrandingCatalog(next);
  return saved.catalog;
}

export async function removeBrandingAsset(opts: {
  catalog: BrandingCatalog;
  kind: BrandingAssetKind;
  assetId: string;
  hospitalId?: string;
}): Promise<BrandingCatalog> {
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
    };
  } else if (opts.kind === 'icon') {
    const asset = next.icons.find((a) => a.id === opts.assetId);
    storagePath = asset?.storagePath;
    next = { ...next, icons: next.icons.filter((a) => a.id !== opts.assetId) };
  } else if (opts.kind === 'thumbnail') {
    const asset = next.thumbnails.find((a) => a.id === opts.assetId);
    storagePath = asset?.storagePath;
    next = { ...next, thumbnails: next.thumbnails.filter((a) => a.id !== opts.assetId) };
  }

  if (storagePath) {
    try {
      await deleteObject(ref(storage, storagePath));
    } catch {
      /* ignore */
    }
  }

  const saved = await persistBrandingCatalog(next);
  return saved.catalog;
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

  const saved = await persistBrandingCatalog(next);
  return saved.catalog;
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
  const saved = await persistBrandingCatalog(next);
  return saved.catalog;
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
    const ext = getFileExtension(new URL(url).pathname) || `.${extFromContentType(contentTypeHeader || blob.type)}`;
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

  const saved = await persistBrandingCatalog(next);
  return { catalog: saved.catalog, asset, persist: saved.status };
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
