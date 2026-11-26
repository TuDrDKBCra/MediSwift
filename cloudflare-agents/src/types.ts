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
