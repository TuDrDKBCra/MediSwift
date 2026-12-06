import { ref, uploadBytes, getDownloadURL } from 'firebase/storage';
import { storage } from '../lib/firebase';
import { normalizeInstitutionId } from './tenantStorage';
import {
  getCachedInstitutionForHostname,
  isCustomHospitalLogoUrl,
} from '../utils/bootBrandingSync';

export type InstitutionBrandSlot = 'logo' | 'favicon' | 'appIcon';

export interface UploadedBrandAssetResult {
  url: string;
  icon192Url?: string;
  icon512Url?: string;
  appleTouchIconUrl?: string;
  storedInCloud: boolean;
}

export interface DocumentIconsSyncInput {
  institutionId: string;
  displayName?: string;
  shortName?: string;
  logoUrl?: string;
  faviconUrl?: string;
  appIconUrl?: string;
  appIcon192Url?: string;
  appIcon512Url?: string;
  appleTouchIconUrl?: string;
  themeColor?: string;
  monogramColor?: string;
  backgroundColor?: string;
}

const PWA_CACHE_NAME = 'mediswift-hospital-pwa-v1';
const TRANSPARENT_1PX =
  'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7';

let lastSyncSignature = '';
let lastSyncInput: DocumentIconsSyncInput | null = null;
let swListenerBound = false;

function ensureSwReadyReSync(): void {
  if (swListenerBound || typeof window === 'undefined' || !('serviceWorker' in navigator)) return;
  swListenerBound = true;
  const reSync = () => {
    if (!lastSyncInput) return;
    lastSyncSignature = '';
    syncDocumentIconsAndPwaManifest(lastSyncInput);
  };
  navigator.serviceWorker.addEventListener('controllerchange', reSync);
  window.addEventListener('mediswift_sw_ready', reSync);
}

function loadImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    if (typeof window === 'undefined' || !src) {
      resolve(null);
      return;
    }
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

/**
 * Genera un PNG cuadrado nítido (sin deformar relación de aspecto) desde cualquier imagen fuente.
 */
export async function renderSquarePng(
  src: string,
  size: number,
  bgColor: string | null = null,
  paddingRatio = 0.06,
): Promise<{ dataUrl: string; blob: Blob | null }> {
  if (typeof document === 'undefined' || !src) {
    return { dataUrl: src, blob: null };
  }
  const img = await loadImage(src);
  if (!img) {
    return { dataUrl: src, blob: null };
  }
  try {
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');
    if (!ctx) return { dataUrl: src, blob: null };

    if (bgColor) {
      ctx.fillStyle = bgColor;
      ctx.fillRect(0, 0, size, size);
    } else {
      ctx.clearRect(0, 0, size, size);
    }

    const pad = Math.round(size * paddingRatio);
    const avail = Math.max(1, size - pad * 2);
    const natW = img.naturalWidth || size;
    const natH = img.naturalHeight || size;
    const scale = Math.min(avail / natW, avail / natH);
    const w = Math.max(1, Math.round(natW * scale));
    const h = Math.max(1, Math.round(natH * scale));
    const x = Math.round((size - w) / 2);
    const y = Math.round((size - h) / 2);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(img, x, y, w, h);

    const dataUrl = canvas.toDataURL('image/png');
    const blob = await new Promise<Blob | null>((res) =>
      canvas.toBlob((b) => res(b), 'image/png'),
    );
    return { dataUrl, blob };
  } catch {
    return { dataUrl: src, blob: null };
  }
}

function fileToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('No se pudo leer el archivo de imagen.'));
    reader.readAsDataURL(file);
  });
}

function dataUrlToBlob(dataUrl: string): Blob | null {
  try {
    const [header, b64] = dataUrl.split(',');
    if (!b64) return null;
    const mimeMatch = header.match(/data:([^;]+)/);
    const mime = mimeMatch ? mimeMatch[1] : 'image/png';
    const bin = atob(b64);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return new Blob([bytes], { type: mime });
  } catch {
    return null;
  }
}

async function uploadBlobToInstitutionBranding(
  institutionId: string,
  fileName: string,
  blob: Blob,
  contentType: string,
): Promise<string | null> {
  try {
    const cleanId = normalizeInstitutionId(institutionId);
    const path = `institutions/${cleanId}/branding/${fileName}`;
    const storageRef = ref(storage, path);
    await uploadBytes(storageRef, blob, {
      contentType,
      cacheControl: 'public, max-age=31536000',
    });
    return await getDownloadURL(storageRef);
  } catch {
    return null;
  }
}

