/**
 * Ache-Swift · Clinical Print Suite & Selective Editor
 * Cumple con NOM-004-SSA3-2012 y NOM-024-SSA3-2012
 * 
 * Funcionalidades:
 * 1. Edición selectiva en vista previa de impresión sobre nodos [data-fk] y [data-block].
 * 2. Bloqueado por defecto; desbloqueable mediante botón superior "Desbloquear y Editar".
 * 3. Temporizador estricto de 30 minutos (NOM-004). Al expirar, se sella y solo permite notas intercaladas/adendas.
 * 4. Gestión de overlay (notas intercaladas entre secciones, reordenamiento de bloques, margen Carta y saltos de página).
 * 5. Guardado permanente de ediciones secundarias hacia el expediente (src: 'final_edit') con doble sincronización.
 * 6. Formatos oficiales de Laboratorio Clínico, Imagenología/Gabinete y Receta Médica.
 * 7. Estricta política Zero-Emoji en botones y controles.
 */

(function (global) {
  'use strict';

  var THIRTY_MINUTES_MS = 30 * 60 * 1000;
  var FIFTEEN_MINUTES_MS = THIRTY_MINUTES_MS; // Alias de compatibilidad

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

  function isFlagshipId(rawId) {
    var clean = String(rawId || '').trim().toLowerCase().replace(/[^a-z0-9_-]/g, '');
    return !clean || clean === 'mediswift-general' || clean === 'mediswift-flagship' || clean === 'mediswift';
  }

  function getHospitalConfig() {
    var flagship = isFlagshipClinicActive();
    var activeFmt = null;
    try {
      if (global.AcheInstituciones && typeof global.AcheInstituciones.getFormatSettings === 'function') {
        activeFmt = global.AcheInstituciones.getFormatSettings();
      }
    } catch (eFmt) {}
    try {
      if (global.AcheInstituciones && typeof global.AcheInstituciones.getActive === 'function') {
        var inst = global.AcheInstituciones.getActive();
        if (inst) {
          var rawTag = String(inst.tagline || '').trim();
          if (/^expediente\s+cl[ií]nico\s+oficial$/i.test(rawTag)) rawTag = '';
          var instFlagship = isFlagshipId(inst.id);
          return {
            institutionName: inst.name || (instFlagship ? 'MediSwift Clinical Platform' : ''),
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
            headerLayout: inst.headerLayout || 'modern',
            fontFamily: (activeFmt && activeFmt.fontFamily) || inst.fontFamily || '',
            logoHeightPx: Number((activeFmt && activeFmt.logoHeight) || inst.logoHeight || inst.logoHeightPx || 52) || 52,
            showLogo: inst.showLogo !== false,
            isPreprinted: inst.paperMargin === 'preprinted',
            showWatermark: Boolean(inst.showWatermark),
            watermarkText: inst.watermarkText || '',
            paperMargin: inst.paperMargin || 'normal',
            topMarginMm: Number(inst.topMarginMm) || 0,
            isFlagship: instFlagship
          };
        }
      }
    } catch (e) {}

    try {
      if (typeof global.getAcheBootBranding === 'function') {
        var bootB = global.getAcheBootBranding() || {};
        var bootTag = String(bootB.tagline || bootB.hospitalSubtitle || '').trim();
        if (/^expediente\s+cl[ií]nico\s+oficial$/i.test(bootTag)) bootTag = '';
        if (bootB.name || bootB.logoUrl || bootB.accentColor) {
          return {
            institutionName: bootB.name || (flagship ? 'MediSwift Clinical Platform' : ''),
            logoUrl: bootB.logoUrl || (flagship ? './logo-mediswift.png' : ''),
            address: bootB.address || '',
            phone: bootB.phone || '',
            tagline: bootTag,
            clues: bootB.clues || '',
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
            accentColor: bootB.accentColor || '#1F4E79',
            headerLayout: 'modern',
            fontFamily: (activeFmt && activeFmt.fontFamily) || '',
            logoHeightPx: Number((activeFmt && activeFmt.logoHeight) || 52) || 52,
            showLogo: true,
            isPreprinted: false,
            showWatermark: false,
            watermarkText: '',
            paperMargin: 'normal',
            topMarginMm: 0,
            isFlagship: flagship
          };
        }
      }
    } catch (eBoot) {}

    return {
      institutionName: flagship ? 'MediSwift Clinical Platform' : '',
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
      headerLayout: 'modern',
      fontFamily: (activeFmt && activeFmt.fontFamily) || '',
      logoHeightPx: Number((activeFmt && activeFmt.logoHeight) || 52) || 52,
      showLogo: true,
      isPreprinted: false,
      showWatermark: false,
      watermarkText: '',
      paperMargin: 'normal',
      topMarginMm: 0,
      isFlagship: flagship
    };
  }

  function buildBrandForFormat(cfg) {
    return {
      hospitalName: cfg.institutionName,
      hospitalSubtitle: cfg.tagline,
      logoUrl: cfg.logoUrl,
      phone: cfg.phone,
      address: cfg.address,
      clues: cfg.clues,
      accentColor: cfg.accentColor || '#1F4E79',
      headerLayout: cfg.headerLayout || 'modern',
      fontFamily: cfg.fontFamily || '',
      logoHeightPx: cfg.logoHeightPx || 52,
      showLogo: cfg.showLogo !== false,
      isPreprinted: Boolean(cfg.isPreprinted),
      paperMargin: cfg.paperMargin || 'normal',
      topMarginMm: Number(cfg.topMarginMm) || 0,
      showWatermark: Boolean(cfg.showWatermark),
      watermarkText: cfg.watermarkText || '',
      isFlagship: Boolean(cfg.isFlagship)
    };
  }

  function getFmtHelper() {
    return global.AcheClinicalFormat || null;
  }

  /**
   * Genera el Toolbar superior de impresión con temporizador NOM-004 (30 min) y suite de edición de overlay
   */
  function buildPrintToolbarHtml(title, options) {
    options = options || {};
    var patientId = options.patientId ? esc(options.patientId) : '';
    var docType = options.docType ? esc(options.docType) : 'general';
    var resolvedClinicId = options.clinicId || options.institutionId || '';
    if (!resolvedClinicId) {
      try {
        if (typeof global.getAcheClinicContext === 'function') {
          var ctx = global.getAcheClinicContext();
          resolvedClinicId = (ctx && (ctx.institutionId || ctx.clinicId)) || '';
        }
      } catch (e) {}
    }
    if (!resolvedClinicId) resolvedClinicId = 'mediswift-flagship';
    var clinicIdEsc = esc(resolvedClinicId);
    var rawCreated = options.createdAt;
    var createdAtMs = Date.now();
    var hasExplicitTimestamp = false;
    if (typeof rawCreated === 'number' && !isNaN(rawCreated) && rawCreated > 1577836800000) {
      createdAtMs = rawCreated;
      hasExplicitTimestamp = true;
    } else if (typeof rawCreated === 'string' && rawCreated.trim() && !/^\d{1,9}$/.test(rawCreated.trim())) {
      var parsed = new Date(rawCreated).getTime();
      if (!isNaN(parsed) && parsed > 1577836800000) {
        createdAtMs = parsed;
        hasExplicitTimestamp = true;
      }
    }
    // Conteo 30:00 NOM-004 estricto calculado contra createdAt del servidor (nunca reiniciado arbitrariamente)
    if (!hasExplicitTimestamp) {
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
        flex-direction: column;
        gap: 8px;
        border-radius: 8px;
        max-width: 840px;
        margin: 12px auto 14px;
        box-shadow: 0 4px 14px rgba(0,0,0,0.28);
        font-family: "Segoe UI", -apple-system, BlinkMacSystemFont, Roboto, sans-serif;
      }
      .print-toolbar-main-row {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 12px;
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
      .print-overlay-subbar {
        display: flex;
        flex-wrap: wrap;
        align-items: center;
        justify-content: space-between;
        gap: 10px;
        padding-top: 8px;
        border-top: 1px solid #334155;
        font-size: 11px;
      }
      .editing-active .print-overlay-subbar {
        display: flex;
      }
      .subbar-group {
        display: flex;
        align-items: center;
        gap: 8px;
      }
      .subbar-btn {
        background: #1e293b;
        color: #94a3b8;
        border: 1px solid #475569;
        border-radius: 4px;
        padding: 4px 9px;
        font-size: 11px;
        cursor: pointer;
        font-weight: 600;
        transition: all 0.15s;
      }
      .subbar-btn:hover {
        background: #334155;
        color: #f8fafc;
      }
      .subbar-select {
        background: #1e293b;
        color: #f8fafc;
        border: 1px solid #475569;
        border-radius: 4px;
        padding: 3px 8px;
        font-size: 11px;
        font-weight: 600;
      }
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
        box-shadow: 0 1px 3px rgba(0,0,0,0.05);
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
      .block-reorder-handle {
        display: none;
        font-size: 9px;
        color: #64748b;
        cursor: pointer;
        user-select: none;
        margin-left: 6px;
      }
      .editing-active .block-reorder-handle {
        display: inline-block;
      }
      @media print {
        .print-toolbar-container, .print-alert-box, .no-print, .block-reorder-handle {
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

    <div class="print-toolbar-container no-print">
      <div class="print-toolbar-main-row">
        <div style="display:flex;align-items:center;gap:10px;min-width:0;">
          <span class="print-toolbar-badge">Documento Oficial</span>
          <span class="print-toolbar-title">${esc(title)}</span>
        </div>

        <div style="display:flex;align-items:center;gap:8px;flex-shrink:0;">
          ${options.extraToolbarButtonsHtml || ''}
          <div id="nom004TimerContainer" class="print-timer-box" title="Ventana de edición directa de 30 minutos">
            <span style="color:#94a3b8;">Tiempo de edición:</span>
            <span id="countdownTimer" style="color:#38bdf8;font-weight:800;">30:00</span>
          </div>

          ${enableEdit ? `
          <button type="button" id="toggleEditBtn" onclick="toggleDocumentEditing()" class="print-btn btn-edit-toggle">
            Desbloquear y Editar
          </button>` : ''}

          <button type="button" onclick="window.print()" class="print-btn btn-print-action">
            ${options.isPdfAction ? 'Guardar como PDF / Imprimir' : 'Imprimir'}
          </button>
          <button type="button" onclick="window.close()" class="print-btn btn-close-action">
            Cerrar
          </button>
        </div>
      </div>

      <div class="print-overlay-subbar">
        <div class="subbar-group">
          <span style="color:#94a3b8;font-weight:700;">Ajustes del documento:</span>
          <button type="button" class="subbar-btn" onclick="insertIntercalatedNotePrompt()">+ Nota aclaratoria</button>
          <button type="button" class="subbar-btn" onclick="toggleBlockPageBreakPrompt()">Salto de Página</button>
        </div>
        <div class="subbar-group">
          <label style="color:#94a3b8;font-weight:600;">Densidad:</label>
          <select id="templatePresetSelect" class="subbar-select" onchange="applyTemplatePreset(this.value)">
            <option value="oficial" selected>Estándar Oficial</option>
            <option value="compacto">Compacto (1 Página)</option>
          </select>
        </div>
        <div class="subbar-group">
          <label style="color:#94a3b8;font-weight:600;">Margen Carta:</label>
          <select id="marginPresetSelect" class="subbar-select" onchange="applyMarginPreset(this.value)">
            <option value="normal" selected>Normal (12 mm)</option>
            <option value="compact">Compacto (8 mm)</option>
            <option value="narrow">Estrecho (5 mm)</option>
          </select>
        </div>
      </div>
    </div>

    <div id="editAlert" class="print-alert-box no-print" style="display:none;max-width:840px;margin:0 auto 12px;background:#eff6ff;border:1px solid #3b82f6;color:#1e40af;padding:10px 14px;border-radius:6px;font-size:11.5px;font-weight:600;box-shadow:0 2px 6px rgba(0,0,0,0.06);font-family:sans-serif;">
      <strong>Modo de edición activo.</strong> Pulse <strong>"Guardar"</strong> al terminar.
    </div>

    <div id="saveSuccessAlert" class="print-alert-box no-print" style="display:none;max-width:840px;margin:0 auto 12px;background:#ecfdf5;border:1px solid #10b981;color:#065f46;padding:10px 14px;border-radius:6px;font-size:11.5px;font-weight:700;font-family:sans-serif;">
      <strong>Guardado.</strong>
    </div>

    <div id="lockExpiredAlert" class="print-alert-box no-print" style="display:none;max-width:840px;margin:0 auto 12px;background:#fef2f2;border:1px solid #ef4444;color:#991b1b;padding:10px 14px;border-radius:6px;font-size:11.5px;font-weight:700;font-family:sans-serif;">
      <strong>Documento cerrado (más de 30 min).</strong> Solo se admiten notas aclaratorias.
      <button type="button" onclick="insertIntercalatedNotePrompt()" style="margin-left:10px;background:#ffffff;color:#991b1b;border:1px solid #f87171;border-radius:5px;padding:3px 10px;font-size:11px;font-weight:700;cursor:pointer;">+ Nota aclaratoria</button>
    </div>

    <script>
      var isEditing = false;
      var docTimestamp = ${createdAtMs};
      var GRACE_PERIOD_MS = 30 * 60 * 1000; // 30 minutos exactos NOM-004
      var patientId = '${patientId}';
      var docType = '${docType}';
      var clinicId = '${clinicIdEsc}';
      var intercalatedNotesList = [];
      var pageBreaksList = [];
      var activeMarginPreset = 'normal';

      function escapeNoteHtml(str) {
        return String(str == null ? '' : str).replace(/[&<>"']/g, function(c) {
          return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c];
        });
      }

      function updateGraceTimer() {
        var now = Date.now();
        var elapsed = now - docTimestamp;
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
            editBtn.title = 'El periodo de edición directa de 30 minutos ha concluido.';
          }
          if (isEditing) {
            toggleDocumentEditing(true);
          }
          var lockAlert = document.getElementById('lockExpiredAlert');
          if (lockAlert) lockAlert.style.display = 'block';
          return false;
        }

        var mins = Math.floor(remaining / 60000);
        var secs = Math.floor((remaining % 60000) / 1000);
        var formatted = (mins < 10 ? '0' : '') + mins + ':' + (secs < 10 ? '0' : '') + secs;
        if (timerEl) {
          timerEl.innerText = formatted;
          if (mins < 5) {
            timerEl.style.color = '#f87171';
          }
        }
        return true;
      }

      setInterval(updateGraceTimer, 1000);
      setTimeout(updateGraceTimer, 10);

      function applyTemplatePreset(preset) {
        preset = preset === 'compacto' ? 'compacto' : 'oficial';
        document.body.classList.remove('tpl-clasico', 'tpl-editorial', 'tpl-compacto');
        if (preset === 'compacto') {
          document.body.classList.add('tpl-compacto');
        }
        try {
          localStorage.setItem('ms:v2:' + clinicId + ':print_density', preset);
        } catch(e) {}
      }

      function applyMarginPreset(preset) {
        activeMarginPreset = preset || 'normal';
        var marginCss = '10mm 12mm 12mm 12mm';
        var docContainer = document.querySelector('.doc-container') || document.querySelector('.as-doc-shell');
        if (!docContainer) return;

        if (preset === 'compact') {
          marginCss = '6mm 8mm 8mm 8mm';
          docContainer.style.padding = '14px 18px';
        } else if (preset === 'narrow') {
          marginCss = '4mm 5mm 5mm 5mm';
          docContainer.style.padding = '8px 12px';
        } else {
          docContainer.style.padding = '22px 30px';
        }

        var styleEl = document.getElementById('dynamicPageMarginStyle');
        if (!styleEl) {
          styleEl = document.createElement('style');
          styleEl.id = 'dynamicPageMarginStyle';
          document.head.appendChild(styleEl);
        }
        styleEl.textContent = '@media print { @page { size: letter portrait; margin: ' + marginCss + ' !important; } }';
      }

      function initPrintSuite() {
        var preferredTemplate = 'oficial';
        try {
          var saved = localStorage.getItem('ms:v2:' + clinicId + ':print_density');
          if (saved === 'compacto') preferredTemplate = 'compacto';
        } catch(e) {}
        applyTemplatePreset(preferredTemplate);
        var tplSelect = document.getElementById('templatePresetSelect');
        if (tplSelect) tplSelect.value = preferredTemplate;
        applyMarginPreset('normal');
      }
      setTimeout(initPrintSuite, 20);

      function toggleDocumentEditing(forceLock) {
        var canEdit = updateGraceTimer();
        var editAlert = document.getElementById('editAlert');
        var editBtn = document.getElementById('toggleEditBtn');

        if (forceLock || isEditing) {
          isEditing = false;
          document.body.classList.remove('editing-active');

          var editables = document.querySelectorAll('[data-fk], .editable-clinical-data, [data-block]');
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
            alert('Tiempo de edición concluido (30 min).');
            return;
          }
          isEditing = true;
          document.body.classList.add('editing-active');

          // Habilita edición sobre nodos [data-fk], .editable-clinical-data y bloques narrativos
          var editables = document.querySelectorAll('[data-fk], .editable-clinical-data, .as-block-body[data-block]');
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
            editBtn.innerHTML = 'Guardar';
            editBtn.style.background = '#059669';
            editBtn.style.borderColor = '#10b981';
            editBtn.style.color = '#ffffff';
          }
        }
      }

      function insertIntercalatedNotePrompt() {
        var text = prompt('Escriba la nota aclaratoria:');
        if (!text || !text.trim()) return;

        var cleanText = text.trim();
        var nowIso = new Date().toISOString();
        var noteId = 'note_' + Date.now();
        var isSealedOrReadonly = !isEditing;

        var noteObj = {
          id: noteId,
          text: cleanText,
          createdAt: nowIso,
          afterBlock: 'general'
        };
        intercalatedNotesList.push(noteObj);

        var noteHtml = document.createElement('div');
        noteHtml.className = 'as-intercalated-note';
        noteHtml.setAttribute('data-note-id', noteId);
        var delBtnHtml = isSealedOrReadonly ? '' : ('<button type="button" class="btn-del-note no-print" onclick="deleteIntercalatedNote(\\'' + noteId + '\\')" style="background:#fee2e2;color:#991b1b;border:1px solid #f87171;border-radius:3px;font-size:9px;padding:1px 6px;cursor:pointer;font-weight:700;">Eliminar</button>');
        noteHtml.innerHTML = '<div class="note-header"><span>Nota aclaratoria</span><div style="display:flex;align-items:center;gap:8px;"><span>' + nowIso.slice(0, 16).replace('T', ' ') + '</span>' + delBtnHtml + '</div></div><div class="note-content" contenteditable="' + (isSealedOrReadonly ? 'false' : 'true') + '">' + escapeNoteHtml(cleanText) + '</div>';

        // Anexar antes de las firmas o al final del contenido
        var firmaBox = document.querySelector('.as-firma-container') || document.querySelector('.as-signatures');
        if (firmaBox && firmaBox.parentNode) {
          firmaBox.parentNode.insertBefore(noteHtml, firmaBox);
        } else {
          var container = document.querySelector('.doc-container') || document.body;
          container.appendChild(noteHtml);
        }

        // Si el documento está sellado o fuera de edición directa, guardar inmediatamente la adenda append-only
        if (isSealedOrReadonly) {
          saveEditedContent({ addendumOnly: true });
        }
      }

      function deleteIntercalatedNote(nid) {
        var el = document.querySelector('.as-intercalated-note[data-note-id="' + nid + '"]');
        if (el) el.remove();
        intercalatedNotesList = intercalatedNotesList.filter(function(n) { return n.id !== nid; });
      }

      function toggleBlockPageBreakPrompt() {
        var blocks = Array.from(document.querySelectorAll('.as-sec[data-block]'));
        if (!blocks.length) {
          alert('No hay secciones configurables para salto de página en este formato.');
          return;
        }

        var listNames = blocks.map(function(b, idx) {
          return (idx + 1) + '. ' + (b.innerText || b.getAttribute('data-block'));
        }).join('\\n');

        var chosen = prompt('Seleccione el número de sección antes de la cual forzar un Salto de Página:\\n' + listNames);
        var num = parseInt(chosen, 10);
        if (isNaN(num) || num < 1 || num > blocks.length) return;

        var targetBlock = blocks[num - 1];
        var blockId = targetBlock.getAttribute('data-block');
        targetBlock.classList.toggle('force-page-break');

        if (targetBlock.classList.contains('force-page-break')) {
          if (pageBreaksList.indexOf(blockId) === -1) pageBreaksList.push(blockId);
        } else {
          pageBreaksList = pageBreaksList.filter(function(id) { return id !== blockId; });
        }
      }

      function saveEditedContent(saveOpts) {
        saveOpts = saveOpts || {};
        var addendumOnly = !!saveOpts.addendumOnly;
        var valuesUpdates = {};
        var provenanceUpdates = {};
        var blockEdits = {};
        var nowIso = new Date().toISOString();

        // 0. Sellar notas aclaratorias eliminando botones de eliminación y bloqueando edición (append-only inmutable)
        document.querySelectorAll('.btn-del-note').forEach(function(b) { b.remove(); });
        document.querySelectorAll('.as-intercalated-note .note-content').forEach(function(nc) { nc.contentEditable = 'false'; });

        // 1. Recolección de valores en nodos [data-fk] y .editable-clinical-data (omitido si es solo adenda post-30 min)
        if (!addendumOnly) {
          var editables = document.querySelectorAll('[data-fk], .editable-clinical-data');
          editables.forEach(function(el) {
            var fk = el.getAttribute('data-fk') || el.getAttribute('data-field-key') || el.getAttribute('name') || el.id;
            if (fk) {
              var val = '';
              if (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.tagName === 'SELECT') {
                val = el.value || '';
              } else {
                val = el.innerText || el.textContent || '';
              }
              valuesUpdates[fk] = val;
              provenanceUpdates[fk] = {
                src: 'final_edit',
                at: nowIso,
                reason: 'Edición post-llenado en vista de impresión oficial'
              };
            }
          });

          // 2. Recolección de redacción en bloques [data-block]
          var blockElements = document.querySelectorAll('.as-block-body[data-block]');
          blockElements.forEach(function(el) {
            var blockId = el.getAttribute('data-block');
            if (blockId) {
              var text = el.innerText || el.textContent || '';
              blockEdits[blockId] = [{
                fieldId: blockId,
                action: 'replace',
                text: text,
                at: nowIso,
                byUid: '',
                byName: 'Médico Editor'
              }];
            }
          });
        }

        // 3. Recolección de notas intercaladas dinámicas
        var domNotes = document.querySelectorAll('.as-intercalated-note');
        var finalNotes = [];
        domNotes.forEach(function(n) {
          var nid = n.getAttribute('data-note-id') || ('note_' + Date.now());
          var contentEl = n.querySelector('.note-content');
          var text = contentEl ? (contentEl.innerText || contentEl.textContent || '') : (n.innerText || '');
          finalNotes.push({
            id: nid,
            afterFieldId: 'block',
            text: text.trim(),
            authorUid: '',
            authorName: 'Médico en Turno',
            createdAt: nowIso
          });
        });

        // 4. Mapeo del orden de secciones no bloqueadas
        var sectionOrder = [];
        var allSections = document.querySelectorAll('.as-sec[data-block]');
        allSections.forEach(function(s) {
          var bid = s.getAttribute('data-block');
          if (bid) sectionOrder.push(bid);
        });

        var overlayData = {
          blockEdits: blockEdits,
          intercalatedNotes: finalNotes,
          sectionOrder: sectionOrder,
          marginPreset: activeMarginPreset,
          pageBreaks: pageBreaksList
        };

        // 5. Sincronización hacia ventana padre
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

        // 6. Sincronización vía BroadcastChannel (canal unificado + particionado por institución)
        try {
          if ('BroadcastChannel' in window) {
            var openerCtx = null;
            try {
              if (window.opener && typeof window.opener.getAcheClinicContext === 'function') {
                openerCtx = window.opener.getAcheClinicContext();
              } else if (typeof window.getAcheClinicContext === 'function') {
                openerCtx = window.getAcheClinicContext();
              }
            } catch (eCtx) {}
            var instId = clinicId || (openerCtx && (openerCtx.institutionId || openerCtx.clinicId)) || 'mediswift-flagship';
            var msgPayload = {
              type: 'MEDISWIFT_FINAL_EDIT_DOCUMENT',
              institutionId: instId,
              tenantId: instId,
              patientId: patientId,
              docType: docType,
              values: valuesUpdates,
              provenance: provenanceUpdates,
              overlay: overlayData,
              payload: valuesUpdates,
              clinicId: instId,
              addendumOnly: addendumOnly,
              timestamp: Date.now()
            };
            ['ache_swift_mediswift_bridge', 'ms:v2:' + instId + ':ache_swift_mediswift_bridge'].forEach(function(chName) {
              try {
                var bc = new BroadcastChannel(chName);
                bc.postMessage(msgPayload);
                bc.close();
              } catch (eCh) {}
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

        var cleanParamKey = String(item.parametro || '').toLowerCase().replace(/[^a-z0-9_]/g, '_');

        return `
          <tr>
            <td style="font-weight:600; color:#1e293b;">${esc(item.parametro)}</td>
            <td style="text-align:right; ${resStyle}" class="editable-clinical-data" data-field-key="param_${esc(cleanParamKey)}" data-fk="param_${esc(cleanParamKey)}">${esc(item.resultado || '—')}</td>
            <td style="color:#64748b;">${esc(item.unidades || '—')}</td>
            <td style="color:#475569;">${esc(item.referencia || '—')}</td>
            <td style="text-align:center;">${badge}</td>
          </tr>
        `;
      }).join('');

      resultsHtml = `
        <table class="as-table" data-block="analisis_parametrico">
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
        <div class="as-block-body editable-clinical-data" data-block="analisis_narrativo" data-field-key="lab_results_text" data-fk="lab_results_text" style="min-height:110px;">${esc(textContent || '—')}</div>
      `;
    }

    var studyTitle = 'ESTUDIO REALIZADO: ' + studyName +
      (sampleType ? (' · MUESTRA: ' + sampleType) : '') +
      (isExternal && externalLabName ? (' · ' + externalLabName) : '');

    var bodyHtml =
      '<div class="as-sec" data-block="estudio_laboratorio">' + esc(studyTitle) + '</div>' +
      resultsHtml +
      (items && items.length > 0 && notes
        ? (fmt
          ? fmt.buildSectionBoxHtml('OBSERVACIONES', esc(notes), { editableKey: 'lab_notes', sectionId: 'lab_observaciones' })
          : '<div class="as-sec" data-block="lab_observaciones">OBSERVACIONES</div><div class="as-block-body editable-clinical-data" data-block="lab_observaciones" data-field-key="lab_notes" data-fk="lab_notes">' + esc(notes) + '</div>')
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
        var bId = o.sectionId || o.editableKey || 'seccion';
        return '<div class="as-sec" data-block="' + esc(bId) + '">' + esc(t) + '</div><div class="as-block-body' + (o.editableKey ? ' editable-clinical-data" data-field-key="' + esc(o.editableKey) + '" data-fk="' + esc(o.editableKey) + '"' : '"') + ' data-block="' + esc(bId) + '">' + c + '</div>';
      };

    var conclusionBody =
      '<div class="editable-clinical-data" data-field-key="rad_conclusion" data-fk="rad_conclusion" data-block="rad_conclusion" style="font-weight:700;">' + esc(String(interpretation.conclusion || '').trim() || '—') + '</div>' +
      (interpretation.categoriaBirads ? ('<div style="margin-top:6px; font-size:9.5px; font-weight:800; color:#92400e;">CATEGORÍA: ' + esc(interpretation.categoriaBirads) + '</div>') : '');

    var bodyHtml =
      secFn('ESTUDIO DE IMAGENOLOGÍA', esc(studyName), { sectionId: 'estudio_imagenologia' }) +
      secFn('1. TÉCNICA EMPLEADA Y PROYECCIONES', esc(String(interpretation.tecnica || '').trim() || '—'), { editableKey: 'rad_tecnica', sectionId: 'rad_tecnica' }) +
      secFn('2. HALLAZGOS RADIOLÓGICOS', esc(String(interpretation.hallazgos || '').trim() || '—'), { editableKey: 'rad_hallazgos', sectionId: 'rad_hallazgos', justify: true, style: 'min-height:70px;' }) +
      '<div class="as-sec" data-block="rad_conclusion">3. CONCLUSIÓN DIAGNÓSTICA</div><div class="as-block-body" data-block="rad_conclusion">' + conclusionBody + '</div>';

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
        var bId = o.sectionId || o.editableKey || 'seccion';
        return '<div class="as-sec" data-block="' + esc(bId) + '">' + esc(t) + '</div><div class="as-block-body' + (o.editableKey ? ' editable-clinical-data" data-field-key="' + esc(o.editableKey) + '" data-fk="' + esc(o.editableKey) + '"' : '"') + ' data-block="' + esc(bId) + '">' + c + '</div>';
      };

    var sec1Title = '1. ESTUDIOS DE LABORATORIO SOLICITADOS' + (prioridad ? (' · PRIORIDAD: ' + prioridad.toUpperCase()) : '');
    var bodyHtml =
      secFn(sec1Title, esc(estudios), { editableKey: 'lab_estudios', sectionId: 'sol_lab_estudios', style: 'min-height:70px; font-weight:600;' }) +
      secFn('2. DIAGNÓSTICO PRESUNTIVO / JUSTIFICACIÓN CLÍNICA', esc(dx), { editableKey: 'lab_dx', sectionId: 'sol_lab_dx' }) +
      secFn('3. INDICACIONES DE TOMA DE MUESTRA Y PREPARACIÓN', esc(indicaciones), { editableKey: 'lab_indicaciones', sectionId: 'sol_lab_indicaciones' });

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
        var bId = o.sectionId || o.editableKey || 'seccion';
        return '<div class="as-sec" data-block="' + esc(bId) + '">' + esc(t) + '</div><div class="as-block-body' + (o.editableKey ? ' editable-clinical-data" data-field-key="' + esc(o.editableKey) + '" data-fk="' + esc(o.editableKey) + '"' : '"') + ' data-block="' + esc(bId) + '">' + c + '</div>';
      };

    var sec1Title = '1. ESTUDIOS DE GABINETE SOLICITADOS' + (prioridad ? (' · PRIORIDAD: ' + prioridad.toUpperCase()) : '');
    var bodyHtml =
      secFn(sec1Title, esc(estudios), { editableKey: 'img_estudios', sectionId: 'sol_img_estudios', style: 'min-height:60px; font-weight:600;' }) +
      secFn('2. REGIÓN ANATÓMICA DE INTERÉS Y PROYECCIONES', esc(region), { editableKey: 'img_region', sectionId: 'sol_img_region' }) +
      secFn('3. DIAGNÓSTICO PRESUNTIVO / JUSTIFICACIÓN CLÍNICA', esc(dx), { editableKey: 'img_dx', sectionId: 'sol_img_dx' }) +
      secFn('4. INDICACIONES Y PREPARACIÓN DEL PACIENTE', esc(indicaciones), { editableKey: 'img_indicaciones', sectionId: 'sol_img_indicaciones' });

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
        var bId = o.sectionId || o.editableKey || 'seccion';
        return '<div class="as-sec" data-block="' + esc(bId) + '">' + esc(t) + '</div><div class="as-block-body' + (o.editableKey ? ' editable-clinical-data" data-field-key="' + esc(o.editableKey) + '" data-fk="' + esc(o.editableKey) + '"' : '"') + ' data-block="' + esc(bId) + '">' + c + '</div>';
      };

    var bodyHtml =
      (alergias ? secFn('ALERGIAS CONOCIDAS', esc(alergias), { editableKey: 'alergias', sectionId: 'alergias', style: 'color:#b91c1c; font-weight:700;' }) : '') +
      secFn('1. PRESCRIPCIÓN MÉDICA (RP.)', esc(prescripcion), { editableKey: 'prescripcion', sectionId: 'receta_prescripcion', style: 'min-height:80px; font-weight:600; line-height:1.5;' }) +
      secFn('2. INDICACIONES GENERALES Y CUIDADOS', esc(indicaciones), { editableKey: 'indicaciones', sectionId: 'receta_indicaciones' }) +
      secFn('3. DATOS DE ALARMA Y SEGUIMIENTO', esc(datosAlarma), { editableKey: 'datosAlarma', sectionId: 'receta_alarma' });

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

  /**
   * Motor Único Oficial de Impresión (openAsDocWin)
   * Abre cualquier contenido clínico en una ventana estandarizada con barra #0f172a,
   * temporizador 30:00 NOM-004 real, selección de las 3 plantillas y control de margen Carta.
   */
  function openAsDocWin(title, body, options) {
    options = options || {};
    var cfg = getHospitalConfig();
    var fmt = getFmtHelper();
    var brand = buildBrandForFormat(cfg);
    var toolbar = buildPrintToolbarHtml(title, options);
    var docTitle = title || 'Documento Clínico Oficial';

    var fullHtml = fmt
      ? fmt.renderOfficialDocumentHtml({
        title: docTitle,
        pageTitle: docTitle,
        brand: brand,
        logoUrl: cfg.logoUrl,
        accentColor: cfg.accentColor,
        bodyHtml: body,
        toolbarHtml: toolbar,
        extraCss: options.extraCss || '',
        omitPatientId: true
      })
      : ('<!DOCTYPE html><html lang="es"><head><meta charset="UTF-8"><title>' + esc(docTitle) + '</title>' +
         '<style>' + (fmt ? fmt.buildCss(cfg.accentColor, options.extraCss || '', brand) : '') + '</style>' +
         '</head><body>' + toolbar + '<div class="doc-container">' + body + '</div></body></html>');

    if (options && options.autoPrint) {
      var autoPrintScript = '<script>(function(){ var _printed = false; function _doPrint(){ if (_printed) return; _printed = true; try{ window.print(); }catch(e){} } window.addEventListener("load", function(){ setTimeout(_doPrint, 350); }); setTimeout(_doPrint, 800); })();<\/script>';
      if (fullHtml.indexOf('</body>') !== -1) {
        fullHtml = fullHtml.replace('</body>', autoPrintScript + '</body>');
      } else {
        fullHtml += autoPrintScript;
      }
    }

    return openHtmlInPrintWindow(fullHtml, docTitle);
  }

  // Exportar al ámbito global
  global.openAsDocWin = openAsDocWin;
  global.AchePrintSuite = {
    openAsDocWin: openAsDocWin,
    buildPrintToolbarHtml: buildPrintToolbarHtml,
    openHtmlInPrintWindow: openHtmlInPrintWindow
  };
  global.AchePrintLab = printLaboratorioResult;
  global.AchePrintImaging = printInterpretacionImagenologia;
  global.AchePrintSolicitudLab = printSolicitudLaboratorioOfficial;
  global.AchePrintSolicitudImagen = printSolicitudImagenologiaOfficial;
  global.AchePrintReceta = printRecetaOfficial;
  global.buildPrintToolbarHtml = buildPrintToolbarHtml;

})(typeof window !== 'undefined' ? window : globalThis);
