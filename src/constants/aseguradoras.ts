/** Catálogo oficial de aseguradoras y convenios vigentes en Médica de la Ciudad */
export const ASEGURADORAS_CON_FORMATOS = [
  { id: 'particular', nombre: 'Particular', alias: 'Particular', color: '#64748b', formatos: ['Historia clínica'], onlyHistoriaClinica: true },
  { id: 'qualitas', nombre: 'Quálitas', alias: 'Quálitas', color: '#0284c7', formatos: ['Informe médico'], autoFill: true },
  { id: 'chubb', nombre: 'Chubb', alias: 'Chubb', color: '#2563eb', formatos: ['Informe médico'], autoFill: true },
  { id: 'general-seguros', nombre: 'General de Seguros', alias: 'General de Seguros', color: '#0d9488', formatos: ['Informe médico', 'Historial clínico'], autoFill: false },
  { id: 'convenio-laser', nombre: 'Convenio Láser', alias: 'Convenio Láser', color: '#d97706', formatos: ['Historia clínica'], autoFill: false },
  { id: 'convenio-farms', nombre: 'Convenio Farms LLC', alias: 'Convenio Farms LLC', color: '#16a34a', formatos: ['Historia clínica'], autoFill: false },
  { id: 'mapfre', nombre: 'MAPFRE', alias: 'MAPFRE', color: '#b91c1c', formatos: ['Informe médico'], autoFill: false },
  { id: 'consultas-privadas', nombre: 'Consultas privadas', alias: 'Consultas privadas', color: '#475569', formatos: ['Historia clínica'], onlyHistoriaClinica: true },
] as const;

export const TEMPLATES_FOLDER = 'templates/aseguradoras';

export function isOnlyHistoriaClinicaInsurer(nombre?: string | null): boolean {
  const n = String(nombre ?? '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  return n.includes('consulta privada') || n.includes('consultas privadas') || n.includes('particular') || n.includes('privada') || n.includes('ninguna') || n.includes('sin aseguradora') || n.includes('laser') || n.includes('farms');
}
