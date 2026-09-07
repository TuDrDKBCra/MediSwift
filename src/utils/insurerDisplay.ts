import { ASEGURADORAS_CON_FORMATOS } from '../constants/aseguradoras';

const ALIASES: Record<string, string> = {
  qualitas: 'Quálitas',
  'qualitas seguros': 'Quálitas',
  'qualitas-seguros': 'Quálitas',
  'qualitas salud': 'Quálitas Salud',
  'qualitas-salud': 'Quálitas Salud',
  'aseg qualitas': 'Quálitas',
  'aseg qualitas salud': 'Quálitas Salud',
  chubb: 'CHUBB Seguros',
  'chubb seguros': 'CHUBB Seguros',
  'chubb-seguros': 'CHUBB Seguros',
  'aseg chubb': 'CHUBB Seguros',
  mapfre: 'MAPFRE',
  'mapfre seguros': 'MAPFRE',
  particular: 'Particular',
  'paciente particular': 'Particular',
  'sin seguro': 'Particular',
  'consulta privada': 'Consultas privadas',
  consulta_privada: 'Consultas privadas',
  'consultas privadas': 'Consultas privadas',
  'consultas-privadas': 'Consultas privadas',
  'general de seguros': 'General de Seguros',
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
  aseg_farms: 'Convenio Farms LLC',
  'aseg farms': 'Convenio Farms LLC',
  gnp: 'GNP Seguros',
  'gnp seguros': 'GNP Seguros',
  axa: 'AXA Seguros',
  'axa seguros': 'AXA Seguros',
  metlife: 'MetLife',
  inbursa: 'Seguros Inbursa',
  banorte: 'Seguros Banorte',
  monterrey: 'Seguros Monterrey',
};

function normalizeKey(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[_-]+/g, ' ')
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

export function isPlaceholderPatientName(nombre?: string | null): boolean {
  const n = (nombre || '').trim().toLowerCase();
  if (!n) return true;
  if (n === 'paciente' || n === 'si' || n === 'no si') return true;
  if (n.includes('sin nombre')) return true;
  if (n.startsWith('prueba') || n.endsWith('prueba') || /^(\d+\s+)?prueba/.test(n)) return true;
  if (/^(nombre paciente|paciente sin)/.test(n)) return true;
  return false;
}
