import type { Patient } from '../types';
import type { UserProfile } from '../types/auth';
import type { NotaMedicaNom004 } from '../types/nom004';
import { parseNotaFromPatient } from '../types/nom004';
import {
  HOSPITAL_NAME,
  HOSPITAL_ADDRESS,
  HOSPITAL_PHONE,
  HOSPITAL_LOGO_BASE64,
} from '../constants/hospitalBranding';
import { escapeHtml } from './print';
import { resolveClinicalDoctor } from './resolveClinicalDoctor';
import { openHtmlInPrintWindow } from './printWindowHelper';
import { displayFolio } from './patientFolio';
import { ageLabel } from './patientAge';
import {
  resolveActivePrintBranding,
  buildConfigurableWatermarkHtml,
  buildConfigurableTopMarginHtml,
  buildConfigurableFooterHtml,
} from '../types/printConfig';

/** Estilos CSS clonados fielmente de Ache-Swift (doc_evol) */
const ACHE_SWIFT_EVOL_CSS = `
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
    @page {
      size: letter portrait;
      margin: 8mm 10mm 10mm 10mm;
    }
    html, body {
      background: #fff !important;
      color: #0f172a !important;
      margin: 0 !important;
      padding: 0 !important;
      -webkit-print-color-adjust: exact !important;
      print-color-adjust: exact !important;
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Arial, sans-serif !important;
    }
    .doc-container, .as-doc, .hc-sheet, #print-area, .wrap {
      max-width: 100% !important;
      width: 100% !important;
      box-shadow: none !important;
      padding: 0 !important;
      margin: 0 !important;
      border: none !important;
      background: #fff !important;
    }
    .no-print, .bar {
      display: none !important;
    }
    /* Estructura fija de cuadrículas en impresión (no colapsar a 1 columna) */
    .grid.g2, .as-g2, .g2 { display: grid !important; grid-template-columns: 1fr 1fr !important; }
    .grid.g3, .as-g3, .g3 { display: grid !important; grid-template-columns: 1fr 1fr 1fr !important; }
    .grid.g4, .as-g4, .g4 { display: grid !important; grid-template-columns: 1fr 1fr 1fr 1fr !important; }
    .grid.g6, .as-g6, .g6 { display: grid !important; grid-template-columns: repeat(6, 1fr) !important; }
    .grid.g8, .as-g8, .g8 { display: grid !important; grid-template-columns: repeat(8, 1fr) !important; }
    .as-sv, .ne-sv-grid { display: grid !important; grid-template-columns: repeat(4, 1fr) !important; }
    .row-sys { display: flex !important; flex-direction: row !important; }

    .header, .as-header {
      display: flex !important;
      flex-direction: row !important;
      align-items: center !important;
      justify-content: space-between !important;
      border-bottom: 1.5pt solid var(--blue, #1F4E79) !important;
      padding-bottom: 2mm !important;
      margin-bottom: 2.5mm !important;
    }
    .header .logo-box img, .as-header img, .logo-box img {
      height: 18mm !important;
      max-height: 20mm !important;
      max-width: 65mm !important;
      width: auto !important;
      object-fit: contain !important;
      margin: 0 !important;
    }
    .header h2, .as-header h2 {
      font-size: 13pt !important;
      letter-spacing: 0.8px !important;
      margin: 0 !important;
      text-align: right !important;
      color: var(--blue, #1F4E79) !important;
      font-weight: 800 !important;
      text-transform: uppercase !important;
    }
    .header p, .as-header p {
      font-size: 8pt !important;
      margin: 1mm 0 0 !important;
      text-align: right !important;
      color: #555 !important;
    }

    .sec, .as-sec {
      background: var(--blue, #1F4E79) !important;
      color: #fff !important;
      font-size: 8.5pt !important;
      font-weight: 700 !important;
      padding: 1mm 2mm !important;
      margin-top: 2mm !important;
      -webkit-print-color-adjust: exact !important;
      print-color-adjust: exact !important;
    }
    .sub, .as-sub {
      background: #2E75B6 !important;
      color: #fff !important;
      font-size: 7.5pt !important;
      padding: 0.8mm 1.5mm !important;
      -webkit-print-color-adjust: exact !important;
      print-color-adjust: exact !important;
    }
    .field, .as-field {
      min-height: 0 !important;
      padding: 0 !important;
      border-right: 0.5pt solid var(--border, #bcd) !important;
      border-bottom: 0.5pt solid var(--border, #bcd) !important;
    }
    .field label, .as-field label {
      background: #E8F0F7 !important;
      color: #1a3a5c !important;
      font-size: 6.8pt !important;
      padding: 1.5px 3.5px !important;
      line-height: 1.15 !important;
      -webkit-print-color-adjust: exact !important;
      print-color-adjust: exact !important;
    }
    .field .val, .as-field .val, .val, .print-val, .ne-block-body {
      font-size: 8.5pt !important;
      min-height: 17px !important;
      padding: 2px 4px !important;
      line-height: 1.25 !important;
      color: #0f172a !important;
      word-break: break-word !important;
    }

    /* Paginación fluida: permite dividir la cuadrícula y evita saltos de página con espacios vacíos gigantes */
    .grid, .as-grid, table {
      break-inside: auto !important;
      page-break-inside: auto !important;
    }
    .field, .as-field, .row-sys, tr, .firma-box, .as-firma-box, .prognostico-box {
      break-inside: avoid !important;
      page-break-inside: avoid !important;
    }
    .sec, .as-sec, .as-block-label, h2, h3, h4 {
      break-after: avoid !important;
      page-break-after: avoid !important;
    }
    .as-footer, .doc-footer-static, .msw-configurable-footer {
      border-top: 0.8pt solid var(--blue, #1F4E79) !important;
      text-align: center !important;
      font-size: 7.5pt !important;
      margin-top: 2.5mm !important;
      padding-top: 1.2mm !important;
      color: #555 !important;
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
  .g3 { grid-template-columns: 1fr 1fr 1fr; }
  .g6 { grid-template-columns: repeat(6, 1fr); }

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

  .ne-sv-grid {
    display: grid;
    grid-template-columns: repeat(4, 1fr);
    border: 1px solid var(--blue);
    border-top: none;
    border-bottom: none;
  }
  .ne-sv-grid .field {
    border-bottom: 1px solid var(--border);
  }
  .ne-sv-grid .field:nth-child(4n) {
    border-right: none;
  }

  .ne-block-label {
    background: var(--blue2);
    color: white;
    font-size: 9.5px;
    font-weight: 700;
    text-transform: uppercase;
    padding: 3px 8px;
    margin-top: 8px;
    border-radius: 2px 2px 0 0;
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

  .firma-box {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 0;
    border: 1px solid var(--blue);
    border-top: none;
    background: #fff;
  }
  .firma-col {
    padding: 8px 12px;
    display: flex;
    flex-direction: column;
    gap: 4px;
  }
  .firma-col:first-child {
    border-right: 1px solid var(--border);
  }
  .firma-col h4 {
    margin: 0 0 4px 0;
    font-size: 10px;
    color: var(--blue);
    text-transform: uppercase;
    font-weight: 800;
    border-bottom: 1px solid #e2e8f0;
    padding-bottom: 2px;
  }
  .firma-field label {
    font-size: 8.5px;
    font-weight: 700;
    color: #64748b;
    text-transform: uppercase;
    display: block;
  }
  .firma-field .val {
    font-size: 11px;
    font-weight: 600;
    color: #0f172a;
    min-height: 18px;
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
function renderBlock(label: string, value?: unknown): string {
  const v = value != null && String(value).trim() ? String(value) : '—';
  return `<div class="ne-block-label">${escapeHtml(label)}</div><div class="ne-block-body">${escapeHtml(v)}</div>`;
}

export function printAcheSwiftNotaEvolucion(
  patient: Patient,
  notaIn?: NotaMedicaNom004,
  profile?: UserProfile | null,
  body?: string
): void {
  const nota = notaIn || parseNotaFromPatient(patient.historiaClinicaNom004, typeof patient.notaMedica === 'string' ? patient.notaMedica : '');
  const acheData: Record<string, unknown> = (patient.acheSwift?.data as Record<string, unknown>) || {};
  const sv = patient.signosVitales || {};
  const soma = nota.somatometria || {};

  const apellidoPaterno = patient.apellidoPaterno || (acheData.apellido_paterno as string) || '';
  const apellidoMaterno = patient.apellidoMaterno || (acheData.apellido_materno as string) || '';
  const nombres = patient.primerNombre || patient.nombre || (acheData.nombres as string) || '';
  const edad = ageLabel(patient) || (acheData.edad as string) || (patient.edad ? `${patient.edad} años` : '—');
  const genero = patient.sexo === 'M' ? 'Masculino' : patient.sexo === 'F' ? 'Femenino' : patient.sexo || (acheData.genero as string) || '—';
  
  const peso = soma.peso || (acheData.peso as string) || (sv as { peso?: string }).peso || '—';
  const talla = soma.talla || (acheData.talla as string) || (sv as { talla?: string }).talla || '—';
  const imc = soma.imc || (acheData.imc as string) || (sv as { imc?: string }).imc || '—';
  const pa = sv.ta || (acheData.pa as string) || '—';
  const fc = sv.fc || (acheData.fc as string) || '—';
  const fr = sv.fr || (acheData.fr as string) || '—';
  const temp = sv.temp || (acheData.temp as string) || '—';
  const sato2 = sv.satO2 || (acheData.sato2 as string) || '—';

  const docFirmante = resolveClinicalDoctor({
    patient,
    nota,
    acheData,
    profile,
  });
  const medNombre = docFirmante.nombre;
  const medCedula = docFirmante.cedula;
  const medEspecialidad = docFirmante.especialidad && docFirmante.especialidad !== 'Medicina General' ? docFirmante.especialidad : 'Medicina General';
  const medUniversidad = docFirmante.universidad;
  const medFecha = docFirmante.fecha;
  
  const b = resolveActivePrintBranding();
  const topSpacer = buildConfigurableTopMarginHtml(b);
  const watermark = buildConfigurableWatermarkHtml(b);
  const footerHtml = buildConfigurableFooterHtml({ stampSeed: `EVOL-${displayFolio(patient)}`, branding: b });

  const html = `<!DOCTYPE html>
