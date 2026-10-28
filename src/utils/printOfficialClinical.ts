import type { Patient } from '../types';
import type { UserProfile } from '../types/auth';
import type { ClinicalEvent } from '../types/clinical';
import type { ClinicalEventType } from '../constants/clinicalWorkflow';
import { CLINICAL_EVENT_LABELS } from '../constants/clinicalWorkflow';
import { parseNotaFromPatient, type NotaMedicaNom004 } from '../types/nom004';
import { openPrintableClinicalPopup } from './printDocumentPopup';
import { printAcheSwiftHistoriaClinica } from './printAcheSwiftHc';
import { printAcheSwiftNotaEvolucion } from './printAcheSwiftEvol';
import { printAcheSwiftNotaInterconsulta } from './printAcheSwiftInterconsulta';
import { printAcheSwiftHcPed } from './printAcheSwiftHcPed';
import { printAcheSwiftHcRn } from './printAcheSwiftHcRn';
import { openHtmlInPrintWindow } from './printWindowHelper';


import {
  escapeHtml,
  physicianFromProfile,
  printHojaEnfermeria,
  printHojaIndicaciones,
  printNotaEgreso,
  printConsentimientoInformado,
  printNotaIngresoHospitalizacion,
  printNotaIngresoUrgencias,
  printNotaQuirurgica,
  printRecetaMedica,
  printResumenDerechohabiencia,
  printSolicitudImagenologia,
  printSolicitudLaboratorio,
  printTriageSheet,
} from './print';
import {
  HOSPITAL_ADDRESS,
  HOSPITAL_LEGAL_NOTE,
  HOSPITAL_LOGO_BASE64,
  HOSPITAL_NAME,
  HOSPITAL_PHONE,
  HOSPITAL_TAGLINE,
} from '../constants/hospitalBranding';
import { clinicalInstitutionService } from '../services/clinicalInstitutionService';
import {
  resolveActivePrintBranding,
  buildConfigurableWatermarkHtml,
  buildConfigurableTopMarginHtml,
  buildConfigurableFooterHtml,
} from '../types/printConfig';
import { ALL_CLINICAL_TEMPLATES } from '../constants/clinicalTemplates';
import { displayFolio } from './patientFolio';
import { ageLabel } from './patientAge';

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

function tryParseJsonVals(raw: string): Record<string, string> | null {
  if (!raw || !raw.trim().startsWith('{')) return null;
  try {
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
      return parsed as Record<string, string>;
    }
  } catch {
    // ignore
  }
  return null;
}

