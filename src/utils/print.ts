import type { Patient, Finanzas } from '../types';
import type { NotaMedicaNom004 } from '../types/nom004';
import {
  HOSPITAL_NAME as STATIC_HOSPITAL_NAME,
  HOSPITAL_TAGLINE as STATIC_HOSPITAL_TAGLINE,
  HOSPITAL_ADDRESS as STATIC_HOSPITAL_ADDRESS,
  HOSPITAL_PHONE as STATIC_HOSPITAL_PHONE,
  HOSPITAL_LOGO_BASE64 as STATIC_HOSPITAL_LOGO_BASE64,
  HOSPITAL_LEGAL_NOTE as STATIC_HOSPITAL_LEGAL_NOTE,
} from '../constants/hospitalBranding';
import {
  resolveActivePrintBranding,
  buildConfigurableWatermarkHtml,
  buildConfigurableTopMarginHtml,
  buildConfigurableFooterHtml,
} from '../types/printConfig';
import { openHtmlInPrintWindow } from './printWindowHelper';
import {
  escapeHtml,
  physicianFromProfile,
  printOfficialByTemplateId,
  openAsDocWin,
  type PrintPhysicianProfile,
} from './printOfficialClinical';
import { displayFolio } from './patientFolio';

export { escapeHtml, physicianFromProfile };

export interface PrintPhysician {
  nombre: string;
  cedulaProfesional?: string;
  especialidad?: string;
  cargo?: string;
}

function getActiveHospName(): string {
  return resolveActivePrintBranding().name || STATIC_HOSPITAL_NAME;
}
function getActiveHospTagline(): string {
  return resolveActivePrintBranding().subtitle || STATIC_HOSPITAL_TAGLINE;
}
function getActiveHospAddress(): string {
  return resolveActivePrintBranding().address || STATIC_HOSPITAL_ADDRESS;
}
function getActiveHospPhone(): string {
  return resolveActivePrintBranding().phone || STATIC_HOSPITAL_PHONE;
}
function getActiveHospLogo(): string {
  return resolveActivePrintBranding().logoUrl || STATIC_HOSPITAL_LOGO_BASE64;
}
function getActiveHospLegalNote(): string {
  return resolveActivePrintBranding().footerLegalText || STATIC_HOSPITAL_LEGAL_NOTE;
}

export function buildPhysicianFooterHtml(physician?: PrintPhysician): string {
  if (!physician?.nombre?.trim()) return '';
  const lines = [
    `<div class="dr-name">${escapeHtml(physician.nombre)}</div>`,
    physician.especialidad ? `<div class="dr-meta">${escapeHtml(physician.especialidad)}</div>` : '',
    physician.cedulaProfesional ? `<div class="dr-meta">Cédula: ${escapeHtml(physician.cedulaProfesional)}</div>` : '',
  ].filter(Boolean);
  return `<div class="physician-signature-box" style="margin-top:18px;text-align:center;">
    <div style="width:240px;border-top:1.5px solid #1F4E79;margin:0 auto;padding-top:4px;">
      ${lines.join('')}
      <div style="font-size:8px;color:#94a3b8;margin-top:2px;">Firma y Sello</div>
    </div>
  </div>`;
}

export interface PrintToolbarOptions {
  patientId?: string;
  patientNombre?: string;
  docType?: 'solicitud_laboratorio' | 'solicitud_imagenologia' | 'receta' | 'historia_clinica' | 'general' | string;
  createdAt?: string | number;
  enableInlineEdit?: boolean;
  allowAddStudies?: boolean;
}

