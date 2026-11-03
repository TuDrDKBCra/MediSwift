import { idbGetSetting, idbSetSetting } from '../services/persistentSettingsService';

export const BOOT_BRANDING_STORAGE_KEY = 'mediswift_boot_branding_v1';
export const SESSION_TENANT_STORAGE_KEY = 'mediswift_session_tenant_id';
export const ACTIVE_TENANT_STORAGE_KEY = 'mediswift_active_tenant_id';

export interface BootBrandingEntry {
  tenantId: string;
  logoUrl: string;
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
  mode?: 'light' | 'dark';
  hydrated: boolean;
  updatedAt: number;
}

export type BootBrandingMap = Record<string, BootBrandingEntry>;

export function normalizeSwiftTenantId(raw?: string | null): string {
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
    const params = new URLSearchParams(window.location.search);
    const fromUrl = params.get('tenant') || params.get('clinic') || params.get('hospital');
    if (fromUrl) {
      const normalized = normalizeSwiftTenantId(fromUrl);
      try {
        sessionStorage.setItem(SESSION_TENANT_STORAGE_KEY, normalized);
        localStorage.setItem(ACTIVE_TENANT_STORAGE_KEY, normalized);
      } catch {}
      return normalized;
    }
    const fromSession = sessionStorage.getItem(SESSION_TENANT_STORAGE_KEY);
    if (fromSession) {
      return normalizeSwiftTenantId(fromSession);
    }
    const fromLocal = localStorage.getItem(ACTIVE_TENANT_STORAGE_KEY);
    if (fromLocal) {
      const normalized = normalizeSwiftTenantId(fromLocal);
      try {
        sessionStorage.setItem(SESSION_TENANT_STORAGE_KEY, normalized);
      } catch {}
      return normalized;
    }
  } catch {}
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
  } catch {}
  return {};
}