function inferTemplateIdFromEvent(
  type: ClinicalEventType,
  title?: string,
  parsedVals?: Record<string, string> | null,
): string | null {
  if (parsedVals?.__templateId) return parsedVals.__templateId;
  if (type === 'solicitud_laboratorio') return 'sol_lab';
  if (type === 'solicitud_radiologia') return 'sol_imagen';
  if (type === 'nota_evolucion') return 'nota_evolucion';
  if (type === 'nota_ingreso_urgencias' || type === 'nota_ingreso_hospitalizacion') return 'nota_ingreso';
  if (type === 'nota_alta') return 'nota_egreso';
  if (type === 'consentimiento') return 'sol_consentimiento';
  if (type === 'receta') return 'nota_receta';
  if (title) {
    const t = title.toLowerCase();
    if (t.includes('laboratorio')) return 'sol_lab';
    if (t.includes('imagenolog') || t.includes('radiolog') || t.includes('gabinete')) return 'sol_imagen';
    if (t.includes('interconsulta')) return 'sol_interconsulta';
    if (t.includes('indicaciones')) return 'sol_indicaciones';
    if (t.includes('consentimiento')) return 'sol_consentimiento';
    if (t.includes('enfermer')) return 'sol_enfermeria';
    if (t.includes('evoluci')) return 'nota_evolucion';
    if (t.includes('egreso') || t.includes('alta')) return 'nota_egreso';
    if (t.includes('ingreso') || t.includes('valoraci')) return 'nota_ingreso';
    if (t.includes('receta')) return 'nota_receta';
    if (t.includes('quirúrgica') || t.includes('quirurgica')) return 'nota_quirurgica';
    if (t.includes('triage')) return 'nota_triage';
    if (t.includes('resumen') || t.includes('constancia')) return 'nota_resumen';
  }
  return null;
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
  const rawBody = (opts?.body || opts?.event?.body || '').trim();
  const parsedVals = tryParseJsonVals(rawBody);
  const inferredTpl = inferTemplateIdFromEvent(type, opts?.event?.title, parsedVals);

  if (parsedVals && inferredTpl) {
    const handled = printOfficialByTemplateId(patient, inferredTpl, parsedVals, {
      profile: opts?.profile,
      nota,
    });
    if (handled) return;
  }

  const body = parsedVals
    ? Object.entries(parsedVals)
        .filter(([k, v]) => !k.startsWith('__') && Boolean((v || '').trim()))
        .map(([k, v]) => `${k}: ${v}`)
        .join('\n')
    : rawBody;

  switch (type) {
    case 'historia_clinica':
      printAcheSwiftHistoriaClinica(patient, nota, opts?.profile);
      return;
    case 'solicitud_laboratorio':
      printSolicitudLaboratorio(
        patient,
        {
          estudios: parsedVals?.estudios || body || patient.solicitudes?.lab,
          diagnostico: parsedVals?.diagnostico || dx(patient),
          notas: patient.solicitudes?.labNotas,
          prioridad: parsedVals?.prioridad || 'Rutina / Urgente según estado clínico',
          indicacionesMuestra:
            parsedVals?.indicacionesMuestra ||
            'Ayuno mínimo de 8 horas. Muestra matutina requerida.',
          createdAt: opts?.event?.createdAt,
        },
        undefined,
        physician,
      );
      return;
    case 'solicitud_radiologia':
      printSolicitudImagenologia(
        patient,
        {
          estudios: parsedVals?.estudios || body || patient.solicitudes?.imaging,
          diagnosticoPresuntivo: parsedVals?.diagnosticoPresuntivo || dx(patient),
          notas: patient.solicitudes?.imagingNotas,
          regionAnatomica: parsedVals?.regionAnatomica || 'Según indicación clínica',
          indicacionesPreparacion:
            parsedVals?.indicacionesPreparacion ||
            'Ayuno de 6 a 8 horas si requiere medio de contraste.',
          createdAt: opts?.event?.createdAt,
        },
        undefined,
        physician,
      );
      return;
    case 'nota_evolucion':
      printAcheSwiftNotaEvolucion(patient, nota, opts?.profile, parsedVals?.subjetivo || body);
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
          diagnosticoEgreso: parsedVals?.diagnosticoFinal || dx(patient),
          condicionEgreso: parsedVals?.motivoEgreso || body || 'Mejoría',
          resumenEvolucion: parsedVals?.resumenEstancia || nota.padecimientoActual,
          medicamentosAlta: parsedVals?.medicamentosAlta || recetaText(patient, nota.tratamientoPlan),
          indicacionesAlta: parsedVals?.recomendacionesGenerales || nota.tratamientoPlan,
        },
        undefined,
        physician,
      );
      return;
    case 'consentimiento':
      printConsentimientoInformado(
        patient,
        {
          procedimiento:
            parsedVals?.procedimiento ||
            body ||
            'Atención médica hospitalaria, procedimientos diagnósticos y terapéuticos',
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
      printRecetaMedica(
        patient,
        parsedVals?.prescripcion || recetaText(patient, nota.tratamientoPlan) || body,
        undefined,
        physician,
      );
      return;
    default:
      openPrintableClinicalPopup(patient, {
        title: opts?.event?.title || CLINICAL_EVENT_LABELS[type],
        kindLabel: CLINICAL_EVENT_LABELS[type],
        body: body || 'Documento registrado en el expediente.',
        createdAt: opts?.event?.createdAt,
        author: opts?.event?.createdBy || opts?.profile?.nombre,
        revisions: opts?.event?.revisions,
        lockedLabel: opts?.event?.deleted
          ? 'Documento marcado como eliminado (huella conservada).'
          : undefined,
      });
  }
}

