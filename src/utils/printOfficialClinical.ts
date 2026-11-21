import type { Patient } from '../types';
import type { UserProfile } from '../types/auth';
import type { ClinicalEvent } from '../types/clinical';
import type { ClinicalEventType } from '../constants/clinicalWorkflow';
import { CLINICAL_EVENT_LABELS } from '../constants/clinicalWorkflow';
import { parseNotaFromPatient, type NotaMedicaNom004 } from '../types/nom004';
import { printAcheSwiftHistoriaClinica } from './printAcheSwiftHc';
import { printAcheSwiftNotaEvolucion } from './printAcheSwiftEvol';
import { printAcheSwiftNotaInterconsulta } from './printAcheSwiftInterconsulta';
import { printAcheSwiftHcPed } from './printAcheSwiftHcPed';
import { printAcheSwiftHcRn } from './printAcheSwiftHcRn';
import { openHtmlInPrintWindow } from './printWindowHelper';
import { resolveClinicalDoctor } from './resolveClinicalDoctor';
import { sanitizeClinicalText } from './sanitizer';
import { clinicalNameParts } from './pdfFormHelpers';
import {
  HOSPITAL_LOGO_BASE64,
  HOSPITAL_NAME,
} from '../constants/hospitalBranding';
import { clinicalInstitutionService } from '../services/clinicalInstitutionService';
import {
  resolveActivePrintBranding,
  buildConfigurableWatermarkHtml,
  buildConfigurableTopMarginHtml,
  buildConfigurableFooterHtml,
} from '../types/printConfig';
import { ALL_CLINICAL_TEMPLATES } from '../constants/clinicalTemplates';
import { displayFolio } from './patientFolio';
import { ageLabel } from './patientAge';

export interface PrintPhysician {
  nombre: string;
  cedulaProfesional?: string;
  especialidad?: string;
  cargo?: string;
}

export type PrintPhysicianProfile = PrintPhysician;

export function escapeHtml(value: string | number | null | undefined): string {
  if (value === null || value === undefined) return '';
  const clean = sanitizeClinicalText(String(value));
  return String(clean)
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
    cargo: profile.cargo?.trim() || profile.rol || undefined,
  };
}

function notaFromPatient(patient: Patient): NotaMedicaNom004 {
  return parseNotaFromPatient(
    patient.historiaClinicaNom004,
    typeof patient.notaMedica === 'string' ? patient.notaMedica : '',
  );
}

function dx(patient: Patient): string {
  const nota = notaFromPatient(patient);
  if (nota.diagnostico?.trim()) return nota.diagnostico;
  return typeof patient.diagnostico === 'string' ? patient.diagnostico : '';
}

function recetaText(patient: Patient, notaPlan?: string): string {
  if (typeof patient.receta === 'string' && patient.receta.trim()) return patient.receta;
  if (Array.isArray(patient.receta) && patient.receta.length > 0) {
    return patient.receta.map((r) => `${r.medicamento} — ${r.indicacion}`).join('\n');
  }
  return notaPlan || '';
}

function tryParseJsonVals(raw: string): Record<string, string> | null {
  if (!raw || !raw.trim().startsWith('{')) return null;
  try {
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
      return parsed as Record<string, string>;
    }
  } catch {
    // ignore
  }
  return null;
}

export function inferTemplateIdFromEvent(
  type: ClinicalEventType,
  title?: string,
  parsedVals?: Record<string, string> | null,
): string | null {
  if (parsedVals?.__templateId) return parsedVals.__templateId;
  if (type === 'solicitud_laboratorio') return 'sol_lab';
  if (type === 'solicitud_radiologia') return 'sol_imagen';
  if (type === 'nota_evolucion') return 'nota_evolucion';
  if (type === 'nota_ingreso_urgencias' || type === 'nota_ingreso_hospitalizacion') return 'nota_ingreso';
  if (type === 'nota_alta') return 'nota_egreso';
  if (type === 'consentimiento') return 'sol_consentimiento';
  if (type === 'receta') return 'nota_receta';
  if (type === 'signos') return 'nota_triage';
  if (title) {
    const t = title.toLowerCase();
    if (t.includes('laboratorio')) return 'sol_lab';
    if (t.includes('imagenolog') || t.includes('radiolog') || t.includes('gabinete')) return 'sol_imagen';
    if (t.includes('interconsulta')) return 'sol_interconsulta';
    if (t.includes('indicaciones')) return 'sol_indicaciones';
    if (t.includes('consentimiento')) return 'sol_consentimiento';
    if (t.includes('enfermer')) return 'sol_enfermeria';
    if (t.includes('evoluci')) return 'nota_evolucion';
    if (t.includes('egreso') || t.includes('alta')) return 'nota_egreso';
    if (t.includes('ingreso') || t.includes('valoraci')) return 'nota_ingreso';
    if (t.includes('receta')) return 'nota_receta';
    if (t.includes('quirúrgica') || t.includes('quirurgica')) return 'nota_quirurgica';
    if (t.includes('triage')) return 'nota_triage';
    if (t.includes('resumen') || t.includes('constancia')) return 'nota_resumen';
  }
  return null;
}

