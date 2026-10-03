/**
 * Motor de mapeo de aseguradoras — esquema agnóstico.
 *
 * Esta carpeta (src/engine/insurance) NO importa React, Firebase ni tipos de la app
 * (Patient, UserProfile…). Sirve a MediSwift y a AcheSwift: cada producto aporta
 * un `CanonicalContext` plano (clave canónica → texto) mediante su propio adaptador.
 */

/** Versión del esquema de plantillas/paquetes. Sube MAYOR solo si se rompe compatibilidad. */
export const ENGINE_SCHEMA_VERSION = 1;
/** Versión del catálogo de claves canónicas (aditivo: agregar claves no invalida mapas). */
export const CANONICAL_CATALOG_VERSION = '1.0.0';

export type ProductId = 'mediswift' | 'acheswift';

/** Contexto plano que entrega el adaptador de cada producto. Clave canónica → texto. */
export type CanonicalContext = Readonly<Record<string, string | undefined>>;

export type FieldKind = 'text' | 'multiline' | 'checkbox' | 'mark' | 'date' | 'datePart';

export type SourceExpr =
  | { type: 'canonical'; key: string }
  | { type: 'concat'; parts: SourceExpr[]; sep: string }
  | { type: 'const'; value: string }
  | { type: 'enumMap'; key: string; map: Record<string, string>; fallback?: string };

export type TransformOp =
  | 'trim'
  | 'upper'
  | 'lower'
  | 'singleLine'
  | 'truncate'
  | 'dropPlaceholders'
  | 'defaultIfEmpty'
  | 'prefix'
  | 'suffix';

export interface TransformSpec {
  op: TransformOp;
  arg?: string | number;
}

/** Qué hacer si el valor resuelto queda vacío: respetar lo prellenado de la plantilla o limpiarlo. */
export type OnEmpty = 'keep' | 'clear';

export type MappingOrigin = 'manual' | 'default' | 'rule' | 'ai' | 'rule+ai' | 'migrated';

export interface FormatField {
  /** Estable entre versiones. */
  id: string;
  /** Nombre AcroForm (engine acroform). */
  pdfField?: string;
  /** Etiqueta cercana detectada en el formato (ayuda a sugerir). */
  label?: string;
  kind: FieldKind;
  source: SourceExpr;
  transforms?: TransformSpec[];
  maxLen?: number;
  fontSize?: number;
  onEmpty?: OnEmpty;
  required?: boolean;
  confidence?: number;
  origin: MappingOrigin;
  note?: string;
  /**
   * Casilla activa. Ausente = activa. `false` = el usuario canceló este mapeo desde el editor:
   * no se escribe nada en la casilla (se conserva lo que traiga la plantilla) y no cuenta en el informe.
   */
  enabled?: boolean;
}

/** Una casilla participa en el llenado salvo que el usuario la haya desactivado. */
export function isFieldEnabled(f: { enabled?: boolean }): boolean {
  return f.enabled !== false;
}

export type VersionStatus = 'draft' | 'proposed' | 'published' | 'archived' | 'rejected';

export interface FormatVersion {
  schemaVersion: number;
  canonicalCatalogVersion: string;
  /** Número de versión (1, 2, 3…). Append-only. */
  version: number;
  status: VersionStatus;
  fields: FormatField[];
  storagePath?: string;
  sha256?: string;
  pageCount?: number;
  changeNote?: string;
  rolledBackFrom?: number;
  migratedFrom?: { doc: string; path: string; legacyHash: string };
  createdBy: string;
  createdAt: number;
  proposedBy?: string;
  proposedAt?: number;
  approvedBy?: string;
  approvedAt?: number;
  archivedBy?: string;
  archivedAt?: number;
  rejectedBy?: string;
  rejectedAt?: number;
  rejectionNote?: string;
}

export type IntegrationStatus = 'listo' | 'en_integracion' | 'pendiente_de_integrar' | 'por_agregar';
export type InsurerPriority = 'alta' | 'normal' | 'baja';
export type InsurerType = 'aseguradora' | 'convenio' | 'privado';

export interface InsurerCatalogEntry {
  id: string;
  nombre: string;
  aliases: string[];
  tipo: InsurerType;
  priority: InsurerPriority;
  sortOrder: number;
  integrationStatus: IntegrationStatus;
  /** Hito en que se integra ('A' = Quálitas/Chubb). */
  hito: 'A' | 'B' | 'C';
  products: ProductId[];
  onlyHistoriaClinica?: boolean;
}
