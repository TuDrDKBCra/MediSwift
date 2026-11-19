/**
 * Tipos e Interfaces Puras del Motor format-core (NOM-004 / NOM-024)
 * Libre de dependencias externas de React, Firebase o DOM.
 */

export type FieldProvenanceSource =
  | 'input'
  | 'binding'
  | 'macro'
  | 'neg_autofill'
  | 'final_edit';

export interface FieldProvenance {
  src: FieldProvenanceSource;
  byUid?: string;
  byName?: string;
  at: string; // ISO-8601
  previousVal?: unknown;
  reason?: string;
}

export interface BlockEditOverlay {
  fieldId: string;
  action: 'append' | 'prepend' | 'replace' | 'hide';
  text?: string;
  at: string;
  byUid: string;
  byName: string;
}

export interface IntercalatedNote {
  id: string;
  afterFieldId: string;
  text: string;
  authorUid: string;
  authorName: string;
  authorRole?: string;
  authorCedula?: string;
  createdAt: string;
}

export interface ClinicalDocumentOverlay {
  blockEdits?: Record<string, BlockEditOverlay[]>;
  intercalatedNotes?: IntercalatedNote[];
  sectionOrder?: string[];
  marginPreset?: 'normal' | 'compact' | 'narrow';
  pageBreaks?: string[]; // IDs de sección o campo antes de los cuales se fuerza salto de página
}

export interface ClinicalDocumentRecord {
  id: string;
  patientId: string;
  institutionId: string;
  formatId: string;
  schemaVersion: number;
  resolvedSchemaHash: string;
  values: Record<string, unknown>;
  provenance?: Record<string, FieldProvenance>;
  overlay?: ClinicalDocumentOverlay;
  orphanedValues?: Record<string, unknown>;
  createdAt: string;
  updatedAt: string;
  createdByUid: string;
  createdByName: string;
  status: 'draft' | 'final' | 'amended' | 'cancelled';
  locked?: boolean;
  signedAt?: string; // ISO-8601
  signedByUid?: string;
  signedByName?: string;
  signedByCedula?: string;
  revisionNumber?: number;
}

export type SchemaFieldType =
  | 'text'
  | 'textarea'
  | 'number'
  | 'date'
  | 'time'
  | 'datetime'
  | 'select'
  | 'checkbox'
  | 'radio'
  | 'vitals'
  | 'patient_ref'
  | 'doctor_ref'
  | 'grid'
  | 'table';

export interface MasterSchemaField {
  id: string;
  label: string;
  type: SchemaFieldType;
  required?: boolean;
  nomObligatory?: boolean; // Obligatorio por NOM-004 / NOM-024
  options?: string[];
  placeholder?: string;
  defaultValue?: unknown;
  sectionId: string;
  gridColSpan?: number; // 1 a 12
  isMultiline?: boolean;
  minRows?: number;
  unit?: string;
}

export interface MasterSchemaSection {
  id: string;
  title: string;
  order: number;
  locked?: boolean; // R3: Las secciones bloqueadas no pueden modificarse ni omitirse
  nomCode?: string;
  description?: string;
}

export interface MasterSchema {
  id: string;
  version: number;
  name: string;
  description?: string;
  nomStandard: 'NOM-004' | 'NOM-024' | 'BOTH';
  sections: MasterSchemaSection[];
  fields: MasterSchemaField[];
  createdAt: string;
  updatedAt: string;
  locked: boolean; // Los formatos madre son inmutables
}

export type ExtensionOpType =
  | 'add_field'
  | 'add_section'
  | 'set_field_default'
  | 'set_field_label'
  | 'set_field_placeholder'
  | 'set_field_options'
  | 'set_section_order';

export interface ExtensionOp {
  op: ExtensionOpType;
  sectionId?: string;
  fieldId?: string;
  field?: MasterSchemaField;
  section?: MasterSchemaSection;
  label?: string;
  placeholder?: string;
  defaultValue?: unknown;
  options?: string[];
  order?: number;
}

export interface FormatExtension {
  id: string;
  institutionId: string;
  masterId: string;
  masterVersion: number;
  version: number;
  name: string;
  ops: ExtensionOp[];
  active: boolean;
  createdAt: string;
  createdByUid: string;
}

export interface FormatResolvedSchema {
  hash: string; // Hash SHA-256 determinista de la definición resultante
  masterId: string;
  masterVersion: number;
  institutionId?: string;
  extensionId?: string;
  extensionVersion?: number;
  name: string;
  sections: MasterSchemaSection[];
  fields: MasterSchemaField[];
  resolvedAt: string;
}