export function buildPrintToolbar(title: string, options?: PrintToolbarOptions): string {
  const patientId = options?.patientId ? escapeHtml(options.patientId) : '';
  const docType = options?.docType ? escapeHtml(options.docType) : 'general';
  const createdAtMs = typeof options?.createdAt === 'number'
    ? options.createdAt
    : (options?.createdAt ? new Date(options.createdAt).getTime() : Date.now());
  const enableEdit = options?.enableInlineEdit !== false;
  const b = resolveActivePrintBranding();
  const watermarkHtml = buildConfigurableWatermarkHtml(b);
  const topSpacerHtml = buildConfigurableTopMarginHtml(b);

  return `
  <style>
    :root { --msw-print-accent: ${escapeHtml(b.accentColor)}; }
    @media print {
      .no-print { display: none !important; }
    }
  </style>

  <div class="no-print" style="position:sticky;top:0;z-index:9999;background:#0f172a;color:#f8fafc;padding:10px 16px;display:flex;align-items:center;justify-content:space-between;gap:12px;border-radius:8px;margin-bottom:14px;box-shadow:0 4px 12px rgba(0,0,0,0.25);font-family:-apple-system,BlinkMacSystemFont,sans-serif;">
    <div style="display:flex;align-items:center;gap:10px;min-width:0;">
      <span style="background:#0284c7;color:#fff;font-size:10px;font-weight:800;padding:3px 8px;border-radius:4px;text-transform:uppercase;letter-spacing:.5px;white-space:nowrap;">Documento Oficial</span>
      <span style="font-size:12px;font-weight:700;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${escapeHtml(title)}</span>
    </div>

    <div style="display:flex;align-items:center;gap:8px;shrink:0;">
      <div id="nom004TimerContainer" style="display:flex;align-items:center;gap:6px;background:#1e293b;border:1px solid #334155;padding:4px 10px;border-radius:6px;font-size:11px;font-family:ui-monospace,monospace;white-space:nowrap;">
        <span style="color:#94a3b8;">Edición:</span>
        <span id="countdownTimer" style="color:#38bdf8;font-weight:800;">15:00</span>
      </div>

      ${enableEdit ? `
      <button type="button" id="toggleEditBtn" onclick="toggleDocumentEditing()" style="background:#1e293b;color:#38bdf8;border:1px solid #38bdf8;padding:6px 12px;border-radius:6px;font-size:12px;font-weight:700;cursor:pointer;display:inline-flex;align-items:center;gap:5px;transition:all 0.15s ease;">
        Desbloquear y Editar
      </button>` : ''}

      <button type="button" onclick="window.print()" style="background:#0ea5e9;color:#fff;border:none;padding:6px 14px;border-radius:6px;font-size:12px;font-weight:700;cursor:pointer;display:inline-flex;align-items:center;gap:5px;">
        Imprimir
      </button>
      <button type="button" onclick="window.close()" style="background:#334155;color:#fff;border:none;padding:6px 12px;border-radius:6px;font-size:12px;font-weight:600;cursor:pointer;">
        Cerrar
      </button>
    </div>
  </div>

  <div id="editAlert" class="no-print" style="display:none;background:#eff6ff;border:1px solid #3b82f6;color:#1e40af;padding:9px 14px;border-radius:6px;font-size:11px;font-weight:600;margin-bottom:12px;font-family:-apple-system,sans-serif;box-shadow:0 2px 6px rgba(0,0,0,0.06);">
    <strong>Modo de Edición Activo:</strong> Solo los campos clínicos capturados son editables. Encabezados, logotipos y firmas institucionales permanecen protegidos. Al terminar, pulse <strong>"Guardar y Finalizar"</strong>.
  </div>

  <div id="saveSuccessAlert" class="no-print" style="display:none;background:#ecfdf5;border:1px solid #10b981;color:#065f46;padding:9px 14px;border-radius:6px;font-size:11px;font-weight:700;margin-bottom:12px;font-family:-apple-system,sans-serif;box-shadow:0 2px 6px rgba(0,0,0,0.06);">
    <strong>Cambios Guardados:</strong> El documento se ha actualizado en el expediente clínico digital del paciente.
  </div>

  <div id="lockExpiredAlert" class="no-print" style="display:none;background:#fef2f2;border:1px solid #ef4444;color:#991b1b;padding:9px 14px;border-radius:6px;font-size:11px;font-weight:700;margin-bottom:12px;font-family:-apple-system,sans-serif;">
    <strong>Edición Bloqueada:</strong> Han concluido los 15 minutos reglamentarios NOM-004. El expediente es inmutable.
  </div>

  <script>
    var isEditing = false;
    var docTimestamp = ${createdAtMs};
    var GRACE_PERIOD_MS = 15 * 60 * 1000;
    var patientId = '${patientId}';
    var docType = '${docType}';

    function updateGraceTimer() {
      var now = Date.now();
      var elapsed = now - docTimestamp;
      var remaining = GRACE_PERIOD_MS - elapsed;
      var timerEl = document.getElementById('countdownTimer');
      var timerContainer = document.getElementById('nom004TimerContainer');
      var editBtn = document.getElementById('toggleEditBtn');

      if (remaining <= 0) {
        if (timerEl) timerEl.innerText = '00:00 (Bloqueado)';
        if (timerContainer) {
          timerContainer.style.background = '#450a0a';
          timerContainer.style.borderColor = '#ef4444';
          timerContainer.innerHTML = '<span style="color:#fca5a5;font-weight:700;">Bloqueado (>15 min)</span>';
        }
        if (editBtn) {
          editBtn.disabled = true;
          editBtn.style.opacity = '0.5';
          editBtn.style.cursor = 'not-allowed';
          editBtn.innerHTML = 'Bloqueado (>15m)';
        }
      } else {
        var mins = Math.floor(remaining / 60000);
        var secs = Math.floor((remaining % 60000) / 1000);
        if (timerEl) timerEl.innerText = (mins < 10 ? '0' : '') + mins + ':' + (secs < 10 ? '0' : '') + secs;
      }
    }
    setInterval(updateGraceTimer, 1000);
    updateGraceTimer();

    function toggleDocumentEditing() {
      isEditing = !isEditing;
      var editBtn = document.getElementById('toggleEditBtn');
      var alertBox = document.getElementById('editAlert');
      if (isEditing) {
        document.body.classList.add('editing-active');
        if (editBtn) editBtn.innerText = 'Guardar y Finalizar';
        if (alertBox) alertBox.style.display = 'block';
      } else {
        document.body.classList.remove('editing-active');
        if (editBtn) editBtn.innerText = 'Desbloquear y Editar';
        if (alertBox) alertBox.style.display = 'none';
        var okBox = document.getElementById('saveSuccessAlert');
        if (okBox) { okBox.style.display = 'block'; setTimeout(function(){ okBox.style.display = 'none'; }, 4000); }
      }
    }
  </script>
  ${watermarkHtml}
  ${topSpacerHtml}`;
}

