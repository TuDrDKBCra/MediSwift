import type { Patient } from '../types';
import type { UserProfile } from '../types/auth';
import {
  HOSPITAL_NAME,
  HOSPITAL_ADDRESS,
  HOSPITAL_PHONE,
  HOSPITAL_LOGO_BASE64,
} from '../constants/hospitalBranding';
import { escapeHtml } from './print';
import { openHtmlInPrintWindow } from './printWindowHelper';
import { displayFolio } from './patientFolio';
import { ageLabel } from './patientAge';
import {
  resolveActivePrintBranding,
  buildConfigurableWatermarkHtml,
  buildConfigurableTopMarginHtml,
  buildConfigurableFooterHtml,
} from '../types/printConfig';

/** Estilos CSS clonados fielmente de Ache-Swift (doc_interconsulta) */
const ACHE_SWIFT_IC_CSS = `
  @page {
    size: letter portrait;
    margin: 10mm 12mm 12mm 12mm;
  }
  :root {
    --blue: #1F4E79;
    --blue2: #2E75B6;
    --light: #D6E3F0;
    --yellow: #FFF2CC;
    --border: #bcd;
  }
  * { box-sizing: border-box; }
  body {
    font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Arial, sans-serif;
    color: #111;
    margin: 0;
    padding: 16px;
    font-size: 11.5px;
    line-height: 1.35;
    background: #f1f5f9;
  }
  .doc-container {
    max-width: 860px;
    margin: 0 auto;
    background: #ffffff;
    padding: 18px 24px;
    box-shadow: 0 4px 16px rgba(0,0,0,0.1);
    border-radius: 4px;
  }
  @media print {
    body {
      background: #fff;
      padding: 0;
    }
    .doc-container {
      max-width: 100%;
      box-shadow: none;
      padding: 0;
      margin: 0;
    }
    .no-print {
      display: none !important;
    }
    .sec, .as-sec, .as-block-label, h3, h4 {
      break-after: avoid !important;
      page-break-after: avoid !important;
    }
    .grid, .as-grid, .row-sys, .field, .as-field, .firma-box, .as-firma-box, .prognostico-box, .ne-block-body, table, tr {
      break-inside: avoid !important;
      page-break-inside: avoid !important;
    }
  }

  .header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    border-bottom: 2px solid var(--blue);
    padding-bottom: 8px;
    margin-bottom: 10px;
  }
  .header .logo-box img {
    height: 98px;
    max-height: 105px;
    max-width: 380px;
    width: auto;
    object-fit: contain;
    background: transparent;
    display: inline-block;
  }
  .header h2 {
    color: var(--blue);
    font-size: 18px;
    letter-spacing: 2px;
    margin: 0;
    font-weight: 800;
    text-transform: uppercase;
    text-align: right;
  }

  .sec {
    background: var(--blue);
    color: white;
    font-weight: 700;
    font-size: 11px;
    padding: 3.5px 8px;
    margin: 8px 0 0;
    border-radius: 2px 2px 0 0;
    text-transform: uppercase;
    letter-spacing: 0.5px;
  }
  .grid {
    display: grid;
    gap: 0;
    border: 1px solid var(--blue);
    border-top: none;
  }
  .g2 { grid-template-columns: 1fr 1fr; }
  .g3 { grid-template-columns: 1fr 1fr 1fr; }
  .g4 { grid-template-columns: 1fr 1fr 1fr 1fr; }

  .field {
    display: flex;
    flex-direction: column;
    border-right: 1px solid var(--border);
    border-bottom: 1px solid var(--border);
    min-height: 0;
  }
  .field:last-child {
    border-right: none;
  }
  .field.full {
    grid-column: 1 / -1;
    border-right: none;
  }
  .field label {
    background: var(--light);
    font-weight: 700;
    font-size: 8.5px;
    padding: 2px 5px;
    color: #1a3a5c;
    text-transform: uppercase;
    border-bottom: 1px solid #d0deee;
  }
  .field .val {
    padding: 4px 6px;
    font-size: 11.5px;
    min-height: 22px;
    white-space: pre-wrap;
    word-break: break-word;
    color: #0f172a;
  }

  .ne-block-body {
    border: 1px solid var(--blue);
    border-top: none;
    padding: 6px 8px;
    min-height: 40px;
    font-size: 11.5px;
    white-space: pre-wrap;
    color: #0f172a;
  }

  .doc-footer-static {
    margin-top: 14px;
    padding-top: 8px;
    border-top: 1.5px solid var(--blue);
    text-align: center;
    font-size: 10px;
    color: #555;
    line-height: 1.35;
  }
`;

