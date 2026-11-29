/**
 * Modelo de colecciones (un documento por aseguradora y por plantilla) + permisos + transiciones.
 * Todo puro: lo ejecuta tanto el cliente como las pruebas; Firestore solo persiste el resultado.
 *
 *   insurers/{insurerId}
 *   insurers/{insurerId}/history/{id}                       (append-only)
 *   insurers/{insurerId}/formats/{formatId}
 *   insurers/{insurerId}/formats/{formatId}/history/{id}    (append-only)
 *   insurers/{insurerId}/formats/{formatId}/versions/{n}    (inmutables al publicarse)
 */
import type {
  FormatField,
  FormatVersion,
  InsurerCatalogEntry,
  IntegrationStatus,
  InsurerPriority,
  InsurerType,
  ProductId,
} from './schema.ts';
import { CANONICAL_CATALOG_VERSION, ENGINE_SCHEMA_VERSION } from './schema.ts';

export const INSURERS_COLLECTION = 'insurers';
export const insurerPath = (insurerId: string) => `${INSURERS_COLLECTION}/${insurerId}`;
export const formatPath = (insurerId: string, formatId: string) => `${insurerPath(insurerId)}/formats/${formatId}`;
export const versionPath = (insurerId: string, formatId: string, v: number) => `${formatPath(insurerId, formatId)}/versions/${v}`;

/** Rutas canónicas con aislamiento estricto por institución (§5.1) */
export const getInstitutionInsurersPath = (institutionId: string) => `institutions/${institutionId}/insurers`;
export const getInstitutionInsurerPath = (institutionId: string, insurerId: string) => `${getInstitutionInsurersPath(institutionId)}/${insurerId}`;
export const getInstitutionFormatPath = (institutionId: string, insurerId: string, formatId: string) => `${getInstitutionInsurerPath(institutionId, insurerId)}/formats/${formatId}`;
export const getInstitutionVersionPath = (institutionId: string, insurerId: string, formatId: string, v: number) => `${getInstitutionFormatPath(institutionId, insurerId, formatId)}/versions/${v}`;
export const getInstitutionStorageInsurerPath = (institutionId: string, insurerId: string, fileName?: string) =>
  `institutions/${institutionId}/insurers/${insurerId}${fileName ? `/${fileName}` : ''}`;


export interface InsurerDoc {
  id: string;
  nombre: string;
  aliases: string[];
  tipo: InsurerType;
  activa: boolean;
  onlyHistoriaClinica?: boolean;
  priority: InsurerPriority;
  sortOrder: number;
  integrationStatus: IntegrationStatus;
  products: ProductId[];
  /** Punto de extensión: campos de captura específicos (datos de póliza en standby). Vacío = sin UI. */
  camposExtra: Array<{ key: string; label: string; type: 'text' | 'date' | 'number'; required?: boolean }>;
  rev: number;
  createdAt: number;
  updatedAt: number;
  /** Datos del legado que no tienen campo propio (no se pierde nada). */
  legacyExtra?: Record<string, unknown>;
  migratedFrom?: { doc: string; legacyHash: string };
}

export interface FormatDoc {
  id: string;
  insurerId: string;
  nombre: string;
  kind: 'informe' | 'autorizacion' | 'historial' | 'alta' | 'otro';
  engine: 'acroform' | 'overlay' | 'docx';
  currentVersion: number | null;
  active: boolean;
  archived: boolean;
  portable: true;
  /** Archivos legados (pdfUrl, docx, hc) para que la lectura de compatibilidad no los pierda. */
  legacyAssets?: Record<string, string>;
  rev: number;
  createdAt: number;
  updatedAt: number;
  legacyExtra?: Record<string, unknown>;
  migratedFrom?: { doc: string; legacyHash: string };
}

export type HistoryAction =
  | 'create' | 'update' | 'activate' | 'deactivate' | 'status_change'
  | 'propose' | 'approve' | 'reject' | 'publish' | 'archive' | 'rollback' | 'import' | 'migrate' | 'draft_save';

export interface HistoryEntry {
  action: HistoryAction;
  by: string;
  at: number;
  note?: string;
  fromVersion?: number | null;
  toVersion?: number | null;
  before?: unknown;
  after?: unknown;
}

// ───────────────────────── Roles y permisos (§5.1) ─────────────────────────

export type EngineRole = 'coordinadora_seguros' | 'administradora' | 'other';

