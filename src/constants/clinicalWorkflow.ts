/** Tipos de documentos / solicitudes del expediente digital. */
export type ClinicalEventType =
  | 'historia_clinica'
  | 'solicitud_laboratorio'
  | 'solicitud_radiologia'
  | 'nota_evolucion'
  | 'nota_ingreso_urgencias'
  | 'nota_ingreso_hospitalizacion'
  | 'nota_alta'
  | 'consentimiento'
  | 'signos'
  | 'receta'
  | 'finanzas'
  | 'otro';

export type AltaMotivo =
  | 'defuncion'
  | 'alta_piso'
  | 'alta_domicilio'
  | 'alta_otra_unidad'
  | 'alta_voluntaria'
  | 'alta_abandono'
  | 'alta_mejoria'
  | 'alta_consulta_externa';

export const ALTA_MOTIVOS: { id: AltaMotivo; label: string }[] = [
  { id: 'defuncion', label: 'Alta por defunción' },
  { id: 'alta_piso', label: 'Alta a piso' },
  { id: 'alta_domicilio', label: 'Alta a domicilio' },
  { id: 'alta_otra_unidad', label: 'Alta a otra unidad' },
  { id: 'alta_voluntaria', label: 'Alta voluntaria' },
  { id: 'alta_abandono', label: 'Alta por abandono de hospital' },
  { id: 'alta_mejoria', label: 'Alta por mejoría' },
  { id: 'alta_consulta_externa', label: 'Alta para consulta externa' },
];

export const CLINICAL_EVENT_LABELS: Record<ClinicalEventType, string> = {
  historia_clinica: 'Historia clínica / nota médica inicial',
  solicitud_laboratorio: 'Solicitud de laboratorio',
  solicitud_radiologia: 'Solicitud de radiología',
  nota_evolucion: 'Nota de evolución',
  nota_ingreso_urgencias: 'Nota de ingreso a urgencias',
  nota_ingreso_hospitalizacion: 'Nota de ingreso a hospitalización',
  nota_alta: 'Nota de alta',
  consentimiento: 'Consentimiento informado (10.1)',
  signos: 'Signos vitales',
  receta: 'Receta',
  finanzas: 'Finanzas / cobranza',
  otro: 'Otro documento',
};

/** Acciones disponibles para pacientes ya existentes (reconsulta / seguimiento). */
export const FOLLOW_UP_ACTIONS: {
  id: ClinicalEventType;
  label: string;
  description: string;
  tab?: string;
}[] = [
  {
    id: 'solicitud_laboratorio',
    label: 'Solicitud de laboratorio',
    description: 'Estudios de lab para el paciente',
    tab: 'solicitudes',
  },
  {
    id: 'solicitud_radiologia',
    label: 'Solicitud de radiología',
    description: 'Imagenología y rayos X',
    tab: 'solicitudes',
  },
  {
    id: 'nota_evolucion',
    label: 'Nota de evolución',
    description: 'Seguimiento clínico del día',
    tab: 'nota',
  },
  {
    id: 'nota_ingreso_urgencias',
    label: 'Nota de ingreso a urgencias',
    description: 'Ingreso al servicio de urgencias',
    tab: 'nota',
  },
  {
    id: 'nota_ingreso_hospitalizacion',
    label: 'Nota de ingreso a hospitalización',
    description: 'Ingreso a piso / hospitalización',
    tab: 'nota',
  },
  {
    id: 'nota_alta',
    label: 'Nota de alta',
    description: 'Obligatoria al dar de alta a hospitalizados (no ambulatorios)',
    tab: 'nota',
  },
  {
    id: 'historia_clinica',
    label: 'Historia clínica',
    description: 'Nota médica inicial estructurada',
    tab: 'nota',
  },
  {
    id: 'consentimiento',
    label: 'Consentimiento informado',
    description: 'Consentimiento informado — dentro de Solicitudes',
    tab: 'solicitudes',
  },
];

export function altaMotivoLabel(id?: AltaMotivo | string): string {
  if (!id) return '—';
  return ALTA_MOTIVOS.find((m) => m.id === id)?.label ?? id;
}

export function requiresAltaNote(patient: {
  estado?: string;
  esAmbulatorio?: boolean;
  hospitalizado?: boolean;
}): boolean {
  if (patient.esAmbulatorio) return false;
  return patient.estado === 'Hospitalizado' || patient.hospitalizado === true;
}

const GENERAL_MEDICINE_SPEC =
  /medicina\s*general|medicina\s*familiar|consulta\s*privada|generalista|^general$/i;

export function isGeneralMedicineStay(patient: { especialidad?: string }): boolean {
  const spec = String(patient.especialidad || '').trim();
  if (!spec) return true;
  return GENERAL_MEDICINE_SPEC.test(spec);
}

/** Alta directa: ambulatorio o consulta de medicina general. Hospitalizados van con nota. */
export function canQuickAlta(patient: {
  estado?: string;
  esAmbulatorio?: boolean;
  hospitalizado?: boolean;
  especialidad?: string;
  anulado?: boolean;
}): boolean {
  if (patient.anulado || patient.estado === 'Alta') return false;
  if (requiresAltaNote(patient)) return false;
  const st = patient.estado;
  if (st === 'Ambulatorio' || st === 'En espera de medicamentos') return true;
  if (st === 'En consulta' || st === 'En Consulta') return isGeneralMedicineStay(patient);
  return false;
}

export type DischargeAction =
  | { kind: 'quick'; label: 'Alta' }
  | { kind: 'withNote'; label: 'Alta con nota' };

export function dischargeActionFor(patient: {
  estado?: string;
  esAmbulatorio?: boolean;
  hospitalizado?: boolean;
  especialidad?: string;
  anulado?: boolean;
}): DischargeAction | null {
  if (patient.anulado || patient.estado === 'Alta') return null;
  if (requiresAltaNote(patient) || patient.estado === 'Hospitalizado') {
    return { kind: 'withNote', label: 'Alta con nota' };
  }
  if (canQuickAlta(patient)) return { kind: 'quick', label: 'Alta' };
  return null;
}

/** Flags persistidos al registrar un ingreso. Default: ambulatorio (casilla hospitalizado desmarcada). */
export function stayFlagsForAdmission(hospitalizado: boolean): {
  esAmbulatorio: boolean;
  hospitalizado: boolean;
} {
  const internado = Boolean(hospitalizado);
  return {
    hospitalizado: internado,
    esAmbulatorio: !internado,
  };
}

export function stayFlagsFromAcheSwift(opts: {
  existing?: {
    estado?: string;
    hospitalizado?: boolean;
    esAmbulatorio?: boolean;
  } | null;
  resolvedEstado: string;
  hasHospitalBedOrArea: boolean;
}): { esAmbulatorio: boolean; hospitalizado: boolean } {
  const estado = String(opts.resolvedEstado || '');
  // Con alta ya no está internado, aunque antes lo estuviera.
  if (estado === 'Alta') return stayFlagsForAdmission(false);
  const internadoAhora =
    opts.hasHospitalBedOrArea ||
    estado === 'Hospitalizado' ||
    estado.toLowerCase().includes('hosp');

  if (internadoAhora) {
    return stayFlagsForAdmission(true);
  }

  const existing = opts.existing;
  if (
    existing &&
    existing.estado !== 'Alta' &&
    (existing.hospitalizado === true || existing.estado === 'Hospitalizado') &&
    existing.esAmbulatorio !== true
  ) {
    return stayFlagsForAdmission(true);
  }

  return stayFlagsForAdmission(false);
}

