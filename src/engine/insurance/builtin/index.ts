import type { FormatField } from '../schema.ts';
import { QUALITAS_INFORME_FIELDS } from './qualitas.ts';
import { CHUBB_INFORME_FIELDS } from './chubb.ts';
import { PEMEX_INFORME_FIELDS } from './pemex.ts';

export interface BuiltinTemplate {
  insurerId: string;
  formatId: string;
  nombre: string;
  /** Plantilla PDF base empaquetada en /public (MediSwift) — ruta relativa del hosting. */
  templatePublicPath: string;
  pageCount: number;
  fields: FormatField[];
}

export const BUILTIN_TEMPLATES: readonly BuiltinTemplate[] = [
  { insurerId: 'qualitas', formatId: 'informe-medico', nombre: 'Informe médico', templatePublicPath: '/pdfs/qualitas_informe.pdf', pageCount: 2, fields: QUALITAS_INFORME_FIELDS },
  { insurerId: 'chubb', formatId: 'informe-medico', nombre: 'Informe médico', templatePublicPath: '/pdfs/chubb_informe.pdf', pageCount: 2, fields: CHUBB_INFORME_FIELDS },
  { insurerId: 'pemex', formatId: 'informe-medico', nombre: 'Informe médico (AMHI / PEMEX)', templatePublicPath: '/pdfs/pemex_informe.pdf', pageCount: 3, fields: PEMEX_INFORME_FIELDS },
];

export function getBuiltinTemplate(insurerId: string, formatId = 'informe-medico'): BuiltinTemplate | undefined {
  return BUILTIN_TEMPLATES.find((t) => t.insurerId === insurerId && t.formatId === formatId);
}

export { QUALITAS_INFORME_FIELDS, CHUBB_INFORME_FIELDS, PEMEX_INFORME_FIELDS };
