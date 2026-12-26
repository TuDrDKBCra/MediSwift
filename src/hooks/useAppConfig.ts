import { createContext, useContext, useEffect, useState, useMemo, useRef } from 'react';
import { doc, setDoc } from 'firebase/firestore';
import { setRoleModuleOverlay, type RoleModuleMap } from '../constants/permissions';
import type { AppSection } from '../constants/navigation';
import type { UserRole } from '../types/auth';
import { ACCESSIBILITY_FONT_OPTIONS } from '../types/accessibility';
import { tenantService } from '../services/tenantService';
import { normalizeSwiftTenantId, resolveShellSurfaces } from '../utils/bootBrandingSync';
import { createTenantStorage } from '../services/tenantStorage';
import { tenantDatabaseBridge } from '../services/tenantDatabaseBridge';
import { injectDesignTokensToDOM } from '../contexts/DesignTokenProvider';
import { stripUndefined } from '../utils/firestore';

export type ThemePreset =
  | 'classic'
  | 'clinical'
  | 'pediatric'
  | 'ocean'
  | 'midnight'
  | 'rose'
  | 'forest'
  | 'graphite'
  | 'amber'
  | 'cyan'
  | 'lavender'
  | 'coral';

export type FontFamily =
  | 'plus-jakarta'
  | 'ibm-plex'
  | 'inter'
  | 'roboto'
  | 'nunito'
  | 'atkinson'
  | 'source-sans'
  | 'open-sans'
  | 'lato'
  | 'manrope'
  | 'dm-sans'
  | 'jetbrains';

export type IconWeight = 'light' | 'regular' | 'bold' | 'heavy';
export type IconStyle = 'outline' | 'soft' | 'solid' | 'minimal';

export type DefaultLanding = 'inicio' | 'urgencias';

export interface AppConfig {
  themePreset: ThemePreset;
  fontFamily: FontFamily;
  iconWeight: IconWeight;
  iconStyle: IconStyle;
  animationsEnabled: boolean;
  uiScale: number;
  /** Ancho de la barra lateral izquierda en escritorio (px, 220 - 380) */
  sidebarWidthPx: number;
  /** Altura del logotipo institucional en la barra lateral izquierda (px, 32 - 96) */
  sidebarLogoHeightPx: number;
  /** Configuración general de la app e identidad institucional */
  hospitalDisplayName: string;
  hospitalTagline: string;
  hospitalAddress: string;
  hospitalPhone: string;
  hospitalLocation: string;
  hospitalLogoUrl: string;
  hospitalFaviconUrl?: string;
  hospitalAppIconUrl?: string;
  hospitalAppIcon192Url?: string;
  hospitalAppIcon512Url?: string;
  hospitalAppleTouchIconUrl?: string;
  hospitalClues?: string;
  hospitalOid?: string;
  hospitalLicenciaSanitaria?: string;
  hospitalResponsableSanitario?: string;
  hospitalCedulaResponsable?: string;
  hospitalRfc?: string;
  /** Campos específicos para clínicas arrendadas / sedes externas */
  hospitalRazonSocial?: string;
  hospitalEmail?: string;
  hospitalEmergencyPhone?: string;
  recipeFolioPrefix?: string;
  /** Interruptor para asignar folio/expediente automáticamente al agregar pacientes (apagado por defecto) */
  autoFolioEnabled?: boolean;
  /** Prefijo personalizado para foliado automático de pacientes */
  autoFolioPrefix?: string;
  hospitalRentNotice?: string;
  defaultLanding: DefaultLanding;
  showPatientCounter: boolean;
  compactHeader: boolean;
  soundNotifications: boolean;
  autoLockReminders: boolean;
  enableVisualInspector: boolean;
  /** Hex del chrome. Vacío = el preset o el hospital activo manda. La hoja clínica no usa estos colores. */
  shellPrimary: string;
  shellNavy: string;
  shellAccent: string;
  shellBgLight: string;
  shellBgDark: string;
  shellSurfaceLight: string;
  shellSurfaceDark: string;
  useCustomShellSurfaces: boolean;
  hospitalContrast: 'standard' | 'high';
  /** Si viene vacío, cada rol usa el menú de fábrica. */
  roleModules: RoleModuleMap;
}

export const THEME_PRESET_PALETTES: Record<
  ThemePreset,
  {
    primary: string;
    navy: string;
    accent: string;
    bgLight: string;
    bgDark: string;
    surfaceLight: string;
    surfaceDark: string;
  }
> = {
  classic: {
    primary: '#0B1F3A',
    navy: '#071527',
    accent: '#0369a1',
    bgLight: '#F8FAFC',
    bgDark: '#090D16',
    surfaceLight: '#FFFFFF',
    surfaceDark: '#111827',
  },
  clinical: {
    primary: '#0B1F3A',
    navy: '#071527',
    accent: '#0284c7',
    bgLight: '#F8FAFC',
    bgDark: '#090D16',
    surfaceLight: '#FFFFFF',
    surfaceDark: '#111827',
  },
  pediatric: {
    primary: '#0B2F64',
    navy: '#071527',
    accent: '#8AC30E',
    bgLight: '#F8FAFC',
    bgDark: '#090D16',
    surfaceLight: '#FFFFFF',
    surfaceDark: '#111827',
  },
  ocean: {
    primary: '#0f4c81',
    navy: '#082f49',
    accent: '#0ea5e9',
    bgLight: '#F8FAFC',
    bgDark: '#090D16',
    surfaceLight: '#FFFFFF',
    surfaceDark: '#111827',
  },
  midnight: {
    primary: '#1e293b',
    navy: '#0f172a',
    accent: '#38bdf8',
    bgLight: '#F8FAFC',
    bgDark: '#090D16',
    surfaceLight: '#FFFFFF',
    surfaceDark: '#111827',
  },
  rose: {
    primary: '#541220',
    navy: '#310a12',
    accent: '#E11D48',
    bgLight: '#F8FAFC',
    bgDark: '#090D16',
    surfaceLight: '#FFFFFF',
    surfaceDark: '#111827',
  },
  forest: {
    primary: '#064e3b',
    navy: '#022c22',
    accent: '#10b981',
    bgLight: '#F8FAFC',
    bgDark: '#090D16',
    surfaceLight: '#FFFFFF',
    surfaceDark: '#111827',
  },
  graphite: {
    primary: '#27272a',
    navy: '#18181b',
    accent: '#6366f1',
    bgLight: '#F8FAFC',
    bgDark: '#090D16',
    surfaceLight: '#FFFFFF',
    surfaceDark: '#111827',
  },
  amber: {
    primary: '#78350f',
    navy: '#451a03',
    accent: '#d97706',
    bgLight: '#F8FAFC',
    bgDark: '#090D16',
    surfaceLight: '#FFFFFF',
    surfaceDark: '#111827',
  },
  cyan: {
    primary: '#155e75',
    navy: '#083344',
    accent: '#06b6d4',
    bgLight: '#F8FAFC',
    bgDark: '#090D16',
    surfaceLight: '#FFFFFF',
    surfaceDark: '#111827',
  },
  lavender: {
    primary: '#4c1d95',
    navy: '#2e1065',
    accent: '#8b5cf6',
    bgLight: '#F8FAFC',
    bgDark: '#090D16',
    surfaceLight: '#FFFFFF',
    surfaceDark: '#111827',
  },
  coral: {
    primary: '#7c2d12',
    navy: '#431407',
    accent: '#f97316',
    bgLight: '#F8FAFC',
    bgDark: '#090D16',
    surfaceLight: '#FFFFFF',
    surfaceDark: '#111827',
  },
};

