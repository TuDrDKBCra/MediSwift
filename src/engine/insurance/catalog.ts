import type { InsurerCatalogEntry } from './schema.ts';

/**
 * Catálogo ÚNICO de aseguradoras (reemplaza las 3 listas desincronizadas).
 * Fuente: Jose/Fabián. Solo Quálitas y Chubb están 'listo' (formato limpio).
 */
export const INSURER_CATALOG: readonly InsurerCatalogEntry[] = [
  { id: 'qualitas', nombre: 'Quálitas', aliases: ['qualitas', 'quálitas', 'qualitas compania de seguros', 'qualitas seguros'], tipo: 'aseguradora', priority: 'alta', sortOrder: 1, integrationStatus: 'listo', hito: 'A', products: ['mediswift', 'acheswift'] },
  { id: 'chubb', nombre: 'Chubb', aliases: ['chubb', 'chubb seguros', 'chubb seguros mexico'], tipo: 'aseguradora', priority: 'alta', sortOrder: 2, integrationStatus: 'listo', hito: 'A', products: ['mediswift', 'acheswift'] },
  { id: 'aseg_chubb_siam_3975', nombre: 'CHUBB_SIAM', aliases: ['chubb siam', 'chubb/siam', 'aseg_chubb_siam_3975'], tipo: 'aseguradora', priority: 'alta', sortOrder: 3, integrationStatus: 'listo', hito: 'A', products: ['mediswift', 'acheswift'] },
  { id: 'aseg_pemex_6063', nombre: 'PEMEX', aliases: ['pemex', 'pemex amhi', 'pemex_amhi', 'aseg_pemex_6063', 'aseg_pemex_8076'], tipo: 'aseguradora', priority: 'alta', sortOrder: 4, integrationStatus: 'listo', hito: 'A', products: ['mediswift', 'acheswift'] },
  { id: 'general-seguros', nombre: 'General de Seguros', aliases: ['general de seguros', 'general seguros', 'general_seguros'], tipo: 'aseguradora', priority: 'normal', sortOrder: 5, integrationStatus: 'pendiente_de_integrar', hito: 'B', products: ['mediswift', 'acheswift'] },
  { id: 'convenio-laser', nombre: 'Convenio Láser', aliases: ['convenio laser', 'laser', 'convenio_laser'], tipo: 'convenio', priority: 'normal', sortOrder: 6, integrationStatus: 'pendiente_de_integrar', hito: 'B', products: ['mediswift', 'acheswift'] },
  { id: 'convenio-farms', nombre: 'Convenio Farms LLC', aliases: ['convenio farms', 'convenio farms llc', 'farms llc', 'convenio_farms'], tipo: 'convenio', priority: 'normal', sortOrder: 7, integrationStatus: 'pendiente_de_integrar', hito: 'B', products: ['mediswift', 'acheswift'] },
  { id: 'mapfre', nombre: 'Mapfre', aliases: ['mapfre', 'mapfre seguros', 'mapfre mexico'], tipo: 'aseguradora', priority: 'normal', sortOrder: 8, integrationStatus: 'pendiente_de_integrar', hito: 'B', products: ['mediswift', 'acheswift'] },
  { id: 'particular', nombre: 'Particular', aliases: ['particular', 'sin seguro'], tipo: 'privado', priority: 'normal', sortOrder: 9, integrationStatus: 'listo', hito: 'A', products: ['mediswift', 'acheswift'] },
];

export const INTEGRATION_STATUS_LABEL: Record<string, string> = {
  listo: 'Lista',
  en_integracion: 'En integración',
  pendiente_de_integrar: 'Pendiente de integrar',
  por_agregar: 'Por agregar',
};

export function normalizeInsurerName(raw: string): string {
  return String(raw || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

export function slugify(raw: string): string {
  return normalizeInsurerName(raw).replace(/\s+/g, '-') || 'sin-nombre';
}

/** Busca una entrada del catálogo por id, nombre o alias (acentos/mayúsculas ignorados). */
export function findCatalogInsurer(nameOrId: string): InsurerCatalogEntry | undefined {
  const n = normalizeInsurerName(nameOrId);
  if (!n) return undefined;
  return INSURER_CATALOG.find(
    (e) => e.id === n.replace(/\s+/g, '-') || normalizeInsurerName(e.nombre) === n || e.aliases.some((a) => normalizeInsurerName(a) === n),
  );
}

/** Aseguradoras ordenadas para el editor visual: Quálitas y Chubb primero. */
export function sortedCatalog(onlyReady = false): InsurerCatalogEntry[] {
  return [...INSURER_CATALOG]
    .filter((e) => !onlyReady || e.integrationStatus === 'listo')
    .sort((a, b) => a.sortOrder - b.sortOrder);
}