const AS_PRINT_CSS = `
  @page { margin: 1.1cm; size: letter; }
  * { box-sizing: border-box; }
  body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Arial, sans-serif; color: #0f172a; margin: 0; padding: 16px; font-size: 11.5px; line-height: 1.4; }
  .as-header { text-align: center; border-bottom: 2px solid #1F4E79; padding-bottom: 6px; margin-bottom: 8px; }
  .as-header img { height: 64px; width: auto; object-fit: contain; background: transparent; }
  .as-header h2 { color: #1F4E79; font-size: 15px; letter-spacing: 1.2px; margin: 4px 0 0; font-weight: 800; text-transform: uppercase; }
  .as-header p { color: #555; font-size: 10px; font-weight: 600; margin: 2px 0 0; }
  .as-sec { background: #1F4E79; color: #fff; font-weight: 700; font-size: 10px; padding: 4px 8px; margin: 8px 0 0; text-transform: uppercase; }
  .as-grid { display: grid; gap: 0; border: 1px solid #1F4E79; border-top: none; }
  .g2 { grid-template-columns: 1fr 1fr; }
  .g3 { grid-template-columns: 1fr 1fr 1fr; }
  .g4 { grid-template-columns: 1fr 1fr 1fr 1fr; }
  .g6 { grid-template-columns: repeat(6, 1fr); }
  .as-field { display: flex; flex-direction: column; border-right: 1px solid #bcd; border-bottom: 1px solid #bcd; padding: 0; }
  .as-field label { background: #D6E3F0; font-weight: 700; font-size: 8.5px; padding: 2px 5px; color: #1a3a5c; text-transform: uppercase; }
  .as-field .val { padding: 5px 6px; min-height: 22px; white-space: pre-wrap; }
  .as-block-label { background: #2E75B6; color: #fff; font-size: 9.5px; font-weight: 700; text-transform: uppercase; padding: 3px 8px; margin-top: 6px; }
  .as-block-body { border: 1px solid #1F4E79; border-top: none; padding: 6px 8px; min-height: 42px; white-space: pre-wrap; }
  .as-sv { display: grid; grid-template-columns: repeat(4, 1fr); border: 1px solid #1F4E79; border-top: none; }
  .as-footer { margin-top: 16px; padding-top: 8px; border-top: 1.5px solid #1F4E79; text-align: center; font-size: 9.5px; color: #475569; line-height: 1.4; }
  .as-prio { display: flex; gap: 22px; align-items: center; flex-wrap: wrap; background: #f8fafc; border: 1px solid #cbd5e1; padding: 8px 12px; font-weight: 700; }
  @media print {
    body { padding: 0; }
    .no-print { display: none !important; }
    .sec, .as-sec, .as-block-label, h3, h4 {
      break-after: avoid !important;
      page-break-after: avoid !important;
    }
    .grid, .as-grid, .row-sys, .field, .as-field, .firma-box, .as-firma-box, .as-block-body, table, tr {
      break-inside: avoid !important;
      page-break-inside: avoid !important;
    }
  }
`;

