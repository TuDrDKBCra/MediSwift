import fs from 'fs';
import path from 'path';

const acheJsPath = 'C:/Users/Jose/OneDrive/Desktop/ache-swift/instituciones-manager.js';
const acheHtmlPath = 'C:/Users/Jose/OneDrive/Desktop/ache-swift/index.html';

const mirrorJsPath = 'c:/Users/Jose/Desktop/Proyectos/MedicaCiudad/public/ache-swift/instituciones-manager.js';
const mirrorHtmlPath = 'c:/Users/Jose/Desktop/Proyectos/MedicaCiudad/public/ache-swift/index.html';

// 1. Build the complete upgraded instituciones-manager.js code
const upgradedJsCode = `/**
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

  try {
    if ('BroadcastChannel' in window) {
      channel = new BroadcastChannel(CHANNEL_NAME);
      channel.onmessage = function (ev) {
        var data = ev.data;
        if (!data) return;
        if (data.type === 'ACHE_SWIFT_INSTITUTION_UPDATED') {
          if (Array.isArray(data.institutions)) {
            try { localStorage.setItem(STORAGE_KEY_LIST, JSON.stringify(data.institutions)); } catch (e) {}
          }
          if (data.activeId) {
            try { localStorage.setItem(STORAGE_KEY_ACTIVE, String(data.activeId)); } catch (e) {}
          }
          refreshUI(false);
        } else if (data.type === 'ACHE_SWIFT_FORMAT_UPDATED') {
          if (data.formatSettings) {
            try { localStorage.setItem(STORAGE_KEY_FORMAT, JSON.stringify(data.formatSettings)); } catch (e) {}
            applyFormatSettingsToDOM(data.formatSettings);
          }
        }
      };
    }
  } catch (e) {}

  function slugify(str) {
    return (
      String(str || '')
        .toLowerCase()
        .normalize('NFD')
        .replace(/[\\u0300-\\u036f]/g, '')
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
    if (/^[a-zA-Z]:\\\\/.test(s)) {
      return 'file:///' + s.replace(/\\\\/g, '/');
    }
    return s;
  }

  function getDefaultLogoSrc() {
    return './assets/logo-medicaciudad.png';
  }

  function getDefaults() {
    return [
      {
        id: 'medicaciudad',
        name: 'Hospital Médica de la Ciudad',
        logoUrl: './assets/logo-medicaciudad.png',
        templateId: 'hc',
        address: 'Av. Fco. I. Madero 714, Primera, 21100 Mexicali, B.C.',
        phone: 'Tel. 686 552 5220',
        tagline: 'Urgencias 24 hrs · Mexicali, B.C.',
        clues: 'BCSMS000720',
        accentColor: '#1F4E79',
        paperMargin: 'normal',
        topMarginMm: 0,
      },
      {
        id: 'mediswift-general',
        name: 'MediSwift Clinical Platform',
        logoUrl: './assets/logo-mediswift.png',
        templateId: 'hc',
        address: 'Consultorio y Hospital General',
        phone: '',
        tagline: 'Expediente Clínico Oficial NOM-004-SSA3-2012',
        clues: 'BCSMS000720',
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
          var mcIdx = parsed.findIndex(function (x) {
            return x.id === 'medicaciudad' || (x.name && x.name.indexOf('Médica de la Ciudad') !== -1);
          });
          if (mcIdx > 0) {
            var mc = parsed.splice(mcIdx, 1)[0];
            parsed.unshift(mc);
          } else if (mcIdx === -1) {
            parsed.unshift(getDefaults()[0]);
          }
          parsed.forEach(function (inst) {
            if (inst.id === 'medicaciudad' || (inst.name && inst.name.indexOf('Médica de la Ciudad') !== -1)) {
              if (!inst.logoUrl || inst.logoUrl.indexOf('mediswift') !== -1) {
                inst.logoUrl = './assets/logo-medicaciudad.png';
              }
            }
          });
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
    var mc = list.find(function (x) { return x.id === 'medicaciudad'; });
    return mc || list[0];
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
    var merged = Object.assign({}, DEFAULT_FORMAT, settings);
    try {
      localStorage.setItem(STORAGE_KEY_FORMAT, JSON.stringify(merged));
    } catch (e) {}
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

  function getFontFamilyCSS(name) {
    switch (name) {
      case 'Roboto':
        return "'Roboto', 'Segoe UI', system-ui, sans-serif";
      case 'Outfit':
        return "'Outfit', 'Inter', system-ui, sans-serif";
      case 'Arial':
        return "Arial, Helvetica, sans-serif";
      case 'Times New Roman':
        return "'Times New Roman', Times, serif";
      case 'Inter':
      default:
        return "'Inter', system-ui, -apple-system, sans-serif";
    }
  }

  function applyFormatSettingsToDOM(settings) {
    if (!settings) settings = getFormatSettings();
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
      '.header .logo-box img, #doc_hc .logo-box img, #ne_logo_img, #ic_logo_img, #rm_logo, #doc_hc_ped .logo-box img, #doc_hc_rn .logo-box img, #doc_consent .logo-box img, .print-running-header img { height: ' + logoH + 'px !important; max-height: ' + (logoH + 12) + 'px !important; max-width: 380px !important; object-fit: contain !important; }';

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
        img.style.height = logoH + 'px';
        img.style.maxHeight = (logoH + 12) + 'px';
        img.style.maxWidth = '380px';
        img.style.objectFit = 'contain';
      });
    });
  }

  function broadcastUpdate(institutions, activeId) {
    if (!channel) return;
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
    var logo = inst.logoUrl || './assets/logo-medicaciudad.png';
    if (inst.id === 'medicaciudad' || (inst.name && inst.name.indexOf('Médica de la Ciudad') !== -1)) {
      if (!logo || logo.indexOf('mediswift') !== -1) {
        logo = './assets/logo-medicaciudad.png';
        inst.logoUrl = logo;
      }
    }
    var name = inst.name || 'Hospital Médica de la Ciudad';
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
        'Confidencial · NOM-004-SSA3-2012';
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
        '<div style="font-size:9px;color:#64748b;margin-top:2px;">Confidencial · Expediente Clínico NOM-004-SSA3-2012</div>';
    });

    if (applyTemplate && inst.templateId) {
      var tpl = String(inst.templateId).trim();
      var docModes = { hc: 1, hc_ped: 1, hc_rn: 1, evol: 1, interconsulta: 1, consent: 1 };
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
          '<button type="button" id="ache_btn_toggle_rail" onclick="if(typeof toggleLeftRail===\\'function\\')toggleLeftRail();" style="padding:4px 8px;border-radius:6px;border:1px solid #cbd5e1;background:#f8fafc;color:#334155;font-size:11px;font-weight:700;cursor:pointer;" title="Colapsar o expandir barra lateral izquierda">☰ Panel</button>' +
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
              openFormatModal('logo');
              refreshUI(false);
              return;
            }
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
      modalBackdrop.innerHTML =
        '<div class="publish-modal" style="width:min(840px,96vw);max-height:92vh;display:flex;flex-direction:column;padding:0;box-sizing:border-box;background:#fff;border-radius:14px;box-shadow:0 20px 40px rgba(15,23,42,0.25);overflow:hidden;">' +
        
        // Cabecera del modal
        '<div style="display:flex;justify-content:space-between;align-items:center;background:#0B2F64;color:#ffffff;padding:14px 20px;">' +
        '<div>' +
        '<h3 style="margin:0;color:#ffffff;font-size:16px;font-weight:800;letter-spacing:0.5px;">📐 CENTRO DE FORMATO Y MAQUETACIÓN</h3>' +
        '<div style="font-size:11px;color:#93c5fd;margin-top:2px;">Ajuste visual del membrete, tipografías, recuadros y acceso unificado a módulos</div>' +
        '</div>' +
        '<button type="button" id="ache_format_modal_close" style="background:transparent;border:none;color:#ffffff;font-size:18px;cursor:pointer;padding:4px 8px;border-radius:6px;line-height:1;">✕</button>' +
        '</div>' +

        // Barra de pestañas (Tabs)
        '<div style="display:flex;background:#f8fafc;border-bottom:1px solid #cbd5e1;padding:6px 14px;gap:6px;overflow-x:auto;">' +
        '<button type="button" class="ache-hub-tab active" data-tab="logo" style="padding:7px 12px;border-radius:6px;border:none;background:#0284c7;color:#fff;font-size:12px;font-weight:700;cursor:pointer;display:inline-flex;align-items:center;gap:6px;">🏢 Logotipo y Encabezado</button>' +
        '<button type="button" class="ache-hub-tab" data-tab="typo" style="padding:7px 12px;border-radius:6px;border:none;background:transparent;color:#475569;font-size:12px;font-weight:700;cursor:pointer;display:inline-flex;align-items:center;gap:6px;">🔤 Tipografía y Letras</button>' +
        '<button type="button" class="ache-hub-tab" data-tab="boxes" style="padding:7px 12px;border-radius:6px;border:none;background:transparent;color:#475569;font-size:12px;font-weight:700;cursor:pointer;display:inline-flex;align-items:center;gap:6px;">📦 Recuadros y Cuadrícula</button>' +
        '<button type="button" class="ache-hub-tab" data-tab="modules" style="padding:7px 12px;border-radius:6px;border:none;background:transparent;color:#475569;font-size:12px;font-weight:700;cursor:pointer;display:inline-flex;align-items:center;gap:6px;">⚙️ Módulos y Sistema</button>' +
        '</div>' +

        // Contenido del modal con scroll
        '<div style="flex:1;overflow-y:auto;padding:18px 20px;">' +

        // TAB 1: LOGOTIPO Y ENCABEZADO
        '<div id="ache_tab_logo" class="ache-hub-panel">' +
        '<div style="display:grid;grid-template-columns:1fr 1fr;gap:14px;margin-bottom:14px;">' +
        '<div>' +
        '<label style="font-size:11.5px;font-weight:700;color:#1e293b;display:block;margin-bottom:4px;">Hospital o Institución Activa</label>' +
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
        '<input type="text" id="ache_hub_logo_url" placeholder="./assets/logo-medicaciudad.png" style="width:100%;padding:8px 10px;border:1px solid #cbd5e1;border-radius:6px;font-size:12px;font-family:monospace;">' +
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
        '<button type="button" class="btn-ui muted" onclick="window.AcheFormatManager.setLogoSizePreset(98)" style="font-size:10.5px;padding:2px 8px;font-weight:800;color:#0284c7;">98 px (Estándar)</button>' +
        '<button type="button" class="btn-ui muted" onclick="window.AcheFormatManager.setLogoSizePreset(120)" style="font-size:10.5px;padding:2px 8px;">120 px (Grande)</button>' +
        '</div>' +
        '<span style="font-size:10.5px;color:#64748b;">140 px (Máximo)</span>' +
        '</div>' +
        '</div>' +

        // VISTA PREVIA EN VIVO DEL ENCABEZADO
        '<div style="border:1px solid #cbd5e1;border-radius:10px;padding:12px;background:#ffffff;margin-bottom:14px;">' +
        '<div style="font-size:10px;font-weight:800;color:#64748b;text-transform:uppercase;margin-bottom:6px;">Vista Previa en Vivo del Encabezado (Simulación en Escala Real)</div>' +
        '<div id="ache_hub_pv_container" style="display:flex;justify-content:center;align-items:center;min-height:110px;border:1px dashed #e2e8f0;border-radius:8px;padding:10px;background:#fafafa;">' +
        '<img id="ache_hub_pv_img" src="./assets/logo-medicaciudad.png" alt="Vista previa de logo" style="height:98px;max-height:115px;max-width:380px;object-fit:contain;transition:height 0.1s ease;">' +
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
        '<div style="margin-bottom:16px;">' +
        '<label style="font-size:12.5px;font-weight:800;color:#0f172a;display:block;margin-bottom:6px;">Familia Tipográfica Institucional</label>' +
        '<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(140px,1fr));gap:8px;" id="ache_hub_font_options">' +
        '<button type="button" class="btn-ui muted font-opt-btn active" data-font="Inter" style="font-family:Inter,sans-serif;font-size:12px;padding:8px;border-radius:8px;border:2px solid #0284c7;background:#e0f2fe;font-weight:700;color:#0369a1;">Inter (Moderna)</button>' +
        '<button type="button" class="btn-ui muted font-opt-btn" data-font="Outfit" style="font-family:Outfit,sans-serif;font-size:12px;padding:8px;border-radius:8px;border:1px solid #cbd5e1;background:#fff;font-weight:700;color:#0f172a;">Outfit (Médica)</button>' +
        '<button type="button" class="btn-ui muted font-opt-btn" data-font="Roboto" style="font-family:Roboto,sans-serif;font-size:12px;padding:8px;border-radius:8px;border:1px solid #cbd5e1;background:#fff;font-weight:700;color:#0f172a;">Roboto (Formal)</button>' +
        '<button type="button" class="btn-ui muted font-opt-btn" data-font="Arial" style="font-family:Arial,sans-serif;font-size:12px;padding:8px;border-radius:8px;border:1px solid #cbd5e1;background:#fff;font-weight:700;color:#0f172a;">Arial (Universal)</button>' +
        '<button type="button" class="btn-ui muted font-opt-btn" data-font="Times New Roman" style="font-family:Times New Roman,serif;font-size:12px;padding:8px;border-radius:8px;border:1px solid #cbd5e1;background:#fff;font-weight:700;color:#0f172a;">Times (Clásica)</button>' +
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

        // VISTA PREVIA SIMULADA DE TEXTO
        '<div style="border:1px solid #cbd5e1;border-radius:8px;padding:10px;background:#ffffff;">' +
        '<div style="font-size:10px;font-weight:800;color:#64748b;text-transform:uppercase;margin-bottom:6px;">Demostración Tipográfica en Tiempo Real</div>' +
        '<div id="ache_hub_sample_sec" style="background:#1F4E79;color:#fff;font-weight:700;font-size:12px;padding:4px 8px;border-radius:2px 2px 0 0;">EXPLORACIÓN FÍSICA Y EVOLUCIÓN</div>' +
        '<div style="border:1px solid #1F4E79;border-top:none;padding:6px;background:#fff;">' +
        '<div id="ache_hub_sample_lbl" style="background:#e0f2fe;color:#1a3a5c;font-weight:700;font-size:9px;padding:2px 5px;text-transform:uppercase;margin-bottom:3px;border-radius:2px;">SIGNOS Y SÍNTOMAS PRINCIPALES</div>' +
        '<div id="ache_hub_sample_val" style="font-size:12.5px;color:#0f172a;line-height:1.4;">Paciente consciente, orientado en tiempo y espacio. Funciones vitales dentro de parámetros normales. Presión arterial: 120/80 mmHg, Frecuencia cardíaca: 72 lpm.</div>' +
        '</div>' +
        '</div>' +
        '</div>' + // Fin tab typo

        // TAB 3: RECUADROS Y CUADRÍCULA
        '<div id="ache_tab_boxes" class="ache-hub-panel" style="display:none;">' +
        '<div style="margin-bottom:14px;">' +
        '<label style="font-size:12.5px;font-weight:800;color:#0f172a;display:block;margin-bottom:6px;">Densidad de Recuadros y Cuadrícula Clínica</label>' +
        '<div style="display:grid;grid-template-columns:repeat(3,1fr);gap:10px;">' +
        
        '<div class="density-card" data-density="compact" onclick="window.AcheFormatManager.setDensityPreset(\\'compact\\')" style="border:1px solid #cbd5e1;border-radius:8px;padding:10px;cursor:pointer;background:#fff;text-align:center;">' +
        '<strong style="font-size:12px;color:#0f172a;display:block;margin-bottom:4px;">Compacto</strong>' +
        '<span style="font-size:10.5px;color:#64748b;">Máximo contenido en 1 página de impresión. Espacio quirúrgico mínimo.</span>' +
        '</div>' +

        '<div class="density-card active" data-density="standard" onclick="window.AcheFormatManager.setDensityPreset(\\'standard\\')" style="border:2px solid #0284c7;border-radius:8px;padding:10px;cursor:pointer;background:#e0f2fe;text-align:center;">' +
        '<strong style="font-size:12px;color:#0369a1;display:block;margin-bottom:4px;">Estándar (Recomendado)</strong>' +
        '<span style="font-size:10.5px;color:#0369a1;">Balance clínico oficial NOM-004. Cómodo para lectura y captura.</span>' +
        '</div>' +

        '<div class="density-card" data-density="spacious" onclick="window.AcheFormatManager.setDensityPreset(\\'spacious\\')" style="border:1px solid #cbd5e1;border-radius:8px;padding:10px;cursor:pointer;background:#fff;text-align:center;">' +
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

        // TAB 4: MÓDULOS Y SISTEMA (UNIFICACIÓN DE MENÚS DISPERSOS)
        '<div id="ache_tab_modules" class="ache-hub-panel" style="display:none;">' +
        '<div style="font-size:12px;color:#64748b;margin-bottom:12px;">Acceso rápido y centralizado a todos los módulos y sub-ventanas del sistema:</div>' +
        '<div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;">' +

        '<div style="background:#f8fafc;border:1px solid #cbd5e1;border-radius:8px;padding:12px;display:flex;flex-direction:column;justify-content:space-between;gap:8px;">' +
        '<div>' +
        '<strong style="font-size:12.5px;color:#0f172a;display:block;">🏥 Gestor de Aseguradoras</strong>' +
        '<span style="font-size:11px;color:#64748b;">Plantillas Quálitas, CHUBB, AXA, formatos de cobro y tarifarios.</span>' +
        '</div>' +
        '<button type="button" class="btn-ui muted" onclick="closeFormatModal();if(typeof abrirGestorAseguradoras===\\'function\\')abrirGestorAseguradoras();" style="align-self:flex-start;font-size:11px;font-weight:700;color:#0284c7;">Abrir Aseguradoras →</button>' +
        '</div>' +

        '<div style="background:#f8fafc;border:1px solid #cbd5e1;border-radius:8px;padding:12px;display:flex;flex-direction:column;justify-content:space-between;gap:8px;">' +
        '<div>' +
        '<strong style="font-size:12.5px;color:#0f172a;display:block;">☁️ Sincronización en la Nube</strong>' +
        '<span style="font-size:11px;color:#64748b;">Conexión Firestore, respaldo automático de expedientes y estado online.</span>' +
        '</div>' +
        '<button type="button" class="btn-ui muted" onclick="closeFormatModal();if(typeof abrirCloudModal===\\'function\\')abrirCloudModal();" style="align-self:flex-start;font-size:11px;font-weight:700;color:#0284c7;">Configurar Nube →</button>' +
        '</div>' +

        '<div style="background:#f8fafc;border:1px solid #cbd5e1;border-radius:8px;padding:12px;display:flex;flex-direction:column;justify-content:space-between;gap:8px;">' +
        '<div>' +
        '<strong style="font-size:12.5px;color:#0f172a;display:block;">🎨 Paletas de Colores de la App</strong>' +
        '<span style="font-size:11px;color:#64748b;">Simulador de temas: Azul Clínico, Verde Teal, Slate Ejecutivo o Nocturno.</span>' +
        '</div>' +
        '<button type="button" class="btn-ui muted" onclick="closeFormatModal();if(typeof abrirCustomizadorTema===\\'function\\')abrirCustomizadorTema();" style="align-self:flex-start;font-size:11px;font-weight:700;color:#0284c7;">Simular Paleta →</button>' +
        '</div>' +

        '<div style="background:#f8fafc;border:1px solid #cbd5e1;border-radius:8px;padding:12px;display:flex;flex-direction:column;justify-content:space-between;gap:8px;">' +
        '<div>' +
        '<strong style="font-size:12.5px;color:#0f172a;display:block;">⌨️ Atajos de Teclado</strong>' +
        '<span style="font-size:11px;color:#64748b;">Navegación ultrarrápida por secciones (Alt+1 a Alt+9, Ctrl+K, Ctrl+P).</span>' +
        '</div>' +
        '<button type="button" class="btn-ui muted" onclick="closeFormatModal();if(typeof abrirAsignarComandos===\\'function\\')abrirAsignarComandos();" style="align-self:flex-start;font-size:11px;font-weight:700;color:#0284c7;">Ver Atajos →</button>' +
        '</div>' +

        '<div style="background:#f8fafc;border:1px solid #cbd5e1;border-radius:8px;padding:12px;display:flex;flex-direction:column;justify-content:space-between;gap:8px;grid-column:span 2;">' +
        '<div>' +
        '<strong style="font-size:12.5px;color:#0f172a;display:block;">🛡️ Suite de Calidad y Validación NOM-004</strong>' +
        '<span style="font-size:11px;color:#64748b;">Auditoría de campos clínicos obligatorios, firma digital y bitácora de trazabilidad.</span>' +
        '</div>' +
        '<button type="button" class="btn-ui muted" onclick="closeFormatModal();if(typeof abrirQualitySuite===\\'function\\')abrirQualitySuite();" style="align-self:flex-start;font-size:11px;font-weight:700;color:#0284c7;">Auditar Documento →</button>' +
        '</div>' +

        '</div>' +
        '</div>' + // Fin tab modules

        '</div>' + // Fin body

        // Footer con acciones principales
        '<div style="display:flex;justify-content:space-between;align-items:center;background:#f8fafc;border-top:1px solid #cbd5e1;padding:12px 20px;">' +
        '<button type="button" id="ache_format_reset_btn" class="btn-ui muted" style="font-size:11.5px;">Restablecer Predeterminados</button>' +
        '<div style="display:flex;gap:8px;">' +
        '<button type="button" id="ache_format_cancel_btn" class="btn-ui muted" style="font-size:11.5px;">Cancelar</button>' +
        '<button type="button" id="ache_format_save_btn" class="btn-ui primary" style="font-weight:800;font-size:12px;">✓ Guardar y Aplicar</button>' +
        '</div>' +
        '</div>' +

        '</div>';

      document.body.appendChild(modalBackdrop);

      // Eventos del modal
      document.getElementById('ache_format_modal_close').addEventListener('click', closeFormatModal);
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

      // Botones de Familia Tipográfica
      var fontBtns = modalBackdrop.querySelectorAll('.font-opt-btn');
      fontBtns.forEach(function (fb) {
        fb.addEventListener('click', function () {
          fontBtns.forEach(function (b) {
            b.style.border = '1px solid #cbd5e1';
            b.style.background = '#fff';
            b.style.color = '#0f172a';
            b.classList.remove('active');
          });
          this.style.border = '2px solid #0284c7';
          this.style.background = '#e0f2fe';
          this.style.color = '#0369a1';
          this.classList.add('active');

          var font = this.getAttribute('data-font');
          var sampleSec = document.getElementById('ache_hub_sample_sec');
          if (sampleSec && sampleSec.parentNode) {
            sampleSec.parentNode.style.fontFamily = getFontFamilyCSS(font);
          }
        });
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
      document.getElementById('ache_format_save_btn').addEventListener('click', function () {
        var activeInst = getActiveInstitution();
        var newInstName = document.getElementById('ache_hub_inst_name').value.trim() || activeInst.name;
        var newLogoUrl = cleanImageUrlOrPath(document.getElementById('ache_hub_logo_url').value) || activeInst.logoUrl;
        var newTpl = document.getElementById('ache_hub_inst_tpl').value.trim() || activeInst.templateId || 'hc';
        var newPhone = document.getElementById('ache_hub_inst_phone').value.trim();
        var newAddr = document.getElementById('ache_hub_inst_addr').value.trim();

        // 1. Guardar cambios en la institución activa
        var list = getInstitutions();
        var foundIdx = list.findIndex(function (x) { return x.id === activeInst.id; });
        var updatedInst = Object.assign({}, activeInst, {
          name: newInstName,
          logoUrl: newLogoUrl,
          templateId: newTpl,
          phone: newPhone,
          address: newAddr,
          updatedAt: new Date().toISOString(),
        });
        if (foundIdx >= 0) list[foundIdx] = updatedInst;
        else list.push(updatedInst);

        try {
          localStorage.setItem(STORAGE_KEY_LIST, JSON.stringify(list));
        } catch (e) {}
        broadcastUpdate(list, updatedInst.id);

        // 2. Guardar ajustes de formato
        var selectedFontBtn = modalBackdrop.querySelector('.font-opt-btn.active');
        var selectedFont = selectedFontBtn ? selectedFontBtn.getAttribute('data-font') : 'Inter';
        var selectedDensityCard = modalBackdrop.querySelector('.density-card.active');
        var selectedDensity = selectedDensityCard ? selectedDensityCard.getAttribute('data-density') : 'standard';

        var newFormat = {
          logoHeight: Number(document.getElementById('ache_hub_logo_slider').value) || 98,
          fontFamily: selectedFont,
          secTitleSize: Number(document.getElementById('ache_hub_sec_slider').value) || 12,
          lblSize: Number(document.getElementById('ache_hub_lbl_slider').value) || 9,
          valSize: Number(document.getElementById('ache_hub_val_slider').value) || 12.5,
          boxDensity: selectedDensity,
          boxPaddingY: Number(document.getElementById('ache_hub_pad_slider').value) || 3.5,
          boxPaddingX: Number(document.getElementById('ache_hub_pad_slider').value) * 1.7,
          boxMinHeight: Number(document.getElementById('ache_hub_minh_slider').value) || 28,
        };

        saveFormatSettings(newFormat, true);
        refreshUI(false);
        closeFormatModal();
        if (typeof window.toast === 'function') {
          window.toast('Formato y maquetación aplicados correctamente');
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

  function populateModalWithValues(inst, format) {
    if (!inst) inst = getActiveInstitution();
    if (!format) format = getFormatSettings();

    document.getElementById('ache_hub_inst_name').value = inst.name || '';
    document.getElementById('ache_hub_inst_tpl').value = inst.templateId || 'hc';
    document.getElementById('ache_hub_logo_url').value = inst.logoUrl || '';
    document.getElementById('ache_hub_inst_phone').value = inst.phone || '';
    document.getElementById('ache_hub_inst_addr').value = inst.address || '';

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
    var fontBtns = document.querySelectorAll('#ache_hub_font_options .font-opt-btn');
    fontBtns.forEach(function (btn) {
      if (btn.getAttribute('data-font') === format.fontFamily) {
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

    // Samples
    var sampleSec = document.getElementById('ache_hub_sample_sec');
    if (sampleSec) {
      sampleSec.style.fontSize = (format.secTitleSize || 12) + 'px';
      if (sampleSec.parentNode) sampleSec.parentNode.style.fontFamily = getFontFamilyCSS(format.fontFamily);
    }
    var sampleLbl = document.getElementById('ache_hub_sample_lbl');
    if (sampleLbl) sampleLbl.style.fontSize = (format.lblSize || 9) + 'px';
    var sampleVal = document.getElementById('ache_hub_sample_val');
    if (sampleVal) sampleVal.style.fontSize = (format.valSize || 12.5) + 'px';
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
      '<button type="button" id="ache_rt_bullet" title="Lista con Viñetas (•)" style="background:transparent;border:none;color:#fff;padding:4px 6px;border-radius:4px;cursor:pointer;display:inline-flex;align-items:center;">' +
      '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><line x1="8" y1="6" x2="21" y2="6"></line><line x1="8" y1="12" x2="21" y2="12"></line><line x1="8" y1="18" x2="21" y2="18"></line><circle cx="4" cy="6" r="1.5" fill="currentColor"></circle><circle cx="4" cy="12" r="1.5" fill="currentColor"></circle><circle cx="4" cy="18" r="1.5" fill="currentColor"></circle></svg>' +
      '</button>' +
      // Enumeración
      '<button type="button" id="ache_rt_num" title="Lista Numerada (1, 2, 3)" style="background:transparent;border:none;color:#fff;padding:4px 6px;border-radius:4px;cursor:pointer;display:inline-flex;align-items:center;">' +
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

      var lineStart = val.lastIndexOf('\\n', start - 1) + 1;
      var lineEnd = val.indexOf('\\n', end);
      if (lineEnd === -1) lineEnd = val.length;

      var textBlock = val.substring(lineStart, lineEnd);
      var lines = textBlock.split('\\n');

      var newLines = lines.map(function (line, idx) {
        if (type === 'bullet') {
          if (/^\\s*[•\\-\\*]\\s+/.test(line)) {
            return line.replace(/^\\s*[•\\-\\*]\\s+/, '');
          }
          return '• ' + line;
        } else if (type === 'numbered') {
          if (/^\\s*\\d+[\\.\\)]\\s+/.test(line)) {
            return line.replace(/^\\s*\\d+[\\.\\)]\\s+/, '');
          }
          return (idx + 1) + '. ' + line;
        }
        return line;
      });

      var replaced = newLines.join('\\n');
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

  window.AcheInstituciones = {
    getInstitutions: getInstitutions,
    getActiveInstitution: getActiveInstitution,
    getActive: getActiveInstitution,
    setActiveInstitutionById: setActiveInstitutionById,
    openModal: function () { openFormatModal('logo'); },
    refreshUI: refreshUI,
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', function () {
      refreshUI(false);
    });
  } else {
    refreshUI(false);
  }
})();
`;

// Write to both places
fs.writeFileSync(acheJsPath, upgradedJsCode, 'utf8');
console.log('Updated:', acheJsPath);

fs.writeFileSync(mirrorJsPath, upgradedJsCode, 'utf8');
console.log('Updated:', mirrorJsPath);
