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
  /** Configuración general de la app */
  hospitalDisplayName: string;
  defaultLanding: DefaultLanding;
  showPatientCounter: boolean;
  compactHeader: boolean;
  soundNotifications: boolean;
  autoLockReminders: boolean;
}

export const DEFAULT_CONFIG: AppConfig = {
  themePreset: 'classic',
  fontFamily: 'inter',
  iconWeight: 'regular',
  iconStyle: 'outline',
  animationsEnabled: true,
  uiScale: 1.0,
  hospitalDisplayName: 'MediSwift Hospital',
  defaultLanding: 'inicio',
  showPatientCounter: true,
  compactHeader: false,
  soundNotifications: false,
  autoLockReminders: true,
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

  return {
    themePreset,
    fontFamily,
    iconWeight,
    iconStyle,
    animationsEnabled: raw?.animationsEnabled !== false,
    uiScale,
    hospitalDisplayName,
    defaultLanding,
    showPatientCounter: raw?.showPatientCounter !== false,
    compactHeader: raw?.compactHeader === true,
    soundNotifications: raw?.soundNotifications === true,
    autoLockReminders: raw?.autoLockReminders !== false,
  };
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
}

export function useAppConfig() {
  const [config, setConfig] = useState<AppConfig>(DEFAULT_CONFIG);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const docRef = doc(db, 'settings', 'hospital');
    const unsubscribe = onSnapshot(
      docRef,
      (snap) => {
        if (snap.exists()) {
          setConfig(normalizeAppConfig(snap.data() as Partial<AppConfig>));
        } else {
          setConfig(DEFAULT_CONFIG);
        }
        setError(null);
        setLoading(false);
      },
      (err) => {
        console.error('Error fetching global config:', err);
        setError(err.message);
        setLoading(false);
      },
    );
    return () => unsubscribe();
  }, []);

  useEffect(() => {
    applyAppConfigToDom(config);
  }, [config]);

  return { config, loading, error };
}