export function toEngineRole(role: string | undefined | null): EngineRole {
  return role === 'coordinadora_seguros' || role === 'administradora' ? role : 'other';
}

export type TemplateAction =
  | 'view' | 'createInsurer' | 'createFormat' | 'editDraft' | 'propose' | 'versionize'
  | 'approve' | 'reject' | 'publish' | 'archive' | 'rollback'
  | 'deleteInsurer' | 'deleteFormat'
  | 'changeStatus' | 'changePriority' | 'changeOrder' | 'toggleActive'
  | 'editInsurerBasics' | 'useAi' | 'configureAi' | 'exportPackage' | 'importPackage';

const BOTH: TemplateAction[] = [
  'view', 'createInsurer', 'createFormat', 'editDraft', 'propose', 'versionize',
  'editInsurerBasics', 'useAi', 'exportPackage', 'importPackage',
];
const COORD_ONLY: TemplateAction[] = [
  'approve', 'reject', 'publish', 'archive', 'rollback',
  'deleteInsurer', 'deleteFormat',
  'changeStatus', 'changePriority', 'changeOrder', 'toggleActive', 'configureAi',
];

/**
 * Supuesto a confirmar (pregunta 16): la coordinadora puede TODO (incluida publicación directa);
 * la administradora crea/edita borradores/propone/exporta-importa, pero no publica, aprueba,
 * archiva, hace rollback ni cambia estado/prioridad/orden/activa. Cualquier otro rol: nada.
 */
export function can(role: EngineRole | string | undefined | null, action: TemplateAction, isSuperAdmin?: boolean): boolean {
  if (isSuperAdmin) return true;
  const normalized = String(role || '').toLowerCase();
  if (normalized === 'superadmin' || normalized === 'admin') return true;
  const r = toEngineRole(role as string);
  if (r === 'coordinadora_seguros') return BOTH.includes(action) || COORD_ONLY.includes(action);
  if (r === 'administradora') return BOTH.includes(action);
  return false;
}

export class PermissionError extends Error {
  role: string;
  action: TemplateAction;
  constructor(role: string, action: TemplateAction) {
    super(`El rol «${role}» no puede ejecutar «${action}».`);
    this.name = 'PermissionError';
    this.role = role;
    this.action = action;
  }
}
export class ConcurrencyError extends Error {
  expected: number;
  actual: number;
  constructor(expected: number, actual: number) {
    super(`Conflicto de edición: se esperaba rev ${expected} pero el documento está en ${actual}. Recarga y reintenta.`);
    this.name = 'ConcurrencyError';
    this.expected = expected;
    this.actual = actual;
  }
}
export class ImmutableVersionError extends Error {
  status: string;
  constructor(status: string) {
    super(`La versión está «${status}» y no puede modificarse directamente. Crea una versión nueva.`);
    this.name = 'ImmutableVersionError';
    this.status = status;
  }
}

export function assertCan(role: string | undefined | null, action: TemplateAction, isSuperAdmin?: boolean): void {
  if (!can(role, action, isSuperAdmin)) throw new PermissionError(String(role ?? 'sin rol'), action);
}

/** Concurrencia optimista: toda escritura exige el rev que el cliente leyó. */
export function assertRev(expected: number, actual: number): void {
  if (expected !== actual) throw new ConcurrencyError(expected, actual);
}

export function bumpRev<T extends { rev: number; updatedAt: number }>(doc: T, now: number): T {
  return { ...doc, rev: doc.rev + 1, updatedAt: now };
}

// ───────────────────────── Creación ─────────────────────────

export function insurerFromCatalog(e: InsurerCatalogEntry, now: number): InsurerDoc {
  return {
    id: e.id,
    nombre: e.nombre,
    aliases: [...e.aliases],
    tipo: e.tipo,
    activa: true,
    onlyHistoriaClinica: e.onlyHistoriaClinica,
    priority: e.priority,
    sortOrder: e.sortOrder,
    integrationStatus: e.integrationStatus,
    products: [...e.products],
    camposExtra: [],
    rev: 1,
    createdAt: now,
    updatedAt: now,
  };
}

export function newFormatDoc(args: {
  insurerId: string; formatId: string; nombre: string; kind?: FormatDoc['kind']; now: number;
}): FormatDoc {
  return {
    id: args.formatId, insurerId: args.insurerId, nombre: args.nombre, kind: args.kind ?? 'informe',
    engine: 'acroform', currentVersion: null, active: true, archived: false, portable: true,
    rev: 1, createdAt: args.now, updatedAt: args.now,
  };
}

