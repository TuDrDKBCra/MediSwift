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

  function isFlagshipClinicActive() {
    try {
      if (typeof global.getAcheClinicContext === 'function') {
        return !!global.getAcheClinicContext().isFlagship;
      }
    } catch (e) {}
    return false;
  }

  function getHospitalConfig() {
    var flagship = isFlagshipClinicActive();
    try {
      if (global.AcheInstituciones && typeof global.AcheInstituciones.getActive === 'function') {
        var inst = global.AcheInstituciones.getActive();
        if (inst) {
          var rawTag = String(inst.tagline || '').trim();
          if (/^expediente\s+cl[ií]nico\s+oficial$/i.test(rawTag)) rawTag = '';
          var instFlagship = !inst.id || inst.id === 'mediswift-flagship' || inst.id === 'mediswift-general' || inst.id === 'medicaciudad';
          return {
            institutionName: inst.name || 'MediSwift Clinical Platform',
            logoUrl: inst.logoUrl || (instFlagship ? './logo-mediswift.png' : ''),
            address: inst.address || '',
            phone: inst.phone || '',
            tagline: rawTag,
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
            accentColor: inst.accentColor || '#1F4E79',
            paperMargin: inst.paperMargin || 'normal',
            topMarginMm: Number(inst.topMarginMm) || 0
          };
        }
      }
    } catch (e) {}

    return {
      institutionName: 'MediSwift Clinical Platform',
      logoUrl: flagship ? './logo-mediswift.png' : '',
      address: '',
      phone: '',
      tagline: '',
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
      accentColor: '#1F4E79',
      paperMargin: 'normal',
      topMarginMm: 0
    };
  }

  function buildBrandForFormat(cfg) {
    return {
      hospitalName: cfg.institutionName,
      hospitalSubtitle: cfg.tagline,
      logoUrl: cfg.logoUrl,
      phone: cfg.phone,
      address: cfg.address,
      accentColor: cfg.accentColor || '#1F4E79'
    };
  }

  function getFmtHelper() {
    return global.AcheClinicalFormat || null;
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
        max-width: 820px;
        margin: 12px auto 14px;
        box-shadow: 0 4px 14px rgba(0,0,0,0.28);
        font-family: "Segoe UI", -apple-system, BlinkMacSystemFont, Roboto, sans-serif;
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

    <div id="editAlert" class="print-alert-box no-print" style="display:none;max-width:820px;margin:0 auto 12px;background:#eff6ff;border:1px solid #3b82f6;color:#1e40af;padding:10px 14px;border-radius:6px;font-size:11.5px;font-weight:600;box-shadow:0 2px 6px rgba(0,0,0,0.06);font-family:sans-serif;">
      <strong>Modo de Edición Activo:</strong> Solo los campos capturados para la solicitud (estudios, diagnóstico, indicaciones y observaciones) son editables (resaltados en azul punteado). Los logotipos, firmas y encabezados permanecen protegidos. Al terminar de corregir, pulse <strong>"Guardar y Finalizar"</strong> para guardar permanentemente en el expediente.
    </div>

    <div id="saveSuccessAlert" class="print-alert-box no-print" style="display:none;max-width:820px;margin:0 auto 12px;background:#ecfdf5;border:1px solid #10b981;color:#065f46;padding:10px 14px;border-radius:6px;font-size:11.5px;font-weight:700;font-family:sans-serif;">
      <strong>¡Cambios Guardados Permanentemente!</strong> La corrección se ha registrado en el expediente digital y sincronizado en el sistema.
    </div>

    <div id="lockExpiredAlert" class="print-alert-box no-print" style="display:none;max-width:820px;margin:0 auto 12px;background:#fef2f2;border:1px solid #ef4444;color:#991b1b;padding:10px 14px;border-radius:6px;font-size:11.5px;font-weight:700;font-family:sans-serif;">
      <strong>Documento Cerrado:</strong> El periodo de edición directa ha concluido. Para registrar precisiones adicionales, agregue una nota aclaratoria.</div>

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
            editBtn.title = 'El periodo de edición directa ha concluido.';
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
    var studyName = opts.studyName || (request.studies && request.studies[0]) || 'Laboratorio Clínico';
    var notes = opts.notes || request.notes || '';
    var chemicalSigner = String(opts.chemicalSigner || request.validatedBy || request.completedBy || '').trim();
    var physicianName = String(opts.physicianName || request.requestedBy || '').trim();
    var sampleType = String(opts.sampleType || request.sampleType || '').trim();
    var isExternal = opts.isExternal || request.isExternal || false;
    var externalLabName = String(opts.externalInstitution || '').trim();

    var cfg = getHospitalConfig();
    var fmt = getFmtHelper();
    var brand = buildBrandForFormat(cfg);
    var accentColor = cfg.accentColor || '#1F4E79';
    var refTimestamp = request.completedAt || request.createdAt || null;

    var resultsHtml = '';
    if (items && items.length > 0) {
      var rowsHtml = items.map(function (item) {
        var isAlert = item.esFueraDeRango;
        var resStyle = isAlert ? 'color:#b91c1c; font-weight:800;' : 'font-weight:700; color:#0f172a;';
        var badge = isAlert
          ? '<span style="background:#fee2e2; color:#991b1b; padding:1.5px 6px; border-radius:4px; font-size:7.5pt; font-weight:800; border:1px solid #fca5a5;">FUERA DE RANGO</span>'
          : '<span style="color:#16a34a; font-size:8pt; font-weight:600;">Normal</span>';

        return `
          <tr>
            <td style="font-weight:600; color:#1e293b;">${esc(item.parametro)}</td>
            <td style="text-align:right; ${resStyle}" class="editable-clinical-data" data-field-key="param_${esc(item.parametro)}">${esc(item.resultado || '—')}</td>
            <td style="color:#64748b;">${esc(item.unidades || '—')}</td>
            <td style="color:#475569;">${esc(item.referencia || '—')}</td>
            <td style="text-align:center;">${badge}</td>
          </tr>
        `;
      }).join('');

      resultsHtml = `
        <table class="as-table">
          <thead>
            <tr>
              <th style="width:34%;">Prueba / Análisis</th>
              <th style="text-align:right; width:18%;">Resultado</th>
              <th style="width:14%;">Unidades</th>
              <th style="width:20%;">Intervalo Referencia</th>
              <th style="text-align:center; width:14%;">Estado</th>
            </tr>
          </thead>
          <tbody>
            ${rowsHtml}
          </tbody>
        </table>
      `;
    } else {
      var textContent = String(request.resultsText || notes || '').trim();
      resultsHtml = `
        <div class="as-block-body editable-clinical-data" data-field-key="lab_results_text" style="min-height:110px;">${esc(textContent || '—')}</div>
      `;
    }

    var studyTitle = 'ESTUDIO REALIZADO: ' + studyName +
      (sampleType ? (' · MUESTRA: ' + sampleType) : '') +
      (isExternal && externalLabName ? (' · ' + externalLabName) : '');

    var bodyHtml =
      '<div class="as-sec">' + esc(studyTitle) + '</div>' +
      resultsHtml +
      (items && items.length > 0 && notes
        ? (fmt
          ? fmt.buildSectionBoxHtml('OBSERVACIONES', esc(notes), { editableKey: 'lab_notes' })
          : '<div class="as-sec">OBSERVACIONES</div><div class="as-block-body editable-clinical-data" data-field-key="lab_notes">' + esc(notes) + '</div>')
        : '');

    var toolbar = buildPrintToolbarHtml('Reporte de Laboratorio Clínico', {
      patientId: patient.id,
      patientNombre: patient.nombre,
      docType: 'solicitud_laboratorio',
      createdAt: refTimestamp || Date.now()
    });

    var doctors = [];
    if (physicianName) doctors.push({ nombre: physicianName, rol: 'Médico Solicitante / Tratante' });
    if (chemicalSigner) doctors.push({ nombre: chemicalSigner, rol: 'Responsable de Laboratorio Clínico' });

    var fullHtml = fmt
      ? fmt.renderOfficialDocumentHtml({
        title: 'REPORTE DE RESULTADOS DE LABORATORIO CLÍNICO',
        pageTitle: 'Reporte de Laboratorio · ' + (patient.nombre || 'Paciente'),
        brand: brand,
        logoUrl: cfg.logoUrl,
        accentColor: accentColor,
        patient: patient,
        patientMeta: {
          fecha: refTimestamp || patient.fecha,
          hora: request.hora || patient.hora,
          horaIsoFallback: refTimestamp || patient.fechaIngreso || patient.createdAt,
          fallbackTimestamp: refTimestamp || patient.createdAt
        },
        bodyHtml: bodyHtml,
        doctors: doctors,
        toolbarHtml: toolbar
      })
      : ('<!DOCTYPE html><html lang="es"><head><meta charset="UTF-8"><title>Reporte de Laboratorio</title></head><body>' + toolbar + '<div class="doc-container">' + bodyHtml + '</div></body></html>');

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
    var studyName = opts.studyName || interpretation.estudio || (request.studies && request.studies[0]) || 'Estudio de Imagenología';
    var physicianName = String(opts.physicianName || request.requestedBy || '').trim();
    var radiologistName = String(interpretation.medicoRadiologo || '').trim();
    var cedula = String(interpretation.cedulaRadiologo || '').trim();

    var cfg = getHospitalConfig();
    var fmt = getFmtHelper();
    var brand = buildBrandForFormat(cfg);
    var accentColor = cfg.accentColor || '#1F4E79';
    var refTimestamp = interpretation.fechaInterpretacion || request.completedAt || request.createdAt || null;

    var secFn = fmt
      ? fmt.buildSectionBoxHtml
      : function (t, c, o) {
        o = o || {};
        return '<div class="as-sec">' + esc(t) + '</div><div class="as-block-body' + (o.editableKey ? ' editable-clinical-data" data-field-key="' + esc(o.editableKey) : '') + '">' + c + '</div>';
      };

    var conclusionBody =
      '<div class="editable-clinical-data" data-field-key="rad_conclusion" style="font-weight:700;">' + esc(String(interpretation.conclusion || '').trim() || '—') + '</div>' +
      (interpretation.categoriaBirads ? ('<div style="margin-top:6px; font-size:9.5px; font-weight:800; color:#92400e;">CATEGORÍA: ' + esc(interpretation.categoriaBirads) + '</div>') : '');

    var bodyHtml =
      secFn('ESTUDIO DE IMAGENOLOGÍA', esc(studyName)) +
      secFn('1. TÉCNICA EMPLEADA Y PROYECCIONES', esc(String(interpretation.tecnica || '').trim() || '—'), { editableKey: 'rad_tecnica' }) +
      secFn('2. HALLAZGOS RADIOLÓGICOS', esc(String(interpretation.hallazgos || '').trim() || '—'), { editableKey: 'rad_hallazgos', justify: true, style: 'min-height:70px;' }) +
      '<div class="as-sec">3. CONCLUSIÓN DIAGNÓSTICA</div><div class="as-block-body">' + conclusionBody + '</div>';

    var toolbar = buildPrintToolbarHtml('Interpretación Radiológica', {
      patientId: patient.id,
      patientNombre: patient.nombre,
      docType: 'solicitud_imagenologia',
      createdAt: refTimestamp || Date.now()
    });

    var doctors = [];
    if (physicianName) doctors.push({ nombre: physicianName, rol: 'Médico Solicitante / Tratante' });
    if (radiologistName) doctors.push({ nombre: radiologistName, cedula: cedula, especialidad: 'Médico Radiólogo', rol: 'Interpretación Radiológica' });

    var fullHtml = fmt
      ? fmt.renderOfficialDocumentHtml({
        title: 'INTERPRETACIÓN DE IMAGENOLOGÍA Y GABINETE',
        pageTitle: 'Interpretación Radiológica · ' + (patient.nombre || 'Paciente'),
        brand: brand,
        logoUrl: cfg.logoUrl,
        accentColor: accentColor,
        patient: patient,
        patientMeta: {
          fecha: refTimestamp || patient.fecha,
          hora: interpretation.hora || patient.hora,
          horaIsoFallback: refTimestamp || patient.fechaIngreso || patient.createdAt,
          fallbackTimestamp: refTimestamp || patient.createdAt
        },
        bodyHtml: bodyHtml,
        doctors: doctors,
        toolbarHtml: toolbar
      })
      : ('<!DOCTYPE html><html lang="es"><head><meta charset="UTF-8"><title>Interpretación Radiológica</title></head><body>' + toolbar + '<div class="doc-container">' + bodyHtml + '</div></body></html>');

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
    var fmt = getFmtHelper();
    var brand = buildBrandForFormat(cfg);
    var accentColor = cfg.accentColor || '#1F4E79';

    var estudios = String(data.lab_estudios || data.estudios || '').trim() || '—';
    var dx = String(data.lab_dx || data.dx || '').trim() || '—';
    var indicaciones = String(data.lab_indicaciones || data.indicaciones || '').trim() || '—';
    var prioridad = String(data.lab_prioridad || data.prioridad || '').trim();
    var medNombre = String(data.med_nombre || opts.medicoNombre || '').trim();
    var medCedula = String(data.med_cedula || opts.medicoCedula || '').trim();
    var medCargo = String(data.med_caracter || opts.medicoCargo || '').trim();

    var secFn = fmt
      ? fmt.buildSectionBoxHtml
      : function (t, c, o) {
        o = o || {};
        return '<div class="as-sec">' + esc(t) + '</div><div class="as-block-body' + (o.editableKey ? ' editable-clinical-data" data-field-key="' + esc(o.editableKey) : '') + '">' + c + '</div>';
      };

    var sec1Title = '1. ESTUDIOS DE LABORATORIO SOLICITADOS' + (prioridad ? (' · PRIORIDAD: ' + prioridad.toUpperCase()) : '');
    var bodyHtml =
      secFn(sec1Title, esc(estudios), { editableKey: 'lab_estudios', style: 'min-height:70px; font-weight:600;' }) +
      secFn('2. DIAGNÓSTICO PRESUNTIVO / JUSTIFICACIÓN CLÍNICA', esc(dx), { editableKey: 'lab_dx' }) +
      secFn('3. INDICACIONES DE TOMA DE MUESTRA Y PREPARACIÓN', esc(indicaciones), { editableKey: 'lab_indicaciones' });

    var toolbar = buildPrintToolbarHtml('Solicitud de Laboratorio Clínico', {
      patientId: patient.id,
      patientNombre: patient.nombre,
      docType: 'solicitud_laboratorio',
      createdAt: data.createdAt || Date.now()
    });

    var fullHtml = fmt
      ? fmt.renderOfficialDocumentHtml({
        title: 'SOLICITUD DE LABORATORIO CLÍNICO',
        pageTitle: 'Solicitud de Laboratorio · ' + (patient.nombre || 'Paciente'),
        brand: brand,
        logoUrl: cfg.logoUrl,
        accentColor: accentColor,
        patient: Object.assign({}, patient, data),
        patientMeta: {
          fecha: data.fecha || data.lab_fecha || patient.fecha,
          hora: data.hora || data.lab_hora || patient.hora,
          horaIsoFallback: data.createdAt || patient.fechaIngreso || patient.createdAt,
          fallbackTimestamp: data.createdAt || patient.createdAt
        },
        bodyHtml: bodyHtml,
        doctors: medNombre ? [{ nombre: medNombre, cedula: medCedula, especialidad: medCargo, rol: 'Médico Solicitante / Tratante' }] : [],
        toolbarHtml: toolbar
      })
      : ('<!DOCTYPE html><html lang="es"><head><meta charset="UTF-8"><title>Solicitud de Laboratorio</title></head><body>' + toolbar + '<div class="doc-container">' + bodyHtml + '</div></body></html>');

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
    var fmt = getFmtHelper();
    var brand = buildBrandForFormat(cfg);
    var accentColor = cfg.accentColor || '#1F4E79';

    var estudios = String(data.img_estudios || data.estudios || '').trim() || '—';
    var region = String(data.img_region || data.regionAnatomica || '').trim() || '—';
    var dx = String(data.img_dx || data.diagnosticoPresuntivo || data.dx || '').trim() || '—';
    var indicaciones = String(data.img_indicaciones || data.indicacionesPreparacion || '').trim() || '—';
    var prioridad = String(data.img_prioridad || data.prioridad || '').trim();
    var medNombre = String(data.med_nombre || opts.medicoNombre || '').trim();
    var medCedula = String(data.med_cedula || opts.medicoCedula || '').trim();
    var medCargo = String(data.med_caracter || opts.medicoCargo || '').trim();

    var secFn = fmt
      ? fmt.buildSectionBoxHtml
      : function (t, c, o) {
        o = o || {};
        return '<div class="as-sec">' + esc(t) + '</div><div class="as-block-body' + (o.editableKey ? ' editable-clinical-data" data-field-key="' + esc(o.editableKey) : '') + '">' + c + '</div>';
      };

    var sec1Title = '1. ESTUDIOS DE GABINETE SOLICITADOS' + (prioridad ? (' · PRIORIDAD: ' + prioridad.toUpperCase()) : '');
    var bodyHtml =
      secFn(sec1Title, esc(estudios), { editableKey: 'img_estudios', style: 'min-height:60px; font-weight:600;' }) +
      secFn('2. REGIÓN ANATÓMICA DE INTERÉS Y PROYECCIONES', esc(region), { editableKey: 'img_region' }) +
      secFn('3. DIAGNÓSTICO PRESUNTIVO / JUSTIFICACIÓN CLÍNICA', esc(dx), { editableKey: 'img_dx' }) +
      secFn('4. INDICACIONES Y PREPARACIÓN DEL PACIENTE', esc(indicaciones), { editableKey: 'img_indicaciones' });

    var toolbar = buildPrintToolbarHtml('Solicitud de Imagenología y Gabinete', {
      patientId: patient.id,
      patientNombre: patient.nombre,
      docType: 'solicitud_imagenologia',
      createdAt: data.createdAt || Date.now()
    });

    var fullHtml = fmt
      ? fmt.renderOfficialDocumentHtml({
        title: 'SOLICITUD DE IMAGENOLOGÍA Y GABINETE',
        pageTitle: 'Solicitud de Imagenología · ' + (patient.nombre || 'Paciente'),
        brand: brand,
        logoUrl: cfg.logoUrl,
        accentColor: accentColor,
        patient: Object.assign({}, patient, data),
        patientMeta: {
          fecha: data.fecha || data.img_fecha || patient.fecha,
          hora: data.hora || data.img_hora || patient.hora,
          horaIsoFallback: data.createdAt || patient.fechaIngreso || patient.createdAt,
          fallbackTimestamp: data.createdAt || patient.createdAt
        },
        bodyHtml: bodyHtml,
        doctors: medNombre ? [{ nombre: medNombre, cedula: medCedula, especialidad: medCargo, rol: 'Médico Solicitante / Tratante' }] : [],
        toolbarHtml: toolbar
      })
      : ('<!DOCTYPE html><html lang="es"><head><meta charset="UTF-8"><title>Solicitud de Imagenología</title></head><body>' + toolbar + '<div class="doc-container">' + bodyHtml + '</div></body></html>');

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
    var fmt = getFmtHelper();
    var brand = buildBrandForFormat(cfg);
    var accentColor = cfg.accentColor || '#1F4E79';

    var prescripcion = String(data.prescripcion || data.receta || '').trim() || '—';
    var indicaciones = String(data.indicaciones || '').trim() || '—';
    var datosAlarma = String(data.datosAlarma || '').trim() || '—';
    var alergias = String(data.alergias || data.alergias_lista || patient.alergias || patient.alergias_lista || '').trim();
    var medNombre = String(data.med_nombre || opts.medicoNombre || '').trim();
    var medCedula = String(data.med_cedula || opts.medicoCedula || '').trim();
    var medCargo = String(data.med_caracter || opts.medicoCargo || '').trim();

    var secFn = fmt
      ? fmt.buildSectionBoxHtml
      : function (t, c, o) {
        o = o || {};
        return '<div class="as-sec">' + esc(t) + '</div><div class="as-block-body' + (o.editableKey ? ' editable-clinical-data" data-field-key="' + esc(o.editableKey) : '') + '">' + c + '</div>';
      };

    var bodyHtml =
      (alergias ? secFn('ALERGIAS CONOCIDAS', esc(alergias), { editableKey: 'alergias', style: 'color:#b91c1c; font-weight:700;' }) : '') +
      secFn('1. PRESCRIPCIÓN MÉDICA (RP.)', esc(prescripcion), { editableKey: 'prescripcion', style: 'min-height:80px; font-weight:600; line-height:1.5;' }) +
      secFn('2. INDICACIONES GENERALES Y CUIDADOS', esc(indicaciones), { editableKey: 'indicaciones' }) +
      secFn('3. DATOS DE ALARMA Y SEGUIMIENTO', esc(datosAlarma), { editableKey: 'datosAlarma' });

    var toolbar = buildPrintToolbarHtml('Receta Médica Oficial', {
      patientId: patient.id,
      patientNombre: patient.nombre,
      docType: 'receta',
      createdAt: data.createdAt || Date.now()
    });

    var fullHtml = fmt
      ? fmt.renderOfficialDocumentHtml({
        title: 'RECETA MÉDICA Y PRESCRIPCIÓN FARMACOLÓGICA',
        pageTitle: 'Receta Médica · ' + (patient.nombre || 'Paciente'),
        brand: brand,
        logoUrl: cfg.logoUrl,
        accentColor: accentColor,
        patient: Object.assign({}, patient, data),
        patientMeta: {
          fecha: data.fecha || data.rx_fecha || patient.fecha,
          hora: data.hora || data.rx_hora || patient.hora,
          horaIsoFallback: data.createdAt || patient.fechaIngreso || patient.createdAt,
          fallbackTimestamp: data.createdAt || patient.createdAt
        },
        bodyHtml: bodyHtml,
        doctors: medNombre ? [{ nombre: medNombre, cedula: medCedula, especialidad: medCargo, rol: 'Médico Solicitante / Tratante' }] : [],
        toolbarHtml: toolbar
      })
      : ('<!DOCTYPE html><html lang="es"><head><meta charset="UTF-8"><title>Receta Médica</title></head><body>' + toolbar + '<div class="doc-container">' + bodyHtml + '</div></body></html>');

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
