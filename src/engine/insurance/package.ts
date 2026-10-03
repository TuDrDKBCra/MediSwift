/**
 * Paquete de plantilla exportable/importable entre productos (MediSwift ⇄ AcheSwift).
 * JSON autocontenido: manifest + campos (+ PDF base en base64, opcional). Sin Firestore.
 * Al importar, la versión entra como 'proposed' (no 'published'): la aprueba la coordinadora
 * del producto destino.
 */
import { isKnownKey, getCanonicalField, isActiveKey } from './canonical.ts';
import { collectKeys } from './resolve.ts';
import {
  CANONICAL_CATALOG_VERSION,
  ENGINE_SCHEMA_VERSION,
  type FormatField,
  type FormatVersion,
  type ProductId,
} from './schema.ts';

export const PACKAGE_KIND = 'insurer-template-package';

export interface TemplatePackageManifest {
  kind: typeof PACKAGE_KIND;
  schemaVersion: number;
  canonicalCatalogVersion: string;
  insurerId: string;
  insurerName: string;
  formatId: string;
  formatName: string;
  version: number;
  pdfSha256?: string;
  pageCount?: number;
  exportedFrom: ProductId;
  exportedAt: number;
  exportedBy?: string;
  changeNote?: string;
}

export interface TemplatePackage {
  manifest: TemplatePackageManifest;
  fields: FormatField[];
  pdfBase64?: string;
}

export async function sha256Hex(bytes: Uint8Array): Promise<string> {
  const subtle = (globalThis as { crypto?: Crypto }).crypto?.subtle;
  if (!subtle) throw new Error('crypto.subtle no disponible');
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  const digest = await subtle.digest('SHA-256', copy.buffer);
  return Array.from(new Uint8Array(digest)).map((b) => b.toString(16).padStart(2, '0')).join('');
}

export function bytesToBase64(bytes: Uint8Array): string {
  let bin = '';
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) bin += String.fromCharCode(...bytes.subarray(i, i + chunk));
  return btoa(bin);
}

export function base64ToBytes(b64: string): Uint8Array {
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i += 1) out[i] = bin.charCodeAt(i);
  return out;
}

export async function exportTemplatePackage(args: {
  insurerId: string; insurerName: string; formatId: string; formatName: string;
  version: FormatVersion; pdfBytes?: Uint8Array; from: ProductId; by?: string; now: number;
}): Promise<TemplatePackage> {
  const sha = args.pdfBytes ? await sha256Hex(args.pdfBytes) : args.version.sha256;
  return {
    manifest: {
      kind: PACKAGE_KIND,
      schemaVersion: ENGINE_SCHEMA_VERSION,
      canonicalCatalogVersion: CANONICAL_CATALOG_VERSION,
      insurerId: args.insurerId,
      insurerName: args.insurerName,
      formatId: args.formatId,
      formatName: args.formatName,
      version: args.version.version,
      pdfSha256: sha,
      pageCount: args.version.pageCount,
      exportedFrom: args.from,
      exportedAt: args.now,
      exportedBy: args.by,
      changeNote: args.version.changeNote,
    },
    fields: args.version.fields,
    pdfBase64: args.pdfBytes ? bytesToBase64(args.pdfBytes) : undefined,
  };
}

export interface ImportResult {
  ok: boolean;
  errors: string[];
  warnings: string[];
  manifest?: TemplatePackageManifest;
  /** Borrador listo para guardar como versión 'proposed'. */
  version?: Omit<FormatVersion, 'version' | 'createdAt' | 'createdBy'>;
  pdfBytes?: Uint8Array;
}

/** Migraciones de paquetes de esquemas anteriores (hoy solo existe v1). */
function migratePackage(pkg: TemplatePackage): TemplatePackage {
  return pkg;
}

export async function importTemplatePackage(raw: unknown, importedBy: string, now: number): Promise<ImportResult> {
  const errors: string[] = [];
  const warnings: string[] = [];
  const pkg = raw as Partial<TemplatePackage> | null;
  if (!pkg || typeof pkg !== 'object' || !pkg.manifest || !Array.isArray(pkg.fields)) {
    return { ok: false, errors: ['El archivo no es un paquete de plantilla válido.'], warnings };
  }
  if (pkg.manifest.kind !== PACKAGE_KIND) errors.push('Tipo de paquete desconocido.');
  if (typeof pkg.manifest.schemaVersion !== 'number') errors.push('Falta schemaVersion.');
  else if (pkg.manifest.schemaVersion > ENGINE_SCHEMA_VERSION) {
    errors.push(`El paquete es de un esquema más nuevo (v${pkg.manifest.schemaVersion}); este producto soporta hasta v${ENGINE_SCHEMA_VERSION}.`);
  }
  if (!pkg.manifest.insurerId || !pkg.manifest.formatId) errors.push('Faltan insurerId/formatId.');
  if (errors.length) return { ok: false, errors, warnings };

  const migrated = migratePackage(pkg as TemplatePackage);
  const unknown = new Set<string>();
  const standby = new Set<string>();
  for (const f of migrated.fields) {
    for (const k of collectKeys(f.source)) {
      if (!isKnownKey(k)) unknown.add(k);
      else if (!isActiveKey(k)) standby.add(k);
    }
  }
  if (unknown.size) warnings.push(`Claves desconocidas en este producto (quedarán vacías): ${[...unknown].join(', ')}.`);
  if (standby.size) warnings.push(`Claves en standby (quedarán vacías): ${[...standby].map((k) => getCanonicalField(k)?.label ?? k).join(', ')}.`);
  if (migrated.manifest.canonicalCatalogVersion !== CANONICAL_CATALOG_VERSION) {
    warnings.push(`Catálogo canónico del paquete ${migrated.manifest.canonicalCatalogVersion} ≠ ${CANONICAL_CATALOG_VERSION}.`);
  }

  let pdfBytes: Uint8Array | undefined;
  if (migrated.pdfBase64) {
    try {
      pdfBytes = base64ToBytes(migrated.pdfBase64);
      if (migrated.manifest.pdfSha256) {
        const sha = await sha256Hex(pdfBytes);
        if (sha !== migrated.manifest.pdfSha256) errors.push('El PDF del paquete no coincide con su sha256 (archivo alterado o corrupto).');
      }
    } catch {
      errors.push('PDF del paquete ilegible.');
    }
  }
  if (errors.length) return { ok: false, errors, warnings, manifest: migrated.manifest };

  return {
    ok: true,
    errors,
    warnings,
    manifest: migrated.manifest,
    pdfBytes,
    version: {
      schemaVersion: ENGINE_SCHEMA_VERSION,
      canonicalCatalogVersion: CANONICAL_CATALOG_VERSION,
      status: 'proposed',
      fields: migrated.fields.map((f) => ({ ...f, origin: f.origin })),
      sha256: migrated.manifest.pdfSha256,
      pageCount: migrated.manifest.pageCount,
      changeNote: `Importado de ${migrated.manifest.exportedFrom} v${migrated.manifest.version}${migrated.manifest.changeNote ? ` — ${migrated.manifest.changeNote}` : ''}`,
      proposedBy: importedBy,
      proposedAt: now,
    },
  };
}
