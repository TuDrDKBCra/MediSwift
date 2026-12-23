import type { Theme } from '../types';

export const BRAND = {
  navy: '#0B1F3A',
  navyDark: '#071527',
  teal: '#0284c7',
  gold: '#f59e0b',
  blue: '#0369a1',
  blueDark: '#075985',
  blueInteractive: '#0284c7',
  surfaceBlue: '#F1F5F9',
  surfaceBlueLight: '#F8FAFC',
  surfaceBlueMedium: '#E2E8F0',
  light: '#F8FAFC',
  white: '#FFFFFF',
  darkCanvas: '#090D16',
  darkSurface: '#111827',
  m3Primary: '#0B1F3A',
  m3PrimaryContainer: '#e0f2fe',
  m3OnPrimary: '#ffffff',
  m3Surface: '#F8FAFC',
  m3SurfaceContainer: '#F1F5F9',
} as const;

export const lightTheme: Theme = {
  bg: 'bg-his-content',
  panel: 'bg-his-surface border-slate-200 border-t-2 border-t-[var(--ms-primary)] text-slate-900 rounded-[2px]',
  panelAlt: 'bg-his-panel-header border-slate-200 text-slate-900 rounded-[2px]',
  input: 'bg-his-surface border-slate-300 text-slate-900 placeholder:text-slate-500 focus:border-mdc-blue focus:ring-1 focus:ring-mdc-blue font-normal rounded-[2px] transition duration-150',
  text: 'text-slate-900',
  muted: 'text-slate-600',
  accent: 'bg-[var(--ms-primary-light,var(--ms-primary))] hover:opacity-90 text-[var(--ms-on-primary-light,var(--ms-on-primary))] font-semibold rounded-[2px] transition duration-150',
  accentGreen: 'bg-mdc-teal hover:opacity-90 text-[var(--mdc-accent-fg,#ffffff)] font-semibold rounded-[2px] transition duration-150',
  header: 'bg-his-surface border-b border-slate-200',
  border: 'border-slate-200',
  textAccent: 'text-mdc-teal font-semibold',
  content: 'bg-his-content',
  surface: 'bg-his-surface',
};

export const darkTheme: Theme = {
  bg: 'bg-his-content',
  panel: 'bg-his-surface border-white/[0.15] border-t-2 border-t-[var(--ms-primary-dark,#38BDF8)] text-slate-50 rounded-[2px]',
  panelAlt: 'bg-his-panel-header border-white/[0.15] text-slate-50 rounded-[2px]',
  input: 'bg-his-panel-header border-white/[0.15] text-slate-50 placeholder:text-slate-400 focus:border-mdc-teal focus:ring-1 focus:ring-mdc-teal font-normal rounded-[2px] transition duration-150',
  text: 'text-slate-50',
  muted: 'text-slate-300',
  accent: 'bg-[var(--ms-primary-dark)] hover:bg-[var(--ms-primary-dark-hover)] text-[var(--ms-on-primary-dark)] font-semibold rounded-[2px] transition duration-150',
  accentGreen: 'bg-[var(--ms-primary-dark)] hover:bg-[var(--ms-primary-dark-hover)] text-[var(--ms-on-primary-dark)] font-semibold rounded-[2px] transition duration-150',
  header: 'bg-his-surface border-b border-white/[0.15]',
  border: 'border-white/[0.15]',
  textAccent: 'text-mdc-teal font-semibold',
  content: 'bg-his-content',
  surface: 'bg-his-surface',
};

export function getTheme(isDark: boolean): Theme {
  return isDark ? darkTheme : lightTheme;
}

export const hospitalTheme = lightTheme;

/** Triage: contraste legible en claro y oscuro con bordes rounded-md */
export const prioridadStyles = {
  Rojo: 'bg-red-600 text-white font-bold shadow-xs rounded-md px-2.5 py-1 border border-red-500/40',
  Naranja: 'bg-orange-500 text-white font-bold shadow-xs rounded-md px-2.5 py-1 border border-orange-400/40',
  Amarillo: 'bg-amber-400 text-slate-950 font-bold shadow-xs rounded-md px-2.5 py-1 border border-amber-300',
  Verde: 'bg-emerald-600 dark:bg-emerald-500 text-white font-bold shadow-xs rounded-md px-2.5 py-1 border border-emerald-400/40',
  Azul: 'bg-blue-600 dark:bg-blue-500 text-white font-bold shadow-xs rounded-md px-2.5 py-1 border border-blue-400/40',
} as const;