/**
 * Sube una imagen institucional (logo, favicon de pestaña web o icono de escritorio/celular)
 * a Firebase Storage `/institutions/{id}/branding/...` generando automáticamente
 * variantes PNG cuadradas 192x192, 512x512 y 180x180 para PC, Android e iOS.
 */
export async function uploadInstitutionBrandAsset(
  institutionId: string,
  slot: InstitutionBrandSlot,
  input: File | string,
): Promise<UploadedBrandAssetResult> {
  const cleanId = normalizeInstitutionId(institutionId || 'clinica');
  const ts = Date.now();

  const rawDataUrl = typeof input === 'string' ? input.trim() : await fileToDataUrl(input);
  if (!rawDataUrl) {
    throw new Error('La imagen seleccionada está vacía.');
  }

  if (slot === 'logo') {
    const blob = typeof input === 'string' ? dataUrlToBlob(rawDataUrl) : input;
    const mime = (typeof input !== 'string' && input.type) || blob?.type || 'image/png';
    const ext = mime.includes('svg') ? 'svg' : mime.includes('webp') ? 'webp' : mime.includes('jpeg') || mime.includes('jpg') ? 'jpg' : 'png';
    if (blob) {
      const cloudUrl = await uploadBlobToInstitutionBranding(cleanId, `logo-${ts}.${ext}`, blob, mime);
      if (cloudUrl) {
        return { url: cloudUrl, storedInCloud: true };
      }
    }
    return { url: rawDataUrl, storedInCloud: false };
  }

  if (slot === 'favicon') {
    const png64 = await renderSquarePng(rawDataUrl, 64, null, 0.04);
    const blob = png64.blob || (typeof input !== 'string' ? input : dataUrlToBlob(png64.dataUrl));
    if (blob) {
      const cloudUrl = await uploadBlobToInstitutionBranding(cleanId, `favicon-${ts}.png`, blob, 'image/png');
      if (cloudUrl) {
        return { url: cloudUrl, storedInCloud: true };
      }
    }
    return { url: png64.dataUrl || rawDataUrl, storedInCloud: false };
  }

  // slot === 'appIcon' -> generar 192x192, 512x512 (PC & Android) y 180x180 (iOS Apple Touch)
  const [png192, png512, png180] = await Promise.all([
    renderSquarePng(rawDataUrl, 192, null, 0.06),
    renderSquarePng(rawDataUrl, 512, null, 0.06),
    renderSquarePng(rawDataUrl, 180, '#ffffff', 0.08),
  ]);

  const [cloud192, cloud512, cloud180] = await Promise.all([
    png192.blob ? uploadBlobToInstitutionBranding(cleanId, `app-icon-192-${ts}.png`, png192.blob, 'image/png') : Promise.resolve(null),
    png512.blob ? uploadBlobToInstitutionBranding(cleanId, `app-icon-512-${ts}.png`, png512.blob, 'image/png') : Promise.resolve(null),
    png180.blob ? uploadBlobToInstitutionBranding(cleanId, `apple-touch-180-${ts}.png`, png180.blob, 'image/png') : Promise.resolve(null),
  ]);

  const storedInCloud = Boolean(cloud512 || cloud192);
  return {
    url: cloud512 || cloud192 || png192.dataUrl || rawDataUrl,
    icon192Url: cloud192 || png192.dataUrl,
    icon512Url: cloud512 || png512.dataUrl,
    appleTouchIconUrl: cloud180 || png180.dataUrl,
    storedInCloud,
  };
}

function setOrCreateLink(selector: string, attrs: Record<string, string>): void {
  const existing = document.querySelectorAll<HTMLLinkElement>(selector);
  if (existing.length > 0) {
    existing.forEach((el) => {
      Object.entries(attrs).forEach(([k, v]) => {
        if (v) el.setAttribute(k, v);
        else el.removeAttribute(k);
      });
    });
    return;
  }
  const el = document.createElement('link');
  Object.entries(attrs).forEach(([k, v]) => {
    if (v) el.setAttribute(k, v);
  });
  document.head.appendChild(el);
}

