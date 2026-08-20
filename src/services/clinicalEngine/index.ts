import { SomatometryEngine } from './somatometry';
import { ClinicalSummaryEngine } from './summaryEngine';
import { Nom004AuditEngine } from './nom004Audit';
import { ClinicalPdfEngine } from './clinicalPdfEngine';

export * from './types';
export { SomatometryEngine } from './somatometry';
export { ClinicalSummaryEngine } from './summaryEngine';
export { Nom004AuditEngine } from './nom004Audit';
export { ClinicalPdfEngine } from './clinicalPdfEngine';

/**
 * Fachada unificada de la API de Servicios Clínicos (Clinical Core Engine)
 */
export const ClinicalEngine = {
  somatometry: SomatometryEngine,
  summary: ClinicalSummaryEngine,
  audit: Nom004AuditEngine,
  pdf: ClinicalPdfEngine,
};

export default ClinicalEngine;
