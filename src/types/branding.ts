/** Assets de marca e imágenes institucionales (Accesibilidad → Imágenes y marca). */

export type BrandingAssetKind = 'logo' | 'icon' | 'thumbnail';

export type BrandingPersistSource = 'cloud' | 'local' | 'url-ref';

export interface BrandingAsset {
  id: string;
  kind: BrandingAssetKind;
  /** Nombre de archivo original o derivado. */
  fileName: string;
  /** MIME validado (p. ej. image/png). */
  contentType: string;
  /** URL de descarga (Firebase, data URL local, o URL remota). */
  url: string;
  /** Ruta en Storage si se subió a la nube. */
  storagePath?: string;
  /** Texto alternativo (obligatorio para logos). */
  alt: string;
  width?: number;
  height?: number;
  sizeBytes?: number;
  /** Origen de persistencia para mostrar estado al usuario. */
  source: BrandingPersistSource;
  /** Si es referencia URL (CORS bloqueó la descarga). */
  remoteUrl?: string;
  createdAt: string;
  updatedAt: string;
}

export interface HospitalLogoEntry {
  /** Identificador de hospital/tenant (slug o uuid). */
  hospitalId: string;
  hospitalName: string;
  logo: BrandingAsset | null;
}

export interface BrandingCatalog {
  /** Logos por hospital (multi-inquilino; no hay hospitalId global en la app). */
  hospitalLogos: HospitalLogoEntry[];
  icons: BrandingAsset[];
  thumbnails: BrandingAsset[];
  updatedAt?: string;
}

export const EMPTY_BRANDING_CATALOG: BrandingCatalog = {
  hospitalLogos: [],
  icons: [],
  thumbnails: [],
};

export const BRANDING_MAX_BYTES = 2 * 1024 * 1024;

export const BRANDING_ACCEPT_MIME = [
  'image/png',
  'image/jpeg',
  'image/jpg',
  'image/webp',
  'image/svg+xml',
  'image/gif',
  'image/avif',
  'image/x-icon',
  'image/vnd.microsoft.icon',
] as const;

export const BRANDING_ACCEPT_EXT = [
  '.png',
  '.jpg',
  '.jpeg',
  '.webp',
  '.svg',
  '.gif',
  '.avif',
  '.ico',
] as const;

export const BRANDING_FILE_ACCEPT =
  'image/png,image/jpeg,image/webp,image/svg+xml,image/gif,image/avif,image/x-icon,.png,.jpg,.jpeg,.webp,.svg,.gif,.avif,.ico';
