import type { Patient, Finanzas } from '../types.ts';
import type { NotaMedicaNom004 } from '../types/nom004.ts';
import { emptyNotaNom004 } from '../types/nom004.ts';
import {
  HOSPITAL_NAME as STATIC_HOSPITAL_NAME,
  HOSPITAL_TAGLINE as STATIC_HOSPITAL_TAGLINE,
  HOSPITAL_ADDRESS as STATIC_HOSPITAL_ADDRESS,
  HOSPITAL_PHONE as STATIC_HOSPITAL_PHONE,
  HOSPITAL_LOGO_BASE64 as STATIC_HOSPITAL_LOGO_BASE64,
  HOSPITAL_LEGAL_NOTE as STATIC_HOSPITAL_LEGAL_NOTE,
} from '../constants/hospitalBranding.ts';
import {
  resolveActivePrintBranding,
  buildConfigurableWatermarkHtml,
  buildConfigurableTopMarginHtml,
} from '../types/printConfig';
import {
  formatFechaAtencion,
  generateSoapSummary,
  soapSummaryToHtml,
} from './generateSoapSummary.ts';
import { openHtmlInPrintWindow } from './printWindowHelper';

function getActiveHospName(): string {
  return resolveActivePrintBranding().name || STATIC_HOSPITAL_NAME;
}
function getActiveHospTagline(): string {
  return resolveActivePrintBranding().subtitle || STATIC_HOSPITAL_TAGLINE;
}
function getActiveHospAddress(): string {
  return resolveActivePrintBranding().address || STATIC_HOSPITAL_ADDRESS;
}
function getActiveHospPhone(): string {
  return resolveActivePrintBranding().phone || STATIC_HOSPITAL_PHONE;
}
function getActiveHospLogo(): string {
  return resolveActivePrintBranding().logoUrl || STATIC_HOSPITAL_LOGO_BASE64;
}
function getActiveHospLegalNote(): string {
  return resolveActivePrintBranding().footerLegalText || STATIC_HOSPITAL_LEGAL_NOTE;
}

export interface PrintPhysician {
  nombre: string;
  cedulaProfesional?: string;
  especialidad?: string;
}

import { sanitizeClinicalText } from './sanitizer.ts';

export function escapeHtml(value: string): string {
  if (!value) return '';
  const clean = sanitizeClinicalText(value);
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
  };
}

function buildPhysicianSignContent(
  physician: PrintPhysician | undefined,
  emptyHint: string,
): string {
  if (!physician) {
    return `
      <div class="sign-space"></div>
      <div class="sign-rule"></div>
      <div class="sign-hint">${emptyHint}</div>`;
  }

  const cedula = physician.cedulaProfesional
    ? `<div class="sign-cedula">CÉDULA PROFESIONAL: ${escapeHtml(physician.cedulaProfesional)}</div>`
    : '';
  const especialidad = physician.especialidad
    ? `<div class="sign-specialty">${escapeHtml(physician.especialidad)}</div>`
    : '';

  return `
    <div class="sign-space"></div>
    <div class="sign-rule"></div>
    <div class="sign-name">${escapeHtml(physician.nombre)}</div>
    ${cedula}
    ${especialidad}`;
}

function buildClinicalSignFooter(physician?: PrintPhysician): string {
  return `<div class="sign-block">${buildPhysicianSignContent(physician, 'Nombre y cédula del médico tratante')}</div>`;
}

function buildResumenSignatureBlock(physician?: PrintPhysician): string {
  return `<div class="signature-block">${buildPhysicianSignContent(physician, 'Nombre y cédula del médico tratante')}</div>`;
}

export function buildPhysicianFooterHtml(physician?: PrintPhysician): string {
  return buildClinicalSignFooter(physician);
}

export interface PrintToolbarOptions {
  patientId?: string;
  patientNombre?: string;
  docType?: 'solicitud_laboratorio' | 'solicitud_imagenologia' | 'receta' | 'historia_clinica' | 'general' | string;
  createdAt?: string | number;
  enableInlineEdit?: boolean;
  allowAddStudies?: boolean;
}

export function buildPrintToolbar(title: string, options?: PrintToolbarOptions): string {
  const patientId = options?.patientId ? escapeHtml(options.patientId) : '';
  const docType = options?.docType ? escapeHtml(options.docType) : 'general';
  const createdAtMs = typeof options?.createdAt === 'number'
    ? options.createdAt
    : (options?.createdAt ? new Date(options.createdAt).getTime() : Date.now());
  const enableEdit = options?.enableInlineEdit !== false;
  const b = resolveActivePrintBranding();
  const watermarkHtml = buildConfigurableWatermarkHtml(b);
  const topSpacerHtml = buildConfigurableTopMarginHtml(b);

  return `
  <style>
    :root { --msw-print-accent: ${escapeHtml(b.accentColor)}; }
    .header, .rx-header, .doc-footer-static { border-color: ${escapeHtml(b.accentColor)} !important; }
    .hosp-info h1, .rx-hosp-info .rx-hospital, .box-title, .rx-body-title, .rx-copy-label, .sec-title { color: ${escapeHtml(b.accentColor)} !important; }
    .rx-copy-label { border-color: ${escapeHtml(b.accentColor)} !important; }
    ${b.headerLayout === 'centered' ? '.header, .rx-header { flex-direction: column !important; text-align: center !important; } .header-left, .rx-header-left { flex-direction: column !important; justify-content: center !important; }' : ''}
    ${b.isPreprinted ? '.header-left, .rx-header-left { display: none !important; }' : !b.showLogo ? '.hosp-logo, .rx-logo { display: none !important; }' : ''}
    .editing-active .editable-clinical-data {
      outline: 1.5px dashed #0284c7 !important;
      background-color: rgba(2, 132, 199, 0.06) !important;
      border-radius: 3px !important;
      cursor: text !important;
      min-height: 14px;
      padding: 1px 4px !important;
      transition: background 0.15s ease, outline 0.15s ease;
    }
    .editing-active .editable-clinical-data:focus {
      outline: 2px solid #0284c7 !important;
      background-color: rgba(2, 132, 199, 0.12) !important;
      box-shadow: 0 0 0 2px rgba(2, 132, 199, 0.18) !important;
    }
    .btn-del-study {
      background: #fee2e2;
      color: #b91c1c;
      border: 1px solid #fca5a5;
      border-radius: 3px;
      cursor: pointer;
      font-size: 8.5px;
      font-weight: 800;
      padding: 1px 4px;
      line-height: 1;
      transition: background 0.15s, color 0.15s;
    }
    .btn-del-study:hover {
      background: #ef4444;
      color: #fff;
    }
    @media print {
      .editing-active .editable-clinical-data {
        outline: none !important;
        background: transparent !important;
        padding: 0 !important;
        box-shadow: none !important;
      }
      .row-action-col, .add-study-container, .btn-del-study, .no-print {
        display: none !important;
      }
    }
  </style>

  <div class="no-print" style="position:sticky;top:0;z-index:9999;background:#0f172a;color:#f8fafc;padding:10px 16px;display:flex;align-items:center;justify-content:space-between;gap:12px;border-radius:8px;margin-bottom:14px;box-shadow:0 4px 12px rgba(0,0,0,0.25);font-family:-apple-system,BlinkMacSystemFont,sans-serif;">
    <div style="display:flex;align-items:center;gap:10px;min-width:0;">
      <span style="background:#0284c7;color:#fff;font-size:10px;font-weight:800;padding:3px 8px;border-radius:4px;text-transform:uppercase;letter-spacing:.5px;white-space:nowrap;">Documento Clínico</span>
      <span style="font-size:12px;font-weight:700;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${escapeHtml(title)}</span>
    </div>

    <div style="display:flex;align-items:center;gap:8px;shrink:0;">
      <div id="nom004TimerContainer" style="display:flex;align-items:center;gap:6px;background:#1e293b;border:1px solid #334155;padding:4px 10px;border-radius:6px;font-size:11px;font-family:ui-monospace,monospace;white-space:nowrap;">
        <span style="color:#94a3b8;">Edición:</span>
        <span id="countdownTimer" style="color:#38bdf8;font-weight:800;">15:00</span>
      </div>

      ${enableEdit ? `
      <button type="button" id="toggleEditBtn" onclick="toggleDocumentEditing()" style="background:#1e293b;color:#38bdf8;border:1px solid #38bdf8;padding:6px 12px;border-radius:6px;font-size:12px;font-weight:700;cursor:pointer;display:flex;align-items:center;gap:5px;transition:all 0.15s ease;">
        Desbloquear y Editar
      </button>` : ''}

      <button type="button" onclick="window.print()" style="background:#0ea5e9;color:#fff;border:none;padding:6px 14px;border-radius:6px;font-size:12px;font-weight:700;cursor:pointer;display:flex;align-items:center;gap:5px;">
        Imprimir
      </button>
      <button type="button" onclick="window.close()" style="background:#334155;color:#fff;border:none;padding:6px 12px;border-radius:6px;font-size:12px;font-weight:600;cursor:pointer;">
        Cerrar
      </button>
    </div>
  </div>

  <div id="editAlert" class="no-print" style="display:none;background:#eff6ff;border:1px solid #3b82f6;color:#1e40af;padding:9px 14px;border-radius:6px;font-size:11px;font-weight:600;margin-bottom:12px;font-family:-apple-system,sans-serif;box-shadow:0 2px 6px rgba(0,0,0,0.06);">
    💡 <strong>Modo de Edición Activo:</strong> Solo los campos capturados para la solicitud (estudios, diagnóstico, indicaciones y notas) son editables (resaltados en azul punteado). Encabezados institucionales, logotipos y firmas permanecen protegidos. Utilice <strong>➕ Agregar Estudio</strong> para añadir renglones. Al terminar, pulse <strong>"💾 Guardar y Finalizar"</strong> para guardar permanentemente en el expediente.
  </div>

  <div id="saveSuccessAlert" class="no-print" style="display:none;background:#ecfdf5;border:1px solid #10b981;color:#065f46;padding:9px 14px;border-radius:6px;font-size:11px;font-weight:700;margin-bottom:12px;font-family:-apple-system,sans-serif;box-shadow:0 2px 6px rgba(0,0,0,0.06);">
    ✅ <strong>¡Cambios Guardados Permanentemente!</strong> La solicitud se ha sincronizado en todo el sistema y en el expediente digital del paciente.
  </div>

  <div id="lockExpiredAlert" class="no-print" style="display:none;background:#fef2f2;border:1px solid #ef4444;color:#991b1b;padding:9px 14px;border-radius:6px;font-size:11px;font-weight:700;margin-bottom:12px;font-family:-apple-system,sans-serif;">
    🔒 <strong>Edición Bloqueada:</strong> Han concluido los 15 minutos legales desde la emisión de la solicitud. El expediente es inmutable y no puede modificarse ni eliminarse.
  </div>

  <script>
    var isEditing = false;
    var docTimestamp = ${createdAtMs};
    var GRACE_PERIOD_MS = 15 * 60 * 1000;
    var patientId = '${patientId}';
    var docType = '${docType}';

    function updateGraceTimer() {
      var now = Date.now();
      var elapsed = now - docTimestamp;
      var remaining = GRACE_PERIOD_MS - elapsed;
      var timerEl = document.getElementById('countdownTimer');
      var timerContainer = document.getElementById('nom004TimerContainer');
      var editBtn = document.getElementById('toggleEditBtn');

      if (remaining <= 0) {
        if (timerEl) timerEl.innerText = '00:00 (Expirado)';
        if (timerContainer) {
          timerContainer.style.background = '#450a0a';
          timerContainer.style.borderColor = '#ef4444';
          timerContainer.innerHTML = '<span style="color:#fca5a5;font-weight:700;">Bloqueado (>15 min)</span>';
        }
        if (editBtn) {
          editBtn.disabled = true;
          editBtn.style.opacity = '0.5';
          editBtn.style.cursor = 'not-allowed';
          editBtn.innerHTML = 'Bloqueado (>15m)';
          editBtn.title = 'El tiempo reglamentario de 15 minutos para editar ha concluido.';
        }
        if (isEditing) {
          toggleDocumentEditing(true);
        }
        return false;
      }

      var mins = Math.floor(remaining / 60000);
      var secs = Math.floor((remaining % 60000) / 1000);
      var formatted = (mins < 10 ? '0' : '') + mins + ':' + (secs < 10 ? '0' : '') + secs;
      if (timerEl) {
        timerEl.innerText = formatted;
        if (mins < 3) {
          timerEl.style.color = '#f87171';
        }
      }
      return true;
    }

    setInterval(updateGraceTimer, 1000);
    setTimeout(updateGraceTimer, 10);

    function toggleDocumentEditing(forceLock) {
      var canEdit = updateGraceTimer();
      var editAlert = document.getElementById('editAlert');
      var editBtn = document.getElementById('toggleEditBtn');

      if (forceLock || isEditing) {
        isEditing = false;
        document.body.classList.remove('editing-active');

        var editables = document.querySelectorAll('.editable-clinical-data');
        editables.forEach(function(el) {
          el.contentEditable = 'false';
        });

        document.querySelectorAll('.add-study-container').forEach(function(el) { el.style.display = 'none'; });
        document.querySelectorAll('.row-action-col').forEach(function(el) { el.style.display = 'none'; });

        if (editAlert) editAlert.style.display = 'none';
        if (editBtn) {
          editBtn.innerHTML = 'Desbloquear y Editar';
          editBtn.style.background = '#1e293b';
          editBtn.style.borderColor = '#38bdf8';
          editBtn.style.color = '#38bdf8';
        }

        if (!forceLock) {
          saveDocumentChanges();
        }
      } else {
        if (!canEdit) {
          var lockAlert = document.getElementById('lockExpiredAlert');
          if (lockAlert) lockAlert.style.display = 'block';
          return;
        }

        isEditing = true;
        document.body.classList.add('editing-active');

        var editables = document.querySelectorAll('.editable-clinical-data');
        if (editables.length === 0) {
          var fallbackNodes = document.querySelectorAll('.clinical-content, .doc-body, .note-body');
          fallbackNodes.forEach(function(el) { el.contentEditable = 'true'; });
        } else {
          editables.forEach(function(el) {
            el.contentEditable = 'true';
          });
        }

        document.querySelectorAll('.add-study-container').forEach(function(el) { el.style.display = 'block'; });
        document.querySelectorAll('.row-action-col').forEach(function(el) { el.style.display = 'table-cell'; });

        if (editAlert) editAlert.style.display = 'block';
        if (editBtn) {
          editBtn.innerHTML = 'Guardar y Finalizar';
          editBtn.style.background = '#059669';
          editBtn.style.borderColor = '#10b981';
          editBtn.style.color = '#ffffff';
        }
      }
    }

    function addNewStudyRow(kind) {
      var tbody = document.getElementById('studiesTableBody');
      if (!tbody) return;
      var tr = document.createElement('tr');
      tr.className = 'study-row';

      var isImaging = kind === 'imagenologia' || kind === 'solicitud_imagenologia';
      var sampleText = isImaging ? 'Proyecciones Estándar' : 'Tubo Estándar';

      tr.innerHTML =
        '<td class="chk">[✓]</td>' +
        '<td class="editable-clinical-data" data-field-key="estudio_item" contenteditable="true" style="outline: 1.5px dashed #0284c7 !important; background-color: rgba(2, 132, 199, 0.08) !important; border-radius: 3px !important; min-height: 14px; padding: 2px 4px !important;"><strong>Nuevo estudio a solicitar...</strong></td>' +
        '<td>' + sampleText + '</td>' +
        '<td style="text-align:right;font-weight:800;">URGENTE</td>' +
        '<td class="no-print row-action-col" style="width:24px;text-align:center;"><button type="button" class="btn-del-study" onclick="removeStudyRow(this)" title="Eliminar estudio"><svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" style="display:inline-block;vertical-align:middle;"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg></button></td>';

      tbody.appendChild(tr);

      var newCell = tr.querySelector('[data-field-key="estudio_item"]');
      if (newCell) {
        newCell.focus();
        try {
          var range = document.createRange();
          range.selectNodeContents(newCell);
          var sel = window.getSelection();
          sel.removeAllRanges();
          sel.addRange(range);
        } catch(e) {}
      }
    }

    function removeStudyRow(btn) {
      var row = btn.closest('tr');
      if (row) {
        row.remove();
      }
    }

    function saveDocumentChanges() {
      var studyNodes = document.querySelectorAll('[data-field-key="estudio_item"]');
      var studyList = [];
      studyNodes.forEach(function(node) {
        var txt = (node.innerText || node.textContent || '').trim();
        if (txt && txt !== 'Nuevo estudio a solicitar...' && txt !== '[ ]') {
          studyList.push(txt);
        }
      });
      var estudiosStr = studyList.join('\\n');

      var dxNode = document.querySelector('[data-field-key="diagnostico"]');
      var diagnosticoStr = dxNode ? (dxNode.innerText || dxNode.textContent || '').trim() : '';

      var indNode = document.querySelector('[data-field-key="indicaciones"]');
      var indicacionesStr = indNode ? (indNode.innerText || indNode.textContent || '').trim() : '';

      var notasNode = document.querySelector('[data-field-key="notas"]');
      var notasStr = notasNode ? (notasNode.innerText || notasNode.textContent || '').trim() : '';
      if (notasStr === 'Sin notas adicionales.' || notasStr === 'Haga clic para agregar notas clínicas adicionales...') {
        notasStr = '';
      }

      var nowIso = new Date().toISOString();
      var payload = {
        estudios: estudiosStr,
        diagnostico: diagnosticoStr,
        indicaciones: indicacionesStr,
        notas: notasStr,
        editedAt: nowIso
      };

      if (patientId) {
        if (window.opener && !window.opener.closed) {
          try {
            window.opener.postMessage({
              type: 'MEDISWIFT_UPDATE_SOLICITUD',
              patientId: patientId,
              docType: docType,
              payload: payload
            }, '*');
          } catch(e) {
            console.warn('postMessage to opener failed:', e);
          }
        }

        try {
          localStorage.setItem('mediswift_print_edit_sync', JSON.stringify({
            patientId: patientId,
            docType: docType,
            payload: payload,
            timestamp: Date.now()
          }));

          var tplId = (docType === 'solicitud_imagenologia' || docType === 'sol_imagen') ? 'sol_imagen' : 'sol_lab';
          var k1 = 'mediswift_patient_formato_' + patientId + '_' + tplId;
          var k2 = 'mediswift_draft_formato_' + patientId + '_' + tplId;
          var cur = {};
          try { cur = JSON.parse(localStorage.getItem(k1) || '{}'); } catch(e){}
          cur.estudios = estudiosStr;
          if (diagnosticoStr) {
            cur.diagnostico = diagnosticoStr;
            cur.diagnosticoPresuntivo = diagnosticoStr;
          }
          if (indicacionesStr) {
            cur.indicacionesMuestra = indicacionesStr;
            cur.indicacionesPreparacion = indicacionesStr;
          }
          if (notasStr) cur.notas = notasStr;
          cur.editedAt = nowIso;
          localStorage.setItem(k1, JSON.stringify(cur));
          localStorage.setItem(k2, JSON.stringify(cur));
        } catch(e) {
          console.warn('localStorage sync failed:', e);
        }
      }

      var okAlert = document.getElementById('saveSuccessAlert');
      if (okAlert) {
        okAlert.style.display = 'block';
        setTimeout(function() {
          okAlert.style.display = 'none';
        }, 4500);
      }
    }
  </script>
  ${watermarkHtml}
  ${topSpacerHtml}`;
}

