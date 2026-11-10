import type { Patient } from '../types';
import type { UserProfile } from '../types/auth';
import { BRAND_NAME, BRAND_LOCATION } from '../constants/brandMeta.ts';
import { fillAcroForm } from '../engine/insurance/fill/acroform';
import { CHUBB_INFORME_FIELDS } from '../engine/insurance/builtin/chubb';
import { buildCanonicalContext } from '../insurance/mediswiftContext';
import {
  finalizeForm,
  ingresoDateParts,
  patientSexo,
  physicianFields,
  setPdfTextField,
  splitPatientName,
} from './pdfFormHelpers.ts';
import { buildInformeExportFromHc } from './informeAcheSwiftParity';

export async function fillChubbPdf(
  pdfBytes: ArrayBuffer,
  patient: Patient,
  profile?: UserProfile | null,
): Promise<Uint8Array> {
  const { PDFDocument } = await import('pdf-lib');
  const pdfDoc = await PDFDocument.load(pdfBytes, { ignoreEncryption: true });
  const form = pdfDoc.getForm();

  const isLegacy2Page =
    !form.getFieldMaybe('Ocupacion') &&
    (Boolean(form.getFieldMaybe('Apellidos del Paciente')) || Boolean(form.getFieldMaybe('Nombre del Paciente')));

  if (!isLegacy2Page) {
    const { bytes } = await fillAcroForm(
      pdfBytes,
      CHUBB_INFORME_FIELDS,
      buildCanonicalContext(patient, profile, patient.historiaClinicaNom004),
    );
    return bytes;
  }

  // Respaldo de compatibilidad para PDF CHUBB heredado de 2 páginas
  const hc = patient.historiaClinicaNom004;
  const pNom1 = typeof patient.primerNombre === 'string' ? patient.primerNombre.trim() : '';
  const pNom2 = typeof patient.segundoNombre === 'string' ? patient.segundoNombre.trim() : '';
  const pApP = typeof patient.apellidoPaterno === 'string' ? patient.apellidoPaterno.trim() : '';
  const pApM = typeof patient.apellidoMaterno === 'string' ? patient.apellidoMaterno.trim() : '';

  const parsed = (pNom1 || pApP)
    ? {
        nombres: [pNom1, pNom2].filter(Boolean).join(' '),
        apellidoPaterno: pApP,
        apellidoMaterno: pApM,
      }
    : splitPatientName(typeof patient.nombre === 'string' ? patient.nombre : String(patient.nombre || ''));
  const apellidos = [parsed.apellidoPaterno, parsed.apellidoMaterno].filter(Boolean).join(' ');
  const nombres = parsed.nombres;
  const ingreso = ingresoDateParts(patient);
  const medico = physicianFields(profile);

  const informe = buildInformeExportFromHc(patient, profile, hc);
  const estudiosLine = informe.clinica.estudios
    ? `Estudios auxiliares:\n${informe.clinica.estudios}`
    : '';
  const padecimiento = [informe.clinica.padecimiento, estudiosLine].filter(Boolean).join('\n\n');

  setPdfTextField(form, 'Apellidos del Paciente', apellidos);
  setPdfTextField(form, 'Nombre del Paciente', nombres);
  setPdfTextField(form, 'Edad', patient.edad?.toString() ?? '');
  setPdfTextField(form, 'Sexo', patientSexo(patient));
  setPdfTextField(form, 'Causas de Atención', informe.clinica.motivo || patient.mecanismo || '');
  setPdfTextField(form, 'Antecedentes Personales Patológicos', informe.clinica.app);
  setPdfTextField(form, 'Antecedentes Personales no Patológicos', informe.clinica.apnp);
  setPdfTextField(form, 'Antecedentes Gineco-Obstétricos', informe.clinica.go);
  setPdfTextField(form, 'Antecedentes Perinatales', hc?.antecedentesHeredofamiliares);
  setPdfTextField(form, 'Signos y Síntomas', padecimiento);
  setPdfTextField(form, 'Día', ingreso.dd);
  setPdfTextField(form, 'Mes', ingreso.mm);
  setPdfTextField(form, 'Año', ingreso.yy);
  setPdfTextField(form, 'Código CIE 10', informe.aseguradora.cie10);
  setPdfTextField(form, 'Diagnóstico', informe.clinica.diagnosticos);
  setPdfTextField(form, 'Tratamiento', informe.clinica.plan);
  setPdfTextField(form, 'Complicaciones', informe.clinica.pronostico);
  setPdfTextField(form, 'Text1', estudiosLine);

  setPdfTextField(form, 'Apellido Paterno, Materno y Nombre', medico.nombre);
  setPdfTextField(form, 'Código Profesional', medico.cedula);
  setPdfTextField(form, 'Especialidad', medico.especialidad);
  setPdfTextField(form, 'Nombre del Hospital', BRAND_NAME);
  setPdfTextField(
    form,
    'Lugar y Fecha',
    [BRAND_LOCATION, new Date().toLocaleDateString('es-MX')].filter(Boolean).join(', '),
  );

  finalizeForm(form);
  return pdfDoc.save();
}
