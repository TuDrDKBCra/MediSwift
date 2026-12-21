/**
 * Ache-Swift · Oferta C4 — perfiles de sesión
 *
 * - Perfil del usuario activo (preferencias personales)
 * - Perfil "default del hospital" (plantilla para usuarios nuevos)
 * - Aseguradoras = catálogo de unidad (compartido), no del perfil personal
 *
 * API: window.AcheSession
 */
(function (global) {
  'use strict';

  const VERSION = 1;
  const KEYS = {
    session: 'hc_c4_session_v1',
    users: 'hc_c4_users_v1',
    defaultProfile: 'hc_c4_profile_default_v1',
    profilePrefix: 'hc_c4_profile_user_',
    legacyMigrated: 'hc_c4_migrated_v1'
  };

  const PRIMARY_ID = 'primary';
  let _bootstrapped = false;
  const _c4Cache = Object.create(null);

  function isCacheableC4Key(k) {
    return (
      k === KEYS.session ||
      k === KEYS.users ||
      k === KEYS.defaultProfile ||
      k === KEYS.legacyMigrated ||
      String(k || '').indexOf(KEYS.profilePrefix) === 0
    );
  }

  function invalidateC4Cache(key) {
    if (!key) {
      Object.keys(_c4Cache).forEach(function (k) { delete _c4Cache[k]; });
      _bootstrapped = false;
      return;
    }
    delete _c4Cache[key];
    if (key === KEYS.legacyMigrated || key === KEYS.users || key === KEYS.session || key === KEYS.defaultProfile) {
      _bootstrapped = false;
    }
  }

  if (typeof global.addEventListener === 'function') {
    global.addEventListener('storage', function (ev) {
      if (!ev || !ev.key) {
        invalidateC4Cache();
      } else if (isCacheableC4Key(ev.key)) {
        invalidateC4Cache(ev.key);
      }
    });
  }

  function clinicScopedKey(baseKey) {
    try {
      var cid = typeof global.getClinicId === 'function' ? String(global.getClinicId() || '').trim() : '';
      if (!cid || cid === 'mediswift-flagship' || cid === 'default') return baseKey;
      return cid + '__' + baseKey;
    } catch (e) {
      return baseKey;
    }
  }

  function lsGet(k, fallback) {
    var scoped = clinicScopedKey(k);
    if (isCacheableC4Key(k) && Object.prototype.hasOwnProperty.call(_c4Cache, scoped)) {
      const cached = _c4Cache[scoped];
      return cached === undefined ? fallback : cached;
    }
    try {
      let raw = localStorage.getItem(scoped);
      if ((raw == null || raw === '') && scoped !== k) {
        // Respaldo de lectura legacy para migración transparente por clínica
        raw = localStorage.getItem(k);
      }
      if (raw == null || raw === '') {
        if (isCacheableC4Key(k)) _c4Cache[scoped] = undefined;
        return fallback;
      }
      const parsed = JSON.parse(raw);
      if (isCacheableC4Key(k)) _c4Cache[scoped] = parsed;
      return parsed;
    } catch (e) {
      return fallback;
    }
  }

  function lsSet(k, val) {
    var scoped = clinicScopedKey(k);
    try {
      localStorage.setItem(scoped, JSON.stringify(val));
      if (isCacheableC4Key(k)) _c4Cache[scoped] = val;
      return true;
    } catch (e) {
      console.warn('[C4] lsSet', scoped, e);
      return false;
    }
  }

  function lsGetRaw(k) {
    var scoped = clinicScopedKey(k);
    if (k === KEYS.legacyMigrated && Object.prototype.hasOwnProperty.call(_c4Cache, scoped)) {
      return _c4Cache[scoped];
    }
    try {
      let raw = localStorage.getItem(scoped);
      if ((raw == null || raw === '') && scoped !== k) {
        raw = localStorage.getItem(k);
      }
      if (k === KEYS.legacyMigrated) _c4Cache[scoped] = raw;
      return raw;
    } catch (e) { return null; }
  }

  function toast(msg) {
    if (typeof global.toast === 'function') global.toast(msg);
  }

  function getSession() {
    const s = lsGet(KEYS.session, null);
    if (s && s.currentUserId) return s;
    return { version: VERSION, currentUserId: PRIMARY_ID, updatedAt: null };
  }

  function setSession(patch) {
    const cur = getSession();
    const next = Object.assign({}, cur, patch, { version: VERSION });
    lsSet(KEYS.session, next);
    return next;
  }

  function getUsers() {
    const list = lsGet(KEYS.users, null);
    if (Array.isArray(list) && list.length) {
      return list.map(function (u) { return Object.assign({}, u); });
    }
    return [{
      id: PRIMARY_ID,
      nombre: 'Usuario principal',
      role: 'admin',
      isPrimary: true,
      createdAt: new Date().toISOString()
    }];
  }

  function saveUsers(list) {
    lsSet(KEYS.users, list);
    return list;
  }

  function profileKey(userId) {
    return KEYS.profilePrefix + String(userId || PRIMARY_ID);
  }

  function emptyPersonalProfile(label) {
    return {
      version: VERSION,
      kind: 'user',
      label: label || 'Usuario',
      updatedAt: null,
      prefill: {},
      prefillNames: [],
      shortcuts: {},
      uiPrefs: null,
      theme: null,
      notes: ''
    };
  }

  /** Plantilla hospital: sin prefill personal ni firma/sello del médico principal */
  function emptyDefaultProfile() {
    return {
      version: VERSION,
      kind: 'default',
      label: 'Configuración por defecto del hospital',
      updatedAt: null,
      prefill: {},
      prefillNames: [],
      shortcuts: {},
      uiPrefs: null,
      theme: null,
      notes: 'Plantilla para usuarios nuevos. No incluye datos personales del administrador.'
    };
  }

  /**
   * Captura el estado actual de la sesión en este navegador
   * (lo que el médico "siente" como su configuración).
   */
  function captureCurrentConfig() {
    let prefill = {};
    let prefillNames = [];
    let shortcuts = {};
    let uiPrefs = null;
    let theme = null;

    try { prefill = JSON.parse(lsGetRaw('hc_nom004_defaults') || '{}') || {}; } catch (e) {}
    try { prefillNames = JSON.parse(lsGetRaw('hc_nom004_default_names') || '[]') || []; } catch (e) {}
    try { shortcuts = JSON.parse(lsGetRaw('hc_cmd_shortcuts_v1') || '{}') || {}; } catch (e) {}
    try { uiPrefs = JSON.parse(lsGetRaw('hc_ui_prefs') || 'null'); } catch (e) {}
    try { theme = JSON.parse(lsGetRaw('hc_theme_config') || 'null'); } catch (e) {}

    // Si hay API de atajos, preferirla
    try {
      if (typeof global.loadShortcutsMap === 'function') {
        shortcuts = global.loadShortcutsMap() || shortcuts;
      }
    } catch (e) {}
    try {
      if (typeof global.getUiPrefs === 'function') {
        uiPrefs = global.getUiPrefs();
      }
    } catch (e) {}

    // Si hay valores activos en el formulario o en el pie de nota, capturarlos para no perder ediciones
    // Nota: med_estab y med_dom pertenecen exclusivamente a la institución activa (AcheInstituciones)
    if (typeof document !== 'undefined') {
      const domFields = [
        'med_nombre', 'med_cedula', 'med_universidad', 'med_caracter',
        'med_sello', 'med_firma',
        'habitus', 'plan', 'pronostico', 'pronostico_fund', 'estudios'
      ];
      delete prefill.med_estab;
      delete prefill.med_dom;
      delete prefill.med_clues;
      domFields.forEach(function (f) {
        const inp = document.querySelector('#print-area [name="' + f + '"]') ||
                    document.querySelector('[name="' + f + '"]') ||
                    document.getElementById(f);
        if (inp && typeof inp.value === 'string' && inp.value.trim()) {
          prefill[f] = inp.value.trim();
        }
      });
      lsSet('hc_nom004_defaults', prefill);
    }

    return {
      version: VERSION,
      kind: 'user',
      updatedAt: new Date().toISOString(),
      prefill: prefill,
      prefillNames: Array.isArray(prefillNames) ? prefillNames : [],
      shortcuts: shortcuts || {},
      uiPrefs: uiPrefs,
      theme: theme,
      // Snapshot de campos médico (redundante con prefill, útil para UI)
      medico: {
        med_nombre: prefill.med_nombre || '',
        med_cedula: prefill.med_cedula || '',
        med_universidad: prefill.med_universidad || '',
        med_caracter: prefill.med_caracter || '',
        med_firma: prefill.med_firma || '',
        med_sello: prefill.med_sello || '',
        med_estab: prefill.med_estab || '',
        med_dom: prefill.med_dom || ''
      }
    };
  }

  /**
   * Perfil "default" a partir del actual: quita identidad personal del médico.
   * Conserva atajos/tema solo si se pide (por defecto: atajos vacíos = defaults de app).
   */
  function buildDefaultFromCurrent(opts) {
    opts = opts || {};
    const cap = captureCurrentConfig();
    const strippedPrefill = Object.assign({}, cap.prefill);
    // Quitar campos personales del médico
    [
      'med_nombre', 'med_cedula', 'med_firma', 'med_sello', 'med_caracter',
      'med_dom', 'med_fecha'
    ].forEach(function (k) { delete strippedPrefill[k]; });
    // Conservar establecimiento hospitalario si existe
    if (cap.prefill && cap.prefill.med_estab) {
      strippedPrefill.med_estab = cap.prefill.med_estab;
    }

    const names = (cap.prefillNames || []).filter(function (n) {
      return [
        'med_nombre', 'med_cedula', 'med_firma', 'med_sello', 'med_caracter',
        'med_dom', 'med_fecha'
      ].indexOf(n) === -1;
    });

    return {
      version: VERSION,
      kind: 'default',
      label: 'Configuración por defecto del hospital',
      updatedAt: new Date().toISOString(),
      prefill: strippedPrefill,
      prefillNames: names,
      shortcuts: opts.includeShortcuts ? (cap.shortcuts || {}) : {},
      uiPrefs: opts.includeUiPrefs ? cap.uiPrefs : null,
      theme: opts.includeTheme ? cap.theme : null,
      notes: 'Generada desde la sesión del administrador, sin firma/nombre personal.',
      medico: {
        med_nombre: '',
        med_cedula: '',
        med_firma: '',
        med_sello: '',
        med_caracter: '',
        med_estab: strippedPrefill.med_estab || ((global.AcheInstituciones && typeof global.AcheInstituciones.getActive === 'function' && global.AcheInstituciones.getActive() && global.AcheInstituciones.getActive().name) || (typeof global.getAcheActiveHospitalName === 'function' ? global.getAcheActiveHospitalName() : '')),
        med_dom: ''
      }
    };
  }

  function applyProfileToSession(profile, opts) {
    opts = opts || {};
    if (!profile) return false;
    try {
      if (profile.prefill && typeof profile.prefill === 'object') {
        localStorage.setItem('hc_nom004_defaults', JSON.stringify(profile.prefill));
      }
      if (Array.isArray(profile.prefillNames)) {
        localStorage.setItem('hc_nom004_default_names', JSON.stringify(profile.prefillNames));
      }
      if (profile.shortcuts && typeof profile.shortcuts === 'object') {
        localStorage.setItem('hc_cmd_shortcuts_v1', JSON.stringify(profile.shortcuts));
        if (typeof global.persistShortcutsMap === 'function') {
          try { global.persistShortcutsMap(profile.shortcuts); } catch (e) {}
        }
      }
      if (profile.uiPrefs && typeof profile.uiPrefs === 'object') {
        localStorage.setItem('hc_ui_prefs', JSON.stringify(profile.uiPrefs));
      }
      if (profile.theme && typeof profile.theme === 'object') {
        localStorage.setItem('hc_theme_config', JSON.stringify(profile.theme));
        if (typeof global.applyThemeConfig === 'function') {
          try { global.applyThemeConfig(profile.theme); } catch (e) {}
        } else if (typeof global.loadThemeConfig === 'function') {
          try { global.loadThemeConfig(); } catch (e) {}
        }
      } else if (opts.clearTheme) {
        try { localStorage.removeItem('hc_theme_config'); } catch (e) {}
      }
      // Aplicar prefill al formulario visible
      if (typeof global.aplicarDefaults === 'function' && opts.applyForm !== false) {
        try { global.aplicarDefaults(); } catch (e) {}
      }
      if (typeof global.refreshShortcutsUiHints === 'function') {
        try { global.refreshShortcutsUiHints(); } catch (e) {}
      }
      return true;
    } catch (e) {
      console.error('[C4] applyProfile', e);
      return false;
    }
  }

  function getUserProfile(userId) {
    userId = userId || getSession().currentUserId || PRIMARY_ID;
    const p = lsGet(profileKey(userId), null);
    return p || null;
  }

  function saveUserProfile(userId, profile) {
    userId = userId || getSession().currentUserId || PRIMARY_ID;
    const next = Object.assign({}, profile, {
      version: VERSION,
      kind: 'user',
      userId: userId,
      updatedAt: new Date().toISOString()
    });
    lsSet(profileKey(userId), next);
    return next;
  }

  function getDefaultProfile() {
    return lsGet(KEYS.defaultProfile, null) || emptyDefaultProfile();
  }

  function saveDefaultProfile(profile) {
    const next = Object.assign({}, profile, {
      version: VERSION,
      kind: 'default',
      updatedAt: new Date().toISOString()
    });
    lsSet(KEYS.defaultProfile, next);
    // Nube opcional (multi-PC)
    try {
      if (typeof global.pushSharedSetting === 'function') {
        global.pushSharedSetting('hc_c4_profile_default', { profile: next }).catch(function () {});
      }
    } catch (e) {}
    return next;
  }

  /** Guarda la sesión actual como perfil del usuario activo */
  function saveMySession(opts) {
    opts = opts || {};
    const session = getSession();
    const userId = session.currentUserId || PRIMARY_ID;
    const cap = captureCurrentConfig();
    const users = getUsers();
    const me = users.find(function (u) { return u.id === userId; });
    if (me && cap.medico && cap.medico.med_nombre) {
      me.nombre = String(cap.medico.med_nombre).slice(0, 80) || me.nombre;
      saveUsers(users);
    }
    if (cap.prefill && typeof cap.prefill === 'object') {
      lsSet('hc_nom004_defaults', cap.prefill);
      if (Array.isArray(cap.prefillNames)) {
        lsSet('hc_nom004_default_names', cap.prefillNames);
      }
    }
    const saved = saveUserProfile(userId, Object.assign({}, cap, {
      label: (me && me.nombre) || 'Mi sesión'
    }));

    // Push perfil a nube (por id) — no pisa el prefill legacy global a menos que sea primary
    try {
      if (typeof global.pushSharedSetting === 'function') {
        global.pushSharedSetting('hc_c4_profile_' + userId, { profile: saved }).catch(function () {});
      }
    } catch (e) {}

    // Compat: si es primary, también actualiza prefill compartido legacy (multi-PC actual)
    if (userId === PRIMARY_ID && opts.syncLegacyPrefill !== false) {
      try {
        if (typeof global.pushSharedSetting === 'function' && cap.prefill) {
          global.pushSharedSetting('hc_prefill_defaults', {
            data: cap.prefill,
            names: cap.prefillNames || []
          }).catch(function () {});
        }
      } catch (e) {}
    }

    setSession({ updatedAt: saved.updatedAt });
    // Asegurar que el médico de esta cuenta esté en el catálogo de firmantes
    try {
      if (global.AcheMedicos && typeof global.AcheMedicos.ensureSesionInCatalog === 'function') {
        global.AcheMedicos.ensureSesionInCatalog();
      }
    } catch (e) {}
    try { refreshActiveUserRail(); } catch (e) {}
    if (!opts.silent) toast('Configuración de sesión guardada (' + (saved.label || userId) + ')');
    return saved;
  }

  /** Publica plantilla default del hospital (sin datos personales) */
  function publishHospitalDefault(opts) {
    opts = opts || {};
    const def = buildDefaultFromCurrent(opts);
    saveDefaultProfile(def);
    if (!opts.silent) {
      toast('Configuración por defecto del hospital actualizada');
    }
    return def;
  }

  /**
   * Crea un usuario nuevo desde el default del hospital (NO desde el perfil primary).
   * Listo para cuando generen usuarios individuales.
   */
  function createUserFromDefault(nombre, role) {
    const id = 'u_' + Date.now().toString(36) + '_' + Math.random().toString(36).slice(2, 6);
    const users = getUsers();
    const entry = {
      id: id,
      nombre: (nombre || 'Nuevo usuario').trim() || 'Nuevo usuario',
      role: role || 'medico',
      isPrimary: false,
      createdAt: new Date().toISOString()
    };
    users.push(entry);
    saveUsers(users);

    const def = getDefaultProfile();
    const profile = Object.assign({}, emptyPersonalProfile(entry.nombre), {
      prefill: Object.assign({}, def.prefill || {}),
      prefillNames: (def.prefillNames || []).slice(),
      shortcuts: Object.assign({}, def.shortcuts || {}),
      uiPrefs: def.uiPrefs ? JSON.parse(JSON.stringify(def.uiPrefs)) : null,
      theme: def.theme ? JSON.parse(JSON.stringify(def.theme)) : null,
      label: entry.nombre,
      userId: id,
      updatedAt: new Date().toISOString(),
      source: 'hospital_default'
    });
    // Nombre del médico en prefill vacío o genérico
    if (!profile.prefill.med_nombre) {
      profile.prefill.med_nombre = entry.nombre;
    }
    saveUserProfile(id, profile);
    toast('Usuario creado desde default: ' + entry.nombre);
    return { user: entry, profile: profile };
  }

  /** Cambia de usuario activo y aplica su perfil */
  function switchUser(userId) {
    // Guardar sesión actual antes de cambiar
    try { saveMySession({ silent: true }); } catch (e) {}
    const users = getUsers();
    const u = users.find(function (x) { return x.id === userId; });
    if (!u) {
      toast('Usuario no encontrado');
      return false;
    }
    let profile = getUserProfile(userId);
    if (!profile) {
      // Si nunca guardó, clonar default
      const def = getDefaultProfile();
      profile = Object.assign({}, emptyPersonalProfile(u.nombre), {
        prefill: Object.assign({}, def.prefill || {}),
        prefillNames: (def.prefillNames || []).slice(),
        userId: userId
      });
      saveUserProfile(userId, profile);
    }
    applyProfileToSession(profile, { applyForm: true });
    setSession({ currentUserId: userId, updatedAt: new Date().toISOString() });
    toast('Sesión: ' + (u.nombre || userId));
    refreshConfigUi();
    // Sincronizar firmante del pie de HC con el médico en sesión
    try {
      if (global.AcheMedicos && typeof global.AcheMedicos.ensureInjected === 'function') {
        global.AcheMedicos.ensureInjected({ preferSession: true, forceApply: true });
      }
    } catch (e) {}
    try { refreshActiveUserRail(); } catch (e) {}
    return true;
  }

  function ensureBootstrap() {
    if (_bootstrapped) return;
    // Usuarios
    let users = lsGet(KEYS.users, null);
    if (!Array.isArray(users) || !users.length) {
      users = [{
        id: PRIMARY_ID,
        nombre: 'Usuario principal',
        role: 'admin',
        isPrimary: true,
        createdAt: new Date().toISOString()
      }];
      saveUsers(users);
    }
    // Sesión
    const session = getSession();
    if (!session.currentUserId) setSession({ currentUserId: PRIMARY_ID });

    // Migrar una vez: capturar estado actual → perfil primary + default hospital
    if (!lsGetRaw(KEYS.legacyMigrated)) {
      const cap = captureCurrentConfig();
      if (cap.medico && cap.medico.med_nombre) {
        users = getUsers();
        const p = users.find(function (u) { return u.id === PRIMARY_ID; });
        if (p) {
          p.nombre = String(cap.medico.med_nombre).slice(0, 80);
          saveUsers(users);
        }
      }
      if (!getUserProfile(PRIMARY_ID)) {
        saveUserProfile(PRIMARY_ID, Object.assign({}, cap, {
          label: (cap.medico && cap.medico.med_nombre) || 'Usuario principal',
          userId: PRIMARY_ID
        }));
      }
      if (!lsGet(KEYS.defaultProfile, null)) {
        saveDefaultProfile(buildDefaultFromCurrent({ includeShortcuts: false }));
      }
      try {
        localStorage.setItem(KEYS.legacyMigrated, '1');
        _c4Cache[KEYS.legacyMigrated] = '1';
      } catch (e) {}
    }

    // Default profile always exists
    if (!lsGet(KEYS.defaultProfile, null)) {
      saveDefaultProfile(emptyDefaultProfile());
    }
    _bootstrapped = true;
  }

  function getStatusSummary() {
    ensureBootstrap();
    const session = getSession();
    const users = getUsers();
    const me = users.find(function (u) { return u.id === session.currentUserId; }) || users[0];
    const myProf = getUserProfile(session.currentUserId);
    const def = getDefaultProfile();
    let asegCount = 0;
    try {
      if (typeof global.getAseguradorasList === 'function') {
        asegCount = (global.getAseguradorasList() || []).length;
      } else {
        const raw = JSON.parse(lsGetRaw('hc_aseguradoras_cat') || '[]');
        asegCount = Array.isArray(raw) ? raw.length : 0;
      }
    } catch (e) {}
    return {
      currentUserId: session.currentUserId,
      currentUserName: me ? me.nombre : session.currentUserId,
      usersCount: users.length,
      myProfileAt: myProf && myProf.updatedAt ? myProf.updatedAt : null,
      defaultAt: def && def.updatedAt ? def.updatedAt : null,
      prefillKeys: myProf && myProf.prefill ? Object.keys(myProf.prefill).length : 0,
      aseguradorasVigentes: asegCount
    };
  }

  function refreshActiveUserRail() {
    try {
      if (typeof global.refreshLeftRailUser === 'function') {
        global.refreshLeftRailUser();
        return;
      }
    } catch (e) {}
    // Fallback si index aún no expuso refreshLeftRailUser
    const label = document.getElementById('lr_user_label');
    if (!label) return;
    const s = getStatusSummary();
    label.textContent = s.currentUserName || 'Usuario';
    label.title = 'Usuario en sesión: ' + (s.currentUserName || '');
  }

  function refreshConfigUi() {
    const s = getStatusSummary();
    const el = document.getElementById('cfg_c4_status');
    if (el) {
      const fmt = function (iso) {
        if (!iso) return 'aún no guardada';
        try { return String(iso).replace('T', ' ').slice(0, 19); } catch (e) { return iso; }
      };
      el.innerHTML =
        '<b>Usuario activo:</b> ' + escapeHtml(s.currentUserName) +
        ' <span style="color:#94a3b8;">(' + escapeHtml(s.currentUserId) + ')</span><br>' +
        '<b>Mi perfil:</b> ' + escapeHtml(fmt(s.myProfileAt)) +
        ' · <b>Default hospital:</b> ' + escapeHtml(fmt(s.defaultAt)) + '<br>' +
        '<b>Prefill en mi perfil:</b> ' + s.prefillKeys + ' campo(s) · ' +
        '<b>Aseguradoras vigentes:</b> ' + s.aseguradorasVigentes +
        ' · <b>Usuarios:</b> ' + s.usersCount;
    }
    // Select de usuarios
    const sel = document.getElementById('c4_user_select');
    if (sel) {
      const users = getUsers();
      const cur = getSession().currentUserId;
      sel.innerHTML = users.map(function (u) {
        return '<option value="' + escapeHtml(u.id) + '"' +
          (u.id === cur ? ' selected' : '') + '>' +
          escapeHtml(u.nombre + (u.isPrimary ? ' (Principal)' : '')) +
          '</option>';
      }).join('');
    }
    refreshActiveUserRail();
  }

  function escapeHtml(s) {
    return String(s || '').replace(/[&<>"']/g, function (c) {
      return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c];
    });
  }

  function promptCreateUser() {
    const nombre = window.prompt('Nombre del nuevo usuario (médico/recepción):');
    if (nombre == null) return null;
    const n = String(nombre).trim();
    if (!n) {
      toast('Nombre vacío');
      return null;
    }
    const created = createUserFromDefault(n, 'medico');
    refreshConfigUi();
    return created;
  }

  global.AcheSession = {
    version: VERSION,
    KEYS: KEYS,
    PRIMARY_ID: PRIMARY_ID,
    ensureBootstrap: ensureBootstrap,
    getSession: getSession,
    getUsers: getUsers,
    getUserProfile: getUserProfile,
    getDefaultProfile: getDefaultProfile,
    captureCurrentConfig: captureCurrentConfig,
    saveMySession: saveMySession,
    publishHospitalDefault: publishHospitalDefault,
    createUserFromDefault: createUserFromDefault,
    switchUser: switchUser,
    applyProfileToSession: applyProfileToSession,
    getStatusSummary: getStatusSummary,
    refreshConfigUi: refreshConfigUi,
    refreshActiveUserRail: refreshActiveUserRail,
    promptCreateUser: promptCreateUser,
    buildDefaultFromCurrent: buildDefaultFromCurrent
  };

  // Auto-bootstrap cuando el DOM esté listo (index puede llamar también)
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', function () {
      try { ensureBootstrap(); } catch (e) {}
    });
  } else {
    try { ensureBootstrap(); } catch (e) {}
  }
})(typeof window !== 'undefined' ? window : globalThis);
