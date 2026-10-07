/**
 * Migración settings/aseguradoras → colecciones (puro, idempotente, sin pérdida) + lectura de compatibilidad.
 * No toca Firestore: produce un PLAN y una lista de operaciones; el script/hook las ejecuta.
 */
import { INSURER_CATALOG, findCatalogInsurer, normalizeInsurerName, slugify } from './catalog.ts';
import { isKnownKey } from './canonical.ts';
import { BUILTIN_TEMPLATES } from './builtin/index.ts';
import {
  type FormatDoc,
  type HistoryEntry,
  type InsurerDoc,
  insurerFromCatalog,
  newFormatDoc,
} from './model.ts';
import {
  CANONICAL_CATALOG_VERSION,
  ENGINE_SCHEMA_VERSION,
  type FormatField,
  type FormatVersion,
} from './schema.ts';

export interface LegacyFormat {
  id: string;
  nombre: string;
  pdfUrl?: string; pdfFileName?: string; pdfStoragePath?: string;
  docxUrl?: string; docxFileName?: string; docxStoragePath?: string;
  hcUrl?: string; hcFileName?: string; hcStoragePath?: string;
  fieldMap?: Array<{ pdfField: string; hcKey: string; fontSize?: number }>;
  [extra: string]: unknown;
}
export interface LegacyInsurer {
  id: string;
  nombre: string;
  formatos: LegacyFormat[];
  [extra: string]: unknown;
}

export type MigrationStatus = 'legacy' | 'migrating' | 'dual_read' | 'cutover' | 'done';

/** Decisión de Fabián (2 oct 2026): tras migrar, el documento legado `settings/aseguradoras` queda 90 días SOLO LECTURA. */
export const LEGACY_RETENTION_DAYS = 90;
const DAY_MS = 86_400_000;

export interface LegacyRetention {
  cutoverAt: number;
  /** Hasta esta fecha el legado se conserva en solo lectura (respaldo/rollback). */
  readOnlyUntil: number;
}

export function legacyRetention(cutoverAt: number, days = LEGACY_RETENTION_DAYS): LegacyRetention {
  return { cutoverAt, readOnlyUntil: cutoverAt + days * DAY_MS };
}

/**
 * legacy-writable: aún no hay corte (el legado sigue siendo la fuente).
 * legacy-read-only: dentro de los 90 días posteriores al corte (no se escribe, no se borra).
 * legacy-retirable: pasaron los 90 días; se PUEDE retirar, pero solo con autorización explícita.
 */
export function legacyRetentionState(now: number, cutoverAt?: number): 'legacy-writable' | 'legacy-read-only' | 'legacy-retirable' {
  if (cutoverAt === undefined) return 'legacy-writable';
  return now < legacyRetention(cutoverAt).readOnlyUntil ? 'legacy-read-only' : 'legacy-retirable';
}

/** Hash determinista NO criptográfico (FNV-1a doble) del JSON con claves ordenadas. */
export function stableHash(value: unknown): string {
  const s = stableStringify(value);
  let h1 = 0x811c9dc5;
  let h2 = 0x01000193 ^ 0x9e3779b9;
  for (let i = 0; i < s.length; i += 1) {
    const c = s.charCodeAt(i);
    h1 = Math.imul(h1 ^ c, 0x01000193) >>> 0;
    h2 = Math.imul(h2 ^ c, 0x85ebca6b) >>> 0;
  }
  return h1.toString(16).padStart(8, '0') + h2.toString(16).padStart(8, '0');
}

export function stableStringify(v: unknown): string {
  if (v === null || typeof v !== 'object') return JSON.stringify(v) ?? 'null';
  if (Array.isArray(v)) return `[${v.map(stableStringify).join(',')}]`;
  const o = v as Record<string, unknown>;
  return `{${Object.keys(o).sort().filter((k) => o[k] !== undefined).map((k) => `${JSON.stringify(k)}:${stableStringify(o[k])}`).join(',')}}`;
}

const KNOWN_FORMAT_KEYS = new Set([
  'id', 'nombre', 'pdfUrl', 'pdfFileName', 'pdfStoragePath', 'docxUrl', 'docxFileName', 'docxStoragePath',
  'hcUrl', 'hcFileName', 'hcStoragePath', 'fieldMap',
]);
const KNOWN_INSURER_KEYS = new Set(['id', 'nombre', 'formatos']);
const MARK_KEYS = new Set(['sexoM', 'sexoF', 'marcaX']);

