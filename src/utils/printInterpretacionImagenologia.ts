import type { Patient } from '../types';
import type { AuxiliaryRequest, ImagingInterpretation } from '../types/auxiliary';
import { getHospitalPrintConfig } from '../types/printConfig';
import { escapeHtml } from './print';
import { openHtmlInPrintWindow } from './printWindowHelper';

interface PrintImagingOptions {
  patient: Patient;
  request?: AuxiliaryRequest;
  interpretation: ImagingInterpretation;
  studyName?: string;
  physicianName?: string;
  isExternal?: boolean;
  externalLabName?: string;
}

export function printInterpretacionImagenologia(opts: PrintImagingOptions): boolean {
  const {
    patient,
    request,
    interpretation,
    studyName = interpretation.estudio || request?.studies?.[0] || 'Estudio de Imagenología',
    physicianName = request?.requestedBy || 'Médico Tratante',
    isExternal = request?.isExternal || false,
    externalLabName = request?.externalInstitution || 'Gabinete Externo',
  } = opts;

  const printConfig = getHospitalPrintConfig();
  const dateStr = interpretation.fechaInterpretacion
    ? new Date(interpretation.fechaInterpretacion).toLocaleString('es-MX', {
        dateStyle: 'medium',
        timeStyle: 'short',
      })
    : new Date().toLocaleString('es-MX', {
        dateStyle: 'medium',
        timeStyle: 'short',
      });

  const accentColor = printConfig.accentColor || '#0B2F64';
  const hospitalName = printConfig.institutionName || 'MediSwift Clinical Platform';
  const hospitalAddress = printConfig.address || '';
  const hospitalPhone = printConfig.phone || '';
  const cluesCode = printConfig.clues || 'BCSMS000720';
  const logoSrc = printConfig.logoUrl || '';

  const isPreprinted = printConfig.paperMargin === 'preprinted';
  const topSpacer = isPreprinted && printConfig.topMarginMm > 0
    ? `<div style="height:${printConfig.topMarginMm}mm;" class="preprinted-spacer"></div>`
    : '';

  // Encabezado institucional
  const headerHtml = isExternal
    ? `
      <div style="border-bottom:2px solid #64748b; padding-bottom:12px; margin-bottom:14px; display:flex; justify-content:space-between; align-items:flex-start;">
        <div>
          <span style="display:inline-block; background:#e2e8f0; color:#334155; font-size:8pt; font-weight:700; padding:2px 8px; border-radius:4px; text-transform:uppercase; margin-bottom:4px;">
            Gabinete de Imagenología Externo
          </span>
          <h1 style="font-size:16pt; font-weight:800; color:#1e293b; margin:0;">${escapeHtml(externalLabName)}</h1>
          <p style="font-size:9pt; color:#64748b; margin:2px 0 0;">Reporte radiológico externo digitalizado e incorporado al expediente</p>
        </div>
        <div style="text-align:right; font-size:9pt; color:#64748b;">
          <p style="margin:0;"><strong>Fecha:</strong> ${escapeHtml(dateStr)}</p>
          <p style="margin:2px 0 0;"><strong>Folio:</strong> ${escapeHtml((request?.id || 'IMG').slice(0, 8).toUpperCase())}</p>
        </div>
      </div>
    `
    : isPreprinted
      ? `
        <div style="border-bottom:2px solid ${accentColor}; padding-bottom:8px; margin-bottom:14px; display:flex; justify-content:space-between; align-items:center;">
          <h2 style="font-size:12pt; font-weight:800; color:${accentColor}; margin:0; text-transform:uppercase;">
            Departamento de Imagenología y Radiología Diagnóstica
          </h2>
          <span style="font-size:9pt; color:#64748b;">Folio: RAD-${escapeHtml((request?.id || patient.id).slice(0, 6).toUpperCase())} · ${escapeHtml(dateStr)}</span>
        </div>
      `
      : `
        <div style="border-bottom:2.5px solid ${accentColor}; padding-bottom:10px; margin-bottom:14px; display:flex; justify-content:space-between; align-items:center;">
          <div style="display:flex; align-items:center; gap:14px;">
            ${
              printConfig.showLogo && logoSrc
                ? `<img src="${logoSrc}" alt="${escapeHtml(hospitalName)}" style="height:55px; width:auto; max-width:180px; object-fit:contain; background:transparent;" />`
                : ''
            }
            <div>
              <h1 style="font-size:15pt; font-weight:800; color:${accentColor}; margin:0; line-height:1.1;">${escapeHtml(hospitalName)}</h1>
              <p style="font-size:8pt; color:#0284c7; font-weight:700; margin:2px 0 0; text-transform:uppercase; letter-spacing:0.5px;">
                Departamento de Imagenología y Radiología Diagnóstica
              </p>
              <p style="font-size:7.5pt; color:#64748b; margin:2px 0 0;">${escapeHtml(hospitalAddress)}${hospitalPhone ? ` · Tel: ${escapeHtml(hospitalPhone)}` : ''} · CLUES: ${escapeHtml(cluesCode)}</p>
            </div>
          </div>
          <div style="text-align:right; font-size:8.5pt; color:#334155; border-left:1px solid #cbd5e1; padding-left:12px;">
            <p style="margin:0; font-weight:700; color:${accentColor}; font-size:10pt;">INTERPRETACIÓN RADIOLÓGICA</p>
            <p style="margin:2px 0 0;"><strong>Folio:</strong> RAD-${escapeHtml((request?.id || patient.id).slice(0, 6).toUpperCase())}</p>
            <p style="margin:2px 0 0;"><strong>Fecha:</strong> ${escapeHtml(dateStr)}</p>
          </div>
        </div>
      `;

  const patientBlockHtml = `
    <div style="background:#f8fafc; border:1px solid #cbd5e1; border-radius:6px; padding:10px 14px; margin-bottom:14px; font-size:9pt; line-height:1.4;">
      <div style="display:grid; grid-template-columns: 2fr 1fr 1fr; gap:8px;">
        <div>
          <span style="color:#64748b; font-size:8pt; text-transform:uppercase;">Paciente:</span><br />
          <strong style="font-size:10.5pt; color:#0f172a;">${escapeHtml(patient.nombre)}</strong>
        </div>
        <div>
          <span style="color:#64748b; font-size:8pt; text-transform:uppercase;">Edad / Sexo:</span><br />
          <strong>${escapeHtml(String(patient.edad || '—'))} años</strong> · <strong>${escapeHtml(patient.sexo || '—')}</strong>
        </div>
        <div>
          <span style="color:#64748b; font-size:8pt; text-transform:uppercase;">Expediente / Cama:</span><br />
          <strong>${escapeHtml(patient.folioNumero || patient.id.slice(0, 8))}</strong> · <strong>${escapeHtml(patient.camaLabel || patient.areaId || 'Ambulatorio')}</strong>
        </div>
      </div>
      <div style="display:grid; grid-template-columns: 2fr 1fr 1fr; gap:8px; margin-top:8px; padding-top:6px; border-top:1px dashed #e2e8f0;">
        <div>
          <span style="color:#64748b; font-size:8pt; text-transform:uppercase;">Médico Solicitante:</span><br />
          <strong>${escapeHtml(physicianName)}</strong>
        </div>
        <div>
          <span style="color:#64748b; font-size:8pt; text-transform:uppercase;">Servicio / Modalidad:</span><br />
          <strong>${escapeHtml(patient.hospitalizado ? 'Hospitalización' : 'Urgencias / Ambulatorio')}</strong>
        </div>
        <div>
          <span style="color:#64748b; font-size:8pt; text-transform:uppercase;">Fecha de Estudio:</span><br />
          <strong>${escapeHtml(dateStr)}</strong>
        </div>
      </div>
    </div>
  `;

  const studyHeaderHtml = `
    <div style="background:${accentColor}; color:#ffffff; padding:8px 14px; border-radius:6px; font-size:11pt; font-weight:800; text-transform:uppercase; display:flex; justify-content:space-between; align-items:center; margin-bottom:14px;">
      <span>ESTUDIO: ${escapeHtml(studyName)}</span>
      <span style="font-size:8.5pt; font-weight:600; opacity:0.9;">Modalidad: Gabinete de Imagen</span>
    </div>
  `;

  const tecnicaHtml = interpretation.tecnica
    ? `
      <div style="margin-bottom:14px; background:#f1f5f9; border-left:3px solid ${accentColor}; padding:8px 12px; border-radius:4px; font-size:9pt;">
        <strong style="color:#1e293b; text-transform:uppercase; font-size:8pt; display:block; margin-bottom:2px;">Técnica Empleada / Proyecciones:</strong>
        <p style="margin:0; color:#334155;">${escapeHtml(interpretation.tecnica)}</p>
      </div>
    `
    : '';

  const hallazgosHtml = `
    <div style="margin-bottom:18px;">
      <h3 style="font-size:9.5pt; font-weight:800; color:${accentColor}; text-transform:uppercase; margin:0 0 6px 0; border-bottom:1px solid #e2e8f0; padding-bottom:3px; letter-spacing:0.5px;">
        Hallazgos Radiológicos
      </h3>
      <div style="font-size:9.5pt; line-height:1.6; color:#0f172a; white-space:pre-wrap; text-align:justify; padding:4px 2px;">
        ${escapeHtml(interpretation.hallazgos || 'Estudio interpretado sin lesiones focales agudas identificables.')}
      </div>
    </div>
  `;

  const conclusionHtml = `
    <div style="margin-bottom:24px; background:#f0f9ff; border:1px solid #bae6fd; border-left:4px solid #0284c7; padding:12px 14px; border-radius:6px;">
      <h3 style="font-size:9pt; font-weight:800; color:#0369a1; text-transform:uppercase; margin:0 0 4px 0; letter-spacing:0.5px;">
        Conclusión / Impresión Diagnóstica
      </h3>
      <div style="font-size:10pt; font-weight:700; line-height:1.5; color:#0c4a6e; white-space:pre-wrap;">
        ${escapeHtml(interpretation.conclusion || 'Sin hallazgos patológicos significativos en el presente estudio.')}
      </div>
    </div>
  `;

  const radiologoNombre = interpretation.radiologoNombre || 'Dr. Médico Radiólogo Especialista';
  const radiologoCedula = interpretation.radiologoCedula ? `Céd. Prof. ${interpretation.radiologoCedula}` : 'Cédula Profesional en Trámite';
  const radiologoEsp = interpretation.radiologoEspecialidad ? ` · Céd. Esp. ${interpretation.radiologoEspecialidad}` : ' · Especialista en Radiología e Imagen';

  const signatureHtml = `
    <div style="margin-top:40px; display:flex; justify-content:center; text-align:center;">
      <div style="width:340px; border-top:1.5px solid #1e293b; padding-top:8px;">
        <p style="margin:0; font-weight:800; font-size:10pt; color:#0f172a;">${escapeHtml(radiologoNombre)}</p>
        <p style="margin:2px 0 0; color:#475569; font-size:8.5pt;">Médico Radiólogo</p>
        <p style="margin:2px 0 0; color:#64748b; font-size:8pt;">${escapeHtml(radiologoCedula)}${escapeHtml(radiologoEsp)}</p>
      </div>
    </div>
  `;

  const footerHtml = isExternal
    ? ''
    : `
      <div style="margin-top:30px; border-top:1px solid #cbd5e1; padding-top:6px; font-size:7pt; color:#64748b; display:flex; justify-content:space-between;">
        <span>${escapeHtml(printConfig.footerLegalText)}</span>
        <span>NOM-004-SSA3-2012 · Del expediente clínico</span>
      </div>
    `;

  const html = `<!DOCTYPE html>
<html lang="es">
<head>
  <meta charset="UTF-8" />
  <title>Interpretación Radiológica - ${escapeHtml(patient.nombre)} - ${escapeHtml(studyName)}</title>
  <style>
    @page { size: letter portrait; margin: 14mm 16mm 16mm 16mm; }
    * { box-sizing: border-box; }
    body {
      background: #ffffff;
      color: #0f172a;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
      margin: 0;
      padding: 0;
      font-size: 9.5pt;
      line-height: 1.4;
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
    }
    .no-print {
      position: sticky;
      top: 0;
      z-index: 9999;
      background: #0f172a;
      color: #f8fafc;
      padding: 10px 16px;
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      font-family: system-ui, sans-serif;
    }
    .btn-print {
      background: #0284c7;
      color: #fff;
      border: none;
      padding: 7px 14px;
      border-radius: 6px;
      font-size: 12px;
      font-weight: 700;
      cursor: pointer;
    }
    .btn-close {
      background: #334155;
      color: #e2e8f0;
      border: none;
      padding: 7px 12px;
      border-radius: 6px;
      font-size: 12px;
      font-weight: 600;
      cursor: pointer;
    }
    .page-wrap {
      max-width: 210mm;
      margin: 0 auto;
      padding: 18px 24px;
      background: #fff;
      position: relative;
    }
    @media print {
      .no-print { display: none !important; }
      body { padding: 0 !important; background: #fff !important; }
      .page-wrap { padding: 0 !important; max-width: 100% !important; }
    }
  </style>
</head>
<body>
  <div class="no-print">
    <strong style="font-size:13px;">INTERPRETACIÓN RADIOLÓGICA · ${escapeHtml(studyName)}</strong>
    <div style="display:flex; gap:8px;">
      <button type="button" class="btn-print" onclick="window.print()">Imprimir / Guardar PDF</button>
      <button type="button" class="btn-close" onclick="window.close()">Cerrar</button>
    </div>
  </div>
  <div class="page-wrap">
    ${topSpacer}
    ${headerHtml}
    ${patientBlockHtml}
    ${studyHeaderHtml}
    ${tecnicaHtml}
    ${hallazgosHtml}
    ${conclusionHtml}
    ${signatureHtml}
    ${footerHtml}
  </div>
</body>
</html>`;

  const opened = openHtmlInPrintWindow(html, {
    title: `Interpretación Radiológica - ${studyName}`,
    width: 900,
    height: 1100,
  });

  return opened != null || true;
}