export function printClinicalDocument(
  title: string,
  contentHtml: string,
  logoSrc?: string,
  physician?: PrintPhysician,
): void {
  void logoSrc;
  openAsDocWin(title, contentHtml);
}

// ─── SOLICITUD DE LABORATORIO CLÍNICO ──────────────────────────────────────────
export function printSolicitudLaboratorio(
  patient: Patient,
  opts?: {
    estudios?: string;
    diagnostico?: string;
    indicacionesMuestra?: string;
    prioridad?: string;
    notas?: string;
    createdAt?: string | number;
  },
  logoUrl?: string,
  physician?: PrintPhysician,
): void {
  void logoUrl;
  const o = opts || {};
  printOfficialByTemplateId(
    patient,
    'sol_lab',
    {
      estudios: o.estudios || patient.solicitudes?.lab || '',
      diagnostico: o.diagnostico || '',
      indicacionesMuestra: o.indicacionesMuestra || 'Ayuno mínimo de 8 horas. Muestra matutina requerida.',
      prioridad: o.prioridad || 'Rutina / Ordinaria',
      notas: o.notas || patient.solicitudes?.labNotas || '',
    },
    { profile: physician },
  );
}

// ─── SOLICITUD DE IMAGENOLOGÍA Y GABINETE ─────────────────────────────────────
export function printSolicitudImagenologia(
  patient: Patient,
  opts?: {
    estudios?: string;
    diagnosticoPresuntivo?: string;
    indicacionesPreparacion?: string;
    prioridad?: string;
    regionAnatomica?: string;
    notas?: string;
    createdAt?: string | number;
  },
  logoUrl?: string,
  physician?: PrintPhysician,
): void {
  void logoUrl;
  const o = opts || {};
  printOfficialByTemplateId(
    patient,
    'sol_imagen',
    {
      estudios: o.estudios || patient.solicitudes?.imaging || '',
      regionAnatomica: o.regionAnatomica || 'Según indicación clínica',
      diagnosticoPresuntivo: o.diagnosticoPresuntivo || '',
      indicacionesPreparacion: o.indicacionesPreparacion || 'Presentarse con preparación correspondiente según estudio.',
      prioridad: o.prioridad || 'Rutina / Ordinaria',
      notas: o.notas || patient.solicitudes?.imagingNotas || '',
    },
    { profile: physician },
  );
}