export function legacyFieldMapToFields(map: NonNullable<LegacyFormat['fieldMap']>): { fields: FormatField[]; unknownKeys: string[] } {
  const unknownKeys: string[] = [];
  const used = new Map<string, number>();
  const fields: FormatField[] = [];
  for (const b of map) {
    if (!b?.pdfField) continue;
    if (!b.hcKey) continue; // sin asignar
    if (!isKnownKey(b.hcKey)) unknownKeys.push(b.hcKey);
    const n = (used.get(b.pdfField) ?? 0) + 1;
    used.set(b.pdfField, n);
    fields.push({
      id: n === 1 ? b.pdfField : `${b.pdfField}#${n}`,
      pdfField: b.pdfField,
      kind: MARK_KEYS.has(b.hcKey) ? 'mark' : 'text',
      source: { type: 'canonical', key: b.hcKey },
      fontSize: b.fontSize,
      origin: 'migrated',
    });
  }
  return { fields, unknownKeys };
}

export function fieldsToLegacyBindings(fields: FormatField[]): Array<{ pdfField: string; hcKey: string; fontSize?: number }> {
  const out: Array<{ pdfField: string; hcKey: string; fontSize?: number }> = [];
  for (const f of fields) {
    if (f.pdfField && f.source.type === 'canonical') out.push({ pdfField: f.pdfField, hcKey: f.source.key, fontSize: f.fontSize });
  }
  return out;
}

export interface PlannedVersion { insurerId: string; formatId: string; version: FormatVersion }
export interface PlannedHistory { path: string; entry: HistoryEntry }

export interface MigrationPlan {
  insurers: InsurerDoc[];
  formats: FormatDoc[];
  versions: PlannedVersion[];
  history: PlannedHistory[];
  report: {
    legacyInsurers: number; legacyFormats: number; legacyFields: number;
    plannedInsurers: number; plannedFormats: number; plannedVersionFields: number;
    catalogAdded: string[]; extraInsurers: string[]; unknownKeys: string[]; seededBuiltin: string[];
  };
}