<html lang="es">
<head>
  <meta charset="UTF-8">
  <title>Nota de Evolución — ${escapeHtml(patient.nombre || 'Paciente')}</title>
  <style>${ACHE_SWIFT_EVOL_CSS}
    :root { --blue: ${escapeHtml(b.accentColor)}; }
  </style>
</head>
<body>
  <div class="no-print" style="position:sticky;top:0;z-index:9999;background:#0f172a;color:#f8fafc;padding:10px 16px;display:flex;align-items:center;justify-content:space-between;gap:12px;margin-bottom:14px;border-radius:8px;box-shadow:0 4px 12px rgba(0,0,0,0.25);font-family:-apple-system,BlinkMacSystemFont,sans-serif;">
    <div style="display:flex;align-items:center;gap:8px;min-width:0;">
      <span style="background:#0284c7;color:#fff;font-size:10px;font-weight:800;padding:3px 8px;border-radius:4px;text-transform:uppercase;letter-spacing:.5px;">Documento Oficial</span>
      <strong style="font-size:12.5px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">Nota de Evolución — ${escapeHtml(patient.nombre || 'Paciente')}</strong>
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
        <h2 class="ne-title" style="color:var(--blue);font-size:18px;letter-spacing:2px;margin:0;font-weight:800;text-transform:uppercase;">NOTA DE EVOLUCIÓN</h2>
        ${!b.isPreprinted ? `<div style="font-size:10px;color:#475569;font-weight:700;margin-top:2px;">${escapeHtml(b.name)}${b.clues ? ` · CLUES: ${escapeHtml(b.clues)}` : ''}</div>` : ''}
      </div>
    </div>

    <div class="sec">IDENTIFICACIÓN DEL PACIENTE</div>
    <div class="grid g3">
      ${renderField('Apellido paterno', apellidoPaterno)}
      ${renderField('Apellido materno', apellidoMaterno)}
      ${renderField('Nombre(s)', nombres)}
    </div>
    <div class="grid g6">
      ${renderField('Fecha', new Date().toISOString().split('T')[0])}
      ${renderField('Hora', new Date().toTimeString().substring(0,5))}
      ${renderField('F. nacimiento', patient.fechaNacimiento || (acheData.fnac as string))}
      ${renderField('Edad', edad)}
      ${renderField('Sexo', genero)}
      ${renderField('Cuarto', patient.camaLabel || patient.habitacion || (acheData.servicio as string))}
    </div>

    <div class="sec">SIGNOS VITALES</div>
    <div class="ne-sv-grid">
      ${renderField('Peso', peso ? `${peso} kg` : '—')}
      ${renderField('Talla', talla ? `${talla} cm` : '—')}
      ${renderField('IMC', imc ? `${imc} kg/m²` : '—')}
      ${renderField('TA', pa ? `${pa} mmHg` : '—')}
      ${renderField('FC', fc ? `${fc} lpm` : '—')}
      ${renderField('FR', fr ? `${fr} rpm` : '—')}
      ${renderField('Temp', temp ? `${temp} °C` : '—')}
      ${renderField('SPO2', sato2 ? `${sato2} %` : '—')}
    </div>

    ${renderBlock('Evolución y actualización del cuadro clínico', body || nota.padecimientoActual || (acheData.ne_evolucion as string))}
    ${renderBlock('Resultados de estudios de laboratorio y gabinete', nota.estudiosAuxiliares || (acheData.ne_labs as string))}
    ${renderBlock('Diagnóstico', nota.diagnostico || (acheData.ne_dx as string))}
    ${renderBlock('Tratamiento e indicaciones médicas', nota.tratamientoPlan || (acheData.ne_tratamiento as string))}
    ${renderBlock('Pronóstico', nota.pronostico || (acheData.ne_pronostico as string))}

    <div class="sec">MÉDICO TRATANTE Y ESTABLECIMIENTO</div>
    <div class="firma-box">
      <div class="firma-col">
        <h4>DATOS DEL MÉDICO</h4>
        <div class="firma-field">
          <label>Nombre completo</label>
          <div class="val">${escapeHtml(medNombre)}</div>
        </div>
        <div class="firma-field">
          <label>Cédula profesional</label>
          <div class="val">${escapeHtml(medCedula)}</div>
        </div>
        <div class="firma-field">
          <label>Especialidad / Carácter</label>
          <div class="val">${escapeHtml(medEspecialidad)}</div>
        </div>
        <div class="firma-field" style="margin-top:12px;text-align:center;">
          <label>Firma autógrafa</label>
          <div style="border-bottom:1px solid #94a3b8;width:180px;height:24px;margin:8px auto 0;"></div>
        </div>
      </div>
      <div class="firma-col">
        <h4>DATOS DEL ESTABLECIMIENTO</h4>
        <div class="firma-field">
          <label>Establecimiento</label>
          <div class="val">${escapeHtml(b.name || HOSPITAL_NAME)}</div>
        </div>
        ${b.clues ? `
        <div class="firma-field">
          <label>Clave CLUES</label>
          <div class="val">${escapeHtml(b.clues)}</div>
        </div>` : ''}
        <div class="firma-field">
          <label>Domicilio</label>
          <div class="val">${escapeHtml(b.address || HOSPITAL_ADDRESS)}</div>
        </div>
        <div class="firma-field" style="margin-top:12px;">
          <label>Sello institucional</label>
          <div class="val" style="border:1px dashed #cbd5e1;height:32px;display:flex;align-items:center;justify-content:center;color:#94a3b8;font-size:9.5px;"></div>
        </div>
      </div>
    </div>

    ${footerHtml}
  </div>
</body>
</html>`;

  openHtmlInPrintWindow(html, {
    title: `Nota de Evolución — ${patient.nombre || 'Paciente'}`,
    width: 940,
    height: 1100,
  });
}
