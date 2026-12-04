/**
 * Punto único de impresión clínica del HIS.
 * Las pestañas importan de aquí; print.ts / printAcheSwiftHc son implementación.
 */
export {
  openPrintableClinicalPopup as openClinicalPrint,
  type PrintableClinicalDoc,
} from './printDocumentPopup';
export {
  printOfficialByEventType,
  printOfficialByTemplateId,
} from './printOfficialClinical';
export { printAcheSwiftHistoriaClinica, printNativeAcheSwiftSheet } from './printAcheSwiftHc';
export { printAcheSwiftHcPed } from './printAcheSwiftHcPed';
export { printAcheSwiftHcRn } from './printAcheSwiftHcRn';
export {
  escapeHtml,
  buildPrintToolbar,
  physicianFromProfile,
  printTriageSheet,
  printRecetaMedica,
  printNotaInterconsulta,
  printSolicitudLaboratorio,
  printSolicitudImagenologia,
  printResumenDerechohabiencia,
  printAccountStatement,
  printHospitalReceipt,
} from './print';
