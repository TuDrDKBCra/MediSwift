/**
 * Motor de Detección de Luminancia Relativa (WCAG 2.1)
 * y Auto-adaptación de Contraste para MediSwift.
 */

export interface RgbColor {
  r: number;
  g: number;
  b: number;
}

/**
 * Convierte un color HEX (#RGB, #RRGGBB, #RRGGBBAA) a RGB
 */
export function hexToRgb(hex: string): RgbColor | null {
  const clean = hex.replace('#', '').trim();
  if (clean.length === 3) {
    const r = parseInt(clean[0] + clean[0], 16);
    const g = parseInt(clean[1] + clean[1], 16);
    const b = parseInt(clean[2] + clean[2], 16);
    return isNaN(r) || isNaN(g) || isNaN(b) ? null : { r, g, b };
  }
  if (clean.length === 6 || clean.length === 8) {
    const r = parseInt(clean.substring(0, 2), 16);
    const g = parseInt(clean.substring(2, 4), 16);
    const b = parseInt(clean.substring(4, 6), 16);
    return isNaN(r) || isNaN(g) || isNaN(b) ? null : { r, g, b };
  }
  return null;
}

/**
 * Parsea cadenas de color CSS (hex, rgb, rgba) a RGB
 */
export function parseCssColorToRgb(color: string): RgbColor | null {
  if (!color || color === 'transparent' || color === 'inherit') return null;
  const trimmed = color.trim();
  if (trimmed.startsWith('#')) return hexToRgb(trimmed);

  const rgbMatch = trimmed.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)/i);
  if (rgbMatch) {
    return {
      r: parseInt(rgbMatch[1], 10),
      g: parseInt(rgbMatch[2], 10),
      b: parseInt(rgbMatch[3], 10),
    };
  }
  return null;
}

/**
 * Convierte un canal sRGB [0..255] a espacio lineal (WCAG 2.1)
 */
export function sRgbToLinear(channel: number): number {
  const v = channel / 255;
  return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
}

/**
 * Calcula la luminancia relativa perceptual según estándar WCAG 2.1
 * Rango retornado: [0.0 (negro absoluto), 1.0 (blanco puro)]
 */
export function calculateRelativeLuminance(r: number, g: number, b: number): number {
  return 0.2126 * sRgbToLinear(r) + 0.7152 * sRgbToLinear(g) + 0.0722 * sRgbToLinear(b);
}

/**
 * Determina si un color de fondo se considera 'oscuro'
 * Umbral 0.42: por debajo requiere elementos y letras claros/blancos
 */
export function isBackgroundDark(color: string): boolean {
  const rgb = parseCssColorToRgb(color);
  if (!rgb) return true; // Default a fondo oscuro en MediSwift
  const luminance = calculateRelativeLuminance(rgb.r, rgb.g, rgb.b);
  return luminance < 0.42;
}

/**
 * Calcula el ratio de contraste numérico entre dos colores (WCAG 2.1)
 * Rango: 1.0:1 a 21.0:1
 */
export function calculateContrastRatio(color1: string, color2: string): number {
  const rgb1 = parseCssColorToRgb(color1);
  const rgb2 = parseCssColorToRgb(color2);
  if (!rgb1 || !rgb2) return 1.0;

  const l1 = calculateRelativeLuminance(rgb1.r, rgb1.g, rgb1.b);
  const l2 = calculateRelativeLuminance(rgb2.r, rgb2.g, rgb2.b);

  const lighter = Math.max(l1, l2);
  const darker = Math.min(l1, l2);
  return (lighter + 0.05) / (darker + 0.05);
}