export const DEFAULT_CONFIG: AppConfig = {
  themePreset: 'clinical',
  fontFamily: 'plus-jakarta',
  iconWeight: 'regular',
  iconStyle: 'outline',
  animationsEnabled: true,
  uiScale: 1.0,
  sidebarWidthPx: 268,
  sidebarLogoHeightPx: 52,
  hospitalDisplayName: '',
  hospitalTagline: '',
  hospitalAddress: '',
  hospitalPhone: '',
  hospitalLocation: '',
  hospitalLogoUrl: '',
  hospitalFaviconUrl: '',
  hospitalAppIconUrl: '',
  hospitalAppIcon192Url: '',
  hospitalAppIcon512Url: '',
  hospitalAppleTouchIconUrl: '',
  hospitalClues: '',
  hospitalOid: '',
  hospitalLicenciaSanitaria: '',
  hospitalResponsableSanitario: '',
  hospitalCedulaResponsable: '',
  hospitalRfc: '',
  hospitalRazonSocial: '',
  hospitalEmail: '',
  hospitalEmergencyPhone: '',
  recipeFolioPrefix: '',
  autoFolioEnabled: false,
  autoFolioPrefix: '',
  hospitalRentNotice: '',
  defaultLanding: 'inicio',
  showPatientCounter: true,
  compactHeader: false,
  soundNotifications: false,
  autoLockReminders: true,
  enableVisualInspector: false,
  shellPrimary: '',
  shellNavy: '',
  shellAccent: '',
  shellBgLight: '',
  shellBgDark: '',
  shellSurfaceLight: '',
  shellSurfaceDark: '',
  useCustomShellSurfaces: false,
  hospitalContrast: 'standard',
  roleModules: {},
};

const FAKE_SAMPLE_VALUES = new Set([
  'MSW-CORP-001',
  'BCMS00042',
  '26-AM-01-001-0002',
  'Responsable Sanitario',
  'MSW230101ABC',
  '2.16.840.1.113883.3.215.100',
  '2.16.840.1.113883.3.215.1',
]);

export function sanitizeHospitalField(val: unknown): string {
  if (typeof val !== 'string') return '';
  const trimmed = val.trim();
  if (FAKE_SAMPLE_VALUES.has(trimmed)) return '';
  return trimmed;
}

export function getDefaultConfigForTenant(tenantId?: string): AppConfig {
  const activeTenant = tenantService.getActiveTenant();
  const targetId = normalizeSwiftTenantId(tenantId || activeTenant.id);
  const tenant =
    tenantService.getRegistry().find((t) => t.id === targetId || normalizeSwiftTenantId(t.id) === targetId) || activeTenant;

  const sanitizeLegacy = (str: string | undefined): string => sanitizeHospitalField(str);

  return {
    ...DEFAULT_CONFIG,
    fontFamily: (tenant.theme.fontFamily as FontFamily) || DEFAULT_CONFIG.fontFamily,
    hospitalDisplayName: sanitizeLegacy(tenant.name),
    hospitalTagline: sanitizeLegacy(tenant.tagline),
    hospitalAddress: sanitizeLegacy(tenant.address),
    hospitalPhone: sanitizeLegacy(tenant.phone),
    hospitalLocation: sanitizeLegacy(tenant.location),
    hospitalLogoUrl:
      tenant.logoUrl && tenant.logoUrl !== '/logo-mediswift.png' && tenant.logoUrl !== '/mediswift-logo.png'
        ? tenant.logoUrl
        : '',
    hospitalFaviconUrl: tenant.faviconUrl || '',
    hospitalAppIconUrl: tenant.appIconUrl || '',
    hospitalAppIcon192Url: tenant.appIcon192Url || '',
    hospitalAppIcon512Url: tenant.appIcon512Url || '',
    hospitalAppleTouchIconUrl: tenant.appleTouchIconUrl || '',
    hospitalClues: sanitizeLegacy(tenant.clues),
    hospitalOid: sanitizeLegacy(tenant.oid),
    hospitalLicenciaSanitaria: sanitizeLegacy(tenant.licenciaSanitaria),
    hospitalResponsableSanitario: sanitizeLegacy(tenant.responsableSanitario),
    hospitalCedulaResponsable: sanitizeLegacy(tenant.cedulaResponsable),
    hospitalRfc: sanitizeLegacy(tenant.rfc),
    hospitalRazonSocial: sanitizeLegacy(tenant.razonSocial),
    hospitalEmail: sanitizeLegacy(tenant.emailContacto),
    hospitalEmergencyPhone: sanitizeLegacy(tenant.emergencyPhone),
    recipeFolioPrefix: sanitizeLegacy(tenant.folioPrefix),
    hospitalRentNotice: sanitizeLegacy(tenant.rentNotice),
    shellPrimary: tenant.theme.primary || '',
    shellNavy: tenant.theme.navy || '',
    shellAccent: tenant.theme.accent || '',
    shellBgLight: tenant.theme.bgLight || '',
    shellBgDark: tenant.theme.bgDark || '',
    shellSurfaceLight: tenant.theme.surfaceLight || '',
    shellSurfaceDark: tenant.theme.surfaceDark || '',
    useCustomShellSurfaces: tenant.theme.useCustomShellSurfaces === true,
    hospitalContrast: tenant.theme.contrast || 'standard',
  };
}

const PRESETS: ThemePreset[] = [
  'classic',
  'clinical',
  'pediatric',
  'ocean',
  'midnight',
  'rose',
  'forest',
  'graphite',
  'amber',
  'cyan',
  'lavender',
  'coral',
];
const FONTS: FontFamily[] = [
  'plus-jakarta',
  'ibm-plex',
  'inter',
  'roboto',
  'nunito',
  'atkinson',
  'source-sans',
  'open-sans',
  'lato',
  'manrope',
  'dm-sans',
  'jetbrains',
];
const WEIGHTS: IconWeight[] = ['light', 'regular', 'bold', 'heavy'];
const STYLES: IconStyle[] = ['outline', 'soft', 'solid', 'minimal'];
const LANDINGS: DefaultLanding[] = ['inicio', 'urgencias'];
const ROLES: UserRole[] = [
  'recepcionista',
  'coordinadora_seguros',
  'medico',
  'farmacia',
  'laboratorio',
  'imagenologia',
  'enfermeria',
  'director',
  'administradora',
  'cirujano',
  'especialista',
];
const MODULE_IDS: AppSection[] = [
  'inicio',
  'agenda',
  'urgencias',
  'pacientes',
  'farmacia',
  'compras',
  'laboratorio',
  'imagenologia',
  'aseguradoras',
  'comunicacion',
  'reportes',
];

function normalizeHex(value: unknown): string {
  if (typeof value !== 'string') return '';
  const hex = value.trim();
  return /^#[0-9a-fA-F]{6}$/.test(hex) ? hex : '';
}

function normalizeRoleModules(raw: unknown): RoleModuleMap {
  if (!raw || typeof raw !== 'object') return {};
  const out: RoleModuleMap = {};
  for (const role of ROLES) {
    const list = (raw as Record<string, unknown>)[role];
    if (!Array.isArray(list)) continue;
    const sections = list.filter((item): item is AppSection => MODULE_IDS.includes(item as AppSection));
    out[role] = sections;
  }
  return out;
}

