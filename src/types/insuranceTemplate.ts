/** Plantilla de informe de aseguradora (colección Firestore `insurance_templates`). */

export type InsuranceTemplateKind = 'sheet' | 'pdf';

export interface InsuranceTemplateField {
  /** Identificador estable dentro de la plantilla, ej. `diagnostico_principal`. */
  id: string;
  /** Etiqueta visible en el informe, ej. `Padecimiento o Diagnóstico`. */
  label: string;
  /**
   * Clave del catálogo HC (`hcFieldCatalog`) o `null` si el recuadro
   * se llena a mano / con `defaultValue`.
   */
  mappedHcField: string | null;
  defaultValue?: string;
  multiline?: boolean;
}

export interface InsuranceTemplate {
  id: string;
  name: string;
  /** Clave corta de aseguradora: `qualitas`, `chubb`, `general-seguros`, `mapfre`, … */
  insurerKey: string;
  kind: InsuranceTemplateKind;
  fields: InsuranceTemplateField[];
  /** Solo `kind === 'pdf'`. */
  pdfUrl?: string;
  pdfStoragePath?: string;
  createdAt: number;
  updatedAt: number;
  createdBy?: string;
}

export const INSURANCE_TEMPLATES_COLLECTION = 'insurance_templates';
