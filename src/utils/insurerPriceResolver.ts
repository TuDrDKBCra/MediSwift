import type { ServicePrice } from '../types/settings';

/**
 * Normaliza el nombre o identificador de una aseguradora para búsquedas en el tabulador.
 */
export function normalizeInsurerKey(name?: string): string {
  if (!name) return 'particular';
  const clean = name
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim();

  if (clean.includes('particular') || clean === 'ninguna' || clean === 'sin aseguradora') return 'particular';
  if (clean.includes('consulta privada') || clean.includes('consultas privadas')) return 'consultas_privadas';
  if (clean.includes('qualitas') || clean.includes('quálitas')) return 'qualitas';
  if (clean.includes('siam') && clean.includes('chubb')) return 'aseg_chubb_siam_3975';
  if (clean.includes('chubb')) return 'chubb';
  if (clean.includes('pemex') || clean.includes('amhi')) return 'pemex';
  if (clean.includes('general') || clean.includes('general de seguros')) return 'general_seguros';
  if (clean.includes('laser')) return 'convenio_laser';
  if (clean.includes('farms')) return 'convenio_farms';
  if (clean.includes('mapfre')) return 'mapfre';

  // Slug estándar por defecto para aseguradoras agregadas dinámicamente
  return clean.replace(/[^a-z0-9]+/g, '_');
}

/**
 * Lista de aseguradoras clave predeterminadas para los tabuladores hospitalarios.
 */
export const DEFAULT_TABULADOR_INSURERS: { key: string; label: string; badgeClass: string }[] = [
  { key: 'particular', label: 'Particular', badgeClass: 'bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-200 border-slate-300 dark:border-slate-700' },
  { key: 'qualitas', label: 'Quálitas', badgeClass: 'bg-purple-500/15 text-purple-700 dark:text-purple-300 border-purple-500/30' },
  { key: 'chubb', label: 'CHUBB', badgeClass: 'bg-blue-500/15 text-blue-700 dark:text-blue-300 border-blue-500/30' },
  { key: 'general_seguros', label: 'General de Seguros', badgeClass: 'bg-teal-500/15 text-teal-700 dark:text-teal-300 border-teal-500/30' },
  { key: 'convenio_laser', label: 'Convenio Láser', badgeClass: 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border-amber-500/30' },
  { key: 'convenio_farms', label: 'Convenio Farms LLC', badgeClass: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30' },
  { key: 'mapfre', label: 'Mapfre', badgeClass: 'bg-rose-500/15 text-rose-700 dark:text-rose-300 border-rose-500/30' },
  { key: 'aseg_chubb_siam_3975', label: 'CHUBB_SIAM', badgeClass: 'bg-yellow-500/15 text-yellow-700 dark:text-yellow-300 border-yellow-500/30' },
  { key: 'pemex', label: 'PEMEX', badgeClass: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30' },
];

/**
 * Resuelve el precio aplicable de un servicio según la aseguradora del paciente.
 * Si la aseguradora cuenta con un precio individualizado en \preciosPorAseguradora\, se aplica dicho monto.
 * De lo contrario, se utiliza la tarifa base \svc.precio\.
 */
export function resolveServicePrice(
  svc: ServicePrice,
  insurerName?: string,
): {
  precio: number;
  isCustom: boolean;
  insurerKey: string;
  insurerLabel: string;
  basePrice: number;
} {
  const insurerKey = normalizeInsurerKey(insurerName);

  if (insurerKey !== 'particular' && svc.preciosPorAseguradora && svc.preciosPorAseguradora[insurerKey] !== undefined) {
    const defaultLabel = DEFAULT_TABULADOR_INSURERS.find((d) => d.key === insurerKey)?.label || insurerName || insurerKey;
    return {
      precio: svc.preciosPorAseguradora[insurerKey],
      isCustom: true,
      insurerKey,
      insurerLabel: defaultLabel,
      basePrice: svc.precio,
    };
  }

  return {
    precio: svc.precio,
    isCustom: false,
    insurerKey: 'particular',
    insurerLabel: 'Tarifa Base (Particular)',
    basePrice: svc.precio,
  };
}