export const AS_PRINT_CSS = `
  @page {
    size: letter portrait;
    margin: 10mm 12mm 12mm 12mm;
  }
  :root {
    --as-blue: #1F4E79;
    --as-blue2: #2E75B6;
    --as-light: #D6E3F0;
    --as-border: #bcd;
  }
  * { box-sizing: border-box; }
  body {
    font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif;
    color: #0f172a;
    margin: 0;
    padding: 16px;
    font-size: 11.5px;
    line-height: 1.4;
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
      background: #ffffff !important;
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
    /* Estructura fija de cuadrículas en impresión */
    .as-g2, .grid.g2, .g2 { display: grid !important; grid-template-columns: 1fr 1fr !important; }
    .as-g3, .grid.g3, .g3 { display: grid !important; grid-template-columns: 1fr 1fr 1fr !important; }
    .as-g4, .grid.g4, .g4 { display: grid !important; grid-template-columns: 1fr 1fr 1fr 1fr !important; }
    .as-g6, .grid.g6, .g6 { display: grid !important; grid-template-columns: repeat(6, 1fr) !important; }
    .as-sv, .ne-sv-grid { display: grid !important; grid-template-columns: repeat(4, 1fr) !important; }

    .as-header, .header {
      display: flex !important;
      flex-direction: row !important;
      align-items: center !important;
      justify-content: space-between !important;
      border-bottom: 1.5pt solid #1F4E79 !important;
      padding-bottom: 2mm !important;
      margin-bottom: 2.5mm !important;
    }
    .as-header .logo-box, .header .logo-box {
      flex: 0 0 auto !important;
      display: flex !important;
      align-items: center !important;
    }
    .as-header img, .header .logo-box img {
      height: 18mm !important;
      max-height: 20mm !important;
      max-width: 65mm !important;
      width: auto !important;
      object-fit: contain !important;
      margin: 0 !important;
    }
    .as-header .header-center, .header .header-center {
      flex: 1 1 auto !important;
      text-align: center !important;
      padding: 0 2mm !important;
    }
    .as-header h2, .header h2, .ne-title {
      font-size: 13pt !important;
      letter-spacing: 0.8px !important;
      margin: 0 !important;
      text-align: center !important;
      color: #1F4E79 !important;
      font-weight: 800 !important;
      text-transform: uppercase !important;
    }
    .as-header p, .header p, .header-sub {
      font-size: 8pt !important;
      margin: 1mm 0 0 !important;
      text-align: center !important;
      color: #555 !important;
      font-style: normal !important;
    }
    .as-header .header-spacer, .header .header-spacer {
      flex: 0 0 65mm !important;
      display: block !important;
    }

    .as-sec {
      background: #1F4E79 !important;
      color: #fff !important;
      font-size: 8.5pt !important;
      font-weight: 700 !important;
      padding: 1mm 2mm !important;
      margin-top: 2mm !important;
      -webkit-print-color-adjust: exact !important;
      print-color-adjust: exact !important;
    }
    .as-field label {
      background: #E8F0F7 !important;
      color: #1a3a5c !important;
      font-size: 6.8pt !important;
      padding: 1.5px 3.5px !important;
      line-height: 1.15 !important;
      -webkit-print-color-adjust: exact !important;
      print-color-adjust: exact !important;
    }
    .as-field .val, .val, .print-val, .as-block-body {
      font-size: 8.5pt !important;
      min-height: 17px !important;
      padding: 2px 4px !important;
      line-height: 1.25 !important;
      color: #0f172a !important;
      word-break: break-word !important;
    }

    /* Paginación fluida: permite dividir la cuadrícula y evita saltos con espacios vacíos */
    .as-grid, .grid, table {
      break-inside: auto !important;
      page-break-inside: auto !important;
    }
    .as-field, .as-block-body, .as-firma-container, .as-firma-box, tr {
      break-inside: avoid !important;
      page-break-inside: avoid !important;
    }
    .as-sec, .as-block-label, h2, h3, h4 {
      break-after: avoid !important;
      page-break-after: avoid !important;
    }
    .as-footer, .doc-footer-static, .msw-configurable-footer {
      border-top: 0.8pt solid #1F4E79 !important;
      text-align: center !important;
      font-size: 7.5pt !important;
      margin-top: 2.5mm !important;
      padding-top: 1.2mm !important;
      color: #555 !important;
      break-inside: avoid !important;
      page-break-inside: avoid !important;
    }
  }

  /* Propuesta 1: Clásico Hospitalario */
  body.tpl-clasico .as-sec, .tpl-clasico .as-sec { background: #f1f5f9 !important; color: #0f172a !important; border: 1px solid #cbd5e1 !important; border-left: 4px solid var(--as-blue, #1F4E79) !important; padding: 4px 8px !important; margin-top: 10px !important; font-size: 8.5pt !important; font-weight: 800 !important; }
  body.tpl-clasico .as-field label, .tpl-clasico .as-field label { background: #f8fafc !important; color: #334155 !important; border-bottom: 1px solid #e2e8f0 !important; font-size: 6.8pt !important; padding: 2px 4px !important; }
  body.tpl-clasico .as-field, .tpl-clasico .as-field { border: 1px solid #e2e8f0 !important; background: #ffffff !important; }

  /* Propuesta 2: Editorial Clínico (EGM Recomendada) */
  body.tpl-editorial .as-sec, .tpl-editorial .as-sec { background: transparent !important; color: #0f172a !important; border: none !important; border-bottom: 1.5pt solid #0f172a !important; padding: 3px 0 !important; margin-top: 10px !important; font-size: 9pt !important; font-weight: 800 !important; text-transform: uppercase !important; letter-spacing: 0.5px !important; }
  body.tpl-editorial .as-field label, .tpl-editorial .as-field label { background: transparent !important; color: #64748b !important; border-bottom: 0.5pt solid #cbd5e1 !important; font-weight: 700 !important; font-size: 6.8pt !important; padding: 1px 0 !important; }
  body.tpl-editorial .as-field, .tpl-editorial .as-field { border: none !important; border-bottom: 0.5pt solid #e2e8f0 !important; background: transparent !important; padding: 2px 4px !important; }
  body.tpl-editorial .as-grid, .tpl-editorial .as-grid { border: none !important; gap: 4px 8px !important; }
  body.tpl-editorial .as-block-body, .tpl-editorial .as-block-body { border: none !important; border-bottom: 0.5pt solid #e2e8f0 !important; padding: 6px 0 !important; }

  /* Propuesta 3: Ejecutivo Compacto (1 Página) */
  body.tpl-compacto .as-header, .tpl-compacto .as-header { padding-bottom: 1mm !important; margin-bottom: 1.5mm !important; }
  body.tpl-compacto .as-header img, .tpl-compacto .as-header img { max-height: 12mm !important; }
  body.tpl-compacto .as-header h2, .tpl-compacto .as-header h2 { font-size: 10.5pt !important; }
  body.tpl-compacto .as-sec, .tpl-compacto .as-sec { background: #1e293b !important; color: #ffffff !important; font-size: 7.5pt !important; padding: 1.5px 4px !important; margin-top: 4px !important; }
  body.tpl-compacto .as-field label, .tpl-compacto .as-field label { font-size: 6pt !important; padding: 1px 2px !important; }
  body.tpl-compacto .as-field .val, .tpl-compacto .val, .tpl-compacto .as-block-body { font-size: 7.5pt !important; line-height: 1.25 !important; }
  body.tpl-compacto .as-grid, .tpl-compacto .as-grid { margin-bottom: 4px !important; }
  body.tpl-compacto .doc-container { padding: 10px 14px !important; }

  .as-header {
    border-bottom: 2px solid #1F4E79;
    padding-bottom: 8px;
    margin-bottom: 10px;
  }
  .as-header img {
    height: 64px;
    max-height: 72px;
    width: auto;
    object-fit: contain;
    background: transparent;
  }
  .as-header h2 {
    color: #1F4E79;
    font-size: 15px;
    letter-spacing: 1.1px;
    margin: 4px 0 0;
    font-weight: 800;
    text-transform: uppercase;
  }
  .as-header p {
    color: #555;
    font-size: 10px;
    font-weight: 600;
    margin: 2px 0 0;
  }
  .as-sec {
    background: #1F4E79;
    color: #ffffff;
    font-weight: 700;
    font-size: 10px;
    padding: 4px 8px;
    margin: 8px 0 0;
    text-transform: uppercase;
    letter-spacing: 0.5px;
  }
  .as-grid {
    display: grid;
    gap: 0;
    border: 1px solid #1F4E79;
    border-top: none;
  }
  .g2 { grid-template-columns: 1fr 1fr; }
  .g3 { grid-template-columns: 1fr 1fr 1fr; }
  .g4 { grid-template-columns: 1fr 1fr 1fr 1fr; }
  .g6 { grid-template-columns: repeat(6, 1fr); }
  .as-field {
    display: flex;
    flex-direction: column;
    border-right: 1px solid #bcd;
    border-bottom: 1px solid #bcd;
    padding: 0;
  }
  .as-field:last-child {
    border-right: none;
  }
  .as-field label {
    background: #D6E3F0;
    font-weight: 700;
    font-size: 8.5px;
    padding: 2.5px 6px;
    color: #1a3a5c;
    text-transform: uppercase;
    letter-spacing: 0.3px;
  }
  .as-field .val {
    padding: 4px 6px;
    min-height: 20px;
    white-space: pre-wrap;
    font-weight: 600;
  }
  .as-block-label {
    background: #2E75B6;
    color: #ffffff;
    font-size: 9.5px;
    font-weight: 700;
    text-transform: uppercase;
    padding: 3px 8px;
    margin-top: 6px;
    letter-spacing: 0.4px;
  }
  .as-block-body {
    border: 1px solid #1F4E79;
    border-top: none;
    padding: 6px 8px;
    min-height: 38px;
    white-space: pre-wrap;
    line-height: 1.45;
  }
  .as-sv {
    display: grid;
    grid-template-columns: repeat(4, 1fr);
    border: 1px solid #1F4E79;
    border-top: none;
  }
  .as-firma-container {
    margin-top: 22px;
    display: flex;
    justify-content: space-around;
    text-align: center;
    break-inside: avoid;
    page-break-inside: avoid;
  }
  .as-firma-box {
    width: 250px;
    border-top: 1.5px solid #1F4E79;
    padding-top: 5px;
  }
  .as-firma-name {
    font-weight: 800;
    font-size: 11px;
    color: #0f172a;
  }
  .as-firma-meta {
    font-size: 9px;
    color: #475569;
    margin-top: 2px;
  }
  .as-footer {
    margin-top: 18px;
    padding-top: 8px;
    border-top: 1.5px solid #1F4E79;
    text-align: center;
    font-size: 9px;
    color: #475569;
    line-height: 1.4;
  }
  .as-prio {
    display: flex;
    gap: 22px;
    align-items: center;
    flex-wrap: wrap;
    background: #f8fafc;
    border: 1px solid #cbd5e1;
    border-top: none;
    padding: 8px 12px;
    font-weight: 700;
  }
`;

export function asField(label: string, value?: string | number | null, fieldKey?: string): string {
  const v = value !== undefined && value !== null && String(value).trim() !== '' ? String(value) : '—';
  const fkAttr = fieldKey ? ` data-fk="${escapeHtml(fieldKey)}"` : '';
  return `<div class="as-field"><label>${escapeHtml(label)}</label><div class="val"${fkAttr}>${escapeHtml(v)}</div></div>`;
}

export function asBlock(label: string, value?: string | number | null, blockId?: string, fieldKey?: string): string {
  const v = value !== undefined && value !== null && String(value).trim() !== '' ? String(value) : '—';
  const bId = blockId ? escapeHtml(blockId) : 'bloque_narrativo';
  const fk = fieldKey ? escapeHtml(fieldKey) : bId;
  return `<div class="as-sec" data-block="${bId}">${escapeHtml(label)}</div><div class="as-block-body editable-clinical-data" data-block="${bId}" data-fk="${fk}">${escapeHtml(v)}</div>`;
}

export function asHeader(title: string): string {
  const b = resolveActivePrintBranding();
  const inst = clinicalInstitutionService.getActiveInstitution();
  const logo = b.logoUrl || inst.logoUrl || HOSPITAL_LOGO_BASE64;
  const name = b.name || inst.name || HOSPITAL_NAME;
  const tagline = b.subtitle || inst.tagline || '';
  const topSpacer = buildConfigurableTopMarginHtml(b);
  const watermark = buildConfigurableWatermarkHtml(b);

  if (b.isPreprinted) {
    return `${watermark}${topSpacer}<div class="as-header" data-block="header_institucional" style="border-bottom-color:${escapeHtml(b.accentColor)}"><h2 style="color:${escapeHtml(b.accentColor)}">${escapeHtml(title)}</h2></div>`;
  }

  const logoImg = b.showLogo && logo ? `<img src="${logo}" alt="${escapeHtml(name)}" style="background:transparent;object-fit:contain;">` : '';
  return `${watermark}${topSpacer}<div class="as-header" data-block="header_institucional" style="border-bottom-color:${escapeHtml(b.accentColor)};text-align:${b.headerLayout === 'centered' ? 'center' : 'left'};display:${b.headerLayout === 'centered' ? 'block' : 'flex'};align-items:center;justify-content:space-between;gap:12px;">
    <div style="display:${b.headerLayout === 'centered' ? 'block' : 'flex'};align-items:center;gap:12px;">
      ${logoImg}
      <div>
        <h2 style="color:${escapeHtml(b.accentColor)}">${escapeHtml(title)}</h2>
        <p>${escapeHtml(name)}${tagline ? ` — ${escapeHtml(tagline)}` : ''}</p>
      </div>
    </div>
    ${b.clues ? `<div style="font-size:9px;color:#64748b;font-weight:700;">CLUES: ${escapeHtml(b.clues)}</div>` : ''}
  </div>`;
}

export function asFooter(): string {
  const b = resolveActivePrintBranding();
  return `<div data-block="pie_pagina">${buildConfigurableFooterHtml({ branding: b })}</div>`;
}

export function asPatientId(patient: Patient): string {
  const sexo = patient.sexo === 'M' ? 'Masculino' : patient.sexo === 'F' ? 'Femenino' : patient.sexo || '—';
  const parts = clinicalNameParts(patient);
  const apPaterno = parts.apellidoPaterno || '—';
  const apMaterno = parts.apellidoMaterno || '—';
  const nombres = parts.nombres || patient.nombre || '—';
  const cama = patient.camaLabel || patient.habitacion || (patient.isAmbulatorio ? 'Ambulatorio' : 'Hospitalización');
  const fecha = patient.fechaIngreso || new Date().toISOString().slice(0, 10);
  const hora = patient.horaRecepcion || new Date().toTimeString().slice(0, 5);

  const alergias =
    (typeof patient.historiaClinicaNom004?.alergias === 'string' && patient.historiaClinicaNom004.alergias.trim()) ||
    (typeof patient.alergias === 'string' && patient.alergias.trim()) ||
    (typeof patient.acheSwift?.data?.alergias_lista === 'string' && String(patient.acheSwift.data.alergias_lista).trim()) ||
    '';

  const tieneAlergias =
    alergias &&
    !alergias.toLowerCase().includes('negad') &&
    !alergias.toLowerCase().includes('ningun') &&
    !alergias.toLowerCase().includes('sin alergias');

  const allergyBanner = tieneAlergias
    ? `<div style="background:#fee2e2;border:1px solid #f87171;color:#991b1b;padding:3px 8px;font-size:8.5px;font-weight:800;text-transform:uppercase;margin-top:2px;" data-block="alergias_banner" data-fk="alergias">
         ALERGIAS REPORTADAS: ${escapeHtml(alergias)}
       </div>`
    : '';

  return `<div class="as-sec" data-block="identificacion_paciente">Identificación del paciente</div>
    <div class="as-grid g3" data-block="identificacion_paciente">
      ${asField('Apellido paterno', apPaterno, 'apellido_paterno')}
      ${asField('Apellido materno', apMaterno, 'apellido_materno')}
      ${asField('Nombre(s)', nombres, 'nombres')}
    </div>
    <div class="as-grid g6" data-block="identificacion_paciente">
      ${asField('Folio', displayFolio(patient), 'folio')}
      ${asField('Fecha', fecha, 'fecha')}
      ${asField('Hora', hora, 'hora')}
      ${asField('Edad', ageLabel(patient), 'edad')}
      ${asField('Sexo', sexo, 'sexo')}
      ${asField('Cama / ubicación', cama, 'cama')}
    </div>
    ${allergyBanner}`;
}

