import type { Patient } from '../types';
import type { AuxiliaryRequest, ImagingInterpretation } from '../types/auxiliary';
import { resolveActivePrintBranding, buildConfigurableFooterHtml } from '../types/printConfig';
import { resolvePatientInsurerForFileName } from './clinicalFileName';
import {
  asBlock,
  asField,
  asHeader,
  asPatientId,
  escapeHtml,
  openAsDocWin,
} from './printOfficialClinical';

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
    physicianName = request?.requestedBy || '—',
    isExternal = request?.isExternal || false,
    externalLabName = request?.externalInstitution || 'Gabinete Externo',
  } = opts;

  const hallazgosClean = (interpretation.hallazgos || '').trim();
  const conclusionClean = (interpretation.conclusion || '').trim();
  if (!hallazgosClean && !conclusionClean) {
    return false;
  }

  const branding = resolveActivePrintBranding();
  const accentColor = branding.accentColor || '#1F4E79';
  const folioRad = `RAD-${(request?.id || patient.id).slice(0, 6).toUpperCase()}`;
  const parsedDate = interpretation.fechaInterpretacion
    ? new Date(interpretation.fechaInterpretacion)
    : new Date();
  const dateStr = (!Number.isNaN(parsedDate.getTime()) ? parsedDate : new Date()).toLocaleString('es-MX', {
    dateStyle: 'medium',
    timeStyle: 'short',
  });

  const headerHtml = isExternal
    ? `<div class="as-header" style="border-bottom-color:#64748b;display:flex;justify-content:space-between;align-items:flex-start;gap:12px;">
        <div>
          <span style="display:inline-block;background:#e2e8f0;color:#334155;font-size:8.5px;font-weight:800;padding:2px 8px;border-radius:4px;text-transform:uppercase;margin-bottom:4px;">
            Gabinete de Imagenología Externo
          </span>
          <h2 style="color:#1e293b;margin:0;">${escapeHtml(externalLabName)}</h2>
          <p>Reporte radiológico externo digitalizado e incorporado al expediente</p>
        </div>
        <div style="text-align:right;font-size:9.5px;color:#475569;">
          <div><strong>Fecha:</strong> ${escapeHtml(dateStr)}</div>
          <div><strong>Folio:</strong> ${escapeHtml(folioRad)}</div>
        </div>
      </div>`
    : asHeader('Interpretación Radiológica y de Gabinete');

  const metaSectionHtml = `<div class="as-sec" data-block="estudio_imagenologia">Datos del estudio de imagenología</div>
    <div class="as-grid as-g4" data-block="estudio_imagenologia">
      ${asField('Estudio realizado', studyName)}
      ${asField('Folio gabinete', folioRad)}
      ${asField('Médico solicitante', physicianName)}
      ${asField('Fecha de interpretación', dateStr, undefined, 'row-end')}
    </div>`;

  const tecnicaHtml = interpretation.tecnica
    ? asBlock('Técnica empleada / proyecciones', interpretation.tecnica)
    : '';

  const hallazgosHtml = hallazgosClean
    ? asBlock('Hallazgos radiológicos', hallazgosClean)
    : '';

  const conclusionHtml = conclusionClean
    ? asBlock('Conclusión / impresión diagnóstica', conclusionClean)
    : '';

  const radiologoNombre = (interpretation.radiologoNombre || '').trim();
  const radiologoCedula = interpretation.radiologoCedula?.trim()
    ? `Céd. Prof. ${interpretation.radiologoCedula.trim()}`
    : '';
  const radiologoEsp = interpretation.radiologoEspecialidad?.trim()
    ? `Céd. Esp. ${interpretation.radiologoEspecialidad.trim()}`
    : '';
  const radiologoMeta = [radiologoCedula, radiologoEsp].filter(Boolean).join(' · ');

  const signatureHtml = isExternal
    ? `<div style="margin-top:20px;padding-top:10px;border-top:1px dashed #94a3b8;font-size:9px;color:#64748b;text-align:center;">
        Interpretación radiológica externa integrada al expediente clínico para seguimiento diagnóstico.
      </div>`
    : radiologoNombre
      ? `<div class="as-firma-container">
          <div class="as-firma-box" style="width:300px;border-top-color:${escapeHtml(accentColor)}">
            <div class="as-firma-name">${escapeHtml(radiologoNombre)}</div>
            <div class="as-firma-meta">Médico Radiólogo</div>
            ${radiologoMeta ? `<div class="as-firma-meta">${escapeHtml(radiologoMeta)}</div>` : ''}
          </div>
        </div>`
      : '';

  const footerHtml = isExternal
    ? ''
    : buildConfigurableFooterHtml({
        stampSeed: folioRad,
        branding,
      });

  const body = `
    ${headerHtml}
    ${asPatientId(patient)}
    ${metaSectionHtml}
    ${tecnicaHtml}
    ${hallazgosHtml}
    ${conclusionHtml}
    ${signatureHtml}
    ${footerHtml}
  `;

  const opened = openAsDocWin(
    `Interpretación Radiológica — ${studyName} — ${patient.nombre || 'Paciente'}`,
    body,
    {
      patientId: patient.id,
      patientNombre: patient.nombre,
      patient,
      aseguradora: resolvePatientInsurerForFileName(patient),
      fecha: patient.fechaAtencion || patient.fechaIngreso || patient.fecha,
      docType: 'interpretacion_imagenologia',
    },
  );
  return Boolean(opened);
}