export function printClinicalDocument(
  title: string,
  contentHtml: string,
  logoSrc?: string,
  physician?: PrintPhysician,
) {
  const win = window.open('', '_blank', 'width=850,height=1100');
  if (!win) {
    alert('Permite ventanas emergentes para visualizar el documento.');
    return;
  }

  const logoImg = logoSrc || getActiveHospLogo();
  const logoBlock = `<img src="${logoImg}" alt="${escapeHtml(getActiveHospName())}" class="hosp-logo" />`;

  win.document.write(`<!DOCTYPE html>
<html lang="es">
<head>
  <meta charset="UTF-8" />
  <title>${escapeHtml(title)}</title>
  <style>
    @page { margin: 1.2cm; size: letter; }
    * { box-sizing: border-box; }
    body {
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Arial, sans-serif;
      color: #0f172a;
      margin: 0;
      padding: 20px;
      font-size: 11px;
      line-height: 1.45;
    }
    .header {
      display: flex;
      align-items: center;
      justify-content: space-between;
      border-bottom: 2.5px solid #1F4E79;
      padding-bottom: 10px;
      margin-bottom: 18px;
      gap: 14px;
    }
    .header-left {
      display: flex;
      align-items: center;
      gap: 12px;
    }
    .hosp-logo {
      height: 52px;
      width: auto;
      max-width: 190px;
      object-fit: contain;
      display: block;
    }
    .hosp-info h1 {
      font-size: 13pt;
      font-weight: 900;
      color: #1F4E79;
      margin: 0;
      text-transform: uppercase;
      line-height: 1.15;
    }
    .hosp-info p {
      font-size: 8pt;
      color: #475569;
      margin: 2px 0 0 0;
      font-weight: 600;
    }
    .header-right {
      text-align: right;
    }
    .doc-title {
      font-size: 13pt;
      font-weight: 800;
      color: #0f172a;
      text-transform: uppercase;
      margin: 0 0 2px;
    }
    .meta { font-size: 8pt; color: #64748b; }
    .section { margin: 14px 0; }
    .section-title {
      font-size: 10pt;
      font-weight: 800;
      color: #1F4E79;
      border-bottom: 1.5px solid #cbd5e1;
      padding-bottom: 3px;
      margin-bottom: 8px;
      text-transform: uppercase;
    }
    .grid { display: grid; grid-template-columns: 1fr 1fr; gap: 6px 20px; }
    .field { display: flex; gap: 8px; }
    .label { color: #64748b; min-width: 110px; font-weight: 600; }
    .value { font-weight: 600; color: #0f172a; }
    ul.studies { margin: 0; padding-left: 18px; }
    ul.studies li { margin: 4px 0; }
    .notes { white-space: pre-wrap; background: #f8fafc; border: 1px solid #e2e8f0; padding: 10px; border-radius: 4px; min-height: 60px; }
    .footer { margin-top: 36px; border-top: 1px solid #e2e8f0; padding-top: 14px; }
    .sign-block { margin-top: 30px; text-align: center; }
    .sign-space { height: 32px; }
    .sign-rule { border-top: 1.5px solid #0f172a; width: 260px; margin: 0 auto; }
    .sign-name { font-size: 10pt; font-weight: 800; color: #0f172a; margin-top: 5px; }
    .sign-cedula { font-size: 8.5pt; margin-top: 2px; color: #334155; font-weight: 600; }
    .sign-specialty { font-size: 8pt; margin-top: 1px; color: #64748b; text-transform: uppercase; }
    .sign-hint { font-size: 8.5pt; margin-top: 5px; color: #64748b; }
    .doc-footer-static {
      margin-top: 24px;
      padding-top: 8px;
      border-top: 1.5px solid #1F4E79;
      text-align: center;
      font-size: 8pt;
      color: #475569;
      line-height: 1.4;
    }
    .doc-footer-static strong { color: #0f172a; }
    @media print {
      body { padding: 0; }
      .no-print { display: none !important; }
    }
  </style>
</head>
<body>
  ${buildPrintToolbar(title)}

  <div class="header">
    <div class="header-left">
      ${logoBlock}
      <div class="hosp-info">
        <h1>${escapeHtml(getActiveHospName())}</h1>
        <p>${escapeHtml(getActiveHospTagline())}</p>
      </div>
    </div>
    <div class="header-right">
      <div class="doc-title">${escapeHtml(title)}</div>
      <div class="meta">Fecha de emisión: ${new Date().toLocaleString('es-MX')}</div>
    </div>
  </div>

  ${contentHtml}

  <div class="footer">
    ${buildClinicalSignFooter(physician)}
  </div>

  <footer class="doc-footer-static">
    <div><strong>${escapeHtml(getActiveHospName())}</strong> · ${escapeHtml(getActiveHospTagline())}</div>
    <div style="font-size:7.5pt;color:#64748b;margin-top:1px;">${escapeHtml(getActiveHospAddress())} · ${escapeHtml(getActiveHospPhone())}</div>
    <div style="font-size:7pt;color:#94a3b8;margin-top:2px;text-transform:uppercase;">${escapeHtml(getActiveHospLegalNote())}</div>
  </footer>
</body>
</html>`);
  win.document.close();
}

export function printResumenDerechohabiencia(
  patient: Patient,
  logoSrc?: string,
  physician?: PrintPhysician,
  htmlBody?: string,
  /** Título y destinatario capturados en el editor de formatos (opcionales). */
  headerOverride?: { title?: string; recipient?: string },
) {
  const win = window.open('', '_blank', 'width=850,height=1100');
  if (!win) {
    alert('Permite ventanas emergentes para imprimir.');
    return;
  }

  const docTitle = headerOverride?.title?.trim() || 'Resumen Médico de Atención';
  const docRecipient = headerOverride?.recipient?.trim() || 'A quien corresponda';
  const fechaAtencion = formatFechaAtencion(patient);
  const paragraphs = generateSoapSummary(patient);
  const bodyHtml = htmlBody && /<[a-z][\s\S]*>/i.test(htmlBody)
    ? `<div class="rm-prose">${htmlBody}</div>`
    : soapSummaryToHtml(paragraphs);

  const logoImg = logoSrc || getActiveHospLogo();
  const logoBlock = `<img src="${logoImg}" alt="${escapeHtml(getActiveHospName())}" class="hosp-logo" />`;

  win.document.write(`<!DOCTYPE html>
<html lang="es">
<head>
  <meta charset="UTF-8" />
  <title>Resumen médico — ${escapeHtml(patient.nombre)}</title>
  <style>
    @page { margin: 1.2cm; size: letter; }
    * { box-sizing: border-box; }
    body {
      font-family: 'Times New Roman', Times, serif;
      color: #0f172a;
      margin: 0;
      padding: 24px 28px;
      font-size: 12pt;
      line-height: 1.55;
    }
    .prose, .rm-prose, .rm-prose p {
      font-family: 'Times New Roman', Times, serif;
      font-size: 12pt;
      text-align: justify;
    }
    .header {
      display: flex;
      align-items: center;
      justify-content: space-between;
      border-bottom: 2.5px solid #1F4E79;
      padding-bottom: 10px;
      margin-bottom: 16px;
      gap: 14px;
    }
    .header-left {
      display: flex;
      align-items: center;
      gap: 12px;
    }
    .hosp-logo {
      height: 52px;
      width: auto;
      max-width: 190px;
      object-fit: contain;
      display: block;
    }
    .hosp-info h1 {
      font-size: 13pt;
      font-weight: 900;
      color: #1F4E79;
      margin: 0;
      text-transform: uppercase;
      line-height: 1.15;
    }
    .hosp-info p {
      font-size: 8pt;
      color: #475569;
      margin: 2px 0 0 0;
      font-weight: 600;
    }
    .header-right {
      text-align: right;
    }
    .doc-title {
      font-size: 12pt;
      font-weight: 800;
      color: #0f172a;
      text-transform: uppercase;
      margin: 0 0 2px;
    }
    .doc-subtitle {
      font-size: 8pt;
      color: #64748b;
      font-style: italic;
    }
    .patient-block {
      background: #f8fafc;
      border: 1px solid #cbd5e1;
      border-radius: 6px;
      padding: 10px 14px;
      margin-bottom: 16px;
      font-size: 9.5pt;
    }
    .patient-row {
      display: flex;
      gap: 8px;
      margin: 2px 0;
    }
    .patient-label {
      color: #64748b;
      min-width: 130px;
      font-weight: 600;
    }
    .patient-value {
      font-weight: 700;
      color: #0f172a;
    }
    .prose {
      margin: 0 0 12px;
      text-align: justify;
      font-size: 10pt;
    }
    .signature-block {
      margin-top: 30px;
      page-break-inside: avoid;
    }
    .sign-space { height: 32px; }
    .sign-rule {
      border-top: 1.5px solid #0f172a;
      width: 280px;
      margin: 0 auto;
    }
    .sign-name {
      text-align: center;
      font-size: 10pt;
      font-weight: 800;
      color: #0f172a;
      margin-top: 5px;
    }
    .sign-cedula {
      text-align: center;
      font-size: 8.5pt;
      color: #334155;
      font-weight: 600;
      margin-top: 2px;
    }
    .sign-specialty {
      text-align: center;
      font-size: 8pt;
      color: #64748b;
      margin-top: 1px;
      text-transform: uppercase;
    }
    .sign-hint {
      text-align: center;
      font-size: 8.5pt;
      color: #64748b;
      margin-top: 5px;
    }
    .doc-footer-static {
      margin-top: 24px;
      padding-top: 8px;
      border-top: 1.5px solid #1F4E79;
      text-align: center;
      font-size: 8pt;
      color: #475569;
      line-height: 1.4;
      page-break-inside: avoid;
    }
    .doc-footer-static strong { color: #0f172a; }
    @media print {
      body { padding: 0; max-height: none; }
      .no-print { display: none !important; }
    }
  </style>
</head>
<body>
  ${buildPrintToolbar('Resumen Médico de Atención — ' + patient.nombre)}

  <div class="header">
    <div class="header-left">
      ${logoBlock}
      <div class="hosp-info">
        <h1>${escapeHtml(getActiveHospName())}</h1>
        <p>${escapeHtml(getActiveHospTagline())}</p>
      </div>
    </div>
    <div class="header-right">
      <div class="doc-title">${escapeHtml(docTitle)}</div>
      <div class="doc-subtitle">${escapeHtml(docRecipient)}</div>
    </div>
  </div>

  <div class="patient-block">
    <div class="patient-row">
      <span class="patient-label">Nombre completo:</span>
      <span class="patient-value">${escapeHtml(patient.nombre)}</span>
    </div>
    <div class="patient-row">
      <span class="patient-label">Edad:</span>
      <span class="patient-value">${patient.edad || '—'} años</span>
    </div>
    <div class="patient-row">
      <span class="patient-label">Fecha de atención:</span>
      <span class="patient-value">${escapeHtml(fechaAtencion)}</span>
    </div>
  </div>

  ${bodyHtml}

  ${buildResumenSignatureBlock(physician)}

  <footer class="doc-footer-static">
    <div><strong>${escapeHtml(getActiveHospName())}</strong> · ${escapeHtml(getActiveHospTagline())}</div>
    <div style="font-size:7.5pt;color:#64748b;margin-top:1px;">${escapeHtml(getActiveHospAddress())} · ${escapeHtml(getActiveHospPhone())}</div>
    <div style="font-size:7pt;color:#94a3b8;margin-top:2px;text-transform:uppercase;">${escapeHtml(getActiveHospLegalNote())}</div>
  </footer>
</body>
</html>`);
  win.document.close();
}

function formatRecetaText(receta: string): string {
  return escapeHtml(receta.trim()).replace(/\n/g, '<br />');
}

function buildRecetaSlipHtml(
  patient: Patient,
  recetaHtml: string,
  fechaAtencion: string,
  physician: PrintPhysician | undefined,
  logoSrc: string | undefined,
  copyLabel: string,
): string {
  const logoImg = logoSrc || getActiveHospLogo();
  const logo = `<img src="${logoImg}" alt="${escapeHtml(getActiveHospName())}" class="rx-logo" />`;

  const physicianBlock = `<div class="rx-physician">${buildPhysicianSignContent(
    physician,
    'Nombre y cédula del médico que prescribe',
  )}</div>`;

  return `
    <section class="rx-slip">
      <div class="rx-copy-label">${copyLabel}</div>
      <header class="rx-header">
        <div class="rx-header-left">
          ${logo}
          <div class="rx-hosp-info">
            <div class="rx-hospital">${escapeHtml(getActiveHospName())}</div>
            <div class="rx-tagline">${escapeHtml(getActiveHospTagline())}</div>
          </div>
        </div>
        <div class="rx-title">Receta Médica</div>
      </header>
      <div class="rx-patient">
        <div><span class="rx-lbl">Paciente:</span> <strong>${escapeHtml(patient.nombre)}</strong></div>
        <div class="rx-patient-meta">
          <span>Edad: ${patient.edad || '—'} años</span>
          <span>Folio: ${escapeHtml(patient.id)}</span>
          <span>Fecha: ${escapeHtml(fechaAtencion)}</span>
        </div>
      </div>
      <div class="rx-body">
        <div class="rx-body-title">Prescripción e Indicaciones</div>
        <div class="rx-prescription editable-clinical-data" data-field-key="prescripcion" contenteditable="false">${recetaHtml || '<em>Sin medicamentos indicados</em>'}</div>
      </div>
      ${physicianBlock}
      <footer class="rx-footer">
        <div>${escapeHtml(getActiveHospAddress())} · ${escapeHtml(getActiveHospPhone())}</div>
      </footer>
    </section>`;
}