export function normalizeAppConfig(
  raw: Partial<AppConfig> | undefined | null,
  tenantId?: string,
): AppConfig {
  const baseDefaults = getDefaultConfigForTenant(tenantId);
  const themePreset = PRESETS.includes(raw?.themePreset as ThemePreset)
    ? (raw!.themePreset as ThemePreset)
    : baseDefaults.themePreset;
  const fontFamily = FONTS.includes(raw?.fontFamily as FontFamily)
    ? (raw!.fontFamily as FontFamily)
    : baseDefaults.fontFamily;
  const iconWeight = WEIGHTS.includes(raw?.iconWeight as IconWeight)
    ? (raw!.iconWeight as IconWeight)
    : baseDefaults.iconWeight;
  const iconStyle = STYLES.includes(raw?.iconStyle as IconStyle)
    ? (raw!.iconStyle as IconStyle)
    : baseDefaults.iconStyle;
  const uiScale =
    typeof raw?.uiScale === 'number' && raw.uiScale >= 0.8 && raw.uiScale <= 1.5
      ? raw.uiScale
      : baseDefaults.uiScale;
  const sidebarWidthPx =
    typeof raw?.sidebarWidthPx === 'number' && Number.isFinite(raw.sidebarWidthPx)
      ? Math.min(Math.max(Math.round(raw.sidebarWidthPx), 220), 380)
      : baseDefaults.sidebarWidthPx;
  const sidebarLogoHeightPx =
    typeof raw?.sidebarLogoHeightPx === 'number' && Number.isFinite(raw.sidebarLogoHeightPx)
      ? Math.min(Math.max(Math.round(raw.sidebarLogoHeightPx), 32), 96)
      : baseDefaults.sidebarLogoHeightPx;
  const defaultLanding = LANDINGS.includes(raw?.defaultLanding as DefaultLanding)
    ? (raw!.defaultLanding as DefaultLanding)
    : baseDefaults.defaultLanding;
  const sanitizeVal = (val: unknown): string => sanitizeHospitalField(val);

  const hospitalDisplayName =
    raw?.hospitalDisplayName !== undefined
      ? sanitizeVal(raw.hospitalDisplayName)
      : baseDefaults.hospitalDisplayName;
  const hospitalTagline =
    raw?.hospitalTagline !== undefined
      ? sanitizeVal(raw.hospitalTagline)
      : baseDefaults.hospitalTagline;
  const hospitalAddress =
    raw?.hospitalAddress !== undefined
      ? sanitizeVal(raw.hospitalAddress)
      : baseDefaults.hospitalAddress;
  const hospitalPhone =
    raw?.hospitalPhone !== undefined
      ? sanitizeVal(raw.hospitalPhone)
      : baseDefaults.hospitalPhone;
  const hospitalLocation =
    raw?.hospitalLocation !== undefined
      ? sanitizeVal(raw.hospitalLocation)
      : baseDefaults.hospitalLocation;
  const hospitalLogoUrl =
    raw?.hospitalLogoUrl !== undefined
      ? (typeof raw.hospitalLogoUrl === 'string' ? raw.hospitalLogoUrl.trim() : '')
      : baseDefaults.hospitalLogoUrl;
  const hospitalFaviconUrl =
    raw?.hospitalFaviconUrl !== undefined
      ? (typeof raw.hospitalFaviconUrl === 'string' ? raw.hospitalFaviconUrl.trim() : '')
      : (baseDefaults.hospitalFaviconUrl || '');
  const hospitalAppIconUrl =
    raw?.hospitalAppIconUrl !== undefined
      ? (typeof raw.hospitalAppIconUrl === 'string' ? raw.hospitalAppIconUrl.trim() : '')
      : (baseDefaults.hospitalAppIconUrl || '');
  const hospitalAppIcon192Url =
    raw?.hospitalAppIcon192Url !== undefined
      ? (typeof raw.hospitalAppIcon192Url === 'string' ? raw.hospitalAppIcon192Url.trim() : '')
      : (baseDefaults.hospitalAppIcon192Url || '');
  const hospitalAppIcon512Url =
    raw?.hospitalAppIcon512Url !== undefined
      ? (typeof raw.hospitalAppIcon512Url === 'string' ? raw.hospitalAppIcon512Url.trim() : '')
      : (baseDefaults.hospitalAppIcon512Url || '');
  const hospitalAppleTouchIconUrl =
    raw?.hospitalAppleTouchIconUrl !== undefined
      ? (typeof raw.hospitalAppleTouchIconUrl === 'string' ? raw.hospitalAppleTouchIconUrl.trim() : '')
      : (baseDefaults.hospitalAppleTouchIconUrl || '');
  const hospitalClues =
    raw?.hospitalClues !== undefined
      ? sanitizeVal(raw.hospitalClues)
      : baseDefaults.hospitalClues;
  const hospitalOid =
    raw?.hospitalOid !== undefined
      ? sanitizeVal(raw.hospitalOid)
      : baseDefaults.hospitalOid;
  const hospitalLicenciaSanitaria =
    raw?.hospitalLicenciaSanitaria !== undefined
      ? sanitizeVal(raw.hospitalLicenciaSanitaria)
      : baseDefaults.hospitalLicenciaSanitaria;
  const hospitalResponsableSanitario =
    raw?.hospitalResponsableSanitario !== undefined
      ? sanitizeVal(raw.hospitalResponsableSanitario)
      : baseDefaults.hospitalResponsableSanitario;
  const hospitalCedulaResponsable =
    raw?.hospitalCedulaResponsable !== undefined
      ? sanitizeVal(raw.hospitalCedulaResponsable)
      : baseDefaults.hospitalCedulaResponsable;
  const hospitalRfc =
    raw?.hospitalRfc !== undefined
      ? sanitizeVal(raw.hospitalRfc)
      : baseDefaults.hospitalRfc;
  const hospitalRazonSocial =
    raw?.hospitalRazonSocial !== undefined
      ? sanitizeVal(raw.hospitalRazonSocial)
      : baseDefaults.hospitalRazonSocial;
  const hospitalEmail =
    raw?.hospitalEmail !== undefined
      ? sanitizeVal(raw.hospitalEmail)
      : baseDefaults.hospitalEmail;
  const hospitalEmergencyPhone =
    raw?.hospitalEmergencyPhone !== undefined
      ? sanitizeVal(raw.hospitalEmergencyPhone)
      : baseDefaults.hospitalEmergencyPhone;
  const recipeFolioPrefix =
    raw?.recipeFolioPrefix !== undefined
      ? sanitizeVal(raw.recipeFolioPrefix)
      : baseDefaults.recipeFolioPrefix;
  const hospitalRentNotice =
    raw?.hospitalRentNotice !== undefined
      ? sanitizeVal(raw.hospitalRentNotice)
      : baseDefaults.hospitalRentNotice;

  return {
    themePreset,
    fontFamily,
    iconWeight,
    iconStyle,
    animationsEnabled: raw?.animationsEnabled !== false,
    uiScale,
    sidebarWidthPx,
    sidebarLogoHeightPx,
    hospitalDisplayName,
    hospitalTagline,
    hospitalAddress,
    hospitalPhone,
    hospitalLocation,
    hospitalLogoUrl,
    hospitalFaviconUrl,
    hospitalAppIconUrl,
    hospitalAppIcon192Url,
    hospitalAppIcon512Url,
    hospitalAppleTouchIconUrl,
    hospitalClues,
    hospitalOid,
    hospitalLicenciaSanitaria,
    hospitalResponsableSanitario,
    hospitalCedulaResponsable,
    hospitalRfc,
    hospitalRazonSocial,
    hospitalEmail,
    hospitalEmergencyPhone,
    recipeFolioPrefix,
    hospitalRentNotice,
    defaultLanding,
    showPatientCounter: raw?.showPatientCounter !== false,
    compactHeader: raw?.compactHeader === true,
    soundNotifications: raw?.soundNotifications === true,
    autoLockReminders: raw?.autoLockReminders !== false,
    enableVisualInspector: raw?.enableVisualInspector === true,
    shellPrimary: normalizeHex(raw?.shellPrimary) || baseDefaults.shellPrimary,
    shellNavy: normalizeHex(raw?.shellNavy) || baseDefaults.shellNavy,
    shellAccent: normalizeHex(raw?.shellAccent) || baseDefaults.shellAccent,
    shellBgLight: normalizeHex(raw?.shellBgLight) || baseDefaults.shellBgLight,
    shellBgDark: normalizeHex(raw?.shellBgDark) || baseDefaults.shellBgDark,
    shellSurfaceLight: normalizeHex(raw?.shellSurfaceLight) || baseDefaults.shellSurfaceLight,
    shellSurfaceDark: normalizeHex(raw?.shellSurfaceDark) || baseDefaults.shellSurfaceDark,
    useCustomShellSurfaces:
      raw?.useCustomShellSurfaces !== undefined
        ? raw.useCustomShellSurfaces === true
        : baseDefaults.useCustomShellSurfaces,
    hospitalContrast: raw?.hospitalContrast === 'high' ? 'high' : baseDefaults.hospitalContrast,
    roleModules: normalizeRoleModules(raw?.roleModules),
  };
}

