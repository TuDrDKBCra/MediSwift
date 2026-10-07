/** Catálogo de aseguradoras/convenios alineado exactamente con Ache-Swift (11 registros idénticos). */
export const ASEGURADORAS_CON_FORMATOS = [
  { id: 'consulta_privada', nombre: 'Consulta privada', alias: 'Consulta privada', color: '#475569', formatos: ['Historia clínica'], onlyHistoriaClinica: true },
  { id: 'particular', nombre: 'Particular', alias: 'Particular', color: '#64748b', formatos: ['Historia clínica'], onlyHistoriaClinica: true },
  { id: 'qualitas', nombre: 'Quálitas Compañía de Seguros', alias: 'Quálitas', color: '#0284c7', formatos: ['Informe médico'], autoFill: true },
  { id: 'chubb', nombre: 'CHUBB Seguros México', alias: 'CHUBB', color: '#2563eb', formatos: ['Informe médico'], autoFill: true },
  { id: 'banorte', nombre: 'Grupo Financiero Banorte', alias: 'Banorte', color: '#dc2626', formatos: ['Informe médico'], autoFill: false },
  { id: 'metlife', nombre: 'MetLife México', alias: 'MetLife', color: '#16a34a', formatos: ['Informe médico'], autoFill: false },
  { id: 'axa', nombre: 'AXA Seguros México', alias: 'AXA', color: '#d97706', formatos: ['Informe médico'], autoFill: false },
  { id: 'gnp', nombre: 'GNP Seguros', alias: 'GNP', color: '#4f46e5', formatos: ['Informe médico'], autoFill: true },
  { id: 'monterrey', nombre: 'Seguros Monterrey New York Life', alias: 'Seguros Monterrey', color: '#9333ea', formatos: ['Informe médico'], autoFill: false },
  { id: 'mapfre', nombre: 'Mapfre México', alias: 'Mapfre', color: '#b91c1c', formatos: ['Informe médico'], autoFill: false },
  { id: 'inbursa', nombre: 'Seguros Inbursa', alias: 'Inbursa', color: '#0d9488', formatos: ['Informe médico'], autoFill: false },
] as const;

export const TEMPLATES_FOLDER = 'templates/aseguradoras';

export function isOnlyHistoriaClinicaInsurer(nombre?: string | null): boolean {
  const n = String(nombre ?? '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  return n.includes('consulta privada') || n.includes('consultas privadas') || n.includes('particular') || n.includes('privada') || n.includes('ninguna') || n.includes('sin aseguradora');
}
