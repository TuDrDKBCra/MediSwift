import type { CSSProperties } from 'react';
import { ASEGURADORAS_CON_FORMATOS } from '../constants/aseguradoras';

const ALIASES: Record<string, string> = {
  qualitas: 'Quálitas',
  'qualitas compania de seguros': 'Quálitas',
  'qualitas seguros': 'Quálitas',
  'qualitas-seguros': 'Quálitas',
  'qualitas salud': 'Quálitas',
  'qualitas-salud': 'Quálitas',
  'aseg qualitas': 'Quálitas',
  'aseg qualitas salud': 'Quálitas',
  chubb: 'CHUBB',
  'chubb seguros': 'CHUBB',
  'chubb-seguros': 'CHUBB',
  'chubb seguros mexico': 'CHUBB',
  'aseg chubb': 'CHUBB',
  'chubb siam': 'CHUBB_SIAM',
  'chubb/siam': 'CHUBB_SIAM',
  'aseg chubb siam': 'CHUBB_SIAM',
  pemex: 'PEMEX',
  'pemex amhi': 'PEMEX',
  'aseg pemex': 'PEMEX',
  mapfre: 'Mapfre',
  'mapfre mexico': 'Mapfre',
  'mapfre seguros': 'Mapfre',
  particular: 'Particular',
  'paciente particular': 'Particular',
  'sin seguro': 'Particular',
  'consulta privada': 'Consultas privadas',
  consulta_privada: 'Consultas privadas',
  'consultas privadas': 'Consultas privadas',
  'consultas-privadas': 'Consultas privadas',
  'general de seguros': 'General de Seguros',
  'general seguros': 'General de Seguros',
  'aseg general': 'General de Seguros',
  'aseg general de seguros': 'General de Seguros',
  aseg_general: 'General de Seguros',
  aseg_general_de_seguros: 'General de Seguros',
  'convenio laser': 'Convenio Láser',
  'convenio-laser': 'Convenio Láser',
  aseg_laser: 'Convenio Láser',
  'aseg laser': 'Convenio Láser',
  'convenio farms': 'Convenio Farms LLC',
  'convenio-farms': 'Convenio Farms LLC',
  'convenio farms llc': 'Convenio Farms LLC',
  'farms llc': 'Convenio Farms LLC',
  aseg_farms: 'Convenio Farms LLC',
  'aseg farms': 'Convenio Farms LLC',
};

function normalizeKey(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[_/-]+/g, ' ')
    .replace(/\s+/g, ' ');
}

function stripNumericTail(key: string): string {
  return key.replace(/\s+\d+$/, '').trim();
}

function titleCase(key: string): string {
  return key
    .split(' ')
    .filter(Boolean)
    .map((w) => (w.length <= 3 ? w.toUpperCase() : w.charAt(0).toUpperCase() + w.slice(1)))
    .join(' ');
}

/** Nombre comercial para UI. Conserva el valor crudo en datos. */
export function insurerDisplayName(raw?: string | null): string {
  const v = (raw || '').trim();
  if (!v) return 'Particular';

  const key = normalizeKey(v);
  const stripped = stripNumericTail(key);

  // Consultar primero el catálogo vivo de AcheSwift si existe en localStorage
  if (typeof localStorage !== 'undefined') {
    try {
      const acheRaw = localStorage.getItem('hc_aseguradoras_cat');
      if (acheRaw) {
        const list = JSON.parse(acheRaw) as Array<Record<string, unknown>>;
        if (Array.isArray(list)) {
          const hit = list.find((a) => {
            if (!a) return false;
            const id = normalizeKey(String(a.id || ''));
            const alias = normalizeKey(String(a.alias || ''));
            const nombre = normalizeKey(String(a.nombre || ''));
            const prevAliases = Array.isArray(a.previousAliases) ? a.previousAliases : [];
            return (
              String(a.id || '') === v ||
              (id && (id === key || id === stripped)) ||
              (alias && (alias === key || alias === stripped)) ||
              (nombre && (nombre === key || nombre === stripped)) ||
              prevAliases.some((pa) => {
                const pNorm = normalizeKey(String(pa || ''));
                return pNorm && (pNorm === key || pNorm === stripped);
              })
            );
          });
          if (hit) {
            return String(hit.alias || hit.nombre || hit.id || v).trim();
          }
        }
      }
    } catch {
      /* localStorage no disponible o ilegible */
    }
  }

  if (ALIASES[key]) return ALIASES[key];
  if (ALIASES[stripped]) return ALIASES[stripped];
  if (ALIASES[stripped.replace(/ /g, '_')]) return ALIASES[stripped.replace(/ /g, '_')];

  const catalog = ASEGURADORAS_CON_FORMATOS.find((a) => {
    const id = normalizeKey(a.id);
    const nombre = normalizeKey(a.nombre);
    return id === key || id === stripped || nombre === key || nombre === stripped;
  });
  if (catalog) return catalog.nombre;

  if (/^aseg /.test(stripped)) return titleCase(stripped.replace(/^aseg /, ''));
  if (key === stripped && !/[_-]/.test(v) && /[A-ZÁÉÍÓÚ]/.test(v) && v.length > 3) return v;
  return titleCase(stripped);
}