const FONT_STYLESHEETS: Record<FontFamily, string> = {
  'plus-jakarta': 'https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700;800&display=swap',
  'ibm-plex': 'https://fonts.googleapis.com/css2?family=IBM+Plex+Sans:wght@400;500;600;700&display=swap',
  inter: 'https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&display=swap',
  roboto: 'https://fonts.googleapis.com/css2?family=Roboto:wght@400;500;700&display=swap',
  nunito: 'https://fonts.googleapis.com/css2?family=Nunito:wght@400;600;700&display=swap',
  atkinson: 'https://fonts.googleapis.com/css2?family=Atkinson+Hyperlegible:wght@400;700&display=swap',
  'source-sans': 'https://fonts.googleapis.com/css2?family=Source+Sans+3:wght@400;600;700&display=swap',
  'open-sans': 'https://fonts.googleapis.com/css2?family=Open+Sans:wght@400;600;700&display=swap',
  lato: 'https://fonts.googleapis.com/css2?family=Lato:wght@400;700&display=swap',
  manrope: 'https://fonts.googleapis.com/css2?family=Manrope:wght@400;600;700&display=swap',
  'dm-sans': 'https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500;600;700&display=swap',
  jetbrains: 'https://fonts.googleapis.com/css2?family=JetBrains+Mono:wght@400;600&display=swap',
};

function applyFontStylesheet(family: FontFamily): void {
  if (typeof document === 'undefined') return;
  const href = FONT_STYLESHEETS[family] || FONT_STYLESHEETS.inter;
  let el = document.getElementById('app-font-stylesheet') as HTMLLinkElement | null;
  if (!el) {
    el = document.createElement('link');
    el.id = 'app-font-stylesheet';
    el.rel = 'stylesheet';
    document.head.appendChild(el);
  }
  if (el.getAttribute('href') !== href) el.setAttribute('href', href);
}

export function applyAppConfigToDom(config: AppConfig): void {
  if (typeof document === 'undefined') return;
  const root = document.documentElement;
  root.setAttribute('data-theme-preset', config.themePreset);

  // Respetar tipografía de accesibilidad si fue definida por el usuario
  const hasUserFont = root.getAttribute('data-user-font');
  if (!hasUserFont) {
    root.setAttribute('data-font', config.fontFamily);
    const fontMeta = ACCESSIBILITY_FONT_OPTIONS.find((f) => f.id === config.fontFamily);
    if (fontMeta) {
      root.style.setProperty('--app-font', fontMeta.css);
      if (document.body) {
        document.body.style.setProperty('--app-font', fontMeta.css);
        document.body.style.fontFamily = fontMeta.css;
      }
    }
    applyFontStylesheet(config.fontFamily);
  }

  root.setAttribute('data-icon-weight', config.iconWeight);
  root.setAttribute('data-icon-style', config.iconStyle);

  // Respetar tamaño de texto de accesibilidad del usuario si está activo
  const hasUserTextSize = root.getAttribute('data-text-size');
  if (!hasUserTextSize || hasUserTextSize === 'normal') {
    root.style.setProperty('--ui-scale', String(config.uiScale));
    root.style.fontSize = `${15 * config.uiScale}px`;
  }

  if (!config.animationsEnabled) root.classList.add('reduce-motion');
  else root.classList.remove('reduce-motion');
  if (!config.compactHeader) root.classList.remove('compact-header');
  else root.classList.add('compact-header');

  root.style.setProperty('--ms-sidebar-width', `${config.sidebarWidthPx}px`);
  root.style.setProperty('--ms-sidebar-logo-h', `${config.sidebarLogoHeightPx}px`);

  const activeTenant = tenantService.getActiveTenant();
  const presetPalette = THEME_PRESET_PALETTES[config.themePreset] || THEME_PRESET_PALETTES.clinical;

  const effectivePrimary =
    config.shellPrimary || activeTenant.theme.primary || presetPalette.primary;
  const effectiveNavy =
    config.shellNavy || activeTenant.theme.navy || effectivePrimary || presetPalette.navy;
  const effectiveAccent =
    config.shellAccent || activeTenant.theme.accent || presetPalette.accent;

  const surfaces = resolveShellSurfaces({
    useCustomShellSurfaces: config.useCustomShellSurfaces === true,
    bgLight: config.shellBgLight || activeTenant.theme.bgLight || presetPalette.bgLight,
    bgDark: config.shellBgDark || activeTenant.theme.bgDark || presetPalette.bgDark,
    surfaceLight: config.shellSurfaceLight || activeTenant.theme.surfaceLight || presetPalette.surfaceLight,
    surfaceDark: config.shellSurfaceDark || activeTenant.theme.surfaceDark || presetPalette.surfaceDark,
  });

  // Delegar unificadamente al inyector de tokens soberano (eliminando doble escritura)
  injectDesignTokensToDOM(
    {
      displayName: config.hospitalDisplayName,
      tagline: config.hospitalTagline,
      logoUrl: config.hospitalLogoUrl,
      faviconUrl: config.hospitalFaviconUrl,
      appIconUrl: config.hospitalAppIconUrl,
      appIcon192Url: config.hospitalAppIcon192Url,
      appIcon512Url: config.hospitalAppIcon512Url,
      appleTouchIconUrl: config.hospitalAppleTouchIconUrl,
      primary: effectivePrimary,
      navy: effectiveNavy,
      accent: effectiveAccent,
      bgLight: surfaces.bgLight,
      bgDark: surfaces.bgDark,
      surfaceLight: surfaces.surfaceLight,
      surfaceDark: surfaces.surfaceDark,
      useCustomShellSurfaces: surfaces.useCustomShellSurfaces,
      fontFamily: config.fontFamily,
      contrast: config.hospitalContrast,
    },
    activeTenant.id,
  );
}

