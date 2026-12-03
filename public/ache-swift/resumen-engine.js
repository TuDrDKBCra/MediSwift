/* Resumen médico: editor, desde cero, síntesis IA (local + endpoint opcional) */
(function (global) {
  'use strict';

  let _resumenPreviewWin = null;
  let _rmAutosaveTimer = null;
  let _rmAutosaveBound = false;
  let _lastResumenPatientKey = '';
  function isFlagshipClinicActive() {
    try {
      if (typeof global.getAcheClinicContext === 'function') {
        return !!global.getAcheClinicContext().isFlagship;
      }
    } catch (e) {}
    return false;
  }

  function isFlagshipId(rawId) {
    const clean = String(rawId || '').trim().toLowerCase().replace(/[^a-z0-9_-]/g, '');
    return !clean || clean === 'mediswift-general' || clean === 'mediswift-flagship' || clean === 'mediswift';
  }

  function resolveResumenBrand() {
    const flagship = isFlagshipClinicActive();
    let activeFmt = null;
    try {
      if (global.AcheInstituciones && typeof global.AcheInstituciones.getFormatSettings === 'function') {
        activeFmt = global.AcheInstituciones.getFormatSettings();
      }
    } catch (eFmt) {}
    try {
      if (global.AcheInstituciones && typeof global.AcheInstituciones.getActive === 'function') {
        const inst = global.AcheInstituciones.getActive();
        if (inst) {
          let rawTag = String(inst.tagline || '').trim();
          if (/^expediente\s+cl[ií]nico\s+oficial$/i.test(rawTag)) rawTag = '';
          const instFlagship = isFlagshipId(inst.id);
          return {
            name: inst.name || (instFlagship ? 'MediSwift Clinical Platform' : ''),
            logoUrl: inst.logoUrl || (instFlagship ? './logo-mediswift.png' : ''),
            address: inst.address || '',
            phone: inst.phone || '',
            tagline: rawTag,
            clues: inst.clues || '',
            accentColor: inst.accentColor || '#1F4E79',
            headerLayout: inst.headerLayout || 'modern',
            fontFamily: (activeFmt && activeFmt.fontFamily) || inst.fontFamily || '',
            logoHeightPx: Number((activeFmt && activeFmt.logoHeight) || inst.logoHeight || inst.logoHeightPx || 52) || 52,
            showLogo: inst.showLogo !== false,
            isPreprinted: inst.paperMargin === 'preprinted',
            paperMargin: inst.paperMargin || 'normal',
            topMarginMm: Number(inst.topMarginMm) || 0,
            showWatermark: Boolean(inst.showWatermark),
            watermarkText: inst.watermarkText || '',
            isFlagship: instFlagship
          };
        }
      }
      if (typeof global.getAcheBootBranding === 'function') {
        const bootB = global.getAcheBootBranding() || {};
        let tagB = String(bootB.hospitalSubtitle || bootB.tagline || '').trim();
        if (/^expediente\s+cl[ií]nico\s+oficial$/i.test(tagB)) tagB = '';
        return Object.assign({}, bootB, {
          name: bootB.hospitalName || bootB.name || (flagship ? 'MediSwift Clinical Platform' : ''),
          logoUrl: bootB.logoUrl || (flagship ? './logo-mediswift.png' : ''),
          tagline: tagB,
          isFlagship: flagship
        });
      }
    } catch (e) {}
    return {
      name: flagship ? 'MediSwift Clinical Platform' : '',
      logoUrl: flagship ? './logo-mediswift.png' : '',
      address: '',
      phone: '',
      tagline: '',
      clues: '',
      accentColor: '#1F4E79',
      isFlagship: flagship
    };
  }

  const RM_BLANK_TEMPLATE = [
    'Se elabora el presente resumen médico de atención en [institucion] a solicitud del interesado.',
    'Identificación del paciente: [nombre], de [edad] años, género [femenino/masculino]. Fecha de atención: [fecha].',
    'Motivo de consulta y padecimiento actual: [describir].',
    'Antecedentes de importancia: [describir o "negados"].',
    'Exploración física y signos vitales: [describir].',
    'Impresión diagnóstica: [diagnóstico(s) / CIE-10].',
    'Plan de manejo e indicaciones: [tratamiento, estudios, seguimiento].',
    'Se emite el presente documento para los fines médicos y administrativos que al interesado convengan.'
  ].join('\n\n');

  function toast(msg) {
    if (typeof global.toast === 'function') global.toast(msg);
  }

  function getResumenField(n) {
    const activePanel = document.querySelector('#print-area .doc-panel:not([hidden])');
    if (activePanel) {
      const elActive = activePanel.querySelector('[name="' + n + '"]');
      if (elActive && String(elActive.value || '').trim()) return String(elActive.value).trim();
    }
    const el = document.querySelector('#print-area [name="' + n + '"]');
    return el ? (el.value || '').trim() : '';
  }

  function endsWithPeriodLocal(s) {
    if (typeof global.endsWithPeriod === 'function') return global.endsWithPeriod(s);
    const t = String(s || '').trim().replace(/\s+/g, ' ');
    if (!t) return '';
    return /[.!?…]$/.test(t) ? t : (t + '.');
  }

  function escapeHtmlLocal(s) {
    if (typeof global.escapeHtml === 'function') return global.escapeHtml(s);
    return String(s || '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }

  function paragraphsFromResumenText(text) {
    const t = String(text || '').trim();
    if (!t) return ['(Sin contenido)'];
    const parts = t.split(/\n\s*\n/).map(s => s.trim()).filter(Boolean);
    return parts.length ? parts : [t];
  }

  function soapSummaryToHtmlLocal(paragraphs) {
    return paragraphs.map((p) =>
      '<p class="prose" style="text-indent:0">' +
      escapeHtmlLocal(p) + '</p>'
    ).join('\n');
  }

  function looksLikeHtml(s) {
    return /<\/?[a-z][\s\S]*>/i.test(String(s || ''));
  }

  function isResumenEditorEl(ed) {
    return !!(ed && (ed.isContentEditable || ed.getAttribute('contenteditable') === 'true'));
  }

  function sanitizeResumenHtml(html) {
    const tmp = document.createElement('div');
    tmp.innerHTML = String(html || '');
    const allowed = { B: 1, I: 1, U: 1, STRONG: 1, EM: 1, P: 1, BR: 1, DIV: 1, UL: 1, OL: 1, LI: 1, SPAN: 1, BLOCKQUOTE: 1 };
    function walk(node) {
      Array.from(node.childNodes).forEach((ch) => {
        if (ch.nodeType !== 1) return;
        if (!allowed[ch.tagName]) {
          const parent = ch.parentNode;
          while (ch.firstChild) parent.insertBefore(ch.firstChild, ch);
          parent.removeChild(ch);
          return;
        }
        const style = ch.getAttribute('style') || '';
        Array.from(ch.attributes).forEach((a) => ch.removeAttribute(a.name));
        const keep = [];
        const align = style.match(/text-align\s*:\s*(left|right|center|justify)/i);
        const size = style.match(/font-size\s*:\s*[\d.]+p[tx]/i);
        const weight = style.match(/font-weight\s*:\s*(bold|[6-9]00)/i);
        const italic = style.match(/font-style\s*:\s*italic/i);
        const deco = style.match(/text-decoration\s*:\s*underline/i);
        if (align) keep.push(align[0]);
        if (size) keep.push(size[0]);
        if (weight) keep.push(weight[0]);
        if (italic) keep.push(italic[0]);
        if (deco) keep.push(deco[0]);
        if (keep.length) ch.setAttribute('style', keep.join('; '));
        walk(ch);
      });
    }
    walk(tmp);
    return tmp.innerHTML;
  }

  function plainToEditorHtml(text) {
    const raw = String(text || '');
    if (!raw.trim()) return '';
    if (looksLikeHtml(raw)) return sanitizeResumenHtml(raw);
    return paragraphsFromResumenText(raw).map((p) =>
      '<p class="prose" style="text-indent:0">' +
      escapeHtmlLocal(p).replace(/\n/g, '<br>') + '</p>'
    ).join('');
  }

  function resumenExportBodyHtml(src) {
    const raw = String(src || '');
    if (looksLikeHtml(raw)) {
      return '<div class="rm-prose">' + sanitizeResumenHtml(raw) + '</div>';
    }
    return soapSummaryToHtmlLocal(paragraphsFromResumenText(raw));
  }

  function getResumenEditorHtml() {
    const ed = document.getElementById('rm_editor');
    if (!ed) return '';
    if (isResumenEditorEl(ed)) return ed.innerHTML || '';
    return ed.value || '';
  }

  function getResumenEditorPlainText() {
    const ed = document.getElementById('rm_editor');
    if (!ed) return '';
    if (isResumenEditorEl(ed)) return String(ed.innerText || ed.textContent || '').trim();
    return String(ed.value || '').trim();
  }

  function isDefaultTemplateText(text) {
    if (!text) return true;
    const t = String(text).toLowerCase();
    return t.includes('[nombre]') || t.includes('[describir]') || t.includes('(complete la historia clínica') || t.includes('[femenino/masculino]');
  }

  function getStoredDoctorDraft() {
    const fromEditor = getResumenEditorPlainText();
    if (fromEditor && fromEditor.trim().length > 35 && !isDefaultTemplateText(fromEditor)) {
      return fromEditor.trim();
    }
    const draft = loadResumenDraft();
    if (draft && draft.text && draft.text.trim()) {
      const clean = String(draft.text).replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
      if (clean.length > 35 && !isDefaultTemplateText(clean)) {
        return clean;
      }
    }
    return '';
  }

  function buildSintesisIaParagraphs(userDraftText) {
    const g = getResumenField;
    const nombre = (typeof global.nombreCompletoDesdeForm === 'function' ? global.nombreCompletoDesdeForm() : '') || 'Paciente';
    const edad = g('edad') || 'no especificada';
    const genero = g('genero') || 'no especificado';
    const motivo = g('motivo') || g('ne_subjetivo') || g('ic_resumen_clinico') || '';
    const padecimiento = g('padecimiento') || g('ne_evolucion') || g('ne_subjetivo') || '';
    const exploracion = g('habitus') || g('exploracion') || '';
    const dx = g('dx') || g('ne_dx') || g('ic_diagnostico') || g('rm_dx') || 'En estudio';
    const plan = g('plan') || g('plan_t') || g('ne_tratamiento') || g('tratamiento') || '';
    const estudios = g('estudios') || g('ne_labs') || '';
    const fecha = (typeof global.fechaLargaES === 'function')
      ? global.fechaLargaES(g('fecha_hc') || g('ne_fecha'), g('ne_hora') || '')
      : (g('fecha_hc') || new Date().toLocaleDateString('es-MX'));

    const vitalsArr = [];
    if (g('pa')) vitalsArr.push('presión arterial ' + g('pa') + ' mmHg');
    if (g('fc')) vitalsArr.push('frecuencia cardiaca ' + g('fc') + ' lpm');
    if (g('fr')) vitalsArr.push('frecuencia respiratoria ' + g('fr') + ' rpm');
    if (g('temp')) vitalsArr.push('temperatura ' + g('temp') + ' °C');
    if (g('sato2')) vitalsArr.push('saturación de oxígeno ' + g('sato2') + '%');
    if (g('peso')) vitalsArr.push('peso ' + g('peso') + ' kg');
    if (g('talla')) vitalsArr.push('talla ' + g('talla') + ' cm');
    const vitalsStr = vitalsArr.length
      ? vitalsArr.join(', ')
      : '';

    let app = 'Sin antecedentes patológicos de importancia referidos';
    try {
      if (typeof global.construirFraseNegacionesClinicas === 'function') {
        const ant = global.construirFraseNegacionesClinicas(g);
        const bits = [];
        if (ant.positivos && ant.positivos.length) bits.push(ant.positivos.join('; '));
        if (ant.fraseNeg) bits.push(ant.fraseNeg.replace(/\.$/, ''));
        if (bits.length) app = bits.join('. ');
      } else {
        const antParts = [];
        ['app_dm', 'app_hta', 'app_cirugias', 'app_alergias', 'app_ca', 'app_tiroides', 'app_infec', 'app_meds', 'alergias_lista', 'app_trauma'].forEach(k => {
          const v = g(k);
          if (!v) return;
          const isNeg = typeof global.esNegacionClinica === 'function'
            ? global.esNegacionClinica(v)
            : (!v || /^(neg|negado|n\/?a)$/i.test(String(v).trim()));
          if (!isNeg) antParts.push(v);
        });
        if (antParts.length) app = antParts.join('; ');
      }
    } catch (e) {}

    const cie = g('cie10') || g('cie') || '';
    const rawDraft = userDraftText || getStoredDoctorDraft();

    // Si el médico tiene redacción o modificaciones guardadas, sintetizar y elaborar SOBRE esa base
    if (rawDraft && rawDraft.trim().length > 35 && !isDefaultTemplateText(rawDraft)) {
      const draftParagraphs = paragraphsFromResumenText(rawDraft);
      const enriched = draftParagraphs.map((para, idx) => {
        let p = String(para || '').trim();
        if (!p) return '';

        // Detectar tipo de párrafo por contenido semántico
        const lower = p.toLowerCase();
        const isIntro = idx === 0 || lower.includes('paciente') || lower.includes('acude') || lower.includes('motivo') || lower.includes('atención');
        const isExam = lower.includes('exploración') || lower.includes('signos vitales') || lower.includes('presión') || lower.includes('fc ') || lower.includes('consciente');
        const isDx = lower.includes('diagnóstic') || lower.includes('impresión') || lower.includes('cie-10') || lower.includes('cie10');
        const isPlan = lower.includes('plan') || lower.includes('manejo') || lower.includes('tratamiento') || lower.includes('indicaci');

        // Enriquecer respetando fielmente la redacción y vocabulario del usuario
        if (isExam && vitalsArr.length && !lower.includes('presión') && !lower.includes('vitales')) {
          p = endsWithPeriodLocal(p) + ' Signos vitales documentados: ' + vitalsStr + '.';
        } else if (isDx && cie && !lower.includes(cie.toLowerCase())) {
          p = endsWithPeriodLocal(p).replace(/\.$/, '') + '; código CIE-10 ' + cie + '.';
        } else if (isPlan && estudios && !lower.includes(estudios.toLowerCase().slice(0, 15))) {
          p = endsWithPeriodLocal(p).replace(/\.$/, '') + '. Estudios solicitados: ' + estudios.replace(/\.$/, '') + '.';
        }

        return endsWithPeriodLocal(p);
      }).filter(Boolean);

      // Si al menos obtuvimos párrafos coherentes, asegurar la cláusula de cierre formal
      if (enriched.length >= 2) {
        const last = enriched[enriched.length - 1];
        if (!last.toLowerCase().includes('se emite') && !last.toLowerCase().includes('fines')) {
          enriched.push('Se emite el presente resumen clínico para los fines legales, médicos y administrativos que al interesado convengan.');
        }
        return enriched.map(s => String(s).replace(/\s+/g, ' ').trim());
      }
    }

    // Baseline formal: cuando no hay redacción previa personalizada del médico
    const activeInstLabel = resolveResumenBrand().name || 'la unidad médica';
    const fechaClause = fecha ? (' el ' + fecha) : '';
    const p1 = 'Se presenta paciente ' + genero.toLowerCase() + ' de ' + edad +
      ' de edad en el servicio de atención médica de ' + activeInstLabel + fechaClause +
      '. Motivo de consulta y padecimiento actual: ' +
      endsWithPeriodLocal(padecimiento || motivo || 'Atención médica general').replace(/\.$/, '') +
      '. Antecedentes de relevancia: ' + endsWithPeriodLocal(app);

    let p2 = 'A la exploración física se encuentra consciente, orientado(a) y con estado general acorde al cuadro clínico.' +
      (vitalsStr ? (' Signos vitales documentados: ' + vitalsStr + '.') : '');
    if (exploracion) p2 += ' Hallazgos a la exploración: ' + endsWithPeriodLocal(exploracion);
    else p2 += ' Exploración dirigida concordante con el padecimiento de base.';

    const p3 = endsWithPeriodLocal(
      'Impresión diagnóstica y problemas activos: ' + dx +
      (cie ? ('; código ' + cie) : '') +
      '. Se fundamenta el diagnóstico con base en la clínica y, en su caso, la Clasificación Internacional de Enfermedades (CIE-10)'
    );

    let planTxt = plan || 'Tratamiento sintomático, vigilancia y seguimiento por su unidad de adscripción o médico tratante';
    if (estudios) planTxt += '. Estudios: ' + estudios.replace(/\.$/, '');
    const p4 = endsWithPeriodLocal(
      'Plan terapéutico y manejo instaurado: ' + planTxt.replace(/\.$/, '') +
      '. Se emite el presente resumen clínico para los fines legales, médicos y de derechohabiencia que al interesado convengan'
    );

    return [p1, p2, p3, p4].map(s => String(s).replace(/\s+/g, ' ').trim());
  }

  function currentResumenPatientKey() {
    try {
      if (global.selectedPatientKey) return String(global.selectedPatientKey);
      const nombre = typeof global.nombreCompletoDesdeForm === 'function' ? global.nombreCompletoDesdeForm() : '';
      if (nombre && typeof global.patientKeyFromNombre === 'function') return global.patientKeyFromNombre(nombre);
      if (nombre) return nombre.toLowerCase().trim();
    } catch (e) {}
    return 'general';
  }

  function draftStorageKey(pk) {
    const base = 'hc_resumen_draft_v2_' + (pk || currentResumenPatientKey() || 'general');
    return typeof global.getAcheClinicContext === 'function' ? global.getAcheClinicContext().lsKey(base) : base;
  }
  function legacyDraftStorageKey() {
    return typeof global.getAcheClinicContext === 'function' ? global.getAcheClinicContext().lsKey('hc_resumen_borrador') : 'hc_resumen_borrador';
  }

  function setAutosaveStatus(msg, kind) {
    const el = document.getElementById('rm_autosave_status');
    if (!el) return;
    el.textContent = msg;
    el.classList.remove('saving', 'saved');
    if (kind) el.classList.add(kind);
  }

  const MAX_RESUMEN_DRAFTS = 20;

  function pruneResumenDraftsInStorage(keepKey) {
    try {
      if (typeof localStorage === 'undefined') return;
      const entries = [];
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i);
        if (!k || k.indexOf('hc_resumen_draft_v2_') === -1) continue;
        let ts = 0;
        if (keepKey && k === keepKey) {
          ts = Number.MAX_SAFE_INTEGER;
        } else {
          try {
            const raw = localStorage.getItem(k);
            const parsed = raw ? JSON.parse(raw) : null;
            ts = parsed && typeof parsed.t === 'number' ? parsed.t : 0;
          } catch (eParse) {
            ts = 0;
          }
        }
        entries.push({ key: k, t: ts });
      }
      if (entries.length <= MAX_RESUMEN_DRAFTS) return;
      entries.sort((a, b) => b.t - a.t);
      for (let i = MAX_RESUMEN_DRAFTS; i < entries.length; i++) {
        try { localStorage.removeItem(entries[i].key); } catch (eRm) {}
      }
    } catch (e) {}
  }

  function saveResumenDraftNow(text, silent) {
    const pk = currentResumenPatientKey();
    if (!pk || pk === 'general') return false;
    const payload = {
      text: text != null ? String(text) : getResumenEditorHtml(),
      t: Date.now(),
      patientKey: pk
    };
    const key = draftStorageKey(pk);
    try {
      localStorage.setItem(key, JSON.stringify(payload));
      pruneResumenDraftsInStorage(key);
      const hh = new Date(payload.t);
      const stamp = hh.toLocaleTimeString('es-MX', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
      setAutosaveStatus('Autoguardado · ' + stamp, 'saved');
      if (!silent) { /* quiet by default */ }
      return true;
    } catch (e) {
      pruneResumenDraftsInStorage(key);
      setAutosaveStatus('No se pudo autoguardar', 'saving');
      return false;
    }
  }

  function scheduleResumenAutosave() {
    setAutosaveStatus('Guardando…', 'saving');
    clearTimeout(_rmAutosaveTimer);
    _rmAutosaveTimer = setTimeout(() => {
      const html = getResumenEditorHtml();
      saveResumenDraftNow(html, true);
      const body = document.getElementById('rm_body');
      if (body) {
        body.innerHTML = resumenExportBodyHtml(html);
        body.style.whiteSpace = 'normal';
      }
      pushResumenToPreviewWindow(html);
    }, 450);
  }

  function loadResumenDraft() {
    const pk = currentResumenPatientKey();
    if (!pk || pk === 'general') return null;
    try {
      const raw = localStorage.getItem(draftStorageKey(pk));
      if (raw) {
        const data = JSON.parse(raw);
        if (data && typeof data.text === 'string' && data.text.trim()) {
          if (!data.patientKey || data.patientKey === pk) return data;
        }
      }
    } catch (e) {}
    return null;
  }

  function resetResumenPanelForPatient() {
    _lastResumenPatientKey = '';
    try {
      const ed = document.getElementById('rm_editor');
      if (ed) {
        if (isResumenEditorEl(ed)) ed.innerHTML = '';
        else ed.value = '';
      }
      const dxIn = document.getElementById('rm_dx_input') || document.querySelector('#resumen_dual_panel [name="rm_dx"]');
      if (dxIn) dxIn.value = '';
      const body = document.getElementById('rm_body');
      if (body) body.innerHTML = '';
      const st = document.getElementById('rm_ai_status');
      if (st) st.textContent = '';
      setAutosaveStatus('Autoguardado listo', '');
    } catch (e) {}
  }

  function bindResumenAutosave() {
    if (_rmAutosaveBound) return;
    const ed = document.getElementById('rm_editor');
    if (!ed) return;
    ed.addEventListener('input', scheduleResumenAutosave);
    ed.addEventListener('change', scheduleResumenAutosave);
    const dxEl = document.getElementById('rm_dx_input') || document.querySelector('#resumen_dual_panel [name="rm_dx"]');
    if (dxEl) {
      dxEl.addEventListener('input', () => {
        try {
          if (_resumenPreviewWin && !_resumenPreviewWin.closed && typeof _resumenPreviewWin.__applyResumenDx === 'function') {
            _resumenPreviewWin.__applyResumenDx(dxEl.value || '');
          }
        } catch (e) {}
      });
    }
    // flush on leave
    window.addEventListener('beforeunload', () => {
      try {
        const v = getResumenEditorHtml();
        if (v != null) saveResumenDraftNow(v, true);
      } catch (e) {}
    });
    bindResumenFormatToolbar();
    _rmAutosaveBound = true;
  }

  function applyRmFontSize(ed, sizePt) {
    try { document.execCommand('styleWithCSS', false, true); } catch (e) {}
    document.execCommand('fontSize', false, '7');
    ed.querySelectorAll('font[size="7"]').forEach((f) => {
      const span = document.createElement('span');
      span.style.fontSize = sizePt;
      while (f.firstChild) span.appendChild(f.firstChild);
      f.parentNode.replaceChild(span, f);
    });
    ed.querySelectorAll('span[style*="xxx-large"], span[style*="xx-large"]').forEach((s) => {
      s.style.fontSize = sizePt;
    });
  }

  function applyRmFormat(cmd, val) {
    const ed = document.getElementById('rm_editor');
    if (!ed || !isResumenEditorEl(ed)) return;
    ed.focus();
    try { document.execCommand('styleWithCSS', false, true); } catch (e) {}
    if (cmd === 'fontSizePt' && val) applyRmFontSize(ed, val);
    else document.execCommand(cmd, false, val || null);
    scheduleResumenAutosave();
  }

  function bindResumenFormatToolbar() {
    const bar = document.getElementById('rm_fmt_bar');
    if (!bar || bar.dataset.bound === '1') return;
    bar.dataset.bound = '1';
    bar.addEventListener('mousedown', (ev) => {
      if (ev.target.closest('button, select')) ev.preventDefault();
    });
    bar.addEventListener('click', (ev) => {
      const btn = ev.target.closest('[data-cmd]');
      if (!btn) return;
      applyRmFormat(btn.getAttribute('data-cmd'));
    });
    const size = document.getElementById('rm_fmt_size');
    if (size) {
      size.addEventListener('change', () => applyRmFormat('fontSizePt', size.value));
    }
  }

  function setResumenEditorText(text, opts) {
    opts = opts || {};
    const ed = document.getElementById('rm_editor');
    const html = plainToEditorHtml(text);
    if (ed) {
      if (isResumenEditorEl(ed)) ed.innerHTML = html;
      else ed.value = text || '';
    }
    const body = document.getElementById('rm_body');
    if (body) {
      body.innerHTML = resumenExportBodyHtml(text);
      body.style.whiteSpace = 'normal';
    }
    if (!opts.skipSave) saveResumenDraftNow(html || text || '', true);
    pushResumenToPreviewWindow(html || text);
  }

  function getResumenEditorText() {
    const html = getResumenEditorHtml();
    if (html && String(html).replace(/<[^>]+>/g, '').trim()) return html;
    const plain = getResumenEditorPlainText();
    if (plain) return plain;
    const draft = loadResumenDraft();
    if (draft && draft.text && draft.text.trim()) return draft.text.trim();
    if (typeof global.generateSoapSummaryFromForm === 'function') {
      return global.generateSoapSummaryFromForm().join('\n\n');
    }
    return '';
  }

  function rellenarEditorResumen(mode) {
    const st = document.getElementById('rm_ai_status');
    if (mode === 'blank') {
      const nombre = (typeof global.nombreCompletoDesdeForm === 'function' ? global.nombreCompletoDesdeForm() : '') || '';
      const edad = getResumenField('edad') || '';
      const gen = getResumenField('genero') || '';
      const fecha = getResumenField('fecha_hc') || new Date().toISOString().slice(0, 10);
      let tpl = RM_BLANK_TEMPLATE.replace('[institucion]', resolveResumenBrand().name || '');
      if (nombre) tpl = tpl.replace('[nombre]', nombre);
      if (edad) tpl = tpl.replace('[edad]', edad.replace(/\s*años?/i, ''));
      if (gen) tpl = tpl.replace('[femenino/masculino]', gen.toLowerCase());
      if (fecha) tpl = tpl.replace('[fecha]', fecha);
      setResumenEditorText(tpl);
      if (st) st.textContent = 'Plantilla en blanco lista. Complete o reemplace los corchetes […].';
      toast('Resumen desde cero: plantilla lista');
      return;
    }
    if (mode === 'ai') {
      sintetizarResumenIa();
      return;
    }
    const paragraphs = typeof global.generateSoapSummaryFromForm === 'function'
      ? global.generateSoapSummaryFromForm()
      : ['(Complete la historia clínica para generar el resumen automático)'];
    setResumenEditorText(paragraphs.join('\n\n'));
    if (st) st.textContent = 'Resumen generado automáticamente desde la historia clínica en pantalla.';
    toast('Resumen automático generado');
  }

  function abrirEditorResumen(mode) {
    if (typeof global.esPcRecepcion === 'function' && global.esPcRecepcion()) {
      toast('No disponible en recepción');
      return;
    }
    // Cerrar drawer de farmacia automáticamente si estuviera abierto
    try {
      if (global.AcheFarmacia && typeof global.AcheFarmacia.closeDrawer === 'function') global.AcheFarmacia.closeDrawer();
      if (global.AcheFarmacia && typeof global.AcheFarmacia.closePosologyModal === 'function') global.AcheFarmacia.closePosologyModal();
    } catch (e) {}

    // Asegurar vista documento + panel dual en la misma página
    try {
      if (typeof global.setAppView === 'function' && global.currentAppView !== 'documento') {
        global.setAppView('documento');
      }
    } catch (e) {}

    const panel = document.getElementById('resumen_dual_panel');
    if (!panel) {
      toast('Panel de resumen no disponible');
      return;
    }

    // Guardar estado del panel de herramientas y colapsarlo (no compite por el grid)
    try {
      document.body.dataset._rmToolsPrev = document.body.classList.contains('tools-collapsed') ? '1' : '0';
      if (typeof global.setToolsPanelCollapsed === 'function') {
        global.setToolsPanelCollapsed(true, { skipStore: true });
      } else {
        document.body.classList.add('tools-collapsed');
      }
    } catch (e) {}

    const pk = currentResumenPatientKey();
    const hasActivePatient = Boolean(pk && pk !== 'general');
    document.body.classList.toggle('rm-no-patient', !hasActivePatient);

    document.body.classList.add('modo-resumen-dual');
    panel.removeAttribute('hidden');
    panel.style.display = 'flex';
    bindResumenAutosave();

    try {
      if (typeof global.updateAppViewportHeight === 'function') global.updateAppViewportHeight();
      if (typeof global.updateWorkspaceChromeHeight === 'function') global.updateWorkspaceChromeHeight();
    } catch (e) {}

    const switchedPatient = pk !== _lastResumenPatientKey;
    _lastResumenPatientKey = pk;
    const draft = loadResumenDraft();
    const st = document.getElementById('rm_ai_status');
    const m = mode || 'auto';
    try {
      const dxIn = document.getElementById('rm_dx_input') || document.querySelector('#resumen_dual_panel [name="rm_dx"]');
      if (dxIn) {
        const activeDx = getResumenField('dx') || getResumenField('ne_dx') || getResumenField('ic_diagnostico') || getResumenField('cie10') || '';
        if (switchedPatient || !String(dxIn.value || '').trim()) {
          dxIn.value = activeDx;
        }
      }
    } catch (e) {}

    // Si hay borrador autoguardado para ESTE paciente y el modo no es regeneración forzada de IA,
    // recuperar borrador y avisar (los botones del panel regeneran).
    if (draft && draft.text && draft.text.trim() && m !== 'ai' && m !== 'force-auto' && m !== 'force-blank') {
      setResumenEditorText(draft.text, { skipSave: true });
      const when = draft.t ? new Date(draft.t).toLocaleString('es-MX') : '';
      setAutosaveStatus(when ? ('Borrador · ' + when) : 'Borrador recuperado', 'saved');
      if (st) {
        st.textContent = 'Borrador recuperado del autoguardado. Use «Desde HC», «Desde cero» o «Síntesis con IA» para regenerar.';
      }
      toast('Vista dividida: HC + resumen (borrador recuperado)');
    } else {
      if (switchedPatient && !hasActivePatient) {
        setResumenEditorText('', { skipSave: true });
      }
      rellenarEditorResumen(m === 'ai' ? 'auto' : m);
      if (m === 'ai') setTimeout(() => sintetizarResumenIa(), 60);
      toast('Vista dividida: historia clínica | resumen médico');
    }

    try {
      document.getElementById('rm_editor')?.focus({ preventScroll: true });
      bindResumenFormatToolbar();
    } catch (e) {
      try { document.getElementById('rm_editor')?.focus(); } catch (e2) {}
    }
  }

  function cerrarEditorResumen() {
    // flush autosave
    try {
      saveResumenDraftNow(getResumenEditorHtml(), true);
    } catch (e) {}
    document.body.classList.remove('modo-resumen-dual');
    document.body.classList.remove('rm-no-patient');
    const panel = document.getElementById('resumen_dual_panel');
    if (panel) {
      panel.setAttribute('hidden', '');
      panel.style.display = '';
    }
    // Restaurar panel de herramientas
    try {
      const prev = document.body.dataset._rmToolsPrev;
      delete document.body.dataset._rmToolsPrev;
      if (typeof global.setToolsPanelCollapsed === 'function') {
        global.setToolsPanelCollapsed(prev === '1', { skipStore: true });
      } else if (prev !== '1') {
        document.body.classList.remove('tools-collapsed');
      }
    } catch (e) {}
    // legacy modal cleanup if any
    const modal = document.getElementById('resumen_medico_modal');
    if (modal) {
      modal.classList.remove('show');
      modal.setAttribute('hidden', '');
    }
    document.body.classList.remove('modal-open');
    try {
      if (typeof global.updateWorkspaceChromeHeight === 'function') global.updateWorkspaceChromeHeight();
    } catch (e) {}
  }

  async function sintetizarResumenIa(options) {
    options = options || {};
    if (typeof global.esPcRecepcion === 'function' && global.esPcRecepcion()) return null;
    const st = document.getElementById('rm_ai_status');
    const btn = document.getElementById('rm_btn_ai');
    if (btn) { btn.disabled = true; btn.textContent = 'Sintetizando…'; }
    if (st) st.textContent = 'Generando síntesis formal a partir de la HC y redacción guardada…';
    toast('Sintetizando resumen médico…');

    try {
      let usedRemote = false;
      let paragraphs = null;
      const baseDraft = options.baseDraft || getStoredDoctorDraft();

      try {
        const endpoint = localStorage.getItem('hc_ai_endpoint') || '';
        const key = localStorage.getItem('hc_ai_key') || '';
        if (endpoint && navigator.onLine) {
          const form = typeof global.getFormData === 'function' ? global.getFormData() : {};
          const systemPrompt = baseDraft
            ? 'Eres un médico especialista auditor que elabora resúmenes médicos oficiales en México.\n' +
              'REGLA SUPREMA: El médico tratante ha modificado y personalizado previamente la redacción de este resumen clínico. ' +
              'Debes tomar como BASE PRIMORDIAL su redacción, vocabulario, correcciones y estilo médico personal. ' +
              'Consolida y perfecciona la síntesis integrando armónicamente los signos vitales, diagnósticos y plan actualizados ' +
              'de la historia clínica en prosa fluida y profesional. NO elimines apreciaciones clínicas ni observaciones particulares que el médico redactó.'
            : 'Eres un médico que redacta resúmenes clínicos formales en español de México, prosa continua, sin inventar datos. 4 párrafos: identificación/motivo, exploración/SV, diagnóstico, plan.';

          const userPrompt = baseDraft
            ? '--- REDACCIÓN / MODIFICACIONES GUARDADAS DEL MÉDICO (BASE PRINCIPAL) ---\n' + baseDraft +
              '\n\n--- DATOS ACTUALIZADOS DE LA HISTORIA CLÍNICA (JSON) ---\n' + JSON.stringify(form).slice(0, 8000) +
              '\n\nElabora la síntesis formal conservando y enriqueciendo fielmente la redacción y modificaciones del médico.'
            : 'Datos de la historia clínica (JSON):\n' + JSON.stringify(form).slice(0, 12000);

          const payload = {
            model: localStorage.getItem('hc_ai_model') || 'default',
            messages: [
              { role: 'system', content: systemPrompt },
              { role: 'user', content: userPrompt }
            ]
          };
          const headers = { 'Content-Type': 'application/json' };
          if (key) headers.Authorization = 'Bearer ' + key;
          const ctrl = new AbortController();
          const timer = setTimeout(() => ctrl.abort(), 20000);
          const res = await fetch(endpoint, {
            method: 'POST',
            headers,
            body: JSON.stringify(payload),
            signal: ctrl.signal
          });
          clearTimeout(timer);
          if (res.ok) {
            const data = await res.json();
            const text = data.choices?.[0]?.message?.content || data.content || data.text || '';
            if (text && String(text).trim().length > 40) {
              paragraphs = paragraphsFromResumenText(String(text).trim());
              usedRemote = true;
            }
          }
        }
      } catch (eRemote) {
        console.warn('[resumen] IA remota no disponible', eRemote);
      }

      if (!paragraphs) {
        // Motor clínico local enriquecido: preserva y perfecciona con base en redacción guardada
        paragraphs = buildSintesisIaParagraphs(baseDraft);
      }
      const text = paragraphs.join('\n\n');
      setResumenEditorText(text);

      // Asegurar vista dual abierta
      if (!document.body.classList.contains('modo-resumen-dual')) {
        document.body.classList.add('modo-resumen-dual');
        const panel = document.getElementById('resumen_dual_panel');
        if (panel) panel.removeAttribute('hidden');
        bindResumenAutosave();
      }

      if (st) {
        if (baseDraft) {
          st.textContent = usedRemote
            ? 'Síntesis IA elaborada con base en su redacción guardada.'
            : 'Síntesis clínica elaborada con base en su redacción guardada.';
        } else {
          st.textContent = usedRemote
            ? 'Síntesis con endpoint de IA configurado. Se autoguarda al editar.'
            : 'Síntesis local formal lista. Se autoguarda al editar el recuadro.';
        }
      }
      toast(baseDraft ? 'Síntesis elaborada con base en su redacción' : (usedRemote ? 'Resumen sintetizado con IA' : 'Resumen sintetizado (motor clínico local)'));
      return text;
    } catch (e) {
      console.error(e);
      if (st) st.textContent = 'Error al sintetizar: ' + (e.message || e);
      toast('No se pudo sintetizar el resumen');
      return null;
    } finally {
      if (btn) { btn.disabled = false; btn.textContent = 'Síntesis con IA'; }
    }
  }

  async function elaborarSintesisConRedaccionGuardada() {
    if (typeof global.esPcRecepcion === 'function' && global.esPcRecepcion()) return null;
    const st = document.getElementById('rm_ai_status');
    const btn = document.getElementById('rm_btn_elaborar') || document.getElementById('rm_btn_ai');
    if (btn) { btn.disabled = true; }
    if (st) st.textContent = 'Analizando modificaciones guardadas y elaborando síntesis…';
    toast('Elaborando resumen con base en su redacción guardada…');

    try {
      const savedDraft = getStoredDoctorDraft();
      let text = '';
      if (savedDraft) {
        text = await sintetizarResumenIa({ baseDraft: savedDraft, preserveDoctorModifications: true });
      } else {
        text = await sintetizarResumenIa();
      }
      return text;
    } catch (e) {
      console.error('[resumen-engine] Error al elaborar desde guardado:', e);
      toast('Error al elaborar resumen desde redacción guardada');
      return null;
    } finally {
      if (btn) btn.disabled = false;
    }
  }

  function pushResumenToPreviewWindow(text) {
    try {
      const w = _resumenPreviewWin;
      if (!w || w.closed) return;
      if (typeof w.__applyResumenText === 'function') w.__applyResumenText(text);
    } catch (e) {}
  }

  function getActiveResumenPatientRecord() {
    try {
      if (typeof global.getHistorial === 'function' && global.selectedPatientKey) {
        const list = global.getHistorial() || [];
        const hit = list.find((h) => h && (h.patientKey === global.selectedPatientKey || h.id === global.selectedPatientKey));
        if (hit) return hit;
      }
    } catch (e) {}
    return null;
  }

  function metaResumenPaciente() {
    const g = getResumenField;
    const fmt = global.AcheClinicalFormat;
    const formData = typeof global.getFormData === 'function' ? (global.getFormData() || {}) : {};
    const activeHist = getActiveResumenPatientRecord() || {};
    const activeData = activeHist.data || {};
    const nombreFull = (typeof global.nombreCompletoDesdeForm === 'function' ? global.nombreCompletoDesdeForm() : '') || formData.nombre || activeHist.nombre || '';
    const mergedPatient = Object.assign({}, activeData, formData, {
      apellido_paterno: g('apellido_paterno') || formData.apellido_paterno || activeData.apellido_paterno || '',
      apellido_materno: g('apellido_materno') || formData.apellido_materno || activeData.apellido_materno || '',
      nombres: g('nombres') || formData.nombres || activeData.nombres || '',
      nombre: nombreFull,
      folioNumero: g('folio') || formData.folioNumero || formData.folio || formData._clinical_folio || activeHist.folioNumero || activeHist._clinical_folio || activeHist.folio || '',
      fecha: g('fecha_hc') || g('ne_fecha') || activeData.fecha_hc || activeData.ne_fecha || activeHist.fecha || '',
      hora: g('ne_hora') || formData.horaRecepcion || activeData.ne_hora || activeHist.hora || '',
      edad: g('edad') || formData.edad || activeHist.edad || '',
      genero: g('genero') || formData.genero || formData.sexo || activeHist.genero || '',
      ne_cuarto: g('ne_cuarto') || g('cama') || g('servicio') || formData.camaLabel || activeHist.cama || activeHist.camaLabel || ''
    });

    const dxText = g('rm_dx') || g('dx') || g('ne_dx') || g('ic_diagnostico') || g('cie10') || activeData.rm_dx || activeData.dx || activeHist.dx || '';

    return {
      patient: mergedPatient,
      nombre: nombreFull || 'Paciente',
      aseguradora: mergedPatient.aseguradora || mergedPatient.expediente || '',
      folio: fmt ? fmt.resolveCleanFolio(mergedPatient) : (mergedPatient.folioNumero || '—'),
      fecha: fmt ? fmt.formatDateYYYYMMDD(mergedPatient.fecha, activeHist.createdAt) : (mergedPatient.fecha || '—'),
      hora: fmt ? fmt.formatHourAmPm(mergedPatient.hora, mergedPatient.fecha || activeHist.createdAt) : (mergedPatient.hora || '—'),
      edad: fmt ? fmt.formatAgeYears(mergedPatient.edad) : ((g('edad') || '').replace(/\s*años?/i, '').trim() || '—'),
      sexo: fmt ? fmt.formatSexLabel(mergedPatient.genero) : (mergedPatient.genero || '—'),
      cama: (mergedPatient.ne_cuarto || '').trim() || '—',
      dx: String(dxText || '').trim(),
      fechaAt: (typeof global.fechaLargaES === 'function')
        ? global.fechaLargaES(g('fecha_hc') || g('ne_fecha'), g('ne_hora') || '')
        : (g('fecha_hc') || ''),
      medNombre: g('med_nombre') || '',
      medCed: g('med_cedula') || '',
      medEsp: g('med_caracter') || ''
    };
  }

  function openResumenPreviewWindow(texto) {
    const meta = metaResumenPaciente();
    const brand = resolveResumenBrand();
    const fmt = global.AcheClinicalFormat;
    const accentColor = brand.accentColor || '#1F4E79';
    const bodyHtml = resumenExportBodyHtml(texto);
    let logoSrc = brand.logoUrl || '';
    if (!logoSrc) {
      try {
        const src = document.querySelector('#doc_hc .header img, #print-area .header img');
        if (src) logoSrc = src.getAttribute('src') || '';
      } catch (e) {}
    }

    const w = window.open('', '_blank');
    if (!w) {
      toast('Permite ventanas emergentes');
      return null;
    }
    _resumenPreviewWin = w;

    const extraBtnsHtml = [
      '    <button type="button" id="btnAiRm" style="padding:6px 12px;border-radius:6px;font-size:12px;font-weight:700;cursor:pointer;border:none;background:#059669;color:#fff;">Sintetizar con IA</button>',
      '    <button type="button" id="btnEditRm" style="padding:6px 12px;border-radius:6px;font-size:12px;font-weight:700;cursor:pointer;background:#1e293b;color:#38bdf8;border:1px solid #38bdf8;">Editar en app</button>'
    ].join('\n');

    const toolbarHtml = (typeof global.buildPrintToolbarHtml === 'function')
      ? global.buildPrintToolbarHtml('Resumen Médico', {
        patientId: (typeof global.selectedPatientKey !== 'undefined' ? global.selectedPatientKey : '') || meta.folio || '',
        patientNombre: meta.nombre || '',
        docType: 'nota_resumen',
        createdAt: Date.now(),
        enableInlineEdit: true,
        extraToolbarButtonsHtml: extraBtnsHtml
      })
      : [
        '<div class="print-toolbar-container no-print" style="position:sticky;top:0;z-index:99999;background:#0f172a;color:#f8fafc;padding:10px 16px;display:flex;align-items:center;justify-content:space-between;gap:10px;border-radius:8px;margin:12px auto 14px;max-width:820px;box-shadow:0 4px 14px rgba(0,0,0,0.28);font-family:\'Segoe UI\',-apple-system,BlinkMacSystemFont,Roboto,sans-serif;">',
        '  <div style="display:flex;align-items:center;gap:10px;">',
        '    <span style="background:#0284c7;color:#fff;font-size:10px;font-weight:800;padding:3px 8px;border-radius:4px;text-transform:uppercase;letter-spacing:.5px;">Documento Oficial</span>',
        '    <span style="font-size:12.5px;font-weight:700;">Resumen Médico</span>',
        '  </div>',
        '  <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">',
        extraBtnsHtml,
        '    <button type="button" id="btnPrintRm" style="padding:6px 14px;border-radius:6px;font-size:12px;font-weight:700;cursor:pointer;border:none;background:#0284c7;color:#fff;">Imprimir</button>',
        '    <button type="button" id="btnCloseRm" style="padding:6px 14px;border-radius:6px;font-size:12px;font-weight:700;cursor:pointer;border:none;background:#334155;color:#f1f5f9;">Cerrar</button>',
        '  </div>',
        '</div>'
      ].join('\n');

    const resumenSections = fmt
      ? (
        fmt.buildSectionBoxHtml('RESUMEN DEL CUADRO CLÍNICO Y EVOLUCIÓN', bodyHtml, { id: 'rm_preview_body', justify: true }) +
        fmt.buildSectionBoxHtml('DIAGNÓSTICO(S) CLÍNICO(S)', escapeHtmlLocal(meta.dx || '—'), { id: 'rm_preview_dx' })
      )
      : (
        '<div class="as-sec">RESUMEN DEL CUADRO CLÍNICO Y EVOLUCIÓN</div><div id="rm_preview_body" class="as-block-body prose-justify">' + bodyHtml + '</div>' +
        '<div class="as-sec">DIAGNÓSTICO(S) CLÍNICO(S)</div><div id="rm_preview_dx" class="as-block-body">' + escapeHtmlLocal(meta.dx || '—') + '</div>'
      );

    const previewScripts = [
      '<script>',
      '  function __sanitizePreviewHtml(rawHtml) {',
      '    var tmp = document.createElement("div");',
      '    tmp.innerHTML = String(rawHtml || "");',
      '    var allowed = { B:1, I:1, U:1, STRONG:1, EM:1, P:1, BR:1, DIV:1, UL:1, OL:1, LI:1, SPAN:1, BLOCKQUOTE:1 };',
      '    function walk(node) {',
      '      Array.from(node.childNodes).forEach(function(ch) {',
      '        if (ch.nodeType !== 1) return;',
      '        if (ch.tagName === "SCRIPT" || ch.tagName === "STYLE" || ch.tagName === "IFRAME" || ch.tagName === "OBJECT") {',
      '          ch.remove();',
      '          return;',
      '        }',
      '        if (!allowed[ch.tagName]) {',
      '          var parent = ch.parentNode;',
      '          while (ch.firstChild) parent.insertBefore(ch.firstChild, ch);',
      '          parent.removeChild(ch);',
      '          return;',
      '        }',
      '        var style = ch.getAttribute("style") || "";',
      '        Array.from(ch.attributes).forEach(function(a) { ch.removeAttribute(a.name); });',
      '        var keep = [];',
      '        var align = style.match(/text-align\\s*:\\s*(left|right|center|justify)/i);',
      '        var size = style.match(/font-size\\s*:\\s*[\\d.]+p[tx]/i);',
      '        var weight = style.match(/font-weight\\s*:\\s*(bold|[6-9]00)/i);',
      '        var italic = style.match(/font-style\\s*:\\s*italic/i);',
      '        var deco = style.match(/text-decoration\\s*:\\s*underline/i);',
      '        if (align) keep.push(align[0]);',
      '        if (size) keep.push(size[0]);',
      '        if (weight) keep.push(weight[0]);',
      '        if (italic) keep.push(italic[0]);',
      '        if (deco) keep.push(deco[0]);',
      '        if (keep.length) ch.setAttribute("style", keep.join("; "));',
      '        walk(ch);',
      '      });',
      '    }',
      '    walk(tmp);',
      '    return tmp.innerHTML;',
      '  }',
      '  window.__applyResumenText = function(t) {',
      '    var el = document.getElementById("rm_preview_body");',
      '    if (!el || t == null) return;',
      '    var raw = String(t);',
      '    if (/<[a-z][\\s\\S]*>/i.test(raw)) {',
      '      el.innerHTML = \'<div class="rm-prose">\' + __sanitizePreviewHtml(raw) + \'</div>\';',
      '      return;',
      '    }',
      '    var parts = raw.split(/\\n\\s*\\n/).map(function(s){ return s.trim(); }).filter(Boolean);',
      '    if (!parts.length) parts = [raw];',
      '    el.innerHTML = parts.map(function(p) {',
      '      var esc = String(p).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;");',
      '      return \'<p class="prose" style="text-indent:0">\' + esc + \'</p>\';',
      '    }).join("");',
      '  };',
      '  window.__applyResumenDx = function(dx) {',
      '    var el = document.getElementById("rm_preview_dx");',
      '    if (el) el.textContent = (dx && String(dx).trim()) ? String(dx).trim() : "—";',
      '  };',
      '  var _btnPr = document.getElementById("btnPrintRm"); if (_btnPr) _btnPr.onclick = function(){ window.print(); };',
      '  var _btnCl = document.getElementById("btnCloseRm"); if (_btnCl) _btnCl.onclick = function(){ window.close(); };',
      '  var _btnAi = document.getElementById("btnAiRm"); if (_btnAi) _btnAi.onclick = async function(){',
      '    var b = _btnAi;',
      '    b.disabled = true; b.textContent = "Sintetizando…";',
      '    try {',
      '      if (window.opener && typeof window.opener.sintetizarResumenIa === "function") {',
      '        var txt = await window.opener.sintetizarResumenIa();',
      '        if (txt) window.__applyResumenText(txt);',
      '      } else {',
      '        alert("Vuelva a la app principal para sintetizar.");',
      '      }',
      '    } catch (e) { alert("Error: " + (e.message || e)); }',
      '    b.disabled = false; b.textContent = "Sintetizar con IA";',
      '  };',
      '  var _btnEd = document.getElementById("btnEditRm"); if (_btnEd) _btnEd.onclick = function(){',
      '    if (window.opener && typeof window.opener.abrirEditorResumen === "function") {',
      '      window.opener.focus();',
      '      window.opener.abrirEditorResumen("auto");',
      '    }',
      '  };',
      '</script>'
    ].join('\n');

    const rmDocTitle = fmt && typeof fmt.buildClinicalDocTitle === 'function'
      ? fmt.buildClinicalDocTitle({
        docType: 'resumen',
        aseguradora: meta.aseguradora,
        patientName: meta.nombre,
        fecha: meta.fecha
      })
      : ('RM_' + (meta.aseguradora || 'Particular') + '_' + (meta.nombre || 'Paciente'));

    const html = fmt
      ? fmt.renderOfficialDocumentHtml({
        title: 'RESUMEN MÉDICO',
        pageTitle: rmDocTitle,
        brand: {
          hospitalName: brand.name,
          hospitalSubtitle: brand.tagline,
          logoUrl: logoSrc,
          phone: brand.phone,
          address: brand.address,
          clues: brand.clues,
          accentColor: accentColor,
          headerLayout: brand.headerLayout,
          fontFamily: brand.fontFamily,
          logoHeightPx: brand.logoHeightPx,
          showLogo: brand.showLogo,
          isPreprinted: brand.isPreprinted,
          paperMargin: brand.paperMargin,
          topMarginMm: brand.topMarginMm,
          showWatermark: brand.showWatermark,
          watermarkText: brand.watermarkText,
          isFlagship: brand.isFlagship
        },
        logoUrl: logoSrc,
        accentColor: accentColor,
        patient: meta.patient,
        patientMeta: {
          folio: meta.folio,
          fecha: meta.fecha,
          hora: meta.hora,
          edad: meta.edad,
          sexo: meta.sexo,
          cama: meta.cama
        },
        bodyHtml: resumenSections,
        doctors: meta.medNombre ? [{
          nombre: meta.medNombre,
          cedula: meta.medCed,
          especialidad: meta.medEsp,
          rol: 'Médico Solicitante / Tratante'
        }] : [],
        toolbarHtml: toolbarHtml,
        scriptsHtml: previewScripts
      })
      : ('<!DOCTYPE html><html lang="es"><head><meta charset="UTF-8"><title>' + rmDocTitle + '</title></head><body>' + toolbarHtml + '<div class="doc-container">' + resumenSections + '</div>' + previewScripts + '</body></html>');

    w.document.open();
    w.document.write(html);
    w.document.close();
    try { w.document.title = rmDocTitle; } catch (eT) {}
    return w;
  }

  function vistaPreviaResumenDesdeEditor() {
    openResumenPreviewWindow(getResumenEditorText());
    toast('Vista previa del resumen');
  }

  function descargarPdfResumenDesdeEditor() {
    if (typeof global.generarResumenMedico === 'function') {
      global.generarResumenMedico('download', getResumenEditorText());
    }
  }

  // Patch generarResumenMedico after load
  function installGenerarResumenPatch() {
    if (global.generarResumenMedico && global.generarResumenMedico._rmPatched) return;
    const prev = global.generarResumenMedico;
    global.generarResumenMedico = function (mode, textoOverride) {
      if (typeof global.esPcRecepcion === 'function' && global.esPcRecepcion()) {
        toast('No disponible en recepción');
        return;
      }
      if (mode === 'blank') {
        abrirEditorResumen('blank');
        return;
      }
      if (mode === 'ai') {
        abrirEditorResumen('ai');
        return;
      }
      if (mode === 'preview' && textoOverride == null) {
        abrirEditorResumen('auto');
        setTimeout(() => vistaPreviaResumenDesdeEditor(), 100);
        return;
      }

      const texto = textoOverride != null
        ? String(textoOverride)
        : (typeof global.generateSoapSummaryFromForm === 'function'
          ? global.generateSoapSummaryFromForm().join('\n\n')
          : '');
      setResumenEditorText(texto);

      if (mode === 'download') {
        downloadResumenPdf(paragraphsFromResumenText(looksLikeHtml(texto) ? getResumenEditorPlainText() : texto), texto);
        return;
      }

      openResumenPreviewWindow(texto);
      toast('Resumen listo');
    };
    global.generarResumenMedico._rmPatched = true;
  }

  function downloadResumenPdf(paragraphs, texto) {
    const meta = metaResumenPaciente();
    const nombre = meta.nombre;
    const fmt = global.AcheClinicalFormat;
    const medNombre = meta.medNombre;
    const medCed = meta.medCed;
    const medEsp = meta.medEsp;
    const fecha = new Date().toISOString().slice(0, 10);
    const aseg = meta.aseguradora || (typeof global.getFormData === 'function' ? global.getFormData().expediente : '') || 'Particular';
    const filename = fmt && typeof fmt.buildClinicalFileName === 'function'
      ? fmt.buildClinicalFileName({
        docType: 'resumen',
        aseguradora: aseg,
        patientName: nombre,
        fecha: meta.fecha || fecha,
        extension: 'pdf'
      })
      : ('RM_' + (aseg.replace(/\s+/g, '_') || 'Particular') + '_' + (nombre.replace(/\s+/g, '_') || 'Paciente') + '.pdf');

    toast('Generando resumen…');
    const target = document.getElementById('print-area-resumen');
    const host = document.getElementById('resumen_export_host');
    if (target) {
      try {
        const src = document.querySelector('#doc_hc .header img, #print-area .header img');
        const rm = document.getElementById('rm_logo');
        if (src && rm && src.getAttribute('src')) rm.src = src.getAttribute('src');
      } catch (e) {}
      const brand = resolveResumenBrand();
      const accent = brand.accentColor || '#1F4E79';
      const logoExport = brand.logoUrl || (document.getElementById('rm_logo') && document.getElementById('rm_logo').src) || '';
      const bodySection = fmt
        ? (
          fmt.buildSectionBoxHtml('RESUMEN DEL CUADRO CLÍNICO Y EVOLUCIÓN', resumenExportBodyHtml(texto), { justify: true }) +
          fmt.buildSectionBoxHtml('DIAGNÓSTICO(S) CLÍNICO(S)', escapeHtmlLocal(meta.dx || '—'))
        )
        : (
          '<div class="as-sec">RESUMEN DEL CUADRO CLÍNICO Y EVOLUCIÓN</div><div class="as-block-body prose-justify">' + resumenExportBodyHtml(texto) + '</div>' +
          '<div class="as-sec">DIAGNÓSTICO(S) CLÍNICO(S)</div><div class="as-block-body">' + escapeHtmlLocal(meta.dx || '—') + '</div>'
        );

      target.innerHTML = fmt
        ? ('<style>' + fmt.buildCss(accent, '.doc-container{box-shadow:none;margin:0;padding:0;}') + '</style>' +
          fmt.renderOfficialDocumentHtml({
            innerOnly: true,
            title: 'RESUMEN MÉDICO',
            brand: {
              hospitalName: brand.name,
              hospitalSubtitle: brand.tagline,
              logoUrl: logoExport,
              phone: brand.phone,
              address: brand.address,
              accentColor: accent
            },
            logoUrl: logoExport,
            accentColor: accent,
            patient: meta.patient,
            patientMeta: {
              folio: meta.folio,
              fecha: meta.fecha,
              hora: meta.hora,
              edad: meta.edad,
              sexo: meta.sexo,
              cama: meta.cama
            },
            bodyHtml: bodySection,
            doctors: medNombre ? [{
              nombre: medNombre,
              cedula: medCed,
              especialidad: medEsp,
              rol: 'Médico Solicitante / Tratante'
            }] : []
          }))
        : bodySection;
    }
    if (host) host.hidden = false;

    if (typeof global.html2pdf !== 'function') {
      toast('html2pdf no cargó; abriendo vista previa');
      if (target) target.innerHTML = '';
      if (host) host.hidden = true;
      openResumenPreviewWindow(texto);
      return;
    }

    const opt = {
      margin: [14, 14, 14, 14],
      filename,
      image: { type: 'jpeg', quality: 0.98 },
      html2canvas: { scale: 2, useCORS: true, backgroundColor: '#ffffff' },
      jsPDF: { unit: 'mm', format: 'letter', orientation: 'portrait' }
    };
    global.html2pdf().set(opt).from(target).save().then(() => {
      toast('Resumen descargado');
      try {
        const data = typeof global.getFormData === 'function' ? global.getFormData() : {};
        const nombreP = typeof global.nombreCompletoDesdeForm === 'function' ? global.nombreCompletoDesdeForm() : nombre;
        if (nombreP && typeof global.getHistorial === 'function') {
          const entry = {
            id: Date.now(),
            fecha,
            nombre: nombreP,
            edad: data.edad || '',
            genero: data.genero || '',
            aseguradora: data.expediente || '',
            dx: (meta.dx || data.dx || data.ne_dx || '').slice(0, 120),
            tipo: 'Resumen',
            patientKey: typeof global.patientKeyFromNombre === 'function' ? global.patientKeyFromNombre(nombreP) : nombreP,
            data: Object.assign({}, data, { _doc_tipo: 'resumen_medico', rm_texto: texto, rm_dx: meta.dx || data.rm_dx || '' })
          };
          let hist = global.getHistorial();
          hist.unshift(entry);
          if (hist.length > 400) hist = hist.slice(0, 400);
          if (typeof global.setHistorialActivo === 'function') global.setHistorialActivo(hist);
          else localStorage.setItem(typeof global.getAcheClinicContext === 'function' ? global.getAcheClinicContext().lsKey('hc_historial') : 'hc_historial', JSON.stringify(hist));
          if (typeof global.refreshPatientPanel === 'function') global.refreshPatientPanel();
        }
      } catch (e) {}
    }).catch(err => {
      console.error(err);
      toast('Error al generar PDF del resumen');
    }).finally(() => {
      if (target) target.innerHTML = '';
      if (host) host.hidden = true;
    });
  }

  function boot() {
    installGenerarResumenPatch();
    bindResumenAutosave();
    pruneResumenDraftsInStorage();
    // Escape cierra vista dual
    window.addEventListener('keydown', (ev) => {
      if (ev.key !== 'Escape') return;
      if (document.body.classList.contains('modo-resumen-dual')) {
        cerrarEditorResumen();
        ev.preventDefault();
      }
    });
  }

  global.abrirEditorResumen = abrirEditorResumen;
  global.cerrarEditorResumen = cerrarEditorResumen;
  global.resetResumenPanelForPatient = resetResumenPanelForPatient;
  global.rellenarEditorResumen = rellenarEditorResumen;
  global.elaborarSintesisConRedaccionGuardada = elaborarSintesisConRedaccionGuardada;
  global.getStoredDoctorDraft = getStoredDoctorDraft;
  global.buildSintesisIaParagraphs = buildSintesisIaParagraphs;
  global.sintetizarResumenIa = sintetizarResumenIa;
  global.__sintetizarResumenIaEngine = sintetizarResumenIa;
  global.vistaPreviaResumenDesdeEditor = vistaPreviaResumenDesdeEditor;
  global.descargarPdfResumenDesdeEditor = descargarPdfResumenDesdeEditor;
  global.paragraphsFromResumenText = paragraphsFromResumenText;
  global.getResumenEditorText = getResumenEditorText;
  global.setResumenEditorText = setResumenEditorText;
  global.applyRmFormat = applyRmFormat;

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => setTimeout(boot, 80));
  } else {
    setTimeout(boot, 80);
  }
})(typeof window !== 'undefined' ? window : globalThis);
