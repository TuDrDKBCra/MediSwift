export type PacsTab = 'visor' | 'estudio' | 'reporte';

export interface PacsWindowPreset {
  id: string;
  label: string;
  shortLabel: string;
  wc: number;
  ww: number;
  invert: boolean;
  title: string;
}

export const PACS_WINDOW_PRESETS: PacsWindowPreset[] = [
  {
    id: 'standard',
    label: 'Estándar',
    shortLabel: 'Estándar',
    wc: 100,
    ww: 100,
    invert: false,
    title: 'Ventana Estándar de Radiografía / Escala Completa',
  },
  {
    id: 'lung',
    label: 'TC Pulmón',
    shortLabel: 'Pulmón',
    wc: 65,
    ww: 150,
    invert: false,
    title: 'TC Pulmón (Ventana Pulmonar: -600 / 1500 HU)',
  },
  {
    id: 'bone',
    label: 'TC Hueso',
    shortLabel: 'Hueso',
    wc: 135,
    ww: 200,
    invert: false,
    title: 'TC Hueso (Ventana Ósea: 350 / 2000 HU)',
  },
  {
    id: 'soft',
    label: 'TC Blandos',
    shortLabel: 'Blandos',
    wc: 105,
    ww: 125,
    invert: false,
    title: 'TC Tejidos Blandos / Mediastino / Abdomen (40 / 350 HU)',
  },
  {
    id: 'brain',
    label: 'TC Cerebro',
    shortLabel: 'Cerebro',
    wc: 110,
    ww: 170,
    invert: false,
    title: 'TC Cerebro / Fosa posterior (40 / 80 HU)',
  },
  {
    id: 'mri',
    label: 'RM T1/T2',
    shortLabel: 'RM',
    wc: 95,
    ww: 130,
    invert: false,
    title: 'Resonancia Magnética (RM ponderada T1/T2)',
  },
];
