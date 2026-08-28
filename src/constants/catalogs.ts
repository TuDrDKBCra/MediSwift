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

/** Aseguradoras / convenios activos en el hospital. */
export const ASEGURADORAS = [
  'Quálitas',
  'Quálitas Salud',
  'General de Seguros',
  'Convenio Láser',
  'Convenio Farms LLC',
  'MAPFRE',
  'Consultas privadas',
] as const;

export const ESTADOS_PACIENTE = [
  'Todos',
  'Registrado',
  'Pendiente de autorización',
  'En toma de signos vitales',
  'En consulta',
  'En espera de medicamentos',
  'En sala de espera',
  'Hospitalizado',
  'Ambulatorio',
  'Alta',
] as const;

/** Grupo visual del menú lateral del paciente (evita mezclar clínica con cobranza/seguros). */
export type HisModuleGroup = 'clinica' | 'cobranza' | 'seguros';

export const HIS_MODULE_GROUPS: {
  id: HisModuleGroup;
  label: string;
  hint: string;
}[] = [
  {
    id: 'clinica',
    label: 'Atención médica',
    hint: 'Signos, historia clínica (AcheSwift), estudios y receta',
  },
  {
    id: 'cobranza',
    label: 'Cobranza',
    hint: 'Montos, autorizaciones económicas y cargos',
  },
  {
    id: 'seguros',
    label: 'Informe de aseguradora',
    hint: 'PDF de siniestro (CHUBB / Quálitas). No es la HC del hospital',
  },
];

export const MODULOS_HIS = [
  { id: 'signos', label: 'Signos vitales', iconKey: 'signos', group: 'clinica' as const, shortcut: '1' },
  { id: 'nota', label: 'Historia clínica', iconKey: 'nota', group: 'clinica' as const, shortcut: '2' },
  { id: 'solicitudes', label: 'Solicitudes', iconKey: 'solicitudes', group: 'clinica' as const, shortcut: '3' },
  { id: 'receta', label: 'Receta', iconKey: 'receta', group: 'clinica' as const, shortcut: '4' },
  { id: 'consentimiento', label: 'Consentimiento 10.1', iconKey: 'consentimiento', group: 'clinica' as const, shortcut: '5' },
  { id: 'finanzas', label: 'Cobranza', iconKey: 'finanzas', group: 'cobranza' as const, shortcut: '6' },
  { id: 'informe', label: 'Informe aseguradora', iconKey: 'informe', group: 'seguros' as const, shortcut: '7' },
] as const;
