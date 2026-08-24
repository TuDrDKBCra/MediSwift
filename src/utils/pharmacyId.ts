/**
 * Funciones puras para generación de IDs de documentos e insumos de farmacia.
 * Aisladas de librerías pesadas (ej. xlsx) para optimización del bundle.
 */

export function slugify(code: string): string {
  return code
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/\s+/g, '-')
    .replace(/[^a-z0-9-]/g, '');
}

/**
 * Genera el identificador canónico de documento para un medicamento / insumo de farmacia.
 * Soporta tanto llamada con objeto ({ codigo, nombre, id }) como (nombre, concentracion).
 */
export function medDocId(
  nameOrMed: string | { codigo?: string; nombre?: string; id?: string },
  concentration?: string,
): string {
  if (typeof nameOrMed === 'object' && nameOrMed !== null) {
    return slugify(nameOrMed.codigo ?? nameOrMed.id ?? nameOrMed.nombre ?? 'med');
  }
  const base = (nameOrMed || 'med').trim();
  const full = concentration ? `${base}-${concentration.trim()}` : base;
  return slugify(full);
}
