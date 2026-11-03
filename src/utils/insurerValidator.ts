import type { Patient } from "../types";

export interface InsurerValidationCheck {
  id: string;
  label: string;
  section: "medico" | "diagnostico" | "ingreso" | "antecedentes" | "siniestro";
  isValid: boolean;
  message: string;
  critical: boolean;
}

export interface InsurerValidationResult {
  score: number; // 0-100%
  isValidForExport: boolean;
  totalChecks: number;
  passedChecks: number;
  checks: InsurerValidationCheck[];
  missingFields: string[];
}

export const InsurerValidator = {
  /**
   * Valida un expediente de paciente para exportación de Informe Médico Oficial (Quálitas / Chubb / Convenios).
   */
  validatePatientForExport: (patient: Patient, _insurerName = "Quálitas"): InsurerValidationResult => {
    const checks: InsurerValidationCheck[] = [];
    const nom = patient.historiaClinicaNom004;
    const raw = patient as Record<string, unknown>;

    // 1. Datos del Médico Tratante
    const medicoTratante = String(raw.medicoTratante || '').trim();
    const hasDoctorName = medicoTratante.length > 3;
    checks.push({
      id: "medico-nombre",
      label: "Médico tratante registrado",
      section: "medico",
      isValid: hasDoctorName,
      message: hasDoctorName ? `Médico: ${medicoTratante}` : "Falta asignar médico tratante responsable",
      critical: true,
    });

    const medicoCedula = String(raw.medicoCedula || '').trim();
    const hasCedula = medicoCedula.length >= 5;
    checks.push({
      id: "medico-cedula",
      label: "Cédula profesional médica",
      section: "medico",
      isValid: hasCedula,
      message: hasCedula ? `Cédula registrada: ${medicoCedula}` : "Cédula médica requerida por aseguradoras",
      critical: true,
    });

    // 2. Diagnóstico y CIE-10
    const diagnostico = String(raw.diagnostico || nom?.diagnostico || '').trim();
    const hasDiag = diagnostico.length > 3;
    checks.push({
      id: "diag-clinico",
      label: "Diagnóstico médico de ingreso",
      section: "diagnostico",
      isValid: hasDiag,
      message: hasDiag ? `Diagnóstico: ${diagnostico}` : "Falta especificar diagnóstico de ingreso",
      critical: true,
    });

    const hasCie10 = !!(nom?.codigoCie10 && nom.codigoCie10.trim().length >= 3);
    checks.push({
      id: "diag-cie10",
      label: "Código CIE-10 internacional",
      section: "diagnostico",
      isValid: hasCie10,
      message: hasCie10 ? `CIE-10: ${nom?.codigoCie10}` : "Código CIE-10 obligatorio para pago de siniestro",
      critical: true,
    });

    // 3. Hora y Fecha de Ingreso
    const hasIngreso = !!(patient.fechaIngreso && patient.horaRecepcion);
    checks.push({
      id: "ingreso-datetime",
      label: "Fecha y hora exacta de recepción",
      section: "ingreso",
      isValid: hasIngreso,
      message: hasIngreso ? "Fecha y hora registradas" : "Falta hora o fecha de recepción",
      critical: true,
    });

    // 4. Signos Vitales y Triaje
    const hasVitals = !!(patient.signosVitales?.fc && patient.signosVitales?.ta);
    checks.push({
      id: "signos-vitales",
      label: "Signos vitales basales",
      section: "ingreso",
      isValid: hasVitals,
      message: hasVitals ? "Signos vitales completos" : "Registrar al menos TA y FC en signos vitales",
      critical: false,
    });

    // 5. Padecimiento Actual / Relación del Siniestro
    const hasPadecimiento = !!(nom?.padecimientoActual && nom.padecimientoActual.trim().length > 15);
    checks.push({
      id: "siniestro-padecimiento",
      label: "Padecimiento actual / Mecanismo del siniestro",
      section: "siniestro",
      isValid: hasPadecimiento,
      message: hasPadecimiento ? "Relación de síntomas detallada" : "Detallar mecanismo del accidente o padecimiento",
      critical: true,
    });

    // 6. Exploración Física
    const hasExploracion = !!(nom?.exploracionFisica && nom.exploracionFisica.trim().length > 10);
    checks.push({
      id: "exploracion-fisica",
      label: "Exploración física inicial",
      section: "antecedentes",
      isValid: hasExploracion,
      message: hasExploracion ? "Exploración física documentada" : "Falta exploración física",
      critical: false,
    });

    // 7. Número de Póliza / Siniestro
    const hasPoliza = !!(patient.poliza || patient.siniestro || patient.reporteAseguradora);
    checks.push({
      id: "poliza-siniestro",
      label: "No. de Póliza o Reporte de Siniestro",
      section: "siniestro",
      isValid: hasPoliza,
      message: hasPoliza ? "Identificador de siniestro/póliza presente" : "Se sugiere capturar no. de póliza o siniestro",
      critical: false,
    });

    const totalChecks = checks.length;
    const passedChecks = checks.filter((c) => c.isValid).length;
    const criticalFails = checks.filter((c) => c.critical && !c.isValid).length;
    const score = Math.round((passedChecks / totalChecks) * 100);
    const isValidForExport = criticalFails === 0;

    const missingFields = checks.filter((c) => !c.isValid).map((c) => c.label);

    return {
      score,
      isValidForExport,
      totalChecks,
      passedChecks,
      checks,
      missingFields,
    };
  },
};