function asField(label: string, value?: string): string {
  return `<div class="as-field"><label>${escapeHtml(label)}</label><div class="val">${escapeHtml(value || ' ')}</div></div>`;
}
function asBlock(label: string, value?: string): string {
  return `<div class="as-block-label">${escapeHtml(label)}</div><div class="as-block-body">${escapeHtml(value || '')}</div>`;
}
function asHeader(title: string): string {
  const b = resolveActivePrintBranding();
  const inst = clinicalInstitutionService.getActiveInstitution();
  const logo = b.logoUrl || inst.logoUrl || HOSPITAL_LOGO_BASE64;
  const name = b.name || inst.name || HOSPITAL_NAME;
  const tagline = b.subtitle || inst.tagline || HOSPITAL_TAGLINE.split('—')[0].trim();
  const topSpacer = buildConfigurableTopMarginHtml(b);
  const watermark = buildConfigurableWatermarkHtml(b);
  if (b.isPreprinted) {
    return `${watermark}${topSpacer}<div class="as-header" style="border-bottom-color:${escapeHtml(b.accentColor)}"><h2 style="color:${escapeHtml(b.accentColor)}">${escapeHtml(title)}</h2></div>`;
  }
  const logoImg = b.showLogo && logo ? `<img src="${logo}" alt="${escapeHtml(name)}" style="background:transparent;object-fit:contain;">` : '';
  return `${watermark}${topSpacer}<div class="as-header" style="border-bottom-color:${escapeHtml(b.accentColor)};text-align:${b.headerLayout === 'centered' ? 'center' : 'left'};display:${b.headerLayout === 'centered' ? 'block' : 'flex'};align-items:center;justify-content:space-between;gap:12px;">
    <div style="display:${b.headerLayout === 'centered' ? 'block' : 'flex'};align-items:center;gap:12px;">
      ${logoImg}
      <div>
        <h2 style="color:${escapeHtml(b.accentColor)}">${escapeHtml(title)}</h2>
        <p>${escapeHtml(name)}${tagline ? ` — ${escapeHtml(tagline)}` : ''}</p>
      </div>
    </div>
    ${b.clues ? `<div style="font-size:9px;color:#64748b;font-weight:700;">CLUES: ${escapeHtml(b.clues)}</div>` : ''}
  </div>`;
}
function asFooter(): string {
  const b = resolveActivePrintBranding();
  return buildConfigurableFooterHtml({ branding: b });
}
function asPatientId(patient: Patient): string {
  const sexo = patient.sexo === 'M' ? 'Masculino' : patient.sexo === 'F' ? 'Femenino' : patient.sexo || '—';
  return `<div class="as-sec">Identificación del paciente</div>
    <div class="as-grid g3">${asField('Apellido paterno', patient.apellidoPaterno)}${asField('Apellido materno', patient.apellidoMaterno)}${asField('Nombre(s)', patient.primerNombre || patient.nombre)}</div>
    <div class="as-grid g6">${asField('Folio', displayFolio(patient))}${asField('Fecha', patient.fechaIngreso)}${asField('Hora', patient.horaRecepcion)}${asField('Edad', ageLabel(patient))}${asField('Sexo', sexo)}${asField('Cama / cuarto', patient.camaLabel || patient.habitacion)}</div>`;
}
function asVitals(patient: Patient): string {
  const sv = patient.signosVitales || {};
  const soma = parseNotaFromPatient(patient.historiaClinicaNom004).somatometria || {};
  return `<div class="as-sec">Signos vitales</div><div class="as-sv">
    ${asField('Peso', soma.peso)}${asField('Talla', soma.talla)}${asField('IMC', soma.imc)}${asField('TA', sv.ta)}
    ${asField('FC', sv.fc)}${asField('FR', sv.fr)}${asField('Temp', sv.temp)}${asField('SpO2', sv.satO2)}
  </div>`;
}
function openAsDocWin(title: string, body: string): void {
  const html = `<!DOCTYPE html>
<html lang="es">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${escapeHtml(title)}</title>
  <style>${AS_PRINT_CSS}</style>
</head>
<body>
  <div class="no-print" style="position:sticky;top:0;z-index:9999;background:#0f172a;color:#f8fafc;padding:10px 16px;display:flex;align-items:center;justify-content:space-between;gap:12px;margin-bottom:14px;border-radius:8px;box-shadow:0 4px 12px rgba(0,0,0,0.25);font-family:-apple-system,BlinkMacSystemFont,sans-serif;">
    <div style="display:flex;align-items:center;gap:8px;min-width:0;">
      <span style="background:#0284c7;color:#fff;font-size:10px;font-weight:800;padding:3px 8px;border-radius:4px;text-transform:uppercase;letter-spacing:.5px;">Documento Oficial</span>
      <strong style="font-size:12.5px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${escapeHtml(title)}</strong>
    </div>
    <div style="display:flex;align-items:center;gap:8px;flex-shrink:0;">
      <button type="button" onclick="window.print()" style="background:#0ea5e9;color:#fff;border:none;padding:7px 15px;border-radius:6px;font-size:12px;font-weight:800;cursor:pointer;display:inline-flex;align-items:center;gap:6px;box-shadow:0 2px 6px rgba(14,165,233,0.4);">
        Imprimir (Ctrl+P)
      </button>
      <button type="button" onclick="window.close()" style="background:#334155;color:#e2e8f0;border:none;padding:7px 12px;border-radius:6px;font-size:12px;font-weight:600;cursor:pointer;">
        Cerrar
      </button>
    </div>
  </div>
  ${body}
</body>
</html>`;
  openHtmlInPrintWindow(html, { title, width: 880, height: 1100 });
}

