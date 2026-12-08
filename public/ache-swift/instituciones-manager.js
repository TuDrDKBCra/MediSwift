/**
 * Ache-Swift · Centro Unificado de Identidad, Formato e Impresión Clínica
 * Sincronizado 1:1 con MediSwift (aislado por sesión clínica activa)
 */
(function () {
  'use strict';

  var STORAGE_KEY_LIST = 'ache_swift_institutions_v1';
  var STORAGE_KEY_ACTIVE = 'ache_swift_active_institution_id';
  var STORAGE_KEY_FORMAT = 'ache_swift_format_settings_v1';
  var STORAGE_KEY_DELETED = 'ache_swift_deleted_institutions_v1';
  var CHANNEL_NAME = 'ache_swift_mediswift_bridge';
  var channel = null;
  var isCreatingNewInstitution = false;

  // Cachés en memoria para evitar JSON.parse/setItem y recálculo CSS en cada paciente
  var _deletedIdsCache = null;
  var _institutionsCache = null;
  var _activeInstCacheCid = null;
  var _activeInstCache = null;
  var _formatCacheByCid = Object.create(null);
  var _lastAppliedDomInstSig = '';
  var _lastAppliedDomPanelCount = 0;
  var _lastAppliedFormatSig = '';
  var _lastSyncedBootSig = '';

  function invalidateInstitutionCaches(opts) {
    _deletedIdsCache = null;
    _institutionsCache = null;
    _activeInstCacheCid = null;
    _activeInstCache = null;
    _formatCacheByCid = Object.create(null);
    if (opts && opts.resetDomSig) {
      _lastAppliedDomInstSig = '';
      _lastAppliedDomPanelCount = 0;
      _lastAppliedFormatSig = '';
      _lastSyncedBootSig = '';
    }
  }

  try {
    window.addEventListener('storage', function (ev) {
      if (!ev || !ev.key) {
        invalidateInstitutionCaches({ resetDomSig: true });
        return;
      }
      var k = String(ev.key);
      if (
        k === STORAGE_KEY_LIST ||
        k === STORAGE_KEY_ACTIVE ||
        k === STORAGE_KEY_DELETED ||
        k === 'mediswift_active_tenant_id' ||
        k.indexOf(STORAGE_KEY_FORMAT) === 0 ||
        k.indexOf(':format_settings') !== -1 ||
        k.indexOf(':config/design') !== -1 ||
        k.indexOf(':config/operations') !== -1 ||
        k.indexOf(':institution_profile') !== -1
      ) {
        invalidateInstitutionCaches({ resetDomSig: true });
      }
    });
  } catch (eSt) {}

  var DEFAULT_FORMAT = {
    logoHeight: 64, // px (28 - 160)
    fontFamily: 'Inter', // 'Inter' | 'Outfit' | 'Segoe UI' | 'Arial' | 'Times New Roman'
    secTitleSize: 12, // px (10 - 16)
    lblSize: 9, // px (8 - 13)
    valSize: 12.5, // px (10 - 16)
    boxDensity: 'standard', // 'compact' | 'standard' | 'spacious'
    boxPaddingY: 3.5, // px
    boxPaddingX: 6, // px
    boxMinHeight: 28, // px
  };

  function normalizeInstitutionId(raw) {
    if (typeof window.normalizeAcheInstitutionId === 'function') {
      return window.normalizeAcheInstitutionId(raw);
    }
    var clean = String(raw || '').trim().toLowerCase().replace(/[^a-z0-9_-]/g, '');
    if (!clean || clean === 'mediswift-general' || clean === 'mediswift-flagship' || clean === 'mediswift') {
      return 'mediswift-flagship';
    }
    if (clean === 'medicaciudad' || clean === 'medica-ciudad' || clean === 'medica-de-la-ciudad') {
      return 'medicaciudad';
    }
    return clean;
  }

  function isFlagshipClinicId(id) {
    var clean = String(id || '').trim().toLowerCase().replace(/[^a-z0-9_-]/g, '');
    return !clean || clean === 'mediswift-general' || clean === 'mediswift-flagship' || clean === 'mediswift';
  }

  function getTenantStorage(instId) {
    var cid = normalizeInstitutionId(instId);
    if (typeof window.createAcheTenantStorage === 'function') {
      return window.createAcheTenantStorage(cid);
    }
    var prefix = 'ms:v2:' + cid + ':';
    function buildKey(baseKey) {
      var clean = String(baseKey || '').trim().replace(/^:+/, '');
      if (!clean) return prefix + 'default';
      return clean.indexOf(prefix) === 0 ? clean : (prefix + clean);
    }
    return {
      institutionId: cid,
      prefix: prefix,
      key: buildKey,
      getItem: function (baseKey) {
        try { return localStorage.getItem(buildKey(baseKey)); } catch (e) { return null; }
      },
      setItem: function (baseKey, value) {
        try { localStorage.setItem(buildKey(baseKey), String(value)); return true; } catch (e) { return false; }
      },
      removeItem: function (baseKey) {
        try { localStorage.removeItem(buildKey(baseKey)); } catch (e) {}
      },
      getJSON: function (baseKey, fallback) {
        try {
          var raw = localStorage.getItem(buildKey(baseKey));
          return raw ? JSON.parse(raw) : (fallback === undefined ? null : fallback);
        } catch (e) {
          return fallback === undefined ? null : fallback;
        }
      },
      setJSON: function (baseKey, value) {
        try {
          localStorage.setItem(buildKey(baseKey), JSON.stringify(value));
          return true;
        } catch (e) { return false; }
      }
    };
  }

  function getActiveClinicCid() {
    if (typeof window.getAcheLockedTenantId === 'function' && window.getAcheLockedTenantId()) {
      return normalizeInstitutionId(window.getAcheLockedTenantId());
    }
    if (typeof window.getAcheClinicContext === 'function') {
      var ctx = window.getAcheClinicContext();
      if (ctx && (ctx.institutionId || ctx.clinicId)) {
        return normalizeInstitutionId(ctx.institutionId || ctx.clinicId);
      }
    }
    try {
      var raw = sessionStorage.getItem('ache_swift_session_clinic_id') ||
        sessionStorage.getItem('mediswift_session_tenant_id') ||
        localStorage.getItem(STORAGE_KEY_ACTIVE) ||
        localStorage.getItem('mediswift_active_tenant_id');
      return normalizeInstitutionId(raw);
    } catch (e) {
      return 'mediswift-flagship';
    }
  }

  function getDesignStorageKey(instId) {
    return 'ms:v2:' + normalizeInstitutionId(instId || getActiveClinicCid()) + ':config/design';
  }

  function getOperationsStorageKey(instId) {
    return 'ms:v2:' + normalizeInstitutionId(instId || getActiveClinicCid()) + ':config/operations';
  }

  function getProfileStorageKey(instId) {
    return 'ms:v2:' + normalizeInstitutionId(instId || getActiveClinicCid()) + ':institution_profile';
  }

  function getBootBrandingStorageKey(instId) {
    return 'ms:v2:' + normalizeInstitutionId(instId || getActiveClinicCid()) + ':boot_branding';
  }

  // Motor de Persistencia Multinivel (IndexedDB + Cloud Firestore bajo /institutions/{institutionId}/config/)
  var IDB_NAME = 'ache_swift_persistent_db';
  var IDB_VERSION = 1;
  var IDB_STORE = 'settings';
  var _idbPromise = null;

  function getIDB() {
    if (_idbPromise) return _idbPromise;
    _idbPromise = new Promise(function (resolve) {
      if (!('indexedDB' in window)) {
        resolve(null);
        return;
      }
      try {
        var req = indexedDB.open(IDB_NAME, IDB_VERSION);
        req.onupgradeneeded = function (ev) {
          var db = ev.target.result;
          if (!db.objectStoreNames.contains(IDB_STORE)) {
            db.createObjectStore(IDB_STORE, { keyPath: 'key' });
          }
        };
        req.onsuccess = function (ev) {
          resolve(ev.target.result);
        };
        req.onerror = function () {
          resolve(null);
        };
      } catch (e) {
        resolve(null);
      }
    });
    return _idbPromise;
  }

  function idbSet(key, val) {
    return getIDB().then(function (db) {
      if (!db) return false;
      return new Promise(function (res) {
        try {
          var tx = db.transaction(IDB_STORE, 'readwrite');
          var store = tx.objectStore(IDB_STORE);
          store.put({ key: key, val: val, updatedAt: Date.now() });
          tx.oncomplete = function () { res(true); };
          tx.onerror = function () { res(false); };
        } catch (e) { res(false); }
      });
    });
  }

  function idbGet(key) {
    return getIDB().then(function (db) {
      if (!db) return null;
      return new Promise(function (res) {
        try {
          var tx = db.transaction(IDB_STORE, 'readonly');
          var store = tx.objectStore(IDB_STORE);
          var req = store.get(key);
          req.onsuccess = function () {
            res(req.result ? req.result.val : null);
          };
          req.onerror = function () { res(null); };
        } catch (e) { res(null); }
      });
    });
  }

  function cleanCloudObject(obj) {
    var out = {};
    if (!obj || typeof obj !== 'object') return out;
    Object.keys(obj).forEach(function (k) {
      if (obj[k] !== undefined) out[k] = obj[k];
    });
    return out;
  }

  function instToDesignConfig(inst, format) {
    var cid = normalizeInstitutionId(inst && inst.id);
    var fmt = format || getFormatSettings(cid);
    return cleanCloudObject({
      institutionId: cid,
      displayName: (inst && inst.name) || '',
      shortName: (inst && inst.name && inst.name.length > 20) ? (inst.name.substring(0, 18) + '…') : ((inst && inst.name) || cid),
      tagline: (inst && inst.tagline) || '',
      logoUrl: (inst && inst.logoUrl) || (cid === 'mediswift-flagship' ? './logo-mediswift.png' : ''),
      faviconUrl: (inst && inst.faviconUrl) || undefined,
      appIconUrl: (inst && inst.appIconUrl) || undefined,
      appIcon192Url: (inst && inst.appIcon192Url) || undefined,
      appIcon512Url: (inst && inst.appIcon512Url) || undefined,
      appleTouchIconUrl: (inst && inst.appleTouchIconUrl) || undefined,
      primary: (inst && inst.accentColor) || '#0B2F64',
      navy: (inst && inst.accentColor) || '#071527',
      accent: (inst && inst.accentColor) || '#0284c7',
      fontFamily: fmt.fontFamily || (inst && inst.fontFamily) || 'Inter',
      mode: (inst && inst.mode) || 'light',
      contrast: (inst && inst.contrast) || 'standard',
      templateId: (inst && inst.templateId) || 'hc',
      paperMargin: (inst && inst.paperMargin) || 'normal',
      topMarginMm: Number((inst && inst.topMarginMm) || 0),
      logoHeight: Number(fmt.logoHeight) || 52,
      secTitleSize: Number(fmt.secTitleSize) || 12,
      lblSize: Number(fmt.lblSize) || 9,
      valSize: Number(fmt.valSize) || 12.5,
      boxDensity: fmt.boxDensity || 'standard',
      boxPaddingY: Number(fmt.boxPaddingY) || 3.5,
      boxPaddingX: Number(fmt.boxPaddingX) || 6,
      boxMinHeight: Number(fmt.boxMinHeight) || 28,
      status: (inst && inst.status) || 'active',
      updatedAt: (inst && inst.updatedAt) || new Date().toISOString(),
      clientApp: 'ache-swift'
    });
  }

  function instToOperationsConfig(inst) {
    var cid = normalizeInstitutionId(inst && inst.id);
    return cleanCloudObject({
      institutionId: cid,
      razonSocial: (inst && (inst.razonSocial || inst.hospitalRazonSocial)) || '',
      rfc: (inst && (inst.rfc || inst.hospitalRfc)) || '',
      clues: (inst && inst.clues) || '',
      oid: (inst && inst.oid) || '',
      licenciaSanitaria: (inst && (inst.licenciaSanitaria || inst.hospitalLicenciaSanitaria)) || '',
      responsableSanitario: (inst && (inst.responsableSanitario || inst.hospitalResponsableSanitario)) || '',
      cedulaResponsable: (inst && (inst.cedulaResponsable || inst.hospitalCedulaResponsable)) || '',
      address: (inst && inst.address) || '',
      phone: (inst && inst.phone) || '',
      emergencyPhone: (inst && (inst.emergencyPhone || inst.hospitalEmergencyPhone)) || '',
      emailContacto: (inst && (inst.emailContacto || inst.email || inst.hospitalEmail)) || '',
      folioPrefix: (inst && (inst.recipeFolioPrefix || inst.folioPrefix)) || '',
      rentNotice: (inst && (inst.rentNotice || inst.hospitalRentNotice)) || '',
      status: (inst && inst.status) || 'active',
      hosting: (inst && inst.hosting && typeof inst.hosting === 'object') ? inst.hosting : undefined,
      updatedAt: (inst && inst.updatedAt) || new Date().toISOString(),
      clientApp: 'ache-swift'
    });
  }

  function saveInstitutionPartitionedLocal(inst, format) {
    if (!inst || !inst.id) return;
    var cid = normalizeInstitutionId(inst.id);
    var storage = getTenantStorage(cid);
    var designCfg = instToDesignConfig(inst, format);
    var opsCfg = instToOperationsConfig(inst);
    storage.setJSON('config/design', designCfg);
    storage.setJSON('config/operations', opsCfg);
    storage.setJSON('institution_profile', inst);
    idbSet('ms:v2:' + cid + ':config/design', designCfg);
    idbSet('ms:v2:' + cid + ':config/operations', opsCfg);
    idbSet('ms:v2:' + cid + ':institution_profile', inst);
    if (format) {
      storage.setJSON('format_settings', format);
      idbSet('ms:v2:' + cid + ':format_settings', format);
    }
    syncBootBrandingCache(inst);
  }

  function saveInstitutionConfigToCloud(inst, format, opts) {
    if (!inst || !inst.id) return;
    opts = opts || {};
    var cid = normalizeInstitutionId(inst.id);
    var designPayload = instToDesignConfig(inst, format);
    var opsPayload = instToOperationsConfig(inst);
    var rootPayload = cleanCloudObject({
      id: cid,
      name: (inst && inst.name) || cid,
      displayName: (inst && inst.name) || cid,
      tagline: (inst && inst.tagline) || '',
      logoUrl: (inst && inst.logoUrl) || '',
      faviconUrl: (inst && inst.faviconUrl) || undefined,
      appIconUrl: (inst && inst.appIconUrl) || undefined,
      appIcon192Url: (inst && inst.appIcon192Url) || undefined,
      appIcon512Url: (inst && inst.appIcon512Url) || undefined,
      appleTouchIconUrl: (inst && inst.appleTouchIconUrl) || undefined,
      status: (inst && inst.status) || 'active',
      hosting: (inst && inst.hosting && typeof inst.hosting === 'object') ? inst.hosting : undefined,
      updatedAt: (inst && inst.updatedAt) || new Date().toISOString()
    });
    saveInstitutionPartitionedLocal(inst, format);

        var writeOnDb = function (fb) {
          if (!fb || !fb.db || !fb.mods) return;
      try {
        var rootRef = fb.mods.doc(fb.db, 'institutions', cid);
        fb.mods.setDoc(rootRef, rootPayload, { merge: true }).catch(function (errRoot) {
          console.warn('[Ache-Swift Cloud Institution Root]', errRoot);
        });
        if (opts.writeDesign !== false) {
          var designRef = fb.mods.doc(fb.db, 'institutions', cid, 'config', 'design');
          fb.mods.setDoc(designRef, designPayload, { merge: true }).catch(function (err) {
            console.warn('[Ache-Swift Cloud Config Design]', err);
          });
        }
        if (opts.writeOperations !== false) {
          var opsRef = fb.mods.doc(fb.db, 'institutions', cid, 'config', 'operations');
          fb.mods.setDoc(opsRef, opsPayload, { merge: true }).catch(function (err) {
            console.warn('[Ache-Swift Cloud Config Operations]', err);
          });
        }
      } catch (e) {}
    };

    try {
      if (typeof window.ensureFirebase === 'function') {
        window.ensureFirebase().then(writeOnDb).catch(function () {});
      }
      if (typeof window.ensureMediSwiftBridge === 'function') {
        window.ensureMediSwiftBridge().then(writeOnDb).catch(function () {});
      }
      if (window.AcheAgentBridge && typeof window.AcheAgentBridge.pushConfigUpdate === 'function') {
        if (opts.writeDesign !== false) {
          window.AcheAgentBridge.pushConfigUpdate(cid, 'design', designPayload).catch(function () {});
        }
        if (opts.writeOperations !== false) {
          window.AcheAgentBridge.pushConfigUpdate(cid, 'operations', opsPayload).catch(function () {});
        }
      }
    } catch (e) {}
  }

  function saveToCloudCustomizations(partial) {
    try {
      if (!partial || typeof partial !== 'object') return;
      var targetList = Array.isArray(partial.institutions) ? partial.institutions : [];
      var targetCid = partial.lastUpdatedInstitutionId
        ? normalizeInstitutionId(partial.lastUpdatedInstitutionId)
        : getActiveClinicCid();

      if (targetList.length) {
        targetList.forEach(function (inst) {
          if (!inst || !inst.id) return;
          if (!partial.lastUpdatedInstitutionId || normalizeInstitutionId(inst.id) === targetCid) {
            saveInstitutionConfigToCloud(inst, getFormatSettings(inst.id), {
              writeDesign: true,
              writeOperations: true
            });
          } else {
            saveInstitutionPartitionedLocal(inst);
          }
        });
        return;
      }

      var actInst = getInstitutions().find(function (x) { return normalizeInstitutionId(x.id) === targetCid; }) || getActiveInstitution();
      if (actInst) {
        var fmt = partial['formatSettings_' + targetCid] || partial['formatSettings_' + actInst.id] || getFormatSettings(targetCid);
        saveInstitutionConfigToCloud(actInst, fmt, {
          writeDesign: true,
          writeOperations: false
        });
      }
    } catch (e) {}
  }

  var _isHandlingBroadcast = false;
  try {
    if ('BroadcastChannel' in window) {
      channel = new BroadcastChannel(CHANNEL_NAME);
      channel.onmessage = function (ev) {
        var data = ev.data;
        if (!data) return;
        var modalBackdrop = document.getElementById('ache_format_modal_backdrop');
        var isModalOpen = modalBackdrop && modalBackdrop.classList.contains('show');
        if (isModalOpen) return;

        var currentCid = getActiveClinicCid();
        var originLockedNow = typeof window.isAcheOriginLocked === 'function' && window.isAcheOriginLocked();
        _isHandlingBroadcast = true;
        try {
          if (data.type === 'ACHE_SWIFT_INSTITUTION_UPDATED') {
            invalidateInstitutionCaches({ resetDomSig: true });
            var msgCid = data.clinicId ? normalizeInstitutionId(data.clinicId) : '';
            if (originLockedNow) {
              if (Array.isArray(data.institutions)) {
                var ownItem = data.institutions.find(function (instItem) {
                  return instItem && instItem.id && normalizeInstitutionId(instItem.id) === currentCid;
                });
                if (ownItem) saveInstitutionPartitionedLocal(ownItem);
              }
              if (!msgCid || msgCid === currentCid) refreshUI(false);
              return;
            }
            if (Array.isArray(data.institutions)) {
              try { localStorage.setItem(STORAGE_KEY_LIST, JSON.stringify(data.institutions)); } catch (e) {}
              data.institutions.forEach(function (instItem) {
                if (instItem && instItem.id && (!msgCid || normalizeInstitutionId(instItem.id) === msgCid)) {
                  saveInstitutionPartitionedLocal(instItem);
                }
              });
            }
            var hasSessionClinic = false;
            try {
              var sp = new URLSearchParams(location.search);
              var urlClinic = sp.get('clinic') || sp.get('tenant') || sp.get('inst');
              var sessClinic = sessionStorage.getItem('ache_swift_session_clinic_id') || sessionStorage.getItem('mediswift_session_tenant_id');
              hasSessionClinic = !!(urlClinic || sessClinic);
            } catch (e) {}
            // Aislamiento por pestaña: no pisar la clínica activa si esta pestaña ya tiene sesión establecida
            if (data.activeId && !hasSessionClinic) {
              var prevActive = getActiveInstitution() ? getActiveInstitution().id : null;
              var nextCid = normalizeInstitutionId(data.activeId);
              try {
                localStorage.setItem(STORAGE_KEY_ACTIVE, String(data.activeId));
                sessionStorage.setItem('ache_swift_session_clinic_id', nextCid);
                sessionStorage.setItem('mediswift_session_tenant_id', nextCid);
              } catch (e) {}
              idbSet('ms:v2:' + nextCid + ':active_institution_id', nextCid);
              if (prevActive && normalizeInstitutionId(prevActive) !== nextCid && typeof window.onAcheClinicSessionSwitched === 'function') {
                try { window.onAcheClinicSessionSwitched(nextCid, prevActive); } catch (eSw) {}
              }
            }
            if (!msgCid || msgCid === currentCid) {
              refreshUI(false);
            }
          } else if (data.type === 'ACHE_SWIFT_FORMAT_UPDATED') {
            var targetFormatCid = normalizeInstitutionId(data.clinicId || data.institutionId || currentCid);
            if (data.formatSettings && targetFormatCid === currentCid) {
              var storage = getTenantStorage(targetFormatCid);
              storage.setJSON('format_settings', data.formatSettings);
              idbSet('ms:v2:' + targetFormatCid + ':format_settings', data.formatSettings);
              delete _formatCacheByCid[targetFormatCid];
              _lastAppliedFormatSig = '';
              applyFormatSettingsToDOM(data.formatSettings, { force: true });
            }
          }
        } finally {
          setTimeout(function () { _isHandlingBroadcast = false; }, 400);
        }
      };
    }
  } catch (e) {}

  function slugify(str) {
    return (
      String(str || '')
        .toLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '') || 'inst-' + Date.now()
    );
  }

  function cleanImageUrlOrPath(raw) {
    if (!raw) return '';
    var s = String(raw).trim();
    if ((s.startsWith('"') && s.endsWith('"')) || (s.startsWith("'") && s.endsWith("'"))) {
      s = s.slice(1, -1).trim();
    }
    if (s.startsWith('data:image/') || s.startsWith('http://') || s.startsWith('https://') || s.startsWith('blob:') || s.startsWith('/') || s.startsWith('./')) {
      return s;
    }
    if (/^[a-zA-Z]:\\/.test(s)) {
      return 'file:///' + s.replace(/\\/g, '/');
    }
    return s;
  }

  var TRANSPARENT_1PX = 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7';

  function getDefaultLogoSrc(instId) {
    return isFlagshipClinicId(instId) ? './logo-mediswift.png' : TRANSPARENT_1PX;
  }

  var FAKE_INST_VALUES = {
    'MSW-CORP-001': 1,
    'BCMS00042': 1,
    '26-AM-01-001-0002': 1,
    'Responsable Sanitario': 1,
    'MSW230101ABC': 1,
    '2.16.840.1.113883.3.215.100': 1,
    '2.16.840.1.113883.3.215.1': 1
  };

  function sanitizeInstFields(inst) {
    if (!inst || typeof inst !== 'object') return inst;
    var copy = Object.assign({}, inst);
    ['address', 'clues', 'licenciaSanitaria', 'hospitalLicenciaSanitaria', 'responsableSanitario', 'hospitalResponsableSanitario', 'rfc', 'hospitalRfc', 'oid'].forEach(function (k) {
      if (copy[k] && FAKE_INST_VALUES[String(copy[k]).trim()]) {
        copy[k] = '';
      }
    });
    if (copy.tagline && /^expediente\s+cl[ií]nico\s+oficial$/i.test(String(copy.tagline).trim())) {
      copy.tagline = '';
    }
    if (copy.hospitalSubtitle && /^expediente\s+cl[ií]nico\s+oficial$/i.test(String(copy.hospitalSubtitle).trim())) {
      copy.hospitalSubtitle = '';
    }
    return copy;
  }

  function getDeletedIds() {
    if (Array.isArray(_deletedIdsCache)) return _deletedIdsCache.slice();
    try {
      var raw = localStorage.getItem(STORAGE_KEY_DELETED);
      if (raw) {
        var parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          _deletedIdsCache = parsed;
          return parsed.slice();
        }
      }
    } catch (e) {}
    _deletedIdsCache = [];
    return [];
  }

  function markDeletedId(id) {
    if (!id) return;
    var list = getDeletedIds();
    if (list.indexOf(id) === -1) {
      list.push(id);
      invalidateInstitutionCaches();
      _deletedIdsCache = list.slice();
      try { localStorage.setItem(STORAGE_KEY_DELETED, JSON.stringify(list)); } catch (e) {}
      idbSet('deleted_institution_ids', list);
    }
  }

  function unmarkDeletedId(id) {
    if (!id) return;
    var list = getDeletedIds().filter(function (x) { return x !== id; });
    invalidateInstitutionCaches();
    _deletedIdsCache = list.slice();
    try { localStorage.setItem(STORAGE_KEY_DELETED, JSON.stringify(list)); } catch (e) {}
    idbSet('deleted_institution_ids', list);
  }

  function getDefaults() {
    return [
      {
        id: 'mediswift-general',
        name: 'MediSwift Clinical Platform',
        logoUrl: './logo-mediswift.png',
        templateId: 'hc',
        address: '',
        phone: '',
        tagline: '',
        clues: '',
        licenciaSanitaria: '',
        responsableSanitario: '',
        cedulaResponsable: '',
        rfc: '',
        oid: '',
        accentColor: '#0B2F64',
        paperMargin: 'normal',
        topMarginMm: 0,
      },
      {
        id: 'medicaciudad',
        name: 'MediSwift',
        logoUrl: './logo-mediswift.png',
        templateId: 'hc',
        address: 'Av. Francisco I. Madero #714, Col. Primera Sección, C.P. 21100, Mexicali, B.C.',
        phone: '(686) 552-2300',
        tagline: 'Cuidamos la vida',
        clues: '',
        licenciaSanitaria: '',
        responsableSanitario: '',
        cedulaResponsable: '',
        rfc: '',
        oid: '',
        accentColor: '#0B1F3A',
        paperMargin: 'normal',
        topMarginMm: 0,
      },
    ];
  }

  function buildLockedSingleInstitution(rawLockedCid) {
    var targetCid = normalizeInstitutionId(rawLockedCid);
    var isFlagship = isFlagshipClinicId(targetCid);
    var scopedStorage = getTenantStorage(targetCid);
    var scopedProfile = scopedStorage.getJSON('institution_profile');
    var designDoc = scopedStorage.getJSON('config/design');
    var opsDoc = scopedStorage.getJSON('config/operations');
    var bootSnap = scopedStorage.getJSON('boot_branding');
    if (!bootSnap && window.__MS_EDGE_BRANDING__ && normalizeInstitutionId(window.__MS_EDGE_BRANDING__.institutionId || window.__MS_EDGE_BRANDING__.tenantId) === targetCid) {
      bootSnap = window.__MS_EDGE_BRANDING__;
    }
    var base = scopedProfile && scopedProfile.id ? sanitizeInstFields(scopedProfile) : null;
    if (!base) {
      try {
        var raw = localStorage.getItem(STORAGE_KEY_LIST);
        if (raw) {
          var parsed = JSON.parse(raw);
          if (Array.isArray(parsed)) {
            var match = parsed.find(function (x) { return x && x.id && normalizeInstitutionId(x.id) === targetCid; });
            if (match) base = sanitizeInstFields(match);
          }
        }
      } catch (e) {}
    }
    if (!base) {
      base = {
        id: isFlagship ? 'mediswift-general' : targetCid,
        name: (designDoc && designDoc.displayName) || (bootSnap && bootSnap.displayName) || (isFlagship ? 'MediSwift Clinical Platform' : ''),
        logoUrl: (designDoc && designDoc.logoUrl) || (bootSnap && bootSnap.logoUrl) || (isFlagship ? './logo-mediswift.png' : ''),
        faviconUrl: (designDoc && designDoc.faviconUrl) || (bootSnap && bootSnap.faviconUrl) || '',
        appIconUrl: (designDoc && designDoc.appIconUrl) || (bootSnap && bootSnap.appIconUrl) || '',
        templateId: 'hc',
        address: (opsDoc && opsDoc.address) || (bootSnap && bootSnap.address) || '',
        phone: (opsDoc && opsDoc.phone) || (bootSnap && bootSnap.phone) || '',
        tagline: (designDoc && designDoc.tagline) || (bootSnap && bootSnap.tagline) || '',
        clues: (opsDoc && opsDoc.clues) || (bootSnap && bootSnap.clues) || '',
        accentColor: (designDoc && (designDoc.primary || designDoc.accent)) || (bootSnap && (bootSnap.primary || bootSnap.accent)) || '#0B2F64',
        paperMargin: 'normal',
        topMarginMm: 0
      };
    }
    return (designDoc || opsDoc) ? mergeCloudConfigsIntoInst(base, designDoc, opsDoc) : base;
  }

  function getInstitutions() {
    var lockedCidNow = typeof window.getAcheLockedTenantId === 'function' ? window.getAcheLockedTenantId() : '';
    if (lockedCidNow) {
      var singleInst = buildLockedSingleInstitution(lockedCidNow);
      _institutionsCache = [singleInst];
      return [Object.assign({}, singleInst)];
    }
    if (Array.isArray(_institutionsCache) && _institutionsCache.length > 0) {
      return _institutionsCache.map(function (inst) { return Object.assign({}, inst); });
    }
    var deleted = getDeletedIds();
    var defs = getDefaults();
    try {
      var raw = localStorage.getItem(STORAGE_KEY_LIST);
      if (raw) {
        var parsed = JSON.parse(raw);
        if (Array.isArray(parsed) && parsed.length > 0) {
          var sanitized = parsed
            .filter(function (inst) { return inst && inst.id && deleted.indexOf(inst.id) === -1; })
            .map(sanitizeInstFields);
          // Garantizar que las instituciones base siempre existan salvo que hayan sido eliminadas explícitamente
          defs.forEach(function (d) {
            if (deleted.indexOf(d.id) === -1 && !sanitized.some(function (s) { return s.id === d.id; })) {
              sanitized.push(d);
            }
          });
          if (sanitized.length > 0) {
            _institutionsCache = sanitized;
            return sanitized.map(function (inst) { return Object.assign({}, inst); });
          }
        }
      }
    } catch (e) {}
    try { localStorage.setItem(STORAGE_KEY_LIST, JSON.stringify(defs)); } catch (e) {}
    _institutionsCache = defs;
    return defs.map(function (inst) { return Object.assign({}, inst); });
  }

  function getActiveInstitution() {
    var lockedCid = (typeof window.getAcheLockedTenantId === 'function' && window.getAcheLockedTenantId()) ||
      (typeof window.getAcheClinicContext === 'function' && window.getAcheClinicContext().institutionId);
    var activeId = lockedCid ? normalizeInstitutionId(lockedCid) : null;
    if (!activeId) {
      try {
        activeId = sessionStorage.getItem('ache_swift_session_clinic_id') ||
          sessionStorage.getItem('mediswift_session_tenant_id') ||
          localStorage.getItem(STORAGE_KEY_ACTIVE) ||
          localStorage.getItem('mediswift_active_tenant_id');
      } catch (e) {}
    }
    var resolvedCid = activeId ? normalizeInstitutionId(activeId) : '__default__';
    if (_activeInstCache && _activeInstCacheCid === resolvedCid) {
      return _activeInstCache;
    }

    var list = getInstitutions();
    var result = null;
    if (activeId) {
      var targetCid = normalizeInstitutionId(activeId);
      var found = list.find(function (x) {
        return x && (x.id === activeId || normalizeInstitutionId(x.id) === targetCid);
      });
      if (found) {
        result = found;
      } else {
        var scopedStorage = getTenantStorage(targetCid);
        var scopedProfile = scopedStorage.getJSON('institution_profile');
        if (scopedProfile && scopedProfile.id) {
          result = sanitizeInstFields(scopedProfile);
        } else {
          var designDoc = scopedStorage.getJSON('config/design');
          var opsDoc = scopedStorage.getJSON('config/operations');
          var bootSnap = scopedStorage.getJSON('boot_branding');
          if (!bootSnap && window.__MS_EDGE_BRANDING__ && normalizeInstitutionId(window.__MS_EDGE_BRANDING__.institutionId || window.__MS_EDGE_BRANDING__.tenantId) === targetCid) {
            bootSnap = window.__MS_EDGE_BRANDING__;
          }
          if (designDoc || opsDoc || bootSnap) {
            result = mergeCloudConfigsIntoInst({
              id: targetCid,
              name: (designDoc && designDoc.displayName) || (bootSnap && bootSnap.displayName) || '',
              logoUrl: (bootSnap && bootSnap.logoUrl) || '',
              templateId: 'hc',
              address: (bootSnap && bootSnap.address) || '',
              phone: (bootSnap && bootSnap.phone) || '',
              tagline: (bootSnap && bootSnap.tagline) || '',
              clues: (bootSnap && bootSnap.clues) || '',
              accentColor: (bootSnap && (bootSnap.primary || bootSnap.accent)) || '#0B2F64',
              paperMargin: 'normal',
              topMarginMm: 0
            }, designDoc, opsDoc);
          } else if (!isFlagshipClinicId(targetCid)) {
            result = {
              id: targetCid,
              name: '',
              logoUrl: '',
              templateId: 'hc',
              address: '',
              phone: '',
              tagline: '',
              clues: '',
              accentColor: '#0B2F64',
              paperMargin: 'normal',
              topMarginMm: 0
            };
          }
        }
      }
    }
    if (!result) result = list[0];
    _activeInstCacheCid = resolvedCid;
    _activeInstCache = result;
    return result;
  }

  function getFormatStorageKey(instId) {
    var cid = instId ? normalizeInstitutionId(instId) : getActiveClinicCid();
    return 'ms:v2:' + cid + ':format_settings';
  }

  function getLegacyFormatStorageKey(instId) {
    var targetId = instId;
    if (!targetId) {
      var act = getActiveInstitution();
      targetId = (act && act.id) || 'mediswift-general';
    }
    if (targetId === 'mediswift-flagship' || targetId === 'mediswift') {
      targetId = 'mediswift-general';
    }
    return STORAGE_KEY_FORMAT + ':' + targetId;
  }

  function getFormatSettings(instId) {
    var targetCid = instId ? normalizeInstitutionId(instId) : getActiveClinicCid();
    if (_formatCacheByCid[targetCid]) {
      return Object.assign({}, _formatCacheByCid[targetCid]);
    }
    var act = getInstitutions().find(function (x) {
      return x && normalizeInstitutionId(x.id) === targetCid;
    }) || getActiveInstitution();
    var instOverrides = {};
    if (act && normalizeInstitutionId(act.id) === targetCid) {
      if (act.logoHeight) instOverrides.logoHeight = Number(act.logoHeight);
      if (act.fontFamily) instOverrides.fontFamily = act.fontFamily;
      if (act.secTitleSize) instOverrides.secTitleSize = Number(act.secTitleSize);
      if (act.lblSize) instOverrides.lblSize = Number(act.lblSize);
      if (act.valSize) instOverrides.valSize = Number(act.valSize);
      if (act.boxDensity) instOverrides.boxDensity = act.boxDensity;
      if (act.boxPaddingY) instOverrides.boxPaddingY = Number(act.boxPaddingY);
      if (act.boxPaddingX) instOverrides.boxPaddingX = Number(act.boxPaddingX);
      if (act.boxMinHeight) instOverrides.boxMinHeight = Number(act.boxMinHeight);
    }
    var resolved = null;
    try {
      var scopedStorage = getTenantStorage(targetCid);
      var parsed = scopedStorage.getJSON('format_settings');
      if (parsed && typeof parsed === 'object') {
        resolved = Object.assign({}, DEFAULT_FORMAT, parsed, instOverrides);
      } else {
        var designCfg = scopedStorage.getJSON('config/design');
        if (designCfg && typeof designCfg === 'object') {
          var fromDesign = cleanCloudObject({
            logoHeight: designCfg.logoHeight,
            fontFamily: designCfg.fontFamily,
            secTitleSize: designCfg.secTitleSize,
            lblSize: designCfg.lblSize,
            valSize: designCfg.valSize,
            boxDensity: designCfg.boxDensity,
            boxPaddingY: designCfg.boxPaddingY,
            boxPaddingX: designCfg.boxPaddingX,
            boxMinHeight: designCfg.boxMinHeight,
            updatedAt: designCfg.updatedAt
          });
          resolved = Object.assign({}, DEFAULT_FORMAT, fromDesign, instOverrides);
        } else {
          var legacyRaw = localStorage.getItem(getLegacyFormatStorageKey(act ? act.id : instId));
          if (legacyRaw) {
            var legacyParsed = JSON.parse(legacyRaw);
            if (legacyParsed && typeof legacyParsed === 'object') {
              resolved = Object.assign({}, DEFAULT_FORMAT, legacyParsed, instOverrides);
            }
          }
        }
      }
    } catch (e) {}
    if (!resolved) resolved = Object.assign({}, DEFAULT_FORMAT, instOverrides);
    _formatCacheByCid[targetCid] = resolved;
    return Object.assign({}, resolved);
  }

  function saveFormatSettings(settings, shouldBroadcast) {
    var act = getActiveInstitution();
    var activeInstId = (act && act.id) || 'mediswift-general';
    var activeCid = normalizeInstitutionId(activeInstId);
    var merged = Object.assign({}, DEFAULT_FORMAT, settings, { updatedAt: new Date().toISOString() });
    var storage = getTenantStorage(activeCid);
    storage.setJSON('format_settings', merged);
    try {
      if (merged.logoHeight) {
        localStorage.setItem('ms:v2:' + activeCid + ':print_logo_height', String(merged.logoHeight));
      }
    } catch (eLogoSync) {}
    idbSet('ms:v2:' + activeCid + ':format_settings', merged);
    _formatCacheByCid[activeCid] = merged;
    _lastAppliedFormatSig = '';

    var updatedInst = Object.assign({}, act || { id: activeInstId, name: isFlagshipClinicId(activeInstId) ? 'MediSwift Clinical Platform' : '' }, merged);
    saveInstitutionConfigToCloud(updatedInst, merged, {
      writeDesign: true,
      writeOperations: false
    });

    applyFormatSettingsToDOM(merged, { force: true });
    if (shouldBroadcast && channel) {
      try {
        channel.postMessage({
          type: 'ACHE_SWIFT_FORMAT_UPDATED',
          clinicId: activeCid,
          institutionId: activeInstId,
          formatSettings: merged,
          timestamp: Date.now(),
        });
      } catch (e) {}
    }
    return merged;
  }

  // Catálogo ligero de 5 tipografías clínicas (solo Inter + Outfit usan red, las demás son nativas instantáneas)
  var FONT_CATALOG = [
    { id: 'Inter', name: 'Inter', cat: 'Moderna y Neutra', css: "'Inter', system-ui, -apple-system, sans-serif" },
    { id: 'Outfit', name: 'Outfit', cat: 'Médica y Geométrica', css: "'Outfit', 'Inter', system-ui, sans-serif" },
    { id: 'Segoe UI', name: 'Sistema (Segoe / SF)', cat: 'Instantánea del Sistema', css: "'Segoe UI', system-ui, -apple-system, sans-serif" },
    { id: 'Arial', name: 'Arial', cat: 'Clínica Universal', css: 'Arial, Helvetica, sans-serif' },
    { id: 'Times New Roman', name: 'Times New Roman', cat: 'Notarial y Dictámenes', css: "'Times New Roman', Times, serif" }
  ];

  function ensureGoogleFontsLoaded() {
    if (typeof document === 'undefined') return;
    var id = 'ache_google_fonts_bundle';
    if (document.getElementById(id)) return;
    var link = document.createElement('link');
    link.id = id;
    link.rel = 'stylesheet';
    link.media = 'print';
    link.onload = function () { link.media = 'all'; };
    link.href = 'https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800&family=Outfit:wght@500;600;700;800&display=swap';
    document.head.appendChild(link);
  }

  function getFontFamilyCSS(name) {
    var found = FONT_CATALOG.find(function (f) { return f.id === name; });
    if (found) return found.css;
    return "'Inter', system-ui, -apple-system, sans-serif";
  }

  function applyFormatSettingsToDOM(settings, opts) {
    if (!settings) settings = getFormatSettings();
    opts = opts || {};
    var force = Boolean(opts.force);
    if (settings.fontFamily === 'Inter' || settings.fontFamily === 'Outfit') {
      ensureGoogleFontsLoaded();
    }
    var inst = getActiveInstitution();
    var root = document.documentElement;
    var logoH = Number(settings.logoHeight) || 52;
    var fontCss = getFontFamilyCSS(settings.fontFamily);
    var secSize = Number(settings.secTitleSize) || 12;
    var lblSize = Number(settings.lblSize) || 9;
    var valSize = Number(settings.valSize) || 12.5;
    var padY = Number(settings.boxPaddingY) || 3.5;
    var padX = Number(settings.boxPaddingX) || 6;
    var minH = Number(settings.boxMinHeight) || 28;
    var paperMargin = (inst && inst.paperMargin) || 'normal';
    var topMarginMm = Number((inst && inst.topMarginMm) || 0);
    var panelCount = document.querySelectorAll('#print-area .doc-panel').length;

    var formatSig = [
      logoH, fontCss, secSize, lblSize, valSize, padY, padX, minH, paperMargin, topMarginMm, panelCount
    ].join('|');

    var styleEl = document.getElementById('ache_dynamic_format_style');
    if (!force && styleEl && formatSig === _lastAppliedFormatSig) {
      return;
    }
    _lastAppliedFormatSig = formatSig;

    root.style.setProperty('--as-logo-height', logoH + 'px');
    root.style.setProperty('--as-font-family', fontCss);
    root.style.setProperty('--as-sec-title-size', secSize + 'px');
    root.style.setProperty('--as-lbl-size', lblSize + 'px');
    root.style.setProperty('--as-val-size', valSize + 'px');
    root.style.setProperty('--as-box-padding-y', padY + 'px');
    root.style.setProperty('--as-box-padding-x', padX + 'px');
    root.style.setProperty('--as-box-min-height', minH + 'px');

    var pageMarginCss = '12mm 14mm';
    if (paperMargin === 'compact') pageMarginCss = '8mm 10mm';
    else if (paperMargin === 'preprinted') pageMarginCss = Math.max(20, topMarginMm || 35) + 'mm 14mm 12mm 14mm';

    if (!styleEl) {
      styleEl = document.createElement('style');
      styleEl.id = 'ache_dynamic_format_style';
      document.head.appendChild(styleEl);
    }

    var nextCss =
      '.as-doc, .doc-hc, .doc-evol, #doc_hc, #doc_evol, #doc_inter, #doc_receta, #doc_hc_ped, #doc_hc_rn, #doc_consent, .print-body { font-family: ' + fontCss + ' !important; }' +
      '.sec, .as-sec-header { font-size: ' + secSize + 'px !important; }' +
      '.field label, .as-lbl { font-size: ' + lblSize + 'px !important; }' +
      '.field input, .field textarea, .field select, .row-sys .cont textarea, .ne-block-body textarea, .as-val, .as-field input, .as-field textarea, .as-field select { font-size: ' + valSize + 'px !important; padding: ' + padY + 'px ' + padX + 'px !important; font-family: ' + fontCss + ' !important; }' +
      '.field textarea, .row-sys .cont textarea, .ne-block-body textarea, textarea.auto-grow, textarea { min-height: ' + minH + 'px !important; }' +
      '.header .logo-box img, #doc_hc .logo-box img, #ne_logo_img, #ic_logo_img, #rm_logo, #doc_hc_ped .logo-box img, #doc_hc_rn .logo-box img, #doc_consent .logo-box img, #rx_logo_img, #doc_receta .logo-box img, .print-running-header img { height: var(--as-logo-max-h, ' + logoH + 'px) !important; max-height: var(--as-logo-max-h, ' + (logoH + 6) + 'px) !important; max-width: min(340px, 100%, calc(var(--as-logo-max-h, ' + logoH + 'px) * 4.2)) !important; width: auto !important; object-fit: contain !important; }' +
      '@media print { @page { margin: ' + pageMarginCss + '; } }';

    if (styleEl.textContent !== nextCss) {
      styleEl.textContent = nextCss;
    }

    var logoSelectors = [
      '.print-running-header img',
      '#doc_hc .logo-box img',
      '#ne_logo_img',
      '#ic_logo_img',
      '#rm_logo',
      '#doc_hc_ped .logo-box img',
      '#doc_hc_rn .logo-box img',
      '#doc_consent .logo-box img',
      '#rx_logo_img',
      '#doc_receta .logo-box img',
    ];
    logoSelectors.forEach(function (sel) {
      document.querySelectorAll(sel).forEach(function (img) {
        if (img.style.height !== logoH + 'px') img.style.height = logoH + 'px';
        if (img.style.maxHeight !== (logoH + 12) + 'px') img.style.maxHeight = (logoH + 12) + 'px';
        if (img.style.maxWidth !== '380px') img.style.maxWidth = '380px';
        if (img.style.objectFit !== 'contain') img.style.objectFit = 'contain';
      });
    });
  }

  function broadcastUpdate(institutions, activeId) {
    if (!channel || _isHandlingBroadcast) return;
    try {
      channel.postMessage({
        type: 'ACHE_SWIFT_INSTITUTION_UPDATED',
        clinicId: normalizeInstitutionId(activeId || getActiveClinicCid()),
        institutions: institutions,
        activeId: activeId,
        timestamp: Date.now(),
      });
    } catch (e) {}
  }

  function normalizeLogoUrlForClinic(rawLogo, isFlagship) {
    var s = String(rawLogo || '').trim();
    var isLegacyFlagship = !s || s === './logo-mediswift.png' || s === '/logo-mediswift.png' ||
      s === 'logo-mediswift.png' || s.indexOf('mediswift-logo') !== -1;
    if (isLegacyFlagship) {
      return isFlagship ? './logo-mediswift.png' : '';
    }
    return s;
  }

  function syncBootBrandingCache(inst, opts) {
    if (!inst) return;
    opts = opts || {};
    try {
      var cid = normalizeInstitutionId(inst.id || 'mediswift-flagship');
      var isFlagship = isFlagshipClinicId(cid);
      var rawTag = String(inst.tagline || '').trim();
      if (/^expediente\s+cl[ií]nico\s+oficial$/i.test(rawTag)) rawTag = '';
      var logo = normalizeLogoUrlForClinic(inst.logoUrl, isFlagship);
      var displayName = inst.name || (isFlagship ? 'MediSwift Clinical Platform' : '');
      var bootSig = [
        cid, displayName, rawTag, inst.phone || '', inst.address || '', inst.clues || '',
        logo, inst.faviconUrl || '', inst.appIconUrl || '', inst.accentColor || '#1F4E79'
      ].join('|');
      if (!opts.force && bootSig === _lastSyncedBootSig) return;
      _lastSyncedBootSig = bootSig;

      var payload = {
        clinicId: cid,
        tenantId: cid,
        displayName: displayName,
        hospitalName: displayName,
        shortName: displayName.length > 20 ? displayName.substring(0, 18) + '…' : displayName,
        hospitalSubtitle: rawTag,
        tagline: rawTag,
        phone: inst.phone || '',
        address: inst.address || '',
        clues: inst.clues || '',
        logoUrl: logo,
        faviconUrl: inst.faviconUrl || '',
        appIconUrl: inst.appIconUrl || '',
        appIcon192Url: inst.appIcon192Url || '',
        appIcon512Url: inst.appIcon512Url || '',
        appleTouchIconUrl: inst.appleTouchIconUrl || '',
        logoLight: logo,
        logoDark: logo,
        isCustomLogo: Boolean(logo && logo !== './logo-mediswift.png' && logo.indexOf('mediswift-logo') === -1),
        primary: inst.accentColor || '#1F4E79',
        primaryColor: inst.accentColor || '#1F4E79',
        navy: inst.accentColor || '#071527',
        accent: inst.accentColor || '#0284c7',
        hydrated: Boolean(logo || inst.faviconUrl || inst.appIconUrl || cid === 'mediswift-flagship'),
        updatedAt: Date.now()
      };
      getTenantStorage(cid).setJSON('boot_branding', payload);
      localStorage.setItem('mediswift_boot_branding_v1:' + cid, JSON.stringify(payload));
      var mapRaw = localStorage.getItem('mediswift_boot_branding_v1');
      var mapObj = {};
      if (mapRaw) {
        try {
          var parsedMap = JSON.parse(mapRaw);
          if (parsedMap && typeof parsedMap === 'object' && !Array.isArray(parsedMap) && !parsedMap.tenantId) {
            mapObj = parsedMap;
          }
        } catch (eParse) {}
      }
      mapObj[cid] = payload;
      localStorage.setItem('mediswift_boot_branding_v1', JSON.stringify(mapObj));
    } catch (e) {}
  }

  var _lastAcheIconSyncSig = '';

  function renderSquarePngFromSource(srcUrl, size, bgColor) {
    return new Promise(function (resolve) {
      if (!srcUrl || typeof document === 'undefined') { resolve(''); return; }
      var img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = function () {
        try {
          var canvas = document.createElement('canvas');
          canvas.width = size;
          canvas.height = size;
          var ctx = canvas.getContext('2d');
          if (!ctx) { resolve(srcUrl); return; }
          if (bgColor) {
            ctx.fillStyle = bgColor;
            ctx.fillRect(0, 0, size, size);
          } else {
            ctx.clearRect(0, 0, size, size);
          }
          var pad = bgColor ? Math.round(size * 0.08) : Math.round(size * 0.04);
          var avail = size - pad * 2;
          var ratio = Math.min(avail / (img.naturalWidth || size), avail / (img.naturalHeight || size));
          var w = Math.max(1, Math.round((img.naturalWidth || size) * ratio));
          var h = Math.max(1, Math.round((img.naturalHeight || size) * ratio));
          var x = Math.round((size - w) / 2);
          var y = Math.round((size - h) / 2);
          ctx.drawImage(img, x, y, w, h);
          resolve(canvas.toDataURL('image/png'));
        } catch (e) {
          resolve(srcUrl);
        }
      };
      img.onerror = function () { resolve(srcUrl); };
      img.src = srcUrl;
    });
  }

  function dataUrlToPngBlob(dataUrl) {
    try {
      var parts = String(dataUrl).split(',');
      var bin = atob(parts[1] || '');
      var arr = new Uint8Array(bin.length);
      for (var i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
      return new Blob([arr], { type: 'image/png' });
    } catch (e) {
      return null;
    }
  }

  function syncAcheBrowserIconsAndPwaManifest(inst) {
    if (!inst || typeof document === 'undefined') return;
    var cid = normalizeInstitutionId(inst.id || 'mediswift-flagship');
    var isFlagship = isFlagshipClinicId(cid);
    var logo = normalizeLogoUrlForClinic(inst.logoUrl, isFlagship);
    var rawFavicon = String(inst.faviconUrl || '').trim();
    var rawAppIcon = String(inst.appIconUrl || '').trim();
    var tabSrc = rawFavicon || rawAppIcon || logo || (isFlagship ? 'icons/icon-32.png' : TRANSPARENT_1PX);
    var desktopMobileSrc = rawAppIcon || rawFavicon || logo || (isFlagship ? 'icons/icon-512.png' : '');
    var instName = String(inst.name || (isFlagship ? 'Ache-Swift' : 'Historia Clínica')).trim();
    var shortName = instName.length > 22 ? instName.slice(0, 22).trim() : instName;
    var themeColor = inst.accentColor || '#0B1F3A';
    var sig = [cid, instName, tabSrc, desktopMobileSrc, inst.appIcon192Url || '', inst.appIcon512Url || '', themeColor, location.pathname].join('||');
    if (sig === _lastAcheIconSyncSig) return;
    _lastAcheIconSyncSig = sig;

    var appNameMeta = document.querySelector('meta[name="application-name"]');
    if (appNameMeta) appNameMeta.setAttribute('content', shortName);
    var appleTitleMeta = document.querySelector('meta[name="apple-mobile-web-app-title"]');
    if (appleTitleMeta) appleTitleMeta.setAttribute('content', shortName);
    var themeMeta = document.querySelector('meta[name="theme-color"]');
    if (themeMeta) themeMeta.setAttribute('content', themeColor);

    document.querySelectorAll('link[rel="icon"], link[rel="shortcut icon"]').forEach(function (lnk) {
      lnk.removeAttribute('type');
      lnk.setAttribute('href', tabSrc);
    });

    var appleTouchHref = inst.appleTouchIconUrl || inst.appIcon192Url || desktopMobileSrc || tabSrc;
    if (appleTouchHref) {
      document.querySelectorAll('link[rel="apple-touch-icon"]').forEach(function (lnk) {
        lnk.setAttribute('href', appleTouchHref);
      });
      var msTile = document.querySelector('meta[name="msapplication-TileImage"]');
      if (msTile) msTile.setAttribute('content', appleTouchHref);
    }

    if (isFlagship && !rawAppIcon && !rawFavicon) return;

    (async function () {
      try {
        var icon192 = inst.appIcon192Url || (desktopMobileSrc ? await renderSquarePngFromSource(desktopMobileSrc, 192, null) : '');
        var icon512 = inst.appIcon512Url || (desktopMobileSrc ? await renderSquarePngFromSource(desktopMobileSrc, 512, null) : '');
        var apple180 = inst.appleTouchIconUrl || (desktopMobileSrc ? await renderSquarePngFromSource(desktopMobileSrc, 180, '#ffffff') : '');
        if (apple180) {
          document.querySelectorAll('link[rel="apple-touch-icon"]').forEach(function (lnk) {
            lnk.setAttribute('href', apple180);
          });
        }
        var pwaCache = ('caches' in window) ? await caches.open('mediswift-hospital-pwa-v1') : null;
        var origin = location.origin;
        var icon192Path = '/__hospital_pwa/' + encodeURIComponent(cid) + '/ache-icon-192.png';
        var icon512Path = '/__hospital_pwa/' + encodeURIComponent(cid) + '/ache-icon-512.png';
        var manifestPath = '/__hospital_pwa/' + encodeURIComponent(cid) + '/ache-manifest.webmanifest';

        var final192Href = (icon192 && icon192.indexOf('https://') === 0) ? icon192 : (origin + icon192Path);
        var final512Href = (icon512 && icon512.indexOf('https://') === 0) ? icon512 : (origin + icon512Path);

        if (pwaCache) {
          if (icon192 && icon192.indexOf('data:image/') === 0) {
            var b192 = dataUrlToPngBlob(icon192);
            if (b192) await pwaCache.put(icon192Path, new Response(b192, { headers: { 'Content-Type': 'image/png', 'Cache-Control': 'no-cache' } }));
          }
          if (icon512 && icon512.indexOf('data:image/') === 0) {
            var b512 = dataUrlToPngBlob(icon512);
            if (b512) await pwaCache.put(icon512Path, new Response(b512, { headers: { 'Content-Type': 'image/png', 'Cache-Control': 'no-cache' } }));
          }
        }

        var pathPrefixMatch = String(location.pathname || '').match(/^(.*\/)?c\/[a-zA-Z0-9_-]+/);
        var baseDir = pathPrefixMatch ? (pathPrefixMatch[1] || '/') : '/';
        var startUrl = pathPrefixMatch
          ? pathPrefixMatch[0]
          : (isFlagship ? baseDir : (baseDir.replace(/\/$/, '') + '/c/' + encodeURIComponent(cid)));
        var scopeUrl = pathPrefixMatch ? pathPrefixMatch[0] : baseDir;

        var manifestObj = {
          id: origin + startUrl,
          name: instName + ' · Expediente Clínico',
          short_name: shortName,
          description: 'Expediente Clínico Oficial — ' + instName,
          lang: 'es-MX',
          dir: 'ltr',
          start_url: startUrl,
          scope: scopeUrl,
          display: 'standalone',
          display_override: ['standalone', 'minimal-ui'],
          background_color: '#ffffff',
          theme_color: themeColor,
          icons: desktopMobileSrc
            ? [
                { src: pwaCache ? final192Href : (icon192 || desktopMobileSrc), sizes: '192x192', type: 'image/png', purpose: 'any' },
                { src: pwaCache ? final192Href : (icon192 || desktopMobileSrc), sizes: '192x192', type: 'image/png', purpose: 'maskable' },
                { src: pwaCache ? final512Href : (icon512 || desktopMobileSrc), sizes: '512x512', type: 'image/png', purpose: 'any' },
                { src: pwaCache ? final512Href : (icon512 || desktopMobileSrc), sizes: '512x512', type: 'image/png', purpose: 'maskable' }
              ]
            : [
                { src: origin + '/icons/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
                { src: origin + '/icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' }
              ]
        };
        var manifestJson = JSON.stringify(manifestObj);
        var manifestLink = document.querySelector('link[rel="manifest"]');
        if (pwaCache) {
          await pwaCache.put(
            manifestPath,
            new Response(manifestJson, { headers: { 'Content-Type': 'application/manifest+json; charset=utf-8', 'Cache-Control': 'no-cache' } })
          );
        }
        if (pwaCache && navigator.serviceWorker && navigator.serviceWorker.controller) {
          if (manifestLink) manifestLink.setAttribute('href', manifestPath + '?v=' + Date.now());
        }
      } catch (eMan) {}
    })();
  }

  try {
    var _reSyncAchePwaManifest = function () {
      _lastAcheIconSyncSig = '';
      var cur = getActiveInstitution();
      if (cur) syncAcheBrowserIconsAndPwaManifest(cur);
    };
    window.addEventListener('mediswift_sw_ready', _reSyncAchePwaManifest);
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.addEventListener('controllerchange', _reSyncAchePwaManifest);
    }
  } catch (eSwBind) {}

  function applyInstitutionToDOM(inst, applyTemplate, opts) {
    if (!inst) return;
    opts = opts || {};
    var force = Boolean(opts.force);
    var isFlagship = isFlagshipClinicId(inst.id);
    var logo = normalizeLogoUrlForClinic(inst.logoUrl, isFlagship);
    var name = inst.name || (isFlagship ? 'MediSwift Clinical Platform' : '');
    var address = String(inst.address || '').replace(/^(?:direcci[oó]n|domicilio)\s*:\s*/i, '').trim();
    var phone = String(inst.phone || '').trim();
    var phonePart = phone ? (/^tel\.?\b/i.test(phone) ? phone : ('Tel. ' + phone)) : '';
    var tagline = String(inst.tagline || '').trim();
    if (/^expediente\s+cl[ií]nico\s+oficial$/i.test(tagline)) tagline = '';
    var cluesVal = String(inst.clues || '').trim();

    // Sincronizar campos ligeros del formulario (p. ej. tras reiniciarSinConfirm/setFormData) sin tocar estilos ni storage
    document.querySelectorAll('[name="med_estab"]').forEach(function (inp) {
      if (inp.value !== name) inp.value = name;
    });
    document.querySelectorAll('[name="med_dom"]').forEach(function (inp) {
      if (inp.value !== address) inp.value = address;
    });
    document.querySelectorAll('[name="med_clues"]').forEach(function (inp) {
      if (inp.value !== cluesVal) inp.value = cluesVal;
    });

    var panelCount = document.querySelectorAll('#print-area .doc-panel').length;
    var domInstSig = [
      inst.id || '', logo, inst.faviconUrl || '', inst.appIconUrl || '', name, address, phone, tagline, cluesVal,
      inst.accentColor || '', inst.paperMargin || '', inst.topMarginMm || 0
    ].join('|');

    if (!force && !applyTemplate && domInstSig === _lastAppliedDomInstSig && panelCount === _lastAppliedDomPanelCount) {
      return;
    }
    _lastAppliedDomInstSig = domInstSig;
    _lastAppliedDomPanelCount = panelCount;

    var logoSelectors = [
      '.print-running-header img',
      '#doc_hc .logo-box img',
      '#ne_logo_img',
      '#ic_logo_img',
      '#rm_logo',
      '#doc_hc_ped .logo-box img',
      '#doc_hc_rn .logo-box img',
      '#doc_consent .logo-box img',
      '#rx_logo_img',
      '#doc_receta .logo-box img',
      '#doc_lab .logo-box img',
      '#doc_imagen .logo-box img',
    ];
    logoSelectors.forEach(function (sel) {
      document.querySelectorAll(sel).forEach(function (img) {
        if (logo) {
          img.onerror = function () {
            if (isFlagship && img.getAttribute('src') !== './logo-mediswift.png') {
              img.src = './logo-mediswift.png';
            } else {
              img.style.display = 'none';
            }
          };
          if (img.getAttribute('src') !== logo) img.src = logo;
          img.alt = name ? ('Logo ' + name) : 'Logo institucional';
          img.loading = 'eager';
          img.setAttribute('fetchpriority', 'high');
          img.style.opacity = '1';
          img.style.display = '';
        } else {
          img.onerror = null;
          img.removeAttribute('src');
          img.alt = '';
          img.style.opacity = '0';
          img.style.display = 'none';
        }
      });
    });
    if (name && !isFlagship) {
      try { document.title = name + ' · Historia Clínica'; } catch (eTitle) {}
    } else if (isFlagship) {
      try { document.title = 'MediSwift Clinical Platform · Historia Clínica'; } catch (eTitle2) {}
    }
    var fullSub = name + (tagline ? (name ? (' — ' + tagline) : tagline) : '');
    document.querySelectorAll('.doc-panel .header .header-sub').forEach(function (subEl) {
      if (subEl.textContent !== fullSub) subEl.textContent = fullSub;
    });
    var rxHName = document.querySelector('#rx_hospital_info .h-name');
    if (rxHName) rxHName.textContent = name.toUpperCase();
    var rxHSub = document.querySelector('#rx_hospital_info .h-sub');
    if (rxHSub) rxHSub.textContent = [phonePart, address].filter(Boolean).join(' · ') || fullSub;
    var icSub = document.querySelector('#doc_interconsulta .header div[style*="font-size:11px"]');
    if (icSub) icSub.textContent = fullSub;
    try { document.documentElement.classList.remove('ache-boot-pending-logo'); } catch (e) {}

    var contactLine = [phonePart, address].filter(Boolean).join(' · ');
    var runFooter = document.querySelector('.print-running-footer');
    if (runFooter) {
      runFooter.innerHTML =
        '<strong>' +
        escapeHtml(name.toUpperCase()) +
        '</strong>' +
        (tagline ? '<br><strong>' + escapeHtml(tagline) + '</strong>' : '') +
        (contactLine ? '<br>' + escapeHtml(contactLine) : '');
    }

    var footerHtml =
      '<div style="font-size:10.5px;font-weight:800;color:#0f172a;text-transform:uppercase;letter-spacing:0.3px;">' + escapeHtml(name.toUpperCase()) + '</div>' +
      (tagline ? '<div style="font-size:9.5px;font-weight:700;color:#0f172a;margin-top:1px;">' + escapeHtml(tagline) + '</div>' : '') +
      (contactLine ? '<div style="font-size:8.5px;color:#64748b;margin-top:3px;">' + escapeHtml(contactLine) + '</div>' : '');
    document.querySelectorAll('.doc-footer-static').forEach(function (foot) {
      if (foot.innerHTML !== footerHtml) foot.innerHTML = footerHtml;
    });

    if (applyTemplate && inst.templateId) {
      var tpl = String(inst.templateId).trim();
      var docModes = { hc: 1, hc_ped: 1, hc_rn: 1, evol: 1, interconsulta: 1, consent: 1, receta: 1 };
      if (docModes[tpl] && typeof window.cambiarModoDocumento === 'function') {
        window.cambiarModoDocumento(tpl, true);
      } else {
        var selAseg = document.getElementById('sel_aseg');
        if (selAseg) {
          var lowerTpl = tpl.toLowerCase();
          for (var i = 0; i < selAseg.options.length; i++) {
            if (selAseg.options[i].value.toLowerCase() === lowerTpl) {
              selAseg.value = selAseg.options[i].value;
              if (typeof window.toggleAsegFields === 'function') {
                window.toggleAsegFields();
              }
              break;
            }
          }
        }
      }
    }

    syncBootBrandingCache(inst, { force: force });
    syncAcheBrowserIconsAndPwaManifest(inst);
    applyFormatSettingsToDOM(null, { force: force });
  }

  function escapeHtml(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function startNewInstitutionFlow() {
    if (typeof window.isAcheOriginLocked === 'function' && window.isAcheOriginLocked()) {
      if (typeof window.toast === 'function') {
        window.toast('Esta URL es exclusiva de esta institución. El alta de clínicas se realiza desde el Hub Central.');
      }
      return;
    }
    isCreatingNewInstitution = true;
    openFormatModal('logo');
    var delBtn = document.getElementById('ache_hub_btn_del_inst');
    if (delBtn) delBtn.style.display = 'none';
    var idsToClear = [
      'ache_hub_inst_name',
      'ache_hub_logo_url',
      'ache_hub_favicon_url',
      'ache_hub_appicon_url',
      'ache_hub_inst_phone',
      'ache_hub_inst_addr',
      'ache_hub_inst_clues',
      'ache_hub_inst_emerg',
      'ache_hub_inst_email',
      'ache_hub_inst_lic',
      'ache_hub_inst_resp',
      'ache_hub_inst_ced_resp',
      'ache_hub_inst_rfc',
      'ache_hub_inst_razon',
      'ache_hub_inst_folio',
      'ache_hub_inst_rent'
    ];
    idsToClear.forEach(function (id) {
      var el = document.getElementById(id);
      if (el) el.value = '';
    });
    var tagInp = document.getElementById('ache_hub_inst_tagline');
    if (tagInp) tagInp.value = '';
    var nInp = document.getElementById('ache_hub_inst_name');
    if (nInp) {
      nInp.placeholder = '';
      nInp.focus();
    }
    var pv = document.getElementById('ache_hub_pv_img');
    if (pv) pv.src = getDefaultLogoSrc();
    if (typeof window.toast === 'function') {
      window.toast('Nueva clínica: capture los datos y pulse Guardar y Aplicar.');
    }
  }

  // =========================================================================
  // BARRA SUPERIOR COMPACTA Y MODAL UNIFICADO DE FORMATO CLÍNICO (3 PESTAÑAS)
  // =========================================================================

  function injectBarAndModal() {
    var originLocked = typeof window.isAcheOriginLocked === 'function' && window.isAcheOriginLocked();
    if (!document.getElementById('ache_hub_validation_css')) {
      var st = document.createElement('style');
      st.id = 'ache_hub_validation_css';
      st.textContent =
        '#ache_hub_custom_domain:user-invalid{border-color:#dc2626 !important;background:#fef2f2 !important;outline:none;}' +
        '#ache_hub_custom_domain:user-valid{border-color:#059669 !important;}' +
        '#ache_hub_custom_domain:user-invalid + .ache-domain-err{display:block !important;}' +
        '.ache-domain-err{display:none;color:#b91c1c;font-size:10.5px;margin-top:3px;font-weight:600;}';
      document.head.appendChild(st);
    }

    // 1. Barra superior compacta sobre el lienzo
    if (!document.getElementById('ache_inst_bar')) {
      var printArea = document.getElementById('print-area');
      if (printArea && printArea.parentNode) {
        var bar = document.createElement('div');
        bar.id = 'ache_inst_bar';
        bar.className = 'no-print';
        bar.style.cssText =
          'max-width:210mm;margin:0 auto 10px;padding:7px 12px;background:#ffffff;border:1px solid #cbd5e1;border-radius:10px;box-shadow:0 1px 4px rgba(15,23,42,0.05);display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:8px;font-family:Inter,system-ui,sans-serif;position:relative;z-index:20;';
        bar.innerHTML =
          '<div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;min-width:0;">' +
          '<button type="button" id="ache_btn_toggle_rail" onclick="if(typeof toggleLeftRail===\'function\')toggleLeftRail();" style="min-height:30px;padding:5px 10px;border-radius:6px;border:1px solid #cbd5e1;background:#f8fafc;color:#334155;font-size:11px;font-weight:700;cursor:pointer;" title="Mostrar u ocultar panel lateral"><svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" style="vertical-align:-2px;margin-right:4px;"><line x1="3" y1="6" x2="21" y2="6"></line><line x1="3" y1="12" x2="21" y2="12"></line><line x1="3" y1="18" x2="21" y2="18"></line></svg>Panel</button>' +
          '<span style="font-size:11px;font-weight:800;color:#475569;text-transform:uppercase;letter-spacing:0.3px;">Clínica:</span>' +
          (originLocked
            ? '<span id="ache_locked_clinic_badge" style="padding:4px 10px;border:1px solid #cbd5e1;border-radius:6px;font-size:12px;font-weight:700;color:#0f172a;background:#f8fafc;"></span>'
            : '<select id="ache_inst_select" aria-label="Elegir clínica activa" style="padding:4px 10px;border:1px solid #cbd5e1;border-radius:6px;font-size:12px;font-weight:700;color:#0f172a;background:#f8fafc;cursor:pointer;max-width:270px;"></select>') +
          '<span id="ache_inst_tpl_badge" style="font-size:10px;font-weight:700;padding:2px 7px;border-radius:999px;background:#f1f5f9;color:#334155;border:1px solid #e2e8f0;font-family:monospace;"></span>' +
          '</div>' +
          '<div style="display:flex;align-items:center;gap:6px;">' +
          '<button type="button" id="ache_bar_btn_install_pwa" onclick="if(typeof window.instalarAcheSwiftPWA===\'function\')window.instalarAcheSwiftPWA();" style="display:' + ((window.navigator && window.navigator.standalone) || (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches) ? 'none' : 'inline-flex') + ';align-items:center;gap:5px;padding:5px 10px;border-radius:7px;border:1px solid #bae6fd;background:#e0f2fe;color:#0369a1;font-size:11px;font-weight:700;cursor:pointer;" title="Descargar e instalar esta institución como Web App en PC o celular">' +
          '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path><polyline points="7 10 12 15 17 10"></polyline><line x1="12" y1="15" x2="12" y2="3"></line></svg>' +
          '<span>Instalar App</span>' +
          '</button>' +
          '<button type="button" id="ache_btn_open_format_hub" style="display:inline-flex;align-items:center;gap:6px;padding:5px 12px;border-radius:7px;border:none;background:#0B2F64;color:#ffffff;font-size:11.5px;font-weight:700;cursor:pointer;">' +
          '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="4" y1="21" x2="4" y2="14"></line><line x1="4" y1="10" x2="4" y2="3"></line><line x1="12" y1="21" x2="12" y2="12"></line><line x1="12" y1="8" x2="12" y2="3"></line><line x1="20" y1="21" x2="20" y2="16"></line><line x1="20" y1="12" x2="20" y2="3"></line><line x1="1" y1="14" x2="7" y2="14"></line><line x1="9" y1="8" x2="15" y2="8"></line><line x1="17" y1="16" x2="23" y2="16"></line></svg>' +
          '<span>Formato y Membrete</span>' +
          '</button>' +
          '</div>';
        printArea.parentNode.insertBefore(bar, printArea);

        var sel = document.getElementById('ache_inst_select');
        if (sel) {
          sel.addEventListener('change', function () {
            if (originLocked) return;
            if (this.value === '__new__') {
              startNewInstitutionFlow();
              refreshUI(false);
              return;
            }
            isCreatingNewInstitution = false;
            setActiveInstitutionById(this.value, true);
          });
        }
        var btnHub = document.getElementById('ache_btn_open_format_hub');
        if (btnHub) {
          btnHub.addEventListener('click', function () {
            isCreatingNewInstitution = false;
            openFormatModal('logo');
          });
        }
      }
    }

    // 2. Selector rápido en el Rail Izquierdo (oculto en orígenes independientes dedicados)
    var lrDoc = document.getElementById('lr_menu_documento');
    if (lrDoc && !originLocked && !document.getElementById('lr_sel_institucion')) {
      var lbl = document.createElement('label');
      lbl.className = 'lr-menu-group-title';
      lbl.setAttribute('for', 'lr_sel_institucion');
      lbl.style.cssText = 'display:block;margin-top:10px;';
      lbl.textContent = 'Clínica / Sede';

      var lrSel = document.createElement('select');
      lrSel.id = 'lr_sel_institucion';
      lrSel.className = 'lr-tipo-select';
      lrSel.setAttribute('aria-label', 'Clínica activa');
      lrSel.addEventListener('change', function () {
        if (originLocked) return;
        if (this.value === '__new__') {
          startNewInstitutionFlow();
          refreshUI(false);
          return;
        }
        isCreatingNewInstitution = false;
        setActiveInstitutionById(this.value, true);
      });

      lrDoc.appendChild(lbl);
      lrDoc.appendChild(lrSel);
    }

    // 3. Modal Unificado de Identidad, Impresión y Cuadrícula (3 pestañas limpias)
    if (!document.getElementById('ache_format_modal_backdrop')) {
      var activeInst = getActiveInstitution() || getDefaults()[0];
      var modalBackdrop = document.createElement('div');
      modalBackdrop.id = 'ache_format_modal_backdrop';
      modalBackdrop.className = 'publish-modal-backdrop no-print';
      modalBackdrop.setAttribute('hidden', '');
      modalBackdrop.setAttribute('role', 'dialog');
      modalBackdrop.setAttribute('aria-modal', 'true');
      modalBackdrop.setAttribute('aria-labelledby', 'ache_format_modal_title');
      modalBackdrop.style.cssText = 'z-index:1300;align-items:center;justify-content:center;';

      var fontButtonsHtml = FONT_CATALOG.map(function (f, idx) {
        var active = idx === 0;
        return (
          '<button type="button" class="btn-ui muted font-opt-btn' + (active ? ' active' : '') + '" data-font="' + escapeHtml(f.id) + '" ' +
          'style="font-family:' + escapeHtml(f.css) + ';font-size:12px;padding:8px 10px;border-radius:8px;border:' + (active ? '2px solid #0284c7;background:#e0f2fe;' : '1px solid #cbd5e1;background:#fff;') + 'text-align:left;cursor:pointer;">' +
          '<strong style="font-size:12px;color:' + (active ? '#0369a1' : '#0f172a') + ';display:block;">' + escapeHtml(f.name) + '</strong>' +
          '<span style="font-size:9.5px;color:' + (active ? '#0284c7' : '#64748b') + ';">' + escapeHtml(f.cat) + '</span>' +
          '</button>'
        );
      }).join('');

      modalBackdrop.innerHTML =
        '<div class="publish-modal" style="width:min(820px,96vw);max-height:92vh;display:flex;flex-direction:column;padding:0;box-sizing:border-box;background:#fff;border-radius:14px;box-shadow:0 20px 40px rgba(15,23,42,0.25);overflow:hidden;">' +

        // Cabecera
        '<div style="display:flex;justify-content:space-between;align-items:center;background:#0B2F64;color:#ffffff;padding:14px 20px;">' +
        '<div>' +
        '<h3 id="ache_format_modal_title" style="margin:0;color:#ffffff;font-size:15.5px;font-weight:800;letter-spacing:0.4px;">IDENTIDAD CLÍNICA Y FORMATO DE IMPRESIÓN</h3>' +
        '<div style="font-size:11px;color:#bfdbfe;margin-top:2px;">Membrete institucional, márgenes de papel, tipografía y densidad de la hoja clínica</div>' +
        '</div>' +
        '<button type="button" id="ache_format_modal_close" aria-label="Cerrar modal" style="background:transparent;border:none;color:#ffffff;font-size:14px;cursor:pointer;padding:4px 8px;border-radius:6px;line-height:1;" title="Cerrar"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg></button>' +
        '</div>' +

        // Pestañas (3 pestañas sin redundancias)
        '<div style="display:flex;background:#f8fafc;border-bottom:1px solid #cbd5e1;padding:6px 14px;gap:6px;overflow-x:auto;">' +
        '<button type="button" class="ache-hub-tab active" data-tab="logo" style="padding:7px 12px;border-radius:6px;border:none;background:#0284c7;color:#fff;font-size:12px;font-weight:700;cursor:pointer;display:inline-flex;align-items:center;gap:6px;"><svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="2" width="16" height="20" rx="2" ry="2"></rect><line x1="9" y1="22" x2="9" y2="12"></line><line x1="15" y1="22" x2="15" y2="12"></line><line x1="12" y1="6" x2="12" y2="10"></line><line x1="10" y1="8" x2="14" y2="8"></line></svg>Identidad y Membrete</button>' +
        '<button type="button" class="ache-hub-tab" data-tab="typo" style="padding:7px 12px;border-radius:6px;border:none;background:transparent;color:#475569;font-size:12px;font-weight:700;cursor:pointer;display:inline-flex;align-items:center;gap:6px;"><svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="4 7 4 4 20 4 20 7"></polyline><line x1="9" y1="20" x2="15" y2="20"></line><line x1="12" y1="4" x2="12" y2="20"></line></svg>Papel y Tipografía</button>' +
        '<button type="button" class="ache-hub-tab" data-tab="boxes" style="padding:7px 12px;border-radius:6px;border:none;background:transparent;color:#475569;font-size:12px;font-weight:700;cursor:pointer;display:inline-flex;align-items:center;gap:6px;"><svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="7" height="7"></rect><rect x="14" y="3" width="7" height="7"></rect><rect x="14" y="14" width="7" height="7"></rect><rect x="3" y="14" width="7" height="7"></rect></svg>Densidad y Cuadrícula</button>' +
        '</div>' +

        // Cuerpo
        '<div style="flex:1;overflow-y:auto;padding:18px 20px;">' +

        // TAB 1: IDENTIDAD Y MEMBRETE
        '<div id="ache_tab_logo" class="ache-hub-panel">' +
        '<div style="display:grid;grid-template-columns:1.25fr 0.75fr;gap:12px;margin-bottom:12px;">' +
        '<div>' +
        '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:4px;gap:6px;">' +
        '<label for="ache_hub_inst_name" style="font-size:11.5px;font-weight:700;color:#1e293b;">Nombre de la Clínica u Hospital</label>' +
        '<div style="display:flex;gap:6px;align-items:center;">' +
        '<button type="button" id="ache_hub_btn_del_inst" style="padding:2px 8px;border-radius:5px;border:1px solid #fecaca;background:#fef2f2;color:#b91c1c;font-size:11px;font-weight:700;cursor:pointer;display:none;">Eliminar</button>' +
        '<button type="button" id="ache_hub_btn_new_inst" style="padding:2px 8px;border-radius:5px;border:1px solid #bae6fd;background:#e0f2fe;color:#0369a1;font-size:11px;font-weight:700;cursor:pointer;">+ Nueva Clínica</button>' +
        '</div>' +
        '</div>' +
        '<input type="text" id="ache_hub_inst_name" placeholder="" style="width:100%;padding:7px 10px;border:1px solid #cbd5e1;border-radius:6px;font-size:12px;box-sizing:border-box;">' +
        '</div>' +
        '<div>' +
        '<label for="ache_hub_inst_tpl" style="font-size:11.5px;font-weight:700;color:#1e293b;display:block;margin-bottom:4px;">Formato Inicial</label>' +
        '<select id="ache_hub_inst_tpl" style="width:100%;padding:7px 10px;border:1px solid #cbd5e1;border-radius:6px;font-size:12px;background:#fff;box-sizing:border-box;">' +
        '<option value="hc">Historia Clínica (Adulto)</option>' +
        '<option value="evol">Nota de Evolución</option>' +
        '<option value="hc_ped">Historia Clínica Pediátrica</option>' +
        '<option value="hc_rn">Historia Clínica Recién Nacido</option>' +
        '<option value="interconsulta">Nota de Interconsulta</option>' +
        '<option value="receta">Receta Médica</option>' +
        '</select>' +
        '</div>' +
        '</div>' +

        '<div style="display:grid;grid-template-columns:1fr 0.8fr 0.8fr;gap:12px;margin-bottom:12px;">' +
        '<div>' +
        '<label for="ache_hub_inst_tagline" style="font-size:11px;font-weight:700;color:#334155;display:block;margin-bottom:3px;">Subtítulo / Leyenda Oficial</label>' +
        '<input type="text" id="ache_hub_inst_tagline" placeholder="" style="width:100%;padding:6px 8px;border:1px solid #cbd5e1;border-radius:6px;font-size:11.5px;box-sizing:border-box;">' +
        '</div>' +
        '<div>' +
        '<label for="ache_hub_inst_clues" style="font-size:11px;font-weight:700;color:#334155;display:block;margin-bottom:3px;">Clave de Institución / Registro</label>' +
        '<input type="text" id="ache_hub_inst_clues" placeholder="" style="width:100%;padding:6px 8px;border:1px solid #cbd5e1;border-radius:6px;font-size:11.5px;font-family:monospace;box-sizing:border-box;">' +
        '</div>' +
        '<div>' +
        '<label for="ache_hub_accent_color" style="font-size:11px;font-weight:700;color:#334155;display:block;margin-bottom:3px;">Color Institucional</label>' +
        '<div style="display:flex;gap:6px;align-items:center;">' +
        '<input type="color" id="ache_hub_accent_color" aria-label="Selector de color institucional" value="#0B2F64" style="width:34px;height:30px;padding:0;border:1px solid #cbd5e1;border-radius:6px;cursor:pointer;background:none;">' +
        '<input type="text" id="ache_hub_accent_hex" aria-label="Código hexadecimal de color institucional" value="#0B2F64" style="flex:1;min-width:0;padding:6px 8px;border:1px solid #cbd5e1;border-radius:6px;font-size:11.5px;font-family:monospace;box-sizing:border-box;">' +
        '</div>' +
        '</div>' +
        '</div>' +

        '<div style="display:grid;grid-template-columns:0.8fr 1.2fr;gap:12px;margin-bottom:12px;">' +
        '<div>' +
        '<label for="ache_hub_inst_phone" style="font-size:11px;font-weight:700;color:#334155;display:block;margin-bottom:3px;">Teléfono de Contacto</label>' +
        '<input type="text" id="ache_hub_inst_phone" placeholder="" style="width:100%;padding:6px 8px;border:1px solid #cbd5e1;border-radius:6px;font-size:11.5px;box-sizing:border-box;">' +
        '</div>' +
        '<div>' +
        '<label for="ache_hub_inst_addr" style="font-size:11px;font-weight:700;color:#334155;display:block;margin-bottom:3px;">Domicilio Institucional</label>' +
        '<input type="text" id="ache_hub_inst_addr" placeholder="" style="width:100%;padding:6px 8px;border:1px solid #cbd5e1;border-radius:6px;font-size:11.5px;box-sizing:border-box;">' +
        '</div>' +
        '</div>' +

        '<div style="display:grid;grid-template-columns:1fr 1fr;gap:12px;margin-bottom:12px;">' +
        '<div>' +
        '<label for="ache_hub_inst_emerg" style="font-size:11px;font-weight:700;color:#334155;display:block;margin-bottom:3px;">Teléfono de Urgencias 24h</label>' +
        '<input type="text" id="ache_hub_inst_emerg" placeholder="" style="width:100%;padding:6px 8px;border:1px solid #cbd5e1;border-radius:6px;font-size:11.5px;box-sizing:border-box;">' +
        '</div>' +
        '<div>' +
        '<label for="ache_hub_inst_email" style="font-size:11px;font-weight:700;color:#334155;display:block;margin-bottom:3px;">Correo Electrónico Institucional</label>' +
        '<input type="email" id="ache_hub_inst_email" placeholder="" style="width:100%;padding:6px 8px;border:1px solid #cbd5e1;border-radius:6px;font-size:11.5px;box-sizing:border-box;">' +
        '</div>' +
        '</div>' +

        '<div style="background:#f1f5f9;border:1px solid #cbd5e1;border-radius:8px;padding:10px 12px;margin-bottom:12px;">' +
        '<div style="font-size:11px;font-weight:800;color:#1e293b;text-transform:uppercase;margin-bottom:8px;letter-spacing:0.3px;">Registro sanitario institucional</div>' +
        '<div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-bottom:8px;">' +
        '<div>' +
        '<label for="ache_hub_inst_lic" style="font-size:10.5px;font-weight:700;color:#475569;display:block;margin-bottom:2px;">Licencia Sanitaria</label>' +
        '<input type="text" id="ache_hub_inst_lic" placeholder="" style="width:100%;padding:5px 8px;border:1px solid #cbd5e1;border-radius:6px;font-size:11px;font-family:monospace;box-sizing:border-box;">' +
        '</div>' +
        '<div>' +
        '<label for="ache_hub_inst_rfc" style="font-size:10.5px;font-weight:700;color:#475569;display:block;margin-bottom:2px;">RFC Establecimiento</label>' +
        '<input type="text" id="ache_hub_inst_rfc" placeholder="" style="width:100%;padding:5px 8px;border:1px solid #cbd5e1;border-radius:6px;font-size:11px;font-family:monospace;box-sizing:border-box;">' +
        '</div>' +
        '</div>' +
        '<div style="display:grid;grid-template-columns:1.2fr 0.8fr;gap:10px;">' +
        '<div>' +
        '<label for="ache_hub_inst_resp" style="font-size:10.5px;font-weight:700;color:#475569;display:block;margin-bottom:2px;">Médico Responsable Sanitario</label>' +
        '<input type="text" id="ache_hub_inst_resp" placeholder="" style="width:100%;padding:5px 8px;border:1px solid #cbd5e1;border-radius:6px;font-size:11px;box-sizing:border-box;">' +
        '</div>' +
        '<div>' +
        '<label for="ache_hub_inst_ced_resp" style="font-size:10.5px;font-weight:700;color:#475569;display:block;margin-bottom:2px;">Cédula del Responsable</label>' +
        '<input type="text" id="ache_hub_inst_ced_resp" placeholder="" style="width:100%;padding:5px 8px;border:1px solid #cbd5e1;border-radius:6px;font-size:11px;font-family:monospace;box-sizing:border-box;">' +
        '</div>' +
        '</div>' +
        '</div>' +

        '<div style="background:#f8fafc;border:1px solid #cbd5e1;border-radius:8px;padding:10px 12px;margin-bottom:12px;">' +
        '<div style="font-size:11px;font-weight:800;color:#0f766e;text-transform:uppercase;margin-bottom:8px;letter-spacing:0.3px;">Operación Arrendada y Facturación</div>' +
        '<div style="display:grid;grid-template-columns:1.3fr 0.7fr;gap:10px;margin-bottom:8px;">' +
        '<div>' +
        '<label for="ache_hub_inst_razon" style="font-size:10.5px;font-weight:700;color:#475569;display:block;margin-bottom:2px;">Razón Social</label>' +
        '<input type="text" id="ache_hub_inst_razon" placeholder="" style="width:100%;padding:5px 8px;border:1px solid #cbd5e1;border-radius:6px;font-size:11px;box-sizing:border-box;">' +
        '</div>' +
        '<div>' +
        '<label for="ache_hub_inst_folio" style="font-size:10.5px;font-weight:700;color:#475569;display:block;margin-bottom:2px;">Prefijo de Folio (Recetas)</label>' +
        '<input type="text" id="ache_hub_inst_folio" placeholder="" style="width:100%;padding:5px 8px;border:1px solid #cbd5e1;border-radius:6px;font-size:11px;font-family:monospace;box-sizing:border-box;">' +
        '</div>' +
        '</div>' +
        '<div>' +
        '<label for="ache_hub_inst_rent" style="font-size:10.5px;font-weight:700;color:#475569;display:block;margin-bottom:2px;">Aviso de Operación / Leyenda de Renta</label>' +
        '<input type="text" id="ache_hub_inst_rent" placeholder="" style="width:100%;padding:5px 8px;border:1px solid #cbd5e1;border-radius:6px;font-size:11px;box-sizing:border-box;">' +
        '</div>' +
        '</div>' +

        '<div style="margin-bottom:12px;">' +
        '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:4px;">' +
        '<label for="ache_hub_logo_url" style="font-size:11.5px;font-weight:700;color:#1e293b;">1. Logotipo Principal y Membrete (PNG / SVG / URL)</label>' +
        '<div style="display:flex;gap:6px;">' +
        '<button type="button" id="ache_hub_paste_btn" style="padding:3px 8px;border-radius:5px;border:1px solid #bae6fd;background:#e0f2fe;color:#0369a1;font-size:11px;font-weight:700;cursor:pointer;">Pegar portapapeles</button>' +
        '<label for="ache_hub_file_in" style="padding:3px 8px;border-radius:5px;border:1px solid #cbd5e1;background:#f1f5f9;color:#334155;font-size:11px;font-weight:700;cursor:pointer;">Subir imagen<input type="file" id="ache_hub_file_in" accept="image/*" style="display:none;"></label>' +
        '</div>' +
        '</div>' +
        '<input type="text" id="ache_hub_logo_url" placeholder="" style="width:100%;padding:7px 10px;border:1px solid #cbd5e1;border-radius:6px;font-size:11.5px;font-family:monospace;box-sizing:border-box;">' +
        '</div>' +

        '<div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-bottom:12px;background:#f8fafc;border:1px solid #cbd5e1;border-radius:10px;padding:10px 12px;">' +
        '<div>' +
        '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:4px;gap:6px;">' +
        '<label for="ache_hub_favicon_url" style="font-size:11px;font-weight:700;color:#1e293b;">2. Icono Pestaña Superior Web</label>' +
        '<label for="ache_hub_favicon_file" style="padding:2px 7px;border-radius:5px;border:1px solid #cbd5e1;background:#ffffff;color:#0369a1;font-size:10.5px;font-weight:700;cursor:pointer;">Subir<input type="file" id="ache_hub_favicon_file" accept="image/*" style="display:none;"></label>' +
        '</div>' +
        '<input type="text" id="ache_hub_favicon_url" placeholder="Usa el icono de app o logo si queda vacío" style="width:100%;padding:6px 8px;border:1px solid #cbd5e1;border-radius:6px;font-size:11px;font-family:monospace;box-sizing:border-box;background:#fff;">' +
        '</div>' +
        '<div>' +
        '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:4px;gap:6px;">' +
        '<label for="ache_hub_appicon_url" style="font-size:11px;font-weight:700;color:#1e293b;">3. Icono Escritorio PC / Móvil</label>' +
        '<label for="ache_hub_appicon_file" style="padding:2px 7px;border-radius:5px;border:1px solid #cbd5e1;background:#ffffff;color:#0369a1;font-size:10.5px;font-weight:700;cursor:pointer;">Subir<input type="file" id="ache_hub_appicon_file" accept="image/*" style="display:none;"></label>' +
        '</div>' +
        '<input type="text" id="ache_hub_appicon_url" placeholder="Icono de menú en PC y celulares" style="width:100%;padding:6px 8px;border:1px solid #cbd5e1;border-radius:6px;font-size:11px;font-family:monospace;box-sizing:border-box;background:#fff;">' +
        '</div>' +
        '</div>' +

        '<div style="background:#f8fafc;border:1px solid #cbd5e1;border-radius:10px;padding:12px;margin-bottom:12px;">' +
        '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px;">' +
        '<label for="ache_hub_logo_slider" style="font-size:12px;font-weight:700;color:#0f172a;">Altura del Logotipo en Hoja Clínica</label>' +
        '<span id="ache_hub_logo_size_badge" style="font-size:11.5px;font-weight:800;color:#0284c7;background:#e0f2fe;padding:2px 9px;border-radius:6px;font-family:monospace;">64 px</span>' +
        '</div>' +
        '<input type="range" id="ache_hub_logo_slider" min="28" max="160" step="2" value="64" style="width:100%;cursor:pointer;accent-color:#0284c7;">' +
        '<div style="display:flex;justify-content:space-between;align-items:center;margin-top:6px;">' +
        '<span style="font-size:10px;color:#64748b;">28 px</span>' +
        '<div style="display:flex;gap:6px;">' +
        '<button type="button" class="btn-ui muted" onclick="window.AcheFormatManager.setLogoSizePreset(48)" style="font-size:10.5px;padding:2px 8px;">48 px</button>' +
        '<button type="button" class="btn-ui muted" onclick="window.AcheFormatManager.setLogoSizePreset(64)" style="font-size:10.5px;padding:2px 8px;font-weight:800;color:#0284c7;">64 px (Estándar)</button>' +
        '<button type="button" class="btn-ui muted" onclick="window.AcheFormatManager.setLogoSizePreset(96)" style="font-size:10.5px;padding:2px 8px;">96 px</button>' +
        '<button type="button" class="btn-ui muted" onclick="window.AcheFormatManager.setLogoSizePreset(128)" style="font-size:10.5px;padding:2px 8px;">128 px</button>' +
        '</div>' +
        '<span style="font-size:10px;color:#64748b;">160 px</span>' +
        '</div>' +
        '</div>' +

        '<div style="border:1px solid #cbd5e1;border-radius:10px;padding:10px 12px;background:#f8fafc;margin-bottom:12px;">' +
        '<div style="display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:6px;">' +
        '<span style="font-size:11px;font-weight:800;color:#0f172a;text-transform:uppercase;">Página Web Independiente y Dominio</span>' +
        '<button type="button" id="ache_hub_copy_url_btn" style="display:inline-flex;align-items:center;gap:4px;padding:3px 8px;border-radius:5px;border:1px solid #bae6fd;background:#e0f2fe;color:#0369a1;font-size:10.5px;font-weight:700;cursor:pointer;"><svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="9" width="13" height="13" rx="2" ry="2"></rect><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"></path></svg><span>Copiar URL</span></button>' +
        '</div>' +
        '<div id="ache_hub_site_urls" style="font-size:11px;font-family:monospace;color:#334155;background:#ffffff;border:1px solid #e2e8f0;border-radius:6px;padding:6px 8px;margin-bottom:8px;word-break:break-all;"></div>' +
        '<label for="ache_hub_custom_domain" style="font-size:11px;font-weight:700;color:#334155;display:block;margin-bottom:2px;">Dominio Propio (opcional)</label>' +
        '<div style="font-size:10px;color:#64748b;margin-bottom:4px;">Formato: expediente.tuhospital.com (sin https:// ni rutas)</div>' +
        '<div style="display:flex;gap:6px;align-items:center;">' +
        '<input type="text" id="ache_hub_custom_domain" autocomplete="off" pattern="^[a-zA-Z0-9]([a-zA-Z0-9-]*[a-zA-Z0-9])?(\\.[a-zA-Z0-9]([a-zA-Z0-9-]*[a-zA-Z0-9])?)+$" placeholder="expediente.tuhospital.com" style="flex:1;padding:6px 8px;border:1px solid #cbd5e1;border-radius:6px;font-size:11.5px;font-family:monospace;box-sizing:border-box;">' +
        '<button type="button" id="ache_hub_verify_dns_btn" style="display:inline-flex;align-items:center;gap:4px;padding:6px 9px;border-radius:6px;border:1px solid #cbd5e1;background:#ffffff;color:#0f172a;font-size:10.5px;font-weight:700;cursor:pointer;white-space:nowrap;"><svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12a9 9 0 1 1-9-9c2.52 0 4.93 1 6.74 2.74L21 8"></path><path d="M21 3v5h-5"></path></svg><span>Verificar DNS</span></button>' +
        '</div>' +
        '<div id="ache_hub_dns_status" style="font-size:10.5px;margin-top:4px;display:none;"></div>' +
        '<div class="ache-domain-err">Ingresa un subdominio o dominio válido, por ejemplo expediente.tuhospital.com</div>' +
        '</div>' +

        '<div style="border:1px solid #cbd5e1;border-radius:10px;padding:10px 12px;background:#ffffff;">' +
        '<div style="font-size:10px;font-weight:800;color:#64748b;text-transform:uppercase;margin-bottom:6px;">Vista Previa del Encabezado</div>' +
        '<div id="ache_hub_pv_container" style="display:flex;justify-content:center;align-items:center;min-height:56px;border:1px dashed #e2e8f0;border-radius:8px;padding:8px;background:#ffffff;">' +
        '<img id="ache_hub_pv_img" src="' + (activeInst.logoUrl || getDefaultLogoSrc(activeInst.id)) + '" alt="Vista previa de logo" style="height:52px;max-height:60px;max-width:360px;object-fit:contain;background:transparent;">' +
        '</div>' +
        '</div>' +
        '</div>' +

        // TAB 2: PAPEL Y TIPOGRAFÍA
        '<div id="ache_tab_typo" class="ache-hub-panel" style="display:none;">' +
        '<div style="background:#f8fafc;border:1px solid #cbd5e1;border-radius:10px;padding:12px;margin-bottom:14px;">' +
        '<div style="font-size:12px;font-weight:800;color:#0f172a;margin-bottom:8px;">Márgenes de Hoja Carta y Papel Membretado</div>' +
        '<div style="display:grid;grid-template-columns:1.3fr 0.7fr;gap:12px;">' +
        '<div>' +
        '<label for="ache_hub_paper_margin" style="font-size:11px;font-weight:700;color:#334155;display:block;margin-bottom:3px;">Modo de Impresión</label>' +
        '<select id="ache_hub_paper_margin" style="width:100%;padding:7px 8px;border:1px solid #cbd5e1;border-radius:6px;font-size:11.5px;background:#fff;">' +
        '<option value="normal">Estándar Clínico (14 mm)</option>' +
        '<option value="compact">Compacto / Máximo aprovechamiento (8 mm)</option>' +
        '<option value="preprinted">Papel Membretado Preimpreso (Reserva superior)</option>' +
        '</select>' +
        '</div>' +
        '<div>' +
        '<label for="ache_hub_top_margin" style="font-size:11px;font-weight:700;color:#334155;display:block;margin-bottom:3px;">Reserva Superior (mm)</label>' +
        '<input type="number" id="ache_hub_top_margin" min="0" max="80" value="0" style="width:100%;padding:7px 8px;border:1px solid #cbd5e1;border-radius:6px;font-size:11.5px;box-sizing:border-box;">' +
        '</div>' +
        '</div>' +
        '</div>' +

        '<div style="margin-bottom:14px;">' +
        '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;">' +
        '<span style="font-size:12px;font-weight:800;color:#0f172a;">Tipografía del Documento Clínico</span>' +
        '<span id="ache_hub_active_font_badge" style="font-size:11px;font-weight:700;color:#0284c7;background:#e0f2fe;padding:2px 8px;border-radius:4px;font-family:monospace;">Inter</span>' +
        '</div>' +
        '<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(145px,1fr));gap:8px;" id="ache_hub_font_options">' +
        fontButtonsHtml +
        '</div>' +
        '</div>' +

        '<div id="ache_hub_sample_box" style="border:1px solid #cbd5e1;border-radius:10px;padding:12px;background:#ffffff;margin-bottom:14px;">' +
        '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px;border-bottom:1px solid #e2e8f0;padding-bottom:4px;">' +
        '<span style="font-size:10px;font-weight:800;color:#64748b;text-transform:uppercase;">Muestra en Tiempo Real</span>' +
        '<span id="ache_hub_font_indicator" style="font-size:10.5px;font-weight:700;color:#0284c7;font-family:monospace;">Fuente: Inter</span>' +
        '</div>' +
        '<div id="ache_hub_sample_sec" style="background:#1F4E79;color:#fff;font-weight:700;font-size:12px;padding:4px 8px;border-radius:3px 3px 0 0;">EXPLORACIÓN FÍSICA Y EVOLUCIÓN CLÍNICA</div>' +
        '<div style="border:1px solid #1F4E79;border-top:none;padding:8px;background:#fff;border-radius:0 0 3px 3px;">' +
        '<div id="ache_hub_sample_lbl" style="background:#e0f2fe;color:#1a3a5c;font-weight:700;font-size:9px;padding:2px 6px;text-transform:uppercase;margin-bottom:4px;border-radius:2px;display:inline-block;">SIGNOS VITALES Y NOTA CLÍNICA</div>' +
        '<div id="ache_hub_sample_val" style="font-size:12.5px;color:#0f172a;line-height:1.45;">Paciente consciente, orientada en tiempo, espacio y persona. TA 120/80 mmHg · FC 72 lpm · Temp 36.5 °C.</div>' +
        '</div>' +
        '</div>' +

        '<div style="background:#f8fafc;border:1px solid #cbd5e1;border-radius:10px;padding:14px;display:flex;flex-direction:column;gap:12px;">' +
        '<div>' +
        '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:4px;">' +
        '<label for="ache_hub_sec_slider" style="font-size:11.5px;font-weight:700;color:#1e293b;">1. Títulos de Sección (.sec)</label>' +
        '<span id="ache_hub_sec_size_badge" style="font-size:11.5px;font-weight:800;color:#0284c7;background:#e0f2fe;padding:2px 8px;border-radius:4px;font-family:monospace;">12 px</span>' +
        '</div>' +
        '<input type="range" id="ache_hub_sec_slider" min="10" max="16" step="0.5" value="12" style="width:100%;cursor:pointer;accent-color:#0284c7;">' +
        '</div>' +
        '<div>' +
        '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:4px;">' +
        '<label for="ache_hub_lbl_slider" style="font-size:11.5px;font-weight:700;color:#1e293b;">2. Etiquetas de Campo (label)</label>' +
        '<span id="ache_hub_lbl_size_badge" style="font-size:11.5px;font-weight:800;color:#0284c7;background:#e0f2fe;padding:2px 8px;border-radius:4px;font-family:monospace;">9 px</span>' +
        '</div>' +
        '<input type="range" id="ache_hub_lbl_slider" min="8" max="13" step="0.5" value="9" style="width:100%;cursor:pointer;accent-color:#0284c7;">' +
        '</div>' +
        '<div>' +
        '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:4px;">' +
        '<label for="ache_hub_val_slider" style="font-size:11.5px;font-weight:700;color:#1e293b;">3. Texto Clínico y Captura</label>' +
        '<span id="ache_hub_val_size_badge" style="font-size:11.5px;font-weight:800;color:#0284c7;background:#e0f2fe;padding:2px 8px;border-radius:4px;font-family:monospace;">12.5 px</span>' +
        '</div>' +
        '<input type="range" id="ache_hub_val_slider" min="10" max="16" step="0.5" value="12.5" style="width:100%;cursor:pointer;accent-color:#0284c7;">' +
        '</div>' +
        '</div>' +
        '</div>' +

        // TAB 3: DENSIDAD Y CUADRÍCULA
        '<div id="ache_tab_boxes" class="ache-hub-panel" style="display:none;">' +
        '<div style="margin-bottom:14px;">' +
        '<span style="font-size:12.5px;font-weight:800;color:#0f172a;display:block;margin-bottom:8px;">Densidad de Recuadros Clínicos</span>' +
        '<div style="display:grid;grid-template-columns:repeat(3,1fr);gap:10px;">' +
        '<div class="density-card" role="button" tabindex="0" data-density="compact" onclick="window.AcheFormatManager.setDensityPreset(\'compact\')" onkeydown="if(event.key===\'Enter\'||event.key===\' \'){event.preventDefault();window.AcheFormatManager.setDensityPreset(\'compact\');}" style="border:1px solid #cbd5e1;border-radius:8px;padding:12px;cursor:pointer;background:#fff;text-align:center;">' +
        '<strong style="font-size:12px;color:#0f172a;display:block;margin-bottom:4px;">Compacto</strong>' +
        '<span style="font-size:10.5px;color:#64748b;">Máximo contenido por página impresa.</span>' +
        '</div>' +
        '<div class="density-card active" role="button" tabindex="0" data-density="standard" onclick="window.AcheFormatManager.setDensityPreset(\'standard\')" onkeydown="if(event.key===\'Enter\'||event.key===\' \'){event.preventDefault();window.AcheFormatManager.setDensityPreset(\'standard\');}" style="border:2px solid #0284c7;border-radius:8px;padding:12px;cursor:pointer;background:#e0f2fe;text-align:center;">' +
        '<strong style="font-size:12px;color:#0369a1;display:block;margin-bottom:4px;">Estándar (Recomendado)</strong>' +
        '<span style="font-size:10.5px;color:#0369a1;">Balance ideal entre lectura y captura.</span>' +
        '</div>' +
        '<div class="density-card" role="button" tabindex="0" data-density="spacious" onclick="window.AcheFormatManager.setDensityPreset(\'spacious\')" onkeydown="if(event.key===\'Enter\'||event.key===\' \'){event.preventDefault();window.AcheFormatManager.setDensityPreset(\'spacious\');}" style="border:1px solid #cbd5e1;border-radius:8px;padding:12px;cursor:pointer;background:#fff;text-align:center;">' +
        '<strong style="font-size:12px;color:#0f172a;display:block;margin-bottom:4px;">Amplio</strong>' +
        '<span style="font-size:10.5px;color:#64748b;">Mayor separación y cajas amplias.</span>' +
        '</div>' +
        '</div>' +
        '</div>' +

        '<div style="background:#f8fafc;border:1px solid #cbd5e1;border-radius:10px;padding:14px;display:flex;flex-direction:column;gap:12px;">' +
        '<div>' +
        '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:4px;">' +
        '<label for="ache_hub_pad_slider" style="font-size:11.5px;font-weight:700;color:#1e293b;">Relleno Vertical de Recuadros</label>' +
        '<span id="ache_hub_pad_badge" style="font-size:11.5px;font-weight:800;color:#0284c7;background:#e0f2fe;padding:2px 8px;border-radius:4px;font-family:monospace;">3.5 px</span>' +
        '</div>' +
        '<input type="range" id="ache_hub_pad_slider" min="2" max="10" step="0.5" value="3.5" style="width:100%;cursor:pointer;accent-color:#0284c7;">' +
        '</div>' +
        '<div>' +
        '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:4px;">' +
        '<label for="ache_hub_minh_slider" style="font-size:11.5px;font-weight:700;color:#1e293b;">Altura Mínima de Cajas de Nota</label>' +
        '<span id="ache_hub_minh_badge" style="font-size:11.5px;font-weight:800;color:#0284c7;background:#e0f2fe;padding:2px 8px;border-radius:4px;font-family:monospace;">28 px</span>' +
        '</div>' +
        '<input type="range" id="ache_hub_minh_slider" min="22" max="48" step="2" value="28" style="width:100%;cursor:pointer;accent-color:#0284c7;">' +
        '</div>' +
        '</div>' +
        '</div>' +

        '</div>' +

        // Pie
        '<div style="display:flex;justify-content:space-between;align-items:center;background:#f8fafc;border-top:1px solid #cbd5e1;padding:12px 20px;">' +
        '<button type="button" id="ache_format_reset_btn" class="btn-ui muted" style="font-size:11.5px;">Restablecer formato</button>' +
        '<div style="display:flex;gap:8px;">' +
        '<button type="button" id="ache_format_cancel_btn" class="btn-ui muted" style="font-size:11.5px;">Cancelar</button>' +
        '<button type="button" id="ache_format_save_btn" class="btn-ui primary" style="font-weight:800;font-size:12px;"><svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" style="vertical-align:-2px;margin-right:4px;"><polyline points="20 6 9 17 4 12"></polyline></svg>Guardar y Aplicar</button>' +
        '</div>' +
        '</div>' +

        '</div>';

      document.body.appendChild(modalBackdrop);

      document.getElementById('ache_format_modal_close').addEventListener('click', closeFormatModal);
      var btnDelInst = document.getElementById('ache_hub_btn_del_inst');
      if (btnDelInst) {
        btnDelInst.addEventListener('click', function () {
          var act = getActiveInstitution();
          if (!act || act.id === 'mediswift-general' || act.id === 'mediswift-flagship') {
            if (typeof window.toast === 'function') window.toast('No se puede eliminar la institución principal.');
            return;
          }
          if (!confirm('¿Estás seguro de eliminar la clínica o institución "' + act.name + '"? Esta eliminación se sincronizará automáticamente con MediSwift.')) return;
          deleteInstitution(act.id);
          closeFormatModal();
          if (typeof window.toast === 'function') {
            window.toast('Institución "' + act.name + '" eliminada');
          }
        });
      }
      document.getElementById('ache_format_cancel_btn').addEventListener('click', closeFormatModal);
      modalBackdrop.addEventListener('click', function (ev) {
        if (ev.target === modalBackdrop) closeFormatModal();
      });

      var btnNewInst = document.getElementById('ache_hub_btn_new_inst');
      if (btnNewInst) {
        btnNewInst.addEventListener('click', startNewInstitutionFlow);
      }

      var colorInp = document.getElementById('ache_hub_accent_color');
      var hexInp = document.getElementById('ache_hub_accent_hex');
      if (colorInp && hexInp) {
        colorInp.addEventListener('input', function () { hexInp.value = this.value; });
        hexInp.addEventListener('input', function () {
          if (/^#[0-9a-fA-F]{6}$/.test(this.value.trim())) {
            colorInp.value = this.value.trim();
          }
        });
      }

      // Pestañas
      var tabBtns = modalBackdrop.querySelectorAll('.ache-hub-tab');
      tabBtns.forEach(function (btn) {
        btn.addEventListener('click', function () {
          var tabName = this.getAttribute('data-tab');
          tabBtns.forEach(function (b) {
            b.style.background = 'transparent';
            b.style.color = '#475569';
            b.classList.remove('active');
          });
          this.style.background = '#0284c7';
          this.style.color = '#fff';
          this.classList.add('active');

          ['logo', 'typo', 'boxes'].forEach(function (name) {
            var panel = document.getElementById('ache_tab_' + name);
            if (panel) panel.style.display = name === tabName ? 'block' : 'none';
          });
        });
      });

      // Sliders
      var logoSlider = document.getElementById('ache_hub_logo_slider');
      logoSlider.addEventListener('input', function () {
        var val = this.value;
        document.getElementById('ache_hub_logo_size_badge').textContent = val + ' px';
        var pvImg = document.getElementById('ache_hub_pv_img');
        if (pvImg) {
          pvImg.style.height = val + 'px';
          pvImg.style.maxHeight = (Number(val) + 12) + 'px';
        }
      });

      var secSlider = document.getElementById('ache_hub_sec_slider');
      secSlider.addEventListener('input', function () {
        var v = this.value;
        document.getElementById('ache_hub_sec_size_badge').textContent = v + ' px';
        var el = document.getElementById('ache_hub_sample_sec');
        if (el) el.style.fontSize = v + 'px';
      });

      var lblSlider = document.getElementById('ache_hub_lbl_slider');
      lblSlider.addEventListener('input', function () {
        var v = this.value;
        document.getElementById('ache_hub_lbl_size_badge').textContent = v + ' px';
        var el = document.getElementById('ache_hub_sample_lbl');
        if (el) el.style.fontSize = v + 'px';
      });

      var valSlider = document.getElementById('ache_hub_val_slider');
      valSlider.addEventListener('input', function () {
        var v = this.value;
        document.getElementById('ache_hub_val_size_badge').textContent = v + ' px';
        var el = document.getElementById('ache_hub_sample_val');
        if (el) el.style.fontSize = v + 'px';
      });

      document.getElementById('ache_hub_pad_slider').addEventListener('input', function () {
        document.getElementById('ache_hub_pad_badge').textContent = this.value + ' px';
      });
      document.getElementById('ache_hub_minh_slider').addEventListener('input', function () {
        document.getElementById('ache_hub_minh_badge').textContent = this.value + ' px';
      });

      function selectFontInModal(fontId) {
        if (!fontId) fontId = 'Inter';
        if (fontId === 'Inter' || fontId === 'Outfit') ensureGoogleFontsLoaded();
        var foundFont = FONT_CATALOG.find(function (f) { return f.id === fontId; }) || FONT_CATALOG[0];
        var cssFamily = foundFont.css;

        modalBackdrop.querySelectorAll('.font-opt-btn').forEach(function (b) {
          var active = b.getAttribute('data-font') === foundFont.id;
          b.style.border = active ? '2px solid #0284c7' : '1px solid #cbd5e1';
          b.style.background = active ? '#e0f2fe' : '#fff';
          b.classList.toggle('active', active);
        });

        var activeBadge = document.getElementById('ache_hub_active_font_badge');
        if (activeBadge) activeBadge.textContent = foundFont.name;
        var fontIndicator = document.getElementById('ache_hub_font_indicator');
        if (fontIndicator) fontIndicator.textContent = 'Fuente: ' + foundFont.name;

        ['ache_hub_sample_box', 'ache_hub_sample_sec', 'ache_hub_sample_lbl', 'ache_hub_sample_val'].forEach(function (id) {
          var el = document.getElementById(id);
          if (el) el.style.fontFamily = cssFamily;
        });
      }

      modalBackdrop.querySelectorAll('.font-opt-btn').forEach(function (fb) {
        fb.addEventListener('click', function () {
          selectFontInModal(fb.getAttribute('data-font'));
        });
      });

      // Logo URL / Clipboard / Archivo / Copiar URL independiente
      var logoInp = document.getElementById('ache_hub_logo_url');
      logoInp.addEventListener('input', function () {
        var pvImg = document.getElementById('ache_hub_pv_img');
        var act = getActiveInstitution();
        if (pvImg) pvImg.src = this.value || getDefaultLogoSrc(isCreatingNewInstitution ? 'new' : (act && act.id));
      });

      var copySiteBtn = document.getElementById('ache_hub_copy_url_btn');
      if (copySiteBtn) {
        copySiteBtn.addEventListener('click', function () {
          var box = document.getElementById('ache_hub_site_urls');
          var txt = box ? (box.getAttribute('data-primary-url') || box.textContent || '') : '';
          if (txt && navigator.clipboard && navigator.clipboard.writeText) {
            navigator.clipboard.writeText(txt).then(function () {
              if (typeof window.toast === 'function') window.toast('URL independiente copiada');
            }).catch(function () {});
          }
        });
      }

      var verifyDnsBtn = document.getElementById('ache_hub_verify_dns_btn');
      if (verifyDnsBtn) {
        verifyDnsBtn.addEventListener('click', async function () {
          var domainEl = document.getElementById('ache_hub_custom_domain');
          var statusEl = document.getElementById('ache_hub_dns_status');
          var rawHost = domainEl ? domainEl.value.trim().toLowerCase().replace(/^https?:\/\//, '').replace(/\/.*$/, '') : '';
          if (!rawHost || !/^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)+$/.test(rawHost)) {
            if (statusEl) {
              statusEl.style.display = 'block';
              statusEl.style.color = '#b91c1c';
              statusEl.textContent = 'Ingresa un dominio válido antes de verificar el DNS.';
            }
            return;
          }
          verifyDnsBtn.disabled = true;
          if (statusEl) {
            statusEl.style.display = 'block';
            statusEl.style.color = '#0369a1';
            statusEl.textContent = 'Consultando registros DNS en Cloudflare para ' + rawHost + '...';
          }
          try {
            var qRes = await fetch('https://cloudflare-dns.com/dns-query?name=' + encodeURIComponent(rawHost) + '&type=A', {
              headers: { Accept: 'application/dns-json' }
            });
            var qData = await qRes.json();
            var answers = Array.isArray(qData && qData.Answer) ? qData.Answer : [];
            if (qData && qData.Status === 0 && answers.length > 0) {
              var act = getActiveInstitution();
              if (act) {
                var list = getInstitutions();
                var idx = list.findIndex(function (x) { return x.id === act.id; });
                if (idx >= 0) {
                  list[idx].hosting = Object.assign({}, list[idx].hosting || {}, {
                    enabled: true,
                    customDomainAcheSwift: rawHost,
                    status: 'active',
                    provisionedAt: (list[idx].hosting && list[idx].hosting.provisionedAt) || new Date().toISOString()
                  });
                  saveInstitutions(list);
                }
              }
              if (statusEl) {
                statusEl.style.color = '#047857';
                statusEl.textContent = 'DNS activo detectado para ' + rawHost + '. Guarda para confirmar el cambio.';
              }
              refreshHubUI();
            } else {
              if (statusEl) {
                statusEl.style.color = '#b45309';
                statusEl.textContent = rawHost + ' aún no tiene registros DNS activos (NXDOMAIN). Mientras tanto, tu subdominio de Cloudflare sigue funcionando.';
              }
            }
          } catch (dnsErr) {
            if (statusEl) {
              statusEl.style.color = '#b91c1c';
              statusEl.textContent = 'No se pudo consultar el DNS de ' + rawHost + '. Verifica tu conexión.';
            }
          } finally {
            verifyDnsBtn.disabled = false;
          }
        });
      }

      document.getElementById('ache_hub_paste_btn').addEventListener('click', async function () {
        try {
          if (navigator.clipboard && navigator.clipboard.read) {
            var clipItems = await navigator.clipboard.read();
            for (var i = 0; i < clipItems.length; i++) {
              var imgType = clipItems[i].types.find(function (t) { return t.indexOf('image/') === 0; });
              if (imgType) {
                var blob = await clipItems[i].getType(imgType);
                var reader = new FileReader();
                reader.onload = function () {
                  logoInp.value = reader.result;
                  document.getElementById('ache_hub_pv_img').src = reader.result;
                };
                reader.readAsDataURL(blob);
                return;
              }
            }
          }
          if (navigator.clipboard && navigator.clipboard.readText) {
            var txt = await navigator.clipboard.readText();
            if (txt) {
              logoInp.value = cleanImageUrlOrPath(txt);
              document.getElementById('ache_hub_pv_img').src = logoInp.value;
            }
          }
        } catch (e) {}
      });

      document.getElementById('ache_hub_file_in').addEventListener('change', function () {
        var f = this.files && this.files[0];
        if (!f) return;
        var reader = new FileReader();
        reader.onload = function () {
          logoInp.value = reader.result;
          document.getElementById('ache_hub_pv_img').src = reader.result;
        };
        reader.readAsDataURL(f);
      });

      var favFileIn = document.getElementById('ache_hub_favicon_file');
      if (favFileIn) {
        favFileIn.addEventListener('change', function () {
          var f = this.files && this.files[0];
          if (!f) return;
          var reader = new FileReader();
          reader.onload = async function () {
            var png64 = await renderSquarePngFromSource(String(reader.result || ''), 64, null);
            var favInp = document.getElementById('ache_hub_favicon_url');
            if (favInp) favInp.value = png64 || String(reader.result || '');
          };
          reader.readAsDataURL(f);
        });
      }

      var appIconFileIn = document.getElementById('ache_hub_appicon_file');
      if (appIconFileIn) {
        appIconFileIn.addEventListener('change', function () {
          var f = this.files && this.files[0];
          if (!f) return;
          var reader = new FileReader();
          reader.onload = async function () {
            var png256 = await renderSquarePngFromSource(String(reader.result || ''), 256, null);
            var appInp = document.getElementById('ache_hub_appicon_url');
            if (appInp) appInp.value = png256 || String(reader.result || '');
          };
          reader.readAsDataURL(f);
        });
      }

      // Guardar y Aplicar
      document.getElementById('ache_format_save_btn').addEventListener('click', async function () {
        var activeInst = getActiveInstitution();
        var rawName = document.getElementById('ache_hub_inst_name').value.trim();
        var newInstName = rawName || (isCreatingNewInstitution ? 'Nueva Clínica' : (activeInst.name || 'Clínica'));
        var newLogoUrl = cleanImageUrlOrPath(document.getElementById('ache_hub_logo_url').value) || (isCreatingNewInstitution ? '' : (activeInst.logoUrl || (isFlagshipClinicId(activeInst.id) ? './logo-mediswift.png' : '')));
        var favUrlEl = document.getElementById('ache_hub_favicon_url');
        var appIconUrlEl = document.getElementById('ache_hub_appicon_url');
        var newFaviconUrl = favUrlEl ? cleanImageUrlOrPath(favUrlEl.value) : (activeInst.faviconUrl || '');
        var newAppIconUrl = appIconUrlEl ? cleanImageUrlOrPath(appIconUrlEl.value) : (activeInst.appIconUrl || '');
        var newTpl = document.getElementById('ache_hub_inst_tpl').value.trim() || activeInst.templateId || 'hc';
        var newTagline = document.getElementById('ache_hub_inst_tagline').value.trim();
        var newClues = document.getElementById('ache_hub_inst_clues').value.trim();
        var newAccent = document.getElementById('ache_hub_accent_hex').value.trim() || '#0B2F64';
        var newPhone = document.getElementById('ache_hub_inst_phone').value.trim();
        var newAddr = document.getElementById('ache_hub_inst_addr').value.trim();
        var getFieldVal = function (id) {
          var el = document.getElementById(id);
          return el ? el.value.trim() : '';
        };
        var newEmerg = getFieldVal('ache_hub_inst_emerg');
        var newEmail = getFieldVal('ache_hub_inst_email');
        var newLic = getFieldVal('ache_hub_inst_lic');
        var newResp = getFieldVal('ache_hub_inst_resp');
        var newCedResp = getFieldVal('ache_hub_inst_ced_resp');
        var newRfc = getFieldVal('ache_hub_inst_rfc').toUpperCase();
        var newRazon = getFieldVal('ache_hub_inst_razon');
        var newFolio = getFieldVal('ache_hub_inst_folio').toUpperCase();
        var newRent = getFieldVal('ache_hub_inst_rent');
        var domainEl = document.getElementById('ache_hub_custom_domain');
        if (domainEl && domainEl.value.trim() && typeof domainEl.checkValidity === 'function' && !domainEl.checkValidity()) {
          domainEl.reportValidity();
          return;
        }
        var newCustomDomain = domainEl ? domainEl.value.trim().toLowerCase().replace(/^https?:\/\//, '').replace(/\/.*$/, '') : '';
        var newPaperMargin = document.getElementById('ache_hub_paper_margin').value || 'normal';
        var newTopMargin = Number(document.getElementById('ache_hub_top_margin').value) || 0;

        var selectedFontBtn = modalBackdrop.querySelector('.font-opt-btn.active');
        var selectedFont = selectedFontBtn ? selectedFontBtn.getAttribute('data-font') : 'Inter';
        var selectedDensityCard = modalBackdrop.querySelector('.density-card.active');
        var selectedDensity = selectedDensityCard ? selectedDensityCard.getAttribute('data-density') : 'standard';
        var newLogoH = Number(document.getElementById('ache_hub_logo_slider').value) || 98;
        var newSecSize = Number(document.getElementById('ache_hub_sec_slider').value) || 12;

        var list = getInstitutions();
        var targetId;
        if (isCreatingNewInstitution) {
          targetId = slugify(newInstName) || ('hosp-' + Date.now().toString(36));
          var baseId = targetId;
          var count = 2;
          while (list.some(function (x) { return x.id === targetId; })) {
            targetId = baseId + '-' + count;
            count++;
          }
        } else {
          targetId = activeInst.id;
        }

        var newLblSize = Number(document.getElementById('ache_hub_lbl_slider').value) || 9;
        var newValSize = Number(document.getElementById('ache_hub_val_slider').value) || 12.5;
        var newPadY = Number(document.getElementById('ache_hub_pad_slider').value) || 3.5;
        var newPadX = newPadY * 1.7;
        var newMinH = Number(document.getElementById('ache_hub_minh_slider').value) || 28;

        var targetCid = normalizeInstitutionId(targetId);
        var hostSlug = slugify(targetCid) || targetCid;
        var foundIdx = list.findIndex(function (x) { return x.id === targetId; });
        var existingData = foundIdx >= 0 ? list[foundIdx] : {};
        var prevHosting = (existingData && existingData.hosting) || {};
        var nextHosting = Object.assign({}, prevHosting, {
          enabled: Boolean(newCustomDomain || prevHosting.enabled || !isFlagshipClinicId(targetCid)),
          siteIdMediSwift: prevHosting.siteIdMediSwift || (isFlagshipClinicId(targetCid) ? 'mediswift-hospital' : ('ms-' + hostSlug).slice(0, 30)),
          siteIdAcheSwift: prevHosting.siteIdAcheSwift || (isFlagshipClinicId(targetCid) ? 'ache-swift' : ('as-' + hostSlug).slice(0, 30)),
          customDomainAcheSwift: newCustomDomain || undefined,
          status: newCustomDomain ? (prevHosting.status || 'pending_dns') : (prevHosting.status || 'not_provisioned')
        });
        var updatedInst = Object.assign({}, existingData, {
          id: targetId,
          name: newInstName,
          logoUrl: newLogoUrl,
          faviconUrl: newFaviconUrl,
          appIconUrl: newAppIconUrl,
          templateId: newTpl,
          tagline: newTagline,
          clues: newClues,
          accentColor: newAccent,
          phone: newPhone,
          address: newAddr,
          emergencyPhone: newEmerg,
          hospitalEmergencyPhone: newEmerg,
          email: newEmail,
          hospitalEmail: newEmail,
          licenciaSanitaria: newLic,
          hospitalLicenciaSanitaria: newLic,
          responsableSanitario: newResp,
          hospitalResponsableSanitario: newResp,
          cedulaResponsable: newCedResp,
          hospitalCedulaResponsable: newCedResp,
          rfc: newRfc,
          hospitalRfc: newRfc,
          razonSocial: newRazon,
          hospitalRazonSocial: newRazon,
          recipeFolioPrefix: newFolio,
          rentNotice: newRent,
          hospitalRentNotice: newRent,
          hosting: cleanCloudObject(nextHosting),
          paperMargin: newPaperMargin,
          topMarginMm: newTopMargin,
          fontFamily: selectedFont,
          logoHeight: newLogoH,
          secTitleSize: newSecSize,
          lblSize: newLblSize,
          valSize: newValSize,
          boxDensity: selectedDensity,
          boxPaddingY: newPadY,
          boxPaddingX: newPadX,
          boxMinHeight: newMinH,
          updatedAt: new Date().toISOString(),
        });

        unmarkDeletedId(targetId);
        if (foundIdx >= 0) list[foundIdx] = updatedInst;
        else list.push(updatedInst);

        invalidateInstitutionCaches({ resetDomSig: true });
        try {
          localStorage.setItem(STORAGE_KEY_LIST, JSON.stringify(list));
          localStorage.setItem(STORAGE_KEY_ACTIVE, targetCid);
          localStorage.setItem('mediswift_active_tenant_id', targetCid);
          sessionStorage.setItem('ache_swift_session_clinic_id', targetCid);
          sessionStorage.setItem('mediswift_session_tenant_id', targetCid);
          if (newCustomDomain) {
            localStorage.setItem('ms:v2:domain_map:' + newCustomDomain, JSON.stringify({
              institutionId: targetCid,
              tenantId: targetCid,
              primaryDomain: newCustomDomain,
              status: nextHosting.status || 'pending_dns'
            }));
          }
        } catch (e) {}

        var newFormat = {
          logoHeight: newLogoH,
          fontFamily: selectedFont,
          secTitleSize: newSecSize,
          lblSize: newLblSize,
          valSize: newValSize,
          boxDensity: selectedDensity,
          boxPaddingY: newPadY,
          boxPaddingX: newPadX,
          boxMinHeight: newMinH,
          updatedAt: updatedInst.updatedAt,
        };

        try {
          localStorage.setItem('ms:v2:' + targetCid + ':print_logo_height', String(newLogoH));
        } catch (eLogoKey) {}

        await idbSet('institutions', list);
        await idbSet('ms:v2:' + targetCid + ':active_institution_id', targetCid);
        saveInstitutionConfigToCloud(updatedInst, newFormat, {
          writeDesign: true,
          writeOperations: true
        });
        if (newCustomDomain) {
          var writeDomainRoute = function (fb) {
            if (!fb || !fb.db || !fb.mods) return;
            try {
              fb.mods.setDoc(fb.mods.doc(fb.db, 'domain_routes', newCustomDomain), cleanCloudObject({
                hostname: newCustomDomain,
                institutionId: targetCid,
                tenantId: targetCid,
                primaryDomain: newCustomDomain,
                appTarget: 'ache-swift',
                status: nextHosting.status === 'active' ? 'active' : 'pending_dns',
                customBranding: {
                  displayName: newInstName,
                  shortName: newInstName,
                  logoUrl: newLogoUrl,
                  primary: newAccent,
                  hospitalSubtitle: newTagline,
                  address: newAddr,
                  phone: newPhone,
                  clues: newClues
                },
                updatedAt: updatedInst.updatedAt
              }), { merge: true }).catch(function () {});
            } catch (eDr) {}
          };
          try { if (typeof window.ensureFirebase === 'function') window.ensureFirebase().then(writeDomainRoute).catch(function () {}); } catch (eDr1) {}
          try { if (typeof window.ensureMediSwiftBridge === 'function') window.ensureMediSwiftBridge().then(writeDomainRoute).catch(function () {}); } catch (eDr2) {}
        }
        broadcastUpdate(list, targetCid);

        setActiveInstitutionById(targetId, true);
        saveFormatSettings(newFormat, true);
        isCreatingNewInstitution = false;
        refreshUI(false);
        closeFormatModal();
        if (typeof window.toast === 'function') {
          window.toast('Identidad y formato de "' + newInstName + '" guardados.');
        }
      });

      // Restablecer
      document.getElementById('ache_format_reset_btn').addEventListener('click', function () {
        if (!confirm('¿Restablecer dimensiones de logotipo, letras y recuadros a los valores estándar?')) return;
        saveFormatSettings(DEFAULT_FORMAT, true);
        populateModalWithValues(getActiveInstitution(), DEFAULT_FORMAT);
        refreshUI(false);
        if (typeof window.toast === 'function') {
          window.toast('Formato restablecido a valores estándar');
        }
      });
    }

    injectFloatingTextToolbar();
  }

  function openFormatModal(tab) {
    injectBarAndModal();
    var backdrop = document.getElementById('ache_format_modal_backdrop');
    if (!backdrop) return;
    if (!isCreatingNewInstitution) {
      populateModalWithValues(getActiveInstitution(), getFormatSettings());
    }
    var targetTab = (tab === 'typo' || tab === 'boxes') ? tab : 'logo';
    var tabBtn = backdrop.querySelector('.ache-hub-tab[data-tab="' + targetTab + '"]');
    if (tabBtn) tabBtn.click();
    backdrop.removeAttribute('hidden');
    backdrop.classList.add('show');
    backdrop.style.display = 'flex';
    if (!window._acheFormatEscBound) {
      window._acheFormatEscBound = true;
      document.addEventListener('keydown', function (ev) {
        if (ev.key === 'Escape') {
          var bd = document.getElementById('ache_format_modal_backdrop');
          if (bd && bd.classList.contains('show')) {
            ev.stopImmediatePropagation();
            closeFormatModal();
          }
        }
      });
    }
  }

  function closeFormatModal() {
    isCreatingNewInstitution = false;
    var backdrop = document.getElementById('ache_format_modal_backdrop');
    if (backdrop) {
      backdrop.setAttribute('hidden', '');
      backdrop.classList.remove('show');
      backdrop.style.display = 'none';
    }
  }

  window.closeFormatModal = closeFormatModal;
  window.openFormatModal = openFormatModal;
  window.crearNuevaClinicaAche = startNewInstitutionFlow;

  function populateModalWithValues(inst, format) {
    if (!inst) inst = getActiveInstitution();
    if (!format) format = getFormatSettings();

    document.getElementById('ache_hub_inst_name').value = inst.name || '';
    var tplSel = document.getElementById('ache_hub_inst_tpl');
    if (tplSel) tplSel.value = inst.templateId || 'hc';
    document.getElementById('ache_hub_inst_tagline').value = inst.tagline || '';
    document.getElementById('ache_hub_inst_clues').value = inst.clues || '';
    var accent = inst.accentColor || '#0B2F64';
    document.getElementById('ache_hub_accent_color').value = /^#[0-9a-fA-F]{6}$/.test(accent) ? accent : '#0B2F64';
    document.getElementById('ache_hub_accent_hex').value = accent;
    document.getElementById('ache_hub_logo_url').value = inst.logoUrl || '';
    var favUrlEl2 = document.getElementById('ache_hub_favicon_url');
    if (favUrlEl2) favUrlEl2.value = inst.faviconUrl || '';
    var appIconUrlEl2 = document.getElementById('ache_hub_appicon_url');
    if (appIconUrlEl2) appIconUrlEl2.value = inst.appIconUrl || '';
    document.getElementById('ache_hub_inst_phone').value = inst.phone || '';
    document.getElementById('ache_hub_inst_addr').value = inst.address || '';
    var setElVal = function (id, v) {
      var el = document.getElementById(id);
      if (el) el.value = v || '';
    };
    setElVal('ache_hub_inst_emerg', inst.emergencyPhone || inst.hospitalEmergencyPhone || '');
    setElVal('ache_hub_inst_email', inst.email || inst.hospitalEmail || '');
    setElVal('ache_hub_inst_lic', inst.licenciaSanitaria || inst.hospitalLicenciaSanitaria || '');
    setElVal('ache_hub_inst_resp', inst.responsableSanitario || inst.hospitalResponsableSanitario || '');
    setElVal('ache_hub_inst_ced_resp', inst.cedulaResponsable || inst.hospitalCedulaResponsable || '');
    setElVal('ache_hub_inst_rfc', inst.rfc || inst.hospitalRfc || '');
    setElVal('ache_hub_inst_razon', inst.razonSocial || inst.hospitalRazonSocial || '');
    setElVal('ache_hub_inst_folio', inst.recipeFolioPrefix || '');
    setElVal('ache_hub_inst_rent', inst.rentNotice || inst.hospitalRentNotice || '');
    document.getElementById('ache_hub_paper_margin').value = inst.paperMargin || 'normal';
    document.getElementById('ache_hub_top_margin').value = Number(inst.topMarginMm || 0);

    var originLocked = typeof window.isAcheOriginLocked === 'function' && window.isAcheOriginLocked();
    var newBtn = document.getElementById('ache_hub_btn_new_inst');
    if (newBtn) {
      newBtn.style.display = originLocked ? 'none' : 'inline-block';
    }
    var delBtn = document.getElementById('ache_hub_btn_del_inst');
    if (delBtn) {
      var allInsts = getInstitutions();
      var canDelete = !originLocked && !isCreatingNewInstitution && inst.id !== 'mediswift-general' && inst.id !== 'mediswift-flagship' && allInsts.length > 1;
      delBtn.style.display = canDelete ? 'inline-block' : 'none';
    }

    var hostBox = document.getElementById('ache_hub_site_urls');
    var domainInp = document.getElementById('ache_hub_custom_domain');
    var cidClean = normalizeInstitutionId(inst.id);
    var hCfg = (inst && inst.hosting) || {};
    var isFlagship = isFlagshipClinicId(cidClean);
    var edgeBaseDomain = 'mediswift.workers.dev';
    try {
      var storedEdgeDom = localStorage.getItem('ms:v2:agents_edge_base_domain');
      if (storedEdgeDom !== null && String(storedEdgeDom).trim()) {
        edgeBaseDomain = String(storedEdgeDom).trim().toLowerCase().replace(/^https?:\/\//, '').replace(/^\*\./, '').replace(/\/.*$/, '');
      }
    } catch (eEd) {}
    var isWorkersDevEdge = /\.workers\.dev$/i.test(edgeBaseDomain);
    var provisionedWorkersSlugs = { medicaciudad: true };
    var canUseEdgeSubdomain = Boolean(edgeBaseDomain) && !isFlagship && (!isWorkersDevEdge || Boolean(provisionedWorkersSlugs[cidClean]));
    var activeCustomAs = (hCfg.status === 'active' && hCfg.customDomainAcheSwift) ? ('https://' + hCfg.customDomainAcheSwift) : '';
    var activeCustomMs = (hCfg.status === 'active' && hCfg.customDomainMediSwift) ? ('https://' + hCfg.customDomainMediSwift) : '';
    var asPathUrl = isFlagship ? 'https://ache-swift.web.app' : ('https://ache-swift.web.app/c/' + encodeURIComponent(cidClean));
    var msPathUrl = isFlagship ? 'https://mediswift-hospital.web.app' : ('https://mediswift-hospital.web.app/c/' + encodeURIComponent(cidClean));
    var asUrl = activeCustomAs ||
      (canUseEdgeSubdomain ? ('https://as-' + cidClean + '.' + edgeBaseDomain) : (edgeBaseDomain && !isWorkersDevEdge && isFlagship ? ('https://as.' + edgeBaseDomain) : '')) ||
      asPathUrl;
    var msUrl = activeCustomMs ||
      (canUseEdgeSubdomain ? ('https://' + cidClean + '.' + edgeBaseDomain) : (edgeBaseDomain && !isWorkersDevEdge && isFlagship ? ('https://' + edgeBaseDomain) : '')) ||
      msPathUrl;
    var hasCustomDomain = Boolean(hCfg.customDomainAcheSwift || hCfg.customDomainMediSwift);
    var domainStatusBadge = !hasCustomDomain
      ? (canUseEdgeSubdomain
          ? '<span style="padding:1px 6px;border-radius:999px;background:#ecfdf5;color:#047857;border:1px solid #a7f3d0;font-size:9.5px;font-weight:700;">Subdominio Cloudflare activo</span>'
          : '<span style="padding:1px 6px;border-radius:999px;background:#f1f5f9;color:#475569;border:1px solid #cbd5e1;font-size:9.5px;font-weight:700;">URL exclusiva activa</span>')
      : (hCfg.status === 'active'
          ? '<span style="padding:1px 6px;border-radius:999px;background:#ecfdf5;color:#047857;border:1px solid #a7f3d0;font-size:9.5px;font-weight:700;">Dominio propio activo</span>'
          : (canUseEdgeSubdomain
              ? '<span style="padding:1px 6px;border-radius:999px;background:#ecfdf5;color:#047857;border:1px solid #a7f3d0;font-size:9.5px;font-weight:700;">Cloudflare activo · DNS propio pendiente</span>'
              : '<span style="padding:1px 6px;border-radius:999px;background:#fffbeb;color:#b45309;border:1px solid #fde68a;font-size:9.5px;font-weight:700;">DNS pendiente</span>'));
    var customDomainDetail = hasCustomDomain
      ? ('<div style="margin-top:3px;font-size:10px;color:#475569;font-family:Inter,sans-serif;">Dominio propio / subdominio independiente (' + escapeHtml(hCfg.customDomainAcheSwift || hCfg.customDomainMediSwift) + '): ' + domainStatusBadge + '</div>')
      : ('<div style="margin-top:3px;font-size:10px;color:#64748b;font-family:Inter,sans-serif;">Dominio propio / subdominio independiente: ' + domainStatusBadge + '</div>');
    if (hostBox) {
      hostBox.setAttribute('data-primary-url', asUrl);
      hostBox.innerHTML =
        '<div><strong>Link Exclusivo Activo (Ache-Swift):</strong> <a href="' + escapeHtml(asUrl) + '" target="_blank" rel="noopener noreferrer" style="color:#0284c7;text-decoration:underline;">' + escapeHtml(asUrl) + '</a></div>' +
        '<div style="margin-top:2px;"><strong>Link Exclusivo Activo (MediSwift):</strong> <a href="' + escapeHtml(msUrl) + '" target="_blank" rel="noopener noreferrer" style="color:#0284c7;text-decoration:underline;">' + escapeHtml(msUrl) + '</a></div>' +
        customDomainDetail;
    }
    if (domainInp) {
      domainInp.value = hCfg.customDomainAcheSwift || hCfg.customDomainMediSwift || '';
    }

    var logoSlider = document.getElementById('ache_hub_logo_slider');
    logoSlider.value = format.logoHeight || 98;
    document.getElementById('ache_hub_logo_size_badge').textContent = logoSlider.value + ' px';

    var pvImg = document.getElementById('ache_hub_pv_img');
    if (pvImg) {
      pvImg.src = inst.logoUrl || getDefaultLogoSrc(isCreatingNewInstitution ? 'new' : inst.id);
      pvImg.style.height = logoSlider.value + 'px';
      pvImg.style.maxHeight = (Number(logoSlider.value) + 12) + 'px';
    }

    var activeFont = format.fontFamily || 'Inter';
    var foundFont = FONT_CATALOG.find(function (f) { return f.id === activeFont; }) || FONT_CATALOG[0];
    var cssFamily = foundFont.css;

    document.querySelectorAll('#ache_hub_font_options .font-opt-btn').forEach(function (btn) {
      var active = btn.getAttribute('data-font') === foundFont.id;
      btn.style.border = active ? '2px solid #0284c7' : '1px solid #cbd5e1';
      btn.style.background = active ? '#e0f2fe' : '#fff';
      btn.classList.toggle('active', active);
    });

    var activeBadge = document.getElementById('ache_hub_active_font_badge');
    if (activeBadge) activeBadge.textContent = foundFont.name;
    var fontIndicator = document.getElementById('ache_hub_font_indicator');
    if (fontIndicator) fontIndicator.textContent = 'Fuente: ' + foundFont.name;

    document.getElementById('ache_hub_sec_slider').value = format.secTitleSize || 12;
    document.getElementById('ache_hub_sec_size_badge').textContent = (format.secTitleSize || 12) + ' px';
    document.getElementById('ache_hub_lbl_slider').value = format.lblSize || 9;
    document.getElementById('ache_hub_lbl_size_badge').textContent = (format.lblSize || 9) + ' px';
    document.getElementById('ache_hub_val_slider').value = format.valSize || 12.5;
    document.getElementById('ache_hub_val_size_badge').textContent = (format.valSize || 12.5) + ' px';
    document.getElementById('ache_hub_pad_slider').value = format.boxPaddingY || 3.5;
    document.getElementById('ache_hub_pad_badge').textContent = (format.boxPaddingY || 3.5) + ' px';
    document.getElementById('ache_hub_minh_slider').value = format.boxMinHeight || 28;
    document.getElementById('ache_hub_minh_badge').textContent = (format.boxMinHeight || 28) + ' px';

    ['ache_hub_sample_box', 'ache_hub_sample_sec', 'ache_hub_sample_lbl', 'ache_hub_sample_val'].forEach(function (id) {
      var el = document.getElementById(id);
      if (el) el.style.fontFamily = cssFamily;
    });
  }

  function setLogoSizePreset(px) {
    var slider = document.getElementById('ache_hub_logo_slider');
    if (!slider) return;
    slider.value = px;
    slider.dispatchEvent(new Event('input', { bubbles: true }));
  }

  function setDensityPreset(type) {
    var padSlider = document.getElementById('ache_hub_pad_slider');
    var minhSlider = document.getElementById('ache_hub_minh_slider');
    var secSlider = document.getElementById('ache_hub_sec_slider');
    var lblSlider = document.getElementById('ache_hub_lbl_slider');
    var valSlider = document.getElementById('ache_hub_val_slider');

    document.querySelectorAll('.density-card').forEach(function (c) {
      var active = c.getAttribute('data-density') === type;
      c.style.border = active ? '2px solid #0284c7' : '1px solid #cbd5e1';
      c.style.background = active ? '#e0f2fe' : '#fff';
      c.classList.toggle('active', active);
    });

    if (type === 'compact') {
      if (padSlider) { padSlider.value = 2; padSlider.dispatchEvent(new Event('input')); }
      if (minhSlider) { minhSlider.value = 22; minhSlider.dispatchEvent(new Event('input')); }
      if (secSlider) { secSlider.value = 11; secSlider.dispatchEvent(new Event('input')); }
      if (lblSlider) { lblSlider.value = 8.5; lblSlider.dispatchEvent(new Event('input')); }
      if (valSlider) { valSlider.value = 11.5; valSlider.dispatchEvent(new Event('input')); }
    } else if (type === 'spacious') {
      if (padSlider) { padSlider.value = 6; padSlider.dispatchEvent(new Event('input')); }
      if (minhSlider) { minhSlider.value = 36; minhSlider.dispatchEvent(new Event('input')); }
      if (secSlider) { secSlider.value = 13; secSlider.dispatchEvent(new Event('input')); }
      if (lblSlider) { lblSlider.value = 10; lblSlider.dispatchEvent(new Event('input')); }
      if (valSlider) { valSlider.value = 13.5; valSlider.dispatchEvent(new Event('input')); }
    } else {
      if (padSlider) { padSlider.value = 3.5; padSlider.dispatchEvent(new Event('input')); }
      if (minhSlider) { minhSlider.value = 28; minhSlider.dispatchEvent(new Event('input')); }
      if (secSlider) { secSlider.value = 12; secSlider.dispatchEvent(new Event('input')); }
      if (lblSlider) { lblSlider.value = 9; lblSlider.dispatchEvent(new Event('input')); }
      if (valSlider) { valSlider.value = 12.5; valSlider.dispatchEvent(new Event('input')); }
    }
  }

  // =========================================================================
  // MICRO-BARRA FLOTANTE CONTEXTUAL DE TEXTO ENRIQUECIDO
  // =========================================================================

  function injectFloatingTextToolbar() {
    if (document.getElementById('ache_floating_text_toolbar')) return;

    var bar = document.createElement('div');
    bar.id = 'ache_floating_text_toolbar';
    bar.className = 'no-print';
    bar.style.cssText =
      'position:fixed;display:none;z-index:10000;align-items:center;gap:3px;background:#0f172a;color:#ffffff;padding:4px 8px;border-radius:8px;box-shadow:0 6px 20px rgba(15,23,42,0.32),0 0 0 1px rgba(255,255,255,0.12);user-select:none;font-family:Inter,system-ui,sans-serif;';

    bar.innerHTML =
      '<button type="button" id="ache_rt_bold" title="Negrita (Ctrl+B)" style="background:transparent;border:none;color:#fff;padding:4px 7px;border-radius:4px;font-size:12px;font-weight:900;cursor:pointer;line-height:1;">B</button>' +
      '<button type="button" id="ache_rt_italic" title="Cursiva (Ctrl+I)" style="background:transparent;border:none;color:#fff;padding:4px 7px;border-radius:4px;font-size:12px;font-style:italic;font-family:serif;font-weight:700;cursor:pointer;line-height:1;">I</button>' +
      '<div style="width:1px;height:14px;background:rgba(255,255,255,0.2);margin:0 2px;"></div>' +
      '<button type="button" id="ache_rt_bullet" aria-label="Lista con viñetas" title="Lista con viñetas" style="background:transparent;border:none;color:#fff;padding:4px 6px;border-radius:4px;cursor:pointer;display:inline-flex;align-items:center;">' +
      '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><line x1="8" y1="6" x2="21" y2="6"></line><line x1="8" y1="12" x2="21" y2="12"></line><line x1="8" y1="18" x2="21" y2="18"></line><circle cx="4" cy="6" r="1.5" fill="currentColor"></circle><circle cx="4" cy="12" r="1.5" fill="currentColor"></circle><circle cx="4" cy="18" r="1.5" fill="currentColor"></circle></svg>' +
      '</button>' +
      '<button type="button" id="ache_rt_num" aria-label="Lista numerada" title="Lista numerada" style="background:transparent;border:none;color:#fff;padding:4px 6px;border-radius:4px;cursor:pointer;display:inline-flex;align-items:center;">' +
      '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><line x1="10" y1="6" x2="21" y2="6"></line><line x1="10" y1="12" x2="21" y2="12"></line><line x1="10" y1="18" x2="21" y2="18"></line><path d="M4 6h2v4"></path><path d="M4 10h4"></path></svg>' +
      '</button>' +
      '<div style="width:1px;height:14px;background:rgba(255,255,255,0.2);margin:0 2px;"></div>' +
      '<button type="button" id="ache_rt_dec_font" title="Disminuir letra" style="background:transparent;border:none;color:#94a3b8;padding:4px 6px;border-radius:4px;font-size:10px;font-weight:700;cursor:pointer;">A-</button>' +
      '<button type="button" id="ache_rt_inc_font" title="Aumentar letra" style="background:transparent;border:none;color:#38bdf8;padding:4px 6px;border-radius:4px;font-size:11px;font-weight:800;cursor:pointer;">A+</button>';

    document.body.appendChild(bar);

    var activeEl = null;

    function wrapSelectionInActive(prefix, suffix) {
      if (!activeEl || (activeEl.tagName !== 'TEXTAREA' && activeEl.tagName !== 'INPUT')) return;
      if (!suffix) suffix = prefix;
      var start = activeEl.selectionStart;
      var end = activeEl.selectionEnd;
      var val = activeEl.value;
      var sel = val.substring(start, end);

      if (val.substring(start - prefix.length, start) === prefix && val.substring(end, end + suffix.length) === suffix) {
        activeEl.value = val.substring(0, start - prefix.length) + sel + val.substring(end + suffix.length);
        activeEl.selectionStart = start - prefix.length;
        activeEl.selectionEnd = end - prefix.length;
      } else {
        activeEl.value = val.substring(0, start) + prefix + sel + suffix + val.substring(end);
        activeEl.selectionStart = start + prefix.length;
        activeEl.selectionEnd = end + prefix.length;
      }
      activeEl.dispatchEvent(new Event('input', { bubbles: true }));
      activeEl.focus();
    }

    function toggleLinesPrefix(type) {
      if (!activeEl || activeEl.tagName !== 'TEXTAREA') return;
      var start = activeEl.selectionStart;
      var end = activeEl.selectionEnd;
      var val = activeEl.value;

      var lineStart = val.lastIndexOf('\n', start - 1) + 1;
      var lineEnd = val.indexOf('\n', end);
      if (lineEnd === -1) lineEnd = val.length;

      var lines = val.substring(lineStart, lineEnd).split('\n');
      var newLines = lines.map(function (line, idx) {
        if (type === 'bullet') {
          return /^\s*[•\-\*]\s+/.test(line) ? line.replace(/^\s*[•\-\*]\s+/, '') : ('• ' + line);
        }
        if (type === 'numbered') {
          return /^\s*\d+[\.\)]\s+/.test(line) ? line.replace(/^\s*\d+[\.\)]\s+/, '') : ((idx + 1) + '. ' + line);
        }
        return line;
      });

      var replaced = newLines.join('\n');
      activeEl.value = val.substring(0, lineStart) + replaced + val.substring(lineEnd);
      activeEl.selectionStart = lineStart;
      activeEl.selectionEnd = lineStart + replaced.length;
      activeEl.dispatchEvent(new Event('input', { bubbles: true }));
      activeEl.focus();
    }

    bar.querySelectorAll('button').forEach(function (btn) {
      btn.addEventListener('mousedown', function (e) { e.preventDefault(); });
    });

    document.getElementById('ache_rt_bold').addEventListener('click', function () { wrapSelectionInActive('**'); });
    document.getElementById('ache_rt_italic').addEventListener('click', function () { wrapSelectionInActive('*'); });
    document.getElementById('ache_rt_bullet').addEventListener('click', function () { toggleLinesPrefix('bullet'); });
    document.getElementById('ache_rt_num').addEventListener('click', function () { toggleLinesPrefix('numbered'); });
    document.getElementById('ache_rt_dec_font').addEventListener('click', function () {
      if (!activeEl) return;
      var cur = parseFloat(window.getComputedStyle(activeEl).fontSize) || 12.5;
      activeEl.style.setProperty('font-size', Math.max(9, cur - 1) + 'px', 'important');
    });
    document.getElementById('ache_rt_inc_font').addEventListener('click', function () {
      if (!activeEl) return;
      var cur = parseFloat(window.getComputedStyle(activeEl).fontSize) || 12.5;
      activeEl.style.setProperty('font-size', Math.min(20, cur + 1) + 'px', 'important');
    });

    function isEditableClinicalTextarea(el) {
      return Boolean(
        el &&
        el.tagName === 'TEXTAREA' &&
        !el.readOnly &&
        !el.disabled &&
        el.closest &&
        el.closest('#print-area')
      );
    }

    document.addEventListener('keydown', function (ev) {
      if ((ev.ctrlKey || ev.metaKey) && (ev.key === 'b' || ev.key === 'B')) {
        var act = document.activeElement;
        if (isEditableClinicalTextarea(act)) {
          ev.preventDefault();
          activeEl = act;
          wrapSelectionInActive('**');
        }
      } else if ((ev.ctrlKey || ev.metaKey) && (ev.key === 'i' || ev.key === 'I')) {
        var act2 = document.activeElement;
        if (isEditableClinicalTextarea(act2)) {
          ev.preventDefault();
          activeEl = act2;
          wrapSelectionInActive('*');
        }
      }
    });

    var _selTimer = null;
    function scheduleSelectionCheck() {
      clearTimeout(_selTimer);
      _selTimer = setTimeout(function () {
        var act = document.activeElement;
        if (!isEditableClinicalTextarea(act)) {
          bar.style.display = 'none';
          return;
        }
        var start = act.selectionStart;
        var end = act.selectionEnd;
        if (start === undefined || end === undefined || start === end) {
          bar.style.display = 'none';
          return;
        }
        activeEl = act;
        var rect = act.getBoundingClientRect();
        var topPos = rect.top - 40;
        if (topPos < 10) topPos = rect.bottom + 8;
        var leftPos = rect.left + 10;
        if (leftPos + 220 > window.innerWidth) leftPos = window.innerWidth - 230;
        bar.style.top = Math.max(8, topPos) + 'px';
        bar.style.left = Math.max(8, leftPos) + 'px';
        bar.style.display = 'flex';
      }, 60);
    }

    function onSelectionTrigger() {
      var act = document.activeElement;
      if (!isEditableClinicalTextarea(act)) {
        if (bar.style.display !== 'none') bar.style.display = 'none';
        return;
      }
      scheduleSelectionCheck();
    }

    document.addEventListener('mouseup', onSelectionTrigger);
    document.addEventListener('keyup', onSelectionTrigger);
  }

  function setActiveInstitutionById(id, applyTemplate) {
    if (typeof window.isAcheOriginLocked === 'function' && window.isAcheOriginLocked()) {
      var lockedCid = typeof window.getAcheLockedTenantId === 'function' ? window.getAcheLockedTenantId() : '';
      if (lockedCid && normalizeInstitutionId(id) !== lockedCid) {
        return;
      }
    }
    var prevInst = getActiveInstitution();
    var prevId = prevInst ? prevInst.id : null;
    var list = getInstitutions();
    var targetCid = normalizeInstitutionId(id);
    var found = list.find(function (x) {
      return x && (x.id === id || normalizeInstitutionId(x.id) === targetCid);
    }) || list[0];
    if (!found) return;
    var foundCid = normalizeInstitutionId(found.id);
    if (prevId && normalizeInstitutionId(prevId) !== foundCid && typeof window.flushAutoguardado === 'function') {
      try { window.flushAutoguardado(); } catch (eFlush) {}
    }
    invalidateInstitutionCaches({ resetDomSig: true });
    try {
      sessionStorage.setItem('ache_swift_session_clinic_id', foundCid);
      sessionStorage.setItem('mediswift_session_tenant_id', foundCid);
      localStorage.setItem(STORAGE_KEY_ACTIVE, foundCid);
      localStorage.setItem('mediswift_active_tenant_id', foundCid);
    } catch (e) {}
    idbSet('ms:v2:' + foundCid + ':active_institution_id', foundCid);
    var instFmt = getFormatSettings(foundCid);
    saveInstitutionPartitionedLocal(found, instFmt);
    applyFormatSettingsToDOM(instFmt, { force: true });
    broadcastUpdate(list, foundCid);
    refreshUI(applyTemplate);
    rehydrateCustomizations(true);
    if (prevId && normalizeInstitutionId(prevId) !== foundCid && typeof window.onAcheClinicSessionSwitched === 'function') {
      try { window.onAcheClinicSessionSwitched(foundCid, prevId); } catch (eSwitch) {
        console.warn('[Ache-Swift Session Switch]', eSwitch);
      }
    }
    // Re-aplicar después del switch para garantizar que ningún limpiado de formulario pise med_estab o med_dom
    applyInstitutionToDOM(found, false);
    if (typeof window.toast === 'function') {
      window.toast('Sesión clínica activa: ' + found.name);
    }
  }

  function renderSuspendedBanner(isSuspended, instName) {
    var existing = document.getElementById('ache_suspended_institution_banner');
    if (!isSuspended) {
      if (existing && existing.parentNode) existing.parentNode.removeChild(existing);
      return;
    }
    if (!existing) {
      existing = document.createElement('div');
      existing.id = 'ache_suspended_institution_banner';
      existing.className = 'no-print';
      existing.style.cssText =
        'max-width:210mm;margin:0 auto 10px;padding:10px 14px;background:#fef2f2;border:1px solid #fecaca;border-radius:10px;color:#991b1b;font-family:Inter,system-ui,sans-serif;font-size:12px;font-weight:700;text-align:center;';
      var bar = document.getElementById('ache_inst_bar');
      if (bar && bar.parentNode) {
        bar.parentNode.insertBefore(existing, bar.nextSibling);
      } else if (document.body) {
        document.body.insertBefore(existing, document.body.firstChild);
      }
    }
    existing.textContent = 'Servicio temporalmente suspendido para ' + (instName || 'esta institución') + '. Contacte al administrador central de MediSwift.';
  }

  function refreshUI(applyTemplate) {
    injectBarAndModal();
    var originLocked = typeof window.isAcheOriginLocked === 'function' && window.isAcheOriginLocked();
    var list = getInstitutions();
    var active = getActiveInstitution();

    var lockedBadge = document.getElementById('ache_locked_clinic_badge');
    if (lockedBadge && active) {
      lockedBadge.textContent = active.name || (isFlagshipClinicId(active.id) ? 'MediSwift Clinical Platform' : active.id);
    }

    var cfgSwitcherCard = document.getElementById('as_cfg_card_clinic_switcher');
    if (cfgSwitcherCard) {
      cfgSwitcherCard.style.display = originLocked ? 'none' : '';
    }
    var cfgNewWrap = document.getElementById('as_cfg_btn_new_clinic_wrap');
    if (cfgNewWrap) {
      cfgNewWrap.style.display = originLocked ? 'none' : '';
    }

    var visibleList = originLocked ? (active ? [active] : []) : list;
    var optionsHtml = '';
    visibleList.forEach(function (inst) {
      var selAttr = (inst.id === active.id || normalizeInstitutionId(inst.id) === normalizeInstitutionId(active.id)) ? ' selected' : '';
      optionsHtml +=
        '<option value="' +
        escapeHtml(inst.id) +
        '"' +
        selAttr +
        '>' +
        escapeHtml(inst.name || inst.id) +
        (inst.templateId ? ' [' + escapeHtml(inst.templateId) + ']' : '') +
        '</option>';
    });
    if (!originLocked) {
      optionsHtml += '<option value="__new__">+ Registrar nueva clínica u hospital…</option>';
    }

    ['ache_inst_select', 'lr_sel_institucion', 'cfg_inst_select'].forEach(function (selId) {
      var el = document.getElementById(selId);
      if (el) {
        el.innerHTML = optionsHtml;
        if (originLocked) {
          el.disabled = true;
          if (selId !== 'ache_inst_select') el.style.display = 'none';
        }
      }
    });

    var badge = document.getElementById('ache_inst_tpl_badge');
    if (badge) {
      badge.textContent = ((active && active.templateId) || 'hc').toUpperCase();
    }

    renderSuspendedBanner(Boolean(active && active.status === 'suspended'), active && active.name);
    applyInstitutionToDOM(active, !!applyTemplate);
  }

  // APIs globales unificadas (compatibles con llamadas anteriores)
  window.abrirGestorInstituciones = function () { openFormatModal('logo'); };
  window.abrirCentroFormato = function (tab) { openFormatModal(tab || 'logo'); };
  window.abrirCustomizadorTema = function () { openFormatModal('logo'); };

  window.AcheFormatManager = {
    getSettings: getFormatSettings,
    saveSettings: saveFormatSettings,
    applyToDOM: applyFormatSettingsToDOM,
    setLogoSizePreset: setLogoSizePreset,
    setDensityPreset: setDensityPreset,
    openModal: openFormatModal,
    closeModal: closeFormatModal,
  };

  var _subscribedConfigCid = null;
  var _cloudUnsubs = [];
  var _cloudSyncGen = 0;

  function clearCloudConfigListeners() {
    while (_cloudUnsubs.length) {
      var unsub = _cloudUnsubs.pop();
      if (typeof unsub === 'function') {
        try { unsub(); } catch (e) {}
      }
    }
  }

  function attachCloudSyncForInstitution(targetCid, forceRebind) {
    var cid = normalizeInstitutionId(targetCid || getActiveClinicCid());
    if (!forceRebind && _subscribedConfigCid === cid && _cloudUnsubs.length > 0) return;
    _subscribedConfigCid = cid;
    clearCloudConfigListeners();
    var myGen = ++_cloudSyncGen;
    var attachedDbs = new Set();
    var attachedProjectIds = new Set();

    var subscribeInstitutionDocsOnDb = function (fb) {
      if (myGen !== _cloudSyncGen || _subscribedConfigCid !== cid) return;
      if (!fb || !fb.db || !fb.mods) return;
      var projId = (fb.db.app && fb.db.app.options && fb.db.app.options.projectId) || '';
      if (attachedDbs.has(fb.db) || (projId && attachedProjectIds.has(projId))) return;
      attachedDbs.add(fb.db);
      if (projId) attachedProjectIds.add(projId);

      var dbDocUnsubs = [];
      var clearDbDocs = function () {
        while (dbDocUnsubs.length) {
          var u = dbDocUnsubs.pop();
          if (typeof u === 'function') {
            try { u(); } catch (eU) {}
          }
        }
      };
      _cloudUnsubs.push(clearDbDocs);

      var bindAllFiveDocs = function () {
        if (myGen !== _cloudSyncGen || _subscribedConfigCid !== cid) return;
        clearDbDocs();

        // 1. Documento raíz /institutions/{cid}
        try {
          var rootRef = fb.mods.doc(fb.db, 'institutions', cid);
          var uRoot = fb.mods.onSnapshot(rootRef, function (snap) {
            if (snap && snap.exists()) {
              applyCloudInstitutionConfig(cid, null, null, false, snap.data());
            }
          }, function () {});
          if (typeof uRoot === 'function') dbDocUnsubs.push(uRoot);
        } catch (eR) {}

        // 2. Diseño e identidad /institutions/{cid}/config/design (lectura pública pre-auth habilitada)
        try {
          var designRef = fb.mods.doc(fb.db, 'institutions', cid, 'config', 'design');
          var uDesign = fb.mods.onSnapshot(designRef, function (snap) {
            if (snap && snap.exists()) {
              applyCloudInstitutionConfig(cid, snap.data(), null);
            }
          }, function () {});
          if (typeof uDesign === 'function') dbDocUnsubs.push(uDesign);
        } catch (eD) {}

        // 3. Operación y registro sanitario /institutions/{cid}/config/operations
        try {
          var opsRef = fb.mods.doc(fb.db, 'institutions', cid, 'config', 'operations');
          var uOps = fb.mods.onSnapshot(opsRef, function (snap) {
            if (snap && snap.exists()) {
              applyCloudInstitutionConfig(cid, null, snap.data());
            }
          }, function () {});
          if (typeof uOps === 'function') dbDocUnsubs.push(uOps);
        } catch (eO) {}

        // 4. Tarifario de servicios /institutions/{cid}/config/service_prices
        try {
          var pricesRef = fb.mods.doc(fb.db, 'institutions', cid, 'config', 'service_prices');
          var uPrices = fb.mods.onSnapshot(pricesRef, function (snap) {
            if (snap && snap.exists()) {
              var pData = snap.data() || {};
              if (Array.isArray(pData.items)) {
                var st = getTenantStorage(cid);
                st.setJSON('service_prices', pData.items);
                idbSet('ms:v2:' + cid + ':service_prices', pData.items);
              }
            }
          }, function () {});
          if (typeof uPrices === 'function') dbDocUnsubs.push(uPrices);
        } catch (eP) {}

        // 5. Catálogos institucionales (médicos firmantes) /institutions/{cid}/config/catalogs
        try {
          var catalogsRef = fb.mods.doc(fb.db, 'institutions', cid, 'config', 'catalogs');
          var uCatalogs = fb.mods.onSnapshot(catalogsRef, function (snap) {
            if (snap && snap.exists()) {
              var cData = snap.data() || {};
              var docsArr = Array.isArray(cData.doctors)
                ? cData.doctors
                : (Array.isArray(cData.medicos) ? cData.medicos : (Array.isArray(cData.list) ? cData.list : null));
              if (Array.isArray(docsArr)) {
                var st = getTenantStorage(cid);
                st.setJSON('doctors_catalog', docsArr);
                if (cid === getActiveClinicCid() && window.AcheMedicos && typeof window.AcheMedicos.applyCloudList === 'function') {
                  window.AcheMedicos.applyCloudList(docsArr);
                }
              }
            }
          }, function () {});
          if (typeof uCatalogs === 'function') dbDocUnsubs.push(uCatalogs);
        } catch (eC) {}
      };

      bindAllFiveDocs();

      // Si la autenticación se completa después del arranque, re-suscribir limpiando los listeners previos de esta DB
      try {
        if (fb.auth && typeof fb.auth.onAuthStateChanged === 'function') {
          var prevUid = fb.auth.currentUser ? fb.auth.currentUser.uid : null;
          var uAuth = fb.auth.onAuthStateChanged(function (user) {
            var nextUid = user ? user.uid : null;
            if (nextUid && nextUid !== prevUid && myGen === _cloudSyncGen && _subscribedConfigCid === cid) {
              prevUid = nextUid;
              bindAllFiveDocs();
            }
          });
          if (typeof uAuth === 'function') _cloudUnsubs.push(uAuth);
        }
      } catch (eAuth) {}
    };

    if (typeof window.ensureFirebase === 'function') {
      window.ensureFirebase().then(subscribeInstitutionDocsOnDb).catch(function () {});
    }
    if (typeof window.ensureMediSwiftBridge === 'function') {
      window.ensureMediSwiftBridge().then(subscribeInstitutionDocsOnDb).catch(function () {});
    }
  }

  function rehydrateCustomizations(forceResubscribe) {
    var activeCid = getActiveClinicCid();
    if (!forceResubscribe && _subscribedConfigCid === activeCid) return;

    var scopedStorage = getTenantStorage(activeCid);
    Promise.all([
      idbGet('ms:v2:' + activeCid + ':config/design'),
      idbGet('ms:v2:' + activeCid + ':config/operations'),
      idbGet('ms:v2:' + activeCid + ':format_settings').then(function (r) { return r || idbGet('format_settings:' + activeCid); }),
      idbGet('ms:v2:' + activeCid + ':institution_profile'),
      idbGet('institutions'),
      idbGet('deleted_institution_ids')
    ]).then(function (results) {
      var idbDesign = results[0];
      var idbOps = results[1];
      var idbFormat = results[2];
      var idbProfile = results[3];
      var idbList = results[4];
      var idbDeleted = results[5];

      if (Array.isArray(idbDeleted) && idbDeleted.length && !localStorage.getItem(STORAGE_KEY_DELETED)) {
        try { localStorage.setItem(STORAGE_KEY_DELETED, JSON.stringify(idbDeleted)); } catch (e) {}
      }

      var localDesign = scopedStorage.getJSON('config/design');
      var localOps = scopedStorage.getJSON('config/operations');
      var localFormat = scopedStorage.getJSON('format_settings');
      var localProfile = scopedStorage.getJSON('institution_profile');
      var localListRaw = null;
      try { localListRaw = localStorage.getItem(STORAGE_KEY_LIST); } catch (e) {}

      var needsRefresh = false;

      if (!localListRaw && Array.isArray(idbList) && idbList.length) {
        try { localStorage.setItem(STORAGE_KEY_LIST, JSON.stringify(idbList)); } catch (e) {}
        needsRefresh = true;
      } else if (localListRaw && !idbList) {
        try { idbSet('institutions', JSON.parse(localListRaw)); } catch (e) {}
      }

      if (!localDesign && idbDesign) {
        scopedStorage.setJSON('config/design', idbDesign);
        needsRefresh = true;
      } else if (localDesign && !idbDesign) {
        idbSet('ms:v2:' + activeCid + ':config/design', localDesign);
      }

      if (!localOps && idbOps) {
        scopedStorage.setJSON('config/operations', idbOps);
        needsRefresh = true;
      } else if (localOps && !idbOps) {
        idbSet('ms:v2:' + activeCid + ':config/operations', localOps);
      }

      if (!localProfile && idbProfile) {
        scopedStorage.setJSON('institution_profile', idbProfile);
        needsRefresh = true;
      } else if (localProfile && !idbProfile) {
        idbSet('ms:v2:' + activeCid + ':institution_profile', localProfile);
      }

      if (!localFormat && idbFormat) {
        scopedStorage.setJSON('format_settings', idbFormat);
        applyFormatSettingsToDOM(idbFormat);
        needsRefresh = true;
      } else if (localFormat && !idbFormat) {
        idbSet('ms:v2:' + activeCid + ':format_settings', localFormat);
      }

      if (needsRefresh) {
        invalidateInstitutionCaches({ resetDomSig: true });
      }
      if (idbDesign || idbOps) {
        applyCloudInstitutionConfig(activeCid, idbDesign || localDesign, idbOps || localOps);
      } else if (needsRefresh) {
        refreshUI(false);
      }
    }).catch(function (e) {
      console.warn('[Ache-Swift IDB rehydrate]', e);
    });

    if (document.readyState === 'complete') {
      attachCloudSyncForInstitution(activeCid);
    } else {
      window.addEventListener('load', function () {
        attachCloudSyncForInstitution(getActiveClinicCid());
      }, { once: true });
    }
  }

  function deleteInstitution(id) {
    if (typeof window.isAcheOriginLocked === 'function' && window.isAcheOriginLocked()) {
      return false;
    }
    if (!id || id === 'mediswift-general' || id === 'mediswift-flagship') {
      if (typeof window.toast === 'function') {
        window.toast('No se puede eliminar la institución principal del sistema.');
      }
      return false;
    }
    var list = getInstitutions();
    if (list.length <= 1) return false;
    var targetCid = normalizeInstitutionId(id);
    markDeletedId(id);
    markDeletedId(targetCid);
    var filtered = list.filter(function (x) {
      return x.id !== id && normalizeInstitutionId(x.id) !== targetCid;
    });
    if (!filtered.length) return false;
    var active = getActiveInstitution();
    var nextActive = (active.id === id || normalizeInstitutionId(active.id) === targetCid) ? filtered[0] : active;
    var nextActiveCid = normalizeInstitutionId(nextActive.id);

    invalidateInstitutionCaches({ resetDomSig: true });
    try {
      localStorage.setItem(STORAGE_KEY_LIST, JSON.stringify(filtered));
      localStorage.setItem(STORAGE_KEY_ACTIVE, nextActiveCid);
      localStorage.setItem('mediswift_active_tenant_id', nextActiveCid);
      sessionStorage.setItem('ache_swift_session_clinic_id', nextActiveCid);
      sessionStorage.setItem('mediswift_session_tenant_id', nextActiveCid);
    } catch (e) {}

    idbSet('institutions', filtered);
    idbSet('ms:v2:' + targetCid + ':deleted', true);
    idbSet('ms:v2:' + nextActiveCid + ':active_institution_id', nextActiveCid);

    broadcastUpdate(filtered, nextActiveCid);
    refreshUI(false);
    rehydrateCustomizations(true);
    return true;
  }

  function mapMediSwiftFontToAche(rawFont) {
    var f = String(rawFont || '').trim();
    if (!f) return '';
    var lower = f.toLowerCase();
    if (lower === 'inter' || lower === 'plus-jakarta' || lower === 'dm-sans' || lower === 'manrope') return 'Inter';
    if (lower === 'outfit' || lower === 'poppins' || lower === 'montserrat' || lower === 'nunito') return 'Outfit';
    if (lower === 'segoe ui' || lower === 'system-ui' || lower === 'roboto') return 'Segoe UI';
    if (lower === 'arial' || lower === 'lato' || lower === 'open-sans') return 'Arial';
    if (lower === 'times new roman' || lower === 'merriweather' || lower === 'playfair-display') return 'Times New Roman';
    return f;
  }

  function mergeCloudConfigsIntoInst(baseInst, designDoc, opsDoc, rootDoc) {
    var base = baseInst ? sanitizeInstFields(baseInst) : {
      id: 'mediswift-flagship',
      name: 'MediSwift Clinical Platform',
      logoUrl: './logo-mediswift.png',
      templateId: 'hc',
      address: '',
      phone: '',
      tagline: '',
      clues: '',
      accentColor: '#0B2F64',
      paperMargin: 'normal',
      topMarginMm: 0
    };
    var merged = Object.assign({}, base);

    if (rootDoc && typeof rootDoc === 'object') {
      if (rootDoc.name) merged.name = rootDoc.name;
      if (rootDoc.tagline !== undefined) merged.tagline = rootDoc.tagline;
      if (rootDoc.logoUrl !== undefined && (rootDoc.logoUrl || !merged.logoUrl)) merged.logoUrl = rootDoc.logoUrl;
      if (rootDoc.faviconUrl !== undefined && (rootDoc.faviconUrl || !merged.faviconUrl)) merged.faviconUrl = rootDoc.faviconUrl;
      if (rootDoc.appIconUrl !== undefined && (rootDoc.appIconUrl || !merged.appIconUrl)) merged.appIconUrl = rootDoc.appIconUrl;
      if (rootDoc.appIcon192Url !== undefined) merged.appIcon192Url = rootDoc.appIcon192Url;
      if (rootDoc.appIcon512Url !== undefined) merged.appIcon512Url = rootDoc.appIcon512Url;
      if (rootDoc.appleTouchIconUrl !== undefined) merged.appleTouchIconUrl = rootDoc.appleTouchIconUrl;
      if (rootDoc.status) merged.status = rootDoc.status;
      if (rootDoc.hosting && typeof rootDoc.hosting === 'object') {
        merged.hosting = Object.assign({}, merged.hosting || {}, rootDoc.hosting);
      }
    }

    if (designDoc && typeof designDoc === 'object') {
      if (designDoc.displayName !== undefined) merged.name = designDoc.displayName || merged.name;
      if (designDoc.tagline !== undefined) merged.tagline = designDoc.tagline;
      if (designDoc.logoUrl !== undefined) merged.logoUrl = designDoc.logoUrl;
      if (designDoc.faviconUrl !== undefined) merged.faviconUrl = designDoc.faviconUrl;
      if (designDoc.appIconUrl !== undefined) merged.appIconUrl = designDoc.appIconUrl;
      if (designDoc.appIcon192Url !== undefined) merged.appIcon192Url = designDoc.appIcon192Url;
      if (designDoc.appIcon512Url !== undefined) merged.appIcon512Url = designDoc.appIcon512Url;
      if (designDoc.appleTouchIconUrl !== undefined) merged.appleTouchIconUrl = designDoc.appleTouchIconUrl;
      if (designDoc.primary || designDoc.accent) merged.accentColor = designDoc.primary || designDoc.accent;
      var mappedFont = mapMediSwiftFontToAche(designDoc.sheetFontFamily || designDoc.fontFamily);
      if (mappedFont) merged.fontFamily = mappedFont;
      if (designDoc.mode) merged.mode = designDoc.mode;
      if (designDoc.contrast) merged.contrast = designDoc.contrast;
      if (designDoc.templateId) merged.templateId = designDoc.templateId;
      if (designDoc.paperMargin) {
        merged.paperMargin = designDoc.paperMargin === 'compacto' ? 'compact' : designDoc.paperMargin;
      }
      if (designDoc.topMarginMm !== undefined) merged.topMarginMm = Number(designDoc.topMarginMm) || 0;
      if (designDoc.logoHeight !== undefined || designDoc.logoHeightPx !== undefined) {
        merged.logoHeight = Number(designDoc.logoHeight !== undefined ? designDoc.logoHeight : designDoc.logoHeightPx);
      }
      if (designDoc.secTitleSize !== undefined || designDoc.sheetSecTitleSize !== undefined) {
        merged.secTitleSize = Number(designDoc.secTitleSize !== undefined ? designDoc.secTitleSize : designDoc.sheetSecTitleSize);
      }
      if (designDoc.lblSize !== undefined || designDoc.sheetLblSize !== undefined) {
        merged.lblSize = Number(designDoc.lblSize !== undefined ? designDoc.lblSize : designDoc.sheetLblSize);
      }
      if (designDoc.valSize !== undefined || designDoc.sheetValSize !== undefined) {
        merged.valSize = Number(designDoc.valSize !== undefined ? designDoc.valSize : designDoc.sheetValSize);
      }
      if (designDoc.boxDensity || designDoc.sheetBoxDensity) {
        merged.boxDensity = designDoc.boxDensity || designDoc.sheetBoxDensity;
      }
      if (designDoc.boxPaddingY !== undefined) merged.boxPaddingY = Number(designDoc.boxPaddingY);
      if (designDoc.boxPaddingX !== undefined) merged.boxPaddingX = Number(designDoc.boxPaddingX);
      if (designDoc.boxMinHeight !== undefined) merged.boxMinHeight = Number(designDoc.boxMinHeight);
      // Espejo público pre-auth de membrete y estado desde designDoc
      if (designDoc.address !== undefined && (!opsDoc || opsDoc.address === undefined)) merged.address = designDoc.address;
      if (designDoc.phone !== undefined && (!opsDoc || opsDoc.phone === undefined)) merged.phone = designDoc.phone;
      if (designDoc.emergencyPhone !== undefined && (!opsDoc || opsDoc.emergencyPhone === undefined)) {
        merged.emergencyPhone = designDoc.emergencyPhone;
        merged.hospitalEmergencyPhone = designDoc.emergencyPhone;
      }
      if (designDoc.emailContacto !== undefined && (!opsDoc || opsDoc.emailContacto === undefined)) {
        merged.emailContacto = designDoc.emailContacto;
        merged.email = designDoc.emailContacto;
        merged.hospitalEmail = designDoc.emailContacto;
      }
      if (designDoc.clues !== undefined && (!opsDoc || opsDoc.clues === undefined)) merged.clues = designDoc.clues;
      if (designDoc.licenciaSanitaria !== undefined && (!opsDoc || opsDoc.licenciaSanitaria === undefined)) {
        merged.licenciaSanitaria = designDoc.licenciaSanitaria;
        merged.hospitalLicenciaSanitaria = designDoc.licenciaSanitaria;
      }
      if (designDoc.responsableSanitario !== undefined && (!opsDoc || opsDoc.responsableSanitario === undefined)) {
        merged.responsableSanitario = designDoc.responsableSanitario;
        merged.hospitalResponsableSanitario = designDoc.responsableSanitario;
      }
      if (designDoc.cedulaResponsable !== undefined && (!opsDoc || opsDoc.cedulaResponsable === undefined)) {
        merged.cedulaResponsable = designDoc.cedulaResponsable;
        merged.hospitalCedulaResponsable = designDoc.cedulaResponsable;
      }
      if (designDoc.razonSocial !== undefined && (!opsDoc || opsDoc.razonSocial === undefined)) {
        merged.razonSocial = designDoc.razonSocial;
        merged.hospitalRazonSocial = designDoc.razonSocial;
      }
      if (designDoc.rfc !== undefined && (!opsDoc || opsDoc.rfc === undefined)) {
        merged.rfc = designDoc.rfc;
        merged.hospitalRfc = designDoc.rfc;
      }
      if (designDoc.folioPrefix !== undefined && (!opsDoc || opsDoc.folioPrefix === undefined)) {
        merged.recipeFolioPrefix = designDoc.folioPrefix;
        merged.folioPrefix = designDoc.folioPrefix;
      }
      if (designDoc.status !== undefined) merged.status = designDoc.status;
      if (designDoc.hosting && typeof designDoc.hosting === 'object' && (!opsDoc || !opsDoc.hosting)) {
        merged.hosting = Object.assign({}, merged.hosting || {}, designDoc.hosting);
      }
    }

    if (opsDoc && typeof opsDoc === 'object') {
      if (opsDoc.razonSocial !== undefined) {
        merged.razonSocial = opsDoc.razonSocial;
        merged.hospitalRazonSocial = opsDoc.razonSocial;
      }
      if (opsDoc.rfc !== undefined) {
        merged.rfc = opsDoc.rfc;
        merged.hospitalRfc = opsDoc.rfc;
      }
      if (opsDoc.clues !== undefined) merged.clues = opsDoc.clues;
      if (opsDoc.oid !== undefined) merged.oid = opsDoc.oid;
      if (opsDoc.licenciaSanitaria !== undefined) {
        merged.licenciaSanitaria = opsDoc.licenciaSanitaria;
        merged.hospitalLicenciaSanitaria = opsDoc.licenciaSanitaria;
      }
      if (opsDoc.responsableSanitario !== undefined) {
        merged.responsableSanitario = opsDoc.responsableSanitario;
        merged.hospitalResponsableSanitario = opsDoc.responsableSanitario;
      }
      if (opsDoc.cedulaResponsable !== undefined) {
        merged.cedulaResponsable = opsDoc.cedulaResponsable;
        merged.hospitalCedulaResponsable = opsDoc.cedulaResponsable;
      }
      if (opsDoc.address !== undefined) merged.address = opsDoc.address;
      if (opsDoc.phone !== undefined) merged.phone = opsDoc.phone;
      if (opsDoc.emergencyPhone !== undefined) {
        merged.emergencyPhone = opsDoc.emergencyPhone;
        merged.hospitalEmergencyPhone = opsDoc.emergencyPhone;
      }
      if (opsDoc.emailContacto !== undefined) {
        merged.emailContacto = opsDoc.emailContacto;
        merged.email = opsDoc.emailContacto;
        merged.hospitalEmail = opsDoc.emailContacto;
      }
      if (opsDoc.folioPrefix !== undefined) {
        merged.recipeFolioPrefix = opsDoc.folioPrefix;
        merged.folioPrefix = opsDoc.folioPrefix;
      }
      if (opsDoc.rentNotice !== undefined) {
        merged.rentNotice = opsDoc.rentNotice;
        merged.hospitalRentNotice = opsDoc.rentNotice;
      }
      if (opsDoc.status !== undefined) merged.status = opsDoc.status;
      if (opsDoc.subscription && opsDoc.subscription.estado === 'suspendida') merged.status = 'suspended';
      if (opsDoc.hosting && typeof opsDoc.hosting === 'object') {
        merged.hosting = Object.assign({}, merged.hosting || {}, opsDoc.hosting);
      }
    }

    merged = sanitizeInstFields(merged);
    if (rootDoc && rootDoc.status) merged.status = rootDoc.status;
    else if (designDoc && designDoc.status) merged.status = designDoc.status;
    else if (opsDoc && opsDoc.status) merged.status = opsDoc.status;

    if (!merged.logoUrl && isFlagshipClinicId(merged.id)) {
      merged.logoUrl = './logo-mediswift.png';
    }

    var times = [
      base.updatedAt,
      designDoc && designDoc.updatedAt,
      opsDoc && opsDoc.updatedAt,
      rootDoc && rootDoc.updatedAt
    ]
      .filter(Boolean)
      .map(function (v) { return new Date(v).getTime(); })
      .filter(function (n) { return !isNaN(n); });
    if (times.length) {
      merged.updatedAt = new Date(Math.max.apply(null, times)).toISOString();
    }

    return merged;
  }

  function parseCloudTsMs(tsVal) {
    if (!tsVal) return 0;
    if (typeof tsVal === 'number') return isFinite(tsVal) ? tsVal : 0;
    if (typeof tsVal === 'object' && typeof tsVal.toMillis === 'function') {
      try { return Number(tsVal.toMillis()) || 0; } catch (e) { return 0; }
    }
    var ms = Date.parse(String(tsVal));
    return isFinite(ms) ? ms : 0;
  }

  function applyCloudInstitutionConfig(cid, designData, opsData, forceAccept, rootData) {
    var targetCid = normalizeInstitutionId(cid);
    if (targetCid !== getActiveClinicCid()) return;

    var modalBackdrop = document.getElementById('ache_format_modal_backdrop');
    var isModalOpen = modalBackdrop && modalBackdrop.classList.contains('show');

    var scopedStorage = getTenantStorage(targetCid);
    var existingDesign = scopedStorage.getJSON('config/design');
    var existingOps = scopedStorage.getJSON('config/operations');

    var acceptDesign = designData;
    if (!forceAccept && designData && existingDesign) {
      var inDesignMs = parseCloudTsMs(designData.updatedAt);
      var exDesignMs = parseCloudTsMs(existingDesign.updatedAt);
      if (exDesignMs > 0 && inDesignMs > 0 && inDesignMs < exDesignMs) {
        acceptDesign = null;
      }
    }

    var acceptOps = opsData;
    if (!forceAccept && opsData && existingOps) {
      var inOpsMs = parseCloudTsMs(opsData.updatedAt);
      var exOpsMs = parseCloudTsMs(existingOps.updatedAt);
      if (exOpsMs > 0 && inOpsMs > 0 && inOpsMs < exOpsMs) {
        acceptOps = null;
      }
    }

    if (!rootData && designData && !acceptDesign && opsData && !acceptOps) return;

    var mergedDesign = acceptDesign ? Object.assign({}, existingDesign || {}, acceptDesign) : existingDesign;
    var mergedOps = acceptOps ? Object.assign({}, existingOps || {}, acceptOps) : existingOps;

    if (acceptDesign && JSON.stringify(existingDesign || null) !== JSON.stringify(mergedDesign || null)) {
      scopedStorage.setJSON('config/design', mergedDesign);
      idbSet('ms:v2:' + targetCid + ':config/design', mergedDesign);
    }
    if (acceptOps && JSON.stringify(existingOps || null) !== JSON.stringify(mergedOps || null)) {
      scopedStorage.setJSON('config/operations', mergedOps);
      idbSet('ms:v2:' + targetCid + ':config/operations', mergedOps);
    }

    var currentList = getInstitutions();
    var idx = currentList.findIndex(function (x) {
      return x && normalizeInstitutionId(x.id) === targetCid;
    });
    var isFlagship = isFlagshipClinicId(targetCid);
    var baseInst = idx >= 0
      ? currentList[idx]
      : (scopedStorage.getJSON('institution_profile') || {
          id: targetCid,
          name: (mergedDesign && (mergedDesign.displayName || mergedDesign.hospitalName)) || (rootData && rootData.name) || (isFlagship ? 'MediSwift Clinical Platform' : ''),
          logoUrl: isFlagship ? './logo-mediswift.png' : '',
          templateId: 'hc',
          accentColor: '#0B2F64',
          paperMargin: 'normal',
          topMarginMm: 0
        });

    var mergedInst = mergeCloudConfigsIntoInst(baseInst, mergedDesign, mergedOps, rootData);

    // Preservar campos clave locales si el documento remoto parcial no los incluía
    if (!mergedInst.name && baseInst.name) mergedInst.name = baseInst.name;
    if (!mergedInst.logoUrl && baseInst.logoUrl && (!mergedDesign || mergedDesign.logoUrl === undefined)) mergedInst.logoUrl = baseInst.logoUrl;
    if (!mergedInst.address && baseInst.address && (!mergedOps || mergedOps.address === undefined)) mergedInst.address = baseInst.address;
    if (!mergedInst.phone && baseInst.phone && (!mergedOps || mergedOps.phone === undefined)) mergedInst.phone = baseInst.phone;
    if (!mergedInst.tagline && baseInst.tagline && (!mergedDesign || mergedDesign.tagline === undefined)) mergedInst.tagline = baseInst.tagline;

    var nextFormat = cleanCloudObject({
      logoHeight: mergedInst.logoHeight,
      fontFamily: mergedInst.fontFamily,
      secTitleSize: mergedInst.secTitleSize,
      lblSize: mergedInst.lblSize,
      valSize: mergedInst.valSize,
      boxDensity: mergedInst.boxDensity,
      boxPaddingY: mergedInst.boxPaddingY,
      boxPaddingX: mergedInst.boxPaddingX,
      boxMinHeight: mergedInst.boxMinHeight,
      updatedAt: mergedDesign && mergedDesign.updatedAt
    });
    var prevFormat = getFormatSettings(targetCid);
    var mergedFormat = Object.assign({}, DEFAULT_FORMAT, prevFormat, nextFormat);

    var changed = JSON.stringify(baseInst) !== JSON.stringify(mergedInst);
    var formatChanged = JSON.stringify(prevFormat) !== JSON.stringify(mergedFormat);

    if (!changed && !formatChanged && idx >= 0 && !forceAccept) {
      try { document.documentElement.classList.remove('ache-boot-pending-logo'); } catch (e) {}
      return;
    }

    scopedStorage.setJSON('institution_profile', mergedInst);
    scopedStorage.setJSON('format_settings', mergedFormat);
    idbSet('ms:v2:' + targetCid + ':institution_profile', mergedInst);
    idbSet('ms:v2:' + targetCid + ':format_settings', mergedFormat);

    if (changed || idx < 0) {
      var nextList = currentList.slice();
      if (idx >= 0) nextList[idx] = mergedInst;
      else nextList.push(mergedInst);
      try { localStorage.setItem(STORAGE_KEY_LIST, JSON.stringify(nextList)); } catch (e) {}
      idbSet('institutions', nextList);
    }

    invalidateInstitutionCaches({ resetDomSig: true });
    _formatCacheByCid[targetCid] = mergedFormat;

    try { document.documentElement.classList.remove('ache-boot-pending-logo'); } catch (e) {}
    if (!isModalOpen) {
      refreshUI(false);
    } else {
      applyInstitutionToDOM(mergedInst, false);
      renderSuspendedBanner(Boolean(mergedInst && mergedInst.status === 'suspended'), mergedInst && mergedInst.name);
    }
  }

  window.AcheInstituciones = {
    getInstitutions: getInstitutions,
    getActiveInstitution: getActiveInstitution,
    getActive: getActiveInstitution,
    setActiveInstitutionById: setActiveInstitutionById,
    deleteInstitution: deleteInstitution,
    openModal: function () { openFormatModal('logo'); },
    applyToDOM: applyInstitutionToDOM,
    refreshUI: refreshUI,
    rehydrateCustomizations: rehydrateCustomizations,
    getDesignStorageKey: getDesignStorageKey,
    getOperationsStorageKey: getOperationsStorageKey,
    getProfileStorageKey: getProfileStorageKey,
    getBootBrandingStorageKey: getBootBrandingStorageKey,
    saveInstitutionConfigToCloud: saveInstitutionConfigToCloud,
    instToDesignConfig: instToDesignConfig,
    instToOperationsConfig: instToOperationsConfig,
    mergeCloudConfigsIntoInst: mergeCloudConfigsIntoInst,
    applyRemotePush: function (cid, designData, opsData, rootData) {
      applyCloudInstitutionConfig(cid, designData, opsData, true, rootData);
    },
  };

  if (typeof window !== 'undefined' && !window.__achePrintLogoMsgListener) {
    window.__achePrintLogoMsgListener = true;
    window.addEventListener('message', function (ev) {
      try {
        if (!ev || ev.origin !== window.location.origin) return;
        var d = ev.data;
        if (!d || d.type !== 'MEDISWIFT_PRINT_LOGO_SIZE_UPDATED') return;
        var px = Math.round(Number(d.logoHeightPx));
        if (!isFinite(px) || px < 28 || px > 160) return;
        var targetCid = normalizeInstitutionId(d.clinicId || getActiveClinicCid());
        try {
          localStorage.setItem('ms:v2:' + targetCid + ':print_logo_height', String(px));
        } catch (e) {}
        var currentFmt = getFormatSettings(targetCid);
        if (currentFmt.logoHeight !== px) {
          saveFormatSettings(Object.assign({}, currentFmt, { logoHeight: px }), true);
        }
      } catch (eMsg) {}
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', function () {
      refreshUI(false);
      rehydrateCustomizations();
    });
  } else {
    refreshUI(false);
    rehydrateCustomizations();
  }
})();
