export type ServiceCategory =
  | 'consulta'
  | 'laboratorio'
  | 'imagen'
  | 'procedimiento'
  | 'quirofano'
  | 'hospitalizacion'
  | 'insumo'
  | 'farmacia'
  | 'otro';

export interface ServicePrice {
  id: string;
  nombre: string;
  categoria: ServiceCategory;
  precio: number;
  preciosPorAseguradora?: Record<string, number>;
  activo: boolean;
  descripcion?: string;
  codigo?: string;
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
  hcUrl?: string;
  hcFileName?: string;
  hcStoragePath?: string;
  /** Asignación campo PDF → dato de HC / ficha (solo admin). */
  fieldMap?: Array<{ pdfField: string; hcKey: string; fontSize?: number }>;
}

export interface InsurerConfig {
  id: string;
  nombre: string;
  formatos: FormatTemplate[];
}

export const SERVICE_CATEGORY_LABELS: Record<ServiceCategory, string> = {
  consulta: 'Consulta / Interconsulta',
  laboratorio: 'Laboratorio Clínico',
  imagen: 'Imagenología y Rayos X',
  procedimiento: 'Procedimientos y Curaciones',
  quirofano: 'Quirófano y Cirugía',
  hospitalizacion: 'Hospitalización y Cama',
  insumo: 'Materiales e Insumos / RPBI',
  farmacia: 'Farmacia y Medicamentos',
  otro: 'Otros Servicios',
};