function printAcheMirror(
  patient: Patient,
  templateId: string,
  vals: Record<string, string>,
  profile?: { nombre?: string; cedulaProfesional?: string; especialidad?: string } | null,
): boolean {
  const med = `<div class="as-sec">Médico tratante</div><div class="as-grid g3">${asField('Nombre', profile?.nombre)}${asField('Cédula', profile?.cedulaProfesional)}${asField('Especialidad', profile?.especialidad)}</div>`;

  if (templateId === 'nota_evolucion') {
    openAsDocWin(
      'Nota de Evolución',
      `${asHeader('Nota de Evolución')}${asPatientId(patient)}${asVitals(patient)}
       ${asBlock('Evolución y actualización del cuadro clínico', vals.subjetivo)}
       ${asBlock('Resultados de estudios de laboratorio y gabinete', vals.objetivo)}
       ${asBlock('Diagnóstico', vals.analisis)}
       ${asBlock('Tratamiento e indicaciones médicas', vals.plan)}
       ${asBlock('Pronóstico', vals.pronostico)}${med}${asFooter()}`,
    );
    return true;
  }
  if (templateId === 'sol_interconsulta') {
    const prio = (vals.prioridadConsulta || 'URGENTE').toUpperCase();
    openAsDocWin(
      'Solicitud formal de interconsulta',
      `${asHeader('Solicitud formal de interconsulta')}
       <div class="as-sec">1. Datos generales del paciente y la consulta</div>
       <div class="as-grid g3">${asField('Apellido paterno', patient.apellidoPaterno)}${asField('Apellido materno', patient.apellidoMaterno)}${asField('Nombre(s)', patient.primerNombre || patient.nombre)}</div>
       <div class="as-grid g4">${asField('Edad', ageLabel(patient))}${asField('Género', patient.sexo || '')}${asField('Expediente / aseguradora', patient.aseguradora || 'Particular')}${asField('Fecha de solicitud', vals.fechaSolicitud)}</div>
       <div class="as-grid g2">${asField('Servicio consultado', vals.servicioConsultado)}${asField('Diagnóstico presuntivo / CIE-10', vals.diagnosticoPresuntivo || vals.motivoInterconsulta)}</div>
       <div class="as-sec">2. Motivo por el que el paciente requiere la interconsulta</div>
       <div class="as-block-body">${escapeHtml(vals.resumenClinico || '')}</div>
       <div class="as-sec">3. Tipo / prioridad de la consulta</div>
       <div class="as-prio">La consulta es: ${prio === 'PROGRAMADA' ? 'Programada' : 'Urgente'}</div>
       <div class="as-sec">4. Médico que solicita la interconsulta</div>
       <div class="as-grid g2">${asField('Médico', profile?.nombre || vals.servicioSolicitante)}${asField('Cédula', profile?.cedulaProfesional)}${asField('Servicio solicitante', vals.servicioSolicitante)}${asField('Especialidad', profile?.especialidad)}</div>
       <div class="as-sec">5. Reservado para programación y atención de interconsulta</div>
       <div class="as-grid g2">${asField('Se programa para el día', vals.progDia)}${asField('Hora', vals.progHora)}${asField('Médico que atenderá', vals.medicoAtiende)}${asField('Programó', vals.personaProgramo)}</div>
       ${asFooter()}`,
    );
    return true;
  }
  if (templateId === 'nota_hc' || templateId === 'nota_ingreso') {
    const isHc = templateId === 'nota_hc';
    const motivo = isHc ? vals.motivoConsulta : vals.motivoIngreso;
    const pa = isHc ? vals.padecimientoActual : vals.resumenPadecimiento;
    const dx = isHc ? vals.diagnostico : vals.diagnosticoIngreso;
    const plan = isHc ? vals.tratamientoPlan : vals.planManejo;
    openAsDocWin(
      isHc ? 'Historia clínica' : 'Nota de valoración inicial',
      `${asHeader(isHc ? 'Historia clínica' : 'Nota de valoración inicial / ingreso')}
       <div class="as-sec">1. Ficha de identificación</div>
       <div class="as-grid g3">${asField('Apellido paterno', patient.apellidoPaterno)}${asField('Apellido materno', patient.apellidoMaterno)}${asField('Nombre(s)', patient.primerNombre || patient.nombre)}</div>
       ${asVitals(patient)}
       <div class="as-sec">2. Motivo de consulta</div>${asBlock('Motivo principal', motivo)}
       <div class="as-sec">3. Padecimiento actual</div>${asBlock('Principio y evolución', pa)}
       ${isHc ? `<div class="as-sec">4. Antecedentes heredofamiliares</div>${asBlock('AHF', vals.antecedentesHeredofamiliares)}
         <div class="as-sec">5. Antecedentes personales no patológicos</div>${asBlock('APNP', vals.antecedentesPersonalesNoPatologicos)}
         <div class="as-sec">6. Antecedentes personales patológicos</div>${asBlock('APP y alergias', vals.antecedentesPersonalesPatologicos)}
         <div class="as-sec">8. Interrogatorio por aparatos y sistemas</div>${asBlock('Aparatos y sistemas', vals.interrogatorioAparatosSistemas)}` : ''}
       <div class="as-sec">${isHc ? '9. Exploración física' : 'Exploración física'}</div>${asBlock('Exploración física', vals.exploracionFisica)}
       ${isHc ? `<div class="as-sec">10. Estudios</div>${asBlock('Estudios', vals.estudiosAuxiliares)}` : ''}
       <div class="as-sec">${isHc ? '11. Diagnósticos' : 'Diagnóstico de ingreso'}</div>${asBlock('Diagnóstico', dx)}
       <div class="as-sec">${isHc ? '13. Plan de manejo' : 'Plan de manejo'}</div>${asBlock('Plan de tratamiento', plan)}
       ${med}${asFooter()}`,
    );
    return true;
  }
  if (templateId === 'nota_egreso') {
    openAsDocWin(
      'Nota de egreso',
      `${asHeader('Nota de egreso y alta hospitalaria')}${asPatientId(patient)}
       <div class="as-sec">Datos del egreso</div>
       <div class="as-grid g2">${asField('Motivo / condición al alta', vals.motivoEgreso)}${asField('Días de estancia', vals.diasEstancia)}</div>
       ${asBlock('Diagnóstico(s) de egreso', vals.diagnosticoFinal)}
       ${asBlock('Resumen de estancia', vals.resumenEstancia)}
       ${asBlock('Medicamentos al alta', vals.medicamentosAlta)}
       ${asBlock('Recomendaciones', vals.recomendacionesGenerales)}
       ${asBlock('Datos de alarma y cita', vals.datosAlarma)}${med}${asFooter()}`,
    );
    return true;
  }
  if (templateId === 'nota_triage') {
    openAsDocWin(
      'Evaluación inicial de triage',
      `${asHeader('Evaluación clínica inicial de triage')}${asPatientId(patient)}${asVitals(patient)}
       <div class="as-sec">Clasificación de triage</div>
       <div class="as-grid g2">${asField('Nivel de gravedad', vals.nivelUrgencia)}${asField('Prioridad HIS', patient.prioridad)}${asField('Área asignada', vals.destinoAsignado)}</div>
       ${asBlock('Motivo de consulta', vals.motivoConsultaTriage)}
       ${asBlock('Constantes vitales en recepción', vals.signosVitales)}
       ${asBlock('Evaluación primaria (ABCDE)', vals.evaluacionPrimaria)}${med}${asFooter()}`,
    );
    return true;
  }
  return false;
}