export function printRecetaMedica(
  patient: Patient,
  recetaText: string,
  logoSrc?: string,
  physician?: PrintPhysician,
) {
  if (!recetaText.trim()) {
    alert('Capture la prescripción antes de imprimir la receta.');
    return;
  }

  const win = window.open('', '_blank', 'width=850,height=1100');
  if (!win) {
    alert('Permite ventanas emergentes para imprimir.');
    return;
  }

  const fechaAtencion = formatFechaAtencion(patient);
  const recetaHtml = formatRecetaText(recetaText);
  const slipPatient = buildRecetaSlipHtml(patient, recetaHtml, fechaAtencion, physician, logoSrc, 'Original — Paciente');
  const slipHospital = buildRecetaSlipHtml(patient, recetaHtml, fechaAtencion, physician, logoSrc, 'Copia — Expediente');

  win.document.write(`<!DOCTYPE html>
<html lang="es">
<head>
  <meta charset="UTF-8" />
  <title>Receta — ${escapeHtml(patient.nombre)}</title>
  <style>
    @page { size: letter portrait; margin: 0.35cm; }
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body {
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Arial, sans-serif;
      color: #0f172a;
      background: #fff;
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
    }
    .rx-sheet {
      width: 8.5in;
      height: 11in;
      margin: 0 auto;
      display: flex;
      flex-direction: column;
    }
    .rx-slip {
      flex: 0 0 5.5in;
      height: 5.5in;
      max-height: 5.5in;
      padding: 0.25in 0.35in 0.2in;
      position: relative;
      overflow: hidden;
      display: flex;
      flex-direction: column;
    }
    .rx-cut-line {
      flex: 0 0 0;
      border-top: 1px dashed #94a3b8;
      text-align: center;
      font-size: 7pt;
      color: #94a3b8;
      letter-spacing: 0.5px;
      position: relative;
      margin: 0 0.2in;
    }
    .rx-cut-line span {
      position: relative;
      top: -7px;
      background: #fff;
      padding: 0 10px;
    }
    .rx-copy-label {
      position: absolute;
      top: 6px;
      right: 10px;
      font-size: 7pt;
      font-weight: 800;
      text-transform: uppercase;
      letter-spacing: 0.5px;
      color: #1F4E79;
      border: 1px solid #1F4E79;
      padding: 1px 6px;
      border-radius: 3px;
    }
    .rx-header {
      display: flex;
      justify-content: space-between;
      align-items: center;
      border-bottom: 2px solid #1F4E79;
      padding-bottom: 4px;
      margin-bottom: 6px;
      flex-shrink: 0;
      gap: 8px;
    }
    .rx-header-left {
      display: flex;
      align-items: center;
      gap: 8px;
    }
    .rx-logo { height: 38px; width: auto; object-fit: contain; }
    .rx-hosp-info .rx-hospital {
      font-size: 9pt;
      font-weight: 900;
      color: #1F4E79;
      text-transform: uppercase;
      line-height: 1.1;
    }
    .rx-hosp-info .rx-tagline {
      font-size: 6.5pt;
      color: #475569;
    }
    .rx-title {
      font-size: 10.5pt;
      font-weight: 800;
      color: #0f172a;
      text-transform: uppercase;
      letter-spacing: 0.3px;
    }
    .rx-patient {
      font-size: 8pt;
      margin-bottom: 6px;
      flex-shrink: 0;
      background: #f8fafc;
      padding: 4px 8px;
      border-radius: 4px;
      border: 1px solid #e2e8f0;
    }
    .rx-lbl { color: #64748b; font-weight: 600; }
    .rx-patient-meta {
      display: flex;
      flex-wrap: wrap;
      gap: 4px 12px;
      font-size: 7pt;
      color: #475569;
      margin-top: 2px;
    }
    .rx-body {
      flex: 1;
      min-height: 0;
      margin-bottom: 4px;
    }
    .rx-body-title {
      font-size: 7.5pt;
      font-weight: 800;
      text-transform: uppercase;
      color: #1F4E79;
      margin-bottom: 3px;
      letter-spacing: 0.3px;
      border-bottom: 1px solid #e2e8f0;
      padding-bottom: 1px;
    }
    .rx-prescription {
      font-size: 8.5pt;
      line-height: 1.35;
      word-break: break-word;
      max-height: 2.2in;
      overflow: hidden;
      color: #1e293b;
    }
    .rx-physician {
      flex-shrink: 0;
      margin-top: auto;
      padding-top: 2px;
      border-top: 1px solid #e2e8f0;
      font-size: 7.5pt;
      text-align: center;
    }
    .rx-physician .sign-space { height: 22px; }
    .rx-physician .sign-rule { width: 180px; border-top: 1px solid #0f172a; margin: 0 auto 2px; }
    .rx-physician .sign-name { font-size: 8pt; font-weight: 800; color: #0f172a; }
    .rx-physician .sign-cedula { font-size: 7pt; color: #475569; font-weight: 600; }
    .rx-physician .sign-specialty { font-size: 6.5pt; color: #64748b; text-transform: uppercase; }
    .rx-physician .sign-hint { font-size: 7pt; color: #64748b; }
    .rx-footer {
      text-align: center;
      font-size: 6.5pt;
      color: #94a3b8;
      margin-top: 2px;
      border-top: 0.5px solid #e2e8f0;
      padding-top: 2px;
    }
    @media print {
      body { margin: 0; }
      .rx-sheet { page-break-after: avoid; }
      .no-print { display: none !important; }
    }
    @media screen {
      body { padding: 12px; background: #e2e8f0; }
      .rx-sheet { box-shadow: 0 2px 12px rgba(0,0,0,0.15); background: #fff; }
    }
  </style>
</head>
<body>
  ${buildPrintToolbar('Receta Médica Oficial — ' + patient.nombre, {
    patientId: patient.id,
    patientNombre: (patient as any).nombreCompleto || patient.nombre,
    docType: 'receta',
    createdAt: Date.now(),
    enableInlineEdit: true,
  })}

  <div class="rx-sheet">
    ${slipPatient}
    <div class="rx-cut-line"><span>✂ Recortar por aquí — media carta (2 por hoja)</span></div>
    ${slipHospital}
  </div>
</body>
</html>`);
  win.document.close();
}

/**
 * Imprime la Hoja de Triage y Signos Vitales con formato oficial.
 */
export function printTriageSheet(
  patient: Patient,
  logoUrl?: string,
  physician?: PrintPhysician,
) {
  const win = window.open('', '_blank');
  if (!win) return;

  const signos = patient.signosVitales || {};
  const logoImg = logoUrl || getActiveHospLogo();
  const logo = `<img src="${logoImg}" alt="${escapeHtml(getActiveHospName())}" class="hosp-logo" />`;

  // PAM & Shock index
  let pam = '—';
  let shockIndex = '—';
  if (signos.ta && signos.ta.includes('/')) {
    const [pas, pad] = signos.ta.split('/').map(Number);
    if (!isNaN(pas) && !isNaN(pad) && pas > 0 && pad > 0) {
      pam = `${Math.round((2 * pad + pas) / 3)} mmHg`;
      if (signos.fc && !isNaN(Number(signos.fc))) {
        shockIndex = (Number(signos.fc) / pas).toFixed(2);
      }
    }
  }

  win.document.write(`<!DOCTYPE html>
<html lang="es">
<head>
  <meta charset="UTF-8" />
  <title>Hoja de Triage — ${escapeHtml(patient.nombre)}</title>
  <style>
    body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; padding: 20px; color: #0f172a; }
    .header {
      display: flex;
      align-items: center;
      justify-content: space-between;
      border-bottom: 2.5px solid #1F4E79;
      padding-bottom: 10px;
      margin-bottom: 16px;
      gap: 14px;
    }
    .header-left {
      display: flex;
      align-items: center;
      gap: 12px;
    }
    .hosp-logo {
      height: 52px;
      width: auto;
      max-width: 190px;
      object-fit: contain;
      display: block;
    }
    .hosp-info h1 {
      font-size: 13pt;
      font-weight: 900;
      color: #1F4E79;
      margin: 0;
      text-transform: uppercase;
      line-height: 1.15;
    }
    .hosp-info p {
      font-size: 8pt;
      color: #475569;
      margin: 2px 0 0 0;
      font-weight: 600;
    }
    .title { font-size: 13pt; font-weight: 800; color: #0f172a; text-transform: uppercase; }
    .grid { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; margin-bottom: 16px; }
    .box { border: 1px solid #cbd5e1; border-radius: 8px; padding: 12px; }
    .box-title { font-size: 8.5pt; font-weight: 700; color: #1F4E79; text-transform: uppercase; margin-bottom: 8px; border-bottom: 1px solid #e2e8f0; padding-bottom: 4px; }
    .field { font-size: 9pt; margin-bottom: 4px; }
    .lbl { color: #64748b; font-weight: 600; }
    .vitals-grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 8px; text-align: center; margin-top: 8px; }
    .vital-cell { background: #f8fafc; border: 1px solid #cbd5e1; border-radius: 6px; padding: 8px; }
    .vital-val { font-size: 12pt; font-weight: 800; color: #1F4E79; }
    .vital-lbl { font-size: 7.5pt; color: #64748b; text-transform: uppercase; }
    .triage-tag { display: inline-block; padding: 3px 10px; border-radius: 10px; font-weight: 800; font-size: 9pt; }
    .tag-Rojo { background: #dc2626; color: white; }
    .tag-Amarillo { background: #f59e0b; color: #000; }
    .tag-Verde { background: #16a34a; color: #fff; }
    .sign-box { margin-top: 30px; text-align: center; }
    .sign-line { width: 220px; border-top: 1.5px solid #0f172a; margin: 0 auto 4px auto; }
    .doc-footer-static {
      margin-top: 24px;
      padding-top: 8px;
      border-top: 1.5px solid #1F4E79;
      text-align: center;
      font-size: 8pt;
      color: #475569;
      line-height: 1.4;
    }
    @media print {
      body { padding: 0; }
      .no-print { display: none !important; }
    }
  </style>
</head>
<body>
  ${buildPrintToolbar('Hoja de Triage y Signos Vitales — ' + patient.nombre)}

  <div class="header">
    <div class="header-left">
      ${logo}
      <div class="hosp-info">
        <h1>${escapeHtml(getActiveHospName())}</h1>
        <p>${escapeHtml(getActiveHospTagline())}</p>
      </div>
    </div>
    <div class="title">Evaluación Inicial de Triage y Signos Vitales</div>
  </div>

  <div class="grid">
    <div class="box">
      <div class="box-title">Datos del Paciente</div>
      <div class="field"><span class="lbl">Nombre:</span> <strong>${escapeHtml(patient.nombre)}</strong></div>
      <div class="field"><span class="lbl">Folio:</span> <span style="font-family:monospace;font-weight:bold;">${escapeHtml(patient.id)}</span></div>
      <div class="field"><span class="lbl">Edad / Sexo:</span> ${patient.edad || '—'} años · ${patient.sexo || '—'}</div>
      <div class="field"><span class="lbl">Aseguradora:</span> ${escapeHtml(patient.aseguradora || 'Particular')}</div>
    </div>
    <div class="box">
      <div class="box-title">Clasificación Triage</div>
      <div class="field"><span class="lbl">Prioridad:</span> <span class="triage-tag tag-${patient.prioridad}">${patient.prioridad || 'Verde'}</span></div>
      <div class="field"><span class="lbl">Fecha y hora:</span> ${escapeHtml(patient.fechaIngreso || '')} ${escapeHtml(patient.horaRecepcion || '')}</div>
      <div class="field"><span class="lbl">PAM Calculada:</span> <strong>${pam}</strong></div>
      <div class="field"><span class="lbl">Índice de Choque:</span> <strong>${shockIndex}</strong></div>
    </div>
  </div>

  <div class="box" style="margin-bottom:16px;">
    <div class="box-title">Signos Vitales Registrados</div>
    <div class="vitals-grid">
      <div class="vital-cell"><div class="vital-val">${escapeHtml(signos.ta || '—')}</div><div class="vital-lbl">T/A (mmHg)</div></div>
      <div class="vital-cell"><div class="vital-val">${escapeHtml(signos.fc || '—')}</div><div class="vital-lbl">FC (lpm)</div></div>
      <div class="vital-cell"><div class="vital-val">${escapeHtml(signos.fr || '—')}</div><div class="vital-lbl">FR (rpm)</div></div>
      <div class="vital-cell"><div class="vital-val">${escapeHtml(signos.temp || '—')} °C</div><div class="vital-lbl">Temperatura</div></div>
      <div class="vital-cell"><div class="vital-val">${escapeHtml(signos.satO2 || '—')} %</div><div class="vital-lbl">Sat. O₂</div></div>
      <div class="vital-cell"><div class="vital-val">${escapeHtml(signos.glucosa || '—')}</div><div class="vital-lbl">Glucemia (mg/dL)</div></div>
      <div class="vital-cell"><div class="vital-val">${pam}</div><div class="vital-lbl">Presión Media (PAM)</div></div>
      <div class="vital-cell"><div class="vital-val">${shockIndex}</div><div class="vital-lbl">Índice de Choque</div></div>
    </div>
  </div>

  <div class="box">
    <div class="box-title">Notas de Triage y Sintomatología</div>
    <p style="font-size:9pt;white-space:pre-wrap;margin:0;">${escapeHtml(signos.notasTriage || 'Sin observaciones adicionales registradas.')}</p>
  </div>

  <div class="sign-box">
    <div class="sign-line"></div>
    <div style="font-size:9pt;font-weight:bold;">${escapeHtml(physician?.nombre || 'Personal Médico / Enfermería Evaluador')}</div>
    ${physician?.cedulaProfesional ? `<div style="font-size:8pt;color:#64748b;">Cédula Profesional: ${escapeHtml(physician.cedulaProfesional)}</div>` : ''}
  </div>

  <footer class="doc-footer-static">
    <div><strong>${escapeHtml(getActiveHospName())}</strong> · ${escapeHtml(getActiveHospTagline())}</div>
    <div style="font-size:7.5pt;color:#64748b;margin-top:1px;">${escapeHtml(getActiveHospAddress())} · ${escapeHtml(getActiveHospPhone())}</div>
    <div style="font-size:7pt;color:#94a3b8;margin-top:2px;text-transform:uppercase;">${escapeHtml(getActiveHospLegalNote())}</div>
  </footer>
</body>
</html>`);
  win.document.close();
}

/**
 * Imprime el Estado de Cuenta Membretado y Desglose Financiero del Paciente.
 */
