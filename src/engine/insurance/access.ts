/**
 * Visibilidad del motor por rol y estado de las reglas (§5.1, Rev. 2 + revisión de flujos).
 * Puro: lo usan la UI (sidebar, SegurosHub, panel) y las pruebas.
 */
import { can } from './model.ts';

/** Subpestañas del módulo Seguros. «plantillas» monta el motor para quien tenga `view` (coordinadora y administradora). */
export type SegurosSubTabId = 'cobranza' | 'informes' | 'tarifario' | 'plantillas';

export const SEGUROS_BASE_SUBTABS: readonly SegurosSubTabId[] = ['cobranza', 'informes', 'tarifario'];

export function canOpenInsurerTemplates(role: string | undefined | null, isSuperAdmin?: boolean): boolean {
  return can(role, 'view', isSuperAdmin);
}

export function segurosSubTabsForRole(role: string | undefined | null, isSuperAdmin?: boolean): SegurosSubTabId[] {
  return canOpenInsurerTemplates(role, isSuperAdmin) ? [...SEGUROS_BASE_SUBTABS, 'plantillas'] : [...SEGUROS_BASE_SUBTABS];
}

/**
 * Restaura la subpestaña guardada en localStorage (`mediswift_seguros_tab`). Valores desconocidos o viejos → 'cobranza'.
 * El permiso por rol lo sigue aplicando SegurosHub (p. ej. «plantillas» sin acceso muestra el aviso), no esta función.
 */
export function restoreSegurosSubTab(saved: string | null | undefined): SegurosSubTabId {
  return (['cobranza', 'informes', 'tarifario', 'plantillas'] as const).find((t) => t === saved) ?? 'cobranza';
}

export function isSegurosSubTabAllowed(role: string | undefined | null, tab: SegurosSubTabId, isSuperAdmin?: boolean): boolean {
  return segurosSubTabsForRole(role, isSuperAdmin).includes(tab);
}

/** Errores de reglas de Firestore/Storage («Missing or insufficient permissions», `permission-denied`, `storage/unauthorized`). */
export function isPermissionDenied(e: unknown): boolean {
  if (!e) return false;
  const o = e as { code?: unknown; message?: unknown };
  const code = typeof o.code === 'string' ? o.code : '';
  const msg = typeof o.message === 'string' ? o.message : typeof e === 'string' ? e : '';
  return /permission-denied|unauthorized|unauthenticated/i.test(code) || /insufficient permissions|permission[_ -]denied|PERMISSION_DENIED|does not have permission|unauthorized/i.test(msg);
}

export interface WriteGate {
  /** false = el panel degrada a solo lectura y deshabilita botones de escritura. */
  canWrite: boolean;
  reason: 'ok' | 'rules-not-published' | 'collections-missing';
  /** Aviso visible (vacío si todo está bien). */
  notice: string;
}

/**
 * Solo lectura hasta publicar reglas: si la lectura de `insurers/**` o una escritura fue rechazada por permisos,
 * las reglas nuevas aún no están publicadas; sin colecciones, falta migrar. En ambos casos no se ofrecen botones que fallen.
 */
export function engineWriteGate(i: { readDenied: boolean; writeDenied: boolean; collectionsMissing: boolean }): WriteGate {
  if (i.readDenied || i.writeDenied) {
    return {
      canWrite: false,
      reason: 'rules-not-published',
      notice: 'Solo lectura hasta publicar las reglas nuevas de Firestore y Storage (insurers/**). Mientras tanto puedes ver el mapa de fábrica, generar la vista previa y exportar el paquete.',
    };
  }
  if (i.collectionsMissing) {
    return {
      canWrite: false,
      reason: 'collections-missing',
      notice: 'Catálogo base cargado: modo solo lectura.',
    };
  }
  return { canWrite: true, reason: 'ok', notice: '' };
}
