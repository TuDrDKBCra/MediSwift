import type { Patient } from '../types';
import type { UserProfile } from '../types/auth';
import type { ClinicalEvent } from '../types/clinical';
import type { ClinicalEventType } from '../constants/clinicalWorkflow';
import { CLINICAL_EVENT_LABELS } from '../constants/clinicalWorkflow';
import { parseNotaFromPatient } from '../types/nom004';
import { ClinicalPdfEngine } from './clinicalPdfEngine';
import { openPrintableClinicalPopup } from './printDocumentPopup';
import {
  physicianFromProfile,
  printConsentimientoInformado,
  printHojaEnfermeria,
  printHojaIndicaciones,
  printNotaEgreso,
  printNotaEvolucion,
  printNotaIngresoHospitalizacion,
  printNotaIngresoUrgencias,
  printNotaInterconsulta,
  printNotaQuirurgica,
  printNotaValoracion,
  printRecetaMedica,
  printResumenDerechohabiencia,
  printSolicitudImagenologia,
  printSolicitudLaboratorio,
  printTriageSheet,
} from './print';

function notaFromPatient(patient: Patient) {
  return parseNotaFromPatient(
    patient.historiaClinicaNom004,
    typeof patient.notaMedica === 'string' ? patient.notaMedica : '',
  );
}

function dx(patient: Patient): string {
  const nota = notaFromPatient(patient);
  if (nota.diagnostico?.trim()) return nota.diagnostico;
  return typeof patient.diagnostico === 'string' ? patient.diagnostico : '';
}

function recetaText(patient: Patient, notaPlan?: string): string {
  if (typeof patient.receta === 'string' && patient.receta.trim()) return patient.receta;
  if (Array.isArray(patient.receta) && patient.receta.length > 0) {
    return patient.receta.map((r) => `${r.medicamento} — ${r.indicacion}`).join('\n');
  }
  return notaPlan || '';
}

/**
 * Abre el formato oficial de impresión según el tipo de evento del expediente.
 * Si el tipo no tiene hoja membretada, usa la vista genérica del documento.
 */
export function printOfficialByEventType(
  patient: Patient,
  type: ClinicalEventType,
  opts?: {
    profile?: UserProfile | null;
    event?: ClinicalEvent;
    body?: string;
  },
): void {
  const physician = physicianFromProfile(opts?.profile);
  const nota = notaFromPatient(patient);
  const body = (opts?.body || opts?.event?.body || '').trim();

  switch (type) {
    case 'historia_clinica':
      void ClinicalPdfEngine.exportAndPreviewPdf(patient, nota, opts?.profile).catch(() => {
        printNotaValoracion(patient, nota, undefined, physician);
      });
      return;
    case 'solicitud_laboratorio':
      printSolicitudLaboratorio(
        patient,
        {
          estudios: body || patient.solicitudes?.lab,
          diagnostico: dx(patient),
          notas: patient.solicitudes?.labNotas,
          prioridad: 'Rutina / Urgente según estado clínico',
          indicacionesMuestra: 'Ayuno mínimo de 8 horas. Muestra matutina requerida.',
        },
        undefined,
        physician,
      );
      return;
    case 'solicitud_radiologia':
      printSolicitudImagenologia(
        patient,
        {
          estudios: body || patient.solicitudes?.imaging,
          diagnosticoPresuntivo: dx(patient),
          notas: patient.solicitudes?.imagingNotas,
          regionAnatomica: 'Según indicación clínica',
          indicacionesPreparacion: 'Ayuno de 6 a 8 horas si requiere medio de contraste.',
        },
        undefined,
        physician,
      );
      return;
    case 'nota_evolucion':
      printNotaEvolucion(
        patient,
        {
          subjetivo: body || nota.padecimientoActual,
          objetivo: nota.exploracionFisica,
          analisis: nota.diagnostico,
          codigoCie10: nota.codigoCie10,
          plan: nota.tratamientoPlan,
          pronostico: nota.pronostico,
        },
        undefined,
        physician,
      );
      return;
    case 'nota_ingreso_urgencias':
      printNotaIngresoUrgencias(patient, nota, undefined, physician);
      return;
    case 'nota_ingreso_hospitalizacion':
      printNotaIngresoHospitalizacion(patient, nota, undefined, physician);
      return;
    case 'nota_alta':
      printNotaEgreso(
        patient,
        {
          diagnosticoEgreso: dx(patient),
          condicionEgreso: body || 'Mejoría',
          resumenEvolucion: nota.padecimientoActual,
          medicamentosAlta: recetaText(patient, nota.tratamientoPlan),
          indicacionesAlta: nota.tratamientoPlan,
        },
        undefined,
        physician,
      );
      return;
    case 'consentimiento':
      printConsentimientoInformado(
        patient,
        {
          procedimiento: body || 'Atención médica hospitalaria, procedimientos diagnósticos y terapéuticos',
          nombreResponsable: patient.nombre,
        },
        undefined,
        physician,
      );
      return;
    case 'signos':
      printTriageSheet(patient, undefined, physician);
      return;
    case 'receta':
      printRecetaMedica(patient, recetaText(patient, nota.tratamientoPlan) || body, undefined, physician);
      return;
    default:
      openPrintableClinicalPopup(patient, {
        title: opts?.event?.title || CLINICAL_EVENT_LABELS[type],
        kindLabel: CLINICAL_EVENT_LABELS[type],
        body: body || 'Documento registrado en el expediente.',
        createdAt: opts?.event?.createdAt,
        author: opts?.event?.createdBy || opts?.profile?.nombre,
        revisions: opts?.event?.revisions,
        lockedLabel: opts?.event?.deleted ? 'Documento marcado como eliminado (huella conservada).' : undefined,
      });
  }
}

