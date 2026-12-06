import { idbGetSetting, idbSetSetting } from '../services/persistentSettingsService';
import { createTenantStorage, normalizeInstitutionId } from '../services/tenantStorage';

export const BOOT_BRANDING_STORAGE_KEY = 'mediswift_boot_branding_v1';
export const SESSION_TENANT_STORAGE_KEY = 'mediswift_session_tenant_id';
export const ACTIVE_TENANT_STORAGE_KEY = 'mediswift_active_tenant_id';
export const DOMAIN_MAP_STORAGE_PREFIX = 'ms:v2:domain_map:';

export const NEUTRAL_SHELL_SURFACES = {
  bgLight: '#F8FAFC',
  surfaceLight: '#FFFFFF',
  bgDark: '#090D16',
  surfaceDark: '#111827',
  surfaceAltLight: '#F1F5F9',
  surfaceAltDark: '#182234',
  borderLight: '#E2E8F0',
  borderDark: 'rgba(255, 255, 255, 0.09)',
  textLight: '#0F172A',
  textDark: '#F8FAFC',
  mutedLight: '#64748B',
  mutedDark: '#94A3B8',
} as const;

export interface ShellSurfaceInput {
  useCustomShellSurfaces?: boolean;
  bgLight?: string;
  surfaceLight?: string;
  bgDark?: string;
  surfaceDark?: string;
}

export interface ResolvedShellSurfaces {
  useCustomShellSurfaces: boolean;
  bgLight: string;
  surfaceLight: string;
  bgDark: string;
  surfaceDark: string;
}

/**
 * Política Híbrida Multi-Tenant ("Neutro Limpio en Primera Instancia"):
 * ignora superficies personalizadas o legadas (#060e18 / #0B1F3A / #F1F5F9)
 * salvo opt-in explícito `useCustomShellSurfaces === true`.
 */
export function resolveShellSurfaces(input?: ShellSurfaceInput | null): ResolvedShellSurfaces {
  const custom = input?.useCustomShellSurfaces === true;
  return {
    useCustomShellSurfaces: custom,
    bgLight: (custom && input?.bgLight) || NEUTRAL_SHELL_SURFACES.bgLight,
    surfaceLight: (custom && input?.surfaceLight) || NEUTRAL_SHELL_SURFACES.surfaceLight,
    bgDark: (custom && input?.bgDark) || NEUTRAL_SHELL_SURFACES.bgDark,
    surfaceDark: (custom && input?.surfaceDark) || NEUTRAL_SHELL_SURFACES.surfaceDark,
  };
}

export interface BootBrandingEntry {
  tenantId: string;
  logoUrl: string;
  faviconUrl?: string;
  appIconUrl?: string;
  appIcon192Url?: string;
  appIcon512Url?: string;
  appleTouchIconUrl?: string;
  isCustomLogo: boolean;
  displayName: string;
  shortName: string;
  tagline?: string;
  address?: string;
  phone?: string;
  clues?: string;
  primary: string;
  navy: string;
  accent: string;
  bgLight?: string;
  bgDark?: string;
  surfaceLight?: string;
  surfaceDark?: string;
  useCustomShellSurfaces?: boolean;
  mode?: 'light' | 'dark';
  hydrated: boolean;
  updatedAt: number;
}

function normalizeBootBrandingEntry(entry: BootBrandingEntry): BootBrandingEntry {
  const surfaces = resolveShellSurfaces(entry);
  return {
    ...entry,
    bgLight: surfaces.bgLight,
    surfaceLight: surfaces.surfaceLight,
    bgDark: surfaces.bgDark,
    surfaceDark: surfaces.surfaceDark,
    useCustomShellSurfaces: surfaces.useCustomShellSurfaces,
  };
}

export type BootBrandingMap = Record<string, BootBrandingEntry>;

export function normalizeSwiftTenantId(raw?: string | null): string {
  return normalizeInstitutionId(raw);
}