export function asVitals(patient: Patient): string {
  const sv = patient.signosVitales || {};
  const soma = parseNotaFromPatient(patient.historiaClinicaNom004).somatometria || {};
  return `<div class="as-sec" data-block="signos_vitales">Signos vitales y somatometría</div>
    <div class="as-sv" data-block="signos_vitales">
      ${asField('Peso', soma.peso ? `${soma.peso} kg` : sv.peso ? `${sv.peso} kg` : '—', 'peso')}
      ${asField('Talla', soma.talla ? `${soma.talla} cm` : sv.talla ? `${sv.talla} cm` : '—', 'talla')}
      ${asField('IMC', soma.imc ? String(soma.imc) : '—', 'imc')}
      ${asField('T/A', sv.ta ? `${sv.ta} mmHg` : '—', 'pa')}
      ${asField('FC', sv.fc ? `${sv.fc} lpm` : '—', 'fc')}
      ${asField('FR', sv.fr ? `${sv.fr} rpm` : '—', 'fr')}
      ${asField('Temp', sv.temp ? `${sv.temp} °C` : '—', 'temp')}
      ${asField('SpO2', sv.satO2 ? `${sv.satO2} %` : '—', 'sato2')}
    </div>`;
}

export function asPhysicianSignature(
  profile?: PrintPhysicianProfile | { nombre?: string; cedulaProfesional?: string; especialidad?: string } | null,
  label = '',
): string {
  const nombre = (profile?.nombre || '').trim();
  if (!nombre) return '';
  const cedula = profile?.cedulaProfesional?.trim() ? `Cédula Profesional: ${escapeHtml(profile.cedulaProfesional.trim())}` : '';
  const espRaw = (profile?.especialidad || '').trim();
  const esp = espRaw && !/^m[eé]dic[oa]\s+general(?:\s*\/\s*urgencias)?$/i.test(espRaw) && !/^medicina\s+general(?:\s*\/\s*urgencias)?$/i.test(espRaw)
    ? escapeHtml(espRaw)
    : '';

  return `<div class="as-firma-container" data-block="firmas_medicas">
    <div class="as-firma-box" data-block="firma_box_1">
      <div class="as-firma-name" data-fk="firma_nombre">${escapeHtml(nombre)}</div>
      ${cedula ? `<div class="as-firma-meta" data-fk="firma_cedula">${cedula}</div>` : ''}
      ${esp ? `<div class="as-firma-meta" data-fk="firma_especialidad">${esp}</div>` : ''}
      ${label ? `<div class="as-firma-meta" data-fk="firma_rol" style="font-size:8px;color:#94a3b8;margin-top:3px;">${escapeHtml(label)}</div>` : ''}
    </div>
  </div>`;
}

