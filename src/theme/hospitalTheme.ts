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
  bg: 'bg-slate-100',
  panel: 'bg-white border-slate-300 shadow-xs text-slate-900 rounded-md',
  panelAlt: 'bg-slate-50 border-slate-200 text-slate-900 rounded-md',
  input: 'bg-white border-slate-300 text-slate-900 placeholder:text-slate-400 focus:border-[#0369a1] focus:ring-1 focus:ring-[#0369a1] font-medium rounded-md transition duration-150 shadow-xs',
  text: 'text-slate-900 font-medium',
  muted: 'text-slate-600 font-semibold',
  accent: 'bg-[#0B1F3A] hover:bg-[#0369a1] text-white font-bold rounded-md shadow-xs transition duration-150',
  accentGreen: 'bg-[#0369a1] hover:bg-[#075985] text-white font-bold rounded-md shadow-xs transition duration-150',
  header: 'bg-white border-b border-slate-200 shadow-xs',
  border: 'border-slate-300',
  textAccent: 'text-[#0369a1] font-bold',
  content: 'bg-slate-100',
  surface: 'bg-white',
};

export const darkTheme: Theme = {
  bg: 'bg-[#060e18]',
  panel: 'bg-[#0B1F3A] border-slate-700/60 shadow-xs text-white rounded-md',
  panelAlt: 'bg-[#0f284a] border-slate-700/60 text-white rounded-md',
  input: 'bg-[#071527] border-slate-700 text-white placeholder:text-slate-400 focus:border-sky-400 focus:ring-1 focus:ring-sky-400 font-semibold rounded-md transition duration-150 shadow-xs',
  text: 'text-white font-medium',
  muted: 'text-slate-300 font-semibold',
  accent: 'bg-sky-500 hover:bg-sky-400 text-slate-950 font-bold rounded-md shadow-xs transition duration-150',
  accentGreen: 'bg-[#0369a1] hover:bg-sky-400 text-white font-bold rounded-md shadow-xs transition duration-150',
  header: 'bg-[#0B1F3A] border-b border-slate-800 shadow-xs',
  border: 'border-slate-700/60',
  textAccent: 'text-sky-400 font-bold',
  content: 'bg-[#060e18]',
  surface: 'bg-[#0B1F3A]',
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