export function resolveBootBrandingSnapshot(rawTenantId?: string): BootBrandingEntry | null {
  if (typeof window === 'undefined') return null;
  const tenantId = normalizeSwiftTenantId(rawTenantId || resolveInitialSessionTenantId());
  const map = readBootBrandingMap();
  if (map[tenantId]) {
    return map[tenantId];
  }

  // Fallback síncrono cruzando las capas locales ya guardadas por el hospital activo
  try {
    const uiPrefRaw =
      localStorage.getItem(`mediswift_user_ui_preferences:${tenantId}`) ||
      (tenantId === 'medicaciudad' ? localStorage.getItem('mediswift_user_ui_preferences') : null);
    const uiPref = uiPrefRaw ? (JSON.parse(uiPrefRaw) as Record<string, unknown>) : null;

    const printRaw = localStorage.getItem(`mediswift_print_config_${tenantId}`);
    const printCfg = printRaw ? (JSON.parse(printRaw) as Record<string, unknown>) : null;

    let fleetMatch: Record<string, unknown> | null = null;
    const fleetRaw = localStorage.getItem('mediswift_tenant_fleet_registry_v1');
    if (fleetRaw) {
      const arr = JSON.parse(fleetRaw);
      if (Array.isArray(arr)) {
        fleetMatch =
          (arr.find((x) => x && normalizeSwiftTenantId(String(x.id || '')) === tenantId) as Record<string, unknown>) ||
          null;
      }
    }

    let instMatch: Record<string, unknown> | null = null;
    const instRaw = localStorage.getItem('ache_swift_institutions_v1');
    if (instRaw) {
      const arr = JSON.parse(instRaw);
      if (Array.isArray(arr)) {
        instMatch =
          (arr.find((x) => x && normalizeSwiftTenantId(String(x.id || '')) === tenantId) as Record<string, unknown>) ||
          null;
      }
    }

    const candidateLogos = [
      typeof uiPref?.hospitalLogoUrl === 'string' ? uiPref.hospitalLogoUrl : '',
      typeof printCfg?.logoUrl === 'string' ? printCfg.logoUrl : '',
      typeof fleetMatch?.logoUrl === 'string' ? fleetMatch.logoUrl : '',
      typeof instMatch?.logoUrl === 'string' ? instMatch.logoUrl : '',
    ].map((s) => s.trim());

    const customLogo = candidateLogos.find((u) => isCustomHospitalLogoUrl(u)) || '';
    const displayName = String(
      uiPref?.hospitalDisplayName ||
        printCfg?.institutionName ||
        fleetMatch?.name ||
        instMatch?.name ||
        (tenantId === 'mediswift-flagship' ? 'MediSwift Clinical Platform' : ''),
    ).trim();

    if (!customLogo && !uiPref && !printCfg && !fleetMatch && !instMatch) {
      return null;
    }

    const fleetTheme = (fleetMatch?.theme as Record<string, unknown>) || {};
    const primary = String(uiPref?.shellPrimary || fleetTheme.primary || instMatch?.primaryColor || '#0B1F3A');
    const navy = String(uiPref?.shellNavy || fleetTheme.navy || primary || '#071527');
    const accent = String(
      uiPref?.shellAccent || fleetTheme.accent || (tenantId === 'mediswift-flagship' ? '#8AC30E' : '#0284c7'),
    );

    return {
      tenantId,
      logoUrl: customLogo || (tenantId === 'mediswift-flagship' ? '/mediswift-logo.png' : ''),
      isCustomLogo: Boolean(customLogo),
      displayName,
      shortName: String(fleetMatch?.shortName || displayName || 'MediSwift'),
      tagline: String(uiPref?.hospitalTagline || fleetMatch?.tagline || instMatch?.tagline || ''),
      address: String(uiPref?.hospitalAddress || printCfg?.address || fleetMatch?.address || instMatch?.address || ''),
      phone: String(uiPref?.hospitalPhone || printCfg?.phone || fleetMatch?.phone || instMatch?.phone || ''),
      clues: String(uiPref?.hospitalClues || printCfg?.clues || fleetMatch?.clues || ''),
      primary,
      navy,
      accent,
      bgLight: String(uiPref?.shellBgLight || fleetTheme.bgLight || '#F1F5F9'),
      bgDark: String(uiPref?.shellBgDark || fleetTheme.bgDark || '#060e18'),
      hydrated: Boolean(uiPref || printCfg || customLogo || tenantId === 'mediswift-flagship'),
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

  const rawLogo = partial.logoUrl !== undefined ? String(partial.logoUrl || '').trim() : prev?.logoUrl || '';
  const customLogo = isCustomHospitalLogoUrl(rawLogo)
    ? rawLogo
    : prev?.isCustomLogo && partial.logoUrl === undefined
      ? prev.logoUrl
      : '';

  const entry: BootBrandingEntry = {
    tenantId,
    logoUrl: customLogo || (tenantId === 'mediswift-flagship' ? '/mediswift-logo.png' : ''),
    isCustomLogo: Boolean(customLogo),
    displayName:
      partial.displayName !== undefined
        ? partial.displayName
        : prev?.displayName || (tenantId === 'mediswift-flagship' ? 'MediSwift Clinical Platform' : ''),
    shortName: partial.shortName !== undefined ? partial.shortName : prev?.shortName || 'MediSwift',
    tagline: partial.tagline !== undefined ? partial.tagline : prev?.tagline,
    address: partial.address !== undefined ? partial.address : prev?.address,
    phone: partial.phone !== undefined ? partial.phone : prev?.phone,
    clues: partial.clues !== undefined ? partial.clues : prev?.clues,
    primary: partial.primary || prev?.primary || '#0B1F3A',
    navy: partial.navy || prev?.navy || partial.primary || prev?.primary || '#071527',
    accent: partial.accent || prev?.accent || (tenantId === 'mediswift-flagship' ? '#8AC30E' : '#0284c7'),
    bgLight: partial.bgLight || prev?.bgLight || '#F1F5F9',
    bgDark: partial.bgDark || prev?.bgDark || '#060e18',
    mode: partial.mode || prev?.mode,
    hydrated: partial.hydrated !== undefined ? partial.hydrated : true,
    updatedAt: Date.now(),
  };

  const nextMap: BootBrandingMap = {
    ...map,
    [tenantId]: entry,
  };

  if (typeof window !== 'undefined') {
    try {
      localStorage.setItem(BOOT_BRANDING_STORAGE_KEY, JSON.stringify(nextMap));
    } catch {}
    void idbSetSetting(BOOT_BRANDING_STORAGE_KEY, nextMap);
    try {
      window.dispatchEvent(new CustomEvent('mediswift_boot_branding_synced', { detail: entry }));
    } catch {}
  }

  return entry;
}

if (typeof window !== 'undefined') {
  void idbGetSetting<BootBrandingMap>(BOOT_BRANDING_STORAGE_KEY).then((idbMap) => {
    if (!idbMap || typeof idbMap !== 'object') return;
    try {
      if (!localStorage.getItem(BOOT_BRANDING_STORAGE_KEY)) {
        localStorage.setItem(BOOT_BRANDING_STORAGE_KEY, JSON.stringify(idbMap));
        window.dispatchEvent(new CustomEvent('mediswift_boot_branding_synced'));
      }
    } catch {}
  });
}
