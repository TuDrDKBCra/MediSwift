import { normalizeSwiftTenantId } from './bootBrandingSync';
import type { DomainRouteRecord, TenantHostingConfig, TenantProfile } from '../types/tenant';

/** Normaliza un identificador de hospital a un slug válido de Firebase Hosting (máx 30 chars con prefijo ms-/as-). */
export function normalizeHostingSlug(rawId: string): string {
  const base = String(rawId || '')
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9-]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return (base || 'clinica').slice(0, 27);
}

/** Construye la configuración de hosting por defecto (o combinada) para un hospital dado. */
export function buildDefaultHostingConfig(
  tenantId: string,
  partial?: Partial<TenantHostingConfig> | null,
): TenantHostingConfig {
  const cleanId = normalizeSwiftTenantId(tenantId);
  const isFlagship = cleanId === 'mediswift-flagship';
  const slug = normalizeHostingSlug(cleanId);
  const defaultMsSite = isFlagship ? 'mediswift-hospital' : `ms-${slug}`.slice(0, 30);
  const defaultAsSite = isFlagship ? 'ache-swift' : `as-${slug}`.slice(0, 30);

  return {
    enabled: partial?.enabled ?? Boolean(partial?.customDomainMediSwift || partial?.customDomainAcheSwift || !isFlagship),
    siteIdMediSwift: normalizeHostingSlug(partial?.siteIdMediSwift || defaultMsSite).slice(0, 30),
    siteIdAcheSwift: normalizeHostingSlug(partial?.siteIdAcheSwift || defaultAsSite).slice(0, 30),
    ...(partial?.customDomainMediSwift ? { customDomainMediSwift: normalizeDomainInput(partial.customDomainMediSwift) } : {}),
    ...(partial?.customDomainAcheSwift ? { customDomainAcheSwift: normalizeDomainInput(partial.customDomainAcheSwift) } : {}),
    status: partial?.status || 'not_provisioned',
    ...(partial?.provisionedAt ? { provisionedAt: partial.provisionedAt } : {}),
    ...(partial?.lastDeployedAt ? { lastDeployedAt: partial.lastDeployedAt } : {}),
  };
}

/** Limpia un dominio ingresado (quita protocolo, rutas, espacios y pasa a minúsculas). */
export function normalizeDomainInput(raw: string): string {
  return String(raw || '')
    .trim()
    .toLowerCase()
    .replace(/^https?:\/\//, '')
    .split('/')[0]
    .split('?')[0]
    .split('#')[0]
    .replace(/:\d+$/, '')
    .replace(/\.+$/, '');
}

/** Valida que el texto corresponda a un hostname real (con al menos un punto y labels RFC válidos). */
export function isValidHostname(raw: string): boolean {
  const clean = normalizeDomainInput(raw);
  if (!clean || clean.length > 253) return false;
  return /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)+$/.test(clean);
}

/** Genera el comando CLI reproducible para aprovisionar y publicar los sitios independientes del hospital. */
export function buildProvisionCommand(tenant: Pick<TenantProfile, 'id' | 'name' | 'logoUrl' | 'hosting'>, deploy = true): string {
  const cleanId = normalizeSwiftTenantId(tenant.id);
  const hosting = buildDefaultHostingConfig(cleanId, tenant.hosting);
  const parts = [
    'node',
    'scripts/provision-hospital-site.mjs',
    `--id ${cleanId}`,
    `--name "${String(tenant.name || cleanId).replace(/"/g, '\\"')}"`,
  ];
  if (tenant.logoUrl && !tenant.logoUrl.startsWith('data:') && !tenant.logoUrl.includes('mediswift-logo')) {
    parts.push(`--logo "${tenant.logoUrl.replace(/"/g, '\\"')}"`);
  }
  if (hosting.customDomainMediSwift) {
    parts.push(`--domain-ms ${hosting.customDomainMediSwift}`);
  }
  if (hosting.customDomainAcheSwift) {
    parts.push(`--domain-as ${hosting.customDomainAcheSwift}`);
  }
  if (deploy) {
    parts.push('--deploy');
  }
  return parts.join(' ');
}

/** Construye el documento `/domain_routes/{hostname}` cumpliendo estrictamente con firestore.rules. */
export function buildDomainRoutePayload(
  rawHostname: string,
  tenant: Pick<TenantProfile, 'id' | 'name' | 'shortName' | 'tagline' | 'address' | 'phone' | 'clues' | 'logoUrl' | 'theme'>,
  opts?: {
    isPrimary?: boolean;
    status?: 'active' | 'disabled' | 'pending_dns';
    appTarget?: 'mediswift' | 'ache-swift';
    updatedBy?: string;
    primaryDomain?: string;
  },
): DomainRouteRecord & {
  tenantId: string;
  appTarget: 'mediswift' | 'ache-swift';
  customBranding: Record<string, unknown>;
} {
  const hostname = normalizeDomainInput(rawHostname);
  const institutionId = normalizeSwiftTenantId(tenant.id);
  const now = new Date().toISOString();
  const status: 'active' | 'disabled' | 'pending_dns' =
    opts?.status === 'disabled'
      ? 'disabled'
      : opts?.status === 'pending_dns'
        ? 'pending_dns'
        : 'active';

  return {
    hostname,
    institutionId,
    tenantId: institutionId,
    isPrimary: opts?.isPrimary ?? true,
    primaryDomain: opts?.primaryDomain || hostname,
    appTarget: opts?.appTarget || 'mediswift',
    status,
    customBranding: {
      tenantId: institutionId,
      displayName: tenant.name || '',
      shortName: tenant.shortName || tenant.name || '',
      tagline: tenant.tagline || '',
      logoUrl: tenant.logoUrl || '',
      isCustomLogo: Boolean(tenant.logoUrl && !tenant.logoUrl.includes('mediswift-logo')),
      primary: tenant.theme?.primary || '#0B2F64',
      navy: tenant.theme?.navy || tenant.theme?.primary || '#071527',
      accent: tenant.theme?.accent || '#0284c7',
      bgLight: tenant.theme?.bgLight || '#F1F5F9',
      bgDark: tenant.theme?.bgDark || '#060E18',
      address: tenant.address || '',
      phone: tenant.phone || '',
      clues: tenant.clues || '',
      hydrated: true,
      updatedAt: Date.now(),
    },
    createdAt: now,
    updatedAt: now,
    ...(opts?.updatedBy ? { updatedBy: opts.updatedBy } : {}),
  };
}
