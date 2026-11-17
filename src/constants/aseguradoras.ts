/** Catálogo base de aseguradoras y convenios hospitalarios (sincronizado con AcheSwift) */
export const ASEGURADORAS_CON_FORMATOS = [
  { id: 'particular', nombre: 'Particular', alias: 'Particular', color: '#64748b', formatos: ['Historia clínica'], onlyHistoriaClinica: true },
  { id: 'qualitas', nombre: 'Quálitas', alias: 'Quálitas', color: '#0284c7', formatos: ['Informe médico'], autoFill: true },
  { id: 'chubb', nombre: 'CHUBB', alias: 'CHUBB', color: '#2563eb', formatos: ['Informe médico'], autoFill: true },
  { id: 'general_seguros', nombre: 'General de Seguros', alias: 'General de Seguros', color: '#0d9488', formatos: ['Informe médico', 'Historial clínico'], autoFill: false },
  { id: 'convenio_laser', nombre: 'Convenio Láser', alias: 'Convenio Láser', color: '#5c0000', formatos: ['Historia clínica'], autoFill: false },
  { id: 'convenio_farms', nombre: 'Convenio Farms LLC', alias: 'Convenio Farms LLC', color: '#16a34a', formatos: ['Historia clínica'], autoFill: false },
  { id: 'mapfre', nombre: 'Mapfre', alias: 'Mapfre', color: '#b91c1c', formatos: ['Informe médico'], autoFill: false },
  { id: 'aseg_chubb_siam_3975', nombre: 'CHUBB_SIAM', alias: 'CHUBB_SIAM', color: '#ffd900', formatos: ['Informe médico'], autoFill: true },
  { id: 'aseg_pemex_6063', nombre: 'PEMEX', alias: 'PEMEX', color: '#007523', formatos: ['FORMATO INFORME MÉDICO AMHI_261008_122812'], autoFill: true },
] as const;

export const TEMPLATES_FOLDER = 'templates/aseguradoras';

export function isOnlyHistoriaClinicaInsurer(nombre?: string | null): boolean {
  const n = String(nombre ?? '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  return n.includes('consulta privada') || n.includes('consultas privadas') || n.includes('particular') || n.includes('privada') || n.includes('ninguna') || n.includes('sin aseguradora') || n.includes('laser') || n.includes('farms');
}
