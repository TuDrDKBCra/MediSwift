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

const ACHE_SWIFT_RN_CSS = `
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

  .sub {
    font-size: 10.5px;
    font-weight: 600;
    color: #0f766e;
    margin: -2px 0 6px 0;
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

export function printAcheSwiftHcRn(
  patient: Patient,
  notaIn?: NotaMedicaNom004,
  profile?: UserProfile | null
): void {
  const nota = notaIn || parseNotaFromPatient(patient.historiaClinicaNom004, typeof patient.notaMedica === 'string' ? patient.notaMedica : '');
  const acheData: Record<string, unknown> = {
    ...((patient.acheSwift?.data as Record<string, unknown>) || {}),
    ...((nota.acheSwiftData || {}) as Record<string, unknown>),
  };
  const sv = patient.signosVitales || {};
  const soma = nota.somatometria || {};

  const apellidoPaterno = (acheData.apellido_paterno as string) || patient.apellidoPaterno || '';
  const apellidoMaterno = (acheData.apellido_materno as string) || patient.apellidoMaterno || '';
  const nombres = (acheData.nombres as string) || patient.primerNombre || patient.nombre || '';
  const edad = (acheData.edad as string) || ageLabel(patient) || (patient.edad != null ? `${patient.edad} años` : '—');
  const genero = (acheData.genero as string) || (patient.sexo === 'M' ? 'Masculino' : patient.sexo === 'F' ? 'Femenino' : patient.sexo || '—');
  const curp = (acheData.curp as string) || patient.curp || '—';
  const alergias =
    (acheData.alergias_lista as string) ||
    (acheData.app_alergias as string) ||
    nota.alergias ||
    patient.alergias ||
    'No referido';

  const pesoAct = (acheData.peso as string) || soma.peso || (sv as { peso?: string }).peso || '—';
  const tallaAct = (acheData.talla as string) || soma.talla || (sv as { talla?: string }).talla || '—';
  const fcAct = (acheData.fc as string) || sv.fc || '—';
  const frAct = (acheData.fr as string) || sv.fr || '—';
  const tempAct = (acheData.temp as string) || sv.temp || '—';
  const sato2Act = (acheData.sato2 as string) || sv.satO2 || '—';

  const docFirmante = resolveClinicalDoctor({
    patient,
    nota,
    acheData,
    profile,
  });
  const medNombre = docFirmante.nombre || '—';
  const medCedula = docFirmante.cedula || '—';
  const medEspecialidad = docFirmante.especialidad || '—';
  const medUniversidad = docFirmante.universidad;
  const medFecha = docFirmante.fecha;
  
  const b = resolveActivePrintBranding();
  const topSpacer = buildConfigurableTopMarginHtml(b);
  const watermark = buildConfigurableWatermarkHtml(b);
  const footerHtml = buildConfigurableFooterHtml({ stampSeed: `HCRN-${displayFolio(patient)}`, branding: b });

  const html = `<!DOCTYPE html>
<html lang="es">
<head>
  <meta charset="UTF-8">
  <title>Historia Clínica RN — ${escapeHtml(patient.nombre || 'Paciente')}</title>
  <style>${ACHE_SWIFT_RN_CSS}
    :root { --blue: ${escapeHtml(b.accentColor)}; }
  </style>