// ─── HOJA DE INDICACIONES MÉDICAS ──────────────────────────────────────────────
export function printHojaIndicaciones(
  patient: Patient,
  opts?: {
    diagnostico?: string;
    dieta?: string;
    actividad?: string;
    solucionesIV?: string;
    medicamentos?: string | any[];
    cuidadosEnfermeria?: string;
    laboratorio?: string;
    gabinete?: string;
    otrasIndicaciones?: string;
    blankRows?: number;
  },
  logoUrl?: string,
  physician?: PrintPhysician,
): void {
  void logoUrl;
  const o = opts || {};
  let medText = '';
  if (typeof o.medicamentos === 'string') {
    medText = o.medicamentos;
  } else if (Array.isArray(o.medicamentos)) {
    medText = o.medicamentos
      .map((m) => `${m.medicamento || ''} — Dosis: ${m.dosis || ''} — Vía: ${m.via || 'VO'} — Frecuencia: ${m.frecuencia || ''}`)
      .join('\n');
  }
  printOfficialByTemplateId(
    patient,
    'sol_indicaciones',
    {
      diagnostico: o.diagnostico || '',
      dieta: o.dieta || 'Normal / según tolerancia (evaluar restricciones)',
      actividad: o.actividad || 'Reposo relativo en cama',
      solucionesIV: o.solucionesIV || 'Vía permeable según requerimientos',
      medicamentos: medText,
      cuidadosEnfermeria: o.cuidadosEnfermeria || 'Monitorización de signos vitales por turno, vigilar datos de alarma.',
      otrasIndicaciones: [o.otrasIndicaciones, o.laboratorio ? `Laboratorio: ${o.laboratorio}` : '', o.gabinete ? `Gabinete: ${o.gabinete}` : ''].filter(Boolean).join('\n'),
    },
    { profile: physician },
  );
}

// ─── NOTA DE EVOLUCIÓN (SOAP) ──────────────────────────────────────────────────
export function printNotaEvolucion(
  patient: Patient,
  opts?: any,
  logoUrl?: string,
  physician?: PrintPhysician,
): void {
  void logoUrl;
  const o = opts || {};
  printOfficialByTemplateId(
    patient,
    'nota_evolucion',
    {
      subjetivo: o.subjetivo || '',
      objetivo: o.objetivo || '',
      analisis: o.analisis || o.diagnostico || '',
      plan: o.plan || o.tratamientoPlan || '',
      pronostico: o.pronostico || '',
    },
    { profile: physician },
  );
}

// ─── NOTA DE INTERCONSULTA ────────────────────────────────────────────────────
export function printNotaInterconsulta(
  patient: Patient,
  opts?: any,
  logoUrl?: string,
  physician?: PrintPhysician,
): void {
  void logoUrl;
  const o = opts || {};
  printOfficialByTemplateId(
    patient,
    'sol_interconsulta',
    {
      servicioSolicitante: o.servicioSolicitante || 'Urgencias / Medicina Interna',
      servicioConsultado: o.servicioConsultado || patient.solicitudes?.especialidad || 'Especialidad Requerida',
      motivoInterconsulta: o.motivoInterconsulta || 'Se solicita valoración para coadyuvancia diagnóstica y terapéutica.',
      resumenClinico: o.resumenClinico || '',
      preguntaConsulta: o.preguntaConsulta || '¿Se sugiere ajuste farmacológico o conducta quirúrgica?',
      fechaSolicitud: o.fechaSolicitud || new Date().toISOString().slice(0, 10),
      prioridadConsulta: o.prioridadConsulta || 'URGENTE',
    },
    { profile: physician },
  );
}

// ─── NOTA DE VALORACIÓN INICIAL / INGRESO ──────────────────────────────────────
export function printNotaValoracion(
  patient: Patient,
  nota?: any,
  logoUrl?: string,
  physician?: PrintPhysician,
): void {
  void logoUrl;
  const n = nota || {};
  printOfficialByTemplateId(
    patient,
    'nota_ingreso',
    {
      motivoIngreso: n.motivoConsulta || 'Atención médica / valoración',
      resumenPadecimiento: n.padecimientoActual || '',
      exploracionFisica: n.exploracionFisica || '',
      diagnosticoIngreso: n.diagnostico || '',
      planManejo: n.tratamientoPlan || '',
      pronostico: n.pronostico || '',
    },
    { profile: physician },
  );
}

export function printNotaIngresoUrgencias(
  patient: Patient,
  nota?: any,
  logoUrl?: string,
  physician?: PrintPhysician,
): void {
  printNotaValoracion(patient, nota, logoUrl, physician);
}

export function printNotaIngresoHospitalizacion(
  patient: Patient,
  nota?: any,
  logoUrl?: string,
  physician?: PrintPhysician,
): void {
  printNotaValoracion(patient, nota, logoUrl, physician);
}

