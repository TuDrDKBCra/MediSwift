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
  panel: 'bg-white border-slate-400 shadow-md text-slate-950 rounded-2xl',
  panelAlt: 'bg-slate-100 border-slate-400 text-slate-950 rounded-xl',
  input: 'bg-white border-slate-500 text-slate-950 placeholder:text-slate-700 focus:border-[#0B2F64] focus:ring-2 focus:ring-[#0B2F64]/30 font-semibold rounded-xl transition shadow-sm',
  text: 'text-slate-950 font-medium',
  muted: 'text-slate-800 font-semibold',
  accent: 'bg-[#0B2F64] hover:bg-[#1F4E79] text-white font-black rounded-full shadow-md transition',
  accentGreen: 'bg-[#1F4E79] hover:bg-[#0B2F64] text-white font-black rounded-full shadow-md transition',
  header: 'bg-white border-slate-400 shadow-sm',
  border: 'border-slate-400',
  textAccent: 'text-[#0B2F64] font-black',
  content: 'bg-slate-200',
  surface: 'bg-white',
};

export const darkTheme: Theme = {
  bg: 'bg-[#0B132B]',
  panel: 'bg-[#131D33] border-slate-600 shadow-xl text-white rounded-2xl',
  panelAlt: 'bg-[#192642] border-slate-600 text-white rounded-xl',
  input: 'bg-[#0F172A] border-slate-500 text-white placeholder:text-slate-300 focus:border-blue-400 focus:ring-2 focus:ring-blue-400/30 font-semibold rounded-xl transition shadow-sm',
  text: 'text-white font-medium',
  muted: 'text-slate-100 font-semibold',
  accent: 'bg-[#38bdf8] hover:bg-[#7dd3fc] text-slate-950 font-black rounded-full shadow-md transition',
  accentGreen: 'bg-[#2E75B6] hover:bg-[#38bdf8] text-white font-black rounded-full shadow-md transition',
  header: 'bg-[#0F172A] backdrop-blur-md border-slate-700 shadow-sm',
  border: 'border-slate-600',
  textAccent: 'text-sky-300 font-black',
  content: 'bg-[#0B132B]',
  surface: 'bg-[#131D33]',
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