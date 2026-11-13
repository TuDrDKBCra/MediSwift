/**
 * Ajustes por hospital en settings/hospital_customizations.
 *
 * Firestore guarda literal una llave con punto en `setDoc` (`'formatSettingsByTenant.x'` NO es un mapa),
 * así que se escribe el mapa anidado `{ formatSettingsByTenant: { [tenantId]: valor } }` con merge.
 * Para no perder lo ya guardado se leen también las llaves viejas.
 * La misma llave la usa AcheSwift (instituciones-manager.js).
 */
import { normalizeSwiftTenantId } from './bootBrandingSync.ts';

/** Clínicas que usaban el formato global antes de separarlo por hospital. */
export const PRIMARY_FORMAT_TENANTS = ['medicaciudad', 'mediswift-flagship'] as const;

export function isPrimaryFormatTenant(tenantId?: string | null): boolean {
  return (PRIMARY_FORMAT_TENANTS as readonly string[]).includes(normalizeSwiftTenantId(tenantId));
}

/** Patch anidado para `setDoc(..., { merge: true })`. */
export function tenantScopedPatch<T>(field: string, tenantId: string, value: T): Record<string, Record<string, T>> {
  return { [field]: { [tenantId]: value } };
}

/** Lee `field[tenantId]` (mapa) o la llave vieja literal `'field.tenantId'`. */
export function readTenantScoped<T>(data: Record<string, unknown> | null | undefined, field: string, tenantId: string): T | undefined {
  if (!data || !tenantId) return undefined;
  const map = data[field];
  if (map && typeof map === 'object' && !Array.isArray(map)) {
    const v = (map as Record<string, unknown>)[tenantId];
    if (v !== undefined && v !== null) return v as T;
  }
  const legacy = data[`${field}.${tenantId}`];
  if (legacy !== undefined && legacy !== null) return legacy as T;
  return undefined;
}

/**
 * Formato del hospital: mapa nuevo → llave literal vieja → `formatSettings_<id>` (AcheSwift) →
 * formato global solo para las clínicas principales. Otro hospital nunca hereda el global.
 */
export function readTenantFormatSettings<T = Record<string, unknown>>(
  data: Record<string, unknown> | null | undefined,
  tenantId: string,
): T | undefined {
  if (!data || !tenantId) return undefined;
  const scoped = readTenantScoped<T>(data, 'formatSettingsByTenant', tenantId);
  if (scoped && typeof scoped === 'object') return scoped;
  const acheLegacy = data[`formatSettings_${tenantId}`];
  if (acheLegacy && typeof acheLegacy === 'object') return acheLegacy as T;
  if (isPrimaryFormatTenant(tenantId) && data.formatSettings && typeof data.formatSettings === 'object') {
    return data.formatSettings as T;
  }
  return undefined;
}

/** Logo relativo que apunta al archivo viejo logo-medicaciudad (ya no existe en el build). */
export function isMissingLocalLegacyLogo(url?: string | null): boolean {
  if (!url) return false;
  const u = String(url);
  if (/^(https?:|data:|blob:)/i.test(u)) return false;
  return u.includes('logo-medicaciudad');
}