export const UI_PREFERENCES_KEY = 'mediswift_user_ui_preferences';

export function getTenantPreferencesKey(tenantId?: string): string {
  const id = normalizeSwiftTenantId(tenantId || tenantService.getActiveTenant().id);
  return `${UI_PREFERENCES_KEY}:${id}`;
}

export function getTenantFirestoreDocId(tenantId?: string): string {
  const id = normalizeSwiftTenantId(tenantId || tenantService.getActiveTenant().id);
  return id === 'medicaciudad' ? 'hospital' : `hospital_${id}`;
}

export function loadCachedConfig(tenantId?: string): AppConfig {
  const id = normalizeSwiftTenantId(tenantId || tenantService.getActiveTenant().id);
  if (typeof window === 'undefined') return getDefaultConfigForTenant(id);
  try {
    const storage = createTenantStorage(id);
    const cached = storage.getJSON<AppConfig>('app_config');
    if (cached) {
      return normalizeAppConfig(cached, id);
    }
    // Fallback transicional para no perder preferencias previas
    const scoped = localStorage.getItem(getTenantPreferencesKey(id));
    if (scoped) {
      const parsed = normalizeAppConfig(JSON.parse(scoped), id);
      storage.setJSON('app_config', parsed);
      return parsed;
    }
    if (id === 'medicaciudad') {
      const legacy = localStorage.getItem(UI_PREFERENCES_KEY);
      if (legacy) {
        const parsed = normalizeAppConfig(JSON.parse(legacy), id);
        storage.setJSON('app_config', parsed);
        return parsed;
      }
    }
  } catch {
    /* ignore cached config load error */
  }
  return getDefaultConfigForTenant(id);
}

if (typeof window !== 'undefined') {
  try {
    const initialConfig = loadCachedConfig();
    applyAppConfigToDom(initialConfig);
  } catch {
    /* ignore initial boot DOM error */
  }
}

export interface SaveAppConfigExtras {
  shortName?: string;
  hosting?: Record<string, unknown>;
  nom004Defaults?: Record<string, unknown>;
}

/**
 * Servicio único de persistencia para Configuración General:
 * guarda configuraciones visuales en `/institutions/{id}/config/design`
 * y operativas en `/institutions/{id}/config/operations` usando `createTenantStorage` + IDB v2.
 */
