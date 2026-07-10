import type { Patient } from '../types';
import {
  formatFechaAtencion,
  generateSoapSummary,
  soapSummaryToHtml,
} from './generateSoapSummary';

export function printClinicalDocument(title: string, contentHtml: string, logoSrc?: string) {
  const win = window.open('', '_blank', 'width=850,height=1100');
  if (!win) {
    alert('Permite ventanas emergentes para imprimir.');
    return;
  }

  const logoBlock = logoSrc
    ? `<img src="${logoSrc}" alt="Médica de la Ciudad" style="height:48px;margin-bottom:8px;" />`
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
    .sign-line { margin-top: 48px; border-top: 1px solid #1a2e4a; width: 280px; padding-top: 6px; font-size: 11px; }
    .folio { font-family: monospace; font-weight: 700; color: #0077b6; }
    @media print { body { padding: 0; } .no-print { display: none; } }
  </style>
</head>
<body>
  <div class="header">
    ${logoBlock}
    <div class="hospital">Médica de la Ciudad — Mexicali, B.C.</div>
    <div class="doc-title">${title}</div>
    <div class="meta">Documento generado por HIS Urgencias • ${new Date().toLocaleString('es-MX')}</div>
  </div>
  ${contentHtml}
  <div class="footer">
    <div class="sign-line">Nombre y firma del médico solicitante</div>
    <div style="margin-top:8px;font-size:10px;color:#94a3b8;">Cuidamos la vida — Urgencias 24 hrs • Av. Fco. I. Madero #714, Primera, Mexicali</div>
  </div>
  <script>window.onload = () => { window.print(); }<\/script>
</body>
</html>`);
  win.document.close();
}

export function printResumenDerechohabiencia(patient: Patient, logoSrc?: string) {
  const win = window.open('', '_blank', 'width=850,height=1100');
  if (!win) {
    alert('Permite ventanas emergentes para imprimir.');
    return;
  }

  const fechaAtencion = formatFechaAtencion(patient);
  const paragraphs = generateSoapSummary(patient);
  const bodyHtml = soapSummaryToHtml(paragraphs);

  const logoBlock = logoSrc
    ? `<img src="${logoSrc}" alt="Médica de la Ciudad" style="height:52px;margin-bottom:6px;" />`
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
    .sign-line {
      border-top: 1px solid #1a2e4a;
      width: 300px;
      margin: 0 auto;
      padding-top: 6px;
      text-align: center;
      font-family: 'Segoe UI', Arial, sans-serif;
      font-size: 10pt;
      color: #334155;
    }
    .sign-hint {
      text-align: center;
      font-family: 'Segoe UI', Arial, sans-serif;
      font-size: 8pt;
      color: #94a3b8;
      margin-top: 4px;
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
    <div class="hospital">Médica de la Ciudad — Mexicali, B.C.</div>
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

  <div class="signature-block">
    <div class="sign-line">Médico tratante</div>
    <div class="sign-hint">Nombre, cédula profesional y firma</div>
  </div>

  <div class="footer-note">
    Cuidamos la vida — Urgencias 24 hrs • Av. Fco. I. Madero #714, Primera, Mexicali
  </div>

  <script>window.onload = () => { window.print(); }<\/script>
</body>
</html>`);
  win.document.close();
}