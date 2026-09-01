import type { Theme } from '../types';

export const BRAND = {
  navy: '#0B2F64',
  navyDark: '#0B1F3A',
  teal: '#1F4E79',
  gold: '#d97706',
  blue: '#1F4E79',
  blueDark: '#0B2F64',
  blueInteractive: '#2E75B6',
  surfaceBlue: '#EAF2FA',
  surfaceBlueLight: '#F3F8FC',
  surfaceBlueMedium: '#D6E3F0',
  light: '#F3F8FC',
  white: '#ffffff',
  m3Primary: '#0B2F64',
  m3PrimaryContainer: '#D6E3F0',
  m3OnPrimary: '#ffffff',
  m3Surface: '#F3F8FC',
  m3SurfaceContainer: '#EAF2FA',
} as const;

export const lightTheme: Theme = {
  bg: 'bg-slate-200',
  panel: 'bg-white border-slate-400 shadow-sm text-slate-950 rounded-2xl',
  panelAlt: 'bg-slate-100 border-slate-400 text-slate-950 rounded-xl',
  input: 'bg-white border-slate-400 text-slate-950 placeholder:text-slate-600 focus:border-[#1F4E79] focus:ring-2 focus:ring-[#1F4E79]/25 font-medium rounded-xl transition',
  text: 'text-slate-950',
  muted: 'text-slate-700',
  accent: 'bg-[#0B2F64] hover:bg-[#1F4E79] text-white font-bold rounded-full shadow-sm transition',
  accentGreen: 'bg-[#1F4E79] hover:bg-[#0B2F64] text-white font-bold rounded-full shadow-sm transition',
  header: 'bg-white border-slate-400',
  border: 'border-slate-400',
  textAccent: 'text-[#0B2F64] font-bold',
  content: 'bg-slate-200',
  surface: 'bg-white',
};

export const darkTheme: Theme = {
  bg: 'bg-slate-950',
  panel: 'bg-slate-900/95 border-slate-800 shadow-md text-white rounded-2xl',
  panelAlt: 'bg-slate-800/80 border-slate-700/80 text-slate-100 rounded-xl',
  input: 'bg-slate-900 border-slate-700 text-white placeholder:text-slate-400 focus:border-[#2E75B6] focus:ring-2 focus:ring-[#2E75B6]/20 font-medium rounded-xl transition',
  text: 'text-white',
  muted: 'text-slate-300',
  accent: 'bg-[#2E75B6] hover:bg-[#2563eb] text-white font-bold rounded-full shadow-sm transition',
  accentGreen: 'bg-[#2E75B6] hover:bg-[#2563eb] text-white font-black rounded-full shadow-sm transition',
  header: 'bg-slate-900/95 backdrop-blur-md border-slate-800',
  border: 'border-slate-800',
  textAccent: 'text-blue-300 font-bold',
  content: 'bg-slate-950',
  surface: 'bg-slate-900',
};

export function getTheme(isDark: boolean): Theme {
  return isDark ? darkTheme : lightTheme;
}

export const hospitalTheme = lightTheme;

export const prioridadStyles = {
  Rojo: 'bg-red-600/90 text-white font-black shadow-sm rounded-full px-3 py-1 border border-red-500/30',
  Amarillo: 'bg-amber-400 text-slate-950 font-black shadow-sm rounded-full px-3 py-1 border border-amber-300',
  Verde: 'bg-emerald-600 dark:bg-emerald-500 text-white font-bold shadow-sm rounded-full px-3 py-1 border border-emerald-400/30',
} as const;