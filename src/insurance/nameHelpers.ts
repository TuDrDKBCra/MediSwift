import type { Patient } from '../types';
export { buildPadecimientoText, buildResumenMedico, clinicalNameParts } from '../utils/pdfFormHelpers';
import { clinicalNameParts } from '../utils/pdfFormHelpers';

export function clinicalNamePartsFor(patient: Patient) {
  return clinicalNameParts(patient);
}