function normalizeHexColor(rawHex?: string | null): string {
  const s = String(rawHex ?? '').trim();
  const m6 = s.match(/^#([0-9a-f]{6})$/i);
  if (m6) return `#${m6[1].toLowerCase()}`;
  const m3 = s.match(/^#([0-9a-f]{3})$/i);
  if (m3) return `#${m3[1].split('').map((c) => c + c).join('').toLowerCase()}`;
  return '';
}

/** Resuelve el color hex asignado en AcheSwift (`hc_aseguradoras_cat` / catálogo). */
export function insurerColor(raw?: string | null): string {
  const v = (raw || '').trim();
  if (!v) return '#64748b';
  const key = normalizeKey(v);
  const stripped = stripNumericTail(key);

  if (typeof localStorage !== 'undefined') {
    try {
      const acheRaw = localStorage.getItem('hc_aseguradoras_cat');
      if (acheRaw) {
        const list = JSON.parse(acheRaw) as Array<Record<string, unknown>>;
        if (Array.isArray(list)) {
          const hit = list.find((a) => {
            if (!a) return false;
            const id = normalizeKey(String(a.id || ''));
            const alias = normalizeKey(String(a.alias || ''));
            const nombre = normalizeKey(String(a.nombre || ''));
            const prevAliases = Array.isArray(a.previousAliases) ? a.previousAliases : [];
            return (
              String(a.id || '') === v ||
              (id && (id === key || id === stripped)) ||
              (alias && (alias === key || alias === stripped)) ||
              (nombre && (nombre === key || nombre === stripped)) ||
              prevAliases.some((pa) => {
                const pNorm = normalizeKey(String(pa || ''));
                return pNorm && (pNorm === key || pNorm === stripped);
              })
            );
          });
          const liveHex = hit ? normalizeHexColor(String(hit.color || '')) : '';
          if (liveHex) return liveHex;
        }
      }
    } catch {
      /* localStorage no disponible o ilegible */
    }
  }

  const aliasTarget =
    ALIASES[key] || ALIASES[stripped] || ALIASES[stripped.replace(/ /g, '_')] || '';
  const aliasNorm = aliasTarget ? normalizeKey(aliasTarget) : '';

  const catalog = ASEGURADORAS_CON_FORMATOS.find((a) => {
    const id = normalizeKey(a.id);
    const nombre = normalizeKey(a.nombre);
    return (
      id === key ||
      id === stripped ||
      nombre === key ||
      nombre === stripped ||
      (aliasNorm && (id === aliasNorm || nombre === aliasNorm))
    );
  });
  const catHex = catalog ? normalizeHexColor(catalog.color) : '';
  if (catHex) return catHex;

  if (
    key === 'particular' ||
    key === 'consulta privada' ||
    key === 'consultas privadas' ||
    key === 'sin seguro' ||
    key === 'privado'
  ) {
    return '#64748b';
  }
  return '#0284c7';
}

/** Variables CSS para renderizar etiquetas de aseguradora legibles en modo claro y oscuro. */
export function insurerBadgeCssVars(raw?: string | null): CSSProperties {
  const hex = insurerColor(raw);
  const r = parseInt(hex.slice(1, 3), 16);
  const g = parseInt(hex.slice(3, 5), 16);
  const b = parseInt(hex.slice(5, 7), 16);
  const L = (0.299 * r + 0.587 * g + 0.114 * b) / 255;

  const bgLight = `rgba(${r},${g},${b},${L > 0.72 ? 0.24 : 0.13})`;
  const bdLight =
    L > 0.72
      ? `rgba(${Math.round(r * 0.65)},${Math.round(g * 0.65)},${Math.round(b * 0.65)},0.5)`
      : `rgba(${r},${g},${b},0.38)`;
  let fgLight = hex;
  if (L > 0.62) {
    fgLight = `rgb(${Math.round(r * 0.48)},${Math.round(g * 0.42)},${Math.round(b * 0.25)})`;
  } else if (L > 0.45) {
    fgLight = `rgb(${Math.round(r * 0.72)},${Math.round(g * 0.72)},${Math.round(b * 0.72)})`;
  }

  const bgDark = `rgba(${r},${g},${b},${L < 0.25 ? 0.34 : 0.22})`;
  const bdDark =
    L < 0.25
      ? `rgba(${Math.round(r + (255 - r) * 0.45)},${Math.round(g + (255 - g) * 0.45)},${Math.round(b + (255 - b) * 0.45)},0.55)`
      : `rgba(${r},${g},${b},0.48)`;
  let fgDark = hex;
  if (L < 0.48) {
    fgDark = `rgb(${Math.round(r + (255 - r) * 0.62)},${Math.round(g + (255 - g) * 0.62)},${Math.round(b + (255 - b) * 0.62)})`;
  }

  return {
    ['--aseg-dot' as string]: hex,
    ['--aseg-bg' as string]: bgLight,
    ['--aseg-fg' as string]: fgLight,
    ['--aseg-bd' as string]: bdLight,
    ['--aseg-bg-dark' as string]: bgDark,
    ['--aseg-fg-dark' as string]: fgDark,
    ['--aseg-bd-dark' as string]: bdDark,
  };
}

export function isPlaceholderPatientName(nombre?: string | null): boolean {
  const n = (nombre || '').trim().toLowerCase();
  if (!n) return true;
  if (n === 'paciente' || n === 'si' || n === 'no si') return true;
  if (n.includes('sin nombre')) return true;
  if (n.startsWith('prueba') || n.endsWith('prueba') || /^(\d+\s+)?prueba/.test(n)) return true;
  if (/^(nombre paciente|paciente sin)/.test(n)) return true;
  return false;
}