/** Normaliza un hostname para usarlo como llave de ruteo en `/domain_routes/{normalizedHostname}`. */
export function normalizeHostname(rawHost?: string | null): string {
  const clean = String(rawHost || '')
    .trim()
    .toLowerCase()
    .replace(/^https?:\/\//, '')
    .split('/')[0]
    .split('?')[0]
    .split('#')[0]
    .replace(/:\d+$/, '')
    .replace(/\.+$/, '');
  return clean.replace(/[^a-z0-9.-]/g, '');
}

/** Lee de forma síncrona la institución mapeada en caché local (`ms:v2:domain_map:${normalizedHostname}`). */
export function getCachedInstitutionForHostname(rawHost?: string | null): string | null {
  if (typeof window === 'undefined') return null;
  const host = normalizeHostname(rawHost ?? window.location.hostname);
  if (!host) return null;
  const isSharedDefaultHost =
    host === 'localhost' ||
    host === '127.0.0.1' ||
    host === 'mediswift-hospital.web.app' ||
    host === 'mediswift-hospital.firebaseapp.com' ||
    host === 'ache-swift.web.app' ||
    host === 'ache-swift.firebaseapp.com';
  if (isSharedDefaultHost) return null;
  try {
    const cached = window.localStorage.getItem(`${DOMAIN_MAP_STORAGE_PREFIX}${host}`);
    if (cached && cached.trim()) {
      const trimmed = cached.trim();
      if (trimmed.startsWith('{')) {
        const parsed = JSON.parse(trimmed) as { institutionId?: string; tenantId?: string };
        const id = parsed.institutionId || parsed.tenantId;
        return id ? normalizeSwiftTenantId(id) : null;
      }
      return normalizeSwiftTenantId(trimmed);
    }
  } catch {
    // ignore storage errors
  }
  return null;
}

/** Extrae el ID institucional si la URL corresponde a una ruta exclusiva `/c/{slug}`. */
export function getPathLockedTenantId(rawPathname?: string | null): string | null {
  if (typeof window === 'undefined' && !rawPathname) return null;
  try {
    const pathname = String(rawPathname ?? window.location.pathname ?? '');
    const match = pathname.match(/(?:^|\/)c\/([a-zA-Z0-9_-]+)(?:\/|$)/);
    if (match && match[1]) {
      return normalizeSwiftTenantId(decodeURIComponent(match[1]));
    }
  } catch {
    /* ignore invalid pathname */
  }
  return null;
}

/** Extrae el ID institucional si la URL trae parámetro explícito `?clinic=` / `?tenant=` / `?hospital=`. */
export function getQueryLockedTenantId(rawSearch?: string | null): string | null {
  if (typeof window === 'undefined' && !rawSearch) return null;
  try {
    const search = String(rawSearch ?? window.location.search ?? '');
    const params = new URLSearchParams(search);
    const val = params.get('tenant') || params.get('clinic') || params.get('hospital');
    if (val && val.trim()) {
      return normalizeSwiftTenantId(val.trim());
    }
  } catch {
    /* ignore invalid search params */
  }
  return null;
}

/** Retorna el ID institucional bloqueado por meta tag `<meta name="ms-locked-tenant">`, ruta exclusiva `/c/{slug}`, parámetro de clínica o dominio dedicado. */
export function getLockedOriginTenantId(): string | null {
  if (typeof window === 'undefined') return null;
  try {
    const metaEl = document.querySelector('meta[name="ms-locked-tenant"]') as HTMLMetaElement | null;
    if (metaEl?.content && metaEl.content.trim()) {
      return normalizeSwiftTenantId(metaEl.content.trim());
    }
    const fromPath = getPathLockedTenantId(window.location.pathname);
    if (fromPath) return fromPath;
    const fromQuery = getQueryLockedTenantId(window.location.search);
    if (fromQuery) return fromQuery;
    const fromDomain = getCachedInstitutionForHostname(window.location.hostname);
    if (fromDomain) return fromDomain;
  } catch {
    /* ignore locked origin resolution errors */
  }
  return null;
}

export function isOriginLockedToSingleTenant(): boolean {
  return Boolean(getLockedOriginTenantId());
}

/** Almacena en caché local el mapeo `ms:v2:domain_map:${normalizedHostname}` -> `{ institutionId, ... }`. */
export function cacheInstitutionForHostname(
  rawHost: string,
  institutionId: string,
  extra?: { primaryDomain?: string; status?: string; customBranding?: Record<string, unknown> | null },
): void {
  if (typeof window === 'undefined') return;
  const host = normalizeHostname(rawHost);
  if (!host || !institutionId) return;
  const normId = normalizeSwiftTenantId(institutionId);
  try {
    window.localStorage.setItem(
      `${DOMAIN_MAP_STORAGE_PREFIX}${host}`,
      JSON.stringify({
        institutionId: normId,
        tenantId: normId,
        primaryDomain: extra?.primaryDomain || host,
        status: extra?.status || 'active',
        ...(extra?.customBranding ? { customBranding: extra.customBranding } : {}),
      }),
    );
  } catch {
    // ignore storage errors
  }
}

export function isCustomHospitalLogoUrl(url?: string | null): boolean {
  if (!url) return false;
  const trimmed = String(url).trim();
  if (!trimmed) return false;
  if (
    trimmed === '/logo-mediswift.png' ||
    trimmed === './logo-mediswift.png' ||
    trimmed === '/mediswift-logo.png' ||
    trimmed === '/mediswift-logo-white.png' ||
    trimmed === '/mediswift-logo-dark.png' ||
    trimmed.includes('mediswift-logo') ||
    trimmed.includes('logo-medicaciudad')
  ) {
    return false;
  }
  return true;
}

export function resolveInitialSessionTenantId(): string {
  if (typeof window === 'undefined') return 'mediswift-flagship';
  try {
    // 1. Prioridad máxima: sitio dedicado bloqueado (<meta name="ms-locked-tenant"> o domain_map)
    const lockedTenant = getLockedOriginTenantId();
    if (lockedTenant) {
      try {
        sessionStorage.setItem(SESSION_TENANT_STORAGE_KEY, lockedTenant);
        localStorage.setItem(ACTIVE_TENANT_STORAGE_KEY, lockedTenant);
      } catch {
        /* ignore storage error */
      }
      return lockedTenant;
    }

    // 2. Parámetros explícitos de URL (?tenant=, ?clinic=, ?hospital=) en orígenes compartidos
    const params = new URLSearchParams(window.location.search);
    const fromUrl = params.get('tenant') || params.get('clinic') || params.get('hospital');
    if (fromUrl) {
      const normalized = normalizeSwiftTenantId(fromUrl);
      try {
        sessionStorage.setItem(SESSION_TENANT_STORAGE_KEY, normalized);
      } catch {
        /* ignore storage error */
      }
      return normalized;
    }

    // 3. Sesión aislada por pestaña
    const fromSession = sessionStorage.getItem(SESSION_TENANT_STORAGE_KEY);
    if (fromSession) {
      return normalizeSwiftTenantId(fromSession);
    }

    // 4. Persistencia local de estación
    const fromLocal = localStorage.getItem(ACTIVE_TENANT_STORAGE_KEY);
    if (fromLocal) {
      const normalized = normalizeSwiftTenantId(fromLocal);
      try {
        sessionStorage.setItem(SESSION_TENANT_STORAGE_KEY, normalized);
      } catch {
        /* ignore storage error */
      }
      return normalized;
    }
  } catch {
    /* ignore storage error */
  }
  return 'mediswift-flagship';
}

function readBootBrandingMap(): BootBrandingMap {
  if (typeof window === 'undefined') return {};
  try {
    const raw = localStorage.getItem(BOOT_BRANDING_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        return parsed as BootBrandingMap;
      }
    }
  } catch {
    /* ignore malformed boot map */
  }
  return {};
}