export function printAccountStatement(
  patient: Patient,
  logoUrl?: string,
) {
  const win = window.open('', '_blank');
  if (!win) return;

  const finanzas = patient.finanzas || { montoInicial: 0, numeroAutorizacion: '', estadoTramite: 'En revisión', cargos: [], abonos: [] };
  const totalCargos = (finanzas.cargos || []).reduce((s, c) => s + Number(c.monto || 0), 0);
  const totalAbonos = (finanzas.abonos || []).reduce((s, a) => s + Number(a.monto || 0), 0);
  const saldoRestante = finanzas.montoInicial - totalCargos + totalAbonos;
  const logoImg = logoUrl || getActiveHospLogo();
  const logo = `<img src="${logoImg}" alt="${escapeHtml(getActiveHospName())}" class="hosp-logo" />`;

  win.document.write(`<!DOCTYPE html>
<html lang="es">
<head>
  <meta charset="UTF-8" />
  <title>Estado de Cuenta — ${escapeHtml(patient.nombre)}</title>
  <style>
    @page { size: letter portrait; margin: 1.2cm; }
    * { box-sizing: border-box; }
    body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; padding: 20px; color: #111; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
    .header {
      display: flex;
      align-items: center;
      justify-content: space-between;
      border-bottom: 2px solid #111;
      padding-bottom: 10px;
      margin-bottom: 16px;
      gap: 14px;
    }
    .header-left {
      display: flex;
      align-items: center;
      gap: 12px;
    }
    .hosp-logo {
      height: 48px;
      width: auto;
      max-width: 180px;
      object-fit: contain;
      display: block;
    }
    .hosp-info h1 {
      font-size: 12pt;
      font-weight: 900;
      color: #000;
      margin: 0;
      text-transform: uppercase;
      line-height: 1.15;
      letter-spacing: -0.2px;
    }
    .hosp-info p {
      font-size: 7.5pt;
      color: #444;
      margin: 2px 0 0 0;
      font-weight: 600;
    }
    .title { font-size: 12pt; font-weight: 900; color: #000; text-transform: uppercase; letter-spacing: 0.3px; }
    .grid { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; margin-bottom: 16px; }
    .box { border: 1.2px solid #222; border-radius: 4px; padding: 10px 12px; background: #fff; }
    .box-title { font-size: 8pt; font-weight: 800; color: #000; text-transform: uppercase; margin-bottom: 6px; border-bottom: 1px solid #111; padding-bottom: 3px; letter-spacing: 0.3px; }
    .field { font-size: 8.5pt; margin-bottom: 3px; }
    .lbl { color: #555; font-weight: 600; }
    table { width: 100%; border-collapse: collapse; margin-top: 6px; font-size: 8pt; }
    th { text-align: left; background: #f8fafc; padding: 5px 7px; border-top: 1px solid #111; border-bottom: 1px solid #111; font-size: 7pt; text-transform: uppercase; font-weight: 800; color: #000; }
    td { padding: 5px 7px; border-bottom: 1px solid #e2e8f0; }
    .amount { text-align: right; font-family: ui-monospace, monospace; font-weight: bold; color: #000; }
    .total-box { margin-top: 16px; background: #fafafa; border: 1.5px solid #111; border-radius: 4px; padding: 10px 14px; }
    .total-row { display: flex; justify-content: space-between; font-size: 9.5pt; font-weight: bold; margin-bottom: 3px; }
    .doc-footer-static {
      margin-top: 24px;
      padding-top: 8px;
      border-top: 1.2px solid #111;
      text-align: center;
      font-size: 7.5pt;
      color: #444;
      line-height: 1.4;
    }
    @media print {
      body { padding: 0; }
      .box { border: 1.2px solid #000; }
      .total-box { border: 1.5px solid #000; }
      .no-print { display: none !important; }
    }
  </style>
</head>
<body>
  ${buildPrintToolbar('Estado de Cuenta Hospitalario — ' + patient.nombre)}

  <div class="header">
    <div class="header-left">
      ${logo}
      <div class="hosp-info">
        <h1>${escapeHtml(getActiveHospName())}</h1>
        <p>${escapeHtml(getActiveHospTagline())}</p>
      </div>
    </div>
    <div class="title">Estado de Cuenta Hospitalario</div>
  </div>

  <div class="grid">
    <div class="box">
      <div class="box-title">Datos del Paciente</div>
      <div class="field"><span class="lbl">Nombre:</span> <strong>${escapeHtml(patient.nombre)}</strong></div>
      <div class="field"><span class="lbl">Folio:</span> <span style="font-family:monospace;font-weight:bold;">${escapeHtml(patient.id)}</span></div>
      <div class="field"><span class="lbl">Fecha Ingreso:</span> ${escapeHtml(patient.fechaIngreso || '—')}</div>
    </div>
    <div class="box">
      <div class="box-title">Convenio / Aseguradora</div>
      <div class="field"><span class="lbl">Aseguradora:</span> <strong>${escapeHtml(patient.aseguradora || 'Particular')}</strong></div>
      <div class="field"><span class="lbl">No. Póliza / Siniestro:</span> ${escapeHtml(patient.poliza || '—')} / ${escapeHtml(patient.siniestro || '—')}</div>
      <div class="field"><span class="lbl">No. Autorización:</span> <span style="font-family:monospace;font-weight:bold;">${escapeHtml(finanzas.numeroAutorizacion || '—')}</span></div>
      <div class="field"><span class="lbl">Estatus de Trámite:</span> <strong>${escapeHtml(finanzas.estadoTramite || '—')}</strong></div>
    </div>
  </div>

  <div class="box" style="margin-bottom:16px;">
    <div class="box-title">Desglose de Cargos y Servicios Aplicados</div>
    <table>
      <thead>
        <tr>
          <th style="width:30px;">#</th>
          <th>Categoría</th>
          <th>Concepto / Procedimiento / Insumo / Servicio</th>
          <th style="text-align:right;">Monto (MXN)</th>
        </tr>
      </thead>
      <tbody>
        ${(finanzas.cargos || []).map((c, idx) => {
          const cat = c.categoria || c.sourceType || 'Servicio';
          const catLabel = cat === 'laboratorio' ? 'Laboratorio'
            : cat === 'imagen' ? 'Imagenología'
            : cat === 'consulta' || cat === 'interconsulta' ? 'Consulta / Interconsulta'
            : cat === 'procedimiento' ? 'Procedimiento'
            : cat === 'quirofano' ? 'Quirófano'
            : cat === 'insumo' ? 'Insumos / RPBI'
            : cat === 'hospitalizacion' ? 'Hospitalización'
            : cat === 'farmacia' ? 'Farmacia'
            : 'Servicio';

          return `
          <tr>
            <td style="width:30px;color:#64748b;font-weight:600;">${idx + 1}</td>
            <td style="font-size:7.5pt;font-weight:700;color:#1F4E79;text-transform:uppercase;width:110px;">${escapeHtml(catLabel)}</td>
            <td><strong>${escapeHtml(c.concepto)}</strong>${c.autoGenerated ? ' <span style="font-size:7pt;color:#2563eb;font-weight:600;">[Órdenes Médicas]</span>' : ''}</td>
            <td class="amount">$${Number(c.monto).toFixed(2)}</td>
          </tr>
        `;
        }).join('') || '<tr><td colspan="4" style="text-align:center;color:#64748b;">Sin cargos registrados</td></tr>'}
      </tbody>
    </table>
  </div>

  <div class="box" style="margin-bottom:16px;">
    <div class="box-title">Historial de Abonos y Pagos</div>
    <table>
      <thead>
        <tr>
          <th>#</th>
          <th>Fecha / Referencia</th>
          <th style="text-align:right;">Monto Abonado (MXN)</th>
        </tr>
      </thead>
      <tbody>
        ${(finanzas.abonos || []).map((a, idx) => `
          <tr>
            <td style="width:30px;color:#64748b;">${idx + 1}</td>
            <td>${escapeHtml(a.fecha || 'Pago en caja')}</td>
            <td class="amount" style="color:#059669;">-$${Number(a.monto).toFixed(2)}</td>
          </tr>
        `).join('') || '<tr><td colspan="3" style="text-align:center;color:#64748b;">Sin abonos registrados</td></tr>'}
      </tbody>
    </table>
  </div>

  <div class="total-box">
    <div class="total-row"><span style="color:#475569;">Monto Autorizado Inicial:</span> <span>$${finanzas.montoInicial.toFixed(2)}</span></div>
    <div class="total-row"><span style="color:#475569;">Total Cargos Hospitalarios:</span> <span>$${totalCargos.toFixed(2)}</span></div>
    <div class="total-row"><span style="color:#059669;">Total Pagos / Abonos:</span> <span style="color:#059669;">-$${totalAbonos.toFixed(2)}</span></div>
    <hr style="border:none;border-top:1px solid #cbd5e1;margin:8px 0;" />
    <div class="total-row" style="font-size:12pt;color:#1F4E79;">
      <span>Saldo Restante / Por Liquidar:</span>
      <span style="font-family:monospace;">$${saldoRestante.toFixed(2)} MXN</span>
    </div>
  </div>

  <footer class="doc-footer-static">
    <div><strong>${escapeHtml(getActiveHospName())}</strong> · ${escapeHtml(getActiveHospTagline())}</div>
    <div style="font-size:7.5pt;color:#64748b;margin-top:1px;">${escapeHtml(getActiveHospAddress())} · ${escapeHtml(getActiveHospPhone())}</div>
    <div style="font-size:7pt;color:#94a3b8;margin-top:2px;text-transform:uppercase;">${escapeHtml(getActiveHospLegalNote())}</div>
  </footer>
</body>
</html>`);
  win.document.close();
}

/**
 * Imprime el Recibo Oficial / Nota de Cobro Membretada del Hospital Médica de la Ciudad.
 */
export function printHospitalReceipt(
  patient: Patient,
  finanzasOverride?: Finanzas,
  logoUrl?: string,
) {
  const win = window.open('', '_blank');
  if (!win) {
    alert('Permite ventanas emergentes para imprimir el recibo.');
    return;
  }

  const finanzas = finanzasOverride || patient.finanzas || { montoInicial: 0, numeroAutorizacion: '', estadoTramite: 'En revisión', cargos: [], abonos: [] };
  const totalCargos = (finanzas.cargos || []).reduce((s, c) => s + Number(c.monto || 0), 0);
  const totalAbonos = (finanzas.abonos || []).reduce((s, a) => s + Number(a.monto || 0), 0);
  const montoAutorizado = Number(finanzas.montoInicial || 0);
  const saldoRestante = montoAutorizado > 0 ? (montoAutorizado - totalCargos + totalAbonos) : (totalCargos - totalAbonos);
  const logoImg = logoUrl || getActiveHospLogo();
  const logo = `<img src="${logoImg}" alt="${escapeHtml(getActiveHospName())}" class="hosp-logo" />`;
  const formattedDate = new Date().toLocaleString('es-MX', {
    dateStyle: 'long',
    timeStyle: 'short',
  });

  win.document.write(`<!DOCTYPE html>
<html lang="es">
<head>
  <meta charset="UTF-8" />
  <title>Recibo Oficial de Cobro — ${escapeHtml(patient.nombre)}</title>
  <style>
    @page { margin: 1cm; size: letter portrait; }
    * { box-sizing: border-box; }
    body {
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Arial, sans-serif;
      color: #0f172a;
      margin: 0;
      padding: 16px;
      font-size: 9.5pt;
      line-height: 1.4;
      background: #fff;
    }
    .header {
      display: flex;
      align-items: center;
      justify-content: space-between;
      border-bottom: 2.5px solid #1F4E79;
      padding-bottom: 10px;
      margin-bottom: 14px;
      gap: 14px;
    }
    .header-left {
      display: flex;
      align-items: center;
      gap: 12px;
    }
    .hosp-logo {
      height: 52px;
      width: auto;
      max-width: 190px;
      object-fit: contain;
      display: block;
    }
    .hosp-info h1 {
      font-size: 13pt;
      font-weight: 900;
      color: #1F4E79;
      margin: 0;
      text-transform: uppercase;
      line-height: 1.15;
    }
    .hosp-info p {
      font-size: 7.5pt;
      color: #475569;
      margin: 2px 0 0 0;
      font-weight: 600;
    }
    .recibo-badge {
      text-align: right;
    }
    .recibo-badge h2 {
      font-size: 11pt;
      font-weight: 800;
      color: #1F4E79;
      margin: 0;
      text-transform: uppercase;
    }
    .recibo-badge p {
      font-size: 7.5pt;
      color: #64748b;
      margin: 1px 0 0;
      font-weight: 600;
    }
    .meta-grid {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 10px;
      margin-bottom: 14px;
    }
    .meta-box {
      border: 1px solid #cbd5e1;
      border-radius: 6px;
      padding: 8px 12px;
      font-size: 8.5pt;
      background: #f8fafc;
    }
    .meta-box-title {
      font-size: 7.5pt;
      font-weight: 800;
      color: #1F4E79;
      text-transform: uppercase;
      border-bottom: 1px solid #e2e8f0;
      padding-bottom: 3px;
      margin-bottom: 6px;
      letter-spacing: 0.5px;
    }
    .field { display: flex; gap: 8px; margin-bottom: 3px; }
    .lbl { color: #64748b; min-width: 120px; font-weight: 600; }
    .val { font-weight: 700; color: #0f172a; }
    table { width: 100%; border-collapse: collapse; margin-top: 6px; font-size: 8.5pt; }
    th {
      text-align: left;
      background: #f1f5f9;
      padding: 5px 8px;
      border-bottom: 2px solid #cbd5e1;
      font-size: 7.5pt;
      text-transform: uppercase;
      color: #1F4E79;
      font-weight: 800;
    }
    td { padding: 5px 8px; border-bottom: 1px solid #e2e8f0; }
    .amount { text-align: right; font-family: monospace; font-weight: bold; }
    .cat-badge {
      font-size: 7pt;
      font-weight: 800;
      text-transform: uppercase;
      padding: 1px 5px;
      border-radius: 3px;
      background: #e2e8f0;
      color: #334155;
    }
    .total-box {
      margin-top: 14px;
      background: #f8fafc;
      border: 2px solid #1F4E79;
      border-radius: 6px;
      padding: 10px 14px;
    }
    .total-row {
      display: flex;
      justify-content: space-between;
      font-size: 9pt;
      font-weight: bold;
      margin-bottom: 3px;
    }
    .total-row.grand {
      font-size: 11.5pt;
      color: #1F4E79;
      border-top: 1.5px solid #cbd5e1;
      padding-top: 6px;
      margin-top: 6px;
    }
    .sign-row {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 30px;
      margin-top: 26px;
      text-align: center;
      page-break-inside: avoid;
    }
    .sign-box {
      display: flex;
      flex-direction: column;
      align-items: center;
    }
    .sign-line {
      border-top: 1.5px solid #0f172a;
      width: 220px;
      margin: 0 auto 4px;
    }
    .sign-title { font-size: 8.5pt; font-weight: 800; color: #0f172a; }
    .sign-subtitle { font-size: 7.5pt; color: #64748b; }
    .doc-footer-static {
      margin-top: 20px;
      padding-top: 6px;
      border-top: 1.5px solid #1F4E79;
      text-align: center;
      font-size: 7.5pt;
      color: #475569;
      line-height: 1.3;
      page-break-inside: avoid;
    }
    @media print {
      body { padding: 0; }
      .no-print { display: none !important; }
    }
  </style>
</head>
<body>
  ${buildPrintToolbar('Recibo Oficial de Cobro — REC-' + patient.id)}

  <div class="header">
    <div class="header-left">
      ${logo}
      <div class="hosp-info">
        <h1>${escapeHtml(getActiveHospName())}</h1>
        <p>${escapeHtml(getActiveHospTagline())} · ${escapeHtml(getActiveHospAddress())} · Tel. ${escapeHtml(getActiveHospPhone())}</p>
      </div>
    </div>
    <div class="recibo-badge">
      <h2>Recibo Oficial de Cobro</h2>
      <p>Folio: REC-${escapeHtml(patient.id)}</p>
      <p>Emisión: ${escapeHtml(formattedDate)}</p>
    </div>
  </div>

  <div class="meta-grid">
    <div class="meta-box">
      <div class="meta-box-title">Identificación del Paciente</div>
      <div class="field"><span class="lbl">Nombre completo:</span> <span class="val">${escapeHtml(patient.nombre)}</span></div>
      <div class="field"><span class="lbl">Folio Expediente:</span> <span class="val" style="font-family:monospace;">${escapeHtml(patient.id)}</span></div>
      <div class="field"><span class="lbl">Edad / Sexo:</span> <span class="val">${patient.edad || '—'} años · ${patient.sexo || '—'}</span></div>
      <div class="field"><span class="lbl">Fecha de Ingreso:</span> <span class="val">${escapeHtml(patient.fechaIngreso || '—')}</span></div>
    </div>
    <div class="meta-box">
      <div class="meta-box-title">Convenio y Cobertura</div>
      <div class="field"><span class="lbl">Aseguradora / Tarifa:</span> <span class="val">${escapeHtml(patient.aseguradora || 'Particular')}</span></div>
      <div class="field"><span class="lbl">Póliza / Siniestro:</span> <span class="val">${escapeHtml(patient.poliza || '—')} / ${escapeHtml(patient.siniestro || '—')}</span></div>
      <div class="field"><span class="lbl">No. Autorización:</span> <span class="val" style="font-family:monospace;">${escapeHtml(finanzas.numeroAutorizacion || '—')}</span></div>
      <div class="field"><span class="lbl">Estatus de Trámite:</span> <span class="val">${escapeHtml(finanzas.estadoTramite || 'En revisión')}</span></div>
    </div>
  </div>

  <div class="meta-box" style="margin-bottom:12px;">
    <div class="meta-box-title">Desglose de Servicios, Procedimientos y Cargos</div>
    <table>
      <thead>
        <tr>
          <th style="width:30px;">#</th>
          <th style="width:110px;">Categoría</th>
          <th>Concepto / Procedimiento / Insumo</th>
          <th style="text-align:right;width:100px;">Importe (MXN)</th>
        </tr>
      </thead>
      <tbody>
        ${(finanzas.cargos || []).map((c, idx) => {
          const cat = c.categoria || c.sourceType || 'Servicio';
          const catLabel = cat === 'laboratorio' ? 'Laboratorio'
            : cat === 'imagen' ? 'Imagenología'
            : cat === 'consulta' || cat === 'interconsulta' ? 'Consulta'
            : cat === 'procedimiento' ? 'Procedimiento'
            : cat === 'quirofano' ? 'Quirófano'
            : cat === 'insumo' ? 'Insumos'
            : cat === 'hospitalizacion' ? 'Habitación'
            : cat === 'farmacia' ? 'Farmacia'
            : 'General';

          return `
          <tr>
            <td style="width:30px;color:#64748b;font-weight:600;">${idx + 1}</td>
            <td><span class="cat-badge">${escapeHtml(catLabel)}</span></td>
            <td><strong>${escapeHtml(c.concepto)}</strong>${c.autoGenerated ? ' <span style="font-size:7pt;color:#2563eb;font-weight:600;">[Órdenes Médicas]</span>' : ''}</td>
            <td class="amount">$${Number(c.monto).toFixed(2)}</td>
          </tr>`;
        }).join('') || '<tr><td colspan="4" style="text-align:center;color:#64748b;padding:12px;">Sin cargos registrados en esta cuenta</td></tr>'}
      </tbody>
    </table>
  </div>

  ${(finanzas.abonos || []).length > 0 ? `
  <div class="meta-box" style="margin-bottom:12px;">
    <div class="meta-box-title">Historial de Pagos y Abonos Recibidos en Caja</div>
    <table>
      <thead>
        <tr>
          <th style="width:30px;">#</th>
          <th>Fecha / Referencia / Concepto</th>
          <th style="text-align:right;width:120px;">Abono (MXN)</th>
        </tr>
      </thead>
      <tbody>
        ${(finanzas.abonos || []).map((a, idx) => `
          <tr>
            <td style="width:30px;color:#64748b;">${idx + 1}</td>
            <td>${escapeHtml(a.fecha || 'Pago en caja')}</td>
            <td class="amount" style="color:#059669;">-$${Number(a.monto).toFixed(2)}</td>
          </tr>
        `).join('')}
      </tbody>
    </table>
  </div>` : ''}

  <div class="total-box">
    ${montoAutorizado > 0 ? `<div class="total-row"><span style="color:#475569;">Monto Autorizado (Carta Garantía / Convenio):</span> <span>$${montoAutorizado.toFixed(2)} MXN</span></div>` : ''}
    <div class="total-row"><span style="color:#475569;">Total Cargos Hospitalarios:</span> <span>$${totalCargos.toFixed(2)} MXN</span></div>
    <div class="total-row"><span style="color:#059669;">Total Abonos / Anticipos Recibidos:</span> <span style="color:#059669;">-$${totalAbonos.toFixed(2)} MXN</span></div>
    <div class="total-row grand">
      <span>Saldo Restante / Por Liquidar:</span>
      <span style="font-family:monospace;">$${saldoRestante.toFixed(2)} MXN</span>
    </div>
  </div>

  <div class="sign-row">
    <div class="sign-box">
      <div class="sign-line"></div>
      <div class="sign-title">Caja / Cobranza Hospitalaria</div>
      <div class="sign-subtitle">${escapeHtml(getActiveHospName())}</div>
    </div>
    <div class="sign-box">
      <div class="sign-line"></div>
      <div class="sign-title">Firma de Conformidad del Paciente / Responsable</div>
      <div class="sign-subtitle">${escapeHtml(patient.nombre)}</div>
    </div>
  </div>

  <footer class="doc-footer-static">
    <div><strong>${escapeHtml(getActiveHospName())}</strong> · ${escapeHtml(getActiveHospTagline())}</div>
    <div style="font-size:7.5pt;color:#64748b;margin-top:1px;">${escapeHtml(getActiveHospAddress())} · ${escapeHtml(getActiveHospPhone())}</div>
    <div style="font-size:7pt;color:#94a3b8;margin-top:2px;text-transform:uppercase;">${escapeHtml(getActiveHospLegalNote())}</div>
  </footer>
</body>
</html>`);
  win.document.close();
}