/**
 * Los formatos "espejo Ache-Swift" (HC adulto/pediátrica/RN y nota de evolución) leen
 * del expediente guardado (nota NOM-004 + patient.acheSwift.data), no de lo que el usuario
 * está capturando en el editor de formatos. Esta función superpone los valores del editor
 * sobre una copia de nota/paciente para que la ventana de impresión salga LLENA.
 */
const HC_NOTA_KEYS = [
  'motivoConsulta',
  'padecimientoActual',
  'antecedentesHeredofamiliares',
  'antecedentesPersonalesNoPatologicos',
  'antecedentesPersonalesPatologicos',
  'interrogatorioAparatosSistemas',
  'exploracionFisica',
  'estudiosAuxiliares',
  'diagnostico',
  'tratamientoPlan',
] as const;

/** clave de nota NOM-004 → claves de patient.acheSwift.data que la ocultarían al imprimir. */
const HC_ACHE_ALIASES: Record<string, string[]> = {
  motivoConsulta: ['motivo'],
  padecimientoActual: ['padecimiento'],
  antecedentesHeredofamiliares: ['ahf_otros'],
  antecedentesPersonalesNoPatologicos: ['apnp_otros'],
  antecedentesPersonalesPatologicos: ['app_otros'],
  interrogatorioAparatosSistemas: ['dig_det'],
  estudiosAuxiliares: ['estudios'],
  diagnostico: ['dx'],
  tratamientoPlan: ['plan'],
};

