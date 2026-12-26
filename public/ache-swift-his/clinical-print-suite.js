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

  function resolvePrintLogoHeightPx(clinicId, activeFmt, inst) {
    // Prioridad 1: configuración hidratada desde Firestore (nube) para cero dependencia de localStorage local
    var cloudRaw = Number((activeFmt && activeFmt.logoHeight) || (inst && (inst.logoHeightPx || inst.logoHeight)) || 0);
    if (isFinite(cloudRaw) && cloudRaw >= 28 && cloudRaw <= 160) {
      return Math.round(cloudRaw);
    }
    try {
      var cid = String(clinicId || (inst && inst.id) || '').trim();
      if (!cid && typeof global.getAcheClinicContext === 'function') {
        var ctx = global.getAcheClinicContext();
        cid = (ctx && (ctx.institutionId || ctx.clinicId)) || '';
      }
      if (cid === 'mediswift-general') cid = 'mediswift-flagship';
      if (cid) {
        var stored = Number(localStorage.getItem('ms:v2:' + cid + ':print_logo_height'));
        if (isFinite(stored) && stored >= 28 && stored <= 160) return Math.round(stored);
      }
    } catch (e) {}
    return 64;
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
            logoHeightPx: resolvePrintLogoHeightPx(inst.id, activeFmt, inst),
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
            logoHeightPx: resolvePrintLogoHeightPx('', activeFmt, null),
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
      logoHeightPx: Number((activeFmt && activeFmt.logoHeight) || 64) || 64,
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
      logoHeightPx: cfg.logoHeightPx || 64,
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

  function resolveSuiteInsurer(data, patient, options) {
    var fmt = getFmtHelper();
    var explicit = (options && (options.aseguradora || options.expediente)) || '';
    if (fmt && typeof fmt.resolveInsurerForFileName === 'function') {
      return fmt.resolveInsurerForFileName({
        aseguradora: explicit,
        data: data,
        patient: patient
      });
    }
    var pAseg = patient && (patient.expediente || patient.aseguradora);
    var dAseg = data && (data.expediente || data.aseguradora || data.seguro);
    var ctxAseg = typeof global.resolveActiveInsurerValue === 'function'
      ? global.resolveActiveInsurerValue({ data: data, patient: patient })
      : '';
    return explicit || dAseg || pAseg || ctxAseg || 'Particular';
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
    var initialLogoH = resolvePrintLogoHeightPx(resolvedClinicId, null, null);
    if (options.logoHeightPx != null && isFinite(Number(options.logoHeightPx))) {
      initialLogoH = Math.min(Math.max(Math.round(Number(options.logoHeightPx)), 28), 160);
    }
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
    var initialFolioRaw = '';
    try {
      initialFolioRaw = String(
        options.folio ||
        (options.data && (options.data.folio || ((options.data.folioPrefijo || '') + (options.data.folioNumero || '')))) ||
        (options.patient && (options.patient.folio || ((options.patient.folioPrefijo || '') + (options.patient.folioNumero || '')))) ||
        ''
      ).trim();
    } catch (eFol) {}
    var initialFolioEsc = esc(initialFolioRaw);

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
        max-width: 820px;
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
        transition: background-color 0.15s ease, border-color 0.15s ease, color 0.15s ease, opacity 0.15s ease;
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
        transition: background-color 0.15s ease, border-color 0.15s ease, color 0.15s ease;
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
        transition: background-color 0.15s ease, box-shadow 0.15s ease;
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
            Imprimir / Guardar PDF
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
          <label for="printFolioInput" style="color:#94a3b8;font-weight:600;">Folio:</label>
          <input id="printFolioInput" type="text" value="${initialFolioEsc}" placeholder="Sin folio" autocomplete="off" onkeydown="if(event.key==='Enter'){event.preventDefault();applyPrintFolioChange();}" style="background:#1e293b;color:#f8fafc;border:1px solid #475569;border-radius:4px;padding:3px 8px;font-size:11px;font-weight:700;width:118px;font-family:ui-monospace,monospace;">
          <button type="button" class="subbar-btn" onclick="applyPrintFolioChange()" title="Actualizar folio en este documento y en el expediente">Aplicar folio</button>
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

      var _graceInterval = setInterval(function () {
        if (!document.getElementById('graceTimer') || updateGraceTimer() === false) {
          clearInterval(_graceInterval);
        }
      }, 1000);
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

      function applyPrintLogoSize(rawPx, persist) {
        var val = Math.round(Number(rawPx) || ${initialLogoH});
        if (!isFinite(val)) val = 64;
        val = Math.min(Math.max(val, 28), 160);
        document.documentElement.style.setProperty('--as-logo-max-h', val + 'px');
        if (persist) {
          document.body.classList.add('logo-size-custom');
        }
        document.querySelectorAll('.msw-print-logo, .as-header-logo img, .as-header img, .header .logo-box img, .header img, #doc_hc .logo-box img, #ne_logo_img, #ic_logo_img, #rm_logo, #doc_hc_ped .logo-box img, #doc_hc_rn .logo-box img, #doc_consent .logo-box img, #rx_logo_img, #doc_receta .logo-box img, .print-running-header img').forEach(function(img) {
          img.style.setProperty('height', val + 'px', 'important');
          img.style.setProperty('max-height', val + 'px', 'important');
          img.style.setProperty('max-width', Math.min(340, Math.round(val * 4.2)) + 'px', 'important');
          img.style.setProperty('width', 'auto', 'important');
        });
        var rng = document.getElementById('printLogoSizeRange');
        if (rng) rng.value = String(val);
        var lbl = document.getElementById('printLogoSizeValue');
        if (lbl) lbl.textContent = val + 'px';
        if (persist) {
          try {
            localStorage.setItem('ms:v2:' + clinicId + ':print_logo_height', String(val));
            var printCfgKey = 'mediswift_print_config_' + clinicId;
            var rawPrintCfg = localStorage.getItem(printCfgKey);
            if (rawPrintCfg) {
              var parsedPrintCfg = JSON.parse(rawPrintCfg);
              if (parsedPrintCfg && typeof parsedPrintCfg === 'object') {
                parsedPrintCfg.logoHeightPx = val;
                localStorage.setItem(printCfgKey, JSON.stringify(parsedPrintCfg));
              }
            }
            var fmtKey = 'ms:v2:' + clinicId + ':format_settings';
            var rawFmt = localStorage.getItem(fmtKey);
            if (rawFmt) {
              var parsedFmt = JSON.parse(rawFmt);
              if (parsedFmt && typeof parsedFmt === 'object') {
                parsedFmt.logoHeight = val;
                localStorage.setItem(fmtKey, JSON.stringify(parsedFmt));
              }
            }
            var legacyFmtKey = 'ache_swift_format_settings:' + clinicId;
            var rawLegacyFmt = localStorage.getItem(legacyFmtKey);
            if (rawLegacyFmt) {
              var parsedLegacyFmt = JSON.parse(rawLegacyFmt);
              if (parsedLegacyFmt && typeof parsedLegacyFmt === 'object') {
                parsedLegacyFmt.logoHeight = val;
                localStorage.setItem(legacyFmtKey, JSON.stringify(parsedLegacyFmt));
              }
            }
          } catch (e) {}
          try {
            if (window.opener && !window.opener.closed) {
              window.opener.postMessage({
                type: 'MEDISWIFT_PRINT_LOGO_SIZE_UPDATED',
                clinicId: clinicId,
                logoHeightPx: val
              }, window.location.origin);
            }
          } catch (eOpener) {}
        }
      }

      function stepPrintLogoSize(delta) {
        var rng = document.getElementById('printLogoSizeRange');
        var cur = rng ? Number(rng.value) : ${initialLogoH};
        applyPrintLogoSize(cur + delta, true);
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
        try {
          var savedLogoH = Number(localStorage.getItem('ms:v2:' + clinicId + ':print_logo_height'));
          if (isFinite(savedLogoH) && savedLogoH >= 28 && savedLogoH <= 160) {
            document.body.classList.add('logo-size-custom');
            applyPrintLogoSize(savedLogoH, false);
          } else {
            applyPrintLogoSize(${initialLogoH}, false);
          }
        } catch (eLogo) {
          applyPrintLogoSize(${initialLogoH}, false);
        }
        detectInitialPrintFolio();
      }
      setTimeout(initPrintSuite, 20);

      function detectInitialPrintFolio() {
        var inp = document.getElementById('printFolioInput');
        if (!inp || inp.value.trim()) return;
        var found = '';
        var explicit = document.querySelector('[data-fk="folio"], [data-folio-target], .as-folio-val, [name="folio"]');
        if (explicit) {
          found = (explicit.tagName === 'INPUT' || explicit.tagName === 'TEXTAREA') ? (explicit.value || '') : (explicit.textContent || '');
          found = String(found).trim();
        }
        if (!found || found === '—' || found === '-') {
          var labels = document.querySelectorAll('.as-field .lbl, .as-field label, .field label, .id-item label, .meta-lbl, th, td');
          for (var i = 0; i < labels.length; i++) {
            var txt = String(labels[i].textContent || '').trim().toLowerCase();
            if (/^(folio|no\.?\s*expediente|n[úu]m\.?\s*expediente|expediente\s*\/\s*folio|folio\s*\/\s*expediente)\s*:?$/i.test(txt)) {
              var sib = labels[i].nextElementSibling;
              if (sib) {
                var val = (sib.tagName === 'INPUT' || sib.tagName === 'TEXTAREA') ? (sib.value || '') : (sib.textContent || '');
                val = String(val).trim();
                if (val && val !== '—' && val !== '-') { found = val; break; }
              }
            }
          }
        }
        if (found && found !== '—' && found !== '-') {
          inp.value = found;
        }
      }

      function applyPrintFolioChange() {
        var inp = document.getElementById('printFolioInput');
        if (!inp) return;
        var nextFolio = String(inp.value || '').trim().toUpperCase();
        inp.value = nextFolio;
        var displayVal = nextFolio || '—';
        var updatedCount = 0;

        document.querySelectorAll('[data-fk="folio"], [data-folio-target], .as-folio-val, [name="folio"], #print_folio_val').forEach(function(el) {
          if (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA') {
            el.value = nextFolio;
            el.setAttribute('value', nextFolio);
          } else {
            el.textContent = displayVal;
          }
          updatedCount++;
        });

        document.querySelectorAll('.as-field, .field, .id-item, tr').forEach(function(box) {
          var lbl = box.querySelector('.lbl, label, th, .meta-lbl');
          if (!lbl) return;
          var txt = String(lbl.textContent || '').trim().toLowerCase();
          if (/^(folio|no\.?\s*expediente|n[úu]m\.?\s*expediente|expediente\s*\/\s*folio|folio\s*\/\s*expediente)\s*:?$/i.test(txt)) {
            var target = box.querySelector('.val, input, .as-val, td:last-child, span:last-child');
            if (target && target !== lbl) {
              if (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA') {
                target.value = nextFolio;
                target.setAttribute('value', nextFolio);
              } else {
                target.textContent = displayVal;
              }
              updatedCount++;
            }
          }
        });

        // Actualizar también nodos inline tipo "Folio: XXX" o "Expediente: XXX" dentro de encabezados
        document.querySelectorAll('.as-header-meta, .as-doc-meta, .header-meta, .doc-meta, .as-folio-badge').forEach(function(el) {
          if (el.children.length === 0 && /folio\s*:/i.test(el.textContent || '')) {
            el.textContent = String(el.textContent || '').replace(/(folio\s*:\s*)([^|·\n]*)/i, '$1' + displayVal);
            updatedCount++;
          }
        });

        try {
          if (window.opener && !window.opener.closed) {
            window.opener.postMessage({
              type: 'SWIFTS_PRINT_FOLIO_UPDATED',
              patientId: patientId,
              folio: nextFolio,
              docType: docType,
              clinicId: clinicId
            }, window.location.origin);
          }
        } catch (eOpener) {}

        var okBox = document.getElementById('saveSuccessAlert');
        if (okBox) {
          okBox.innerHTML = '<strong>Folio actualizado en el formato de impresión:</strong> ' + escapeNoteHtml(displayVal);
          okBox.style.display = 'block';
          clearTimeout(window._folioToastTimer);
          window._folioToastTimer = setTimeout(function() {
            okBox.style.display = 'none';
          }, 3200);
        }
      }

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
   * Abre una ventana secundaria centrada (popup) lista para imprimir sin barras de navegación
   * con respaldo automático a nueva pestaña si el navegador bloquea el popup.
   */
  function openSecondaryPrintPopup(width, height) {
    var w = Number(width) || 940;
    var availW = (global.screen && global.screen.availWidth) || 1280;
    var availH = (global.screen && global.screen.availHeight) || 960;
    var h = Number(height) || Math.min(1080, Math.max(700, availH - 60));
    var left = Math.max(0, Math.round((availW - w) / 2));
    var top = Math.max(0, Math.round((availH - h) / 2));
    var features = 'popup=yes,width=' + w + ',height=' + h + ',left=' + left + ',top=' + top + ',menubar=no,toolbar=no,location=no,status=no,resizable=yes,scrollbars=yes';
    var win = null;
    try {
      win = window.open('', '_blank', features);
    } catch (ePop) {
      win = null;
    }
    if (!win) {
      try {
        win = window.open('', '_blank');
      } catch (eTab) {
        win = null;
      }
    }
    return win;
  }

  /**
   * Abre la vista de impresión con el Toolbar Selectivo y Temporizador NOM-004
   */
  function openHtmlInPrintWindow(htmlContent, title) {
    var win = openSecondaryPrintPopup(940);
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
    if (title) {
      try { win.document.title = title; } catch (e) {}
    }
    try { win.focus(); } catch (e) {}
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

    var exportDocName = (fmt && typeof fmt.buildClinicalDocTitle === 'function')
      ? fmt.buildClinicalDocTitle({
        docType: 'lab',
        aseguradora: resolveSuiteInsurer(null, patient, opts),
        patient: patient,
        patientName: patient.nombre,
        fecha: refTimestamp || patient.fecha
      })
      : ('Lab_' + resolveSuiteInsurer(null, patient, opts) + '_' + (patient.nombre || 'Paciente'));

    var fullHtml = fmt
      ? fmt.renderOfficialDocumentHtml({
        title: 'REPORTE DE RESULTADOS DE LABORATORIO CLÍNICO',
        pageTitle: exportDocName,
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
      : ('<!DOCTYPE html><html lang="es"><head><meta charset="UTF-8"><title>' + esc(exportDocName) + '</title></head><body>' + toolbar + '<div class="doc-container">' + bodyHtml + '</div></body></html>');

    return openHtmlInPrintWindow(fullHtml, exportDocName);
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

    var exportDocName = (fmt && typeof fmt.buildClinicalDocTitle === 'function')
      ? fmt.buildClinicalDocTitle({
        docType: 'imagen',
        aseguradora: resolveSuiteInsurer(null, patient, opts),
        patient: patient,
        patientName: patient.nombre,
        fecha: refTimestamp || patient.fecha
      })
      : ('Img_' + resolveSuiteInsurer(null, patient, opts) + '_' + (patient.nombre || 'Paciente'));

    var fullHtml = fmt
      ? fmt.renderOfficialDocumentHtml({
        title: 'INTERPRETACIÓN DE IMAGENOLOGÍA Y GABINETE',
        pageTitle: exportDocName,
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
      : ('<!DOCTYPE html><html lang="es"><head><meta charset="UTF-8"><title>' + esc(exportDocName) + '</title></head><body>' + toolbar + '<div class="doc-container">' + bodyHtml + '</div></body></html>');

    return openHtmlInPrintWindow(fullHtml, exportDocName);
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

    var exportDocName = (fmt && typeof fmt.buildClinicalDocTitle === 'function')
      ? fmt.buildClinicalDocTitle({
        docType: 'sol_lab',
        aseguradora: resolveSuiteInsurer(data, patient, opts),
        data: data,
        patient: patient,
        patientName: patient.nombre,
        fecha: data.fecha || data.lab_fecha || patient.fecha
      })
      : ('Sol-Lab_' + resolveSuiteInsurer(data, patient, opts) + '_' + (patient.nombre || 'Paciente'));

    var fullHtml = fmt
      ? fmt.renderOfficialDocumentHtml({
        title: 'SOLICITUD DE LABORATORIO CLÍNICO',
        pageTitle: exportDocName,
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
      : ('<!DOCTYPE html><html lang="es"><head><meta charset="UTF-8"><title>' + esc(exportDocName) + '</title></head><body>' + toolbar + '<div class="doc-container">' + bodyHtml + '</div></body></html>');

    return openHtmlInPrintWindow(fullHtml, exportDocName);
  }

  /**
   * Genera el formato de impresión oficial para Solicitud de Imagenología y Gabinete (Opción A: 3 secciones)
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
    var region = String(data.img_region || data.regionAnatomica || '').trim();
    var dx = String(data.img_dx || data.diagnosticoPresuntivo || data.dx || '').trim();
    var regionDx = [
      region ? ('Región anatómica / proyecciones: ' + region) : '',
      dx ? ('Diagnóstico presuntivo: ' + dx) : ''
    ].filter(Boolean).join('\n') || '—';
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
      secFn(sec1Title, esc(estudios), { editableKey: 'img_estudios', sectionId: 'sol_img_estudios', style: 'min-height:65px; font-weight:600;' }) +
      secFn('2. REGIÓN ANATÓMICA Y DIAGNÓSTICO PRESUNTIVO', esc(regionDx), { editableKey: 'img_region_dx', sectionId: 'sol_img_region_dx' }) +
      secFn('3. INDICACIONES Y PREPARACIÓN DEL PACIENTE', esc(indicaciones), { editableKey: 'img_indicaciones', sectionId: 'sol_img_indicaciones' });

    var toolbar = buildPrintToolbarHtml('Solicitud de Imagenología y Gabinete', {
      patientId: patient.id,
      patientNombre: patient.nombre,
      docType: 'solicitud_imagenologia',
      createdAt: data.createdAt || Date.now()
    });

    var exportDocName = (fmt && typeof fmt.buildClinicalDocTitle === 'function')
      ? fmt.buildClinicalDocTitle({
        docType: 'sol_imagen',
        aseguradora: resolveSuiteInsurer(data, patient, opts),
        data: data,
        patient: patient,
        patientName: patient.nombre,
        fecha: data.fecha || data.img_fecha || patient.fecha
      })
      : ('Sol-Img_' + resolveSuiteInsurer(data, patient, opts) + '_' + (patient.nombre || 'Paciente'));

    var fullHtml = fmt
      ? fmt.renderOfficialDocumentHtml({
        title: 'SOLICITUD DE IMAGENOLOGÍA Y GABINETE',
        pageTitle: exportDocName,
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
      : ('<!DOCTYPE html><html lang="es"><head><meta charset="UTF-8"><title>' + esc(exportDocName) + '</title></head><body>' + toolbar + '<div class="doc-container">' + bodyHtml + '</div></body></html>');

    return openHtmlInPrintWindow(fullHtml, exportDocName);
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
    var indicaciones = String(data.indicaciones || data.rx_indicaciones_generales || '').trim() || '—';
    var datosAlarma = String(data.datosAlarma || 'Acudir a urgencias ante fiebre persistente, dificultad respiratoria, dolor intenso o reacción adversa al medicamento.').trim();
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

    var exportDocName = (fmt && typeof fmt.buildClinicalDocTitle === 'function')
      ? fmt.buildClinicalDocTitle({
        docType: 'receta',
        aseguradora: resolveSuiteInsurer(data, patient, opts),
        data: data,
        patient: patient,
        patientName: patient.nombre,
        fecha: data.fecha || data.rx_fecha || patient.fecha
      })
      : ('Rx_' + resolveSuiteInsurer(data, patient, opts) + '_' + (patient.nombre || 'Paciente'));

    var fullHtml = fmt
      ? fmt.renderOfficialDocumentHtml({
        title: 'RECETA MÉDICA Y PRESCRIPCIÓN FARMACOLÓGICA',
        pageTitle: exportDocName,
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
      : ('<!DOCTYPE html><html lang="es"><head><meta charset="UTF-8"><title>' + esc(exportDocName) + '</title></head><body>' + toolbar + '<div class="doc-container">' + bodyHtml + '</div></body></html>');

    return openHtmlInPrintWindow(fullHtml, exportDocName);
  }

  /**
   * Genera el formato oficial de Consentimiento Informado (Opción B: 4 firmas NOM-004 §10.1.1)
   */
  function printConsentimientoOfficial(opts) {
    opts = opts || {};
    var patient = opts.patient || {};
    var data = opts.data || {};
    var cfg = getHospitalConfig();
    var fmt = getFmtHelper();
    var brand = buildBrandForFormat(cfg);
    var accentColor = cfg.accentColor || '#1F4E79';

    var title = String(data.ci_titulo || opts.title || 'CONSENTIMIENTO INFORMADO').trim();
    var acto = String(data.ci_procedimiento || data.actoAutorizado || '—').trim();
    var objetivos = String(data.ci_objetivos || data.descripcion || '—').trim();
    var riesgos = String(data.ci_riesgos || data.riesgos || '—').trim();
    var beneficios = String(data.ci_beneficios || data.beneficios || '—').trim();
    var alternativas = String(data.ci_alternativas || data.alternativas || '—').trim();
    var contingencias = String(data.ci_contingencias || data.contingencias || '').trim();
    var declaracion = String(data.ci_declaracion || data.declaracion || 'Declaro que he recibido explicación clara, suficiente y comprensible sobre la naturaleza del procedimiento propuesto, sus objetivos, riesgos y beneficios. Otorgo mi consentimiento de forma libre e informada.').trim();
    var respNombre = String(data.ci_firma_paciente_nombre || data.nombreResponsable || patient.nombre || 'Paciente o Representante Legal').trim();
    var parentesco = String(data.ci_parentesco || data.parentesco || '').trim();
    var medNombre = String(data.med_nombre || opts.medicoNombre || '').trim();
    var medCedula = String(data.med_cedula || opts.medicoCedula || '').trim();
    var t1 = String(data.ci_testigo1_nombre || data.ci_testigo || data.testigo1 || 'Testigo 1').trim();
    var t1Par = String(data.ci_testigo1_parentesco || '').trim();
    var t2 = String(data.ci_testigo2_nombre || data.testigo2 || 'Testigo 2').trim();
    var t2Par = String(data.ci_testigo2_parentesco || '').trim();

    var secFn = fmt
      ? fmt.buildSectionBoxHtml
      : function (t, c, o) {
        o = o || {};
        var bId = o.sectionId || o.editableKey || 'seccion';
        return '<div class="as-sec" data-block="' + esc(bId) + '">' + esc(t) + '</div><div class="as-block-body' + (o.editableKey ? ' editable-clinical-data" data-field-key="' + esc(o.editableKey) + '" data-fk="' + esc(o.editableKey) + '"' : '"') + ' data-block="' + esc(bId) + '">' + c + '</div>';
      };

    var bodyHtml =
      secFn('1. ACTO O PROCEDIMIENTO MÉDICO-QUIRÚRGICO AUTORIZADO', esc(acto), { editableKey: 'ci_procedimiento', sectionId: 'ci_acto', style: 'font-weight:700;' }) +
      secFn('2. OBJETIVOS Y ALCANCES DEL PROCEDIMIENTO', esc(objetivos), { editableKey: 'ci_objetivos', sectionId: 'ci_obj' }) +
      secFn('3. RIESGOS INHERENTES Y POSIBLES COMPLICACIONES', esc(riesgos), { editableKey: 'ci_riesgos', sectionId: 'ci_riesgos' }) +
      '<div class="as-sec" data-block="ci_ben_alt">4. BENEFICIOS ESPERADOS Y ALTERNATIVAS</div>' +
      '<div class="as-grid g2" data-block="ci_ben_alt">' +
      '  <div class="as-field"><label>Beneficios esperados</label><div class="val editable-clinical-data" data-fk="ci_beneficios">' + esc(beneficios) + '</div></div>' +
      '  <div class="as-field row-end"><label>Alternativas de manejo</label><div class="val editable-clinical-data" data-fk="ci_alternativas">' + esc(alternativas) + '</div></div>' +
      '</div>' +
      (contingencias ? secFn('5. PLAN DE ATENCIÓN ANTE CONTINGENCIAS O URGENCIAS', esc(contingencias), { editableKey: 'ci_contingencias', sectionId: 'ci_cont' }) : '') +
      '<div class="as-sec" data-block="ci_declaracion">DECLARACIÓN DE OTORGAMIENTO LIBRE E INFORMADO</div>' +
      '<div class="as-block-body editable-clinical-data" data-block="ci_declaracion" data-fk="ci_declaracion" style="font-size:9.5px;line-height:1.45;background:#f8fafc;padding:8px 10px;">' +
      esc(declaracion) +
      '<div style="font-size:8.5px;color:' + esc(accentColor) + ';font-weight:800;margin-top:6px;">AUTORIZO EXPRESAMENTE LA ATENCIÓN DE CONTINGENCIAS Y URGENCIAS DERIVADAS DEL ACTO AUTORIZADO.</div>' +
      '</div>' +
      '<div class="as-firma-container" style="margin-top:18px;display:grid;grid-template-columns:1fr 1fr;gap:18px;">' +
      '  <div class="as-firma-box" style="width:100%;"><div class="as-firma-name">' + esc(respNombre) + '</div><div class="as-firma-meta">Paciente o Representante Legal' + (parentesco ? (' · ' + esc(parentesco)) : '') + '</div><div class="as-firma-meta" style="font-size:8px;color:#475569;">Firma de Conformidad</div></div>' +
      '  <div class="as-firma-box" style="width:100%;"><div class="as-firma-name">' + esc(medNombre || 'Médico Tratante') + '</div>' + (medCedula ? '<div class="as-firma-meta">Cédula: ' + esc(medCedula) + '</div>' : '') + '<div class="as-firma-meta" style="font-size:8px;color:#475569;">Firma y Sello del Médico</div></div>' +
      '</div>' +
      '<div class="as-firma-container" style="margin-top:14px;display:grid;grid-template-columns:1fr 1fr;gap:18px;">' +
      '  <div class="as-firma-box" style="width:100%;"><div class="as-firma-name">' + esc(t1) + '</div><div class="as-firma-meta">Testigo 1' + (t1Par ? (' · ' + esc(t1Par)) : '') + ' (Nombre y firma — NOM-004 §10.1.1)</div></div>' +
      '  <div class="as-firma-box" style="width:100%;"><div class="as-firma-name">' + esc(t2) + '</div><div class="as-firma-meta">Testigo 2' + (t2Par ? (' · ' + esc(t2Par)) : '') + ' (Nombre y firma — NOM-004 §10.1.1)</div></div>' +
      '</div>';

    var toolbar = buildPrintToolbarHtml(title, {
      patientId: patient.id,
      patientNombre: patient.nombre,
      docType: 'consentimiento_informado',
      createdAt: data.createdAt || Date.now()
    });

    var exportDocName = (fmt && typeof fmt.buildClinicalDocTitle === 'function')
      ? fmt.buildClinicalDocTitle({
        docType: 'consent',
        aseguradora: resolveSuiteInsurer(data, patient, opts),
        data: data,
        patient: patient,
        patientName: respNombre || patient.nombre,
        fecha: data.ci_fecha || data.fecha || patient.fecha
      })
      : ('CI_' + resolveSuiteInsurer(data, patient, opts) + '_' + (patient.nombre || 'Paciente'));

    var fullHtml = fmt
      ? fmt.renderOfficialDocumentHtml({
        title: title,
        pageTitle: exportDocName,
        brand: brand,
        logoUrl: cfg.logoUrl,
        accentColor: accentColor,
        patient: Object.assign({}, patient, data),
        patientMeta: { fecha: data.ci_fecha || data.fecha || patient.fecha, hora: data.hora || patient.hora },
        bodyHtml: bodyHtml,
        doctors: [],
        toolbarHtml: toolbar
      })
      : ('<!DOCTYPE html><html lang="es"><head><meta charset="UTF-8"><title>' + esc(exportDocName) + '</title></head><body>' + toolbar + '<div class="doc-container">' + bodyHtml + '</div></body></html>');

    return openHtmlInPrintWindow(fullHtml, exportDocName);
  }

  /**
   * Genera el formato oficial de Interconsulta Médica (Opción A: Solicitud simple en 3 secciones)
   */
  function printInterconsultaOfficial(opts) {
    opts = opts || {};
    var patient = opts.patient || {};
    var data = opts.data || {};
    var cfg = getHospitalConfig();
    var fmt = getFmtHelper();
    var brand = buildBrandForFormat(cfg);
    var accentColor = cfg.accentColor || '#1F4E79';

    var servicio = String(data.ic_servicio_interconsultado || data.servicioConsultado || '—').trim();
    var prio = String(data.ic_prioridad || data.prioridadConsulta || 'URGENTE').toUpperCase();
    var isUrg = prio.indexOf('PROGRAM') === -1;
    var dx = String(data.ic_diagnostico || data.diagnosticoPresuntivo || data.dx || '—').trim();
    var motivo = String(data.ic_resumen_clinico || data.resumenClinico || '—').trim();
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
      '<div class="as-sec" data-block="ic_datos">1. DATOS DE LA SOLICITUD Y SERVICIO CONSULTADO</div>' +
      '<div class="as-grid g2" data-block="ic_datos">' +
      '  <div class="as-field"><label>Servicio al que solicita interconsulta</label><div class="val editable-clinical-data" data-fk="ic_servicio_interconsultado">' + esc(servicio) + '</div></div>' +
      '  <div class="as-field row-end"><label>Prioridad de la consulta</label><div class="val" style="font-weight:800;color:' + (isUrg ? '#b91c1c' : '#0284c7') + ';">' + (isUrg ? 'URGENTE' : 'PROGRAMADA') + '</div></div>' +
      '  <div class="as-field row-last"><label>Diagnóstico presuntivo / CIE-10</label><div class="val editable-clinical-data" data-fk="ic_diagnostico">' + esc(dx) + '</div></div>' +
      '  <div class="as-field row-last row-end"><label>Fecha de solicitud</label><div class="val">' + esc(String(data.ic_fecha_hora || data.fecha || new Date().toISOString().slice(0, 10)).replace('T', ' ')) + '</div></div>' +
      '</div>' +
      secFn('2. MOTIVO POR EL QUE EL PACIENTE REQUIERE LA INTERCONSULTA', esc(motivo), { editableKey: 'ic_resumen_clinico', sectionId: 'ic_motivo', style: 'min-height:90px;' });

    var toolbar = buildPrintToolbarHtml('Interconsulta Médica', {
      patientId: patient.id,
      patientNombre: patient.nombre,
      docType: 'interconsulta_medica',
      createdAt: data.createdAt || Date.now()
    });

    var exportDocName = (fmt && typeof fmt.buildClinicalDocTitle === 'function')
      ? fmt.buildClinicalDocTitle({
        docType: 'interconsulta',
        subType: servicio,
        aseguradora: resolveSuiteInsurer(data, patient, opts),
        data: data,
        patient: patient,
        patientName: patient.nombre,
        fecha: data.ic_fecha_hora || data.fecha || patient.fecha
      })
      : ('IC_' + resolveSuiteInsurer(data, patient, opts) + '_' + (patient.nombre || 'Paciente'));

    var fullHtml = fmt
      ? fmt.renderOfficialDocumentHtml({
        title: 'INTERCONSULTA MÉDICA',
        pageTitle: exportDocName,
        brand: brand,
        logoUrl: cfg.logoUrl,
        accentColor: accentColor,
        patient: Object.assign({}, patient, data),
        patientMeta: { fecha: data.ic_fecha_hora || data.fecha || patient.fecha, hora: data.hora || patient.hora },
        bodyHtml: bodyHtml,
        doctors: medNombre ? [{ nombre: medNombre, cedula: medCedula, especialidad: medCargo, rol: 'Médico Solicitante' }] : [],
        toolbarHtml: toolbar
      })
      : ('<!DOCTYPE html><html lang="es"><head><meta charset="UTF-8"><title>' + esc(exportDocName) + '</title></head><body>' + toolbar + '<div class="doc-container">' + bodyHtml + '</div></body></html>');

    return openHtmlInPrintWindow(fullHtml, exportDocName);
  }

  /**
   * Genera los 6 formatos hospitalarios canónicos (paridad 1:1 con MediSwift)
   */
  function printCanonicalHospitalFormat(opts) {
    opts = opts || {};
    var formatId = opts.formatId || 'sol_indicaciones';
    var patient = opts.patient || {};
    var data = opts.data || {};
    var cfg = getHospitalConfig();
    var fmt = getFmtHelper();
    var brand = buildBrandForFormat(cfg);
    var accentColor = cfg.accentColor || '#1F4E79';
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

    var docTitle = 'DOCUMENTO CLÍNICO HOSPITALARIO';
    var bodyHtml = '';
    var doctors = medNombre ? [{ nombre: medNombre, cedula: medCedula, especialidad: medCargo, rol: 'Médico Responsable' }] : [];

    if (formatId === 'sol_indicaciones') {
      docTitle = 'HOJA OFICIAL DE INDICACIONES MÉDICAS';
      bodyHtml =
        secFn('1. DIAGNÓSTICO ACTUAL', esc(data.diagnostico || data.dx || '—'), { editableKey: 'diagnostico', sectionId: 'ind_dx' }) +
        '<div class="as-sec" data-block="ind_regimen">2. RÉGIMEN NUTRICIONAL Y ACTIVIDAD</div>' +
        '<div class="as-grid g2" data-block="ind_regimen">' +
        '  <div class="as-field"><label>Dieta / vía oral</label><div class="val editable-clinical-data" data-fk="dieta">' + esc(data.dieta || '—') + '</div></div>' +
        '  <div class="as-field row-end"><label>Actividad / reposo</label><div class="val editable-clinical-data" data-fk="actividad">' + esc(data.actividad || '—') + '</div></div>' +
        '</div>' +
        secFn('3. SOLUCIONES PARENTERALES E INFUSIÓN', esc(data.solucionesIV || '—'), { editableKey: 'solucionesIV', sectionId: 'ind_sol' }) +
        secFn('4. MEDICAMENTOS Y PRESCRIPCIÓN HOSPITALARIA', esc(data.medicamentos || '—'), { editableKey: 'medicamentos', sectionId: 'ind_meds', style: 'min-height:60px;font-weight:700;' }) +
        secFn('5. CUIDADOS GENERALES DE ENFERMERÍA Y MONITORIZACIÓN', esc(data.cuidadosEnfermeria || '—'), { editableKey: 'cuidadosEnfermeria', sectionId: 'ind_enf' }) +
        secFn('6. OTRAS INDICACIONES Y EVENTUALIDADES', esc(data.otrasIndicaciones || '—'), { editableKey: 'otrasIndicaciones', sectionId: 'ind_otras' });
    } else if (formatId === 'sol_enfermeria') {
      docTitle = 'HOJA OFICIAL DE ENFERMERÍA Y CUIDADOS HOSPITALARIOS';
      bodyHtml =
        '<div class="as-sec" data-block="enf_turno">1. DATOS DEL TURNO Y DIAGNÓSTICO</div>' +
        '<div class="as-grid g2" data-block="enf_turno">' +
        '  <div class="as-field"><label>Turno asignado</label><div class="val editable-clinical-data" data-fk="turno">' + esc(data.turno || '—') + '</div></div>' +
        '  <div class="as-field row-end"><label>Diagnóstico clínico</label><div class="val editable-clinical-data" data-fk="diagnostico">' + esc(data.diagnostico || data.dx || '—') + '</div></div>' +
        '</div>' +
        secFn('2. CUIDADOS GENERALES Y MONITORIZACIÓN', esc(data.cuidadosGenerales || '—'), { editableKey: 'cuidadosGenerales', sectionId: 'enf_cuidados' }) +
        secFn('3. CONTROL Y BALANCE DE LÍQUIDOS (INGRESOS / EGRESOS)', esc(data.controlLiquidos || '—'), { editableKey: 'controlLiquidos', sectionId: 'enf_liq' }) +
        secFn('4. NOTAS DE OBSERVACIÓN Y EVOLUCIÓN DE ENFERMERÍA', esc(data.notasObservacion || '—'), { editableKey: 'notasObservacion', sectionId: 'enf_obs', style: 'min-height:60px;' }) +
        '<div class="as-firma-container" style="margin-top:18px;display:grid;grid-template-columns:1fr 1fr;gap:18px;">' +
        '  <div class="as-firma-box" style="width:100%;"><div class="as-firma-name">' + esc(data.enfermeraNombre || 'Enfermera(o) Responsable de Turno') + '</div><div class="as-firma-meta">Personal de Enfermería</div></div>' +
        '  <div class="as-firma-box" style="width:100%;"><div class="as-firma-name">' + esc(medNombre || 'Médico Supervisor') + '</div>' + (medCedula ? '<div class="as-firma-meta">Cédula: ' + esc(medCedula) + '</div>' : '') + '<div class="as-firma-meta">Firma de Revisión</div></div>' +
        '</div>';
      doctors = [];
    } else if (formatId === 'nota_ingreso') {
      docTitle = 'NOTA OFICIAL DE VALORACIÓN INICIAL / INGRESO';
      bodyHtml =
        secFn('1. MOTIVO DE CONSULTA / INGRESO', esc(data.motivoIngreso || data.motivo || '—'), { editableKey: 'motivoIngreso', sectionId: 'ing_motivo' }) +
        secFn('2. PADECIMIENTO ACTUAL', esc(data.resumenPadecimiento || data.padecimiento || '—'), { editableKey: 'resumenPadecimiento', sectionId: 'ing_pa' }) +
        secFn('3. EXPLORACIÓN FÍSICA AL INGRESO', esc(data.exploracionFisica || '—'), { editableKey: 'exploracionFisica', sectionId: 'ing_ef' }) +
        secFn('4. DIAGNÓSTICO DE INGRESO', esc(data.diagnosticoIngreso || data.dx || '—'), { editableKey: 'diagnosticoIngreso', sectionId: 'ing_dx' }) +
        secFn('5. PLAN DE MANEJO INICIAL', esc(data.planManejo || data.plan || '—'), { editableKey: 'planManejo', sectionId: 'ing_plan' }) +
        secFn('6. PRONÓSTICO', esc(data.pronostico || '—'), { editableKey: 'pronostico', sectionId: 'ing_pron' });
    } else if (formatId === 'nota_egreso') {
      docTitle = 'NOTA OFICIAL DE EGRESO Y ALTA HOSPITALARIA';
      bodyHtml =
        '<div class="as-sec" data-block="egr_datos">1. DATOS DEL EGRESO</div>' +
        '<div class="as-grid g2" data-block="egr_datos">' +
        '  <div class="as-field"><label>Motivo / condición al alta</label><div class="val editable-clinical-data" data-fk="motivoEgreso">' + esc(data.motivoEgreso || '—') + '</div></div>' +
        '  <div class="as-field row-end"><label>Días de estancia hospitalaria</label><div class="val editable-clinical-data" data-fk="diasEstancia">' + esc(data.diasEstancia || '—') + '</div></div>' +
        '</div>' +
        secFn('2. DIAGNÓSTICO(S) FINAL(ES) DE EGRESO', esc(data.diagnosticoFinal || data.dx || '—'), { editableKey: 'diagnosticoFinal', sectionId: 'egr_dx' }) +
        secFn('3. RESUMEN CLÍNICO DE LA ESTANCIA HOSPITALARIA', esc(data.resumenEstancia || '—'), { editableKey: 'resumenEstancia', sectionId: 'egr_res' }) +
        secFn('4. PROCEDIMIENTOS REALIZADOS', esc(data.procedimientos || '—'), { editableKey: 'procedimientos', sectionId: 'egr_proc' }) +
        secFn('5. MEDICAMENTOS PRESCRITOS AL ALTA', esc(data.medicamentosAlta || '—'), { editableKey: 'medicamentosAlta', sectionId: 'egr_meds', style: 'font-weight:700;' }) +
        secFn('6. INDICACIONES GENERALES Y CUIDADOS EN CASA', esc(data.recomendacionesGenerales || '—'), { editableKey: 'recomendacionesGenerales', sectionId: 'egr_ind' }) +
        secFn('7. DATOS DE ALARMA Y CITA DE SEGUIMIENTO', esc(data.datosAlarma || '—'), { editableKey: 'datosAlarma', sectionId: 'egr_alarma' });
    } else if (formatId === 'nota_quirurgica') {
      docTitle = 'NOTA OFICIAL QUIRÚRGICA Y DE PROCEDIMIENTOS';
      bodyHtml =
        '<div class="as-sec" data-block="qx_datos">1. DATOS DEL PROCEDIMIENTO QUIRÚRGICO</div>' +
        '<div class="as-grid g3" data-block="qx_datos">' +
        '  <div class="as-field"><label>Tipo de nota</label><div class="val editable-clinical-data" data-fk="tipoNota">' + esc(data.tipoNota || '—') + '</div></div>' +
        '  <div class="as-field"><label>Clasificación ASA</label><div class="val editable-clinical-data" data-fk="clasificacionAsa">' + esc(data.clasificacionAsa || '—') + '</div></div>' +
        '  <div class="as-field row-end"><label>Tipo de anestesia</label><div class="val editable-clinical-data" data-fk="tipoAnestesia">' + esc(data.tipoAnestesia || '—') + '</div></div>' +
        '</div>' +
        secFn('2. PROCEDIMIENTO QUIRÚRGICO PROGRAMADO Y REALIZADO', esc(data.procedimientoProgramado || '—'), { editableKey: 'procedimientoProgramado', sectionId: 'qx_proc', style: 'font-weight:700;' }) +
        '<div class="as-sec" data-block="qx_dx">3. DIAGNÓSTICOS PRE Y POST-OPERATORIOS</div>' +
        '<div class="as-grid g2" data-block="qx_dx">' +
        '  <div class="as-field"><label>Diagnóstico preoperatorio</label><div class="val editable-clinical-data" data-fk="diagnosticoPreoperatorio">' + esc(data.diagnosticoPreoperatorio || data.dx || '—') + '</div></div>' +
        '  <div class="as-field row-end"><label>Diagnóstico postoperatorio</label><div class="val editable-clinical-data" data-fk="diagnosticoPostoperatorio">' + esc(data.diagnosticoPostoperatorio || data.diagnosticoPreoperatorio || data.dx || '—') + '</div></div>' +
        '</div>' +
        '<div class="as-sec" data-block="qx_eq">4. EQUIPO QUIRÚRGICO PARTICIPANTE</div>' +
        '<div class="as-grid g2" data-block="qx_eq">' +
        '  <div class="as-field"><label>Cirujano(a) principal</label><div class="val editable-clinical-data" data-fk="cirujano">' + esc(data.cirujano || medNombre || '—') + '</div></div>' +
        '  <div class="as-field row-end"><label>Ayudante(s) / Anestesiólogo</label><div class="val editable-clinical-data" data-fk="ayudantes">' + esc(data.ayudantes || '—') + '</div></div>' +
        '</div>' +
        secFn('5. HALLAZGOS TRANSOPERATORIOS Y TÉCNICA', esc(data.hallazgosQuirurgicos || '—'), { editableKey: 'hallazgosQuirurgicos', sectionId: 'qx_hall' }) +
        '<div class="as-sec" data-block="qx_bal">6. BALANCE TRANSOPERATORIO</div>' +
        '<div class="as-grid g3" data-block="qx_bal">' +
        '  <div class="as-field"><label>Sangrado aproximado</label><div class="val editable-clinical-data" data-fk="sangradoAproximado">' + esc(data.sangradoAproximado || '—') + '</div></div>' +
        '  <div class="as-field"><label>Gasas y compresas</label><div class="val editable-clinical-data" data-fk="gasasCompresas">' + esc(data.gasasCompresas || '—') + '</div></div>' +
        '  <div class="as-field row-end"><label>Incidentes / accidentes</label><div class="val editable-clinical-data" data-fk="incidentes">' + esc(data.incidentes || '—') + '</div></div>' +
        '</div>' +
        secFn('7. PLAN DE MANEJO POSTQUIRÚRGICO', esc(data.planPostoperatorio || '—'), { editableKey: 'planPostoperatorio', sectionId: 'qx_plan' });
    } else if (formatId === 'nota_triage') {
      docTitle = 'EVALUACIÓN CLÍNICA INICIAL DE TRIAGE';
      bodyHtml =
        '<div class="as-sec" data-block="tri_clasif">1. CLASIFICACIÓN DE GRAVEDAD DE TRIAGE</div>' +
        '<div class="as-grid g3" data-block="tri_clasif">' +
        '  <div class="as-field"><label>Nivel de urgencia</label><div class="val editable-clinical-data" data-fk="nivelUrgencia">' + esc(data.nivelUrgencia || '—') + '</div></div>' +
        '  <div class="as-field"><label>Prioridad HIS</label><div class="val">' + esc(data.prioridad || data.nivelUrgencia || '—') + '</div></div>' +
        '  <div class="as-field row-end"><label>Área de atención asignada</label><div class="val editable-clinical-data" data-fk="destinoAsignado">' + esc(data.destinoAsignado || '—') + '</div></div>' +
        '</div>' +
        secFn('2. MOTIVO DE CONSULTA EN RECEPCIÓN', esc(data.motivoConsultaTriage || data.motivo || '—'), { editableKey: 'motivoConsultaTriage', sectionId: 'tri_motivo' }) +
        secFn('3. EVALUACIÓN PRIMARIA (ABCDE)', esc(data.evaluacionPrimaria || '—'), { editableKey: 'evaluacionPrimaria', sectionId: 'tri_abcde' });
    }

    var toolbar = buildPrintToolbarHtml(docTitle, {
      patientId: patient.id,
      patientNombre: patient.nombre,
      docType: formatId,
      createdAt: data.createdAt || Date.now()
    });

    var exportDocName = (fmt && typeof fmt.buildClinicalDocTitle === 'function')
      ? fmt.buildClinicalDocTitle({
        docType: formatId,
        aseguradora: resolveSuiteInsurer(data, patient, opts),
        data: data,
        patient: patient,
        patientName: patient.nombre,
        fecha: data.fecha || patient.fecha
      })
      : (formatId + '_' + resolveSuiteInsurer(data, patient, opts) + '_' + (patient.nombre || 'Paciente'));

    var fullHtml = fmt
      ? fmt.renderOfficialDocumentHtml({
        title: docTitle,
        pageTitle: exportDocName,
        brand: brand,
        logoUrl: cfg.logoUrl,
        accentColor: accentColor,
        patient: Object.assign({}, patient, data),
        patientMeta: { fecha: data.fecha || patient.fecha, hora: data.hora || patient.hora },
        bodyHtml: bodyHtml,
        doctors: doctors,
        toolbarHtml: toolbar
      })
      : ('<!DOCTYPE html><html lang="es"><head><meta charset="UTF-8"><title>' + esc(exportDocName) + '</title></head><body>' + toolbar + '<div class="doc-container">' + bodyHtml + '</div></body></html>');

    return openHtmlInPrintWindow(fullHtml, exportDocName);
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
    var toolbarOptions = Object.assign({}, options, { logoHeightPx: cfg.logoHeightPx });
    var toolbar = buildPrintToolbarHtml(title, toolbarOptions);
    var docTitle = title || 'Documento Clínico Oficial';

    var exportDocName = (options && (options.exportFileName || options.pageTitle)) || '';
    if (!exportDocName && fmt && typeof fmt.buildClinicalDocTitle === 'function') {
      exportDocName = fmt.buildClinicalDocTitle({
        docType: options && options.docType,
        subType: options && (options.subType || options.servicio),
        aseguradora: resolveSuiteInsurer(options && options.data, options && options.patient, options),
        data: options && options.data,
        patient: options && options.patient,
        patientName: options && (options.patientNombre || (options.patient && options.patient.nombre)),
        fecha: options && (options.fecha || options.createdAt || (options.patient && options.patient.fecha)),
        fallbackTitle: docTitle
      });
    }
    if (!exportDocName) exportDocName = docTitle;

    var fullHtml = fmt
      ? fmt.renderOfficialDocumentHtml({
        title: docTitle,
        pageTitle: exportDocName,
        brand: brand,
        logoUrl: cfg.logoUrl,
        accentColor: cfg.accentColor,
        bodyHtml: body,
        toolbarHtml: toolbar,
        extraCss: options.extraCss || '',
        omitPatientId: true
      })
      : ('<!DOCTYPE html><html lang="es"><head><meta charset="UTF-8"><title>' + esc(exportDocName) + '</title>' +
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

    return openHtmlInPrintWindow(fullHtml, exportDocName);
  }

  // Exportar al ámbito global
  global.openSecondaryPrintPopup = openSecondaryPrintPopup;
  global.openAsDocWin = openAsDocWin;
  global.AchePrintSuite = {
    openSecondaryPrintPopup: openSecondaryPrintPopup,
    openAsDocWin: openAsDocWin,
    buildPrintToolbarHtml: buildPrintToolbarHtml,
    openHtmlInPrintWindow: openHtmlInPrintWindow
  };
  global.AchePrintLab = printLaboratorioResult;
  global.AchePrintImaging = printInterpretacionImagenologia;
  global.AchePrintSolicitudLab = printSolicitudLaboratorioOfficial;
  global.AchePrintSolicitudImagen = printSolicitudImagenologiaOfficial;
  global.AchePrintReceta = printRecetaOfficial;
  global.AchePrintConsentimiento = printConsentimientoOfficial;
  global.AchePrintInterconsulta = printInterconsultaOfficial;
  global.AchePrintHospitalFormat = printCanonicalHospitalFormat;
  global.buildPrintToolbarHtml = buildPrintToolbarHtml;

})(typeof window !== 'undefined' ? window : globalThis);
