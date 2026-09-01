import type { Patient } from '../types';
import type { UserProfile } from '../types/auth';
import { BRAND_NAME, BRAND_LOCATION } from '../constants/brandMeta.ts';
import {
  buildPadecimientoText,
  buildTratamientoCompleto,
  finalizeForm,
  ingresoDateParts,
  patientSexo,
  physicianFields,
  setPdfTextField,
  splitPatientName,
} from './pdfFormHelpers.ts';

export async function fillChubbPdf(
  pdfBytes: ArrayBuffer,
  patient: Patient,
  profile?: UserProfile | null,
): Promise<Uint8Array> {
  const { PDFDocument } = await import('pdf-lib');
  const pdfDoc = await PDFDocument.load(pdfBytes);
  const form = pdfDoc.getForm();
  const hc = patient.historiaClinicaNom004;
  const parsed = (patient.primerNombre || patient.apellidoPaterno)
    ? {
        nombres: [patient.primerNombre, patient.segundoNombre].filter(Boolean).map((s) => s?.trim()).filter(Boolean).join(' '),
        apellidoPaterno: patient.apellidoPaterno || '',
        apellidoMaterno: patient.apellidoMaterno || '',
      }
    : splitPatientName(patient.nombre);
  const apellidos = [parsed.apellidoPaterno, parsed.apellidoMaterno].filter(Boolean).join(' ');
  const nombres = parsed.nombres;
  const ingreso = ingresoDateParts(patient);
  const medico = physicianFields(profile);

  const antGineco = [hc?.antecedentesHeredofamiliares, hc?.interrogatorioAparatosSistemas]
    .filter((v) => v?.trim())
    .join('\n');

  const estudiosLine = hc?.estudiosAuxiliares?.trim()
    ? `Estudios auxiliares:\n${hc.estudiosAuxiliares.trim()}`
    : '';
  const padecimiento = [buildPadecimientoText(patient, hc), estudiosLine].filter(Boolean).join('\n\n');

  setPdfTextField(form, 'Apellidos del Paciente', apellidos);
  setPdfTextField(form, 'Nombre del Paciente', nombres);
  setPdfTextField(form, 'Edad', patient.edad?.toString() ?? '');
  setPdfTextField(form, 'Sexo', patientSexo(patient));
  setPdfTextField(form, 'Causas de Atención', hc?.motivoConsulta ?? patient.mecanismo ?? '');
  setPdfTextField(form, 'Antecedentes Personales Patológicos', hc?.antecedentesPersonalesPatologicos);
  setPdfTextField(form, 'Antecedentes Personales no Patológicos', hc?.antecedentesPersonalesNoPatologicos);
  setPdfTextField(form, 'Antecedentes Gineco-Obstétricos', antGineco);
  setPdfTextField(form, 'Antecedentes Perinatales', hc?.antecedentesHeredofamiliares);
  setPdfTextField(form, 'Signos y Síntomas', padecimiento);
  setPdfTextField(form, 'Día', ingreso.dd);
  setPdfTextField(form, 'Mes', ingreso.mm);
  setPdfTextField(form, 'Año', ingreso.yy);
  setPdfTextField(form, 'Código CIE 10', hc?.codigoCie10);
  setPdfTextField(form, 'Diagnóstico', hc?.diagnostico);
  setPdfTextField(form, 'Tratamiento', buildTratamientoCompleto(patient, hc));
  setPdfTextField(form, 'Complicaciones', hc?.pronostico);
  setPdfTextField(form, 'Text1', estudiosLine);

  setPdfTextField(form, 'Apellido Paterno, Materno y Nombre', medico.nombre);
  setPdfTextField(form, 'Código Profesional', medico.cedula);
  setPdfTextField(form, 'Especialidad', medico.especialidad);
  setPdfTextField(form, 'Nombre del Hospital', BRAND_NAME);
  setPdfTextField(form, 'Lugar y Fecha', `${BRAND_LOCATION}, ${new Date().toLocaleDateString('es-MX')}`);

  finalizeForm(form);
  return pdfDoc.save();
}
