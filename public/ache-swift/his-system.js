/**
 * Ache-Swift HIS Layer — Historia Clínica (tipo sistema hospitalario)
 * Offline-first, versionado, episodios, roles, auditoría, cola de trabajo.
 * Se apoya en localStorage + hooks sobre funciones existentes de index.html.
 */
(function (global) {
  'use strict';

  const HIS = {
    VERSION: '1.0.0',
    KEYS: {
      episodios: 'hc_his_episodios_v1',
      audit: 'hc_his_audit_v1',
      role: 'hc_his_role_v1',
      macros: 'hc_his_macros_v1',
      outbox: 'hc_his_outbox_v1',
      metrics: 'hc_his_metrics_v1',
      prefs: 'hc_his_prefs_v1',
      alergias: 'hc_his_alergias_v1', // patientKey -> string[]
      meds: 'hc_his_meds_v1'
    },
    ESTADOS: ['borrador', 'confirmado', 'revision', 'firmado', 'publicado', 'impreso'],
    ESTADOS_LABEL: {
      borrador: 'Borrador',
      confirmado: 'Confirmado',
      revision: 'En revisión',
      firmado: 'Firmado',
      publicado: 'Publicado',
      impreso: 'Impreso'
    },
    ROLES: ['medico', 'recepcion', 'admin', 'lectura'],
    SERVICIOS: [
      { id: 'consulta', label: 'Consulta externa' },
      { id: 'urgencias', label: 'Urgencias' },
      { id: 'hospitalizacion', label: 'Hospitalización' },
      { id: 'cirugia', label: 'Cirugía' },
      { id: 'pediatria', label: 'Pediatría' }
    ]
  };

  /* ========== Storage helpers (aislados por clínica/institución activa + caché en memoria) ========== */
  const CLINIC_SCOPED_HIS_KEYS = {
    hc_his_episodios_v1: true,
    hc_his_audit_v1: true,
    hc_his_outbox_v1: true,
    hc_his_metrics_v1: true,
    hc_his_alergias_v1: true,
    hc_his_meds_v1: true,
    hc_historial: true
  };
  const _memCache = Object.create(null); // resolvedKey -> { val, raw }
  const _deferredWrites = Object.create(null); // resolvedKey -> { val, timer }
  let _roleCache = null;
  let _actorCache = null;
  let _actorRawCache = null;

  function resolveHisStorageKey(key) {
    if (CLINIC_SCOPED_HIS_KEYS[key] && typeof global.getAcheClinicContext === 'function') {
      try {
        return global.getAcheClinicContext().lsKey(key);
      } catch (e) {}
    }
    return key;
  }

  function cloneTop(val) {
    if (Array.isArray(val)) return val.slice();
    if (val && typeof val === 'object') return Object.assign({}, val);
    return val;
  }

  function invalidateMemKey(rk) {
    if (!rk) {
      for (const k in _memCache) delete _memCache[k];
      _roleCache = null;
      _actorCache = null;
      return;
    }
    delete _memCache[rk];
    if (rk === HIS.KEYS.role) _roleCache = null;
    if (rk === 'hc_nom004_defaults') _actorCache = null;
  }

  if (typeof global !== 'undefined' && typeof global.addEventListener === 'function') {
    global.addEventListener('storage', (e) => {
      if (!e || !e.key) {
        invalidateMemKey(null);
      } else {
        invalidateMemKey(e.key);
      }
    });
  }

  function lsGet(key, fallback, opts) {
    const rk = resolveHisStorageKey(key);
    const noClone = opts && opts.noClone === true;
    const hit = _memCache[rk];
    if (hit !== undefined) {
      if (hit.val === undefined) return fallback;
      return noClone ? hit.val : cloneTop(hit.val);
    }
    try {
      const raw = localStorage.getItem(rk);
      if (raw == null || raw === '') {
        _memCache[rk] = { val: undefined, raw: '' };
        return fallback;
      }
      const parsed = JSON.parse(raw);
      _memCache[rk] = { val: parsed, raw: raw };
      return noClone ? parsed : cloneTop(parsed);
    } catch (e) {
      return fallback;
    }
  }

  function lsSet(key, val) {
    const rk = resolveHisStorageKey(key);
    if (_deferredWrites[rk]) {
      clearTimeout(_deferredWrites[rk].timer);
      delete _deferredWrites[rk];
    }
    try {
      const str = JSON.stringify(val);
      const prev = _memCache[rk];
      if (prev && prev.raw === str) {
        prev.val = cloneTop(val);
        return true;
      }
      localStorage.setItem(rk, str);
      _memCache[rk] = { val: cloneTop(val), raw: str };
      return true;
    } catch (e) {
      console.warn('[HIS] storage', e);
      return false;
    }
  }

  function lsSetDeferred(key, val, delayMs) {
    const rk = resolveHisStorageKey(key);
    const snapshot = cloneTop(val);
    _memCache[rk] = { val: snapshot, raw: null };
    const prev = _deferredWrites[rk];
    if (prev && prev.timer) clearTimeout(prev.timer);
    const entry = {
      val: snapshot,
      timer: setTimeout(() => {
        delete _deferredWrites[rk];
        try {
          const str = JSON.stringify(entry.val);
          const cur = _memCache[rk];
          if (cur && cur.raw === str) return;
          localStorage.setItem(rk, str);
          _memCache[rk] = { val: entry.val, raw: str };
        } catch (e) {
          console.warn('[HIS] storage deferred', e);
        }
      }, delayMs || 450)
    };
    _deferredWrites[rk] = entry;
    return true;
  }

  function flushDeferredWrites() {
    for (const rk in _deferredWrites) {
      const entry = _deferredWrites[rk];
      if (!entry) continue;
      clearTimeout(entry.timer);
      delete _deferredWrites[rk];
      try {
        const str = JSON.stringify(entry.val);
        const cur = _memCache[rk];
        if (cur && cur.raw === str) continue;
        localStorage.setItem(rk, str);
        _memCache[rk] = { val: entry.val, raw: str };
      } catch (e) {}
    }
  }

  function audit(action, detail) {
    try {
      const log = lsGet(HIS.KEYS.audit, []);
      log.unshift({
        t: new Date().toISOString(),
        action: String(action || ''),
        detail: detail || {},
        role: getRole(),
        user: getActorName()
      });
      if (log.length > 500) log.length = 500;
      lsSetDeferred(HIS.KEYS.audit, log, 500);
    } catch (e) {}
  }

  function bumpMetric(name, n) {
    try {
      const m = lsGet(HIS.KEYS.metrics, {});
      m[name] = (m[name] || 0) + (n == null ? 1 : n);
      m._updated = Date.now();
      lsSetDeferred(HIS.KEYS.metrics, m, 500);
    } catch (e) {}
  }

  function getRole() {
    if (_roleCache !== null) return _roleCache;
    try {
      _roleCache = localStorage.getItem(HIS.KEYS.role) || 'medico';
      return _roleCache;
    } catch (e) {
      return 'medico';
    }
  }
  function setRole(role) {
    const r = HIS.ROLES.includes(role) ? role : 'medico';
    _roleCache = r;
    try { localStorage.setItem(HIS.KEYS.role, r); } catch (e) {}
    applyRoleToBody();
    audit('role_change', { role: r });
    toastHis('Rol: ' + r);
    refreshHisChrome();
  }
  function applyRoleToBody() {
    const r = getRole();
    document.body.classList.remove('his-role-medico', 'his-role-recepcion', 'his-role-admin', 'his-role-lectura', 'rol-recepcion');
    document.body.classList.add('his-role-' + r);
    // Compat con UI antigua de recepción
    if (r === 'recepcion') document.body.classList.add('rol-recepcion');
  }
  function canEdit() {
    const r = getRole();
    return r === 'medico' || r === 'admin';
  }
  function canAdmin() {
    return getRole() === 'admin' || getRole() === 'medico';
  }
  function getActorName() {
    try {
      const raw = localStorage.getItem('hc_nom004_defaults') || '';
      if (_actorCache !== null && raw === _actorRawCache) return _actorCache;
      const pre = raw ? JSON.parse(raw) : {};
      _actorRawCache = raw;
      _actorCache = (pre.med_nombre || 'Usuario HC').trim();
      return _actorCache;
    } catch (e) {
      return 'Usuario HC';
    }
  }

  function toastHis(msg) {
    if (typeof global.toast === 'function') global.toast(msg);
  }

  /* ========== Episodios ========== */
  function getEpisodios() {
    return lsGet(HIS.KEYS.episodios, []);
  }
  function saveEpisodios(list) {
    lsSet(HIS.KEYS.episodios, list);
  }
  function ensureEpisodioForPatient(patientKey, opts) {
    opts = opts || {};
    if (!patientKey) return null;
    let list = getEpisodios();
    let open = list.find(e => e.patientKey === patientKey && e.estado === 'abierto');
    if (open) return open;
    open = {
      id: 'ep_' + Date.now(),
      patientKey: patientKey,
      servicio: opts.servicio || 'consulta',
      estado: 'abierto',
      abiertoAt: new Date().toISOString(),
      cerradoAt: null,
      medico: getActorName(),
      label: opts.label || ('Episodio ' + new Date().toLocaleDateString('es-MX'))
    };
    list.unshift(open);
    if (list.length > 400) list = list.slice(0, 400);
    saveEpisodios(list);
    audit('episodio_abierto', { id: open.id, patientKey });
    return open;
  }
  function cerrarEpisodio(epId) {
    const list = getEpisodios();
    const idx = list.findIndex(e => e && e.id === epId);
    if (idx < 0) return false;
    list[idx] = Object.assign({}, list[idx], {
      estado: 'cerrado',
      cerradoAt: new Date().toISOString()
    });
    saveEpisodios(list);
    audit('episodio_cerrado', { id: epId });
    return true;
  }

  /* ========== Document meta on historial entries ========== */
  function normalizeDocMeta(entry, opts) {
    if (!entry) return entry;
    const ensureEp = Boolean(opts && opts.ensureEpisodio === true);
    if (!entry.estado || !HIS.ESTADOS.includes(entry.estado)) {
      entry.estado = entry.creacionConfirmada === true ? 'confirmado' : 'borrador';
    }
    if (entry.version == null) entry.version = 1;
    if (!Array.isArray(entry.versions)) entry.versions = [];
    if (ensureEp && !entry.episodioId && entry.patientKey) {
      const ep = ensureEpisodioForPatient(entry.patientKey, { servicio: entry.servicio });
      if (ep) entry.episodioId = ep.id;
    }
    if (entry.locked == null) entry.locked = entry.estado === 'firmado' || entry.estado === 'publicado' || entry.estado === 'impreso';
    if (!entry.servicio) entry.servicio = 'consulta';
    return entry;
  }

  function getHistorialSafe() {
    if (typeof global.getHistorial === 'function') return global.getHistorial() || [];
    return lsGet('hc_historial', []);
  }

  function writeHistorial(hist) {
    if (typeof global.setHistorialActivo === 'function') {
      global.setHistorialActivo(hist);
    } else {
      lsSet('hc_historial', hist);
    }
  }

  function findEntry(id, histOpt) {
    if (id == null || id === '') return null;
    const sid = String(id);
    const list = Array.isArray(histOpt) ? histOpt : getHistorialSafe();
    for (let i = 0; i < list.length; i++) {
      if (list[i] && String(list[i].id) === sid) return list[i];
    }
    return null;
  }

  function updateEntry(id, patch) {
    const hist = getHistorialSafe().slice();
    const sid = String(id);
    const i = hist.findIndex(h => h && String(h.id) === sid);
    if (i < 0) return null;
    hist[i] = Object.assign({}, hist[i], patch);
    normalizeDocMeta(hist[i], { ensureEpisodio: true });
    writeHistorial(hist);
    return hist[i];
  }

  /* ========== Alergias / meds por paciente ========== */
  function getPatientBag(mapKey, patientKey) {
    const map = lsGet(mapKey, {}, { noClone: true });
    const list = map && map[patientKey];
    return Array.isArray(list) ? list.slice() : [];
  }
  function setPatientBag(mapKey, patientKey, arr) {
    const nextArr = Array.isArray(arr) ? arr.slice() : [];
    const curMap = lsGet(mapKey, {}, { noClone: true });
    const prevArr = curMap && Array.isArray(curMap[patientKey]) ? curMap[patientKey] : null;
    if (prevArr && prevArr.length === nextArr.length) {
      let same = true;
      for (let i = 0; i < prevArr.length; i++) {
        if (prevArr[i] !== nextArr[i]) { same = false; break; }
      }
      if (same) return;
    }
    const map = Object.assign({}, curMap || {});
    map[patientKey] = nextArr;
    lsSet(mapKey, map);
  }

  /* ========== Completitud checklist (sin %) ========== */
  const CHECKLISTS = {
    hc: [
      { id: 'id', label: 'Identificación (nombre completo)', fields: ['apellido_paterno', 'nombres'] },
      { id: 'fnac_edad', label: 'Edad o fecha de nacimiento', fields: ['edad', 'fnac'], any: true },
      { id: 'motivo', label: 'Motivo de consulta / padecimiento', fields: ['motivo', 'padecimiento', 'pa_actual'], any: true },
      { id: 'dx', label: 'Diagnóstico', fields: ['dx', 'diagnostico'], any: true },
      { id: 'sv', label: 'Signos vitales (al menos TA o FC)', fields: ['pa', 'fc', 'fr', 'temp'], any: true },
      { id: 'plan', label: 'Plan / tratamiento', fields: ['plan_t', 'tratamiento', 'plan'], any: true },
      { id: 'med', label: 'Médico tratante', fields: ['med_nombre', 'med_cedula'], any: true }
    ],
    evol: [
      { id: 'id', label: 'Identificación', fields: ['apellido_paterno', 'nombres'] },
      { id: 'evol', label: 'Evolución', fields: ['ne_evolucion', 'evolucion'], any: true },
      { id: 'dx', label: 'Diagnóstico', fields: ['ne_dx', 'dx'], any: true },
      { id: 'tx', label: 'Tratamiento', fields: ['ne_tratamiento', 'tratamiento'], any: true }
    ],
    interconsulta: [
      { id: 'id', label: 'Identificación', fields: ['apellido_paterno', 'nombres'] },
      { id: 'serv', label: 'Servicio interconsultado', fields: ['ic_servicio_interconsultado'] },
      { id: 'dx', label: 'Diagnóstico', fields: ['ic_diagnostico', 'dx'], any: true },
      { id: 'resumen', label: 'Resumen clínico', fields: ['ic_resumen_clinico'], any: true }
    ]
  };

  function fieldFilled(name, data) {
    if (!data) return false;
    const v = data[name];
    if (v == null) return false;
    if (typeof v === 'boolean') return v;
    return String(v).trim() !== '';
  }

  function runChecklist(docKind, data) {
    const list = CHECKLISTS[docKind] || CHECKLISTS.hc;
    return list.map(item => {
      const ok = item.any
        ? item.fields.some(f => fieldFilled(f, data))
        : item.fields.every(f => fieldFilled(f, data));
      return { id: item.id, label: item.label, ok };
    });
  }

  function currentDocKind(dataOpt) {
    try {
      if (typeof global.docMode === 'string') {
        if (global.docMode === 'evol') return 'evol';
        if (global.docMode === 'interconsulta') return 'interconsulta';
        if (global.docMode === 'hc' || global.docMode === 'hc_ped' || global.docMode === 'hc_rn') return 'hc';
      }
      const data = dataOpt !== undefined ? (dataOpt || {}) : (typeof global.getFormData === 'function' ? global.getFormData() : {});
      if (data._doc_tipo === 'nota_evolucion') return 'evol';
      if (data._doc_tipo === 'interconsulta_medica') return 'interconsulta';
    } catch (e) {}
    return 'hc';
  }

  function allCriticalOk(checks) {
    return checks.every(c => c.ok);
  }

  /* ========== Estados / firma ========== */
  function setDocEstado(id, estado, opts) {
    opts = opts || {};
    if (!HIS.ESTADOS.includes(estado)) return null;
    const entry = findEntry(id);
    if (!entry) return null;

    if (entry.locked && entry.estado === 'firmado' && estado !== 'firmado' && !opts.forceAdmin) {
      if (getRole() !== 'admin') {
        toastHis('Documento firmado: solo admin puede reabrir');
        return null;
      }
    }

    const patch = { estado: estado };
    if (estado === 'firmado') {
      patch.locked = true;
      patch.firmadoAt = new Date().toISOString();
      patch.firmadoPor = getActorName();
      // snapshot version
      const ver = (entry.version || 1);
      const versions = Array.isArray(entry.versions) ? entry.versions.slice() : [];
      versions.push({
        version: ver,
        at: patch.firmadoAt,
        by: patch.firmadoPor,
        estado: 'firmado'
      });
      patch.versions = versions;
      patch.version = ver + 1;
    }
    if (estado === 'publicado' || estado === 'impreso') {
      patch.locked = true;
    }
    if (estado === 'borrador' && opts.forceAdmin) {
      patch.locked = false;
    }

    const updated = updateEntry(id, patch);
    audit('doc_estado', { id, estado, force: !!opts.forceAdmin });
    bumpMetric('estado_' + estado);
    refreshHisChrome();
    if (typeof global.refreshPatientPanel === 'function') global.refreshPatientPanel();
    return updated;
  }

  function firmarDocumentoActual() {
    if (!canEdit()) {
      toastHis('Su rol no permite firmar');
      return;
    }
    const id = global.currentDocHistorialId;
    if (!id) {
      toastHis('Guarde el documento antes de firmar');
      return;
    }
    const data = typeof global.getFormData === 'function' ? global.getFormData() : {};
    const checks = runChecklist(currentDocKind(), data);
    const missing = checks.filter(c => !c.ok);
    if (missing.length) {
      const msg = 'No se puede firmar. Faltan:\n• ' + missing.map(m => m.label).join('\n• ');
      alert(msg);
      renderChecklist(checks);
      return;
    }
    // Guardar snapshot de datos en versión
    try {
      if (typeof global.guardarYSincronizarNube === 'function') {
        global.guardarYSincronizarNube({ silent: true });
      } else if (typeof global.saveToHistorial === 'function') {
        global.saveToHistorial();
      }
    } catch (e) {}

    const entry = findEntry(id);
    if (entry && entry.data) {
      const versions = Array.isArray(entry.versions) ? entry.versions.slice() : [];
      // attach light snapshot reference
      if (versions.length) {
        versions[versions.length - 1].hasData = true;
      }
    }

    setDocEstado(id, 'firmado');
    if (typeof global.setFormReadonly === 'function') global.setFormReadonly(true);
    toastHis('Documento firmado y bloqueado');
    bumpMetric('firmas');
  }

  async function agregarNotaAclaratoria(docId, textoInicial) {
    const id = docId || global.currentDocHistorialId;
    if (!id) {
      toastHis('Seleccione un documento primero');
      return null;
    }
    const entry = findEntry(id);
    if (!entry) {
      toastHis('Documento no encontrado');
      return null;
    }
    let texto = textoInicial;
    if (!texto && typeof global.achePrompt === 'function') {
      texto = await global.achePrompt('Escriba el contenido de la nota aclaratoria que se anexará con fecha, hora y autor al documento firmado:', {
        title: 'Agregar Nota Aclaratoria',
        label: 'Nota aclaratoria',
        confirmText: 'Guardar Nota Aclaratoria',
        cancelText: 'Cancelar'
      });
    }
    if (!texto || !String(texto).trim()) return null;
    const addendum = {
      id: 'add_' + Date.now(),
      texto: String(texto).trim(),
      autor: getActorName(),
      fecha: new Date().toISOString()
    };
    const addenda = Array.isArray(entry.addenda) ? entry.addenda.slice() : [];
    addenda.push(addendum);
    const data = Object.assign({}, entry.data || {});
    const prevNotas = data.notas_aclaratorias ? String(data.notas_aclaratorias) + '\n\n' : '';
    data.notas_aclaratorias = prevNotas + '[' + new Date(addendum.fecha).toLocaleString('es-MX') + ' · ' + addendum.autor + '] ' + addendum.texto;
    const updated = updateEntry(id, { addenda, data });
    audit('doc_addendum', { id, autor: addendum.autor });
    try {
      if (typeof global.guardarYSincronizarNube === 'function') {
        global.guardarYSincronizarNube({ silent: true });
      }
    } catch (e) {}
    toastHis('Nota aclaratoria anexada al documento');
    refreshHisChrome();
    return updated;
  }

  async function reabrirDocumentoActual() {
    const id = global.currentDocHistorialId;
    if (!id) return;
    const entry = findEntry(id);
    if (!entry) return;
    const signedAtMs = entry.firmadoAt ? new Date(entry.firmadoAt).getTime() : 0;
    const elapsedMin = signedAtMs ? (Date.now() - signedAtMs) / 60000 : 999;

    if (elapsedMin <= 30 && (canEdit() || getRole() === 'admin')) {
      setDocEstado(id, 'borrador', { forceAdmin: true });
      if (typeof global.setFormReadonly === 'function') global.setFormReadonly(false);
      audit('doc_reopen_30m', { id, elapsedMin: Math.round(elapsedMin) });
      toastHis('Documento reabierto dentro de los primeros 30 minutos posteriores a la firma');
      return;
    }

    if (getRole() === 'admin') {
      const ok = typeof global.acheConfirm === 'function'
        ? await global.acheConfirm('Han transcurrido más de 30 minutos desde la firma. ¿Desea anexar una Nota Aclaratoria fechada en lugar de desbloquear el original?', {
            title: 'Documento firmado',
            confirmText: 'Agregar Nota Aclaratoria',
            cancelText: 'Reabrir como Administrador',
            tone: 'amber'
          })
        : true;
      if (ok) {
        await agregarNotaAclaratoria(id);
      } else {
        setDocEstado(id, 'borrador', { forceAdmin: true });
        if (typeof global.setFormReadonly === 'function') global.setFormReadonly(false);
        toastHis('Documento reabierto (administrador)');
      }
      return;
    }

    await agregarNotaAclaratoria(id);
  }

  /* ========== Work queue / pendientes ========== */
  function getMisPendientes(histOpt) {
    const actor = getActorName().toLowerCase();
    const actorPrefix = actor.slice(0, 12);
    const list = Array.isArray(histOpt) ? histOpt : getHistorialSafe();
    const out = [];
    for (let i = 0; i < list.length && out.length < 40; i++) {
      const h = list[i];
      if (!h || h.papelera) continue;
      const rawSt = h.estado || (h.creacionConfirmada === true ? 'confirmado' : 'borrador');
      if (rawSt === 'confirmado' || rawSt === 'firmado' || rawSt === 'publicado' || rawSt === 'impreso') continue;
      const med = ((h.data && h.data.med_nombre) || '').toLowerCase();
      if (!med || !actor || actor === 'usuario hc' || med.includes(actorPrefix) || actor.includes(med.slice(0, 12))) {
        out.push(h);
      }
    }
    return out;
  }

  /* ========== Global search ========== */
  function searchGlobal(q) {
    q = (q || '').trim().toLowerCase();
    if (!q) return [];
    const hist = getHistorialSafe();
    const hits = [];
    hist.forEach(h => {
      if (!h || h.papelera) return;
      const blob = [
        h.nombre, h.dx, h.tipo, h.fecha, h.aseguradora, h.estado,
        h.data && h.data.expediente,
        h.data && h.data.curp,
        h.patientKey
      ].filter(Boolean).join(' ').toLowerCase();
      if (blob.includes(q)) {
        hits.push({
          kind: 'doc',
          id: h.id,
          title: h.nombre || 'Sin nombre',
          sub: (h.tipo || 'Doc') + ' · ' + (h.fecha || '') + ' · ' + (HIS.ESTADOS_LABEL[h.estado] || h.estado || 'borrador'),
          dx: h.dx || ''
        });
      }
    });
    // episodios
    getEpisodios().forEach(ep => {
      if ((ep.patientKey || '').includes(q) || (ep.label || '').toLowerCase().includes(q)) {
        hits.push({
          kind: 'episodio',
          id: ep.id,
          title: ep.label || ep.id,
          sub: 'Episodio ' + ep.estado + ' · ' + ep.servicio,
          patientKey: ep.patientKey
        });
      }
    });
    return hits.slice(0, 50);
  }

  /* ========== Macros ========== */
  function getMacros() {
    const defaults = [
      { id: 'neg', label: 'Negado', text: 'Negado' },
      { id: 's_p', label: 'Sin particularidades', text: 'Sin particularidades.' },
      { id: 'estable', label: 'Paciente estable', text: 'Paciente hemodinámicamente estable, afebril, sin datos de alarma al momento de la evaluación.' },
      { id: 'alta', label: 'Alta con indicaciones', text: 'Se da alta con indicaciones claras, signos de alarma y cita de control.' }
    ];
    const custom = lsGet(HIS.KEYS.macros, []);
    return defaults.concat(custom);
  }
  function addMacro(label, text) {
    const list = lsGet(HIS.KEYS.macros, []);
    list.push({ id: 'm_' + Date.now(), label: label || 'Macro', text: text || '' });
    lsSet(HIS.KEYS.macros, list);
    audit('macro_add', { label });
  }
  function insertMacro(text) {
    const el = document.activeElement;
    if (!el || !['TEXTAREA', 'INPUT'].includes(el.tagName) || el.readOnly || el.disabled) {
      toastHis('Ponga el cursor en un campo de texto');
      return;
    }
    const start = el.selectionStart || 0;
    const end = el.selectionEnd || 0;
    const v = el.value || '';
    el.value = v.slice(0, start) + text + v.slice(end);
    el.dispatchEvent(new Event('input', { bubbles: true }));
    bumpMetric('macros_used');
  }

  /* ========== Outbox offline (referencias compactas sin duplicar entry.data) ========== */
  const OUTBOX_MAX = 100;

  function compactOutboxItem(item) {
    if (!item || typeof item !== 'object') return null;
    const entry = item.entry && typeof item.entry === 'object' ? item.entry : null;
    const rawId = entry && entry.id != null ? entry.id : (item.id != null ? item.id : item.patientId);
    const id = rawId != null ? String(rawId).trim() : '';
    const type = String(item.type || 'patient');
    const isDeleted = Boolean(
      (entry && (entry.papelera || entry.anulado || entry.deleted || entry.purgado)) ||
      item.papelera || item.anulado || item.deleted || item.purgado
    );
    const isPurged = Boolean((entry && entry.purgado) || item.purgado);
    const compact = {
      t: Number(item.t) || Date.now(),
      tries: Number(item.tries || 0),
      type: type,
      id: id,
      patientId: id,
      patientKey: (entry && entry.patientKey) || item.patientKey || '',
      nombre: (entry && entry.nombre) || item.nombre || '',
      docType: (entry && (entry.tipo || (entry.data && entry.data._doc_tipo))) || item.docType || 'HC',
      rev: Number((entry && entry.rev) || item.rev || 0) || Date.now(),
      synced: Boolean(item.synced)
    };
    if (isDeleted) {
      compact.papelera = true;
      compact.anulado = true;
      compact.deleted = true;
      compact.purgado = isPurged;
      compact.deletedAt = (entry && (entry.deletedAt || entry.anuladoAt)) || item.deletedAt || null;
      compact.purgedAt = (entry && entry.purgedAt) || item.purgedAt || null;
      compact.purgeAt = (entry && entry.purgeAt) || item.purgeAt || null;
      compact.guardado_local = (entry && entry.guardado_local) || item.guardado_local || compact.purgedAt || compact.deletedAt || null;
    }
    return compact;
  }

  function outboxDedupKey(item) {
    if (!item) return '';
    const id = item.id || (item.entry && item.entry.id != null ? String(item.entry.id) : '');
    return id ? (String(item.type || 'patient') + ':' + String(id)) : '';
  }

  function getOutbox() {
    const raw = lsGet(HIS.KEYS.outbox, []);
    if (!Array.isArray(raw) || !raw.length) return [];
    let needsCompact = raw.length > OUTBOX_MAX;
    if (!needsCompact) {
      for (let i = 0; i < raw.length; i++) {
        if (raw[i] && (raw[i].entry || raw[i].synced === true)) {
          needsCompact = true;
          break;
        }
      }
    }
    if (!needsCompact) return raw;
    // Compactar ítems legados pesados (entry.data) y podar sincronizados
    const dedup = new Map();
    for (let i = 0; i < raw.length; i++) {
      const c = compactOutboxItem(raw[i]);
      if (!c || c.synced) continue;
      const dk = outboxDedupKey(c) || ('_idx_' + i);
      dedup.set(dk, c);
    }
    let cleaned = Array.from(dedup.values());
    if (cleaned.length > OUTBOX_MAX) {
      cleaned.sort((a, b) => (b.t || 0) - (a.t || 0));
      cleaned = cleaned.slice(0, OUTBOX_MAX);
    }
    lsSet(HIS.KEYS.outbox, cleaned);
    return cleaned;
  }

  function enqueueOutbox(item) {
    const compact = compactOutboxItem(item);
    if (!compact) return;
    compact.t = Date.now();
    compact.synced = false;
    const box = getOutbox();
    const dedupKey = outboxDedupKey(compact);
    if (dedupKey) {
      const idx = box.findIndex(x => outboxDedupKey(x) === dedupKey);
      if (idx >= 0) {
        box[idx] = compact;
      } else {
        box.push(compact);
      }
    } else {
      box.push(compact);
    }
    if (box.length > OUTBOX_MAX) {
      box.sort((a, b) => (b.t || 0) - (a.t || 0));
      box.length = OUTBOX_MAX;
    }
    lsSet(HIS.KEYS.outbox, box);
    updateSyncBadge();
  }

  async function flushOutbox() {
    let box = getOutbox();
    if (!box.length) {
      updateSyncBadge();
      return { ok: true, left: 0 };
    }
    if (!navigator.onLine) {
      updateSyncBadge();
      return { ok: false, left: box.length, reason: 'offline' };
    }
    // Indexar historial y papelera una sola vez para resolver referencias compactas por id
    const histById = new Map();
    const hist = getHistorialSafe();
    for (let i = 0; i < hist.length; i++) {
      if (hist[i] && hist[i].id != null) histById.set(String(hist[i].id), hist[i]);
    }
    let trashById = null;
    const getTrashEntry = (id) => {
      if (trashById === null) {
        trashById = new Map();
        try {
          const trash = typeof global.getPapelera === 'function' ? (global.getPapelera() || []) : [];
          for (let i = 0; i < trash.length; i++) {
            if (trash[i] && trash[i].id != null) trashById.set(String(trash[i].id), trash[i]);
          }
        } catch (e) {}
      }
      return trashById.get(String(id)) || null;
    };

    const remain = [];
    for (const item of box) {
      try {
        if (item.type === 'patient' && typeof global.syncPatientToCloud === 'function') {
          const id = String(item.id || (item.entry && item.entry.id) || '').trim();
          let payload = null;
          let syncOpts = { silent: true };

          if (item.purgado) {
            payload = {
              id: id,
              nombre: item.nombre || '',
              rev: item.rev || Date.now(),
              papelera: true,
              anulado: true,
              deleted: true,
              purgado: true,
              deletedAt: item.deletedAt || new Date().toISOString(),
              anuladoAt: item.deletedAt || new Date().toISOString(),
              purgedAt: item.purgedAt || new Date().toISOString(),
              guardado_local: item.guardado_local || item.purgedAt || new Date().toISOString()
            };
            syncOpts.tombstoneOnly = true;
          } else if (item.deleted || item.papelera) {
            payload = getTrashEntry(id) || {
              id: id,
              nombre: item.nombre || '',
              rev: item.rev || Date.now(),
              papelera: true,
              anulado: true,
              deleted: true,
              purgado: false,
              deletedAt: item.deletedAt || new Date().toISOString(),
              anuladoAt: item.deletedAt || new Date().toISOString(),
              purgeAt: item.purgeAt || null,
              guardado_local: item.guardado_local || item.deletedAt || new Date().toISOString()
            };
          } else if (id) {
            payload = histById.get(id) || getTrashEntry(id) || (item.entry && typeof item.entry === 'object' ? item.entry : null);
          }

          if (!payload) {
            // Registro eliminado localmente: podar referencia huérfana del outbox
            continue;
          }

          const res = await global.syncPatientToCloud(payload, syncOpts);
          if (!res || !res.ok) {
            const tries = (item.tries || 0) + 1;
            if (tries < 8) remain.push(Object.assign({}, item, { tries }));
          }
        } else {
          remain.push(item);
        }
      } catch (e) {
        const tries = (item.tries || 0) + 1;
        if (tries < 8) remain.push(Object.assign({}, item, { tries }));
      }
    }
    lsSet(HIS.KEYS.outbox, remain);
    updateSyncBadge();
    if (remain.length < box.length) bumpMetric('outbox_flushed', box.length - remain.length);
    return { ok: remain.length === 0, left: remain.length };
  }

  function updateSyncBadge() {
    const el = document.getElementById('his_sync_badge');
    if (!el) return;
    const n = getOutbox().length;
    const online = navigator.onLine;
    const hasCloud = typeof global.isFirestoreConnected === 'function'
      ? global.isFirestoreConnected()
      : Boolean(global.fbDb);
    let txt = '';
    let cls = '';
    if (!online) {
      txt = 'Sin conexión' + (n ? ' · ' + n + ' en cola' : '');
      cls = 'his-sync-badge off';
    } else if (!hasCloud) {
      txt = 'Modo local' + (n ? ' · ' + n + ' pendiente(s)' : '');
      cls = 'his-sync-badge off';
    } else if (n) {
      txt = 'Sync · ' + n + ' pendiente(s)';
      cls = 'his-sync-badge pending';
    } else {
      txt = 'Sincronizado';
      cls = 'his-sync-badge ok';
    }
    if (el.textContent !== txt) el.textContent = txt;
    if (el.className !== cls) el.className = cls;
  }

  /* ========== Export FHIR-lite + patient package ========== */
  function exportPatientPackage(patientKey) {
    const hist = getHistorialSafe().filter(h => h.patientKey === patientKey);
    if (!hist.length) {
      toastHis('Sin documentos para ese paciente');
      return;
    }
    const nombre = hist[0].nombre || patientKey;
    const fhir = {
      resourceType: 'Bundle',
      type: 'collection',
      timestamp: new Date().toISOString(),
      meta: { tag: [{ system: 'https://ache-swift.web.app', code: 'hc-export' }] },
      entry: []
    };
    fhir.entry.push({
      resource: {
        resourceType: 'Patient',
        id: patientKey,
        name: [{ text: nombre }],
        identifier: [
          { system: 'urn:ache-swift:patientKey', value: patientKey },
          ...(hist[0].data && hist[0].data.curp ? [{ system: 'urn:mx:curp', value: hist[0].data.curp }] : [])
        ],
        extension: [
          { url: 'urn:ache-swift:alergias', valueString: getPatientBag(HIS.KEYS.alergias, patientKey).join('; ') },
          { url: 'urn:ache-swift:medicamentos', valueString: getPatientBag(HIS.KEYS.meds, patientKey).join('; ') }
        ]
      }
    });
    hist.forEach(h => {
      fhir.entry.push({
        resource: {
          resourceType: 'Composition',
          id: String(h.id),
          status: h.estado === 'firmado' || h.estado === 'publicado' ? 'final' : 'preliminary',
          type: { text: h.tipo || 'HC' },
          date: h.fecha || h.firmadoAt || new Date().toISOString(),
          title: (h.tipo || 'Documento') + ' — ' + nombre,
          author: [{ display: (h.data && h.data.med_nombre) || h.firmadoPor || '' }],
          section: [{
            title: 'Contenido clínico',
            text: { status: 'generated', div: '<div>' + escapeHtml(h.dx || '') + '</div>' }
          }],
          extension: [
            { url: 'urn:ache-swift:estado', valueString: h.estado || 'borrador' },
            { url: 'urn:ache-swift:version', valueInteger: h.version || 1 },
            { url: 'urn:ache-swift:episodio', valueString: h.episodioId || '' }
          ],
          contained: [{ resourceType: 'Binary', id: 'form-data', contentType: 'application/json', data: btoaUnutf(JSON.stringify(h.data || {})) }]
        }
      });
    });

    const activeInstName = (global.AcheInstituciones && typeof global.AcheInstituciones.getActive === 'function' && global.AcheInstituciones.getActive() && global.AcheInstituciones.getActive().name)
      ? global.AcheInstituciones.getActive().name
      : ((typeof global.getAcheClinicContext === 'function' && global.getAcheClinicContext().isFlagship) ? 'MediSwift Clinical Platform' : '');
    const blob = new Blob([JSON.stringify({
      version: 1,
      exportedAt: new Date().toISOString(),
      hospital: activeInstName,
      clinicId: typeof global.getAcheClinicContext === 'function' ? global.getAcheClinicContext().clinicId : 'mediswift-flagship',
      patientKey,
      nombre,
      episodios: getEpisodios().filter(e => e.patientKey === patientKey),
      historial: hist,
      fhirLite: fhir,
      audit: lsGet(HIS.KEYS.audit, []).filter(a => a.detail && a.detail.patientKey === patientKey).slice(0, 100)
    }, null, 2)], { type: 'application/json' });
    downloadBlob(blob, 'expediente_' + safeFile(nombre) + '.json');
    audit('export_patient', { patientKey, n: hist.length });
    bumpMetric('exports');
    toastHis('Expediente exportado (' + hist.length + ' docs)');
  }

  function btoaUnutf(str) {
    try {
      return btoa(unescape(encodeURIComponent(str)));
    } catch (e) {
      return btoa(str);
    }
  }
  function escapeHtml(s) {
    return String(s || '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }
  // Exponer por si index lo necesita antes de su propia definición
  if (typeof global.escapeHtml !== 'function') global.escapeHtml = escapeHtml;
  function safeFile(s) {
    return String(s || 'paciente').replace(/[^\w\-áéíóúñÁÉÍÓÚÑ]+/gi, '_').slice(0, 40);
  }
  function downloadBlob(blob, name) {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = name;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  }

  /* ========== Render helpers (visibilidad, diff HTML, contexto compartido, delegación) ========== */
  function isHostVisible(el) {
    if (!el || !el.isConnected) return false;
    if (el.closest) {
      const details = el.closest('details');
      if (details && !details.open) return false;
      if (el.closest('[hidden]')) return false;
      if (el.closest('.is-collapsed')) return false;
    }
    return true;
  }

  function setHtmlIfChanged(el, html) {
    if (!el) return false;
    if (el._lastHisHtml === html) return false;
    el._lastHisHtml = html;
    el.innerHTML = html;
    return true;
  }

  function readPatientBarFormFields() {
    const out = {};
    try {
      const panel = (typeof global.getActiveDocPanel === 'function' ? global.getActiveDocPanel() : null)
        || document.querySelector('#print-area .doc-panel:not([hidden])')
        || document.getElementById('doc_hc')
        || document.getElementById('print-area');
      if (!panel) return out;
      const fields = ['nombre', 'apellido_paterno', 'apellido_materno', 'nombres', 'edad', 'expediente', 'aseguradora', 'med_nombre'];
      for (let i = 0; i < fields.length; i++) {
        const k = fields[i];
        const el = panel.querySelector('[name="' + k + '"]');
        if (el) out[k] = el.value || '';
      }
    } catch (e) {}
    return out;
  }

  function createRenderContext(opts) {
    opts = opts || {};
    let _formData = opts.formData !== undefined ? opts.formData : null;
    let _hist = opts.hist !== undefined ? opts.hist : null;
    let _entryMap = null;
    let _docKind = null;
    return {
      hasFormData: function () { return _formData !== null; },
      getFormData: function () {
        if (_formData === null) {
          _formData = typeof global.getFormData === 'function' ? (global.getFormData() || {}) : {};
        }
        return _formData;
      },
      getHist: function () {
        if (_hist === null) _hist = getHistorialSafe();
        return _hist;
      },
      findEntry: function (id) {
        if (id == null || id === '') return null;
        if (!_entryMap) {
          _entryMap = new Map();
          const h = this.getHist();
          for (let i = 0; i < h.length; i++) {
            if (h[i] && h[i].id != null) _entryMap.set(String(h[i].id), h[i]);
          }
        }
        return _entryMap.get(String(id)) || null;
      },
      getDocKind: function () {
        if (_docKind === null) {
          _docKind = currentDocKind(_formData !== null ? _formData : undefined);
        }
        return _docKind;
      }
    };
  }

  /* ========== Delivery package checklist ========== */
  function getDeliveryChecklist(ctx) {
    const id = global.currentDocHistorialId;
    const entry = id ? (ctx ? ctx.findEntry(id) : findEntry(id)) : null;
    const data = ctx ? ctx.getFormData() : (typeof global.getFormData === 'function' ? global.getFormData() : {});
    const kind = ctx ? ctx.getDocKind() : currentDocKind(data);
    const checks = runChecklist(kind, data);
    return {
      clinico: checks,
      entrega: [
        { id: 'guardado', label: 'Documento guardado en historial', ok: !!entry },
        { id: 'nombre', label: 'Nombre del paciente', ok: !!(data.nombre || data.nombres) },
        { id: 'firma', label: 'Firmado (recomendado)', ok: entry && (entry.estado === 'firmado' || entry.estado === 'publicado' || entry.estado === 'impreso') },
        { id: 'med', label: 'Médico indicado', ok: !!data.med_nombre }
      ]
    };
  }

  /* ========== UI render ========== */
  function renderChecklist(checks, ctx, opts) {
    const host = document.getElementById('his_checklist');
    if (!host) return;
    const force = Boolean((opts && opts.force) || checks);
    if (!force && !isHostVisible(host)) return;
    if (!checks) {
      const data = ctx ? ctx.getFormData() : (typeof global.getFormData === 'function' ? global.getFormData() : {});
      const kind = ctx ? ctx.getDocKind() : currentDocKind(data);
      checks = runChecklist(kind, data);
    }
    const pending = checks.filter(c => !c.ok).length;
    const html =
      '<div class="his-check-head">Completitud clínica ' +
      (pending ? '<span class="his-check-warn">' + pending + ' pendiente(s)</span>' : '<span class="his-check-ok">Listo para firmar</span>') +
      '</div><ul class="his-check-list">' +
      checks.map(c =>
        '<li class="' + (c.ok ? 'ok' : 'miss') + '">' +
        '<span class="his-check-ico">' + (c.ok ? '<svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" style="vertical-align:middle;"><polyline points="20 6 9 17 4 12"/></svg>' : '<svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" style="vertical-align:middle;"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>') + '</span> ' + escapeHtml(c.label) +
        '</li>'
      ).join('') +
      '</ul>';
    setHtmlIfChanged(host, html);
  }

  function ensureTimelineDelegation(host) {
    if (!host || host._hisDelegated) return;
    host._hisDelegated = true;
    host.addEventListener('click', (ev) => {
      const closeBtn = ev.target && ev.target.closest ? ev.target.closest('[data-ep-close]') : null;
      if (closeBtn) {
        ev.stopPropagation();
        cerrarEpisodio(closeBtn.getAttribute('data-ep-close'));
        renderTimeline(null, { force: true });
        toastHis('Episodio cerrado');
        return;
      }
      const li = ev.target && ev.target.closest ? ev.target.closest('[data-doc-id]') : null;
      if (li) {
        openDocById(li.getAttribute('data-doc-id'));
      }
    });
    host.addEventListener('keydown', (ev) => {
      if (ev.key !== 'Enter' && ev.key !== ' ') return;
      const li = ev.target && ev.target.closest ? ev.target.closest('[data-doc-id]') : null;
      if (li) {
        ev.preventDefault();
        openDocById(li.getAttribute('data-doc-id'));
      }
    });
  }

  function renderTimeline(ctx, opts) {
    const host = document.getElementById('his_timeline');
    if (!host) return;
    ensureTimelineDelegation(host);
    if (!(opts && opts.force) && !isHostVisible(host)) return;
    const key = global.selectedPatientKey || patientKeyFromForm(ctx);
    if (!key) {
      setHtmlIfChanged(host, '<p class="his-muted">Seleccione o cargue un paciente para ver su línea de tiempo.</p>');
      return;
    }
    const hist = ctx ? ctx.getHist() : getHistorialSafe();
    const docs = hist
      .filter(h => h && h.patientKey === key)
      .sort((a, b) => String(b.fecha || '').localeCompare(String(a.fecha || '')) || (Number(b.id) - Number(a.id)));
    const eps = getEpisodios().filter(e => e && e.patientKey === key);

    let html = '';
    if (eps.length) {
      html += '<div class="his-ep-list">' + eps.slice(0, 4).map(ep =>
        '<div class="his-ep-chip ' + ep.estado + '">' +
        escapeHtml(ep.label || ep.servicio) + ' · ' + ep.estado +
        (ep.estado === 'abierto' ? ' <button type="button" data-ep-close="' + ep.id + '" class="his-mini-btn">Cerrar</button>' : '') +
        '</div>'
      ).join('') + '</div>';
    }
    if (!docs.length) {
      html += '<p class="his-muted">Sin documentos en el expediente.</p>';
      setHtmlIfChanged(host, html);
      return;
    }
    html += '<ul class="his-tl">' + docs.map(d => {
      const estado = (d.estado && HIS.ESTADOS.includes(d.estado)) ? d.estado : (d.creacionConfirmada === true ? 'confirmado' : 'borrador');
      const st = HIS.ESTADOS_LABEL[estado] || estado;
      return '<li class="his-tl-item estado-' + estado + '" data-doc-id="' + d.id + '" role="button" tabindex="0">' +
        '<div class="his-tl-dot"></div>' +
        '<div class="his-tl-body">' +
        '<div class="his-tl-top"><b>' + escapeHtml(d.tipo || 'Doc') + '</b> <span class="his-st">' + escapeHtml(st) + '</span></div>' +
        '<div class="his-tl-meta">' + escapeHtml(d.fecha || '') + (d.dx ? ' · ' + escapeHtml(String(d.dx).slice(0, 60)) : '') + '</div>' +
        (d.firmadoPor ? '<div class="his-tl-meta">Firmó: ' + escapeHtml(d.firmadoPor) + '</div>' : '') +
        '</div></li>';
    }).join('') + '</ul>';
    setHtmlIfChanged(host, html);
  }

  function openDocById(id) {
    const entry = findEntry(id);
    if (!entry || !entry.data) {
      toastHis('Documento no encontrado');
      return;
    }
    try {
      if (typeof global.abrirDocumentoPaciente === 'function') {
        global.abrirDocumentoPaciente(entry.id, false);
        refreshHisChrome();
        return;
      }
      if (global.AchePedRN && typeof global.AchePedRN.modeFromDocTipo === 'function' && typeof global.setDocMode === 'function') {
        const mode = global.AchePedRN.modeFromDocTipo(entry.data._doc_tipo);
        global.setDocMode(mode, true);
      }
      if (typeof global.setFormData === 'function') global.setFormData(entry.data);
      global.currentDocHistorialId = entry.id;
      global.selectedPatientKey = entry.patientKey || '';
      if (entry.locked || entry.estado === 'firmado') {
        if (typeof global.setFormReadonly === 'function') global.setFormReadonly(true);
      } else if (typeof global.setFormReadonly === 'function') {
        global.setFormReadonly(false);
      }
      if (typeof global.setAppView === 'function') global.setAppView('documento');
      refreshHisChrome();
      toastHis('Abierto: ' + (entry.tipo || 'Doc') + ' · ' + (entry.nombre || ''));
    } catch (e) {
      console.error(e);
    }
  }

  function patientKeyFromForm(ctx, dataOpt) {
    try {
      if (typeof global.patientKeyFromNombre === 'function') {
        const data = dataOpt || (ctx && ctx.hasFormData() ? ctx.getFormData() : readPatientBarFormFields());
        const n = data.nombre || [data.apellido_paterno, data.apellido_materno, data.nombres].filter(Boolean).join(' ');
        if (n) return global.patientKeyFromNombre(n);
      }
    } catch (e) {}
    return global.selectedPatientKey || '';
  }

  function renderPatientBar(ctx, opts) {
    const hint = document.getElementById('lr_view_hint');
    const view = (document.body.className.match(/app-view-(\w+)/) || [])[1] || global.currentAppView || 'documento';
    if (hint) {
      let hintTxt = 'Herramientas clínicas';
      if (view === 'menu') hintTxt = 'Listado · Nuevo documento o abra un expediente.';
      else if (view === 'recepcion') hintTxt = 'Cola de impresión';
      else if (view === 'config') hintTxt = 'Ajustes en el panel central.';
      if (hint.textContent !== hintTxt) hint.textContent = hintTxt;
    }

    // Nombre/estado del paciente: barra sobre el formulario (no en el rail izquierdo)
    const bar = document.getElementById('doc_context_bar');
    const nameEl = document.getElementById('dcb_patient_name');
    const metaEl = document.getElementById('dcb_patient_meta');
    const stateEl = document.getElementById('dcb_doc_state');
    const alEl = document.getElementById('dcb_alergias');
    if (!bar || !nameEl) return;

    if (view !== 'documento') {
      if (!bar.hasAttribute('hidden')) bar.setAttribute('hidden', '');
      return;
    }
    if (bar.hasAttribute('hidden')) bar.removeAttribute('hidden');

    const data = (ctx && ctx.hasFormData()) ? ctx.getFormData() : readPatientBarFormFields();
    const nombre = (data.nombre || [data.apellido_paterno, data.apellido_materno, data.nombres].filter(Boolean).join(' ') || '').trim();
    const key = global.selectedPatientKey || patientKeyFromForm(ctx, data);
    const hist = ctx ? ctx.getHist() : getHistorialSafe();
    const entry = global.currentDocHistorialId ? (ctx ? ctx.findEntry(global.currentDocHistorialId) : findEntry(global.currentDocHistorialId, hist)) : null;
    const estado = entry ? ((entry.estado && HIS.ESTADOS.includes(entry.estado)) ? entry.estado : (entry.creacionConfirmada === true ? 'confirmado' : 'borrador')) : '';
    const edadRaw = String(data.edad || '').trim();
    const edad = edadRaw ? (/^\d+$/.test(edadRaw) ? (edadRaw + ' años') : edadRaw) : '';
    const expRaw = data.expediente || data.aseguradora || '';
    const exp = (expRaw && global.AcheClinicalFormat && typeof global.AcheClinicalFormat.resolveInsurerDisplayName === 'function')
      ? (global.AcheClinicalFormat.resolveInsurerDisplayName(expRaw) || expRaw)
      : expRaw;
    const st = entry ? (HIS.ESTADOS_LABEL[estado] || estado) : 'Sin guardar';
    const stClass = entry ? (estado || 'borrador') : 'none';
    const al = key ? getPatientBag(HIS.KEYS.alergias, key) : [];
    let nDocs = 0;
    if (key) {
      for (let i = 0; i < hist.length; i++) {
        if (hist[i] && hist[i].patientKey === key) nDocs++;
      }
    }

    const displayName = nombre || 'Sin paciente cargado';
    if (nameEl.textContent !== displayName) nameEl.textContent = displayName;
    nameEl.classList.toggle('dcb-empty', !nombre);
    const mobileDocTitle = document.getElementById('mobile_doc_title');
    if (mobileDocTitle) {
      const mTxt = nombre || 'Nuevo documento';
      if (mobileDocTitle.textContent !== mTxt) mobileDocTitle.textContent = mTxt;
    }
    if (metaEl) {
      const bits = [];
      if (edad) bits.push(edad);
      if (exp) bits.push(String(exp));
      if (nDocs) bits.push(nDocs + ' doc(s)');
      if (data.med_nombre) bits.push(data.med_nombre);
      const metaTxt = bits.join(' · ') || 'Complete la ficha o abra un expediente del listado';
      if (metaEl.textContent !== metaTxt) metaEl.textContent = metaTxt;
    }
    if (stateEl) {
      const stCls = 'dcb-state estado-' + stClass;
      if (stateEl.textContent !== st) stateEl.textContent = st;
      if (stateEl.className !== stCls) stateEl.className = stCls;
      if (stateEl.dataset.docEstado !== st) stateEl.dataset.docEstado = st;
    }
    const pillEl = document.getElementById('as_autosave_indicator');
    if (pillEl) {
      pillEl.classList.toggle('unsaved', !entry);
      pillEl.classList.remove('saving');
    }
    const btnPrevia = document.getElementById('dcb_btn_previa');
    if (btnPrevia) {
      const hasPatient = Boolean(nombre || key);
      btnPrevia.disabled = !hasPatient;
      btnPrevia.hidden = !hasPatient;
      const prevTitle = hasPatient
        ? ('Ver atenciones previas de ' + (nombre || 'este paciente') + (nDocs ? (' (' + nDocs + ')') : ''))
        : 'Cargue un paciente para ver atenciones previas';
      if (btnPrevia.title !== prevTitle) btnPrevia.title = prevTitle;
    }
    if (alEl) {
      if (al.length) {
        const alTxt = 'Alergias: ' + al.join(', ');
        if (alEl.hidden) alEl.hidden = false;
        if (alEl.textContent !== alTxt) alEl.textContent = alTxt;
      } else {
        if (!alEl.hidden) alEl.hidden = true;
        if (alEl.textContent !== '') alEl.textContent = '';
      }
    }
    if (!(opts && opts.skipEstadoSelect)) {
      updateEstadoSelect(ctx);
    }
  }

  function ensurePendientesDelegation(host) {
    if (!host || host._hisDelegated) return;
    host._hisDelegated = true;
    host.addEventListener('click', (ev) => {
      const li = ev.target && ev.target.closest ? ev.target.closest('[data-doc-id]') : null;
      if (li) openDocById(li.getAttribute('data-doc-id'));
    });
    host.addEventListener('keydown', (ev) => {
      if (ev.key !== 'Enter' && ev.key !== ' ') return;
      const li = ev.target && ev.target.closest ? ev.target.closest('[data-doc-id]') : null;
      if (li) {
        ev.preventDefault();
        openDocById(li.getAttribute('data-doc-id'));
      }
    });
  }

  function renderPendientes(ctx, opts) {
    const host = document.getElementById('his_pendientes');
    const badge = document.getElementById('menu_pend_badge');
    const hist = ctx ? ctx.getHist() : getHistorialSafe();
    const list = getMisPendientes(hist);
    const n = list.length;
    if (badge) {
      const nStr = String(n);
      if (badge.textContent !== nStr) badge.textContent = nStr;
      badge.classList.toggle('has-items', n > 0);
      badge.classList.toggle('warn', n >= 5);
      const bTitle = n ? (n + ' documento(s) sin firmar') : 'Sin pendientes';
      if (badge.title !== bTitle) badge.title = bTitle;
    }
    if (!host) return;
    ensurePendientesDelegation(host);
    if (!(opts && opts.force) && !isHostVisible(host)) return;
    if (!list.length) {
      setHtmlIfChanged(host, '<p class="his-muted">No hay documentos pendientes de firma.</p>');
      return;
    }
    const html = '<ul class="his-pend-list">' + list.map(h =>
      '<li data-doc-id="' + h.id + '" role="button" tabindex="0">' +
      '<b>' + escapeHtml(h.nombre || '') + '</b> · ' + escapeHtml(h.tipo || '') +
      '<div class="his-tl-meta">' + escapeHtml(h.fecha || '') + ' · ' + escapeHtml(HIS.ESTADOS_LABEL[h.estado] || 'Borrador') +
      (h.dx ? ' · ' + escapeHtml(String(h.dx).slice(0, 50)) : '') + '</div></li>'
    ).join('') + '</ul>';
    setHtmlIfChanged(host, html);
  }

  function ensureMacrosDelegation(host) {
    if (!host || host._hisDelegated) return;
    host._hisDelegated = true;
    host.addEventListener('click', (ev) => {
      const btn = ev.target && ev.target.closest ? ev.target.closest('[data-macro]') : null;
      if (!btn) return;
      const m = getMacros().find(x => x.id === btn.getAttribute('data-macro'));
      if (m) insertMacro(m.text);
    });
  }

  function renderMacros(opts) {
    const host = document.getElementById('his_macros');
    if (!host) return;
    ensureMacrosDelegation(host);
    if (!(opts && opts.force) && !isHostVisible(host)) return;
    const macros = getMacros();
    const html = macros.map(m =>
      '<button type="button" class="his-macro-chip" data-macro="' + escapeHtml(m.id) + '" title="' + escapeHtml(m.text) + '">' +
      escapeHtml(m.label) + '</button>'
    ).join('');
    setHtmlIfChanged(host, html);
  }

  function renderDelivery(ctx, opts) {
    const host = document.getElementById('his_delivery');
    if (!host) return;
    if (!(opts && opts.force) && !isHostVisible(host)) return;
    const pack = getDeliveryChecklist(ctx);
    const all = pack.entrega.concat(pack.clinico.map(c => ({ label: c.label, ok: c.ok })));
    const html = '<ul class="his-check-list compact">' + all.map(c =>
      '<li class="' + (c.ok ? 'ok' : 'miss') + '"><span class="his-check-ico">' + (c.ok ? '<svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" style="vertical-align:middle;"><polyline points="20 6 9 17 4 12"/></svg>' : '<svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true" style="vertical-align:middle;"><circle cx="12" cy="12" r="9"/></svg>') + '</span> ' + escapeHtml(c.label) + '</li>'
    ).join('') + '</ul>';
    setHtmlIfChanged(host, html);
  }

  function renderMetrics(ctx) {
    const host = document.getElementById('his_metrics');
    if (!host) return;
    if (!isHostVisible(host)) return;
    const m = lsGet(HIS.KEYS.metrics, {}, { noClone: true });
    const hist = ctx ? ctx.getHist() : getHistorialSafe();
    let firmados = 0;
    for (let i = 0; i < hist.length; i++) {
      const st = hist[i] && hist[i].estado;
      if (st === 'firmado' || st === 'publicado') firmados++;
    }
    const html =
      '<div class="his-metric"><b>' + hist.length + '</b><span>Docs</span></div>' +
      '<div class="his-metric"><b>' + firmados + '</b><span>Firmados</span></div>' +
      '<div class="his-metric"><b>' + (m.firmas || 0) + '</b><span>Firmas sesión</span></div>' +
      '<div class="his-metric"><b>' + getOutbox().length + '</b><span>Cola sync</span></div>' +
      '<div class="his-metric"><b>' + (m.exports || 0) + '</b><span>Exports</span></div>';
    setHtmlIfChanged(host, html);
  }

  let _hisFormTimer = null;
  function scheduleFormChromeUpdate(delayMs) {
    clearTimeout(_hisFormTimer);
    _hisFormTimer = setTimeout(() => {
      _hisFormTimer = null;
      if (typeof document !== 'undefined' && document.body && !document.body.classList.contains('app-view-documento')) {
        return;
      }
      const ctx = createRenderContext();
      try { renderPatientBar(ctx, { skipEstadoSelect: true }); } catch (e) {}
      try { renderChecklist(null, ctx); } catch (e) {}
      try { renderDelivery(ctx); } catch (e) {}
      try { updateEstadoSelect(ctx); } catch (e) {}
    }, typeof delayMs === 'number' ? delayMs : 280);
  }

  let _hisRefreshTimer = null;
  function scheduleRefreshHisChrome(delayMs) {
    clearTimeout(_hisRefreshTimer);
    _hisRefreshTimer = setTimeout(() => {
      _hisRefreshTimer = null;
      refreshHisChrome();
    }, typeof delayMs === 'number' ? delayMs : 120);
  }

  function refreshHisChrome(opts) {
    const ctx = createRenderContext();
    if (typeof document !== 'undefined' && document.body) {
      if (document.body.classList.contains('app-view-menu') || document.body.classList.contains('app-view-config')) {
        try { renderPendientes(ctx, opts); } catch (e) {}
        try { updateSyncBadge(); } catch (e) {}
        return;
      }
    }
    try { renderPatientBar(ctx, { skipEstadoSelect: true }); } catch (e) {}
    try { renderChecklist(null, ctx, opts); } catch (e) {}
    try { renderTimeline(ctx, opts); } catch (e) {}
    try { renderPendientes(ctx, opts); } catch (e) {}
    try { renderMacros(opts); } catch (e) {}
    try { renderDelivery(ctx, opts); } catch (e) {}
    try { renderMetrics(ctx); } catch (e) {}
    try { updateSyncBadge(); } catch (e) {}
    try { updateEstadoSelect(ctx); } catch (e) {}
  }

  function updateEstadoSelect(ctx) {
    const sel = document.getElementById('his_estado_select');
    const btnFirmar = document.getElementById('his_btn_firmar');
    const btnReopen = document.getElementById('his_btn_reopen');
    if (!sel && !btnFirmar && !btnReopen) return;
    const entry = global.currentDocHistorialId
      ? (ctx ? ctx.findEntry(global.currentDocHistorialId) : findEntry(global.currentDocHistorialId))
      : null;
    const estado = entry
      ? ((entry.estado && HIS.ESTADOS.includes(entry.estado)) ? entry.estado : (entry.creacionConfirmada === true ? 'confirmado' : 'borrador'))
      : 'borrador';
    const isLocked = Boolean(entry && (entry.locked || estado === 'firmado' || estado === 'publicado'));
    const isAdmin = getRole() === 'admin';
    if (sel) {
      if (sel.value !== estado) sel.value = estado;
      sel.disabled = !entry || (isLocked && !isAdmin);
    }
    if (btnFirmar) {
      btnFirmar.hidden = isLocked;
      btnFirmar.disabled = !entry || !canEdit();
      const t = !entry ? 'Guarde el documento antes de firmar' : 'Firmar y bloquear el documento actual';
      if (btnFirmar.title !== t) btnFirmar.title = t;
    }
    if (btnReopen) {
      btnReopen.hidden = !isLocked;
      if (isLocked) {
        const signedAtMs = entry.firmadoAt ? new Date(entry.firmadoAt).getTime() : 0;
        const elapsedMin = signedAtMs ? (Date.now() - signedAtMs) / 60000 : 999;
        const txt = (elapsedMin <= 30 || isAdmin) ? 'Reabrir' : 'Aclaratoria';
        if (btnReopen.textContent !== txt) btnReopen.textContent = txt;
      }
    }
  }

  /* ========== Search modal ========== */
  function openHisSearch(prefill) {
    const bd = document.getElementById('his_search_backdrop');
    const inp = document.getElementById('his_search_input');
    if (!bd) return;
    bd.classList.add('show');
    if (inp) {
      inp.value = prefill || '';
      setTimeout(() => inp.focus(), 40);
      renderHisSearchResults(inp.value);
    }
  }
  function closeHisSearch() {
    document.getElementById('his_search_backdrop')?.classList.remove('show');
  }
  function ensureSearchDelegation(list) {
    if (!list || list._hisDelegated) return;
    list._hisDelegated = true;
    list.addEventListener('click', (ev) => {
      const btn = ev.target && ev.target.closest ? ev.target.closest('[data-hi]') : null;
      if (!btn) return;
      const arr = list._hisSearchHits || [];
      const h = arr[parseInt(btn.getAttribute('data-hi'), 10)];
      closeHisSearch();
      if (!h) return;
      if (h.kind === 'doc') openDocById(h.id);
      else if (h.patientKey) {
        global.selectedPatientKey = h.patientKey;
        if (typeof global.setAppView === 'function') global.setAppView('documento');
        refreshHisChrome();
      }
    });
  }
  function renderHisSearchResults(q) {
    const list = document.getElementById('his_search_list');
    if (!list) return;
    ensureSearchDelegation(list);
    const hits = searchGlobal(q);
    list._hisSearchHits = hits;
    if (!hits.length) {
      setHtmlIfChanged(list, '<div class="cmd-empty">Sin resultados. Pruebe nombre, diagnóstico, fecha o CURP.</div>');
      return;
    }
    const html = hits.map((h, i) =>
      '<button type="button" class="cmd-item" data-hi="' + i + '">' +
      '<span><b>' + escapeHtml(h.title) + '</b><br><small style="color:#64748b">' + escapeHtml(h.sub) +
      (h.dx ? ' · ' + escapeHtml(String(h.dx).slice(0, 40)) : '') + '</small></span>' +
      '<kbd>' + escapeHtml(h.kind) + '</kbd></button>'
    ).join('');
    setHtmlIfChanged(list, html);
  }

  /* ========== Hooks into existing save pipeline ========== */
  function markEntryEnhanced(entry) {
    if (!entry || typeof entry !== 'object') return;
    try {
      Object.defineProperty(entry, '_hisEnhanced', {
        value: true,
        writable: true,
        configurable: true,
        enumerable: false
      });
    } catch (e) {
      entry._hisEnhanced = true;
    }
  }

  function enhanceEntryOnSave(entry) {
    if (!entry) return entry;
    const servicio = entry.servicio || document.getElementById('his_servicio_select')?.value || 'consulta';
    entry.servicio = servicio;
    normalizeDocMeta(entry, { ensureEpisodio: true });
    if (!entry.estado) entry.estado = entry.creacionConfirmada === true ? 'confirmado' : 'borrador';
    // version bump on content change if already had versions
    if (!entry.locked) {
      entry.updatedAt = new Date().toISOString();
      entry.updatedBy = getActorName();
    }
    // persist alergias from form field if present (omite escritura si no cambió)
    try {
      const data = entry.data || {};
      if (data.alergias_lista && entry.patientKey) {
        const arr = String(data.alergias_lista).split(/[;,\n]/).map(s => s.trim()).filter(Boolean);
        setPatientBag(HIS.KEYS.alergias, entry.patientKey, arr);
      }
    } catch (e) {}
    markEntryEnhanced(entry);
    return entry;
  }

  // Hook pre-persistencia invocado por index.html antes del único setHistorialActivo(hist)
  global._acheHisEnhanceEntry = function (entry, hist) {
    void hist;
    return enhanceEntryOnSave(entry);
  };

  function installHooks() {
    // Wrap saveToHistorial
    if (typeof global.saveToHistorial === 'function' && !global.saveToHistorial._hisWrapped) {
      const orig = global.saveToHistorial;
      global.saveToHistorial = function () {
        if (!canEdit() && getRole() === 'lectura') {
          toastHis('Rol lectura: no se guarda');
          return null;
        }
        // block edit of locked docs
        if (global.currentDocHistorialId) {
          const cur = findEntry(global.currentDocHistorialId);
          if (cur && cur.locked && getRole() !== 'admin') {
            toastHis('Documento bloqueado (firmado). Admin puede reabrir.');
            return cur;
          }
        }
        const entry = orig.apply(this, arguments);
        if (entry) {
          let finalEntry = entry;
          // Solo reescribir hc_historial como fallback si index.html no pasó por _acheHisEnhanceEntry
          if (!entry._hisEnhanced) {
            enhanceEntryOnSave(entry);
            const hist = getHistorialSafe().slice();
            const i = hist.findIndex(h => h && String(h.id) === String(entry.id));
            if (i >= 0) {
              hist[i] = Object.assign({}, hist[i], entry);
              normalizeDocMeta(hist[i], { ensureEpisodio: true });
              markEntryEnhanced(hist[i]);
              writeHistorial(hist);
              finalEntry = hist[i];
            }
          }
          audit('save', { id: finalEntry.id, patientKey: finalEntry.patientKey, estado: finalEntry.estado });
          bumpMetric('saves');
          // outbox compacto si está offline
          if (!navigator.onLine) {
            enqueueOutbox({ type: 'patient', entry: finalEntry });
          }
          scheduleRefreshHisChrome(120);
        }
        return entry;
      };
      global.saveToHistorial._hisWrapped = true;
    }

    // Wrap setFormReadonly to respect firmado
    if (typeof global.setFormReadonly === 'function' && !global.setFormReadonly._hisWrapped) {
      const origRo = global.setFormReadonly;
      global.setFormReadonly = function (ro) {
        const id = global.currentDocHistorialId;
        if (id) {
          const e = findEntry(id);
          if (e && e.locked && getRole() !== 'admin' && ro === false) {
            toastHis('Firmado: no se puede editar (admin puede reabrir)');
            return origRo.call(this, true);
          }
        }
        if (!canEdit() && ro === false) {
          return origRo.call(this, true);
        }
        return origRo.apply(this, arguments);
      };
      global.setFormReadonly._hisWrapped = true;
    }

    // Wrap activarEdicionDocumento
    if (typeof global.activarEdicionDocumento === 'function' && !global.activarEdicionDocumento._hisWrapped) {
      const origA = global.activarEdicionDocumento;
      global.activarEdicionDocumento = function () {
        const id = global.currentDocHistorialId;
        if (id) {
          const e = findEntry(id);
          if (e && e.locked && getRole() !== 'admin') {
            toastHis('Documento firmado — use Reabrir (admin)');
            return;
          }
        }
        return origA.apply(this, arguments);
      };
      global.activarEdicionDocumento._hisWrapped = true;
    }

    // PDF: keep form fields editable (no flatten)
    if (typeof global.fillQualitasPdf === 'function' && !global.fillQualitasPdf._hisWrapped) {
      // patch at source is better; runtime monkeypatch of flatten is hard
    }

    // Enhance abrirPublicar success -> estado publicado
    if (typeof global.abrirPublicar === 'function') {
      // mark after publish via event delegation not available — wrap guardar publicación if exists
    }

    // Command palette extras
    if (typeof global.getCommandCatalog === 'function' && !global.getCommandCatalog._his) {
      const origCat = global.getCommandCatalog;
      global.getCommandCatalog = function () {
        const base = origCat() || [];
        return base.concat([
          { id: 'his-firmar', label: 'Firmar documento actual', keys: '', run: firmarDocumentoActual },
          { id: 'his-search', label: 'Búsqueda global de pacientes/docs', keys: 'Ctrl+Shift+F', run: () => openHisSearch() },
          { id: 'his-pend', label: 'Ver mis pendientes', keys: '', run: () => {
            if (typeof global.irAMenuPrincipal === 'function') global.irAMenuPrincipal();
            setTimeout(function () {
              try {
                if (typeof global.applyMenuSectionCollapsed === 'function') {
                  global.applyMenuSectionCollapsed('pendientes', false);
                } else if (typeof global.toggleMenuSection === 'function') {
                  const el = document.getElementById('his_work_panel');
                  if (el && el.classList.contains('is-collapsed')) global.toggleMenuSection('pendientes');
                }
              } catch (e) {}
              renderPendientes(null, { force: true });
              try {
                const p = document.getElementById('his_work_panel');
                if (p) p.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
              } catch (e2) {}
            }, 120);
          } },
          { id: 'his-export', label: 'Exportar expediente del paciente', keys: '', run: () => exportPatientPackage(global.selectedPatientKey || patientKeyFromForm()) },
          { id: 'his-reopen', label: 'Reabrir documento (admin)', keys: '', run: reabrirDocumentoActual },
          { id: 'his-flush', label: 'Reintentar sincronización (cola)', keys: '', run: () => flushOutbox().then(r => toastHis(r.left ? (r.left + ' pendientes') : 'Cola vacía')) }
        ]);
      };
      global.getCommandCatalog._his = true;
    }

    // Disable old % progress updater noise — hide element & consolidate with debounced updater
    const prog = document.getElementById('hc_progress_wrap');
    if (prog) prog.style.display = 'none';
    if (typeof global.updateFormCompleteness === 'function') {
      global.updateFormCompleteness = function () {
        scheduleFormChromeUpdate(280);
      };
    }

    // Renderizar #his_pendientes inmediatamente al expandir programáticamente la sección 'pendientes'
    if (typeof global.applyMenuSectionCollapsed === 'function' && !global.applyMenuSectionCollapsed._hisWrapped) {
      const origApplySec = global.applyMenuSectionCollapsed;
      global.applyMenuSectionCollapsed = function (key, collapsed) {
        const res = origApplySec.apply(this, arguments);
        if (key === 'pendientes' && !collapsed) {
          try { renderPendientes(null, { force: true }); } catch (e) {}
        }
        return res;
      };
      global.applyMenuSectionCollapsed._hisWrapped = true;
    }
    if (typeof global.toggleMenuSection === 'function' && !global.toggleMenuSection._hisWrapped) {
      const origToggleSec = global.toggleMenuSection;
      global.toggleMenuSection = function (key) {
        const res = origToggleSec.apply(this, arguments);
        if (key === 'pendientes') {
          try {
            const host = document.getElementById('his_pendientes');
            if (host && isHostVisible(host)) renderPendientes(null, { force: true });
          } catch (e) {}
        }
        return res;
      };
      global.toggleMenuSection._hisWrapped = true;
    }
  }

  /* ========== Boot ========== */
  function injectDynamicBits() {
    // Role select binding
    const roleSel = document.getElementById('his_role_select');
    if (roleSel) {
      roleSel.value = getRole();
      roleSel.onchange = () => setRole(roleSel.value);
    }
    const estSel = document.getElementById('his_estado_select');
    if (estSel) {
      if (!estSel.querySelector('option[value="confirmado"]')) {
        const opt = document.createElement('option');
        opt.value = 'confirmado';
        opt.textContent = 'Confirmado';
        const first = estSel.querySelector('option[value="borrador"]');
        if (first && first.nextSibling) estSel.insertBefore(opt, first.nextSibling);
        else estSel.appendChild(opt);
      }
      estSel.onchange = () => {
        const id = global.currentDocHistorialId;
        const st = estSel.value;
        if (st === 'firmado' || st === 'publicado' || st === 'impreso') {
          toastHis('Ese estado lo ponen Firmar o Publicar, no esta lista.');
          updateEstadoSelect();
          return;
        }
        if (!id) {
          toastHis('Guarde el documento primero');
          updateEstadoSelect();
          return;
        }
        setDocEstado(id, st, { forceAdmin: getRole() === 'admin' });
      };
    }
    const serv = document.getElementById('his_servicio_select');
    if (serv) {
      serv.onchange = () => {
        const key = global.selectedPatientKey || patientKeyFromForm();
        if (!key) return;
        const ep = ensureEpisodioForPatient(key, { servicio: serv.value });
        if (ep) {
          const list = getEpisodios();
          const i = list.findIndex(e => e && e.id === ep.id);
          if (i >= 0) {
            list[i] = Object.assign({}, list[i], { servicio: serv.value });
            saveEpisodios(list);
          }
        }
        refreshHisChrome();
      };
    }
    // Render bajo demanda al abrir <details> HIS o expandir sección Pendientes
    const checkHost = document.getElementById('his_checklist');
    const hisDetails = checkHost && checkHost.closest ? checkHost.closest('details') : null;
    if (hisDetails && !hisDetails._hisToggleBound) {
      hisDetails._hisToggleBound = true;
      hisDetails.addEventListener('toggle', () => {
        if (hisDetails.open) {
          const ctx = createRenderContext();
          try { renderChecklist(null, ctx, { force: true }); } catch (e) {}
          try { renderTimeline(ctx, { force: true }); } catch (e) {}
          try { renderMacros({ force: true }); } catch (e) {}
          try { renderDelivery(ctx, { force: true }); } catch (e) {}
        }
      });
    }
    const pendToggle = document.getElementById('btn_toggle_sec_pendientes');
    if (pendToggle && !pendToggle._hisPendBound) {
      pendToggle._hisPendBound = true;
      pendToggle.addEventListener('click', () => {
        setTimeout(() => {
          const host = document.getElementById('his_pendientes');
          if (host && isHostVisible(host)) renderPendientes(null, { force: true });
        }, 0);
      });
    }
    const searchInp = document.getElementById('his_search_input');
    if (searchInp && !searchInp._hisSearchBound) {
      searchInp._hisSearchBound = true;
      searchInp.addEventListener('input', () => renderHisSearchResults(searchInp.value));
      searchInp.addEventListener('keydown', (ev) => {
        if (ev.key === 'Escape') closeHisSearch();
      });
    }
    const searchBd = document.getElementById('his_search_backdrop');
    if (searchBd && !searchBd._hisBdBound) {
      searchBd._hisBdBound = true;
      searchBd.addEventListener('click', (e) => {
        if (e.target.id === 'his_search_backdrop') closeHisSearch();
      });
    }
    const addAlBtn = document.getElementById('his_btn_add_alergia');
    if (addAlBtn && !addAlBtn._hisAlBound) {
      addAlBtn._hisAlBound = true;
      addAlBtn.addEventListener('click', () => {
        const key = global.selectedPatientKey || patientKeyFromForm();
        if (!key) {
          toastHis('Cargue un paciente');
          return;
        }
        const v = prompt('Indique sustancia, medicamento o alimento al que presenta alergia:');
        if (!v) return;
        const arr = getPatientBag(HIS.KEYS.alergias, key);
        arr.push(v.trim());
        setPatientBag(HIS.KEYS.alergias, key, arr);
        refreshHisChrome();
      });
    }
    const reopenEl = document.getElementById('his_btn_reopen');
    if (reopenEl && !reopenEl.getAttribute('onclick') && !reopenEl._hisReopenBound) {
      reopenEl._hisReopenBound = true;
      reopenEl.addEventListener('click', reabrirDocumentoActual);
    }
    const flushEl = document.getElementById('his_btn_flush');
    if (flushEl && !flushEl.getAttribute('onclick') && !flushEl._hisFlushBound) {
      flushEl._hisFlushBound = true;
      flushEl.addEventListener('click', () => {
        flushOutbox().then(r => toastHis(r.left ? r.left + ' en cola' : 'Sincronización al día'));
      });
    }
  }

  function migrateHistorialMeta() {
    try {
      const hist = getHistorialSafe().slice();
      let changed = false;
      for (let i = 0; i < hist.length; i++) {
        const h = hist[i];
        if (h && !h.estado) {
          normalizeDocMeta(h, { ensureEpisodio: false });
          changed = true;
        }
      }
      if (changed) writeHistorial(hist);
    } catch (e) {}
  }

  function boot() {
    if (boot._booted) return;
    boot._booted = true;
    applyRoleToBody();
    migrateHistorialMeta();
    installHooks();
    injectDynamicBits();
    refreshHisChrome();
    updateSyncBadge();
    window.addEventListener('online', () => {
      flushOutbox();
      updateSyncBadge();
    });
    window.addEventListener('offline', updateSyncBadge);
    window.addEventListener('pagehide', flushDeferredWrites);
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'hidden') flushDeferredWrites();
    });
    document.addEventListener('input', (ev) => {
      if (!document.body.classList.contains('app-view-documento')) return;
      const t = ev && ev.target;
      if (!t || !t.closest || !t.closest('#print-area')) return;
      scheduleFormChromeUpdate(280);
    }, true);
    // keyboard
    window.addEventListener('keydown', (ev) => {
      if ((ev.ctrlKey || ev.metaKey) && ev.shiftKey && (ev.key === 'f' || ev.key === 'F')) {
        ev.preventDefault();
        openHisSearch();
      }
    });
    // periodic outbox
    setInterval(() => {
      if (!document.hidden && navigator.onLine && getOutbox().length) flushOutbox();
    }, 45000);
    audit('his_boot', { v: HIS.VERSION });
    console.info('[HIS] Ache-Swift clinical layer', HIS.VERSION);
  }

  // Public API
  global.AcheHIS = {
    HIS,
    boot,
    refresh: refreshHisChrome,
    renderPatientBar: renderPatientBar,
    firmar: firmarDocumentoActual,
    reabrir: reabrirDocumentoActual,
    agregarNotaAclaratoria: agregarNotaAclaratoria,
    enqueue: enqueueOutbox,
    setSyncBadge: updateSyncBadge,
    setRole,
    getRole,
    search: searchGlobal,
    openSearch: openHisSearch,
    exportPatient: exportPatientPackage,
    getPendientes: getMisPendientes,
    checklist: () => runChecklist(currentDocKind(), typeof global.getFormData === 'function' ? global.getFormData() : {}),
    audit: () => lsGet(HIS.KEYS.audit, []),
    metrics: () => lsGet(HIS.KEYS.metrics, {}),
    flushOutbox,
    ensureEpisodioForPatient,
    setDocEstado,
    openDocById,
    getMacros,
    addMacro,
    insertMacro
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => setTimeout(boot, 120));
  } else {
    setTimeout(boot, 120);
  }
})(typeof window !== 'undefined' ? window : globalThis);