export function openAsDocWin(
  title: string,
  body: string,
  options?: { patientId?: string; docType?: string; institutionId?: string; createdAt?: number },
): Window | null {
  const inst = clinicalInstitutionService.getActiveInstitution();
  const instId = options?.institutionId || inst.id || 'mediswift-flagship';
  const pid = options?.patientId || '';
  const dt = options?.docType || 'general';
  const rawCreated = options?.createdAt;
  let createdAtMs = Date.now();
  if (typeof rawCreated === 'number' && !isNaN(rawCreated) && rawCreated > 1577836800000) {
    createdAtMs = rawCreated;
  } else if (typeof rawCreated === 'string' && (rawCreated as string).trim() && !/^\d{1,9}$/.test((rawCreated as string).trim())) {
    const parsed = new Date(rawCreated as string).getTime();
    if (!isNaN(parsed) && parsed > 1577836800000) {
      createdAtMs = parsed;
    }
  }

  const html = `<!DOCTYPE html>
<html lang="es">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${escapeHtml(title)}</title>
  <style>
    ${AS_PRINT_CSS}
    .editing-active [data-fk],
    .editing-active .editable-clinical-data {
      outline: 1.5px dashed #0284c7 !important;
      background-color: rgba(2, 132, 199, 0.07) !important;
      border-radius: 3px !important;
      cursor: text !important;
      min-height: 18px;
      padding: 2px 5px !important;
      transition: all 0.15s ease;
    }
    .editing-active [data-fk]:focus,
    .editing-active .editable-clinical-data:focus {
      outline: 2px solid #0284c7 !important;
      background-color: rgba(2, 132, 199, 0.14) !important;
      box-shadow: 0 0 0 2px rgba(2, 132, 199, 0.2) !important;
    }
    .as-intercalated-note {
      margin: 10px 0;
      padding: 8px 12px;
      background: #fffbeb;
      border-left: 3.5px solid #f59e0b;
      border-radius: 2px;
      font-size: 10px;
      line-height: 1.4;
      color: #78350f;
    }
    .as-intercalated-note .note-header {
      font-weight: 800;
      font-size: 8.5px;
      text-transform: uppercase;
      letter-spacing: 0.4px;
      margin-bottom: 3px;
      color: #b45309;
      display: flex;
      align-items: center;
      justify-content: space-between;
    }
    .as-intercalated-note .note-content {
      color: #451a03;
      white-space: pre-wrap;
      word-break: break-word;
    }
    .force-page-break {
      break-before: page !important;
      page-break-before: always !important;
    }
    .print-overlay-subbar {
      display: none;
      align-items: center;
      justify-content: space-between;
      gap: 10px;
      padding-top: 8px;
      margin-top: 8px;
      border-top: 1px solid #334155;
      font-size: 11px;
    }
    .editing-active .print-overlay-subbar {
      display: flex;
    }
    @media print {
      .print-toolbar-container, .print-alert-box, .no-print {
        display: none !important;
      }
      .editing-active [data-fk],
      .editing-active .editable-clinical-data {
        outline: none !important;
        background: transparent !important;
        padding: 0 !important;
        box-shadow: none !important;
      }
    }
  </style>
</head>
<body>
  <div class="no-print print-toolbar-container" style="position:sticky;top:0;z-index:9999;background:#0f172a;color:#f8fafc;padding:10px 16px;margin-bottom:14px;border-radius:8px;box-shadow:0 4px 12px rgba(0,0,0,0.25);font-family:-apple-system,BlinkMacSystemFont,sans-serif;">
    <div style="display:flex;align-items:center;justify-content:space-between;gap:12px;">
      <div style="display:flex;align-items:center;gap:8px;min-width:0;">
        <span style="background:#0284c7;color:#fff;font-size:10px;font-weight:800;padding:3px 8px;border-radius:4px;text-transform:uppercase;letter-spacing:.5px;">Documento Oficial</span>
        <strong style="font-size:12.5px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${escapeHtml(title)}</strong>
      </div>
      <div style="display:flex;align-items:center;gap:8px;flex-shrink:0;">
        <div id="nom004TimerContainer" style="display:flex;align-items:center;gap:6px;background:#1e293b;border:1px solid #334155;padding:4px 9px;border-radius:6px;font-size:11px;font-family:monospace;">
          <span style="color:#94a3b8;">Tiempo de edición:</span>
          <span id="countdownTimer" style="color:#38bdf8;font-weight:800;">30:00</span>
        </div>
        <button type="button" id="toggleEditBtn" onclick="toggleDocumentEditing()" style="background:#1e293b;color:#38bdf8;border:1px solid #38bdf8;padding:6px 12px;border-radius:6px;font-size:12px;font-weight:700;cursor:pointer;">
          Desbloquear y Editar
        </button>
        <button type="button" onclick="window.print()" style="background:#0ea5e9;color:#fff;border:none;padding:6px 14px;border-radius:6px;font-size:12px;font-weight:800;cursor:pointer;display:inline-flex;align-items:center;gap:6px;">
          Imprimir
        </button>
        <button type="button" onclick="window.close()" style="background:#334155;color:#e2e8f0;border:none;padding:6px 11px;border-radius:6px;font-size:12px;font-weight:600;cursor:pointer;">
          Cerrar
        </button>
      </div>
    </div>
    <div class="print-overlay-subbar">
      <div style="display:flex;align-items:center;gap:8px;">
        <span style="color:#94a3b8;font-weight:700;">Ajustes del documento:</span>
        <button type="button" onclick="insertIntercalatedNotePrompt()" style="background:#1e293b;color:#94a3b8;border:1px solid #475569;border-radius:4px;padding:3px 8px;font-size:11px;cursor:pointer;font-weight:600;">+ Nota aclaratoria</button>
        <button type="button" onclick="toggleBlockPageBreakPrompt()" style="background:#1e293b;color:#94a3b8;border:1px solid #475569;border-radius:4px;padding:3px 8px;font-size:11px;cursor:pointer;font-weight:600;">Salto de Página</button>
      </div>
      <div style="display:flex;align-items:center;gap:8px;">
        <label style="color:#94a3b8;font-weight:600;">Plantilla:</label>
        <select id="templatePresetSelect" onchange="applyTemplatePreset(this.value)" style="background:#1e293b;color:#f8fafc;border:1px solid #475569;border-radius:4px;padding:2px 6px;font-size:11px;font-weight:600;">
          <option value="editorial" selected>Editorial Clínico (EGM)</option>
          <option value="clasico">Clásico Hospitalario</option>
          <option value="compacto">Ejecutivo Compacto (1 Pág)</option>
        </select>
      </div>
      <div style="display:flex;align-items:center;gap:8px;">
        <label style="color:#94a3b8;font-weight:600;">Margen Carta:</label>
        <select id="marginPresetSelect" onchange="applyMarginPreset(this.value)" style="background:#1e293b;color:#f8fafc;border:1px solid #475569;border-radius:4px;padding:2px 6px;font-size:11px;font-weight:600;">
          <option value="normal" selected>Normal (12 mm)</option>
          <option value="compact">Compacto (8 mm)</option>
          <option value="narrow">Estrecho (5 mm)</option>
        </select>
      </div>
    </div>
  </div>

  <div id="saveAlert" style="display:none;background:#ecfdf5;border:1px solid #10b981;color:#065f46;padding:8px 14px;border-radius:6px;font-size:11.5px;font-weight:700;margin-bottom:12px;" class="no-print">
    Guardado.
  </div>

  <div class="doc-container">
    ${body}
  </div>

  <script>
    var isEditing = false;
    var docTimestamp = ${createdAtMs};
    var GRACE_PERIOD_MS = 30 * 60 * 1000;
    var patientId = '${escapeHtml(pid)}';
    var docType = '${escapeHtml(dt)}';
    var instId = '${escapeHtml(instId)}';
    var pageBreaksList = [];
    var intercalatedNotesList = [];
    var activeMargin = 'normal';

    function updateGraceTimer() {
      var elapsed = Date.now() - docTimestamp;
      var remaining = GRACE_PERIOD_MS - elapsed;
      var timerEl = document.getElementById('countdownTimer');
      var timerContainer = document.getElementById('nom004TimerContainer');
      var editBtn = document.getElementById('toggleEditBtn');

      if (remaining <= 0) {
        if (timerEl) timerEl.innerText = '00:00 (Sellado)';
        if (timerContainer) {
          timerContainer.style.background = '#450a0a';
          timerContainer.style.borderColor = '#ef4444';
          timerContainer.innerHTML = '<span style="color:#fca5a5;font-weight:700;">Sellado (>30 min)</span>';
        }
        if (editBtn) {
          editBtn.disabled = true;
          editBtn.style.opacity = '0.5';
          editBtn.style.cursor = 'not-allowed';
          editBtn.innerHTML = 'Sellado (>30m)';
        }
        if (isEditing) toggleDocumentEditing(true);
        return false;
      }

      var mins = Math.floor(remaining / 60000);
      var secs = Math.floor((remaining % 60000) / 1000);
      if (timerEl) timerEl.innerText = (mins < 10 ? '0' : '') + mins + ':' + (secs < 10 ? '0' : '') + secs;
      return true;
    }
    setInterval(updateGraceTimer, 1000);
    setTimeout(updateGraceTimer, 10);

    function applyTemplatePreset(preset) {
      preset = preset || 'editorial';
      document.body.classList.remove('tpl-clasico', 'tpl-editorial', 'tpl-compacto');
      document.body.classList.add('tpl-' + preset);
      try {
        localStorage.setItem('ache_preferred_print_template', preset);
      } catch(e) {}
    }

    function initPrintSuite() {
      var preferredTemplate = 'editorial';
      try {
        preferredTemplate = localStorage.getItem('ache_preferred_print_template') || 'editorial';
      } catch(e) {}
      applyTemplatePreset(preferredTemplate);
      var tplSelect = document.getElementById('templatePresetSelect');
      if (tplSelect) tplSelect.value = preferredTemplate;
      applyMarginPreset('normal');
    }
    setTimeout(initPrintSuite, 20);

    function toggleDocumentEditing(forceLock) {
      var canEdit = updateGraceTimer();
      var editBtn = document.getElementById('toggleEditBtn');
      if (forceLock || isEditing) {
        isEditing = false;
        document.body.classList.remove('editing-active');
        document.querySelectorAll('[data-fk], .editable-clinical-data, .as-block-body[data-block]').forEach(function(el) {
          el.contentEditable = 'false';
        });
        if (editBtn) {
          editBtn.innerHTML = 'Desbloquear y Editar';
          editBtn.style.background = '#1e293b';
          editBtn.style.color = '#38bdf8';
        }
        if (!forceLock) saveEditedContent();
      } else {
        if (!canEdit) {
          alert('Tiempo de edición concluido (30 min).');
          return;
        }
        isEditing = true;
        document.body.classList.add('editing-active');
        document.querySelectorAll('[data-fk], .editable-clinical-data, .as-block-body[data-block]').forEach(function(el) {
          el.contentEditable = 'true';
        });
        if (editBtn) {
          editBtn.innerHTML = 'Guardar';
          editBtn.style.background = '#059669';
          editBtn.style.color = '#ffffff';
        }
      }
    }

    function applyMarginPreset(preset) {
      activeMargin = preset || 'normal';
      var marginCss = '10mm 12mm 12mm 12mm';
      var docContainer = document.querySelector('.doc-container');
      if (preset === 'compact') {
        marginCss = '6mm 8mm 8mm 8mm';
        if (docContainer) docContainer.style.padding = '12px 16px';
      } else if (preset === 'narrow') {
        marginCss = '4mm 5mm 5mm 5mm';
        if (docContainer) docContainer.style.padding = '6px 10px';
      } else {
        if (docContainer) docContainer.style.padding = '18px 24px';
      }
      var styleEl = document.getElementById('dynamicPageMarginStyle');
      if (!styleEl) {
        styleEl = document.createElement('style');
        styleEl.id = 'dynamicPageMarginStyle';
        document.head.appendChild(styleEl);
      }
      styleEl.textContent = '@media print { @page { size: letter portrait; margin: ' + marginCss + ' !important; } }';
    }

    function insertIntercalatedNotePrompt() {
      var text = prompt('Escriba la nota aclaratoria:');
      if (!text || !text.trim()) return;
      var cleanText = text.trim();
      var nowIso = new Date().toISOString();
      var nid = 'note_' + Date.now();
      intercalatedNotesList.push({ id: nid, text: cleanText, createdAt: nowIso, afterFieldId: 'general' });

      var div = document.createElement('div');
      div.className = 'as-intercalated-note';
      div.setAttribute('data-note-id', nid);
      div.innerHTML = '<div class="note-header"><span>Nota aclaratoria</span><div style="display:flex;align-items:center;gap:8px;"><span>' + nowIso.slice(0, 16).replace('T', ' ') + '</span><button type="button" class="btn-del-note no-print" onclick="deleteIntercalatedNote(\\'' + nid + '\\')" style="background:#fee2e2;color:#991b1b;border:1px solid #f87171;border-radius:3px;font-size:9px;padding:1px 6px;cursor:pointer;font-weight:700;">Eliminar</button></div></div><div class="note-content" contenteditable="true">' + cleanText + '</div>';
      var firmaBox = document.querySelector('.as-firma-container') || document.querySelector('.as-signatures');
      if (firmaBox && firmaBox.parentNode) firmaBox.parentNode.insertBefore(div, firmaBox);
      else {
        var dc = document.querySelector('.doc-container') || document.body;
        dc.appendChild(div);
      }
    }

    function deleteIntercalatedNote(nid) {
      var el = document.querySelector('.as-intercalated-note[data-note-id="' + nid + '"]');
      if (el) el.remove();
      intercalatedNotesList = intercalatedNotesList.filter(function(n) { return n.id !== nid; });
    }

    function toggleBlockPageBreakPrompt() {
      var blocks = Array.from(document.querySelectorAll('.as-sec[data-block]'));
      if (!blocks.length) return;
      var listNames = blocks.map(function(b, idx) { return (idx + 1) + '. ' + (b.innerText || b.getAttribute('data-block')); }).join('\\n');
      var chosen = prompt('Seleccione la sección antes de la cual forzar Salto de Página:\\n' + listNames);
      var num = parseInt(chosen, 10);
      if (isNaN(num) || num < 1 || num > blocks.length) return;
      var target = blocks[num - 1];
      var bId = target.getAttribute('data-block');
      target.classList.toggle('force-page-break');
      if (target.classList.contains('force-page-break')) {
        if (pageBreaksList.indexOf(bId) === -1) pageBreaksList.push(bId);
      } else {
        pageBreaksList = pageBreaksList.filter(function(id) { return id !== bId; });
      }
    }

    function saveEditedContent() {
      var valuesUpdates = {};
      var provenanceUpdates = {};
      var blockEdits = {};
      var nowIso = new Date().toISOString();

      // Sellar notas aclaratorias eliminando botones de borrado para registro inmutable (append-only)
      document.querySelectorAll('.btn-del-note').forEach(function(b) { b.remove(); });
      document.querySelectorAll('.as-intercalated-note .note-content').forEach(function(nc) { nc.contentEditable = 'false'; });

      document.querySelectorAll('[data-fk], .editable-clinical-data').forEach(function(el) {
        var fk = el.getAttribute('data-fk') || el.getAttribute('data-field-key') || el.id;
        if (fk) {
          var val = el.innerText || el.textContent || '';
          valuesUpdates[fk] = val.trim();
          provenanceUpdates[fk] = { src: 'final_edit', at: nowIso, reason: 'Edición post-llenado oficial' };
        }
      });

      document.querySelectorAll('.as-block-body[data-block]').forEach(function(el) {
        var bId = el.getAttribute('data-block');
        if (bId) {
          blockEdits[bId] = [{ fieldId: bId, action: 'replace', text: (el.innerText || '').trim(), at: nowIso, byUid: '', byName: 'Médico Editor' }];
        }
      });

      var sectionOrder = [];
      document.querySelectorAll('.as-sec[data-block]').forEach(function(s) {
        var bid = s.getAttribute('data-block');
        if (bid) sectionOrder.push(bid);
      });

      var overlayData = {
        blockEdits: blockEdits,
        intercalatedNotes: intercalatedNotesList,
        sectionOrder: sectionOrder,
        marginPreset: activeMargin,
        pageBreaks: pageBreaksList
      };

      try {
        if (window.opener && typeof window.opener.recibirEdicionImpresion === 'function') {
          window.opener.recibirEdicionImpresion({
            patientId: patientId,
            docType: docType,
            values: valuesUpdates,
            provenance: provenanceUpdates,
            overlay: overlayData,
            payload: valuesUpdates,
            editedAt: nowIso
          });
        }
      } catch (e) {}

      try {
        if ('BroadcastChannel' in window) {
          var channelName = 'ms:v2:' + instId + ':ache_swift_mediswift_bridge';
          var bc = new BroadcastChannel(channelName);
          bc.postMessage({
            type: 'MEDISWIFT_FINAL_EDIT_DOCUMENT',
            institutionId: instId,
            patientId: patientId,
            docType: docType,
            values: valuesUpdates,
            provenance: provenanceUpdates,
            overlay: overlayData,
            payload: valuesUpdates,
            clinicId: instId,
            timestamp: Date.now()
          });
        }
      } catch (e) {}

      var alertEl = document.getElementById('saveAlert');
      if (alertEl) {
        alertEl.style.display = 'block';
        setTimeout(function() { alertEl.style.display = 'none'; }, 4000);
      }
    }
  </script>
</body>
</html>`;
  return openHtmlInPrintWindow(html, { title, width: 880, height: 1100 });
}

