import type { Theme } from '../types';

export const BRAND = {
  navy: '#0f1f33',
  teal: '#0d9488',
  gold: '#d97706',
  blue: '#0284c7',
  blueDark: '#0369a1',
  light: '#f8fafc',
  white: '#ffffff',
} as const;

export const lightTheme: Theme = {
  bg: 'bg-slate-100',
  panel: 'bg-white border-slate-300 shadow-sm text-slate-950',
  panelAlt: 'bg-slate-50 border-slate-300 text-slate-900',
  input: 'bg-white border-slate-300 text-slate-950 placeholder:text-slate-500 focus:border-mdc-blue focus:ring-mdc-blue font-medium',
  text: 'text-slate-950',
  muted: 'text-slate-600',
  accent: 'bg-mdc-blue hover:bg-mdc-blue-dark text-white font-bold',
  accentGreen: 'bg-teal-600 hover:bg-teal-700 text-white font-bold',
  header: 'bg-white border-slate-300',
  border: 'border-slate-300',
  textAccent: 'text-mdc-blue font-bold',
  content: 'bg-slate-100',
  surface: 'bg-white',
};

export const darkTheme: Theme = {
  bg: 'bg-slate-950',
  panel: 'bg-slate-900 border-slate-700 shadow-md text-white',
  panelAlt: 'bg-slate-800/90 border-slate-700 text-slate-100',
  input: 'bg-slate-900 border-slate-600 text-white placeholder:text-slate-400 focus:border-teal-400 focus:ring-teal-400 font-medium',
  text: 'text-white',
  muted: 'text-slate-300',
  accent: 'bg-mdc-blue hover:bg-mdc-blue-dark text-white font-bold',
  accentGreen: 'bg-teal-400 hover:bg-teal-300 text-slate-950 font-black',
  header: 'bg-slate-900 border-slate-700',
  border: 'border-slate-700',
  textAccent: 'text-teal-300 font-bold',
  content: 'bg-slate-950',
  surface: 'bg-slate-900',
};

export function getTheme(isDark: boolean): Theme {
  return isDark ? darkTheme : lightTheme;
}

export const hospitalTheme = lightTheme;

export const prioridadStyles = {
  Rojo: 'bg-red-600 text-white font-black shadow-sm',
  Amarillo: 'bg-amber-400 text-slate-950 font-black shadow-sm',
  Verde: 'bg-teal-600 dark:bg-teal-500 text-white font-bold shadow-sm',
} as const;