export function resolveBootBrandingSnapshot(rawTenantId?: string): BootBrandingEntry | null {
  if (typeof window === 'undefined') return null;
  const tenantId = normalizeSwiftTenantId(rawTenantId || resolveInitialSessionTenantId());

  // 0. Snapshot inyectado en el Edge por Cloudflare HTMLRewriter (`window.__MS_EDGE_BRANDING__`)
  try {
    const edgeWin = window as unknown as { __MS_EDGE_BRANDING__?: BootBrandingEntry & { institutionId?: string } };
    const edgeSnap = edgeWin.__MS_EDGE_BRANDING__;
    if (edgeSnap && normalizeSwiftTenantId(edgeSnap.tenantId || edgeSnap.institutionId) === tenantId) {
      return normalizeBootBrandingEntry(edgeSnap);
    }
  } catch {
    /* ignore edge branding error */
  }

  // 1. Snapshot particionado canónico `ms:v2:${tenantId}:boot_branding`
  const scopedStorage = createTenantStorage(tenantId);
  const scopedSnap = scopedStorage.getJSON<BootBrandingEntry>('boot_branding');
  if (scopedSnap) {
    return normalizeBootBrandingEntry(scopedSnap);
  }

  // 2. Mapa legado `mediswift_boot_branding_v1`
  const map = readBootBrandingMap();
  if (map[tenantId]) {
    return normalizeBootBrandingEntry(map[tenantId]);
  }

  // 3. Fallback síncrono desde capas particionadas / locales ya guardadas por la institución activa
  try {
    const designCfg =
      scopedStorage.getJSON<Record<string, unknown>>('config/design') ||
      scopedStorage.getJSON<Record<string, unknown>>('config_design');
    const opsCfg =
      scopedStorage.getJSON<Record<string, unknown>>('config/operations') ||
      scopedStorage.getJSON<Record<string, unknown>>('config_operations');
    const appCfg = scopedStorage.getJSON<Record<string, unknown>>('app_config');

    const uiPrefRaw =
      localStorage.getItem(`mediswift_user_ui_preferences:${tenantId}`) ||
      (tenantId === 'medicaciudad' ? localStorage.getItem('mediswift_user_ui_preferences') : null);
    const uiPref = appCfg || (uiPrefRaw ? (JSON.parse(uiPrefRaw) as Record<string, unknown>) : null);

    const printRaw = localStorage.getItem(`mediswift_print_config_${tenantId}`);
    const printCfg = printRaw ? (JSON.parse(printRaw) as Record<string, unknown>) : null;

    let fleetMatch: Record<string, unknown> | null = null;
    const fleetRaw = localStorage.getItem('mediswift_tenant_fleet_registry_v1');
    if (fleetRaw) {
      const arr = JSON.parse(fleetRaw);
      if (Array.isArray(arr)) {
        fleetMatch =
          (arr.find(
            (x) => x && normalizeSwiftTenantId(String(x.id || '')) === tenantId,
          ) as Record<string, unknown>) || null;
      }
    }

    let instMatch: Record<string, unknown> | null = null;
    const instRaw = localStorage.getItem('ache_swift_institutions_v1');
    if (instRaw) {
      const arr = JSON.parse(instRaw);
      if (Array.isArray(arr)) {
        instMatch =
          (arr.find(
            (x) => x && normalizeSwiftTenantId(String(x.id || '')) === tenantId,
          ) as Record<string, unknown>) || null;
      }
    }

    const candidateLogos = [
      typeof designCfg?.logoUrl === 'string' ? designCfg.logoUrl : '',
      typeof uiPref?.hospitalLogoUrl === 'string' ? uiPref.hospitalLogoUrl : '',
      typeof printCfg?.logoUrl === 'string' ? printCfg.logoUrl : '',
      typeof fleetMatch?.logoUrl === 'string' ? fleetMatch.logoUrl : '',
      typeof instMatch?.logoUrl === 'string' ? instMatch.logoUrl : '',
    ].map((s) => s.trim());

    const customLogo = candidateLogos.find((u) => isCustomHospitalLogoUrl(u)) || '';
    const displayName = String(
      designCfg?.displayName ||
        uiPref?.hospitalDisplayName ||
        printCfg?.institutionName ||
        fleetMatch?.name ||
        instMatch?.name ||
        (tenantId === 'mediswift-flagship' ? 'MediSwift Clinical Platform' : ''),
    ).trim();

    if (!customLogo && !designCfg && !uiPref && !printCfg && !fleetMatch && !instMatch) {
      return null;
    }

    const fleetTheme = (fleetMatch?.theme as Record<string, unknown>) || {};
    const primary = String(
      designCfg?.primary ||
        uiPref?.shellPrimary ||
        fleetTheme.primary ||
        instMatch?.primaryColor ||
        '#0B1F3A',
    );
    const navy = String(
      designCfg?.navy || uiPref?.shellNavy || fleetTheme.navy || primary || '#071527',
    );
    const accent = String(
      designCfg?.accent ||
        uiPref?.shellAccent ||
        fleetTheme.accent ||
        (tenantId === 'mediswift-flagship' ? '#8AC30E' : '#0284c7'),
    );

    const useCustomShellSurfaces =
      typeof designCfg?.useCustomShellSurfaces === 'boolean'
        ? designCfg.useCustomShellSurfaces
        : typeof uiPref?.useCustomShellSurfaces === 'boolean'
          ? uiPref.useCustomShellSurfaces
          : fleetTheme.useCustomShellSurfaces === true;

    const surfaces = resolveShellSurfaces({
      useCustomShellSurfaces,
      bgLight: String(designCfg?.bgLight || uiPref?.shellBgLight || fleetTheme.bgLight || ''),
      surfaceLight: String(designCfg?.surfaceLight || uiPref?.shellSurfaceLight || fleetTheme.surfaceLight || ''),
      bgDark: String(designCfg?.bgDark || uiPref?.shellBgDark || fleetTheme.bgDark || ''),
      surfaceDark: String(designCfg?.surfaceDark || uiPref?.shellSurfaceDark || fleetTheme.surfaceDark || ''),
    });

    return {
      tenantId,
      logoUrl: customLogo || (tenantId === 'mediswift-flagship' ? '/mediswift-logo.png' : ''),
      faviconUrl: String(
        designCfg?.faviconUrl || uiPref?.hospitalFaviconUrl || fleetMatch?.faviconUrl || instMatch?.faviconUrl || '',
      ).trim(),
      appIconUrl: String(
        designCfg?.appIconUrl || uiPref?.hospitalAppIconUrl || fleetMatch?.appIconUrl || instMatch?.appIconUrl || '',
      ).trim(),
      appIcon192Url: String(designCfg?.appIcon192Url || uiPref?.hospitalAppIcon192Url || fleetMatch?.appIcon192Url || '').trim(),
      appIcon512Url: String(designCfg?.appIcon512Url || uiPref?.hospitalAppIcon512Url || fleetMatch?.appIcon512Url || '').trim(),
      appleTouchIconUrl: String(designCfg?.appleTouchIconUrl || uiPref?.hospitalAppleTouchIconUrl || fleetMatch?.appleTouchIconUrl || '').trim(),
      isCustomLogo: Boolean(customLogo),
      displayName,
      shortName: String(
        designCfg?.shortName ||
          fleetMatch?.shortName ||
          displayName ||
          (tenantId === 'mediswift-flagship' ? 'MediSwift' : ''),
      ),
      tagline: String(
        designCfg?.tagline || uiPref?.hospitalTagline || fleetMatch?.tagline || instMatch?.tagline || '',
      ),
      address: String(
        opsCfg?.address ||
          uiPref?.hospitalAddress ||
          printCfg?.address ||
          fleetMatch?.address ||
          instMatch?.address ||
          '',
      ),
      phone: String(
        opsCfg?.phone ||
          uiPref?.hospitalPhone ||
          printCfg?.phone ||
          fleetMatch?.phone ||
          instMatch?.phone ||
          '',
      ),
      clues: String(
        opsCfg?.clues || uiPref?.hospitalClues || printCfg?.clues || fleetMatch?.clues || '',
      ),
      primary,
      navy,
      accent,
      bgLight: surfaces.bgLight,
      bgDark: surfaces.bgDark,
      surfaceLight: surfaces.surfaceLight,
      surfaceDark: surfaces.surfaceDark,
      useCustomShellSurfaces: surfaces.useCustomShellSurfaces,
      hydrated: Boolean(
        designCfg || uiPref || printCfg || customLogo || tenantId === 'mediswift-flagship',
      ),
      updatedAt: Date.now(),
    };
  } catch {
    return null;
  }
}

