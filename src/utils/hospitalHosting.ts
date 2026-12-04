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

export interface ExclusiveInstitutionUrls {
  institutionId: string;
  mediSwiftUrl: string;
  acheSwiftUrl: string;
  mode: 'custom_domain' | 'cloudflare_edge' | 'exclusive_path' | 'flagship_root';
  customDomainStatus: 'active' | 'pending_dns' | 'none';
  customDomainLabel: string;
  pendingCustomDomainMs?: string;
  pendingCustomDomainAs?: string;
}

/** Subdominios `.workers.dev` que cuentan con Worker Edge dedicado aprovisionado en Cloudflare. */
export const PROVISIONED_WORKERS_DEV_SLUGS = new Set<string>(['medicaciudad']);

export interface DnsVerificationResult {
  ok: boolean;
  hostname: string;
  records: string[];
  status: 'active' | 'nxdomain' | 'error';
  message: string;
}

/**
 * Consulta DNS-over-HTTPS de Cloudflare para comprobar si un dominio propio ya tiene registros A/CNAME activos.
 */
export async function verifyCustomDomainDns(rawHostname: string): Promise<DnsVerificationResult> {
  const hostname = normalizeDomainInput(rawHostname);
  if (!hostname || !isValidHostname(hostname)) {
    return {
      ok: false,
      hostname,
      records: [],
      status: 'error',
      message: 'Ingresa un dominio válido antes de verificar el DNS (ej. portal.tuhospital.com).',
    };
  }
  try {
    const res = await fetch(
      `https://cloudflare-dns.com/dns-query?name=${encodeURIComponent(hostname)}&type=A`,
      { headers: { Accept: 'application/dns-json' } },
    );
    if (!res.ok) {
      throw new Error(`HTTP ${res.status}`);
    }
    const data = (await res.json()) as {
      Status?: number;
      Answer?: Array<{ name?: string; type?: number; data?: string }>;
    };
    const answers = Array.isArray(data.Answer) ? data.Answer : [];
    const records = answers.map((a) => String(a.data || '').trim()).filter(Boolean);
    if (data.Status === 0 && records.length > 0) {
      return {
        ok: true,
        hostname,
        records,
        status: 'active',
        message: `DNS activo detectado para ${hostname} (${records.slice(0, 2).join(', ')}).`,
      };
    }
    return {
      ok: false,
      hostname,
      records: [],
      status: 'nxdomain',
      message: `${hostname} aún no tiene registros DNS activos (NXDOMAIN). Compra o agrega el dominio a Cloudflare para activarlo; mientras tanto tu subdominio de Cloudflare sigue funcionando.`,
    };
  } catch {
    return {
      ok: false,
      hostname,
      records: [],
      status: 'error',
      message: `No se pudo consultar el DNS de ${hostname}. Revisa tu conexión e intenta de nuevo.`,
    };
  }
}

/**
 * Resuelve los enlaces reales, vivos y 100% exclusivos de una institución.
 * Nunca devuelve subdominios `.web.app` ni `.workers.dev` no aprovisionados que mostrarían error.
 */
export function getInstitutionExclusiveUrls(
  tenantId: string,
  hosting?: Partial<TenantHostingConfig> | null,
  edgeBaseDomain?: string | null,
): ExclusiveInstitutionUrls {
  const cleanId = normalizeSwiftTenantId(tenantId || 'clinica');
  const isFlagship = cleanId === 'mediswift-flagship';
  const cleanEdgeDomain = String(edgeBaseDomain || '')
    .trim()
    .toLowerCase()
    .replace(/^https?:\/\//, '')
    .replace(/^\*\./, '')
    .replace(/\/.*$/, '');

  const isWorkersDevEdge = cleanEdgeDomain.endsWith('.workers.dev');
  const canUseEdgeForTenant =
    Boolean(cleanEdgeDomain) &&
    (!isWorkersDevEdge || (!isFlagship && PROVISIONED_WORKERS_DEV_SLUGS.has(cleanId)));

  const customMs = hosting?.customDomainMediSwift ? normalizeDomainInput(hosting.customDomainMediSwift) : '';
  const customAs = hosting?.customDomainAcheSwift ? normalizeDomainInput(hosting.customDomainAcheSwift) : '';
  const hasCustomDomains = Boolean(customMs || customAs);
  const isCustomActive = hosting?.status === 'active' && hasCustomDomains;

  const fallbackMs = canUseEdgeForTenant
    ? isFlagship
      ? `https://${cleanEdgeDomain}`
      : `https://${cleanId}.${cleanEdgeDomain}`
    : isFlagship
      ? 'https://mediswift-hospital.web.app'
      : `https://mediswift-hospital.web.app/c/${encodeURIComponent(cleanId)}`;

  const fallbackAs = canUseEdgeForTenant
    ? isFlagship
      ? `https://as.${cleanEdgeDomain}`
      : `https://as-${cleanId}.${cleanEdgeDomain}`
    : isFlagship
      ? 'https://ache-swift.web.app'
      : `https://ache-swift.web.app/c/${encodeURIComponent(cleanId)}`;

  const mediSwiftUrl = isCustomActive && customMs ? `https://${customMs}` : fallbackMs;
  const acheSwiftUrl = isCustomActive && customAs ? `https://${customAs}` : fallbackAs;

  const mode: ExclusiveInstitutionUrls['mode'] = isCustomActive
    ? 'custom_domain'
    : canUseEdgeForTenant
      ? 'cloudflare_edge'
      : isFlagship
        ? 'flagship_root'
        : 'exclusive_path';

  const customDomainStatus: ExclusiveInstitutionUrls['customDomainStatus'] = !hasCustomDomains
    ? 'none'
    : hosting?.status === 'active'
      ? 'active'
      : 'pending_dns';

  const customDomainLabel =
    customDomainStatus === 'active'
      ? 'Dominio propio activo'
      : customDomainStatus === 'pending_dns'
        ? canUseEdgeForTenant
          ? 'Subdominio Cloudflare activo (dominio propio pendiente de DNS)'
          : 'Dominio propio pendiente de DNS (URL exclusiva ya activa)'
        : canUseEdgeForTenant
          ? 'Subdominio Edge Cloudflare activo'
          : 'URL exclusiva activa al instante';

  return {
    institutionId: cleanId,
    mediSwiftUrl,
    acheSwiftUrl,
    mode,
    customDomainStatus,
    customDomainLabel,
    ...(customDomainStatus === 'pending_dns' && customMs ? { pendingCustomDomainMs: customMs } : {}),
    ...(customDomainStatus === 'pending_dns' && customAs ? { pendingCustomDomainAs: customAs } : {}),
  };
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
  tenant: Pick<
    TenantProfile,
    | 'id'
    | 'name'
    | 'shortName'
    | 'tagline'
    | 'address'
    | 'phone'
    | 'clues'
    | 'logoUrl'
    | 'faviconUrl'
    | 'appIconUrl'
    | 'appIcon192Url'
    | 'appIcon512Url'
    | 'appleTouchIconUrl'
    | 'theme'
  >,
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
      faviconUrl: tenant.faviconUrl || '',
      appIconUrl: tenant.appIconUrl || '',
      appIcon192Url: tenant.appIcon192Url || '',
      appIcon512Url: tenant.appIcon512Url || '',
      appleTouchIconUrl: tenant.appleTouchIconUrl || '',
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
