/**
 * Resultado de evaluación de Índice de Masa Corporal (OMS)
 */
export interface ImcResult {
  imc: number | null;
  clasificacion: 'Bajo peso' | 'Peso normal' | 'Sobrepeso' | 'Obesidad grado I' | 'Obesidad grado II' | 'Obesidad grado III' | 'No evaluable';
  color: 'emerald' | 'amber' | 'orange' | 'rose' | 'slate';
  percentilEstimado?: string;
}

/**
 * Resultado de Presión Arterial Media
 */
export interface PamResult {
  pam: number | null;
  rango: 'Hipotensión' | 'Normal' | 'Elevada' | 'Crisis hipertensiva' | 'No evaluable';
  color: 'emerald' | 'amber' | 'rose' | 'slate';
}

/**
 * Alerta clínica de signos vitales
 */
export interface VitalSignAlert {
  signo: string;
  valor: string | number;
  tipo: 'critico' | 'advertencia' | 'info';
  mensaje: string;
}

/**
 * Puntuación de APGAR neonatal
 */
export interface ApgarInput {
  frecuenciaCardiaca: 0 | 1 | 2;
  esfuerzoRespiratorio: 0 | 1 | 2;
  tonoMuscular: 0 | 1 | 2;
  irritabilidadRefleja: 0 | 1 | 2;
  coloracion: 0 | 1 | 2;
}

export interface ApgarResult {
  score: number;
  clasificacion: 'Normal (Sin depresión)' | 'Depresión moderada' | 'Depresión severa';
  color: 'emerald' | 'amber' | 'rose';
}

/**
 * Puntuación de Silverman-Andersen neonatal (Dificultad respiratoria)
 */
export interface SilvermanInput {
  movimientosToracoAbdominales: 0 | 1 | 2;
  tirajeIntercostal: 0 | 1 | 2;
  retraccionXifoidea: 0 | 1 | 2;
  aleteoNasal: 0 | 1 | 2;
  quejidoRespiratorio: 0 | 1 | 2;
}

export interface SilvermanResult {
  score: number;
  clasificacion: 'Sin dificultad respiratoria' | 'Dificultad leve' | 'Dificultad moderada' | 'Dificultad severa';
  color: 'emerald' | 'amber' | 'rose';
}

/**
 * Auditoría de cumplimiento NOM-004-SSA3-2012
 */
export interface Nom004CheckItem {
  id: string;
  label: string;
  categoria: 'identificacion' | 'interrogatorio' | 'somatometria' | 'exploracion' | 'diagnostico' | 'tratamiento' | 'legal';
  cumplido: boolean;
  peso: number;
  observacion?: string;
}

export interface Nom004AuditResult {
  score: number; // 0 - 100%
  nivel: 'excelente' | 'completo' | 'parcial' | 'incompleto';
  aptoParaFirma: boolean;
  items: Nom004CheckItem[];
  faltantesCriticos: string[];
  sugerencias: string[];
}

/**
 * Estructura de Resumen Clínico SOAP
 */
export interface SoapSummaryResult {
  subjetivo: string;
  objetivo: string;
  analisis: string;
  plan: string;
  textoCompleto: string;
  parrafos: string[];
}