export function printAcheMirror(
  patient: Patient,
  templateId: string,
  vals: Record<string, string>,
  profile?: PrintPhysicianProfile | { nombre?: string; cedulaProfesional?: string; especialidad?: string } | null,
): boolean {
  const nota = notaFromPatient(patient);
  const med = asPhysicianSignature(profile);

  // 1. SOLICITUD DE LABORATORIO CLÍNICO
  if (templateId === 'sol_lab') {
    const prio = (vals.prioridad || 'Rutina / Ordinaria').toUpperCase();
    openAsDocWin(
      'Solicitud de Laboratorio Clínico',
      `${asHeader('Solicitud Oficial de Laboratorio Clínico')}
       ${asPatientId(patient)}
       ${asVitals(patient)}
       <div class="as-sec">1. Prioridad e indicaciones de muestra</div>
       <div class="as-grid g2">
         ${asField('Prioridad de atención', prio)}
         ${asField('Indicaciones para la toma', vals.indicacionesMuestra || 'Ayuno mínimo de 8 horas. Muestra matutina requerida.')}
       </div>
       <div class="as-sec">2. Estudios de laboratorio solicitados</div>
       <div class="as-block-body" style="min-height:75px;font-size:11px;font-weight:700;color:#0f172a;">${escapeHtml(vals.estudios || patient.solicitudes?.lab || 'Estudios de Laboratorio de Rutina')}</div>
       <div class="as-sec">3. Diagnóstico presuntivo / justificación clínica</div>
       <div class="as-block-body">${escapeHtml(vals.diagnostico || dx(patient) || 'Estudio integral')}</div>
       <div class="as-sec">4. Observaciones y notas clínicas</div>
       <div class="as-block-body" style="min-height:30px;">${escapeHtml(vals.notas || patient.solicitudes?.labNotas || 'Sin observaciones adicionales.')}</div>
       ${med}
       ${asFooter()}`,
    );
    return true;
  }

  // 2. SOLICITUD DE IMAGENOLOGÍA Y GABINETE
  if (templateId === 'sol_imagen') {
    const prio = (vals.prioridad || 'Rutina / Ordinaria').toUpperCase();
    openAsDocWin(
      'Solicitud de Imagenología y Gabinete',
      `${asHeader('Solicitud Oficial de Imagenología y Gabinete')}
       ${asPatientId(patient)}
       ${asVitals(patient)}
       <div class="as-sec">1. Prioridad y preparación requerida</div>
       <div class="as-grid g2">
         ${asField('Prioridad de atención', prio)}
         ${asField('Preparación del paciente', vals.indicacionesPreparacion || 'Presentarse con preparación correspondiente según estudio.')}
       </div>
       <div class="as-sec">2. Estudios de gabinete solicitados</div>
       <div class="as-block-body" style="min-height:70px;font-size:11px;font-weight:700;color:#0f172a;">${escapeHtml(vals.estudios || patient.solicitudes?.imaging || 'Estudios de Gabinete')}</div>
       <div class="as-sec">3. Región anatómica de interés y proyecciones</div>
       <div class="as-block-body">${escapeHtml(vals.regionAnatomica || 'Según indicación clínica')}</div>
       <div class="as-sec">4. Diagnóstico presuntivo / justificación clínica</div>
       <div class="as-block-body">${escapeHtml(vals.diagnosticoPresuntivo || dx(patient) || 'Estudio integral')}</div>
       <div class="as-sec">5. Observaciones clínicas</div>
       <div class="as-block-body" style="min-height:30px;">${escapeHtml(vals.notas || patient.solicitudes?.imagingNotas || 'Sin observaciones adicionales.')}</div>
       ${med}
       ${asFooter()}`,
    );
    return true;
  }

  // 3. HOJA DE INDICACIONES MÉDICAS
  if (templateId === 'sol_indicaciones') {
    const medList = vals.medicamentos || (typeof patient.receta === 'string' ? patient.receta : '') || 'Continuar esquema prescrito.';
    openAsDocWin(
      'Hoja de Indicaciones Médicas',
      `${asHeader('Hoja Oficial de Indicaciones Médicas')}
       ${asPatientId(patient)}
       ${asVitals(patient)}
       <div class="as-sec">1. Diagnóstico actual</div>
       <div class="as-block-body">${escapeHtml(vals.diagnostico || dx(patient) || 'Atención médica integral')}</div>
       <div class="as-sec">2. Régimen nutricional y actividad</div>
       <div class="as-grid g2">
         ${asField('Dieta / vía oral', vals.dieta || 'Normal / según tolerancia (evaluar restricciones)')}
         ${asField('Actividad / reposo', vals.actividad || 'Reposo relativo en cama')}
       </div>
       <div class="as-sec">3. Soluciones parenterales e infusión</div>
       <div class="as-block-body">${escapeHtml(vals.solucionesIV || 'Vía venosa permeable según requerimientos.')}</div>
       <div class="as-sec">4. Medicamentos y prescripción hospitalaria</div>
       <div class="as-block-body" style="min-height:60px;font-size:11px;font-weight:700;">${escapeHtml(medList)}</div>
       <div class="as-sec">5. Cuidados generales de enfermería y monitorización</div>
       <div class="as-block-body">${escapeHtml(vals.cuidadosEnfermeria || 'Monitorización de signos vitales por turno, vigilar datos de alarma.')}</div>
       <div class="as-sec">6. Otras indicaciones y eventualidades</div>
       <div class="as-block-body" style="min-height:30px;">${escapeHtml(vals.otrasIndicaciones || 'Reportar cualquier eventualidad o cambio en el estado del paciente.')}</div>
       ${med}
       ${asFooter()}`,
    );
    return true;
  }

  // 4. SOLICITUD DE INTERCONSULTA
  if (templateId === 'sol_interconsulta') {
    const prio = (vals.prioridadConsulta || 'URGENTE').toUpperCase();
    openAsDocWin(
      'Solicitud formal de interconsulta',
      `${asHeader('Solicitud Oficial de Interconsulta Médica')}
       ${asPatientId(patient)}
       <div class="as-sec">1. Datos generales de la solicitud</div>
       <div class="as-grid g2">
         ${asField('Servicio solicitante', vals.servicioSolicitante || 'Urgencias / Medicina Interna')}
         ${asField('Servicio consultado', vals.servicioConsultado || patient.solicitudes?.especialidad || 'Especialidad')}
       </div>
       <div class="as-grid g2">
         ${asField('Fecha de solicitud', vals.fechaSolicitud || new Date().toISOString().slice(0, 10))}
         ${asField('Diagnóstico presuntivo / CIE-10', vals.diagnosticoPresuntivo || vals.motivoInterconsulta || dx(patient) || '—')}
       </div>
       <div class="as-sec">2. Motivo por el que el paciente requiere la interconsulta</div>
       <div class="as-block-body">${escapeHtml(vals.resumenClinico || nota.padecimientoActual || 'Se solicita valoración para coadyuvancia en diagnóstico y tratamiento.')}</div>
       <div class="as-sec">3. Prioridad de la consulta</div>
       <div class="as-prio">Tipo de consulta requerida: <span style="color:${prio.includes('URG') ? '#b91c1c' : '#0284c7'}; font-weight:800;">${prio === 'PROGRAMADA' ? 'Programada' : 'Urgente'}</span></div>
       <div class="as-sec">4. Pregunta o conducta específica solicitada</div>
       <div class="as-block-body" style="min-height:30px;">${escapeHtml(vals.preguntaConsulta || '¿Se sugiere ajuste farmacológico o conducta complementaria?')}</div>
       <div class="as-sec">5. Médico solicitante</div>
       <div class="as-grid g2">
         ${asField('Médico', profile?.nombre || vals.servicioSolicitante || '—')}
         ${asField('Cédula', profile?.cedulaProfesional || '—')}
       </div>
       <div class="as-sec">6. Reservado para programación y atención de interconsulta</div>
       <div class="as-grid g2">
         ${asField('Se programa para el día', vals.progDia || '—')}
         ${asField('Hora', vals.progHora || '—')}
         ${asField('Médico que atenderá', vals.medicoAtiende || '—')}
         ${asField('Programó', vals.personaProgramo || '—')}
       </div>
       ${med}
       ${asFooter()}`,
    );
    return true;
  }

  // 5. CONSENTIMIENTO INFORMADO (NOM-004-SSA3-2012)
  if (templateId === 'sol_consentimiento') {
    const procedimiento = vals.procedimiento || 'Atención médica integral, procedimientos diagnósticos y terapéuticos hospitalarios';
    const respNombre = vals.nombreResponsable || patient.nombre;
    openAsDocWin(
      'Consentimiento Informado ',
      `${asHeader('Consentimiento Informado')}
       ${asPatientId(patient)}
       <div class="as-sec">1. Acto o procedimiento médico-quirúrgico autorizado</div>
       <div class="as-block-body" style="font-weight:700;font-size:11px;color:#0f172a;">${escapeHtml(procedimiento)}</div>
       <div class="as-sec">2. Descripción de objetivos y alcances del procedimiento</div>
       <div class="as-block-body">${escapeHtml(vals.descripcion || 'Se realizarán procedimientos clínicos, toma de muestras de laboratorio, estudios de gabinete y administración de medicamentos requeridos para el restablecimiento de su salud.')}</div>
       <div class="as-sec">3. Riesgos inherentes, molestias y posibles complicaciones</div>
       <div class="as-block-body">${escapeHtml(vals.riesgos || 'Reacciones secundarias a fármacos, hematomas en sitios de punción venosa, alergias no conocidas previamente y contingencias clínicas inherentes al procedimiento.')}</div>
       <div class="as-sec">4. Beneficios esperados y alternativas de tratamiento</div>
       <div class="as-grid g2">
         ${asField('Beneficios esperados', vals.beneficios || 'Estabilización de cuadro clínico, diagnóstico de certeza y mejoría de la salud.')}
         ${asField('Alternativas de manejo', vals.alternativas || 'Manejo ambulatorio o traslado a otra unidad si el paciente así lo decide.')}
       </div>
       <div class="as-sec">5. Declaración de otorgamiento libre e informado</div>
       <div class="as-block-body" style="font-size:9.5px;line-height:1.45;background:#f8fafc;padding:8px 10px;">
         Declaro que he recibido explicación clara, suficiente y comprensible sobre la naturaleza del procedimiento propuesto, sus objetivos, riesgos y beneficios. He formulado las preguntas necesarias y mis dudas han sido aclaradas a entera satisfacción. En pleno uso de mis facultades y en forma libre, otorgo mi pleno consentimiento. Autorizo expresamente la atención de contingencias o urgencias derivadas.
       </div>
       <div class="as-firma-container" style="margin-top:20px;display:grid;grid-template-columns:1fr 1fr;gap:20px;">
         <div class="as-firma-box" style="width:100%;">
           <div class="as-firma-name">${escapeHtml(respNombre)}</div>
           <div class="as-firma-meta">Paciente o Representante Legal</div>
           <div class="as-firma-meta" style="font-size:8px;color:#94a3b8;">Firma de Conformidad</div>
         </div>
         <div class="as-firma-box" style="width:100%;">
           <div class="as-firma-name">${escapeHtml(profile?.nombre || '')}</div>
           ${profile?.cedulaProfesional ? `<div class="as-firma-meta">Cédula: ${escapeHtml(profile.cedulaProfesional)}</div>` : ''}
           <div class="as-firma-meta" style="font-size:8px;color:#94a3b8;">Firma y Sello del Médico</div>
         </div>
       </div>
       ${asFooter()}`,
    );
    return true;
  }

  // 6. HOJA DE ENFERMERÍA Y CUIDADOS HOSPITALARIOS
  if (templateId === 'sol_enfermeria') {
    openAsDocWin(
      'Hoja de Enfermería',
      `${asHeader('Hoja Oficial de Enfermería y Cuidados Hospitalarios')}
       ${asPatientId(patient)}
       ${asVitals(patient)}
       <div class="as-sec">1. Datos del turno y diagnóstico</div>
       <div class="as-grid g2">
         ${asField('Turno asignado', vals.turno || 'Matutino')}
         ${asField('Diagnóstico clínico', vals.diagnostico || dx(patient) || 'En estancia')}
       </div>
       <div class="as-sec">2. Cuidados generales y monitorización</div>
       <div class="as-block-body">${escapeHtml(vals.cuidadosGenerales || vals.indicacionesMedicas || 'Monitoreo de signos vitales por turno, administración de medicamentos según horario prescrito.')}</div>
       <div class="as-sec">3. Control y balance de líquidos (ingresos / egresos)</div>
       <div class="as-block-body">${escapeHtml(vals.controlLiquidos || 'Cuantificación de ingresos orales/parenterales y egresos de diuresis en cada turno.')}</div>
       <div class="as-sec">4. Notas de observación y evolución de enfermería</div>
       <div class="as-block-body" style="min-height:50px;">${escapeHtml(vals.notasObservacion || 'Paciente tranquilo, afebril, hemodinámicamente estable, tolerando esquema terapéutico.')}</div>
       <div class="as-firma-container" style="margin-top:20px;display:grid;grid-template-columns:1fr 1fr;gap:20px;">
         <div class="as-firma-box" style="width:100%;">
           <div class="as-firma-name">${escapeHtml(vals.enfermeraNombre || 'Enfermera(o) Responsable de Turno')}</div>
           <div class="as-firma-meta">Personal de Enfermería</div>
         </div>
         <div class="as-firma-box" style="width:100%;">
           <div class="as-firma-name">${escapeHtml(profile?.nombre || '')}</div>
           ${profile?.cedulaProfesional ? `<div class="as-firma-meta">Cédula: ${escapeHtml(profile.cedulaProfesional)}</div>` : ''}
           <div class="as-firma-meta" style="font-size:8px;color:#94a3b8;">Firma de Revisión</div>
         </div>
       </div>
       ${asFooter()}`,
    );
    return true;
  }

  // 7. NOTA DE EVOLUCIÓN MÉDICA (SOAP)
  if (templateId === 'nota_evolucion') {
    openAsDocWin(
      'Nota de Evolución Médica',
      `${asHeader('Nota Oficial de Evolución Médica')}
       ${asPatientId(patient)}
       ${asVitals(patient)}
       ${vals.evolucion_continua ? `
       <div class="as-sec">Evolución Clínica, Exploración, Diagnóstico y Plan Terapéutico</div>
       <div class="as-block-body" style="white-space:pre-wrap;line-height:1.6;">${escapeHtml(vals.evolucion_continua)}</div>
       ` : `
       <div class="as-sec">1. Subjetivo: evolución y cuadro clínico actual</div>
       <div class="as-block-body">${escapeHtml(vals.subjetivo || nota.padecimientoActual || 'Paciente refiere adecuada tolerancia y evolución clínica estable.')}</div>
       <div class="as-sec">2. Objetivo: exploración física y estudios complementarios</div>
       <div class="as-block-body">${escapeHtml(vals.objetivo || nota.exploracionFisica || 'Sin datos de focalización, abdomen blando, cardiopulmonar sin compromiso.')}</div>
       <div class="as-sec">3. Análisis: diagnóstico(s) y razonamiento médico</div>
       <div class="as-block-body">${escapeHtml(vals.analisis || vals.diagnostico || dx(patient) || 'Evolución favorable.')}</div>
       <div class="as-sec">4. Plan: tratamiento e indicaciones médicas</div>
       <div class="as-block-body">${escapeHtml(vals.plan || vals.tratamientoPlan || nota.tratamientoPlan || 'Continuar esquema prescrito.')}</div>
       <div class="as-sec">5. Pronóstico</div>
       <div class="as-block-body" style="min-height:24px;">${escapeHtml(vals.pronostico || nota.pronostico || 'Bueno para la vida y función.')}</div>
       `}
       ${med}
       ${asFooter()}`,
    );
    return true;
  }

  // 8. NOTA DE INGRESO / VALORACIÓN INICIAL
  if (templateId === 'nota_hc' || templateId === 'nota_ingreso') {
    const isHc = templateId === 'nota_hc';
    const motivo = isHc ? vals.motivoConsulta : vals.motivoIngreso;
    const pa = isHc ? vals.padecimientoActual : vals.resumenPadecimiento;
    const dxVal = isHc ? vals.diagnostico : vals.diagnosticoIngreso;
    const planVal = isHc ? vals.tratamientoPlan : vals.planManejo;
    openAsDocWin(
      isHc ? 'Historia Clínica' : 'Nota de Valoración Inicial / Ingreso',
      `${asHeader(isHc ? 'Historia Clínica General' : 'Nota Oficial de Valoración Inicial / Ingreso')}
       ${asPatientId(patient)}
       ${asVitals(patient)}
       <div class="as-sec">1. Motivo de consulta / ingreso</div>
       <div class="as-block-body">${escapeHtml(motivo || nota.motivoConsulta || 'Atención médica')}</div>
       <div class="as-sec">2. Padecimiento actual</div>
       <div class="as-block-body">${escapeHtml(pa || nota.padecimientoActual || 'Cuadro clínico en estudio.')}</div>
       ${
         isHc
           ? `<div class="as-sec">3. Antecedentes heredo-familiares</div><div class="as-block-body">${escapeHtml(vals.antecedentesHeredofamiliares || nota.antecedentesHeredofamiliares || 'Interrogados y negados.')}</div>
              <div class="as-sec">4. Antecedentes personales no patológicos</div><div class="as-block-body">${escapeHtml(vals.antecedentesPersonalesNoPatologicos || nota.antecedentesPersonalesNoPatologicos || 'Habitación con servicios básicos, higiene y alimentación adecuadas.')}</div>
              <div class="as-sec">5. Antecedentes personales patológicos y alergias</div><div class="as-block-body">${escapeHtml(vals.antecedentesPersonalesPatologicos || nota.antecedentesPersonalesPatologicos || 'Sin antecedentes patológicos relevantes.')}</div>
              <div class="as-sec">6. Interrogatorio por aparatos y sistemas</div><div class="as-block-body">${escapeHtml(vals.interrogatorioAparatosSistemas || nota.interrogatorioAparatosSistemas || 'Sin sintomatología agregada.')}</div>`
           : ''
       }
       <div class="as-sec">${isHc ? '7. Exploración física' : '3. Exploración física al ingreso'}</div>
       <div class="as-block-body">${escapeHtml(vals.exploracionFisica || nota.exploracionFisica || 'Paciente consciente, orientado, hidratado.')}</div>
       <div class="as-sec">${isHc ? '8. Diagnóstico(s)' : '4. Diagnóstico de ingreso'}</div>
       <div class="as-block-body">${escapeHtml(dxVal || dx(patient) || 'Por determinar')}</div>
       <div class="as-sec">${isHc ? '9. Plan terapéutico' : '5. Plan de manejo inicial'}</div>
       <div class="as-block-body">${escapeHtml(planVal || nota.tratamientoPlan || 'Esquema de tratamiento establecido.')}</div>
       <div class="as-sec">${isHc ? '10. Pronóstico' : '6. Pronóstico'}</div>
       <div class="as-block-body" style="min-height:24px;">${escapeHtml(vals.pronostico || nota.pronostico || 'Reservado a evolución.')}</div>
       ${med}
       ${asFooter()}`,
    );
    return true;
  }

  // 9. NOTA DE EGRESO Y ALTA HOSPITALARIA
  if (templateId === 'nota_egreso') {
    openAsDocWin(
      'Nota de Egreso Hospitalario',
      `${asHeader('Nota Oficial de Egreso y Alta Hospitalaria')}
       ${asPatientId(patient)}
       ${asVitals(patient)}
       <div class="as-sec">1. Datos del egreso</div>
       <div class="as-grid g2">
         ${asField('Motivo / condición al alta', vals.motivoEgreso || 'Mejoría clínica')}
         ${asField('Días de estancia hospitalaria', vals.diasEstancia || '1 día(s)')}
       </div>
       <div class="as-sec">2. Diagnóstico(s) final(es) de egreso</div>
       <div class="as-block-body">${escapeHtml(vals.diagnosticoFinal || vals.diagnosticoEgreso || dx(patient) || 'Resolución de cuadro clínico')}</div>
       <div class="as-sec">3. Resumen clínico de la estancia hospitalaria</div>
       <div class="as-block-body">${escapeHtml(vals.resumenEstancia || vals.resumenEvolucion || 'Evolución clínica satisfactoria sin complicaciones durante su estancia.')}</div>
       <div class="as-sec">4. Procedimientos realizados</div>
       <div class="as-block-body">${escapeHtml(vals.procedimientos || 'Manejo médico integral y estabilización hemodinámica.')}</div>
       <div class="as-sec">5. Medicamentos prescritos al alta</div>
       <div class="as-block-body" style="font-weight:700;">${escapeHtml(vals.medicamentosAlta || recetaText(patient, nota.tratamientoPlan) || 'Continuar esquema prescrito.')}</div>
       <div class="as-sec">6. Indicaciones generales y cuidados en casa</div>
       <div class="as-block-body">${escapeHtml(vals.recomendacionesGenerales || vals.indicacionesAlta || 'Reposo relativo en domicilio, mantener hidratación adecuada.')}</div>
       <div class="as-sec">7. Datos de alarma y cita de seguimiento</div>
       <div class="as-block-body">${escapeHtml(vals.datosAlarma || vals.citas || 'Acudir inmediatamente a urgencias ante fiebre persistente, disnea, dolor intenso o vómito incontrolable. Cita en consulta externa en 7 días.')}</div>
       ${med}
       ${asFooter()}`,
    );
    return true;
  }

  // 10. NOTA QUIRÚRGICA
  if (templateId === 'nota_quirurgica') {
    openAsDocWin(
      'Nota Quirúrgica',
      `${asHeader('Nota Oficial Quirúrgica y de Procedimientos')}
       ${asPatientId(patient)}
       ${asVitals(patient)}
       <div class="as-sec">1. Datos del procedimiento quirúrgico</div>
       <div class="as-grid g3">
         ${asField('Tipo de nota', vals.tipoNota || vals.tipo || 'Prequirúrgica / Postquirúrgica')}
         ${asField('Clasificación ASA', vals.clasificacionAsa || 'ASA II')}
         ${asField('Tipo de anestesia', vals.tipoAnestesia || 'General balanceada')}
       </div>
       <div class="as-sec">2. Procedimiento quirúrgico programado y realizado</div>
       <div class="as-block-body" style="font-weight:700;font-size:11px;">${escapeHtml(vals.procedimientoProgramado || vals.cirugiaProgramada || 'Procedimiento quirúrgico')}</div>
       <div class="as-sec">3. Diagnósticos pre y post-operatorios</div>
       <div class="as-grid g2">
         ${asField('Diagnóstico preoperatorio', vals.diagnosticoPreoperatorio || dx(patient) || '—')}
         ${asField('Diagnóstico postoperatorio', vals.diagnosticoPostoperatorio || vals.diagnosticoPreoperatorio || dx(patient) || '—')}
       </div>
       <div class="as-sec">4. Equipo quirúrgico participante</div>
       <div class="as-grid g2">
         ${asField('Cirujano(a) principal', vals.cirujano || profile?.nombre || '—')}
         ${asField('Ayudante(s) / Anestesiólogo', vals.ayudantes || vals.anestesiologo || '—')}
       </div>
       <div class="as-sec">5. Hallazgos transoperatorios y técnica</div>
       <div class="as-block-body">${escapeHtml(vals.hallazgosQuirurgicos || vals.hallazgosTransoperatorios || 'Sin incidentes ni accidentes quirúrgicos.')}</div>
       <div class="as-sec">6. Balance transoperatorio</div>
       <div class="as-grid g3">
         ${asField('Sangrado aproximado', vals.sangradoAproximado || vals.sangrado || '50 ml')}
         ${asField('Gasas y compresas', vals.gasasCompresas || 'Completas')}
         ${asField('Incidentes / accidentes', vals.incidentes || 'Ninguno')}
       </div>
       <div class="as-sec">7. Plan de manejo postquirúrgico</div>
       <div class="as-block-body">${escapeHtml(vals.planPostoperatorio || 'Vigilancia en área de recuperación, analgesia y antibioticoterapia según esquema.')}</div>
       ${med}
       ${asFooter()}`,
    );
    return true;
  }

  // 11. RECETA MÉDICA OFICIAL
  if (templateId === 'nota_receta') {
    const rxText = vals.prescripcion || recetaText(patient, nota.tratamientoPlan) || 'Prescripción médica según evolución clínica.';
    const indicaciones = vals.indicacionesGenerales || vals.indicaciones || 'Tomar medicamentos según horarios señalados con alimentos. Mantener reposo e hidratación.';
    openAsDocWin(
      'Receta Médica Oficial',
      `${asHeader('Receta Médica Oficial')}
       ${asPatientId(patient)}
       ${asVitals(patient)}
       <div class="as-sec">Prescripción médica (Rp.)</div>
       <div class="as-block-body" style="min-height:90px;font-size:11.5px;font-weight:700;line-height:1.6;color:#0f172a;">${escapeHtml(rxText)}</div>
       <div class="as-sec">Indicaciones generales y medidas higiénico-dietéticas</div>
       <div class="as-block-body">${escapeHtml(indicaciones)}</div>
       <div class="as-sec">Datos de alarma y próxima cita</div>
       <div class="as-block-body" style="min-height:30px;">${escapeHtml(vals.datosAlarma || 'Acudir de inmediato al servicio de urgencias ante cualquier signo de alarma, intolerancia a la vía oral o fiebre persistente.')}</div>
       ${med}
       ${asFooter()}`,
    );
    return true;
  }

  // 12. RESUMEN CLÍNICO OFICIAL / CONSTANCIA
  if (templateId === 'nota_resumen') {
    openAsDocWin(
      'Resumen Clínico Oficial',
      `${asHeader('Resumen Clínico Oficial')}
       ${asPatientId(patient)}
       ${asVitals(patient)}
       <div class="as-sec">Destinatario</div>
       <div class="as-block-body" style="min-height:26px;font-weight:700;">${escapeHtml(vals.destinatario || 'A QUIEN CORRESPONDA')}</div>
       <div class="as-sec">Resumen del cuadro clínico y evolución</div>
       <div class="as-block-body" style="min-height:70px;">${escapeHtml(vals.cuerpoResumen || vals.resumenClinico || nota.padecimientoActual || 'Se emite el presente resumen a petición del interesado para los fines legales o administrativos que correspondan.')}</div>
       <div class="as-sec">Diagnóstico(s) clínico(s)</div>
       <div class="as-block-body">${escapeHtml(vals.diagnostico || dx(patient) || 'Diagnóstico en seguimiento.')}</div>
       <div class="as-sec">Terapéutica empleada y días de reposo sugeridos</div>
       <div class="as-grid g2">
         ${asField('Días de reposo sugeridos', vals.diasReposo || 'Reposo relativo según indicación')}
         ${asField('Periodo de validez', vals.validez || '7 días a partir de su emisión')}
       </div>
       <div class="as-sec">Observaciones adicionales</div>
       <div class="as-block-body" style="min-height:30px;">${escapeHtml(vals.observaciones || 'Se extiende la presente constancia para los fines conducentes.')}</div>
       ${med}
       ${asFooter()}`,
    );
    return true;
  }

  // 13. EVALUACIÓN CLÍNICA DE TRIAGE
  if (templateId === 'nota_triage') {
    openAsDocWin(
      'Evaluación de Triage',
      `${asHeader('Evaluación Clínica Inicial de Triage')}
       ${asPatientId(patient)}
       ${asVitals(patient)}
       <div class="as-sec">Clasificación de gravedad de triage</div>
       <div class="as-grid g3">
         ${asField('Nivel de urgencia', vals.nivelUrgencia || patient.prioridad || 'Urgencia Calificada')}
         ${asField('Prioridad HIS', patient.prioridad || 'Nivel II / Amarillo')}
         ${asField('Área de atención asignada', vals.destinoAsignado || patient.camaLabel || 'Área de Observación / Choque')}
       </div>
       <div class="as-sec">Motivo de consulta en recepción</div>
       <div class="as-block-body">${escapeHtml(vals.motivoConsultaTriage || vals.motivoConsulta || nota.motivoConsulta || 'Atención inicial por urgencias')}</div>
       <div class="as-sec">Evaluación primaria (ABCDE)</div>
       <div class="as-block-body">${escapeHtml(vals.evaluacionPrimaria || 'Vía aérea permeable, ventilación sin compromiso, pulsos presentes, neurológico íntegro.')}</div>
       ${med}
       ${asFooter()}`,
    );
    return true;
  }

  // 14. FORMATO GENÉRICO DE EXPEDIENTE CLÍNICO
  openAsDocWin(
    vals.title || 'Documento Oficial del Expediente',
    `${asHeader(vals.title || 'Documento Oficial del Expediente')}
     ${asPatientId(patient)}
     ${asVitals(patient)}
     <div class="as-sec">Contenido del registro</div>
     <div class="as-block-body" style="min-height:80px;">${escapeHtml(vals.body || vals.content || 'Registro clínico documentado en el expediente.')}</div>
     ${med}
     ${asFooter()}`,
  );
  return true;
}

