/* Resumen médico: editor, desde cero, síntesis IA (local + endpoint opcional) */
(function (global) {
  'use strict';

  let _resumenPreviewWin = null;
  let _rmAutosaveTimer = null;
  let _rmAutosaveBound = false;
  function resolveResumenBrand() {
    try {
      if (global.AcheInstituciones && typeof global.AcheInstituciones.getActive === 'function') {
        const inst = global.AcheInstituciones.getActive();
        if (inst) {
          return {
            name: inst.name || 'MediSwift Clinical Platform',
            logoUrl: inst.logoUrl || './logo-mediswift.png',
            address: inst.address || '',
            phone: inst.phone || '',
            tagline: inst.tagline || 'Expediente Clínico Oficial',
            clues: inst.clues || '',
            accentColor: inst.accentColor || '#1F4E79'
          };
        }
      }
      if (typeof global.getAcheBootBranding === 'function') {
        return global.getAcheBootBranding();
      }
    } catch (e) {}
    return {
      name: 'MediSwift Clinical Platform',
      logoUrl: './logo-mediswift.png',
      address: '',
      phone: '',
      tagline: 'Expediente Clínico Oficial',
      clues: '',
      accentColor: '#1F4E79'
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
    if (typeof global.soapSummaryToHtml === 'function') return global.soapSummaryToHtml(paragraphs);
    return paragraphs.map((p, i) =>
      '<p class="prose"' + (i === 0 ? ' style="text-indent:0"' : '') + '>' +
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
    return paragraphsFromResumenText(raw).map((p, i) =>
      '<p class="prose"' + (i === 0 ? ' style="text-indent:0"' : '') + '>' +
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
      : 'signos vitales dentro de parámetros aceptables para el contexto clínico';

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
    const p1 = 'Se presenta paciente ' + genero.toLowerCase() + ' de ' + edad +
      ' de edad en el servicio de atención médica de ' + activeInstLabel + ', el ' + fecha +
      '. Motivo de consulta y padecimiento actual: ' +
      endsWithPeriodLocal(padecimiento || motivo || 'Atención médica general').replace(/\.$/, '') +
      '. Antecedentes de relevancia: ' + endsWithPeriodLocal(app);

    let p2 = 'A la exploración física se encuentra consciente, orientado(a) y con estado general acorde al cuadro clínico. Signos vitales documentados: ' + vitalsStr + '.';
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

  function saveResumenDraftNow(text, silent) {
    const pk = currentResumenPatientKey();
    const payload = {
      text: text != null ? String(text) : getResumenEditorHtml(),
      t: Date.now(),
      patientKey: pk
    };
    try {
      localStorage.setItem(draftStorageKey(pk), JSON.stringify(payload));
      // legacy key for compatibility (scoped por clínica)
      localStorage.setItem(legacyDraftStorageKey(), payload.text);
      const hh = new Date(payload.t);
      const stamp = hh.toLocaleTimeString('es-MX', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
      setAutosaveStatus('Autoguardado · ' + stamp, 'saved');
      if (!silent) { /* quiet by default */ }
      return true;
    } catch (e) {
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
    try {
      const raw = localStorage.getItem(draftStorageKey(pk));
      if (raw) {
        const data = JSON.parse(raw);
        if (data && typeof data.text === 'string' && data.text.trim()) return data;
      }
      const legacy = localStorage.getItem(legacyDraftStorageKey());
      if (legacy && legacy.trim()) return { text: legacy, t: 0, patientKey: pk };
    } catch (e) {}
    return null;
  }

  function bindResumenAutosave() {
    if (_rmAutosaveBound) return;
    const ed = document.getElementById('rm_editor');
    if (!ed) return;
    ed.addEventListener('input', scheduleResumenAutosave);
    ed.addEventListener('change', scheduleResumenAutosave);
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
      let tpl = RM_BLANK_TEMPLATE.replace('[institucion]', resolveResumenBrand().name || 'MediSwift Clinical Platform');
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

    document.body.classList.add('modo-resumen-dual');
    panel.removeAttribute('hidden');
    panel.style.display = 'flex';
    bindResumenAutosave();

    try {
      if (typeof global.updateAppViewportHeight === 'function') global.updateAppViewportHeight();
      if (typeof global.updateWorkspaceChromeHeight === 'function') global.updateWorkspaceChromeHeight();
    } catch (e) {}

    const draft = loadResumenDraft();
    const st = document.getElementById('rm_ai_status');
    const m = mode || 'auto';

    // Si hay borrador autoguardado y el modo no es regeneración forzada de IA,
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
            ? 'Eres un médico especialista auditor que elabora resúmenes médicos oficiales en México (NOM-004-SSA3-2012).\n' +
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
            ? '✓ Síntesis IA elaborada tomando como base su redacción guardada. Se autoguarda al editar.'
            : '✓ Síntesis clínica local elaborada tomando como base sus modificaciones guardadas. Se autoguarda al editar.';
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

  function metaResumenPaciente() {
    const g = getResumenField;
    return {
      nombre: (typeof global.nombreCompletoDesdeForm === 'function' ? global.nombreCompletoDesdeForm() : '') || 'Paciente',
      edad: (g('edad') || '').replace(/\s*años?/i, '').trim() || '—',
      fechaAt: (typeof global.fechaLargaES === 'function')
        ? global.fechaLargaES(g('fecha_hc') || g('ne_fecha'), g('ne_hora') || '')
        : (g('fecha_hc') || ''),
      medNombre: g('med_nombre') || '',
      medCed: g('med_cedula') || '',
      medEsp: g('med_caracter') || 'Médico General'
    };
  }

  function openResumenPreviewWindow(texto) {
    const meta = metaResumenPaciente();
    const brand = resolveResumenBrand();
    const accentColor = brand.accentColor || '#1F4E79';
    const bodyHtml = resumenExportBodyHtml(texto);
    let logoSrc = brand.logoUrl || '';
    if (!logoSrc) {
      try {
        const src = document.querySelector('#doc_hc .header img, #print-area .header img');
        if (src) logoSrc = src.getAttribute('src') || '';
      } catch (e) {}
    }
    const logoBlock = logoSrc
      ? '<img src="' + logoSrc.replace(/"/g, '') + '" alt="' + escapeHtmlLocal(brand.name) + '" style="height:64px;max-height:72px;width:auto;object-fit:contain;background:transparent;" />'
      : '';
    const signBlock = meta.medNombre
      ? ('<div class="as-firma-container"><div class="as-firma-box">' +
        '<div class="as-firma-name">' + escapeHtmlLocal(meta.medNombre) + '</div>' +
        '<div class="as-firma-meta">' + (meta.medCed ? 'Cédula profesional: ' + escapeHtmlLocal(meta.medCed) + ' · ' : '') + escapeHtmlLocal(meta.medEsp) + '</div></div></div>')
      : '';
    const footerAddr = [brand.address, brand.phone ? ('Tel. ' + brand.phone) : ''].filter(Boolean).join(' · ');

    const w = window.open('', '_blank');
    if (!w) {
      toast('Permite ventanas emergentes');
      return null;
    }
    _resumenPreviewWin = w;

    const html = `<!DOCTYPE html><html lang="es"><head><meta charset="UTF-8">
<title>Resumen médico — ${escapeHtmlLocal(meta.nombre)}</title>
<style>
  @page { size: letter portrait; margin: 10mm 12mm 12mm 12mm; }
  * { box-sizing: border-box; }
  body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif; color: #0f172a; margin: 0; padding: 16px; font-size: 11.5px; line-height: 1.45; background: #f1f5f9; }
  .bar { position: sticky; top: 0; z-index: 99999; background: #0f172a; color: #f8fafc; padding: 10px 16px; display: flex; align-items: center; justify-content: space-between; gap: 10px; border-radius: 8px; margin: 0 auto 14px; max-width: 860px; box-shadow: 0 4px 14px rgba(0,0,0,0.28); }
  .bar-badge { background: #0284c7; color: #fff; font-size: 10px; font-weight: 800; padding: 3px 8px; border-radius: 4px; text-transform: uppercase; letter-spacing: .5px; }
  .bar button { padding: 6px 14px; border-radius: 6px; font-size: 12px; font-weight: 700; cursor: pointer; border: none; }
  .doc-container { max-width: 860px; margin: 0 auto; background: #ffffff; padding: 18px 24px; box-shadow: 0 4px 16px rgba(0,0,0,0.1); border-radius: 4px; }
  .as-header { border-bottom: 2px solid ${accentColor}; padding-bottom: 8px; margin-bottom: 10px; display: flex; align-items: center; justify-content: space-between; gap: 12px; }
  .as-header h2 { color: ${accentColor}; font-size: 15px; letter-spacing: 1.1px; margin: 4px 0 0; font-weight: 800; text-transform: uppercase; }
  .as-header p { color: #555; font-size: 10px; font-weight: 600; margin: 2px 0 0; }
  .as-sec { background: ${accentColor}; color: #ffffff; font-weight: 700; font-size: 10px; padding: 4px 8px; margin: 8px 0 0; text-transform: uppercase; letter-spacing: 0.5px; }
  .as-grid { display: grid; grid-template-columns: 2fr 1fr 1fr; gap: 0; border: 1px solid ${accentColor}; border-top: none; }
  .as-field { display: flex; flex-direction: column; border-right: 1px solid #bcd; border-bottom: 1px solid #bcd; padding: 0; }
  .as-field:last-child { border-right: none; }
  .as-field label { background: #D6E3F0; font-weight: 700; font-size: 8.5px; padding: 2.5px 6px; color: #1a3a5c; text-transform: uppercase; letter-spacing: 0.3px; }
  .as-field .val { padding: 4px 6px; min-height: 20px; font-weight: 600; }
  .as-block-body { border: 1px solid ${accentColor}; border-top: none; padding: 10px 12px; min-height: 80px; line-height: 1.55; }
  .rm-prose p, .prose { margin: 0 0 10px; text-align: justify; font-size: 11.5px; }
  .as-firma-container { margin-top: 28px; display: flex; justify-content: space-around; text-align: center; page-break-inside: avoid; }
  .as-firma-box { width: 260px; border-top: 1.5px solid ${accentColor}; padding-top: 6px; }
  .as-firma-name { font-weight: 800; font-size: 11px; color: #0f172a; }
  .as-firma-meta { font-size: 9px; color: #475569; margin-top: 2px; }
  .as-footer { margin-top: 18px; padding-top: 8px; border-top: 1.5px solid ${accentColor}; text-align: center; font-size: 9px; color: #475569; }
  @media print { .bar, .no-print { display: none !important; } body { background: #ffffff !important; padding: 0 !important; } .doc-container { max-width: 100% !important; box-shadow: none !important; padding: 0 !important; margin: 0 !important; } }
</style></head><body>
<div class="bar no-print">
  <div style="display:flex;align-items:center;gap:10px;">
    <span class="bar-badge">Documento Oficial</span>
    <span style="font-size:12.5px;font-weight:700;">Resumen Médico de Atención</span>
  </div>
  <div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;">
    <button type="button" id="btnAiRm" style="background:#059669;color:#fff;">Sintetizar con IA</button>
    <button type="button" id="btnEditRm" style="background:#1e293b;color:#38bdf8;border:1px solid #38bdf8;">Editar en app</button>
    <button type="button" id="btnPrintRm" style="background:#0284c7;color:#fff;">Imprimir</button>
    <button type="button" id="btnCloseRm" style="background:#334155;color:#f1f5f9;">Cerrar</button>
  </div>
</div>
<div class="doc-container">
  <div class="as-header">
    <div style="display:flex;align-items:center;gap:12px;">
      ${logoBlock}
      <div>
        <h2>RESUMEN MÉDICO DE ATENCIÓN</h2>
        <p>${escapeHtmlLocal(brand.name)}${brand.tagline ? ' — ' + escapeHtmlLocal(brand.tagline) : ''}</p>
      </div>
    </div>
    ${brand.clues ? '<div style="font-size:9px;color:#64748b;font-weight:700;">CLUES: ' + escapeHtmlLocal(brand.clues) + '</div>' : ''}
  </div>
  <div class="as-sec">1. IDENTIFICACIÓN DEL PACIENTE</div>
  <div class="as-grid">
    <div class="as-field"><label>Nombre completo</label><div class="val">${escapeHtmlLocal(meta.nombre)}</div></div>
    <div class="as-field"><label>Edad</label><div class="val">${escapeHtmlLocal(meta.edad)} años</div></div>
    <div class="as-field"><label>Fecha de atención</label><div class="val">${escapeHtmlLocal(meta.fechaAt)}</div></div>
  </div>
  <div class="as-sec">2. SÍNTESIS CLÍNICA Y EVOLUCIÓN</div>
  <div id="rm_preview_body" class="as-block-body">${bodyHtml}</div>
  ${signBlock}
  <div class="as-footer">
    <strong style="text-transform:uppercase;">${escapeHtmlLocal(brand.name || 'Hospital Médica de la Ciudad Mexicali')}</strong>
    <div style="font-weight:600;color:#334155;margin-top:2px;">Cuidamos la vida</div>
    <div style="font-size:9px;color:#64748b;margin-top:2px;">${footerAddr ? escapeHtmlLocal(footerAddr) : 'Tel. 686 552 5220 · Av. Fco. I. Madero 714, Primera, 21100 Mexicali, B.C.'}</div>
  </div>
</div>
<script>
  window.__applyResumenText = function(t) {
    var el = document.getElementById('rm_preview_body');
    if (!el || t == null) return;
    var raw = String(t);
    if (/<[a-z][\\s\\S]*>/i.test(raw)) {
      el.innerHTML = '<div class="rm-prose">' + raw + '</div>';
      return;
    }
    var parts = raw.split(/\\n\\s*\\n/).map(function(s){ return s.trim(); }).filter(Boolean);
    if (!parts.length) parts = [raw];
    el.innerHTML = parts.map(function(p, i) {
      var esc = String(p).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
      return '<p class="prose"' + (i === 0 ? ' style="text-indent:0"' : '') + '>' + esc + '</p>';
    }).join('');
  };
  document.getElementById('btnPrintRm').onclick = function(){ window.print(); };
  document.getElementById('btnCloseRm').onclick = function(){ window.close(); };
  document.getElementById('btnAiRm').onclick = async function(){
    var b = document.getElementById('btnAiRm');
    b.disabled = true; b.textContent = 'Sintetizando…';
    try {
      if (window.opener && typeof window.opener.sintetizarResumenIa === 'function') {
        var txt = await window.opener.sintetizarResumenIa();
        if (txt) window.__applyResumenText(txt);
      } else {
        alert('Vuelva a la app principal para sintetizar.');
      }
    } catch (e) { alert('Error: ' + (e.message || e)); }
    b.disabled = false; b.textContent = 'Sintetizar con IA';
  };
  document.getElementById('btnEditRm').onclick = function(){
    if (window.opener && typeof window.opener.abrirEditorResumen === 'function') {
      window.opener.focus();
      window.opener.abrirEditorResumen('auto');
    }
  };
</script>
</body></html>`;

    w.document.open();
    w.document.write(html);
    w.document.close();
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
    const edad = meta.edad;
    const fechaAt = meta.fechaAt;
    const medNombre = meta.medNombre;
    const medCed = meta.medCed;
    const medEsp = meta.medEsp;
    const fecha = new Date().toISOString().slice(0, 10);
    const aseg = (meta.aseguradora || (typeof global.getFormData === 'function' ? global.getFormData().expediente : '') || 'Particular').replace(/\s+/g, '_').slice(0, 20);
    const filename = 'ResumenMedico_' + nombre.replace(/\s+/g, '_').slice(0, 40) + '_' + aseg + '_' + fecha + '.pdf';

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
      const footerExport = [brand.address, brand.phone ? ('Tel. ' + brand.phone) : ''].filter(Boolean).join(' · ');
      target.innerHTML =
        '<div style="font-family:-apple-system,BlinkMacSystemFont,\'Segoe UI\',Roboto,Arial,sans-serif;color:#0f172a;font-size:11.5px;line-height:1.45;">' +
        '<div style="border-bottom:2px solid ' + accent + ';padding-bottom:8px;margin-bottom:10px;display:flex;align-items:center;justify-content:space-between;gap:12px;">' +
        '<div style="display:flex;align-items:center;gap:12px;">' +
        (logoExport ? '<img src="' + logoExport + '" alt="Logo" style="height:60px;width:auto;object-fit:contain;background:transparent;">' : '') +
        '<div><div style="color:' + accent + ';font-size:15px;font-weight:800;letter-spacing:1px;text-transform:uppercase;">RESUMEN MÉDICO DE ATENCIÓN</div>' +
        '<div style="color:#555;font-size:10px;font-weight:600;margin-top:2px;">' + escapeHtmlLocal(brand.name) + '</div></div></div></div>' +
        '<div style="background:' + accent + ';color:#fff;font-weight:700;font-size:10px;padding:4px 8px;text-transform:uppercase;">1. IDENTIFICACIÓN DEL PACIENTE</div>' +
        '<div style="display:grid;grid-template-columns:2fr 1fr 1fr;border:1px solid ' + accent + ';border-top:none;">' +
        '<div style="border-right:1px solid #bcd;"><div style="background:#D6E3F0;font-weight:700;font-size:8.5px;padding:2.5px 6px;color:#1a3a5c;text-transform:uppercase;">Nombre completo</div><div style="padding:4px 6px;font-weight:600;">' + escapeHtmlLocal(nombre) + '</div></div>' +
        '<div style="border-right:1px solid #bcd;"><div style="background:#D6E3F0;font-weight:700;font-size:8.5px;padding:2.5px 6px;color:#1a3a5c;text-transform:uppercase;">Edad</div><div style="padding:4px 6px;font-weight:600;">' + escapeHtmlLocal(edad) + ' años</div></div>' +
        '<div><div style="background:#D6E3F0;font-weight:700;font-size:8.5px;padding:2.5px 6px;color:#1a3a5c;text-transform:uppercase;">Fecha de atención</div><div style="padding:4px 6px;font-weight:600;">' + escapeHtmlLocal(fechaAt) + '</div></div></div>' +
        '<div style="background:' + accent + ';color:#fff;font-weight:700;font-size:10px;padding:4px 8px;margin-top:8px;text-transform:uppercase;">2. SÍNTESIS CLÍNICA Y EVOLUCIÓN</div>' +
        '<div style="border:1px solid ' + accent + ';border-top:none;padding:10px 12px;text-align:justify;">' +
        resumenExportBodyHtml(texto) + '</div>' +
        (medNombre
          ? ('<div style="margin-top:28px;text-align:center;"><div style="border-top:1.5px solid ' + accent + ';width:250px;margin:0 auto;padding-top:5px;">' +
            '<div style="font-weight:800;font-size:11px;">' + escapeHtmlLocal(medNombre) + '</div>' +
            '<div style="font-size:9px;color:#475569;margin-top:2px;">' + (medCed ? 'Cédula Profesional: ' + escapeHtmlLocal(medCed) + ' · ' : '') + escapeHtmlLocal(medEsp) + '</div></div></div>')
          : '') +
        '<div style="margin-top:18px;padding-top:8px;border-top:1.5px solid ' + accent + ';text-align:center;font-size:9px;color:#475569;"><strong>' + escapeHtmlLocal(brand.name) + '</strong>' + (footerExport ? ' · ' + escapeHtmlLocal(footerExport) : '') + '</div></div>';
    }
    if (host) host.hidden = false;

    if (typeof global.html2pdf !== 'function') {
      toast('html2pdf no cargó; abriendo vista previa');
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
            dx: (data.dx || data.ne_dx || '').slice(0, 120),
            tipo: 'Resumen',
            patientKey: typeof global.patientKeyFromNombre === 'function' ? global.patientKeyFromNombre(nombreP) : nombreP,
            data: Object.assign({}, data, { _doc_tipo: 'resumen_medico', rm_texto: texto })
          };
          let hist = global.getHistorial();
          hist.unshift(entry);
          if (hist.length > 80) hist = hist.slice(0, 80);
          if (typeof global.setHistorialActivo === 'function') global.setHistorialActivo(hist);
          else localStorage.setItem(typeof global.getAcheClinicContext === 'function' ? global.getAcheClinicContext().lsKey('hc_historial') : 'hc_historial', JSON.stringify(hist));
          if (typeof global.refreshPatientPanel === 'function') global.refreshPatientPanel();
        }
      } catch (e) {}
    }).catch(err => {
      console.error(err);
      toast('Error al generar PDF del resumen');
    }).finally(() => {
      if (host) host.hidden = true;
    });
  }

  function boot() {
    installGenerarResumenPatch();
    bindResumenAutosave();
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