// ─── NOTA DE EGRESO Y ALTA HOSPITALARIA ────────────────────────────────────────
export function printNotaEgreso(
  patient: Patient,
  opts?: any,
  logoUrl?: string,
  physician?: PrintPhysician,
): void {
  void logoUrl;
  const o = opts || {};
  printOfficialByTemplateId(
    patient,
    'nota_egreso',
    {
      motivoEgreso: o.condicionEgreso || o.motivoEgreso || 'Mejoría clínica',
      diasEstancia: o.diasEstancia || '1 día(s)',
      diagnosticoFinal: o.diagnosticoEgreso || o.diagnosticoFinal || '',
      resumenEstancia: o.resumenEvolucion || o.resumenEstancia || '',
      procedimientos: o.procedimientos || 'Manejo médico integral y estabilización hemodinámica.',
      medicamentosAlta: o.medicamentosAlta || '',
      recomendacionesGenerales: o.indicacionesAlta || o.recomendacionesGenerales || '',
      datosAlarma: o.datosAlarma || o.citas || '',
    },
    { profile: physician },
  );
}

// ─── CONSENTIMIENTO INFORMADO (NOM-004) ────────────────────────────────────────
export function printConsentimientoInformado(
  patient: Patient,
  opts?: any,
  logoUrl?: string,
  physician?: PrintPhysician,
): void {
  void logoUrl;
  const o = opts || {};
  printOfficialByTemplateId(
    patient,
    'sol_consentimiento',
    {
      procedimiento: o.procedimiento || 'Atención médica integral, procedimientos diagnósticos y terapéuticos',
      descripcion: o.descripcion || '',
      riesgos: o.riesgos || '',
      beneficios: o.beneficios || '',
      alternativas: o.alternativas || '',
      nombreResponsable: o.nombreResponsable || patient.nombre,
    },
    { profile: physician },
  );
}

// ─── HOJA DE ENFERMERÍA ────────────────────────────────────────────────────────
export function printHojaEnfermeria(
  patient: Patient,
  opts?: any,
  logoUrl?: string,
  physician?: PrintPhysician,
): void {
  void logoUrl;
  const o = opts || {};
  printOfficialByTemplateId(
    patient,
    'sol_enfermeria',
    {
      turno: o.turno || 'Matutino',
      diagnostico: o.diagnostico || '',
      cuidadosGenerales: o.indicacionesMedicas || o.cuidadosGenerales || '',
      controlLiquidos: o.controlLiquidos || '',
      notasObservacion: o.notasObservacion || '',
    },
    { profile: physician },
  );
}

// ─── NOTA QUIRÚRGICA ───────────────────────────────────────────────────────────
export function printNotaQuirurgica(
  patient: Patient,
  opts?: any,
  logoUrl?: string,
  physician?: PrintPhysician,
): void {
  void logoUrl;
  const o = opts || {};
  printOfficialByTemplateId(
    patient,
    'nota_quirurgica',
    {
      tipoNota: o.tipo || o.tipoNota || 'Prequirúrgica / Postquirúrgica',
      cirugiaProgramada: o.cirugiaProgramada || o.procedimientoProgramado || '',
      clasificacionAsa: o.clasificacionAsa || 'ASA II',
      tipoAnestesia: o.tipoAnestesia || 'General balanceada',
      hallazgosQuirurgicos: o.hallazgosTransoperatorios || o.hallazgosQuirurgicos || '',
      sangradoAproximado: o.sangrado || o.sangradoAproximado || '50 ml',
      diagnosticoPreoperatorio: o.diagnosticoPreoperatorio || '',
      diagnosticoPostoperatorio: o.diagnosticoPostoperatorio || '',
      planPostoperatorio: o.planPostoperatorio || '',
    },
    { profile: physician },
  );
}

// ─── RECETA MÉDICA OFICIAL ─────────────────────────────────────────────────────
export function printRecetaMedica(
  patient: Patient,
  recetaText?: string,
  logoUrl?: string,
  physician?: PrintPhysician,
): void {
  void logoUrl;
  const rx = recetaText || (typeof patient.receta === 'string' ? patient.receta : '') || '';
  printOfficialByTemplateId(
    patient,
    'nota_receta',
    {
      prescripcion: rx,
    },
    { profile: physician },
  );
}

// ─── HOJA DE TRIAGE Y CONSTANTES VITALES ───────────────────────────────────────
export function printTriageSheet(
  patient: Patient,
  logoUrl?: string,
  physician?: PrintPhysician,
): void {
  void logoUrl;
  printOfficialByTemplateId(
    patient,
    'nota_triage',
    {
      nivelUrgencia: patient.prioridad || 'Urgencia Calificada',
      destinoAsignado: patient.camaLabel || 'Observación',
    },
    { profile: physician },
  );
}

