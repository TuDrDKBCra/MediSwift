import type { Patient } from '../types';
import type { UserProfile } from '../types/auth';
import type { NotaMedicaNom004 } from '../types/nom004';
import { parseNotaFromPatient } from '../types/nom004';
import { resolveClinicalDoctor } from './resolveClinicalDoctor';
import { resolvePatientInsurerForFileName } from './clinicalFileName';
import {
  asBlock,
  asEntitySignatureBox,
  asFooter,
  asHeader,
  asPatientId,
  asVitals,
  openAsDocWin,
} from './printOfficialClinical';

export function printAcheSwiftNotaEvolucion(
  patient: Patient,
  notaIn?: NotaMedicaNom004,
  profile?: UserProfile | null,
  body?: string,
): void {
  const nota =
    notaIn ||
    parseNotaFromPatient(
      patient.historiaClinicaNom004,
      typeof patient.notaMedica === 'string' ? patient.notaMedica : '',
    );
  const acheData: Record<string, unknown> = (patient.acheSwift?.data as Record<string, unknown>) || {};

  const docFirmante = resolveClinicalDoctor({
    patient,
    nota,
    acheData,
    profile,
  });

  const docBody = `
    ${asHeader('NOTA DE EVOLUCIÓN MÉDICA')}
    ${asPatientId(patient)}
    ${asVitals(patient)}
    ${asBlock('Evolución y actualización del cuadro clínico', body || nota.padecimientoActual || (acheData.ne_evolucion as string), 'ne_evolucion')}
    ${asBlock('Resultados de estudios de laboratorio y gabinete', nota.estudiosAuxiliares || (acheData.ne_labs as string), 'ne_labs')}
    ${asBlock('Diagnóstico', nota.diagnostico || (acheData.ne_dx as string), 'ne_dx')}
    ${asBlock('Tratamiento e indicaciones médicas', nota.tratamientoPlan || (acheData.ne_tratamiento as string), 'ne_tratamiento')}
    ${asBlock('Pronóstico', nota.pronostico || (acheData.ne_pronostico as string), 'ne_pronostico')}
    <div class="as-sec" data-block="medico_establecimiento">MÉDICO TRATANTE Y ESTABLECIMIENTO</div>
    ${asEntitySignatureBox({
      medNombre: docFirmante.nombre || '—',
      medCedula: docFirmante.cedula || '—',
      medEspecialidad: docFirmante.especialidad || '—',
      medUniversidad: docFirmante.universidad,
      medFecha: docFirmante.fecha,
      estabOverride: acheData.med_estab as string,
      domOverride: acheData.med_dom as string,
      cluesOverride: acheData.med_clues as string,
    })}
    ${asFooter()}
  `;

  openAsDocWin(`Nota de Evolución — ${patient.nombre || 'Paciente'}`, docBody, {
    patientId: patient.id,
    patientNombre: patient.nombre,
    patient,
    aseguradora: resolvePatientInsurerForFileName(patient, nota),
    fecha: patient.fechaAtencion || patient.fechaIngreso || patient.fecha,
    docType: 'nota_evolucion',
    width: 940,
    height: 1100,
  });
}
