import type { Patient } from '../types';
import type { LabResultItem, AuxiliaryRequest } from '../types/auxiliary';
import {
  HOSPITAL_NAME,
  HOSPITAL_ADDRESS,
  HOSPITAL_PHONE,
  HOSPITAL_LOGO_BASE64,
  HOSPITAL_LEGAL_NOTE,
} from '../constants/hospitalBranding';
import { escapeHtml } from './print';
import { openHtmlInPrintWindow } from './printWindowHelper';

const CLUES_CODE = 'BCSMS000720';

interface PrintLabOptions {
  patient: Patient;
  request: AuxiliaryRequest;
  items: LabResultItem[];
  studyName: string;
  notes?: string;
  chemicalSigner?: string;
  physicianName?: string;
  sampleType?: string;
  isExternal?: boolean;
  externalLabName?: string;
}

export function printLaboratorioResult(opts: PrintLabOptions): boolean {
  const {
    patient,
    request,
    items,
    studyName,
    notes,
    chemicalSigner = 'Q.F.B. Responsable de Laboratorio',
    physicianName = request.requestedBy || 'Médico Tratante',
    sampleType = request.sampleType || 'Sangre total / Suero',
    isExternal = request.isExternal || false,
    externalLabName = request.externalInstitution || 'Laboratorio Externo',
  } = opts;

  const dateStr = request.completedAt
    ? new Date(request.completedAt).toLocaleString('es-MX', {
        dateStyle: 'medium',
        timeStyle: 'short',
      })
    : new Date().toLocaleString('es-MX', {
        dateStyle: 'medium',
        timeStyle: 'short',
      });

  const tableRows = items
    .map((item) => {
      const isAlert = item.esFueraDeRango;
      const resClass = isAlert ? 'color:#b91c1c; font-weight:800;' : 'font-weight:700; color:#0f172a;';
      const badge = isAlert
        ? '<span style="background:#fee2e2; color:#991b1b; padding:1px 6px; border-radius:4px; font-size:8pt; font-weight:700;">FUERA DE RANGO</span>'
        : '<span style="color:#16a34a; font-size:8pt;">Normal</span>';

      return `
        <tr style="border-bottom:1px solid #e2e8f0;">
          <td style="padding:6px 8px; font-weight:600; color:#1e293b;">${escapeHtml(item.parametro)}</td>
          <td style="padding:6px 8px; text-align:right; ${resClass}">${escapeHtml(item.resultado || '—')}</td>
          <td style="padding:6px 8px; color:#64748b; font-size:9pt;">${escapeHtml(item.unidades || '—')}</td>
          <td style="padding:6px 8px; color:#475569; font-size:9pt;">${escapeHtml(item.referencia || '—')}</td>
          <td style="padding:6px 8px; text-align:center;">${badge}</td>
        </tr>
      `;
    })
    .join('');

  const headerHtml = isExternal
    ? `
      <div style="border-bottom:2px solid #64748b; padding-bottom:12px; margin-bottom:14px; display:flex; justify-content:space-between; align-items:flex-start;">
        <div>
          <span style="display:inline-block; background:#e2e8f0; color:#334155; font-size:8pt; font-weight:700; padding:2px 8px; border-radius:4px; text-transform:uppercase; margin-bottom:4px;">
            Estudio Externo / Ajeno al Hospital
          </span>
          <h1 style="font-size:16pt; font-weight:800; color:#1e293b; margin:0;">${escapeHtml(externalLabName)}</h1>
          <p style="font-size:9pt; color:#64748b; margin:2px 0 0;">Digitalizado y anexado al expediente asistencial sin membrete institucional</p>
        </div>
        <div style="text-align:right; font-size:9pt; color:#64748b;">
          <p style="margin:0;"><strong>Fecha de recepción:</strong> ${escapeHtml(dateStr)}</p>
          <p style="margin:2px 0 0;"><strong>ID Registro:</strong> ${escapeHtml(request.id.slice(0, 8).toUpperCase())}</p>
        </div>
      </div>
    `
    : `
      <div style="border-bottom:2.5px solid #1F4E79; padding-bottom:10px; margin-bottom:14px; display:flex; justify-content:space-between; align-items:center;">
        <div style="display:flex; align-items:center; gap:14px;">
          <img src="${HOSPITAL_LOGO_BASE64}" alt="${HOSPITAL_NAME}" style="height:55px; width:auto; max-width:180px; object-fit:contain;" />
          <div>
            <h1 style="font-size:15pt; font-weight:800; color:#1F4E79; margin:0; line-height:1.1;">${HOSPITAL_NAME}</h1>
            <p style="font-size:8pt; color:#2E75B6; font-weight:700; margin:2px 0 0; text-transform:uppercase; letter-spacing:0.5px;">
              Departamento de Laboratorio Clínico y Análisis Biológicos
            </p>
            <p style="font-size:7.5pt; color:#64748b; margin:2px 0 0;">${HOSPITAL_ADDRESS} · Tel: ${HOSPITAL_PHONE} · CLUES: ${CLUES_CODE}</p>
          </div>
        </div>
        <div style="text-align:right; font-size:8.5pt; color:#334155; border-left:1px solid #cbd5e1; padding-left:12px;">
          <p style="margin:0; font-weight:700; color:#1F4E79; font-size:10pt;">REPORTE DE RESULTADOS</p>
          <p style="margin:2px 0 0;"><strong>Folio Lab:</strong> LAB-${escapeHtml(request.id.slice(0, 6).toUpperCase())}</p>
          <p style="margin:2px 0 0;"><strong>Emisión:</strong> ${escapeHtml(dateStr)}</p>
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
          <span style="color:#64748b; font-size:8pt; text-transform:uppercase;">Expediente / Folio:</span><br />
          <strong>${escapeHtml(patient.folioNumero || patient.id.slice(0, 8))}</strong>
        </div>
      </div>
      <div style="display:grid; grid-template-columns: 2fr 1fr 1fr; gap:8px; margin-top:8px; padding-top:6px; border-top:1px dashed #e2e8f0;">
        <div>
          <span style="color:#64748b; font-size:8pt; text-transform:uppercase;">Médico Solicitante:</span><br />
          <strong>${escapeHtml(physicianName)}</strong>
        </div>
        <div>
          <span style="color:#64748b; font-size:8pt; text-transform:uppercase;">Muestra Biológica:</span><br />
          <strong>${escapeHtml(sampleType)}</strong>
        </div>
        <div>
          <span style="color:#64748b; font-size:8pt; text-transform:uppercase;">Estado Clínico:</span><br />
          <strong>${escapeHtml(patient.estado || 'Ambulatorio')}</strong>
        </div>
      </div>
    </div>
  `;

  const studyTitleHtml = `
    <div style="background:#1F4E79; color:#ffffff; padding:6px 12px; border-radius:4px 4px 0 0; font-size:10pt; font-weight:700; text-transform:uppercase; display:flex; justify-content:space-between; align-items:center;">
      <span>${escapeHtml(studyName)}</span>
      <span style="font-size:8pt; font-weight:400; opacity:0.9;">Método: Automatizado y Verificado</span>
    </div>
  `;

  const notesHtml = notes
    ? `
      <div style="margin-top:14px; background:#fffbeb; border:1px solid #fef3c7; border-left:3px solid #f59e0b; padding:8px 12px; border-radius:4px; font-size:8.5pt;">
        <strong style="color:#92400e;">Observaciones e Interpretación Clínica:</strong>
        <p style="margin:3px 0 0; color:#78350f; white-space:pre-wrap;">${escapeHtml(notes)}</p>
      </div>
    `
    : '';

  const signaturesHtml = isExternal
    ? `
      <div style="margin-top:30px; padding-top:12px; border-top:1px dashed #94a3b8; font-size:8pt; color:#64748b; text-align:center;">
        <p style="margin:0;">* Estudio aportado por el paciente o remitido por institución externa. Queda integrado para consulta diagnóstica.</p>
      </div>
    `
    : `
      <div style="margin-top:35px; display:flex; justify-content:space-around; text-align:center; font-size:8.5pt;">
        <div style="width:240px; border-top:1px solid #334155; padding-top:6px;">
          <p style="margin:0; font-weight:700; color:#0f172a;">${escapeHtml(chemicalSigner)}</p>
          <p style="margin:2px 0 0; color:#64748b; font-size:8pt;">Analizó y Validó · Cédula Profesional</p>
        </div>
        <div style="width:240px; border-top:1px solid #334155; padding-top:6px;">
          <p style="margin:0; font-weight:700; color:#0f172a;">${escapeHtml(physicianName)}</p>
          <p style="margin:2px 0 0; color:#64748b; font-size:8pt;">Médico Solicitante / Tratante</p>
        </div>
      </div>
    `;

  const footerHtml = isExternal
    ? ''
    : `
      <div style="margin-top:25px; border-top:1px solid #cbd5e1; padding-top:6px; font-size:7pt; color:#64748b; display:flex; justify-content:space-between;">
        <span>${HOSPITAL_LEGAL_NOTE}</span>
        <span>NOM-007-SSA3-2011 · Para la organización y funcionamiento de laboratorios clínicos</span>
      </div>
    `;

  const html = `<!DOCTYPE html>
<html lang="es">
<head>
  <meta charset="UTF-8" />
  <title>Laboratorio - ${escapeHtml(patient.nombre)} - ${escapeHtml(studyName)}</title>
  <style>
    @page { size: letter portrait; margin: 12mm 14mm 14mm 14mm; }
    * { box-sizing: border-box; }
    body {
      background: #ffffff;
      color: #0f172a;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
      margin: 0;
      padding: 0;
      font-size: 9.5pt;
      line-height: 1.35;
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
      padding: 16px 20px;
      background: #fff;
    }
    table.lab-table {
      width: 100%;
      border-collapse: collapse;
      font-size: 9pt;
      border: 1px solid #cbd5e1;
      border-top: none;
    }
    table.lab-table th {
      background: #f1f5f9;
      color: #1e293b;
      padding: 6px 8px;
      font-size: 8pt;
      font-weight: 700;
      text-transform: uppercase;
      border-bottom: 1.5px solid #cbd5e1;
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
    <strong style="font-size:13px;">INFORME DE LABORATORIO · ${escapeHtml(studyName)}</strong>
    <div style="display:flex; gap:8px;">
      <button type="button" class="btn-print" onclick="window.print()">Imprimir / Guardar PDF</button>
      <button type="button" class="btn-close" onclick="window.close()">Cerrar</button>
    </div>
  </div>
  <div class="page-wrap">
    ${headerHtml}
    ${patientBlockHtml}
    ${studyTitleHtml}
    <table class="lab-table">
      <thead>
        <tr>
          <th style="text-align:left; width:34%;">Prueba / Análisis</th>
          <th style="text-align:right; width:18%;">Resultado</th>
          <th style="text-align:left; width:14%;">Unidades</th>
          <th style="text-align:left; width:20%;">Intervalo de Referencia</th>
          <th style="text-align:center; width:14%;">Estado</th>
        </tr>
      </thead>
      <tbody>
        ${tableRows}
      </tbody>
    </table>
    ${notesHtml}
    ${signaturesHtml}
    ${footerHtml}
  </div>
</body>
</html>`;

  const opened = openHtmlInPrintWindow(html, {
    title: `Laboratorio - ${studyName}`,
    width: 900,
    height: 1100,
  });

  return opened != null || true;
}