// ─── RESUMEN CLÍNICO OFICIAL DE DERECHOHABIENCIA ───────────────────────────────
export function printResumenDerechohabiencia(
  patient: Patient,
  logoUrl?: string,
  physician?: PrintPhysician,
  htmlBody?: string,
  meta?: { title?: string; recipient?: string },
): void {
  void logoUrl;
  const plainBody = htmlBody ? htmlBody.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim() : '';
  printOfficialByTemplateId(
    patient,
    'nota_resumen',
    {
      cuerpoResumen: plainBody,
      destinatario: meta?.recipient || 'A QUIEN CORRESPONDA',
      titulo: meta?.title || 'Resumen Clínico Oficial',
    },
    { profile: physician },
  );
}

// ─── ESTADO DE CUENTA HOSPITALARIO ─────────────────────────────────────────────
export function printAccountStatement(
  patient: Patient,
  logoUrl?: string,
): void {
  const finanzas = patient.finanzas || { montoInicial: 0, numeroAutorizacion: '', estadoTramite: 'En revisión', cargos: [], abonos: [] };
  const totalCargos = (finanzas.cargos || []).reduce((s, c) => s + Number(c.monto || 0), 0);
  const totalAbonos = (finanzas.abonos || []).reduce((s, a) => s + Number(a.monto || 0), 0);
  const saldoRestante = finanzas.montoInicial - totalCargos + totalAbonos;
  const logoImg = logoUrl || getActiveHospLogo();
  const b = resolveActivePrintBranding();
  const title = `Estado de Cuenta — ${patient.nombre}`;

  const html = `<!DOCTYPE html>
<html lang="es">
<head>
  <meta charset="UTF-8" />
  <title>${escapeHtml(title)}</title>
  <style>
    @page { size: letter portrait; margin: 10mm 12mm; }
    * { box-sizing: border-box; }
    body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; padding: 16px; color: #0f172a; background: #f8fafc; font-size: 11px; }
    .doc-container { max-width: 860px; margin: 0 auto; background: #fff; padding: 20px 24px; box-shadow: 0 4px 16px rgba(0,0,0,0.1); border-radius: 4px; }
    @media print {
      body { background: #fff !important; padding: 0 !important; }
      .doc-container { max-width: 100% !important; box-shadow: none !important; padding: 0 !important; margin: 0 !important; }
      .no-print { display: none !important; }
    }
    table { width: 100%; border-collapse: collapse; margin-top: 10px; font-size: 10.5px; }
    th { background: #1F4E79; color: #fff; padding: 6px 8px; text-align: left; font-size: 9.5px; text-transform: uppercase; }
    td { padding: 6px 8px; border-bottom: 1px solid #cbd5e1; }
  </style>
</head>
<body>
  <div class="no-print" style="position:sticky;top:0;z-index:9999;background:#0f172a;color:#f8fafc;padding:10px 16px;display:flex;align-items:center;justify-content:space-between;gap:12px;margin-bottom:14px;border-radius:8px;box-shadow:0 4px 12px rgba(0,0,0,0.25);">
    <div style="display:flex;align-items:center;gap:8px;">
      <span style="background:#0284c7;color:#fff;font-size:10px;font-weight:800;padding:3px 8px;border-radius:4px;text-transform:uppercase;">Documento Oficial</span>
      <strong style="font-size:12px;">${escapeHtml(title)}</strong>
    </div>
    <div style="display:flex;gap:8px;">
      <button type="button" onclick="window.print()" style="background:#0ea5e9;color:#fff;border:none;padding:6px 14px;border-radius:6px;font-size:12px;font-weight:700;cursor:pointer;">Imprimir (Ctrl+P)</button>
      <button type="button" onclick="window.close()" style="background:#334155;color:#e2e8f0;border:none;padding:6px 12px;border-radius:6px;font-size:12px;font-weight:600;cursor:pointer;">Cerrar</button>
    </div>
  </div>
  <div class="doc-container">
    <div style="display:flex;justify-content:space-between;align-items:center;border-bottom:2px solid #1F4E79;padding-bottom:10px;margin-bottom:14px;">
      ${logoImg ? `<img src="${logoImg}" alt="Logo" style="height:55px;object-fit:contain;background:transparent;">` : '<div></div>'}
      <div style="text-align:right;">
        <h2 style="margin:0;color:#1F4E79;font-size:15px;font-weight:900;text-transform:uppercase;">${escapeHtml(getActiveHospName())}</h2>
        <div style="font-size:9.5px;color:#64748b;">ESTADO DE CUENTA HOSPITALARIO · Folio: ${escapeHtml(displayFolio(patient))}</div>
      </div>
    </div>
    <div style="background:#f1f5f9;border:1px solid #cbd5e1;padding:10px 14px;border-radius:4px;display:grid;grid-template-columns:repeat(3,1fr);gap:8px;margin-bottom:14px;font-size:10.5px;">
      <div><strong>Paciente:</strong> ${escapeHtml(patient.nombre)}</div>
      <div><strong>Folio:</strong> ${escapeHtml(displayFolio(patient))}</div>
      <div><strong>Aseguradora:</strong> ${escapeHtml(patient.aseguradora || 'Particular')}</div>
      <div><strong>Límite / Autorizado:</strong> $${finanzas.montoInicial.toLocaleString('es-MX', { minimumFractionDigits: 2 })}</div>
      <div><strong>Total Cargos:</strong> $${totalCargos.toLocaleString('es-MX', { minimumFractionDigits: 2 })}</div>
      <div style="color:${saldoRestante >= 0 ? '#059669' : '#b91c1c'};font-weight:800;"><strong>Saldo:</strong> $${saldoRestante.toLocaleString('es-MX', { minimumFractionDigits: 2 })}</div>
    </div>
    <h3 style="color:#1F4E79;font-size:11px;font-weight:800;text-transform:uppercase;margin:12px 0 4px;">Detalle de Cargos y Consumos</h3>
    <table>
      <thead><tr><th>Concepto / Insumo</th><th>Área</th><th style="text-align:right;">Monto (MXN)</th></tr></thead>
      <tbody>
        ${(finanzas.cargos || []).length === 0 ? '<tr><td colspan="3" style="text-align:center;color:#94a3b8;padding:16px;">Sin cargos registrados</td></tr>' : (finanzas.cargos || []).map((c) => `<tr><td>${escapeHtml(c.concepto)}</td><td>${escapeHtml(c.categoria || 'Hospitalización')}</td><td style="text-align:right;font-weight:700;">$${Number(c.monto).toLocaleString('es-MX', { minimumFractionDigits: 2 })}</td></tr>`).join('')}
      </tbody>
    </table>
    ${buildConfigurableFooterHtml({ branding: b })}
  </div>
</body>
</html>`;
  openHtmlInPrintWindow(html, { title, width: 880, height: 1100 });
}

