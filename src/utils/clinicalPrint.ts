/**
 * Punto único de impresión clínica.
 * Los módulos no deben abrir ventanas a mano: pasan por aquí.
 */
export {
  openPrintableClinicalPopup as openClinicalPrint,
  type PrintableClinicalDoc,
} from './printDocumentPopup';
export {
  printOfficialByEventType,
  printOfficialByTemplateId,
} from './printOfficialClinical';
export { printAcheSwiftHistoriaClinica } from './printAcheSwiftHc';
