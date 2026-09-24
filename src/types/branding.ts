/** Assets de marca e imágenes institucionales (Marca del hospital). */

export type BrandingAssetKind = 'logo' | 'icon' | 'thumbnail';

/** cloud = Storage+Firestore; url-ref = https reference; local = pending queue (not in Firestore). */
export type BrandingPersistSource = 'cloud' | 'local' | 'url-ref';

export interface BrandingAsset {
  id: string;
  kind: BrandingAssetKind;
  fileName: string;
  contentType: string;
  /** Download URL (https) or data URL only while pending locally. */
  url: string;
  storagePath?: string;
  alt: string;
  width?: number;
  height?: number;
  sizeBytes?: number;
  source: BrandingPersistSource;
  /** True while waiting to upload to Storage (never written to Firestore). */
  pendingUpload?: boolean;
  remoteUrl?: string;
  createdAt: string;
  updatedAt: string;
}

export interface HospitalLogoEntry {
  hospitalId: string;
  hospitalName: string;
  logo: BrandingAsset | null;
}

export interface BrandingCatalog {
  hospitalLogos: HospitalLogoEntry[];
  icons: BrandingAsset[];
  thumbnails: BrandingAsset[];
  updatedAt?: string;
}

/** Queued local file awaiting Storage upload (IndexedDB / localStorage). */
export interface PendingBrandingItem {
  id: string;
  kind: BrandingAssetKind;
  hospitalId?: string;
  hospitalName?: string;
  fileName: string;
  contentType: string;
  alt: string;
  /** Preferred in IndexedDB — used with URL.createObjectURL for previews. */
  blob?: Blob;
  /** localStorage fallback / legacy rows (never written to Firestore). */
  dataUrl?: string;
  width?: number;
  height?: number;
  sizeBytes?: number;
  createdAt: string;
  replacesStoragePath?: string;
  replacesAssetId?: string;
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

/** Only administradora may write Storage branding path. */
export function canEditHospitalBranding(role: string | null | undefined): boolean {
  return role === 'administradora';
}
