import type { AgentNamespace } from 'agents';
import type { ClinicAgent } from './agents/ClinicAgent';
import type { RegistryAgent } from './agents/RegistryAgent';

export interface Env {
  ClinicAgent: AgentNamespace<ClinicAgent>;
  RegistryAgent: AgentNamespace<RegistryAgent>;
  CLINIC_STORAGE?: R2Bucket;
  BASE_DOMAIN: string;
  ADMIN_SUBDOMAIN: string;
  MEDISWIFT_ORIGIN: string;
  ACHESWIFT_ORIGIN: string;
  FIREBASE_PROJECT_IDS: string;
}

export interface BootBrandingPayload {
  tenantId: string;
  institutionId: string;
  displayName: string;
  shortName: string;
  tagline?: string;
  logoUrl: string;
  isCustomLogo: boolean;
  primary: string;
  navy: string;
  accent: string;
  bgLight?: string;
  bgDark?: string;
  address?: string;
  phone?: string;
  clues?: string;
  hydrated: boolean;
  updatedAt: number;
}

export interface ClinicState {
  institutionId: string;
  design: Record<string, unknown>;
  operations: Record<string, unknown>;
  servicePricesVersion: number;
  catalogsVersion: number;
  activePatientsCount: number;
  updatedAt: string;
}

export interface RegistryInstitutionRecord {
  institutionId: string;
  name: string;
  shortName: string;
  tagline: string;
  logoUrl: string;
  primary: string;
  accent: string;
  customDomainMediSwift?: string;
  customDomainAcheSwift?: string;
  status: 'active' | 'disabled';
  updatedAt: string;
}

export interface VerifiedAuthClaims {
  uid: string;
  email?: string;
  isSuperAdmin: boolean;
  institutionId?: string;
}

export type StorageFolder = 'logos' | 'pdfs' | 'attachments' | 'backups';

export const ALLOWED_STORAGE_FOLDERS: readonly StorageFolder[] = [
  'logos',
  'pdfs',
  'attachments',
  'backups',
] as const;

export interface StorageFileRecord {
  key: string;
  folder: StorageFolder;
  filename: string;
  contentType: string;
  sizeBytes: number;
  uploadedBy: string;
  createdAt: number;
}

export interface ClinicalNoteRecord {
  id: string;
  patientId: string;
  docType: string;
  payload: unknown;
  status: 'open' | 'sealed';
  author: string;
  createdAt: number;
  sealedAt?: number;
}

export interface R2BackupResult {
  ok: boolean;
  key: string;
  exportedAt: string;
  institutionId: string;
  recordsCount: {
    configs: number;
    patients: number;
    notes: number;
    attachments: number;
  };
}

export function isAllowedStorageFolder(folder: string): folder is StorageFolder {
  return (ALLOWED_STORAGE_FOLDERS as readonly string[]).includes(folder);
}

export function sanitizeStorageFilename(filename: string): string {
  return filename
    .trim()
    .replace(/\.\./g, '')
    .replace(/[^a-zA-Z0-9._-]/g, '_');
}

export function getMimeTypeForFilename(filename: string): string {
  const ext = filename.split('.').pop()?.toLowerCase();
  switch (ext) {
    case 'pdf':
      return 'application/pdf';
    case 'png':
      return 'image/png';
    case 'jpg':
    case 'jpeg':
      return 'image/jpeg';
    case 'svg':
      return 'image/svg+xml';
    case 'webp':
      return 'image/webp';
    case 'json':
      return 'application/json';
    case 'txt':
      return 'text/plain';
    case 'csv':
      return 'text/csv';
    case 'doc':
    case 'docx':
      return 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';
    default:
      return 'application/octet-stream';
  }
}

export function normalizeTenantSlug(raw?: string | null): string {
  const clean = String(raw || '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_-]/g, '');
  if (!clean || clean === 'mediswift' || clean === 'mediswift-general' || clean === 'mediswift-flagship') {
    return 'mediswift-flagship';
  }
  if (clean === 'medicaciudad' || clean === 'medica-ciudad' || clean === 'medica-de-la-ciudad') {
    return 'medicaciudad';
  }
  return clean;
}
