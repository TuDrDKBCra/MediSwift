import type { Patient } from '../types';
import type { UserProfile } from '../types/auth';
import type { NotaMedicaNom004 } from '../types/nom004';
import type { InsuranceTemplate } from '../types/insuranceTemplate';
import { fillTemplateField } from './resolveMappedHcValue';
import {
  asBlock,
  asField,
  asFooter,
  asHeader,
  asPatientId,
  asPhysicianSignature,
  openAsDocWin,
  physicianFromProfile,
} from './printOfficialClinical';

/** Imprime la hoja hospitalaria con los campos mapeados usando el formato oficial global. */
export function printMappedInsuranceSheet(
  template: InsuranceTemplate,
  patient: Patient,
  profile?: UserProfile | null,
  nota?: NotaMedicaNom004 | null,
): void {
  const docTitle = template.name || 'Informe Médico';
  const blocks = template.fields
    .map((field) => {
      const value = fillTemplateField(field, patient, profile, nota) || '—';
      return asBlock(field.label, value);
    })
    .join('');

  const coverageSection = `<div class="as-sec">Cobertura y referencia de póliza</div>
    <div class="as-grid g3">
      ${asField('Aseguradora / Formato', patient.aseguradora || docTitle)}
      ${asField('Número de póliza', patient.poliza || '—')}
      ${asField('Siniestro / Autorización', patient.siniestro || '—')}
    </div>`;

  const body = `
    ${asHeader(docTitle)}
    ${asPatientId(patient)}
    ${coverageSection}
    ${blocks || asBlock('Contenido del informe', 'Sin campos configurados.')}
    ${asPhysicianSignature(physicianFromProfile(profile), 'Médico Tratante')}
    ${asFooter()}
  `;

  openAsDocWin(`${docTitle} — ${patient.nombre || 'Paciente'}`, body, {
    patientId: patient.id,
    patientNombre: patient.nombre,
    patient,
    aseguradora: template.name || patient.aseguradora || patient.expediente,
    fecha: patient.fechaAtencion || patient.fechaIngreso || patient.fecha,
    docType: 'informe',
  });
}
