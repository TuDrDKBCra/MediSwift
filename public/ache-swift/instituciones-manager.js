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

  var DEFAULT_FORMAT = {
    logoHeight: 52, // px (36 - 84, estándar oficial ~50-52px)
    fontFamily: 'Inter', // 'Inter' | 'Outfit' | 'Segoe UI' | 'Arial' | 'Times New Roman'
    secTitleSize: 12, // px (10 - 16)
    lblSize: 9, // px (8 - 13)
    valSize: 12.5, // px (10 - 16)
    boxDensity: 'standard', // 'compact' | 'standard' | 'spacious'
    boxPaddingY: 3.5, // px
    boxPaddingX: 6, // px
    boxMinHeight: 28, // px
  };

  function isFlagshipClinicId(id) {
    var clean = String(id || '').trim().toLowerCase().replace(/[^a-z0-9_-]/g, '');
    return !clean || clean === 'mediswift-general' || clean === 'mediswift-flagship' || clean === 'mediswift' || clean === 'medicaciudad';
  }

  // Motor de Persistencia Multinivel (IndexedDB + Cloud Firestore)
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

  function saveToCloudCustomizations(partial) {
    try {
      if (typeof window.ensureFirebase === 'function') {
        window.ensureFirebase().then(function (fb) {
          if (!fb || !fb.db || !fb.mods) return;
          try {
            var docRef = fb.mods.doc(fb.db, 'settings', 'hospital_customizations');
            var payload = Object.assign({}, partial, {
              updatedAt: new Date().toISOString(),
              clientApp: 'ache-swift',
              version: 2
            });
            fb.mods.setDoc(docRef, payload, { merge: true }).catch(function (err) {
              console.warn('[Ache-Swift Cloud Customizations]', err);
            });

            // Sincronizar simultáneamente con el registro de clínicas e inquilinos (settings/tenant_fleet_registry)
            if (Array.isArray(partial.institutions) && partial.institutions.length) {
              var fleetRef = fb.mods.doc(fb.db, 'settings', 'tenant_fleet_registry');
              fb.mods.getDoc(fleetRef).then(function (fleetSnap) {
                var currentFleet = [];
                if (fleetSnap && fleetSnap.exists() && Array.isArray(fleetSnap.data().registry)) {
                  currentFleet = fleetSnap.data().registry;
                }
                var fleetMap = {};
                currentFleet.forEach(function (t) { if (t && t.id) fleetMap[t.id] = t; });
                partial.institutions.forEach(function (inst) {
                  if (!inst || !inst.id) return;
                  var tId = inst.id === 'mediswift-general' ? 'mediswift-flagship' : inst.id;
                  var existing = fleetMap[tId] || {};
                  fleetMap[tId] = Object.assign({}, existing, {
                    id: tId,
                    name: inst.name || existing.name || 'Institución Médica',
                    shortName: (inst.name && inst.name.length > 20) ? inst.name.substring(0, 18) + '…' : (inst.name || tId),
                    tagline: inst.tagline || existing.tagline || 'Atención Médica Especializada',
                    address: inst.address || existing.address || '',
                    phone: inst.phone || existing.phone || '',
                    clues: inst.clues || existing.clues || '',
                    oid: inst.oid || existing.oid || '',
                    licenciaSanitaria: inst.licenciaSanitaria || existing.licenciaSanitaria || '',
                    responsableSanitario: inst.responsableSanitario || existing.responsableSanitario || '',
                    cedulaResponsable: inst.cedulaResponsable || existing.cedulaResponsable || '',
                    rfc: inst.rfc || existing.rfc || '',
                    emailContacto: inst.emailContacto || existing.emailContacto || '',
                    logoUrl: inst.logoUrl || existing.logoUrl || (isFlagshipClinicId(inst.id) ? './logo-mediswift.png' : ''),
                    updatedAt: inst.updatedAt || new Date().toISOString()
                  });
                });
                var updatedFleet = Object.values(fleetMap);
                fb.mods.setDoc(fleetRef, {
                  registry: updatedFleet,
                  updatedAt: new Date().toISOString(),
                  lastActiveId: partial.activeId === 'mediswift-general' ? 'mediswift-flagship' : partial.activeId
                }, { merge: true }).catch(function () {});
              }).catch(function () {});
            }
          } catch (e) {}
        }).catch(function () {});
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

        _isHandlingBroadcast = true;
        try {
          if (data.type === 'ACHE_SWIFT_INSTITUTION_UPDATED') {
            if (Array.isArray(data.institutions)) {
              try { localStorage.setItem(STORAGE_KEY_LIST, JSON.stringify(data.institutions)); } catch (e) {}
              idbSet('institutions', data.institutions);
            }
            var hasSessionClinic = false;
            try {
              var sp = new URLSearchParams(location.search);
              var urlClinic = sp.get('clinic') || sp.get('tenant') || sp.get('inst');
              var sessClinic = sessionStorage.getItem('ache_swift_session_clinic_id');
              hasSessionClinic = !!(urlClinic || sessClinic);
            } catch (e) {}
            // Aislamiento por pestaña: no pisar la clínica activa si esta pestaña ya tiene sesión establecida
            if (data.activeId && !hasSessionClinic) {
              var prevActive = getActiveInstitution() ? getActiveInstitution().id : null;
              try {
                localStorage.setItem(STORAGE_KEY_ACTIVE, String(data.activeId));
                sessionStorage.setItem('ache_swift_session_clinic_id', String(data.activeId));
              } catch (e) {}
              idbSet('active_institution_id', String(data.activeId));
              if (prevActive && prevActive !== String(data.activeId) && typeof window.onAcheClinicSessionSwitched === 'function') {
                try { window.onAcheClinicSessionSwitched(String(data.activeId), prevActive); } catch (eSw) {}
              }
            }
            refreshUI(false);
          } else if (data.type === 'ACHE_SWIFT_FORMAT_UPDATED') {
            var activeCid = typeof window.getAcheClinicContext === 'function' ? window.getAcheClinicContext().clinicId : 'mediswift-flagship';
            if (data.formatSettings && (!data.clinicId || data.clinicId === activeCid)) {
              try { localStorage.setItem(getFormatStorageKey(), JSON.stringify(data.formatSettings)); } catch (e) {}
              idbSet('format_settings:' + activeCid, data.formatSettings);
              applyFormatSettingsToDOM(data.formatSettings);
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

  function getDefaultLogoSrc() {
    return './logo-mediswift.png';
  }

  var FAKE_INST_VALUES = {
    'MSW-CORP-001': 1,
    'BCMS00042': 1,
    '26-AM-01-001-0002': 1,
    'Responsable Sanitario': 1,
    'MSW230101ABC': 1,
    '2.16.840.1.113883.3.215.100': 1,
    '2.16.840.1.113883.3.215.1': 1,
    'Consultorio y Hospital General': 1,
    'Consultorio Médico Especializado': 1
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
    try {
      var raw = localStorage.getItem(STORAGE_KEY_DELETED);
      if (raw) {
        var parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch (e) {}
    return [];
  }

  function markDeletedId(id) {
    if (!id) return;
    var list = getDeletedIds();
    if (list.indexOf(id) === -1) {
      list.push(id);
      try { localStorage.setItem(STORAGE_KEY_DELETED, JSON.stringify(list)); } catch (e) {}
      idbSet('deleted_institution_ids', list);
    }
  }

  function unmarkDeletedId(id) {
    if (!id) return;
    var list = getDeletedIds().filter(function (x) { return x !== id; });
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
        name: 'Hospital Médica de la Ciudad',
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

  function getInstitutions() {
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
          if (sanitized.length > 0) return sanitized;
        }
      }
    } catch (e) {}
    try { localStorage.setItem(STORAGE_KEY_LIST, JSON.stringify(defs)); } catch (e) {}
    return defs;
  }

  function getActiveInstitution() {
    var list = getInstitutions();
    var activeId = null;
    try {
      activeId = sessionStorage.getItem('ache_swift_session_clinic_id') || localStorage.getItem(STORAGE_KEY_ACTIVE);
    } catch (e) {}
    if (activeId) {
      var found = list.find(function (x) { return x.id === activeId; });
      if (found) return found;
      if (activeId === 'mediswift-flagship' || activeId === 'mediswift') {
        var defFound = list.find(function (x) { return x.id === 'mediswift-general'; });
        if (defFound) return defFound;
      }
    }
    return list[0];
  }

  function getFormatStorageKey(instId) {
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
    var act = instId ? (getInstitutions().find(function (x) { return x.id === instId; }) || getActiveInstitution()) : getActiveInstitution();
    var instOverrides = {};
    if (act) {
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
    try {
      var scopedKey = getFormatStorageKey(act ? act.id : instId);
      var raw = localStorage.getItem(scopedKey);
      if (raw) {
        var parsed = JSON.parse(raw);
        if (parsed && typeof parsed === 'object') {
          return Object.assign({}, DEFAULT_FORMAT, parsed, instOverrides);
        }
      }
    } catch (e) {}
    return Object.assign({}, DEFAULT_FORMAT, instOverrides);
  }

  function saveFormatSettings(settings, shouldBroadcast) {
    var act = getActiveInstitution();
    var activeInstId = (act && act.id) || 'mediswift-general';
    var activeCid = typeof window.getAcheClinicContext === 'function' ? window.getAcheClinicContext().clinicId : activeInstId;
    var merged = Object.assign({}, DEFAULT_FORMAT, settings, { updatedAt: new Date().toISOString() });
    try {
      localStorage.setItem(getFormatStorageKey(activeInstId), JSON.stringify(merged));
    } catch (e) {}
    idbSet('format_settings:' + activeInstId, merged);
    idbSet('format_settings:' + activeCid, merged);
    var cloudPatch = {};
    cloudPatch['formatSettings_' + activeInstId] = merged;
    cloudPatch['formatSettings_' + activeCid] = merged;
    saveToCloudCustomizations(cloudPatch);
    applyFormatSettingsToDOM(merged);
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

  function applyFormatSettingsToDOM(settings) {
    if (!settings) settings = getFormatSettings();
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

    var styleEl = document.getElementById('ache_dynamic_format_style');
    if (!styleEl) {
      styleEl = document.createElement('style');
      styleEl.id = 'ache_dynamic_format_style';
      document.head.appendChild(styleEl);
    }

    styleEl.textContent =
      '.as-doc, .doc-hc, .doc-evol, #doc_hc, #doc_evol, #doc_inter, #doc_receta, #doc_hc_ped, #doc_hc_rn, #doc_consent, .print-body { font-family: ' + fontCss + ' !important; }' +
      '.sec, .as-sec-header { font-size: ' + secSize + 'px !important; }' +
      '.field label, .as-lbl { font-size: ' + lblSize + 'px !important; }' +
      '.field input, .field textarea, .field select, .row-sys .cont textarea, .ne-block-body textarea, .as-val, .as-field input, .as-field textarea, .as-field select { font-size: ' + valSize + 'px !important; padding: ' + padY + 'px ' + padX + 'px !important; font-family: ' + fontCss + ' !important; }' +
      '.field textarea, .row-sys .cont textarea, .ne-block-body textarea, textarea.auto-grow, textarea { min-height: ' + minH + 'px !important; }' +
      '.header .logo-box img, #doc_hc .logo-box img, #ne_logo_img, #ic_logo_img, #rm_logo, #doc_hc_ped .logo-box img, #doc_hc_rn .logo-box img, #doc_consent .logo-box img, #rx_logo_img, #doc_receta .logo-box img, .print-running-header img { height: ' + logoH + 'px !important; max-height: ' + (logoH + 6) + 'px !important; max-width: 380px !important; object-fit: contain !important; }' +
      '@media print { @page { margin: ' + pageMarginCss + '; } }';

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
        img.style.height = logoH + 'px';
        img.style.maxHeight = (logoH + 12) + 'px';
        img.style.maxWidth = '380px';
        img.style.objectFit = 'contain';
      });
    });
  }

  function broadcastUpdate(institutions, activeId) {
    if (!channel || _isHandlingBroadcast) return;
    try {
      channel.postMessage({
        type: 'ACHE_SWIFT_INSTITUTION_UPDATED',
        institutions: institutions,
        activeId: activeId,
        timestamp: Date.now(),
      });
    } catch (e) {}
  }

  function syncBootBrandingCache(inst) {
    if (!inst) return;
    try {
      var cid = inst.id || 'mediswift-general';
      var rawTag = String(inst.tagline || '').trim();
      if (/^expediente\s+cl[ií]nico\s+oficial$/i.test(rawTag)) rawTag = '';
      var payload = {
        clinicId: cid,
        tenantId: cid,
        hospitalName: inst.name || 'MediSwift Clinical Platform',
        hospitalSubtitle: rawTag,
        tagline: rawTag,
        phone: inst.phone || '',
        address: inst.address || '',
        logoLight: inst.logoUrl || (isFlagshipClinicId(cid) ? './logo-mediswift.png' : ''),
        logoDark: inst.logoUrl || (isFlagshipClinicId(cid) ? './logo-mediswift.png' : ''),
        primaryColor: inst.accentColor || '#1F4E79',
        updatedAt: Date.now()
      };
      localStorage.setItem('mediswift_boot_branding_v1:' + cid, JSON.stringify(payload));
      localStorage.setItem('mediswift_boot_branding_v1', JSON.stringify(payload));
    } catch (e) {}
  }

  function applyInstitutionToDOM(inst, applyTemplate) {
    if (!inst) return;
    var logo = inst.logoUrl || (isFlagshipClinicId(inst.id) ? './logo-mediswift.png' : '');
    var name = inst.name || 'MediSwift Clinical Platform';
    var address = String(inst.address || '').replace(/^(?:direcci[oó]n|domicilio)\s*:\s*/i, '').trim();
    var phone = String(inst.phone || '').trim();
    var phonePart = phone ? (/^tel\.?\b/i.test(phone) ? phone : ('Tel. ' + phone)) : '';
    var tagline = String(inst.tagline || '').trim();
    if (/^expediente\s+cl[ií]nico\s+oficial$/i.test(tagline)) tagline = '';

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
          img.src = logo;
          img.alt = 'Logo ' + name;
          img.style.opacity = '1';
          img.style.display = '';
        } else {
          img.removeAttribute('src');
          img.alt = '';
          img.style.opacity = '0';
          img.style.display = 'none';
        }
      });
    });
    var fullSub = name + (tagline ? (' — ' + tagline) : '');
    document.querySelectorAll('.doc-panel .header .header-sub').forEach(function (subEl) {
      subEl.textContent = fullSub;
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

    var estabInputs = document.querySelectorAll('[name="med_estab"]');
    estabInputs.forEach(function (inp) { inp.value = name; });
    var domInputs = document.querySelectorAll('[name="med_dom"]');
    domInputs.forEach(function (inp) { inp.value = address; });
    var cluesInputs = document.querySelectorAll('[name="med_clues"]');
    cluesInputs.forEach(function (inp) { inp.value = String(inst.clues || '').trim(); });

    document.querySelectorAll('.doc-footer-static').forEach(function (foot) {
      foot.innerHTML =
        '<div style="font-size:10.5px;font-weight:800;color:#0f172a;text-transform:uppercase;letter-spacing:0.3px;">' + escapeHtml(name.toUpperCase()) + '</div>' +
        (tagline ? '<div style="font-size:9.5px;font-weight:700;color:#0f172a;margin-top:1px;">' + escapeHtml(tagline) + '</div>' : '') +
        (contactLine ? '<div style="font-size:8.5px;color:#64748b;margin-top:3px;">' + escapeHtml(contactLine) + '</div>' : '');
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

    syncBootBrandingCache(inst);
    applyFormatSettingsToDOM();
  }

  function escapeHtml(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function startNewInstitutionFlow() {
    isCreatingNewInstitution = true;
    openFormatModal('logo');
    var delBtn = document.getElementById('ache_hub_btn_del_inst');
    if (delBtn) delBtn.style.display = 'none';
    var idsToClear = [
      'ache_hub_inst_name',
      'ache_hub_logo_url',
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
          '<button type="button" id="ache_btn_toggle_rail" onclick="if(typeof toggleLeftRail===\'function\')toggleLeftRail();" style="padding:4px 8px;border-radius:6px;border:1px solid #cbd5e1;background:#f8fafc;color:#334155;font-size:11px;font-weight:700;cursor:pointer;" title="Mostrar u ocultar panel lateral"><svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" style="vertical-align:-2px;margin-right:4px;"><line x1="3" y1="6" x2="21" y2="6"></line><line x1="3" y1="12" x2="21" y2="12"></line><line x1="3" y1="18" x2="21" y2="18"></line></svg>Panel</button>' +
          '<span style="font-size:11px;font-weight:800;color:#475569;text-transform:uppercase;letter-spacing:0.3px;">Clínica:</span>' +
          '<select id="ache_inst_select" aria-label="Elegir clínica activa" style="padding:4px 10px;border:1px solid #cbd5e1;border-radius:6px;font-size:12px;font-weight:700;color:#0f172a;background:#f8fafc;cursor:pointer;max-width:270px;"></select>' +
          '<span id="ache_inst_tpl_badge" style="font-size:10px;font-weight:700;padding:2px 7px;border-radius:999px;background:#f1f5f9;color:#334155;border:1px solid #e2e8f0;font-family:monospace;"></span>' +
          '</div>' +
          '<div style="display:flex;align-items:center;gap:6px;">' +
          '<button type="button" id="ache_btn_open_format_hub" style="display:inline-flex;align-items:center;gap:6px;padding:5px 12px;border-radius:7px;border:none;background:#0B2F64;color:#ffffff;font-size:11.5px;font-weight:700;cursor:pointer;">' +
          '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="4" y1="21" x2="4" y2="14"></line><line x1="4" y1="10" x2="4" y2="3"></line><line x1="12" y1="21" x2="12" y2="12"></line><line x1="12" y1="8" x2="12" y2="3"></line><line x1="20" y1="21" x2="20" y2="16"></line><line x1="20" y1="12" x2="20" y2="3"></line><line x1="1" y1="14" x2="7" y2="14"></line><line x1="9" y1="8" x2="15" y2="8"></line><line x1="17" y1="16" x2="23" y2="16"></line></svg>' +
          '<span>Formato y Membrete</span>' +
          '</button>' +
          '</div>';
        printArea.parentNode.insertBefore(bar, printArea);

        var sel = document.getElementById('ache_inst_select');
        if (sel) {
          sel.addEventListener('change', function () {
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

    // 2. Selector rápido en el Rail Izquierdo
    var lrDoc = document.getElementById('lr_menu_documento');
    if (lrDoc && !document.getElementById('lr_sel_institucion')) {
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
      modalBackdrop.style.cssText = 'z-index:500;align-items:center;justify-content:center;';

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
        '<label for="ache_hub_logo_url" style="font-size:11.5px;font-weight:700;color:#1e293b;">Logotipo Transparente (PNG / SVG / URL)</label>' +
        '<div style="display:flex;gap:6px;">' +
        '<button type="button" id="ache_hub_paste_btn" style="padding:3px 8px;border-radius:5px;border:1px solid #bae6fd;background:#e0f2fe;color:#0369a1;font-size:11px;font-weight:700;cursor:pointer;">Pegar portapapeles</button>' +
        '<label for="ache_hub_file_in" style="padding:3px 8px;border-radius:5px;border:1px solid #cbd5e1;background:#f1f5f9;color:#334155;font-size:11px;font-weight:700;cursor:pointer;">Subir imagen<input type="file" id="ache_hub_file_in" accept="image/*" style="display:none;"></label>' +
        '</div>' +
        '</div>' +
        '<input type="text" id="ache_hub_logo_url" placeholder="" style="width:100%;padding:7px 10px;border:1px solid #cbd5e1;border-radius:6px;font-size:11.5px;font-family:monospace;box-sizing:border-box;">' +
        '</div>' +

        '<div style="background:#f8fafc;border:1px solid #cbd5e1;border-radius:10px;padding:12px;margin-bottom:12px;">' +
        '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:6px;">' +
        '<label for="ache_hub_logo_slider" style="font-size:12px;font-weight:700;color:#0f172a;">Altura del Logotipo en Hoja Clínica</label>' +
        '<span id="ache_hub_logo_size_badge" style="font-size:11.5px;font-weight:800;color:#0284c7;background:#e0f2fe;padding:2px 9px;border-radius:6px;font-family:monospace;">52 px</span>' +
        '</div>' +
        '<input type="range" id="ache_hub_logo_slider" min="36" max="84" step="2" value="52" style="width:100%;cursor:pointer;accent-color:#0284c7;">' +
        '<div style="display:flex;justify-content:space-between;align-items:center;margin-top:6px;">' +
        '<span style="font-size:10px;color:#64748b;">36 px</span>' +
        '<div style="display:flex;gap:6px;">' +
        '<button type="button" class="btn-ui muted" onclick="window.AcheFormatManager.setLogoSizePreset(44)" style="font-size:10.5px;padding:2px 8px;">44 px</button>' +
        '<button type="button" class="btn-ui muted" onclick="window.AcheFormatManager.setLogoSizePreset(52)" style="font-size:10.5px;padding:2px 8px;font-weight:800;color:#0284c7;">52 px (Oficial)</button>' +
        '<button type="button" class="btn-ui muted" onclick="window.AcheFormatManager.setLogoSizePreset(64)" style="font-size:10.5px;padding:2px 8px;">64 px</button>' +
        '</div>' +
        '<span style="font-size:10px;color:#64748b;">84 px</span>' +
        '</div>' +
        '</div>' +

        '<div style="border:1px solid #cbd5e1;border-radius:10px;padding:10px 12px;background:#ffffff;">' +
        '<div style="font-size:10px;font-weight:800;color:#64748b;text-transform:uppercase;margin-bottom:6px;">Vista Previa del Encabezado</div>' +
        '<div id="ache_hub_pv_container" style="display:flex;justify-content:center;align-items:center;min-height:56px;border:1px dashed #e2e8f0;border-radius:8px;padding:8px;background:#ffffff;">' +
        '<img id="ache_hub_pv_img" src="' + (activeInst.logoUrl || (isFlagshipClinicId(activeInst.id) ? './logo-mediswift.png' : 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7')) + '" alt="Vista previa de logo" style="height:52px;max-height:60px;max-width:360px;object-fit:contain;background:transparent;">' +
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
        '<div class="density-card" data-density="compact" onclick="window.AcheFormatManager.setDensityPreset(\'compact\')" style="border:1px solid #cbd5e1;border-radius:8px;padding:12px;cursor:pointer;background:#fff;text-align:center;">' +
        '<strong style="font-size:12px;color:#0f172a;display:block;margin-bottom:4px;">Compacto</strong>' +
        '<span style="font-size:10.5px;color:#64748b;">Máximo contenido por página impresa.</span>' +
        '</div>' +
        '<div class="density-card active" data-density="standard" onclick="window.AcheFormatManager.setDensityPreset(\'standard\')" style="border:2px solid #0284c7;border-radius:8px;padding:12px;cursor:pointer;background:#e0f2fe;text-align:center;">' +
        '<strong style="font-size:12px;color:#0369a1;display:block;margin-bottom:4px;">Estándar (Recomendado)</strong>' +
        '<span style="font-size:10.5px;color:#0369a1;">Balance ideal entre lectura y captura.</span>' +
        '</div>' +
        '<div class="density-card" data-density="spacious" onclick="window.AcheFormatManager.setDensityPreset(\'spacious\')" style="border:1px solid #cbd5e1;border-radius:8px;padding:12px;cursor:pointer;background:#fff;text-align:center;">' +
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

      // Logo URL / Clipboard / Archivo
      var logoInp = document.getElementById('ache_hub_logo_url');
      logoInp.addEventListener('input', function () {
        var pvImg = document.getElementById('ache_hub_pv_img');
        if (pvImg) pvImg.src = this.value || getDefaultLogoSrc();
      });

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

      // Guardar y Aplicar
      document.getElementById('ache_format_save_btn').addEventListener('click', async function () {
        var activeInst = getActiveInstitution();
        var rawName = document.getElementById('ache_hub_inst_name').value.trim();
        var newInstName = rawName || (isCreatingNewInstitution ? 'Nueva Clínica' : (activeInst.name || 'Clínica'));
        var newLogoUrl = cleanImageUrlOrPath(document.getElementById('ache_hub_logo_url').value) || (isCreatingNewInstitution ? '' : (activeInst.logoUrl || (isFlagshipClinicId(activeInst.id) ? './logo-mediswift.png' : '')));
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

        var foundIdx = list.findIndex(function (x) { return x.id === targetId; });
        var existingData = foundIdx >= 0 ? list[foundIdx] : {};
        var updatedInst = Object.assign({}, existingData, {
          id: targetId,
          name: newInstName,
          logoUrl: newLogoUrl,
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

        try {
          localStorage.setItem(STORAGE_KEY_LIST, JSON.stringify(list));
          localStorage.setItem(STORAGE_KEY_ACTIVE, targetId);
          sessionStorage.setItem('ache_swift_session_clinic_id', targetId);
        } catch (e) {}

        await idbSet('institutions', list);
        await idbSet('active_institution_id', targetId);
        saveToCloudCustomizations({
          institutions: list,
          deletedInstitutionIds: getDeletedIds(),
          lastUpdatedInstitutionId: targetId
        });
        broadcastUpdate(list, targetId);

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
        };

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

    var delBtn = document.getElementById('ache_hub_btn_del_inst');
    if (delBtn) {
      var allInsts = getInstitutions();
      var canDelete = !isCreatingNewInstitution && inst.id !== 'mediswift-general' && inst.id !== 'mediswift-flagship' && allInsts.length > 1;
      delBtn.style.display = canDelete ? 'inline-block' : 'none';
    }

    var logoSlider = document.getElementById('ache_hub_logo_slider');
    logoSlider.value = format.logoHeight || 98;
    document.getElementById('ache_hub_logo_size_badge').textContent = logoSlider.value + ' px';

    var pvImg = document.getElementById('ache_hub_pv_img');
    if (pvImg) {
      pvImg.src = inst.logoUrl || getDefaultLogoSrc();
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
      '<button type="button" id="ache_rt_bullet" title="Lista con viñetas" style="background:transparent;border:none;color:#fff;padding:4px 6px;border-radius:4px;cursor:pointer;display:inline-flex;align-items:center;">' +
      '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><line x1="8" y1="6" x2="21" y2="6"></line><line x1="8" y1="12" x2="21" y2="12"></line><line x1="8" y1="18" x2="21" y2="18"></line><circle cx="4" cy="6" r="1.5" fill="currentColor"></circle><circle cx="4" cy="12" r="1.5" fill="currentColor"></circle><circle cx="4" cy="18" r="1.5" fill="currentColor"></circle></svg>' +
      '</button>' +
      '<button type="button" id="ache_rt_num" title="Lista numerada" style="background:transparent;border:none;color:#fff;padding:4px 6px;border-radius:4px;cursor:pointer;display:inline-flex;align-items:center;">' +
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

    document.addEventListener('keydown', function (ev) {
      if ((ev.ctrlKey || ev.metaKey) && (ev.key === 'b' || ev.key === 'B')) {
        var act = document.activeElement;
        if (act && (act.tagName === 'TEXTAREA' || act.tagName === 'INPUT')) {
          ev.preventDefault();
          activeEl = act;
          wrapSelectionInActive('**');
        }
      } else if ((ev.ctrlKey || ev.metaKey) && (ev.key === 'i' || ev.key === 'I')) {
        var act2 = document.activeElement;
        if (act2 && (act2.tagName === 'TEXTAREA' || act2.tagName === 'INPUT')) {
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
        if (!act || (act.tagName !== 'TEXTAREA' && act.tagName !== 'INPUT')) {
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

    document.addEventListener('mouseup', scheduleSelectionCheck);
    document.addEventListener('keyup', scheduleSelectionCheck);
  }

  function setActiveInstitutionById(id, applyTemplate) {
    var prevInst = getActiveInstitution();
    var prevId = prevInst ? prevInst.id : null;
    var list = getInstitutions();
    var found = list.find(function (x) { return x.id === id; }) || list[0];
    if (!found) return;
    if (prevId && prevId !== found.id && typeof window.flushAutoguardado === 'function') {
      try { window.flushAutoguardado(); } catch (eFlush) {}
    }
    try {
      sessionStorage.setItem('ache_swift_session_clinic_id', found.id);
      localStorage.setItem(STORAGE_KEY_ACTIVE, found.id);
    } catch (e) {}
    idbSet('active_institution_id', found.id);
    var instFmt = getFormatSettings(found.id);
    applyFormatSettingsToDOM(instFmt);
    saveToCloudCustomizations({ lastUpdatedInstitutionId: found.id });
    broadcastUpdate(list, found.id);
    refreshUI(applyTemplate);
    if (prevId !== found.id && typeof window.onAcheClinicSessionSwitched === 'function') {
      try { window.onAcheClinicSessionSwitched(found.id, prevId); } catch (eSwitch) {
        console.warn('[Ache-Swift Session Switch]', eSwitch);
      }
    }
    // Re-aplicar después del switch para garantizar que ningún limpiado de formulario pise med_estab o med_dom
    applyInstitutionToDOM(found, false);
    if (typeof window.toast === 'function') {
      window.toast('Sesión clínica activa: ' + found.name);
    }
  }

  function refreshUI(applyTemplate) {
    injectBarAndModal();
    var list = getInstitutions();
    var active = getActiveInstitution();

    var optionsHtml = '';
    list.forEach(function (inst) {
      var selAttr = inst.id === active.id ? ' selected' : '';
      optionsHtml +=
        '<option value="' +
        escapeHtml(inst.id) +
        '"' +
        selAttr +
        '>' +
        escapeHtml(inst.name) +
        (inst.templateId ? ' [' + escapeHtml(inst.templateId) + ']' : '') +
        '</option>';
    });
    optionsHtml += '<option value="__new__">+ Registrar nueva clínica u hospital…</option>';

    ['ache_inst_select', 'lr_sel_institucion', 'cfg_inst_select'].forEach(function (selId) {
      var el = document.getElementById(selId);
      if (el) el.innerHTML = optionsHtml;
    });

    var badge = document.getElementById('ache_inst_tpl_badge');
    if (badge) {
      badge.textContent = (active.templateId || 'hc').toUpperCase();
    }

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

  var _isRehydrating = false;
  var _cloudUnsubs = [];
  function rehydrateCustomizations() {
    if (_isRehydrating) return;
    _isRehydrating = true;

    var activeCid = typeof window.getAcheClinicContext === 'function' ? window.getAcheClinicContext().clinicId : 'mediswift-flagship';
    Promise.all([
      idbGet('format_settings:' + activeCid).then(function (r) { return r || idbGet('format_settings'); }),
      idbGet('institutions'),
      idbGet('active_institution_id'),
      idbGet('deleted_institution_ids')
    ]).then(function (results) {
      var idbFormat = results[0];
      var idbList = results[1];
      var idbActive = results[2];
      var idbDeleted = results[3];

      if (Array.isArray(idbDeleted) && idbDeleted.length && !localStorage.getItem(STORAGE_KEY_DELETED)) {
        try { localStorage.setItem(STORAGE_KEY_DELETED, JSON.stringify(idbDeleted)); } catch (e) {}
      }

      var localFormatRaw = localStorage.getItem(getFormatStorageKey());
      var localListRaw = localStorage.getItem(STORAGE_KEY_LIST);
      var localActive = localStorage.getItem(STORAGE_KEY_ACTIVE);

      var needsRefresh = false;

      if (!localFormatRaw && idbFormat) {
        try { localStorage.setItem(getFormatStorageKey(), JSON.stringify(idbFormat)); } catch (e) {}
        applyFormatSettingsToDOM(idbFormat);
        needsRefresh = true;
      }
      if (!localListRaw && Array.isArray(idbList) && idbList.length) {
        try { localStorage.setItem(STORAGE_KEY_LIST, JSON.stringify(idbList)); } catch (e) {}
        needsRefresh = true;
      }
      if (!localActive && idbActive) {
        try { localStorage.setItem(STORAGE_KEY_ACTIVE, String(idbActive)); } catch (e) {}
        needsRefresh = true;
      }

      if (localFormatRaw && !idbFormat) {
        try { idbSet('format_settings:' + activeCid, JSON.parse(localFormatRaw)); } catch (e) {}
      }
      if (localListRaw && !idbList) {
        try { idbSet('institutions', JSON.parse(localListRaw)); } catch (e) {}
      }
      if (localActive && !idbActive) {
        idbSet('active_institution_id', localActive);
      }

      if (needsRefresh) refreshUI(false);
    }).catch(function (e) {
      console.warn('[Ache-Swift IDB rehydrate]', e);
    });

    function attachCloudSync() {
      // Evitar fuga de memoria: limpiar suscripciones previas antes de re-suscribir
      while (_cloudUnsubs.length) {
        var unsub = _cloudUnsubs.pop();
        if (typeof unsub === 'function') {
          try { unsub(); } catch (e) {}
        }
      }

      function subscribeCustomizationsOnDb(fb) {
        if (!fb || !fb.db || !fb.mods) return;
        try {
          var docRef = fb.mods.doc(fb.db, 'settings', 'hospital_customizations');
          fb.mods.getDoc(docRef).then(function (snap) {
            if (snap && snap.exists()) {
              applyCloudCustomizations(snap.data());
            }
          }).catch(function () {});

          var u1 = fb.mods.onSnapshot(docRef, function (snap) {
            if (snap && snap.exists()) {
              applyCloudCustomizations(snap.data());
            }
          }, function () {});
          if (typeof u1 === 'function') _cloudUnsubs.push(u1);
        } catch (e) {}

        // Sincronizar también con la flota de clínicas de MediSwift (settings/tenant_fleet_registry)
        try {
          var fleetRef = fb.mods.doc(fb.db, 'settings', 'tenant_fleet_registry');
          fb.mods.getDoc(fleetRef).then(function (snap) {
            if (snap && snap.exists()) {
              applyCloudTenantFleet(snap.data());
            }
          }).catch(function () {});

          var u2 = fb.mods.onSnapshot(fleetRef, function (snap) {
            if (snap && snap.exists()) {
              applyCloudTenantFleet(snap.data());
            }
          }, function () {});
          if (typeof u2 === 'function') _cloudUnsubs.push(u2);
        } catch (e) {}
      }

      if (typeof window.ensureFirebase === 'function') {
        window.ensureFirebase().then(subscribeCustomizationsOnDb).catch(function () {});
      }
      if (typeof window.ensureMediSwiftBridge === 'function') {
        window.ensureMediSwiftBridge().then(subscribeCustomizationsOnDb).catch(function () {});
      }
    }

    if (document.readyState === 'complete') {
      attachCloudSync();
    } else {
      window.addEventListener('load', attachCloudSync, { once: true });
    }
  }

  function deleteInstitution(id) {
    if (!id || id === 'mediswift-general' || id === 'mediswift-flagship') {
      if (typeof window.toast === 'function') {
        window.toast('No se puede eliminar la institución principal del sistema.');
      }
      return false;
    }
    var list = getInstitutions();
    if (list.length <= 1) return false;
    markDeletedId(id);
    var filtered = list.filter(function (x) { return x.id !== id; });
    var active = getActiveInstitution();
    var nextActiveId = active.id === id ? filtered[0].id : active.id;

    try {
      localStorage.setItem(STORAGE_KEY_LIST, JSON.stringify(filtered));
      localStorage.setItem(STORAGE_KEY_ACTIVE, nextActiveId);
      sessionStorage.setItem('ache_swift_session_clinic_id', nextActiveId);
    } catch (e) {}

    idbSet('institutions', filtered);
    idbSet('active_institution_id', nextActiveId);
    saveToCloudCustomizations({
      institutions: filtered,
      deletedInstitutionIds: getDeletedIds(),
      activeId: nextActiveId
    });

    // También eliminar del tenant_fleet_registry en Cloud Firestore
    try {
      if (typeof window.ensureFirebase === 'function') {
        window.ensureFirebase().then(function (fb) {
          if (!fb || !fb.db || !fb.mods) return;
          var fleetRef = fb.mods.doc(fb.db, 'settings', 'tenant_fleet_registry');
          fb.mods.getDoc(fleetRef).then(function (snap) {
            if (snap && snap.exists() && Array.isArray(snap.data().registry)) {
              var tId = id === 'mediswift-general' ? 'mediswift-flagship' : id;
              var nextRegistry = snap.data().registry.filter(function (t) { return t.id !== tId; });
              fb.mods.setDoc(fleetRef, {
                registry: nextRegistry,
                updatedAt: new Date().toISOString()
              }, { merge: true }).catch(function () {});
            }
          }).catch(function () {});
        }).catch(function () {});
      }
    } catch (e) {}

    broadcastUpdate(filtered, nextActiveId);
    refreshUI(false);
    return true;
  }

  function applyCloudTenantFleet(data) {
    if (!data || !Array.isArray(data.registry) || !data.registry.length) return;
    var deleted = getDeletedIds();
    var currentList = getInstitutions();
    var addedNew = [];

    // Solo incorporar clínicas nuevas desde tenant_fleet_registry que no existan aún localmente;
    // JAMÁS pisar ni alterar los nombres, logotipos, domicilios o plantillas de instituciones ya guardadas.
    data.registry.forEach(function (t) {
      if (!t || !t.id) return;
      var instId = (t.id === 'mediswift-flagship') ? 'mediswift-general' : t.id;
      if (deleted.indexOf(instId) !== -1 || deleted.indexOf(t.id) !== -1) return;
      var exists = currentList.some(function (x) { return x.id === instId; });
      if (exists) return;

      addedNew.push({
        id: instId,
        name: t.name || 'Institución Médica',
        logoUrl: t.logoUrl || (isFlagshipClinicId(instId) ? './logo-mediswift.png' : ''),
        templateId: 'hc',
        address: t.address || '',
        phone: t.phone || '',
        tagline: t.tagline || '',
        clues: t.clues || '',
        oid: t.oid || '',
        licenciaSanitaria: t.licenciaSanitaria || '',
        responsableSanitario: t.responsableSanitario || '',
        cedulaResponsable: t.cedulaResponsable || '',
        rfc: t.rfc || '',
        emailContacto: t.emailContacto || '',
        fontFamily: (t.theme && t.theme.fontFamily) || 'Inter',
        accentColor: (t.theme && t.theme.primary) || '#0B2F64',
        updatedAt: t.updatedAt || '2020-01-01T00:00:00.000Z'
      });
    });

    if (addedNew.length > 0) {
      applyCloudCustomizations({ institutions: currentList.concat(addedNew) });
    }
  }

  function applyCloudCustomizations(data) {
    if (!data) return;
    var modalBackdrop = document.getElementById('ache_format_modal_backdrop');
    var isModalOpen = modalBackdrop && modalBackdrop.classList.contains('show');

    if (Array.isArray(data.deletedInstitutionIds)) {
      data.deletedInstitutionIds.forEach(function (delId) {
        if (delId) markDeletedId(String(delId));
      });
    }
    var deleted = getDeletedIds();

    var changed = false;
    var activeInst = getActiveInstitution();
    var activeInstId = (activeInst && activeInst.id) || 'mediswift-general';
    var activeCid = typeof window.getAcheClinicContext === 'function' ? window.getAcheClinicContext().clinicId : 'mediswift-flagship';
    var incomingFormat = data['formatSettings_' + activeInstId] || data['formatSettings_' + activeCid];
    if (incomingFormat && typeof incomingFormat === 'object' && !isModalOpen) {
      var currentFormat = getFormatSettings(activeInstId);
      var cloudFormatTime = incomingFormat.updatedAt ? new Date(incomingFormat.updatedAt).getTime() : 0;
      var currentFormatTime = currentFormat.updatedAt ? new Date(currentFormat.updatedAt).getTime() : 0;
      if (cloudFormatTime > currentFormatTime && JSON.stringify(currentFormat) !== JSON.stringify(incomingFormat)) {
        var mergedFormat = Object.assign({}, currentFormat, incomingFormat);
        try { localStorage.setItem(getFormatStorageKey(activeInstId), JSON.stringify(mergedFormat)); } catch (e) {}
        idbSet('format_settings:' + activeInstId, mergedFormat);
        applyFormatSettingsToDOM(mergedFormat);
        changed = true;
      }
    }
    if (Array.isArray(data.institutions) && data.institutions.length && !isModalOpen) {
      var sanitizedCloud = data.institutions
        .filter(function (inst) { return inst && inst.id && deleted.indexOf(inst.id) === -1; })
        .map(function (inst) {
          var copy = sanitizeInstFields(inst);
          if (!copy.logoUrl && isFlagshipClinicId(copy.id)) {
            copy.logoUrl = './logo-mediswift.png';
          }
          return copy;
        });
      var currentList = getInstitutions();
      var merged = currentList.map(function (local) {
        var cloud = sanitizedCloud.find(function (c) { return c.id === local.id; });
        if (!cloud) return local;
        var cloudTime = cloud.updatedAt ? new Date(cloud.updatedAt).getTime() : 0;
        var localTime = local.updatedAt ? new Date(local.updatedAt).getTime() : 0;
        var winner = localTime >= cloudTime ? Object.assign({}, cloud, local) : Object.assign({}, local, cloud);
        // Preservar siempre el logotipo, dirección, teléfono y nombre si el ganador venía vacío
        if (!winner.logoUrl && (local.logoUrl || cloud.logoUrl)) winner.logoUrl = local.logoUrl || cloud.logoUrl;
        if (!winner.address && (local.address || cloud.address)) winner.address = local.address || cloud.address;
        if (!winner.phone && (local.phone || cloud.phone)) winner.phone = local.phone || cloud.phone;
        if (!winner.tagline && (local.tagline || cloud.tagline)) winner.tagline = local.tagline || cloud.tagline;
        return winner;
      });
      sanitizedCloud.forEach(function (c) {
        if (!merged.some(function (m) { return m.id === c.id; })) merged.push(c);
      });
      if (JSON.stringify(currentList) !== JSON.stringify(merged)) {
        try { localStorage.setItem(STORAGE_KEY_LIST, JSON.stringify(merged)); } catch (e) {}
        idbSet('institutions', merged);
        changed = true;
      }
    }
    // Aislamiento estricto por sesión clínica: nunca sobreescribir la clínica activa de esta estación
    try { document.documentElement.classList.remove('ache-boot-pending-logo'); } catch (e) {}
    if (changed && !isModalOpen) refreshUI(false);
  }

  window.AcheInstituciones = {
    getInstitutions: getInstitutions,
    getActiveInstitution: getActiveInstitution,
    getActive: getActiveInstitution,
    setActiveInstitutionById: setActiveInstitutionById,
    deleteInstitution: deleteInstitution,
    openModal: function () { openFormatModal('logo'); },
    refreshUI: refreshUI,
    rehydrateCustomizations: rehydrateCustomizations,
  };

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