const EVOL_MAP: Record<string, { nota: keyof NotaMedicaNom004; ache: string }> = {
  subjetivo: { nota: 'padecimientoActual', ache: 'ne_evolucion' },
  objetivo: { nota: 'estudiosAuxiliares', ache: 'ne_labs' },
  analisis: { nota: 'diagnostico', ache: 'ne_dx' },
  plan: { nota: 'tratamientoPlan', ache: 'ne_tratamiento' },
  pronostico: { nota: 'pronostico', ache: 'ne_pronostico' },
};

/**
 * El editor arranca con `defaultFields` de la plantilla (textos clínicos precargados).
 * Un valor igual (trim) al predeterminado NO lo escribió el médico: se trata como
 * «no capturado» (cadena vacía) para que no pise lo guardado ni se imprima como propio.
 */
export function stripTemplateDefaults(
  templateId: string,
  vals: Record<string, string>,
): Record<string, string> {
  const dflt = ALL_CLINICAL_TEMPLATES.find((t) => t.id === templateId)?.defaultFields || {};
  const out: Record<string, string> = {};
  for (const [k, v] of Object.entries(vals)) {
    const d = (dflt[k] ?? '').trim();
    out[k] = typeof v === 'string' && d && v.trim() === d ? '' : v;
  }
  return out;
}