export async function saveAppConfig(
  partialConfig: Partial<AppConfig>,
  rawTenantId?: string,
  extras?: SaveAppConfigExtras,
): Promise<void> {
  const tenantId = normalizeSwiftTenantId(rawTenantId || tenantService.getActiveTenant().id);
  const storage = createTenantStorage(tenantId);
  const designDocPath = tenantDatabaseBridge.getInstitutionConfigDocPath('design', tenantId);
  const opsDocPath = tenantDatabaseBridge.getInstitutionConfigDocPath('operations', tenantId);
  const now = new Date().toISOString();

  const designPatch: Record<string, unknown> = {
    institutionId: tenantId,
    updatedAt: now,
  };
  if (partialConfig.hospitalDisplayName !== undefined) designPatch.displayName = partialConfig.hospitalDisplayName;
  if (extras?.shortName !== undefined) designPatch.shortName = extras.shortName;
  if (partialConfig.hospitalTagline !== undefined) designPatch.tagline = partialConfig.hospitalTagline;
  if (partialConfig.hospitalLogoUrl !== undefined) designPatch.logoUrl = partialConfig.hospitalLogoUrl;
  if (partialConfig.hospitalFaviconUrl !== undefined) designPatch.faviconUrl = partialConfig.hospitalFaviconUrl;
  if (partialConfig.hospitalAppIconUrl !== undefined) designPatch.appIconUrl = partialConfig.hospitalAppIconUrl;
  if (partialConfig.hospitalAppIcon192Url !== undefined) designPatch.appIcon192Url = partialConfig.hospitalAppIcon192Url;
  if (partialConfig.hospitalAppIcon512Url !== undefined) designPatch.appIcon512Url = partialConfig.hospitalAppIcon512Url;
  if (partialConfig.hospitalAppleTouchIconUrl !== undefined) designPatch.appleTouchIconUrl = partialConfig.hospitalAppleTouchIconUrl;
  if (partialConfig.themePreset !== undefined) designPatch.themePreset = partialConfig.themePreset;
  if (partialConfig.uiScale !== undefined) designPatch.uiScale = partialConfig.uiScale;
  if (partialConfig.animationsEnabled !== undefined) designPatch.animationsEnabled = partialConfig.animationsEnabled;
  if (partialConfig.iconWeight !== undefined) designPatch.iconWeight = partialConfig.iconWeight;
  if (partialConfig.iconStyle !== undefined) designPatch.iconStyle = partialConfig.iconStyle;
  if (partialConfig.enableVisualInspector !== undefined) designPatch.enableVisualInspector = partialConfig.enableVisualInspector;
  if (partialConfig.shellPrimary !== undefined) designPatch.primary = partialConfig.shellPrimary;
  if (partialConfig.shellNavy !== undefined) designPatch.navy = partialConfig.shellNavy;
  if (partialConfig.shellAccent !== undefined) designPatch.accent = partialConfig.shellAccent;
  if (partialConfig.shellBgLight !== undefined) designPatch.bgLight = partialConfig.shellBgLight;
  if (partialConfig.shellBgDark !== undefined) designPatch.bgDark = partialConfig.shellBgDark;
  if (partialConfig.shellSurfaceLight !== undefined) designPatch.surfaceLight = partialConfig.shellSurfaceLight;
  if (partialConfig.shellSurfaceDark !== undefined) designPatch.surfaceDark = partialConfig.shellSurfaceDark;
  if (partialConfig.useCustomShellSurfaces !== undefined) {
    designPatch.useCustomShellSurfaces = partialConfig.useCustomShellSurfaces === true;
  }
  if (partialConfig.hospitalContrast !== undefined) designPatch.contrast = partialConfig.hospitalContrast;
  if (partialConfig.fontFamily !== undefined) designPatch.fontFamily = partialConfig.fontFamily;
  if (partialConfig.sidebarWidthPx !== undefined) designPatch.sidebarWidthPx = partialConfig.sidebarWidthPx;
  if (partialConfig.sidebarLogoHeightPx !== undefined) designPatch.sidebarLogoHeightPx = partialConfig.sidebarLogoHeightPx;

  const opsPatch: Record<string, unknown> = {
    institutionId: tenantId,
    updatedAt: now,
  };
  if (partialConfig.hospitalAddress !== undefined) opsPatch.address = partialConfig.hospitalAddress;
  if (partialConfig.hospitalPhone !== undefined) opsPatch.phone = partialConfig.hospitalPhone;
  if (partialConfig.hospitalLocation !== undefined) opsPatch.location = partialConfig.hospitalLocation;
  if (partialConfig.hospitalClues !== undefined) opsPatch.clues = partialConfig.hospitalClues;
  if (partialConfig.hospitalOid !== undefined) opsPatch.oid = partialConfig.hospitalOid;
  if (partialConfig.hospitalLicenciaSanitaria !== undefined) opsPatch.licenciaSanitaria = partialConfig.hospitalLicenciaSanitaria;
  if (partialConfig.hospitalResponsableSanitario !== undefined) opsPatch.responsableSanitario = partialConfig.hospitalResponsableSanitario;
  if (partialConfig.hospitalCedulaResponsable !== undefined) opsPatch.cedulaResponsable = partialConfig.hospitalCedulaResponsable;
  if (partialConfig.hospitalRfc !== undefined) opsPatch.rfc = partialConfig.hospitalRfc;
  if (partialConfig.hospitalRazonSocial !== undefined) opsPatch.razonSocial = partialConfig.hospitalRazonSocial;
  if (partialConfig.hospitalEmail !== undefined) opsPatch.emailContacto = partialConfig.hospitalEmail;
  if (partialConfig.hospitalEmergencyPhone !== undefined) opsPatch.emergencyPhone = partialConfig.hospitalEmergencyPhone;
  if (partialConfig.recipeFolioPrefix !== undefined) {
    opsPatch.recipeFolioPrefix = partialConfig.recipeFolioPrefix;
    opsPatch.folioPrefix = partialConfig.recipeFolioPrefix;
  }
  if (partialConfig.hospitalRentNotice !== undefined) opsPatch.rentNotice = partialConfig.hospitalRentNotice;
  if (partialConfig.defaultLanding !== undefined) opsPatch.defaultLanding = partialConfig.defaultLanding;
  if (partialConfig.showPatientCounter !== undefined) opsPatch.showPatientCounter = partialConfig.showPatientCounter;
  if (partialConfig.compactHeader !== undefined) opsPatch.compactHeader = partialConfig.compactHeader;
  if (partialConfig.soundNotifications !== undefined) opsPatch.soundNotifications = partialConfig.soundNotifications;
  if (partialConfig.autoLockReminders !== undefined) opsPatch.autoLockReminders = partialConfig.autoLockReminders;
  if (partialConfig.roleModules !== undefined) opsPatch.roleModules = partialConfig.roleModules;
  if (extras?.hosting !== undefined) opsPatch.hosting = extras.hosting;
  if (extras?.nom004Defaults !== undefined) {
    opsPatch.nom004Defaults = extras.nom004Defaults;
  }

  try {
    const targetDb = tenantDatabaseBridge.getFirestoreForTenant(tenantId);
    const globalInstDb = tenantDatabaseBridge.getGlobalPlatformFirestore('institutions');
    await Promise.all([
      setDoc(doc(targetDb, designDocPath), stripUndefined(designPatch), { merge: true }),
      setDoc(doc(targetDb, opsDocPath), stripUndefined(opsPatch), { merge: true }),
      setDoc(
        doc(globalInstDb, 'institutions', tenantId),
        stripUndefined({
          id: tenantId,
          ...(partialConfig.hospitalDisplayName !== undefined ? { name: partialConfig.hospitalDisplayName } : {}),
          ...(extras?.shortName !== undefined ? { shortName: extras.shortName } : {}),
          ...(partialConfig.hospitalTagline !== undefined ? { tagline: partialConfig.hospitalTagline } : {}),
          ...(partialConfig.hospitalLogoUrl !== undefined ? { logoUrl: partialConfig.hospitalLogoUrl } : {}),
          ...(partialConfig.hospitalFaviconUrl !== undefined ? { faviconUrl: partialConfig.hospitalFaviconUrl } : {}),
          ...(partialConfig.hospitalAppIconUrl !== undefined ? { appIconUrl: partialConfig.hospitalAppIconUrl } : {}),
          ...(partialConfig.hospitalAppIcon192Url !== undefined ? { appIcon192Url: partialConfig.hospitalAppIcon192Url } : {}),
          ...(partialConfig.hospitalAppIcon512Url !== undefined ? { appIcon512Url: partialConfig.hospitalAppIcon512Url } : {}),
          ...(partialConfig.hospitalAppleTouchIconUrl !== undefined ? { appleTouchIconUrl: partialConfig.hospitalAppleTouchIconUrl } : {}),
          ...(extras?.hosting !== undefined ? { hosting: extras.hosting } : {}),
          updatedAt: now,
        }),
        { merge: true },
      ).catch(() => {}),
    ]);
  } catch (err) {
    console.warn(`[saveAppConfig] Cloud write to ${tenantId} pending:`, err);
  }

  const current = loadCachedConfig(tenantId);
  const merged = normalizeAppConfig({ ...current, ...partialConfig }, tenantId);
  storage.setJSON('app_config', merged);
  void storage.idbSet('app_config', merged);
  const existingDesign = storage.getJSON<Record<string, unknown>>('config/design') || storage.getJSON<Record<string, unknown>>('config_design') || {};
  const nextDesign = { ...existingDesign, ...designPatch };
  storage.setJSON('config/design', nextDesign);
  storage.setJSON('config_design', nextDesign);
  void storage.idbSet('config/design', nextDesign);
  const existingOps = storage.getJSON<Record<string, unknown>>('config/operations') || storage.getJSON<Record<string, unknown>>('config_operations') || {};
  const nextOps = { ...existingOps, ...opsPatch };
  storage.setJSON('config/operations', nextOps);
  storage.setJSON('config_operations', nextOps);
  void storage.idbSet('config/operations', nextOps);

  try {
    const ch = storage.createChannel('app_config_sync');
    ch.postMessage({ type: 'APP_CONFIG_UPDATED', institutionId: tenantId, config: merged });
    ch.close();
  } catch {
    /* ignore BroadcastChannel error */
  }

  const activeId = normalizeSwiftTenantId(tenantService.getActiveTenant().id);
  if (activeId === tenantId) {
    applyAppConfigToDom(merged);
    try {
      window.dispatchEvent(new CustomEvent('mediswift_branding_updated', { detail: { id: tenantId, ...partialConfig } }));
    } catch {
      /* ignore event dispatch error */
    }
  }
}

interface BrandingUpdateDetail extends Partial<AppConfig> {
  id?: string;
  name?: string;
  tagline?: string;
  address?: string;
  phone?: string;
  location?: string;
  logoUrl?: string;
  clues?: string;
  oid?: string;
  licenciaSanitaria?: string;
  responsableSanitario?: string;
  cedulaResponsable?: string;
  rfc?: string;
  razonSocial?: string;
  emailContacto?: string;
  emergencyPhone?: string;
  folioPrefix?: string;
  rentNotice?: string;
  theme?: {
    primary?: string;
    navy?: string;
    accent?: string;
    bgLight?: string;
    bgDark?: string;
    surfaceLight?: string;
    surfaceDark?: string;
    useCustomShellSurfaces?: boolean;
    contrast?: AppConfig['hospitalContrast'];
  };
}