// ─────────────────────────────────────────────────────────────────────────────
// NOM-024-SSA3-2012  ·  DOCUMENTOS CLÍNICOS COMPLETOS CON MEMBRETE OFICIAL
// ─────────────────────────────────────────────────────────────────────────────

/** CSS base compartido para todos los documentos NOM-024 */
function nom024BaseStyles(): string {
  return `
    @page { margin: 1.2cm; size: letter portrait; }
    * { box-sizing: border-box; }
    body {
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Arial, sans-serif;
      color: #0f172a; margin: 0; padding: 18px; font-size: 10.5pt; line-height: 1.45;
    }
    .header {
      display: flex; align-items: center; justify-content: space-between;
      border-bottom: 2.5px solid #1F4E79; padding-bottom: 9px; margin-bottom: 14px; gap: 12px;
    }
    .header-left { display: flex; align-items: center; gap: 10px; }
    .hosp-logo { height: 50px; width: auto; max-width: 180px; object-fit: contain; display: block; }
    .hosp-info h1 {
      font-size: 12.5pt; font-weight: 900; color: #1F4E79; margin: 0;
      text-transform: uppercase; line-height: 1.15;
    }
    .hosp-info p { font-size: 7.5pt; color: #475569; margin: 2px 0 0; font-weight: 600; }
    .header-right { text-align: right; min-width: 160px; }
    .doc-title { font-size: 12pt; font-weight: 900; color: #0B2F64; text-transform: uppercase; margin: 0; }
    .doc-subtitle { font-size: 7.5pt; color: #64748b; margin-top: 2px; }
    .doc-folio { font-size: 8pt; color: #0f172a; font-weight: 700; margin-top: 3px; font-family: monospace; }
    /* Bloque paciente */
    .patient-bar {
      display: grid; grid-template-columns: repeat(3, 1fr); gap: 6px 14px;
      background: #f1f5f9; border: 1px solid #cbd5e1; border-radius: 6px;
      padding: 8px 12px; margin-bottom: 12px; font-size: 8.5pt;
    }
    .patient-bar .field { display: flex; flex-direction: column; }
    .patient-bar .lbl { font-size: 7pt; font-weight: 700; color: #64748b; text-transform: uppercase; letter-spacing: .4px; }
    .patient-bar .val { font-weight: 800; color: #0f172a; }
    /* Secciones */
    .section { margin: 10px 0; }
    .section-title {
      font-size: 9pt; font-weight: 900; color: #1F4E79; text-transform: uppercase;
      letter-spacing: .5px; border-bottom: 1.5px solid #cbd5e1; padding-bottom: 3px; margin-bottom: 7px;
    }
    /* Líneas en blanco */
    .blank-line {
      border: none; border-bottom: 1px solid #94a3b8; height: 24px; width: 100%;
      display: block; margin-bottom: 5px; background: transparent;
    }
    .blank-line-sm {
      border: none; border-bottom: 1px solid #94a3b8; height: 20px;
      display: inline-block; background: transparent;
    }
    .filled-text {
      min-height: 24px; border-bottom: 1px solid #94a3b8; padding: 2px 4px;
      font-size: 9.5pt; font-weight: 600; color: #0f172a; margin-bottom: 5px;
      white-space: pre-wrap; word-break: break-word;
    }
    /* Grid de campos */
    .field-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 6px 18px; }
    .field-grid-3 { display: grid; grid-template-columns: 1fr 1fr 1fr; gap: 6px 12px; }
    .field-label { font-size: 8pt; font-weight: 700; color: #475569; margin-bottom: 1px; }
    /* Tabla medicamentos */
    table.rx-table { width: 100%; border-collapse: collapse; font-size: 8.5pt; margin-top: 4px; }
    table.rx-table th {
      background: #e2e8f0; padding: 4px 7px; text-align: left; font-weight: 800;
      font-size: 7.5pt; text-transform: uppercase; color: #1F4E79; border-bottom: 1.5px solid #94a3b8;
    }
    table.rx-table td { padding: 5px 7px; border-bottom: 1px solid #e2e8f0; vertical-align: top; }
    table.rx-table tr.blank td { border-bottom: 1px solid #94a3b8; height: 22px; }
    /* Firma */
    .sign-row { display: grid; grid-template-columns: 1fr 1fr; gap: 28px; margin-top: 28px; }
    .sign-box { text-align: center; }
    .sign-space { height: 30px; }
    .sign-rule { border-top: 1.5px solid #0f172a; width: 240px; margin: 0 auto 4px; }
    .sign-name { font-size: 9.5pt; font-weight: 800; color: #0f172a; }
    .sign-cedula { font-size: 8pt; color: #334155; font-weight: 600; }
    .sign-specialty { font-size: 7.5pt; color: #64748b; text-transform: uppercase; }
    .sign-hint { font-size: 8pt; color: #64748b; }
    /* Pie */
    .doc-footer {
      margin-top: 20px; padding-top: 7px; border-top: 1.5px solid #1F4E79;
      text-align: center; font-size: 7.5pt; color: #475569; line-height: 1.4;
    }
    .doc-footer strong { color: #0f172a; }
    /* Checkbox */
    .cb-row { display: flex; flex-wrap: wrap; gap: 8px 20px; font-size: 9pt; margin-bottom: 5px; }
    .cb-item { display: flex; align-items: center; gap: 5px; }
    .cb-box { width: 13px; height: 13px; border: 1.5px solid #475569; display: inline-block; flex-shrink: 0; }
    .cb-checked { background: #1F4E79; }
    @media print { body { padding: 0; } .no-print { display: none !important; } }
  `;
}

/** Membrete HTML común */
function nom024Header(title: string, subtitle: string, logoSrc: string, patientId?: string): string {
  const folio = patientId ? `<div class="doc-folio">Folio: ${escapeHtml(patientId)}</div>` : '';
  const fecha = new Date().toLocaleString('es-MX', { dateStyle: 'long', timeStyle: 'short' });
  return `
  <div class="header">
    <div class="header-left">
      <img src="${logoSrc}" alt="${escapeHtml(getActiveHospName())}" class="hosp-logo" />
      <div class="hosp-info">
        <h1>${escapeHtml(getActiveHospName())}</h1>
        <p>${escapeHtml(getActiveHospTagline())}</p>
        <p>${escapeHtml(getActiveHospAddress())} · ${escapeHtml(getActiveHospPhone())}</p>
      </div>
    </div>
    <div class="header-right">
      <div class="doc-title">${escapeHtml(title)}</div>
      <div class="doc-subtitle">${escapeHtml(subtitle)}</div>
      ${folio}
      <div class="doc-subtitle" style="margin-top:2px;">Emisión: ${fecha}</div>
    </div>
  </div>`;
}

/** Barra de identificación del paciente */
function nom024PatientBar(patient: Patient): string {
  const edad = patient.edad ? `${patient.edad} años` : '___';
  const sexo = patient.sexo || '___';
  const ingreso = patient.fechaIngreso || '___';
  const servicio = (patient as any).servicio || (patient as any).area || '___';
  const aseg = patient.aseguradora || 'Particular';
  const cama = (patient as any).cama || (patient as any).habitacion || '___';
  return `
  <div class="patient-bar">
    <div class="field"><span class="lbl">Nombre completo</span><span class="val">${escapeHtml(patient.nombre)}</span></div>
    <div class="field"><span class="lbl">Expediente / Folio</span><span class="val" style="font-family:monospace">${escapeHtml(patient.id)}</span></div>
    <div class="field"><span class="lbl">Fecha de ingreso</span><span class="val">${escapeHtml(ingreso)}</span></div>
    <div class="field"><span class="lbl">Edad / Sexo</span><span class="val">${escapeHtml(edad)} · ${escapeHtml(sexo)}</span></div>
    <div class="field"><span class="lbl">Servicio / Área</span><span class="val">${escapeHtml(servicio)}</span></div>
    <div class="field"><span class="lbl">Cama / Habitación</span><span class="val">${escapeHtml(cama)}</span></div>
    <div class="field"><span class="lbl">Aseguradora</span><span class="val">${escapeHtml(aseg)}</span></div>
    <div class="field"><span class="lbl">Póliza / Siniestro</span><span class="val">${escapeHtml(patient.poliza || '___')} / ${escapeHtml(patient.siniestro || '___')}</span></div>
    <div class="field"><span class="lbl">Alergias</span><span class="val" style="color:#dc2626">${escapeHtml((patient as any).alergias || patient.antecedentes || '___')}</span></div>
  </div>`;
}

/** Firma médico(s) con cédula */
function nom024SignBlock(physician?: PrintPhysician, hint2?: string): string {
  function box(ph: PrintPhysician | undefined, hint: string): string {
    if (!ph) return `<div class="sign-box"><div class="sign-space"></div><div class="sign-rule"></div><div class="sign-hint">${hint}</div></div>`;
    const cedula = ph.cedulaProfesional ? `<div class="sign-cedula">Cédula Prof.: ${escapeHtml(ph.cedulaProfesional)}</div>` : '';
    const esp = ph.especialidad ? `<div class="sign-specialty">${escapeHtml(ph.especialidad)}</div>` : '';
    return `<div class="sign-box"><div class="sign-space"></div><div class="sign-rule"></div><div class="sign-name">${escapeHtml(ph.nombre)}</div>${cedula}${esp}</div>`;
  }
  const b2 = hint2 ? box(undefined, hint2) : '';
  return `<div class="sign-row">${box(physician, 'Nombre, firma y cédula del médico')}${b2}</div>`;
}

/** Pie de página institucional */
function nom024Footer(): string {
  return `
  <footer class="doc-footer">
    <div><strong>${escapeHtml(getActiveHospName())}</strong> · ${escapeHtml(getActiveHospTagline())}</div>
    <div style="font-size:7pt;color:#94a3b8;margin-top:1px;text-transform:uppercase;">${escapeHtml(getActiveHospLegalNote())}</div>
  </footer>`;
}

/** Genera una ventana de visualización estándar para documentos NOM-024 */
function openNom024Win(title: string, bodyHtml: string): void {
  const html = `<!DOCTYPE html>
<html lang="es">
<head>
  <meta charset="UTF-8" />
  <title>${escapeHtml(title)}</title>
  <style>${nom024BaseStyles()}</style>
</head>
<body>
  ${buildPrintToolbar(title)}
  ${bodyHtml}
</body>
</html>`;
  openHtmlInPrintWindow(html, { title, width: 860, height: 1100 });
}

// ─── T1.1 HOJA DE INDICACIONES MÉDICAS ────────────────────────────────────────
/**
 * NOM-024 · Hoja de Indicaciones Médicas
 * Pre-llenada con datos del paciente; campos vacíos quedan como líneas en blanco.
 */
export function printHojaIndicaciones(
  patient: Patient,
  opts?: {
    diagnostico?: string;
    dieta?: string;
    actividad?: string;
    medicamentos?: Array<{ medicamento: string; dosis: string; via: string; frecuencia: string; }>;
    laboratorio?: string;
    gabinete?: string;
    cuidadosEnfermeria?: string;
    otrasIndicaciones?: string;
    blankRows?: number; // filas en blanco adicionales en la tabla de medicamentos
  },
  logoUrl?: string,
  physician?: PrintPhysician,
): void {
  const logo = logoUrl || getActiveHospLogo();
  const o = opts || {};
  const blankRows = o.blankRows ?? 5;

  const meds = (o.medicamentos || []).map((m, i) => `
    <tr>
      <td style="color:#64748b;font-weight:700;text-align:center">${i + 1}</td>
      <td><span style="font-weight:700">${escapeHtml(m.medicamento)}</span></td>
      <td>${escapeHtml(m.dosis)}</td>
      <td>${escapeHtml(m.via)}</td>
      <td>${escapeHtml(m.frecuencia)}</td>
    </tr>`).join('');

  const blankMedRows = Array.from({ length: blankRows }, (_, i) => `
    <tr class="blank">
      <td style="text-align:center;color:#94a3b8">${(o.medicamentos?.length || 0) + i + 1}</td>
      <td></td><td></td><td></td><td></td>
    </tr>`).join('');

  const field = (label: string, val?: string, rows = 2) => {
    if (val?.trim()) {
      return `<div class="field-label">${label}</div><div class="filled-text">${escapeHtml(val)}</div>`;
    }
    return `<div class="field-label">${label}</div>${Array.from({ length: rows }, () => '<div class="blank-line"></div>').join('')}`;
  };

  const body = `
    ${nom024Header('Hoja de Indicaciones Médicas', 'Expediente Clínico Hospitalario', logo, patient.id)}
    ${nom024PatientBar(patient)}

    <div class="section">
      <div class="section-title">Diagnóstico(s) de Ingreso / Actual</div>
      ${field('Diagnóstico principal', o.diagnostico, 2)}
    </div>

    <div class="section">
      <div class="section-title">1. Dieta</div>
      ${field('Tipo de dieta y restricciones', o.dieta, 2)}
    </div>

    <div class="section">
      <div class="section-title">2. Actividad Física</div>
      ${field('Actividad permitida / reposo', o.actividad, 1)}
    </div>

    <div class="section">
      <div class="section-title">3. Medicamentos e Indicaciones Farmacológicas</div>
      <table class="rx-table">
        <thead>
          <tr>
            <th style="width:28px">#</th>
            <th>Medicamento / Solución</th>
            <th style="width:90px">Dosis</th>
            <th style="width:80px">Vía</th>
            <th style="width:110px">Frecuencia / Tiempo</th>
          </tr>
        </thead>
        <tbody>
          ${meds}
          ${blankMedRows}
        </tbody>
      </table>
    </div>

    <div class="section">
      <div class="section-title">4. Estudios de Laboratorio</div>
      ${field('Laboratorios solicitados', o.laboratorio, 2)}
    </div>

    <div class="section">
      <div class="section-title">5. Estudios de Gabinete e Imagen</div>
      ${field('Estudios solicitados', o.gabinete, 2)}
    </div>

    <div class="section">
      <div class="section-title">6. Cuidados de Enfermería</div>
      ${field('Indicaciones para enfermería', o.cuidadosEnfermeria, 3)}
    </div>

    <div class="section">
      <div class="section-title">7. Otras Indicaciones</div>
      ${field('Indicaciones adicionales', o.otrasIndicaciones, 2)}
    </div>

    ${nom024SignBlock(physician, 'Firma de Enfermería / Recibido')}
    ${nom024Footer()}`;

  openNom024Win('Hoja de Indicaciones Médicas', body);
}

