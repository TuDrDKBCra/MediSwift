/** Catálogo de aseguradoras/convenios alineado con Ache-Swift. */
export const ASEGURADORAS_CON_FORMATOS = [
  { id: 'qualitas', nombre: 'Quálitas Compañía de Seguros', alias: 'Quálitas', formatos: ['Informe médico'], autoFill: true },
  { id: 'chubb', nombre: 'CHUBB Seguros México', alias: 'CHUBB', formatos: ['Informe médico'], autoFill: true },
  { id: 'banorte', nombre: 'Grupo Financiero Banorte', alias: 'Banorte', formatos: ['Informe médico'], autoFill: false },
  { id: 'metlife', nombre: 'MetLife México', alias: 'MetLife', formatos: ['Informe médico'], autoFill: false },
  { id: 'axa', nombre: 'AXA Seguros México', alias: 'AXA', formatos: ['Informe médico'], autoFill: false },
  { id: 'gnp', nombre: 'GNP Seguros', alias: 'GNP', formatos: ['Informe médico'], autoFill: true },
  { id: 'monterrey', nombre: 'Seguros Monterrey New York Life', alias: 'Seguros Monterrey', formatos: ['Informe médico'], autoFill: false },
  { id: 'mapfre', nombre: 'Mapfre México', alias: 'Mapfre', formatos: ['Informe médico'], autoFill: false },
  { id: 'inbursa', nombre: 'Seguros Inbursa', alias: 'Inbursa', formatos: ['Informe médico'], autoFill: false },
  { id: 'particular', nombre: 'Consultas Privadas / Particular', alias: 'Particular', formatos: ['Historia clínica'], onlyHistoriaClinica: true }
] as const;

export const TEMPLATES_FOLDER = 'templates/aseguradoras';

export function isOnlyHistoriaClinicaInsurer(nombre?: string | null): boolean {
  const n = String(nombre ?? '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  return n.includes('consultas privadas') || n.includes('particular') || n.includes('privada') || n.includes('ninguna') || n.includes('sin aseguradora');
}