/** Formatos del editor de plantillas (13 hojas oficiales). */
export function printOfficialByTemplateId(
  patient: Patient,
  templateId: string,
  vals: Record<string, string>,
  opts?: { profile?: UserProfile | null; nota?: ReturnType<typeof parseNotaFromPatient> },
): boolean {
  const physician = physicianFromProfile(opts?.profile);
  const nota = opts?.nota || notaFromPatient(patient);

  switch (templateId) {
    case 'sol_lab':
      printSolicitudLaboratorio(
        patient,
        {
          estudios: vals.estudios,
          diagnostico: vals.diagnostico,
          indicacionesMuestra: vals.indicacionesMuestra,
          prioridad: vals.prioridad,
        },
        undefined,
        physician,
      );
      return true;
    case 'sol_imagen':
      printSolicitudImagenologia(
        patient,
        {
          estudios: vals.estudios,
          regionAnatomica: vals.regionAnatomica,
          diagnosticoPresuntivo: vals.diagnosticoPresuntivo,
          indicacionesPreparacion: vals.indicacionesPreparacion,
        },
        undefined,
        physician,
      );
      return true;
    case 'sol_indicaciones':
      printHojaIndicaciones(
        patient,
        {
          diagnostico: nota.diagnostico || dx(patient),
          dieta: vals.dieta,
          actividad: vals.actividad,
          cuidadosEnfermeria: vals.cuidadosEnfermeria,
          otrasIndicaciones: [vals.solucionesIV, vals.medicamentos, vals.otrasIndicaciones].filter(Boolean).join('\n'),
        },
        undefined,
        physician,
      );
      return true;
    case 'sol_interconsulta':
      printNotaInterconsulta(
        patient,
        {
          servicioSolicitante: vals.servicioSolicitante,
          servicioConsultado: vals.servicioConsultado,
          motivoInterconsulta: vals.motivoInterconsulta,
          resumenClinico: vals.resumenClinico,
          preguntaConsulta: vals.preguntaEspecifica,
        },
        undefined,
        physician,
      );
      return true;
    case 'sol_consentimiento':
      printConsentimientoInformado(
        patient,
        {
          procedimiento: vals.procedimiento,
          descripcion: vals.descripcion,
          riesgos: vals.riesgos,
          beneficios: vals.beneficios,
          alternativas: vals.alternativas,
          nombreResponsable: patient.nombre,
        },
        undefined,
        physician,
      );
      return true;
    case 'sol_enfermeria':
      printHojaEnfermeria(
        patient,
        {
          turno: vals.turno,
          diagnostico: nota.diagnostico || dx(patient),
          indicacionesMedicas: [vals.cuidadosGenerales, vals.controlLiquidos, vals.notasObservacion]
            .filter(Boolean)
            .join('\n'),
        },
        undefined,
        physician,
      );
      return true;
    case 'nota_evolucion':
      printNotaEvolucion(
        patient,
        {
          subjetivo: vals.subjetivo,
          objetivo: vals.objetivo,
          analisis: vals.analisis,
          plan: vals.plan,
          pronostico: vals.pronostico,
        },
        undefined,
        physician,
      );
      return true;
    case 'nota_ingreso':
      printNotaValoracion(patient, nota, undefined, physician);
      return true;
    case 'nota_egreso':
      printNotaEgreso(
        patient,
        {
          diasEstancia: vals.diasEstancia,
          diagnosticoEgreso: vals.diagnosticoFinal,
          condicionEgreso: vals.motivoEgreso,
          resumenEvolucion: vals.resumenEstancia,
          medicamentosAlta: vals.medicamentosAlta,
          indicacionesAlta: [vals.recomendacionesGenerales, vals.datosAlarma].filter(Boolean).join('\n'),
        },
        undefined,
        physician,
      );
      return true;
    case 'nota_quirurgica':
      printNotaQuirurgica(
        patient,
        {
          tipo: vals.tipoNota,
          cirugiaProgramada: vals.procedimientoProgramado,
          clasificacionAsa: vals.clasificacionAsa,
          tipoAnestesia: vals.tipoAnestesia,
          hallazgosTransoperatorios: vals.hallazgosQuirurgicos,
          sangrado: vals.sangradoAproximado,
        },
        undefined,
        physician,
      );
      return true;
    case 'nota_receta':
      printRecetaMedica(
        patient,
        `${vals.prescripcion || ''}\n\nIndicaciones: ${vals.indicacionesGenerales || ''}`.trim(),
        undefined,
        physician,
      );
      return true;
    case 'nota_resumen':
      printResumenDerechohabiencia(patient, undefined, physician);
      return true;
    case 'nota_triage':
      printTriageSheet(patient, undefined, physician);
      return true;
    default:
      return false;
  }
}
