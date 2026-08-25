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
  if (clean.includes('qualitas') || clean.includes('quálitas')) return 'qualitas';
  if (clean.includes('chubb')) return 'chubb';
  if (clean.includes('gnp')) return 'gnp';
  if (clean.includes('axa')) return 'axa';
  if (clean.includes('metlife')) return 'metlife';
  if (clean.includes('monterrey') || clean.includes('ny life')) return 'monterrey';
  if (clean.includes('mapfre')) return 'mapfre';
  if (clean.includes('banorte')) return 'banorte';
  if (clean.includes('bupa')) return 'bupa';
  if (clean.includes('inbursa')) return 'inbursa';
  if (clean.includes('atlas')) return 'atlas';
  if (clean.includes('zurich')) return 'zurich';
  if (clean.includes('hdi')) return 'hdi';

  // Slug estándar por defecto
  return clean.replace(/[^a-z0-9]+/g, '_');
}

/**
 * Lista de aseguradoras clave predeterminadas para los tabuladores hospitalarios.
 */
export const DEFAULT_TABULADOR_INSURERS: { key: string; label: string; badgeClass: string }[] = [
  { key: 'particular', label: 'Tarifa Base (Particular)', badgeClass: 'bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-200 border-slate-300 dark:border-slate-700' },
  { key: 'qualitas', label: 'Quálitas Compañía de Seguros', badgeClass: 'bg-purple-500/15 text-purple-700 dark:text-purple-300 border-purple-500/30' },
  { key: 'chubb', label: 'CHUBB Seguros México', badgeClass: 'bg-blue-500/15 text-blue-700 dark:text-blue-300 border-blue-500/30' },
  { key: 'gnp', label: 'GNP Seguros', badgeClass: 'bg-orange-500/15 text-orange-700 dark:text-orange-300 border-orange-500/30' },
  { key: 'axa', label: 'AXA Seguros', badgeClass: 'bg-red-500/15 text-red-700 dark:text-red-300 border-red-500/30' },
  { key: 'metlife', label: 'MetLife México', badgeClass: 'bg-sky-500/15 text-sky-700 dark:text-sky-300 border-sky-500/30' },
  { key: 'monterrey', label: 'Seguros Monterrey New York Life', badgeClass: 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-500/30' },
  { key: 'mapfre', label: 'Mapfre México', badgeClass: 'bg-rose-500/15 text-rose-700 dark:text-rose-300 border-rose-500/30' },
  { key: 'banorte', label: 'Seguros Banorte', badgeClass: 'bg-red-600/15 text-red-800 dark:text-red-300 border-red-600/30' },
];

/**
 * Resuelve el precio aplicable de un servicio según la aseguradora del paciente.
 * Si la aseguradora cuenta con un precio individualizado en `preciosPorAseguradora`, se aplica dicho monto.
 * De lo contrario, se utiliza la tarifa base `svc.precio`.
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
  const basePrice = Number(svc.precio || 0);
  const insurerKey = normalizeInsurerKey(insurerName);

  if (insurerKey === 'particular' || !svc.preciosPorAseguradora) {
    return {
      precio: basePrice,
      isCustom: false,
      insurerKey: 'particular',
      insurerLabel: 'Particular (Base)',
      basePrice,
    };
  }

  // Búsqueda directa o por coincidencia en preciosPorAseguradora
  const customMap = svc.preciosPorAseguradora;
  if (customMap[insurerKey] !== undefined && !isNaN(Number(customMap[insurerKey]))) {
    return {
      precio: Number(customMap[insurerKey]),
      isCustom: true,
      insurerKey,
      insurerLabel: insurerName || insurerKey,
      basePrice,
    };
  }

  // Búsqueda insensible a mayúsculas
  const foundKey = Object.keys(customMap).find((k) => normalizeInsurerKey(k) === insurerKey);
  if (foundKey && customMap[foundKey] !== undefined && !isNaN(Number(customMap[foundKey]))) {
    return {
      precio: Number(customMap[foundKey]),
      isCustom: true,
      insurerKey,
      insurerLabel: insurerName || foundKey,
      basePrice,
    };
  }

  return {
    precio: basePrice,
    isCustom: false,
    insurerKey,
    insurerLabel: insurerName || 'Particular (Base)',
    basePrice,
  };
}