function setOrCreateMeta(name: string, content: string): void {
  let el = document.querySelector<HTMLMetaElement>(`meta[name="${name}"]`);
  if (!el) {
    el = document.createElement('meta');
    el.name = name;
    document.head.appendChild(el);
  }
  el.content = content;
}

function renderMonogramPng(
  size: number,
  displayName: string,
  bgColor: string,
): Promise<{ dataUrl: string; blob: Blob | null }> {
  return new Promise((resolve) => {
    if (typeof document === 'undefined') {
      resolve({ dataUrl: '', blob: null });
      return;
    }
    try {
      const canvas = document.createElement('canvas');
      canvas.width = size;
      canvas.height = size;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        resolve({ dataUrl: '', blob: null });
        return;
      }
      ctx.fillStyle = bgColor || '#0B1F3A';
      ctx.fillRect(0, 0, size, size);
      const words = String(displayName || 'H')
        .trim()
        .split(/\s+/)
        .filter(Boolean);
      const initials = (
        words.length >= 2
          ? `${words[0][0]}${words[1][0]}`
          : (words[0] || 'H').slice(0, 2)
      ).toUpperCase();
      ctx.fillStyle = '#ffffff';
      ctx.font = `800 ${Math.round(size * 0.42)}px "Plus Jakarta Sans", system-ui, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(initials, size / 2, size / 2 + size * 0.03);
      const dataUrl = canvas.toDataURL('image/png');
      canvas.toBlob((blob) => resolve({ dataUrl, blob }), 'image/png');
    } catch {
      resolve({ dataUrl: '', blob: null });
    }
  });
}

function resolveHospitalStartUrlAndScope(institutionId: string): { startUrl: string; scope: string } {
  const cleanId = normalizeInstitutionId(institutionId);
  const path = typeof window !== 'undefined' ? window.location.pathname || '/' : '/';
  const pathMatch = path.match(/^(\/c\/[a-zA-Z0-9_-]+)/);
  if (pathMatch && pathMatch[1]) {
    return { startUrl: pathMatch[1], scope: pathMatch[1] };
  }
  const metaLocked =
    typeof document !== 'undefined' &&
    Boolean((document.querySelector('meta[name="ms-locked-tenant"]') as HTMLMetaElement | null)?.content?.trim());
  const dedicatedHost = Boolean(getCachedInstitutionForHostname());
  if (metaLocked || dedicatedHost) {
    // Dominio propio dedicado o sitio aprovisionado -> la raíz del origen ya es exclusiva del hospital
    return { startUrl: '/', scope: '/' };
  }
  if (cleanId !== 'mediswift-flagship') {
    return { startUrl: `/c/${encodeURIComponent(cleanId)}`, scope: '/' };
  }
  return { startUrl: '/', scope: '/' };
}

/**
 * Sincroniza en tiempo real:
 * 1) Iconos de pestaña superior del navegador (<link rel="icon">, shortcut icon)
 * 2) Iconos de escritorio/menú en PC y pantalla de inicio en celulares/móviles
 *    (<link rel="apple-touch-icon">, msapplication-TileImage y Web App Manifest PWA exclusivo por hospital)
 */
export function syncDocumentIconsAndPwaManifest(input: DocumentIconsSyncInput): void {
  if (typeof window === 'undefined' || typeof document === 'undefined') return;
  ensureSwReadyReSync();
  lastSyncInput = { ...input };

  const cleanId = normalizeInstitutionId(input.institutionId || 'mediswift-flagship');
  const isFlagship = cleanId === 'mediswift-flagship';

  const cleanLogo = isCustomHospitalLogoUrl(input.logoUrl) ? String(input.logoUrl || '').trim() : '';
  const cleanFavicon = String(input.faviconUrl || '').trim();
  const cleanAppIcon = String(input.appIconUrl || '').trim();
  const clean192 = String(input.appIcon192Url || '').trim();
  const clean512 = String(input.appIcon512Url || '').trim();
  const cleanApple = String(input.appleTouchIconUrl || '').trim();

  const tabIconHref =
    cleanFavicon ||
    cleanAppIcon ||
    cleanLogo ||
    (isFlagship ? '/icons/icon-32.png' : TRANSPARENT_1PX);

  const desktopMobileBaseHref =
    cleanAppIcon ||
    cleanFavicon ||
    cleanLogo ||
    (isFlagship ? '/icons/icon-512.png' : '');

  const displayName =
    String(input.displayName || '').trim() ||
    (isFlagship ? 'MediSwift Hospital HIS' : 'Portal Clínico');
  const shortName =
    String(input.shortName || '').trim() ||
    (displayName.length > 22 ? displayName.slice(0, 22).trim() : displayName);
  const themeColor = input.themeColor || '#0B1F3A';
  const monogramColor =
    input.monogramColor ||
    (themeColor && !/^#(f8fafc|ffffff|f1f5f9)$/i.test(themeColor.trim()) ? themeColor : '#1F4E79');
  const backgroundColor = input.backgroundColor || '#ffffff';

  const { startUrl, scope } = resolveHospitalStartUrlAndScope(cleanId);
  const sig = [
    cleanId,
    displayName,
    shortName,
    tabIconHref,
    desktopMobileBaseHref,
    clean192,
    clean512,
    cleanApple,
    themeColor,
    monogramColor,
    startUrl,
  ].join('||');

  if (sig === lastSyncSignature) return;
  lastSyncSignature = sig;

  // 1. Metadatos de nombre de app y tema
  setOrCreateMeta('application-name', shortName);
  setOrCreateMeta('apple-mobile-web-app-title', shortName);
  setOrCreateMeta('theme-color', themeColor);

  // 2. Iconos de pestaña superior web (Favicon)
  const iconLinks = document.querySelectorAll<HTMLLinkElement>(
    'link[rel="icon"], link[rel="shortcut icon"]',
  );
  if (iconLinks.length > 0) {
    iconLinks.forEach((lnk) => {
      lnk.removeAttribute('type');
      lnk.setAttribute('href', tabIconHref);
    });
  } else {
    setOrCreateLink('link[rel="icon"]', { rel: 'icon', href: tabIconHref });
  }

  // 3. Apple Touch Icon y Windows Tile iniciales (inmediatos)
  const immediateAppleHref = cleanApple || clean192 || desktopMobileBaseHref || tabIconHref;
  if (immediateAppleHref) {
    setOrCreateLink('link[rel="apple-touch-icon"]', {
      rel: 'apple-touch-icon',
      sizes: '180x180',
      href: immediateAppleHref,
    });
    setOrCreateMeta('msapplication-TileImage', immediateAppleHref);
  }

  // Si es flagship sin iconos personalizados, restaurar manifest raíz estándar
  if (isFlagship && !cleanAppIcon && !cleanFavicon && !cleanLogo) {
    const manifestEl = document.querySelector<HTMLLinkElement>('link[rel="manifest"]');
    if (manifestEl && manifestEl.getAttribute('href') !== '/manifest.webmanifest') {
      manifestEl.setAttribute('href', '/manifest.webmanifest');
    }
    return;
  }

  // 4. Generar PNGs cuadrados exactos 192x192, 512x512, 180x180 y Manifest PWA exclusivo en CacheStorage
  void (async () => {
    try {
      let icon192Src = clean192;
      let icon512Src = clean512;
      let apple180Src = cleanApple;

      if (desktopMobileBaseHref) {
        if (!icon192Src) {
          const r192 = await renderSquarePng(desktopMobileBaseHref, 192, null, 0.06);
          icon192Src = r192.blob ? r192.dataUrl : (await renderMonogramPng(192, displayName, monogramColor)).dataUrl;
        }
        if (!icon512Src) {
          const r512 = await renderSquarePng(desktopMobileBaseHref, 512, null, 0.06);
          icon512Src = r512.blob ? r512.dataUrl : (await renderMonogramPng(512, displayName, monogramColor)).dataUrl;
        }
        if (!apple180Src) {
          const r180 = await renderSquarePng(desktopMobileBaseHref, 180, '#ffffff', 0.08);
          apple180Src = r180.blob ? r180.dataUrl : (await renderMonogramPng(180, displayName, monogramColor)).dataUrl;
        }
      } else if (!isFlagship) {
        if (!icon192Src) icon192Src = (await renderMonogramPng(192, displayName, monogramColor)).dataUrl;
        if (!icon512Src) icon512Src = (await renderMonogramPng(512, displayName, monogramColor)).dataUrl;
        if (!apple180Src) apple180Src = (await renderMonogramPng(180, displayName, monogramColor)).dataUrl;
      }

      if (apple180Src) {
        setOrCreateLink('link[rel="apple-touch-icon"]', {
          rel: 'apple-touch-icon',
          sizes: '180x180',
          href: apple180Src,
        });
        setOrCreateMeta('msapplication-TileImage', apple180Src);
      }

      const origin = window.location.origin;
      const basePwaPath = `/__hospital_pwa/${encodeURIComponent(cleanId)}`;
      const icon192Path = `${basePwaPath}/icon-192.png`;
      const icon512Path = `${basePwaPath}/icon-512.png`;
      const manifestPath = `${basePwaPath}/manifest.webmanifest`;

      const pwaCache = 'caches' in window ? await caches.open(PWA_CACHE_NAME) : null;

      let manifest192Url = icon192Src;
      let manifest512Url = icon512Src;

      if (pwaCache) {
        if (icon192Src && icon192Src.startsWith('data:image/')) {
          const b192 = dataUrlToBlob(icon192Src);
          if (b192) {
            await pwaCache.put(
              icon192Path,
              new Response(b192, {
                headers: { 'Content-Type': 'image/png', 'Cache-Control': 'no-cache' },
              }),
            );
            manifest192Url = `${origin}${icon192Path}`;
          }
        }
        if (icon512Src && icon512Src.startsWith('data:image/')) {
          const b512 = dataUrlToBlob(icon512Src);
          if (b512) {
            await pwaCache.put(
              icon512Path,
              new Response(b512, {
                headers: { 'Content-Type': 'image/png', 'Cache-Control': 'no-cache' },
              }),
            );
            manifest512Url = `${origin}${icon512Path}`;
          }
        }
      }

      const fallback192 = `${origin}/icons/icon-192.png`;
      const fallback512 = `${origin}/icons/icon-512.png`;
      const final192 = manifest192Url || fallback192;
      const final512 = manifest512Url || final192 || fallback512;

      const shortcutSep = startUrl.includes('?') ? '&' : '?';
      const manifestPayload = {
        id: `${origin}${startUrl}`,
        name: displayName,
        short_name: shortName,
        description: `Sistema Hospitalario y Expediente Clínico — ${displayName}`,
        lang: 'es-MX',
        dir: 'ltr',
        start_url: startUrl,
        scope,
        display: 'standalone',
        display_override: ['standalone', 'minimal-ui', 'browser'],
        orientation: 'any',
        background_color: backgroundColor,
        theme_color: themeColor,
        categories: ['medical', 'health', 'business'],
        icons: [
          { src: final192, sizes: '192x192', type: 'image/png', purpose: 'any' },
          { src: final192, sizes: '192x192', type: 'image/png', purpose: 'maskable' },
          { src: final512, sizes: '512x512', type: 'image/png', purpose: 'any' },
          { src: final512, sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
        shortcuts: [
          {
            name: 'Inicio',
            short_name: 'Inicio',
            url: `${startUrl}${shortcutSep}modulo=inicio`,
            icons: [{ src: final192, sizes: '192x192', type: 'image/png' }],
          },
          {
            name: 'Urgencias',
            short_name: 'Urgencias',
            url: `${startUrl}${shortcutSep}modulo=urgencias`,
            icons: [{ src: final192, sizes: '192x192', type: 'image/png' }],
          },
          {
            name: 'Farmacia',
            short_name: 'Farmacia',
            url: `${startUrl}${shortcutSep}modulo=farmacia`,
            icons: [{ src: final192, sizes: '192x192', type: 'image/png' }],
          },
        ],
      };

      const manifestJson = JSON.stringify(manifestPayload);
      const manifestLink = document.querySelector<HTMLLinkElement>('link[rel="manifest"]');
      if (pwaCache) {
        await pwaCache.put(
          manifestPath,
          new Response(manifestJson, {
            headers: {
              'Content-Type': 'application/manifest+json; charset=utf-8',
              'Cache-Control': 'no-cache',
            },
          }),
        );
      }
      if (pwaCache && navigator.serviceWorker?.controller) {
        const manifestHref = `${manifestPath}?v=${Date.now()}`;
        if (manifestLink) manifestLink.setAttribute('href', manifestHref);
        else setOrCreateLink('link[rel="manifest"]', { rel: 'manifest', href: manifestHref });
      }
    } catch {
      // Silencioso en caso de restricción CORS o entorno sin caches
    }
  })();
}