// ─── T1.2 NOTA DE EVOLUCIÓN ────────────────────────────────────────────────────
export function printNotaEvolucion(
  patient: Patient,
  opts?: {
    subjetivo?: string;
    objetivo?: string;
    exploracionFisica?: string;
    signosVitales?: string;
    analisis?: string;
    plan?: string;
    diagnostico?: string;
    codigoCie10?: string;
    pronostico?: string;
  },
  logoUrl?: string,
  physician?: PrintPhysician,
): void {
  const logo = logoUrl || getActiveHospLogo();
  const o = opts || {};
  const field = (label: string, val?: string, rows = 3) => {
    if (val?.trim()) return `<div class="field-label">${label}</div><div class="filled-text">${escapeHtml(val)}</div>`;
    return `<div class="field-label">${label}</div>${Array.from({ length: rows }, () => '<div class="blank-line"></div>').join('')}`;
  };

  const sv = patient.signosVitales;
  const svText = sv ? [
    sv.ta ? `TA: ${sv.ta} mmHg` : '',
    sv.fc ? `FC: ${sv.fc} lpm` : '',
    sv.fr ? `FR: ${sv.fr} rpm` : '',
    sv.temp ? `T°: ${sv.temp} °C` : '',
    sv.satO2 ? `SatO₂: ${sv.satO2}%` : '',
    (patient as any).peso ? `Peso: ${(patient as any).peso} kg` : '',
  ].filter(Boolean).join('  ·  ') : '';

  const body = `
    ${nom024Header('Nota de Evolución Médica', 'Evolución y Seguimiento Clínico', logo, patient.id)}
    ${nom024PatientBar(patient)}

    <div class="section">
      <div class="section-title">Signos Vitales</div>
      ${svText ? `<div class="filled-text">${escapeHtml(svText)}</div>` : '<div class="blank-line"></div>'}
    </div>

    <div class="section">
      <div class="section-title">S — Subjetivo (Síntomas / Evolución)</div>
      ${field('Motivo de consulta / evolución referida por el paciente', o.subjetivo, 3)}
    </div>

    <div class="section">
      <div class="section-title">O — Objetivo (Hallazgos Físicos)</div>
      ${field('Exploración física y hallazgos clínicos', o.exploracionFisica || o.objetivo, 4)}
    </div>

    <div class="section">
      <div class="section-title">A — Análisis / Diagnóstico</div>
      <div class="field-grid">
        <div>${field('Diagnóstico / Impresión diagnóstica', o.diagnostico || o.analisis, 2)}</div>
        <div>${field('Código CIE-10', o.codigoCie10, 1)}</div>
      </div>
    </div>

    <div class="section">
      <div class="section-title">P — Plan de Manejo</div>
      ${field('Indicaciones, tratamiento y plan terapéutico', o.plan, 4)}
    </div>

    <div class="section">
      <div class="section-title">Pronóstico</div>
      ${field('', o.pronostico, 1)}
    </div>

    ${nom024SignBlock(physician)}
    ${nom024Footer()}`;

  openNom024Win('Nota de Evolución Médica', body);
}

// ─── T1.3 NOTA DE INTERCONSULTA ───────────────────────────────────────────────
export function printNotaInterconsulta(
  patient: Patient,
  opts?: {
    servicioSolicitante?: string;
    servicioConsultado?: string;
    motivoInterconsulta?: string;
    resumenClinico?: string;
    estudiosResultados?: string;
    preguntaConsulta?: string;
    respuesta?: string;
    diagnostico?: string;
    plan?: string;
  },
  logoUrl?: string,
  physician?: PrintPhysician,
): void {
  const logo = logoUrl || getActiveHospLogo();
  const o = opts || {};
  const field = (label: string, val?: string, rows = 2) => {
    if (val?.trim()) return `<div class="field-label">${label}</div><div class="filled-text">${escapeHtml(val)}</div>`;
    return `<div class="field-label">${label}</div>${Array.from({ length: rows }, () => '<div class="blank-line"></div>').join('')}`;
  };

  const body = `
    ${nom024Header('Nota de Interconsulta', 'Solicitud y Valoración por Especialidad', logo, patient.id)}
    ${nom024PatientBar(patient)}

    <div class="section">
      <div class="section-title">Datos de la Solicitud</div>
      <div class="field-grid">
        <div>${field('Servicio Solicitante', o.servicioSolicitante, 1)}</div>
        <div>${field('Servicio Consultado', o.servicioConsultado, 1)}</div>
      </div>
      ${field('Motivo de Interconsulta', o.motivoInterconsulta, 2)}
    </div>

    <div class="section">
      <div class="section-title">Resumen Clínico</div>
      ${field('Antecedentes y evolución clínica relevante', o.resumenClinico, 4)}
    </div>

    <div class="section">
      <div class="section-title">Estudios y Resultados Previos</div>
      ${field('Laboratorio, gabinete y otros estudios', o.estudiosResultados, 3)}
    </div>

    <div class="section">
      <div class="section-title">Pregunta a la Consulta</div>
      ${field('¿Qué se solicita al servicio consultado?', o.preguntaConsulta, 2)}
    </div>

    <div style="border-top:2px dashed #1F4E79;margin:14px 0;padding-top:12px;">
      <div class="section-title" style="color:#dc2626;">Respuesta de Interconsulta</div>
      ${field('Diagnóstico del servicio consultado', o.diagnostico, 2)}
      ${field('Plan y recomendaciones', o.plan || o.respuesta, 4)}
    </div>

    <div class="sign-row">
      <div class="sign-box">
        <div class="sign-space"></div>
        <div class="sign-rule"></div>
        ${physician ? `<div class="sign-name">${escapeHtml(physician.nombre)}</div>${physician.cedulaProfesional ? `<div class="sign-cedula">Cédula: ${escapeHtml(physician.cedulaProfesional)}</div>` : ''}<div class="sign-specialty">${escapeHtml(o.servicioSolicitante || 'Médico Solicitante')}</div>` : '<div class="sign-hint">Firma · Médico Solicitante</div>'}
      </div>
      <div class="sign-box">
        <div class="sign-space"></div>
        <div class="sign-rule"></div>
        <div class="sign-hint">Firma · Médico Consultado</div>
        <div style="font-size:7.5pt;color:#64748b;margin-top:2px;">${escapeHtml(o.servicioConsultado || '')}</div>
      </div>
    </div>
    ${nom024Footer()}`;

  openNom024Win('Nota de Interconsulta', body);
}

// ─── T1.4 NOTA DE VALORACIÓN INICIAL ─────────────────────────────────────────
export function printNotaValoracion(
  patient: Patient,
  nota?: NotaMedicaNom004,
  logoUrl?: string,
  physician?: PrintPhysician,
  variant?: { title?: string; subtitle?: string },
): void {
  const logo = logoUrl || getActiveHospLogo();
  const n: NotaMedicaNom004 = { ...emptyNotaNom004(), ...nota };
  const title = variant?.title || 'Nota de Valoración Inicial';
  const subtitle = variant?.subtitle || 'Historia Clínica y Valoración de Ingreso';
  const field = (label: string, val?: string | null, rows = 3) => {
    if (val?.trim()) return `<div class="field-label">${label}</div><div class="filled-text">${escapeHtml(val)}</div>`;
    return `<div class="field-label">${label}</div>${Array.from({ length: rows }, () => '<div class="blank-line"></div>').join('')}`;
  };

  const sv = patient.signosVitales;
  const pat = patient as any;
  const svRow = sv ? `
    <div class="field-grid-3">
      <div><span class="field-label">T.A.</span><div class="filled-text">${sv.ta || '___'}</div></div>
      <div><span class="field-label">F.C.</span><div class="filled-text">${sv.fc || '___'}</div></div>
      <div><span class="field-label">F.R.</span><div class="filled-text">${sv.fr || '___'}</div></div>
      <div><span class="field-label">Temp.</span><div class="filled-text">${sv.temp || '___'}</div></div>
      <div><span class="field-label">SatO₂</span><div class="filled-text">${sv.satO2 || '___'}</div></div>
      <div><span class="field-label">Peso / Talla</span><div class="filled-text">${pat.peso || n.somatometria?.peso || '___'} / ${pat.talla || n.somatometria?.talla || '___'}</div></div>
    </div>` : '<div class="field-grid-3">' + ['T.A.','F.C.','F.R.','Temp.','SatO₂','Peso/Talla'].map(l => `<div><span class="field-label">${l}</span><div class="blank-line"></div></div>`).join('') + '</div>';

  const body = `
    ${nom024Header(title, subtitle, logo, patient.id)}
    ${nom024PatientBar(patient)}

    <div class="section">
      <div class="section-title">Signos Vitales al Ingreso</div>
      ${svRow}
    </div>

    <div class="section">
      <div class="section-title">Motivo de Consulta / Padecimiento Actual</div>
      ${field('', n.motivoConsulta || n.padecimientoActual, 4)}
    </div>

    <div class="section">
      <div class="section-title">Antecedentes Heredofamiliares</div>
      ${field('', n.antecedentesHeredofamiliares, 2)}
    </div>

    <div class="section">
      <div class="section-title">Antecedentes Personales No Patológicos</div>
      ${field('', n.antecedentesPersonalesNoPatologicos, 2)}
    </div>

    <div class="section">
      <div class="section-title">Antecedentes Personales Patológicos</div>
      ${field('', n.antecedentesPersonalesPatologicos, 2)}
    </div>

    <div class="section">
      <div class="section-title">Alergias</div>
      ${field('', String(n.alergias || patient.antecedentes || '').trim() || undefined, 1)}
    </div>

    <div class="section">
      <div class="section-title">Interrogatorio por Aparatos y Sistemas</div>
      ${field('', n.interrogatorioAparatosSistemas, 3)}
    </div>

    <div class="section">
      <div class="section-title">Exploración Física</div>
      ${field('', n.exploracionFisica, 4)}
    </div>

    <div class="section">
      <div class="section-title">Diagnóstico(s) y Plan de Manejo</div>
      <div class="field-grid">
        <div>${field('Diagnóstico(s)', n.diagnostico, 2)}</div>
        <div>${field('CIE-10', n.codigoCie10, 1)}</div>
      </div>
      ${field('Tratamiento e Indicaciones', n.tratamientoPlan, 3)}
      ${field('Pronóstico', n.pronostico, 1)}
    </div>

    ${nom024SignBlock(physician)}
    ${nom024Footer()}`;

  openNom024Win(title, body);
}

export function printNotaIngresoUrgencias(
  patient: Patient,
  nota?: NotaMedicaNom004,
  logoUrl?: string,
  physician?: PrintPhysician,
): void {
  printNotaValoracion(patient, nota, logoUrl, physician, {
    title: 'Nota de Ingreso a Urgencias',
    subtitle: 'Valoración de primer contacto · Servicio de Urgencias',
  });
}

export function printNotaIngresoHospitalizacion(
  patient: Patient,
  nota?: NotaMedicaNom004,
  logoUrl?: string,
  physician?: PrintPhysician,
): void {
  printNotaValoracion(patient, nota, logoUrl, physician, {
    title: 'Nota de Ingreso a Hospitalización',
    subtitle: 'Ingreso a piso · Historia clínica de internamiento',
  });
}

// ─── T1.5 NOTA DE EGRESO / ALTA ───────────────────────────────────────────────
export function printNotaEgreso(
  patient: Patient,
  opts?: {
    diasEstancia?: string;
    diagnosticoEgreso?: string;
    estadoAlta?: string;
    resumenEvolucion?: string;
    procedimientos?: string;
    indicacionesAlta?: string;
    medicamentosAlta?: string;
    citas?: string;
    condicionEgreso?: 'Mejoría' | 'Curación' | 'Sin cambio' | 'Defunción' | 'Voluntario' | string;
    medicoEgresa?: string;
  },
  logoUrl?: string,
  physician?: PrintPhysician,
): void {
  const logo = logoUrl || getActiveHospLogo();
  const o = opts || {};
  const field = (label: string, val?: string, rows = 2) => {
    if (val?.trim()) return `<div class="field-label">${label}</div><div class="filled-text">${escapeHtml(val)}</div>`;
    return `<div class="field-label">${label}</div>${Array.from({ length: rows }, () => '<div class="blank-line"></div>').join('')}`;
  };

  const condOpts = ['Mejoría','Curación','Sin cambio','Defunción','Alta voluntaria'];
  const cbRow = `<div class="cb-row">` + condOpts.map(c => {
    const checked = o.condicionEgreso === c;
    return `<label class="cb-item"><span class="cb-box${checked ? ' cb-checked' : ''}"></span>${c}</label>`;
  }).join('') + '</div>';

  const body = `
    ${nom024Header('Nota de Egreso / Alta Médica', 'Resumen Clínico de Egreso Hospitalario', logo, patient.id)}
    ${nom024PatientBar(patient)}

    <div class="section">
      <div class="section-title">Datos del Egreso</div>
      <div class="field-grid">
        <div>${field('Fecha y hora de alta', new Date().toLocaleString('es-MX'), 1)}</div>
        <div>${field('Días de estancia', o.diasEstancia, 1)}</div>
      </div>
    </div>

    <div class="section">
      <div class="section-title">Condición al Egreso</div>
      ${cbRow}
    </div>

    <div class="section">
      <div class="section-title">Diagnóstico(s) de Egreso</div>
      ${field('', o.diagnosticoEgreso, 2)}
    </div>

    <div class="section">
      <div class="section-title">Resumen de Evolución y Procedimientos</div>
      ${field('Evolución hospitalaria', o.resumenEvolucion, 4)}
      ${field('Procedimientos realizados', o.procedimientos, 2)}
    </div>

    <div class="section">
      <div class="section-title">Indicaciones al Alta</div>
      ${field('Medicamentos e indicaciones para el hogar', o.medicamentosAlta, 3)}
      ${field('Cuidados generales y restricciones', o.indicacionesAlta, 3)}
      ${field('Cita de seguimiento', o.citas, 1)}
    </div>

    ${nom024SignBlock(physician, 'Firma de Conformidad del Paciente / Familiar')}
    ${nom024Footer()}`;

  openNom024Win('Nota de Egreso / Alta Médica', body);
}

