/**
 * Ache-Swift · Hub de expediente del paciente
 * - Ficha de identificación (datos clave)
 * - Nueva nota / Nueva solicitud (selector de tipo)
 * - Lista cronológica (más reciente primero) con estatus / VoBo
 * - Consentimientos informados (con espacios de firma)
 * VoBo de dirección: indicador de estatus (sin bloque de firma nominal en docs generales)
 */
(function (global) {
  'use strict';

  const NOTE_TYPES = [
    { id: 'hc', label: 'Historia clínica', kind: 'nota', desc: 'Expediente completo adultos / general' },
    { id: 'hc_ped', label: 'Historia clínica pediátrica', kind: 'nota', desc: 'Perinatal, vacunas, crecimiento' },
    { id: 'hc_rn', label: 'Historia clínica · recién nacido', kind: 'nota', desc: 'APGAR, tamiz, lactancia' },
    { id: 'evol', label: 'Nota de evolución médica', kind: 'nota', desc: 'Seguimiento del cuadro clínico' }
  ];

  const REQUEST_TYPES = [
    { id: 'interconsulta', label: 'Interconsulta médica', kind: 'solicitud', desc: 'Solicitud a otra especialidad' },
    { id: 'consent_proc', label: 'Consentimiento informado · procedimiento', kind: 'solicitud', desc: 'Con espacios de firma (paciente / médico)' },
    { id: 'consent_qx', label: 'Consentimiento informado · quirúrgico', kind: 'solicitud', desc: 'Cirugía / intervención' },
    { id: 'consent_anest', label: 'Consentimiento informado · anestesia', kind: 'solicitud', desc: 'Anestesia / sedación' },
    { id: 'consent_datos', label: 'Consentimiento de uso de datos clínicos', kind: 'solicitud', desc: 'LFPDPPP / transmisión de información' }
  ];

  const STATUS = {
    borrador: { label: 'Borrador', cls: 'st-borrador' },
    revision: { label: 'En revisión', cls: 'st-revision' },
    vobo_pendiente: { label: 'Pendiente VoBo', cls: 'st-vobo-pend' },
    vobo_ok: { label: 'VoBo dirección', cls: 'st-vobo-ok' },
    firmado: { label: 'Firmado (médico)', cls: 'st-firmado' },
    publicado: { label: 'Publicado', cls: 'st-pub' },
    impreso: { label: 'Impreso', cls: 'st-imp' }
  };

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c];
    });
  }

  function toast(msg) {
    if (typeof global.toast === 'function') global.toast(msg);
  }

  function normKey(s) {
    return String(s || '').trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/\s+/g, ' ');
  }

  function isConsentTipo(tipo) {
    return String(tipo || '').indexOf('consent') === 0 ||
      String(tipo || '') === 'consentimiento_informado';
  }

  function resolveDocTipo(item) {
    if (!item) return 'hc';
    const d = item.data || {};
    if (d._doc_tipo === 'nota_evolucion' || item.tipo === 'Nota evol.' || item.tipo === 'Evol') return 'evol';
    if (d._doc_tipo === 'interconsulta_medica' || /interconsulta/i.test(item.tipo || '')) return 'interconsulta';
    if (d._doc_tipo === 'historia_clinica_ped' || item.tipo === 'HC ped') return 'hc_ped';
    if (d._doc_tipo === 'historia_clinica_rn' || item.tipo === 'HC RN') return 'hc_rn';
    if (d._doc_tipo === 'consentimiento_informado' || isConsentTipo(d._consent_kind || d._doc_tipo)) {
      return d._consent_kind || 'consent_proc';
    }
    if (d._doc_tipo === 'historia_clinica') return 'hc';
    if (item.tipo === 'HC') return 'hc';
    return 'hc';
  }

  function labelForTipo(tipoId, item) {
    const all = NOTE_TYPES.concat(REQUEST_TYPES);
    const hit = all.find(function (t) { return t.id === tipoId; });
    if (hit) return hit.label;
    if (item && item.tipo) return item.tipo;
    return 'Documento clínico';
  }

  function kindForTipo(tipoId) {
    if (NOTE_TYPES.some(function (t) { return t.id === tipoId; })) return 'nota';
    return 'solicitud';
  }

  function resolveStatus(item) {
    if (!item) return 'borrador';
    if (item.voboEstado === 'aprobado') return 'vobo_ok';
    if (item.voboEstado === 'pendiente') return 'vobo_pendiente';
    const st = item.estado || 'borrador';
    if (STATUS[st]) return st;
    return 'borrador';
  }

  function formatTimestamp(item) {
    const raw = item.fecha ||
      (item.data && (item.data.fecha_hc || item.data.ne_fecha || item.data.ic_fecha_hora || item.data.ci_fecha)) ||
      item.updatedAt || item.createdAt || '';
    // Preferir id numérico como reloj de creación si es Date.now()
    let ts = Number(item.id);
    if (ts > 1e12) {
      try {
        const d = new Date(ts);
        if (!isNaN(d.getTime())) {
          return d.toLocaleString('es-MX', {
            year: 'numeric', month: '2-digit', day: '2-digit',
            hour: '2-digit', minute: '2-digit'
          });
        }
      } catch (e) {}
    }
    if (typeof global.formatearFechaEmisionDetallada === 'function') {
      return global.formatearFechaEmisionDetallada(raw, item.id);
    }
    return String(raw || '—');
  }

  function resolveGroup(patientKey) {
    if (!patientKey) return null;
    const want = normKey(patientKey);
    let group = null;

    // 1. Buscar en getPacientesAgrupados()
    try {
      const groups = typeof global.getPacientesAgrupados === 'function' ? global.getPacientesAgrupados() : [];
      const g = groups.find(function (x) {
        return x.key === patientKey ||
          normKey(x.key) === want ||
          normKey(x.nombre) === want ||
          (x.docs && x.docs.some(function (d) { return String(d.id) === String(patientKey); }));
      });
      if (g) group = { key: g.key, nombre: g.nombre, items: (g.docs || g.items || []).slice() };
    } catch (e) {}

    // 2. Buscar en getPacientesAgrupadosFiltrados()
    if (!group || !group.items || !group.items.length) {
      try {
        const fgroups = typeof global.getPacientesAgrupadosFiltrados === 'function' ? global.getPacientesAgrupadosFiltrados() : [];
        const fg = fgroups.find(function (x) {
          return x.key === patientKey ||
            normKey(x.key) === want ||
            normKey(x.nombre) === want ||
            (x.items && x.items.some(function (d) { return String(d.id) === String(patientKey); }));
        });
        if (fg) group = { key: fg.key, nombre: fg.nombre, items: (fg.items || []).slice() };
      } catch (eFiltrados) {}
    }

    // 3. Buscar en getHistorial()
    if (!group || !group.items || !group.items.length) {
      try {
        const hist = typeof global.getHistorial === 'function' ? global.getHistorial() : [];
        // Primero si patientKey es un id numérico de documento
        const byDocId = hist.find(function (h) { return String(h.id) === String(patientKey); });
        const targetNom = byDocId ? normKey(byDocId.nombre) : want;

        const items = hist.filter(function (h) {
          const k = h.patientKey || (typeof global.patientKeyFromNombre === 'function' ? global.patientKeyFromNombre(h.nombre) : '');
          return normKey(k) === targetNom ||
            normKey(h.nombre) === targetNom ||
            (byDocId && normKey(h.nombre) === normKey(byDocId.nombre));
        });
        items.sort(function (a, b) { return (Number(b.id) || 0) - (Number(a.id) || 0); });
        if (items.length) {
          group = { key: items[0].patientKey || patientKey, nombre: items[0].nombre, items: items };
        }
      } catch (e2) {}
    }

    // 4. Búsqueda por subcadena / coincidencia flexible si aún no hay grupo
    if (!group || !group.items || !group.items.length) {
      try {
        const hist = typeof global.getHistorial === 'function' ? global.getHistorial() : [];
        const items = hist.filter(function (h) {
          const nom = normKey(h.nombre);
          return want && (nom.includes(want) || want.includes(nom));
        });
        if (items.length) {
          items.sort(function (a, b) { return (Number(b.id) || 0) - (Number(a.id) || 0); });
          group = { key: items[0].patientKey || patientKey, nombre: items[0].nombre, items: items };
        }
      } catch (e3) {}
    }

    if (group && group.items) {
      group.items.sort(function (a, b) { return (Number(b.id) || 0) - (Number(a.id) || 0); });
    }
    return group;
  }

  function pickFicha(items) {
    const latest = items[0] || {};
    const d = latest.data || {};
    const nombre = latest.nombre || d.nombre ||
      [d.apellido_paterno, d.apellido_materno, d.nombres].filter(Boolean).join(' ') || 'Paciente';
    return {
      nombre: nombre,
      edad: d.edad || latest.edad || '',
      genero: d.genero || latest.genero || '',
      fnac: d.fnac || '',
      curp: d.curp || '',
      tel: d.tel || '',
      correo: d.correo || '',
      direccion: d.direccion || '',
      expediente: d.expediente || latest.aseguradora || '',
      aseguradora: d.aseguradora || latest.aseguradora || 'Particular',
      alergias: d.alergias_lista || d.alergias || '',
      n_siniestro: d.n_siniestro || '',
      n_poliza: d.n_poliza || ''
    };
  }

  function statusBadgeHtml(st) {
    const meta = STATUS[st] || STATUS.borrador;
    return '<span class="exp-status ' + meta.cls + '">' + esc(meta.label) + '</span>';
  }

  function canVobo() {
    try {
      if (global.AcheHIS && typeof global.AcheHIS.getRole === 'function') {
        const r = global.AcheHIS.getRole();
        return r === 'admin' || r === 'medico';
      }
    } catch (e) {}
    return true;
  }

  function renderFichaHtml(ficha, nDocs) {
    function cell(label, val) {
      if (!val) return '';
      return '<div class="exp-id-cell"><span class="exp-id-lab">' + esc(label) + '</span><span class="exp-id-val">' + esc(val) + '</span></div>';
    }
    return (
      '<div class="exp-id-card">' +
      '<div class="exp-id-name">' + esc(ficha.nombre) + '</div>' +
      '<div class="exp-id-grid">' +
      cell('Edad', ficha.edad ? (String(ficha.edad).toLowerCase().includes('año') ? ficha.edad : ficha.edad + ' años') : '') +
      cell('Sexo', ficha.genero) +
      cell('F. nacimiento', ficha.fnac) +
      cell('CURP', ficha.curp) +
      cell('Teléfono', ficha.tel) +
      cell('Correo', ficha.correo) +
      cell('Expediente', ficha.expediente) +
      cell('Aseguradora', ficha.aseguradora) +
      cell('Siniestro', ficha.n_siniestro) +
      cell('Póliza', ficha.n_poliza) +
      cell('Alergias', ficha.alergias) +
      cell('Documentos', String(nDocs)) +
      '</div>' +
      (ficha.direccion ? '<div class="exp-id-dir"><b>Domicilio:</b> ' + esc(ficha.direccion) + '</div>' : '') +
      '</div>'
    );
  }

  function renderPicker(kind) {
    const list = kind === 'nota' ? NOTE_TYPES : REQUEST_TYPES;
    const title = kind === 'nota' ? '¿Qué nota desea capturar?' : '¿Qué solicitud desea realizar?';
    return (
      '<div class="exp-picker" data-picker="' + kind + '">' +
      '<div class="exp-picker-title">' + esc(title) + '</div>' +
      '<div class="exp-picker-grid">' +
      list.map(function (t) {
        return (
          '<button type="button" class="exp-picker-btn" data-new-tipo="' + esc(t.id) + '">' +
          '<span class="exp-picker-lab">' + esc(t.label) + '</span>' +
          '<span class="exp-picker-desc">' + esc(t.desc) + '</span>' +
          '</button>'
        );
      }).join('') +
      '</div>' +
      '<button type="button" class="btn-ui muted exp-picker-cancel" data-picker-cancel="' + kind + '">Cancelar</button>' +
      '</div>'
    );
  }

  function renderListaHtml(items) {
    if (!items.length) {
      return '<p class="exp-empty">Sin notas ni solicitudes aún. Use los botones de arriba para agregar la primera.</p>';
    }
    return (
      '<ul class="exp-doc-list">' +
      items.map(function (item) {
        const tipoId = resolveDocTipo(item);
        const kind = kindForTipo(tipoId);
        const name = labelForTipo(tipoId, item);
        const ts = formatTimestamp(item);
        const st = resolveStatus(item);
        const kindLab = kind === 'nota' ? 'Nota' : 'Solicitud';
        const id = String(item.id);
        const isConsent = isConsentTipo(tipoId) || (item.data && item.data._doc_tipo === 'consentimiento_informado');
        return (
          '<li class="exp-doc-row" data-doc-id="' + esc(id) + '">' +
          '<div class="exp-doc-main">' +
          '<div class="exp-doc-top">' +
          '<span class="exp-doc-kind kind-' + kind + '">' + kindLab + '</span>' +
          '<span class="exp-doc-name">' + esc(name) +
          (isConsent ? ' <span class="exp-consent-tag">firma</span>' : '') +
          '</span>' +
          statusBadgeHtml(st) +
          '</div>' +
          '<div class="exp-doc-meta">' +
          '<time>' + esc(ts) + '</time>' +
          (item.dx || (item.data && (item.data.dx || item.data.ci_procedimiento))
            ? ' · ' + esc(String(item.dx || item.data.dx || item.data.ci_procedimiento || '').slice(0, 80))
            : '') +
          (item.voboPor && st === 'vobo_ok'
            ? ' · VoBo por ' + esc(item.voboPor) + (item.voboAt ? ' · ' + esc(String(item.voboAt).replace('T', ' ').slice(0, 16)) : '')
            : '') +
          '</div>' +
          '</div>' +
          '<div class="exp-doc-actions">' +
          '<button type="button" class="btn-ui soft-blue" data-act="open" data-id="' + esc(id) + '">Abrir</button>' +
          (canVobo() && st !== 'vobo_ok' && st !== 'firmado' && st !== 'publicado'
            ? '<button type="button" class="btn-ui soft-green" data-act="vobo" data-id="' + esc(id) + '" title="Aprobar VoBo de dirección (sin firma nominal en el documento)">VoBo ✓</button>'
            : '') +
          (canVobo() && st !== 'vobo_pendiente' && st !== 'vobo_ok' && st !== 'firmado'
            ? '<button type="button" class="btn-ui muted" data-act="vobo-pend" data-id="' + esc(id) + '" title="Marcar pendiente de VoBo">→ VoBo</button>'
            : '') +
          '</div>' +
          '</li>'
        );
      }).join('') +
      '</ul>'
    );
  }

  function openHub(patientKey) {
    const group = resolveGroup(patientKey);
    if (!group || !group.items || !group.items.length) {
      toast('Paciente no encontrado o sin expedientes');
      return;
    }
    const modal = document.getElementById('paciente_expedientes_modal');
    const body = document.getElementById('exp_hub_body');
    const title = document.getElementById('paciente_modal_nombre');
    if (!modal || !body) {
      toast('No se pudo abrir el expediente');
      return;
    }

    modal.dataset.activeKey = String(group.key || patientKey);
    global.selectedPatientKey = group.key || patientKey;

    const ficha = pickFicha(group.items);
    if (title) title.textContent = 'Expediente · ' + ficha.nombre;

    body.innerHTML =
      renderFichaHtml(ficha, group.items.length) +
      '<div class="exp-actions-bar">' +
      '<button type="button" class="btn-ui primary" id="exp_btn_nota">＋ Nueva nota</button>' +
      '<button type="button" class="btn-ui soft-teal" id="exp_btn_solicitud">＋ Nueva solicitud</button>' +
      '</div>' +
      '<div id="exp_picker_slot"></div>' +
      '<h4 class="exp-list-title">Notas y solicitudes <span class="exp-list-hint">(más reciente primero)</span></h4>' +
      '<div id="exp_lista_slot">' + renderListaHtml(group.items) + '</div>';

    bindHubEvents(modal, group);

    modal.style.display = 'flex';
    modal.removeAttribute('hidden');
    modal.classList.add('show');
    document.body.classList.add('modal-open');
    if (typeof global.setOverlayOpen === 'function') {
      try { global.setOverlayOpen('paciente_expedientes_modal', true); } catch (e) {}
    }
  }

  function bindHubEvents(modal, group) {
    const key = group.key || modal.dataset.activeKey;
    const slot = document.getElementById('exp_picker_slot');
    const btnNota = document.getElementById('exp_btn_nota');
    const btnSol = document.getElementById('exp_btn_solicitud');

    function showPicker(kind) {
      if (!slot) return;
      slot.innerHTML = renderPicker(kind);
      slot.querySelectorAll('[data-new-tipo]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          const tipo = btn.getAttribute('data-new-tipo');
          startNewFromHub(key, tipo);
        });
      });
      const cancel = slot.querySelector('[data-picker-cancel]');
      if (cancel) cancel.addEventListener('click', function () { slot.innerHTML = ''; });
    }

    if (btnNota) btnNota.onclick = function () { showPicker('nota'); };
    if (btnSol) btnSol.onclick = function () { showPicker('solicitud'); };

    const lista = document.getElementById('exp_lista_slot');
    if (!lista) return;

    lista.querySelectorAll('[data-act]').forEach(function (btn) {
      btn.addEventListener('click', function (ev) {
        ev.stopPropagation();
        const act = btn.getAttribute('data-act');
        const id = btn.getAttribute('data-id');
        if (act === 'open') {
          openDoc(id);
        } else if (act === 'vobo') {
          setVobo(id, 'aprobado');
          openHub(key);
        } else if (act === 'vobo-pend') {
          setVobo(id, 'pendiente');
          openHub(key);
        }
      });
    });

    // Clic en renglón de la lista (fuera de botones) también abre
    lista.querySelectorAll('.exp-doc-row').forEach(function (row) {
      row.addEventListener('click', function (ev) {
        if (ev.target && ev.target.closest('button')) return;
        const id = row.getAttribute('data-doc-id');
        if (id) openDoc(id);
      });
    });
  }

  function setVobo(id, estado) {
    try {
      const hist = typeof global.getHistorial === 'function' ? global.getHistorial() : [];
      const i = hist.findIndex(function (h) { return String(h.id) === String(id); });
      if (i < 0) {
        toast('Documento no encontrado');
        return;
      }
      const actor = (global.AcheHIS && global.AcheHIS.getRole)
        ? (function () {
          try {
            const users = global.AcheSession && global.AcheSession.getStatusSummary
              ? global.AcheSession.getStatusSummary().currentUserName
              : '';
            return users || 'Dirección';
          } catch (e) { return 'Dirección'; }
        })()
        : 'Dirección';
      hist[i].voboEstado = estado;
      hist[i].voboAt = new Date().toISOString();
      hist[i].voboPor = actor;
      // No se imprime bloque de firma de dirección en el documento;
      // solo estatus en el expediente.
      if (estado === 'aprobado') {
        hist[i].estado = hist[i].estado === 'borrador' ? 'revision' : hist[i].estado;
      } else if (estado === 'pendiente') {
        hist[i].estado = 'revision';
      }
      if (typeof global.setHistorialActivo === 'function') {
        global.setHistorialActivo(hist);
      } else {
        localStorage.setItem('hc_historial', JSON.stringify(hist));
      }
      toast(estado === 'aprobado' ? 'VoBo registrado (sin firma nominal en el formato)' : 'Marcado pendiente de VoBo');
      try {
        if (global.AcheHIS && typeof global.AcheHIS.refresh === 'function') global.AcheHIS.refresh();
      } catch (e) {}
    } catch (e) {
      console.error(e);
      toast('No se pudo actualizar el VoBo');
    }
  }

  function openDoc(id) {
    closeHub();
    try {
      const hist = typeof global.getHistorial === 'function' ? global.getHistorial() : [];
      const entry = hist.find(function (h) { return String(h.id) === String(id); });
      if (entry && entry.data && entry.data._doc_tipo === 'consentimiento_informado') {
        openConsentEditor(entry);
        return;
      }
      if (typeof global.abrirDocumentoPaciente === 'function') {
        global.abrirDocumentoPaciente(id, false);
      } else if (typeof global.cargarItemHistorial === 'function') {
        global.cargarItemHistorial(id);
      }
    } catch (e) {
      console.error(e);
      toast('No se pudo abrir el documento');
    }
  }

  function closeHub() {
    if (typeof global.setOverlayOpen === 'function') {
      global.setOverlayOpen('paciente_expedientes_modal', false);
    }
    const modal = document.getElementById('paciente_expedientes_modal');
    if (modal) {
      modal.classList.remove('show');
      modal.hidden = true;
      modal.setAttribute('hidden', '');
      modal.style.display = 'none';
    }
    document.body.classList.remove('modal-open');
  }

  async function startNewFromHub(patientKey, tipo) {
    closeHub();
    if (isConsentTipo(tipo)) {
      await startConsent(patientKey, tipo);
      return;
    }
    if (typeof global.nuevaAtencionMismoPaciente === 'function') {
      await global.nuevaAtencionMismoPaciente(patientKey, tipo);
      return;
    }
    toast('No se pudo crear el documento');
  }

  function ensureConsentPanel() {
    let panel = document.getElementById('doc_consent');
    if (panel) return panel;
    const printArea = document.getElementById('print-area');
    if (!printArea) return null;
    panel = document.createElement('div');
    panel.id = 'doc_consent';
    panel.className = 'doc-panel';
    panel.setAttribute('hidden', '');
    panel.innerHTML =
      '<div class="sec">CONSENTIMIENTO INFORMADO</div>' +
      '<div class="sub">Documento con espacios de firma</div>' +
      '<div class="grid g2" style="margin-bottom:12px;">' +
      '<div class="field"><label>Tipo de consentimiento</label>' +
      '<select name="ci_tipo">' +
      '<option value="consent_proc">Procedimiento</option>' +
      '<option value="consent_qx">Quirúrgico</option>' +
      '<option value="consent_anest">Anestesia</option>' +
      '<option value="consent_datos">Uso de datos clínicos</option>' +
      '</select></div>' +
      '<div class="field"><label>Fecha</label><input name="ci_fecha" type="datetime-local"></div>' +
      '</div>' +
      '<div class="field full"><label>Nombre del paciente</label><input name="nombre" type="text"></div>' +
      '<div class="grid g3">' +
      '<div class="field"><label>Apellido paterno</label><input name="apellido_paterno" type="text"></div>' +
      '<div class="field"><label>Apellido materno</label><input name="apellido_materno" type="text"></div>' +
      '<div class="field"><label>Nombre(s)</label><input name="nombres" type="text"></div>' +
      '</div>' +
      '<div class="grid g2">' +
      '<div class="field"><label>Edad</label><input name="edad" type="text"></div>' +
      '<div class="field"><label>Sexo</label><input name="genero" type="text"></div>' +
      '</div>' +
      '<div class="field full"><label>Procedimiento / acto médico autorizado</label>' +
      '<textarea name="ci_procedimiento" rows="3" class="auto-grow" placeholder="Describa el procedimiento o intervención"></textarea></div>' +
      '<div class="field full"><label>Riesgos, beneficios y alternativas explicados</label>' +
      '<textarea name="ci_riesgos" rows="3" class="auto-grow"></textarea></div>' +
      '<div class="field full"><label>Declaración del paciente</label>' +
      '<textarea name="ci_declaracion" rows="3" class="auto-grow">' +
      'Declaro que he recibido explicación clara y comprensible sobre el procedimiento, sus riesgos, beneficios y alternativas; he podido formular preguntas y otorgo mi consentimiento de manera libre e informada.' +
      '</textarea></div>' +
      '<div class="sec">FIRMAS</div>' +
      '<div class="firma-box">' +
      '<div>' +
      '<h4>PACIENTE O REPRESENTANTE</h4>' +
      '<label style="font-size:10px;font-weight:700;">Nombre</label>' +
      '<input name="ci_firma_paciente_nombre" type="text" placeholder="Nombre completo">' +
      '<label style="font-size:10px;font-weight:700;">Firma</label>' +
      '<input name="ci_firma_paciente" type="text" placeholder="________________________">' +
      '<label style="font-size:10px;font-weight:700;">Parentesco (si aplica)</label>' +
      '<input name="ci_parentesco" type="text" placeholder="Paciente / tutor / familiar">' +
      '</div>' +
      '<div>' +
      '<h4>MÉDICO QUE INFORMA</h4>' +
      '<label style="font-size:10px;font-weight:700;">Nombre</label>' +
      '<input name="med_nombre" type="text">' +
      '<label style="font-size:10px;font-weight:700;">Cédula</label>' +
      '<input name="med_cedula" type="text">' +
      '<label style="font-size:10px;font-weight:700;">Firma</label>' +
      '<input name="med_firma" type="text" placeholder="________________________">' +
      '</div>' +
      '</div>' +
      '<div class="field full" style="margin-top:10px;"><label>Testigo (opcional)</label>' +
      '<input name="ci_testigo" type="text" placeholder="Nombre y firma del testigo ________________"></div>' +
      '<p style="font-size:11px;color:#64748b;margin-top:8px;">El VoBo de dirección se registra como estatus en el expediente del paciente, no como firma impresa en este formato.</p>';
    printArea.appendChild(panel);
    return panel;
  }

  function showOnlyConsentPanel() {
    const ids = ['doc_hc', 'doc_evol', 'doc_interconsulta', 'doc_hc_ped', 'doc_hc_rn', 'doc_consent'];
    ids.forEach(function (id) {
      const el = document.getElementById(id);
      if (!el) return;
      if (id === 'doc_consent') el.removeAttribute('hidden');
      else el.setAttribute('hidden', '');
    });
    try {
      if (typeof global.docMode !== 'undefined') global.docMode = 'consent';
    } catch (e) {}
  }

  async function startConsent(patientKey, consentKind) {
    const group = resolveGroup(patientKey);
    if (!group) {
      toast('Paciente no encontrado');
      return;
    }
    const latest = group.items[0];
    try {
      if (typeof global.abrirDocumentoPaciente === 'function') {
        global.abrirDocumentoPaciente(latest.id, false);
      }
    } catch (e) {}
    try {
      if (typeof global.guardarYSincronizarNube === 'function') {
        await global.guardarYSincronizarNube({ silent: true });
      } else if (typeof global.saveToHistorial === 'function') {
        global.saveToHistorial();
      }
    } catch (e) {}

    const keep = typeof global.getFormData === 'function' ? global.getFormData() : (latest.data || {});
    try {
      if (typeof global.reiniciarSinConfirm === 'function') {
        global._autosavePaused = true;
        global.reiniciarSinConfirm();
        global._autosavePaused = false;
      }
    } catch (e) {}

    ensureConsentPanel();
    showOnlyConsentPanel();

    const med = typeof global.getMedicoSesion === 'function' ? global.getMedicoSesion() : {};
    const restore = {
      _doc_tipo: 'consentimiento_informado',
      _consent_kind: consentKind || 'consent_proc',
      apellido_paterno: keep.apellido_paterno || '',
      apellido_materno: keep.apellido_materno || '',
      nombres: keep.nombres || '',
      nombre: keep.nombre || group.nombre || '',
      edad: keep.edad || '',
      genero: keep.genero || '',
      fnac: keep.fnac || '',
      curp: keep.curp || '',
      tel: keep.tel || '',
      expediente: keep.expediente || '',
      ci_tipo: consentKind || 'consent_proc',
      ci_procedimiento: '',
      ci_riesgos: '',
      ci_firma_paciente_nombre: keep.nombre || group.nombre || '',
      med_nombre: med.med_nombre || keep.med_nombre || '',
      med_cedula: med.med_cedula || keep.med_cedula || '',
      med_firma: ''
    };
    // fecha ahora
    try {
      const now = new Date();
      now.setMinutes(now.getMinutes() - now.getTimezoneOffset());
      restore.ci_fecha = now.toISOString().slice(0, 16);
    } catch (e) {}

    if (typeof global.setFormData === 'function') global.setFormData(restore);
    // Asegurar campos del panel consent
    const panel = document.getElementById('doc_consent');
    if (panel) {
      Object.keys(restore).forEach(function (k) {
        const el = panel.querySelector('[name="' + k + '"]');
        if (el && restore[k] != null) el.value = restore[k];
      });
    }

    global.currentDocHistorialId = null;
    global.selectedPatientKey = group.key || patientKey;
    if (typeof global.setFormReadonly === 'function') global.setFormReadonly(false);
    if (typeof global.setAppView === 'function') global.setAppView('documento');
    if (typeof global.resetUndoHistory === 'function') global.resetUndoHistory();
    if (typeof global.refreshPatientPanel === 'function') global.refreshPatientPanel();
    toast('Nuevo consentimiento informado · complete y guarde');
  }

  function openConsentEditor(entry) {
    ensureConsentPanel();
    showOnlyConsentPanel();
    const d = entry.data || {};
    if (typeof global.setFormData === 'function') global.setFormData(d);
    const panel = document.getElementById('doc_consent');
    if (panel) {
      Object.keys(d).forEach(function (k) {
        const el = panel.querySelector('[name="' + k + '"]');
        if (el && d[k] != null) el.value = d[k];
      });
    }
    global.currentDocHistorialId = entry.id;
    global.selectedPatientKey = entry.patientKey || '';
    if (typeof global.setFormReadonly === 'function') {
      global.setFormReadonly(!!(entry.locked || entry.estado === 'firmado'));
    }
    if (typeof global.setAppView === 'function') global.setAppView('documento');
    toast('Consentimiento informado · ' + (entry.nombre || ''));
  }

  /** Hook: al guardar, etiquetar consentimiento */
  function patchGetFormDataIfConsent(data) {
    const panel = document.getElementById('doc_consent');
    if (!panel || panel.hasAttribute('hidden')) return data;
    data = data || {};
    data._doc_tipo = 'consentimiento_informado';
    data._consent_kind = data.ci_tipo || data._consent_kind || 'consent_proc';
    // tipo legible para listados
    return data;
  }

  function tipoLabelForSave(data) {
    if (data && data._doc_tipo === 'consentimiento_informado') {
      return labelForTipo(data._consent_kind || 'consent_proc');
    }
    return null;
  }

  // CSS inject once
  function injectStyles() {
    if (document.getElementById('exp_hub_styles')) return;
    const st = document.createElement('style');
    st.id = 'exp_hub_styles';
    st.textContent =
      '#paciente_expedientes_modal .cloud-modal{width:min(960px,96vw);max-height:90vh;}' +
      '.exp-id-card{background:linear-gradient(135deg,#eff6ff,#f0fdfa);border:1px solid #bfdbfe;border-radius:12px;padding:14px 16px;margin-bottom:12px;}' +
      '.exp-id-name{font-size:18px;font-weight:800;color:#1e3a8a;margin-bottom:10px;}' +
      '.exp-id-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(140px,1fr));gap:8px 12px;}' +
      '.exp-id-lab{display:block;font-size:10px;font-weight:700;color:#64748b;text-transform:uppercase;letter-spacing:.3px;}' +
      '.exp-id-val{display:block;font-size:13px;font-weight:700;color:#0f172a;margin-top:1px;}' +
      '.exp-id-dir{margin-top:10px;font-size:12px;color:#334155;}' +
      '.exp-actions-bar{display:flex;flex-wrap:wrap;gap:8px;margin-bottom:10px;}' +
      '.exp-picker{background:#f8fafc;border:1px solid #e2e8f0;border-radius:12px;padding:12px;margin-bottom:12px;}' +
      '.exp-picker-title{font-weight:800;color:#1e3a8a;margin-bottom:8px;font-size:13px;}' +
      '.exp-picker-grid{display:grid;grid-template-columns:1fr;gap:6px;}' +
      '@media(min-width:640px){.exp-picker-grid{grid-template-columns:1fr 1fr;}}' +
      '.exp-picker-btn{text-align:left;border:1.5px solid #cbd5e1;background:#fff;border-radius:10px;padding:10px 12px;cursor:pointer;}' +
      '.exp-picker-btn:hover{border-color:#3b82f6;background:#eff6ff;}' +
      '.exp-picker-lab{display:block;font-weight:800;font-size:13px;color:#0f172a;}' +
      '.exp-picker-desc{display:block;font-size:11px;color:#64748b;margin-top:2px;}' +
      '.exp-picker-cancel{margin-top:8px;}' +
      '.exp-list-title{margin:8px 0 8px;font-size:14px;color:#1e3a8a;font-weight:800;}' +
      '.exp-list-hint{font-weight:600;font-size:11px;color:#94a3b8;}' +
      '.exp-empty{color:#94a3b8;font-size:13px;padding:16px;text-align:center;border:1px dashed #cbd5e1;border-radius:8px;}' +
      '.exp-doc-list{list-style:none;margin:0;padding:0;}' +
      '.exp-doc-row{display:flex;gap:10px;align-items:flex-start;justify-content:space-between;flex-wrap:wrap;padding:12px;border:1px solid #e2e8f0;border-radius:10px;margin-bottom:8px;background:#fff;cursor:pointer;}' +
      '.exp-doc-row:hover{border-color:#93c5fd;background:#f8fbff;}' +
      '.exp-doc-main{flex:1 1 240px;min-width:0;}' +
      '.exp-doc-top{display:flex;flex-wrap:wrap;align-items:center;gap:6px;margin-bottom:4px;}' +
      '.exp-doc-kind{font-size:10px;font-weight:800;padding:2px 7px;border-radius:999px;text-transform:uppercase;}' +
      '.exp-doc-kind.kind-nota{background:#dbeafe;color:#1e40af;}' +
      '.exp-doc-kind.kind-solicitud{background:#ccfbf1;color:#0f766e;}' +
      '.exp-doc-name{font-weight:800;color:#0f172a;font-size:13.5px;}' +
      '.exp-consent-tag{font-size:10px;font-weight:700;background:#fef3c7;color:#92400e;padding:1px 6px;border-radius:4px;}' +
      '.exp-doc-meta{font-size:12px;color:#64748b;}' +
      '.exp-doc-actions{display:flex;flex-wrap:wrap;gap:4px;}' +
      '.exp-status{font-size:10.5px;font-weight:800;padding:2px 8px;border-radius:999px;border:1px solid transparent;}' +
      '.exp-status.st-borrador{background:#f1f5f9;color:#475569;border-color:#cbd5e1;}' +
      '.exp-status.st-revision{background:#e0e7ff;color:#3730a3;border-color:#a5b4fc;}' +
      '.exp-status.st-vobo-pend{background:#ffedd5;color:#9a3412;border-color:#fdba74;}' +
      '.exp-status.st-vobo-ok{background:#d1fae5;color:#065f46;border-color:#6ee7b7;}' +
      '.exp-status.st-firmado{background:#dbeafe;color:#1e40af;border-color:#93c5fd;}' +
      '.exp-status.st-pub,.exp-status.st-imp{background:#ecfdf5;color:#047857;border-color:#a7f3d0;}';
    document.head.appendChild(st);
  }

  // Public
  global.AcheExpediente = {
    open: openHub,
    close: closeHub,
    NOTE_TYPES: NOTE_TYPES,
    REQUEST_TYPES: REQUEST_TYPES,
    STATUS: STATUS,
    resolveDocTipo: resolveDocTipo,
    labelForTipo: labelForTipo,
    patchGetFormDataIfConsent: patchGetFormDataIfConsent,
    tipoLabelForSave: tipoLabelForSave,
    ensureConsentPanel: ensureConsentPanel,
    startNew: startNewFromHub
  };

  // Override legacy open for row / previa
  global.abrirHistorialPacienteModal = openHub;
  global.cerrarHistorialPacienteModal = closeHub;
  global.abrirExpedientePaciente = openHub;

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', injectStyles);
  } else {
    injectStyles();
  }
})(typeof window !== 'undefined' ? window : globalThis);
