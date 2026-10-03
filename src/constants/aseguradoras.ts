/** Catálogo de aseguradoras/convenios con formatos esperados. */
export const ASEGURADORAS_CON_FORMATOS = [
  {
    id: 'qualitas',
    nombre: 'Quálitas',
    formatos: ['Informe médico', 'Solicitud autorización', 'Historial clínico'],
    autoFill: true as const,
  },
  {
    id: 'qualitas-salud',
    nombre: 'Quálitas Salud',
    formatos: ['Informe de accidentes', 'Formato de alta', 'Historial clínico'],
    autoFill: true as const,
  },
  {
    id: 'chubb',
    nombre: 'Chubb',
    formatos: ['Informe médico'],
    autoFill: true as const,
  },
  {
    id: 'general-seguros',
    nombre: 'General de Seguros',
    formatos: ['Informe médico', 'Historial clínico'],
    autoFill: false as const,
  },
  {
    id: 'convenio-laser',
    nombre: 'Convenio Láser',
    formatos: ['Historial clínico'],
    autoFill: false as const,
  },
  {
    id: 'convenio-farms',
    nombre: 'Convenio Farms LLC',
    formatos: ['Historial clínico'],
    autoFill: false as const,
  },
  {
    id: 'mapfre',
    nombre: 'MAPFRE',
    formatos: ['Informe médico', 'Autorización', 'Historial clínico'],
    /** Sin mapa de campos integrado (pendiente de integrar, Hito B): no prometer autollenado. */
    autoFill: false as const,
  },
  {
    id: 'consultas-privadas',
    nombre: 'Consultas privadas',
    formatos: ['Historia clínica'],
    /** Solo se llena el formato de historia clínica. */
    onlyHistoriaClinica: true as const,
  },
] as const;

/** Ruta de plantillas: public/templates/aseguradoras/{id}/archivo.pdf|.docx */
export const TEMPLATES_FOLDER = 'templates/aseguradoras';

export function isOnlyHistoriaClinicaInsurer(nombre?: string | null): boolean {
  const n = String(nombre ?? '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  return n.includes('consultas privadas') || n.includes('particular') || n.includes('privada');
}
