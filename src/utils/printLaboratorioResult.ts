import type { Patient } from '../types';
import type { LabResultItem, AuxiliaryRequest } from '../types/auxiliary';
import { resolveActivePrintBranding, buildConfigurableFooterHtml } from '../types/printConfig';
import {
  asBlock,
  asField,
  asHeader,
  asPatientId,
  escapeHtml,
  openAsDocWin,
} from './printOfficialClinical';

interface PrintLabOptions {
  patient: Patient;
  request: AuxiliaryRequest;
  items?: LabResultItem[];
  studyName?: string;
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
    items = request.parametricData || [],
    studyName = request.studies?.[0] || 'Laboratorio Clínico',
    notes = request.notes || '',
    chemicalSigner = request.validatedBy || request.completedBy || '',
    physicianName = request.requestedBy || '',
    sampleType = request.sampleType || 'Sangre total / Suero',
    isExternal = request.isExternal || false,
    externalLabName = request.externalInstitution || 'Laboratorio Externo',
  } = opts;

  const branding = resolveActivePrintBranding();
  const accentColor = branding.accentColor || '#1F4E79';
  const folioLab = `LAB-${request.id.slice(0, 6).toUpperCase()}`;
  const dateStr = request.completedAt
    ? new Date(request.completedAt).toLocaleString('es-MX', {
        dateStyle: 'medium',
        timeStyle: 'short',
      })
    : new Date().toLocaleString('es-MX', {
        dateStyle: 'medium',
        timeStyle: 'short',
      });

  const headerHtml = isExternal
    ? `<div class="as-header" style="border-bottom-color:#64748b;display:flex;justify-content:space-between;align-items:flex-start;gap:12px;">
        <div>
          <span style="display:inline-block;background:#e2e8f0;color:#334155;font-size:8.5px;font-weight:800;padding:2px 8px;border-radius:4px;text-transform:uppercase;margin-bottom:4px;">
            Estudio Externo / Ajeno al Establecimiento
          </span>
          <h2 style="color:#1e293b;margin:0;">${escapeHtml(externalLabName)}</h2>
          <p>Digitalizado y anexado al expediente asistencial sin membrete institucional</p>
        </div>
        <div style="text-align:right;font-size:9.5px;color:#475569;">
          <div><strong>Recepción:</strong> ${escapeHtml(dateStr)}</div>
          <div><strong>Registro:</strong> ${escapeHtml(folioLab)}</div>
        </div>
      </div>`
    : asHeader('Reporte de Resultados de Laboratorio Clínico');

  const metaSectionHtml = `<div class="as-sec" style="background:${escapeHtml(accentColor)}">Datos de la orden y muestra biológica</div>
    <div class="as-grid g4">
      ${asField('Folio de laboratorio', folioLab)}
      ${asField('Fecha de validación', dateStr)}
      ${asField('Médico solicitante', physicianName)}
      ${asField('Muestra biológica', sampleType)}
    </div>`;

  let resultsContentHtml = '';
  if (items && items.length > 0) {
    const tableRows = items
      .map((item) => {
        const isAlert = item.esFueraDeRango;
        const resStyle = isAlert ? 'color:#b91c1c;font-weight:800;' : 'font-weight:700;color:#0f172a;';
        const badge = isAlert
          ? '<span style="background:#fee2e2;color:#991b1b;padding:1.5px 6px;border-radius:4px;font-size:8px;font-weight:800;border:1px solid #fca5a5;">FUERA DE RANGO</span>'
          : '<span style="color:#15803d;font-size:8.5px;font-weight:700;">Normal</span>';

        return `<tr style="border-bottom:1px solid #cbd5e1;">
          <td style="padding:5px 8px;font-weight:700;color:#1e293b;border-right:1px solid #cbd5e1;">${escapeHtml(item.parametro)}</td>
          <td style="padding:5px 8px;text-align:right;border-right:1px solid #cbd5e1;${resStyle}">${escapeHtml(item.resultado || '—')}</td>
          <td style="padding:5px 8px;color:#475569;font-size:10px;border-right:1px solid #cbd5e1;">${escapeHtml(item.unidades || '—')}</td>
          <td style="padding:5px 8px;color:#334155;font-size:10px;border-right:1px solid #cbd5e1;">${escapeHtml(item.referencia || '—')}</td>
          <td style="padding:5px 8px;text-align:center;">${badge}</td>
        </tr>`;
      })
      .join('');

    resultsContentHtml = `<div class="as-sec" style="background:${escapeHtml(accentColor)};display:flex;justify-content:space-between;align-items:center;">
        <span>${escapeHtml(studyName)}</span>
        <span style="font-size:8.5px;font-weight:600;opacity:0.9;">Método automatizado y verificado</span>
      </div>
      <table style="width:100%;border-collapse:collapse;font-size:11px;border:1px solid ${escapeHtml(accentColor)};border-top:none;">
        <thead>
          <tr style="background:#D6E3F0;color:#1a3a5c;border-bottom:1px solid #bcd;">
            <th style="text-align:left;width:34%;padding:4px 8px;font-size:8.5px;font-weight:800;text-transform:uppercase;border-right:1px solid #bcd;">Prueba / Análisis</th>
            <th style="text-align:right;width:18%;padding:4px 8px;font-size:8.5px;font-weight:800;text-transform:uppercase;border-right:1px solid #bcd;">Resultado</th>
            <th style="text-align:left;width:14%;padding:4px 8px;font-size:8.5px;font-weight:800;text-transform:uppercase;border-right:1px solid #bcd;">Unidades</th>
            <th style="text-align:left;width:20%;padding:4px 8px;font-size:8.5px;font-weight:800;text-transform:uppercase;border-right:1px solid #bcd;">Intervalo de Referencia</th>
            <th style="text-align:center;width:14%;padding:4px 8px;font-size:8.5px;font-weight:800;text-transform:uppercase;">Estado</th>
          </tr>
        </thead>
        <tbody>${tableRows}</tbody>
      </table>`;
  } else {
    const textContent =
      request.resultsText ||
      notes ||
      'Estudio de laboratorio procesado y validado en el expediente clínico.';
    resultsContentHtml = asBlock(studyName, textContent);
  }

  const notesHtml =
    notes && items.length > 0
      ? asBlock('Observaciones e interpretación clínica', notes)
      : '';

  const chemClean = String(chemicalSigner || '').trim();
  const medClean = String(physicianName || '').trim();
  const firmaBoxes = [
    chemClean
      ? `<div class="as-firma-box" style="border-top-color:${escapeHtml(accentColor)}">
          <div class="as-firma-name">${escapeHtml(chemClean)}</div>
          <div class="as-firma-meta">Responsable de Laboratorio</div>
        </div>`
      : '',
    medClean
      ? `<div class="as-firma-box" style="border-top-color:${escapeHtml(accentColor)}">
          <div class="as-firma-name">${escapeHtml(medClean)}</div>
          <div class="as-firma-meta">Médico Solicitante</div>
        </div>`
      : '',
  ].filter(Boolean).join('');

  const signaturesHtml = isExternal
    ? `<div style="margin-top:20px;padding-top:10px;border-top:1px dashed #94a3b8;font-size:9px;color:#64748b;text-align:center;">
        Estudio aportado por el paciente o remitido por institución externa, integrado al expediente para consulta diagnóstica.
      </div>`
    : firmaBoxes
      ? `<div class="as-firma-container">${firmaBoxes}</div>`
      : '';

  const footerHtml = isExternal
    ? ''
    : buildConfigurableFooterHtml({
        stampSeed: folioLab,
        branding,
      });

  const body = `
    ${headerHtml}
    ${asPatientId(patient)}
    ${metaSectionHtml}
    ${resultsContentHtml}
    ${notesHtml}
    ${signaturesHtml}
    ${footerHtml}
  `;

  const opened = openAsDocWin(
    `Informe de Laboratorio — ${studyName} — ${patient.nombre || 'Paciente'}`,
    body,
    { patientId: patient.id, docType: 'resultado_laboratorio' },
  );
  return Boolean(opened);
}