// ─── T1.6 CONSENTIMIENTO INFORMADO ────────────────────────────────────────────
export function printConsentimientoInformado(
  patient: Patient,
  opts?: {
    procedimiento?: string;
    descripcion?: string;
    riesgos?: string;
    beneficios?: string;
    alternativas?: string;
    nombreResponsable?: string;
    parentesco?: string;
  },
  logoUrl?: string,
  physician?: PrintPhysician,
): void {
  const logo = logoUrl || getActiveHospLogo();
  const o = opts || {};
  const proc = o.procedimiento || '_______________________________________________';
  const resp = o.nombreResponsable || patient.nombre;

  const body = `
    ${nom024Header('Carta de Consentimiento Informado', 'Autorización para Procedimiento y Atención Médica', logo, patient.id)}
    ${nom024PatientBar(patient)}

    <div class="section">
      <p style="font-size:9.5pt;line-height:1.6;text-align:justify;margin:0 0 8px;">
        Yo, <strong>${escapeHtml(resp)}</strong>${o.parentesco ? ` en calidad de <strong>${escapeHtml(o.parentesco)}</strong> del paciente <strong>${escapeHtml(patient.nombre)}</strong>` : ''},
        declaro que he sido informado(a) de manera clara, completa y en términos comprensibles acerca del procedimiento médico denominado:
      </p>
      <div style="border:1.5px solid #1F4E79;border-radius:5px;padding:8px 12px;font-weight:900;font-size:11pt;color:#0B2F64;background:#f1f5f9;margin-bottom:10px;">
        ${escapeHtml(proc)}
      </div>
    </div>

    <div class="section">
      <div class="section-title">Descripción del Procedimiento</div>
      ${o.descripcion ? `<p style="font-size:9pt;text-align:justify">${escapeHtml(o.descripcion)}</p>` : '<div class="blank-line"></div><div class="blank-line"></div><div class="blank-line"></div>'}
    </div>

    <div class="section">
      <div class="field-grid">
        <div>
          <div class="section-title">Riesgos y Complicaciones</div>
          ${o.riesgos ? `<p style="font-size:9pt">${escapeHtml(o.riesgos)}</p>` : '<div class="blank-line"></div><div class="blank-line"></div>'}
        </div>
        <div>
          <div class="section-title">Beneficios Esperados</div>
          ${o.beneficios ? `<p style="font-size:9pt">${escapeHtml(o.beneficios)}</p>` : '<div class="blank-line"></div><div class="blank-line"></div>'}
        </div>
      </div>
    </div>

    <div class="section">
      <div class="section-title">Alternativas de Tratamiento</div>
      ${o.alternativas ? `<p style="font-size:9pt;text-align:justify">${escapeHtml(o.alternativas)}</p>` : '<div class="blank-line"></div><div class="blank-line"></div>'}
    </div>

    <div class="section" style="background:#fefce8;border:1px solid #fbbf24;border-radius:5px;padding:10px 14px;">
      <p style="font-size:9pt;line-height:1.6;text-align:justify;margin:0;">
        He tenido la oportunidad de hacer preguntas y han sido respondidas satisfactoriamente. Entiendo que puedo revocar
        este consentimiento en cualquier momento antes de que el procedimiento sea iniciado, sin que esto afecte mi atención médica.
        <strong>AUTORIZO</strong> la realización del procedimiento descrito.
      </p>
    </div>

    <div style="margin-top:26px;display:grid;grid-template-columns:1fr 1fr 1fr;gap:22px;">
      <div class="sign-box"><div class="sign-space"></div><div class="sign-rule"></div><div class="sign-hint">Paciente / Responsable Legal<br/><em style="font-size:7.5pt">${escapeHtml(resp)}</em></div></div>
      <div class="sign-box"><div class="sign-space"></div><div class="sign-rule"></div><div class="sign-hint">Testigo 1<br/><span class="blank-line-sm" style="width:90px"></span></div></div>
      <div class="sign-box"><div class="sign-space"></div><div class="sign-rule"></div><div class="sign-hint">Testigo 2<br/><span class="blank-line-sm" style="width:90px"></span></div></div>
    </div>
    <div style="margin-top:14px;">
      ${nom024SignBlock(physician)}
    </div>
    ${nom024Footer()}`;

  openNom024Win('Carta de Consentimiento Informado', body);
}

// ─── T1.7 HOJA DE ENFERMERÍA (KARDEX) ────────────────────────────────────────
export function printHojaEnfermeria(
  patient: Patient,
  opts?: {
    turno?: 'Matutino' | 'Vespertino' | 'Nocturno' | string;
    diagnostico?: string;
    indicacionesMedicas?: string;
    registros?: Array<{ hora: string; actividad: string; observacion: string; firma: string; }>;
    blankRows?: number;
  },
  logoUrl?: string,
  physician?: PrintPhysician,
): void {
  const logo = logoUrl || getActiveHospLogo();
  const o = opts || {};
  const blankRows = o.blankRows ?? 14;
  const turnos = ['Matutino', 'Vespertino', 'Nocturno'];

  const filled = (o.registros || []).map((r, _i) => `
    <tr>
      <td style="text-align:center;font-weight:700">${escapeHtml(r.hora)}</td>
      <td>${escapeHtml(r.actividad)}</td>
      <td>${escapeHtml(r.observacion)}</td>
      <td style="text-align:center">${escapeHtml(r.firma)}</td>
    </tr>`).join('');

  const blanks = Array.from({ length: blankRows }, () => '<tr class="blank"><td></td><td></td><td></td><td></td></tr>').join('');

  const turnoRow = `<div class="cb-row">` + turnos.map(t => {
    const sel = o.turno === t;
    return `<label class="cb-item"><span class="cb-box${sel ? ' cb-checked' : ''}"></span>${t}</label>`;
  }).join('') + '</div>';

  const body = `
    ${nom024Header('Hoja de Enfermería · Kardex', 'Registro Clínico y Cuidados de Enfermería', logo, patient.id)}
    ${nom024PatientBar(patient)}

    <div class="section">
      <div class="field-grid">
        <div>
          <div class="field-label">Turno</div>
          ${turnoRow}
        </div>
        <div>
          <div class="field-label">Fecha</div>
          <div class="filled-text">${new Date().toLocaleDateString('es-MX')}</div>
        </div>
      </div>
    </div>

    <div class="section">
      <div class="field-label">Diagnóstico médico</div>
      ${o.diagnostico ? `<div class="filled-text">${escapeHtml(o.diagnostico)}</div>` : '<div class="blank-line"></div>'}
    </div>

    <div class="section">
      <div class="field-label">Indicaciones médicas vigentes</div>
      ${o.indicacionesMedicas ? `<div class="filled-text" style="font-size:8.5pt">${escapeHtml(o.indicacionesMedicas)}</div>` : '<div class="blank-line"></div><div class="blank-line"></div>'}
    </div>

    <div class="section">
      <div class="section-title">Registro de Actividades de Enfermería</div>
      <table class="rx-table">
        <thead>
          <tr>
            <th style="width:65px">Hora</th>
            <th>Actividad / Procedimiento Realizado</th>
            <th style="width:180px">Observaciones / Respuesta del Paciente</th>
            <th style="width:65px">Firma</th>
          </tr>
        </thead>
        <tbody>
          ${filled}
          ${blanks}
        </tbody>
      </table>
    </div>

    ${physician ? `<div style="margin-top:12px;">${nom024SignBlock(physician, 'Responsable de Enfermería del Turno')}</div>` : `<div class="sign-row" style="margin-top:16px;"><div class="sign-box"><div class="sign-space"></div><div class="sign-rule"></div><div class="sign-hint">Jefe de Enfermería / Médico</div></div><div class="sign-box"><div class="sign-space"></div><div class="sign-rule"></div><div class="sign-hint">Enfermera(o) Responsable del Turno</div></div></div>`}
    ${nom024Footer()}`;

  openNom024Win('Hoja de Enfermería · Kardex', body);
}

// ─── T1.8 NOTA QUIRÚRGICA / PREANESTÉSICA ─────────────────────────────────────
export function printNotaQuirurgica(
  patient: Patient,
  opts?: {
    tipo?: 'Prequirúrgica' | 'Transoperatoria' | 'Postquirúrgica' | 'Preanestésica' | string;
    cirugiaProgramada?: string;
    diagnosticoPreoperatorio?: string;
    clasificacionAsa?: string;
    tipoAnestesia?: string;
    hallazgosTransoperatorios?: string;
    procedimientoRealizado?: string;
    complicaciones?: string;
    diagnosticoPostoperatorio?: string;
    planPostoperatorio?: string;
    duracion?: string;
    sangrado?: string;
    liquidos?: string;
    diuresis?: string;
  },
  logoUrl?: string,
  physician?: PrintPhysician,
  anestesiologo?: PrintPhysician,
): void {
  const logo = logoUrl || getActiveHospLogo();
  const o = opts || {};
  const tipo = o.tipo || 'Quirúrgica';
  const field = (label: string, val?: string, rows = 2) => {
    if (val?.trim()) return `<div class="field-label">${label}</div><div class="filled-text">${escapeHtml(val)}</div>`;
    return `<div class="field-label">${label}</div>${Array.from({ length: rows }, () => '<div class="blank-line"></div>').join('')}`;
  };

  const asaOpts = ['ASA I','ASA II','ASA III','ASA IV','ASA V'];
  const asaRow = `<div class="cb-row">` + asaOpts.map(a => {
    const sel = o.clasificacionAsa === a || o.clasificacionAsa === a.replace('ASA ','');
    return `<label class="cb-item"><span class="cb-box${sel ? ' cb-checked' : ''}"></span>${a}</label>`;
  }).join('') + '</div>';

  const aneRow = `<div class="cb-row">` + ['General','Regional','Local','Sedación','Epidural','Raquídea'].map(a => {
    const sel = o.tipoAnestesia?.toLowerCase().includes(a.toLowerCase());
    return `<label class="cb-item"><span class="cb-box${sel ? ' cb-checked' : ''}"></span>${a}</label>`;
  }).join('') + '</div>';

  const body = `
    ${nom024Header(`Nota ${tipo}`, 'Quirófano y Anestesiología', logo, patient.id)}
    ${nom024PatientBar(patient)}

    <div class="section">
      <div class="section-title">Datos del Procedimiento</div>
      <div class="field-grid">
        <div>${field('Cirugía / Procedimiento Programado', o.cirugiaProgramada, 2)}</div>
        <div>${field('Diagnóstico Preoperatorio', o.diagnosticoPreoperatorio, 2)}</div>
        <div>${field('Fecha y hora', new Date().toLocaleString('es-MX'), 1)}</div>
        <div>${field('Duración del procedimiento', o.duracion, 1)}</div>
      </div>
    </div>

    <div class="section">
      <div class="section-title">Clasificación de Riesgo Anestésico (ASA)</div>
      ${asaRow}
    </div>

    <div class="section">
      <div class="section-title">Tipo de Anestesia</div>
      ${aneRow}
      ${field('Descripción', o.tipoAnestesia, 1)}
    </div>

    <div class="section">
      <div class="section-title">Hallazgos y Procedimiento Realizado</div>
      ${field('Hallazgos transoperatorios', o.hallazgosTransoperatorios, 3)}
      ${field('Procedimiento realizado', o.procedimientoRealizado, 3)}
    </div>

    <div class="section">
      <div class="section-title">Balance Hídrico</div>
      <div class="field-grid-3">
        <div>${field('Sangrado estimado', o.sangrado, 1)}</div>
        <div>${field('Líquidos administrados', o.liquidos, 1)}</div>
        <div>${field('Diuresis', o.diuresis, 1)}</div>
      </div>
    </div>

    <div class="section">
      <div class="section-title">Complicaciones</div>
      ${field('', o.complicaciones || 'Sin complicaciones', 1)}
    </div>

    <div class="section">
      <div class="section-title">Diagnóstico Postoperatorio y Plan</div>
      ${field('Diagnóstico postoperatorio', o.diagnosticoPostoperatorio, 2)}
      ${field('Plan postoperatorio e indicaciones', o.planPostoperatorio, 3)}
    </div>

    <div class="sign-row" style="grid-template-columns:1fr 1fr;">
      <div class="sign-box">
        <div class="sign-space"></div><div class="sign-rule"></div>
        ${physician ? `<div class="sign-name">${escapeHtml(physician.nombre)}</div>${physician.cedulaProfesional ? `<div class="sign-cedula">Cédula: ${escapeHtml(physician.cedulaProfesional)}</div>` : ''}<div class="sign-specialty">Cirujano / Médico Tratante</div>` : '<div class="sign-hint">Nombre, firma y cédula · Cirujano</div>'}
      </div>
      <div class="sign-box">
        <div class="sign-space"></div><div class="sign-rule"></div>
        ${anestesiologo ? `<div class="sign-name">${escapeHtml(anestesiologo.nombre)}</div>${anestesiologo.cedulaProfesional ? `<div class="sign-cedula">Cédula: ${escapeHtml(anestesiologo.cedulaProfesional)}</div>` : ''}<div class="sign-specialty">Anestesiólogo</div>` : '<div class="sign-hint">Nombre, firma y cédula · Anestesiólogo</div>'}
      </div>
    </div>
    ${nom024Footer()}`;

  openNom024Win(`Nota ${tipo}`, body);
}