</head>
<body>
  <div class="no-print" style="position:sticky;top:0;z-index:9999;background:#0f172a;color:#f8fafc;padding:10px 16px;display:flex;align-items:center;justify-content:space-between;gap:12px;margin-bottom:14px;border-radius:8px;box-shadow:0 4px 12px rgba(0,0,0,0.25);font-family:-apple-system,BlinkMacSystemFont,sans-serif;">
    <div style="display:flex;align-items:center;gap:8px;min-width:0;">
      <span style="background:#0284c7;color:#fff;font-size:10px;font-weight:800;padding:3px 8px;border-radius:4px;text-transform:uppercase;letter-spacing:.5px;">Documento Oficial</span>
      <strong style="font-size:12.5px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">Historia Clínica · Recién Nacido — ${escapeHtml(patient.nombre || 'Paciente')}</strong>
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
        <h2 style="color:var(--blue);font-size:18px;letter-spacing:2px;margin:0;font-weight:800;text-transform:uppercase;">HISTORIA CLÍNICA · RECIÉN NACIDO</h2>
        ${!b.isPreprinted ? `<div style="font-size:10px;color:#475569;font-weight:700;margin-top:2px;">${escapeHtml(b.name)}${b.clues ? ` · CLUES: ${escapeHtml(b.clues)}` : ''}</div>` : ''}
      </div>
    </div>

    <div class="sec">1. FICHA DE IDENTIFICACIÓN</div>
    <div class="grid g3">
      ${renderField('Apellido paterno', apellidoPaterno)}
      ${renderField('Apellido materno', apellidoMaterno)}
      ${renderField('Nombre(s)', nombres)}
    </div>
    <div class="grid g6">
      ${renderField('Fecha de elaboración', (acheData.fecha_hc as string) || new Date().toISOString().split('T')[0])}
      ${renderField('CURP / ID', curp)}
      ${renderField('F. nacimiento', (acheData.fnac as string) || patient.fechaNacimiento)}
      ${renderField('Edad', edad)}
      ${renderField('Sexo', genero)}
      ${renderField('Cuarto / Servicio', (acheData.servicio as string) || patient.camaLabel || patient.habitacion)}
    </div>
    <div class="grid">
      ${renderField('Alergias conocidas', alergias, true)}
    </div>

    <div class="sec">1b. DATOS DE LA MADRE</div>
    <div class="grid g3">
      ${renderField('Nombre de la madre', acheData.rn_madre_nombre)}
      ${renderField('Edad materna', acheData.rn_madre_edad)}
      ${renderField('Gesta / Para / Abortos / Cesáreas', acheData.rn_gesta)}
      ${renderField('Grupo y Rh materno', acheData.rn_madre_grupo)}
      ${renderField('Control prenatal', acheData.rn_cpn)}
      ${renderField('Patologías maternas', acheData.rn_madre_pat)}
      ${renderField('Medicamentos / exposiciones en el embarazo', acheData.rn_madre_meds, true)}
    </div>

    <div class="sec">2. DATOS DEL PARTO Y NACIMIENTO</div>
    <div class="grid g3">
      ${renderField('Fecha y hora de nacimiento', acheData.rn_fecha_nac)}
      ${renderField('Lugar del nacimiento', acheData.rn_lugar)}
      ${renderField('Tipo de parto', acheData.rn_parto)}
      ${renderField('Presentación', acheData.rn_presentacion)}
      ${renderField('Líquido amniótico', acheData.rn_la)}
      ${renderField('Edad gestacional (sem + días)', acheData.rn_eg)}
      ${renderField('Peso al nacer (g)', acheData.rn_peso)}
      ${renderField('Longitud (cm)', acheData.rn_talla)}
      ${renderField('Perímetro cefálico (cm)', acheData.rn_pc)}
      ${renderField('Clasificación peso/EG', acheData.rn_clasif)}
    </div>

    <div class="sec">3. VALORACIÓN INMEDIATA DEL RN</div>
    <div class="sub">APGAR y valoración respiratoria (Silverman-Andersen)</div>
    <div class="grid g3">
      ${renderField('APGAR 1 min', acheData.rn_apgar1)}
      ${renderField('APGAR 5 min', acheData.rn_apgar5)}
      ${renderField('APGAR 10 min (si aplica)', acheData.rn_apgar10)}
      ${renderField('Silverman-Andersen', acheData.rn_silverman)}
      ${renderField('Reanimación', acheData.rn_reanim)}
      ${renderField('Método EG clínica', acheData.rn_metodo_eg)}
      ${renderField('Observaciones de la reanimación / transición', acheData.rn_reanim_obs, true)}
    </div>

    <div class="sec">4. TAMIZAJES Y PROFILAXIS</div>
    <div class="grid g3">
      ${renderField('Vitamina K', acheData.rn_vitk)}
      ${renderField('Profilaxis oftálmica', acheData.rn_oftal)}
      ${renderField('BCG / Hep B (si aplica)', acheData.rn_vacunas_nac)}
      ${renderField('Tamiz metabólico', acheData.rn_tamiz_met)}
      ${renderField('Tamiz auditivo', acheData.rn_tamiz_aud)}
      ${renderField('Tamiz cardiaco (SpO₂)', acheData.rn_tamiz_card)}
      ${renderField('Resultados / observaciones de tamiz', acheData.rn_tamiz_obs, true)}
    </div>

    <div class="sec">5. ALIMENTACIÓN Y CUIDADOS DEL RECIÉN NACIDO</div>
    <div class="grid g2">
      ${renderField('Lactancia / alimentación', acheData.rn_lactancia)}
      ${renderField('Primera micción / meconio', acheData.rn_orina_mec)}
      ${renderField('Cuidados / alojamiento conjunto / incubadora', acheData.rn_cuidados, true)}
    </div>

    <div class="sec">6. MOTIVO DE CONSULTA</div>
    <div class="grid"><div class="field full"><div class="val">${escapeHtml((acheData.motivo as string) || nota.motivoConsulta || '—')}</div></div></div>

    <div class="sec">7. PADECIMIENTO ACTUAL</div>
    <div class="grid"><div class="field full"><div class="val">${escapeHtml((acheData.padecimiento as string) || nota.padecimientoActual || '—')}</div></div></div>

    <div class="sec">8. EXPLORACIÓN FÍSICA DEL RECIÉN NACIDO</div>
    <div class="sub">Signos vitales y somatometría actual</div>
    <div class="grid g4">
      ${renderField('Peso actual', pesoAct)}
      ${renderField('Longitud actual (cm)', tallaAct)}
      ${renderField('PC actual (cm)', acheData.rn_pc_act)}
      ${renderField('Coloración / Ictericia', acheData.rn_ictericia)}
      ${renderField('FC (lpm)', fcAct)}
      ${renderField('FR (rpm)', frAct)}
      ${renderField('Temp (°C)', tempAct)}
      ${renderField('SatO₂ (%)', sato2Act)}
    </div>
    <div class="grid">
      ${renderField('Aspecto general / tono muscular / actividad', acheData.habitus || acheData.rn_ef, true)}
      ${renderField('Cabeza, fontanelas, suturas, ojos, oídos, boca', acheData.ef_cabeza, true)}
      ${renderField('Tórax / ruidos respiratorios / ruidos cardiacos', acheData.ef_torax, true)}
      ${renderField('Abdomen / cordón umbilical', acheData.ef_abd, true)}
      ${renderField('Genitales y región anorrectal', acheData.ef_gen, true)}
      ${renderField('Caderas (Ortolani / Barlow) y extremidades', acheData.ef_ext, true)}
      ${renderField('Piel y anexos', acheData.ef_piel, true)}
      ${renderField('Neurológico / reflejos primitivos', acheData.ef_neuro, true)}
    </div>

    <div class="sec">9. ESTUDIOS DE LABORATORIO Y GABINETE</div>
    <div class="grid"><div class="field full"><div class="val">${escapeHtml((acheData.estudios as string) || nota.estudiosAuxiliares || '—')}</div></div></div>

    <div class="sec">10. DIAGNÓSTICOS O PROBLEMAS CLÍNICOS</div>
    <div class="grid"><div class="field full"><div class="val">${escapeHtml((acheData.dx as string) || nota.diagnostico || '—')}</div></div></div>

    <div class="sec">11. PRONÓSTICO</div>
    <div class="grid g2">
      ${renderField('Pronóstico para la vida y función', (acheData.pronostico as string) || nota.pronostico)}
      ${renderField('Fundamento', acheData.pronostico_fund)}
    </div>

    <div class="sec">12. PLAN DE MANEJO E INDICACIÓN TERAPÉUTICA</div>
    <div class="grid"><div class="field full"><div class="val">${escapeHtml((acheData.plan as string) || nota.tratamientoPlan || '—')}</div></div></div>

    <div class="sec">13. MÉDICO TRATANTE Y ESTABLECIMIENTO</div>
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
        ${medUniversidad ? `
        <div class="firma-field">
          <label>Universidad de egreso</label>
          <div class="val">${escapeHtml(medUniversidad)}</div>
        </div>` : ''}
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
          <label>Fecha y hora de elaboración</label>
          <div class="val">${escapeHtml(medFecha)}</div>
        </div>
        <div class="firma-field">
          <label>Establecimiento</label>
          <div class="val">${escapeHtml((acheData.med_estab as string) || b.name || HOSPITAL_NAME)}</div>
        </div>
        ${(acheData.med_clues || b.clues) ? `
        <div class="firma-field">
          <label>Clave CLUES</label>
          <div class="val">${escapeHtml((acheData.med_clues as string) || b.clues || '')}</div>
        </div>` : ''}
        <div class="firma-field">
          <label>Domicilio</label>
          <div class="val">${escapeHtml((acheData.med_dom as string) || b.address || HOSPITAL_ADDRESS)}</div>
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
    title: `Historia Clínica RN — ${patient.nombre || 'Paciente'}`,
    width: 940,
    height: 1100,
  });
}
