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
    ESTADOS: ['borrador', 'revision', 'firmado', 'publicado', 'impreso'],
    ESTADOS_LABEL: {
      borrador: 'Borrador',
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

  /* ========== Storage helpers (aislados por clínica/institución activa) ========== */
  const CLINIC_SCOPED_HIS_KEYS = {
    hc_his_episodios_v1: true,
    hc_his_audit_v1: true,
    hc_his_outbox_v1: true,
    hc_his_metrics_v1: true,
    hc_his_alergias_v1: true,
    hc_his_meds_v1: true,
    hc_historial: true
  };
  function resolveHisStorageKey(key) {
    if (CLINIC_SCOPED_HIS_KEYS[key] && typeof global.getAcheClinicContext === 'function') {
      try {
        return global.getAcheClinicContext().lsKey(key);
      } catch (e) {}
    }
    return key;
  }
  function lsGet(key, fallback) {
    try {
      const raw = localStorage.getItem(resolveHisStorageKey(key));
      if (raw == null || raw === '') return fallback;
      return JSON.parse(raw);
    } catch (e) {
      return fallback;
    }
  }
  function lsSet(key, val) {
    try {
      localStorage.setItem(resolveHisStorageKey(key), JSON.stringify(val));
      return true;
    } catch (e) {
      console.warn('[HIS] storage', e);
      return false;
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
      lsSet(HIS.KEYS.audit, log);
    } catch (e) {}
  }

  function bumpMetric(name, n) {
    try {
      const m = lsGet(HIS.KEYS.metrics, {});
      m[name] = (m[name] || 0) + (n == null ? 1 : n);
      m._updated = Date.now();
      lsSet(HIS.KEYS.metrics, m);
    } catch (e) {}
  }

  function getRole() {
    try {
      return localStorage.getItem(HIS.KEYS.role) || 'medico';
    } catch (e) {
      return 'medico';
    }
  }
  function setRole(role) {
    const r = HIS.ROLES.includes(role) ? role : 'medico';
    localStorage.setItem(HIS.KEYS.role, r);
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
      const pre = JSON.parse(localStorage.getItem('hc_nom004_defaults') || '{}');
      return (pre.med_nombre || 'Usuario HC').trim();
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
    const ep = list.find(e => e.id === epId);
    if (!ep) return false;
    ep.estado = 'cerrado';
    ep.cerradoAt = new Date().toISOString();
    saveEpisodios(list);
    audit('episodio_cerrado', { id: epId });
    return true;
  }

  /* ========== Document meta on historial entries ========== */
  function normalizeDocMeta(entry) {
    if (!entry) return entry;
    if (!entry.estado || !HIS.ESTADOS.includes(entry.estado)) entry.estado = 'borrador';
    if (entry.version == null) entry.version = 1;
    if (!Array.isArray(entry.versions)) entry.versions = [];
    if (!entry.episodioId && entry.patientKey) {
      const ep = ensureEpisodioForPatient(entry.patientKey);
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

  function findEntry(id) {
    return getHistorialSafe().find(h => String(h.id) === String(id));
  }

  function updateEntry(id, patch) {
    const hist = getHistorialSafe();
    const i = hist.findIndex(h => String(h.id) === String(id));
    if (i < 0) return null;
    hist[i] = Object.assign({}, hist[i], patch);
    normalizeDocMeta(hist[i]);
    writeHistorial(hist);
    return hist[i];
  }

  /* ========== Alergias / meds por paciente ========== */
  function getPatientBag(mapKey, patientKey) {
    const map = lsGet(mapKey, {});
    return map[patientKey] || [];
  }
  function setPatientBag(mapKey, patientKey, arr) {
    const map = lsGet(mapKey, {});
    map[patientKey] = Array.isArray(arr) ? arr : [];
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

  function currentDocKind() {
    try {
      if (typeof global.docMode === 'string') {
        if (global.docMode === 'evol') return 'evol';
        if (global.docMode === 'interconsulta') return 'interconsulta';
      }
      const data = typeof global.getFormData === 'function' ? global.getFormData() : {};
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
  function getMisPendientes() {
    const actor = getActorName().toLowerCase();
    return getHistorialSafe()
      .map(normalizeDocMeta)
      .filter(h => {
        const st = h.estado || 'borrador';
        if (st === 'firmado' || st === 'publicado' || st === 'impreso') return false;
        // pendientes del médico actual o sin médico
        const med = ((h.data && h.data.med_nombre) || '').toLowerCase();
        if (!med || !actor || actor === 'usuario hc') return true;
        return med.includes(actor.slice(0, 12)) || actor.includes(med.slice(0, 12));
      })
      .slice(0, 40);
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

  /* ========== Outbox offline ========== */
  function enqueueOutbox(item) {
    const box = lsGet(HIS.KEYS.outbox, []);
    const itemId = item && item.entry && item.entry.id ? String(item.entry.id) : '';
    const dedupKey = itemId ? (String(item.type || 'patient') + ':' + itemId) : '';
    const nextItem = Object.assign({ t: Date.now(), tries: 0 }, item);
    if (dedupKey) {
      const idx = box.findIndex(x => x && String(x.type || 'patient') + ':' + String(x.entry && x.entry.id || '') === dedupKey);
      if (idx >= 0) {
        box[idx] = nextItem;
      } else {
        box.push(nextItem);
      }
    } else {
      box.push(nextItem);
    }
    lsSet(HIS.KEYS.outbox, box);
    updateSyncBadge();
  }
  function getOutbox() {
    return lsGet(HIS.KEYS.outbox, []);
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
    const remain = [];
    for (const item of box) {
      try {
        if (item.type === 'patient' && typeof global.syncPatientToCloud === 'function' && item.entry) {
          const res = await global.syncPatientToCloud(item.entry);
          if (!res || !res.ok) {
            item.tries = (item.tries || 0) + 1;
            if (item.tries < 8) remain.push(item);
          }
        } else {
          remain.push(item);
        }
      } catch (e) {
        item.tries = (item.tries || 0) + 1;
        if (item.tries < 8) remain.push(item);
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
    if (!online) {
      el.textContent = 'Sin conexión' + (n ? ' · ' + n + ' en cola' : '');
      el.className = 'his-sync-badge off';
    } else if (!hasCloud) {
      el.textContent = 'Modo local' + (n ? ' · ' + n + ' pendiente(s)' : '');
      el.className = 'his-sync-badge off';
    } else if (n) {
      el.textContent = 'Sync · ' + n + ' pendiente(s)';
      el.className = 'his-sync-badge pending';
    } else {
      el.textContent = 'Sincronizado';
      el.className = 'his-sync-badge ok';
    }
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

  /* ========== Delivery package checklist ========== */
  function getDeliveryChecklist() {
    const id = global.currentDocHistorialId;
    const entry = id ? findEntry(id) : null;
    const data = typeof global.getFormData === 'function' ? global.getFormData() : {};
    const checks = runChecklist(currentDocKind(), data);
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
  function renderChecklist(checks) {
    const host = document.getElementById('his_checklist');
    if (!host) return;
    if (!checks) {
      const data = typeof global.getFormData === 'function' ? global.getFormData() : {};
      checks = runChecklist(currentDocKind(), data);
    }
    const pending = checks.filter(c => !c.ok).length;
    host.innerHTML =
      '<div class="his-check-head">Completitud clínica ' +
      (pending ? '<span class="his-check-warn">' + pending + ' pendiente(s)</span>' : '<span class="his-check-ok">Listo para firmar</span>') +
      '</div><ul class="his-check-list">' +
      checks.map(c =>
        '<li class="' + (c.ok ? 'ok' : 'miss') + '">' +
        '<span class="his-check-ico">' + (c.ok ? '<svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" style="vertical-align:middle;"><polyline points="20 6 9 17 4 12"/></svg>' : '<svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" style="vertical-align:middle;"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>') + '</span> ' + escapeHtml(c.label) +
        '</li>'
      ).join('') +
      '</ul>';
  }

  function renderTimeline() {
    const host = document.getElementById('his_timeline');
    if (!host) return;
    const key = global.selectedPatientKey || patientKeyFromForm();
    if (!key) {
      host.innerHTML = '<p class="his-muted">Seleccione o cargue un paciente para ver su línea de tiempo.</p>';
      return;
    }
    const docs = getHistorialSafe()
      .filter(h => h.patientKey === key)
      .sort((a, b) => String(b.fecha || '').localeCompare(String(a.fecha || '')) || (Number(b.id) - Number(a.id)));
    const eps = getEpisodios().filter(e => e.patientKey === key);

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
      host.innerHTML = html;
      bindTimeline(host);
      return;
    }
    html += '<ul class="his-tl">' + docs.map(d => {
      normalizeDocMeta(d);
      const st = HIS.ESTADOS_LABEL[d.estado] || d.estado;
      return '<li class="his-tl-item estado-' + (d.estado || 'borrador') + '" data-doc-id="' + d.id + '" role="button" tabindex="0">' +
        '<div class="his-tl-dot"></div>' +
        '<div class="his-tl-body">' +
        '<div class="his-tl-top"><b>' + escapeHtml(d.tipo || 'Doc') + '</b> <span class="his-st">' + escapeHtml(st) + '</span></div>' +
        '<div class="his-tl-meta">' + escapeHtml(d.fecha || '') + (d.dx ? ' · ' + escapeHtml(String(d.dx).slice(0, 60)) : '') + '</div>' +
        (d.firmadoPor ? '<div class="his-tl-meta">Firmó: ' + escapeHtml(d.firmadoPor) + '</div>' : '') +
        '</div></li>';
    }).join('') + '</ul>';
    host.innerHTML = html;
    bindTimeline(host);
  }

  function bindTimeline(host) {
    host.querySelectorAll('[data-doc-id]').forEach(li => {
      const openItem = () => {
        const id = li.getAttribute('data-doc-id');
        openDocById(id);
      };
      li.addEventListener('click', openItem);
      li.addEventListener('keydown', (ev) => {
        if (ev.key === 'Enter' || ev.key === ' ') {
          ev.preventDefault();
          openItem();
        }
      });
    });
    host.querySelectorAll('[data-ep-close]').forEach(btn => {
      btn.addEventListener('click', (ev) => {
        ev.stopPropagation();
        cerrarEpisodio(btn.getAttribute('data-ep-close'));
        renderTimeline();
        toastHis('Episodio cerrado');
      });
    });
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

  function patientKeyFromForm() {
    try {
      if (typeof global.patientKeyFromNombre === 'function') {
        const data = global.getFormData ? global.getFormData() : {};
        const n = data.nombre || [data.apellido_paterno, data.apellido_materno, data.nombres].filter(Boolean).join(' ');
        return global.patientKeyFromNombre(n);
      }
    } catch (e) {}
    return global.selectedPatientKey || '';
  }

  function renderPatientBar() {
    const hint = document.getElementById('lr_view_hint');
    const view = (document.body.className.match(/app-view-(\w+)/) || [])[1] || global.currentAppView || 'documento';
    if (hint) {
      if (view === 'menu') {
        hint.textContent = 'Listado · Nuevo documento o abra un expediente.';
      } else if (view === 'recepcion') {
        hint.textContent = 'Cola de impresión';
      } else if (view === 'config') {
        hint.textContent = 'Ajustes en el panel central.';
      } else {
        hint.textContent = 'Herramientas clínicas';
      }
    }

    // Nombre/estado del paciente: barra sobre el formulario (no en el rail izquierdo)
    const bar = document.getElementById('doc_context_bar');
    const nameEl = document.getElementById('dcb_patient_name');
    const metaEl = document.getElementById('dcb_patient_meta');
    const stateEl = document.getElementById('dcb_doc_state');
    const alEl = document.getElementById('dcb_alergias');
    if (!bar || !nameEl) return;

    if (view !== 'documento') {
      bar.setAttribute('hidden', '');
      return;
    }
    bar.removeAttribute('hidden');

    const data = typeof global.getFormData === 'function' ? global.getFormData() : {};
    const nombre = (data.nombre || [data.apellido_paterno, data.apellido_materno, data.nombres].filter(Boolean).join(' ') || '').trim();
    const key = global.selectedPatientKey || patientKeyFromForm();
    const entry = global.currentDocHistorialId ? findEntry(global.currentDocHistorialId) : null;
    if (entry) normalizeDocMeta(entry);
    const edadRaw = String(data.edad || '').trim();
    const edad = edadRaw ? (/^\d+$/.test(edadRaw) ? (edadRaw + ' años') : edadRaw) : '';
    const exp = data.expediente || data.aseguradora || '';
    const st = entry ? (HIS.ESTADOS_LABEL[entry.estado] || entry.estado) : 'Sin guardar';
    const stClass = entry ? (entry.estado || 'borrador') : 'none';
    const al = key ? getPatientBag(HIS.KEYS.alergias, key) : [];
    const nDocs = key ? getHistorialSafe().filter(h => h.patientKey === key).length : 0;

    nameEl.textContent = nombre || 'Sin paciente cargado';
    nameEl.classList.toggle('dcb-empty', !nombre);
    const mobileDocTitle = document.getElementById('mobile_doc_title');
    if (mobileDocTitle) {
      mobileDocTitle.textContent = nombre || 'Nuevo documento';
    }
    if (metaEl) {
      const bits = [];
      if (edad) bits.push(edad);
      if (exp) bits.push(String(exp));
      if (nDocs) bits.push(nDocs + ' doc(s)');
      if (data.med_nombre) bits.push(data.med_nombre);
      metaEl.textContent = bits.join(' · ') || 'Complete la ficha o abra un expediente del listado';
    }
    if (stateEl) {
      stateEl.textContent = st;
      stateEl.className = 'dcb-state estado-' + stClass;
      stateEl.dataset.docEstado = st;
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
      btnPrevia.title = hasPatient
        ? ('Ver atenciones previas de ' + (nombre || 'este paciente') + (nDocs ? (' (' + nDocs + ')') : ''))
        : 'Cargue un paciente para ver atenciones previas';
    }
    if (alEl) {
      if (al.length) {
        alEl.hidden = false;
        alEl.textContent = 'Alergias: ' + al.join(', ');
      } else {
        alEl.hidden = true;
        alEl.textContent = '';
      }
    }
    updateEstadoSelect();
  }

  function renderPendientes() {
    const host = document.getElementById('his_pendientes');
    const badge = document.getElementById('menu_pend_badge');
    const list = getMisPendientes();
    const n = list.length;
    if (badge) {
      badge.textContent = String(n);
      badge.classList.toggle('has-items', n > 0);
      badge.classList.toggle('warn', n >= 5);
      badge.title = n ? (n + ' documento(s) sin firmar') : 'Sin pendientes';
    }
    if (!host) return;
    if (!list.length) {
      host.innerHTML = '<p class="his-muted">No hay documentos pendientes de firma.</p>';
      return;
    }
    host.innerHTML = '<ul class="his-pend-list">' + list.map(h =>
      '<li data-doc-id="' + h.id + '" role="button" tabindex="0">' +
      '<b>' + escapeHtml(h.nombre || '') + '</b> · ' + escapeHtml(h.tipo || '') +
      '<div class="his-tl-meta">' + escapeHtml(h.fecha || '') + ' · ' + escapeHtml(HIS.ESTADOS_LABEL[h.estado] || 'borrador') +
      (h.dx ? ' · ' + escapeHtml(String(h.dx).slice(0, 50)) : '') + '</div></li>'
    ).join('') + '</ul>';
    host.querySelectorAll('[data-doc-id]').forEach(li => {
      const openItem = () => openDocById(li.getAttribute('data-doc-id'));
      li.addEventListener('click', openItem);
      li.addEventListener('keydown', (ev) => {
        if (ev.key === 'Enter' || ev.key === ' ') {
          ev.preventDefault();
          openItem();
        }
      });
    });
  }

  function renderMacros() {
    const host = document.getElementById('his_macros');
    if (!host) return;
    const macros = getMacros();
    host.innerHTML = macros.map(m =>
      '<button type="button" class="his-macro-chip" data-macro="' + escapeHtml(m.id) + '" title="' + escapeHtml(m.text) + '">' +
      escapeHtml(m.label) + '</button>'
    ).join('');
    host.querySelectorAll('[data-macro]').forEach(btn => {
      btn.addEventListener('click', () => {
        const m = getMacros().find(x => x.id === btn.getAttribute('data-macro'));
        if (m) insertMacro(m.text);
      });
    });
  }

  function renderDelivery() {
    const host = document.getElementById('his_delivery');
    if (!host) return;
    const pack = getDeliveryChecklist();
    const all = pack.entrega.concat(pack.clinico.map(c => ({ label: c.label, ok: c.ok })));
    host.innerHTML = '<ul class="his-check-list compact">' + all.map(c =>
      '<li class="' + (c.ok ? 'ok' : 'miss') + '"><span class="his-check-ico">' + (c.ok ? '<svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" style="vertical-align:middle;"><polyline points="20 6 9 17 4 12"/></svg>' : '<svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true" style="vertical-align:middle;"><circle cx="12" cy="12" r="9"/></svg>') + '</span> ' + escapeHtml(c.label) + '</li>'
    ).join('') + '</ul>';
  }

  function renderMetrics() {
    const host = document.getElementById('his_metrics');
    if (!host) return;
    const m = lsGet(HIS.KEYS.metrics, {});
    const hist = getHistorialSafe();
    const firmados = hist.filter(h => h.estado === 'firmado' || h.estado === 'publicado').length;
    host.innerHTML =
      '<div class="his-metric"><b>' + hist.length + '</b><span>Docs</span></div>' +
      '<div class="his-metric"><b>' + firmados + '</b><span>Firmados</span></div>' +
      '<div class="his-metric"><b>' + (m.firmas || 0) + '</b><span>Firmas sesión</span></div>' +
      '<div class="his-metric"><b>' + getOutbox().length + '</b><span>Cola sync</span></div>' +
      '<div class="his-metric"><b>' + (m.exports || 0) + '</b><span>Exports</span></div>';
  }

  function refreshHisChrome() {
    if (typeof document !== 'undefined' && document.body) {
      if (document.body.classList.contains('app-view-menu') || document.body.classList.contains('app-view-config')) {
        try { renderPendientes(); } catch (e) {}
        try { updateSyncBadge(); } catch (e) {}
        return;
      }
    }
    try { renderPatientBar(); } catch (e) {}
    try { renderChecklist(); } catch (e) {}
    try { renderTimeline(); } catch (e) {}
    try { renderPendientes(); } catch (e) {}
    try { renderMacros(); } catch (e) {}
    try { renderDelivery(); } catch (e) {}
    try { renderMetrics(); } catch (e) {}
    try { updateSyncBadge(); } catch (e) {}
    try { updateEstadoSelect(); } catch (e) {}
  }

  function updateEstadoSelect() {
    const sel = document.getElementById('his_estado_select');
    const btnFirmar = document.getElementById('his_btn_firmar');
    const btnReopen = document.getElementById('his_btn_reopen');
    const entry = global.currentDocHistorialId ? findEntry(global.currentDocHistorialId) : null;
    if (entry) normalizeDocMeta(entry);
    const isLocked = Boolean(entry && (entry.locked || entry.estado === 'firmado' || entry.estado === 'publicado'));
    const isAdmin = getRole() === 'admin';
    if (sel) {
      sel.value = entry ? (entry.estado || 'borrador') : 'borrador';
      sel.disabled = !entry || (isLocked && !isAdmin);
    }
    if (btnFirmar) {
      btnFirmar.hidden = isLocked;
      btnFirmar.disabled = !entry || !canEdit();
      btnFirmar.title = !entry ? 'Guarde el documento antes de firmar' : 'Firmar y bloquear el documento actual';
    }
    if (btnReopen) {
      btnReopen.hidden = !isLocked;
      if (isLocked) {
        const signedAtMs = entry.firmadoAt ? new Date(entry.firmadoAt).getTime() : 0;
        const elapsedMin = signedAtMs ? (Date.now() - signedAtMs) / 60000 : 999;
        btnReopen.textContent = (elapsedMin <= 30 || isAdmin) ? 'Reabrir' : 'Aclaratoria';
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
  function renderHisSearchResults(q) {
    const list = document.getElementById('his_search_list');
    if (!list) return;
    const hits = searchGlobal(q);
    if (!hits.length) {
      list.innerHTML = '<div class="cmd-empty">Sin resultados. Pruebe nombre, diagnóstico, fecha o CURP.</div>';
      return;
    }
    list.innerHTML = hits.map((h, i) =>
      '<button type="button" class="cmd-item" data-hi="' + i + '">' +
      '<span><b>' + escapeHtml(h.title) + '</b><br><small style="color:#64748b">' + escapeHtml(h.sub) +
      (h.dx ? ' · ' + escapeHtml(String(h.dx).slice(0, 40)) : '') + '</small></span>' +
      '<kbd>' + escapeHtml(h.kind) + '</kbd></button>'
    ).join('');
    const arr = hits;
    list.querySelectorAll('[data-hi]').forEach(btn => {
      btn.addEventListener('click', () => {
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
    });
  }

  /* ========== Hooks into existing save pipeline ========== */
  function enhanceEntryOnSave(entry) {
    if (!entry) return entry;
    normalizeDocMeta(entry);
    if (!entry.estado) entry.estado = 'borrador';
    if (!entry.episodioId && entry.patientKey) {
      const ep = ensureEpisodioForPatient(entry.patientKey, {
        servicio: entry.servicio || document.getElementById('his_servicio_select')?.value || 'consulta'
      });
      if (ep) entry.episodioId = ep.id;
    }
    // version bump on content change if already had versions
    if (!entry.locked) {
      entry.updatedAt = new Date().toISOString();
      entry.updatedBy = getActorName();
    }
    // persist alergias from form field if present
    try {
      const data = entry.data || {};
      if (data.alergias_lista && entry.patientKey) {
        const arr = String(data.alergias_lista).split(/[;,\n]/).map(s => s.trim()).filter(Boolean);
        setPatientBag(HIS.KEYS.alergias, entry.patientKey, arr);
      }
    } catch (e) {}
    return entry;
  }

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
          enhanceEntryOnSave(entry);
          // rewrite with meta
          const hist = getHistorialSafe();
          const i = hist.findIndex(h => String(h.id) === String(entry.id));
          if (i >= 0) {
            hist[i] = Object.assign({}, hist[i], entry);
            normalizeDocMeta(hist[i]);
            writeHistorial(hist);
          }
          audit('save', { id: entry.id, patientKey: entry.patientKey, estado: entry.estado });
          bumpMetric('saves');
          // outbox if offline cloud fail path is separate
          if (!navigator.onLine) {
            enqueueOutbox({ type: 'patient', entry: hist[i] || entry });
          }
          setTimeout(refreshHisChrome, 50);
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
              renderPendientes();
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

    // Disable old % progress updater noise — hide element
    const prog = document.getElementById('hc_progress_wrap');
    if (prog) prog.style.display = 'none';
    if (typeof global.updateFormCompleteness === 'function') {
      global.updateFormCompleteness = function () {
        try { renderChecklist(); } catch (e) {}
        try { renderDelivery(); } catch (e) {}
      };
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
          ep.servicio = serv.value;
          const list = getEpisodios();
          const i = list.findIndex(e => e.id === ep.id);
          if (i >= 0) {
            list[i].servicio = serv.value;
            saveEpisodios(list);
          }
        }
        refreshHisChrome();
      };
    }
    const searchInp = document.getElementById('his_search_input');
    if (searchInp) {
      searchInp.addEventListener('input', () => renderHisSearchResults(searchInp.value));
      searchInp.addEventListener('keydown', (ev) => {
        if (ev.key === 'Escape') closeHisSearch();
      });
    }
    document.getElementById('his_search_backdrop')?.addEventListener('click', (e) => {
      if (e.target.id === 'his_search_backdrop') closeHisSearch();
    });
    document.getElementById('his_btn_add_alergia')?.addEventListener('click', () => {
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
    const reopenEl = document.getElementById('his_btn_reopen');
    if (reopenEl && !reopenEl.getAttribute('onclick')) {
      reopenEl.addEventListener('click', reabrirDocumentoActual);
    }
    const flushEl = document.getElementById('his_btn_flush');
    if (flushEl && !flushEl.getAttribute('onclick')) {
      flushEl.addEventListener('click', () => {
        flushOutbox().then(r => toastHis(r.left ? r.left + ' en cola' : 'Sincronización al día'));
      });
    }
  }

  function migrateHistorialMeta() {
    try {
      const hist = getHistorialSafe();
      let changed = false;
      hist.forEach(h => {
        if (!h.estado) {
          normalizeDocMeta(h);
          changed = true;
        }
      });
      if (changed) writeHistorial(hist);
    } catch (e) {}
  }

  function boot() {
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
    document.addEventListener('input', (ev) => {
      if (!document.body.classList.contains('app-view-documento')) return;
      const t = ev && ev.target;
      if (!t || !t.closest || !t.closest('#print-area')) return;
      clearTimeout(global._hisCheckT);
      global._hisCheckT = setTimeout(() => {
        try { renderChecklist(); } catch (e) {}
        try { renderPatientBar(); } catch (e) {}
        try { renderDelivery(); } catch (e) {}
      }, 300);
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