export function useAppConfigState() {
  const [tenantId, setTenantId] = useState<string>(() =>
    normalizeSwiftTenantId(tenantService.getActiveTenant().id),
  );
  const storage = useMemo(() => createTenantStorage(tenantId), [tenantId]);
  const [config, setConfig] = useState<AppConfig>(() => loadCachedConfig(tenantId));
  const lastAppliedSigRef = useRef<string>('');
  const [loadedTenantId, setLoadedTenantId] = useState<string | null>(null);
  const loading = loadedTenantId !== tenantId;
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setRoleModuleOverlay(config.roleModules);
  }, [config.roleModules]);

  // Escuchar cambios de hospital activo para cargar inmediatamente su configuración independiente
  useEffect(() => {
    const syncTenant = () => {
      const active = tenantService.getActiveTenant();
      const normId = normalizeSwiftTenantId(active.id);
      setTenantId(normId);
      const cached = loadCachedConfig(normId);
      setConfig(cached);
      applyAppConfigToDom(cached);
    };
    const unsub = tenantService.subscribe(syncTenant);
    window.addEventListener('mediswift_tenant_changed', syncTenant);
    return () => {
      unsub();
      window.removeEventListener('mediswift_tenant_changed', syncTenant);
    };
  }, []);

  // Suscripción única a /institutions/{tenantId}/config/design y /operations vía TenantService (sin listeners duplicados)
  useEffect(() => {
    lastAppliedSigRef.current = '';
    let isSubscribed = true;

    const mergeAndApply = (
      designData: Record<string, unknown> | null,
      opsData: Record<string, unknown> | null,
    ) => {
      if (!isSubscribed) return;
      const base = loadCachedConfig(tenantId);
      const combined = normalizeAppConfig(
        {
          ...base,
          ...(designData
            ? {
                hospitalDisplayName: (designData.displayName as string) || (designData.name as string) || base.hospitalDisplayName,
                hospitalTagline: (designData.tagline as string) ?? base.hospitalTagline,
                hospitalLogoUrl: designData.logoUrl !== undefined ? (designData.logoUrl as string) : base.hospitalLogoUrl,
                hospitalFaviconUrl: designData.faviconUrl !== undefined ? (designData.faviconUrl as string) : base.hospitalFaviconUrl,
                hospitalAppIconUrl: designData.appIconUrl !== undefined ? (designData.appIconUrl as string) : base.hospitalAppIconUrl,
                hospitalAppIcon192Url: designData.appIcon192Url !== undefined ? (designData.appIcon192Url as string) : base.hospitalAppIcon192Url,
                hospitalAppIcon512Url: designData.appIcon512Url !== undefined ? (designData.appIcon512Url as string) : base.hospitalAppIcon512Url,
                hospitalAppleTouchIconUrl: designData.appleTouchIconUrl !== undefined ? (designData.appleTouchIconUrl as string) : base.hospitalAppleTouchIconUrl,
                ...(designData.themePreset ? { themePreset: designData.themePreset as ThemePreset } : {}),
                ...(designData.uiScale ? { uiScale: designData.uiScale as AppConfig['uiScale'] } : {}),
                ...(typeof designData.animationsEnabled === 'boolean' ? { animationsEnabled: designData.animationsEnabled } : {}),
                ...(designData.iconWeight ? { iconWeight: designData.iconWeight as IconWeight } : {}),
                ...(designData.iconStyle ? { iconStyle: designData.iconStyle as IconStyle } : {}),
                ...(typeof designData.enableVisualInspector === 'boolean' ? { enableVisualInspector: designData.enableVisualInspector } : {}),
                shellPrimary: (designData.primary as string) ?? base.shellPrimary,
                shellNavy: (designData.navy as string) ?? base.shellNavy,
                shellAccent: (designData.accent as string) ?? base.shellAccent,
                shellBgLight: (designData.bgLight as string) ?? base.shellBgLight,
                shellBgDark: (designData.bgDark as string) ?? base.shellBgDark,
                shellSurfaceLight: (designData.surfaceLight as string) ?? base.shellSurfaceLight,
                shellSurfaceDark: (designData.surfaceDark as string) ?? base.shellSurfaceDark,
                useCustomShellSurfaces:
                  typeof designData.useCustomShellSurfaces === 'boolean'
                    ? designData.useCustomShellSurfaces
                    : base.useCustomShellSurfaces,
                hospitalContrast: (designData.contrast as AppConfig['hospitalContrast']) ?? base.hospitalContrast,
                fontFamily: (designData.fontFamily as FontFamily) ?? base.fontFamily,
                ...(typeof designData.sidebarWidthPx === 'number' ? { sidebarWidthPx: designData.sidebarWidthPx } : {}),
                ...(typeof designData.sidebarLogoHeightPx === 'number' ? { sidebarLogoHeightPx: designData.sidebarLogoHeightPx } : {}),
              }
            : {}),
          ...(opsData
            ? {
                hospitalAddress: (opsData.address as string) ?? base.hospitalAddress,
                hospitalPhone: (opsData.phone as string) ?? base.hospitalPhone,
                hospitalLocation: (opsData.location as string) ?? base.hospitalLocation,
                hospitalClues: (opsData.clues as string) ?? base.hospitalClues,
                hospitalOid: (opsData.oid as string) ?? base.hospitalOid,
                hospitalLicenciaSanitaria: (opsData.licenciaSanitaria as string) ?? base.hospitalLicenciaSanitaria,
                hospitalResponsableSanitario: (opsData.responsableSanitario as string) ?? base.hospitalResponsableSanitario,
                hospitalCedulaResponsable: (opsData.cedulaResponsable as string) ?? base.hospitalCedulaResponsable,
                hospitalRfc: (opsData.rfc as string) ?? base.hospitalRfc,
                hospitalRazonSocial: (opsData.razonSocial as string) ?? base.hospitalRazonSocial,
                hospitalEmail: ((opsData.emailContacto as string) || (opsData.email as string)) ?? base.hospitalEmail,
                hospitalEmergencyPhone: (opsData.emergencyPhone as string) ?? base.hospitalEmergencyPhone,
                recipeFolioPrefix: ((opsData.recipeFolioPrefix as string) || (opsData.folioPrefix as string)) ?? base.recipeFolioPrefix,
                hospitalRentNotice: (opsData.rentNotice as string) ?? base.hospitalRentNotice,
                defaultLanding: (opsData.defaultLanding as DefaultLanding) ?? base.defaultLanding,
                showPatientCounter: (opsData.showPatientCounter as boolean) ?? base.showPatientCounter,
                compactHeader: (opsData.compactHeader as boolean) ?? base.compactHeader,
                soundNotifications: (opsData.soundNotifications as boolean) ?? base.soundNotifications,
                autoLockReminders: (opsData.autoLockReminders as boolean) ?? base.autoLockReminders,
                roleModules: (opsData.roleModules as RoleModuleMap) ?? base.roleModules,
              }
            : {}),
        },
        tenantId,
      );
      const nextSig = `${tenantId}:${JSON.stringify(combined)}`;
      if (lastAppliedSigRef.current !== nextSig) {
        lastAppliedSigRef.current = nextSig;
        setConfig(combined);
        storage.setJSON('app_config', combined);
        applyAppConfigToDom(combined);
      }
      setLoadedTenantId(tenantId);
      setError(null);
    };

    const unsubSnapshots = tenantService.subscribeConfigSnapshots(tenantId, ({ design, operations }) => {
      mergeAndApply(design, operations);
    });

    // Sincronización multi-pestaña particionada
    const ch = storage.createChannel('app_config_sync');
    const unsubChannel = ch.subscribe((raw) => {
      const msg = raw as { type?: string; institutionId?: string; config?: AppConfig } | null;
      if (
        msg?.type === 'APP_CONFIG_UPDATED' &&
        msg.config &&
        (!msg.institutionId || normalizeSwiftTenantId(msg.institutionId) === tenantId)
      ) {
        const normalized = normalizeAppConfig(msg.config, tenantId);
        const nextSig = `${tenantId}:${JSON.stringify(normalized)}`;
        if (lastAppliedSigRef.current !== nextSig) {
          lastAppliedSigRef.current = nextSig;
          setConfig(normalized);
          storage.setJSON('app_config', normalized);
          applyAppConfigToDom(normalized);
        }
      }
    });

    // Garantizar que loading termine incluso si Firestore está offline
    const fallbackTimer = setTimeout(() => {
      if (isSubscribed) setLoadedTenantId(tenantId);
    }, 1200);

    return () => {
      isSubscribed = false;
      clearTimeout(fallbackTimer);
      unsubSnapshots();
      unsubChannel();
      ch.close();
    };
  }, [tenantId, storage]);

  // Sincronización reactiva instantánea por eventos locales (solo para la clínica activa actual)
  useEffect(() => {
    const handleBrandingUpdate = (e: Event) => {
      const detail = (e as CustomEvent<BrandingUpdateDetail | undefined>).detail;
      if (!detail) return;
      const currentActiveId = normalizeSwiftTenantId(tenantService.getActiveTenant().id);
      const eventTenantId = detail.id ? normalizeSwiftTenantId(detail.id) : currentActiveId;
      if (eventTenantId !== currentActiveId) return;

      setConfig((prev) => {
        const next = normalizeAppConfig(
          {
            ...prev,
            hospitalDisplayName: detail.hospitalDisplayName ?? detail.name ?? prev.hospitalDisplayName,
            hospitalTagline: detail.hospitalTagline ?? detail.tagline ?? prev.hospitalTagline,
            hospitalAddress: detail.hospitalAddress ?? detail.address ?? prev.hospitalAddress,
            hospitalPhone: detail.hospitalPhone ?? detail.phone ?? prev.hospitalPhone,
            hospitalLocation: detail.hospitalLocation ?? detail.location ?? prev.hospitalLocation,
            hospitalLogoUrl:
              detail.hospitalLogoUrl !== undefined
                ? detail.hospitalLogoUrl
                : detail.logoUrl !== undefined
                  ? detail.logoUrl
                  : prev.hospitalLogoUrl,
            hospitalFaviconUrl:
              detail.hospitalFaviconUrl !== undefined
                ? detail.hospitalFaviconUrl
                : (detail as { faviconUrl?: string }).faviconUrl ?? prev.hospitalFaviconUrl,
            hospitalAppIconUrl:
              detail.hospitalAppIconUrl !== undefined
                ? detail.hospitalAppIconUrl
                : (detail as { appIconUrl?: string }).appIconUrl ?? prev.hospitalAppIconUrl,
            hospitalAppIcon192Url:
              detail.hospitalAppIcon192Url !== undefined
                ? detail.hospitalAppIcon192Url
                : (detail as { appIcon192Url?: string }).appIcon192Url ?? prev.hospitalAppIcon192Url,
            hospitalAppIcon512Url:
              detail.hospitalAppIcon512Url !== undefined
                ? detail.hospitalAppIcon512Url
                : (detail as { appIcon512Url?: string }).appIcon512Url ?? prev.hospitalAppIcon512Url,
            hospitalAppleTouchIconUrl:
              detail.hospitalAppleTouchIconUrl !== undefined
                ? detail.hospitalAppleTouchIconUrl
                : (detail as { appleTouchIconUrl?: string }).appleTouchIconUrl ?? prev.hospitalAppleTouchIconUrl,
            hospitalClues: detail.hospitalClues ?? detail.clues ?? prev.hospitalClues,
            hospitalOid: detail.hospitalOid ?? detail.oid ?? prev.hospitalOid,
            hospitalLicenciaSanitaria: detail.hospitalLicenciaSanitaria ?? detail.licenciaSanitaria ?? prev.hospitalLicenciaSanitaria,
            hospitalResponsableSanitario: detail.hospitalResponsableSanitario ?? detail.responsableSanitario ?? prev.hospitalResponsableSanitario,
            hospitalCedulaResponsable: detail.hospitalCedulaResponsable ?? detail.cedulaResponsable ?? prev.hospitalCedulaResponsable,
            hospitalRfc: detail.hospitalRfc ?? detail.rfc ?? prev.hospitalRfc,
            hospitalRazonSocial: detail.hospitalRazonSocial ?? detail.razonSocial ?? prev.hospitalRazonSocial,
            hospitalEmail: detail.hospitalEmail ?? detail.emailContacto ?? prev.hospitalEmail,
            hospitalEmergencyPhone: detail.hospitalEmergencyPhone ?? detail.emergencyPhone ?? prev.hospitalEmergencyPhone,
            recipeFolioPrefix: detail.recipeFolioPrefix ?? detail.folioPrefix ?? prev.recipeFolioPrefix,
            hospitalRentNotice: detail.hospitalRentNotice ?? detail.rentNotice ?? prev.hospitalRentNotice,
            themePreset: detail.themePreset ?? prev.themePreset,
            uiScale: detail.uiScale ?? prev.uiScale,
            animationsEnabled: detail.animationsEnabled ?? prev.animationsEnabled,
            iconWeight: detail.iconWeight ?? prev.iconWeight,
            iconStyle: detail.iconStyle ?? prev.iconStyle,
            enableVisualInspector: detail.enableVisualInspector ?? prev.enableVisualInspector,
            defaultLanding: detail.defaultLanding ?? prev.defaultLanding,
            showPatientCounter: detail.showPatientCounter ?? prev.showPatientCounter,
            compactHeader: detail.compactHeader ?? prev.compactHeader,
            soundNotifications: detail.soundNotifications ?? prev.soundNotifications,
            autoLockReminders: detail.autoLockReminders ?? prev.autoLockReminders,
            roleModules: detail.roleModules ?? prev.roleModules,
            shellPrimary: detail.theme?.primary ?? detail.shellPrimary ?? prev.shellPrimary,
            shellNavy: detail.theme?.navy ?? detail.shellNavy ?? prev.shellNavy,
            shellAccent: detail.theme?.accent ?? detail.shellAccent ?? prev.shellAccent,
            shellBgLight: detail.theme?.bgLight ?? detail.shellBgLight ?? prev.shellBgLight,
            shellBgDark: detail.theme?.bgDark ?? detail.shellBgDark ?? prev.shellBgDark,
            shellSurfaceLight: detail.theme?.surfaceLight ?? detail.shellSurfaceLight ?? prev.shellSurfaceLight,
            shellSurfaceDark: detail.theme?.surfaceDark ?? detail.shellSurfaceDark ?? prev.shellSurfaceDark,
            useCustomShellSurfaces:
              detail.theme?.useCustomShellSurfaces ??
              detail.useCustomShellSurfaces ??
              prev.useCustomShellSurfaces,
            hospitalContrast: detail.theme?.contrast ?? detail.hospitalContrast ?? prev.hospitalContrast,
            sidebarWidthPx: detail.sidebarWidthPx ?? prev.sidebarWidthPx,
            sidebarLogoHeightPx: detail.sidebarLogoHeightPx ?? prev.sidebarLogoHeightPx,
          },
          currentActiveId,
        );
        applyAppConfigToDom(next);
        return next;
      });
    };

    window.addEventListener('mediswift_branding_updated', handleBrandingUpdate);
    return () => {
      window.removeEventListener('mediswift_branding_updated', handleBrandingUpdate);
    };
  }, []);

  return useMemo(() => ({ config, loading, error }), [config, loading, error]);
}

export type AppConfigContextValue = ReturnType<typeof useAppConfigState>;

export const AppConfigContext = createContext<AppConfigContextValue | null>(null);

export function useAppConfig(): AppConfigContextValue {
  const ctx = useContext(AppConfigContext);
  if (!ctx) {
    throw new Error('useAppConfig must be used within an AppConfigProvider');
  }
  return ctx;
}
