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
  { id: 'plus-jakarta', name: 'Plus Jakarta Sans', desc: 'Institucional formal (predeterminada)', css: '"Plus Jakarta Sans", sans-serif' },
  { id: 'ibm-plex', name: 'IBM Plex Sans', desc: 'Clínica de alta precisión y formalidad', css: '"IBM Plex Sans", sans-serif' },
  { id: 'inter', name: 'Inter', desc: 'Moderna digital', css: 'Inter, sans-serif' },
  { id: 'atkinson', name: 'Atkinson Hyperlegible', desc: 'Máxima legibilidad visual médica', css: 'Atkinson Hyperlegible, sans-serif' },
  { id: 'roboto', name: 'Roboto', desc: 'Reportes y expedientes clínicos', css: 'Roboto, sans-serif' },
  { id: 'source-sans', name: 'Source Sans 3', desc: 'Clara para pantallas y monitores', css: '"Source Sans 3", sans-serif' },
  { id: 'open-sans', name: 'Open Sans', desc: 'Neutral universal descansada', css: '"Open Sans", sans-serif' },
  { id: 'nunito', name: 'Nunito', desc: 'Amigable redondeada', css: 'Nunito, sans-serif' },
  { id: 'jetbrains', name: 'JetBrains Mono', desc: 'Monospaciada de alta precisión', css: '"JetBrains Mono", monospace' },
];
