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
  darkCanvas: '#0B132B',
  darkSurface: '#131D33',
  m3Primary: '#0B2F64',
  m3PrimaryContainer: '#D6E3F0',
  m3OnPrimary: '#ffffff',
  m3Surface: '#F3F8FC',
  m3SurfaceContainer: '#EAF2FA',
} as const;

export const lightTheme: Theme = {
  bg: 'bg-[#F3F8FC]',
  panel: 'bg-white border-slate-300/90 shadow-md text-slate-950 rounded-2xl',
  panelAlt: 'bg-[#EAF2FA] border-slate-300 text-slate-950 rounded-xl',
  input: 'bg-white border-slate-400 text-slate-950 placeholder:text-slate-600 focus:border-[#0B2F64] focus:ring-2 focus:ring-[#0B2F64]/30 font-semibold rounded-xl transition duration-150 shadow-sm',
  text: 'text-slate-950 font-medium',
  muted: 'text-slate-700 font-semibold',
  accent: 'bg-[#0B2F64] hover:bg-[#1F4E79] text-white font-black rounded-full shadow-md transition duration-150',
  accentGreen: 'bg-[#1F4E79] hover:bg-[#0B2F64] text-white font-black rounded-full shadow-md transition duration-150',
  header: 'bg-white border-slate-300 shadow-sm',
  border: 'border-slate-300',
  textAccent: 'text-[#0B2F64] font-black',
  content: 'bg-[#F3F8FC]',
  surface: 'bg-white',
};

export const darkTheme: Theme = {
  bg: 'bg-[#0B132B]',
  panel: 'bg-[#131D33] border-white/10 shadow-xl text-white rounded-2xl',
  panelAlt: 'bg-[#192642] border-white/10 text-white rounded-xl',
  input: 'bg-[#0F172A] border-white/10 text-white placeholder:text-slate-400 focus:border-sky-400 focus:ring-2 focus:ring-sky-400/30 font-semibold rounded-xl transition duration-150 shadow-sm',
  text: 'text-white font-medium',
  muted: 'text-slate-200 font-semibold',
  accent: 'bg-sky-400 hover:bg-sky-300 text-slate-950 font-black rounded-full shadow-md transition duration-150',
  accentGreen: 'bg-[#2E75B6] hover:bg-sky-400 text-white font-black rounded-full shadow-md transition duration-150',
  header: 'bg-[#0F172A]/95 backdrop-blur-md border-white/10 shadow-sm',
  border: 'border-white/10',
  textAccent: 'text-sky-300 font-black',
  content: 'bg-[#0B132B]',
  surface: 'bg-[#131D33]',
};

export function getTheme(isDark: boolean): Theme {
  return isDark ? darkTheme : lightTheme;
}

export const hospitalTheme = lightTheme;

/** Triage: contraste legible en claro y oscuro */
export const prioridadStyles = {
  Rojo: 'bg-red-600 text-white font-black shadow-sm rounded-full px-3 py-1 border border-red-400/40 dark:border-red-300/40',
  Naranja: 'bg-orange-500 text-white font-black shadow-sm rounded-full px-3 py-1 border border-orange-400/40 dark:border-orange-300/40',
  Amarillo: 'bg-amber-400 text-slate-950 font-black shadow-sm rounded-full px-3 py-1 border border-amber-300 dark:border-amber-200/50',
  Verde: 'bg-emerald-600 dark:bg-emerald-500 text-white font-bold shadow-sm rounded-full px-3 py-1 border border-emerald-400/40',
  Azul: 'bg-blue-600 dark:bg-blue-500 text-white font-bold shadow-sm rounded-full px-3 py-1 border border-blue-400/40',
} as const;
