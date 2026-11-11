/**
 * Ache-Swift · Centro Unificado de Formato, Maquetación Clínica e Instituciones
 * Sincronizado 1:1 con MediSwift (ache_swift_institutions_v1 / ache_swift_format_settings_v1)
 *
 * Características:
 * 1. Control de tamaño y escala de logotipo institucional (50px a 140px con previsualización en vivo).
 * 2. Ajuste granular de tamaños de letra (títulos de sección, etiquetas de campo y texto de notas).
 * 3. Ajuste de geometría y densidad de recuadros (compacto, estándar, amplio, padding y altura mínima).
 * 4. Modificación de familia tipográfica (Inter, Roboto, Outfit, Arial, Times New Roman).
 * 5. Unificación en pop-up de menús dispersos (aseguradoras, nube, paletas de color, atajos, calidad NOM).
 * 6. Micro-barra flotante contextual de texto enriquecido (negritas, itálicas, viñetas, listas numeradas).
 */
(function () {
  'use strict';

  var STORAGE_KEY_LIST = 'ache_swift_institutions_v1';
  var STORAGE_KEY_ACTIVE = 'ache_swift_active_institution_id';
  var STORAGE_KEY_FORMAT = 'ache_swift_format_settings_v1';
  var CHANNEL_NAME = 'ache_swift_mediswift_bridge';
  var channel = null;
  var isCreatingNewInstitution = false;

  var DEFAULT_FORMAT = {
    logoHeight: 98, // px (50 - 140)
    fontFamily: 'Inter', // 'Inter' | 'Roboto' | 'Outfit' | 'Arial' | 'Times New Roman'
    secTitleSize: 12, // px (10 - 16)
    lblSize: 9, // px (8 - 13)
    valSize: 12.5, // px (10 - 16)
    boxDensity: 'standard', // 'compact' | 'standard' | 'spacious'
    boxPaddingY: 3.5, // px
    boxPaddingX: 6, // px
    boxMinHeight: 28, // px
  };

  // Motor de Persistencia Permanente Multinivel (IndexedDB + Cloud Firestore)
  // Garantiza que los ajustes y personalizaciones sobrevivan al borrado de caché o hard refresh (Ctrl+F5)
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
                    logoUrl: inst.logoUrl || existing.logoUrl || './logo-mediswift.png',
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
            if (data.activeId) {
              try { localStorage.setItem(STORAGE_KEY_ACTIVE, String(data.activeId)); } catch (e) {}
              idbSet('active_institution_id', String(data.activeId));
            }
            refreshUI(false);
          } else if (data.type === 'ACHE_SWIFT_FORMAT_UPDATED') {
            if (data.formatSettings) {
              try { localStorage.setItem(STORAGE_KEY_FORMAT, JSON.stringify(data.formatSettings)); } catch (e) {}
              idbSet('format_settings', data.formatSettings);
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

  function isLegacyMedicaCiudadLogo(url) {
    return false;
  }

  function getDefaultLogoSrc() {
    return './logo-mediswift.png';
  }

  function getDefaults() {
    return [
      {
        id: 'mediswift-general',
        name: 'MediSwift Clinical Platform',
        logoUrl: './logo-mediswift.png',
        templateId: 'hc',
        address: 'Consultorio y Hospital General',
        phone: '',
        tagline: 'Expediente Clínico Oficial',
        clues: 'MSW-CORP-001',
        licenciaSanitaria: '26-AM-01-001-0002',
        responsableSanitario: 'Responsable Sanitario',
        cedulaResponsable: '',
        rfc: 'MSW230101ABC',
        oid: '2.16.840.1.113883.3.215.100',
        accentColor: '#0B2F64',
        paperMargin: 'normal',
        topMarginMm: 0,
      },
    ];
  }

  function getInstitutions() {
    try {
      var raw = localStorage.getItem(STORAGE_KEY_LIST);
      if (raw) {
        var parsed = JSON.parse(raw);
        if (Array.isArray(parsed) && parsed.length > 0) {
          return parsed;
        }
      }
    } catch (e) {}
    var defs = getDefaults();
    try { localStorage.setItem(STORAGE_KEY_LIST, JSON.stringify(defs)); } catch (e) {}
    return defs;
  }

  function getActiveInstitution() {
    var list = getInstitutions();
    var activeId = null;
    try {
      activeId = localStorage.getItem(STORAGE_KEY_ACTIVE);
    } catch (e) {}
    if (activeId) {
      var found = list.find(function (x) { return x.id === activeId; });
      if (found) return found;
    }
    return list[0];
  }

  function getFormatSettings() {
    try {
      var raw = localStorage.getItem(STORAGE_KEY_FORMAT);
      if (raw) {
        var parsed = JSON.parse(raw);
        if (parsed && typeof parsed === 'object') {
          return Object.assign({}, DEFAULT_FORMAT, parsed);
        }
      }
    } catch (e) {}
    return Object.assign({}, DEFAULT_FORMAT);
  }

  function saveFormatSettings(settings, shouldBroadcast) {
    var merged = Object.assign({}, DEFAULT_FORMAT, settings, { updatedAt: new Date().toISOString() });
    try {
      localStorage.setItem(STORAGE_KEY_FORMAT, JSON.stringify(merged));
    } catch (e) {}
    idbSet('format_settings', merged);
    saveToCloudCustomizations({ formatSettings: merged });
    applyFormatSettingsToDOM(merged);
    if (shouldBroadcast && channel) {
      try {
        channel.postMessage({
          type: 'ACHE_SWIFT_FORMAT_UPDATED',
          formatSettings: merged,
          timestamp: Date.now(),
        });
      } catch (e) {}
    }
    return merged;
  }

  var FONT_CATALOG = [
    // Sans-Serif Modernas (Alta Legibilidad en Pantallas Médicas y Tabletas)
    { id: 'Inter', name: 'Inter', cat: 'Moderna y Neutra', css: "'Inter', system-ui, -apple-system, sans-serif" },
    { id: 'Outfit', name: 'Outfit', cat: 'Médica y Geométrica', css: "'Outfit', 'Inter', system-ui, sans-serif" },
    { id: 'Roboto', name: 'Roboto', cat: 'Clínica Universal', css: "'Roboto', 'Segoe UI', system-ui, sans-serif" },
    { id: 'Montserrat', name: 'Montserrat', cat: 'Elegante y Limpia', css: "'Montserrat', sans-serif" },
    { id: 'Open Sans', name: 'Open Sans', cat: 'Humanista y Balanceada', css: "'Open Sans', sans-serif" },
    { id: 'Lato', name: 'Lato', cat: 'Cálida y Corporativa', css: "'Lato', sans-serif" },
    { id: 'Poppins', name: 'Poppins', cat: 'Contemporánea y Clara', css: "'Poppins', sans-serif" },
    { id: 'Arial', name: 'Arial', cat: 'Universal del Sistema', css: "Arial, Helvetica, sans-serif" },

    // Serif Clásicas (Tradicional, Dictámenes y Notariales)
    { id: 'Times New Roman', name: 'Times New Roman', cat: 'Notarial y Clásica', css: "'Times New Roman', Times, serif" },
    { id: 'Merriweather', name: 'Merriweather', cat: 'Serif de Impresión', css: "'Merriweather', Georgia, serif" },
    { id: 'Playfair Display', name: 'Playfair Display', cat: 'Distinción y Certificados', css: "'Playfair Display', Georgia, serif" },

    // Técnicas / Monospace (Recetas y Telemetría)
    { id: 'Courier Prime', name: 'Courier Prime', cat: 'Receta y Máquina', css: "'Courier Prime', Courier, monospace" },
    { id: 'Roboto Mono', name: 'Roboto Mono', cat: 'Técnica y Laboratorio', css: "'Roboto Mono', monospace" }
  ];

  function ensureGoogleFontsLoaded() {
    if (typeof document === 'undefined') return;
    var id = 'ache_google_fonts_bundle';
    if (document.getElementById(id)) return;
    var link = document.createElement('link');
    link.id = id;
    link.rel = 'stylesheet';
    link.href = 'https://fonts.googleapis.com/css2?family=Courier+Prime:ital,wght@0,400;0,700;1,400&family=Inter:wght@400;500;600;700;800&family=Lato:wght@400;700&family=Merriweather:ital,wght@0,400;0,700;1,400&family=Montserrat:wght@400;500;600;700&family=Open+Sans:wght@400;600;700&family=Outfit:wght@400;500;600;700&family=Playfair+Display:ital,wght@0,600;0,700;1,600&family=Poppins:wght@400;500;600;700&family=Roboto+Mono:wght@400;500;700&family=Roboto:wght@400;500;700&display=swap';
    document.head.appendChild(link);
  }

  function getFontFamilyCSS(name) {
    var found = FONT_CATALOG.find(function (f) { return f.id === name; });
    if (found) return found.css;
    return "'Inter', system-ui, -apple-system, sans-serif";
  }

  function applyFormatSettingsToDOM(settings) {
    if (!settings) settings = getFormatSettings();
    ensureGoogleFontsLoaded();
    var root = document.documentElement;
    var logoH = Number(settings.logoHeight) || 98;
    var fontCss = getFontFamilyCSS(settings.fontFamily);
    var secSize = Number(settings.secTitleSize) || 12;
    var lblSize = Number(settings.lblSize) || 9;
    var valSize = Number(settings.valSize) || 12.5;
    var padY = Number(settings.boxPaddingY) || 3.5;
    var padX = Number(settings.boxPaddingX) || 6;
    var minH = Number(settings.boxMinHeight) || 28;

    root.style.setProperty('--as-logo-height', logoH + 'px');
    root.style.setProperty('--as-font-family', fontCss);
    root.style.setProperty('--as-sec-title-size', secSize + 'px');
    root.style.setProperty('--as-lbl-size', lblSize + 'px');
    root.style.setProperty('--as-val-size', valSize + 'px');
    root.style.setProperty('--as-box-padding-y', padY + 'px');
    root.style.setProperty('--as-box-padding-x', padX + 'px');
    root.style.setProperty('--as-box-min-height', minH + 'px');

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
      '.header .logo-box img, #doc_hc .logo-box img, #ne_logo_img, #ic_logo_img, #rm_logo, #doc_hc_ped .logo-box img, #doc_hc_rn .logo-box img, #doc_consent .logo-box img, #rx_logo_img, #doc_receta .logo-box img, .print-running-header img { height: ' + logoH + 'px !important; max-height: ' + (logoH + 12) + 'px !important; max-width: 380px !important; object-fit: contain !important; }';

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

  function applyInstitutionToDOM(inst, applyTemplate) {
    if (!inst) return;
    var logo = inst.logoUrl || './logo-mediswift.png';
    var name = inst.name || 'MediSwift Clinical Platform';
    var address = inst.address || '';
    var phone = inst.phone || '';

    var logoSelectors = [
      '.print-running-header img',
      '#doc_hc .logo-box img',
      '#ne_logo_img',
      '#ic_logo_img',
      '#rm_logo',
      '#doc_hc_ped .logo-box img',
      '#doc_hc_rn .logo-box img',
      '#doc_consent .logo-box img',
    ];
    logoSelectors.forEach(function (sel) {
      document.querySelectorAll(sel).forEach(function (img) {
        img.src = logo;
        img.alt = 'Logo ' + name;
      });
    });

    var runFooter = document.querySelector('.print-running-footer');
    if (runFooter) {
      var addrLine = [address, phone].filter(Boolean).join(' · ');
      runFooter.innerHTML =
        '<strong>' +
        escapeHtml(name) +
        '</strong><br>' +
        (addrLine ? escapeHtml(addrLine) + '<br>' : '') +
        'Confidencial · Expediente Clínico';
    }

    var estabInputs = document.querySelectorAll('[name="med_estab"]');
    estabInputs.forEach(function (inp) { inp.value = name; });
    var domInputs = document.querySelectorAll('[name="med_dom"]');
    domInputs.forEach(function (inp) { if (address) inp.value = address; });

    document.querySelectorAll('.doc-footer-static').forEach(function (foot) {
      var addrLine = [address, phone].filter(Boolean).join(' · ');
      foot.innerHTML =
        '<div style="font-weight:700;margin-bottom:2px;">' +
        escapeHtml(name) +
        '</div>' +
        (addrLine ? '<div>' + escapeHtml(addrLine) + '</div>' : '') +
        '<div style="font-size:9px;color:#64748b;margin-top:2px;">Confidencial · Expediente Clínico</div>';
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

    applyFormatSettingsToDOM();
  }

  function escapeHtml(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  // =========================================================================
  // BARRA SUPERIOR Y MODAL UNIFICADO DE FORMATO Y CONFIGURACIÓN
  // =========================================================================

  function injectBarAndModal() {
    // 1. Barra superior unificada
    if (!document.getElementById('ache_inst_bar')) {
      var printArea = document.getElementById('print-area');
      if (printArea && printArea.parentNode) {
        var bar = document.createElement('div');
        bar.id = 'ache_inst_bar';
        bar.className = 'no-print';
        bar.style.cssText =
          'max-width:210mm;margin:0 auto 12px;padding:8px 14px;background:#ffffff;border:1px solid #cbd5e1;border-radius:10px;box-shadow:0 2px 8px rgba(15,23,42,0.06);display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:10px;font-family:Inter,system-ui,sans-serif;position:relative;z-index:20;';
        bar.innerHTML =
          '<div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;min-width:0;">' +
          '<button type="button" id="ache_btn_toggle_rail" onclick="if(typeof toggleLeftRail===\'function\')toggleLeftRail();" style="padding:4px 8px;border-radius:6px;border:1px solid #cbd5e1;background:#f8fafc;color:#334155;font-size:11px;font-weight:700;cursor:pointer;" title="Colapsar o expandir barra lateral izquierda"><svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" style="vertical-align:-2px;margin-right:4px;"><line x1="3" y1="6" x2="21" y2="6"></line><line x1="3" y1="12" x2="21" y2="12"></line><line x1="3" y1="18" x2="21" y2="18"></line></svg>Panel</button>' +
          '<span style="font-size:11.5px;font-weight:800;color:#0f172a;text-transform:uppercase;letter-spacing:0.3px;display:inline-flex;align-items:center;gap:5px;">Hospital / Institución:</span>' +
          '<select id="ache_inst_select" aria-label="Elegir hospital o institución" style="padding:5px 10px;border:1px solid #94a3b8;border-radius:6px;font-size:12px;font-weight:700;color:#0f172a;background:#f8fafc;cursor:pointer;max-width:280px;position:relative;z-index:21;"></select>' +
          '<span id="ache_inst_tpl_badge" style="font-size:10.5px;font-weight:700;padding:2px 8px;border-radius:999px;background:#e0f2fe;color:#0369a1;border:1px solid #bae6fd;font-family:monospace;"></span>' +
          '</div>' +
          '<div style="display:flex;align-items:center;gap:6px;">' +
          '<button type="button" id="ache_btn_open_format_hub" style="display:inline-flex;align-items:center;gap:6px;padding:6px 14px;border-radius:8px;border:none;background:#0B2F64;color:#ffffff;font-size:11.5px;font-weight:700;cursor:pointer;box-shadow:0 1px 3px rgba(0,0,0,0.12);">' +
          '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="4" y1="21" x2="4" y2="14"></line><line x1="4" y1="10" x2="4" y2="3"></line><line x1="12" y1="21" x2="12" y2="12"></line><line x1="12" y1="8" x2="12" y2="3"></line><line x1="20" y1="21" x2="20" y2="16"></line><line x1="20" y1="12" x2="20" y2="3"></line><line x1="1" y1="14" x2="7" y2="14"></line><line x1="9" y1="8" x2="15" y2="8"></line><line x1="17" y1="16" x2="23" y2="16"></line></svg>' +
          '<span>Formato y Configuración</span>' +
          '</button>' +
          '</div>';
        printArea.parentNode.insertBefore(bar, printArea);

        var sel = document.getElementById('ache_inst_select');
        if (sel) {
          sel.addEventListener('change', function () {
            if (this.value === '__new__') {
              isCreatingNewInstitution = true;
              openFormatModal('logo');
              var nInp = document.getElementById('ache_hub_inst_name');
              if (nInp) {
                nInp.value = '';
                nInp.placeholder = 'Nombre del nuevo hospital o cliente...';
                nInp.focus();
              }
              var lInp = document.getElementById('ache_hub_logo_url');
              if (lInp) lInp.value = '';
              var pInp = document.getElementById('ache_hub_inst_phone');
              if (pInp) pInp.value = '';
              var aInp = document.getElementById('ache_hub_inst_addr');
              if (aInp) aInp.value = '';
              var pv = document.getElementById('ache_hub_pv_img');
              if (pv) pv.src = getDefaultLogoSrc();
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
      lbl.textContent = 'Hospital / Institución';

      var lrSel = document.createElement('select');
      lrSel.id = 'lr_sel_institucion';
      lrSel.className = 'lr-tipo-select';
      lrSel.setAttribute('aria-label', 'Hospital o institución de la historia clínica');
      lrSel.addEventListener('change', function () {
        if (this.value === '__new__') {
          openFormatModal('logo');
          refreshUI(false);
          return;
        }
        setActiveInstitutionById(this.value, true);
      });

      lrDoc.appendChild(lbl);
      lrDoc.appendChild(lrSel);
    }

    // 3. Modal Unificado de Formato, Maquetación y Configuración
    if (!document.getElementById('ache_format_modal_backdrop')) {
      var modalBackdrop = document.createElement('div');
      modalBackdrop.id = 'ache_format_modal_backdrop';
      modalBackdrop.className = 'publish-modal-backdrop no-print';
      modalBackdrop.setAttribute('hidden', '');
      modalBackdrop.style.cssText = 'z-index:500;align-items:center;justify-content:center;';
      var chevronRightIco = '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" style="vertical-align:middle;margin-left:4px;" aria-hidden="true"><polyline points="9 18 15 12 9 6"></polyline></svg>';
      modalBackdrop.innerHTML =
        '<div class="publish-modal" style="width:min(840px,96vw);max-height:92vh;display:flex;flex-direction:column;padding:0;box-sizing:border-box;background:#fff;border-radius:14px;box-shadow:0 20px 40px rgba(15,23,42,0.25);overflow:hidden;">' +
        
        // Cabecera del modal
        '<div style="display:flex;justify-content:space-between;align-items:center;background:#0B2F64;color:#ffffff;padding:14px 20px;">' +
        '<div>' +
        '<h3 style="margin:0;color:#ffffff;font-size:16px;font-weight:800;letter-spacing:0.5px;">CENTRO DE FORMATO Y MAQUETACIÓN</h3>' +
        '<div style="font-size:11px;color:#93c5fd;margin-top:2px;">Ajuste visual del membrete, tipografías, recuadros y acceso unificado a módulos</div>' +
        '</div>' +
        '<button type="button" id="ache_format_modal_close" style="background:transparent;border:none;color:#ffffff;font-size:14px;cursor:pointer;padding:4px 8px;border-radius:6px;line-height:1;" title="Cerrar"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="vertical-align:middle;"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg></button>' +
        '</div>' +

        // Barra de pestañas (Tabs)
        '<div style="display:flex;background:#f8fafc;border-bottom:1px solid #cbd5e1;padding:6px 14px;gap:6px;overflow-x:auto;">' +
        '<button type="button" class="ache-hub-tab active" data-tab="logo" style="padding:7px 12px;border-radius:6px;border:none;background:#0284c7;color:#fff;font-size:12px;font-weight:700;cursor:pointer;display:inline-flex;align-items:center;gap:6px;"><svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="2" width="16" height="20" rx="2" ry="2"></rect><line x1="9" y1="22" x2="9" y2="12"></line><line x1="15" y1="22" x2="15" y2="12"></line><line x1="12" y1="6" x2="12" y2="10"></line><line x1="10" y1="8" x2="14" y2="8"></line></svg>Logotipo y Encabezado</button>' +
        '<button type="button" class="ache-hub-tab" data-tab="typo" style="padding:7px 12px;border-radius:6px;border:none;background:transparent;color:#475569;font-size:12px;font-weight:700;cursor:pointer;display:inline-flex;align-items:center;gap:6px;"><svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="4 7 4 4 20 4 20 7"></polyline><line x1="9" y1="20" x2="15" y2="20"></line><line x1="12" y1="4" x2="12" y2="20"></line></svg>Tipografía y Letras</button>' +
        '<button type="button" class="ache-hub-tab" data-tab="boxes" style="padding:7px 12px;border-radius:6px;border:none;background:transparent;color:#475569;font-size:12px;font-weight:700;cursor:pointer;display:inline-flex;align-items:center;gap:6px;"><svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="7" height="7"></rect><rect x="14" y="3" width="7" height="7"></rect><rect x="14" y="14" width="7" height="7"></rect><rect x="3" y="14" width="7" height="7"></rect></svg>Recuadros y Cuadrícula</button>' +
        '<button type="button" class="ache-hub-tab" data-tab="modules" style="padding:7px 12px;border-radius:6px;border:none;background:transparent;color:#475569;font-size:12px;font-weight:700;cursor:pointer;display:inline-flex;align-items:center;gap:6px;"><svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3"></circle><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"></path></svg>Módulos y Sistema</button>' +
        '</div>' +

        // Contenido del modal con scroll
        '<div style="flex:1;overflow-y:auto;padding:18px 20px;">' +

        // TAB 1: LOGOTIPO Y ENCABEZADO
        '<div id="ache_tab_logo" class="ache-hub-panel">' +
        '<div style="display:grid;grid-template-columns:1fr 1fr;gap:14px;margin-bottom:14px;">' +
        '<div>' +
        '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:4px;">' +
        '<label style="font-size:11.5px;font-weight:700;color:#1e293b;">Hospital o Institución</label>' +
        '<div style="display:flex;gap:6px;">' +
        '<button type="button" id="ache_hub_btn_del_inst" style="padding:2px 8px;border-radius:5px;border:1px solid #fecaca;background:#fef2f2;color:#b91c1c;font-size:11px;font-weight:700;cursor:pointer;display:none;">Eliminar</button>' +
        '<button type="button" id="ache_hub_btn_new_inst" style="padding:2px 8px;border-radius:5px;border:1px solid #bae6fd;background:#e0f2fe;color:#0369a1;font-size:11px;font-weight:700;cursor:pointer;">+ Nueva Institución / Cliente</button>' +
        '</div>' +
        '</div>' +
        '<input type="text" id="ache_hub_inst_name" placeholder="Ej. Hospital Médica de la Ciudad" style="width:100%;padding:8px 10px;border:1px solid #cbd5e1;border-radius:6px;font-size:12px;">' +
        '</div>' +
        '<div>' +
        '<label style="font-size:11.5px;font-weight:700;color:#1e293b;display:block;margin-bottom:4px;">Plantilla Predeterminada</label>' +
        '<input type="text" id="ache_hub_inst_tpl" list="ache_inst_tpl_list" placeholder="hc, evol, qualitas..." style="width:100%;padding:8px 10px;border:1px solid #cbd5e1;border-radius:6px;font-size:12px;font-family:monospace;">' +
        '</div>' +
        '</div>' +

        '<div style="margin-bottom:14px;">' +
        '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:4px;">' +
        '<label style="font-size:11.5px;font-weight:700;color:#1e293b;">URL o Archivo de Imagen del Logotipo</label>' +
        '<div style="display:flex;gap:6px;">' +
        '<button type="button" id="ache_hub_paste_btn" style="padding:3px 8px;border-radius:5px;border:1px solid #bae6fd;background:#e0f2fe;color:#0369a1;font-size:11px;font-weight:700;cursor:pointer;">Pegar Portapapeles</button>' +
        '<label style="padding:3px 8px;border-radius:5px;border:1px solid #cbd5e1;background:#f1f5f9;color:#334155;font-size:11px;font-weight:700;cursor:pointer;">Subir archivo<input type="file" id="ache_hub_file_in" accept="image/*" style="display:none;"></label>' +
        '</div>' +
        '</div>' +
        '<input type="text" id="ache_hub_logo_url" placeholder="./logo-mediswift.png" style="width:100%;padding:8px 10px;border:1px solid #cbd5e1;border-radius:6px;font-size:12px;font-family:monospace;">' +
        '</div>' +

        // SLIDER DE TAMAÑO DE LOGO
        '<div style="background:#f8fafc;border:1px solid #cbd5e1;border-radius:10px;padding:14px;margin-bottom:16px;">' +
        '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;">' +
        '<div>' +
        '<strong style="font-size:12.5px;color:#0f172a;">Ajuste de Altura y Escala del Logotipo</strong>' +
        '<div style="font-size:11px;color:#64748b;">Aumenta o reduce el tamaño de la imagen institucional sin distorsión ni estorbar los márgenes clínicos</div>' +
        '</div>' +
        '<span id="ache_hub_logo_size_badge" style="font-size:12px;font-weight:800;color:#0284c7;background:#e0f2fe;padding:3px 10px;border-radius:6px;font-family:monospace;">98 px</span>' +
        '</div>' +
        '<input type="range" id="ache_hub_logo_slider" min="48" max="140" step="2" value="98" style="width:100%;cursor:pointer;accent-color:#0284c7;">' +
        '<div style="display:flex;justify-content:space-between;align-items:center;margin-top:8px;">' +
        '<span style="font-size:10.5px;color:#64748b;">48 px (Compacto)</span>' +
        '<div style="display:flex;gap:6px;">' +
        '<button type="button" class="btn-ui muted" onclick="window.AcheFormatManager.setLogoSizePreset(72)" style="font-size:10.5px;padding:2px 8px;">72 px</button>' +
        '<button type="button" class="btn-ui muted" onclick="window.AcheFormatManager.setLogoSizePreset(98)" style="font-size:10.5px;padding:2px 8px;font-weight:800;color:#0284c7;">98 px</button>' +
        '<button type="button" class="btn-ui muted" onclick="window.AcheFormatManager.setLogoSizePreset(120)" style="font-size:10.5px;padding:2px 8px;">120 px (Grande)</button>' +
        '</div>' +
        '<span style="font-size:10.5px;color:#64748b;">140 px (Máximo)</span>' +
        '</div>' +
        '</div>' +

        // VISTA PREVIA EN VIVO DEL ENCABEZADO
        '<div style="border:1px solid #cbd5e1;border-radius:10px;padding:12px;background:#ffffff;margin-bottom:14px;">' +
        '<div style="font-size:10px;font-weight:800;color:#64748b;text-transform:uppercase;margin-bottom:6px;">Vista Previa en Vivo del Encabezado (Simulación en Escala Real)</div>' +
        '<div id="ache_hub_pv_container" style="display:flex;justify-content:center;align-items:center;min-height:110px;border:1px dashed #e2e8f0;border-radius:8px;padding:10px;background:#fafafa;">' +
        '<img id="ache_hub_pv_img" src="./logo-mediswift.png" alt="Vista previa de logo" style="height:98px;max-height:115px;max-width:380px;object-fit:contain;transition:height 0.1s ease;">' +
        '</div>' +
        '</div>' +

        '<div style="display:grid;grid-template-columns:1fr 1fr;gap:12px;">' +
        '<div>' +
        '<label style="font-size:11px;font-weight:700;color:#334155;display:block;margin-bottom:3px;">Teléfono de Contacto</label>' +
        '<input type="text" id="ache_hub_inst_phone" placeholder="Tel. 686 552 5220" style="width:100%;padding:6px 8px;border:1px solid #cbd5e1;border-radius:6px;font-size:11.5px;">' +
        '</div>' +
        '<div>' +
        '<label style="font-size:11px;font-weight:700;color:#334155;display:block;margin-bottom:3px;">Domicilio Institucional</label>' +
        '<input type="text" id="ache_hub_inst_addr" placeholder="Av. Principal #100, Mexicali, B.C." style="width:100%;padding:6px 8px;border:1px solid #cbd5e1;border-radius:6px;font-size:11.5px;">' +
        '</div>' +
        '</div>' +
        '</div>' + // Fin tab logo

        // TAB 2: TIPOGRAFÍA Y LETRAS
        '<div id="ache_tab_typo" class="ache-hub-panel" style="display:none;">' +
        '<div style="margin-bottom:14px;">' +
        '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;">' +
        '<label style="font-size:12.5px;font-weight:800;color:#0f172a;">Familia Tipográfica Institucional</label>' +
        '<span id="ache_hub_active_font_badge" style="font-size:11px;font-weight:700;color:#0284c7;background:#e0f2fe;padding:2px 8px;border-radius:4px;font-family:monospace;">Inter</span>' +
        '</div>' +
        '<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(140px,1fr));gap:8px;max-height:220px;overflow-y:auto;padding-right:4px;" id="ache_hub_font_options">' +
        
        // Sans-Serif Modernas
        '<button type="button" class="btn-ui muted font-opt-btn active" data-font="Inter" style="font-family:Inter,sans-serif;font-size:12px;padding:8px 10px;border-radius:8px;border:2px solid #0284c7;background:#e0f2fe;text-align:left;cursor:pointer;touch-action:manipulation;"><strong style="font-size:12px;color:#0369a1;display:block;">Inter</strong><span style="font-size:9.5px;color:#0284c7;">Moderna y Neutra</span></button>' +
        '<button type="button" class="btn-ui muted font-opt-btn" data-font="Outfit" style="font-family:Outfit,sans-serif;font-size:12px;padding:8px 10px;border-radius:8px;border:1px solid #cbd5e1;background:#fff;text-align:left;cursor:pointer;touch-action:manipulation;"><strong style="font-size:12px;color:#0f172a;display:block;">Outfit</strong><span style="font-size:9.5px;color:#64748b;">Médica y Geométrica</span></button>' +
        '<button type="button" class="btn-ui muted font-opt-btn" data-font="Roboto" style="font-family:Roboto,sans-serif;font-size:12px;padding:8px 10px;border-radius:8px;border:1px solid #cbd5e1;background:#fff;text-align:left;cursor:pointer;touch-action:manipulation;"><strong style="font-size:12px;color:#0f172a;display:block;">Roboto</strong><span style="font-size:9.5px;color:#64748b;">Clínica Universal</span></button>' +
        '<button type="button" class="btn-ui muted font-opt-btn" data-font="Montserrat" style="font-family:Montserrat,sans-serif;font-size:12px;padding:8px 10px;border-radius:8px;border:1px solid #cbd5e1;background:#fff;text-align:left;cursor:pointer;touch-action:manipulation;"><strong style="font-size:12px;color:#0f172a;display:block;">Montserrat</strong><span style="font-size:9.5px;color:#64748b;">Elegante y Limpia</span></button>' +
        '<button type="button" class="btn-ui muted font-opt-btn" data-font="Open Sans" style="font-family:\'Open Sans\',sans-serif;font-size:12px;padding:8px 10px;border-radius:8px;border:1px solid #cbd5e1;background:#fff;text-align:left;cursor:pointer;touch-action:manipulation;"><strong style="font-size:12px;color:#0f172a;display:block;">Open Sans</strong><span style="font-size:9.5px;color:#64748b;">Humanista y Equilibrada</span></button>' +
        '<button type="button" class="btn-ui muted font-opt-btn" data-font="Lato" style="font-family:Lato,sans-serif;font-size:12px;padding:8px 10px;border-radius:8px;border:1px solid #cbd5e1;background:#fff;text-align:left;cursor:pointer;touch-action:manipulation;"><strong style="font-size:12px;color:#0f172a;display:block;">Lato</strong><span style="font-size:9.5px;color:#64748b;">Cálida y Corporativa</span></button>' +
        '<button type="button" class="btn-ui muted font-opt-btn" data-font="Poppins" style="font-family:Poppins,sans-serif;font-size:12px;padding:8px 10px;border-radius:8px;border:1px solid #cbd5e1;background:#fff;text-align:left;cursor:pointer;touch-action:manipulation;"><strong style="font-size:12px;color:#0f172a;display:block;">Poppins</strong><span style="font-size:9.5px;color:#64748b;">Contemporánea y Clara</span></button>' +
        '<button type="button" class="btn-ui muted font-opt-btn" data-font="Arial" style="font-family:Arial,sans-serif;font-size:12px;padding:8px 10px;border-radius:8px;border:1px solid #cbd5e1;background:#fff;text-align:left;cursor:pointer;touch-action:manipulation;"><strong style="font-size:12px;color:#0f172a;display:block;">Arial</strong><span style="font-size:9.5px;color:#64748b;">Universal del Sistema</span></button>' +

        // Serif Clásicas
        '<button type="button" class="btn-ui muted font-opt-btn" data-font="Times New Roman" style="font-family:\'Times New Roman\',serif;font-size:12px;padding:8px 10px;border-radius:8px;border:1px solid #cbd5e1;background:#fff;text-align:left;cursor:pointer;touch-action:manipulation;"><strong style="font-size:12px;color:#0f172a;display:block;">Times New Roman</strong><span style="font-size:9.5px;color:#64748b;">Notarial y Clásica</span></button>' +
        '<button type="button" class="btn-ui muted font-opt-btn" data-font="Merriweather" style="font-family:Merriweather,serif;font-size:12px;padding:8px 10px;border-radius:8px;border:1px solid #cbd5e1;background:#fff;text-align:left;cursor:pointer;touch-action:manipulation;"><strong style="font-size:12px;color:#0f172a;display:block;">Merriweather</strong><span style="font-size:9.5px;color:#64748b;">Serif de Impresión</span></button>' +
        '<button type="button" class="btn-ui muted font-opt-btn" data-font="Playfair Display" style="font-family:\'Playfair Display\',serif;font-size:12px;padding:8px 10px;border-radius:8px;border:1px solid #cbd5e1;background:#fff;text-align:left;cursor:pointer;touch-action:manipulation;"><strong style="font-size:12px;color:#0f172a;display:block;">Playfair Display</strong><span style="font-size:9.5px;color:#64748b;">Distinción y Diplomas</span></button>' +

        // Monospace / Técnicas
        '<button type="button" class="btn-ui muted font-opt-btn" data-font="Courier Prime" style="font-family:\'Courier Prime\',monospace;font-size:12px;padding:8px 10px;border-radius:8px;border:1px solid #cbd5e1;background:#fff;text-align:left;cursor:pointer;touch-action:manipulation;"><strong style="font-size:12px;color:#0f172a;display:block;">Courier Prime</strong><span style="font-size:9.5px;color:#64748b;">Receta y Máquina</span></button>' +
        '<button type="button" class="btn-ui muted font-opt-btn" data-font="Roboto Mono" style="font-family:\'Roboto Mono\',monospace;font-size:12px;padding:8px 10px;border-radius:8px;border:1px solid #cbd5e1;background:#fff;text-align:left;cursor:pointer;touch-action:manipulation;"><strong style="font-size:12px;color:#0f172a;display:block;">Roboto Mono</strong><span style="font-size:9.5px;color:#64748b;">Técnica y Telemetría</span></button>' +

        '</div>' +
        '</div>' +

        // VISTA PREVIA SIMULADA DE TEXTO Y CARACTERES
        '<div id="ache_hub_sample_box" style="border:1px solid #cbd5e1;border-radius:10px;padding:12px;background:#ffffff;margin-bottom:14px;box-shadow:0 1px 3px rgba(0,0,0,0.04);">' +
        '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:8px;border-bottom:1px solid #e2e8f0;padding-bottom:5px;">' +
        '<div style="font-size:10px;font-weight:800;color:#64748b;text-transform:uppercase;letter-spacing:0.5px;">Demostración Tipográfica en Tiempo Real</div>' +
        '<div id="ache_hub_font_indicator" style="font-size:10.5px;font-weight:700;color:#0284c7;font-family:monospace;">Fuente: Inter</div>' +
        '</div>' +

        '<div id="ache_hub_sample_sec" style="background:#1F4E79;color:#fff;font-weight:700;font-size:12px;padding:4px 8px;border-radius:3px 3px 0 0;letter-spacing:0.3px;transition:font-size 0.1s ease;">EXPLORACIÓN FÍSICA Y EVOLUCIÓN CLÍNICA</div>' +
        '<div style="border:1px solid #1F4E79;border-top:none;padding:8px;background:#fff;border-radius:0 0 3px 3px;">' +
        '<div id="ache_hub_sample_lbl" style="background:#e0f2fe;color:#1a3a5c;font-weight:700;font-size:9px;padding:2px 6px;text-transform:uppercase;margin-bottom:4px;border-radius:2px;display:inline-block;transition:font-size 0.1s ease;">SIGNOS VITALES Y SÍNTOMAS PRINCIPALES</div>' +
        '<div id="ache_hub_sample_val" style="font-size:12.5px;color:#0f172a;line-height:1.45;transition:font-size 0.1s ease;margin-bottom:8px;">Paciente femenino de 42 años, consciente, orientada en tiempo, espacio y persona. Funciones vitales dentro de parámetros normales. Presión arterial: 120/80 mmHg, Frecuencia cardíaca: 72 lpm, Temperatura: 36.5 °C.</div>' +

        // Muestra de caracteres y pangrama
        '<div id="ache_hub_sample_chars" style="font-size:11px;color:#475569;background:#f8fafc;border:1px dashed #cbd5e1;border-radius:4px;padding:6px 8px;line-height:1.35;">' +
        '<div style="font-weight:600;margin-bottom:2px;">Aa Bb Cc Dd Ee Ff Gg Hh Ii Jj Kk Ll Mm Nn Ññ Oo Pp Qq Rr Ss Tt Uu Vv Ww Xx Yy Zz</div>' +
        '<div>0 1 2 3 4 5 6 7 8 9 · (ÁÉÍÓÚ áéíóú ü ¿ ? ¡ ! @ # $ % & /)</div>' +
        '<div style="font-style:italic;margin-top:2px;color:#64748b;">"El rápido murciélago hindú comía feliz cardillo y kiwi. Expediente Clínico Oficial."</div>' +
        '</div>' +

        '</div>' +
        '</div>' +

        // SLIDERS DE TAMAÑOS DE LETRA
        '<div style="background:#f8fafc;border:1px solid #cbd5e1;border-radius:10px;padding:14px;margin-bottom:14px;display:flex;flex-direction:column;gap:12px;">' +
        
        '<div>' +
        '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:4px;">' +
        '<label style="font-size:11.5px;font-weight:700;color:#1e293b;">1. Tamaño de Títulos de Sección (.sec)</label>' +
        '<span id="ache_hub_sec_size_badge" style="font-size:11.5px;font-weight:800;color:#0284c7;background:#e0f2fe;padding:2px 8px;border-radius:4px;font-family:monospace;">12 px</span>' +
        '</div>' +
        '<input type="range" id="ache_hub_sec_slider" min="10" max="16" step="0.5" value="12" style="width:100%;cursor:pointer;accent-color:#0284c7;">' +
        '</div>' +

        '<div>' +
        '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:4px;">' +
        '<label style="font-size:11.5px;font-weight:700;color:#1e293b;">2. Tamaño de Etiquetas de Campo (label)</label>' +
        '<span id="ache_hub_lbl_size_badge" style="font-size:11.5px;font-weight:800;color:#0284c7;background:#e0f2fe;padding:2px 8px;border-radius:4px;font-family:monospace;">9 px</span>' +
        '</div>' +
        '<input type="range" id="ache_hub_lbl_slider" min="8" max="13" step="0.5" value="9" style="width:100%;cursor:pointer;accent-color:#0284c7;">' +
        '</div>' +

        '<div>' +
        '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:4px;">' +
        '<label style="font-size:11.5px;font-weight:700;color:#1e293b;">3. Tamaño de Textos / Notas Clínicas (input / textarea)</label>' +
        '<span id="ache_hub_val_size_badge" style="font-size:11.5px;font-weight:800;color:#0284c7;background:#e0f2fe;padding:2px 8px;border-radius:4px;font-family:monospace;">12.5 px</span>' +
        '</div>' +
        '<input type="range" id="ache_hub_val_slider" min="10" max="16" step="0.5" value="12.5" style="width:100%;cursor:pointer;accent-color:#0284c7;">' +
        '</div>' +

        '</div>' +
        '</div>' + // Fin tab typo

        // TAB 3: RECUADROS Y CUADRÍCULA
        '<div id="ache_tab_boxes" class="ache-hub-panel" style="display:none;">' +
        '<div style="margin-bottom:14px;">' +
        '<label style="font-size:12.5px;font-weight:800;color:#0f172a;display:block;margin-bottom:6px;">Densidad de Recuadros y Cuadrícula Clínica</label>' +
        '<div style="display:grid;grid-template-columns:repeat(3,1fr);gap:10px;">' +
        
        '<div class="density-card" data-density="compact" onclick="window.AcheFormatManager.setDensityPreset(\'compact\')" style="border:1px solid #cbd5e1;border-radius:8px;padding:10px;cursor:pointer;background:#fff;text-align:center;">' +
        '<strong style="font-size:12px;color:#0f172a;display:block;margin-bottom:4px;">Compacto</strong>' +
        '<span style="font-size:10.5px;color:#64748b;">Máximo contenido en 1 página de impresión. Espacio quirúrgico mínimo.</span>' +
        '</div>' +

        '<div class="density-card active" data-density="standard" onclick="window.AcheFormatManager.setDensityPreset(\'standard\')" style="border:2px solid #0284c7;border-radius:8px;padding:10px;cursor:pointer;background:#e0f2fe;text-align:center;">' +
        '<strong style="font-size:12px;color:#0369a1;display:block;margin-bottom:4px;">Estándar (Recomendado)</strong>' +
        '<span style="font-size:10.5px;color:#0369a1;">Balance clínico oficial. Cómodo para lectura y captura.</span>' +
        '</div>' +

        '<div class="density-card" data-density="spacious" onclick="window.AcheFormatManager.setDensityPreset(\'spacious\')" style="border:1px solid #cbd5e1;border-radius:8px;padding:10px;cursor:pointer;background:#fff;text-align:center;">' +
        '<strong style="font-size:12px;color:#0f172a;display:block;margin-bottom:4px;">Amplio / Cómodo</strong>' +
        '<span style="font-size:10.5px;color:#64748b;">Mayor relleno interior en cajas y separación generosa de renglones.</span>' +
        '</div>' +

        '</div>' +
        '</div>' +

        // SLIDERS FINOS DE RECUADROS
        '<div style="background:#f8fafc;border:1px solid #cbd5e1;border-radius:10px;padding:14px;margin-bottom:14px;display:flex;flex-direction:column;gap:12px;">' +
        
        '<div>' +
        '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:4px;">' +
        '<label style="font-size:11.5px;font-weight:700;color:#1e293b;">Relleno Interior de Recuadros (Padding vertical)</label>' +
        '<span id="ache_hub_pad_badge" style="font-size:11.5px;font-weight:800;color:#0284c7;background:#e0f2fe;padding:2px 8px;border-radius:4px;font-family:monospace;">3.5 px</span>' +
        '</div>' +
        '<input type="range" id="ache_hub_pad_slider" min="2" max="10" step="0.5" value="3.5" style="width:100%;cursor:pointer;accent-color:#0284c7;">' +
        '</div>' +

        '<div>' +
        '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:4px;">' +
        '<label style="font-size:11.5px;font-weight:700;color:#1e293b;">Altura Mínima de Cajas de Texto (Textarea / Notas)</label>' +
        '<span id="ache_hub_minh_badge" style="font-size:11.5px;font-weight:800;color:#0284c7;background:#e0f2fe;padding:2px 8px;border-radius:4px;font-family:monospace;">28 px</span>' +
        '</div>' +
        '<input type="range" id="ache_hub_minh_slider" min="22" max="48" step="2" value="28" style="width:100%;cursor:pointer;accent-color:#0284c7;">' +
        '</div>' +

        '</div>' +
        '</div>' + // Fin tab boxes

        // TAB 4: MÓDULOS Y SISTEMA (NAVEGACIÓN DIRECTA Y SUB-SISTEMAS)
        '<div id="ache_tab_modules" class="ache-hub-panel" style="display:none;">' +
        '<div style="font-size:12px;color:#64748b;margin-bottom:12px;">Acceso y navegación directa a todos los módulos, vistas y subsistemas hospitalarios:</div>' +

        // Vistas principales
        '<div style="margin-bottom:14px;">' +
        '<div style="font-size:11px;font-weight:800;color:#0284c7;text-transform:uppercase;letter-spacing:0.5px;margin-bottom:8px;">Vistas del Sistema</div>' +
        '<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(240px,1fr));gap:8px;">' +

        '<div style="background:#f8fafc;border:1px solid #cbd5e1;border-radius:8px;padding:10px 12px;display:flex;flex-direction:column;justify-content:space-between;gap:6px;">' +
        '<div><strong style="font-size:12px;color:#0f172a;display:block;">Hoja Clínica / Expediente</strong><span style="font-size:10.5px;color:#64748b;">Editor en lienzo blanco oficial de historia clínica y notas.</span></div>' +
        '<button type="button" class="btn-ui primary ache-nav-btn" data-nav-act="view-doc" onclick="window.executeNavAction && window.executeNavAction(\'\')" style="align-self:flex-start;font-size:11px;padding:6px 12px;cursor:pointer;touch-action:manipulation;">Abrir Hoja Clínica' + chevronRightIco + '</button>' +
        '</div>' +

        '<div style="background:#f8fafc;border:1px solid #cbd5e1;border-radius:8px;padding:10px 12px;display:flex;flex-direction:column;justify-content:space-between;gap:6px;">' +
        '<div><strong style="font-size:12px;color:#0f172a;display:block;">Censo y Pacientes</strong><span style="font-size:10.5px;color:#64748b;">Listado general de pacientes, expedientes previos y filtros.</span></div>' +
        '<button type="button" class="btn-ui primary ache-nav-btn" data-nav-act="view-patients" onclick="window.executeNavAction && window.executeNavAction(\'\')" style="align-self:flex-start;font-size:11px;padding:6px 12px;cursor:pointer;touch-action:manipulation;">Ver Censo de Pacientes' + chevronRightIco + '</button>' +
        '</div>' +

        '<div style="background:#f8fafc;border:1px solid #cbd5e1;border-radius:8px;padding:10px 12px;display:flex;flex-direction:column;justify-content:space-between;gap:6px;">' +
        '<div><strong style="font-size:12px;color:#0f172a;display:block;">Cola de Recepción y Espera</strong><span style="font-size:10.5px;color:#64748b;">Turnos de triage, sala de espera y consultorios.</span></div>' +
        '<button type="button" class="btn-ui primary ache-nav-btn" data-nav-act="view-queue" onclick="window.executeNavAction && window.executeNavAction(\'\')" style="align-self:flex-start;font-size:11px;padding:6px 12px;cursor:pointer;touch-action:manipulation;">Ir a Recepción / Espera' + chevronRightIco + '</button>' +
        '</div>' +

        '<div style="background:#f8fafc;border:1px solid #cbd5e1;border-radius:8px;padding:10px 12px;display:flex;flex-direction:column;justify-content:space-between;gap:6px;">' +
        '<div><strong style="font-size:12px;color:#0f172a;display:block;">Historial del Paciente Activo</strong><span style="font-size:10.5px;color:#64748b;">Ficha, notas previas y solicitudes clínicas del paciente en curso.</span></div>' +
        '<button type="button" class="btn-ui primary ache-nav-btn" data-nav-act="act-patient-hub" onclick="window.executeNavAction && window.executeNavAction(\'\')" style="align-self:flex-start;font-size:11px;padding:6px 12px;cursor:pointer;touch-action:manipulation;">Ver Expediente Activo' + chevronRightIco + '</button>' +
        '</div>' +

        '<div style="background:#f8fafc;border:1px solid #cbd5e1;border-radius:8px;padding:10px 12px;display:flex;flex-direction:column;justify-content:space-between;gap:6px;">' +
        '<div><strong style="font-size:12px;color:#0f172a;display:block;">Papelera de Expedientes</strong><span style="font-size:10.5px;color:#64748b;">Recuperación de notas y pacientes eliminados (30 días).</span></div>' +
        '<button type="button" class="btn-ui muted ache-nav-btn" data-nav-act="act-trash" onclick="window.executeNavAction && window.executeNavAction(\'\')" style="align-self:flex-start;font-size:11px;padding:6px 12px;cursor:pointer;touch-action:manipulation;">Abrir Papelera' + chevronRightIco + '</button>' +
        '</div>' +

        '</div>' +
        '</div>' +

        // Herramientas y Módulos de configuración
        '<div>' +
        '<div style="font-size:11px;font-weight:800;color:#0284c7;text-transform:uppercase;letter-spacing:0.5px;margin-bottom:8px;">Herramientas y Módulos</div>' +
        '<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(240px,1fr));gap:8px;">' +

        '<div style="background:#f8fafc;border:1px solid #cbd5e1;border-radius:8px;padding:10px 12px;display:flex;flex-direction:column;justify-content:space-between;gap:6px;">' +
        '<div><strong style="font-size:12px;color:#0f172a;display:block;">Gestor de Aseguradoras</strong><span style="font-size:10.5px;color:#64748b;">Plantillas Quálitas, CHUBB, AXA y tarifarios hospitalarios.</span></div>' +
        '<button type="button" class="btn-ui muted ache-nav-btn" data-nav-act="act-insurers" onclick="window.executeNavAction && window.executeNavAction(\'\')" style="align-self:flex-start;font-size:11px;padding:6px 12px;cursor:pointer;touch-action:manipulation;color:#0284c7;font-weight:700;">Abrir Aseguradoras' + chevronRightIco + '</button>' +
        '</div>' +

        '<div style="background:#f8fafc;border:1px solid #cbd5e1;border-radius:8px;padding:10px 12px;display:flex;flex-direction:column;justify-content:space-between;gap:6px;">' +
        '<div><strong style="font-size:12px;color:#0f172a;display:block;">Sincronización en la Nube</strong><span style="font-size:10.5px;color:#64748b;">Conexión Firestore, multi-PC y estado en línea.</span></div>' +
        '<button type="button" class="btn-ui muted ache-nav-btn" data-nav-act="act-cloud" onclick="window.executeNavAction && window.executeNavAction(\'\')" style="align-self:flex-start;font-size:11px;padding:6px 12px;cursor:pointer;touch-action:manipulation;color:#0284c7;font-weight:700;">Configurar Nube' + chevronRightIco + '</button>' +
        '</div>' +

        '<div style="background:#f8fafc;border:1px solid #cbd5e1;border-radius:8px;padding:10px 12px;display:flex;flex-direction:column;justify-content:space-between;gap:6px;">' +
        '<div><strong style="font-size:12px;color:#0f172a;display:block;">Paletas de Colores</strong><span style="font-size:10.5px;color:#64748b;">Simulador de temas: Azul Clínico, Verde Teal o Slate.</span></div>' +
        '<button type="button" class="btn-ui muted ache-nav-btn" data-nav-act="act-themes" onclick="window.executeNavAction && window.executeNavAction(\'\')" style="align-self:flex-start;font-size:11px;padding:6px 12px;cursor:pointer;touch-action:manipulation;color:#0284c7;font-weight:700;">Simular Paleta' + chevronRightIco + '</button>' +
        '</div>' +

        '<div style="background:#f8fafc;border:1px solid #cbd5e1;border-radius:8px;padding:10px 12px;display:flex;flex-direction:column;justify-content:space-between;gap:6px;">' +
        '<div><strong style="font-size:12px;color:#0f172a;display:block;">Atajos y Comandos</strong><span style="font-size:10.5px;color:#64748b;">Navegación por teclado (Alt+1 a Alt+9, Ctrl+K, Ctrl+P).</span></div>' +
        '<button type="button" class="btn-ui muted ache-nav-btn" data-nav-act="act-shortcuts" onclick="window.executeNavAction && window.executeNavAction(\'\')" style="align-self:flex-start;font-size:11px;padding:6px 12px;cursor:pointer;touch-action:manipulation;color:#0284c7;font-weight:700;">Ver Atajos' + chevronRightIco + '</button>' +
        '</div>' +

        '<div style="background:#f8fafc;border:1px solid #cbd5e1;border-radius:8px;padding:10px 12px;display:flex;flex-direction:column;justify-content:space-between;gap:6px;">' +
        '<div><strong style="font-size:12px;color:#0f172a;display:block;">Suite de Calidad Clínica</strong><span style="font-size:10.5px;color:#64748b;">Auditoría de campos clínicos obligatorios y bitácora.</span></div>' +
        '<button type="button" class="btn-ui muted ache-nav-btn" data-nav-act="act-quality" onclick="window.executeNavAction && window.executeNavAction(\'\')" style="align-self:flex-start;font-size:11px;padding:6px 12px;cursor:pointer;touch-action:manipulation;color:#0284c7;font-weight:700;">Auditar Documento' + chevronRightIco + '</button>' +
        '</div>' +

        '</div>' +
        '</div>' +
        '</div>' + // Fin tab modules

        '</div>' + // Fin body

        // Footer con acciones principales
        '<div style="display:flex;justify-content:space-between;align-items:center;background:#f8fafc;border-top:1px solid #cbd5e1;padding:12px 20px;">' +
        '<button type="button" id="ache_format_reset_btn" class="btn-ui muted" style="font-size:11.5px;">Restablecer Predeterminados</button>' +
        '<div style="display:flex;gap:8px;">' +
        '<button type="button" id="ache_format_cancel_btn" class="btn-ui muted" style="font-size:11.5px;">Cancelar</button>' +
        '<button type="button" id="ache_format_save_btn" class="btn-ui primary" style="font-weight:800;font-size:12px;"><svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" style="vertical-align:-2px;margin-right:4px;"><polyline points="20 6 9 17 4 12"></polyline></svg>Guardar y Aplicar</button>' +
        '</div>' +
        '</div>' +

        '</div>';

      document.body.appendChild(modalBackdrop);

      // Eventos del modal
      document.getElementById('ache_format_modal_close').addEventListener('click', closeFormatModal);
      var btnNewInst = document.getElementById('ache_hub_btn_new_inst');
      if (btnNewInst) {
        btnNewInst.addEventListener('click', function () {
          isCreatingNewInstitution = true;
          var delBtn = document.getElementById('ache_hub_btn_del_inst');
          if (delBtn) delBtn.style.display = 'none';
          var nInp = document.getElementById('ache_hub_inst_name');
          if (nInp) {
            nInp.value = '';
            nInp.placeholder = 'Nombre del nuevo hospital o cliente...';
            nInp.focus();
          }
          var lInp = document.getElementById('ache_hub_logo_url');
          if (lInp) lInp.value = '';
          var pInp = document.getElementById('ache_hub_inst_phone');
          if (pInp) pInp.value = '';
          var aInp = document.getElementById('ache_hub_inst_addr');
          if (aInp) aInp.value = '';
          var pv = document.getElementById('ache_hub_pv_img');
          if (pv) pv.src = getDefaultLogoSrc();
          if (typeof window.toast === 'function') {
            window.toast('Modo nuevo hospital activado. Ingresa los datos y haz clic en Guardar y Aplicar.');
          }
        });
      }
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

          ['logo', 'typo', 'boxes', 'modules'].forEach(function (name) {
            var panel = document.getElementById('ache_tab_' + name);
            if (panel) panel.style.display = name === tabName ? 'block' : 'none';
          });
        });
      });

      // Slider de Logo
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

      // Sliders de Tipografía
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

      // Sliders de Cajas
      var padSlider = document.getElementById('ache_hub_pad_slider');
      padSlider.addEventListener('input', function () {
        document.getElementById('ache_hub_pad_badge').textContent = this.value + ' px';
      });
      var minhSlider = document.getElementById('ache_hub_minh_slider');
      minhSlider.addEventListener('input', function () {
        document.getElementById('ache_hub_minh_badge').textContent = this.value + ' px';
      });

      // Función para aplicar y demostrar visualmente la tipografía seleccionada
      function selectFontInModal(fontId) {
        if (!fontId) fontId = 'Inter';
        ensureGoogleFontsLoaded();
        var foundFont = FONT_CATALOG.find(function (f) { return f.id === fontId; }) || FONT_CATALOG[0];
        var cssFamily = foundFont.css;

        var fontBtns = modalBackdrop.querySelectorAll('.font-opt-btn');
        fontBtns.forEach(function (b) {
          if (b.getAttribute('data-font') === fontId) {
            b.style.border = '2px solid #0284c7';
            b.style.background = '#e0f2fe';
            b.style.color = '#0369a1';
            b.classList.add('active');
          } else {
            b.style.border = '1px solid #cbd5e1';
            b.style.background = '#fff';
            b.style.color = '#0f172a';
            b.classList.remove('active');
          }
        });

        var activeBadge = document.getElementById('ache_hub_active_font_badge');
        if (activeBadge) activeBadge.textContent = foundFont.name;

        var fontIndicator = document.getElementById('ache_hub_font_indicator');
        if (fontIndicator) fontIndicator.textContent = 'Fuente: ' + foundFont.name + ' (' + foundFont.cat + ')';

        var sampleBox = document.getElementById('ache_hub_sample_box');
        if (sampleBox) {
          sampleBox.style.fontFamily = cssFamily;
        }
        ['ache_hub_sample_sec', 'ache_hub_sample_lbl', 'ache_hub_sample_val', 'ache_hub_sample_chars'].forEach(function (id) {
          var el = document.getElementById(id);
          if (el) el.style.fontFamily = cssFamily;
        });
      }

      // Eventos para selección de fuentes (soporta Click y Touch sin demoras en Tablets)
      var fontBtns = modalBackdrop.querySelectorAll('.font-opt-btn');
      fontBtns.forEach(function (fb) {
        var handled = false;
        function handleFontSelect(e) {
          if (handled) return;
          handled = true;
          setTimeout(function () { handled = false; }, 200);
          var font = fb.getAttribute('data-font');
          selectFontInModal(font);
        }
        fb.addEventListener('click', handleFontSelect);
        fb.addEventListener('touchend', handleFontSelect, { passive: true });
      });

      // Eventos de Navegación a Módulos y Vistas (Tab 4) para Tablets y PC
      var navBtns = modalBackdrop.querySelectorAll('.ache-nav-btn');
      navBtns.forEach(function (btn) {
        var handled = false;
        function handleNavClick(e) {
          if (handled) return;
          handled = true;
          setTimeout(function () { handled = false; }, 300);
          if (e && e.cancelable) e.preventDefault();
          var act = btn.getAttribute('data-nav-act');
          executeNavAction(act);
        }
        btn.addEventListener('click', handleNavClick);
        btn.addEventListener('touchend', handleNavClick, { passive: false });
      });

      // Pegar logo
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

      // Botón Guardar
      document.getElementById('ache_format_save_btn').addEventListener('click', async function () {
        var activeInst = getActiveInstitution();
        var rawName = document.getElementById('ache_hub_inst_name').value.trim();
        var newInstName = rawName || (isCreatingNewInstitution ? 'Nuevo Hospital Cliente' : (activeInst.name || 'Hospital'));
        var newLogoUrl = cleanImageUrlOrPath(document.getElementById('ache_hub_logo_url').value) || (isCreatingNewInstitution ? './logo-mediswift.png' : activeInst.logoUrl);
        var newTpl = document.getElementById('ache_hub_inst_tpl').value.trim() || activeInst.templateId || 'hc';
        var newPhone = document.getElementById('ache_hub_inst_phone').value.trim();
        var newAddr = document.getElementById('ache_hub_inst_addr').value.trim();

        // 1. Leer controles de formato e institución activa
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

        var foundIdx = list.findIndex(function (x) { return x.id === targetId; });
        var existingData = foundIdx >= 0 ? list[foundIdx] : {};
        var updatedInst = Object.assign({}, existingData, {
          id: targetId,
          name: newInstName,
          logoUrl: newLogoUrl,
          templateId: newTpl,
          phone: newPhone,
          address: newAddr,
          fontFamily: selectedFont,
          logoHeight: newLogoH,
          secTitleSize: newSecSize,
          updatedAt: new Date().toISOString(),
        });

        if (foundIdx >= 0) list[foundIdx] = updatedInst;
        else list.push(updatedInst);

        try {
          localStorage.setItem(STORAGE_KEY_LIST, JSON.stringify(list));
          localStorage.setItem(STORAGE_KEY_ACTIVE, targetId);
        } catch (e) {}

        await idbSet('institutions', list);
        await idbSet('active_institution_id', targetId);
        await saveToCloudCustomizations({ institutions: list, activeId: targetId });
        broadcastUpdate(list, targetId);

        // 2. Guardar ajustes de formato
        var newFormat = {
          logoHeight: newLogoH,
          fontFamily: selectedFont,
          secTitleSize: newSecSize,
          lblSize: Number(document.getElementById('ache_hub_lbl_slider').value) || 9,
          valSize: Number(document.getElementById('ache_hub_val_slider').value) || 12.5,
          boxDensity: selectedDensity,
          boxPaddingY: Number(document.getElementById('ache_hub_pad_slider').value) || 3.5,
          boxPaddingX: Number(document.getElementById('ache_hub_pad_slider').value) * 1.7,
          boxMinHeight: Number(document.getElementById('ache_hub_minh_slider').value) || 28,
        };

        saveFormatSettings(newFormat, true);
        setActiveInstitutionById(targetId, true);
        isCreatingNewInstitution = false;
        refreshUI(false);
        closeFormatModal();
        if (typeof window.toast === 'function') {
          window.toast('Configuración de "' + newInstName + '" guardada permanentemente.');
        }
      });

      // Botón Restablecer
      document.getElementById('ache_format_reset_btn').addEventListener('click', function () {
        if (!confirm('¿Deseas restablecer las dimensiones de formato, logotipo y letras a los valores de fábrica?')) return;
        saveFormatSettings(DEFAULT_FORMAT, true);
        populateModalWithValues(getActiveInstitution(), DEFAULT_FORMAT);
        refreshUI(false);
        if (typeof window.toast === 'function') {
          window.toast('Valores de formato restablecidos a estándar');
        }
      });
    }

    // 4. Inyectar micro-barra flotante contextual para texto enriquecido
    injectFloatingTextToolbar();
  }

  function openFormatModal(tab) {
    injectBarAndModal();
    var backdrop = document.getElementById('ache_format_modal_backdrop');
    if (!backdrop) return;
    var inst = getActiveInstitution();
    var format = getFormatSettings();
    populateModalWithValues(inst, format);

    if (tab) {
      var tabBtn = backdrop.querySelector('.ache-hub-tab[data-tab="' + tab + '"]');
      if (tabBtn) tabBtn.click();
    }
    backdrop.removeAttribute('hidden');
    backdrop.classList.add('show');
    backdrop.style.display = 'flex';
  }

  function closeFormatModal() {
    var backdrop = document.getElementById('ache_format_modal_backdrop');
    if (backdrop) {
      backdrop.setAttribute('hidden', '');
      backdrop.classList.remove('show');
      backdrop.style.display = 'none';
    }
  }

  // Ejecución segura de navegación para botones de Módulos y Sistema (Tab 4)
  function executeNavAction(act) {
    if (!act) return;
    closeFormatModal();

    setTimeout(function () {
      switch (act) {
        case 'view-doc':
          if (typeof window.setAppView === 'function') {
            window.setAppView('documento', { force: true });
          } else if (typeof setAppView === 'function') {
            setAppView('documento', { force: true });
          }
          break;

        case 'view-patients':
          if (typeof window.irAMenuPrincipal === 'function') {
            window.irAMenuPrincipal();
          } else if (typeof window.setAppView === 'function') {
            window.setAppView('menu', { force: true });
          } else if (typeof setAppView === 'function') {
            setAppView('menu', { force: true });
          }
          break;

        case 'view-queue':
          if (typeof window.setAppView === 'function') {
            window.setAppView('recepcion', { force: true });
          } else if (typeof setAppView === 'function') {
            setAppView('recepcion', { force: true });
          }
          break;

        case 'act-patient-hub':
          if (typeof window.verHistorialPacienteActivo === 'function') {
            window.verHistorialPacienteActivo();
          } else if (typeof window.abrirModalPaciente === 'function') {
            window.abrirModalPaciente(null, true);
          } else if (typeof window.toast === 'function') {
            window.toast('Selecciona un paciente en el censo para ver su expediente');
          }
          break;

        case 'act-trash':
          if (typeof window.abrirPapelera === 'function') {
            window.abrirPapelera();
          }
          break;

        case 'act-insurers':
          if (typeof window.abrirGestorAseguradoras === 'function') {
            window.abrirGestorAseguradoras();
          }
          break;

        case 'act-cloud':
          if (typeof window.abrirConfigNube === 'function') {
            window.abrirConfigNube();
          } else if (typeof window.abrirCloudModal === 'function') {
            window.abrirCloudModal();
          }
          break;

        case 'act-themes':
          if (typeof window.abrirCustomizadorTema === 'function') {
            window.abrirCustomizadorTema();
          } else if (typeof window.abrirModalDiseno === 'function') {
            window.abrirModalDiseno();
          }
          break;

        case 'act-shortcuts':
          if (typeof window.abrirAsignarComandos === 'function') {
            window.abrirAsignarComandos();
          } else if (typeof window.abrirModalAtajos === 'function') {
            window.abrirModalAtajos();
          }
          break;

        case 'act-quality':
          if (typeof window.abrirQualitySuite === 'function') {
            window.abrirQualitySuite();
          } else if (typeof window.validarExpedienteNOM === 'function') {
            window.validarExpedienteNOM();
          }
          break;

        default:
          console.warn('[AcheHub] Acción no reconocida:', act);
      }
    }, 60);
  }

  window.executeNavAction = executeNavAction;
  window.closeFormatModal = closeFormatModal;
  window.openFormatModal = openFormatModal;


  function populateModalWithValues(inst, format) {
    if (!inst) inst = getActiveInstitution();
    if (!format) format = getFormatSettings();

    document.getElementById('ache_hub_inst_name').value = inst.name || '';
    document.getElementById('ache_hub_inst_tpl').value = inst.templateId || 'hc';
    document.getElementById('ache_hub_logo_url').value = inst.logoUrl || '';
    document.getElementById('ache_hub_inst_phone').value = inst.phone || '';
    document.getElementById('ache_hub_inst_addr').value = inst.address || '';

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

    // Tipografía
    var activeFont = format.fontFamily || 'Inter';
    ensureGoogleFontsLoaded();
    var foundFont = FONT_CATALOG.find(function (f) { return f.id === activeFont; }) || FONT_CATALOG[0];
    var cssFamily = foundFont.css;

    var fontBtns = document.querySelectorAll('#ache_hub_font_options .font-opt-btn');
    fontBtns.forEach(function (btn) {
      if (btn.getAttribute('data-font') === activeFont) {
        btn.style.border = '2px solid #0284c7';
        btn.style.background = '#e0f2fe';
        btn.style.color = '#0369a1';
        btn.classList.add('active');
      } else {
        btn.style.border = '1px solid #cbd5e1';
        btn.style.background = '#fff';
        btn.style.color = '#0f172a';
        btn.classList.remove('active');
      }
    });

    var activeBadge = document.getElementById('ache_hub_active_font_badge');
    if (activeBadge) activeBadge.textContent = foundFont.name;

    var fontIndicator = document.getElementById('ache_hub_font_indicator');
    if (fontIndicator) fontIndicator.textContent = 'Fuente: ' + foundFont.name + ' (' + foundFont.cat + ')';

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

    // Demostración y muestras en vivo
    var sampleBox = document.getElementById('ache_hub_sample_box');
    if (sampleBox) sampleBox.style.fontFamily = cssFamily;

    var sampleSec = document.getElementById('ache_hub_sample_sec');
    if (sampleSec) {
      sampleSec.style.fontSize = (format.secTitleSize || 12) + 'px';
      sampleSec.style.fontFamily = cssFamily;
    }
    var sampleLbl = document.getElementById('ache_hub_sample_lbl');
    if (sampleLbl) {
      sampleLbl.style.fontSize = (format.lblSize || 9) + 'px';
      sampleLbl.style.fontFamily = cssFamily;
    }
    var sampleVal = document.getElementById('ache_hub_sample_val');
    if (sampleVal) {
      sampleVal.style.fontSize = (format.valSize || 12.5) + 'px';
      sampleVal.style.fontFamily = cssFamily;
    }
    var sampleChars = document.getElementById('ache_hub_sample_chars');
    if (sampleChars) sampleChars.style.fontFamily = cssFamily;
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

    var cards = document.querySelectorAll('.density-card');
    cards.forEach(function (c) {
      if (c.getAttribute('data-density') === type) {
        c.style.border = '2px solid #0284c7';
        c.style.background = '#e0f2fe';
        c.classList.add('active');
      } else {
        c.style.border = '1px solid #cbd5e1';
        c.style.background = '#fff';
        c.classList.remove('active');
      }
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
    } else { // standard
      if (padSlider) { padSlider.value = 3.5; padSlider.dispatchEvent(new Event('input')); }
      if (minhSlider) { minhSlider.value = 28; minhSlider.dispatchEvent(new Event('input')); }
      if (secSlider) { secSlider.value = 12; secSlider.dispatchEvent(new Event('input')); }
      if (lblSlider) { lblSlider.value = 9; lblSlider.dispatchEvent(new Event('input')); }
      if (valSlider) { valSlider.value = 12.5; valSlider.dispatchEvent(new Event('input')); }
    }
  }

  // =========================================================================
  // MICRO-BARRA FLOTANTE CONTEXTUAL DE TEXTO ENRIQUECIDO (RICH TEXT)
  // =========================================================================

  function injectFloatingTextToolbar() {
    if (document.getElementById('ache_floating_text_toolbar')) return;

    var bar = document.createElement('div');
    bar.id = 'ache_floating_text_toolbar';
    bar.className = 'no-print';
    bar.style.cssText =
      'position:fixed;display:none;z-index:10000;align-items:center;gap:3px;background:#0f172a;color:#ffffff;padding:4px 8px;border-radius:8px;box-shadow:0 6px 20px rgba(15,23,42,0.32),0 0 0 1px rgba(255,255,255,0.12);user-select:none;font-family:Inter,system-ui,sans-serif;transition:opacity 0.12s ease;';

    bar.innerHTML =
      // Negrita
      '<button type="button" id="ache_rt_bold" title="Negrita (Ctrl+B)" style="background:transparent;border:none;color:#fff;padding:4px 7px;border-radius:4px;font-size:12px;font-weight:900;cursor:pointer;line-height:1;">B</button>' +
      // Itálica
      '<button type="button" id="ache_rt_italic" title="Cursiva (Ctrl+I)" style="background:transparent;border:none;color:#fff;padding:4px 7px;border-radius:4px;font-size:12px;font-style:italic;font-family:serif;font-weight:700;cursor:pointer;line-height:1;">I</button>' +
      '<div style="width:1px;height:14px;background:rgba(255,255,255,0.2);margin:0 2px;"></div>' +
      // Viñeta
      '<button type="button" id="ache_rt_bullet" title="Lista con viñetas" style="background:transparent;border:none;color:#fff;padding:4px 6px;border-radius:4px;cursor:pointer;display:inline-flex;align-items:center;">' +
      '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><line x1="8" y1="6" x2="21" y2="6"></line><line x1="8" y1="12" x2="21" y2="12"></line><line x1="8" y1="18" x2="21" y2="18"></line><circle cx="4" cy="6" r="1.5" fill="currentColor"></circle><circle cx="4" cy="12" r="1.5" fill="currentColor"></circle><circle cx="4" cy="18" r="1.5" fill="currentColor"></circle></svg>' +
      '</button>' +
      // Enumeración
      '<button type="button" id="ache_rt_num" title="Lista numerada" style="background:transparent;border:none;color:#fff;padding:4px 6px;border-radius:4px;cursor:pointer;display:inline-flex;align-items:center;">' +
      '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><line x1="10" y1="6" x2="21" y2="6"></line><line x1="10" y1="12" x2="21" y2="12"></line><line x1="10" y1="18" x2="21" y2="18"></line><path d="M4 6h2v4"></path><path d="M4 10h4"></path></svg>' +
      '</button>' +
      '<div style="width:1px;height:14px;background:rgba(255,255,255,0.2);margin:0 2px;"></div>' +
      // Tamaño -
      '<button type="button" id="ache_rt_dec_font" title="Disminuir tamaño de letra en esta nota" style="background:transparent;border:none;color:#94a3b8;padding:4px 6px;border-radius:4px;font-size:10px;font-weight:700;cursor:pointer;">A-</button>' +
      // Tamaño +
      '<button type="button" id="ache_rt_inc_font" title="Aumentar tamaño de letra en esta nota" style="background:transparent;border:none;color:#38bdf8;padding:4px 6px;border-radius:4px;font-size:11px;font-weight:800;cursor:pointer;">A+</button>';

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

      var textBlock = val.substring(lineStart, lineEnd);
      var lines = textBlock.split('\n');

      var newLines = lines.map(function (line, idx) {
        if (type === 'bullet') {
          if (/^\s*[•\-\*]\s+/.test(line)) {
            return line.replace(/^\s*[•\-\*]\s+/, '');
          }
          return '• ' + line;
        } else if (type === 'numbered') {
          if (/^\s*\d+[\.\)]\s+/.test(line)) {
            return line.replace(/^\s*\d+[\.\)]\s+/, '');
          }
          return (idx + 1) + '. ' + line;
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

    // Prevenir pérdida de foco al hacer clic en los botones
    bar.querySelectorAll('button').forEach(function (btn) {
      btn.addEventListener('mousedown', function (e) {
        e.preventDefault();
      });
    });

    document.getElementById('ache_rt_bold').addEventListener('click', function () {
      wrapSelectionInActive('**');
    });
    document.getElementById('ache_rt_italic').addEventListener('click', function () {
      wrapSelectionInActive('*');
    });
    document.getElementById('ache_rt_bullet').addEventListener('click', function () {
      toggleLinesPrefix('bullet');
    });
    document.getElementById('ache_rt_num').addEventListener('click', function () {
      toggleLinesPrefix('numbered');
    });
    document.getElementById('ache_rt_dec_font').addEventListener('click', function () {
      if (!activeEl) return;
      var cur = parseFloat(window.getComputedStyle(activeEl).fontSize) || 12;
      activeEl.style.fontSize = Math.max(9, cur - 1) + 'px';
    });
    document.getElementById('ache_rt_inc_font').addEventListener('click', function () {
      if (!activeEl) return;
      var cur = parseFloat(window.getComputedStyle(activeEl).fontSize) || 12;
      activeEl.style.fontSize = Math.min(20, cur + 1) + 'px';
    });

    // Atajos de teclado universales en textareas (Ctrl+B, Ctrl+I)
    document.addEventListener('keydown', function (ev) {
      if ((ev.ctrlKey || ev.metaKey) && (ev.key === 'b' || ev.key === 'B')) {
        var act = document.activeElement;
        if (act && (act.tagName === 'TEXTAREA' || act.tagName === 'INPUT')) {
          ev.preventDefault();
          activeEl = act;
          wrapSelectionInActive('**');
        }
      } else if ((ev.ctrlKey || ev.metaKey) && (ev.key === 'i' || ev.key === 'I')) {
        var act = document.activeElement;
        if (act && (act.tagName === 'TEXTAREA' || act.tagName === 'INPUT')) {
          ev.preventDefault();
          activeEl = act;
          wrapSelectionInActive('*');
        }
      }
    });

    // Detectar selección y posicionar toolbar flotante
    function handleSelection() {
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
    }

    document.addEventListener('selectionchange', function () {
      // Pequeño debounce para no parpadear
      setTimeout(handleSelection, 60);
    });
    document.addEventListener('mouseup', function () {
      setTimeout(handleSelection, 60);
    });
    document.addEventListener('keyup', function () {
      setTimeout(handleSelection, 60);
    });
  }

  function setActiveInstitutionById(id, applyTemplate) {
    var list = getInstitutions();
    var found = list.find(function (x) { return x.id === id; }) || list[0];
    if (!found) return;
    try {
      localStorage.setItem(STORAGE_KEY_ACTIVE, found.id);
    } catch (e) {}
    idbSet('active_institution_id', found.id);
    if (found.fontFamily || found.logoHeight || found.secTitleSize) {
      var currentFmt = getFormatSettings();
      if (found.fontFamily) currentFmt.fontFamily = found.fontFamily;
      if (found.logoHeight) currentFmt.logoHeight = found.logoHeight;
      if (found.secTitleSize) currentFmt.secTitleSize = found.secTitleSize;
      saveFormatSettings(currentFmt, true);
    }
    saveToCloudCustomizations({ activeId: found.id });
    broadcastUpdate(list, found.id);
    refreshUI(applyTemplate);
    if (typeof window.toast === 'function') {
      window.toast('Hospital / Institución: ' + found.name);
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
    optionsHtml += '<option value="__new__">＋ Definir otra institución u hospital…</option>';

    var topSelect = document.getElementById('ache_inst_select');
    if (topSelect) topSelect.innerHTML = optionsHtml;

    var lrSelect = document.getElementById('lr_sel_institucion');
    if (lrSelect) lrSelect.innerHTML = optionsHtml;

    var badge = document.getElementById('ache_inst_tpl_badge');
    if (badge) {
      badge.textContent = 'Plantilla: ' + (active.templateId || 'hc');
    }

    applyInstitutionToDOM(active, !!applyTemplate);
  }

  // APIs globales expuestas
  window.abrirGestorInstituciones = function () {
    openFormatModal('logo');
  };
  window.abrirCentroFormato = function (tab) {
    openFormatModal(tab || 'logo');
  };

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
  function rehydrateCustomizations() {
    if (_isRehydrating) return;
    _isRehydrating = true;

    // 1. Rehydrate from IndexedDB if localStorage was cleared (hard refresh or clear cache)
    Promise.all([
      idbGet('format_settings'),
      idbGet('institutions'),
      idbGet('active_institution_id')
    ]).then(function (results) {
      var idbFormat = results[0];
      var idbList = results[1];
      var idbActive = results[2];

      var localFormatRaw = localStorage.getItem(STORAGE_KEY_FORMAT);
      var localListRaw = localStorage.getItem(STORAGE_KEY_LIST);
      var localActive = localStorage.getItem(STORAGE_KEY_ACTIVE);

      var needsRefresh = false;

      if (!localFormatRaw && idbFormat) {
        try { localStorage.setItem(STORAGE_KEY_FORMAT, JSON.stringify(idbFormat)); } catch (e) {}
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

      // Sync local to IDB if IDB was not populated yet
      if (localFormatRaw && !idbFormat) {
        try { idbSet('format_settings', JSON.parse(localFormatRaw)); } catch (e) {}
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

    // 2. Query Firestore Cloud for persistent customizations
    function attachCloudSync() {
      if (typeof window.ensureFirebase !== 'function') return;
      window.ensureFirebase().then(function (fb) {
        if (!fb || !fb.db || !fb.mods) return;
        var docRef = fb.mods.doc(fb.db, 'settings', 'hospital_customizations');
        fb.mods.getDoc(docRef).then(function (snap) {
          if (snap && snap.exists()) {
            applyCloudCustomizations(snap.data());
          }
        }).catch(function () {});

        try {
          fb.mods.onSnapshot(docRef, function (snap) {
            if (snap && snap.exists()) {
              applyCloudCustomizations(snap.data());
            }
          }, function () {});
        } catch (e) {}

        // Sincronizar también con la flota de clínicas de MediSwift (settings/tenant_fleet_registry)
        try {
          var fleetRef = fb.mods.doc(fb.db, 'settings', 'tenant_fleet_registry');
          fb.mods.getDoc(fleetRef).then(function (snap) {
            if (snap && snap.exists()) {
              applyCloudTenantFleet(snap.data());
            }
          }).catch(function () {});

          fb.mods.onSnapshot(fleetRef, function (snap) {
            if (snap && snap.exists()) {
              applyCloudTenantFleet(snap.data());
            }
          }, function () {});
        } catch (e) {}
      }).catch(function () {});
    }

    if (document.readyState === 'complete') {
      attachCloudSync();
    } else {
      window.addEventListener('load', attachCloudSync);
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
    var filtered = list.filter(function (x) { return x.id !== id; });
    var active = getActiveInstitution();
    var nextActiveId = active.id === id ? filtered[0].id : active.id;

    try {
      localStorage.setItem(STORAGE_KEY_LIST, JSON.stringify(filtered));
      localStorage.setItem(STORAGE_KEY_ACTIVE, nextActiveId);
    } catch (e) {}

    idbSet('institutions', filtered);
    idbSet('active_institution_id', nextActiveId);
    saveToCloudCustomizations({ institutions: filtered, activeId: nextActiveId });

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
    var currentList = getInstitutions();
    var fleetInstitutions = data.registry.map(function (t) {
      if (!t || !t.id) return null;
      var instId = (t.id === 'mediswift-flagship') ? 'mediswift-general' : t.id;
      var existing = currentList.find(function (x) { return x.id === instId; }) || {};
      var logo = (!t.logoUrl || t.logoUrl.indexOf('logo-medicaciudad') !== -1) ? (existing.logoUrl || './logo-mediswift.png') : t.logoUrl;
      return Object.assign({}, existing, {
        id: instId,
        name: t.name || existing.name || (instId === 'medicaciudad' ? 'Hospital Médica de la Ciudad' : 'Institución Médica'),
        logoUrl: logo,
        templateId: existing.templateId || 'hc',
        address: t.address || existing.address || '',
        phone: t.phone || existing.phone || '',
        tagline: t.tagline || existing.tagline || 'Expediente Clínico Oficial',
        clues: t.clues || existing.clues || '',
        oid: t.oid || existing.oid || '',
        licenciaSanitaria: t.licenciaSanitaria || existing.licenciaSanitaria || '',
        responsableSanitario: t.responsableSanitario || existing.responsableSanitario || '',
        cedulaResponsable: t.cedulaResponsable || existing.cedulaResponsable || '',
        rfc: t.rfc || existing.rfc || '',
        emailContacto: t.emailContacto || existing.emailContacto || '',
        fontFamily: (t.theme && t.theme.fontFamily) || existing.fontFamily || 'Inter',
        primaryColor: (t.theme && t.theme.primary) || existing.primaryColor || '#0B2F64',
        logoHeight: existing.logoHeight,
        secTitleSize: existing.secTitleSize,
        updatedAt: t.updatedAt || existing.updatedAt || '2020-01-01T00:00:00.000Z'
      });
    }).filter(Boolean);

    applyCloudCustomizations({ institutions: fleetInstitutions });
  }

  function applyCloudCustomizations(data) {
    if (!data) return;
    var modalBackdrop = document.getElementById('ache_format_modal_backdrop');
    var isModalOpen = modalBackdrop && modalBackdrop.classList.contains('show');

    var changed = false;
    if (data.formatSettings && typeof data.formatSettings === 'object' && !isModalOpen) {
      var currentFormat = getFormatSettings();
      var cloudFormatTime = data.formatSettings.updatedAt ? new Date(data.formatSettings.updatedAt).getTime() : 0;
      var currentFormatTime = currentFormat.updatedAt ? new Date(currentFormat.updatedAt).getTime() : 0;
      if (cloudFormatTime > currentFormatTime && JSON.stringify(currentFormat) !== JSON.stringify(data.formatSettings)) {
        var mergedFormat = Object.assign({}, currentFormat, data.formatSettings);
        try { localStorage.setItem(STORAGE_KEY_FORMAT, JSON.stringify(mergedFormat)); } catch (e) {}
        idbSet('format_settings', mergedFormat);
        applyFormatSettingsToDOM(mergedFormat);
        changed = true;
      }
    }
    if (Array.isArray(data.institutions) && data.institutions.length && !isModalOpen) {
      var sanitizedCloud = data.institutions.map(function (inst) {
        if (!inst) return inst;
        var copy = Object.assign({}, inst);
        if (!copy.logoUrl || copy.logoUrl.indexOf('logo-medicaciudad') !== -1) {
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
        return localTime >= cloudTime ? Object.assign({}, cloud, local) : Object.assign({}, local, cloud);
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
    if (data.activeId && !isModalOpen) {
      var currentActive = localStorage.getItem(STORAGE_KEY_ACTIVE);
      if (currentActive !== String(data.activeId)) {
        try { localStorage.setItem(STORAGE_KEY_ACTIVE, String(data.activeId)); } catch (e) {}
        idbSet('active_institution_id', String(data.activeId));
        changed = true;
      }
    }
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
