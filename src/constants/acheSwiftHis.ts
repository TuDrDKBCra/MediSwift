/** App clásica, intacta. No se edita para el HIS. */
export const ACHE_SWIFT_ORIGINAL_BASE = '/ache-swift';

/**
 * Clon de integración con MediSwift.
 * Aquí van mejoras y el iframe/puente. No se regenera en cada build.
 */
export const ACHE_SWIFT_HIS_BASE = '/ache-swift-his';

export function acheSwiftHisUrl(query: Record<string, string>): string {
  const params = new URLSearchParams(query);
  return `${ACHE_SWIFT_HIS_BASE}/index.html?${params.toString()}`;
}
