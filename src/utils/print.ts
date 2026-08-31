import type { Patient, Finanzas } from '../types';
import {
  HOSPITAL_NAME,
  HOSPITAL_TAGLINE,
  HOSPITAL_ADDRESS,
  HOSPITAL_PHONE,
  HOSPITAL_LOGO_BASE64,
  HOSPITAL_LEGAL_NOTE,
} from '../constants/hospitalBranding.ts';
import {
  formatFechaAtencion,
  generateSoapSummary,
  soapSummaryToHtml,
} from './generateSoapSummary.ts';

export interface PrintPhysician {
  nombre: string;
  cedulaProfesional?: string;
  especialidad?: string;
}

export function escapeHtml(value: string): string {
  if (!value) return '';
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

export function physicianFromProfile(profile?: any): PrintPhysician | undefined {
  if (!profile) return undefined;
  const nombre = profile.staffNombre || profile.nombre;
  if (!nombre || !String(nombre).trim()) return undefined;
  return {
    nombre: String(nombre).trim(),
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
    ? `<div class="sign-cedula">CÉDULA PROFESIONAL: ${escapeHtml(physician.cedulaProfesional)}</div>`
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

  const logoImg = logoSrc || HOSPITAL_LOGO_BASE64;
  const logoBlock = `<img src="${logoImg}" alt="${HOSPITAL_NAME}" class="hosp-logo" />`;

  win.document.write(`<!DOCTYPE html>
<html lang="es">
<head>
  <meta charset="UTF-8" />
  <title>${escapeHtml(title)}</title>
  <style>
    @page { margin: 1.2cm; size: letter; }
    * { box-sizing: border-box; }
    body {
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Arial, sans-serif;
      color: #0f172a;
      margin: 0;
      padding: 20px;
      font-size: 11px;
      line-height: 1.45;
    }
    .header {
      display: flex;
      align-items: center;
      justify-content: space-between;
      border-bottom: 2.5px solid #1F4E79;
      padding-bottom: 10px;
      margin-bottom: 18px;
      gap: 14px;
    }
    .header-left {
      display: flex;
      align-items: center;
      gap: 12px;
    }
    .hosp-logo {
      height: 52px;
      width: auto;
      max-width: 190px;
      object-fit: contain;
      display: block;
    }
    .hosp-info h1 {
      font-size: 13pt;
      font-weight: 900;
      color: #1F4E79;
      margin: 0;
      text-transform: uppercase;
      line-height: 1.15;
    }
    .hosp-info p {
      font-size: 8pt;
      color: #475569;
      margin: 2px 0 0 0;
      font-weight: 600;
    }
    .header-right {
      text-align: right;
    }
    .doc-title {
      font-size: 13pt;
      font-weight: 800;
      color: #0f172a;
      text-transform: uppercase;
      margin: 0 0 2px;
    }
    .meta { font-size: 8pt; color: #64748b; }
    .section { margin: 14px 0; }
    .section-title {
      font-size: 10pt;
      font-weight: 800;
      color: #1F4E79;
      border-bottom: 1.5px solid #cbd5e1;
      padding-bottom: 3px;
      margin-bottom: 8px;
      text-transform: uppercase;
    }
    .grid { display: grid; grid-template-columns: 1fr 1fr; gap: 6px 20px; }
    .field { display: flex; gap: 8px; }
    .label { color: #64748b; min-width: 110px; font-weight: 600; }
    .value { font-weight: 600; color: #0f172a; }
    ul.studies { margin: 0; padding-left: 18px; }
    ul.studies li { margin: 4px 0; }
    .notes { white-space: pre-wrap; background: #f8fafc; border: 1px solid #e2e8f0; padding: 10px; border-radius: 4px; min-height: 60px; }
    .footer { margin-top: 36px; border-top: 1px solid #e2e8f0; padding-top: 14px; }
    .sign-block { margin-top: 30px; text-align: center; }
    .sign-space { height: 32px; }
    .sign-rule { border-top: 1.5px solid #0f172a; width: 260px; margin: 0 auto; }
    .sign-name { font-size: 10pt; font-weight: 800; color: #0f172a; margin-top: 5px; }
    .sign-cedula { font-size: 8.5pt; margin-top: 2px; color: #334155; font-weight: 600; }
    .sign-specialty { font-size: 8pt; margin-top: 1px; color: #64748b; text-transform: uppercase; }
    .sign-hint { font-size: 8.5pt; margin-top: 5px; color: #64748b; }
    .doc-footer-static {
      margin-top: 24px;
      padding-top: 8px;
      border-top: 1.5px solid #1F4E79;
      text-align: center;
      font-size: 8pt;
      color: #475569;
      line-height: 1.4;
    }
    .doc-footer-static strong { color: #0f172a; }
    @media print {
      body { padding: 0; }
      .no-print { display: none; }
    }
  </style>
</head>
<body>
  <div class="header">
    <div class="header-left">
      ${logoBlock}
      <div class="hosp-info">
        <h1>${escapeHtml(HOSPITAL_NAME)}</h1>
        <p>${escapeHtml(HOSPITAL_TAGLINE)}</p>
      </div>
    </div>
    <div class="header-right">
      <div class="doc-title">${escapeHtml(title)}</div>
      <div class="meta">Fecha de emisión: ${new Date().toLocaleString('es-MX')}</div>
    </div>
  </div>

  ${contentHtml}

  <div class="footer">
    ${buildClinicalSignFooter(physician)}
  </div>

  <footer class="doc-footer-static">
    <div><strong>${escapeHtml(HOSPITAL_NAME)}</strong> · ${escapeHtml(HOSPITAL_TAGLINE)}</div>
    <div style="font-size:7.5pt;color:#64748b;margin-top:1px;">${escapeHtml(HOSPITAL_ADDRESS)} · ${escapeHtml(HOSPITAL_PHONE)}</div>
    <div style="font-size:7pt;color:#94a3b8;margin-top:2px;text-transform:uppercase;">${escapeHtml(HOSPITAL_LEGAL_NOTE)}</div>
  </footer>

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

  const logoImg = logoSrc || HOSPITAL_LOGO_BASE64;
  const logoBlock = `<img src="${logoImg}" alt="${HOSPITAL_NAME}" class="hosp-logo" />`;

  win.document.write(`<!DOCTYPE html>
<html lang="es">
<head>
  <meta charset="UTF-8" />
  <title>Resumen médico — ${escapeHtml(patient.nombre)}</title>
  <style>
    @page { margin: 1.2cm; size: letter; }
    * { box-sizing: border-box; }
    body {
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Arial, sans-serif;
      color: #0f172a;
      margin: 0;
      padding: 24px 28px;
      font-size: 11pt;
      line-height: 1.5;
    }
    .header {
      display: flex;
      align-items: center;
      justify-content: space-between;
      border-bottom: 2.5px solid #1F4E79;
      padding-bottom: 10px;
      margin-bottom: 16px;
      gap: 14px;
    }
    .header-left {
      display: flex;
      align-items: center;
      gap: 12px;
    }
    .hosp-logo {
      height: 52px;
      width: auto;
      max-width: 190px;
      object-fit: contain;
      display: block;
    }
    .hosp-info h1 {
      font-size: 13pt;
      font-weight: 900;
      color: #1F4E79;
      margin: 0;
      text-transform: uppercase;
      line-height: 1.15;
    }
    .hosp-info p {
      font-size: 8pt;
      color: #475569;
      margin: 2px 0 0 0;
      font-weight: 600;
    }
    .header-right {
      text-align: right;
    }
    .doc-title {
      font-size: 12pt;
      font-weight: 800;
      color: #0f172a;
      text-transform: uppercase;
      margin: 0 0 2px;
    }
    .doc-subtitle {
      font-size: 8pt;
      color: #64748b;
      font-style: italic;
    }
    .patient-block {
      background: #f8fafc;
      border: 1px solid #cbd5e1;
      border-radius: 6px;
      padding: 10px 14px;
      margin-bottom: 16px;
      font-size: 9.5pt;
    }
    .patient-row {
      display: flex;
      gap: 8px;
      margin: 2px 0;
    }
    .patient-label {
      color: #64748b;
      min-width: 130px;
      font-weight: 600;
    }
    .patient-value {
      font-weight: 700;
      color: #0f172a;
    }
    .prose {
      margin: 0 0 12px;
      text-align: justify;
      font-size: 10pt;
    }
    .signature-block {
      margin-top: 30px;
      page-break-inside: avoid;
    }
    .sign-space { height: 32px; }
    .sign-rule {
      border-top: 1.5px solid #0f172a;
      width: 280px;
      margin: 0 auto;
    }
    .sign-name {
      text-align: center;
      font-size: 10pt;
      font-weight: 800;
      color: #0f172a;
      margin-top: 5px;
    }
    .sign-cedula {
      text-align: center;
      font-size: 8.5pt;
      color: #334155;
      font-weight: 600;
      margin-top: 2px;
    }
    .sign-specialty {
      text-align: center;
      font-size: 8pt;
      color: #64748b;
      margin-top: 1px;
      text-transform: uppercase;
    }
    .sign-hint {
      text-align: center;
      font-size: 8.5pt;
      color: #64748b;
      margin-top: 5px;
    }
    .doc-footer-static {
      margin-top: 24px;
      padding-top: 8px;
      border-top: 1.5px solid #1F4E79;
      text-align: center;
      font-size: 8pt;
      color: #475569;
      line-height: 1.4;
      page-break-inside: avoid;
    }
    .doc-footer-static strong { color: #0f172a; }
    @media print {
      body { padding: 0; max-height: none; }
    }
  </style>
</head>
<body>
  <div class="header">
    <div class="header-left">
      ${logoBlock}
      <div class="hosp-info">
        <h1>${escapeHtml(HOSPITAL_NAME)}</h1>
        <p>${escapeHtml(HOSPITAL_TAGLINE)}</p>
      </div>
    </div>
    <div class="header-right">
      <div class="doc-title">Resumen Médico de Atención</div>
      <div class="doc-subtitle">Unidad de Derechohabiencia / A quien corresponda</div>
    </div>
  </div>

  <div class="patient-block">
    <div class="patient-row">
      <span class="patient-label">Nombre completo:</span>
      <span class="patient-value">${escapeHtml(patient.nombre)}</span>
    </div>
    <div class="patient-row">
      <span class="patient-label">Edad:</span>
      <span class="patient-value">${patient.edad || '—'} años</span>
    </div>
    <div class="patient-row">
      <span class="patient-label">Fecha de atención:</span>
      <span class="patient-value">${escapeHtml(fechaAtencion)}</span>
    </div>
  </div>

  ${bodyHtml}

  ${buildResumenSignatureBlock(physician)}

  <footer class="doc-footer-static">
    <div><strong>${escapeHtml(HOSPITAL_NAME)}</strong> · ${escapeHtml(HOSPITAL_TAGLINE)}</div>
    <div style="font-size:7.5pt;color:#64748b;margin-top:1px;">${escapeHtml(HOSPITAL_ADDRESS)} · ${escapeHtml(HOSPITAL_PHONE)}</div>
    <div style="font-size:7pt;color:#94a3b8;margin-top:2px;text-transform:uppercase;">${escapeHtml(HOSPITAL_LEGAL_NOTE)}</div>
  </footer>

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
  const logoImg = logoSrc || HOSPITAL_LOGO_BASE64;
  const logo = `<img src="${logoImg}" alt="${HOSPITAL_NAME}" class="rx-logo" />`;

  const physicianBlock = `<div class="rx-physician">${buildPhysicianSignContent(
    physician,
    'Nombre y cédula del médico que prescribe',
  )}</div>`;

  return `
    <section class="rx-slip">
      <div class="rx-copy-label">${copyLabel}</div>
      <header class="rx-header">
        <div class="rx-header-left">
          ${logo}
          <div class="rx-hosp-info">
            <div class="rx-hospital">${escapeHtml(HOSPITAL_NAME)}</div>
            <div class="rx-tagline">${escapeHtml(HOSPITAL_TAGLINE)}</div>
          </div>
        </div>
        <div class="rx-title">Receta Médica</div>
      </header>
      <div class="rx-patient">
        <div><span class="rx-lbl">Paciente:</span> <strong>${escapeHtml(patient.nombre)}</strong></div>
        <div class="rx-patient-meta">
          <span>Edad: ${patient.edad || '—'} años</span>
          <span>Folio: ${escapeHtml(patient.id)}</span>
          <span>Fecha: ${escapeHtml(fechaAtencion)}</span>
        </div>
      </div>
      <div class="rx-body">
        <div class="rx-body-title">Prescripción e Indicaciones</div>
        <div class="rx-prescription">${recetaHtml || '<em>Sin medicamentos indicados</em>'}</div>
      </div>
      ${physicianBlock}
      <footer class="rx-footer">
        <div>${escapeHtml(HOSPITAL_ADDRESS)} · ${escapeHtml(HOSPITAL_PHONE)}</div>
      </footer>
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
  const slipHospital = buildRecetaSlipHtml(patient, recetaHtml, fechaAtencion, physician, logoSrc, 'Copia — Expediente');

  win.document.write(`<!DOCTYPE html>
<html lang="es">
<head>
  <meta charset="UTF-8" />
  <title>Receta — ${escapeHtml(patient.nombre)}</title>
  <style>
    @page { size: letter portrait; margin: 0.35cm; }
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body {
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Arial, sans-serif;
      color: #0f172a;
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
      padding: 0.25in 0.35in 0.2in;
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
      font-size: 7pt;
      font-weight: 800;
      text-transform: uppercase;
      letter-spacing: 0.5px;
      color: #1F4E79;
      border: 1px solid #1F4E79;
      padding: 1px 6px;
      border-radius: 3px;
    }
    .rx-header {
      display: flex;
      justify-content: space-between;
      align-items: center;
      border-bottom: 2px solid #1F4E79;
      padding-bottom: 4px;
      margin-bottom: 6px;
      flex-shrink: 0;
      gap: 8px;
    }
    .rx-header-left {
      display: flex;
      align-items: center;
      gap: 8px;
    }
    .rx-logo { height: 38px; width: auto; object-fit: contain; }
    .rx-hosp-info .rx-hospital {
      font-size: 9pt;
      font-weight: 900;
      color: #1F4E79;
      text-transform: uppercase;
      line-height: 1.1;
    }
    .rx-hosp-info .rx-tagline {
      font-size: 6.5pt;
      color: #475569;
    }
    .rx-title {
      font-size: 10.5pt;
      font-weight: 800;
      color: #0f172a;
      text-transform: uppercase;
      letter-spacing: 0.3px;
    }
    .rx-patient {
      font-size: 8pt;
      margin-bottom: 6px;
      flex-shrink: 0;
      background: #f8fafc;
      padding: 4px 8px;
      border-radius: 4px;
      border: 1px solid #e2e8f0;
    }
    .rx-lbl { color: #64748b; font-weight: 600; }
    .rx-patient-meta {
      display: flex;
      flex-wrap: wrap;
      gap: 4px 12px;
      font-size: 7pt;
      color: #475569;
      margin-top: 2px;
    }
    .rx-body {
      flex: 1;
      min-height: 0;
      margin-bottom: 4px;
    }
    .rx-body-title {
      font-size: 7.5pt;
      font-weight: 800;
      text-transform: uppercase;
      color: #1F4E79;
      margin-bottom: 3px;
      letter-spacing: 0.3px;
      border-bottom: 1px solid #e2e8f0;
      padding-bottom: 1px;
    }
    .rx-prescription {
      font-size: 8.5pt;
      line-height: 1.35;
      word-break: break-word;
      max-height: 2.2in;
      overflow: hidden;
      color: #1e293b;
    }
    .rx-physician {
      flex-shrink: 0;
      margin-top: auto;
      padding-top: 2px;
      border-top: 1px solid #e2e8f0;
      font-size: 7.5pt;
      text-align: center;
    }
    .rx-physician .sign-space { height: 22px; }
    .rx-physician .sign-rule { width: 180px; border-top: 1px solid #0f172a; margin: 0 auto 2px; }
    .rx-physician .sign-name { font-size: 8pt; font-weight: 800; color: #0f172a; }
    .rx-physician .sign-cedula { font-size: 7pt; color: #475569; font-weight: 600; }
    .rx-physician .sign-specialty { font-size: 6.5pt; color: #64748b; text-transform: uppercase; }
    .rx-physician .sign-hint { font-size: 7pt; color: #64748b; }
    .rx-footer {
      text-align: center;
      font-size: 6.5pt;
      color: #94a3b8;
      margin-top: 2px;
      border-top: 0.5px solid #e2e8f0;
      padding-top: 2px;
    }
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
  <script>window.onload = () => { window.print(); }</script>
</body>
</html>`);
  win.document.close();
}

/**
 * Imprime la Hoja de Triage y Signos Vitales con formato oficial.
 */
export function printTriageSheet(
  patient: Patient,
  logoUrl?: string,
  physician?: PrintPhysician,
) {
  const win = window.open('', '_blank');
  if (!win) return;

  const signos = patient.signosVitales || {};
  const logoImg = logoUrl || HOSPITAL_LOGO_BASE64;
  const logo = `<img src="${logoImg}" alt="${HOSPITAL_NAME}" class="hosp-logo" />`;

  // PAM & Shock index
  let pam = '—';
  let shockIndex = '—';
  if (signos.ta && signos.ta.includes('/')) {
    const [pas, pad] = signos.ta.split('/').map(Number);
    if (!isNaN(pas) && !isNaN(pad) && pas > 0 && pad > 0) {
      pam = `${Math.round((2 * pad + pas) / 3)} mmHg`;
      if (signos.fc && !isNaN(Number(signos.fc))) {
        shockIndex = (Number(signos.fc) / pas).toFixed(2);
      }
    }
  }

  win.document.write(`<!DOCTYPE html>
<html lang="es">
<head>
  <meta charset="UTF-8" />
  <title>Hoja de Triage — ${escapeHtml(patient.nombre)}</title>
  <style>
    body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; padding: 20px; color: #0f172a; }
    .header {
      display: flex;
      align-items: center;
      justify-content: space-between;
      border-bottom: 2.5px solid #1F4E79;
      padding-bottom: 10px;
      margin-bottom: 16px;
      gap: 14px;
    }
    .header-left {
      display: flex;
      align-items: center;
      gap: 12px;
    }
    .hosp-logo {
      height: 52px;
      width: auto;
      max-width: 190px;
      object-fit: contain;
      display: block;
    }
    .hosp-info h1 {
      font-size: 13pt;
      font-weight: 900;
      color: #1F4E79;
      margin: 0;
      text-transform: uppercase;
      line-height: 1.15;
    }
    .hosp-info p {
      font-size: 8pt;
      color: #475569;
      margin: 2px 0 0 0;
      font-weight: 600;
    }
    .title { font-size: 13pt; font-weight: 800; color: #0f172a; text-transform: uppercase; }
    .grid { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; margin-bottom: 16px; }
    .box { border: 1px solid #cbd5e1; border-radius: 8px; padding: 12px; }
    .box-title { font-size: 8.5pt; font-weight: 700; color: #1F4E79; text-transform: uppercase; margin-bottom: 8px; border-bottom: 1px solid #e2e8f0; padding-bottom: 4px; }
    .field { font-size: 9pt; margin-bottom: 4px; }
    .lbl { color: #64748b; font-weight: 600; }
    .vitals-grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 8px; text-align: center; margin-top: 8px; }
    .vital-cell { background: #f8fafc; border: 1px solid #cbd5e1; border-radius: 6px; padding: 8px; }
    .vital-val { font-size: 12pt; font-weight: 800; color: #1F4E79; }
    .vital-lbl { font-size: 7.5pt; color: #64748b; text-transform: uppercase; }
    .triage-tag { display: inline-block; padding: 3px 10px; border-radius: 10px; font-weight: 800; font-size: 9pt; }
    .tag-Rojo { background: #dc2626; color: white; }
    .tag-Amarillo { background: #f59e0b; color: #000; }
    .tag-Verde { background: #16a34a; color: #fff; }
    .sign-box { margin-top: 30px; text-align: center; }
    .sign-line { width: 220px; border-top: 1.5px solid #0f172a; margin: 0 auto 4px auto; }
    .doc-footer-static {
      margin-top: 24px;
      padding-top: 8px;
      border-top: 1.5px solid #1F4E79;
      text-align: center;
      font-size: 8pt;
      color: #475569;
      line-height: 1.4;
    }
    @media print { body { padding: 0; } }
  </style>
</head>
<body>
  <div class="header">
    <div class="header-left">
      ${logo}
      <div class="hosp-info">
        <h1>${escapeHtml(HOSPITAL_NAME)}</h1>
        <p>${escapeHtml(HOSPITAL_TAGLINE)}</p>
      </div>
    </div>
    <div class="title">Evaluación Inicial de Triage y Signos Vitales</div>
  </div>

  <div class="grid">
    <div class="box">
      <div class="box-title">Datos del Paciente</div>
      <div class="field"><span class="lbl">Nombre:</span> <strong>${escapeHtml(patient.nombre)}</strong></div>
      <div class="field"><span class="lbl">Folio:</span> <span style="font-family:monospace;font-weight:bold;">${escapeHtml(patient.id)}</span></div>
      <div class="field"><span class="lbl">Edad / Sexo:</span> ${patient.edad || '—'} años · ${patient.sexo || '—'}</div>
      <div class="field"><span class="lbl">Aseguradora:</span> ${escapeHtml(patient.aseguradora || 'Particular')}</div>
    </div>
    <div class="box">
      <div class="box-title">Clasificación Triage</div>
      <div class="field"><span class="lbl">Prioridad:</span> <span class="triage-tag tag-${patient.prioridad}">${patient.prioridad || 'Verde'}</span></div>
      <div class="field"><span class="lbl">Fecha y hora:</span> ${escapeHtml(patient.fechaIngreso || '')} ${escapeHtml(patient.horaRecepcion || '')}</div>
      <div class="field"><span class="lbl">PAM Calculada:</span> <strong>${pam}</strong></div>
      <div class="field"><span class="lbl">Índice de Choque:</span> <strong>${shockIndex}</strong></div>
    </div>
  </div>

  <div class="box" style="margin-bottom:16px;">
    <div class="box-title">Signos Vitales Registrados</div>
    <div class="vitals-grid">
      <div class="vital-cell"><div class="vital-val">${escapeHtml(signos.ta || '—')}</div><div class="vital-lbl">T/A (mmHg)</div></div>
      <div class="vital-cell"><div class="vital-val">${escapeHtml(signos.fc || '—')}</div><div class="vital-lbl">FC (lpm)</div></div>
      <div class="vital-cell"><div class="vital-val">${escapeHtml(signos.fr || '—')}</div><div class="vital-lbl">FR (rpm)</div></div>
      <div class="vital-cell"><div class="vital-val">${escapeHtml(signos.temp || '—')} °C</div><div class="vital-lbl">Temperatura</div></div>
      <div class="vital-cell"><div class="vital-val">${escapeHtml(signos.satO2 || '—')} %</div><div class="vital-lbl">Sat. O₂</div></div>
      <div class="vital-cell"><div class="vital-val">${escapeHtml(signos.glucosa || '—')}</div><div class="vital-lbl">Glucemia (mg/dL)</div></div>
      <div class="vital-cell"><div class="vital-val">${pam}</div><div class="vital-lbl">Presión Media (PAM)</div></div>
      <div class="vital-cell"><div class="vital-val">${shockIndex}</div><div class="vital-lbl">Índice de Choque</div></div>
    </div>
  </div>

  <div class="box">
    <div class="box-title">Notas de Triage y Sintomatología</div>
    <p style="font-size:9pt;white-space:pre-wrap;margin:0;">${escapeHtml(signos.notasTriage || 'Sin observaciones adicionales registradas.')}</p>
  </div>

  <div class="sign-box">
    <div class="sign-line"></div>
    <div style="font-size:9pt;font-weight:bold;">${escapeHtml(physician?.nombre || 'Personal Médico / Enfermería Evaluador')}</div>
    ${physician?.cedulaProfesional ? `<div style="font-size:8pt;color:#64748b;">Cédula Profesional: ${escapeHtml(physician.cedulaProfesional)}</div>` : ''}
  </div>

  <footer class="doc-footer-static">
    <div><strong>${escapeHtml(HOSPITAL_NAME)}</strong> · ${escapeHtml(HOSPITAL_TAGLINE)}</div>
    <div style="font-size:7.5pt;color:#64748b;margin-top:1px;">${escapeHtml(HOSPITAL_ADDRESS)} · ${escapeHtml(HOSPITAL_PHONE)}</div>
    <div style="font-size:7pt;color:#94a3b8;margin-top:2px;text-transform:uppercase;">${escapeHtml(HOSPITAL_LEGAL_NOTE)}</div>
  </footer>

  <script>window.onload = () => { window.print(); }<\/script>
</body>
</html>`);
  win.document.close();
}

/**
 * Imprime el Estado de Cuenta Membretado y Desglose Financiero del Paciente.
 */
export function printAccountStatement(
  patient: Patient,
  logoUrl?: string,
) {
  const win = window.open('', '_blank');
  if (!win) return;

  const finanzas = patient.finanzas || { montoInicial: 0, numeroAutorizacion: '', estadoTramite: 'En revisión', cargos: [], abonos: [] };
  const totalCargos = (finanzas.cargos || []).reduce((s, c) => s + Number(c.monto || 0), 0);
  const totalAbonos = (finanzas.abonos || []).reduce((s, a) => s + Number(a.monto || 0), 0);
  const saldoRestante = finanzas.montoInicial - totalCargos + totalAbonos;
  const logoImg = logoUrl || HOSPITAL_LOGO_BASE64;
  const logo = `<img src="${logoImg}" alt="${HOSPITAL_NAME}" class="hosp-logo" />`;

  win.document.write(`<!DOCTYPE html>
<html lang="es">
<head>
  <meta charset="UTF-8" />
  <title>Estado de Cuenta — ${escapeHtml(patient.nombre)}</title>
  <style>
    body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; padding: 20px; color: #0f172a; }
    .header {
      display: flex;
      align-items: center;
      justify-content: space-between;
      border-bottom: 2.5px solid #1F4E79;
      padding-bottom: 10px;
      margin-bottom: 16px;
      gap: 14px;
    }
    .header-left {
      display: flex;
      align-items: center;
      gap: 12px;
    }
    .hosp-logo {
      height: 52px;
      width: auto;
      max-width: 190px;
      object-fit: contain;
      display: block;
    }
    .hosp-info h1 {
      font-size: 13pt;
      font-weight: 900;
      color: #1F4E79;
      margin: 0;
      text-transform: uppercase;
      line-height: 1.15;
    }
    .hosp-info p {
      font-size: 8pt;
      color: #475569;
      margin: 2px 0 0 0;
      font-weight: 600;
    }
    .title { font-size: 13pt; font-weight: 800; color: #0f172a; text-transform: uppercase; }
    .grid { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; margin-bottom: 16px; }
    .box { border: 1px solid #cbd5e1; border-radius: 8px; padding: 12px; }
    .box-title { font-size: 8.5pt; font-weight: 700; color: #1F4E79; text-transform: uppercase; margin-bottom: 8px; border-bottom: 1px solid #e2e8f0; padding-bottom: 4px; }
    .field { font-size: 9pt; margin-bottom: 4px; }
    .lbl { color: #64748b; font-weight: 600; }
    table { width: 100%; border-collapse: collapse; margin-top: 8px; font-size: 8.5pt; }
    th { text-align: left; background: #f1f5f9; padding: 6px 8px; border-bottom: 2px solid #cbd5e1; font-size: 7.5pt; text-transform: uppercase; }
    td { padding: 6px 8px; border-bottom: 1px solid #e2e8f0; }
    .amount { text-align: right; font-family: monospace; font-weight: bold; }
    .total-box { margin-top: 16px; background: #f8fafc; border: 2px solid #1F4E79; border-radius: 8px; padding: 12px; }
    .total-row { display: flex; justify-content: space-between; font-size: 10pt; font-weight: bold; margin-bottom: 4px; }
    .doc-footer-static {
      margin-top: 24px;
      padding-top: 8px;
      border-top: 1.5px solid #1F4E79;
      text-align: center;
      font-size: 8pt;
      color: #475569;
      line-height: 1.4;
    }
    @media print { body { padding: 0; } }
  </style>
</head>
<body>
  <div class="header">
    <div class="header-left">
      ${logo}
      <div class="hosp-info">
        <h1>${escapeHtml(HOSPITAL_NAME)}</h1>
        <p>${escapeHtml(HOSPITAL_TAGLINE)}</p>
      </div>
    </div>
    <div class="title">Estado de Cuenta Hospitalario</div>
  </div>

  <div class="grid">
    <div class="box">
      <div class="box-title">Datos del Paciente</div>
      <div class="field"><span class="lbl">Nombre:</span> <strong>${escapeHtml(patient.nombre)}</strong></div>
      <div class="field"><span class="lbl">Folio:</span> <span style="font-family:monospace;font-weight:bold;">${escapeHtml(patient.id)}</span></div>
      <div class="field"><span class="lbl">Fecha Ingreso:</span> ${escapeHtml(patient.fechaIngreso || '—')}</div>
    </div>
    <div class="box">
      <div class="box-title">Convenio / Aseguradora</div>
      <div class="field"><span class="lbl">Aseguradora:</span> <strong>${escapeHtml(patient.aseguradora || 'Particular')}</strong></div>
      <div class="field"><span class="lbl">No. Póliza / Siniestro:</span> ${escapeHtml(patient.poliza || '—')} / ${escapeHtml(patient.siniestro || '—')}</div>
      <div class="field"><span class="lbl">No. Autorización:</span> <span style="font-family:monospace;font-weight:bold;">${escapeHtml(finanzas.numeroAutorizacion || '—')}</span></div>
      <div class="field"><span class="lbl">Estatus de Trámite:</span> <strong>${escapeHtml(finanzas.estadoTramite || '—')}</strong></div>
    </div>
  </div>

  <div class="box" style="margin-bottom:16px;">
    <div class="box-title">Desglose de Cargos y Servicios Aplicados</div>
    <table>
      <thead>
        <tr>
          <th style="width:30px;">#</th>
          <th>Categoría</th>
          <th>Concepto / Procedimiento / Insumo / Servicio</th>
          <th style="text-align:right;">Monto (MXN)</th>
        </tr>
      </thead>
      <tbody>
        ${(finanzas.cargos || []).map((c, idx) => {
          const cat = c.categoria || c.sourceType || 'Servicio';
          const catLabel = cat === 'laboratorio' ? 'Laboratorio'
            : cat === 'imagen' ? 'Imagenología'
            : cat === 'consulta' || cat === 'interconsulta' ? 'Consulta / Interconsulta'
            : cat === 'procedimiento' ? 'Procedimiento'
            : cat === 'quirofano' ? 'Quirófano'
            : cat === 'insumo' ? 'Insumos / RPBI'
            : cat === 'hospitalizacion' ? 'Hospitalización'
            : cat === 'farmacia' ? 'Farmacia'
            : 'Servicio';

          return `
          <tr>
            <td style="width:30px;color:#64748b;font-weight:600;">${idx + 1}</td>
            <td style="font-size:7.5pt;font-weight:700;color:#1F4E79;text-transform:uppercase;width:110px;">${escapeHtml(catLabel)}</td>
            <td><strong>${escapeHtml(c.concepto)}</strong>${c.autoGenerated ? ' <span style="font-size:7pt;color:#2563eb;font-weight:600;">[Órdenes Médicas]</span>' : ''}</td>
            <td class="amount">$${Number(c.monto).toFixed(2)}</td>
          </tr>
        `;
        }).join('') || '<tr><td colspan="4" style="text-align:center;color:#64748b;">Sin cargos registrados</td></tr>'}
      </tbody>
    </table>
  </div>

  <div class="box" style="margin-bottom:16px;">
    <div class="box-title">Historial de Abonos y Pagos</div>
    <table>
      <thead>
        <tr>
          <th>#</th>
          <th>Fecha / Referencia</th>
          <th style="text-align:right;">Monto Abonado (MXN)</th>
        </tr>
      </thead>
      <tbody>
        ${(finanzas.abonos || []).map((a, idx) => `
          <tr>
            <td style="width:30px;color:#64748b;">${idx + 1}</td>
            <td>${escapeHtml(a.fecha || 'Pago en caja')}</td>
            <td class="amount" style="color:#059669;">-$${Number(a.monto).toFixed(2)}</td>
          </tr>
        `).join('') || '<tr><td colspan="3" style="text-align:center;color:#64748b;">Sin abonos registrados</td></tr>'}
      </tbody>
    </table>
  </div>

  <div class="total-box">
    <div class="total-row"><span style="color:#475569;">Monto Autorizado Inicial:</span> <span>$${finanzas.montoInicial.toFixed(2)}</span></div>
    <div class="total-row"><span style="color:#475569;">Total Cargos Hospitalarios:</span> <span>$${totalCargos.toFixed(2)}</span></div>
    <div class="total-row"><span style="color:#059669;">Total Pagos / Abonos:</span> <span style="color:#059669;">-$${totalAbonos.toFixed(2)}</span></div>
    <hr style="border:none;border-top:1px solid #cbd5e1;margin:8px 0;" />
    <div class="total-row" style="font-size:12pt;color:#1F4E79;">
      <span>Saldo Restante / Por Liquidar:</span>
      <span style="font-family:monospace;">$${saldoRestante.toFixed(2)} MXN</span>
    </div>
  </div>

  <footer class="doc-footer-static">
    <div><strong>${escapeHtml(HOSPITAL_NAME)}</strong> · ${escapeHtml(HOSPITAL_TAGLINE)}</div>
    <div style="font-size:7.5pt;color:#64748b;margin-top:1px;">${escapeHtml(HOSPITAL_ADDRESS)} · ${escapeHtml(HOSPITAL_PHONE)}</div>
    <div style="font-size:7pt;color:#94a3b8;margin-top:2px;text-transform:uppercase;">${escapeHtml(HOSPITAL_LEGAL_NOTE)}</div>
  </footer>

  <script>window.onload = () => { window.print(); }<\/script>
</body>
</html>`);
  win.document.close();
}

/**
 * Imprime el Recibo Oficial / Nota de Cobro Membretada del Hospital Médica de la Ciudad.
 */
export function printHospitalReceipt(
  patient: Patient,
  finanzasOverride?: Finanzas,
  logoUrl?: string,
) {
  const win = window.open('', '_blank');
  if (!win) {
    alert('Permite ventanas emergentes para imprimir el recibo.');
    return;
  }

  const finanzas = finanzasOverride || patient.finanzas || { montoInicial: 0, numeroAutorizacion: '', estadoTramite: 'En revisión', cargos: [], abonos: [] };
  const totalCargos = (finanzas.cargos || []).reduce((s, c) => s + Number(c.monto || 0), 0);
  const totalAbonos = (finanzas.abonos || []).reduce((s, a) => s + Number(a.monto || 0), 0);
  const montoAutorizado = Number(finanzas.montoInicial || 0);
  const saldoRestante = montoAutorizado > 0 ? (montoAutorizado - totalCargos + totalAbonos) : (totalCargos - totalAbonos);
  const logoImg = logoUrl || HOSPITAL_LOGO_BASE64;
  const logo = `<img src="${logoImg}" alt="${HOSPITAL_NAME}" class="hosp-logo" />`;
  const formattedDate = new Date().toLocaleString('es-MX', {
    dateStyle: 'long',
    timeStyle: 'short',
  });

  win.document.write(`<!DOCTYPE html>
<html lang="es">
<head>
  <meta charset="UTF-8" />
  <title>Recibo Oficial de Cobro — ${escapeHtml(patient.nombre)}</title>
  <style>
    @page { margin: 1cm; size: letter portrait; }
    * { box-sizing: border-box; }
    body {
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Arial, sans-serif;
      color: #0f172a;
      margin: 0;
      padding: 16px;
      font-size: 9.5pt;
      line-height: 1.4;
      background: #fff;
    }
    .header {
      display: flex;
      align-items: center;
      justify-content: space-between;
      border-bottom: 2.5px solid #1F4E79;
      padding-bottom: 10px;
      margin-bottom: 14px;
      gap: 14px;
    }
    .header-left {
      display: flex;
      align-items: center;
      gap: 12px;
    }
    .hosp-logo {
      height: 52px;
      width: auto;
      max-width: 190px;
      object-fit: contain;
      display: block;
    }
    .hosp-info h1 {
      font-size: 13pt;
      font-weight: 900;
      color: #1F4E79;
      margin: 0;
      text-transform: uppercase;
      line-height: 1.15;
    }
    .hosp-info p {
      font-size: 7.5pt;
      color: #475569;
      margin: 2px 0 0 0;
      font-weight: 600;
    }
    .recibo-badge {
      text-align: right;
    }
    .recibo-badge h2 {
      font-size: 11pt;
      font-weight: 800;
      color: #1F4E79;
      margin: 0;
      text-transform: uppercase;
    }
    .recibo-badge p {
      font-size: 7.5pt;
      color: #64748b;
      margin: 1px 0 0;
      font-weight: 600;
    }
    .meta-grid {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 10px;
      margin-bottom: 14px;
    }
    .meta-box {
      border: 1px solid #cbd5e1;
      border-radius: 6px;
      padding: 8px 12px;
      font-size: 8.5pt;
      background: #f8fafc;
    }
    .meta-box-title {
      font-size: 7.5pt;
      font-weight: 800;
      color: #1F4E79;
      text-transform: uppercase;
      border-bottom: 1px solid #e2e8f0;
      padding-bottom: 3px;
      margin-bottom: 6px;
      letter-spacing: 0.5px;
    }
    .field { display: flex; gap: 8px; margin-bottom: 3px; }
    .lbl { color: #64748b; min-width: 120px; font-weight: 600; }
    .val { font-weight: 700; color: #0f172a; }
    table { width: 100%; border-collapse: collapse; margin-top: 6px; font-size: 8.5pt; }
    th {
      text-align: left;
      background: #f1f5f9;
      padding: 5px 8px;
      border-bottom: 2px solid #cbd5e1;
      font-size: 7.5pt;
      text-transform: uppercase;
      color: #1F4E79;
      font-weight: 800;
    }
    td { padding: 5px 8px; border-bottom: 1px solid #e2e8f0; }
    .amount { text-align: right; font-family: monospace; font-weight: bold; }
    .cat-badge {
      font-size: 7pt;
      font-weight: 800;
      text-transform: uppercase;
      padding: 1px 5px;
      border-radius: 3px;
      background: #e2e8f0;
      color: #334155;
    }
    .total-box {
      margin-top: 14px;
      background: #f8fafc;
      border: 2px solid #1F4E79;
      border-radius: 6px;
      padding: 10px 14px;
    }
    .total-row {
      display: flex;
      justify-content: space-between;
      font-size: 9pt;
      font-weight: bold;
      margin-bottom: 3px;
    }
    .total-row.grand {
      font-size: 11.5pt;
      color: #1F4E79;
      border-top: 1.5px solid #cbd5e1;
      padding-top: 6px;
      margin-top: 6px;
    }
    .sign-row {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 30px;
      margin-top: 26px;
      text-align: center;
      page-break-inside: avoid;
    }
    .sign-box {
      display: flex;
      flex-direction: column;
      align-items: center;
    }
    .sign-line {
      border-top: 1.5px solid #0f172a;
      width: 220px;
      margin: 0 auto 4px;
    }
    .sign-title { font-size: 8.5pt; font-weight: 800; color: #0f172a; }
    .sign-subtitle { font-size: 7.5pt; color: #64748b; }
    .doc-footer-static {
      margin-top: 20px;
      padding-top: 6px;
      border-top: 1.5px solid #1F4E79;
      text-align: center;
      font-size: 7.5pt;
      color: #475569;
      line-height: 1.3;
      page-break-inside: avoid;
    }
    @media print {
      body { padding: 0; }
    }
  </style>
</head>
<body>
  <div class="header">
    <div class="header-left">
      ${logo}
      <div class="hosp-info">
        <h1>${escapeHtml(HOSPITAL_NAME)}</h1>
        <p>${escapeHtml(HOSPITAL_TAGLINE)} · ${escapeHtml(HOSPITAL_ADDRESS)} · Tel. ${escapeHtml(HOSPITAL_PHONE)}</p>
      </div>
    </div>
    <div class="recibo-badge">
      <h2>Recibo Oficial de Cobro</h2>
      <p>Folio: REC-${escapeHtml(patient.id)}</p>
      <p>Emisión: ${escapeHtml(formattedDate)}</p>
    </div>
  </div>

  <div class="meta-grid">
    <div class="meta-box">
      <div class="meta-box-title">Identificación del Paciente</div>
      <div class="field"><span class="lbl">Nombre completo:</span> <span class="val">${escapeHtml(patient.nombre)}</span></div>
      <div class="field"><span class="lbl">Folio Expediente:</span> <span class="val" style="font-family:monospace;">${escapeHtml(patient.id)}</span></div>
      <div class="field"><span class="lbl">Edad / Sexo:</span> <span class="val">${patient.edad || '—'} años · ${patient.sexo || '—'}</span></div>
      <div class="field"><span class="lbl">Fecha de Ingreso:</span> <span class="val">${escapeHtml(patient.fechaIngreso || '—')}</span></div>
    </div>
    <div class="meta-box">
      <div class="meta-box-title">Convenio y Cobertura</div>
      <div class="field"><span class="lbl">Aseguradora / Tarifa:</span> <span class="val">${escapeHtml(patient.aseguradora || 'Particular')}</span></div>
      <div class="field"><span class="lbl">Póliza / Siniestro:</span> <span class="val">${escapeHtml(patient.poliza || '—')} / ${escapeHtml(patient.siniestro || '—')}</span></div>
      <div class="field"><span class="lbl">No. Autorización:</span> <span class="val" style="font-family:monospace;">${escapeHtml(finanzas.numeroAutorizacion || '—')}</span></div>
      <div class="field"><span class="lbl">Estatus de Trámite:</span> <span class="val">${escapeHtml(finanzas.estadoTramite || 'En revisión')}</span></div>
    </div>
  </div>

  <div class="meta-box" style="margin-bottom:12px;">
    <div class="meta-box-title">Desglose de Servicios, Procedimientos y Cargos</div>
    <table>
      <thead>
        <tr>
          <th style="width:30px;">#</th>
          <th style="width:110px;">Categoría</th>
          <th>Concepto / Procedimiento / Insumo</th>
          <th style="text-align:right;width:100px;">Importe (MXN)</th>
        </tr>
      </thead>
      <tbody>
        ${(finanzas.cargos || []).map((c, idx) => {
          const cat = c.categoria || c.sourceType || 'Servicio';
          const catLabel = cat === 'laboratorio' ? 'Laboratorio'
            : cat === 'imagen' ? 'Imagenología'
            : cat === 'consulta' || cat === 'interconsulta' ? 'Consulta'
            : cat === 'procedimiento' ? 'Procedimiento'
            : cat === 'quirofano' ? 'Quirófano'
            : cat === 'insumo' ? 'Insumos'
            : cat === 'hospitalizacion' ? 'Habitación'
            : cat === 'farmacia' ? 'Farmacia'
            : 'General';

          return `
          <tr>
            <td style="width:30px;color:#64748b;font-weight:600;">${idx + 1}</td>
            <td><span class="cat-badge">${escapeHtml(catLabel)}</span></td>
            <td><strong>${escapeHtml(c.concepto)}</strong>${c.autoGenerated ? ' <span style="font-size:7pt;color:#2563eb;font-weight:600;">[Órdenes Médicas]</span>' : ''}</td>
            <td class="amount">$${Number(c.monto).toFixed(2)}</td>
          </tr>`;
        }).join('') || '<tr><td colspan="4" style="text-align:center;color:#64748b;padding:12px;">Sin cargos registrados en esta cuenta</td></tr>'}
      </tbody>
    </table>
  </div>

  ${(finanzas.abonos || []).length > 0 ? `
  <div class="meta-box" style="margin-bottom:12px;">
    <div class="meta-box-title">Historial de Pagos y Abonos Recibidos en Caja</div>
    <table>
      <thead>
        <tr>
          <th style="width:30px;">#</th>
          <th>Fecha / Referencia / Concepto</th>
          <th style="text-align:right;width:120px;">Abono (MXN)</th>
        </tr>
      </thead>
      <tbody>
        ${(finanzas.abonos || []).map((a, idx) => `
          <tr>
            <td style="width:30px;color:#64748b;">${idx + 1}</td>
            <td>${escapeHtml(a.fecha || 'Pago en caja')}</td>
            <td class="amount" style="color:#059669;">-$${Number(a.monto).toFixed(2)}</td>
          </tr>
        `).join('')}
      </tbody>
    </table>
  </div>` : ''}

  <div class="total-box">
    ${montoAutorizado > 0 ? `<div class="total-row"><span style="color:#475569;">Monto Autorizado (Carta Garantía / Convenio):</span> <span>$${montoAutorizado.toFixed(2)} MXN</span></div>` : ''}
    <div class="total-row"><span style="color:#475569;">Total Cargos Hospitalarios:</span> <span>$${totalCargos.toFixed(2)} MXN</span></div>
    <div class="total-row"><span style="color:#059669;">Total Abonos / Anticipos Recibidos:</span> <span style="color:#059669;">-$${totalAbonos.toFixed(2)} MXN</span></div>
    <div class="total-row grand">
      <span>Saldo Restante / Por Liquidar:</span>
      <span style="font-family:monospace;">$${saldoRestante.toFixed(2)} MXN</span>
    </div>
  </div>

  <div class="sign-row">
    <div class="sign-box">
      <div class="sign-line"></div>
      <div class="sign-title">Caja / Cobranza Hospitalaria</div>
      <div class="sign-subtitle">${escapeHtml(HOSPITAL_NAME)}</div>
    </div>
    <div class="sign-box">
      <div class="sign-line"></div>
      <div class="sign-title">Firma de Conformidad del Paciente / Responsable</div>
      <div class="sign-subtitle">${escapeHtml(patient.nombre)}</div>
    </div>
  </div>

  <footer class="doc-footer-static">
    <div><strong>${escapeHtml(HOSPITAL_NAME)}</strong> · ${escapeHtml(HOSPITAL_TAGLINE)}</div>
    <div style="font-size:7.5pt;color:#64748b;margin-top:1px;">${escapeHtml(HOSPITAL_ADDRESS)} · ${escapeHtml(HOSPITAL_PHONE)}</div>
    <div style="font-size:7pt;color:#94a3b8;margin-top:2px;text-transform:uppercase;">${escapeHtml(HOSPITAL_LEGAL_NOTE)}</div>
  </footer>

  <script>window.onload = () => { window.print(); }<\/script>
</body>
</html>`);
  win.document.close();
}