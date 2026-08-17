import type { Theme } from '../types';

export const BRAND = {
  navy: '#1A2E4A',
  teal: '#2EC4B6',
  gold: '#F4B400',
  blue: '#0077B6',
  blueDark: '#005F8F',
  light: '#F4F8FB',
  white: '#FFFFFF',
} as const;

export const lightTheme: Theme = {
  bg: 'bg-slate-100',
  panel: 'bg-white border-slate-200 shadow-sm',
  panelAlt: 'bg-slate-50 border-slate-200',
  input: 'bg-white border-slate-300 text-slate-900 placeholder:text-slate-400 focus:border-mdc-blue focus:ring-mdc-blue',
  text: 'text-slate-900',
  muted: 'text-slate-500',
  accent: 'bg-mdc-blue hover:bg-mdc-blue-dark text-white',
  accentGreen: 'bg-mdc-teal hover:opacity-90 text-white',
  header: 'bg-white border-slate-200',
  border: 'border-slate-200',
  textAccent: 'text-mdc-blue',
  content: 'bg-slate-100',
  surface: 'bg-white',
};

export const darkTheme: Theme = {
  bg: 'bg-slate-900',
  panel: 'bg-slate-800 border-slate-700 shadow-md',
  panelAlt: 'bg-slate-800/50 border-slate-700',
  input: 'bg-slate-900 border-slate-700 text-slate-50 placeholder:text-slate-400 focus:border-mdc-blue',
  text: 'text-slate-50',
  muted: 'text-slate-400',
  accent: 'bg-mdc-blue hover:bg-mdc-blue-dark text-white',
  accentGreen: 'bg-mdc-teal hover:opacity-90 text-white',
  header: 'bg-slate-900 border-slate-800',
  border: 'border-slate-700',
  textAccent: 'text-mdc-teal',
  content: 'bg-slate-900',
  surface: 'bg-slate-800',
};

export function getTheme(isDark: boolean): Theme {
  return isDark ? darkTheme : lightTheme;
}

export const hospitalTheme = lightTheme;

export const prioridadStyles = {
  Rojo: 'bg-red-600 text-white',
  Amarillo: 'bg-mdc-gold text-[#0a1525]',
  Verde: 'bg-mdc-teal text-white',
} as const;