export function persistBootBrandingSnapshot(
  rawTenantId: string,
  partial: Partial<BootBrandingEntry>,
): BootBrandingEntry {
  const tenantId = normalizeSwiftTenantId(rawTenantId);
  const map = readBootBrandingMap();
  const prev = map[tenantId] || resolveBootBrandingSnapshot(tenantId);

  const rawLogo =
    partial.logoUrl !== undefined ? String(partial.logoUrl || '').trim() : prev?.logoUrl || '';
  const customLogo = isCustomHospitalLogoUrl(rawLogo)
    ? rawLogo
    : prev?.isCustomLogo && partial.logoUrl === undefined
      ? prev.logoUrl
      : '';

  const useCustomShellSurfaces =
    partial.useCustomShellSurfaces !== undefined
      ? partial.useCustomShellSurfaces === true
      : prev?.useCustomShellSurfaces === true;

  const surfaces = resolveShellSurfaces({
    useCustomShellSurfaces,
    bgLight: partial.bgLight || prev?.bgLight,
    surfaceLight: partial.surfaceLight || prev?.surfaceLight,
    bgDark: partial.bgDark || prev?.bgDark,
    surfaceDark: partial.surfaceDark || prev?.surfaceDark,
  });

  const entry: BootBrandingEntry = {
    tenantId,
    logoUrl: customLogo || (tenantId === 'mediswift-flagship' ? '/mediswift-logo.png' : ''),
    faviconUrl: partial.faviconUrl !== undefined ? String(partial.faviconUrl || '').trim() : prev?.faviconUrl || '',
    appIconUrl: partial.appIconUrl !== undefined ? String(partial.appIconUrl || '').trim() : prev?.appIconUrl || '',
    appIcon192Url: partial.appIcon192Url !== undefined ? String(partial.appIcon192Url || '').trim() : prev?.appIcon192Url || '',
    appIcon512Url: partial.appIcon512Url !== undefined ? String(partial.appIcon512Url || '').trim() : prev?.appIcon512Url || '',
    appleTouchIconUrl: partial.appleTouchIconUrl !== undefined ? String(partial.appleTouchIconUrl || '').trim() : prev?.appleTouchIconUrl || '',
    isCustomLogo: Boolean(customLogo),
    displayName:
      partial.displayName !== undefined
        ? partial.displayName
        : prev?.displayName || (tenantId === 'mediswift-flagship' ? 'MediSwift Clinical Platform' : ''),
    shortName:
      partial.shortName !== undefined
        ? partial.shortName
        : prev?.shortName || (tenantId === 'mediswift-flagship' ? 'MediSwift' : ''),
    tagline: partial.tagline !== undefined ? partial.tagline : prev?.tagline,
    address: partial.address !== undefined ? partial.address : prev?.address,
    phone: partial.phone !== undefined ? partial.phone : prev?.phone,
    clues: partial.clues !== undefined ? partial.clues : prev?.clues,
    primary: partial.primary || prev?.primary || '#0B1F3A',
    navy: partial.navy || prev?.navy || partial.primary || prev?.primary || '#071527',
    accent:
      partial.accent ||
      prev?.accent ||
      (tenantId === 'mediswift-flagship' ? '#8AC30E' : '#0284c7'),
    bgLight: surfaces.bgLight,
    bgDark: surfaces.bgDark,
    surfaceLight: surfaces.surfaceLight,
    surfaceDark: surfaces.surfaceDark,
    useCustomShellSurfaces: surfaces.useCustomShellSurfaces,
    mode: partial.mode || prev?.mode,
    hydrated: partial.hydrated !== undefined ? partial.hydrated : true,
    updatedAt: Date.now(),
  };

  const nextMap: BootBrandingMap = {
    ...map,
    [tenantId]: entry,
  };

  if (typeof window !== 'undefined') {
    const scopedStorage = createTenantStorage(tenantId);
    scopedStorage.setJSON('boot_branding', entry);
    void scopedStorage.idbSet('boot_branding', entry);

    try {
      localStorage.setItem(BOOT_BRANDING_STORAGE_KEY, JSON.stringify(nextMap));
    } catch {
      /* ignore localStorage quota error */
    }
    void idbSetSetting(BOOT_BRANDING_STORAGE_KEY, nextMap);
    try {
      window.dispatchEvent(new CustomEvent('mediswift_boot_branding_synced', { detail: entry }));
    } catch {
      /* ignore event dispatch error */
    }
  }

  return entry;
}

