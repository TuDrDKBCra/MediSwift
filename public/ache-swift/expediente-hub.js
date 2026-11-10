/**
 * Ache-Swift · Portada Ejecutiva y Hub de Expediente del Paciente
 * Conforme a NOM-004-SSA3-2012 y NOM-024-SSA3-2012
 * 
 * Reglas mandatorias del proyecto:
 * 1. El título muestra estrictamente el nombre del paciente (sin prefijo "Portada de...", ni "Expediente de...").
 * 2. Tabla cronológica descendente de solicitudes y notas previas con resumen de contenido y timestamp.
 * 3. Menú directo de acciones rápidas (Laboratorio, Imagenología, Receta, Nota Evolución, Interconsulta, Consentimiento).
 * 4. Botón directo de "Expediente Completo".
 * 5. Cero emojis en botones y controles interactivos (Zero-Emoji Policy).
 * 6. Redirección automática a la portada tras guardar cualquier formato o nota.
 */
(function (global) {
  'use strict';

  const NOTE_TYPES = [
    { id: 'hc', label: 'Historia clínica', kind: 'nota', desc: 'Expediente completo adultos / general' },
    { id: 'evol', label: 'Nota de evolución', kind: 'nota', desc: 'Seguimiento y revaloración clínica' },
    { id: 'hc_ped', label: 'Historia clínica pediátrica', kind: 'nota', desc: 'Perinatal, vacunas y percentilas' },
    { id: 'hc_rn', label: 'Historia clínica · recién nacido', kind: 'nota', desc: 'Somatometría neonatal, APGAR y tamiz' },
    { id: 'resumen', label: 'Resumen médico', kind: 'nota', desc: 'Síntesis clínica oficial para trámite' }
  ];

  const REQUEST_TYPES = [
    { id: 'lab', label: 'Laboratorio clínico', kind: 'solicitud', desc: 'Solicitud y parámetros analíticos' },
    { id: 'imagen', label: 'Imagenología y Rayos X', kind: 'solicitud', desc: 'Estudios de gabinete e interpretación' },
    { id: 'receta', label: 'Receta médica', kind: 'solicitud', desc: 'Prescripción de fármacos e indicaciones' },
    { id: 'interconsulta', label: 'Interconsulta médica', kind: 'solicitud', desc: 'Solicitud a otra especialidad' },
    { id: 'consent_proc', label: 'Consentimiento · procedimiento', kind: 'solicitud', desc: 'Espacios de firma y autorización' },
    { id: 'consent_qx', label: 'Consentimiento · quirúrgico', kind: 'solicitud', desc: 'Cirugía mayor o menor' },
    { id: 'consent_anest', label: 'Consentimiento · anestesia', kind: 'solicitud', desc: 'Sedación y anestesia' },
    { id: 'consent_datos', label: 'Consentimiento · uso de datos', kind: 'solicitud', desc: 'Autorización de tratamiento de datos' }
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
    if (d._doc_tipo === 'solicitud_laboratorio' || item.tipo === 'Laboratorio' || item.tipo === 'Lab') return 'lab';
    if (d._doc_tipo === 'solicitud_imagenologia' || item.tipo === 'Imagenología' || item.tipo === 'Imagen') return 'imagen';
    if (d._doc_tipo === 'receta_medica' || item.tipo === 'Receta' || item.tipo === 'Receta médica') return 'receta';
    if (d._doc_tipo === 'interconsulta_medica' || /interconsulta/i.test(item.tipo || '')) return 'interconsulta';
    if (d._doc_tipo === 'historia_clinica_ped' || item.tipo === 'HC ped' || item.tipo === 'HC Ped.') return 'hc_ped';
    if (d._doc_tipo === 'historia_clinica_rn' || item.tipo === 'HC RN') return 'hc_rn';
    if (d._doc_tipo === 'resumen_medico' || item.tipo === 'Resumen') return 'resumen';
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
      (item.data && (item.data.fecha_hc || item.data.ne_fecha || item.data.ic_fecha_hora || item.data.ci_fecha || item.data.fecha)) ||
      item.updatedAt || item.createdAt || '';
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
    return String(raw || 'Reciente');
  }

  function extractContentSummary(item) {
    const d = item.data || {};
    const parts = [];
    const dx = String(item.dx || d.dx || d.ne_dx || d.ic_diagnostico || d.rm_dx || d.ci_procedimiento || '').trim();
    if (dx) {
      parts.push('<strong>Dx:</strong> ' + esc(dx.slice(0, 90)));
    }
    const tipoId = resolveDocTipo(item);
    if (tipoId === 'lab') {
      const estudios = d.lab || d.estudios || d.lab_estudios || '';
      if (estudios) parts.push('<strong>Estudios:</strong> ' + esc(String(estudios).slice(0, 100)));
      if (d.labNotas || d.notas || d.lab_indicaciones) parts.push('<strong>Indicaciones:</strong> ' + esc(String(d.labNotas || d.notas || d.lab_indicaciones).slice(0, 80)));
      if (d.aux_estado === 'completado' || d.aux_resultado_texto) {
        parts.push('<span style="display:inline-block;background:#dcfce7;color:#166534;border:1px solid #86efac;padding:1px 7px;border-radius:999px;font-size:10px;font-weight:800;">Resultado disponible</span> ' + esc(String(d.aux_resultado_texto || '').slice(0, 90)));
      }
    } else if (tipoId === 'imagen') {
      const estudios = d.imaging || d.estudios || d.img_estudios || '';
      if (estudios) parts.push('<strong>Estudios:</strong> ' + esc(String(estudios).slice(0, 100)));
      if (d.interpretacion || d.aux_resultado_texto) {
        parts.push('<span style="display:inline-block;background:#dcfce7;color:#166534;border:1px solid #86efac;padding:1px 7px;border-radius:999px;font-size:10px;font-weight:800;">Resultado disponible</span> ' + esc(String(d.interpretacion || d.aux_resultado_texto).slice(0, 90)));
      }
    } else if (tipoId === 'receta') {
      const rx = d.receta || d.medicamentos || d.plan || '';
      if (rx) parts.push('<strong>Prescripción:</strong> ' + esc(String(rx).slice(0, 120)));
    } else if (tipoId === 'evol') {
      const subj = d.subjetivo || d.ne_evolucion || d.padecimiento || '';
      if (subj) parts.push('<strong>Evolución:</strong> ' + esc(String(subj).slice(0, 90)));
      if (d.ne_plan || d.plan) parts.push('<strong>Plan:</strong> ' + esc(String(d.ne_plan || d.plan).slice(0, 80)));
    } else if (tipoId === 'interconsulta') {
      if (d.ic_servicio_interconsultado) parts.push('<strong>Servicio:</strong> ' + esc(d.ic_servicio_interconsultado));
      if (d.ic_resumen_clinico) parts.push('<strong>Motivo:</strong> ' + esc(String(d.ic_resumen_clinico).slice(0, 90)));
    } else if (isConsentTipo(tipoId)) {
      if (d.ci_procedimiento) parts.push('<strong>Acto médico:</strong> ' + esc(String(d.ci_procedimiento).slice(0, 90)));
      if (d.ci_riesgos) parts.push('<strong>Riesgos:</strong> ' + esc(String(d.ci_riesgos).slice(0, 70)));
    } else {
      const pad = d.padecimiento || d.motivo || d.plan || '';
      if (pad) parts.push('<strong>Detalle:</strong> ' + esc(String(pad).slice(0, 110)));
    }
    return parts.length ? parts.join(' · ') : '<span style="color:#94a3b8;">Documentación clínica registrada.</span>';
  }

  function resolveGroup(patientKey) {
    if (!patientKey) return null;
    const want = normKey(patientKey);
    let group = null;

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

    if (!group || !group.items || !group.items.length) {
      try {
        const hist = typeof global.getHistorial === 'function' ? global.getHistorial() : [];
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
      n_poliza: d.n_poliza || '',
      modalidad: d.modalidad || (d.hospitalizado ? 'Hospitalizado' : 'Ambulatorio'),
      cama: d.cama || d.camaLabel || '',
      ta: d.ta || d.sv_ta || '',
      fc: d.fc || d.sv_fc || '',
      fr: d.fr || d.sv_fr || '',
      temp: d.temp || d.sv_temp || '',
      satO2: d.satO2 || d.sv_sat || '',
      peso: d.peso || '',
      talla: d.talla || ''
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

    const hasVitals = ficha.ta || ficha.fc || ficha.temp || ficha.satO2;
    const vitalsHtml = hasVitals ? (
      '<div class="exp-vitals-strip">' +
      '<span class="exp-vitals-title">Signos Vitales:</span> ' +
      (ficha.ta ? '<span><b>T/A:</b> ' + esc(ficha.ta) + '</span>' : '') +
      (ficha.fc ? '<span><b>FC:</b> ' + esc(ficha.fc) + ' bpm</span>' : '') +
      (ficha.fr ? '<span><b>FR:</b> ' + esc(ficha.fr) + ' rpm</span>' : '') +
      (ficha.temp ? '<span><b>Temp:</b> ' + esc(ficha.temp) + ' °C</span>' : '') +
      (ficha.satO2 ? '<span><b>SatO₂:</b> ' + esc(ficha.satO2) + '%</span>' : '') +
      (ficha.peso ? '<span><b>Peso:</b> ' + esc(ficha.peso) + ' kg</span>' : '') +
      (ficha.talla ? '<span><b>Talla:</b> ' + esc(ficha.talla) + ' m</span>' : '') +
      '</div>'
    ) : '';

    return (
      '<div class="exp-id-card">' +
      '<div class="exp-id-topbar">' +
      '<div class="exp-id-name">' + esc(ficha.nombre) + '</div>' +
      '<div class="exp-id-badges">' +
      '<span class="exp-modalidad-badge">' + esc(ficha.modalidad) + '</span>' +
      (ficha.cama ? '<span class="exp-cama-badge">Cama: ' + esc(ficha.cama) + '</span>' : '') +
      '</div>' +
      '</div>' +
      '<div class="exp-id-grid">' +
      cell('Edad', ficha.edad ? (String(ficha.edad).toLowerCase().includes('año') ? ficha.edad : ficha.edad + ' años') : '') +
      cell('Sexo', ficha.genero) +
      cell('F. nacimiento', ficha.fnac) +
      cell('CURP', ficha.curp) +
      cell('Teléfono', ficha.tel) +
      cell('Expediente', ficha.expediente) +
      cell('Aseguradora', ficha.aseguradora) +
      (ficha.alergias ? '<div class="exp-id-cell alert"><span class="exp-id-lab">Alergias</span><span class="exp-id-val alert-text">' + esc(ficha.alergias) + '</span></div>' : cell('Alergias', 'Negadas')) +
      cell('Órdenes / Docs', String(nDocs)) +
      '</div>' +
      vitalsHtml +
      (ficha.direccion ? '<div class="exp-id-dir"><b>Domicilio:</b> ' + esc(ficha.direccion) + '</div>' : '') +
      '</div>'
    );
  }

  function renderPicker(kind) {
    const list = kind === 'nota' ? NOTE_TYPES : REQUEST_TYPES;
    const title = kind === 'nota' ? 'Seleccione el tipo de nota a redactar' : 'Seleccione el formato de solicitud requerida';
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
      '</div>'
    );
  }

  function renderTablaCronologicaHtml(items) {
    if (!items.length) {
      return (
        '<div class="exp-empty">' +
        '<p style="margin:0;font-weight:700;">Sin solicitudes ni notas previas registradas.</p>' +
        '<p style="margin:4px 0 0;font-size:12px;color:#94a3b8;">Utilice la barra superior para capturar la primera solicitud o nota del paciente.</p>' +
        '</div>'
      );
    }

    return (
      '<div class="exp-table-wrap">' +
      '<table class="exp-table">' +
      '<thead>' +
      '<tr>' +
      '<th style="width:140px;">Fecha y Hora</th>' +
      '<th style="width:175px;">Documento</th>' +
      '<th>Resumen de Contenido</th>' +
      '<th style="width:160px;text-align:right;">Acciones</th>' +
      '</tr>' +
      '</thead>' +
      '<tbody>' +
      items.map(function (item) {
        const tipoId = resolveDocTipo(item);
        const kind = kindForTipo(tipoId);
        const name = labelForTipo(tipoId, item);
        const ts = formatTimestamp(item);
        const st = resolveStatus(item);
        const kindLab = kind === 'nota' ? 'Nota' : 'Solicitud';
        const id = String(item.id);
        const isConsent = isConsentTipo(tipoId) || (item.data && item.data._doc_tipo === 'consentimiento_informado');
        const summary = extractContentSummary(item);

        return (
          '<tr class="exp-table-row" data-doc-id="' + esc(id) + '">' +
          '<td class="exp-td-time">' +
          '<time class="exp-time-main">' + esc(ts) + '</time>' +
          (item.voboPor && st === 'vobo_ok'
            ? '<span class="exp-vobo-sign">VoBo: ' + esc(item.voboPor) + '</span>'
            : '') +
          '</td>' +
          '<td class="exp-td-doc">' +
          '<div class="exp-doc-badge-wrap">' +
          '<span class="exp-doc-kind kind-' + kind + '">' + kindLab + '</span>' +
          statusBadgeHtml(st) +
          '</div>' +
          '<span class="exp-doc-name">' + esc(name) +
          (isConsent ? ' <span class="exp-consent-tag">Firma</span>' : '') +
          '</span>' +
          '</td>' +
          '<td class="exp-td-summary">' +
          '<div class="exp-summary-text">' + summary + '</div>' +
          '</td>' +
          '<td class="exp-td-actions">' +
          '<button type="button" class="btn-ui soft-blue btn-table-act" data-act="open" data-id="' + esc(id) + '" title="Abrir y editar documento">Abrir</button>' +
          '<button type="button" class="btn-ui soft-teal btn-table-act" data-act="print" data-id="' + esc(id) + '" title="Imprimir formato oficial">Imprimir</button>' +
          (st === 'firmado' || st === 'publicado'
            ? '<button type="button" class="btn-ui muted btn-table-act" data-act="addendum" data-id="' + esc(id) + '" title="Anexar nota aclaratoria al documento firmado">Aclaratoria</button>'
            : '') +
          (canVobo() && st !== 'vobo_ok' && st !== 'firmado' && st !== 'publicado'
            ? '<button type="button" class="btn-ui soft-green btn-table-act" data-act="vobo" data-id="' + esc(id) + '" title="Aprobar VoBo de dirección">VoBo</button>'
            : '') +
          '</td>' +
          '</tr>'
        );
      }).join('') +
      '</tbody>' +
      '</table>' +
      '</div>'
    );
  }

  var _lastHubDismissedAt = 0;

  function openHub(patientKey, opts) {
    opts = opts || {};
    // Proteger contra reapertura involuntaria si el usuario cerró recientemente el hub
    if (!opts.userInitiated && Date.now() - _lastHubDismissedAt < 3500) {
      return;
    }
    const group = resolveGroup(patientKey);
    if (!group || !group.items || !group.items.length) {
      toast('Paciente no encontrado o sin expedientes');
      return;
    }
    const modal = document.getElementById('paciente_expedientes_modal');
    const body = document.getElementById('exp_hub_body');
    const title = document.getElementById('paciente_modal_nombre');
    const meta = document.getElementById('paciente_modal_meta');
    if (!modal || !body) {
      toast('No se pudo abrir el expediente');
      return;
    }

    modal.dataset.activeKey = String(group.key || patientKey);
    global.selectedPatientKey = group.key || patientKey;

    const ficha = pickFicha(group.items);
    // Regla estricta: Únicamente el nombre del paciente, sin prefijo "Portada de..."
    if (title) title.textContent = ficha.nombre;
    if (meta) meta.textContent = 'Historial cronológico de órdenes, solicitudes y notas · Control clínico directo';

    body.innerHTML =
      renderFichaHtml(ficha, group.items.length) +
      '<div class="exp-actions-container">' +
      '<div class="exp-actions-label">Nueva Orden / Formato Clínico</div>' +
      '<div class="exp-quick-grid">' +
      '<button type="button" class="exp-quick-btn qb-lab" data-quick="lab">' +
      '<span class="qb-title">Laboratorio</span>' +
      '<span class="qb-sub">Solicitud y biometría</span>' +
      '</button>' +
      '<button type="button" class="exp-quick-btn qb-img" data-quick="imagen">' +
      '<span class="qb-title">Imagenología</span>' +
      '<span class="qb-sub">Rayos X / TAC / USG</span>' +
      '</button>' +
      '<button type="button" class="exp-quick-btn qb-rx" data-quick="receta">' +
      '<span class="qb-title">Receta Médica</span>' +
      '<span class="qb-sub">Medicamentos e indicación</span>' +
      '</button>' +
      '<button type="button" class="exp-quick-btn qb-evol" data-quick="evol">' +
      '<span class="qb-title">Nota Evolución</span>' +
      '<span class="qb-sub">Seguimiento hospitalario</span>' +
      '</button>' +
      '<button type="button" class="exp-quick-btn qb-ic" data-quick="interconsulta">' +
      '<span class="qb-title">Interconsulta</span>' +
      '<span class="qb-sub">A otra especialidad</span>' +
      '</button>' +
      '<button type="button" class="exp-quick-btn qb-proc" data-quick="consent_proc">' +
      '<span class="qb-title">Consentimiento</span>' +
      '<span class="qb-sub">Procedimientos con firma</span>' +
      '</button>' +
      '<button type="button" class="exp-quick-btn qb-full-hc" data-quick="hc">' +
      '<span class="qb-title">Expediente Completo</span>' +
      '<span class="qb-sub">Historia clínica integral</span>' +
      '</button>' +
      '<button type="button" class="exp-quick-btn qb-cargo" data-hub-cargo="1" style="border-color:#cbd5e1;background:#f8fafc;">' +
      '<span class="qb-title">Agregar Cargo</span>' +
      '<span class="qb-sub">Consulta o servicio a caja</span>' +
      '</button>' +
      '</div>' +
      '</div>' +
      '<div id="exp_picker_slot"></div>' +
      '<div class="exp-table-header-bar">' +
      '<h4 class="exp-list-title">Historial Cronológico de Solicitudes y Notas</h4>' +
      '<span class="exp-count-badge">' + group.items.length + ' registro' + (group.items.length === 1 ? '' : 's') + '</span>' +
      '</div>' +
      '<div id="exp_lista_slot">' + renderTablaCronologicaHtml(group.items) + '</div>';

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

    modal.querySelectorAll('[data-quick]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        const tipo = btn.getAttribute('data-quick');
        startNewFromHub(key, tipo);
      });
    });

    modal.querySelectorAll('[data-hub-cargo]').forEach(function (btn) {
      btn.addEventListener('click', async function () {
        const latest = group && group.items && group.items[0];
        if (!latest) return;
        const ask = typeof global.achePrompt === 'function' ? global.achePrompt : null;
        if (!ask) return;
        const concepto = await ask('Capture el concepto y monto separados por coma (por ejemplo: Consulta de especialidad, 950):', {
          title: 'Registrar Cargo a Cuenta del Paciente',
          label: 'Concepto y monto (MXN)',
          defaultValue: 'Consulta médica, 800',
          confirmText: 'Registrar Cargo',
          cancelText: 'Cancelar'
        });
        if (!concepto || !String(concepto).trim()) return;
        const parts = String(concepto).split(',');
        const desc = (parts[0] || 'Servicio médico').trim();
        const monto = parseFloat((parts[1] || '0').replace(/[^0-9.]/g, '')) || 0;
        try {
          const hist = typeof global.getHistorial === 'function' ? global.getHistorial() : [];
          const idx = hist.findIndex(function (h) { return String(h.id) === String(latest.id); });
          if (idx >= 0) {
            hist[idx].data = Object.assign({}, hist[idx].data || {});
            const prevCargos = Array.isArray(hist[idx].data.cargos_servicios) ? hist[idx].data.cargos_servicios.slice() : [];
            prevCargos.push({ id: 'srv_' + Date.now(), descripcion: desc, precio: monto, fecha: new Date().toISOString() });
            hist[idx].data.cargos_servicios = prevCargos;
            if (typeof global.setHistorialActivo === 'function') global.setHistorialActivo(hist);
            if (typeof global.guardarYSincronizarNube === 'function') global.guardarYSincronizarNube({ silent: true });
            toast('Cargo registrado en la cuenta del paciente: ' + desc + ' (

    const lista = document.getElementById('exp_lista_slot');
    if (!lista) return;

    lista.querySelectorAll('[data-act]').forEach(function (btn) {
      btn.addEventListener('click', function (ev) {
        ev.stopPropagation();
        const act = btn.getAttribute('data-act');
        const id = btn.getAttribute('data-id');
        if (act === 'open') {
          openDoc(id);
        } else if (act === 'print') {
          printDoc(id);
        } else if (act === 'addendum') {
          if (global.AcheHIS && typeof global.AcheHIS.agregarNotaAclaratoria === 'function') {
            global.AcheHIS.agregarNotaAclaratoria(id).then(function () { openHub(key, { userInitiated: true }); });
          }
        } else if (act === 'vobo') {
          setVobo(id, 'aprobado');
          openHub(key);
        } else if (act === 'vobo-pend') {
          setVobo(id, 'pendiente');
          openHub(key);
        }
      });
    });

    lista.querySelectorAll('.exp-table-row').forEach(function (row) {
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
            return users || 'Dirección Médica';
          } catch (e) { return 'Dirección Médica'; }
        })()
        : 'Dirección Médica';
      hist[i].voboEstado = estado;
      hist[i].voboAt = new Date().toISOString();
      hist[i].voboPor = actor;
      if (estado === 'aprobado') {
        hist[i].estado = hist[i].estado === 'borrador' ? 'revision' : hist[i].estado;
      } else if (estado === 'pendiente') {
        hist[i].estado = 'revision';
      }
      if (typeof global.setHistorialActivo === 'function') {
        global.setHistorialActivo(hist);
      } else {
        const histKey = typeof global.getAcheClinicContext === 'function'
          ? global.getAcheClinicContext().lsKey('hc_historial')
          : 'hc_historial';
        localStorage.setItem(histKey, JSON.stringify(hist));
      }
      toast(estado === 'aprobado' ? 'VoBo registrado correctamente' : 'Marcado pendiente de VoBo');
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
      if (entry && entry.data && entry.data._doc_tipo === 'solicitud_laboratorio') {
        if (typeof global.setDocMode === 'function') global.setDocMode('lab', true);
        if (typeof global.setFormData === 'function') global.setFormData(entry.data);
        const pLab = document.getElementById('doc_lab');
        if (pLab) {
          const est = pLab.querySelector('[name="lab_estudios"]');
          if (est) est.value = entry.data.lab_estudios || entry.data.lab || entry.data.estudios || '';
          const dx = pLab.querySelector('[name="lab_dx"]');
          if (dx) dx.value = entry.data.lab_dx || entry.data.dx || '';
          const ind = pLab.querySelector('[name="lab_indicaciones"]');
          if (ind) ind.value = entry.data.lab_indicaciones || entry.data.indicaciones || '';
        }
        if (typeof global.setAppView === 'function') global.setAppView('documento');
        return;
      }
      if (entry && entry.data && entry.data._doc_tipo === 'solicitud_imagenologia') {
        if (typeof global.setDocMode === 'function') global.setDocMode('imagen', true);
        if (typeof global.setFormData === 'function') global.setFormData(entry.data);
        const pImg = document.getElementById('doc_imagen');
        if (pImg) {
          const est = pImg.querySelector('[name="img_estudios"]');
          if (est) est.value = entry.data.img_estudios || entry.data.imaging || entry.data.estudios || '';
          const reg = pImg.querySelector('[name="img_region"]');
          if (reg) reg.value = entry.data.img_region || entry.data.regionAnatomica || '';
          const dx = pImg.querySelector('[name="img_dx"]');
          if (dx) dx.value = entry.data.img_dx || entry.data.dx || '';
          const ind = pImg.querySelector('[name="img_indicaciones"]');
          if (ind) ind.value = entry.data.img_indicaciones || entry.data.indicaciones || '';
        }
        if (typeof global.setAppView === 'function') global.setAppView('documento');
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

  function printDoc(id) {
    try {
      const hist = typeof global.getHistorial === 'function' ? global.getHistorial() : [];
      const entry = hist.find(function (h) { return String(h.id) === String(id); });
      if (!entry) {
        toast('Documento no encontrado para imprimir');
        return;
      }
      if (entry.data && entry.data._doc_tipo === 'solicitud_laboratorio' && typeof global.AchePrintSolicitudLab === 'function') {
        global.AchePrintSolicitudLab({ patient: entry, data: entry.data });
        return;
      }
      if (entry.data && entry.data._doc_tipo === 'solicitud_imagenologia' && typeof global.AchePrintSolicitudImagen === 'function') {
        global.AchePrintSolicitudImagen({ patient: entry, data: entry.data });
        return;
      }
      if (typeof global.imprimirDocumentoConEdicion === 'function') {
        global.imprimirDocumentoConEdicion(entry);
        return;
      }
      openDoc(id);
      setTimeout(function () {
        if (typeof global.vistaPreviaHC === 'function') {
          global.vistaPreviaHC({ createdAt: entry.id || Date.now(), title: entry.tipo || 'Documento Clínico' });
        } else {
          window.print();
        }
      }, 350);
    } catch (e) {
      console.error(e);
      toast('No se pudo iniciar la impresión');
    }
  }

  function closeHub() {
    _lastHubDismissedAt = Date.now();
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
    if (tipo === 'hc') {
      const group = resolveGroup(patientKey);
      if (group && group.items && group.items.length) {
        openDoc(group.items[0].id);
      } else {
        if (typeof global.setAppView === 'function') global.setAppView('documento');
      }
      return;
    }
    if (isConsentTipo(tipo)) {
      await startConsent(patientKey, tipo);
      return;
    }
    if (tipo === 'lab' || tipo === 'imagen') {
      const group = resolveGroup(patientKey);
      if (group && group.items && group.items.length) {
        const latest = group.items[0];
        if (typeof global.abrirDocumentoPaciente === 'function') {
          global.abrirDocumentoPaciente(latest.id, false);
        }
      }
      if (typeof global.setDocMode === 'function') {
        global.setDocMode(tipo, true);
      }
      if (tipo === 'lab') {
        const pLab = document.getElementById('doc_lab');
        if (pLab) {
          const est = pLab.querySelector('[name="lab_estudios"]');
          if (est) est.value = '';
          const dx = pLab.querySelector('[name="lab_dx"]');
          if (dx && !dx.value) {
            const curData = typeof global.getFormData === 'function' ? global.getFormData() : {};
            dx.value = curData.dx || '';
          }
        }
      } else if (tipo === 'imagen') {
        const pImg = document.getElementById('doc_imagen');
        if (pImg) {
          const est = pImg.querySelector('[name="img_estudios"]');
          if (est) est.value = '';
          const reg = pImg.querySelector('[name="img_region"]');
          if (reg) reg.value = '';
          const dx = pImg.querySelector('[name="img_dx"]');
          if (dx && !dx.value) {
            const curData = typeof global.getFormData === 'function' ? global.getFormData() : {};
            dx.value = curData.dx || '';
          }
        }
      }
      if (typeof global.setAppView === 'function') {
        global.setAppView('documento');
      }
      toast('Nueva solicitud de ' + (tipo === 'lab' ? 'laboratorio' : 'imagenología') + ' · Capture los datos requeridos');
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
      '<textarea name="ci_procedimiento" rows="3" class="auto-grow" placeholder=""></textarea></div>' +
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
      '<input name="ci_firma_paciente_nombre" type="text" placeholder="">' +
      '<label style="font-size:10px;font-weight:700;">Firma</label>' +
      '<input name="ci_firma_paciente" type="text" placeholder="">' +
      '<label style="font-size:10px;font-weight:700;">Parentesco (si aplica)</label>' +
      '<input name="ci_parentesco" type="text" placeholder="">' +
      '</div>' +
      '<div>' +
      '<h4>MÉDICO QUE INFORMA</h4>' +
      '<label style="font-size:10px;font-weight:700;">Nombre</label>' +
      '<input name="med_nombre" type="text">' +
      '<label style="font-size:10px;font-weight:700;">Cédula</label>' +
      '<input name="med_cedula" type="text">' +
      '<label style="font-size:10px;font-weight:700;">Firma</label>' +
      '<input name="med_firma" type="text" placeholder="">' +
      '</div>' +
      '</div>' +
      '<div class="field full" style="margin-top:10px;"><label>Testigo (opcional)</label>' +
      '<input name="ci_testigo" type="text" placeholder=""></div>' +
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

    try {
      const now = new Date();
      now.setMinutes(now.getMinutes() - now.getTimezoneOffset());
      restore.ci_fecha = now.toISOString().slice(0, 16);
    } catch (e) {}

    if (typeof global.setFormData === 'function') global.setFormData(restore);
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
    toast('Nuevo consentimiento informado');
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

  function patchGetFormDataIfConsent(data) {
    const panel = document.getElementById('doc_consent');
    if (!panel || panel.hasAttribute('hidden')) return data;
    data = data || {};
    data._doc_tipo = 'consentimiento_informado';
    data._consent_kind = data.ci_tipo || data._consent_kind || 'consent_proc';
    return data;
  }

  function tipoLabelForSave(data) {
    if (data && data._doc_tipo === 'consentimiento_informado') {
      return labelForTipo(data._consent_kind || 'consent_proc');
    }
    return null;
  }

  function injectStyles() {
    if (document.getElementById('exp_hub_styles')) return;
    const st = document.createElement('style');
    st.id = 'exp_hub_styles';
    st.textContent =
      '#paciente_expedientes_modal .cloud-modal{width:min(1100px,96vw);max-height:92vh;border-radius:14px;background:#f8fafc;}' +
      '.exp-id-card{background:linear-gradient(135deg,#eff6ff,#f0fdfa);border:1px solid #bfdbfe;border-radius:12px;padding:14px 16px;margin-bottom:12px;}' +
      '.exp-id-topbar{display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;margin-bottom:8px;}' +
      '.exp-id-name{font-size:20px;font-weight:900;color:#0f172a;letter-spacing:-.3px;}' +
      '.exp-id-badges{display:flex;gap:6px;align-items:center;}' +
      '.exp-modalidad-badge{font-size:11px;font-weight:800;padding:2px 8px;border-radius:999px;background:#dbeafe;color:#1e40af;border:1px solid #93c5fd;}' +
      '.exp-cama-badge{font-size:11px;font-weight:800;padding:2px 8px;border-radius:999px;background:#fef3c7;color:#92400e;border:1px solid #fde68a;}' +
      '.exp-id-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(140px,1fr));gap:6px 10px;}' +
      '.exp-id-cell{font-size:12px;}' +
      '.exp-id-cell.alert{background:#fee2e2;border:1px solid #fca5a5;border-radius:6px;padding:3px 6px;}' +
      '.exp-id-lab{display:block;font-size:9.5px;font-weight:700;color:#64748b;text-transform:uppercase;letter-spacing:.3px;}' +
      '.exp-id-val{display:block;font-size:12.5px;font-weight:700;color:#0f172a;margin-top:1px;}' +
      '.alert-text{color:#b91c1c !important;font-weight:800 !important;}' +
      '.exp-vitals-strip{margin-top:8px;padding-top:6px;border-top:1px dashed #cbd5e1;display:flex;flex-wrap:wrap;gap:12px;font-size:11.5px;color:#334155;}' +
      '.exp-vitals-title{font-weight:800;color:#0B2F64;}' +
      '.exp-actions-container{background:#fff;border:1px solid #e2e8f0;border-radius:12px;padding:12px 14px;margin-bottom:12px;box-shadow:0 1px 3px rgba(0,0,0,.04);}' +
      '.exp-actions-label{font-size:11px;font-weight:800;color:#0B2F64;text-transform:uppercase;letter-spacing:.5px;margin-bottom:8px;}' +
      '.exp-quick-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(130px,1fr));gap:8px;}' +
      '.exp-quick-btn{border:1px solid transparent;border-radius:10px;padding:8px 10px;text-align:left;cursor:pointer;transition:all .15s ease;display:flex;flex-direction:column;gap:2px;}' +
      '.exp-quick-btn:hover{transform:translateY(-1px);box-shadow:0 3px 8px rgba(0,0,0,.08);}' +
      '.qb-title{font-size:12px;font-weight:800;display:block;}' +
      '.qb-sub{font-size:10px;font-weight:600;opacity:.8;display:block;}' +
      '.qb-lab{background:#059669;color:#fff;}' +
      '.qb-img{background:#0284c7;color:#fff;}' +
      '.qb-rx{background:#7c3aed;color:#fff;}' +
      '.qb-evol{background:#2563eb;color:#fff;}' +
      '.qb-ic{background:#475569;color:#fff;}' +
      '.qb-proc{background:#0d9488;color:#fff;}' +
      '.qb-full-hc{background:#0B2F64;color:#fff;}' +
      '.exp-table-header-bar{display:flex;justify-content:space-between;align-items:center;margin:12px 0 6px;}' +
      '.exp-list-title{margin:0;font-size:13.5px;color:#0B2F64;font-weight:800;}' +
      '.exp-count-badge{font-size:11px;font-weight:700;padding:2px 8px;border-radius:999px;background:#e2e8f0;color:#475569;}' +
      '.exp-table-wrap{background:#fff;border:1px solid #e2e8f0;border-radius:12px;overflow-x:auto;-webkit-overflow-scrolling:touch;box-shadow:0 1px 3px rgba(0,0,0,.04);}' +
      '.exp-table{width:100%;min-width:640px;border-collapse:collapse;font-size:12px;text-align:left;}' +
      '.exp-table thead th{background:#f1f5f9;color:#334155;font-weight:800;font-size:11px;padding:9px 12px;border-bottom:1px solid #cbd5e1;text-transform:uppercase;letter-spacing:.3px;}' +
      '.exp-table tbody tr{border-bottom:1px solid #f1f5f9;cursor:pointer;transition:background .1s ease;}' +
      '.exp-table tbody tr:hover{background:#f8fafc;}' +
      '.exp-table td{padding:9px 12px;vertical-align:top;}' +
      '.exp-time-main{display:block;font-weight:700;color:#0f172a;font-size:11.5px;white-space:nowrap;}' +
      '.exp-vobo-sign{display:block;font-size:10px;color:#059669;font-weight:700;margin-top:2px;}' +
      '.exp-doc-badge-wrap{display:flex;gap:4px;align-items:center;margin-bottom:3px;}' +
      '.exp-doc-name{font-weight:800;color:#1e3a8a;font-size:12px;display:block;}' +
      '.exp-doc-kind{font-size:9.5px;font-weight:800;padding:1px 6px;border-radius:4px;text-transform:uppercase;}' +
      '.exp-doc-kind.kind-nota{background:#dbeafe;color:#1e40af;}' +
      '.exp-doc-kind.kind-solicitud{background:#ccfbf1;color:#0f766e;}' +
      '.exp-consent-tag{font-size:9.5px;font-weight:700;background:#fef3c7;color:#92400e;padding:1px 5px;border-radius:3px;}' +
      '.exp-summary-text{font-size:11.5px;color:#334155;line-height:1.45;max-height:54px;overflow:hidden;text-overflow:ellipsis;display:-webkit-box;-webkit-line-clamp:3;-webkit-box-orient:vertical;word-break:break-word;overflow-wrap:break-word;}' +
      '.exp-td-actions{text-align:right;white-space:nowrap;}' +
      '.btn-table-act{font-size:11px;padding:4px 8px;margin-left:4px;font-weight:700;border-radius:6px;}' +
      '.exp-empty{padding:24px;text-align:center;color:#64748b;background:#fff;border:1px dashed #cbd5e1;border-radius:12px;}' +
      '.exp-status{font-size:10px;font-weight:800;padding:1px 6px;border-radius:999px;border:1px solid transparent;}' +
      '.exp-status.st-borrador{background:#f1f5f9;color:#475569;border-color:#cbd5e1;}' +
      '.exp-status.st-revision{background:#e0e7ff;color:#3730a3;border-color:#a5b4fc;}' +
      '.exp-status.st-vobo-pend{background:#ffedd5;color:#9a3412;border-color:#fdba74;}' +
      '.exp-status.st-vobo-ok{background:#d1fae5;color:#065f46;border-color:#6ee7b7;}' +
      '.exp-status.st-firmado{background:#dbeafe;color:#1e40af;border-color:#93c5fd;}' +
      '.exp-status.st-pub,.exp-status.st-imp{background:#ecfdf5;color:#047857;border-color:#a7f3d0;}';
    document.head.appendChild(st);
  }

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

  global.abrirHistorialPacienteModal = openHub;
  global.cerrarHistorialPacienteModal = closeHub;
  global.abrirExpedientePaciente = openHub;

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', injectStyles);
  } else {
    injectStyles();
  }
})(typeof window !== 'undefined' ? window : globalThis);
 + monto.toFixed(2) + ')');
          }
        } catch (e) {
          console.error(e);
        }
      });
    });

    const lista = document.getElementById('exp_lista_slot');
    if (!lista) return;

    lista.querySelectorAll('[data-act]').forEach(function (btn) {
      btn.addEventListener('click', function (ev) {
        ev.stopPropagation();
        const act = btn.getAttribute('data-act');
        const id = btn.getAttribute('data-id');
        if (act === 'open') {
          openDoc(id);
        } else if (act === 'print') {
          printDoc(id);
        } else if (act === 'vobo') {
          setVobo(id, 'aprobado');
          openHub(key);
        } else if (act === 'vobo-pend') {
          setVobo(id, 'pendiente');
          openHub(key);
        }
      });
    });

    lista.querySelectorAll('.exp-table-row').forEach(function (row) {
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
            return users || 'Dirección Médica';
          } catch (e) { return 'Dirección Médica'; }
        })()
        : 'Dirección Médica';
      hist[i].voboEstado = estado;
      hist[i].voboAt = new Date().toISOString();
      hist[i].voboPor = actor;
      if (estado === 'aprobado') {
        hist[i].estado = hist[i].estado === 'borrador' ? 'revision' : hist[i].estado;
      } else if (estado === 'pendiente') {
        hist[i].estado = 'revision';
      }
      if (typeof global.setHistorialActivo === 'function') {
        global.setHistorialActivo(hist);
      } else {
        const histKey = typeof global.getAcheClinicContext === 'function'
          ? global.getAcheClinicContext().lsKey('hc_historial')
          : 'hc_historial';
        localStorage.setItem(histKey, JSON.stringify(hist));
      }
      toast(estado === 'aprobado' ? 'VoBo registrado correctamente' : 'Marcado pendiente de VoBo');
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
      if (entry && entry.data && entry.data._doc_tipo === 'solicitud_laboratorio') {
        if (typeof global.setDocMode === 'function') global.setDocMode('lab', true);
        if (typeof global.setFormData === 'function') global.setFormData(entry.data);
        const pLab = document.getElementById('doc_lab');
        if (pLab) {
          const est = pLab.querySelector('[name="lab_estudios"]');
          if (est) est.value = entry.data.lab_estudios || entry.data.lab || entry.data.estudios || '';
          const dx = pLab.querySelector('[name="lab_dx"]');
          if (dx) dx.value = entry.data.lab_dx || entry.data.dx || '';
          const ind = pLab.querySelector('[name="lab_indicaciones"]');
          if (ind) ind.value = entry.data.lab_indicaciones || entry.data.indicaciones || '';
        }
        if (typeof global.setAppView === 'function') global.setAppView('documento');
        return;
      }
      if (entry && entry.data && entry.data._doc_tipo === 'solicitud_imagenologia') {
        if (typeof global.setDocMode === 'function') global.setDocMode('imagen', true);
        if (typeof global.setFormData === 'function') global.setFormData(entry.data);
        const pImg = document.getElementById('doc_imagen');
        if (pImg) {
          const est = pImg.querySelector('[name="img_estudios"]');
          if (est) est.value = entry.data.img_estudios || entry.data.imaging || entry.data.estudios || '';
          const reg = pImg.querySelector('[name="img_region"]');
          if (reg) reg.value = entry.data.img_region || entry.data.regionAnatomica || '';
          const dx = pImg.querySelector('[name="img_dx"]');
          if (dx) dx.value = entry.data.img_dx || entry.data.dx || '';
          const ind = pImg.querySelector('[name="img_indicaciones"]');
          if (ind) ind.value = entry.data.img_indicaciones || entry.data.indicaciones || '';
        }
        if (typeof global.setAppView === 'function') global.setAppView('documento');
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

  function printDoc(id) {
    try {
      const hist = typeof global.getHistorial === 'function' ? global.getHistorial() : [];
      const entry = hist.find(function (h) { return String(h.id) === String(id); });
      if (!entry) {
        toast('Documento no encontrado para imprimir');
        return;
      }
      if (entry.data && entry.data._doc_tipo === 'solicitud_laboratorio' && typeof global.AchePrintSolicitudLab === 'function') {
        global.AchePrintSolicitudLab({ patient: entry, data: entry.data });
        return;
      }
      if (entry.data && entry.data._doc_tipo === 'solicitud_imagenologia' && typeof global.AchePrintSolicitudImagen === 'function') {
        global.AchePrintSolicitudImagen({ patient: entry, data: entry.data });
        return;
      }
      if (typeof global.imprimirDocumentoConEdicion === 'function') {
        global.imprimirDocumentoConEdicion(entry);
        return;
      }
      openDoc(id);
      setTimeout(function () {
        if (typeof global.vistaPreviaHC === 'function') {
          global.vistaPreviaHC({ createdAt: entry.id || Date.now(), title: entry.tipo || 'Documento Clínico' });
        } else {
          window.print();
        }
      }, 350);
    } catch (e) {
      console.error(e);
      toast('No se pudo iniciar la impresión');
    }
  }

  function closeHub() {
    _lastHubDismissedAt = Date.now();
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
    if (tipo === 'hc') {
      const group = resolveGroup(patientKey);
      if (group && group.items && group.items.length) {
        openDoc(group.items[0].id);
      } else {
        if (typeof global.setAppView === 'function') global.setAppView('documento');
      }
      return;
    }
    if (isConsentTipo(tipo)) {
      await startConsent(patientKey, tipo);
      return;
    }
    if (tipo === 'lab' || tipo === 'imagen') {
      const group = resolveGroup(patientKey);
      if (group && group.items && group.items.length) {
        const latest = group.items[0];
        if (typeof global.abrirDocumentoPaciente === 'function') {
          global.abrirDocumentoPaciente(latest.id, false);
        }
      }
      if (typeof global.setDocMode === 'function') {
        global.setDocMode(tipo, true);
      }
      if (tipo === 'lab') {
        const pLab = document.getElementById('doc_lab');
        if (pLab) {
          const est = pLab.querySelector('[name="lab_estudios"]');
          if (est) est.value = '';
          const dx = pLab.querySelector('[name="lab_dx"]');
          if (dx && !dx.value) {
            const curData = typeof global.getFormData === 'function' ? global.getFormData() : {};
            dx.value = curData.dx || '';
          }
        }
      } else if (tipo === 'imagen') {
        const pImg = document.getElementById('doc_imagen');
        if (pImg) {
          const est = pImg.querySelector('[name="img_estudios"]');
          if (est) est.value = '';
          const reg = pImg.querySelector('[name="img_region"]');
          if (reg) reg.value = '';
          const dx = pImg.querySelector('[name="img_dx"]');
          if (dx && !dx.value) {
            const curData = typeof global.getFormData === 'function' ? global.getFormData() : {};
            dx.value = curData.dx || '';
          }
        }
      }
      if (typeof global.setAppView === 'function') {
        global.setAppView('documento');
      }
      toast('Nueva solicitud de ' + (tipo === 'lab' ? 'laboratorio' : 'imagenología') + ' · Capture los datos requeridos');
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
      '<textarea name="ci_procedimiento" rows="3" class="auto-grow" placeholder=""></textarea></div>' +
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
      '<input name="ci_firma_paciente_nombre" type="text" placeholder="">' +
      '<label style="font-size:10px;font-weight:700;">Firma</label>' +
      '<input name="ci_firma_paciente" type="text" placeholder="">' +
      '<label style="font-size:10px;font-weight:700;">Parentesco (si aplica)</label>' +
      '<input name="ci_parentesco" type="text" placeholder="">' +
      '</div>' +
      '<div>' +
      '<h4>MÉDICO QUE INFORMA</h4>' +
      '<label style="font-size:10px;font-weight:700;">Nombre</label>' +
      '<input name="med_nombre" type="text">' +
      '<label style="font-size:10px;font-weight:700;">Cédula</label>' +
      '<input name="med_cedula" type="text">' +
      '<label style="font-size:10px;font-weight:700;">Firma</label>' +
      '<input name="med_firma" type="text" placeholder="">' +
      '</div>' +
      '</div>' +
      '<div class="field full" style="margin-top:10px;"><label>Testigo (opcional)</label>' +
      '<input name="ci_testigo" type="text" placeholder=""></div>' +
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

    try {
      const now = new Date();
      now.setMinutes(now.getMinutes() - now.getTimezoneOffset());
      restore.ci_fecha = now.toISOString().slice(0, 16);
    } catch (e) {}

    if (typeof global.setFormData === 'function') global.setFormData(restore);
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
    toast('Nuevo consentimiento informado');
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

  function patchGetFormDataIfConsent(data) {
    const panel = document.getElementById('doc_consent');
    if (!panel || panel.hasAttribute('hidden')) return data;
    data = data || {};
    data._doc_tipo = 'consentimiento_informado';
    data._consent_kind = data.ci_tipo || data._consent_kind || 'consent_proc';
    return data;
  }

  function tipoLabelForSave(data) {
    if (data && data._doc_tipo === 'consentimiento_informado') {
      return labelForTipo(data._consent_kind || 'consent_proc');
    }
    return null;
  }

  function injectStyles() {
    if (document.getElementById('exp_hub_styles')) return;
    const st = document.createElement('style');
    st.id = 'exp_hub_styles';
    st.textContent =
      '#paciente_expedientes_modal .cloud-modal{width:min(1100px,96vw);max-height:92vh;border-radius:14px;background:#f8fafc;}' +
      '.exp-id-card{background:linear-gradient(135deg,#eff6ff,#f0fdfa);border:1px solid #bfdbfe;border-radius:12px;padding:14px 16px;margin-bottom:12px;}' +
      '.exp-id-topbar{display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;margin-bottom:8px;}' +
      '.exp-id-name{font-size:20px;font-weight:900;color:#0f172a;letter-spacing:-.3px;}' +
      '.exp-id-badges{display:flex;gap:6px;align-items:center;}' +
      '.exp-modalidad-badge{font-size:11px;font-weight:800;padding:2px 8px;border-radius:999px;background:#dbeafe;color:#1e40af;border:1px solid #93c5fd;}' +
      '.exp-cama-badge{font-size:11px;font-weight:800;padding:2px 8px;border-radius:999px;background:#fef3c7;color:#92400e;border:1px solid #fde68a;}' +
      '.exp-id-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(140px,1fr));gap:6px 10px;}' +
      '.exp-id-cell{font-size:12px;}' +
      '.exp-id-cell.alert{background:#fee2e2;border:1px solid #fca5a5;border-radius:6px;padding:3px 6px;}' +
      '.exp-id-lab{display:block;font-size:9.5px;font-weight:700;color:#64748b;text-transform:uppercase;letter-spacing:.3px;}' +
      '.exp-id-val{display:block;font-size:12.5px;font-weight:700;color:#0f172a;margin-top:1px;}' +
      '.alert-text{color:#b91c1c !important;font-weight:800 !important;}' +
      '.exp-vitals-strip{margin-top:8px;padding-top:6px;border-top:1px dashed #cbd5e1;display:flex;flex-wrap:wrap;gap:12px;font-size:11.5px;color:#334155;}' +
      '.exp-vitals-title{font-weight:800;color:#0B2F64;}' +
      '.exp-actions-container{background:#fff;border:1px solid #e2e8f0;border-radius:12px;padding:12px 14px;margin-bottom:12px;box-shadow:0 1px 3px rgba(0,0,0,.04);}' +
      '.exp-actions-label{font-size:11px;font-weight:800;color:#0B2F64;text-transform:uppercase;letter-spacing:.5px;margin-bottom:8px;}' +
      '.exp-quick-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(130px,1fr));gap:8px;}' +
      '.exp-quick-btn{border:1px solid transparent;border-radius:10px;padding:8px 10px;text-align:left;cursor:pointer;transition:all .15s ease;display:flex;flex-direction:column;gap:2px;}' +
      '.exp-quick-btn:hover{transform:translateY(-1px);box-shadow:0 3px 8px rgba(0,0,0,.08);}' +
      '.qb-title{font-size:12px;font-weight:800;display:block;}' +
      '.qb-sub{font-size:10px;font-weight:600;opacity:.8;display:block;}' +
      '.qb-lab{background:#059669;color:#fff;}' +
      '.qb-img{background:#0284c7;color:#fff;}' +
      '.qb-rx{background:#7c3aed;color:#fff;}' +
      '.qb-evol{background:#2563eb;color:#fff;}' +
      '.qb-ic{background:#475569;color:#fff;}' +
      '.qb-proc{background:#0d9488;color:#fff;}' +
      '.qb-full-hc{background:#0B2F64;color:#fff;}' +
      '.exp-table-header-bar{display:flex;justify-content:space-between;align-items:center;margin:12px 0 6px;}' +
      '.exp-list-title{margin:0;font-size:13.5px;color:#0B2F64;font-weight:800;}' +
      '.exp-count-badge{font-size:11px;font-weight:700;padding:2px 8px;border-radius:999px;background:#e2e8f0;color:#475569;}' +
      '.exp-table-wrap{background:#fff;border:1px solid #e2e8f0;border-radius:12px;overflow-x:auto;-webkit-overflow-scrolling:touch;box-shadow:0 1px 3px rgba(0,0,0,.04);}' +
      '.exp-table{width:100%;min-width:640px;border-collapse:collapse;font-size:12px;text-align:left;}' +
      '.exp-table thead th{background:#f1f5f9;color:#334155;font-weight:800;font-size:11px;padding:9px 12px;border-bottom:1px solid #cbd5e1;text-transform:uppercase;letter-spacing:.3px;}' +
      '.exp-table tbody tr{border-bottom:1px solid #f1f5f9;cursor:pointer;transition:background .1s ease;}' +
      '.exp-table tbody tr:hover{background:#f8fafc;}' +
      '.exp-table td{padding:9px 12px;vertical-align:top;}' +
      '.exp-time-main{display:block;font-weight:700;color:#0f172a;font-size:11.5px;white-space:nowrap;}' +
      '.exp-vobo-sign{display:block;font-size:10px;color:#059669;font-weight:700;margin-top:2px;}' +
      '.exp-doc-badge-wrap{display:flex;gap:4px;align-items:center;margin-bottom:3px;}' +
      '.exp-doc-name{font-weight:800;color:#1e3a8a;font-size:12px;display:block;}' +
      '.exp-doc-kind{font-size:9.5px;font-weight:800;padding:1px 6px;border-radius:4px;text-transform:uppercase;}' +
      '.exp-doc-kind.kind-nota{background:#dbeafe;color:#1e40af;}' +
      '.exp-doc-kind.kind-solicitud{background:#ccfbf1;color:#0f766e;}' +
      '.exp-consent-tag{font-size:9.5px;font-weight:700;background:#fef3c7;color:#92400e;padding:1px 5px;border-radius:3px;}' +
      '.exp-summary-text{font-size:11.5px;color:#334155;line-height:1.45;max-height:54px;overflow:hidden;text-overflow:ellipsis;display:-webkit-box;-webkit-line-clamp:3;-webkit-box-orient:vertical;word-break:break-word;overflow-wrap:break-word;}' +
      '.exp-td-actions{text-align:right;white-space:nowrap;}' +
      '.btn-table-act{font-size:11px;padding:4px 8px;margin-left:4px;font-weight:700;border-radius:6px;}' +
      '.exp-empty{padding:24px;text-align:center;color:#64748b;background:#fff;border:1px dashed #cbd5e1;border-radius:12px;}' +
      '.exp-status{font-size:10px;font-weight:800;padding:1px 6px;border-radius:999px;border:1px solid transparent;}' +
      '.exp-status.st-borrador{background:#f1f5f9;color:#475569;border-color:#cbd5e1;}' +
      '.exp-status.st-revision{background:#e0e7ff;color:#3730a3;border-color:#a5b4fc;}' +
      '.exp-status.st-vobo-pend{background:#ffedd5;color:#9a3412;border-color:#fdba74;}' +
      '.exp-status.st-vobo-ok{background:#d1fae5;color:#065f46;border-color:#6ee7b7;}' +
      '.exp-status.st-firmado{background:#dbeafe;color:#1e40af;border-color:#93c5fd;}' +
      '.exp-status.st-pub,.exp-status.st-imp{background:#ecfdf5;color:#047857;border-color:#a7f3d0;}';
    document.head.appendChild(st);
  }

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

  global.abrirHistorialPacienteModal = openHub;
  global.cerrarHistorialPacienteModal = closeHub;
  global.abrirExpedientePaciente = openHub;

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', injectStyles);
  } else {
    injectStyles();
  }
})(typeof window !== 'undefined' ? window : globalThis);