const HC_NOTA_KEYS = [
  'motivoConsulta',
  'padecimientoActual',
  'antecedentesHeredofamiliares',
  'antecedentesPersonalesNoPatologicos',
  'antecedentesPersonalesPatologicos',
  'interrogatorioAparatosSistemas',
  'exploracionFisica',
  'estudiosAuxiliares',
  'diagnostico',
  'tratamientoPlan',
] as const;

const HC_ACHE_ALIASES: Record<string, string[]> = {
  motivoConsulta: ['motivo'],
  padecimientoActual: ['padecimiento'],
  antecedentesHeredofamiliares: ['ahf_otros'],
  antecedentesPersonalesNoPatologicos: ['apnp_otros'],
  antecedentesPersonalesPatologicos: ['app_otros'],
  interrogatorioAparatosSistemas: ['dig_det'],
  estudiosAuxiliares: ['estudios'],
  diagnostico: ['dx'],
  tratamientoPlan: ['plan'],
};

const EVOL_MAP: Record<string, { nota: keyof NotaMedicaNom004; ache: string }> = {
  subjetivo: { nota: 'padecimientoActual', ache: 'ne_evolucion' },
  objetivo: { nota: 'estudiosAuxiliares', ache: 'ne_labs' },
  analisis: { nota: 'diagnostico', ache: 'ne_dx' },
  plan: { nota: 'tratamientoPlan', ache: 'ne_tratamiento' },
  pronostico: { nota: 'pronostico', ache: 'ne_pronostico' },
};

