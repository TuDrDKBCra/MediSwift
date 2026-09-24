import {
  BRANDING_ACCEPT_EXT,
  BRANDING_ACCEPT_MIME,
  BRANDING_MAX_BYTES,
} from '../types/branding';

const EXT_TO_MIME: Record<string, string> = {
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.svg': 'image/svg+xml',
  '.gif': 'image/gif',
  '.avif': 'image/avif',
  '.ico': 'image/x-icon',
};

export function getFileExtension(fileName: string): string {
  const i = fileName.lastIndexOf('.');
  if (i < 0) return '';
  return fileName.slice(i).toLowerCase();
}

export function normalizeContentType(mime: string, ext: string): string {
  const m = (mime || '').toLowerCase().trim();
  if (m === 'image/jpg') return 'image/jpeg';
  if (m === 'image/vnd.microsoft.icon') return 'image/x-icon';
  if (m && (BRANDING_ACCEPT_MIME as readonly string[]).includes(m)) return m === 'image/jpg' ? 'image/jpeg' : m;
  return EXT_TO_MIME[ext] || m;
}

export function isAllowedImageMime(mime: string): boolean {
  const m = mime.toLowerCase().trim();
  if (m === 'image/jpg') return true;
  return (BRANDING_ACCEPT_MIME as readonly string[]).includes(m);
}

export function isAllowedImageExt(ext: string): boolean {
  return (BRANDING_ACCEPT_EXT as readonly string[]).includes(ext.toLowerCase());
}

/** Valida MIME + extensión + tamaño. Devuelve mensaje en español o null si OK. */
export function validateBrandingFile(file: File): string | null {
  const ext = getFileExtension(file.name);
  if (!isAllowedImageExt(ext)) {
    return `Extensión no permitida (${ext || 'sin extensión'}). Use PNG, JPG, WebP, SVG, GIF, AVIF o ICO.`;
  }
  const mime = normalizeContentType(file.type, ext);
  if (!isAllowedImageMime(mime) && !isAllowedImageMime(file.type)) {
    // Algunos navegadores envían type vacío en SVG/ICO; confiar en extensión si MIME vacío.
    if (file.type && file.type !== 'application/octet-stream') {
      return `Tipo MIME no permitido (${file.type || 'desconocido'}). Use PNG, JPG, WebP, SVG, GIF, AVIF o ICO.`;
    }
  }
  if (file.size > BRANDING_MAX_BYTES) {
    const mb = (file.size / (1024 * 1024)).toFixed(1);
    return `El archivo pesa ${mb} MB. El límite es 2 MB por imagen.`;
  }
  if (file.size === 0) {
    return 'El archivo está vacío.';
  }
  return null;
}

export function validateHttpsImageUrl(raw: string): string | null {
  const url = raw.trim();
  if (!url) return 'Ingrese una URL https.';
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    return 'URL inválida.';
  }
  if (parsed.protocol !== 'https:') {
    return 'Solo se permiten URLs https (no http).';
  }
  return null;
}

/**
 * Sanitiza SVG: elimina script, event handlers on*, y href/xlink:href externos.
 * Devuelve un Blob image/svg+xml listo para subir.
 */
export function sanitizeSvgText(svgText: string): string {
  let out = svgText;
  // Quitar comentarios
  out = out.replace(/<!--[\s\S]*?-->/g, '');
  // Quitar <script>...</script> y <script .../>
  out = out.replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, '');
  out = out.replace(/<script\b[^>]*\/>/gi, '');
  // Quitar atributos on* (onclick, onload, etc.)
  out = out.replace(/\s+on[a-z]+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, '');
  // Quitar javascript: en href / xlink:href / src
  out = out.replace(
    /\s(href|xlink:href|src)\s*=\s*("\s*javascript:[^"]*"|'\s*javascript:[^']*'|javascript:[^\s>]+)/gi,
    '',
  );
  // Quitar href externos http(s) (dejar solo anclas # o rutas relativas locales sin protocolo)
  out = out.replace(
    /\s(href|xlink:href)\s*=\s*("https?:\/\/[^"]*"|'https?:\/\/[^']*'|https?:\/\/[^\s>]+)/gi,
    '',
  );
  // Quitar foreignObject (puede embeber HTML/JS)
  out = out.replace(/<foreignObject\b[^>]*>[\s\S]*?<\/foreignObject>/gi, '');
  return out;
}

export async function prepareImageFile(file: File): Promise<{ file: File; contentType: string }> {
  const ext = getFileExtension(file.name);
  const contentType = normalizeContentType(file.type || EXT_TO_MIME[ext] || 'application/octet-stream', ext);

  if (contentType === 'image/svg+xml' || ext === '.svg') {
    const text = await file.text();
    const clean = sanitizeSvgText(text);
    const blob = new Blob([clean], { type: 'image/svg+xml' });
    const next = new File([blob], file.name.replace(/[^\w.-]+/g, '_').slice(0, 80) || 'image.svg', {
      type: 'image/svg+xml',
      lastModified: Date.now(),
    });
    return { file: next, contentType: 'image/svg+xml' };
  }

  const safeName = file.name.replace(/[^\w.\-áéíóúñÁÉÍÓÚÑ ]+/g, '_').slice(0, 80) || `image${ext}`;
  if (safeName !== file.name || !file.type) {
    return {
      file: new File([file], safeName, { type: contentType, lastModified: file.lastModified }),
      contentType,
    };
  }
  return { file, contentType };
}

export function readImageDimensions(url: string): Promise<{ width: number; height: number }> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve({ width: img.naturalWidth, height: img.naturalHeight });
    img.onerror = () => reject(new Error('No se pudieron leer las dimensiones de la imagen.'));
    img.src = url;
  });
}

export function extFromContentType(contentType: string): string {
  switch (contentType) {
    case 'image/png':
      return 'png';
    case 'image/jpeg':
      return 'jpg';
    case 'image/webp':
      return 'webp';
    case 'image/svg+xml':
      return 'svg';
    case 'image/gif':
      return 'gif';
    case 'image/avif':
      return 'avif';
    case 'image/x-icon':
    case 'image/vnd.microsoft.icon':
      return 'ico';
    default:
      return 'bin';
  }
}

export function slugifyHospitalId(name: string): string {
  const base = name
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48);
  return base || 'hospital';
}

/** Favicon candidatos a partir de un dominio o URL de sitio. */
export function faviconCandidateUrls(input: string): string[] {
  let host = input.trim();
  try {
    if (host.startsWith('http://') || host.startsWith('https://')) {
      host = new URL(host).hostname;
    } else {
      host = host.replace(/^\/+|\/+$/g, '').split('/')[0];
    }
  } catch {
    host = host.replace(/^https?:\/\//, '').split('/')[0];
  }
  if (!host) return [];
  const encoded = encodeURIComponent(host);
  return [
    `https://${host}/favicon.ico`,
    `https://www.google.com/s2/favicons?domain=${encoded}&sz=128`,
  ];
}
