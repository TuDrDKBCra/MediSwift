import type { Theme } from '../types';

export const BRAND = {
  navy: '#0B1F3A',
  navyDark: '#071527',
  teal: '#0284c7',
  gold: '#f59e0b',
  blue: '#0369a1',
  blueDark: '#075985',
  blueInteractive: '#0284c7',
  surfaceBlue: '#f1f5f9',
  surfaceBlueLight: '#f8fafc',
  surfaceBlueMedium: '#e2e8f0',
  light: '#f8fafc',
  white: '#ffffff',
  darkCanvas: '#060e18',
  darkSurface: '#0B1F3A',
  m3Primary: '#0B1F3A',
  m3PrimaryContainer: '#e0f2fe',
  m3OnPrimary: '#ffffff',
  m3Surface: '#f8fafc',
  m3SurfaceContainer: '#f1f5f9',
} as const;

export const lightTheme: Theme = {
  bg: 'bg-his-content',
  panel: 'bg-his-surface border-slate-300 shadow-xs text-slate-950 rounded-md',
  panelAlt: 'bg-his-panel-header border-slate-300 text-slate-950 rounded-md',
  input: 'bg-his-surface border-slate-300 text-slate-950 placeholder:text-slate-500 focus:border-mdc-blue focus:ring-1 focus:ring-mdc-blue font-semibold rounded-md transition duration-150 shadow-xs',
  text: 'text-slate-950 font-bold',
  muted: 'text-slate-700 font-bold',
  accent: 'bg-mdc-blue hover:bg-mdc-teal text-white font-bold rounded-md shadow-xs transition duration-150',
  accentGreen: 'bg-mdc-teal hover:bg-mdc-blue text-white font-bold rounded-md shadow-xs transition duration-150',
  header: 'bg-his-surface border-b border-slate-300 shadow-xs',
  border: 'border-slate-300',
  textAccent: 'text-mdc-teal font-bold',
  content: 'bg-his-content',
  surface: 'bg-his-surface',
};

export const darkTheme: Theme = {
  bg: 'bg-his-content',
  panel: 'bg-his-surface border-slate-700 shadow-xs text-white rounded-md',
  panelAlt: 'bg-his-panel-header border-slate-700 text-white rounded-md',
  input: 'bg-his-panel-header border-slate-600 text-white placeholder:text-slate-400 focus:border-mdc-teal focus:ring-1 focus:ring-mdc-teal font-bold rounded-md transition duration-150 shadow-xs',
  text: 'text-white font-bold',
  muted: 'text-slate-200 font-bold',
  accent: 'bg-mdc-teal hover:opacity-90 text-white font-bold rounded-md shadow-xs transition duration-150',
  accentGreen: 'bg-mdc-blue hover:bg-mdc-teal text-white font-bold rounded-md shadow-xs transition duration-150',
  header: 'bg-his-surface border-b border-slate-700 shadow-xs',
  border: 'border-slate-700',
  textAccent: 'text-mdc-teal font-bold',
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