export function stripTemplateDefaults(
  templateId: string,
  vals: Record<string, string>,
): Record<string, string> {
  const dflt = ALL_CLINICAL_TEMPLATES.find((t) => t.id === templateId)?.defaultFields || {};
  const out: Record<string, string> = {};
  for (const [k, v] of Object.entries(vals)) {
    const d = (dflt[k] ?? '').trim();
    out[k] = typeof v === 'string' && d && v.trim() === d ? '' : v;
  }
  return out;
}

export function applyEditorValuesToAcheSwift(
  patient: Patient,
  nota: NotaMedicaNom004,
  templateId: string,
  valsIn: Record<string, string>,
): { patient: Patient; nota: NotaMedicaNom004 } {
  const vals = stripTemplateDefaults(templateId, valsIn);
  const outNota: NotaMedicaNom004 = { ...nota };
  const ache: Record<string, unknown> = {
    ...((patient.acheSwift?.data as Record<string, unknown> | undefined) || {}),
  };
  const setNota = (k: keyof NotaMedicaNom004, v: string) => {
    (outNota as unknown as Record<string, unknown>)[k as string] = v;
  };

  if (templateId === 'nota_evolucion') {
    for (const [field, m] of Object.entries(EVOL_MAP)) {
      if (typeof vals[field] !== 'string' || !vals[field].trim()) continue;
      setNota(m.nota, vals[field]);
      ache[m.ache] = vals[field];
    }
    if (typeof vals.pronostico === 'string' && vals.pronostico.trim()) ache.pronostico = vals.pronostico;
  } else {
    for (const k of HC_NOTA_KEYS) {
      if (typeof vals[k] !== 'string' || !vals[k].trim()) continue;
      setNota(k, vals[k]);
      for (const alias of HC_ACHE_ALIASES[k] || []) ache[alias] = vals[k];
    }
    if (typeof vals.exploracionFisica === 'string' && vals.exploracionFisica.trim()) {
      ache.ef_bloque_unico = vals.exploracionFisica;
      ache.rn_ef = vals.exploracionFisica;
    }
  }

  const outPatient: Patient = {
    ...patient,
    acheSwift: {
      rev: patient.acheSwift?.rev ?? 0,
      savedAt: patient.acheSwift?.savedAt ?? '',
      source: patient.acheSwift?.source ?? 'medi-swift',
      data: ache,
    },
  };
  return { patient: outPatient, nota: outNota };
}