function renderField(label: string, value?: unknown, full = false): string {
  const v = value != null && String(value).trim() ? String(value) : '—';
  return `<div class="field ${full ? 'full' : ''}"><label>${escapeHtml(label)}</label><div class="val">${escapeHtml(v)}</div></div>`;
}

export function printAcheSwiftNotaInterconsulta(
  patient: Patient,
  vals: Record<string, string>,
  profile?: UserProfile | null
): void {
  const acheData: Record<string, unknown> = (patient.acheSwift?.data as Record<string, unknown>) || {};

  const apellidoPaterno = patient.apellidoPaterno || (acheData.apellido_paterno as string) || '';
  const apellidoMaterno = patient.apellidoMaterno || (acheData.apellido_materno as string) || '';
  const nombres = patient.primerNombre || patient.nombre || (acheData.nombres as string) || '';
  const edad = ageLabel(patient) || (acheData.edad as string) || (patient.edad ? `${patient.edad} años` : '—');
  const genero = patient.sexo === 'M' ? 'Masculino' : patient.sexo === 'F' ? 'Femenino' : patient.sexo || (acheData.genero as string) || '—';
  const expediente = patient.aseguradora || (acheData.expediente as string) || 'Particular';

  const medNombre = profile?.nombre || patient.notaFirma?.nombre || (acheData.med_nombre as string) || 'Médico de guardia';
  const medCedula = profile?.cedulaProfesional || patient.notaFirma?.cedula || (acheData.med_cedula as string) || '—';
  const medEspecialidad = profile?.especialidad || (acheData.med_universidad as string) || 'Medicina General';
  
  const prio = (vals.prioridadConsulta || 'URGENTE').toUpperCase();
  const b = resolveActivePrintBranding();
  const topSpacer = buildConfigurableTopMarginHtml(b);
  const watermark = buildConfigurableWatermarkHtml(b);
  const footerHtml = buildConfigurableFooterHtml({ stampSeed: `IC-${displayFolio(patient)}`, branding: b });

  const html = `<!DOCTYPE html>
<html lang="es">
<head>
  <meta charset="UTF-8">
  <title>Nota de Interconsulta — ${escapeHtml(patient.nombre || 'Paciente')}</title>
  <style>${ACHE_SWIFT_IC_CSS}
    :root { --blue: ${escapeHtml(b.accentColor)}; }
  </style>
</head>
<body>
  <div class="no-print" style="position:sticky;top:0;z-index:9999;background:#0f172a;color:#f8fafc;padding:10px 16px;display:flex;align-items:center;justify-content:space-between;gap:12px;margin-bottom:14px;border-radius:8px;box-shadow:0 4px 12px rgba(0,0,0,0.25);font-family:-apple-system,BlinkMacSystemFont,sans-serif;">
    <div style="display:flex;align-items:center;gap:8px;min-width:0;">
      <span style="background:#0284c7;color:#fff;font-size:10px;font-weight:800;padding:3px 8px;border-radius:4px;text-transform:uppercase;letter-spacing:.5px;">Documento Oficial</span>
      <strong style="font-size:12.5px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">Solicitud de Interconsulta — ${escapeHtml(patient.nombre || 'Paciente')}</strong>
      <span style="font-size:11px;color:#94a3b8;margin-left:4px;">Folio: ${escapeHtml(displayFolio(patient))}</span>
    </div>
    <div style="display:flex;align-items:center;gap:8px;flex-shrink:0;">
      <button type="button" onclick="window.print()" style="background:#0ea5e9;color:#fff;border:none;padding:7px 15px;border-radius:6px;font-size:12px;font-weight:800;cursor:pointer;display:inline-flex;align-items:center;gap:6px;box-shadow:0 2px 6px rgba(14,165,233,0.4);">Imprimir (Ctrl+P)</button>
      <button type="button" onclick="window.close()" style="background:#334155;color:#e2e8f0;border:none;padding:7px 12px;border-radius:6px;font-size:12px;font-weight:600;cursor:pointer;">Cerrar</button>
    </div>
  </div>

  <div class="doc-container">
    ${watermark}
    ${topSpacer}
    <div class="header" style="${b.headerLayout === 'centered' ? 'flex-direction:column;text-align:center;' : ''}">
      ${!b.isPreprinted && b.showLogo && b.logoUrl ? `<div class="logo-box"><img src="${b.logoUrl}" alt="${escapeHtml(b.name)}" style="background:transparent;object-fit:contain;"></div>` : '<div></div>'}
      <div style="text-align:${b.headerLayout === 'centered' ? 'center' : 'right'};">
        <h2 class="ne-title" style="color:var(--blue);font-size:18px;letter-spacing:2px;margin:0;font-weight:800;text-transform:uppercase;">SOLICITUD FORMAL DE INTERCONSULTA</h2>
        ${!b.isPreprinted ? `<div style="font-size:10px;color:#475569;font-weight:700;margin-top:2px;">${escapeHtml(b.name)}${b.clues ? ` · CLUES: ${escapeHtml(b.clues)}` : ''}</div>` : ''}
      </div>
    </div>

    <div class="sec">1. DATOS GENERALES DEL PACIENTE Y LA CONSULTA</div>
    <div class="grid g3">
      ${renderField('Apellido paterno', apellidoPaterno)}
      ${renderField('Apellido materno', apellidoMaterno)}
      ${renderField('Nombre(s)', nombres)}
    </div>
    <div class="grid g4">
      ${renderField('Edad', edad)}
      ${renderField('Género', genero)}
      ${renderField('Expediente / Aseguradora', expediente)}
      ${renderField('Fecha de solicitud', vals.fechaSolicitud || new Date().toISOString().split('T')[0])}
    </div>
    <div class="grid g2">
      ${renderField('Servicio al que se consulta', vals.servicioConsultado)}
      ${renderField('Diagnóstico presuntivo / CIE-10', vals.diagnosticoPresuntivo || vals.motivoInterconsulta)}
    </div>

    <div class="sec">2. MOTIVO POR EL QUE EL PACIENTE REQUIERE LA INTERCONSULTA</div>
    <div class="ne-block-body">${escapeHtml(vals.resumenClinico || '')}</div>

    <div class="sec">3. TIPO / PRIORIDAD DE LA CONSULTA</div>
    <div class="grid">
      <div class="field full" style="padding:10px; background:#f8fafc; flex-direction:row; gap:20px; align-items:center;">
        <span style="font-weight:700;">La consulta es:</span>
        <span style="font-weight:800; color:${prio === 'PROGRAMADA' ? '#0ea5e9' : '#dc2626'}; background:${prio === 'PROGRAMADA' ? '#e0f2fe' : '#fee2e2'}; padding:2px 8px; border-radius:4px;">
          ${prio}
        </span>
      </div>
    </div>

    <div class="sec">4. MÉDICO QUE SOLICITA LA INTERCONSULTA</div>
    <div class="grid g2">
      ${renderField('Nombre completo', medNombre)}
      ${renderField('Cédula profesional', medCedula)}
      ${renderField('Servicio solicitante', vals.servicioSolicitante)}
      ${renderField('Especialidad', medEspecialidad)}
    </div>
    <div style="border:1px solid var(--blue);border-top:none;padding:10px;text-align:center;background:#fff;">
      <div style="font-size:8.5px;font-weight:700;color:#64748b;text-transform:uppercase;margin-bottom:6px;">Firma autógrafa del médico solicitante</div>
      <div style="border-bottom:1px solid #94a3b8;width:180px;height:24px;margin:0 auto;"></div>
      <div style="font-size:9.5px;color:#334155;margin-top:4px;font-weight:600;">${escapeHtml(medNombre)} · Céd. ${escapeHtml(medCedula)}</div>
    </div>

    <div class="sec">5. RESERVADO PARA PROGRAMACIÓN Y ATENCIÓN DE INTERCONSULTA</div>
    <div class="grid g2">
      ${renderField('Se programa para el día', vals.progDia || '—')}
      ${renderField('Hora', vals.progHora || '—')}
      ${renderField('Médico que atenderá', vals.medicoAtiende || '—')}
      ${renderField('Persona que programó', vals.personaProgramo || '—')}
    </div>

    ${footerHtml}
  </div>
</body>
</html>`;

  openHtmlInPrintWindow(html, {
    title: `Solicitud de Interconsulta — ${patient.nombre || 'Paciente'}`,
    width: 940,
    height: 1100,
  });
}
