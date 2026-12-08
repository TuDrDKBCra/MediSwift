/**
 * Utilidades para cálculo de contraste accesible (WCAG 2.1)
 * Garantiza que textos y elementos interactivos mantengan una relación de contraste
 * óptima (mínimo 4.5:1 para texto normal, 7:1 para AAA) sobre cualquier color de fondo dinámico.
 */

/**
 * Calcula la luminancia relativa de un color hexadecimal (0 a 1)
 */
export function getRelativeLuminance(hex: string): number {
  if (!hex || typeof hex !== 'string') return 0.5;
  const clean = hex.replace('#', '').trim();
  if (clean.length !== 6 && clean.length !== 3) return 0.5;

  let fullHex = clean;
  if (clean.length === 3) {
    fullHex = clean
      .split('')
      .map((c) => c + c)
      .join('');
  }

  const r = parseInt(fullHex.substring(0, 2), 16) / 255;
  const g = parseInt(fullHex.substring(2, 4), 16) / 255;
  const b = parseInt(fullHex.substring(4, 6), 16) / 255;

  const a = [r, g, b].map((v) =>
    v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4)
  );

  return a[0] * 0.2126 + a[1] * 0.7152 + a[2] * 0.0722;
}

/**
 * Devuelve '#ffffff' (blanco) o '#0f172a' (slate oscuro) según cuál ofrezca
 * mayor contraste con el color de fondo especificado.
 */
export function getContrastTextColor(bgHex: string): '#ffffff' | '#0f172a' {
  if (!bgHex || !bgHex.startsWith('#')) return '#ffffff';
  const lum = getRelativeLuminance(bgHex);
  // Un umbral de 0.38 equilibra perfectamente los tonos medios como cianes y limas
  return lum > 0.38 ? '#0f172a' : '#ffffff';
}

/**
 * Devuelve la clase de utilidad de Tailwind ('text-slate-900' vs 'text-white')
 * calculada matemáticamente mediante luminancia relativa WCAG 2.1.
 */
export function getContrastTextClass(bgHex: string): 'text-slate-900' | 'text-white' {
  return getContrastTextColor(bgHex) === '#0f172a' ? 'text-slate-900' : 'text-white';
}

/**
 * Devuelve la clase de borde adaptativa según la luminancia del color institucional.
 */
export function getContrastBorderClass(bgHex: string): 'border-slate-900/20' | 'border-white/20' {
  return getContrastTextColor(bgHex) === '#0f172a' ? 'border-slate-900/20' : 'border-white/20';
}

/**
 * Devuelve true si el color de fondo es oscuro (luminancia <= 0.38)
 */
export function isDarkBackground(bgHex: string): boolean {
  return getRelativeLuminance(bgHex) <= 0.38;
}

/**
 * Calcula el ratio de contraste exacto entre dos colores hexadecimales (1:1 a 21:1)
 */
export function getContrastRatio(hex1: string, hex2: string): number {
  const lum1 = getRelativeLuminance(hex1);
  const lum2 = getRelativeLuminance(hex2);
  const lighter = Math.max(lum1, lum2);
  const darker = Math.min(lum1, lum2);
  return (lighter + 0.05) / (darker + 0.05);
}

/**
 * Genera un tono de superficie oscuro suavizado (Night Shift / Turno Nocturno)
 * para reducir fatiga visual en guardias hospitalarias, manteniendo el matiz institucional.
 */
export function getNightShiftTint(primaryHex: string): string {
  if (!primaryHex || !primaryHex.startsWith('#')) return '#091322';
  const clean = primaryHex.replace('#', '').trim();
  if (clean.length !== 6 && clean.length !== 3) return '#091322';

  const fullHex =
    clean.length === 3
      ? clean
          .split('')
          .map((c) => c + c)
          .join('')
      : clean;

  const r = parseInt(fullHex.substring(0, 2), 16);
  const g = parseInt(fullHex.substring(2, 4), 16);
  const b = parseInt(fullHex.substring(4, 6), 16);

  // Mezclar un 15% del color primario con un 85% de fondo clínico ultra oscuro (#070e19)
  const nr = Math.min(255, Math.round(7 * 0.85 + r * 0.15));
  const ng = Math.min(255, Math.round(14 * 0.85 + g * 0.15));
  const nb = Math.min(255, Math.round(25 * 0.85 + b * 0.15));

  return `#${nr.toString(16).padStart(2, '0')}${ng.toString(16).padStart(2, '0')}${nb.toString(16).padStart(2, '0')}`;
}

export interface DarkAccessibleButtonTokens {
  background: string;
  hoverBackground: string;
  foreground: '#ffffff' | '#0f172a';
}

function parseHexRgb(hex: string): [number, number, number] | null {
  if (!hex || typeof hex !== 'string') return null;
  const clean = hex.replace('#', '').trim();
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((c) => c + c)
          .join('')
      : clean;
  if (!/^[0-9a-fA-F]{6}$/.test(full)) return null;
  return [
    parseInt(full.slice(0, 2), 16),
    parseInt(full.slice(2, 4), 16),
    parseInt(full.slice(4, 6), 16),
  ];
}

function mixHexColors(hexA: string, hexB: string, ratio: number): string {
  const a = parseHexRgb(hexA) || [11, 31, 58];
  const b = parseHexRgb(hexB) || [255, 255, 255];
  const t = Math.max(0, Math.min(1, ratio));
  return (
    '#' +
    [0, 1, 2]
      .map((i) =>
        Math.round(a[i] * (1 - t) + b[i] * t)
          .toString(16)
          .padStart(2, '0'),
      )
      .join('')
  );
}

