/**
 * Catálogo de médicos firmantes (Ache-Swift)
 * - Configuración: alta / edición / baja
 * - En cada HC: lista desplegable para elegir quién firma
 * Campos: nombre, cédula, universidad (opcional), carácter
 */
(function (global) {
  'use strict';

  const KEY = 'hc_medicos_catalog_v1';
  const LAST_KEY = 'hc_medico_firmante_last_v1';

  function getCatalogStorageKey() {
    if (typeof global.getAcheClinicContext === 'function') {
      try { return global.getAcheClinicContext().lsKey(KEY); } catch (e) {}
    }
    return KEY;
  }

  function getLastFirmanteStorageKey() {
    if (typeof global.getAcheClinicContext === 'function') {
      try { return global.getAcheClinicContext().lsKey(LAST_KEY); } catch (e) {}
    }
    return LAST_KEY;
  }

  function getCloudMedicosDocId() {
    if (typeof global.getAcheClinicContext === 'function') {
      try { return global.getAcheClinicContext().medicosDocId; } catch (e) {}
    }
    return 'hc_medicos_catalog';
  }

  function toast(msg) {
    if (typeof global.toast === 'function') global.toast(msg);
  }

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c];
    });
  }

  function uid() {
    return 'med_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 7);
  }

  let _listCacheKey = null;
  let _listCache = null;
  let _catalogSig = '';

  function computeCatalogSig(list) {
    if (!Array.isArray(list) || !list.length) return '0';
    return list.map(function (m) {
      return [m && m.id, m && m.nombre, m && m.cedula, m && m.activo !== false ? '1' : '0'].join('|');
    }).join('~');
  }

  function invalidateMedicosCache() {
    _listCacheKey = null;
    _listCache = null;
    _catalogSig = '';
  }

  if (typeof global.addEventListener === 'function') {
    global.addEventListener('storage', function (ev) {
      if (!ev || !ev.key || String(ev.key).indexOf(KEY) !== -1) {
        invalidateMedicosCache();
      }
    });
  }

  function loadList() {
    const storageKey = getCatalogStorageKey();
    if (_listCache !== null && _listCacheKey === storageKey) {
      return _listCache.map(function (m) { return Object.assign({}, m); });
    }
    try {
      const raw = localStorage.getItem(storageKey);
      const arr = raw ? JSON.parse(raw) : [];
      const clean = Array.isArray(arr) ? arr : [];
      _listCacheKey = storageKey;
      _listCache = clean;
      _catalogSig = computeCatalogSig(clean);
      return clean.map(function (m) { return Object.assign({}, m); });
    } catch (e) {
      return [];
    }
  }

  function saveList(list, opts) {
    opts = opts || {};
    const safeList = Array.isArray(list) ? list : [];
    const storageKey = getCatalogStorageKey();
    try {
      localStorage.setItem(storageKey, JSON.stringify(safeList));
      _listCacheKey = storageKey;
      _listCache = safeList.map(function (m) { return Object.assign({}, m); });
      _catalogSig = computeCatalogSig(_listCache);
    } catch (e) {
      toast('No se pudo guardar el catálogo de médicos');
      return false;
    }
    if (!opts.fromCloud) {
      try {
        if (typeof global.pushSharedSetting === 'function') {
          global.pushSharedSetting(getCloudMedicosDocId(), { list: safeList }).catch(function () {});
        }
      } catch (e) {}
    }
    return true;
  }

  function getMedicos(onlyActive) {
    const list = loadList();
    if (onlyActive === false) return list;
    return list.filter(function (m) { return m && m.activo !== false; });
  }

  function getById(id) {
    return loadList().find(function (m) { return String(m.id) === String(id); }) || null;
  }

  /** Lee datos del médico en sesión (perfil activo / prefill / formulario) */
  function readSesionMedico() {
    let nombre = '';
    let cedula = '';
    let caracter = '';
    let universidad = '';
    try {
      if (typeof global.getMedicoSesion === 'function') {
        const m = global.getMedicoSesion();
        nombre = (m.med_nombre || '').trim();
        cedula = (m.med_cedula || '').trim();
        caracter = (m.med_caracter || '').trim();
        universidad = (m.med_universidad || '').trim();
      }
    } catch (e) {}
    if (!nombre) {
      try {
        const pre = JSON.parse(localStorage.getItem('hc_nom004_defaults') || '{}');
        nombre = (pre.med_nombre || '').trim();
        cedula = cedula || (pre.med_cedula || '').trim();
        caracter = caracter || (pre.med_caracter || '').trim();
        universidad = universidad || (pre.med_universidad || '').trim();
      } catch (e2) {}
    }
    // Nombre de cuenta C4 como último recurso
    if (!nombre) {
      try {
        if (global.AcheSession && typeof global.AcheSession.getStatusSummary === 'function') {
          const s = global.AcheSession.getStatusSummary();
          if (s && s.currentUserName && s.currentUserName !== 'Usuario principal') {
            nombre = String(s.currentUserName).trim();
          }
        }
      } catch (e3) {}
    }
    return { nombre: nombre, cedula: cedula, caracter: caracter, universidad: universidad };
  }

  function seedFromSesionIfEmpty() {
    if (loadList().length) return;
    const s = readSesionMedico();
    if (s.nombre || s.cedula) {
      saveList([{
        id: uid(),
        nombre: s.nombre || '',
        cedula: s.cedula || '',
        universidad: s.universidad || '',
        caracter: s.caracter || '',
        activo: true,
        createdAt: new Date().toISOString(),
        fromSession: true
      }]);
    }
  }

  /**
   * Asegura que el médico de la sesión actual esté en el catálogo de firmantes.
   * Devuelve el id del médico (existente o recién creado).
   */
  function ensureSesionInCatalog() {
    const s = readSesionMedico();
    if (!s.nombre && !s.cedula) return null;
    const list = loadList();
    const norm = function (x) { return String(x || '').trim().toLowerCase().replace(/\s+/g, ' '); };
    let found = null;
    if (s.cedula) {
      found = list.find(function (m) { return norm(m.cedula) === norm(s.cedula); });
    }
    if (!found && s.nombre) {
      found = list.find(function (m) { return norm(m.nombre) === norm(s.nombre); });
    }
    if (found) {
      // Actualizar datos si la sesión trae cédula/uni y el catálogo está incompleto
      let dirty = false;
      if (s.cedula && !found.cedula) { found.cedula = s.cedula; dirty = true; }
      if (s.universidad && !found.universidad) { found.universidad = s.universidad; dirty = true; }
      if (dirty) {
        const i = list.findIndex(function (m) { return m.id === found.id; });
        if (i >= 0) {
          list[i] = found;
          saveList(list);
        }
      }
      return found.id;
    }
    // Solo agregar si hay al menos cédula o nombre completo razonable
    if (!s.nombre) return null;
    // Si no hay cédula, no forzar alta (el gestor exige cédula); usar placeholder solo al seed vacío
    if (!s.cedula) {
      // Buscar solo por nombre ya hecho; sin cédula no creamos duplicados frágiles
      return null;
    }
    const item = {
      id: uid(),
      nombre: s.nombre,
      cedula: s.cedula,
      universidad: s.universidad || '',
      caracter: s.caracter || '',
      activo: true,
      createdAt: new Date().toISOString(),
      fromSession: true
    };
    list.push(item);
    saveList(list);
    return item.id;
  }

  /** Id del firmante por defecto: médico en sesión → último usado → primero del catálogo */
  function resolveDefaultFirmanteId(opts) {
    opts = opts || {};
    const preferSession = opts.preferSession !== false;
    if (preferSession) {
      const sid = ensureSesionInCatalog();
      if (sid) return sid;
      // Match sin crear
      const s = readSesionMedico();
      const list = getMedicos(true);
      const norm = function (x) { return String(x || '').trim().toLowerCase().replace(/\s+/g, ' '); };
      if (s.cedula) {
        const byCed = list.find(function (m) { return norm(m.cedula) === norm(s.cedula); });
        if (byCed) return byCed.id;
      }
      if (s.nombre) {
        const byNom = list.find(function (m) { return norm(m.nombre) === norm(s.nombre); });
        if (byNom) return byNom.id;
      }
    }
    try {
      const last = localStorage.getItem(getLastFirmanteStorageKey());
      if (last && getById(last)) return last;
    } catch (e) {}
    const all = getMedicos(true);
    return all.length ? all[0].id : null;
  }

  function addMedico(data) {
    const nombre = String(data.nombre || '').trim();
    const cedula = String(data.cedula || '').trim();
    if (!nombre) {
      toast('Escriba el nombre del médico');
      return null;
    }
    if (!cedula) {
      toast('Escriba la cédula profesional');
      return null;
    }
    const list = loadList();
    const item = {
      id: uid(),
      nombre: nombre,
      cedula: cedula,
      universidad: String(data.universidad || '').trim(),
      caracter: String(data.caracter || '').trim(),
      activo: true,
      createdAt: new Date().toISOString()
    };
    list.push(item);
    saveList(list);
    toast('Médico agregado: ' + nombre);
    return item;
  }

  function updateMedico(id, data) {
    const list = loadList();
    const i = list.findIndex(function (m) { return String(m.id) === String(id); });
    if (i < 0) return false;
    const nombre = String(data.nombre != null ? data.nombre : list[i].nombre).trim();
    const cedula = String(data.cedula != null ? data.cedula : list[i].cedula).trim();
    if (!nombre || !cedula) {
      toast('Nombre y cédula son obligatorios');
      return false;
    }
    list[i] = Object.assign({}, list[i], {
      nombre: nombre,
      cedula: cedula,
      universidad: data.universidad != null ? String(data.universidad).trim() : list[i].universidad,
      caracter: data.caracter != null ? String(data.caracter).trim() : list[i].caracter,
      updatedAt: new Date().toISOString()
    });
    saveList(list);
    toast('Médico actualizado');
    return true;
  }

  function removeMedico(id) {
    const list = loadList().filter(function (m) { return String(m.id) !== String(id); });
    saveList(list);
    toast('Médico eliminado del catálogo');
    refreshAllSelectors();
    renderGestorLista();
  }

  function applyMedicoToPanel(panel, med, opts) {
    if (!panel || !med) return;
    opts = opts || {};
    const isHidden = panel.hasAttribute('hidden') || panel.style.display === 'none';
    const shouldEmit = opts.silent ? false : (!isHidden && opts.emitEvents !== false);
    function set(name, val) {
      const nextVal = val != null ? String(val) : '';
      panel.querySelectorAll('[name="' + name + '"]').forEach(function (el) {
        if (el.type === 'checkbox' || el.type === 'radio') return;
        if (el.value === nextVal) return;
        el.value = nextVal;
        if (shouldEmit) {
          el.dispatchEvent(new Event('input', { bubbles: true }));
          el.dispatchEvent(new Event('change', { bubbles: true }));
        }
      });
    }
    set('med_nombre', med.nombre || '');
    set('med_cedula', med.cedula || '');
    if (med.caracter) set('med_caracter', med.caracter);
    set('med_universidad', med.universidad || '');
    // La línea de firma queda limpia para firma manuscrita/rúbrica (el nombre ya figura arriba)
    if (opts.persistLast !== false && !opts.silent) {
      try { localStorage.setItem(getLastFirmanteStorageKey(), med.id); } catch (e) {}
    }
  }

  function applyMedicoById(id, panel) {
    const med = getById(id);
    if (!med) {
      toast('Médico no encontrado');
      return;
    }
    const p = panel || document.querySelector('#print-area .doc-panel:not([hidden])') || document.getElementById('print-area');
    applyMedicoToPanel(p, med, { silent: false, persistLast: true });
    // También rellenar en paneles ocultos/secundarios sin detonar cascadas de eventos
    document.querySelectorAll('#print-area .doc-panel').forEach(function (pl) {
      if (pl !== p) applyMedicoToPanel(pl, med, { silent: true, persistLast: false });
    });
    toast('Firmante: ' + med.nombre);
  }

  function buildSelectHtml(selectedId, cachedList) {
    const list = cachedList || getMedicos(true);
    let html = '<option value="">— Seleccione médico firmante —</option>';
    list.forEach(function (m) {
      const lab = (m.nombre || 'Médico') + (m.cedula ? ' · Céd. ' + m.cedula : '');
      html += '<option value="' + esc(m.id) + '"' +
        (selectedId && String(selectedId) === String(m.id) ? ' selected' : '') +
        '>' + esc(lab) + '</option>';
    });
    return html;
  }

  function injectSelectorIntoPanel(panel, activeList, sig) {
    if (!panel) return;
    const nameInput = panel.querySelector('[name="med_nombre"]');
    if (!nameInput) return;
    const list = activeList || getMedicos(true);
    const currentSig = sig != null ? sig : (_catalogSig || computeCatalogSig(list));
    if (panel.querySelector('.med-firmante-select, [name="med_firmante_id"]')) {
      const sel = panel.querySelector('[name="med_firmante_id"]');
      if (sel && (sel.dataset.medCatalogSig !== currentSig || sel.options.length <= 1)) {
        const cur = sel.value;
        sel.innerHTML = buildSelectHtml(cur, list);
        sel.dataset.medCatalogSig = currentSig;
        if (cur) sel.value = cur;
      }
      return;
    }

    const wrap = document.createElement('div');
    wrap.className = 'med-firmante-wrap field no-print';
    wrap.style.cssText = 'margin-bottom:10px;';
    wrap.innerHTML =
      '<label style="font-size:10px;font-weight:800;color:#1e3a8a;display:block;margin-bottom:4px;">' +
      'Médico / Médica que firma</label>' +
      '<select name="med_firmante_id" class="med-firmante-select" ' +
      'style="width:100%;padding:8px 10px;border:1.5px solid #93c5fd;border-radius:8px;font-size:12.5px;font-weight:700;color:#0f172a;background:#f0f9ff;box-sizing:border-box;">' +
      buildSelectHtml('', list) +
      '</select>' +
      '<div style="font-size:10px;color:#64748b;margin-top:4px;line-height:1.35;">' +
      'Catálogo en Configuración · Médicos firmantes</div>';

    // Insertar antes del input de nombre (o al inicio del contenedor padre)
    const parent = nameInput.closest('.firma-box > div') || nameInput.parentElement || panel;
    if (nameInput.parentElement === parent) {
      parent.insertBefore(wrap, nameInput.previousElementSibling && nameInput.previousElementSibling.tagName === 'LABEL'
        ? nameInput.previousElementSibling
        : nameInput);
    } else {
      parent.insertBefore(wrap, parent.firstChild);
    }

    // Campo universidad si no existe
    if (!panel.querySelector('[name="med_universidad"]')) {
      const uniLabel = document.createElement('label');
      uniLabel.style.cssText = 'font-size:10px;font-weight:700;display:block;margin-top:6px;';
      uniLabel.textContent = 'Universidad de egreso (opcional)';
      const uniInput = document.createElement('input');
      uniInput.name = 'med_universidad';
      uniInput.type = 'text';
      uniInput.placeholder = '';
      uniInput.style.cssText = nameInput.getAttribute('style') || 'width:100%;';
      const afterCed = panel.querySelector('[name="med_cedula"]');
      if (afterCed && afterCed.parentElement) {
        // insert after cédula block
        let ref = afterCed.nextSibling;
        afterCed.parentElement.insertBefore(uniLabel, ref);
        afterCed.parentElement.insertBefore(uniInput, uniLabel.nextSibling);
      } else {
        parent.appendChild(uniLabel);
        parent.appendChild(uniInput);
      }
    }

    const sel = wrap.querySelector('select');
    if (sel) {
      sel.dataset.medCatalogSig = currentSig;
      sel.addEventListener('change', function () {
        if (!sel.value) return;
        applyMedicoById(sel.value, panel);
      });
    }
  }

  function refreshAllSelectors(targetPanels) {
    const activeList = getMedicos(true);
    const sig = _catalogSig || computeCatalogSig(activeList);
    const panels = targetPanels && targetPanels.length
      ? targetPanels
      : document.querySelectorAll('#print-area .doc-panel');
    if (panels && panels.length) {
      panels.forEach(function (panel) {
        if (panel && panel.querySelector('[name="med_nombre"]')) {
          injectSelectorIntoPanel(panel, activeList, sig);
        }
      });
      return;
    }
    const pa = document.getElementById('print-area');
    if (pa && pa.querySelector('[name="med_nombre"]')) {
      injectSelectorIntoPanel(pa, activeList, sig);
    }
  }

  /**
   * Inyecta selectores y aplica firmante por defecto (médico en sesión).
   * opts.preferSession — prioriza sesión sobre último usado (default true)
   * opts.forceApply — rellena incluso si med_nombre ya tiene valor
   */
  function ensureInjected(opts) {
    opts = opts || {};
    seedFromSesionIfEmpty();
    const targetPanels = Array.isArray(opts.panels) && opts.panels.length ? opts.panels : null;
    try {
      const defId = resolveDefaultFirmanteId({ preferSession: opts.preferSession !== false });
      refreshAllSelectors(targetPanels);
      if (!defId) return;
      const activeList = getMedicos(true);
      const currentSig = _catalogSig || computeCatalogSig(activeList);
      const defMed = activeList.find(function (m) { return String(m.id) === String(defId); }) || getById(defId);
      const panels = targetPanels || document.querySelectorAll(
        '#print-area .doc-panel, #doc_hc, #doc_evol, #doc_interconsulta, #doc_hc_ped, #doc_hc_rn'
      );
      const seen = new Set();
      panels.forEach(function (panel) {
        if (!panel || seen.has(panel)) return;
        seen.add(panel);
        const nombre = panel.querySelector('[name="med_nombre"]');
        if (!nombre) return;
        const empty = !String(nombre.value || '').trim();
        if (!empty && !opts.forceApply) {
          // Solo alinear el select si hay match por nombre/cédula
          const sel = panel.querySelector('[name="med_firmante_id"]');
          if (sel && !sel.value) {
            const curNom = String(nombre.value || '').trim().toLowerCase();
            const curCed = String((panel.querySelector('[name="med_cedula"]') || {}).value || '').trim();
            const match = activeList.find(function (m) {
              return (curCed && m.cedula === curCed) ||
                (curNom && String(m.nombre || '').trim().toLowerCase() === curNom);
            });
            if (match) sel.value = match.id;
          }
          return;
        }
        const sel = panel.querySelector('[name="med_firmante_id"]');
        if (sel) {
          sel.value = defId;
          if (sel.value !== defId) {
            // id no en opciones (catálogo desactualizado): rellenar HTML y reintentar
            sel.innerHTML = buildSelectHtml(defId, activeList);
            sel.dataset.medCatalogSig = currentSig;
            sel.value = defId;
          }
          if (sel.value === defId && defMed) {
            applyMedicoToPanel(panel, defMed, { silent: true, persistLast: false });
          }
        } else if (defMed) {
          applyMedicoToPanel(panel, defMed, { silent: true, persistLast: false });
        }
      });
    } catch (e) {
      console.warn('[AcheMedicos] ensureInjected', e);
    }
  }

  /* ----- UI Config / Gestor ----- */
  function openGestor() {
    seedFromSesionIfEmpty();
    let bd = document.getElementById('medicos_gestor_backdrop');
    if (!bd) {
      bd = document.createElement('div');
      bd.id = 'medicos_gestor_backdrop';
      bd.className = 'cloud-modal-backdrop show';
      bd.setAttribute('role', 'dialog');
      bd.setAttribute('aria-modal', 'true');
      bd.setAttribute('aria-labelledby', 'medicos_gestor_title');
      bd.innerHTML =
        '<div class="cloud-modal" style="width:min(720px,96vw);max-height:90vh;overflow:auto;padding:18px;">' +
        '<div style="display:flex;justify-content:space-between;align-items:flex-start;gap:10px;border-bottom:2px solid #1F4E79;padding-bottom:10px;margin-bottom:12px;">' +
        '<div><h3 id="medicos_gestor_title" style="margin:0;color:#1F4E79;font-size:17px;font-weight:800;">Médicos firmantes</h3>' +
        '<p style="margin:4px 0 0;font-size:12px;color:#64748b;">Nombre, cédula y universidad (opcional). Luego elija en cada HC quién firma.</p></div>' +
        '<button type="button" class="btn-ui muted" id="medicos_gestor_close">Cerrar</button></div>' +
        '<div style="background:#f0f9ff;border:1px solid #bae6fd;border-radius:10px;padding:12px;margin-bottom:14px;">' +
        '<div style="font-weight:800;font-size:12px;color:#0369a1;margin-bottom:8px;">Agregar médico</div>' +
        '<div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;">' +
        '<div><label for="med_new_nombre" style="font-size:11px;font-weight:700;">Nombre completo *</label>' +
        '<input id="med_new_nombre" type="text" placeholder="" style="width:100%;padding:8px;border:1px solid #cbd5e1;border-radius:6px;box-sizing:border-box;"></div>' +
        '<div><label for="med_new_cedula" style="font-size:11px;font-weight:700;">Cédula profesional *</label>' +
        '<input id="med_new_cedula" type="text" placeholder="" style="width:100%;padding:8px;border:1px solid #cbd5e1;border-radius:6px;box-sizing:border-box;"></div>' +
        '<div><label for="med_new_uni" style="font-size:11px;font-weight:700;">Universidad de egreso</label>' +
        '<input id="med_new_uni" type="text" placeholder="" style="width:100%;padding:8px;border:1px solid #cbd5e1;border-radius:6px;box-sizing:border-box;"></div>' +
        '<div><label for="med_new_caracter" style="font-size:11px;font-weight:700;">Carácter / especialidad</label>' +
        '<input id="med_new_caracter" type="text" value="" placeholder="" style="width:100%;padding:8px;border:1px solid #cbd5e1;border-radius:6px;box-sizing:border-box;"></div>' +
        '</div>' +
        '<button type="button" class="btn-ui primary" id="med_new_save" style="margin-top:10px;font-weight:700;"><svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" style="vertical-align:middle;margin-right:4px;"><line x1="12" y1="5" x2="12" y2="19"></line><line x1="5" y1="12" x2="19" y2="12"></line></svg>Guardar médico</button>' +
        '</div>' +
        '<div id="medicos_lista_box"></div>' +
        '</div>';
      document.body.appendChild(bd);
      bd.addEventListener('click', function (ev) {
        if (ev.target === bd) closeGestor();
      });
      document.addEventListener('keydown', function (ev) {
        if (ev.key === 'Escape' && bd.classList.contains('show')) {
          ev.preventDefault();
          closeGestor();
        }
      });
      bd.querySelector('#medicos_gestor_close').onclick = closeGestor;
      bd.querySelector('#med_new_save').onclick = function () {
        const nomEl = document.getElementById('med_new_nombre');
        const cedEl = document.getElementById('med_new_cedula');
        const uniEl = document.getElementById('med_new_uni');
        const carEl = document.getElementById('med_new_caracter');
        const item = addMedico({
          nombre: nomEl ? nomEl.value : '',
          cedula: cedEl ? cedEl.value : '',
          universidad: uniEl ? uniEl.value : '',
          caracter: carEl ? carEl.value : ''
        });
        if (item) {
          if (nomEl) nomEl.value = '';
          if (cedEl) cedEl.value = '';
          if (uniEl) uniEl.value = '';
          renderGestorLista();
          refreshAllSelectors();
          refreshConfigSummary();
        }
      };
    }
    bd.classList.add('show');
    bd.style.display = 'flex';
    bd.removeAttribute('hidden');
    renderGestorLista();
  }

  function closeGestor() {
    const bd = document.getElementById('medicos_gestor_backdrop');
    if (!bd) return;
    bd.classList.remove('show');
    bd.style.display = 'none';
    bd.setAttribute('hidden', '');
  }

  function renderGestorLista() {
    const box = document.getElementById('medicos_lista_box');
    if (!box) return;
    const list = loadList();
    if (!list.length) {
      box.innerHTML = '<p style="color:#64748b;font-size:13px;">Aún no hay médicos. Agregue el primero arriba.</p>';
      return;
    }
    let html = '<div style="font-weight:800;font-size:12px;color:#334155;margin-bottom:8px;">Registrados (' + list.length + ')</div>';
    list.forEach(function (m) {
      html +=
        '<div style="border:1px solid #e2e8f0;border-radius:10px;padding:10px 12px;margin-bottom:8px;background:#fff;" data-med-id="' + esc(m.id) + '">' +
        '<div style="font-weight:800;color:#1e3a8a;">' + esc(m.nombre) + '</div>' +
        '<div style="font-size:12px;color:#475569;margin-top:2px;">Cédula: <b>' + esc(m.cedula) + '</b>' +
        (m.universidad ? ' · ' + esc(m.universidad) : '') +
        (m.caracter ? ' · ' + esc(m.caracter) : '') + '</div>' +
        '<div style="display:flex;gap:6px;margin-top:8px;flex-wrap:wrap;">' +
        '<button type="button" class="btn-ui soft-blue" data-act="edit" data-id="' + esc(m.id) + '" style="font-size:11px;padding:4px 10px;">Editar</button>' +
        '<button type="button" class="btn-ui muted" data-act="del" data-id="' + esc(m.id) + '" style="font-size:11px;padding:4px 10px;color:#b91c1c;">Eliminar</button>' +
        '</div></div>';
    });
    box.innerHTML = html;
    box.querySelectorAll('button[data-act]').forEach(function (btn) {
      btn.onclick = function () {
        const id = btn.getAttribute('data-id');
        const act = btn.getAttribute('data-act');
        if (act === 'del') {
          if (confirm('¿Eliminar este médico del catálogo?')) removeMedico(id);
        } else if (act === 'edit') {
          const m = getById(id);
          if (!m) return;
          const nombre = prompt('Nombre completo:', m.nombre);
          if (nombre == null) return;
          const cedula = prompt('Cédula profesional:', m.cedula);
          if (cedula == null) return;
          const uni = prompt('Universidad de egreso (opcional):', m.universidad || '');
          if (uni == null) return;
          const car = prompt('Carácter / especialidad:', m.caracter || '');
          if (car == null) return;
          updateMedico(id, { nombre: nombre, cedula: cedula, universidad: uni, caracter: car });
          renderGestorLista();
          refreshAllSelectors();
          refreshConfigSummary();
        }
      };
    });
  }

  function refreshConfigSummary() {
    const el = document.getElementById('cfg_medicos_count');
    if (!el) return;
    const n = getMedicos(true).length;
    el.textContent = n
      ? (n + ' médico(s) en catálogo · disponibles al firmar HC')
      : 'Sin médicos aún. Agregue al menos uno.';
  }

  // Cloud pull hook
  function applyCloudList(list) {
    if (!Array.isArray(list)) return;
    saveList(list, { fromCloud: true });
    refreshAllSelectors();
    refreshConfigSummary();
  }

  function reloadForActiveClinic() {
    invalidateMedicosCache();
    refreshAllSelectors();
    refreshConfigSummary();
  }

  global.AcheMedicos = {
    KEY: KEY,
    getMedicos: getMedicos,
    getById: getById,
    addMedico: addMedico,
    updateMedico: updateMedico,
    removeMedico: removeMedico,
    applyMedicoById: applyMedicoById,
    openGestor: openGestor,
    closeGestor: closeGestor,
    ensureInjected: ensureInjected,
    ensureSesionInCatalog: ensureSesionInCatalog,
    resolveDefaultFirmanteId: resolveDefaultFirmanteId,
    refreshAllSelectors: refreshAllSelectors,
    refreshConfigSummary: refreshConfigSummary,
    applyCloudList: applyCloudList,
    reloadForActiveClinic: reloadForActiveClinic,
    seedFromSesionIfEmpty: seedFromSesionIfEmpty
  };

  global.abrirGestorMedicos = openGestor;
  global.cerrarGestorMedicos = closeGestor;

  function boot() {
    try {
      seedFromSesionIfEmpty();
      ensureInjected({ preferSession: true });
      refreshConfigSummary();
    } catch (e) {
      console.warn('[AcheMedicos]', e);
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', function () { setTimeout(boot, 80); });
  } else {
    setTimeout(boot, 80);
  }
})(typeof window !== 'undefined' ? window : globalThis);
