import { useEffect, useState } from 'react';
import { doc, onSnapshot } from 'firebase/firestore';
import { db } from '../lib/firebase';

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
  /** Configuración general de la app e identidad institucional */
  hospitalDisplayName: string;
  hospitalTagline: string;
  hospitalAddress: string;
  hospitalPhone: string;
  hospitalLocation: string;
  hospitalLogoUrl: string;
  hospitalClues?: string;
  hospitalOid?: string;
  defaultLanding: DefaultLanding;
  showPatientCounter: boolean;
  compactHeader: boolean;
  soundNotifications: boolean;
  autoLockReminders: boolean;
  enableVisualInspector: boolean;
}

export const DEFAULT_CONFIG: AppConfig = {
  themePreset: 'classic',
  fontFamily: 'plus-jakarta',
  iconWeight: 'regular',
  iconStyle: 'outline',
  animationsEnabled: true,
  uiScale: 1.0,
  hospitalDisplayName: 'Hospital Médica de la Ciudad',
  hospitalTagline: 'Cuidamos la vida — Urgencias 24 hrs',
  hospitalAddress: 'Av. Fco. I. Madero #714, Col. Primera, C.P. 21100, Mexicali, B.C.',
  hospitalPhone: 'Tel. (686) 552-5220',
  hospitalLocation: 'Mexicali, B.C.',
  hospitalLogoUrl: '',
  hospitalClues: 'BCMS00042',
  hospitalOid: '2.16.840.1.113883.3.215.1',
  defaultLanding: 'inicio',
  showPatientCounter: true,
  compactHeader: false,
  soundNotifications: false,
  autoLockReminders: true,
  enableVisualInspector: false,
};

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

export function normalizeAppConfig(raw: Partial<AppConfig> | undefined | null): AppConfig {
  const themePreset = PRESETS.includes(raw?.themePreset as ThemePreset)
    ? (raw!.themePreset as ThemePreset)
    : DEFAULT_CONFIG.themePreset;
  const fontFamily = FONTS.includes(raw?.fontFamily as FontFamily)
    ? (raw!.fontFamily as FontFamily)
    : DEFAULT_CONFIG.fontFamily;
  const iconWeight = WEIGHTS.includes(raw?.iconWeight as IconWeight)
    ? (raw!.iconWeight as IconWeight)
    : DEFAULT_CONFIG.iconWeight;
  const iconStyle = STYLES.includes(raw?.iconStyle as IconStyle)
    ? (raw!.iconStyle as IconStyle)
    : DEFAULT_CONFIG.iconStyle;
  const uiScale =
    typeof raw?.uiScale === 'number' && raw.uiScale >= 0.8 && raw.uiScale <= 1.5
      ? raw.uiScale
      : DEFAULT_CONFIG.uiScale;
  const defaultLanding = LANDINGS.includes(raw?.defaultLanding as DefaultLanding)
    ? (raw!.defaultLanding as DefaultLanding)
    : DEFAULT_CONFIG.defaultLanding;
  const hospitalDisplayName =
    typeof raw?.hospitalDisplayName === 'string' && raw.hospitalDisplayName.trim()
      ? raw.hospitalDisplayName.trim()
      : DEFAULT_CONFIG.hospitalDisplayName;
  const hospitalTagline =
    typeof raw?.hospitalTagline === 'string' && raw.hospitalTagline.trim()
      ? raw.hospitalTagline.trim()
      : DEFAULT_CONFIG.hospitalTagline;
  const hospitalAddress =
    typeof raw?.hospitalAddress === 'string' && raw.hospitalAddress.trim()
      ? raw.hospitalAddress.trim()
      : DEFAULT_CONFIG.hospitalAddress;
  const hospitalPhone =
    typeof raw?.hospitalPhone === 'string' && raw.hospitalPhone.trim()
      ? raw.hospitalPhone.trim()
      : DEFAULT_CONFIG.hospitalPhone;
  const hospitalLocation =
    typeof raw?.hospitalLocation === 'string' && raw.hospitalLocation.trim()
      ? raw.hospitalLocation.trim()
      : DEFAULT_CONFIG.hospitalLocation;
  const hospitalLogoUrl =
    typeof raw?.hospitalLogoUrl === 'string' ? raw.hospitalLogoUrl.trim() : DEFAULT_CONFIG.hospitalLogoUrl;

  return {
    themePreset,
    fontFamily,
    iconWeight,
    iconStyle,
    animationsEnabled: raw?.animationsEnabled !== false,
    uiScale,
    hospitalDisplayName,
    hospitalTagline,
    hospitalAddress,
    hospitalPhone,
    hospitalLocation,
    hospitalLogoUrl,
    defaultLanding,
    showPatientCounter: raw?.showPatientCounter !== false,
    compactHeader: raw?.compactHeader === true,
    soundNotifications: raw?.soundNotifications === true,
    autoLockReminders: raw?.autoLockReminders !== false,
    enableVisualInspector: raw?.enableVisualInspector === true,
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
  const root = document.documentElement;
  root.setAttribute('data-theme-preset', config.themePreset);
  root.setAttribute('data-font', config.fontFamily);
  root.setAttribute('data-icon-weight', config.iconWeight);
  root.setAttribute('data-icon-style', config.iconStyle);
  root.style.setProperty('--ui-scale', String(config.uiScale));
  root.style.fontSize = `${15 * config.uiScale}px`;
  if (!config.animationsEnabled) root.classList.add('reduce-motion');
  else root.classList.remove('reduce-motion');
  if (config.compactHeader) root.classList.add('compact-header');
  else root.classList.remove('compact-header');
  applyFontStylesheet(config.fontFamily);
}

export const UI_PREFERENCES_KEY = 'mediswift_user_ui_preferences';

export function loadCachedConfig(): AppConfig {
  if (typeof window === 'undefined') return DEFAULT_CONFIG;
  try {
    const cached = localStorage.getItem(UI_PREFERENCES_KEY);
    if (cached) {
      return normalizeAppConfig(JSON.parse(cached));
    }
  } catch {}
  return DEFAULT_CONFIG;
}

if (typeof window !== 'undefined') {
  try {
    const initialConfig = loadCachedConfig();
    applyAppConfigToDom(initialConfig);
  } catch {}
}

export function useAppConfig() {
  const [config, setConfig] = useState<AppConfig>(loadCachedConfig);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const docRef = doc(db, 'settings', 'hospital');
    const unsubscribe = onSnapshot(
      docRef,
      (snap) => {
        if (snap.exists()) {
          const remote = normalizeAppConfig(snap.data() as Partial<AppConfig>);
          try {
            const cachedRaw = localStorage.getItem(UI_PREFERENCES_KEY);
            if (cachedRaw) {
              const localOverrides = JSON.parse(cachedRaw);
              const merged = normalizeAppConfig({ ...remote, ...localOverrides });
              setConfig(merged);
              applyAppConfigToDom(merged);
              setLoading(false);
              return;
            }
          } catch {}
          setConfig(remote);
          applyAppConfigToDom(remote);
        } else {
          const cached = loadCachedConfig();
          setConfig(cached);
        }
        setError(null);
        setLoading(false);
      },
      (err) => {
        console.warn('Error fetching global config, using local preferences:', err);
        setError(err.message);
        setLoading(false);
      },
    );
    return () => unsubscribe();
  }, []);

  useEffect(() => {
    applyAppConfigToDom(config);
    try {
      localStorage.setItem(UI_PREFERENCES_KEY, JSON.stringify(config));
    } catch {}
  }, [config]);

  return { config, loading, error };
}
