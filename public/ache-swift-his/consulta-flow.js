/**
 * Flujo de consultorio (P0/P1):
 * - Previa atención clara + nueva HC mismo paciente
 * - IA discreta de redacción (términos, gramática, menos redundancia)
 */
(function (global) {
  'use strict';

  function toast(msg) {
    if (typeof global.toast === 'function') global.toast(msg);
  }

  function normKey(s) {
    return String(s || '').trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/\s+/g, ' ');
  }

  function groupDocs(g) {
    if (!g) return [];
    if (Array.isArray(g.items) && g.items.length) return g.items;
    if (Array.isArray(g.docs) && g.docs.length) return g.docs;
    return [];
  }

  function groupForKey(patientKey) {
    const want = normKey(patientKey);
    let groups = [];
    try {
      if (typeof global.getPacientesAgrupados === 'function') groups = global.getPacientesAgrupados() || [];
      else if (typeof global.getPacientesAgrupadosFiltrados === 'function') groups = global.getPacientesAgrupadosFiltrados() || [];
    } catch (e) {}
    const found = groups.find(g => normKey(g.key) === want || normKey(g.nombre) === want) || null;
    if (!found) return null;
    const items = groupDocs(found);
    return Object.assign({}, found, { items: items, docs: items });
  }

  /** ¿Hubo atención previa en la unidad? */
  function infoPreviaAtencion(patientKey) {
    const g = groupForKey(patientKey);
    if (!g || !groupDocs(g).length) {
      return { tienePrevia: false, n: 0, ultima: null, texto: 'Sin atención previa en esta unidad' };
    }
    const latest = groupDocs(g)[0];
    const fecha = latest.fecha || (latest.data && (latest.data.fecha_hc || latest.data.ne_fecha)) || '';
    const tipo = latest.tipo || 'Documento';
    return {
      tienePrevia: true,
      n: groupDocs(g).length,
      ultima: latest,
      texto: 'Previa atención: ' + groupDocs(g).length + ' doc(s) · último ' + (fecha || '') + ' (' + tipo + ')'
    };
  }

  /**
   * Nueva HC / evolución / interconsulta del mismo paciente (mismo formato base).
   * Conserva ficha + médico en sesión + hora.
   */
  async function nuevaAtencionMismoPaciente(patientKey, tipo) {
    tipo = tipo || 'hc';
    if (typeof global.esPcRecepcion === 'function' && global.esPcRecepcion()) {
      toast('No disponible en recepción');
      return;
    }
    const g = groupForKey(patientKey);
    if (!g || !groupDocs(g).length) {
      toast('No hay datos previos de ese paciente');
      return;
    }
    const latest = groupDocs(g)[0];
    // Cargar ficha del último expediente como base
    try {
      if (typeof global.abrirDocumentoPaciente === 'function') {
        global.abrirDocumentoPaciente(latest.id, false);
      } else if (typeof global.cargarItemHistorial === 'function') {
        global.cargarItemHistorial(latest.id);
      }
    } catch (e) {
      console.warn(e);
    }

    const keep = typeof global.getFormData === 'function' ? global.getFormData() : (latest.data || {});
    const nombre = (keep.nombre || g.nombre || '').trim();

    try {
      if (typeof global.reiniciarSinConfirm === 'function') {
        global._autosavePaused = true;
        global.reiniciarSinConfirm();
        global._autosavePaused = false;
      }
    } catch (e) {}

    const primaryDx = typeof global.getPatientPrimaryDiagnosis === 'function'
      ? global.getPatientPrimaryDiagnosis(g)
      : (latest.dx || keep.dx || '');
    const restore = {
      apellido_paterno: keep.apellido_paterno || '',
      apellido_materno: keep.apellido_materno || '',
      nombres: keep.nombres || '',
      fnac: keep.fnac || '',
      edad: keep.edad || '',
      genero: keep.genero || '',
      tel: keep.tel || '',
      direccion: keep.direccion || '',
      correo: keep.correo || '',
      expediente: keep.expediente || keep.aseguradora || '',
      folio: keep.folio || latest.folio || '',
      curp: keep.curp || '',
      alergias_lista: keep.alergias_lista || '',
      nombre: nombre,
      ...(tipo === 'evol' ? { ne_dx: primaryDx } : {}),
      ...(tipo === 'interconsulta' ? { ic_diagnostico: primaryDx } : {}),
      ...(tipo === 'receta' ? { rx_diagnostico: primaryDx } : {}),
      ...(tipo === 'lab' ? { lab_dx: primaryDx } : {}),
      ...(tipo === 'imagen' ? { img_dx: primaryDx } : {})
    };
    // médico sesión
    try {
      const med = typeof global.getMedicoSesion === 'function' ? global.getMedicoSesion() : {};
      Object.assign(restore, {
        med_nombre: med.med_nombre || keep.med_nombre || '',
        med_cedula: med.med_cedula || keep.med_cedula || '',
        med_caracter: med.med_caracter || keep.med_caracter || '',
        med_firma: med.med_firma || keep.med_firma || '',
        med_estab: med.med_estab || keep.med_estab || '',
        med_dom: med.med_dom || keep.med_dom || ''
      });
    } catch (e) {}

    if (typeof global.setFormData === 'function') global.setFormData(restore);
    global.currentDocHistorialId = null;
    global.selectedPatientKey = g.key || patientKey;
    const modeOk = (tipo === 'evol' || tipo === 'interconsulta' || tipo === 'hc_ped' || tipo === 'hc_rn' || tipo === 'receta' || tipo === 'lab' || tipo === 'imagen') ? tipo : 'hc';
    if (tipo === 'interconsulta' && typeof global.snapshotClinicoParaInterconsulta === 'function') {
      try { global.snapshotClinicoParaInterconsulta(keep); } catch (e) {}
    }
    if (typeof global.setDocMode === 'function') global.setDocMode(modeOk, true);
    if (typeof global.precargarDatosNota === 'function') {
      global.precargarDatosNota(modeOk, {
        forceTime: true,
        forceMed: true,
        forceIcResumen: tipo === 'interconsulta'
      });
    }
    if (tipo === 'interconsulta' && typeof global.prellenarResumenInterconsulta === 'function') {
      try { global.prellenarResumenInterconsulta({ force: true }); } catch (e) {}
    }
    if (typeof global.setFormReadonly === 'function') global.setFormReadonly(false);
    if (typeof global.setAppView === 'function') global.setAppView('documento');
    if (typeof global.resetUndoHistory === 'function') global.resetUndoHistory();
    if (typeof global.refreshPatientPanel === 'function') global.refreshPatientPanel();

    const labels = {
      hc: 'Historia clínica',
      hc_ped: 'HC pediátrica',
      hc_rn: 'HC recién nacido',
      evol: 'Nota de evolución',
      interconsulta: 'Interconsulta',
      receta: 'Receta médica',
      lab: 'Solicitud de laboratorio',
      imagen: 'Solicitud de imagenología'
    };
    toast('Nueva ' + (labels[tipo] || 'HC') + ' · ' + nombre + ' (ficha precargada)');
  }

  // ---------- IA discreta de redacción ----------
  let _langDraft = { original: '', suggested: '', target: null };

  function improveTextLocal(text) {
    let t = String(text || '').trim();
    if (!t) return t;
    // Espacios y puntuación
    t = t.replace(/\s+/g, ' ');
    t = t.replace(/\s+([,.;:!?])/g, '$1');
    t = t.replace(/([,.;:!?])([^\s])/g, '$1 $2');
    // Redundancias frecuentes
    const pairs = [
      [/\bpaciente paciente\b/gi, 'paciente'],
      [/\bse se\b/gi, 'se'],
      [/\bde de\b/gi, 'de'],
      [/\ba a\b/gi, 'a'],
      [/\ben en\b/gi, 'en'],
      [/\bpor por\b/gi, 'por'],
      [/\bque que\b/gi, 'que'],
      [/\bpara para\b/gi, 'para'],
      [/\by y\b/gi, 'y'],
      [/\bno no\b/gi, 'no'],
      [/\bcomo como\b/gi, 'como'],
      [/\bactualmente en la actualidad\b/gi, 'actualmente'],
      [/\bsubir hacia arriba\b/gi, 'ascender'],
      [/\bbajar hacia abajo\b/gi, 'descender'],
      [/\bsalir hacia afuera\b/gi, 'salir'],
      [/\bentrar hacia adentro\b/gi, 'entrar'],
      [/\bpreviamente antes\b/gi, 'previamente'],
      [/\bposteriormente después\b/gi, 'posteriormente'],
      [/\brefiere refiere\b/gi, 'refiere'],
      [/\bniega niega\b/gi, 'niega']
    ];
    pairs.forEach(([re, rep]) => { t = t.replace(re, rep); });
    // Términos clínicos más precisos (conservadores)
    const terms = [
      [/\bdolor de cabeza\b/gi, 'cefalea'],
      [/\bdolor de pecho\b/gi, 'dolor torácico'],
      [/\bfalta de aire\b/gi, 'disnea'],
      [/\bnauseas\b/gi, 'náuseas'],
      [/\bvomito\b/gi, 'vómito'],
      [/\bdificultad para respirar\b/gi, 'disnea'],
      [/\bpresion alta\b/gi, 'hipertensión arterial'],
      [/\bazucar alta\b/gi, 'hiperglucemia'],
      [/\bazúcar alta\b/gi, 'hiperglucemia'],
      [/\btemperatura alta\b/gi, 'hipertermia / fiebre'],
      [/\bse ve mal\b/gi, 'con afectación del estado general'],
      [/\bestable estable\b/gi, 'estable']
    ];
    terms.forEach(([re, rep]) => { t = t.replace(re, rep); });
    // Mayúscula inicial
    t = t.replace(/(^|[.!?]\s+)([a-záéíóúñ])/g, (m, p1, p2) => p1 + p2.toUpperCase());
    if (t && !/[.!?…]$/.test(t)) t += '.';
    return t.replace(/\s+/g, ' ').trim();
  }

  async function mejorarRedaccionDiscreta(sourceEl) {
    const el = sourceEl || document.activeElement;
    const isText = el && (el.tagName === 'TEXTAREA' || (el.tagName === 'INPUT' && el.type === 'text'));
    const isRich = el && (el.isContentEditable || el.getAttribute && el.getAttribute('contenteditable') === 'true');
    let text = '';
    let target = el;

    function fieldText(node) {
      if (!node) return '';
      if (node.isContentEditable || (node.getAttribute && node.getAttribute('contenteditable') === 'true')) {
        return String(node.innerText || node.textContent || '').trim();
      }
      return String(node.value || '').trim();
    }

    if (isRich && fieldText(el).length >= 12) {
      text = fieldText(el);
    } else if (isText && !el.readOnly && !el.disabled && el.value && el.value.trim().length >= 12) {
      text = el.value.trim();
    } else {
      // Preferir resumen dual o el panel documental activo visible
      const activePanel = document.querySelector('#print-area .doc-panel:not([hidden])') || document.getElementById('print-area') || document;
      const candidates = [
        document.getElementById('rm_editor'),
        activePanel.querySelector('[name="padecimiento"]'),
        activePanel.querySelector('[name="motivo"]'),
        activePanel.querySelector('[name="ne_evolucion"]'),
        activePanel.querySelector('[name="ic_resumen_clinico"]'),
        activePanel.querySelector('[name="lab_indicaciones"]'),
        activePanel.querySelector('[name="img_indicaciones"]'),
        activePanel.querySelector('[name="plan"]'),
        activePanel.querySelector('[name="plan_t"]'),
        activePanel.querySelector('[name="dx"]')
      ].filter(Boolean);
      target = candidates.find(c => fieldText(c).length >= 12) || candidates[0];
      text = fieldText(target);
    }

    if (!text || text.length < 8) {
      toast('Escriba un párrafo clínico (mín. unas palabras) para mejorar la redacción');
      return;
    }

    let suggested = improveTextLocal(text);

    // Opcional: endpoint remoto (misma config del sandbox / resumen)
    try {
      const endpoint = localStorage.getItem('hc_ai_endpoint') || sessionStorage.getItem('ai_preview_endpoint') || '';
      const key = localStorage.getItem('hc_ai_key') || sessionStorage.getItem('ai_preview_key') || '';
      if (endpoint && key && navigator.onLine) {
        const model = localStorage.getItem('hc_ai_model') || sessionStorage.getItem('ai_preview_model') || 'grok-4-1-fast-non-reasoning';
        const payload = {
          model,
          temperature: 0.2,
          messages: [
            {
              role: 'system',
              content:
                'Eres un revisor de redacción clínica en español de México. Mejora términos médicos, gramática y evita redundancias o cacofonías. ' +
                'NO inventes datos clínicos, diagnósticos ni cifras. Devuelve SOLO el texto mejorado, sin comillas ni comentarios.'
            },
            { role: 'user', content: text }
          ]
        };
        const res = await fetch(endpoint, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + key },
          body: JSON.stringify(payload)
        });
        if (res.ok) {
          const data = await res.json();
          const remote = data.choices?.[0]?.message?.content || data.content || data.text || '';
          if (remote && String(remote).trim().length > 10) suggested = String(remote).trim();
        }
      }
    } catch (e) {
      console.warn('[IA redacción] remoto no disponible, uso local', e);
    }

    if (suggested === text) {
      toast('La redacción ya se ve adecuada (sin cambios relevantes)');
      return;
    }

    _langDraft = { original: text, suggested: suggested, target: target };
    showLangPreviewModal(text, suggested);
  }

  let _langFocusCleanup = null;

  function showLangPreviewModal(original, suggested) {
    let modal = document.getElementById('lang_improve_modal');
    if (!modal) {
      modal = document.createElement('div');
      modal.id = 'lang_improve_modal';
      modal.className = 'cloud-modal-backdrop show';
      modal.setAttribute('role', 'dialog');
      modal.setAttribute('aria-modal', 'true');
      modal.setAttribute('aria-labelledby', 'lang_improve_title');
      modal.innerHTML =
        '<div class="cloud-modal" style="width:min(720px,96vw);max-height:90vh;overflow:auto;">' +
        '<h3 id="lang_improve_title" style="margin:0 0 8px;color:#1e3a8a;">Mejorar redacción (discreto)</h3>' +
        '<p style="margin:0 0 10px;font-size:12px;color:#64748b;line-height:1.4;">Revise la sugerencia. No se aplica hasta que acepte. No inventa datos clínicos.</p>' +
        '<div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;">' +
        '<div><label for="lang_orig" style="font-size:11px;font-weight:800;color:#64748b;">Original</label>' +
        '<textarea id="lang_orig" readonly style="width:100%;min-height:160px;padding:10px;border:1px solid #cbd5e1;border-radius:8px;font-size:13px;line-height:1.45;"></textarea></div>' +
        '<div><label for="lang_sug" style="font-size:11px;font-weight:800;color:#0369a1;">Sugerido</label>' +
        '<textarea id="lang_sug" style="width:100%;min-height:160px;padding:10px;border:1px solid #93c5fd;border-radius:8px;font-size:13px;line-height:1.45;background:#f0f9ff;"></textarea></div>' +
        '</div>' +
        '<div style="display:flex;gap:8px;justify-content:flex-end;margin-top:12px;flex-wrap:wrap;">' +
        '<button type="button" class="btn-ui muted" id="lang_discard">Descartar</button>' +
        '<button type="button" class="btn-ui primary" id="lang_accept">Aceptar sugerencia</button>' +
        '</div></div>';
      document.body.appendChild(modal);
      modal.addEventListener('click', (ev) => {
        if (ev.target === modal) discardLangImprove();
      });
      modal.addEventListener('keydown', (ev) => {
        if (ev.key === 'Escape') {
          ev.preventDefault();
          discardLangImprove();
        }
      });
    }
    modal.classList.add('show');
    modal.style.display = 'flex';
    modal.setAttribute('aria-hidden', 'false');
    const o = document.getElementById('lang_orig');
    const s = document.getElementById('lang_sug');
    if (o) o.value = original;
    if (s) s.value = suggested;
    const acc = document.getElementById('lang_accept');
    const disc = document.getElementById('lang_discard');
    if (acc) acc.onclick = acceptLangImprove;
    if (disc) disc.onclick = discardLangImprove;
    if (_langFocusCleanup) { try { _langFocusCleanup(); } catch (e) {} }
    if (global.AcheQuality && typeof global.AcheQuality.trapFocus === 'function') {
      _langFocusCleanup = global.AcheQuality.trapFocus(modal);
    } else if (acc) {
      setTimeout(function () { try { acc.focus(); } catch (e) {} }, 30);
    }
  }

  function acceptLangImprove() {
    const s = document.getElementById('lang_sug');
    const text = s ? s.value : _langDraft.suggested;
    const target = _langDraft.target;
    if (target && text) {
      if (target.isContentEditable || (target.getAttribute && target.getAttribute('contenteditable') === 'true')) {
        if (typeof global.setResumenEditorText === 'function' && target.id === 'rm_editor') {
          global.setResumenEditorText(text);
        } else {
          target.innerText = text;
          target.dispatchEvent(new Event('input', { bubbles: true }));
        }
      } else {
        target.value = text;
        target.dispatchEvent(new Event('input', { bubbles: true }));
        target.dispatchEvent(new Event('change', { bubbles: true }));
        if (target.id === 'rm_editor' && typeof global.setResumenEditorText === 'function') {
          global.setResumenEditorText(text);
        }
      }
      toast('Redacción actualizada');
    }
    discardLangImprove();
  }

  function discardLangImprove() {
    const modal = document.getElementById('lang_improve_modal');
    if (modal) {
      modal.classList.remove('show');
      modal.style.display = 'none';
      modal.setAttribute('aria-hidden', 'true');
    }
    if (_langFocusCleanup) {
      try { _langFocusCleanup(); } catch (e) {}
      _langFocusCleanup = null;
    }
    _langDraft = { original: '', suggested: '', target: null };
  }

  // Guardado con mensaje claro
  function installSaveFeedback() {
    if (typeof global.guardarYSincronizarNube !== 'function' || global.guardarYSincronizarNube._cfPatched) return;
    const orig = global.guardarYSincronizarNube;
    global.guardarYSincronizarNube = async function (opts) {
      opts = opts || {};
      const res = await orig.apply(this, arguments);
      if (!opts.silent && res) {
        if (res.ok) {
          // orig already toasts; reinforce short status
          try {
            if (typeof global.setAutosaveStatus === 'function') {
              global.setAutosaveStatus('Guardado · ' + new Date().toLocaleTimeString('es-MX', { hour: '2-digit', minute: '2-digit' }), 'saved');
            }
          } catch (e) {}
        }
      }
      return res;
    };
    global.guardarYSincronizarNube._cfPatched = true;
  }

  function boot() {
    installSaveFeedback();
    // Atajo de redacción: lo maneja el mapa de comandos asignables (default Ctrl+Shift+L).
    // Fallback solo si el sistema de atajos aún no cargó.
    window.addEventListener('keydown', (ev) => {
      if (typeof global.getCommandShortcut === 'function') return;
      if ((ev.ctrlKey || ev.metaKey) && ev.shiftKey && (ev.key === 'L' || ev.key === 'l')) {
        ev.preventDefault();
        mejorarRedaccionDiscreta();
      }
    });
  }

  global.nuevaAtencionMismoPaciente = nuevaAtencionMismoPaciente;
  global.infoPreviaAtencion = infoPreviaAtencion;
  global.mejorarRedaccionDiscreta = mejorarRedaccionDiscreta;
  global.acceptLangImprove = acceptLangImprove;
  global.discardLangImprove = discardLangImprove;

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => setTimeout(boot, 100));
  } else {
    setTimeout(boot, 100);
  }
})(typeof window !== 'undefined' ? window : globalThis);