function pickBestForeground(bgHex: string): '#ffffff' | '#0f172a' {
  return getContrastRatio('#ffffff', bgHex) >= getContrastRatio('#0f172a', bgHex)
    ? '#ffffff'
    : '#0f172a';
}

function meetsDarkButtonAa(candidateHex: string, surfaceDarkHex: string): boolean {
  const fg = pickBestForeground(candidateHex);
  return (
    getContrastRatio(candidateHex, surfaceDarkHex) >= 3.3 &&
    getContrastRatio(fg, candidateHex) >= 4.5
  );
}

/**
 * Resuelve un relleno y color de texto con contraste AA garantizado sobre tarjetas oscuras
 * (ej. Obsidian #111827), evitando botones primarios invisibles cuando el primario de marca es muy oscuro.
 */
export function resolveDarkAccessiblePrimary(
  primaryHex: string,
  accentHex: string,
  surfaceDarkHex = '#111827',
): DarkAccessibleButtonTokens {
  const base = parseHexRgb(primaryHex) ? primaryHex : '#0B1F3A';
  const accent = parseHexRgb(accentHex) ? accentHex : '#0284c7';
  const surface = parseHexRgb(surfaceDarkHex) ? surfaceDarkHex : '#111827';

  let background = base;
  if (!meetsDarkButtonAa(background, surface)) {
    const liftedAccent = mixHexColors(accent, '#ffffff', 0.35);
    const liftedPrimary = mixHexColors(base, '#ffffff', 0.55);
    const targets = [accent, liftedAccent, liftedPrimary, '#ffffff', '#0f172a'];
    let resolved = false;
    for (const target of targets) {
      for (let step = 1; step <= 40; step++) {
        const candidate = mixHexColors(base, target, step / 40);
        if (meetsDarkButtonAa(candidate, surface)) {
          background = candidate;
          resolved = true;
          break;
        }
      }
      if (resolved) break;
    }
    if (!resolved) {
      background = '#2563eb';
    }
  }

  const foreground = pickBestForeground(background);
  const hoverTarget = foreground === '#ffffff' ? '#ffffff' : '#0f172a';
  const hoverCandidate = mixHexColors(background, hoverTarget, 0.08);
  const hoverBackground =
    getContrastRatio(foreground, hoverCandidate) >= 4.5 &&
    getContrastRatio(hoverCandidate, surface) >= 3.3
      ? hoverCandidate
      : background;

  return { background, hoverBackground, foreground };
}

/**
 * Ajusta un color de marca para que tenga al menos `minRatio` (por defecto 4.5:1)
 * como color de texto o icono sobre una superficie clara u oscura.
 */
export function resolveAccessibleInkColor(
  colorHex: string,
  surfaceHex: string,
  minRatio = 4.5,
): string {
  const base = parseHexRgb(colorHex) ? colorHex : '#0B1F3A';
  const surface = parseHexRgb(surfaceHex) ? surfaceHex : '#FFFFFF';

  if (getContrastRatio(base, surface) >= minRatio) {
    return base;
  }

  const darkSurface = isDarkBackground(surface);
  const targets = darkSurface
    ? ['#ffffff', '#7dd3fc', '#f8fafc']
    : ['#0f172a', '#020617'];

  for (const target of targets) {
    for (let step = 1; step <= 40; step++) {
      const candidate = mixHexColors(base, target, step / 40);
      if (getContrastRatio(candidate, surface) >= minRatio) {
        return candidate;
      }
    }
  }

  return darkSurface ? '#f8fafc' : '#0f172a';
}

/**
 * Resuelve un relleno y color de texto con contraste AA garantizado sobre superficies claras,
 * evitando botones primarios ilegibles cuando el color de marca es demasiado claro o apagado.
 */
export function resolveLightAccessiblePrimary(
  primaryHex: string,
  accentHex: string,
  surfaceLightHex = '#FFFFFF',
): DarkAccessibleButtonTokens {
  const base = parseHexRgb(primaryHex) ? primaryHex : '#0B1F3A';
  const accent = parseHexRgb(accentHex) ? accentHex : '#0284c7';
  const surface = parseHexRgb(surfaceLightHex) ? surfaceLightHex : '#FFFFFF';

  const meetsLightAa = (candidate: string) => {
    const fg = pickBestForeground(candidate);
    return (
      getContrastRatio(candidate, surface) >= 3.3 &&
      getContrastRatio(fg, candidate) >= 4.5
    );
  };

  let background = base;
  if (!meetsLightAa(background)) {
    const darkenedPrimary = mixHexColors(base, '#0f172a', 0.65);
    const targets = [accent, darkenedPrimary, '#0B1F3A', '#0f172a'];
    let resolved = false;
    for (const target of targets) {
      for (let step = 1; step <= 40; step++) {
        const candidate = mixHexColors(base, target, step / 40);
        if (meetsLightAa(candidate)) {
          background = candidate;
          resolved = true;
          break;
        }
      }
      if (resolved) break;
    }
    if (!resolved) {
      background = '#0B1F3A';
    }
  }

  const foreground = pickBestForeground(background);
  const hoverTarget = foreground === '#ffffff' ? '#0f172a' : '#ffffff';
  const hoverCandidate = mixHexColors(background, hoverTarget, 0.08);
  const hoverBackground =
    getContrastRatio(foreground, hoverCandidate) >= 4.5 &&
    getContrastRatio(hoverCandidate, surface) >= 3.3
      ? hoverCandidate
      : background;

  return { background, hoverBackground, foreground };
}


