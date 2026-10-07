export type TextSizeOption = 'normal' | 'large' | 'xlarge' | 'xxlarge';
export type ContrastMode = 'standard' | 'high';
export type TextWeightOption = 'standard' | 'bold';
export type LayoutDensity = 'standard' | 'comfortable';

export interface UserAccessibilitySettings {
  textSize: TextSizeOption;
  contrast: ContrastMode;
  textWeight: TextWeightOption;
  layoutDensity: LayoutDensity;
  fontFamily: string;
  themeMode?: 'light' | 'dark' | 'system';
}

export const DEFAULT_ACCESSIBILITY_SETTINGS: UserAccessibilitySettings = {
  textSize: 'normal',
  contrast: 'standard',
  textWeight: 'standard',
  layoutDensity: 'standard',
  fontFamily: 'plus-jakarta',
  themeMode: 'system',
};

export const TEXT_SIZE_OPTIONS: {
  id: TextSizeOption;
  label: string;
  sublabel: string;
  scale: number;
  basePx: number;
}[] = [
  { id: 'normal', label: 'Estándar', sublabel: '100% (16px)', scale: 1.0, basePx: 16 },
  { id: 'large', label: 'Grande', sublabel: '115% (18.5px)', scale: 1.15, basePx: 18.5 },
  { id: 'xlarge', label: 'Muy Grande', sublabel: '130% (21px)', scale: 1.30, basePx: 21 },
  { id: 'xxlarge', label: 'Extra Grande', sublabel: '145% (23.2px)', scale: 1.45, basePx: 23.2 },
];

export const CONTRAST_OPTIONS: {
  id: ContrastMode;
  label: string;
  desc: string;
}[] = [
  { id: 'standard', label: 'Contraste Estándar', desc: 'Colores institucionales optimizados con alta relación WCAG AA' },
  { id: 'high', label: 'Alto Contraste Reforzado', desc: 'Bordes nítidos de 2px, máxima separación visual y texto negro/blanco puro' },
];

export const WEIGHT_OPTIONS: {
  id: TextWeightOption;
  label: string;
  desc: string;
}[] = [
  { id: 'standard', label: 'Grosor Regular', desc: 'Trazos limpios estándar' },
  { id: 'bold', label: 'Trazo Reforzado / Semi-Negrita', desc: 'Letras más gruesas y números de dosis/signos más visibles' },
];

export const DENSITY_OPTIONS: {
  id: LayoutDensity;
  label: string;
  desc: string;
}[] = [
  { id: 'standard', label: 'Densidad Estándar', desc: 'Espaciado clínico equilibrado' },
  { id: 'comfortable', label: 'Espaciosa / Táctil', desc: 'Botones e inputs más altos con mayor área de toque (+50px)' },
];

export const ACCESSIBILITY_FONT_OPTIONS: {
  id: string;
  name: string;
  desc: string;
  css: string;
}[] = [
  { id: 'plus-jakarta', name: 'Plus Jakarta Sans', desc: 'Institucional formal (predeterminada)', css: "'Plus Jakarta Sans', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif" },
  { id: 'ibm-plex', name: 'IBM Plex Sans', desc: 'Clínica de alta precisión y formalidad', css: "'IBM Plex Sans', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif" },
  { id: 'inter', name: 'Inter', desc: 'Moderna digital', css: "'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', system-ui, sans-serif" },
  { id: 'atkinson', name: 'Atkinson Hyperlegible', desc: 'Máxima legibilidad visual médica', css: "'Atkinson Hyperlegible', -apple-system, BlinkMacSystemFont, 'Segoe UI', system-ui, sans-serif" },
  { id: 'roboto', name: 'Roboto', desc: 'Reportes y expedientes clínicos', css: "'Roboto', -apple-system, BlinkMacSystemFont, 'Segoe UI', system-ui, sans-serif" },
  { id: 'source-sans', name: 'Source Sans 3', desc: 'Clara para pantallas y monitores', css: "'Source Sans 3', -apple-system, BlinkMacSystemFont, 'Segoe UI', system-ui, sans-serif" },
  { id: 'open-sans', name: 'Open Sans', desc: 'Neutral universal descansada', css: "'Open Sans', -apple-system, BlinkMacSystemFont, 'Segoe UI', system-ui, sans-serif" },
  { id: 'nunito', name: 'Nunito', desc: 'Amigable redondeada', css: "'Nunito', -apple-system, BlinkMacSystemFont, 'Segoe UI', system-ui, sans-serif" },
  { id: 'jetbrains', name: 'JetBrains Mono', desc: 'Monospaciada de alta precisión', css: "'JetBrains Mono', 'Consolas', 'Courier New', monospace" },
];

export const FONT_STYLESHEET_URLS: Record<string, string> = {
  'plus-jakarta': 'https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700;800&display=swap',
  'ibm-plex': 'https://fonts.googleapis.com/css2?family=IBM+Plex+Sans:wght@400;500;600;700&display=swap',
  inter: 'https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&display=swap',
  atkinson: 'https://fonts.googleapis.com/css2?family=Atkinson+Hyperlegible:ital,wght@0,400;0,700;1,400;1,700&display=swap',
  roboto: 'https://fonts.googleapis.com/css2?family=Roboto:wght@400;500;700&display=swap',
  'source-sans': 'https://fonts.googleapis.com/css2?family=Source+Sans+3:wght@400;600;700&display=swap',
  'open-sans': 'https://fonts.googleapis.com/css2?family=Open+Sans:wght@400;600;700&display=swap',
  nunito: 'https://fonts.googleapis.com/css2?family=Nunito:wght@400;600;700;800&display=swap',
  jetbrains: 'https://fonts.googleapis.com/css2?family=JetBrains+Mono:wght@400;600;700&display=swap',
  lato: 'https://fonts.googleapis.com/css2?family=Lato:wght@400;700&display=swap',
  manrope: 'https://fonts.googleapis.com/css2?family=Manrope:wght@400;600;700&display=swap',
  'dm-sans': 'https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500;700&display=swap',
};

export const ALL_FONTS_BUNDLE_URL =
  'https://fonts.googleapis.com/css2?family=Atkinson+Hyperlegible:ital,wght@0,400;0,700;1,400;1,700&family=DM+Sans:wght@400;500;700&family=IBM+Plex+Sans:wght@400;500;600;700&family=Inter:wght@400;500;600;700&family=JetBrains+Mono:wght@400;600;700&family=Lato:wght@400;700&family=Manrope:wght@400;600;700&family=Nunito:wght@400;600;700;800&family=Open+Sans:wght@400;600;700&family=Plus+Jakarta+Sans:wght@400;500;600;700;800&family=Roboto:wght@400;500;700&family=Source+Sans+3:wght@400;600;700&display=swap';

export function ensureFontLoaded(fontId: string): void {
  if (typeof document === 'undefined') return;
  if (document.getElementById('app-fonts-bundle')) return;

  const linkId = `app-font-${fontId}`;
  if (document.getElementById(linkId)) return;

  const url = FONT_STYLESHEET_URLS[fontId];
  if (!url) return;

  const link = document.createElement('link');
  link.id = linkId;
  link.rel = 'stylesheet';
  link.href = url;
  document.head.appendChild(link);
}
