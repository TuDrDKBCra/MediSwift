export type ServiceCategory =
  | 'consulta'
  | 'laboratorio'
  | 'imagen'
  | 'procedimiento'
  | 'hospitalizacion'
  | 'otro';

export interface ServicePrice {
  id: string;
  nombre: string;
  categoria: ServiceCategory;
  precio: number;
  preciosPorAseguradora?: Record<string, number>;
  activo: boolean;
}

export interface FormatTemplate {
  id: string;
  nombre: string;
  pdfUrl?: string;
  pdfFileName?: string;
  pdfStoragePath?: string;
  docxUrl?: string;
  docxFileName?: string;
  docxStoragePath?: string;
  /** Asignación campo PDF → dato de HC / ficha (solo admin). */
  fieldMap?: Array<{ pdfField: string; hcKey: string; fontSize?: number }>;
}

export interface InsurerConfig {
  id: string;
  nombre: string;
  formatos: FormatTemplate[];
}

export const SERVICE_CATEGORY_LABELS: Record<ServiceCategory, string> = {
  consulta: 'Consulta',
  laboratorio: 'Laboratorio',
  imagen: 'Imagenología',
  procedimiento: 'Procedimiento',
  hospitalizacion: 'Hospitalización',
  otro: 'Otro',
};