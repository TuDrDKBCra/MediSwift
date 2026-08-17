import type { Patient } from '../types';
import type { UserProfile } from '../types/auth';
import { BRAND_NAME, BRAND_LOCATION } from '../constants/brandMeta';
import {
  formatFechaAtencion,
  generateSoapSummary,
  soapSummaryToHtml,
} from './generateSoapSummary';

export interface PrintPhysician {
  nombre: string;
  cedulaProfesional?: string;
  especialidad?: string;
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function physicianFromProfile(profile?: UserProfile | null): PrintPhysician | undefined {
  if (!profile?.nombre?.trim()) return undefined;
  return {
    nombre: profile.nombre.trim(),
    cedulaProfesional: profile.cedulaProfesional?.trim() || undefined,
    especialidad: profile.especialidad?.trim() || undefined,
  };
}

function buildPhysicianSignContent(
  physician: PrintPhysician | undefined,
  emptyHint: string,
): string {
  if (!physician) {
    return `
      <div class="sign-space"></div>
      <div class="sign-rule"></div>
      <div class="sign-hint">${emptyHint}</div>`;
  }

  const cedula = physician.cedulaProfesional
    ? `<div class="sign-cedula">Cédula profesional: ${escapeHtml(physician.cedulaProfesional)}</div>`
    : '';
  const especialidad = physician.especialidad
    ? `<div class="sign-specialty">${escapeHtml(physician.especialidad)}</div>`
    : '';

  return `
    <div class="sign-space"></div>
    <div class="sign-rule"></div>
    <div class="sign-name">${escapeHtml(physician.nombre)}</div>
    ${cedula}
    ${especialidad}`;
}

function buildClinicalSignFooter(physician?: PrintPhysician): string {
  return `<div class="sign-block">${buildPhysicianSignContent(physician, 'Nombre y cédula del médico tratante')}</div>`;
}

function buildResumenSignatureBlock(physician?: PrintPhysician): string {
  return `<div class="signature-block">${buildPhysicianSignContent(physician, 'Nombre y cédula del médico tratante')}</div>`;
}

export function buildPhysicianFooterHtml(physician?: PrintPhysician): string {
  return buildClinicalSignFooter(physician);
}

export function printClinicalDocument(
  title: string,
  contentHtml: string,
  logoSrc?: string,
  physician?: PrintPhysician,
) {
  const win = window.open('', '_blank', 'width=850,height=1100');
  if (!win) {
    alert('Permite ventanas emergentes para imprimir.');
    return;
  }

  const logoBlock = logoSrc
    ? `<img src="${logoSrc}" alt="${BRAND_NAME}" style="height:48px;margin-bottom:8px;" />`
    : '';

  win.document.write(`<!DOCTYPE html>
<html lang="es">
<head>
  <meta charset="UTF-8" />
  <title>${title}</title>
  <style>
    @page { margin: 1.2cm; size: letter; }
    * { box-sizing: border-box; }
    body { font-family: 'Segoe UI', Arial, sans-serif; color: #1a2e4a; margin: 0; padding: 24px; font-size: 12px; line-height: 1.45; }
    .header { border-bottom: 3px solid #0077b6; padding-bottom: 12px; margin-bottom: 20px; }
    .hospital { font-size: 11px; color: #2ec4b6; font-weight: 700; letter-spacing: 0.5px; text-transform: uppercase; }
    .doc-title { font-size: 18px; font-weight: 800; color: #1a2e4a; margin: 8px 0 4px; }
    .meta { font-size: 11px; color: #64748b; }
    .section { margin: 16px 0; }
    .section-title { font-size: 13px; font-weight: 700; color: #0077b6; border-bottom: 1px solid #cbd5e1; padding-bottom: 4px; margin-bottom: 10px; text-transform: uppercase; }
    .grid { display: grid; grid-template-columns: 1fr 1fr; gap: 6px 20px; }
    .field { display: flex; gap: 8px; }
    .label { color: #64748b; min-width: 110px; }
    .value { font-weight: 600; }
    ul.studies { margin: 0; padding-left: 18px; }
    ul.studies li { margin: 4px 0; }
    .notes { white-space: pre-wrap; background: #f8fafc; border: 1px solid #e2e8f0; padding: 10px; border-radius: 4px; min-height: 60px; }
    .footer { margin-top: 40px; border-top: 1px solid #e2e8f0; padding-top: 16px; }
    .sign-block { margin-top: 40px; }
    .sign-space { height: 36px; }
    .sign-rule { border-top: 1px solid #1a2e4a; width: 280px; }
    .sign-name { font-size: 12px; font-weight: 700; color: #1a2e4a; margin-top: 6px; }
    .sign-cedula { font-size: 11px; margin-top: 3px; color: #334155; font-family: monospace; }
    .sign-specialty { font-size: 10px; margin-top: 2px; color: #64748b; }
    .sign-hint { font-size: 11px; margin-top: 6px; color: #64748b; }
    .folio { font-family: monospace; font-weight: 700; color: #0077b6; }
    @media print { body { padding: 0; } .no-print { display: none; } }
  </style>
</head>
<body>
  <div class="header">
    ${logoBlock}
    <div class="hospital">${BRAND_NAME} — ${BRAND_LOCATION}</div>
    <div class="doc-title">${title}</div>
    <div class="meta">Documento generado por HIS Urgencias • ${new Date().toLocaleString('es-MX')}</div>
  </div>
  ${contentHtml}
  <div class="footer">
    ${buildClinicalSignFooter(physician)}
    <div style="margin-top:8px;font-size:10px;color:#94a3b8;">Cuidamos la vida — Urgencias 24 hrs • Av. Fco. I. Madero #714, Primera, Mexicali</div>
  </div>
  <script>window.onload = () => { window.print(); }<\/script>
</body>
</html>`);
  win.document.close();
}

export function printResumenDerechohabiencia(
  patient: Patient,
  logoSrc?: string,
  physician?: PrintPhysician,
) {
  const win = window.open('', '_blank', 'width=850,height=1100');
  if (!win) {
    alert('Permite ventanas emergentes para imprimir.');
    return;
  }

  const fechaAtencion = formatFechaAtencion(patient);
  const paragraphs = generateSoapSummary(patient);
  const bodyHtml = soapSummaryToHtml(paragraphs);

  const logoBlock = logoSrc
    ? `<img src="${logoSrc}" alt="${BRAND_NAME}" style="height:52px;margin-bottom:6px;" />`
    : '';

  win.document.write(`<!DOCTYPE html>
<html lang="es">
<head>
  <meta charset="UTF-8" />
  <title>Resumen médico — ${patient.nombre}</title>
  <style>
    @page { margin: 1.4cm; size: letter; }
    * { box-sizing: border-box; }
    body {
      font-family: 'Times New Roman', Georgia, serif;
      color: #1a2e4a;
      margin: 0;
      padding: 28px 32px;
      font-size: 12pt;
      line-height: 1.55;
      max-height: 14cm;
    }
    .header {
      border-bottom: 2px solid #0077b6;
      padding-bottom: 10px;
      margin-bottom: 18px;
      text-align: center;
    }
    .hospital {
      font-family: 'Segoe UI', Arial, sans-serif;
      font-size: 9pt;
      color: #0077b6;
      font-weight: 700;
      letter-spacing: 0.4px;
      text-transform: uppercase;
      margin-top: 4px;
    }
    .doc-title {
      font-family: 'Segoe UI', Arial, sans-serif;
      font-size: 13pt;
      font-weight: 700;
      color: #1a2e4a;
      margin: 10px 0 2px;
    }
    .doc-subtitle {
      font-family: 'Segoe UI', Arial, sans-serif;
      font-size: 9pt;
      color: #64748b;
      font-style: italic;
    }
    .patient-block {
      font-family: 'Segoe UI', Arial, sans-serif;
      background: #f8fafc;
      border: 1px solid #cbd5e1;
      border-radius: 4px;
      padding: 12px 16px;
      margin-bottom: 20px;
      font-size: 11pt;
    }
    .patient-row {
      display: flex;
      gap: 8px;
      margin: 3px 0;
    }
    .patient-label {
      color: #64748b;
      min-width: 130px;
      font-weight: 600;
    }
    .patient-value {
      font-weight: 700;
      color: #1a2e4a;
    }
    .prose {
      margin: 0 0 14px;
      text-align: justify;
      text-indent: 1.5em;
    }
    .prose:first-of-type {
      text-indent: 0;
    }
    .signature-block {
      margin-top: 36px;
      page-break-inside: avoid;
    }
    .sign-space { height: 40px; }
    .sign-rule {
      border-top: 1px solid #1a2e4a;
      width: 300px;
      margin: 0 auto;
    }
    .sign-name {
      text-align: center;
      font-family: 'Segoe UI', Arial, sans-serif;
      font-size: 11pt;
      font-weight: 700;
      color: #1a2e4a;
      margin-top: 6px;
    }
    .sign-cedula {
      text-align: center;
      font-family: 'Segoe UI', Arial, monospace;
      font-size: 10pt;
      color: #334155;
      margin-top: 3px;
    }
    .sign-specialty {
      text-align: center;
      font-family: 'Segoe UI', Arial, sans-serif;
      font-size: 9pt;
      color: #64748b;
      margin-top: 2px;
    }
    .sign-hint {
      text-align: center;
      font-family: 'Segoe UI', Arial, sans-serif;
      font-size: 9pt;
      color: #64748b;
      margin-top: 6px;
    }
    .footer-note {
      margin-top: 20px;
      text-align: center;
      font-family: 'Segoe UI', Arial, sans-serif;
      font-size: 8pt;
      color: #94a3b8;
    }
    @media print {
      body { padding: 0; max-height: none; }
    }
  </style>
</head>
<body>
  <div class="header">
    ${logoBlock}
    <div class="hospital">${BRAND_NAME} — ${BRAND_LOCATION}</div>
    <div class="doc-title">Resumen médico de atención</div>
    <div class="doc-subtitle">Para presentar ante la unidad de derechohabiencia correspondiente</div>
  </div>

  <div class="patient-block">
    <div class="patient-row">
      <span class="patient-label">Nombre completo:</span>
      <span class="patient-value">${patient.nombre}</span>
    </div>
    <div class="patient-row">
      <span class="patient-label">Edad:</span>
      <span class="patient-value">${patient.edad} años</span>
    </div>
    <div class="patient-row">
      <span class="patient-label">Fecha de atención:</span>
      <span class="patient-value">${fechaAtencion}</span>
    </div>
  </div>

  ${bodyHtml}

  ${buildResumenSignatureBlock(physician)}

  <div class="footer-note">
    Cuidamos la vida — Urgencias 24 hrs • Av. Fco. I. Madero #714, Primera, Mexicali
  </div>

  <script>window.onload = () => { window.print(); }<\/script>
</body>
</html>`);
  win.document.close();
}

function formatRecetaText(receta: string): string {
  return escapeHtml(receta.trim()).replace(/\n/g, '<br />');
}

function buildRecetaSlipHtml(
  patient: Patient,
  recetaHtml: string,
  fechaAtencion: string,
  physician: PrintPhysician | undefined,
  logoSrc: string | undefined,
  copyLabel: string,
): string {
  const logo = logoSrc
    ? `<img src="${logoSrc}" alt="" class="rx-logo" />`
    : '';

  const physicianBlock = `<div class="rx-physician">${buildPhysicianSignContent(
    physician,
    'Nombre y cédula del médico que prescribe',
  )}</div>`;

  return `
    <section class="rx-slip">
      <div class="rx-copy-label">${copyLabel}</div>
      <header class="rx-header">
        ${logo}
        <div class="rx-hospital">${BRAND_NAME} — Urgencias</div>
        <div class="rx-title">Receta médica</div>
      </header>
      <div class="rx-patient">
        <div><span class="rx-lbl">Paciente:</span> <strong>${escapeHtml(patient.nombre)}</strong></div>
        <div class="rx-patient-meta">
          <span>Edad: ${patient.edad} años</span>
          <span>Folio: ${escapeHtml(patient.id)}</span>
          <span>Fecha: ${escapeHtml(fechaAtencion)}</span>
        </div>
      </div>
      <div class="rx-body">
        <div class="rx-body-title">Prescripción</div>
        <div class="rx-prescription">${recetaHtml || '<em>Sin medicamentos indicados</em>'}</div>
      </div>
      ${physicianBlock}
    </section>`;
}

export function printRecetaMedica(
  patient: Patient,
  recetaText: string,
  logoSrc?: string,
  physician?: PrintPhysician,
) {
  if (!recetaText.trim()) {
    alert('Capture la prescripción antes de imprimir la receta.');
    return;
  }

  const win = window.open('', '_blank', 'width=850,height=1100');
  if (!win) {
    alert('Permite ventanas emergentes para imprimir.');
    return;
  }

  const fechaAtencion = formatFechaAtencion(patient);
  const recetaHtml = formatRecetaText(recetaText);
  const slipPatient = buildRecetaSlipHtml(patient, recetaHtml, fechaAtencion, physician, logoSrc, 'Original — Paciente');
  const slipHospital = buildRecetaSlipHtml(patient, recetaHtml, fechaAtencion, physician, logoSrc, 'Copia — Hospital');

  win.document.write(`<!DOCTYPE html>
<html lang="es">
<head>
  <meta charset="UTF-8" />
  <title>Receta — ${escapeHtml(patient.nombre)}</title>
  <style>
    @page { size: letter portrait; margin: 0.35cm; }
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body {
      font-family: 'Segoe UI', Arial, sans-serif;
      color: #1a2e4a;
      background: #fff;
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
    }
    .rx-sheet {
      width: 8.5in;
      height: 11in;
      margin: 0 auto;
      display: flex;
      flex-direction: column;
    }
    .rx-slip {
      flex: 0 0 5.5in;
      height: 5.5in;
      max-height: 5.5in;
      padding: 0.28in 0.38in 0.22in;
      position: relative;
      overflow: hidden;
      display: flex;
      flex-direction: column;
    }
    .rx-cut-line {
      flex: 0 0 0;
      border-top: 1px dashed #94a3b8;
      text-align: center;
      font-size: 7pt;
      color: #94a3b8;
      letter-spacing: 0.5px;
      position: relative;
      margin: 0 0.2in;
    }
    .rx-cut-line span {
      position: relative;
      top: -7px;
      background: #fff;
      padding: 0 10px;
    }
    .rx-copy-label {
      position: absolute;
      top: 6px;
      right: 10px;
      font-size: 7.5pt;
      font-weight: 800;
      text-transform: uppercase;
      letter-spacing: 0.6px;
      color: #0077b6;
      border: 1px solid #0077b6;
      padding: 2px 8px;
      border-radius: 3px;
    }
    .rx-header {
      text-align: center;
      border-bottom: 2px solid #0077b6;
      padding-bottom: 6px;
      margin-bottom: 8px;
      flex-shrink: 0;
    }
    .rx-logo { height: 32px; margin-bottom: 2px; }
    .rx-hospital {
      font-size: 7.5pt;
      color: #2ec4b6;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.4px;
    }
    .rx-title {
      font-size: 11pt;
      font-weight: 800;
      color: #1a2e4a;
      margin-top: 2px;
    }
    .rx-patient {
      font-size: 8.5pt;
      margin-bottom: 8px;
      flex-shrink: 0;
    }
    .rx-lbl { color: #64748b; }
    .rx-patient-meta {
      display: flex;
      flex-wrap: wrap;
      gap: 6px 14px;
      font-size: 7.5pt;
      color: #475569;
      margin-top: 3px;
    }
    .rx-body {
      flex: 1;
      min-height: 0;
      margin-bottom: 6px;
    }
    .rx-body-title {
      font-size: 7.5pt;
      font-weight: 700;
      text-transform: uppercase;
      color: #0077b6;
      margin-bottom: 4px;
      letter-spacing: 0.3px;
    }
    .rx-prescription {
      font-size: 9pt;
      line-height: 1.4;
      word-break: break-word;
      max-height: 2.4in;
      overflow: hidden;
    }
    .rx-physician {
      flex-shrink: 0;
      margin-top: auto;
      padding-top: 4px;
      border-top: 1px solid #e2e8f0;
      font-size: 8pt;
    }
    .rx-physician .sign-space { height: 28px; }
    .rx-physician .sign-rule { width: 220px; }
    .rx-physician .sign-name { font-size: 8.5pt; }
    .rx-physician .sign-cedula { font-size: 7.5pt; }
    .rx-physician .sign-specialty { font-size: 7pt; }
    .rx-physician .sign-hint { font-size: 7pt; }
    @media print {
      body { margin: 0; }
      .rx-sheet { page-break-after: avoid; }
    }
    @media screen {
      body { padding: 12px; background: #e2e8f0; }
      .rx-sheet { box-shadow: 0 2px 12px rgba(0,0,0,0.15); background: #fff; }
    }
  </style>
</head>
<body>
  <div class="rx-sheet">
    ${slipPatient}
    <div class="rx-cut-line"><span>✂ Recortar por aquí — media carta (2 por hoja)</span></div>
    ${slipHospital}
  </div>
  <script>window.onload = () => { window.print(); }<\/script>
</body>
</html>`);
  win.document.close();
}