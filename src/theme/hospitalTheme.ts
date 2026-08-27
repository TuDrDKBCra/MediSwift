import type { Theme } from '../types';

export const BRAND = {
  navy: '#0f1f33',
  teal: '#006a6a',
  gold: '#d97706',
  blue: '#006a6a',
  blueDark: '#004f4f',
  light: '#f7fafa',
  white: '#ffffff',
  m3Primary: '#006a6a',
  m3PrimaryContainer: '#9cf1f0',
  m3OnPrimary: '#ffffff',
  m3Surface: '#f7fafa',
  m3SurfaceContainer: '#eceeee',
} as const;

export const lightTheme: Theme = {
  bg: 'bg-slate-100',
  panel: 'bg-white border-slate-200/90 shadow-sm text-slate-950 rounded-2xl',
  panelAlt: 'bg-slate-50/80 border-slate-200 text-slate-900 rounded-xl',
  input: 'bg-white border-slate-300 text-slate-950 placeholder:text-slate-500 focus:border-teal-600 focus:ring-2 focus:ring-teal-500/20 font-medium rounded-xl transition',
  text: 'text-slate-950',
  muted: 'text-slate-600',
  accent: 'bg-[#006a6a] hover:bg-[#004f4f] text-white font-bold rounded-full shadow-sm transition',
  accentGreen: 'bg-[#006a6a] hover:bg-[#004f4f] text-white font-bold rounded-full shadow-sm transition',
  header: 'bg-white/95 backdrop-blur-md border-slate-200/80',
  border: 'border-slate-200',
  textAccent: 'text-teal-700 font-bold',
  content: 'bg-slate-100',
  surface: 'bg-white',
};

export const darkTheme: Theme = {
  bg: 'bg-slate-950',
  panel: 'bg-slate-900/95 border-slate-800 shadow-md text-white rounded-2xl',
  panelAlt: 'bg-slate-800/80 border-slate-700/80 text-slate-100 rounded-xl',
  input: 'bg-slate-900 border-slate-700 text-white placeholder:text-slate-400 focus:border-teal-400 focus:ring-2 focus:ring-teal-400/20 font-medium rounded-xl transition',
  text: 'text-white',
  muted: 'text-slate-300',
  accent: 'bg-[#2dd4bf] hover:bg-[#5eead4] text-slate-950 font-bold rounded-full shadow-sm transition',
  accentGreen: 'bg-[#2dd4bf] hover:bg-[#5eead4] text-slate-950 font-black rounded-full shadow-sm transition',
  header: 'bg-slate-900/95 backdrop-blur-md border-slate-800',
  border: 'border-slate-800',
  textAccent: 'text-teal-300 font-bold',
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
  Verde: 'bg-teal-600 dark:bg-teal-500 text-white font-bold shadow-sm rounded-full px-3 py-1 border border-teal-400/30',
} as const;