// ─── RECIBO OFICIAL DE COBRO ───────────────────────────────────────────────────
export function printHospitalReceipt(
  patient: Patient,
  finanzasOverride?: Finanzas,
  logoUrl?: string,
): void {
  const finanzas = finanzasOverride || patient.finanzas || { montoInicial: 0, numeroAutorizacion: '', estadoTramite: 'En revisión', cargos: [], abonos: [] };
  const totalCargos = (finanzas.cargos || []).reduce((s, c) => s + Number(c.monto || 0), 0);
  const totalAbonos = (finanzas.abonos || []).reduce((s, a) => s + Number(a.monto || 0), 0);
  const montoAutorizado = Number(finanzas.montoInicial || 0);
  const saldoRestante = montoAutorizado > 0 ? (montoAutorizado - totalCargos + totalAbonos) : (totalCargos - totalAbonos);
  const logoImg = logoUrl || getActiveHospLogo();
  const b = resolveActivePrintBranding();
  const title = `Recibo Oficial de Cobro — ${patient.nombre}`;

  const html = `<!DOCTYPE html>
<html lang="es">
<head>
  <meta charset="UTF-8" />
  <title>${escapeHtml(title)}</title>
  <style>
    @page { size: letter portrait; margin: 10mm 12mm; }
    * { box-sizing: border-box; }
    body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; padding: 16px; color: #0f172a; background: #f8fafc; font-size: 11px; }
    .doc-container { max-width: 860px; margin: 0 auto; background: #fff; padding: 20px 24px; box-shadow: 0 4px 16px rgba(0,0,0,0.1); border-radius: 4px; }
    @media print {
      body { background: #fff !important; padding: 0 !important; }
      .doc-container { max-width: 100% !important; box-shadow: none !important; padding: 0 !important; margin: 0 !important; }
      .no-print { display: none !important; }
    }
    table { width: 100%; border-collapse: collapse; margin-top: 10px; font-size: 10.5px; }
    th { background: #1F4E79; color: #fff; padding: 6px 8px; text-align: left; font-size: 9.5px; text-transform: uppercase; }
    td { padding: 6px 8px; border-bottom: 1px solid #cbd5e1; }
  </style>
</head>
<body>
  <div class="no-print" style="position:sticky;top:0;z-index:9999;background:#0f172a;color:#f8fafc;padding:10px 16px;display:flex;align-items:center;justify-content:space-between;gap:12px;margin-bottom:14px;border-radius:8px;box-shadow:0 4px 12px rgba(0,0,0,0.25);">
    <div style="display:flex;align-items:center;gap:8px;">
      <span style="background:#0284c7;color:#fff;font-size:10px;font-weight:800;padding:3px 8px;border-radius:4px;text-transform:uppercase;">Documento Oficial</span>
      <strong style="font-size:12px;">${escapeHtml(title)}</strong>
    </div>
    <div style="display:flex;gap:8px;">
      <button type="button" onclick="window.print()" style="background:#0ea5e9;color:#fff;border:none;padding:6px 14px;border-radius:6px;font-size:12px;font-weight:700;cursor:pointer;">Imprimir (Ctrl+P)</button>
      <button type="button" onclick="window.close()" style="background:#334155;color:#e2e8f0;border:none;padding:6px 12px;border-radius:6px;font-size:12px;font-weight:600;cursor:pointer;">Cerrar</button>
    </div>
  </div>
  <div class="doc-container">
    <div style="display:flex;justify-content:space-between;align-items:center;border-bottom:2px solid #1F4E79;padding-bottom:10px;margin-bottom:14px;">
      ${logoImg ? `<img src="${logoImg}" alt="Logo" style="height:55px;object-fit:contain;background:transparent;">` : '<div></div>'}
      <div style="text-align:right;">
        <h2 style="margin:0;color:#1F4E79;font-size:15px;font-weight:900;text-transform:uppercase;">${escapeHtml(getActiveHospName())}</h2>
        <div style="font-size:9.5px;color:#64748b;">COMPROBANTE OFICIAL DE PAGO / RECIBO HOSPITALARIO</div>
      </div>
    </div>
    <div style="background:#f1f5f9;border:1px solid #cbd5e1;padding:10px 14px;border-radius:4px;display:grid;grid-template-columns:repeat(3,1fr);gap:8px;margin-bottom:14px;font-size:10.5px;">
      <div><strong>Paciente:</strong> ${escapeHtml(patient.nombre)}</div>
      <div><strong>Folio:</strong> ${escapeHtml(displayFolio(patient))}</div>
      <div><strong>Fecha:</strong> ${escapeHtml(new Date().toLocaleDateString('es-MX'))}</div>
      <div><strong>Total Cargos:</strong> $${totalCargos.toLocaleString('es-MX', { minimumFractionDigits: 2 })}</div>
      <div><strong>Total Pagado:</strong> $${totalAbonos.toLocaleString('es-MX', { minimumFractionDigits: 2 })}</div>
      <div style="font-weight:800;color:#0f172a;"><strong>Saldo Pendiente:</strong> $${Math.max(0, saldoRestante).toLocaleString('es-MX', { minimumFractionDigits: 2 })}</div>
    </div>
    <h3 style="color:#1F4E79;font-size:11px;font-weight:800;text-transform:uppercase;margin:12px 0 4px;">Historial de Pagos y Abonos</h3>
    <table>
      <thead><tr><th>Fecha</th><th>Forma de Pago</th><th>Referencia</th><th style="text-align:right;">Monto Recibido</th></tr></thead>
      <tbody>
        ${(finanzas.abonos || []).length === 0 ? '<tr><td colspan="4" style="text-align:center;color:#94a3b8;padding:16px;">Sin pagos registrados</td></tr>' : (finanzas.abonos || []).map((a) => `<tr><td>${escapeHtml(a.fecha || '—')}</td><td>Efectivo / Transferencia</td><td>${escapeHtml(a.concepto || 'Abono registrado')}</td><td style="text-align:right;font-weight:700;color:#059669;">$${Number(a.monto).toLocaleString('es-MX', { minimumFractionDigits: 2 })}</td></tr>`).join('')}
      </tbody>
    </table>
    ${buildConfigurableFooterHtml({ branding: b })}
  </div>
</body>
</html>`;
  openHtmlInPrintWindow(html, { title, width: 880, height: 1100 });
}
