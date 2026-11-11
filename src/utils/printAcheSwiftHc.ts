import type { Patient } from '../types';
import type { UserProfile } from '../types/auth';
import type { NotaMedicaNom004 } from '../types/nom004';
import {
  HOSPITAL_NAME,
  HOSPITAL_ADDRESS,
  HOSPITAL_PHONE,
  HOSPITAL_LOGO_BASE64,
} from '../constants/hospitalBranding';
import { escapeHtml } from './print';
import { displayFolio } from './patientFolio';
import { ageLabel } from './patientAge';
import { clinicalNameParts } from './pdfFormHelpers';
import {
  firstClinicalText,
  firstNonEmpty,
  parseNotaHydratedFromPatient,
  mergePatientSignos,
} from './hydrateAcheSwiftSheet';
import { openHtmlInPrintWindow } from './printWindowHelper';
import { clinicalInstitutionService } from '../services/clinicalInstitutionService';
import { resolveClinicalDoctor } from './resolveClinicalDoctor';
import {
  resolveActivePrintBranding,
  buildConfigurableWatermarkHtml,
  buildConfigurableTopMarginHtml,
  buildConfigurableFooterHtml,
} from '../types/printConfig';

/**
 * Estilos CSS clonados fielmente de Ache-Swift (doc_hc)
 */
const ACHE_SWIFT_HC_CSS = `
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
    .grid, .as-grid, .row-sys, .field, .as-field, .firma-box, .as-firma-box, .prognostico-box, table, tr {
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
  .header p {
    color: #555;
    font-size: 10px;
    margin: 2px 0 0;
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
  .sub {
    background: var(--blue2);
    color: white;
    font-size: 9.5px;
    padding: 2.5px 8px;
    font-weight: 500;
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
  .g8 { grid-template-columns: repeat(8, 1fr); }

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
    letter-spacing: .2px;
    line-height: 1.2;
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

  .row-sys {
    display: flex;
    border: 1px solid var(--blue);
    border-top: none;
    border-bottom: 1px solid var(--border);
  }
  .row-sys:last-child {
    border-bottom: 1px solid var(--blue);
  }
  .row-sys .lab {
    width: 130px;
    background: var(--light);
    color: #1a3a5c;
    font-weight: 700;
    font-size: 9px;
    padding: 6px 8px;
    border-right: 1px solid var(--border);
    display: flex;
    align-items: center;
    text-transform: uppercase;
  }
  .row-sys .cont {
    flex: 1;
    display: flex;
    flex-direction: column;
  }
  .row-sys .checks {
    padding: 3px 6px;
    background: var(--yellow);
    font-size: 11px;
    border-bottom: 1px solid var(--border);
    display: flex;
    flex-wrap: wrap;
    gap: 3px 10px;
    align-items: center;
  }
  .checks label {
    margin: 0;
    white-space: nowrap;
    font-weight: 600;
    background: none !important;
    text-transform: none !important;
    display: inline-flex;
    align-items: center;
    gap: 4px;
    color: #222;
    font-size: 11px;
  }
  .row-sys .detail {
    padding: 4px 6px;
    min-height: 22px;
    font-size: 11px;
    white-space: pre-wrap;
    color: #334155;
  }

  .prognostico-box {
    display: flex;
    flex-direction: column;
    gap: 4px;
    padding: 6px 8px;
    border: 1px solid var(--blue);
    border-top: none;
    background: #fff;
  }
  .prognostico-opts {
    display: flex;
    gap: 14px;
    align-items: center;
    flex-wrap: wrap;
    font-size: 11.5px;
    font-weight: 600;
  }
  .badge-prio {
    display: inline-block;
    padding: 2px 8px;
    border-radius: 4px;
    font-weight: 700;
    font-size: 11px;
  }

  .firma-box {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 0;
    border: 1px solid var(--blue);
    border-top: none;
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
  .firma-field {
    display: flex;
    flex-direction: column;
    margin-bottom: 3px;
  }
  .firma-field label {
    font-size: 8.5px;
    font-weight: 700;
    color: #64748b;
    text-transform: uppercase;
  }
  .firma-field .val {
    font-size: 11.5px;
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

/**
 * Imprime la hoja nativa (.as-doc) igual que vistaPreviaHC de AcheSwift:
 * clona el documento en pantalla con sus estilos, sin reconstruir campos.
 */
export function printNativeAcheSwiftSheet(opts?: { rootId?: string; title?: string }): boolean {
  if (typeof document === 'undefined') return false;
  const rootId = opts?.rootId || 'print-area';
  const root = document.getElementById(rootId);
  const src = (root?.querySelector('.as-doc') as HTMLElement | null) || root;
  if (!src) return false;

  const clone = src.cloneNode(true) as HTMLElement;
  clone.removeAttribute('hidden');
  const copyControl = (origList: NodeListOf<HTMLElement>, cloneList: NodeListOf<HTMLElement>) => {
    origList.forEach((orig, i) => {
      const dest = cloneList[i];
      if (!dest) return;
      if (orig instanceof HTMLTextAreaElement && dest instanceof HTMLTextAreaElement) {
        dest.value = orig.value;
        dest.defaultValue = orig.value;
        dest.textContent = orig.value;
        const h = orig.scrollHeight || 40;
        dest.style.height = `${Math.max(h, 40)}px`;
        dest.style.minHeight = `${Math.max(h, 40)}px`;
        dest.style.maxHeight = 'none';
        dest.style.overflow = 'visible';
        dest.style.whiteSpace = 'pre-wrap';
      } else if (orig instanceof HTMLInputElement && dest instanceof HTMLInputElement) {
        if (orig.type === 'checkbox' || orig.type === 'radio') {
          dest.checked = orig.checked;
          if (orig.checked) dest.setAttribute('checked', 'checked');
          else dest.removeAttribute('checked');
        } else {
          dest.value = orig.value;
          dest.defaultValue = orig.value;
          if (orig.value) dest.setAttribute('value', orig.value);
          else dest.removeAttribute('value');
        }
      }
    });
  };
  copyControl(src.querySelectorAll('textarea'), clone.querySelectorAll('textarea'));
  copyControl(src.querySelectorAll('input'), clone.querySelectorAll('input'));

  // Limpieza de elementos interactivos indeseados (buscadores de medicamentos, CIE, botones interactivos)
  const unwantedSelectors = [
    '.no-print',
    '.no-print-dx',
    '.ache-rx-bar-quick',
    '.arb-search-box',
    '.arb-quick-input',
    '.arb-dropdown',
    '.arb-btn-drawer',
    '#ache_posology_modal',
    '#ache_farmacia_drawer',
    '#cie_search',
    '#cie_lista',
    '#cie_status',
    '#cie_tags',
    '#btn_cie10',
    '#btn_cie11',
    '#btn_cie11_oms',
    '#btn_ef_normal',
    '.ne-autofill-btn',
    '.med-firmante-select',
    '.med-firmante-wrap',
    '[name="med_firmante_id"]',
    '.prefill-banner',
    '.prefill-hint',
    '.skip-link',
    '.doc-context-bar',
    '.rx-cell-actions',
    '.rx-row-del',
    'button:not(.keep-print)'
  ];
  clone.querySelectorAll(unwantedSelectors.join(', ')).forEach((el) => el.remove());

  // Reemplazar selects por divs con el texto exacto de la opción seleccionada (sin flecha de dropdown)
  // EVITAR DUPLICADOS: Si en el contenedor ya existe .as-select-print, actualizar su valor y remover el select.
  const srcSelects = src.querySelectorAll('select');
  const cloneSelects = clone.querySelectorAll('select');
  srcSelects.forEach((orig, i) => {
    const dest = cloneSelects[i];
    if (!dest) return;
    const selectedOpt = orig.options[orig.selectedIndex];
    const text = (selectedOpt ? selectedOpt.text : orig.value) || '';

    const parent = dest.parentElement;
    const existingPrint = parent?.querySelector('.as-select-print') as HTMLElement | null;
    if (existingPrint) {
      existingPrint.textContent = text || '\u00A0';
      existingPrint.classList.remove('hidden');
      existingPrint.style.display = 'block';
      dest.remove();
    } else {
      const replacement = document.createElement('div');
      replacement.className = dest.className ? `${dest.className} print-val` : 'as-val print-val';
      replacement.textContent = text || '\u00A0';
      replacement.style.cssText = 'min-height:18px; padding:2px 4px; font-size:inherit; color:#111; line-height:1.2; word-break:break-word; border:none; background:transparent;';
      dest.parentNode?.replaceChild(replacement, dest);
    }
  });

  // Garantizar que ningún .as-field conserve duplicados accidentales de valor
  clone.querySelectorAll('.as-field').forEach((field) => {
    const valNodes = field.querySelectorAll('.as-select-print, .print-val');
    if (valNodes.length > 1) {
      for (let i = 1; i < valNodes.length; i++) {
        valNodes[i].remove();
      }
    }
  });

  clone.querySelectorAll('input, textarea, select, button').forEach((el) => {
    el.setAttribute('readonly', 'readonly');
    if (el instanceof HTMLInputElement || el instanceof HTMLSelectElement || el instanceof HTMLTextAreaElement) {
      el.disabled = true;
    }
    if (el instanceof HTMLButtonElement) el.style.display = 'none';
  });

  const pageStyles = [...document.querySelectorAll('style')]
    .map((s) => s.innerHTML)
    .join('\n');
  const links = [...document.querySelectorAll('link[rel="stylesheet"]')]
    .map((l) => `<link rel="stylesheet" href="${(l as HTMLLinkElement).href}">`)
    .join('\n');

  const title = opts?.title || 'Historia Clínica';
  const b = resolveActivePrintBranding();
  const topSpacer = buildConfigurableTopMarginHtml(b);
  const watermark = buildConfigurableWatermarkHtml(b);
  const html = `<!DOCTYPE html>