export function newDraftVersion(args: {
  version: number; fields: FormatField[]; by: string; now: number; changeNote?: string;
  storagePath?: string; sha256?: string; pageCount?: number; rolledBackFrom?: number;
}): FormatVersion {
  return {
    schemaVersion: ENGINE_SCHEMA_VERSION,
    canonicalCatalogVersion: CANONICAL_CATALOG_VERSION,
    version: args.version,
    status: 'draft',
    fields: args.fields,
    storagePath: args.storagePath,
    sha256: args.sha256,
    pageCount: args.pageCount,
    changeNote: args.changeNote,
    rolledBackFrom: args.rolledBackFrom,
    createdBy: args.by,
    createdAt: args.now,
  };
}

export function nextVersionNumber(versions: Array<Pick<FormatVersion, 'version'>>): number {
  return versions.reduce((m, v) => Math.max(m, v.version), 0) + 1;
}

// ───────────────────────── Edición de borradores ─────────────────────────

export function editDraftFields(v: FormatVersion, fields: FormatField[], role: string, note?: string, isSuperAdmin?: boolean): FormatVersion {
  assertCan(role, 'editDraft', isSuperAdmin);
  if (v.status !== 'draft' && v.status !== 'proposed' && v.status !== 'rejected') throw new ImmutableVersionError(v.status);
  // editar una propuesta o rechazada la regresa a borrador
  return { ...v, fields, status: 'draft', changeNote: note ?? v.changeNote };
}

// ───────────────────────── Transiciones ─────────────────────────

export interface TransitionResult {
  version: FormatVersion;
  format?: FormatDoc;
  history: HistoryEntry;
}

export function proposeVersion(v: FormatVersion, actor: string, role: string, now: number, note?: string, isSuperAdmin?: boolean): TransitionResult {
  assertCan(role, 'propose', isSuperAdmin);
  if (v.status !== 'draft') throw new ImmutableVersionError(v.status);
  return {
    version: { ...v, status: 'proposed', proposedBy: actor, proposedAt: now },
    history: { action: 'propose', by: actor, at: now, toVersion: v.version, note },
  };
}

export function rejectVersion(v: FormatVersion, actor: string, role: string, now: number, comment: string, isSuperAdmin?: boolean): TransitionResult {
  assertCan(role, 'reject', isSuperAdmin);
  if (v.status !== 'proposed') throw new ImmutableVersionError(v.status);
  if (!comment.trim()) throw new Error('Rechazar exige un comentario.');
  return {
    version: { ...v, status: 'rejected', rejectedBy: actor, rejectedAt: now, rejectionNote: comment },
    history: { action: 'reject', by: actor, at: now, toVersion: v.version, note: comment },
  };
}

/** Publica (aprueba) una versión borrador/propuesta y mueve currentVersion. Solo coordinadora o SuperAdmin. */
export function publishVersion(v: FormatVersion, format: FormatDoc, actor: string, role: string, now: number, note?: string, isSuperAdmin?: boolean): TransitionResult {
  assertCan(role, 'publish', isSuperAdmin);
  if (v.status !== 'draft' && v.status !== 'proposed') throw new ImmutableVersionError(v.status);
  const wasProposed = v.status === 'proposed';
  return {
    version: { ...v, status: 'published', approvedBy: actor, approvedAt: now },
    format: bumpRev({ ...format, currentVersion: v.version }, now),
    history: { action: wasProposed ? 'approve' : 'publish', by: actor, at: now, fromVersion: format.currentVersion, toVersion: v.version, note },
  };
}

export function archiveVersion(v: FormatVersion, format: FormatDoc, actor: string, role: string, now: number, note?: string, isSuperAdmin?: boolean): TransitionResult {
  assertCan(role, 'archive', isSuperAdmin);
  const wasCurrent = format.currentVersion === v.version;
  return {
    version: { ...v, status: 'archived', archivedBy: actor, archivedAt: now },
    format: wasCurrent ? bumpRev({ ...format, currentVersion: null }, now) : format,
    history: { action: 'archive', by: actor, at: now, fromVersion: v.version, note },
  };
}