export function planMigration(legacy: LegacyInsurer[], opts: { now: number; actor?: string; legacyDocPath?: string }): MigrationPlan {
  const actor = opts.actor ?? 'migracion-v1';
  const docPath = opts.legacyDocPath ?? 'settings/hc_aseguradoras_cat';
  const insurers = new Map<string, InsurerDoc>();
  const formats: FormatDoc[] = [];
  const versions: PlannedVersion[] = [];
  const history: PlannedHistory[] = [];
  const report: MigrationPlan['report'] = {
    legacyInsurers: legacy.length, legacyFormats: 0, legacyFields: 0,
    plannedInsurers: 0, plannedFormats: 0, plannedVersionFields: 0,
    catalogAdded: [], extraInsurers: [], unknownKeys: [], seededBuiltin: [],
  };

  const matched = new Map<string, LegacyInsurer[]>();
  const extras: LegacyInsurer[] = [];
  for (const li of legacy) {
    const cat = findCatalogInsurer(li.nombre) ?? findCatalogInsurer(li.id);
    if (cat) matched.set(cat.id, [...(matched.get(cat.id) ?? []), li]);
    else extras.push(li);
  }

  const addFormat = (insurerId: string, lf: LegacyFormat, insurerLegacyPath: string) => {
    report.legacyFormats += 1;
    const isInforme = normalizeInsurerName(lf.nombre) === 'informe medico';
    const formatId = isInforme ? 'informe-medico' : `${slugify(lf.nombre)}-${stableHash(lf.id).slice(0, 8)}`;
    if (formats.some((f) => f.insurerId === insurerId && f.id === formatId)) return;
    const legacyHash = stableHash(lf);
    const fmt = newFormatDoc({ insurerId, formatId, nombre: lf.nombre, now: opts.now });
    const assets: Record<string, string> = {};
    for (const k of ['pdfUrl', 'pdfFileName', 'pdfStoragePath', 'docxUrl', 'docxFileName', 'docxStoragePath', 'hcUrl', 'hcFileName', 'hcStoragePath'] as const) {
      if (typeof lf[k] === 'string' && lf[k]) assets[k] = lf[k] as string;
    }
    if (Object.keys(assets).length) fmt.legacyAssets = assets;
    fmt.migratedFrom = { doc: docPath, legacyHash };
    const extra: Record<string, unknown> = { legacyId: lf.id };
    for (const k of Object.keys(lf)) if (!KNOWN_FORMAT_KEYS.has(k)) extra[k] = lf[k];
    fmt.legacyExtra = extra;

    const map = lf.fieldMap ?? [];
    report.legacyFields += map.length;
    let created = false;
    if (map.length) {
      const { fields, unknownKeys } = legacyFieldMapToFields(map);
      report.unknownKeys.push(...unknownKeys);
      if (fields.length) {
        versions.push({
          insurerId, formatId,
          version: {
            schemaVersion: ENGINE_SCHEMA_VERSION, canonicalCatalogVersion: CANONICAL_CATALOG_VERSION,
            version: 1, status: 'published', fields, storagePath: lf.pdfStoragePath,
            changeNote: 'Migrado de settings/aseguradoras',
            migratedFrom: { doc: docPath, path: `${insurerLegacyPath}.formatos[${lf.id}]`, legacyHash },
            createdBy: actor, createdAt: opts.now, approvedBy: actor, approvedAt: opts.now,
          },
        });
        fmt.currentVersion = 1;
        report.plannedVersionFields += fields.length;
        created = true;
      }
    }
    void created;
    formats.push(fmt);
    history.push({ path: `insurers/${insurerId}/formats/${formatId}/history/migrate-${legacyHash}`, entry: { action: 'migrate', by: actor, at: opts.now, toVersion: fmt.currentVersion, note: `desde ${docPath}` } });
  };

  // 1) las ocho del catálogo, existan o no en el legado
  for (const cat of INSURER_CATALOG) {
    const doc = insurerFromCatalog(cat, opts.now);
    const src = matched.get(cat.id) ?? [];
    if (src.length) {
      doc.migratedFrom = { doc: docPath, legacyHash: stableHash(src) };
      const extra: Record<string, unknown> = { legacyIds: src.map((s) => s.id), legacyNames: src.map((s) => s.nombre) };
      for (const s of src) for (const k of Object.keys(s)) if (!KNOWN_INSURER_KEYS.has(k)) extra[k] = s[k];
      doc.legacyExtra = extra;
    } else {
      report.catalogAdded.push(cat.id);
    }
    insurers.set(cat.id, doc);
    for (const s of src) for (const lf of s.formatos ?? []) addFormat(cat.id, lf, `insurers[${s.id}]`);
    history.push({ path: `insurers/${cat.id}/history/migrate-${doc.migratedFrom?.legacyHash ?? 'seed'}`, entry: { action: 'create', by: actor, at: opts.now, note: src.length ? `migrado de ${docPath}` : 'alta de catálogo' } });
  }

  // 2) Quálitas y Chubb sin mapa guardado → semilla con el mapa corregido de fábrica
  for (const t of BUILTIN_TEMPLATES) {
    const existing = formats.find((f) => f.insurerId === t.insurerId && f.id === t.formatId);
    const fmt = existing ?? newFormatDoc({ insurerId: t.insurerId, formatId: t.formatId, nombre: t.nombre, now: opts.now });
    if (!existing) formats.push(fmt);
    const hasVersion = versions.some((v) => v.insurerId === t.insurerId && v.formatId === t.formatId);
    if (!hasVersion) {
      versions.push({
        insurerId: t.insurerId, formatId: t.formatId,
        version: {
          schemaVersion: ENGINE_SCHEMA_VERSION, canonicalCatalogVersion: CANONICAL_CATALOG_VERSION,
          version: 1, status: 'published', fields: t.fields, pageCount: t.pageCount,
          changeNote: 'Semilla: mapa corregido de fábrica (sin mapa guardado en el legado)',
          createdBy: 'seed', createdAt: opts.now, approvedBy: 'seed', approvedAt: opts.now,
        },
      });
      fmt.currentVersion = 1;
      report.seededBuiltin.push(`${t.insurerId}/${t.formatId}`);
      report.plannedVersionFields += t.fields.length;
    }
  }

  // 3) lo que sobra del legado (Quálitas Salud, Convenio Láser, Consultas privadas…) → inactivo, sin descartar
  extras.forEach((li, i) => {
    const id = slugify(li.nombre || li.id);
    const n = normalizeInsurerName(li.nombre);
    const tipo = /privad|particular/.test(n) ? 'privado' : /convenio/.test(n) ? 'convenio' : 'aseguradora';
    const doc: InsurerDoc = {
      id, nombre: li.nombre, aliases: [], tipo, activa: false, onlyHistoriaClinica: tipo === 'privado' || undefined,
      priority: 'baja', sortOrder: 100 + i, integrationStatus: 'por_agregar', products: ['mediswift', 'acheswift'],
      camposExtra: [], rev: 1, createdAt: opts.now, updatedAt: opts.now,
      migratedFrom: { doc: docPath, legacyHash: stableHash(li) },
      legacyExtra: { legacyId: li.id },
    };
    for (const k of Object.keys(li)) if (!KNOWN_INSURER_KEYS.has(k)) (doc.legacyExtra as Record<string, unknown>)[k] = li[k];
    insurers.set(id, doc);
    report.extraInsurers.push(id);
    for (const lf of li.formatos ?? []) addFormat(id, lf, `insurers[${li.id}]`);
    history.push({ path: `insurers/${id}/history/migrate-${doc.migratedFrom?.legacyHash}`, entry: { action: 'create', by: actor, at: opts.now, note: `migrado de ${docPath} (fuera del catálogo de ocho)` } });
  });

  const insurerList = [...insurers.values()].sort((a, b) => a.sortOrder - b.sortOrder);
  report.plannedInsurers = insurerList.length;
  report.plannedFormats = formats.length;
  return { insurers: insurerList, formats, versions, history, report };
}