// ─── ESTILO C · MEDIA CARTA HORIZONTAL (SOLICITUDES DE LABORATORIO E IMAGEN) ─
function printMediaCartaHorizontalDocument(
  title: string,
  badgeText: string,
  folio: string,
  patient: Patient,
  leftContentHtml: string,
  rightContentHtml: string,
  logoUrl?: string,
  physician?: PrintPhysician,
  docType: 'solicitud_laboratorio' | 'solicitud_imagenologia' = 'solicitud_laboratorio',
  createdAt?: string | number,
): void {
  const logoSrc = logoUrl || getActiveHospLogo();
  const fecha = new Date().toLocaleString('es-MX', { dateStyle: 'short', timeStyle: 'short' });
  const edad = patient.edad ? `${patient.edad} años` : '—';
  const sexo = patient.sexo || '—';
  const servicio = (patient as any).servicio || (patient as any).area || (patient as any).areaId || 'Urgencias';
  const cama = (patient as any).cama || (patient as any).camaLabel || (patient as any).habitacion || 'S/A';
  const aseguradora = patient.aseguradora || 'Particular';
  const poliza = patient.poliza ? `${patient.poliza}${patient.siniestro ? ' / ' + patient.siniestro : ''}` : (patient.siniestro || '—');
  const prioridad = patient.prioridad ? (patient.prioridad === 'Rojo' ? 'Nivel I (Reanimación)' : patient.prioridad === 'Amarillo' ? 'Nivel II (Urgente)' : 'Nivel III (Ordinario)') : 'Ordinario';

  const physicianName = physician?.nombre || 'Médico Tratante';
  const physicianMeta = physician?.cedulaProfesional
    ? `Cédula: ${escapeHtml(physician.cedulaProfesional)}${physician.especialidad ? ' · ' + escapeHtml(physician.especialidad) : ''}`
    : (physician?.especialidad ? escapeHtml(physician.especialidad) : escapeHtml(getActiveHospName()));

  const html = `<!DOCTYPE html>
<html lang="es">
<head>
  <meta charset="UTF-8">
  <title>${escapeHtml(title)} — ${escapeHtml(patient.nombre)}</title>
  <style>
    /* Media Carta Horizontal: 8.5in ancho x 5.5in alto */
    @page {
      size: 8.5in 5.5in landscape;
      margin: 4mm 6mm;
    }
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body {
      font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif;
      color: #111;
      background: #f1f5f9;
      padding: 12px;
      -webkit-print-color-adjust: exact;
      print-color-adjust: exact;
    }
    .sheet {
      width: 790px;
      min-height: 485px;
      height: auto;
      margin: 0 auto;
      background: #ffffff;
      border: 1.5px solid #222;
      padding: 12px 18px;
      box-shadow: 0 4px 16px rgba(0,0,0,0.08);
      display: flex;
      flex-direction: column;
      justify-content: space-between;
    }
    .header-row {
      display: flex;
      justify-content: space-between;
      align-items: center;
      border-bottom: 2px solid #111;
      padding-bottom: 5px;
      margin-bottom: 5px;
    }
    .brand-group {
      display: flex;
      align-items: center;
      gap: 12px;
    }
    .logo {
      height: 38px;
      width: auto;
      max-width: 170px;
      object-fit: contain;
      display: block;
    }
    .hosp-title {
      font-size: 11pt;
      font-weight: 900;
      color: #000;
      line-height: 1.1;
      letter-spacing: -0.2px;
    }
    .hosp-sub {
      font-size: 6pt;
      color: #444;
      text-transform: uppercase;
      letter-spacing: 0.3px;
      margin-top: 1px;
    }
    .doc-badge-col {
      text-align: right;
    }
    .doc-badge {
      border: 1.2px solid #111;
      background: #f8fafc;
      padding: 2px 8px;
      font-size: 7.5pt;
      font-weight: 900;
      text-transform: uppercase;
      letter-spacing: 0.5px;
      display: inline-block;
      margin-bottom: 2px;
    }
    .folio-text {
      font-size: 6.5pt;
      font-family: ui-monospace, monospace;
      font-weight: bold;
      color: #222;
    }
    .patient-strip {
      display: grid;
      grid-template-columns: 2.2fr 1fr 1fr 1.5fr 1.5fr 1fr;
      gap: 3px 8px;
      border-bottom: 1px dashed #111;
      padding-bottom: 4px;
      margin-bottom: 5px;
      font-size: 6.5pt;
    }
    .f-lbl {
      font-size: 5pt;
      text-transform: uppercase;
      color: #555;
      font-weight: 700;
      display: block;
      margin-bottom: 1px;
    }
    .f-val {
      font-size: 7pt;
      font-weight: 800;
      color: #000;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }
    .body-content {
      display: grid;
      grid-template-columns: 1.45fr 1fr;
      gap: 12px;
      flex-grow: 1;
      margin-bottom: 4px;
      min-height: 0;
    }
    .col-left {
      display: flex;
      flex-direction: column;
    }
    .sec-head {
      font-size: 7pt;
      font-weight: 900;
      text-transform: uppercase;
      letter-spacing: 0.4px;
      border-bottom: 1px solid #111;
      padding-bottom: 2px;
      margin-bottom: 4px;
      display: flex;
      justify-content: space-between;
    }
    table.data-table {
      width: 100%;
      border-collapse: collapse;
      font-size: 6.5pt;
    }
    table.data-table th {
      background: #f8fafc;
      border-top: 1px solid #111;
      border-bottom: 1px solid #111;
      padding: 3px 4px;
      font-size: 5.5pt;
      text-transform: uppercase;
      font-weight: 800;
      text-align: left;
    }
    table.data-table td {
      padding: 3px 4px;
      border-bottom: 1px solid #eee;
      line-height: 1.2;
    }
    .chk {
      width: 20px;
      text-align: center;
      font-weight: 900;
      font-family: monospace;
    }
    .row-action-col {
      display: none;
    }
    .add-study-container {
      display: none;
    }
    .col-right {
      display: flex;
      flex-direction: column;
      justify-content: space-between;
    }
    .note-box {
      border-left: 2.5px solid #111;
      background: #f8fafc;
      padding: 4px 7px;
      font-size: 6pt;
      line-height: 1.35;
      margin-bottom: 6px;
    }
    .note-box strong {
      text-transform: uppercase;
      font-size: 5.5pt;
    }
    .bottom-bar {
      display: flex;
      justify-content: space-between;
      align-items: flex-end;
      border-top: 1px solid #111;
      padding-top: 4px;
      margin-top: 3px;
    }
    .legal-footer {
      font-size: 5.5pt;
      color: #444;
      line-height: 1.3;
    }
    .sign-container {
      text-align: center;
      width: 220px;
    }
    .sign-rule {
      border-top: 1px solid #111;
      margin-bottom: 2px;
    }
    .sign-name {
      font-size: 7pt;
      font-weight: 800;
      line-height: 1.1;
    }
    .sign-role {
      font-size: 5.5pt;
      color: #333;
      line-height: 1.1;
    }
    @media print {
      body { background: #fff; padding: 0; }
      .sheet { box-shadow: none; border: 1.5px solid #000; width: 100%; height: 100%; }
      .no-print { display: none !important; }
    }
  </style>
</head>
<body>
  ${buildPrintToolbar(title + ' — ' + patient.nombre, {
    patientId: patient.id,
    patientNombre: (patient as any).nombreCompleto || patient.nombre,
    docType,
    createdAt: createdAt || Date.now(),
    enableInlineEdit: true,
    allowAddStudies: true,
  })}
  <div class="sheet">
    <!-- Encabezado -->
    <div class="header-row">
      <div class="brand-group">
        <img src="${logoSrc}" class="logo" alt="${escapeHtml(getActiveHospName())}" />
        <div>
          <div class="hosp-title">${escapeHtml(getActiveHospName())}</div>
          <div class="hosp-sub">${escapeHtml(getActiveHospTagline())} · ${escapeHtml(getActiveHospPhone())}</div>
        </div>
      </div>
      <div class="doc-badge-col">
        <div class="doc-badge">${escapeHtml(badgeText)}</div>
        <div class="folio-text">FOLIO: ${escapeHtml(folio)} · ${fecha}</div>
      </div>
    </div>

    <!-- Ficha Paciente (Tira horizontal limpia) -->
    <div class="patient-strip">
      <div><span class="f-lbl">Paciente:</span><span class="f-val">${escapeHtml(patient.nombre)}</span></div>
      <div><span class="f-lbl">Edad/Sexo:</span><span class="f-val">${escapeHtml(edad)} / ${escapeHtml(sexo)}</span></div>
      <div><span class="f-lbl">Servicio / Cama:</span><span class="f-val">${escapeHtml(servicio)} (${escapeHtml(cama)})</span></div>
      <div><span class="f-lbl">Aseguradora:</span><span class="f-val">${escapeHtml(aseguradora)}</span></div>
      <div><span class="f-lbl">Póliza / Siniestro:</span><span class="f-val">${escapeHtml(poliza)}</span></div>
      <div><span class="f-lbl">Triage / Prioridad:</span><span class="f-val">${escapeHtml(prioridad)}</span></div>
    </div>

    <!-- Contenido Bifocal en 2 Columnas Horizontales -->
    <div class="body-content">
      <div class="col-left">
        ${leftContentHtml}
      </div>
      <div class="col-right">
        ${rightContentHtml}
      </div>
    </div>

    <!-- Pie y Firma -->
    <div class="bottom-bar">
      <div class="legal-footer">
        <strong>${escapeHtml(getActiveHospName())}</strong> · ${escapeHtml(getActiveHospAddress())}<br>
        Expediente Clínico Electrónico
      </div>
      <div class="sign-container">
        <div class="sign-rule"></div>
        <div class="sign-name">${escapeHtml(physicianName)}</div>
        <div class="sign-role">${physicianMeta}</div>
      </div>
    </div>
  </div>
</body>
</html>`;
  openHtmlInPrintWindow(html, { title, width: 1000, height: 650 });
}

// ─── SOLICITUD DE LABORATORIO CLÍNICO (MEDIA CARTA HORIZONTAL) ────────────────
export function printSolicitudLaboratorio(
  patient: Patient,
  opts?: {
    estudios?: string;
    diagnostico?: string;
    indicacionesMuestra?: string;
    prioridad?: string;
    notas?: string;
    createdAt?: string | number;
  },
  logoUrl?: string,
  physician?: PrintPhysician,
): void {
  const o = opts || {};
  const lines = (o.estudios || '')
    .split('\n')
    .map((l) => l.replace(/^[•\-\d.)\s]+/, '').trim())
    .filter(Boolean);

  const getSampleType = (name: string): string => {
    const n = name.toLowerCase();
    if (n.includes('biometr') || n.includes('hemát') || n.includes('plaquet')) return 'Tubo Lila (EDTA)';
    if (n.includes('coagul') || n.includes('tiempo') || n.includes('tp') || n.includes('inr')) return 'Tubo Azul (Citrato)';
    if (n.includes('química') || n.includes('glucosa') || n.includes('perfil') || n.includes('tropo')) return 'Tubo Rojo / Suero';
    if (n.includes('orina') || n.includes('ego')) return 'Frasco Estéril';
    if (n.includes('gasometr')) return 'Jeringa Heparinizada';
    if (n.includes('grupo') || n.includes('rh')) return 'Tubo Lila / Tubo Rojo';
    return 'Tubo Estándar / Sangre';
  };

  const rows = lines.length > 0
    ? lines.map((s) => `
      <tr class="study-row">
        <td class="chk">[✓]</td>
        <td class="editable-clinical-data" data-field-key="estudio_item" contenteditable="false"><strong>${escapeHtml(s)}</strong></td>
        <td>${escapeHtml(getSampleType(s))}</td>
        <td style="text-align:right;font-weight:800;">${escapeHtml(o.prioridad || 'URGENTE')}</td>
        <td class="no-print row-action-col" style="width:24px;text-align:center;"><button type="button" class="btn-del-study" onclick="removeStudyRow(this)" title="Eliminar estudio"><svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" style="display:inline-block;vertical-align:middle;"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg></button></td>
      </tr>`).join('')
    : `
      <tr class="study-row">
        <td class="chk">[✓]</td>
        <td class="editable-clinical-data" data-field-key="estudio_item" contenteditable="false"><strong>Estudios de Laboratorio de Rutina</strong></td>
        <td>Tubo Estándar</td>
        <td style="text-align:right;font-weight:800;">ORDINARIO</td>
        <td class="no-print row-action-col" style="width:24px;text-align:center;"><button type="button" class="btn-del-study" onclick="removeStudyRow(this)" title="Eliminar estudio"><svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" style="display:inline-block;vertical-align:middle;"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg></button></td>
      </tr>`;

  const leftHtml = `
    <div class="sec-head">
      <span>Exámenes Solicitados</span>
      <span style="font-size:5.5pt; font-weight:normal; color:#555;">Control clínico</span>
    </div>
    <table class="data-table" id="studiesTable">
      <thead>
        <tr>
          <th style="width:20px; text-align:center;">Sel.</th>
          <th>Estudio de Laboratorio</th>
          <th style="width:115px;">Muestra Requerida</th>
          <th style="width:55px; text-align:right;">Prioridad</th>
          <th class="no-print row-action-col" style="width:24px;text-align:center;"></th>
        </tr>
      </thead>
      <tbody id="studiesTableBody">
        ${rows}
      </tbody>
    </table>
    <div class="no-print add-study-container" style="margin-top:6px;">
      <button type="button" onclick="addNewStudyRow('laboratorio')" class="btn-add-study" style="background:#0284c7;color:#fff;border:none;padding:4px 9px;border-radius:4px;font-size:7pt;font-weight:800;cursor:pointer;display:inline-flex;align-items:center;gap:4px;">
        Agregar Estudio
      </button>
    </div>`;

  const rightHtml = `
    <div class="note-box" style="border-left-color: #000;">
      <strong>Condiciones del Paciente / Muestra:</strong><br>
      <div class="editable-clinical-data" data-field-key="indicaciones" contenteditable="false">${escapeHtml(o.indicacionesMuestra || 'Ayuno mínimo de 8 hrs. Toma venosa periférica estéril. Reportar valores críticos de inmediato.')}</div>
    </div>
    <div class="note-box">
      <strong>Diagnóstico Presuntivo / Justificación:</strong><br>
      <div class="editable-clinical-data" data-field-key="diagnostico" contenteditable="false">${escapeHtml(o.diagnostico || 'Evaluación integral diagnóstica hospitalaria')}</div>
    </div>
    <div class="note-box">
      <strong>Notas Clínicas Adicionales:</strong><br>
      <div class="editable-clinical-data" data-field-key="notas" contenteditable="false">${escapeHtml(o.notas || 'Sin notas adicionales.')}</div>
    </div>
    <div style="font-size:5.5pt; color:#666; line-height:1.3; border-top:1px dashed #ccc; padding-top:4px; margin-top:auto;">
      * Documento emitido electrónicamente con firma autógrafa digitalizada y sello de seguridad hospitalario.
    </div>`;

  printMediaCartaHorizontalDocument(
    'Solicitud de Laboratorio',
    'SOLICITUD DE LABORATORIO',
    `LAB-${patient.id}`,
    patient,
    leftHtml,
    rightHtml,
    logoUrl,
    physician,
    'solicitud_laboratorio',
    o.createdAt,
  );
}

// ─── SOLICITUD DE IMAGENOLOGÍA (MEDIA CARTA HORIZONTAL) ────────────────────────
export function printSolicitudImagenologia(
  patient: Patient,
  opts?: {
    estudios?: string;
    regionAnatomica?: string;
    diagnosticoPresuntivo?: string;
    indicacionesPreparacion?: string;
    notas?: string;
    createdAt?: string | number;
  },
  logoUrl?: string,
  physician?: PrintPhysician,
): void {
  const o = opts || {};
  const lines = (o.estudios || '')
    .split('\n')
    .map((l) => l.replace(/^[•\-\d.)\s]+/, '').trim())
    .filter(Boolean);

  const getProjection = (name: string): string => {
    const n = name.toLowerCase();
    if (n.includes('tórax') || n.includes('torax')) return 'Posteroanterior (PA) y Lateral';
    if (n.includes('cráneo') || n.includes('craneo') || n.includes('tac')) return 'Corte Axial Simple / Reconstrucción';
    if (n.includes('abdomen') || n.includes('fast') || n.includes('usg')) return 'Rastreo Ultrasonográfico Integral';
    if (n.includes('columna')) return 'AP y Lateral';
    if (n.includes('pelvis') || n.includes('cadera')) return 'Anteroposterior (AP)';
    if (n.includes('miembro') || n.includes('mano') || n.includes('pie')) return 'AP y Oblicua';
    return 'Proyecciones Estándar';
  };

  const rows = lines.length > 0
    ? lines.map((s) => `
      <tr class="study-row">
        <td class="chk">[✓]</td>
        <td class="editable-clinical-data" data-field-key="estudio_item" contenteditable="false"><strong>${escapeHtml(s)}</strong></td>
        <td>${escapeHtml(getProjection(s))}</td>
        <td style="text-align:right;font-weight:800;">URGENTE</td>
        <td class="no-print row-action-col" style="width:24px;text-align:center;"><button type="button" class="btn-del-study" onclick="removeStudyRow(this)" title="Eliminar estudio"><svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" style="display:inline-block;vertical-align:middle;"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg></button></td>
      </tr>`).join('')
    : `
      <tr class="study-row">
        <td class="chk">[✓]</td>
        <td class="editable-clinical-data" data-field-key="estudio_item" contenteditable="false"><strong>Estudios de Imagenología Solicitados</strong></td>
        <td>Proyecciones Estándar</td>
        <td style="text-align:right;font-weight:800;">URGENTE</td>
        <td class="no-print row-action-col" style="width:24px;text-align:center;"><button type="button" class="btn-del-study" onclick="removeStudyRow(this)" title="Eliminar estudio"><svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" style="display:inline-block;vertical-align:middle;"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg></button></td>
      </tr>`;

  const leftHtml = `
    <div class="sec-head">
      <span>Estudios Radiológicos Solicitados</span>
      <span style="font-size:5.5pt; font-weight:normal; color:#555;">Control clínico</span>
    </div>
    <table class="data-table" id="studiesTable">
      <thead>
        <tr>
          <th style="width:20px; text-align:center;">Sel.</th>
          <th>Estudio de Imagenología</th>
          <th style="width:130px;">Proyección / Técnica</th>
          <th style="width:55px; text-align:right;">Carácter</th>
          <th class="no-print row-action-col" style="width:24px;text-align:center;"></th>
        </tr>
      </thead>
      <tbody id="studiesTableBody">
        ${rows}
      </tbody>
    </table>
    <div class="no-print add-study-container" style="margin-top:6px;">
      <button type="button" onclick="addNewStudyRow('imagenologia')" class="btn-add-study" style="background:#0284c7;color:#fff;border:none;padding:4px 9px;border-radius:4px;font-size:7pt;font-weight:800;cursor:pointer;display:inline-flex;align-items:center;gap:4px;">
        Agregar Estudio
      </button>
    </div>`;

  const rightHtml = `
    <div class="note-box" style="border-left-color: #000;">
      <strong>Diagnóstico Presuntivo / Región:</strong><br>
      <div class="editable-clinical-data" data-field-key="diagnostico" contenteditable="false">${escapeHtml(o.diagnosticoPresuntivo || o.regionAnatomica || 'Evaluación diagnóstica y correlación clínica')}</div>
    </div>
    <div class="note-box">
      <strong>Preparación del Paciente / Indicaciones:</strong><br>
      <div class="editable-clinical-data" data-field-key="indicaciones" contenteditable="false">${escapeHtml(o.indicacionesPreparacion || 'Retirar objetos metálicos. Posicionamiento asistido en camilla/sala.')}</div>
    </div>
    <div class="note-box">
      <strong>Notas Clínicas:</strong><br>
      <div class="editable-clinical-data" data-field-key="notas" contenteditable="false">${escapeHtml(o.notas || 'Sin notas adicionales.')}</div>
    </div>
    <div style="font-size:5.5pt; color:#666; line-height:1.3; border-top:1px dashed #ccc; padding-top:4px; margin-top:auto;">
      * Documento emitido electrónicamente con firma autógrafa digitalizada y sello de seguridad hospitalario.
    </div>`;

  printMediaCartaHorizontalDocument(
    'Solicitud de Imagenología',
    'SOLICITUD DE IMAGENOLOGÍA',
    `IMG-${patient.id}`,
    patient,
    leftHtml,
    rightHtml,
    logoUrl,
    physician,
    'solicitud_imagenologia',
    o.createdAt,
  );
}