export function applyEditorValuesToAcheSwift(
  patient: Patient,
  nota: NotaMedicaNom004,
  templateId: string,
  valsIn: Record<string, string>,
): { patient: Patient; nota: NotaMedicaNom004 } {
  const vals = stripTemplateDefaults(templateId, valsIn);
  const outNota: NotaMedicaNom004 = { ...nota };
  const ache: Record<string, unknown> = {
    ...((patient.acheSwift?.data as Record<string, unknown> | undefined) || {}),
  };
  const setNota = (k: keyof NotaMedicaNom004, v: string) => {
    (outNota as unknown as Record<string, unknown>)[k as string] = v;
  };

  if (templateId === 'nota_evolucion') {
    for (const [field, m] of Object.entries(EVOL_MAP)) {
      if (typeof vals[field] !== 'string' || !vals[field].trim()) continue;
      setNota(m.nota, vals[field]);
      ache[m.ache] = vals[field];
    }
    if (typeof vals.pronostico === 'string' && vals.pronostico.trim()) ache.pronostico = vals.pronostico;
  } else {
    for (const k of HC_NOTA_KEYS) {
      // Editor vacío en un campo => se conserva lo guardado en el expediente.
      if (typeof vals[k] !== 'string' || !vals[k].trim()) continue;
      setNota(k, vals[k]);
      for (const alias of HC_ACHE_ALIASES[k] || []) ache[alias] = vals[k];
    }
    // La exploración del editor es UN solo cuadro: se imprime como bloque único y las
    // plantillas no deben rellenar los aparatos sueltos con textos «normales» por defecto.
    if (typeof vals.exploracionFisica === 'string' && vals.exploracionFisica.trim()) {
      ache.ef_bloque_unico = vals.exploracionFisica;
      ache.rn_ef = vals.exploracionFisica; // HC recién nacido (campo único de exploración)
    }
  }

  const outPatient: Patient = {
    ...patient,
    acheSwift: {
      rev: patient.acheSwift?.rev ?? 0,
      savedAt: patient.acheSwift?.savedAt ?? '',
      source: patient.acheSwift?.source ?? 'medi-swift',
      data: ache,
    },
  };
  return { patient: outPatient, nota: outNota };
}

function textToParagraphsHtml(...chunks: (string | undefined)[]): string {
  return chunks
    .map((c) => (c || '').trim())
    .filter(Boolean)
    .flatMap((c) => c.split(/\n{2,}/))
    .map((par) => `<p>${escapeHtml(par).replace(/\n/g, '<br>')}</p>`)
    .join('');
}

/** Formatos del editor de plantillas oficiales. */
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
          createdAt: vals.editedAt || (opts?.nota as any)?.fecha,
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
          createdAt: vals.editedAt || (opts?.nota as any)?.fecha,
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
      printAcheSwiftNotaInterconsulta(patient, vals, opts?.profile);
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
    case 'nota_hc':
    case 'nota_hc_ped':
    case 'nota_hc_rn':
    case 'nota_evolucion': {
      // Imprimir lo capturado en el editor, no solo lo ya guardado en el expediente.
      const filled = applyEditorValuesToAcheSwift(patient, nota, templateId, vals);
      const subjetivo = stripTemplateDefaults(templateId, vals).subjetivo;
      if (templateId === 'nota_hc') printAcheSwiftHistoriaClinica(filled.patient, filled.nota, opts?.profile);
      else if (templateId === 'nota_hc_ped') printAcheSwiftHcPed(filled.patient, filled.nota, opts?.profile);
      else if (templateId === 'nota_hc_rn') printAcheSwiftHcRn(filled.patient, filled.nota, opts?.profile);
      else printAcheSwiftNotaEvolucion(filled.patient, filled.nota, opts?.profile, subjetivo);
      return true;
    }
    case 'nota_ingreso':
    case 'nota_egreso':
    case 'nota_triage':
      return printAcheMirror(patient, templateId, vals, opts?.profile);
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
    case 'nota_resumen': {
      // Todo valor igual al predeterminado de la plantilla (cuerpo, reposo, validez, título,
      // destinatario) se considera «no capturado»: el cuerpo cae al resumen automático.
      const r = stripTemplateDefaults('nota_resumen', vals);
      const body = textToParagraphsHtml(r.cuerpoResumen, r.diasReposo, r.observaciones);
      printResumenDerechohabiencia(patient, undefined, physician, body || undefined, {
        title: r.titulo,
        recipient: r.destinatario,
      });
      return true;
    }
    default:
      return false;
  }
}
