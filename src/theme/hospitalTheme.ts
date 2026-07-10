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
  bg: 'bg-[#e8eef2]',
  panel: 'bg-white border-slate-300 shadow-sm',
  panelAlt: 'bg-slate-50 border-slate-200',
  input: 'bg-white border-slate-300 text-mdc-navy placeholder:text-slate-400',
  text: 'text-mdc-navy',
  muted: 'text-slate-500',
  accent: 'bg-mdc-blue hover:bg-mdc-blue-dark text-white',
  accentGreen: 'bg-mdc-teal hover:opacity-90 text-white',
  header: 'bg-white border-slate-200',
  border: 'border-slate-300',
  textAccent: 'text-mdc-blue',
  content: 'bg-[#e8eef2]',
  surface: 'bg-white',
};

export const darkTheme: Theme = {
  bg: 'bg-slate-950',
  panel: 'bg-slate-800 border-slate-600 shadow-md',
  panelAlt: 'bg-slate-900 border-slate-700',
  input: 'bg-slate-900 border-slate-600 text-slate-100 placeholder:text-slate-500',
  text: 'text-slate-100',
  muted: 'text-slate-400',
  accent: 'bg-mdc-blue hover:bg-mdc-blue-dark text-white',
  accentGreen: 'bg-mdc-teal hover:opacity-90 text-white',
  header: 'bg-slate-900 border-slate-700',
  border: 'border-slate-600',
  textAccent: 'text-mdc-teal',
  content: 'bg-slate-950',
  surface: 'bg-slate-800',
};

export function getTheme(isDark: boolean): Theme {
  return isDark ? darkTheme : lightTheme;
}

export const hospitalTheme = lightTheme;

export const prioridadStyles = {
  Rojo: 'bg-red-600 text-white',
  Amarillo: 'bg-mdc-gold text-mdc-navy',
  Verde: 'bg-mdc-teal text-white',
} as const;