/** Formatos del editor de plantillas oficiales. */
export function printOfficialByTemplateId(
  patient: Patient,
  templateId: string,
  vals: Record<string, string>,
  opts?: { profile?: UserProfile | PrintPhysicianProfile | null; nota?: ReturnType<typeof parseNotaFromPatient> },
): boolean {
  const resolvedDoc = resolveClinicalDoctor({
    patient,
    nota: opts?.nota,
    profile: (opts?.profile as UserProfile) || null,
    vals,
  });
  const physician: PrintPhysician = {
    nombre: resolvedDoc.nombre,
    cedulaProfesional: resolvedDoc.cedula !== '—' ? resolvedDoc.cedula : undefined,
    especialidad: resolvedDoc.especialidad,
  };
  const nota = opts?.nota || notaFromPatient(patient);

  switch (templateId) {
    case 'nota_hc':
    case 'nota_hc_ped':
    case 'nota_hc_rn': {
      const filled = applyEditorValuesToAcheSwift(patient, nota, templateId, vals);
      if (templateId === 'nota_hc') printAcheSwiftHistoriaClinica(filled.patient, filled.nota, opts?.profile as UserProfile);
      else if (templateId === 'nota_hc_ped') printAcheSwiftHcPed(filled.patient, filled.nota, opts?.profile as UserProfile);
      else if (templateId === 'nota_hc_rn') printAcheSwiftHcRn(filled.patient, filled.nota, opts?.profile as UserProfile);
      return true;
    }
    case 'sol_interconsulta': {
      printAcheSwiftNotaInterconsulta(patient, vals, opts?.profile as UserProfile);
      return true;
    }
    default: {
      return printAcheMirror(patient, templateId, vals, physician);
    }
  }
}

/**
 * Abre el formato oficial de impresión según el tipo de evento del expediente.
 * Todo evento se enruta hacia el formato unificado membretado de AcheSwift.
 */
export function printOfficialByEventType(
  patient: Patient,
  type: ClinicalEventType,
  opts?: {
    profile?: UserProfile | PrintPhysicianProfile | null;
    event?: ClinicalEvent;
    body?: string;
  },
): void {
  const nota = notaFromPatient(patient);
  const rawBody = (opts?.body || opts?.event?.body || '').trim();
  const parsedVals = tryParseJsonVals(rawBody);
  const inferredTpl = inferTemplateIdFromEvent(type, opts?.event?.title, parsedVals);

  const resolvedDoc = resolveClinicalDoctor({
    patient,
    nota,
    profile: (opts?.profile as UserProfile) || null,
    vals: parsedVals || undefined,
  });
  const physician: PrintPhysician = {
    nombre: resolvedDoc.nombre,
    cedulaProfesional: resolvedDoc.cedula !== '—' ? resolvedDoc.cedula : undefined,
    especialidad: resolvedDoc.especialidad,
  };

  if (parsedVals && inferredTpl) {
    const handled = printOfficialByTemplateId(patient, inferredTpl, parsedVals, {
      profile: opts?.profile,
      nota,
    });
    if (handled) return;
  }

  const body = parsedVals
    ? Object.entries(parsedVals)
        .filter(([k, v]) => !k.startsWith('__') && Boolean((v || '').trim()))
        .map(([k, v]) => `${k}: ${v}`)
        .join('\n')
    : rawBody;

  switch (type) {
    case 'historia_clinica':
      printAcheSwiftHistoriaClinica(patient, nota, opts?.profile as UserProfile);
      return;
    case 'solicitud_laboratorio':
      printAcheMirror(
        patient,
        'sol_lab',
        {
          estudios: parsedVals?.estudios || body || patient.solicitudes?.lab || '',
          diagnostico: parsedVals?.diagnostico || dx(patient),
          notas: patient.solicitudes?.labNotas || '',
          prioridad: parsedVals?.prioridad || 'Rutina / Ordinaria',
          indicacionesMuestra: parsedVals?.indicacionesMuestra || 'Ayuno mínimo de 8 horas. Muestra matutina requerida.',
        },
        physician,
      );
      return;
    case 'solicitud_radiologia':
      printAcheMirror(
        patient,
        'sol_imagen',
        {
          estudios: parsedVals?.estudios || body || patient.solicitudes?.imaging || '',
          diagnosticoPresuntivo: parsedVals?.diagnosticoPresuntivo || dx(patient),
          notas: patient.solicitudes?.imagingNotas || '',
          regionAnatomica: parsedVals?.regionAnatomica || 'Según indicación clínica',
          indicacionesPreparacion: parsedVals?.indicacionesPreparacion || 'Presentarse con preparación correspondiente según estudio.',
          prioridad: parsedVals?.prioridad || 'Rutina / Ordinaria',
        },
        physician,
      );
      return;
    case 'nota_evolucion':
      printAcheSwiftNotaEvolucion(patient, nota, opts?.profile as UserProfile, parsedVals?.subjetivo || body);
      return;
    case 'nota_ingreso_urgencias':
    case 'nota_ingreso_hospitalizacion':
      printAcheMirror(
        patient,
        'nota_ingreso',
        {
          motivoIngreso: parsedVals?.motivoIngreso || nota.motivoConsulta || 'Atención de urgencia / ingreso',
          resumenPadecimiento: parsedVals?.resumenPadecimiento || nota.padecimientoActual || body,
          exploracionFisica: parsedVals?.exploracionFisica || nota.exploracionFisica || '',
          diagnosticoIngreso: parsedVals?.diagnosticoIngreso || dx(patient),
          planManejo: parsedVals?.planManejo || nota.tratamientoPlan || '',
          pronostico: parsedVals?.pronostico || nota.pronostico || '',
        },
        physician,
      );
      return;
    case 'nota_alta':
      printAcheMirror(
        patient,
        'nota_egreso',
        {
          diagnosticoFinal: parsedVals?.diagnosticoFinal || dx(patient),
          motivoEgreso: parsedVals?.motivoEgreso || body || 'Mejoría clínica',
          resumenEstancia: parsedVals?.resumenEstancia || nota.padecimientoActual || '',
          medicamentosAlta: parsedVals?.medicamentosAlta || recetaText(patient, nota.tratamientoPlan),
          recomendacionesGenerales: parsedVals?.recomendacionesGenerales || nota.tratamientoPlan || '',
          datosAlarma: parsedVals?.datosAlarma || '',
        },
        physician,
      );
      return;
    case 'consentimiento':
      printAcheMirror(
        patient,
        'sol_consentimiento',
        {
          procedimiento: parsedVals?.procedimiento || body || 'Atención médica integral, procedimientos diagnósticos y terapéuticos',
          descripcion: parsedVals?.descripcion || '',
          riesgos: parsedVals?.riesgos || '',
          beneficios: parsedVals?.beneficios || '',
          alternativas: parsedVals?.alternativas || '',
          nombreResponsable: patient.nombre,
        },
        physician,
      );
      return;
    case 'signos':
      printAcheMirror(
        patient,
        'nota_triage',
        {
          nivelUrgencia: parsedVals?.nivelUrgencia || patient.prioridad || 'Urgencia Calificada',
          destinoAsignado: parsedVals?.destinoAsignado || patient.camaLabel || 'Observación',
          motivoConsultaTriage: parsedVals?.motivoConsultaTriage || nota.motivoConsulta || body || '',
          evaluacionPrimaria: parsedVals?.evaluacionPrimaria || '',
        },
        physician,
      );
      return;
    case 'receta':
      printAcheMirror(
        patient,
        'nota_receta',
        {
          prescripcion: parsedVals?.prescripcion || recetaText(patient, nota.tratamientoPlan) || body,
          indicacionesGenerales: parsedVals?.indicacionesGenerales || '',
        },
        physician,
      );
      return;
    default: {
      const title = opts?.event?.title || CLINICAL_EVENT_LABELS[type] || 'Documento Clínico';
      printAcheMirror(
        patient,
        'generic',
        {
          title,
          body: body || 'Documento registrado en el expediente clínico digital.',
        },
        physician,
      );
    }
  }
}
