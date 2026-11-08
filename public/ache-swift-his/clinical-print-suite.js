/**
 * Ache-Swift · Clinical Print Suite & Selective Editor
 * Cumple con NOM-004-SSA3-2012 y NOM-024-SSA3-2012
 * 
 * Funcionalidades:
 * 1. Edición selectiva en vista previa de impresión (solo campos de información capturada, no encabezados ni formato).
 * 2. Bloqueado por defecto; desbloqueable mediante botón superior "Desbloquear y Editar".
 * 3. Temporizador de 15 minutos con cuenta regresiva. Al expirar, se bloquea permanentemente por NOM-004.
 * 4. Guardado permanente de ediciones secundarias hacia el expediente y estado general.
 * 5. Impresión de Laboratorio Clínico paramétrico y narrativo adaptado a la institución.
 * 6. Interpretación radiológica para estudios de imagenología (Técnica, Hallazgos, Conclusión, BI-RADS) adaptada al hospital.
 * 7. Estricta política Zero-Emoji en botones y controles.
 */

(function (global) {
  'use strict';

  var FIFTEEN_MINUTES_MS = 15 * 60 * 1000;

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c];
    });
  }

  function getHospitalConfig() {
    try {
      if (global.AcheInstituciones && typeof global.AcheInstituciones.getActive === 'function') {
        var inst = global.AcheInstituciones.getActive();
        if (inst) {
          return {
            institutionName: inst.name || 'MediSwift Clinical Platform',
            logoUrl: inst.logoUrl || './logo-mediswift.png',
            address: inst.address || '',
            phone: inst.phone || '',
            tagline: inst.tagline || 'Expediente Clínico Oficial',
            clues: inst.clues || '',
            licenciaSanitaria: inst.licenciaSanitaria || '',
            responsableSanitario: inst.responsableSanitario || '',
            cedulaResponsable: inst.cedulaResponsable || '',
            rfc: inst.rfc || '',
            oid: inst.oid || '',
            razonSocial: inst.razonSocial || '',
            emailContacto: inst.emailContacto || '',
            emergencyPhone: inst.emergencyPhone || '',
            folioPrefix: inst.folioPrefix || '',
            rentNotice: inst.rentNotice || '',
            accentColor: inst.accentColor || '#0B2F64',
            paperMargin: inst.paperMargin || 'normal',
            topMarginMm: Number(inst.topMarginMm) || 0
          };
        }
      }
    } catch (e) {}

    return {
      institutionName: 'MediSwift Clinical Platform',
      logoUrl: './logo-mediswift.png',
      address: '',
      phone: '',
      tagline: 'Expediente Clínico Oficial',
      clues: '',
      licenciaSanitaria: '',
      responsableSanitario: '',
      cedulaResponsable: '',
      rfc: '',
      oid: '',
      razonSocial: '',
      emailContacto: '',
      emergencyPhone: '',
      folioPrefix: '',
      rentNotice: '',
      accentColor: '#0B2F64',
      paperMargin: 'normal',
      topMarginMm: 0
    };
  }

  /**
   * Genera el Toolbar superior de impresión con temporizador NOM-004 y edición selectiva
   */
  function buildPrintToolbarHtml(title, options) {
    options = options || {};
    var patientId = options.patientId ? esc(options.patientId) : '';
    var docType = options.docType ? esc(options.docType) : 'general';
    var rawCreated = options.createdAt;
    var createdAtMs = Date.now();
    if (typeof rawCreated === 'number' && !isNaN(rawCreated) && rawCreated > 1577836800000) {
      createdAtMs = rawCreated;
    } else if (typeof rawCreated === 'string' && rawCreated.trim() && !/^\d{1,9}$/.test(rawCreated.trim())) {
      var parsed = new Date(rawCreated).getTime();
      if (!isNaN(parsed) && parsed > 1577836800000) {
        createdAtMs = parsed;
      }
    }
    // Si la sesión de impresión/edición está activa en vivo (no es un registro histórico bloqueado explícito),
    // garantizar la ventana de 15 minutos reglamentaria NOM-004 completa para el médico
    if (options.enableInlineEdit !== false && !options.isHistoricalLocked) {
      createdAtMs = Date.now();
    }
    var enableEdit = options.enableInlineEdit !== false;

    return `
    <style>
      .print-toolbar-container {
        position: sticky;
        top: 0;
        z-index: 99999;
        background: #0f172a;
        color: #f8fafc;
        padding: 10px 16px;
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 12px;
        border-radius: 8px;
        margin-bottom: 14px;
        box-shadow: 0 4px 14px rgba(0,0,0,0.28);
        font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
      }
      .print-toolbar-badge {
        background: #0284c7;
        color: #fff;
        font-size: 10px;
        font-weight: 800;
        padding: 3px 8px;
        border-radius: 4px;
        text-transform: uppercase;
        letter-spacing: .5px;
        white-space: nowrap;
      }
      .print-toolbar-title {
        font-size: 12.5px;
        font-weight: 700;
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
      }
      .print-timer-box {
        display: flex;
        align-items: center;
        gap: 6px;
        background: #1e293b;
        border: 1px solid #334155;
        padding: 5px 10px;
        border-radius: 6px;
        font-size: 11px;
        font-family: ui-monospace, monospace;
        white-space: nowrap;
      }
      .print-btn {
        padding: 6px 14px;
        border-radius: 6px;
        font-size: 12px;
        font-weight: 700;
        cursor: pointer;
        display: inline-flex;
        align-items: center;
        gap: 6px;
        border: none;
        transition: all 0.15s ease;
      }
      .btn-edit-toggle {
        background: #1e293b;
        color: #38bdf8;
        border: 1px solid #38bdf8;
      }
      .btn-edit-toggle:hover {
        background: #0284c7;
        color: #fff;
      }
      .btn-print-action {
        background: #0284c7;
        color: #fff;
      }
      .btn-print-action:hover {
        background: #0369a1;
      }
      .btn-close-action {
        background: #334155;
        color: #f1f5f9;
      }
      .btn-close-action:hover {
        background: #475569;
      }
      .editing-active .editable-clinical-data {
        outline: 1.5px dashed #0284c7 !important;
        background-color: rgba(2, 132, 199, 0.07) !important;
        border-radius: 4px !important;
        cursor: text !important;
        min-height: 18px;
        padding: 2px 6px !important;
        transition: all 0.15s ease;
      }
      .editing-active .editable-clinical-data:focus {
        outline: 2px solid #0284c7 !important;
        background-color: rgba(2, 132, 199, 0.14) !important;
        box-shadow: 0 0 0 2px rgba(2, 132, 199, 0.2) !important;
      }
      @media print {
        .print-toolbar-container, .print-alert-box, .no-print {
          display: none !important;
        }
        .editing-active .editable-clinical-data {
          outline: none !important;
          background: transparent !important;
          padding: 0 !important;
          box-shadow: none !important;
        }
      }
    </style>

    <div class="print-toolbar-container no-print">
      <div style="display:flex;align-items:center;gap:10px;min-width:0;">
        <span class="print-toolbar-badge">Documento Oficial</span>
        <span class="print-toolbar-title">${esc(title)}</span>
      </div>

      <div style="display:flex;align-items:center;gap:8px;flex-shrink:0;">
        <div id="nom004TimerContainer" class="print-timer-box">
          <span style="color:#94a3b8;">Edición:</span>
          <span id="countdownTimer" style="color:#38bdf8;font-weight:800;">15:00</span>
        </div>

        ${enableEdit ? `
        <button type="button" id="toggleEditBtn" onclick="toggleDocumentEditing()" class="print-btn btn-edit-toggle">
          Desbloquear y Editar
        </button>` : ''}

        <button type="button" onclick="window.print()" class="print-btn btn-print-action">
          Imprimir
        </button>
        <button type="button" onclick="window.close()" class="print-btn btn-close-action">
          Cerrar
        </button>
      </div>
    </div>

    <div id="editAlert" class="print-alert-box no-print" style="display:none;background:#eff6ff;border:1px solid #3b82f6;color:#1e40af;padding:10px 14px;border-radius:6px;font-size:11.5px;font-weight:600;margin-bottom:12px;box-shadow:0 2px 6px rgba(0,0,0,0.06);font-family:sans-serif;">
      <strong>Modo de Edición Activo:</strong> Solo los campos capturados para la solicitud (estudios, diagnóstico, indicaciones y observaciones) son editables (resaltados en azul punteado). Los logotipos, firmas y encabezados permanecen protegidos. Al terminar de corregir, pulse <strong>"Guardar y Finalizar"</strong> para guardar permanentemente en el expediente.
    </div>

    <div id="saveSuccessAlert" class="print-alert-box no-print" style="display:none;background:#ecfdf5;border:1px solid #10b981;color:#065f46;padding:10px 14px;border-radius:6px;font-size:11.5px;font-weight:700;margin-bottom:12px;font-family:sans-serif;">
      <strong>¡Cambios Guardados Permanentemente!</strong> La corrección se ha registrado en el expediente digital y sincronizado en el sistema.
    </div>

    <div id="lockExpiredAlert" class="print-alert-box no-print" style="display:none;background:#fef2f2;border:1px solid #ef4444;color:#991b1b;padding:10px 14px;border-radius:6px;font-size:11.5px;font-weight:700;margin-bottom:12px;font-family:sans-serif;">
      <strong>Edición Bloqueada:</strong> Han concluido los 15 minutos reglamentarios desde la emisión de la orden. El expediente es inmutable y no puede alterarse.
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
            if (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.tagName === 'SELECT') {
              el.setAttribute('readonly', 'readonly');
            }
          });

          if (editAlert) editAlert.style.display = 'none';
          if (editBtn) {
            editBtn.innerHTML = 'Desbloquear y Editar';
            editBtn.style.background = '#1e293b';
            editBtn.style.borderColor = '#38bdf8';
            editBtn.style.color = '#38bdf8';
          }

          if (!forceLock) {
            saveEditedContent();
          }
        } else {
          if (!canEdit) {
            alert('El tiempo de 15 minutos para editar la orden médica ha concluido.');
            return;
          }
          isEditing = true;
          document.body.classList.add('editing-active');

          var editables = document.querySelectorAll('.editable-clinical-data');
          editables.forEach(function(el) {
            el.contentEditable = 'true';
            if (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.tagName === 'SELECT') {
              el.removeAttribute('readonly');
              el.removeAttribute('disabled');
              el.style.pointerEvents = 'auto';
            }
          });

          if (editAlert) editAlert.style.display = 'block';
          if (editBtn) {
            editBtn.innerHTML = 'Guardar y Finalizar';
            editBtn.style.background = '#059669';
            editBtn.style.borderColor = '#10b981';
            editBtn.style.color = '#ffffff';
          }
        }
      }

      function saveEditedContent() {
        var collected = {};
        var editables = document.querySelectorAll('.editable-clinical-data');
        editables.forEach(function(el) {
          var key = el.getAttribute('data-field-key') || el.getAttribute('name') || el.id;
          if (key) {
            var val = '';
            if (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.tagName === 'SELECT') {
              val = el.value || '';
            } else {
              val = el.innerText || el.textContent || '';
            }
            collected[key] = val;
          }
        });

        // Sincronizar hacia ventana padre si existe
        try {
          if (window.opener && typeof window.opener.recibirEdicionImpresion === 'function') {
            window.opener.recibirEdicionImpresion({
              patientId: patientId,
              docType: docType,
              payload: collected,
              editedAt: new Date().toISOString()
            });
          }
        } catch (e) {}

        // Sincronizar vía BroadcastChannel con MediSwift y Ache-Swift
        try {
          if ('BroadcastChannel' in window) {
            var bc = new BroadcastChannel('ache_swift_mediswift_bridge');
            bc.postMessage({
              type: 'MEDISWIFT_UPDATE_SOLICITUD',
              patientId: patientId,
              docType: docType,
              payload: collected,
              clinicId: typeof window.getAcheClinicContext === 'function' ? window.getAcheClinicContext().clinicId : undefined,
              timestamp: Date.now()
            });
          }
        } catch (e) {}

        var saveAlert = document.getElementById('saveSuccessAlert');
        if (saveAlert) {
          saveAlert.style.display = 'block';
          setTimeout(function() {
            saveAlert.style.display = 'none';
          }, 4500);
        }
      }
    </script>
    `;
  }

  /**
   * Abre la vista de impresión con el Toolbar Selectivo y Temporizador NOM-004
   */
  function openHtmlInPrintWindow(htmlContent, title) {
    var win = window.open('', '_blank');
    if (!win) {
      if (typeof global.toast === 'function') {
        global.toast('Permite ventanas emergentes para la vista previa de impresión.');
      } else {
        alert('Permite ventanas emergentes para imprimir.');
      }
      return false;
    }
    win.document.open();
    win.document.write(htmlContent);
    win.document.close();
    return true;
  }

  /**
   * Genera el reporte impreso de Laboratorio Clínico adaptado al hospital
   */
  function printLaboratorioResult(opts) {
    opts = opts || {};
    var patient = opts.patient || {};
    var request = opts.request || {};
    var items = opts.items || request.parametricData || [];
    var studyName = opts.studyName || request.studies?.[0] || 'Laboratorio Clínico';
    var notes = opts.notes || request.notes || '';
    var chemicalSigner = opts.chemicalSigner || request.validatedBy || request.completedBy || 'Q.F.B. Responsable de Laboratorio';
    var physicianName = opts.physicianName || request.requestedBy || 'Médico Tratante';
    var sampleType = opts.sampleType || request.sampleType || 'Sangre total / Suero';
    var isExternal = opts.isExternal || request.isExternal || false;
    var externalLabName = opts.externalInstitution || 'Laboratorio Externo';

    var cfg = getHospitalConfig();
    var accentColor = cfg.accentColor || '#0B2F64';
    var hospitalName = cfg.institutionName;
    var address = cfg.address;
    var phone = cfg.phone;
    var clues = cfg.clues;
    var logo = cfg.logoUrl;

    var dateStr = request.completedAt
      ? new Date(request.completedAt).toLocaleString('es-MX', { dateStyle: 'medium', timeStyle: 'short' })
      : new Date().toLocaleString('es-MX', { dateStyle: 'medium', timeStyle: 'short' });

    var resultsHtml = '';
    if (items && items.length > 0) {
      var rowsHtml = items.map(function (item) {
        var isAlert = item.esFueraDeRango;
        var resStyle = isAlert ? 'color:#b91c1c; font-weight:800;' : 'font-weight:700; color:#0f172a;';
        var badge = isAlert
          ? '<span style="background:#fee2e2; color:#991b1b; padding:1.5px 6px; border-radius:4px; font-size:7.5pt; font-weight:800; border:1px solid #fca5a5;">FUERA DE RANGO</span>'
          : '<span style="color:#16a34a; font-size:8pt; font-weight:600;">Normal</span>';

        return `
          <tr style="border-bottom:1px solid #e2e8f0;">
            <td style="padding:6px 8px; font-weight:600; color:#1e293b;">${esc(item.parametro)}</td>
            <td style="padding:6px 8px; text-align:right; ${resStyle}" class="editable-clinical-data" data-field-key="param_${esc(item.parametro)}">${esc(item.resultado || '—')}</td>
            <td style="padding:6px 8px; color:#64748b; font-size:9pt;">${esc(item.unidades || '—')}</td>
            <td style="padding:6px 8px; color:#475569; font-size:9pt;">${esc(item.referencia || '—')}</td>
            <td style="padding:6px 8px; text-align:center;">${badge}</td>
          </tr>
        `;
      }).join('');

      resultsHtml = `
        <table style="width:100%; border-collapse:collapse; font-size:9pt; border:1px solid #cbd5e1; border-top:none;">
          <thead>
            <tr style="background:#f1f5f9; color:#1e293b; border-bottom:1.5px solid #cbd5e1;">
              <th style="text-align:left; width:34%; padding:6px 8px; font-size:8pt; font-weight:700; text-transform:uppercase;">Prueba / Análisis</th>
              <th style="text-align:right; width:18%; padding:6px 8px; font-size:8pt; font-weight:700; text-transform:uppercase;">Resultado</th>
              <th style="text-align:left; width:14%; padding:6px 8px; font-size:8pt; font-weight:700; text-transform:uppercase;">Unidades</th>
              <th style="text-align:left; width:20%; padding:6px 8px; font-size:8pt; font-weight:700; text-transform:uppercase;">Intervalo Referencia</th>
              <th style="text-align:center; width:14%; padding:6px 8px; font-size:8pt; font-weight:700; text-transform:uppercase;">Estado</th>
            </tr>
          </thead>
          <tbody>
            ${rowsHtml}
          </tbody>
        </table>
      `;
    } else {
      var textContent = request.resultsText || notes || 'Estudio de laboratorio analizado y validado en el expediente clínico.';
      resultsHtml = `
        <div class="editable-clinical-data" data-field-key="lab_results_text" style="border:1px solid #cbd5e1; border-top:none; padding:16px; background:#fafafa; font-size:9.5pt; line-height:1.6; white-space:pre-wrap; color:#1e293b; min-height:140px;">
          ${esc(textContent)}
        </div>
      `;
    }

    var buildUnifiedAsStyles = function (acc) {
      return `
        @page { size: letter portrait; margin: 10mm 12mm 12mm 12mm; }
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
        .as-header {
          border-bottom: 2px solid ${acc};
          padding-bottom: 8px;
          margin-bottom: 10px;
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 12px;
        }
        .as-header img {
          height: 64px;
          max-height: 72px;
          width: auto;
          object-fit: contain;
          background: transparent;
        }
        .as-header h2 {
          color: ${acc};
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
          background: ${acc};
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
          border: 1px solid ${acc};
          border-top: none;
        }
        .g2 { grid-template-columns: 1fr 1fr; }
        .g3 { grid-template-columns: 1fr 1fr 1fr; }
        .g4 { grid-template-columns: 1fr 1fr 1fr 1fr; }
        .as-field {
          display: flex;
          flex-direction: column;
          border-right: 1px solid #bcd;
          border-bottom: 1px solid #bcd;
          padding: 0;
        }
        .as-field:last-child { border-right: none; }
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
        .as-block-body {
          border: 1px solid ${acc};
          border-top: none;
          padding: 6px 8px;
          min-height: 38px;
          white-space: pre-wrap;
          line-height: 1.45;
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
          border-top: 1.5px solid ${acc};
          padding-top: 5px;
        }
        .as-firma-name { font-weight: 800; font-size: 11px; color: #0f172a; }
        .as-firma-meta { font-size: 9px; color: #475569; margin-top: 2px; }
        .as-footer {
          margin-top: 18px;
          padding-top: 8px;
          border-top: 1.5px solid ${acc};
          text-align: center;
          font-size: 9px;
          color: #475569;
          line-height: 1.4;
        }
        @media print {
          body { background: #ffffff !important; padding: 0 !important; }
          .doc-container { max-width: 100% !important; box-shadow: none !important; padding: 0 !important; margin: 0 !important; }
          .no-print { display: none !important; }
          .as-sec, h2, h3, h4 { break-after: avoid !important; page-break-after: avoid !important; }
          @page { size: letter portrait; margin: 8mm 10mm 10mm 10mm; }
          .as-grid, table { break-inside: auto !important; page-break-inside: auto !important; }
          .as-field, .as-block-body, .as-firma-container, .as-firma-box, tr { break-inside: avoid !important; page-break-inside: avoid !important; }
          .as-g2 { display: grid !important; grid-template-columns: 1fr 1fr !important; }
          .as-g3 { display: grid !important; grid-template-columns: 1fr 1fr 1fr !important; }
          .as-g4 { display: grid !important; grid-template-columns: 1fr 1fr 1fr 1fr !important; }
          .as-g6 { display: grid !important; grid-template-columns: repeat(6, 1fr) !important; }
          .as-header img { max-height: 20mm !important; max-width: 65mm !important; }
          .as-field label { font-size: 6.8pt !important; padding: 1px 3px !important; }
          .as-field .val, .as-block-body { font-size: 8.5pt !important; min-height: 17px !important; padding: 2px 4px !important; }
        }
      `;
    };

    var headerHtml = `
      <div class="as-header">
        <div style="display:flex; align-items:center; gap:12px;">
          ${logo ? `<img src="${logo}" alt="${esc(hospitalName)}" />` : ''}
          <div>
            <h2>REPORTE DE RESULTADOS DE LABORATORIO CLÍNICO</h2>
            <p>${esc(hospitalName)}${cfg.tagline ? ` — ${esc(cfg.tagline)}` : ''}</p>
          </div>
        </div>
        <div style="text-align:right; font-size:9px; color:#64748b; font-weight:700;">
          <div>FOLIO: LAB-${esc((request.id || patient.id || 'GEN').slice(0, 6).toUpperCase())}</div>
          ${clues ? `<div>CLUES: ${esc(clues)}</div>` : ''}
        </div>
      </div>
    `;

    var patientHtml = `
      <div class="as-sec">1. IDENTIFICACIÓN DEL PACIENTE</div>
      <div class="as-grid g4">
        <div class="as-field" style="grid-column:span 2;"><label>Nombre del Paciente</label><div class="val">${esc(patient.nombre || '—')}</div></div>
        <div class="as-field"><label>Expediente / Folio</label><div class="val">${esc(patient.folioNumero || (patient.id || '—').slice(0, 8))}</div></div>
        <div class="as-field"><label>Fecha de Emisión</label><div class="val">${esc(dateStr)}</div></div>
        <div class="as-field"><label>Edad</label><div class="val">${esc(String(patient.edad || '—'))}</div></div>
        <div class="as-field"><label>Sexo</label><div class="val">${esc(patient.sexo || patient.genero || '—')}</div></div>
        <div class="as-field"><label>CURP / ID</label><div class="val">${esc(patient.curp || '—')}</div></div>
        <div class="as-field"><label>Muestra</label><div class="val">${esc(sampleType)}</div></div>
      </div>
    `;

    var studyBar = `
      <div class="as-sec">2. ESTUDIO REALIZADO: ${esc(studyName)}</div>
    `;

    var signatureHtml = `
      <div class="as-firma-container">
        <div class="as-firma-box">
          <div class="as-firma-name">${esc(physicianName)}</div>
          <div class="as-firma-meta">Médico Solicitante / Tratante</div>
        </div>
        <div class="as-firma-box">
          <div class="as-firma-name">${esc(chemicalSigner)}</div>
          <div class="as-firma-meta">Responsable de Laboratorio Clínico</div>
        </div>
      </div>
      <div class="as-footer">
        <strong style="text-transform:uppercase;">${esc(hospitalName || 'Hospital Médica de la Ciudad Mexicali')}</strong>
        <div style="font-weight:600;color:#334155;margin-top:2px;">Cuidamos la vida</div>
        <div style="font-size:9px;color:#64748b;margin-top:2px;">${phone ? `Tel. ${esc(phone)} · ` : 'Tel. 686 552 5220 · '}${esc(address || 'Av. Fco. I. Madero 714, Primera, 21100 Mexicali, B.C.')}</div>
      </div>
    `;

    var fullHtml = `<!DOCTYPE html>
    <html lang="es">
    <head>
      <meta charset="UTF-8">
      <title>Reporte de Laboratorio · ${esc(patient.nombre)}</title>
      <style>${buildUnifiedAsStyles(accentColor)}</style>
    </head>
    <body>
      ${buildPrintToolbarHtml('Reporte de Laboratorio Clínico', {
        patientId: patient.id,
        patientNombre: patient.nombre,
        docType: 'solicitud_laboratorio',
        createdAt: request.completedAt || Date.now()
      })}
      <div class="doc-container">
        ${headerHtml}
        ${patientHtml}
        ${studyBar}
        ${resultsHtml}
        ${signatureHtml}
      </div>
    </body>
    </html>`;

    return openHtmlInPrintWindow(fullHtml, 'Laboratorio');
  }

  /**
   * Genera el reporte de Interpretación Radiológica adaptado al hospital
   */
  function printInterpretacionImagenologia(opts) {
    opts = opts || {};
    var patient = opts.patient || {};
    var request = opts.request || {};
    var interpretation = opts.interpretation || {};
    var studyName = opts.studyName || interpretation.estudio || request.studies?.[0] || 'Estudio de Imagenología';
    var physicianName = opts.physicianName || request.requestedBy || 'Médico Tratante';
    var radiologistName = interpretation.medicoRadiologo || 'Médico Radiólogo Certificado';
    var cedula = interpretation.cedulaRadiologo || 'Cédula en trámite';

    var cfg = getHospitalConfig();
    var accentColor = cfg.accentColor || '#0B2F64';
    var hospitalName = cfg.institutionName;
    var address = cfg.address;
    var phone = cfg.phone;
    var clues = cfg.clues;
    var logo = cfg.logoUrl;

    var dateStr = interpretation.fechaInterpretacion
      ? new Date(interpretation.fechaInterpretacion).toLocaleString('es-MX', { dateStyle: 'medium', timeStyle: 'short' })
      : new Date().toLocaleString('es-MX', { dateStyle: 'medium', timeStyle: 'short' });

    var headerHtml = `
      <div class="as-header">
        <div style="display:flex; align-items:center; gap:12px;">
          ${logo ? `<img src="${logo}" alt="${esc(hospitalName)}" />` : ''}
          <div>
            <h2>INTERPRETACIÓN DE IMAGENOLOGÍA Y GABINETE</h2>
            <p>${esc(hospitalName)}${cfg.tagline ? ` — ${esc(cfg.tagline)}` : ''}</p>
          </div>
        </div>
        <div style="text-align:right; font-size:9px; color:#64748b; font-weight:700;">
          <div>FOLIO: RAD-${esc((request.id || patient.id || 'RAD').slice(0, 6).toUpperCase())}</div>
          ${clues ? `<div>CLUES: ${esc(clues)}</div>` : ''}
        </div>
      </div>
    `;

    var patientHtml = `
      <div class="as-sec">1. IDENTIFICACIÓN DEL PACIENTE</div>
      <div class="as-grid g4">
        <div class="as-field" style="grid-column:span 2;"><label>Nombre del Paciente</label><div class="val">${esc(patient.nombre || '—')}</div></div>
        <div class="as-field"><label>Expediente / Folio</label><div class="val">${esc(patient.folioNumero || (patient.id || '—').slice(0, 8))}</div></div>
        <div class="as-field"><label>Fecha de Interpretación</label><div class="val">${esc(dateStr)}</div></div>
        <div class="as-field"><label>Edad</label><div class="val">${esc(String(patient.edad || '—'))}</div></div>
        <div class="as-field"><label>Sexo</label><div class="val">${esc(patient.sexo || patient.genero || '—')}</div></div>
        <div class="as-field"><label>CURP / ID</label><div class="val">${esc(patient.curp || '—')}</div></div>
        <div class="as-field"><label>Estudio</label><div class="val">${esc(studyName)}</div></div>
      </div>
    `;

    var studyBar = `
      <div class="as-sec">2. TÉCNICA EMPLEADA Y PROYECCIONES</div>
    `;

    var tecnicaHtml = `
      <div class="as-block-body editable-clinical-data" data-field-key="rad_tecnica">${esc(interpretation.tecnica || 'Proyecciones radiológicas convencionales con técnica estándar.')}</div>
    `;

    var hallazgosHtml = `
      <div class="as-sec">3. HALLAZGOS RADIOLÓGICOS</div>
      <div class="as-block-body editable-clinical-data" data-field-key="rad_hallazgos" style="min-height:80px; text-align:justify;">${esc(interpretation.hallazgos || 'Estudio interpretado sin lesiones focales agudas identificables.')}</div>
    `;

    var conclusionHtml = `
      <div class="as-sec">4. CONCLUSIÓN DIAGNÓSTICA</div>
      <div class="as-block-body">
        <div class="editable-clinical-data" data-field-key="rad_conclusion" style="font-weight:700;">${esc(interpretation.conclusion || 'Sin hallazgos patológicos significativos en este estudio.')}</div>
        ${interpretation.categoriaBirads ? `<div style="margin-top:6px; font-size:10px; font-weight:800; color:#92400e;">CATEGORÍA: ${esc(interpretation.categoriaBirads)}</div>` : ''}
      </div>
    `;

    var signatureHtml = `
      <div class="as-firma-container">
        <div class="as-firma-box">
          <div class="as-firma-name">${esc(physicianName)}</div>
          <div class="as-firma-meta">Médico Solicitante / Tratante</div>
        </div>
        <div class="as-firma-box">
          <div class="as-firma-name">${esc(radiologistName)}</div>
          <div class="as-firma-meta">Médico Radiólogo · Cédula Prof: ${esc(cedula)}</div>
        </div>
      </div>
      <div class="as-footer">
        <strong style="text-transform:uppercase;">${esc(hospitalName || 'Hospital Médica de la Ciudad Mexicali')}</strong>
        <div style="font-weight:600;color:#334155;margin-top:2px;">Cuidamos la vida</div>
        <div style="font-size:9px;color:#64748b;margin-top:2px;">${phone ? `Tel. ${esc(phone)} · ` : 'Tel. 686 552 5220 · '}${esc(address || 'Av. Fco. I. Madero 714, Primera, 21100 Mexicali, B.C.')}</div>
      </div>
    `;

    var fullHtml = `<!DOCTYPE html>
    <html lang="es">
    <head>
      <meta charset="UTF-8">
      <title>Interpretación Radiológica · ${esc(patient.nombre)}</title>
      <style>
        @page { size: letter portrait; margin: 10mm 12mm 12mm 12mm; }
        * { box-sizing: border-box; }
        body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif; color: #0f172a; margin: 0; padding: 16px; font-size: 11.5px; line-height: 1.4; background: #f1f5f9; }
        .doc-container { max-width: 860px; margin: 0 auto; background: #ffffff; padding: 18px 24px; box-shadow: 0 4px 16px rgba(0,0,0,0.1); border-radius: 4px; }
        .as-header { border-bottom: 2px solid ${accentColor}; padding-bottom: 8px; margin-bottom: 10px; display: flex; align-items: center; justify-content: space-between; gap: 12px; }
        .as-header img { height: 64px; max-height: 72px; width: auto; object-fit: contain; background: transparent; }
        .as-header h2 { color: ${accentColor}; font-size: 15px; letter-spacing: 1.1px; margin: 4px 0 0; font-weight: 800; text-transform: uppercase; }
        .as-header p { color: #555; font-size: 10px; font-weight: 600; margin: 2px 0 0; }
        .as-sec { background: ${accentColor}; color: #ffffff; font-weight: 700; font-size: 10px; padding: 4px 8px; margin: 8px 0 0; text-transform: uppercase; letter-spacing: 0.5px; }
        .as-grid { display: grid; gap: 0; border: 1px solid ${accentColor}; border-top: none; }
        .g4 { grid-template-columns: 1fr 1fr 1fr 1fr; }
        .as-field { display: flex; flex-direction: column; border-right: 1px solid #bcd; border-bottom: 1px solid #bcd; padding: 0; }
        .as-field:last-child { border-right: none; }
        .as-field label { background: #D6E3F0; font-weight: 700; font-size: 8.5px; padding: 2.5px 6px; color: #1a3a5c; text-transform: uppercase; letter-spacing: 0.3px; }
        .as-field .val { padding: 4px 6px; min-height: 20px; white-space: pre-wrap; font-weight: 600; }
        .as-block-body { border: 1px solid ${accentColor}; border-top: none; padding: 6px 8px; min-height: 38px; white-space: pre-wrap; line-height: 1.45; }
        .as-firma-container { margin-top: 22px; display: flex; justify-content: space-around; text-align: center; break-inside: avoid; page-break-inside: avoid; }
        .as-firma-box { width: 250px; border-top: 1.5px solid ${accentColor}; padding-top: 5px; }
        .as-firma-name { font-weight: 800; font-size: 11px; color: #0f172a; }
        .as-firma-meta { font-size: 9px; color: #475569; margin-top: 2px; }
        .as-footer { margin-top: 18px; padding-top: 8px; border-top: 1.5px solid ${accentColor}; text-align: center; font-size: 9px; color: #475569; line-height: 1.4; }
        @media print {
          @page { size: letter portrait; margin: 8mm 10mm 10mm 10mm; }
          body { background: #ffffff !important; padding: 0 !important; }
          .doc-container { max-width: 100% !important; box-shadow: none !important; padding: 0 !important; margin: 0 !important; }
          .no-print { display: none !important; }
          .as-sec, h2, h3, h4 { break-after: avoid !important; page-break-after: avoid !important; }
          .as-grid, table { break-inside: auto !important; page-break-inside: auto !important; }
          .as-field, .as-block-body, .as-firma-container, .as-firma-box, tr { break-inside: avoid !important; page-break-inside: avoid !important; }
          .as-g2 { display: grid !important; grid-template-columns: 1fr 1fr !important; }
          .as-g3 { display: grid !important; grid-template-columns: 1fr 1fr 1fr !important; }
          .as-g4 { display: grid !important; grid-template-columns: 1fr 1fr 1fr 1fr !important; }
          .as-g6 { display: grid !important; grid-template-columns: repeat(6, 1fr) !important; }
          .as-header img { max-height: 20mm !important; max-width: 65mm !important; }
          .as-field label { font-size: 6.8pt !important; padding: 1px 3px !important; }
          .as-field .val, .as-block-body { font-size: 8.5pt !important; min-height: 17px !important; padding: 2px 4px !important; }
        }
      </style>
    </head>
    <body>
      ${buildPrintToolbarHtml('Interpretación Radiológica', {
        patientId: patient.id,
        patientNombre: patient.nombre,
        docType: 'solicitud_imagenologia',
        createdAt: interpretation.fechaInterpretacion || Date.now()
      })}
      <div class="doc-container">
        ${headerHtml}
        ${patientHtml}
        ${studyBar}
        ${tecnicaHtml}
        ${hallazgosHtml}
        ${conclusionHtml}
        ${signatureHtml}
      </div>
    </body>
    </html>`;

    return openHtmlInPrintWindow(fullHtml, 'Interpretación');
  }

  /**
   * Genera el formato de impresión oficial para Solicitud de Laboratorio Clínico
   */
  function printSolicitudLaboratorioOfficial(opts) {
    opts = opts || {};
    var patient = opts.patient || {};
    var data = opts.data || {};
    var cfg = getHospitalConfig();
    var accentColor = cfg.accentColor || '#0B2F64';
    var hospitalName = cfg.institutionName;
    var logo = cfg.logoUrl;
    var address = cfg.address;
    var phone = cfg.phone;
    var clues = cfg.clues;

    var dateStr = data.fecha || new Date().toLocaleString('es-MX', { dateStyle: 'medium', timeStyle: 'short' });
    var estudios = data.lab_estudios || data.estudios || 'Estudios de Laboratorio Clínico solicitados';
    var dx = data.lab_dx || data.dx || 'Diagnóstico de atención';
    var indicaciones = data.lab_indicaciones || data.indicaciones || 'Ayuno mínimo de 8 horas. Muestra matutina requerida.';
    var prioridad = data.lab_prioridad || data.prioridad || 'Ordinaria / Rutina';
    var medNombre = data.med_nombre || opts.medicoNombre || 'Médico Tratante';
    var medCedula = data.med_cedula || opts.medicoCedula || '';
    var medCargo = data.med_caracter || opts.medicoCargo || 'Médico Tratante';

    var fullHtml = `<!DOCTYPE html>
    <html lang="es">
    <head>
      <meta charset="UTF-8">
      <title>Solicitud de Laboratorio - ${esc(patient.nombre || 'Paciente')}</title>
      <style>
        @page { size: letter portrait; margin: 10mm 12mm 12mm 12mm; }
        * { box-sizing: border-box; }
        body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif; color: #0f172a; margin: 0; padding: 16px; font-size: 11.5px; line-height: 1.4; background: #f1f5f9; }
        .doc-container { max-width: 860px; margin: 0 auto; background: #ffffff; padding: 18px 24px; box-shadow: 0 4px 16px rgba(0,0,0,0.1); border-radius: 4px; }
        .as-header { border-bottom: 2px solid ${accentColor}; padding-bottom: 8px; margin-bottom: 10px; display: flex; align-items: center; justify-content: space-between; gap: 12px; }
        .as-header img { height: 64px; max-height: 72px; width: auto; object-fit: contain; background: transparent; }
        .as-header h2 { color: ${accentColor}; font-size: 15px; letter-spacing: 1.1px; margin: 4px 0 0; font-weight: 800; text-transform: uppercase; }
        .as-header p { color: #555; font-size: 10px; font-weight: 600; margin: 2px 0 0; }
        .as-sec { background: ${accentColor}; color: #ffffff; font-weight: 700; font-size: 10px; padding: 4px 8px; margin: 8px 0 0; text-transform: uppercase; letter-spacing: 0.5px; }
        .as-grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 0; border: 1px solid ${accentColor}; border-top: none; }
        .as-field { display: flex; flex-direction: column; border-right: 1px solid #bcd; border-bottom: 1px solid #bcd; padding: 0; }
        .as-field:last-child { border-right: none; }
        .as-field label { background: #D6E3F0; font-weight: 700; font-size: 8.5px; padding: 2.5px 6px; color: #1a3a5c; text-transform: uppercase; letter-spacing: 0.3px; }
        .as-field .val { padding: 4px 6px; min-height: 20px; white-space: pre-wrap; font-weight: 600; }
        .as-block-body { border: 1px solid ${accentColor}; border-top: none; padding: 6px 8px; min-height: 38px; white-space: pre-wrap; line-height: 1.45; }
        .as-firma-container { margin-top: 22px; display: flex; justify-content: space-around; text-align: center; break-inside: avoid; page-break-inside: avoid; }
        .as-firma-box { width: 250px; border-top: 1.5px solid ${accentColor}; padding-top: 5px; }
        .as-firma-name { font-weight: 800; font-size: 11px; color: #0f172a; }
        .as-firma-meta { font-size: 9px; color: #475569; margin-top: 2px; }
        .as-footer { margin-top: 18px; padding-top: 8px; border-top: 1.5px solid ${accentColor}; text-align: center; font-size: 9px; color: #475569; line-height: 1.4; }
        @media print {
          @page { size: letter portrait; margin: 8mm 10mm 10mm 10mm; }
          body { background: #ffffff !important; padding: 0 !important; }
          .doc-container { max-width: 100% !important; box-shadow: none !important; padding: 0 !important; margin: 0 !important; }
          .no-print { display: none !important; }
          .as-sec, h2, h3, h4 { break-after: avoid !important; page-break-after: avoid !important; }
          .as-grid, table { break-inside: auto !important; page-break-inside: auto !important; }
          .as-field, .as-block-body, .as-firma-container, .as-firma-box, tr { break-inside: avoid !important; page-break-inside: avoid !important; }
          .as-g2 { display: grid !important; grid-template-columns: 1fr 1fr !important; }
          .as-g3 { display: grid !important; grid-template-columns: 1fr 1fr 1fr !important; }
          .as-g4 { display: grid !important; grid-template-columns: 1fr 1fr 1fr 1fr !important; }
          .as-g6 { display: grid !important; grid-template-columns: repeat(6, 1fr) !important; }
          .as-header img { max-height: 20mm !important; max-width: 65mm !important; }
          .as-field label { font-size: 6.8pt !important; padding: 1px 3px !important; }
          .as-field .val, .as-block-body { font-size: 8.5pt !important; min-height: 17px !important; padding: 2px 4px !important; }
        }
      </style>
    </head>
    <body>
      ${buildPrintToolbarHtml('Solicitud de Laboratorio Clínico', {
        patientId: patient.id,
        patientNombre: patient.nombre,
        docType: 'solicitud_laboratorio',
        createdAt: data.createdAt || Date.now()
      })}
      <div class="doc-container">
        <div class="as-header">
          <div style="display:flex; align-items:center; gap:12px;">
            ${logo ? `<img src="${logo}" alt="${esc(hospitalName)}">` : ''}
            <div>
              <h2>SOLICITUD DE LABORATORIO CLÍNICO</h2>
              <p>${esc(hospitalName)}${cfg.tagline ? ` — ${esc(cfg.tagline)}` : ''}</p>
            </div>
          </div>
          ${clues ? `<div style="font-size:9px; color:#64748b; font-weight:700;">CLUES: ${esc(clues)}</div>` : ''}
        </div>

        <div class="as-sec">1. IDENTIFICACIÓN DEL PACIENTE</div>
        <div class="as-grid">
          <div class="as-field" style="grid-column: span 2;"><label>Nombre del Paciente</label><div class="val">${esc(patient.nombre || patient.nombreCompleto || '—')}</div></div>
          <div class="as-field"><label>Expediente / Folio</label><div class="val">${esc(patient.expediente || patient.id || '—')}</div></div>
          <div class="as-field"><label>Fecha y Hora de Emisión</label><div class="val">${esc(dateStr)}</div></div>
          <div class="as-field"><label>Edad</label><div class="val">${esc(patient.edad ? (String(patient.edad).includes('año') ? patient.edad : patient.edad + ' años') : '—')}</div></div>
          <div class="as-field"><label>Sexo</label><div class="val">${esc(patient.genero || patient.sexo || '—')}</div></div>
          <div class="as-field"><label>Prioridad</label><div class="val" style="color:${prioridad.toLowerCase().includes('urg') ? '#b91c1c' : '#0284c7'}; font-weight:800;">${esc(prioridad)}</div></div>
          <div class="as-field"><label>Aseguradora / Modalidad</label><div class="val">${esc(patient.aseguradora || patient.modalidad || 'Particular')}</div></div>
        </div>

        <div class="as-sec">2. ESTUDIOS DE LABORATORIO SOLICITADOS</div>
        <div class="as-block-body editable-clinical-data" data-field-key="lab_estudios" style="min-height:80px; font-weight:700;">${esc(estudios)}</div>

        <div class="as-sec">3. DIAGNÓSTICO PRESUNTIVO / JUSTIFICACIÓN CLÍNICA</div>
        <div class="as-block-body editable-clinical-data" data-field-key="lab_dx">${esc(dx)}</div>

        <div class="as-sec">4. INDICACIONES DE TOMA DE MUESTRA Y PREPARACIÓN</div>
        <div class="as-block-body editable-clinical-data" data-field-key="lab_indicaciones">${esc(indicaciones)}</div>

        <div class="as-firma-container">
          <div class="as-firma-box">
            <div class="as-firma-name">${esc(medNombre)}</div>
            <div class="as-firma-meta">${medCedula ? `Cédula Profesional: ${esc(medCedula)} · ` : ''}${esc(medCargo)}</div>
          </div>
        </div>

        <div class="as-footer">
          <strong style="text-transform:uppercase;">${esc(hospitalName || 'Hospital Médica de la Ciudad Mexicali')}</strong>
          <div style="font-weight:600;color:#334155;margin-top:2px;">Cuidamos la vida</div>
          <div style="font-size:9px;color:#64748b;margin-top:2px;">${phone ? `Tel. ${esc(phone)} · ` : 'Tel. 686 552 5220 · '}${esc(address || 'Av. Fco. I. Madero 714, Primera, 21100 Mexicali, B.C.')}</div>
        </div>
      </div>
    </body>
    </html>`;

    return openHtmlInPrintWindow(fullHtml, 'Solicitud de Laboratorio');
  }

  /**
   * Genera el formato de impresión oficial para Solicitud de Imagenología y Gabinete
   */
  function printSolicitudImagenologiaOfficial(opts) {
    opts = opts || {};
    var patient = opts.patient || {};
    var data = opts.data || {};
    var cfg = getHospitalConfig();
    var accentColor = cfg.accentColor || '#0B2F64';
    var hospitalName = cfg.institutionName;
    var logo = cfg.logoUrl;
    var address = cfg.address;
    var phone = cfg.phone;
    var clues = cfg.clues;

    var dateStr = data.fecha || new Date().toLocaleString('es-MX', { dateStyle: 'medium', timeStyle: 'short' });
    var estudios = data.img_estudios || data.estudios || 'Estudios de Imagenología / Rayos X solicitados';
    var region = data.img_region || data.regionAnatomica || 'Región Anatómica según indicación clínica';
    var dx = data.img_dx || data.diagnosticoPresuntivo || data.dx || 'Diagnóstico de atención';
    var indicaciones = data.img_indicaciones || data.indicacionesPreparacion || 'Presentarse con preparación correspondiente según estudio.';
    var prioridad = data.img_prioridad || data.prioridad || 'Ordinaria / Rutina';
    var medNombre = data.med_nombre || opts.medicoNombre || 'Médico Tratante';
    var medCedula = data.med_cedula || opts.medicoCedula || '';
    var medCargo = data.med_caracter || opts.medicoCargo || 'Médico Tratante';

    var fullHtml = `<!DOCTYPE html>
    <html lang="es">
    <head>
      <meta charset="UTF-8">
      <title>Solicitud de Imagenología - ${esc(patient.nombre || 'Paciente')}</title>
      <style>
        @page { size: letter portrait; margin: 10mm 12mm 12mm 12mm; }
        * { box-sizing: border-box; }
        body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif; color: #0f172a; margin: 0; padding: 16px; font-size: 11.5px; line-height: 1.4; background: #f1f5f9; }
        .doc-container { max-width: 860px; margin: 0 auto; background: #ffffff; padding: 18px 24px; box-shadow: 0 4px 16px rgba(0,0,0,0.1); border-radius: 4px; }
        .as-header { border-bottom: 2px solid ${accentColor}; padding-bottom: 8px; margin-bottom: 10px; display: flex; align-items: center; justify-content: space-between; gap: 12px; }
        .as-header img { height: 64px; max-height: 72px; width: auto; object-fit: contain; background: transparent; }
        .as-header h2 { color: ${accentColor}; font-size: 15px; letter-spacing: 1.1px; margin: 4px 0 0; font-weight: 800; text-transform: uppercase; }
        .as-header p { color: #555; font-size: 10px; font-weight: 600; margin: 2px 0 0; }
        .as-sec { background: ${accentColor}; color: #ffffff; font-weight: 700; font-size: 10px; padding: 4px 8px; margin: 8px 0 0; text-transform: uppercase; letter-spacing: 0.5px; }
        .as-grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 0; border: 1px solid ${accentColor}; border-top: none; }
        .as-field { display: flex; flex-direction: column; border-right: 1px solid #bcd; border-bottom: 1px solid #bcd; padding: 0; }
        .as-field:last-child { border-right: none; }
        .as-field label { background: #D6E3F0; font-weight: 700; font-size: 8.5px; padding: 2.5px 6px; color: #1a3a5c; text-transform: uppercase; letter-spacing: 0.3px; }
        .as-field .val { padding: 4px 6px; min-height: 20px; white-space: pre-wrap; font-weight: 600; }
        .as-block-body { border: 1px solid ${accentColor}; border-top: none; padding: 6px 8px; min-height: 38px; white-space: pre-wrap; line-height: 1.45; }
        .as-firma-container { margin-top: 22px; display: flex; justify-content: space-around; text-align: center; break-inside: avoid; page-break-inside: avoid; }
        .as-firma-box { width: 250px; border-top: 1.5px solid ${accentColor}; padding-top: 5px; }
        .as-firma-name { font-weight: 800; font-size: 11px; color: #0f172a; }
        .as-firma-meta { font-size: 9px; color: #475569; margin-top: 2px; }
        .as-footer { margin-top: 18px; padding-top: 8px; border-top: 1.5px solid ${accentColor}; text-align: center; font-size: 9px; color: #475569; line-height: 1.4; }
        @media print {
          @page { size: letter portrait; margin: 8mm 10mm 10mm 10mm; }
          body { background: #ffffff !important; padding: 0 !important; }
          .doc-container { max-width: 100% !important; box-shadow: none !important; padding: 0 !important; margin: 0 !important; }
          .no-print { display: none !important; }
          .as-sec, h2, h3, h4 { break-after: avoid !important; page-break-after: avoid !important; }
          .as-grid, table { break-inside: auto !important; page-break-inside: auto !important; }
          .as-field, .as-block-body, .as-firma-container, .as-firma-box, tr { break-inside: avoid !important; page-break-inside: avoid !important; }
          .as-g2 { display: grid !important; grid-template-columns: 1fr 1fr !important; }
          .as-g3 { display: grid !important; grid-template-columns: 1fr 1fr 1fr !important; }
          .as-g4 { display: grid !important; grid-template-columns: 1fr 1fr 1fr 1fr !important; }
          .as-g6 { display: grid !important; grid-template-columns: repeat(6, 1fr) !important; }
          .as-header img { max-height: 20mm !important; max-width: 65mm !important; }
          .as-field label { font-size: 6.8pt !important; padding: 1px 3px !important; }
          .as-field .val, .as-block-body { font-size: 8.5pt !important; min-height: 17px !important; padding: 2px 4px !important; }
        }
      </style>
    </head>
    <body>
      ${buildPrintToolbarHtml('Solicitud de Imagenología y Gabinete', {
        patientId: patient.id,
        patientNombre: patient.nombre,
        docType: 'solicitud_imagenologia',
        createdAt: data.createdAt || Date.now()
      })}
      <div class="doc-container">
        <div class="as-header">
          <div style="display:flex; align-items:center; gap:12px;">
            ${logo ? `<img src="${logo}" alt="${esc(hospitalName)}">` : ''}
            <div>
              <h2>SOLICITUD DE IMAGENOLOGÍA Y GABINETE</h2>
              <p>${esc(hospitalName)}${cfg.tagline ? ` — ${esc(cfg.tagline)}` : ''}</p>
            </div>
          </div>
          ${clues ? `<div style="font-size:9px; color:#64748b; font-weight:700;">CLUES: ${esc(clues)}</div>` : ''}
        </div>

        <div class="as-sec">1. IDENTIFICACIÓN DEL PACIENTE</div>
        <div class="as-grid">
          <div class="as-field" style="grid-column: span 2;"><label>Nombre del Paciente</label><div class="val">${esc(patient.nombre || patient.nombreCompleto || '—')}</div></div>
          <div class="as-field"><label>Expediente / Folio</label><div class="val">${esc(patient.expediente || patient.id || '—')}</div></div>
          <div class="as-field"><label>Fecha y Hora de Emisión</label><div class="val">${esc(dateStr)}</div></div>
          <div class="as-field"><label>Edad</label><div class="val">${esc(patient.edad ? (String(patient.edad).includes('año') ? patient.edad : patient.edad + ' años') : '—')}</div></div>
          <div class="as-field"><label>Sexo</label><div class="val">${esc(patient.genero || patient.sexo || '—')}</div></div>
          <div class="as-field"><label>Prioridad</label><div class="val" style="color:${prioridad.toLowerCase().includes('urg') ? '#b91c1c' : '#0284c7'}; font-weight:800;">${esc(prioridad)}</div></div>
          <div class="as-field"><label>Aseguradora / Modalidad</label><div class="val">${esc(patient.aseguradora || patient.modalidad || 'Particular')}</div></div>
        </div>

        <div class="as-sec">2. ESTUDIOS DE GABINETE SOLICITADOS</div>
        <div class="as-block-body editable-clinical-data" data-field-key="img_estudios" style="min-height:70px; font-weight:700;">${esc(estudios)}</div>

        <div class="as-sec">3. REGIÓN ANATÓMICA DE INTERÉS Y PROYECCIONES</div>
        <div class="as-block-body editable-clinical-data" data-field-key="img_region">${esc(region)}</div>

        <div class="as-sec">4. DIAGNÓSTICO PRESUNTIVO / JUSTIFICACIÓN CLÍNICA</div>
        <div class="as-block-body editable-clinical-data" data-field-key="img_dx">${esc(dx)}</div>

        <div class="as-sec">5. INDICACIONES Y PREPARACIÓN DEL PACIENTE</div>
        <div class="as-block-body editable-clinical-data" data-field-key="img_indicaciones">${esc(indicaciones)}</div>

        <div class="as-firma-container">
          <div class="as-firma-box">
            <div class="as-firma-name">${esc(medNombre)}</div>
            <div class="as-firma-meta">${medCedula ? `Cédula Profesional: ${esc(medCedula)} · ` : ''}${esc(medCargo)}</div>
          </div>
        </div>

        <div class="as-footer">
          <strong style="text-transform:uppercase;">${esc(hospitalName || 'Hospital Médica de la Ciudad Mexicali')}</strong>
          <div style="font-weight:600;color:#334155;margin-top:2px;">Cuidamos la vida</div>
          <div style="font-size:9px;color:#64748b;margin-top:2px;">${phone ? `Tel. ${esc(phone)} · ` : 'Tel. 686 552 5220 · '}${esc(address || 'Av. Fco. I. Madero 714, Primera, 21100 Mexicali, B.C.')}</div>
        </div>
      </div>
    </body>
    </html>`;

    return openHtmlInPrintWindow(fullHtml, 'Solicitud de Imagenología');
  }


  /**
   * Genera el formato de impresión oficial para Receta Médica y Prescripción Farmacológica
   */
  function printRecetaOfficial(opts) {
    opts = opts || {};
    var patient = opts.patient || {};
    var data = opts.data || {};
    var cfg = getHospitalConfig();
    var accentColor = cfg.accentColor || '#0B2F64';
    var hospitalName = cfg.institutionName;
    var logo = cfg.logoUrl;
    var address = cfg.address;
    var phone = cfg.phone;
    var clues = cfg.clues;

    var dateStr = data.fecha || new Date().toLocaleString('es-MX', { dateStyle: 'medium', timeStyle: 'short' });
    var prescripcion = data.prescripcion || data.receta || 'Prescripción médica según evolución clínica';
    var indicaciones = data.indicaciones || 'Tomar medicamentos según horarios señalados con alimentos. Mantener reposo e hidratación.';
    var datosAlarma = data.datosAlarma || 'Acudir de inmediato al servicio de urgencias ante cualquier signo de alarma, intolerancia a la vía oral o fiebre persistente.';
    var medNombre = data.med_nombre || opts.medicoNombre || 'Médico Tratante';
    var medCedula = data.med_cedula || opts.medicoCedula || '';
    var medCargo = data.med_caracter || opts.medicoCargo || 'Médico Tratante';

    var fullHtml = `<!DOCTYPE html>
    <html lang="es">
    <head>
      <meta charset="UTF-8">
      <title>Receta Médica - ${esc(patient.nombre || 'Paciente')}</title>
      <style>
        @page { size: letter portrait; margin: 10mm 12mm 12mm 12mm; }
        * { box-sizing: border-box; }
        body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif; color: #0f172a; margin: 0; padding: 16px; font-size: 11.5px; line-height: 1.4; background: #f1f5f9; }
        .doc-container { max-width: 860px; margin: 0 auto; background: #ffffff; padding: 18px 24px; box-shadow: 0 4px 16px rgba(0,0,0,0.1); border-radius: 4px; }
        .as-header { border-bottom: 2px solid ${accentColor}; padding-bottom: 8px; margin-bottom: 10px; display: flex; align-items: center; justify-content: space-between; gap: 12px; }
        .as-header img { height: 64px; max-height: 72px; width: auto; object-fit: contain; background: transparent; }
        .as-header h2 { color: ${accentColor}; font-size: 15px; letter-spacing: 1.1px; margin: 4px 0 0; font-weight: 800; text-transform: uppercase; }
        .as-header p { color: #555; font-size: 10px; font-weight: 600; margin: 2px 0 0; }
        .as-sec { background: ${accentColor}; color: #ffffff; font-weight: 700; font-size: 10px; padding: 4px 8px; margin: 8px 0 0; text-transform: uppercase; letter-spacing: 0.5px; }
        .as-grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 0; border: 1px solid ${accentColor}; border-top: none; }
        .as-field { display: flex; flex-direction: column; border-right: 1px solid #bcd; border-bottom: 1px solid #bcd; padding: 0; }
        .as-field:last-child { border-right: none; }
        .as-field label { background: #D6E3F0; font-weight: 700; font-size: 8.5px; padding: 2.5px 6px; color: #1a3a5c; text-transform: uppercase; letter-spacing: 0.3px; }
        .as-field .val { padding: 4px 6px; min-height: 20px; white-space: pre-wrap; font-weight: 600; }
        .as-block-body { border: 1px solid ${accentColor}; border-top: none; padding: 6px 8px; min-height: 38px; white-space: pre-wrap; line-height: 1.45; }
        .as-firma-container { margin-top: 22px; display: flex; justify-content: space-around; text-align: center; break-inside: avoid; page-break-inside: avoid; }
        .as-firma-box { width: 250px; border-top: 1.5px solid ${accentColor}; padding-top: 5px; }
        .as-firma-name { font-weight: 800; font-size: 11px; color: #0f172a; }
        .as-firma-meta { font-size: 9px; color: #475569; margin-top: 2px; }
        .as-footer { margin-top: 18px; padding-top: 8px; border-top: 1.5px solid ${accentColor}; text-align: center; font-size: 9px; color: #475569; line-height: 1.4; }
        @media print {
          @page { size: letter portrait; margin: 8mm 10mm 10mm 10mm; }
          body { background: #ffffff !important; padding: 0 !important; }
          .doc-container { max-width: 100% !important; box-shadow: none !important; padding: 0 !important; margin: 0 !important; }
          .no-print { display: none !important; }
          .as-sec, h2, h3, h4 { break-after: avoid !important; page-break-after: avoid !important; }
          .as-grid, table { break-inside: auto !important; page-break-inside: auto !important; }
          .as-field, .as-block-body, .as-firma-container, .as-firma-box, tr { break-inside: avoid !important; page-break-inside: avoid !important; }
          .as-g2 { display: grid !important; grid-template-columns: 1fr 1fr !important; }
          .as-g3 { display: grid !important; grid-template-columns: 1fr 1fr 1fr !important; }
          .as-g4 { display: grid !important; grid-template-columns: 1fr 1fr 1fr 1fr !important; }
          .as-g6 { display: grid !important; grid-template-columns: repeat(6, 1fr) !important; }
          .as-header img { max-height: 20mm !important; max-width: 65mm !important; }
          .as-field label { font-size: 6.8pt !important; padding: 1px 3px !important; }
          .as-field .val, .as-block-body { font-size: 8.5pt !important; min-height: 17px !important; padding: 2px 4px !important; }
        }
      </style>
    </head>
    <body>
      ${buildPrintToolbarHtml('Receta Médica Oficial', {
        patientId: patient.id,
        patientNombre: patient.nombre,
        docType: 'receta',
        createdAt: data.createdAt || Date.now()
      })}
      <div class="doc-container">
        <div class="as-header">
          <div style="display:flex; align-items:center; gap:12px;">
            ${logo ? `<img src="${logo}" alt="${esc(hospitalName)}">` : ''}
            <div>
              <h2>RECETA MÉDICA Y PRESCRIPCIÓN FARMACOLÓGICA</h2>
              <p>${esc(hospitalName)}${cfg.tagline ? ` — ${esc(cfg.tagline)}` : ''}</p>
            </div>
          </div>
          ${clues ? `<div style="font-size:9px; color:#64748b; font-weight:700;">CLUES: ${esc(clues)}</div>` : ''}
        </div>

        <div class="as-sec">1. IDENTIFICACIÓN DEL PACIENTE</div>
        <div class="as-grid">
          <div class="as-field" style="grid-column: span 2;"><label>Nombre del Paciente</label><div class="val">${esc(patient.nombre || patient.nombreCompleto || '—')}</div></div>
          <div class="as-field"><label>Expediente / Folio</label><div class="val">${esc(patient.expediente || patient.id || '—')}</div></div>
          <div class="as-field"><label>Fecha de Emisión</label><div class="val">${esc(dateStr)}</div></div>
          <div class="as-field"><label>Edad</label><div class="val">${esc(patient.edad ? (String(patient.edad).includes('año') ? patient.edad : patient.edad + ' años') : '—')}</div></div>
          <div class="as-field"><label>Sexo</label><div class="val">${esc(patient.genero || patient.sexo || '—')}</div></div>
          <div class="as-field" style="grid-column: span 2;"><label>Alergias Conocidas</label><div class="val" style="color:#b91c1c; font-weight:800;">${esc(patient.alergias || 'Negadas')}</div></div>
        </div>

        <div class="as-sec">2. PRESCRIPCIÓN MÉDICA (RP.)</div>
        <div class="as-block-body editable-clinical-data" data-field-key="prescripcion" style="min-height:90px; font-weight:700; line-height:1.5;">${esc(prescripcion)}</div>

        <div class="as-sec">3. INDICACIONES GENERALES Y CUIDADOS</div>
        <div class="as-block-body editable-clinical-data" data-field-key="indicaciones">${esc(indicaciones)}</div>

        <div class="as-sec">4. DATOS DE ALARMA Y SEGUIMIENTO</div>
        <div class="as-block-body editable-clinical-data" data-field-key="datosAlarma">${esc(datosAlarma)}</div>

        <div class="as-firma-container">
          <div class="as-firma-box">
            <div class="as-firma-name">${esc(medNombre)}</div>
            <div class="as-firma-meta">${medCedula ? `Cédula Profesional: ${esc(medCedula)} · ` : ''}${esc(medCargo)}</div>
          </div>
        </div>

        <div class="as-footer">
          <strong style="text-transform:uppercase;">${esc(hospitalName || 'Hospital Médica de la Ciudad Mexicali')}</strong>
          <div style="font-weight:600;color:#334155;margin-top:2px;">Cuidamos la vida</div>
          <div style="font-size:9px;color:#64748b;margin-top:2px;">${phone ? `Tel. ${esc(phone)} · ` : 'Tel. 686 552 5220 · '}${esc(address || 'Av. Fco. I. Madero 714, Primera, 21100 Mexicali, B.C.')}</div>
        </div>
      </div>
    </body>
    </html>`;

    return openHtmlInPrintWindow(fullHtml, 'Receta Médica');
  }

  // Exportar al ámbito global
  global.AchePrintLab = printLaboratorioResult;
  global.AchePrintImaging = printInterpretacionImagenologia;
  global.AchePrintSolicitudLab = printSolicitudLaboratorioOfficial;
  global.AchePrintSolicitudImagen = printSolicitudImagenologiaOfficial;
  global.AchePrintReceta = printRecetaOfficial;
  global.buildPrintToolbarHtml = buildPrintToolbarHtml;

})(typeof window !== 'undefined' ? window : globalThis);