// ───────────────────────── Idempotencia ─────────────────────────

export type WriteDecision = 'create' | 'update' | 'noop' | 'skip-edited';

/** Regla del §2.8: no pisa ediciones hechas después; solo reescribe si sigue en rev 1 y el legado cambió. */
export function decideWrite(
  existing: { rev: number; migratedFrom?: { legacyHash: string } } | undefined,
  planned: { migratedFrom?: { legacyHash: string } },
): WriteDecision {
  if (!existing) return 'create';
  if (existing.rev > 1) return 'skip-edited';
  if ((existing.migratedFrom?.legacyHash ?? '') === (planned.migratedFrom?.legacyHash ?? '')) return 'noop';
  return 'update';
}

export interface ExistingState {
  insurers: Map<string, { rev: number; migratedFrom?: { legacyHash: string } }>;
  formats: Map<string, { rev: number; migratedFrom?: { legacyHash: string } }>; // clave "insurerId/formatId"
  versions: Set<string>; // "insurerId/formatId/n"
}

export interface MigrationOp {
  path: string;
  kind: 'insurer' | 'format' | 'version' | 'history';
  decision: WriteDecision;
  data: unknown;
}

export function reconcileMigration(plan: MigrationPlan, existing: ExistingState): MigrationOp[] {
  const ops: MigrationOp[] = [];
  for (const i of plan.insurers) {
    ops.push({ path: `insurers/${i.id}`, kind: 'insurer', decision: decideWrite(existing.insurers.get(i.id), i), data: i });
  }
  for (const f of plan.formats) {
    ops.push({ path: `insurers/${f.insurerId}/formats/${f.id}`, kind: 'format', decision: decideWrite(existing.formats.get(`${f.insurerId}/${f.id}`), f), data: f });
  }
  for (const v of plan.versions) {
    const key = `${v.insurerId}/${v.formatId}/${v.version.version}`;
    // las versiones son append-only: si ya existe, nunca se reescribe
    ops.push({ path: `insurers/${v.insurerId}/formats/${v.formatId}/versions/${v.version.version}`, kind: 'version', decision: existing.versions.has(key) ? 'noop' : 'create', data: v.version });
  }
  for (const h of plan.history) ops.push({ path: h.path, kind: 'history', decision: 'create', data: h.entry }); // ids deterministas: set es idempotente
  return ops;
}

// ───────────────────────── Lectura de compatibilidad ─────────────────────────

export type ReadSource = 'legacy' | 'collections' | 'dual';

export function resolveReadSource(status: MigrationStatus | undefined, collectionsHaveData: boolean): ReadSource {
  if (!status || status === 'legacy') return 'legacy';
  if (status === 'migrating') return collectionsHaveData ? 'dual' : 'legacy';
  if (status === 'dual_read') return collectionsHaveData ? 'dual' : 'legacy';
  return collectionsHaveData ? 'collections' : 'legacy';
}

/** Reconstruye la forma legada (InsurerConfig[]) desde colecciones, para consumidores aún no migrados. */
export function collectionsToLegacy(args: {
  insurers: InsurerDoc[]; formats: FormatDoc[]; versions: PlannedVersion[];
}): LegacyInsurer[] {
  return args.insurers
    .filter((i) => i.activa)
    .sort((a, b) => a.sortOrder - b.sortOrder)
    .map((i) => ({
      id: i.id,
      nombre: i.nombre,
      formatos: args.formats
        .filter((f) => f.insurerId === i.id && !f.archived)
        .map((f) => {
          const cur = args.versions.find((v) => v.insurerId === i.id && v.formatId === f.id && v.version.version === f.currentVersion);
          const lf: LegacyFormat = { id: (f.legacyExtra?.legacyId as string) || f.id, nombre: f.nombre, ...(f.legacyAssets ?? {}) };
          if (cur?.version.status === 'published') lf.fieldMap = fieldsToLegacyBindings(cur.version.fields);
          return lf;
        }),
    }));
}