export function archiveFormat(format: FormatDoc, actor: string, role: string, now: number, note?: string, isSuperAdmin?: boolean): { format: FormatDoc; history: HistoryEntry } {
  assertCan(role, 'archive', isSuperAdmin);
  return {
    format: bumpRev({ ...format, archived: true, active: false }, now),
    history: { action: 'archive', by: actor, at: now, fromVersion: format.currentVersion, note },
  };
}

/**
 * Rollback. 'pointer': mueve currentVersion a una versión publicada anterior.
 * 'copy': crea versión NUEVA (draft publicada de inmediato por la coordinadora) con el contenido de la versión N.
 * Ninguna borra ni reescribe historia.
 */
export function rollbackFormat(args: {
  format: FormatDoc; versions: FormatVersion[]; toVersion: number; mode: 'pointer' | 'copy';
  actor: string; role: string; now: number; note?: string; isSuperAdmin?: boolean;
}): { format: FormatDoc; newVersion?: FormatVersion; history: HistoryEntry } {
  assertCan(args.role, 'rollback', args.isSuperAdmin);
  const target = args.versions.find((v) => v.version === args.toVersion);
  if (!target) throw new Error(`No existe la versión ${args.toVersion}.`);
  if (target.status !== 'published' && target.status !== 'archived') {
    throw new Error('Solo se puede volver a una versión que haya estado publicada.');
  }
  const from = args.format.currentVersion;
  if (args.mode === 'pointer') {
    if (target.status !== 'published') throw new Error('El puntero solo se mueve a una versión publicada (la archivada se restaura con copia).');
    return {
      format: bumpRev({ ...args.format, currentVersion: target.version }, args.now),
      history: { action: 'rollback', by: args.actor, at: args.now, fromVersion: from, toVersion: target.version, note: args.note },
    };
  }
  const n = nextVersionNumber(args.versions);
  const nv: FormatVersion = {
    ...target,
    version: n,
    status: 'published',
    rolledBackFrom: target.version,
    changeNote: args.note ?? `Rollback a v${target.version}`,
    createdBy: args.actor,
    createdAt: args.now,
    approvedBy: args.actor,
    approvedAt: args.now,
    archivedBy: undefined,
    archivedAt: undefined,
    proposedBy: undefined,
    proposedAt: undefined,
  };
  return {
    newVersion: nv,
    format: bumpRev({ ...args.format, currentVersion: n }, args.now),
    history: { action: 'rollback', by: args.actor, at: args.now, fromVersion: from, toVersion: n, note: args.note },
  };
}

/** Cambios del documento de aseguradora con la restricción por rol (§5.2 reglas). */
export function updateInsurerDoc(
  doc: InsurerDoc,
  patch: Partial<Pick<InsurerDoc, 'nombre' | 'aliases' | 'camposExtra' | 'integrationStatus' | 'priority' | 'sortOrder' | 'activa'>>,
  actor: string, role: string, now: number, expectedRev: number, isSuperAdmin?: boolean,
): { doc: InsurerDoc; history: HistoryEntry } {
  assertRev(expectedRev, doc.rev);
  if (patch.nombre !== undefined || patch.aliases !== undefined || patch.camposExtra !== undefined) assertCan(role, 'editInsurerBasics', isSuperAdmin);
  if (patch.integrationStatus !== undefined) assertCan(role, 'changeStatus', isSuperAdmin);
  if (patch.priority !== undefined) assertCan(role, 'changePriority', isSuperAdmin);
  if (patch.sortOrder !== undefined) assertCan(role, 'changeOrder', isSuperAdmin);
  if (patch.activa !== undefined) assertCan(role, 'toggleActive', isSuperAdmin);
  const before: Record<string, unknown> = {};
  for (const k of Object.keys(patch)) before[k] = (doc as unknown as Record<string, unknown>)[k];
  const next = bumpRev({ ...doc, ...patch }, now);
  const action: HistoryAction =
    patch.integrationStatus !== undefined ? 'status_change'
    : patch.activa !== undefined ? (patch.activa ? 'activate' : 'deactivate') : 'update';
  return { doc: next, history: { action, by: actor, at: now, before, after: patch } };
}

/** Versión vigente de un formato (la publicada que apunta currentVersion). */
export function currentPublished(format: FormatDoc, versions: FormatVersion[]): FormatVersion | undefined {
  if (format.archived || !format.active || format.currentVersion == null) return undefined;
  const v = versions.find((x) => x.version === format.currentVersion);
  return v && v.status === 'published' ? v : undefined;
}
