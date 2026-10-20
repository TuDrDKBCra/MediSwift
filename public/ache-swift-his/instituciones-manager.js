/**
 * Ache-Swift · Gestor y Selector de Hospitales / Instituciones y Plantillas con Logo
 * Sincronizado 1:1 con MediSwift (ache_swift_institutions_v1 / ache_swift_active_institution_id)
 */
(function () {
  'use strict';

  var STORAGE_KEY_LIST = 'ache_swift_institutions_v1';
  var STORAGE_KEY_ACTIVE = 'ache_swift_active_institution_id';
  var CHANNEL_NAME = 'ache_swift_mediswift_bridge';
  var channel = null;

  try {
    if ('BroadcastChannel' in window) {
      channel = new BroadcastChannel(CHANNEL_NAME);
      channel.onmessage = function (ev) {
        var data = ev.data;
        if (!data || data.type !== 'ACHE_SWIFT_INSTITUTION_UPDATED') return;
        if (Array.isArray(data.institutions)) {
          try {
            localStorage.setItem(STORAGE_KEY_LIST, JSON.stringify(data.institutions));
          } catch (e) {}
        }
        if (data.activeId) {
          try {
            localStorage.setItem(STORAGE_KEY_ACTIVE, String(data.activeId));
          } catch (e) {}
        }
        refreshUI(false);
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
    var img = document.querySelector('#doc_hc .logo-box img');
    if (img && img.getAttribute('src') && img.getAttribute('src').indexOf('medicaciudad') !== -1) {
      return img.getAttribute('src');
    }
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
          var mc = parsed.find(function (x) { return x.id === 'medicaciudad'; });
          if (mc && (!mc.logoUrl || mc.logoUrl.indexOf('mediswift') !== -1)) {
            mc.logoUrl = './assets/logo-medicaciudad.png';
          }
          return parsed;
        }
      }
    } catch (e) {}
    var defs = getDefaults();
    try {
      localStorage.setItem(STORAGE_KEY_LIST, JSON.stringify(defs));
    } catch (e) {}
    return defs;
  }

  function getActiveInstitution() {
    var list = getInstitutions();
    try {
      var activeId = localStorage.getItem(STORAGE_KEY_ACTIVE);
      if (activeId && activeId !== 'mediswift-general') {
        for (var i = 0; i < list.length; i++) {
          if (list[i].id === activeId) return list[i];
        }
      }
      var medCiu = list.find(function (x) { return x.id === 'medicaciudad'; });
      if (medCiu) {
        try { localStorage.setItem(STORAGE_KEY_ACTIVE, 'medicaciudad'); } catch (e) {}
        return medCiu;
      }
    } catch (e) {}
    return list[0] || getDefaults()[0];
  }

  function broadcastUpdate(list, activeId) {
    var payload = {
      type: 'ACHE_SWIFT_INSTITUTION_UPDATED',
      institutions: list,
      activeId: activeId,
      timestamp: Date.now(),
    };
    try {
      if (channel) channel.postMessage(payload);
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
    var tagline = inst.tagline || '';

    // 1. Actualizar todos los logos en formatos de Ache-Swift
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

    // 2. Actualizar cabecera y pie de página de impresión continua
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

    // 3. Actualizar campos de establecimiento y domicilio en Sección 14 (Ficha del médico / establecimiento)
    var estabInputs = document.querySelectorAll('[name="med_estab"]');
    estabInputs.forEach(function (inp) {
      inp.value = name;
    });
    var domInputs = document.querySelectorAll('[name="med_dom"]');
    domInputs.forEach(function (inp) {
      if (address) inp.value = address;
    });

    // 4. Actualizar subtítulos institucionales en interconsulta / evolución / pies estáticos
    document.querySelectorAll('.doc-footer-static').forEach(function (foot) {
      var addrLine = [address, phone].filter(Boolean).join(' · ');
      foot.innerHTML =
        '<div style="font-weight:700;margin-bottom:2px;">' +
        escapeHtml(name) +
        '</div>' +
        (addrLine ? '<div>' + escapeHtml(addrLine) + '</div>' : '') +
        '<div style="font-size:9px;color:#64748b;margin-top:2px;">Confidencial · Expediente Clínico NOM-004-SSA3-2012</div>';
    });

    // 5. Si se solicita cargar la plantilla predeterminada de esta institución
    if (applyTemplate && inst.templateId) {
      var tpl = String(inst.templateId).trim();
      var docModes = { hc: 1, hc_ped: 1, hc_rn: 1, evol: 1, interconsulta: 1, consent: 1 };
      if (docModes[tpl] && typeof window.cambiarModoDocumento === 'function') {
        window.cambiarModoDocumento(tpl, true);
      } else {
        // Verificar si corresponde a una aseguradora o plantilla en #sel_aseg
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
  }

  function escapeHtml(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function injectBarAndModal() {
    if (document.getElementById('ache_inst_bar')) return;

    // 1. Barra superior en el área del documento (arriba de la hoja blanca)
    var printArea = document.getElementById('print-area');
    if (printArea && printArea.parentNode) {
      var bar = document.createElement('div');
      bar.id = 'ache_inst_bar';
      bar.className = 'no-print';
      bar.style.cssText =
        'max-width:210mm;margin:0 auto 12px;padding:8px 14px;background:#ffffff;border:1px solid #cbd5e1;border-radius:10px;box-shadow:0 2px 8px rgba(15,23,42,0.06);display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:10px;font-family:Inter,system-ui,sans-serif;position:relative;z-index:20;';
      bar.innerHTML =
        '<div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap;min-width:0;">' +
        '<button type="button" id="ache_btn_toggle_rail" onclick="if(typeof toggleLeftRail===\'function\')toggleLeftRail();" style="padding:4px 8px;border-radius:6px;border:1px solid #cbd5e1;background:#f8fafc;color:#334155;font-size:11px;font-weight:700;cursor:pointer;" title="Colapsar o expandir barra lateral izquierda">☰ Panel</button>' +
        '<span style="font-size:11.5px;font-weight:800;color:#0f172a;text-transform:uppercase;letter-spacing:0.3px;display:inline-flex;align-items:center;gap:5px;">Institución / Hospital:</span>' +
        '<select id="ache_inst_select" aria-label="Elegir hospital o institución" style="padding:5px 10px;border:1px solid #94a3b8;border-radius:6px;font-size:12px;font-weight:700;color:#0f172a;background:#f8fafc;cursor:pointer;max-width:300px;position:relative;z-index:21;"></select>' +
        '<span id="ache_inst_tpl_badge" style="font-size:10.5px;font-weight:700;padding:2px 8px;border-radius:999px;background:#e0f2fe;color:#0369a1;border:1px solid #bae6fd;font-family:monospace;"></span>' +
        '</div>' +
        '<div style="display:flex;align-items:center;gap:6px;">' +
        '<button type="button" id="ache_btn_edit_inst" style="padding:5px 10px;border-radius:6px;border:1px solid #cbd5e1;background:#f8fafc;color:#1e293b;font-size:11px;font-weight:700;cursor:pointer;">Configurar actual</button>' +
        '<button type="button" id="ache_btn_new_inst" style="padding:5px 11px;border-radius:6px;border:none;background:#0284c7;color:#ffffff;font-size:11px;font-weight:700;cursor:pointer;">＋ Definir Institución</button>' +
        '</div>';
      printArea.parentNode.insertBefore(bar, printArea);

      var sel = document.getElementById('ache_inst_select');
      if (sel) {
        sel.addEventListener('change', function () {
          if (this.value === '__new__') {
            openInstitutionModal(null);
            refreshUI(false);
            return;
          }
          setActiveInstitutionById(this.value, true);
        });
      }
      var btnEdit = document.getElementById('ache_btn_edit_inst');
      if (btnEdit) {
        btnEdit.addEventListener('click', function () {
          openInstitutionModal(getActiveInstitution());
        });
      }
      var btnNew = document.getElementById('ache_btn_new_inst');
      if (btnNew) {
        btnNew.addEventListener('click', function () {
          openInstitutionModal(null);
        });
      }
    }

    // 2. Selector rápido en el Rail Izquierdo (#lr_menu_documento)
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
          openInstitutionModal(null);
          refreshUI(false);
          return;
        }
        setActiveInstitutionById(this.value, true);
      });

      lrDoc.appendChild(lbl);
      lrDoc.appendChild(lrSel);
    }

    // 3. Modal Gestor de Instituciones (Nombre, URL/Path/Portapapeles de Logo e ID de Plantilla)
    var modalBackdrop = document.createElement('div');
    modalBackdrop.id = 'ache_inst_modal_backdrop';
    modalBackdrop.className = 'publish-modal-backdrop no-print';
    modalBackdrop.setAttribute('hidden', '');
    modalBackdrop.style.cssText = 'z-index:500;';
    modalBackdrop.innerHTML =
      '<div class="publish-modal" style="width:min(620px,96vw);max-height:92vh;display:flex;flex-direction:column;padding:20px;box-sizing:border-box;background:#fff;border-radius:12px;">' +
      '<div style="display:flex;justify-content:space-between;align-items:center;border-bottom:2px solid #1F4E79;padding-bottom:10px;margin-bottom:12px;">' +
      '<div>' +
      '<h3 id="ache_inst_modal_title" style="margin:0;color:#1F4E79;font-size:16px;font-weight:800;">DEFINIR HOSPITAL O INSTITUCIÓN</h3>' +
      '<div style="font-size:11px;color:#64748b;margin-top:2px;">Define el nombre, URL/path del logo e ID de plantilla predeterminada para los formatos clínicos</div>' +
      '</div>' +
      '<button type="button" id="ache_inst_modal_close" class="btn-ui muted" style="padding:4px 10px;">✕ Cerrar</button>' +
      '</div>' +
      '<form id="ache_inst_form" style="flex:1;overflow-y:auto;display:flex;flex-direction:column;gap:12px;padding-right:4px;">' +
      '<input type="hidden" id="ache_inst_id">' +
      '<div>' +
      '<label style="font-size:11.5px;font-weight:700;color:#1e293b;display:block;margin-bottom:4px;">Nombre del Hospital o Institución *</label>' +
      '<input type="text" id="ache_inst_name" required placeholder="Ej. Hospital Médica de la Ciudad, Clínica Santa María, Consultorio..." style="width:100%;padding:8px 10px;border:1px solid #cbd5e1;border-radius:6px;font-size:12.5px;">' +
      '</div>' +
      '<div>' +
      '<div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:4px;flex-wrap:wrap;gap:6px;">' +
      '<label style="font-size:11.5px;font-weight:700;color:#1e293b;">URL, Path o Imagen del Logo Predeterminado</label>' +
      '<div style="display:flex;gap:6px;">' +
      '<button type="button" id="ache_inst_paste_btn" style="padding:3px 8px;border-radius:5px;border:1px solid #bae6fd;background:#e0f2fe;color:#0369a1;font-size:11px;font-weight:700;cursor:pointer;">Pegar URL / Imagen</button>' +
      '<label style="padding:3px 8px;border-radius:5px;border:1px solid #cbd5e1;background:#f1f5f9;color:#334155;font-size:11px;font-weight:700;cursor:pointer;">Archivo<input type="file" id="ache_inst_file_in" accept="image/*" style="display:none;"></label>' +
      '</div>' +
      '</div>' +
      '<input type="text" id="ache_inst_logo" placeholder="Pega https://..., /ruta/logo.png, C:\\ruta\\logo.png o usa Ctrl+V con una imagen" style="width:100%;padding:8px 10px;border:1px solid #cbd5e1;border-radius:6px;font-size:12px;font-family:monospace;">' +
      '<div id="ache_inst_logo_preview_box" style="margin-top:8px;padding:8px 12px;border:1px dashed #cbd5e1;border-radius:8px;display:none;align-items:center;justify-content:space-between;gap:12px;">' +
      '<img id="ache_inst_logo_preview" src="" alt="Vista previa" style="max-height:52px;width:auto;object-fit:contain;">' +
      '<span style="font-size:11px;color:#64748b;">Vista previa transparente (se cargará en el encabezado de todos los formatos)</span>' +
      '</div>' +
      '</div>' +
      '<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:10px;">' +
      '<div>' +
      '<label style="font-size:11.5px;font-weight:700;color:#1e293b;display:block;margin-bottom:4px;">ID de Plantilla Predeterminada *</label>' +
      '<input type="text" id="ache_inst_tpl" list="ache_inst_tpl_list" placeholder="Ej. hc, hc_ped, evol, qualitas..." style="width:100%;padding:8px 10px;border:1px solid #cbd5e1;border-radius:6px;font-size:12px;font-family:monospace;">' +
      '<datalist id="ache_inst_tpl_list">' +
      '<option value="hc">Historia Clínica General (hc)</option>' +
      '<option value="hc_ped">Historia Clínica Pediátrica (hc_ped)</option>' +
      '<option value="hc_rn">Historia Clínica Recién Nacido (hc_rn)</option>' +
      '<option value="evol">Nota de Evolución (evol)</option>' +
      '<option value="interconsulta">Interconsulta Médica (interconsulta)</option>' +
      '<option value="qualitas">Aseguradora Quálitas (qualitas)</option>' +
      '<option value="chubb">Aseguradora CHUBB (chubb)</option>' +
      '</datalist>' +
      '</div>' +
      '<div>' +
      '<label style="font-size:11.5px;font-weight:700;color:#1e293b;display:block;margin-bottom:4px;">Teléfono / Contacto</label>' +
      '<input type="text" id="ache_inst_phone" placeholder="Ej. Tel. 686 552 5220" style="width:100%;padding:8px 10px;border:1px solid #cbd5e1;border-radius:6px;font-size:12px;">' +
      '</div>' +
      '</div>' +
      '<div>' +
      '<label style="font-size:11.5px;font-weight:700;color:#1e293b;display:block;margin-bottom:4px;">Domicilio del Establecimiento</label>' +
      '<input type="text" id="ache_inst_address" placeholder="Calle, número, colonia, ciudad..." style="width:100%;padding:8px 10px;border:1px solid #cbd5e1;border-radius:6px;font-size:12px;">' +
      '</div>' +
      '<div id="ache_inst_saved_list" style="border-top:1px solid #e2e8f0;padding-top:10px;margin-top:4px;"></div>' +
      '<div style="display:flex;justify-content:flex-end;gap:8px;border-top:1px solid #cbd5e1;padding-top:12px;margin-top:4px;">' +
      '<button type="button" id="ache_inst_cancel_btn" class="btn-ui muted">Cancelar</button>' +
      '<button type="submit" class="btn-ui primary" style="font-weight:800;">✓ Guardar y Cargar Plantilla</button>' +
      '</div>' +
      '</form>' +
      '</div>';

    document.body.appendChild(modalBackdrop);

    // Eventos del modal
    document.getElementById('ache_inst_modal_close').addEventListener('click', closeInstitutionModal);
    document.getElementById('ache_inst_cancel_btn').addEventListener('click', closeInstitutionModal);
    modalBackdrop.addEventListener('click', function (ev) {
      if (ev.target === modalBackdrop) closeInstitutionModal();
    });

    var logoInput = document.getElementById('ache_inst_logo');
    logoInput.addEventListener('input', function () {
      this.value = cleanImageUrlOrPath(this.value);
      updateLogoPreview(this.value);
    });
    logoInput.addEventListener('paste', function (ev) {
      var items = ev.clipboardData && ev.clipboardData.items;
      if (items) {
        for (var i = 0; i < items.length; i++) {
          if (items[i].type && items[i].type.indexOf('image/') === 0) {
            ev.preventDefault();
            var blob = items[i].getAsFile();
            if (blob) {
              var reader = new FileReader();
              reader.onload = function () {
                logoInput.value = reader.result;
                updateLogoPreview(reader.result);
              };
              reader.readAsDataURL(blob);
              return;
            }
          }
        }
      }
    });

    document.getElementById('ache_inst_paste_btn').addEventListener('click', async function () {
      try {
        if (navigator.clipboard && navigator.clipboard.read) {
          var clipItems = await navigator.clipboard.read();
          for (var i = 0; i < clipItems.length; i++) {
            var imgType = clipItems[i].types.find(function (t) {
              return t.indexOf('image/') === 0;
            });
            if (imgType) {
              var blob = await clipItems[i].getType(imgType);
              var reader = new FileReader();
              reader.onload = function () {
                logoInput.value = reader.result;
                updateLogoPreview(reader.result);
              };
              reader.readAsDataURL(blob);
              return;
            }
          }
        }
        if (navigator.clipboard && navigator.clipboard.readText) {
          var txt = await navigator.clipboard.readText();
          if (txt) {
            logoInput.value = cleanImageUrlOrPath(txt);
            updateLogoPreview(logoInput.value);
          }
        }
      } catch (e) {}
    });

    document.getElementById('ache_inst_file_in').addEventListener('change', function () {
      var f = this.files && this.files[0];
      if (!f) return;
      var reader = new FileReader();
      reader.onload = function () {
        logoInput.value = reader.result;
        updateLogoPreview(reader.result);
      };
      reader.readAsDataURL(f);
    });

    document.getElementById('ache_inst_form').addEventListener('submit', function (ev) {
      ev.preventDefault();
      var idVal = document.getElementById('ache_inst_id').value;
      var nameVal = document.getElementById('ache_inst_name').value.trim();
      var logoVal = cleanImageUrlOrPath(document.getElementById('ache_inst_logo').value) || getDefaultLogoSrc();
      var tplVal = document.getElementById('ache_inst_tpl').value.trim() || 'hc';
      var phoneVal = document.getElementById('ache_inst_phone').value.trim();
      var addrVal = document.getElementById('ache_inst_address').value.trim();
      if (!nameVal) return;

      var list = getInstitutions();
      var finalId = idVal ? slugify(idVal) : slugify(nameVal);
      var record = {
        id: finalId,
        name: nameVal,
        logoUrl: logoVal,
        templateId: tplVal,
        phone: phoneVal,
        address: addrVal,
        tagline: 'Expediente Clínico Oficial NOM-004-SSA3-2012',
        updatedAt: new Date().toISOString(),
      };

      var foundIdx = -1;
      for (var i = 0; i < list.length; i++) {
        if (list[i].id === finalId) {
          foundIdx = i;
          break;
        }
      }
      if (foundIdx >= 0) list[foundIdx] = record;
      else list.push(record);

      try {
        localStorage.setItem(STORAGE_KEY_LIST, JSON.stringify(list));
        localStorage.setItem(STORAGE_KEY_ACTIVE, record.id);
      } catch (e) {}

      broadcastUpdate(list, record.id);
      refreshUI(true);
      closeInstitutionModal();
      if (typeof window.toast === 'function') {
        window.toast('Institución aplicada: ' + record.name);
      }
    });
  }

  function updateLogoPreview(src) {
    var box = document.getElementById('ache_inst_logo_preview_box');
    var img = document.getElementById('ache_inst_logo_preview');
    if (!box || !img) return;
    if (src) {
      img.src = src;
      box.style.display = 'flex';
    } else {
      box.style.display = 'none';
    }
  }

  function openInstitutionModal(inst) {
    injectBarAndModal();
    var backdrop = document.getElementById('ache_inst_modal_backdrop');
    if (!backdrop) return;
    document.getElementById('ache_inst_id').value = inst ? inst.id : '';
    document.getElementById('ache_inst_name').value = inst ? inst.name : '';
    document.getElementById('ache_inst_logo').value = inst ? inst.logoUrl : '';
    document.getElementById('ache_inst_tpl').value = inst ? inst.templateId || 'hc' : 'hc';
    document.getElementById('ache_inst_phone').value = inst ? inst.phone || '' : '';
    document.getElementById('ache_inst_address').value = inst ? inst.address || '' : '';
    updateLogoPreview(inst ? inst.logoUrl : '');
    renderSavedInstitutionsInModal();
    backdrop.removeAttribute('hidden');
  }

  function closeInstitutionModal() {
    var backdrop = document.getElementById('ache_inst_modal_backdrop');
    if (backdrop) backdrop.setAttribute('hidden', '');
  }

  function renderSavedInstitutionsInModal() {
    var container = document.getElementById('ache_inst_saved_list');
    if (!container) return;
    var list = getInstitutions();
    var html = '<div style="font-size:11px;font-weight:700;color:#64748b;margin-bottom:6px;">Instituciones registradas (' + list.length + '):</div>';
    html += '<div style="max-height:130px;overflow-y:auto;display:flex;flex-direction:column;gap:5px;">';
    list.forEach(function (item) {
      html +=
        '<div style="display:flex;align-items:center;justify-content:space-between;gap:8px;padding:6px 10px;background:#f8fafc;border:1px solid #e2e8f0;border-radius:6px;font-size:11.5px;">' +
        '<div style="min-width:0;flex:1;">' +
        '<strong style="color:#0f172a;display:block;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">' +
        escapeHtml(item.name) +
        '</strong>' +
        '<span style="font-size:10px;color:#64748b;font-family:monospace;">Plantilla: ' +
        escapeHtml(item.templateId || 'hc') +
        '</span>' +
        '</div>' +
        '<div style="display:flex;gap:5px;">' +
        '<button type="button" data-edit-inst="' +
        escapeHtml(item.id) +
        '" style="padding:3px 8px;border-radius:4px;border:1px solid #bae6fd;background:#e0f2fe;color:#0369a1;font-size:10.5px;font-weight:700;cursor:pointer;">Editar</button>' +
        (list.length > 1
          ? '<button type="button" data-del-inst="' +
            escapeHtml(item.id) +
            '" style="padding:3px 8px;border-radius:4px;border:1px solid #fecaca;background:#fef2f2;color:#dc2626;font-size:10.5px;font-weight:700;cursor:pointer;">✕</button>'
          : '') +
        '</div>' +
        '</div>';
    });
    html += '</div>';
    container.innerHTML = html;

    container.querySelectorAll('[data-edit-inst]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var id = this.getAttribute('data-edit-inst');
        var found = getInstitutions().find(function (x) {
          return x.id === id;
        });
        if (found) openInstitutionModal(found);
      });
    });

    container.querySelectorAll('[data-del-inst]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var id = this.getAttribute('data-del-inst');
        var current = getInstitutions();
        if (current.length <= 1) return;
        var next = current.filter(function (x) {
          return x.id !== id;
        });
        var active = getActiveInstitution();
        var nextActiveId = active.id === id ? next[0].id : active.id;
        try {
          localStorage.setItem(STORAGE_KEY_LIST, JSON.stringify(next));
          localStorage.setItem(STORAGE_KEY_ACTIVE, nextActiveId);
        } catch (e) {}
        broadcastUpdate(next, nextActiveId);
        refreshUI(true);
        renderSavedInstitutionsInModal();
      });
    });
  }

  function setActiveInstitutionById(id, applyTemplate) {
    var list = getInstitutions();
    var found =
      list.find(function (x) {
        return x.id === id;
      }) || list[0];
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

  window.abrirGestorInstituciones = function () {
    openInstitutionModal(getActiveInstitution());
  };

  window.AcheInstituciones = {
    getInstitutions: getInstitutions,
    getActiveInstitution: getActiveInstitution,
    getActive: getActiveInstitution,
    setActiveInstitutionById: setActiveInstitutionById,
    openModal: openInstitutionModal,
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
