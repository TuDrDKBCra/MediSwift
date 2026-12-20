export type AuxiliaryRequestType = 'laboratorio' | 'imagenologia';
export type AuxiliaryRequestStatus = 'pendiente' | 'completado' | 'cancelado';

export interface LabResultItem {
  id: string;
  parametro: string;        // Nombre del parámetro analítico (ej. Glucosa, Leucocitos)
  resultado: string;        // Cifra o resultado obtenido
  unidades: string;         // Unidades de medida (ej. mg/dL, g/dL, %)
  referencia: string;       // Intervalo biológico de referencia
  esFueraDeRango?: boolean; // Indicador de alerta clínica
  esAutomatico?: boolean;   // Si provino de captura/parseo automático
  bloqueado?: boolean;      // Bloqueo para evitar sobreescritura accidental
}

export interface ImagingInterpretation {
  estudio: string;
  tecnica?: string;
  hallazgos: string;
  conclusion: string;
  radiologoNombre: string;
  radiologoCedula?: string;
  radiologoEspecialidad?: string;
  fechaInterpretacion?: string;
}

export interface AuxiliaryRequest {
  id: string;
  patientId: string;
  patientNombre: string;
  patientCurp?: string;
  patientEdad?: string;
  patientSexo?: string;
  patientAseguradora?: string;
  diagnosticoPresuntivo?: string;
  type: AuxiliaryRequestType;
  studies: string[];
  status: AuxiliaryRequestStatus;
  tenantId?: string;
  clinicId?: string;
  
  requestedBy: string;
  requestedAt: string; // ISO date
  notes?: string;
  
  completedBy?: string;
  completedAt?: string; // ISO date
  resultsText?: string;
  resultAttachments?: { url: string; name: string }[];

  // Campos avanzados de Laboratorio e Imagenología
  parametricData?: LabResultItem[];
  isExternal?: boolean;             // Estudio ajeno al hospital (sin membrete institucional)
  externalInstitution?: string;     // Nombre de la institución o laboratorio externo
  sampleType?: string;              // Tipo de muestra biológica
  validatedBy?: string;             // Químico o facultativo que valida el resultado
  priority?: 'rutina' | 'urgente';

  // Interpretación radiológica por estudio
  interpretacion?: ImagingInterpretation;
  interpretaciones?: Record<string, ImagingInterpretation>;
}

