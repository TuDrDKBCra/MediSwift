export const ESTUDIOS_LAB = [
  'Biometría Hemática',
  'Química Sanguínea 6 elementos',
  'Tiempos de Coagulación',
  'Grupo y Rh',
  'EGO',
  'Troponinas',
  'Gasometría Arterial',
] as const;

export const ESTUDIOS_IMAGEN = [
  'Rx Columna Cervical',
  'Rx Tórax',
  'Rx Pelvis',
  'Rx Miembro Superior',
  'Rx Miembro Inferior',
  'TAC Cráneo',
  'TAC Tórax',
  'USG FAST',
  'USG Abdominal',
] as const;

export const ESPECIALIDADES = [
  'Traumatología',
  'Neurocirugía',
  'Cirugía General',
  'Medicina Interna',
  'Ortopedia',
  'Anestesiología',
] as const;

export const ASEGURADORAS = [
  'Particular',
  'IMSS',
  'ISSSTE',
  'Seguro Popular',
  'GNP',
  'AXA',
  'MAPFRE',
  'CHUBB',
  'Quálitas',
  'Quálitas Salud',
  'AIG',
  'HDI',
  'Otra',
] as const;

export const ESTADOS_PACIENTE = [
  'Todos',
  'Espera Triage',
  'En Consulta',
  'Espera Aseguradora',
  'Alta',
] as const;

export const MODULOS_HIS = [
  { id: 'signos', label: 'Signos Vitales', iconKey: 'signos', shortcut: '1' },
  { id: 'nota', label: 'Nota Médica', iconKey: 'nota', shortcut: '2' },
  { id: 'solicitudes', label: 'Solicitudes', iconKey: 'solicitudes', shortcut: '3' },
  { id: 'receta', label: 'Recetas', iconKey: 'receta', shortcut: '4' },
  { id: 'finanzas', label: 'Finanzas', iconKey: 'finanzas', shortcut: '5' },
  { id: 'nom004', label: 'Expediente', iconKey: 'nom004', shortcut: '6' },
  { id: 'aseguradoras', label: 'Aseguradoras', iconKey: 'aseguradoras', shortcut: '7' },
] as const;