if (typeof window !== 'undefined') {
  const initialTenant = resolveInitialSessionTenantId();
  const scopedStorage = createTenantStorage(initialTenant);
  void scopedStorage.idbGet<BootBrandingEntry>('boot_branding').then((idbEntry) => {
    if (!idbEntry) return;
    if (!scopedStorage.getJSON<BootBrandingEntry>('boot_branding')) {
      const normalizedEntry = normalizeBootBrandingEntry(idbEntry);
      scopedStorage.setJSON('boot_branding', normalizedEntry);
      try {
        window.dispatchEvent(new CustomEvent('mediswift_boot_branding_synced', { detail: normalizedEntry }));
      } catch {
        /* ignore event dispatch error */
      }
    }
  });

  void idbGetSetting<BootBrandingMap>(BOOT_BRANDING_STORAGE_KEY).then((idbMap) => {
    if (!idbMap || typeof idbMap !== 'object') return;
    try {
      if (!localStorage.getItem(BOOT_BRANDING_STORAGE_KEY)) {
        localStorage.setItem(BOOT_BRANDING_STORAGE_KEY, JSON.stringify(idbMap));
        window.dispatchEvent(new CustomEvent('mediswift_boot_branding_synced'));
      }
    } catch {
      /* ignore storage/event error */
    }
  });
}