<html lang="es">
<head>
  <meta charset="UTF-8">
  <title>${escapeHtml(title)}</title>
  ${links}
  <style>${pageStyles}
    :root { --blue: ${escapeHtml(b.accentColor)}; }
    html, body {
      position: static !important;
      overflow: auto !important;
      overflow-y: auto !important;
      overflow-x: auto !important;
      width: 100% !important;
      height: auto !important;
      min-height: 100% !important;
      margin: 0 !important;
      padding: 0 !important;
      background: #f8fafc !important;
      -webkit-overflow-scrolling: touch !important;
    }
    .print-preview-container {
      padding: 16px 20px 48px !important;
      min-height: 100% !important;
      overflow: visible !important;
      box-sizing: border-box !important;
    }
    .toolbar, .prefill-banner, header, nav, aside, .print\:hidden { display:none !important; }
    ${b.isPreprinted ? '.as-header img, .header .logo-box { display:none !important; }' : !b.showLogo ? '.as-header img, .header .logo-box { display:none !important; }' : ''}
    .as-doc, .hc-sheet, #print-area, .wrap {
      box-shadow: 0 4px 14px rgba(0,0,0,0.08) !important;
      margin: 0 auto !important;
      max-width: 210mm !important;
      background: #fff !important;
      overflow: visible !important;
      height: auto !important;
      max-height: none !important;
      position: static !important;
    }
    input:disabled, textarea:disabled, select:disabled {
      opacity:1 !important; color:#111 !important; -webkit-text-fill-color:#111;
      background:transparent !important; border:none !important;
    }
    select { display:none !important; }
    .as-select-screen { display:none !important; }
    .as-select-print { display:block !important; }
    .print-val { display:block !important; }
    textarea { height:auto !important; max-height:none !important; overflow:visible !important; white-space:pre-wrap !important; }
    @media print {
      .no-print, .bar, .ache-rx-bar-quick, .arb-search-box, .arb-quick-input, .arb-dropdown, .arb-btn-drawer,
      #cie_search, #cie_lista, #btn_cie10, #btn_cie11, #btn_cie11_oms, #btn_ef_normal, button:not(.keep-print) { display:none !important; }
      @page { size: letter portrait; margin: ${b.isCompact ? '6mm 8mm' : '8mm 10mm 10mm 10mm'}; }
      html, body {
        position: static !important;
        background: #fff !important;
        margin: 0 !important;
        padding: 0 !important;
        overflow: visible !important;
        height: auto !important;
        min-height: auto !important;
        -webkit-print-color-adjust: exact;
        print-color-adjust: exact;
      }
      .print-preview-container {
        padding: 0 !important;
        margin: 0 !important;
        overflow: visible !important;
      }
      .as-doc, .hc-sheet, #print-area, .wrap {
        box-shadow: none !important;
        margin: 0 !important;
        padding: 0 !important;
        width: 100% !important;
        max-width: 100% !important;
      }
      .as-sec { background:${escapeHtml(b.accentColor)} !important; color:#fff !important; -webkit-print-color-adjust:exact; print-color-adjust:exact; }
      .as-sub { background:#2E75B6 !important; color:#fff !important; -webkit-print-color-adjust:exact; print-color-adjust:exact; }
      .as-field label { background:#E8F0F7 !important; color:#1a3a5c !important; -webkit-print-color-adjust:exact; print-color-adjust:exact; }
      .sec, .as-sec, .as-block-label, h3, h4 {
        break-after: avoid !important;
        page-break-after: avoid !important;
      }
      .grid, .as-grid, .row-sys, .field, .as-field, .firma-box, .as-firma-box, .prognostico-box, table, tr {
        break-inside: avoid !important;
        page-break-inside: avoid !important;
      }
      select { display:none !important; }
      .as-select-screen { display:none !important; }
      .as-select-print { display:block !important; }
      .print-val { display:block !important; }
    }
  </style>
</head>
<body>
  <div class="no-print" style="position:sticky;top:0;z-index:9999;background:#0f172a;color:#f8fafc;padding:10px 16px;display:flex;align-items:center;justify-content:space-between;gap:12px;font-family:-apple-system,BlinkMacSystemFont,sans-serif;box-shadow:0 4px 12px rgba(0,0,0,0.25);">
    <div style="display:flex;align-items:center;gap:8px;min-width:0;">
      <span style="background:#0284c7;color:#fff;font-size:10px;font-weight:800;padding:3px 8px;border-radius:4px;text-transform:uppercase;letter-spacing:.5px;">Documento Oficial</span>
      <strong style="font-size:12.5px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${escapeHtml(title)} · ${escapeHtml(b.name)}</strong>
    </div>
    <div style="display:flex;align-items:center;gap:8px;flex-shrink:0;">
      <button type="button" onclick="window.print()" style="background:#0ea5e9;color:#fff;border:none;padding:7px 15px;border-radius:6px;font-size:12px;font-weight:800;cursor:pointer;display:inline-flex;align-items:center;gap:6px;box-shadow:0 2px 6px rgba(14,165,233,0.4);">Imprimir (Ctrl+P)</button>
      <button type="button" onclick="window.close()" style="background:#334155;color:#e2e8f0;border:none;padding:7px 12px;border-radius:6px;font-size:12px;font-weight:600;cursor:pointer;">Cerrar</button>
    </div>
  </div>
  <div class="print-preview-container">${watermark}${topSpacer}${clone.outerHTML}</div>
  <script>
    (function rehydratePreviewDOM() {
      try {
        document.querySelectorAll('input:not([type="checkbox"]):not([type="radio"])').forEach(function(el) {
          if (el.hasAttribute('value')) el.value = el.getAttribute('value');
        });
        document.querySelectorAll('textarea').forEach(function(el) {
          if (el.textContent) el.value = el.textContent;
        });
        document.querySelectorAll('input[type="checkbox"], input[type="radio"]').forEach(function(el) {
          el.checked = el.hasAttribute('checked');
        });
      } catch (e) {}
    })();
  </script>
</body>
</html>`;

  const opened = openHtmlInPrintWindow(html, { title, width: 940, height: 1100 });
  return opened != null || true;
}

function renderField(label: string, value?: unknown, full = false): string {
  const v = value != null && String(value).trim() ? String(value) : '—';
  return `<div class="field ${full ? 'full' : ''}"><label>${escapeHtml(label)}</label><div class="val">${escapeHtml(v)}</div></div>`;
}

function renderRowSys(
  label: string,
  items: { key: string; label: string }[],
  dataRecord: Record<string, unknown>,
  detailText?: string,
): string {
  const checkSpans = items.map((item) => {
    const isChecked = Boolean(dataRecord[item.key] || dataRecord[item.key.toLowerCase()]);
    const mark = isChecked ? '<span style="display:inline-flex;align-items:center;justify-content:center;width:10px;height:10px;border:1px solid #0369a1;background:#0369a1;color:#fff;font-size:8px;line-height:1;font-weight:700;">x</span>' : '<span style="display:inline-block;width:10px;height:10px;border:1px solid #64748b;background:#fff;"></span>';
    const activeStyle = isChecked ? 'font-weight:700;color:#0369a1;' : 'color:#555;';
    return `<span style="display:inline-flex;align-items:center;gap:3px;${activeStyle} margin-right:8px;">${mark} ${escapeHtml(item.label)}</span>`;
  }).join('');

  const detail = detailText && detailText.trim() ? detailText.trim() : 'NEGADO';

  return `
  <div class="row-sys">
    <div class="lab">${escapeHtml(label)}</div>
    <div class="cont">
      <div class="checks">${checkSpans}</div>
      <div class="detail">${escapeHtml(detail)}</div>
    </div>
  </div>`;
}

/**
 * Genera y abre en nueva ventana la Historia Clínica institucional
 * clonando exactamente la estructura de 14 secciones y estilos de Ache-Swift (doc_hc).
 */
export function printAcheSwiftHistoriaClinica(
  patient: Patient,
  notaIn?: NotaMedicaNom004,
  profile?: UserProfile | null,
): void {
  const nota = notaIn || parseNotaHydratedFromPatient(
    patient,
    typeof patient.notaMedica === 'string' ? patient.notaMedica : '',
  );

  const acheData: Record<string, unknown> = {
    ...((patient.acheSwift?.data as Record<string, unknown>) || {}),
    ...((nota.acheSwiftData || {}) as Record<string, unknown>),
  };
  const names = clinicalNameParts(patient);
  const sv = mergePatientSignos(patient, nota, 'ms');
  const soma = nota.somatometria || {};

  const apellidoPaterno = firstNonEmpty(acheData.apellido_paterno, names.apellidoPaterno);
  const apellidoMaterno = firstNonEmpty(acheData.apellido_materno, names.apellidoMaterno);
  const nombres = firstNonEmpty(acheData.nombres, names.nombres);
  const edad = ageLabel(patient) || firstNonEmpty(acheData.edad) || (patient.edad ? `${patient.edad} años` : '—');
  const genero = patient.sexo === 'M' ? 'Masculino' : patient.sexo === 'F' ? 'Femenino' : firstNonEmpty(patient.sexo, acheData.genero) || '—';
  const curp = firstNonEmpty(patient.curp, acheData.curp) || '—';
  const aseguradora = firstNonEmpty(patient.aseguradora, acheData.expediente) || 'Particular';
  const poliza = firstNonEmpty(patient.poliza, acheData.n_poliza) || '—';
  const fechaHc = firstNonEmpty(patient.fechaIngreso, acheData.fecha_hc) || new Date().toISOString().split('T')[0];
  const fnac = firstNonEmpty(patient.fechaNacimiento, acheData.fnac) || '—';
  const telefono = firstNonEmpty(patient.telefono, acheData.tel) || '—';
  const direccion = firstNonEmpty(patient.direccion, acheData.direccion) || '—';
  const alergias = firstNonEmpty(nota.alergias, acheData.alergias_lista, acheData.alergias) || 'Negadas';
  const motivoPrint = firstClinicalText(patient, nota.motivoConsulta, acheData.motivo, patient.mecanismo);
  const padecimientoPrint = firstNonEmpty(nota.padecimientoActual, acheData.padecimiento, acheData.padecimientoActual);

  const peso = firstNonEmpty(soma.peso, acheData.peso, sv.peso);
  const talla = firstNonEmpty(soma.talla, acheData.talla, sv.talla);
  const imc = firstNonEmpty(soma.imc, acheData.imc);
  const pa = firstNonEmpty(sv.ta, acheData.pa);
  const fc = firstNonEmpty(sv.fc, acheData.fc);
  const fr = firstNonEmpty(sv.fr, acheData.fr);
  const temp = firstNonEmpty(sv.temp, acheData.temp);
  const sato2 = firstNonEmpty(sv.satO2, acheData.sato2);

  // Médico tratante resuelto fielmente según documento guardado / paciente / catálogo
  const docFirmante = resolveClinicalDoctor({
    patient,
    nota,
    acheData,
    profile,
  });
  const medNombre = docFirmante.nombre;
  const medCedula = docFirmante.cedula;
  const medEspecialidad = docFirmante.especialidad;
  const medUniversidad = docFirmante.universidad;
  const medFecha = docFirmante.fecha;

  // Si el médico capturó la exploración en el editor de formatos (un solo cuadro), se imprime
  // ese texto como un único bloque «Exploración física» y NO los textos normales por defecto
  // de los campos sueltos (no registrar como explorado lo que nadie exploró).
  const exploracionCapturada = String(acheData.ef_bloque_unico ?? '').trim();
  const exploracionHtml = exploracionCapturada
    ? [
        renderField('Exploración física', exploracionCapturada, true),
        ...([
          ['Habitus exterior', 'habitus'], ['Piel y anexos', 'ef_piel'], ['Cabeza y cuello', 'ef_cabeza'],
          ['Tórax / Pulmones', 'ef_torax'], ['Cardiovascular', 'ef_cv'], ['Abdomen', 'ef_abd'],
          ['Genitales', 'ef_gen'], ['Extremidades', 'ef_ext'], ['Neurológico', 'ef_neuro'],
          ['Columna / Músculo-esquelético', 'ef_columna'],
        ] as const)
          .filter(([, k]) => String(acheData[k] ?? '').trim())
          .map(([label, k]) => renderField(label, acheData[k], true)),
      ].join('\n')
    : `
      ${renderField('Habitus exterior (edad aparente, marcha, actitud, orientación x3, Glasgow)', (acheData.habitus as string) || 'Paciente consciente, orientado en tiempo, espacio y persona, marcha conservada, adecuado estado hidroelectrolítico.', true)}
      ${renderField('Piel y anexos', (acheData.ef_piel as string) || 'Normotérmica, adecuada coloración e hidratación.', true)}
      ${renderField('Cabeza y cuello', (acheData.ef_cabeza as string) || 'Normocéfalo, pupilas isocóricas normorreflecticas, cuello sin adenomegalias.', true)}
      ${renderField('Tórax / Pulmones', (acheData.ef_torax as string) || 'Campos pulmonares bien ventilados, sin estertores ni sibilancias.', true)}
      ${renderField('Cardiovascular', (acheData.ef_cv as string) || 'Ruidos cardiacos rítmicos de buen tono e intensidad, sin soplos.', true)}
      ${renderField('Abdomen', (acheData.ef_abd as string) || 'Blando, depresible, no doloroso a la palpación, ruidos hidroaéreos presentes.', true)}
      ${renderField('Genitales', (acheData.ef_gen as string) || 'Diferidos / acorde a edad y sexo.', true)}
      ${renderField('Extremidades', (acheData.ef_ext as string) || 'Simétricas, pulsos periféricos presentes, llenado capilar inmediato.', true)}
      ${renderField('Neurológico', (acheData.ef_neuro as string) || 'Funciones mentales conservadas, pares craneales íntegros, sin datos de focalización.', true)}
      ${renderField('Columna / Músculo-esquelético', (acheData.ef_columna as string) || nota.exploracionFisica || 'Sin deformidades ni dolor a la movilización.', true)}
`;

  const isMasculino = genero.toLowerCase().startsWith('m');
  const b = resolveActivePrintBranding();
  const activeInst = clinicalInstitutionService.getActiveInstitution();
  const instName = firstNonEmpty(acheData.med_estab, b.name, activeInst.name, HOSPITAL_NAME);
  const instAddress = firstNonEmpty(acheData.med_dom, b.address, activeInst.address, HOSPITAL_ADDRESS);
  const instPhone = firstNonEmpty(b.phone, activeInst.phone, HOSPITAL_PHONE);
  const instLogo = firstNonEmpty(acheData.institucion_logo, b.logoUrl, activeInst.logoUrl, HOSPITAL_LOGO_BASE64);
  const instClues = firstNonEmpty(acheData.med_clues, b.clues, activeInst.clues, '');
  const topSpacer = buildConfigurableTopMarginHtml(b);
  const watermark = buildConfigurableWatermarkHtml(b);
  const footerBlock = buildConfigurableFooterHtml({
    stampSeed: `HC-${displayFolio(patient)}`,
    branding: b,
  });

  const html = `<!DOCTYPE html>
<html lang="es">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Historia Clínica — ${escapeHtml(patient.nombre || 'Paciente')}</title>
  <style>${ACHE_SWIFT_HC_CSS}
    :root { --blue: ${escapeHtml(b.accentColor)}; }
  </style>
</head>
<body>
  <!-- Barra de Acciones de Impresión -->
  <div class="no-print" style="position:sticky;top:0;z-index:9999;background:#0f172a;color:#f8fafc;padding:10px 16px;display:flex;align-items:center;justify-content:space-between;gap:12px;margin-bottom:14px;border-radius:8px;box-shadow:0 4px 12px rgba(0,0,0,0.25);font-family:-apple-system,BlinkMacSystemFont,sans-serif;">
    <div style="display:flex;align-items:center;gap:8px;min-width:0;">
      <span style="background:#0284c7;color:#fff;font-size:10px;font-weight:800;padding:3px 8px;border-radius:4px;text-transform:uppercase;letter-spacing:.5px;">Documento Oficial</span>
      <strong style="font-size:12.5px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">Historia Clínica — ${escapeHtml(patient.nombre || 'Paciente')}</strong>
      <span style="font-size:11px;color:#94a3b8;margin-left:4px;">Folio: ${escapeHtml(displayFolio(patient))}</span>
    </div>
    <div style="display:flex;align-items:center;gap:8px;flex-shrink:0;">
      <button type="button" onclick="window.print()" style="background:#0ea5e9;color:#fff;border:none;padding:7px 15px;border-radius:6px;font-size:12px;font-weight:800;cursor:pointer;display:inline-flex;align-items:center;gap:6px;box-shadow:0 2px 6px rgba(14,165,233,0.4);">
        Imprimir (Ctrl+P)
      </button>
      <button type="button" onclick="window.close()" style="background:#334155;color:#e2e8f0;border:none;padding:7px 12px;border-radius:6px;font-size:12px;font-weight:600;cursor:pointer;">
        Cerrar
      </button>
    </div>
  </div>

  <div class="doc-container">
    ${watermark}
    ${topSpacer}
    <!-- Encabezado Membretado Oficial Ache-Swift -->
    <div class="header" style="${b.headerLayout === 'centered' ? 'flex-direction:column;text-align:center;' : ''}">
      ${!b.isPreprinted && b.showLogo && instLogo ? `<div class="logo-box"><img src="${instLogo}" alt="${escapeHtml(instName)}" style="background:transparent;object-fit:contain;"></div>` : ''}
      <div>
        <h2>HISTORIA CLÍNICA</h2>
        ${!b.isPreprinted ? `<p>${escapeHtml(instName)}${instClues ? ` · CLUES: ${escapeHtml(instClues)}` : ''} — ${escapeHtml(b.subtitle || 'Expediente Clínico Oficial')}</p>` : ''}
      </div>
    </div>

    <!-- 1. FICHA DE IDENTIFICACIÓN -->
    <div class="sec">1. FICHA DE IDENTIFICACIÓN</div>
    <div class="grid g3">
      ${renderField('Apellido paterno', apellidoPaterno)}
      ${renderField('Apellido materno', apellidoMaterno)}
      ${renderField('Nombre(s)', nombres)}
      ${renderField('Expediente / Aseguradora', aseguradora)}
      ${renderField('Fecha HC', fechaHc)}
      ${renderField('Fecha nacimiento', fnac)}
      ${renderField('Edad', edad)}
      ${renderField('CURP / ID Paciente', curp)}
      ${renderField('Alergias (lista)', alergias)}
    </div>
    ${(aseguradora.toLowerCase().includes('qualitas') || aseguradora.toLowerCase().includes('chubb') || (poliza && poliza !== '—')) ? `
    <div class="grid g3">
      ${renderField('N° Póliza', poliza)}
      ${renderField('N° Siniestro / Reporte', (acheData.n_siniestro as string) || (acheData.n_reporte as string) || '—')}
      ${renderField('Tipo de atención', aseguradora)}
    </div>` : ''}
    <div class="grid g3">
      ${renderField('Género', genero)}
      ${renderField('Teléfono', telefono)}
      ${renderField('Dirección', direccion, true)}
      ${renderField('Correo', (acheData.correo as string) || '—')}
      ${renderField('Lugar de origen', (acheData.origen as string) || '—')}
      ${renderField('Ocupación', patient.ocupacion || (acheData.ocupacion as string) || '—')}
      ${renderField('Estado civil', patient.estadoCivil || (acheData.ecivil as string) || '—')}
      ${renderField('Religión', (acheData.religion as string) || '—')}
      ${renderField('Escolaridad', (acheData.escolaridad as string) || '—')}
      ${renderField('Hemotipo', patient.grupoSanguineo || (acheData.hemotipo as string) || '—')}
      ${renderField('Fuente de información', (acheData.fuente as string) || 'Directa')}
      ${renderField('Servicio / Cuarto', patient.camaLabel || patient.habitacion || (acheData.servicio as string) || 'Urgencias / Hospitalización')}
    </div>

    <!-- 2. MOTIVO DE CONSULTA -->
    <div class="sec">2. MOTIVO DE CONSULTA</div>
    <div class="grid">
      ${renderField('Motivo principal', motivoPrint, true)}
    </div>

    <!-- 3. PADECIMIENTO ACTUAL -->
    <div class="sec">3. PADECIMIENTO ACTUAL (Principio y Evolución)</div>
    <div class="sub">Incluir: inicio, evolución cronológica, características, tratamientos previos (convencionales / alternativos / tradicionales)</div>
    <div class="grid">
      ${renderField('Descripción del padecimiento actual', padecimientoPrint, true)}
    </div>

    <!-- 4. ANTECEDENTES HEREDOFAMILIARES -->
    <div class="sec">4. ANTECEDENTES HEREDOFAMILIARES</div>
    <div class="grid g3">
      ${renderField('Diabetes mellitus', (acheData.ahf_dm as string) || (nota.antecedentesHeredofamiliares ? 'Ver detalle' : 'NEGADOS'))}
      ${renderField('Hipertensión arterial', (acheData.ahf_hta as string) || 'NEGADOS')}
      ${renderField('Cardiopatías', (acheData.ahf_cardio as string) || 'NEGADOS')}
      ${renderField('Tiroidopatías', (acheData.ahf_tiroides as string) || 'NEGADOS')}
      ${renderField('Cáncer', (acheData.ahf_ca as string) || 'NEGADOS')}
      ${renderField('Nefropatías', (acheData.ahf_nefro as string) || 'NEGADOS')}
      ${renderField('Enf. mentales / psiquiátricas', (acheData.ahf_mental as string) || 'NEGADOS')}
      ${renderField('Tuberculosis', (acheData.ahf_tb as string) || 'NEGADOS')}
      ${renderField('Asma / Alergias', (acheData.ahf_asma as string) || 'NEGADOS')}
      ${renderField('Otros (especificar)', (acheData.ahf_otros as string) || nota.antecedentesHeredofamiliares || 'Interrogados y negados', true)}
    </div>

    <!-- 5. ANTECEDENTES PERSONALES NO PATOLÓGICOS -->
    <div class="sec">5. ANTECEDENTES PERSONALES NO PATOLÓGICOS</div>
    <div class="grid g2">
      ${renderField('Hábitos higiénicos', (acheData.apnp_higiene as string) || 'Adecuados')}
      ${renderField('Alimentación adecuada', (acheData.apnp_alim as string) || 'En cantidad y calidad')}
      ${renderField('Baño diario', (acheData.apnp_bano as string) || 'Sí')}
      ${renderField('Lavado dental diario', (acheData.apnp_dientes as string) || 'Sí')}
      ${renderField('Cambio de ropa diario', (acheData.apnp_ropa as string) || 'Sí')}
      ${renderField('Vivienda (tipo / servicios)', (acheData.apnp_vivienda as string) || 'Habitación urbana con todos los servicios')}
      ${renderField('N° habitantes / hacinamiento', (acheData.apnp_hab as string) || 'Sin hacinamiento')}
      ${renderField('Zona (urbana / rural / marginada)', (acheData.apnp_zona as string) || 'Urbana')}
      ${renderField('Tabaquismo (cig/día · años · ex)', (acheData.apnp_tabaco as string) || 'Negado')}
      ${renderField('Alcoholismo (tipo · frec. · cant.)', (acheData.apnp_alcohol as string) || 'Ocasional / Social')}
      ${renderField('Drogas / sustancias psicoactivas', (acheData.apnp_drogas as string) || 'Negadas')}
      ${renderField('Otros hábitos / observaciones', (acheData.apnp_otros as string) || nota.antecedentesPersonalesNoPatologicos || 'Negados')}
    </div>

    <!-- 6. ANTECEDENTES PERSONALES PATOLÓGICOS -->
    <div class="sec">6. ANTECEDENTES PERSONALES PATOLÓGICOS</div>
    <div class="grid g2">
      ${renderField('Cirugías previas', (acheData.app_cirugias as string) || 'NEGADAS')}
      ${renderField('Hospitalizaciones', (acheData.app_hosp as string) || 'NEGADAS')}
      ${renderField('Diabetes mellitus', (acheData.app_dm as string) || 'NEGADA')}
      ${renderField('Hipertensión arterial', (acheData.app_hta as string) || 'NEGADA')}
      ${renderField('Tiroidopatías', (acheData.app_tiroides as string) || 'NEGADA')}
      ${renderField('Cáncer', (acheData.app_ca as string) || 'NEGADO')}
      ${renderField('Alergias (meds / alimentos / otras)', alergias)}
      ${renderField('Traumatismos / fracturas', (acheData.app_trauma as string) || 'NEGADOS')}
      ${renderField('Transfusiones', (acheData.app_transf as string) || 'NEGADAS')}
      ${renderField('Enf. infectocontagiosas', (acheData.app_infec as string) || 'NEGADAS')}
      ${renderField('Medicamentos actuales', (acheData.app_meds as string) || 'Ninguno crónico', true)}
      ${renderField('Otros (especificar)', (acheData.app_otros as string) || nota.antecedentesPersonalesPatologicos || 'Sin antecedentes patológicos relevantes', true)}
    </div>

    <!-- 7. GINECO-OBSTÉTRICOS -->
    <div class="sec">
      7. ANTECEDENTES GINECO-OBSTÉTRICOS 
      ${isMasculino ? '<span style="font-size:9.5px;font-weight:400;margin-left:8px;background:#e0f2fe;color:#0369a1;padding:1px 6px;border-radius:4px;">No aplica · paciente masculino</span>' : ''}
    </div>
    ${isMasculino ? `
    <div class="grid">
      ${renderField('Observación', 'No aplica por ser paciente masculino', true)}
    </div>` : `
    <div class="sub">Completar en pacientes femeninas o cuando sea clínicamente relevante</div>
    <div class="grid g4">
      ${renderField('Menarca', (acheData.go_menarca as string) || '—')}
      ${renderField('Ciclos / Ritmo', (acheData.go_ciclos as string) || '—')}
      ${renderField('FUM', (acheData.go_fum as string) || '—')}
      ${renderField('IVSA', (acheData.go_ivsa as string) || '—')}
      ${renderField('Gestas (G)', (acheData.go_g as string) || '—')}
      ${renderField('Partos (P)', (acheData.go_p as string) || '—')}
      ${renderField('Cesáreas (C)', (acheData.go_c as string) || '—')}
      ${renderField('Abortos (A)', (acheData.go_a as string) || '—')}
      ${renderField('Ectópicos', (acheData.go_ect as string) || '—')}
      ${renderField('# Parejas', (acheData.go_parejas as string) || '—')}
      ${renderField('MAC', (acheData.go_mac as string) || '—')}
      ${renderField('Menopausia', (acheData.go_meno as string) || '—')}
      ${renderField('Últ. Papanicolau', (acheData.go_pap as string) || '—')}
      ${renderField('Resultado Pap', (acheData.go_pap_res as string) || '—')}
      ${renderField('Embarazo actual', (acheData.go_emb as string) || '—')}
      ${renderField('FPP', (acheData.go_fpp as string) || '—')}
      ${renderField('Otros / Observaciones', (acheData.go_otros as string) || nota.antecedentesGinecoObstetricos || '—', true)}
    </div>`}

    <!-- 8. INTERROGATORIO POR APARATOS Y SISTEMAS -->
    <div class="sec">8. INTERROGATORIO POR APARATOS Y SISTEMAS</div>
    <div class="sub">Marque lo positivo. Si todo negativo escriba NEGADO y detalle lo positivo.</div>

    ${renderRowSys('DIGESTIVO', [
      { key: 'dig_dolor', label: 'Dolor' }, { key: 'dig_naus', label: 'Náuseas' }, { key: 'dig_vom', label: 'Vómito' },
      { key: 'dig_diar', label: 'Diarrea' }, { key: 'dig_estr', label: 'Estreñimiento' }, { key: 'dig_agr', label: 'Agruras' },
      { key: 'dig_dist', label: 'Distensión' }, { key: 'dig_mel', label: 'Melena' }, { key: 'dig_hem', label: 'Hematemesis' },
    ], acheData, (acheData.dig_det as string) || nota.interrogatorioAparatosSistemas)}

    ${renderRowSys('RESPIRATORIO', [
      { key: 'resp_tos', label: 'Tos' }, { key: 'resp_disn', label: 'Disnea' }, { key: 'resp_dolor', label: 'Dolor torácico' },
      { key: 'resp_exp', label: 'Expectoración' }, { key: 'resp_hem', label: 'Hemoptisis' }, { key: 'resp_sib', label: 'Sibilancias' },
    ], acheData, (acheData.resp_det as string))}

    ${renderRowSys('CARDIOVASCULAR', [
      { key: 'cv_palp', label: 'Palpitaciones' }, { key: 'cv_dolor', label: 'Dolor precordial' }, { key: 'cv_disn', label: 'Disnea esfuerzo' },
      { key: 'cv_edema', label: 'Edema' }, { key: 'cv_sinc', label: 'Síncope' }, { key: 'cv_clau', label: 'Claudicación' },
    ], acheData, (acheData.cv_det as string))}

    ${renderRowSys('GENITOURINARIO', [
      { key: 'gu_disu', label: 'Disuria' }, { key: 'gu_pola', label: 'Polaquiuria' }, { key: 'gu_hem', label: 'Hematúria' },
      { key: 'gu_sec', label: 'Secreción' }, { key: 'gu_inc', label: 'Incontinencia' }, { key: 'gu_lumb', label: 'Dolor lumbar' },
      { key: 'gu_disp', label: 'Dispareunia' },
    ], acheData, (acheData.gu_det as string))}

    ${renderRowSys('SISTEMA NERVIOSO', [
      { key: 'sn_cef', label: 'Cefalea' }, { key: 'sn_mar', label: 'Mareo' }, { key: 'sn_ver', label: 'Vértigo' },
      { key: 'sn_conv', label: 'Convulsiones' }, { key: 'sn_par', label: 'Parestesias' }, { key: 'sn_deb', label: 'Debilidad' },
      { key: 'sn_vis', label: 'Alt. visión/audición/olfato' },
    ], acheData, (acheData.sn_det as string))}

    ${renderRowSys('MÚSCULO-ESQ.', [
      { key: 'me_mia', label: 'Mialgias' }, { key: 'me_art', label: 'Artralgias' }, { key: 'me_rig', label: 'Rigidez' },
      { key: 'me_lim', label: 'Limitación mov' }, { key: 'me_con', label: 'Contractura' }, { key: 'me_dol', label: 'Dolor lumbar/cervical' },
    ], acheData, (acheData.me_det as string))}

    ${renderRowSys('ENDÓCRINO / MET.', [
      { key: 'en_poliu', label: 'Poliuria' }, { key: 'en_polid', label: 'Polidipsia' }, { key: 'en_polif', label: 'Polifagia' },
      { key: 'en_peso', label: 'Pérdida/ganancia peso' }, { key: 'en_temp', label: 'Intol. calor/frío' },
    ], acheData, (acheData.en_det as string))}

    ${renderRowSys('PIEL Y ANEXOS', [
      { key: 'piel_pru', label: 'Prurito' }, { key: 'piel_eru', label: 'Erupciones' }, { key: 'piel_ulc', label: 'Úlceras' },
      { key: 'piel_col', label: 'Cambio coloración' }, { key: 'piel_cab', label: 'Caída cabello' },
    ], acheData, (acheData.piel_det as string))}

    ${renderRowSys('HEMATOLÓGICO', [
      { key: 'hem_sang', label: 'Sangrado fácil' }, { key: 'hem_equ', label: 'Equimosis' }, { key: 'hem_pet', label: 'Petequias' },
      { key: 'hem_ade', label: 'Adenopatías' },
    ], acheData, (acheData.hem_det as string))}

    <!-- 9. EXPLORACIÓN FÍSICA -->
    <div class="sec">9. EXPLORACIÓN FÍSICA</div>
    <div class="sub">SIGNOS VITALES Y SOMATOMETRÍA</div>
    <div class="grid g8">
      ${renderField('Peso', peso ? `${peso} kg` : '—')}
      ${renderField('Talla', talla ? `${talla} cm` : '—')}
      ${renderField('IMC', imc ? `${imc} kg/m²` : '—')}
      ${renderField('PA', pa ? `${pa} mmHg` : '—')}
      ${renderField('FC', fc ? `${fc} lpm` : '—')}
      ${renderField('FR', fr ? `${fr} rpm` : '—')}
      ${renderField('Temp', temp ? `${temp} °C` : '—')}
      ${renderField('SatO₂', sato2 ? `${sato2} %` : '—')}
    </div>
    <div class="grid">
      ${exploracionCapturada
        ? renderField('Exploración física', exploracionCapturada, true)
        : `
      ${renderField('Habitus exterior (edad aparente, marcha, actitud, orientación x3, Glasgow)', acheData.habitus, true)}
      ${renderField('Piel y anexos', acheData.ef_piel, true)}
      ${renderField('Cabeza y cuello', acheData.ef_cabeza, true)}
      ${renderField('Tórax / Pulmones', acheData.ef_torax, true)}
      ${renderField('Cardiovascular', acheData.ef_cv, true)}
      ${renderField('Abdomen', acheData.ef_abd, true)}
      ${renderField('Genitales', acheData.ef_gen, true)}
      ${renderField('Extremidades', acheData.ef_ext, true)}
      ${renderField('Neurológico', acheData.ef_neuro, true)}
      ${renderField('Columna / Músculo-esquelético', firstNonEmpty(acheData.ef_columna, nota.exploracionFisica), true)}
        `}
    </div>

    <!-- 10. ESTUDIOS -->
    <div class="sec">10. RESULTADOS DE ESTUDIOS DE LABORATORIO, GABINETE Y OTROS</div>
    <div class="sub">Incluir estudios previos y actuales (fechas y hallazgos relevantes)</div>
    <div class="grid">
      ${renderField('Estudios auxiliares', firstNonEmpty(nota.estudiosAuxiliares, acheData.estudios), true)}
    </div>

    <!-- 11. DIAGNÓSTICOS -->
    <div class="sec">11. DIAGNÓSTICOS O PROBLEMAS CLÍNICOS</div>
    <div class="grid">
      ${renderField('Diagnóstico(s) CIE-10 / Problemas clínicos', firstNonEmpty(nota.diagnostico, acheData.dx, patient.diagnostico), true)}
      ${nota.codigoCie10 ? renderField('Código CIE-10', nota.codigoCie10, true) : ''}
    </div>

    <!-- 12. PRONÓSTICO -->
    <div class="sec">12. PRONÓSTICO</div>
    <div class="prognostico-box">
      <div class="prognostico-opts">
        <span><b>Pronóstico:</b></span>
        <span class="badge-prio" style="background:#e0f2fe;color:#0369a1;border:1px solid #bae6fd;">
          ${escapeHtml(firstNonEmpty(nota.pronostico, acheData.pronostico) || '—')}
        </span>
      </div>
      <div style="font-size:11px;color:#475569;margin-top:2px;">
        <b>Fundamento:</b> ${escapeHtml(firstNonEmpty(acheData.pronostico_fund) || '—')}
      </div>
    </div>

    <!-- 13. PLAN DE MANEJO -->
    <div class="sec">13. PLAN DE MANEJO E INDICACIÓN TERAPÉUTICA</div>
    <div class="sub">Farmacológico + no farmacológico + interconsultas + estudios + recomendaciones + cita de control</div>
    <div class="grid">
      ${renderField('Plan de manejo', firstNonEmpty(nota.tratamientoPlan, acheData.plan, acheData.plan_tratamiento), true)}
    </div>

    <!-- 14. MÉDICO TRATANTE Y ESTABLECIMIENTO -->
    <div class="sec">14. MÉDICO TRATANTE Y ESTABLECIMIENTO</div>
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
        <div class="firma-field" style="margin-top:12px;">
          <label>Firma autógrafa</label>
          <div class="val" style="border-bottom:1px solid #94a3b8;width:180px;height:24px;margin:8px auto 0;"></div>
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
          <div class="val">${escapeHtml(instName)}</div>
        </div>
        ${instClues ? `
        <div class="firma-field">
          <label>Clave CLUES</label>
          <div class="val">${escapeHtml(instClues)}</div>
        </div>` : ''}
        <div class="firma-field">
          <label>Domicilio del establecimiento</label>
          <div class="val">${escapeHtml(instAddress)}</div>
        </div>
        <div class="firma-field" style="margin-top:12px;">
          <label>Sello institucional</label>
          <div class="val" style="border:1px dashed #cbd5e1;height:36px;display:flex;align-items:center;justify-content:center;color:#94a3b8;font-size:9.5px;">(Espacio para sello)</div>
        </div>
      </div>
    </div>

    <!-- Pie Oficial -->
    ${footerBlock}
  </div>
</body>
</html>`;

  openHtmlInPrintWindow(html, {
    title: `Historia Clínica — ${patient.nombre || 'Paciente'}`,
    width: 940,
    height: 1100,
  });
}
