/**
 * Ache-Swift · Modales Interactivos y Motor Universal de Llenado PDF para Aseguradoras
 */
(function (global) {
  'use strict';

  function ensureDialogStyles() {
    if (document.getElementById('ache_custom_dialog_styles')) return;
    var st = document.createElement('style');
    st.id = 'ache_custom_dialog_styles';
    st.textContent = [
      '.ache-dlg-backdrop{position:fixed;inset:0;background:rgba(15,23,42,0.58);backdrop-filter:blur(3px);z-index:100050;display:flex;align-items:center;justify-content:center;padding:16px;}',
      '.ache-dlg-card{background:#ffffff;color:#0f172a;border-radius:14px;max-width:440px;width:100%;box-shadow:0 20px 50px rgba(15,23,42,0.28);border:1px solid #cbd5e1;overflow:hidden;font-family:-apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,sans-serif;}',
      '.ache-dlg-head{padding:14px 18px;background:#0f172a;color:#ffffff;font-weight:800;font-size:14px;display:flex;align-items:center;justify-content:space-between;}',
      '.ache-dlg-body{padding:18px;font-size:13px;line-height:1.5;color:#334155;white-space:pre-wrap;}',
      '.ache-dlg-input{width:100%;margin-top:12px;padding:9px 12px;border:1px solid #cbd5e1;border-radius:8px;font-size:13px;color:#0f172a;box-sizing:border-box;}',
      '.ache-dlg-foot{padding:12px 18px;background:#f8fafc;border-top:1px solid #e2e8f0;display:flex;justify-content:flex-end;gap:8px;}',
      '.ache-dlg-btn{padding:8px 16px;border-radius:8px;font-size:12.5px;font-weight:700;cursor:pointer;border:1px solid transparent;transition:background-color .15s ease,border-color .15s ease,color .15s ease;}',
      '.ache-dlg-btn.cancel{background:#ffffff;color:#475569;border-color:#cbd5e1;}',
      '.ache-dlg-btn.cancel:hover{background:#f1f5f9;}',
      '.ache-dlg-btn.confirm{background:#1F4E79;color:#ffffff;}',
      '.ache-dlg-btn.confirm:hover{background:#163a5c;}',
      '.ache-dlg-btn.danger{background:#dc2626;color:#ffffff;}',
      '.ache-dlg-btn.danger:hover{background:#b91c1c;}'
    ].join('\n');
    document.head.appendChild(st);
  }

  function showCustomDialog(opts) {
    opts = opts || {};
    ensureDialogStyles();
    return new Promise(function (resolve) {
      var bd = document.createElement('div');
      bd.className = 'ache-dlg-backdrop';
      bd.setAttribute('role', 'dialog');
      bd.setAttribute('aria-modal', 'true');

      var card = document.createElement('div');
      card.className = 'ache-dlg-card';

      var head = document.createElement('div');
      head.className = 'ache-dlg-head';
      head.textContent = opts.title || 'Confirmación';

      var body = document.createElement('div');
      body.className = 'ache-dlg-body';
      body.textContent = String(opts.message || '');

      var inputEl = null;
      if (opts.type === 'prompt') {
        inputEl = document.createElement('input');
        inputEl.type = 'text';
        inputEl.className = 'ache-dlg-input';
        inputEl.value = opts.defaultValue != null ? String(opts.defaultValue) : '';
        inputEl.placeholder = opts.placeholder != null ? String(opts.placeholder) : '';
        body.appendChild(inputEl);
      }

      var foot = document.createElement('div');
      foot.className = 'ache-dlg-foot';
      var btnCancel = null;

      function cleanup(val) {
        document.removeEventListener('keydown', onKey);
        if (bd.parentNode) bd.parentNode.removeChild(bd);
        resolve(val);
      }

      function onKey(ev) {
        if (ev.key === 'Escape') {
          ev.preventDefault();
          cleanup(opts.type === 'prompt' ? null : false);
        } else if (ev.key === 'Enter' && opts.type !== 'alert') {
          ev.preventDefault();
          if (btnCancel && document.activeElement === btnCancel) {
            cleanup(opts.type === 'prompt' ? null : false);
          } else {
            cleanup(opts.type === 'prompt' ? (inputEl ? inputEl.value : '') : true);
          }
        }
      }

      if (opts.type !== 'alert') {
        btnCancel = document.createElement('button');
        btnCancel.type = 'button';
        btnCancel.className = 'ache-dlg-btn cancel';
        btnCancel.textContent = opts.cancelText || 'Cancelar';
        btnCancel.onclick = function () { cleanup(opts.type === 'prompt' ? null : false); };
        foot.appendChild(btnCancel);
      }

      var btnOk = document.createElement('button');
      btnOk.type = 'button';
      btnOk.className = 'ache-dlg-btn ' + (opts.danger ? 'danger' : 'confirm');
      btnOk.textContent = opts.confirmText || 'Aceptar';
      btnOk.onclick = function () {
        cleanup(opts.type === 'prompt' ? (inputEl ? inputEl.value : '') : true);
      };
      foot.appendChild(btnOk);

      card.appendChild(head);
      card.appendChild(body);
      card.appendChild(foot);
      bd.appendChild(card);
      document.body.appendChild(bd);
      document.addEventListener('keydown', onKey);

      setTimeout(function () {
        if (inputEl) inputEl.focus();
        else btnOk.focus();
      }, 20);
    });
  }

  global.acheAlert = function (message, title) {
    return showCustomDialog({ type: 'alert', title: title || 'Aviso', message: message });
  };

  global.acheConfirm = function (message, opts) {
    opts = opts || {};
    return showCustomDialog({
      type: 'confirm',
      title: opts.title || 'Confirmar acción',
      message: message,
      confirmText: opts.confirmText || 'Confirmar',
      cancelText: opts.cancelText || 'Cancelar',
      danger: !!opts.danger
    });
  };

  global.achePrompt = function (message, defaultOrOpts, title) {
    var isObj = defaultOrOpts && typeof defaultOrOpts === 'object';
    var opts = isObj ? defaultOrOpts : {};
    return showCustomDialog({
      type: 'prompt',
      title: (isObj ? opts.title : title) || 'Capturar dato',
      message: message,
      defaultValue: isObj ? (opts.defaultValue != null ? opts.defaultValue : '') : defaultOrOpts,
      placeholder: isObj && opts.placeholder != null ? opts.placeholder : '',
      confirmText: isObj && opts.confirmText ? opts.confirmText : 'Aceptar',
      cancelText: isObj && opts.cancelText ? opts.cancelText : 'Cancelar',
      danger: isObj ? !!opts.danger : false
    });
  };

  function normFieldKey(name) {
    return String(name || '')
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9]/g, '');
  }

  function safeWinAnsi(text) {
    return String(text == null ? '' : text)
      .replace(/[\u2018\u2019]/g, "'")
      .replace(/[\u201c\u201d]/g, '"')
      .replace(/[\u2013\u2014]/g, '-')
      .replace(/\u2026/g, '...')
      .replace(/\u2022/g, '-')
      .replace(/[\u2713\u2714]/g, 'X')
      .replace(/[^\x09\x0a\x0d\x20-\x7e\xa0-\xff]/g, ' ');
  }

  function splitDateParts(raw) {
    if (typeof global.splitDateJS === 'function') {
      var res = global.splitDateJS(raw);
      if (Array.isArray(res) && (res[0] || res[1] || res[2])) return res;
    }
    var s = String(raw || '').trim();
    if (!s) return ['', '', ''];
    for (var i = 0; i < 3; i++) {
      var sep = ['-', '/', '.'][i];
      if (s.indexOf(sep) >= 0) {
        var parts = s.split(sep);
        if (parts.length >= 3) {
          var d, m, y;
          if (parts[0].length === 4) { y = parts[0]; m = parts[1]; d = parts[2]; }
          else { d = parts[0]; m = parts[1]; y = parts[2]; }
          y = String(y).replace(/T.*$/, '');
          if (y.length === 2) y = (Number(y) > 50 ? '19' : '20') + y;
          return [
            String(d).replace(/\D/g, '').padStart(2, '0').slice(0, 2),
            String(m).replace(/\D/g, '').padStart(2, '0').slice(0, 2),
            String(y).replace(/\D/g, '').slice(0, 4)
          ];
        }
      }
    }
    return ['', '', ''];
  }

  function isMarkOnValue(v) {
    var s = String(v == null ? '' : v).trim().toLowerCase();
    return s === 'x' || s === 'true' || s === '1' || s === 'si' || s === 'sí' || s === '/on' || s === 'on' || s === 'yes';
  }

  function cleanAutoText(v) {
    var s = String(v == null ? '' : v).trim();
    if (!s) return '';
    var n = s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[.\s]+$/g, '');
    if (
      n === 'pendiente de integrar' ||
      n === 'bueno' ||
      n === 'ninguno por el momento' ||
      n === 'medidas generales, vigilancia y revaloracion' ||
      n === 'segun hallazgos clinicos actuales' ||
      n === 'no especificada' ||
      n === 'no especificado' ||
      n === 'n/a' ||
      n === 'na' ||
      /^g:\s*0\s+p:\s*0\s+c:\s*0\s+a:\s*0/.test(n) ||
      n.indexOf('interrogados y negados') >= 0 ||
      n.indexOf('sin antecedentes gineco') >= 0
    ) return '';
    return s;
  }

  function foldStr(v) {
    return String(v == null ? '' : v).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim();
  }

  function buildExportValueHelpers(data, asegObj) {
    var pac = (data && data.paciente) || {};
    var med = (data && data.medico) || {};
    var aseg = (data && data.aseguradora) || {};
    var clin = (data && data.clinica) || {};
    var sv = clin.signos_vitales || (data && data.signos_vitales) || {};
    var raw = (data && (data.raw || data._raw)) || {};

    var nombreCompleto = String(pac.nombre || raw.nombre || '').trim();
    var apPat = String(pac.apellido_paterno || raw.apellido_paterno || '').trim();
    var apMat = String(pac.apellido_materno || raw.apellido_materno || '').trim();
    var nombres = String(pac.nombres || raw.nombres || '').trim();
    if (!apPat && nombreCompleto && typeof global.splitNameJS === 'function') {
      var sp = global.splitNameJS(nombreCompleto);
      apPat = sp[0] || '';
      apMat = sp[1] || '';
      nombres = sp[2] || nombreCompleto;
    }
    if (!nombreCompleto && (apPat || apMat || nombres)) {
      nombreCompleto = [apPat, apMat, nombres].filter(Boolean).join(' ').trim();
    }
    var apellidos = [apPat, apMat].filter(Boolean).join(' ').trim();
    var edad = String(pac.edad != null ? pac.edad : (raw.edad || '')).trim();
    var ocupacion = cleanAutoText(pac.ocupacion || raw.ocupacion || '');
    var sexo = String(pac.genero || pac.sexo || raw.genero || '').trim();
    var sexoLower = sexo.toLowerCase();
    var sexoM = sexoLower.indexOf('m') === 0 ? 'X' : '';
    var sexoF = sexoLower.indexOf('f') === 0 ? 'X' : '';
    var tel = String(pac.telefono || raw.tel || '').trim();
    var dir = String(pac.direccion || raw.direccion || '').trim();
    var correo = String(pac.correo || raw.correo || '').trim();
    var curp = String(pac.curp || raw.curp || '').trim();

    var poliza = String(aseg.n_poliza || aseg.poliza || raw.n_poliza || pac.poliza || '').trim();
    var siniestro = String(aseg.n_siniestro || aseg.siniestro || raw.n_siniestro || pac.siniestro || '').trim();
    var reporte = String(aseg.n_reporte || aseg.reporte || raw.n_reporte || '').trim();
    var inciso = String(aseg.n_inciso || aseg.inciso || raw.n_inciso || '').trim();
    var folio = String(raw.folio || raw.id || pac.folio || reporte || siniestro || '').trim();

    var dx = cleanAutoText(clin.diagnosticos || clin.dx || raw.dx || raw.diagnostico || '');
    var cie = cleanAutoText(aseg.cie10 || raw.cie10 || '');
    if (!cie && dx) {
      var mCie = dx.match(/([A-Z]\d{2}(?:\.\d+)?)/i);
      if (mCie) cie = mCie[1].toUpperCase();
    }
    var dxCie = (dx && cie && dx.toUpperCase().indexOf(cie.toUpperCase()) < 0)
      ? (dx + '\nCIE-10: ' + cie)
      : (dx || (cie ? 'CIE-10: ' + cie : ''));

    var motivo = cleanAutoText(clin.motivo || aseg.causa_atencion || raw.motivo || '');
    var padecimiento = cleanAutoText(clin.padecimiento || raw.padecimiento_informe || raw.padecimiento || motivo || '');
    var plan = cleanAutoText(clin.plan || raw.plan || raw.plan_tratamiento || '');
    var estudios = cleanAutoText(clin.estudios || raw.estudios || '');
    var ef = cleanAutoText(clin.exploracion || clin.habitus || raw.habitus || '');
    var pronostico = cleanAutoText(clin.pronostico || raw.pronostico || '');
    var app = cleanAutoText(clin.app || raw.app_otros || '');
    var apnp = cleanAutoText(clin.apnp || raw.apnp_otros || '');
    var ahf = cleanAutoText(clin.ahf || raw.ahf_otros || '');
    var go = sexoLower.indexOf('m') === 0 ? '' : cleanAutoText(clin.go || raw.ago || '');
    var perinatales = cleanAutoText(clin.perinatales || '');
    var alergias = cleanAutoText(clin.alergias || raw.alergias_lista || raw.app_alergias || '');
    var interrogatorio = cleanAutoText(clin.interrogatorio || raw.interrogatorio || '');

    var cpt = cleanAutoText(aseg.cpt || raw.cpt || '');
    var compExp = cleanAutoText(aseg.complicaciones || raw.complicaciones || '');
    var hasAdvPron = /complicac|reservad|malo|grave|torpid|secuela|infecci|dehiscen|hemorrag/i.test(foldStr(pronostico));
    var complicaciones = compExp || (hasAdvPron ? pronostico : '');

    var causaExp = foldStr(aseg.causa_atencion_chubb || raw.causa_atencion_chubb || '');
    var causaBag = foldStr([motivo, dx, padecimiento, aseg.cinematica].join(' '));
    var isCausaEmb = false, isCausaEnf = false, isCausaAcc = false;
    if (/embaraz/.test(causaExp)) isCausaEmb = true;
    else if (/acciden/.test(causaExp)) isCausaAcc = true;
    else if (/enferm/.test(causaExp)) isCausaEnf = true;
    else if (causaBag) {
      if (/embaraz|gesta|puerper|parto|cesarea|obstet/.test(causaBag)) isCausaEmb = true;
      else if (cleanAutoText(aseg.cinematica) || /accident|choque|colisi|atropell|volcad|caid|traumat|esguince|fractura|contusi|herida|lesion|vial|automov/.test(causaBag)) isCausaAcc = true;
      else isCausaEnf = true;
    }

    var refRaw = cleanAutoText(aseg.referido || raw.referido || '');
    var refFold = foldStr(refRaw);
    var refNo = /^(no|neg|negado|ninguno)$/.test(refFold);
    var refSi = Boolean(refRaw) && !refNo;

    var tipoPad = foldStr(aseg.tipo_padecimiento || raw.tipo_padecimiento || '');
    var relRawStr = raw.relacionado_otro != null && raw.relacionado_otro !== ''
      ? foldStr(raw.relacionado_otro)
      : (aseg.relacionado_otro === true ? 'si' : (aseg.relacionado_otro === false ? 'no' : ''));
    var relSi = /^(si|sí|true|1)$/.test(relRawStr);
    var relNo = /^(no|false|0)$/.test(relRawStr);
    var relCual = cleanAutoText(aseg.relacionado_otro_cual || raw.relacionado_otro_cual || '');

    var incTipo = foldStr(aseg.incapacidad_tipo || raw.incapacidad_tipo || '');
    var incIni = splitDateParts(aseg.incapacidad_inicio || raw.incapacidad_inicio || '');
    var incTer = splitDateParts(aseg.incapacidad_termino || raw.incapacidad_termino || '');
    var terIni = splitDateParts(aseg.terapias_inicio || raw.terapias_inicio || '');

    var svParts = [
      (sv.pa || raw.pa) ? ('TA ' + (sv.pa || raw.pa)) : '',
      (sv.fc || raw.fc) ? ('FC ' + (sv.fc || raw.fc)) : '',
      (sv.fr || raw.fr) ? ('FR ' + (sv.fr || raw.fr)) : '',
      (sv.temp || raw.temp) ? ('Temp ' + (sv.temp || raw.temp)) : '',
      (sv.sato2 || raw.sato2) ? ('SatO2 ' + (sv.sato2 || raw.sato2) + '%') : '',
      (sv.peso || raw.peso) ? ('Peso ' + (sv.peso || raw.peso) + ' kg') : '',
      (sv.talla || raw.talla) ? ('Talla ' + (sv.talla || raw.talla) + ' cm') : '',
      (sv.imc || raw.imc) ? ('IMC ' + (sv.imc || raw.imc)) : ''
    ].filter(Boolean);
    var signosVitalesStr = svParts.join(' · ');

    var antecedentsList = [
      app ? ('APP: ' + app) : '',
      apnp ? ('APNP: ' + apnp) : '',
      ahf ? ('AHF: ' + ahf) : '',
      alergias ? ('Alergias: ' + alergias) : ''
    ].filter(Boolean);
    var antecedentesResumen = antecedentsList.join(' | ');

    var resumenMedico = [
      signosVitalesStr ? ('Signos vitales: ' + signosVitalesStr) : '',
      motivo ? ('Motivo: ' + motivo) : '',
      padecimiento ? ('Padecimiento actual: ' + padecimiento) : '',
      ef ? ('Exploracion fisica: ' + ef) : '',
      estudios ? ('Estudios: ' + estudios) : ''
    ].filter(Boolean).join('\n\n');

    var activeInst = (global.AcheInstituciones && typeof global.AcheInstituciones.getActive === 'function')
      ? global.AcheInstituciones.getActive()
      : null;
    var hospitalName = (activeInst && activeInst.name) || String(raw.med_estab || '').trim();
    var hospitalAddr = (activeInst && activeInst.address) || String(med.lugar_emision || '').trim();
    var medNombre = String(med.nombre || raw.med_nombre || '').trim();
    var medCedula = String(med.cedula || raw.med_cedula || '').trim();
    var medEsp = String(med.especialidad || raw.med_caracter || '').trim();
    var medRfc = String(med.rfc || raw.med_rfc || '').trim();
    var medEmail = String(med.email || raw.med_email || '').trim();
    var medTel = String(med.telefono || raw.med_telefono || '').trim();
    var medCel = String(med.celular || raw.med_celular || '').trim();

    var now = new Date();
    var hoyDd = String(now.getDate()).padStart(2, '0');
    var hoyMm = String(now.getMonth() + 1).padStart(2, '0');
    var hoyYyyy = String(now.getFullYear());
    var fechaHoy = now.toLocaleDateString('es-MX');

    var ing = splitDateParts(aseg.fecha_atencion || clin.fecha_hc || raw.fecha_hc);
    if (!ing[0]) ing = [hoyDd, hoyMm, hoyYyyy];
    var ocu = splitDateParts(aseg.fecha_ocurrido || clin.fecha_inicio || raw.fecha_ocurrido);
    var nac = splitDateParts(pac.fnac || pac.fechaNacimiento || raw.fnac);
    var dxDate = (dx || cie) ? splitDateParts(clin.fecha_hc || raw.fecha_hc || now.toISOString().slice(0, 10)) : ['', '', ''];
    var txDate = plan ? splitDateParts(clin.fecha_hc || raw.fecha_hc || now.toISOString().slice(0, 10)) : ['', '', ''];

    var stays = Array.isArray(raw.hospitalizaciones)
      ? raw.hospitalizaciones.filter(function (x) { return x && !x.ambulatorio && x.fechaIngreso; })
      : [];
    var latestStay = stays.slice().sort(function (a, b) {
      return String(b.fechaIngreso).localeCompare(String(a.fechaIngreso));
    })[0] || null;
    var isHosp = Boolean(latestStay) || raw.estado === 'Hospitalizado' || (raw.hospitalizado === true && !raw.esAmbulatorio);
    var hospIngRaw = (latestStay && latestStay.fechaIngreso) || clin.hosp_ingreso || (isHosp ? (clin.fecha_hc || '') : '');
    var hospEgrRaw = (latestStay && latestStay.fechaEgreso) || clin.hosp_egreso || '';
    var hospIngParts = isHosp ? splitDateParts(hospIngRaw) : ['', '', ''];
    var hospEgrParts = isHosp && hospEgrRaw ? splitDateParts(hospEgrRaw) : ['', '', ''];
    function extractHM(dtStr, fH, fM, fStr) {
      var m = String(dtStr || '').match(/(?:T|\s)(\d{1,2}):(\d{2})/);
      if (m) return [m[1].padStart(2, '0'), m[2]];
      if (fH) return [String(fH).padStart(2, '0'), String(fM || '00').padStart(2, '0')];
      var m2 = String(fStr || '').match(/(\d{1,2}):(\d{2})/);
      return m2 ? [m2[1].padStart(2, '0'), m2[2]] : ['', ''];
    }
    var hospIngHM = isHosp && hospIngParts[0] ? extractHM(hospIngRaw, clin.hosp_ingreso_hora, clin.hosp_ingreso_min, raw.horaRecepcion) : ['', ''];
    var hospEgrHM = isHosp && hospEgrParts[0] ? extractHM(hospEgrRaw, clin.hosp_egreso_hora, clin.hosp_egreso_min, '') : ['', ''];

    function resolveHcKey(hcKey) {
      if (!hcKey) return '';
      if (String(hcKey).indexOf('hc.') === 0) {
        var sub = String(hcKey).slice(3);
        if (raw && raw[sub] != null) return String(raw[sub]);
      }
      switch (hcKey) {
        case 'nombre': return nombreCompleto;
        case 'apellidos': return apellidos || apPat;
        case 'nombres': return nombres || nombreCompleto;
        case 'edad': return edad;
        case 'ocupacion': return ocupacion;
        case 'sexo': return sexo ? sexo.charAt(0).toUpperCase() : '';
        case 'sexoM': return sexoM;
        case 'sexoF': return sexoF;
        case 'siniestro': case 'n_siniestro': return siniestro;
        case 'poliza': case 'n_poliza': return poliza;
        case 'reporte': case 'n_reporte': return reporte;
        case 'inciso': case 'n_inciso': return inciso;
        case 'folio': return folio;
        case 'curp': return curp;
        case 'telefonoPaciente': return tel;
        case 'residenciaPaciente': return dir;
        case 'causaEmbarazo': return isCausaEmb ? 'X' : '';
        case 'causaEnfermedad': return isCausaEnf ? 'X' : '';
        case 'causaAccidente': return isCausaAcc ? 'X' : '';
        case 'referidoSi': return refSi ? 'X' : '';
        case 'referidoNo': return refNo ? 'X' : '';
        case 'referidoCual': return refSi ? refRaw : '';
        case 'relacionadoOtroSi': return relSi ? 'X' : '';
        case 'relacionadoOtroNo': return relNo ? 'X' : '';
        case 'relacionadoOtroCual': return (relSi || relCual) ? relCual : '';
        case 'fechaHoyDd': return hoyDd;
        case 'fechaHoyMm': return hoyMm;
        case 'fechaHoyYyyy': return hoyYyyy;
        case 'fechaIngresoDd': return ing[0];
        case 'fechaIngresoMm': return ing[1];
        case 'fechaIngresoYyyy': return ing[2];
        case 'fechaOcurridoDd': return ocu[0] || '';
        case 'fechaOcurridoMm': return ocu[1] || '';
        case 'fechaOcurridoYyyy': return ocu[2] || '';
        case 'fechaInicioDd': return ocu[0] || ing[0];
        case 'fechaInicioMm': return ocu[1] || ing[1];
        case 'fechaInicioYyyy': return ocu[2] || ing[2];
        case 'fechaInicio': return (ocu[0] ? ocu.join('/') : ing.join('/'));
        case 'fechaDiagnosticoDd': return dxDate[0];
        case 'fechaDiagnosticoMm': return dxDate[1];
        case 'fechaDiagnosticoYyyy': return dxDate[2];
        case 'fechaNacimientoDd': return nac[0];
        case 'fechaNacimientoMm': return nac[1];
        case 'fechaNacimientoYyyy': return nac[2];
        case 'motivoConsulta': return motivo;
        case 'padecimientoActual': return padecimiento;
        case 'tratamientoPlan': return plan;
        case 'codigoCpt': return cpt;
        case 'tratamientoInicioDd': return txDate[0];
        case 'tratamientoInicioMm': return txDate[1];
        case 'tratamientoInicioYyyy': return txDate[2];
        case 'diagnostico': return dx;
        case 'codigoCie10': return cie;
        case 'diagnosticoCie': return dxCie;
        case 'pronostico': return pronostico;
        case 'complicaciones': return complicaciones;
        case 'incapacidadTemporal': return /temporal/.test(incTipo) ? 'X' : '';
        case 'incapacidadPermanente': return /permanente/.test(incTipo) ? 'X' : '';
        case 'incapacidadInicioDd': return incIni[0];
        case 'incapacidadInicioMm': return incIni[1];
        case 'incapacidadInicioYyyy': return incIni[2];
        case 'incapacidadTerminoDd': return incTer[0];
        case 'incapacidadTerminoMm': return incTer[1];
        case 'incapacidadTerminoYyyy': return incTer[2];
        case 'terapiasInicioDd': return terIni[0];
        case 'terapiasInicioMm': return terIni[1];
        case 'terapiasInicioYyyy': return terIni[2];
        case 'hospIngresoDd': return hospIngParts[0];
        case 'hospIngresoMm': return hospIngParts[1];
        case 'hospIngresoYyyy': return hospIngParts[2];
        case 'hospIngresoHh': return hospIngHM[0];
        case 'hospIngresoMin': return hospIngHM[1];
        case 'hospEgresoDd': return hospEgrParts[0];
        case 'hospEgresoMm': return hospEgrParts[1];
        case 'hospEgresoYyyy': return hospEgrParts[2];
        case 'hospEgresoHh': return hospEgrHM[0];
        case 'hospEgresoMin': return hospEgrHM[1];
        case 'estudiosAuxiliares': return estudios;
        case 'exploracionFisica': return ef;
        case 'antecedentesPersonalesPatologicos': return app;
        case 'antecedentesPersonalesNoPatologicos': return apnp;
        case 'antecedentesHeredofamiliares': return ahf;
        case 'antecedentesGinecoObstetricos': return go;
        case 'antecedentesPerinatales': return perinatales;
        case 'alergias': return alergias;
        case 'interrogatorioAparatosSistemas': return interrogatorio;
        case 'antecedentesResumen': case 'antecedentesPatologicosLinea': return antecedentesResumen || app;
        case 'resumenMedico': case 'resumenNarrativo': return resumenMedico;
        case 'signosVitales': return signosVitalesStr;
        case 'medicoNombre': return medNombre;
        case 'medicoCedula': return medCedula;
        case 'medicoEspecialidad': return medEsp;
        case 'medicoRfc': return medRfc;
        case 'medicoEmail': return medEmail;
        case 'medicoTelefono': return medTel;
        case 'medicoCelular': return medCel;
        case 'hospital': return hospitalName;
        case 'lugar': return hospitalAddr;
        case 'lugarFecha': return [hospitalAddr, fechaHoy].filter(Boolean).join(', ');
        case 'marcaX': return 'X';
        default:
          if (raw && raw[hcKey] != null) return String(raw[hcKey]);
          var dynKey = 'aseg_dyn_' + normFieldKey(hcKey);
          if (raw && raw[dynKey] != null) return String(raw[dynKey]);
          return '';
      }
    }

    return {
      pac: pac, med: med, aseg: aseg, clin: clin, sv: sv, raw: raw,
      nombreCompleto: nombreCompleto, apPat: apPat, apMat: apMat, nombres: nombres, apellidos: apellidos,
      edad: edad, ocupacion: ocupacion, sexo: sexo, sexoM: sexoM, sexoF: sexoF, tel: tel, dir: dir, correo: correo, curp: curp,
      poliza: poliza, siniestro: siniestro, reporte: reporte, inciso: inciso, folio: folio,
      dx: dx, cie: cie, dxCie: dxCie, motivo: motivo, padecimiento: padecimiento, plan: plan, cpt: cpt,
      estudios: estudios, ef: ef, pronostico: pronostico, complicaciones: complicaciones,
      app: app, apnp: apnp, ahf: ahf, go: go, perinatales: perinatales,
      alergias: alergias, interrogatorio: interrogatorio, signosVitalesStr: signosVitalesStr,
      isCausaEmb: isCausaEmb, isCausaEnf: isCausaEnf, isCausaAcc: isCausaAcc,
      refRaw: refRaw, refSi: refSi, refNo: refNo, tipoPad: tipoPad, relSi: relSi, relNo: relNo, relCual: relCual,
      incTipo: incTipo, incIni: incIni, incTer: incTer, terIni: terIni,
      hospIngParts: hospIngParts, hospEgrParts: hospEgrParts, hospIngHM: hospIngHM, hospEgrHM: hospEgrHM,
      dxDate: dxDate, txDate: txDate,
      hospitalName: hospitalName, hospitalAddr: hospitalAddr,
      medNombre: medNombre, medCedula: medCedula, medEsp: medEsp, medRfc: medRfc,
      medEmail: medEmail, medTel: medTel, medCel: medCel,
      hoyDd: hoyDd, hoyMm: hoyMm, hoyYyyy: hoyYyyy, fechaHoy: fechaHoy,
      ing: ing, ocu: ocu, nac: nac,
      resolveHcKey: resolveHcKey
    };
  }

  function applyValueToPdfField(f, rawVal, fontSize) {
    if (!f || rawVal == null) return false;
    var valStr = String(rawVal);
    if (!valStr.trim()) return false;
    try {
      if (typeof f.setText === 'function') {
        var cleanText = safeWinAnsi(valStr);
        try {
          if (typeof f.getMaxLength === 'function') {
            var max = f.getMaxLength();
            if (max != null && max > 0 && cleanText.length > max) {
              cleanText = cleanText.slice(0, max);
            }
          }
        } catch (eLen) {}
        if (fontSize) {
          try { if (typeof f.setFontSize === 'function') f.setFontSize(fontSize); }
          catch (eFs) {
            try { if (f.acroField && typeof f.acroField.setDefaultAppearance === 'function') f.acroField.setDefaultAppearance('/Helv ' + fontSize + ' Tf 0 g'); } catch (eDa) {}
          }
        }
        f.setText(cleanText);
        return true;
      }
      if (typeof f.check === 'function' && typeof f.uncheck === 'function') {
        if (isMarkOnValue(valStr)) f.check();
        else f.uncheck();
        return true;
      }
      if (typeof f.select === 'function') {
        f.select(valStr);
        return true;
      }
    } catch (eApply) {}
    return false;
  }

  /**
   * Rellena cualquier plantilla PDF de aseguradora:
   * 1) Respeta bindings explícitos (fieldMap) sincronizados por el administrador
   * 2) Autodetecta campos AcroForm rellenables (texto, casillas, signos vitales, fechas, HC)
   * 3) Anexa resumen oficial solo si la plantilla no existe o es PDF plano sin campos mapeados
   */
  async function fillUniversalInsurerPdf(data, tplBytes, asegObj) {
    if (typeof PDFLib === 'undefined') {
      throw new Error('Librería PDFLib no cargada');
    }
    var PDFDocument = PDFLib.PDFDocument;
    var StandardFonts = PDFLib.StandardFonts;
    var rgb = PDFLib.rgb;

    var pdfDoc = tplBytes
      ? await PDFDocument.load(tplBytes, { ignoreEncryption: true })
      : await PDFDocument.create();
    var form = null;
    var fields = [];
    try {
      form = pdfDoc.getForm();
      fields = form.getFields() || [];
    } catch (e) {
      fields = [];
    }

    var h = buildExportValueHelpers(data, asegObj);
    var filledCount = 0;
    var mappedNames = {};

    // Recoger bindings explícitos si existen en asegObj (fieldMap o formatos[].fieldMap)
    var explicitBindings = [];
    if (asegObj && Array.isArray(asegObj.fieldMap)) {
      explicitBindings = explicitBindings.concat(asegObj.fieldMap);
    }
    if (asegObj && Array.isArray(asegObj.formatos)) {
      for (var fi = 0; fi < asegObj.formatos.length; fi++) {
        var fmtItem = asegObj.formatos[fi];
        if (fmtItem && Array.isArray(fmtItem.fieldMap) && fmtItem.fieldMap.length) {
          explicitBindings = explicitBindings.concat(fmtItem.fieldMap);
        }
      }
    }

    if (fields.length > 0 && form && explicitBindings.length > 0) {
      var byExact = {};
      var byNorm = {};
      for (var j = 0; j < fields.length; j++) {
        var fld = fields[j];
        var nm = fld.getName ? fld.getName() : '';
        if (!nm) continue;
        byExact[nm] = fld;
        byNorm[normFieldKey(nm)] = fld;
      }
      for (var bi = 0; bi < explicitBindings.length; bi++) {
        var b = explicitBindings[bi];
        if (!b || !b.pdfField || !b.hcKey) continue;
        var targetField = byExact[b.pdfField] || byNorm[normFieldKey(b.pdfField)];
        if (!targetField) continue;
        var resolvedVal = h.resolveHcKey(b.hcKey);
        if (applyValueToPdfField(targetField, resolvedVal, b.fontSize)) {
          mappedNames[targetField.getName()] = true;
          filledCount++;
        }
      }
    }

    // Soporte para PDF plano y campos con coordenadas (sin importar si hay o no controles AcroForm)
    var coordinateBindings = explicitBindings.filter(function (b) {
      return b && b.hcKey && (b.x != null && b.y != null);
    });
    if (coordinateBindings.length > 0) {
      try {
        var coordBold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);
        var coordReg = await pdfDoc.embedFont(StandardFonts.Helvetica);
        var coordDark = rgb(15 / 255, 23 / 255, 42 / 255);
        var docPages = pdfDoc.getPages();

        for (var ci = 0; ci < coordinateBindings.length; ci++) {
          var cb = coordinateBindings[ci];
          var pIdx = (cb.pageIndex != null) ? Number(cb.pageIndex) : ((cb.page != null) ? (Number(cb.page) - 1) : 0);
          if (pIdx < 0 || pIdx >= docPages.length) pIdx = 0;
          var pageTarget = docPages[pIdx];
          if (!pageTarget) continue;

          var valCoord = h.resolveHcKey(cb.hcKey);
          if (valCoord == null || valCoord === '') continue;

          var isCb = cb.type === 'checkbox' || cb.isCheckbox || cb.kind === 'checkbox' || cb.kind === 'mark';
          var fs = Number(cb.fontSize) || (isCb ? 10 : 9);
          var xCoord = Number(cb.x) || 72;
          var yCoord = Number(cb.y) || 100;
          var wCoord = Number(cb.width) || 240;

          if (isCb) {
            var isMarked = valCoord === true || String(valCoord).toLowerCase() === 'true' || String(valCoord).toLowerCase() === 'x' || String(valCoord).toLowerCase() === 'si';
            if (isMarked) {
              pageTarget.drawText('X', { x: xCoord + 2, y: yCoord + 2, size: fs, font: coordBold, color: coordDark });
              filledCount++;
            }
          } else {
            var textClean = safeWinAnsi(String(valCoord).replace(/\s+/g, ' ').trim());
            if (textClean) {
              pageTarget.drawText(textClean.slice(0, 160), { x: xCoord, y: yCoord, size: fs, font: coordReg, color: coordDark, maxWidth: wCoord });
              filledCount++;
            }
          }
        }
      } catch (eCoord) {
        console.warn('Error en estampado de coordenadas:', eCoord);
      }
    }

    if (fields.length > 0 && form) {
      var hasSplitLastName = fields.some(function (x) {
        return normFieldKey(x.getName && x.getName()).indexOf('apellido') >= 0;
      });
      for (var i = 0; i < fields.length; i++) {
        var f = fields[i];
        var rawName = f.getName ? f.getName() : '';
        if (!rawName || mappedNames[rawName]) continue;
        var k = normFieldKey(rawName);
        if (!k) continue;

        var isCheckbox = (typeof f.check === 'function' && typeof f.uncheck === 'function');
        var valToSet = null;
        var fieldFontSize = null;

        if (isCheckbox) {
          if (k === 'sexom' || k.indexOf('masculino') >= 0 || k === 'hombre') valToSet = h.sexoM ? 'X' : 'off';
          else if (k === 'sexof' || k.indexOf('femenino') >= 0 || k === 'mujer') valToSet = h.sexoF ? 'X' : 'off';
          else if (k === 'causaembarazo') valToSet = h.isCausaEmb ? 'X' : 'off';
          else if (k === 'causaenfermedad') valToSet = h.isCausaEnf ? 'X' : 'off';
          else if (k === 'causaaccidente') valToSet = h.isCausaAcc ? 'X' : 'off';
          else if (k === 'referidosi') valToSet = h.refSi ? 'X' : 'off';
          else if (k === 'referidono') valToSet = h.refNo ? 'X' : 'off';
          else if (k === 'agudo' || k === 'tipoagudo') valToSet = h.tipoPad.indexOf('agud') >= 0 ? 'X' : 'off';
          else if (k === 'cronico' || k === 'tipocronico') valToSet = h.tipoPad.indexOf('cronic') >= 0 ? 'X' : 'off';
          else if (k === 'congenito' || k === 'tipocongenito') valToSet = h.tipoPad.indexOf('congen') >= 0 ? 'X' : 'off';
          else if (k === 'adquirido' || k === 'tipoadquirido') valToSet = h.tipoPad.indexOf('adquir') >= 0 ? 'X' : 'off';
          else if (k === 'si' || k === 'relacionadosi') valToSet = h.relSi ? 'X' : 'off';
          else if (k === 'no' || k === 'relacionadono') valToSet = h.relNo ? 'X' : 'off';
          else if (k === 'incapacidadtemporal') valToSet = h.incTipo.indexOf('temporal') >= 0 ? 'X' : 'off';
          else if (k === 'incapacidadpermanente') valToSet = h.incTipo.indexOf('permanente') >= 0 ? 'X' : 'off';
        } else if (k.indexOf('apellidopaterno') >= 0) {
          valToSet = h.apPat;
        } else if (k.indexOf('apellidomaterno') >= 0) {
          valToSet = h.apMat;
        } else if (k.indexOf('apellidos') >= 0 && k.indexOf('medico') < 0) {
          valToSet = h.apellidos || h.apPat;
        } else if (k === 'nombres' || k === 'nombrespaciente' || (k.indexOf('nombre') >= 0 && k.indexOf('paciente') >= 0) || k === 'paciente' || k === 'asegurado' || k === 'nombreasegurado' || k === 'titular') {
          valToSet = hasSplitLastName ? (h.nombres || h.nombreCompleto) : h.nombreCompleto;
        } else if ((k.indexOf('nombre') >= 0 && k.indexOf('medico') >= 0) || k.indexOf('medicotratante') >= 0 || k === 'medico') {
          valToSet = h.medNombre;
        } else if (k.indexOf('hospital') >= 0 || k.indexOf('institucion') >= 0 || k.indexOf('clinica') >= 0) {
          valToSet = h.hospitalName;
        } else if (k === 'edad' || k.indexOf('edad') >= 0) {
          valToSet = h.edad;
        } else if (k === 'ocupacion') {
          valToSet = h.ocupacion;
        } else if (k === 'referidocual') {
          valToSet = h.refSi ? h.refRaw : '';
        } else if (k === 'relacionadocual') {
          valToSet = (h.relSi || h.relCual) ? h.relCual : '';
        } else if (k === 'sexom' || k.indexOf('masculino') >= 0) {
          valToSet = h.sexoM;
        } else if (k === 'sexof' || k.indexOf('femenino') >= 0) {
          valToSet = h.sexoF;
        } else if (k === 'sexo' || k === 'genero') {
          valToSet = h.sexo ? h.sexo.charAt(0).toUpperCase() : '';
        } else if (k === 'curp') {
          valToSet = h.curp;
        } else if (k.indexOf('poliza') >= 0 || k.indexOf('certificado') >= 0) {
          valToSet = h.poliza;
        } else if (k.indexOf('siniestro') >= 0) {
          valToSet = h.siniestro;
        } else if (k.indexOf('inciso') >= 0) {
          valToSet = h.inciso;
        } else if (k.indexOf('reporte') >= 0 || k.indexOf('folio') >= 0 || k.indexOf('expediente') >= 0) {
          valToSet = h.reporte || h.folio;
        } else if (k.indexOf('cie10') >= 0 || k === 'cie' || k.indexOf('codigocie') >= 0) {
          valToSet = h.cie;
        } else if (k.indexOf('cpt') >= 0 || k.indexOf('ctp4') >= 0) {
          valToSet = h.cpt;
        } else if (k === 'dxdia') {
          valToSet = h.dxDate[0];
        } else if (k === 'dxmes') {
          valToSet = h.dxDate[1];
        } else if (k === 'dxanio' || k === 'dxano') {
          valToSet = h.dxDate[2];
        } else if (k === 'txiniciodia') {
          valToSet = h.txDate[0];
        } else if (k === 'txiniciomes') {
          valToSet = h.txDate[1];
        } else if (k === 'txinicioanio' || k === 'txinicioano') {
          valToSet = h.txDate[2];
        } else if (k === 'iniciosintomasdia') {
          valToSet = h.ocu[0] || h.ing[0];
        } else if (k === 'iniciosintomasmes') {
          valToSet = h.ocu[1] || h.ing[1];
        } else if (k === 'iniciosintomasanio' || k === 'iniciosintomasano') {
          valToSet = h.ocu[2] || h.ing[2];
        } else if (k === 'incapacidadiniciodia') {
          valToSet = h.incIni[0];
        } else if (k === 'incapacidadiniciomes') {
          valToSet = h.incIni[1];
        } else if (k === 'incapacidadinicioanio') {
          valToSet = h.incIni[2];
        } else if (k === 'incapacidadterminodia') {
          valToSet = h.incTer[0];
        } else if (k === 'incapacidadterminomes') {
          valToSet = h.incTer[1];
        } else if (k === 'incapacidadterminoanio') {
          valToSet = h.incTer[2];
        } else if (k === 'terapiasiniciodia') {
          valToSet = h.terIni[0];
        } else if (k === 'terapiasiniciomes') {
          valToSet = h.terIni[1];
        } else if (k === 'terapiasinicioanio') {
          valToSet = h.terIni[2];
        } else if (k === 'hospingresodia') {
          valToSet = h.hospIngParts[0];
        } else if (k === 'hospingresomes') {
          valToSet = h.hospIngParts[1];
        } else if (k === 'hospingresoanio') {
          valToSet = h.hospIngParts[2];
        } else if (k === 'hospingresohora') {
          valToSet = h.hospIngHM[0];
        } else if (k === 'hospingresominutos') {
          valToSet = h.hospIngHM[1];
        } else if (k === 'hospegresodia') {
          valToSet = h.hospEgrParts[0];
        } else if (k === 'hospegresomes') {
          valToSet = h.hospEgrParts[1];
        } else if (k === 'hospegresoanio') {
          valToSet = h.hospEgrParts[2];
        } else if (k === 'hospegresohora') {
          valToSet = h.hospEgrHM[0];
        } else if (k === 'hospegresominutos') {
          valToSet = h.hospEgrHM[1];
        } else if (k.indexOf('diagnostico') >= 0 || k === 'dx') {
          valToSet = h.dx;
        } else if (k.indexOf('resumenmedico') >= 0 || k.indexOf('resumenclinico') >= 0) {
          valToSet = h.resolveHcKey('resumenMedico');
        } else if (k.indexOf('padecimiento') >= 0 || k.indexOf('sintoma') >= 0 || k.indexOf('cuadroclinico') >= 0 || k.indexOf('historiaclinica') >= 0) {
          valToSet = h.padecimiento;
        } else if (k.indexOf('motivo') >= 0 || k.indexOf('causa') >= 0) {
          valToSet = h.motivo || h.padecimiento;
        } else if (k.indexOf('tratamiento') >= 0 || k.indexOf('plan') >= 0 || k.indexOf('manejo') >= 0 || k.indexOf('procedimiento') >= 0) {
          valToSet = h.plan;
          if (k === 'tratamiento') fieldFontSize = 5.8;
        } else if (k.indexOf('estudio') >= 0 || k.indexOf('laboratorio') >= 0 || k.indexOf('gabinete') >= 0 || k.indexOf('auxiliar') >= 0) {
          valToSet = h.estudios;
          if (k === 'estudioslaboratoriogabinete') fieldFontSize = 6.5;
        } else if (k.indexOf('exploracion') >= 0 || k.indexOf('hallazgo') >= 0 || k.indexOf('habitus') >= 0) {
          valToSet = h.ef;
        } else if (k.indexOf('complicacion') >= 0) {
          valToSet = h.complicaciones;
        } else if (k.indexOf('pronostico') >= 0) {
          valToSet = h.pronostico;
        } else if (k.indexOf('alergia') >= 0) {
          valToSet = h.alergias;
        } else if (k.indexOf('patologico') >= 0 && k.indexOf('no') < 0) {
          valToSet = h.app;
        } else if (k.indexOf('nopatologico') >= 0) {
          valToSet = h.apnp;
        } else if (k.indexOf('heredo') >= 0 || k === 'ahf') {
          valToSet = h.ahf;
        } else if (k.indexOf('gineco') >= 0 || k === 'ago') {
          valToSet = h.go;
        } else if (k.indexOf('perinatal') >= 0) {
          valToSet = h.perinatales;
        } else if (k.indexOf('interrogatorio') >= 0 || k.indexOf('aparatos') >= 0) {
          valToSet = h.interrogatorio;
        } else if (k.indexOf('antecedente') >= 0) {
          valToSet = h.resolveHcKey('antecedentesResumen');
        } else if (k.indexOf('rfc') >= 0) {
          valToSet = h.medRfc;
        } else if (k.indexOf('cedula') >= 0 || k.indexOf('codigoprofesional') >= 0) {
          valToSet = h.medCedula;
        } else if (k.indexOf('especialidad') >= 0) {
          valToSet = h.medEsp;
        } else if (k.indexOf('celular') >= 0) {
          valToSet = h.medCel;
        } else if (k.indexOf('telefono') >= 0 || k === 'tel') {
          valToSet = k.indexOf('medico') >= 0 ? h.medTel : (h.medTel || h.tel);
        } else if (k.indexOf('direccion') >= 0 || k.indexOf('domicilio') >= 0 || k.indexOf('residencia') >= 0) {
          valToSet = h.dir || h.hospitalAddr;
        } else if (k.indexOf('correo') >= 0 || k.indexOf('email') >= 0) {
          valToSet = k.indexOf('medico') >= 0 ? h.medEmail : (h.correo || h.medEmail);
        } else if (k === 'signosvitales') {
          valToSet = h.signosVitalesStr;
        } else if (k === 'ta' || k === 'pa' || k.indexOf('presionarterial') >= 0 || k.indexOf('tensionarterial') >= 0) {
          valToSet = String(h.sv.pa || h.raw.pa || '');
        } else if (k === 'fc' || k.indexOf('frecuenciacardiaca') >= 0) {
          valToSet = String(h.sv.fc || h.raw.fc || '');
        } else if (k === 'fr' || k.indexOf('frecuenciarespiratoria') >= 0) {
          valToSet = String(h.sv.fr || h.raw.fr || '');
        } else if (k === 'temp' || k.indexOf('temperatura') >= 0) {
          valToSet = String(h.sv.temp || h.raw.temp || '');
        } else if (k === 'sato2' || k === 'spo2' || k.indexOf('saturacion') >= 0) {
          valToSet = String(h.sv.sato2 || h.raw.sato2 || '');
        } else if (k === 'peso') {
          valToSet = String(h.sv.peso || h.raw.peso || '');
        } else if (k === 'talla' || k === 'estatura') {
          valToSet = String(h.sv.talla || h.raw.talla || '');
        } else if (k === 'imc') {
          valToSet = String(h.sv.imc || h.raw.imc || '');
        } else if (k.indexOf('nacimientodd') >= 0 || k.indexOf('fnacdd') >= 0) {
          valToSet = h.nac[0];
        } else if (k.indexOf('nacimientomm') >= 0 || k.indexOf('fnacmm') >= 0) {
          valToSet = h.nac[1];
        } else if (k.indexOf('nacimientoyyyy') >= 0 || k.indexOf('nacimientoaa') >= 0 || k.indexOf('fnacyyyy') >= 0) {
          valToSet = h.nac[2];
        } else if (k.indexOf('nacimiento') >= 0 || k === 'fnac') {
          valToSet = h.nac[0] ? h.nac.join('/') : '';
        } else if (k.indexOf('lugaryfecha') >= 0) {
          valToSet = [h.hospitalAddr, h.fechaHoy].filter(Boolean).join(', ');
        } else if (k === 'dia' || k.indexOf('fechahoydd') >= 0) {
          valToSet = h.hoyDd;
        } else if (k === 'mes' || k.indexOf('fechahoymm') >= 0) {
          valToSet = h.hoyMm;
        } else if (k === 'ano' || k === 'anio' || k.indexOf('fechahoyyyyy') >= 0) {
          valToSet = h.hoyYyyy;
        } else if (k.indexOf('fecha') >= 0) {
          valToSet = h.fechaHoy;
        } else if (k.indexOf('firma') >= 0 && k.indexOf('paciente') < 0) {
          valToSet = h.medNombre;
        } else if (h.raw && h.raw[rawName] != null && String(h.raw[rawName]).trim()) {
          valToSet = String(h.raw[rawName]);
        } else if (h.raw && h.raw['aseg_dyn_' + k] != null && String(h.raw['aseg_dyn_' + k]).trim()) {
          valToSet = String(h.raw['aseg_dyn_' + k]);
        }

        if (applyValueToPdfField(f, valToSet, fieldFontSize)) {
          filledCount++;
        }
      }

      try {
        if (typeof form.updateFieldAppearances === 'function') form.updateFieldAppearances();
      } catch (eApp) {}
    }

    // Si la plantilla no existía o no contenía campos interactivos ni coordenadas, anexar hoja oficial de Informe Médico 1:1 con estándar clínico oficial
    if (filledCount === 0) {
      var page = pdfDoc.addPage([612, 792]);
      var fontBold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);
      var fontReg = await pdfDoc.embedFont(StandardFonts.Helvetica);
      var brandBlue = rgb(31 / 255, 78 / 255, 121 / 255);
      var dark = rgb(15 / 255, 23 / 255, 42 / 255);
      var muted = rgb(100 / 255, 116 / 255, 139 / 255);
      var lightBg = rgb(246 / 255, 249 / 255, 252 / 255);
      var borderLine = rgb(203 / 255, 213 / 255, 225 / 255);

      var asegTitle = (asegObj && (asegObj.nombre || asegObj.alias)) || h.aseg.nombre || 'ASEGURADORA';
      
      // Encabezado oficial centrado
      page.drawRectangle({ x: 36, y: 720, width: 540, height: 2, color: brandBlue });
      var titleText = 'INFORME MÉDICO · ' + String(asegTitle).toUpperCase();
      page.drawText(safeWinAnsi(titleText).slice(0, 60), {
        x: 36, y: 734, size: 13, font: fontBold, color: brandBlue
      });
      var defaultHospPdfName = (typeof global.getAcheClinicContext === 'function' && global.getAcheClinicContext().isFlagship) ? 'MediSwift Clinical Platform' : '';
      var subText = String(h.hospitalName || defaultHospPdfName).toUpperCase() + (h.brandTagline ? (' — ' + h.brandTagline) : '');
      page.drawText(safeWinAnsi(subText).slice(0, 85), {
        x: 36, y: 708, size: 8.5, font: fontReg, color: muted
      });

      // Barra 1: IDENTIFICACIÓN DEL PACIENTE
      page.drawRectangle({ x: 36, y: 684, width: 540, height: 18, color: brandBlue });
      page.drawText('IDENTIFICACIÓN DEL PACIENTE', {
        x: 42, y: 689, size: 8.5, font: fontBold, color: rgb(1, 1, 1)
      });

      // Cuadrícula de datos del paciente
      page.drawRectangle({ x: 36, y: 618, width: 540, height: 66, color: lightBg, borderColor: brandBlue, borderWidth: 1 });
      
      // Fila 1: Apellidos y Nombres
      page.drawText('PACIENTE:', { x: 44, y: 668, size: 8, font: fontBold, color: brandBlue });
      page.drawText(safeWinAnsi(h.nombreCompleto || '—').slice(0, 60), { x: 95, y: 668, size: 9, font: fontBold, color: dark });

      page.drawText('ASEGURADORA:', { x: 360, y: 668, size: 8, font: fontBold, color: brandBlue });
      page.drawText(safeWinAnsi(String(asegTitle)).slice(0, 25), { x: 440, y: 668, size: 9, font: fontBold, color: brandBlue });

      // Fila 2: Folio, Fecha, Edad, Sexo, Cama
      page.drawText('FOLIO:', { x: 44, y: 648, size: 7.5, font: fontBold, color: muted });
      page.drawText(safeWinAnsi(h.folio || '—').slice(0, 20), { x: 80, y: 648, size: 8.5, font: fontReg, color: dark });

      page.drawText('FECHA:', { x: 160, y: 648, size: 7.5, font: fontBold, color: muted });
      page.drawText(safeWinAnsi(h.fechaHoy || '—'), { x: 200, y: 648, size: 8.5, font: fontReg, color: dark });

      page.drawText('EDAD:', { x: 290, y: 648, size: 7.5, font: fontBold, color: muted });
      var edadFmt = h.edad ? (global.AcheClinicalFormat && typeof global.AcheClinicalFormat.formatAgeYears === 'function' ? global.AcheClinicalFormat.formatAgeYears(h.edad) : (h.edad + ' años')) : '—';
      page.drawText(safeWinAnsi(edadFmt), { x: 325, y: 648, size: 8.5, font: fontReg, color: dark });

      page.drawText('SEXO:', { x: 400, y: 648, size: 7.5, font: fontBold, color: muted });
      page.drawText(safeWinAnsi(h.sexo || '—'), { x: 435, y: 648, size: 8.5, font: fontReg, color: dark });

      page.drawText('UBICACIÓN:', { x: 480, y: 648, size: 7.5, font: fontBold, color: muted });
      page.drawText(safeWinAnsi(h.cama || 'Ambulatorio').slice(0, 15), { x: 535, y: 648, size: 8.5, font: fontReg, color: dark });

      // Fila 3: Póliza / Siniestro
      page.drawText('PÓLIZA:', { x: 44, y: 628, size: 7.5, font: fontBold, color: muted });
      page.drawText(safeWinAnsi(h.poliza || '—').slice(0, 30), { x: 85, y: 628, size: 8.5, font: fontReg, color: dark });

      page.drawText('SINIESTRO:', { x: 260, y: 628, size: 7.5, font: fontBold, color: muted });
      page.drawText(safeWinAnsi(h.siniestro || '—').slice(0, 30), { x: 315, y: 628, size: 8.5, font: fontReg, color: dark });

      var y = 598;
      function drawClinicalSection(title, content) {
        if (y < 120) return;
        page.drawRectangle({ x: 36, y: y, width: 540, height: 16, color: brandBlue });
        page.drawText(safeWinAnsi(title), { x: 42, y: y + 4, size: 8.5, font: fontBold, color: rgb(1, 1, 1) });
        y -= 6;
        var cleanContent = safeWinAnsi(String(content || '—').replace(/\s+/g, ' ').trim());
        var lines = cleanContent.match(/.{1,94}(\s|$)/g) || [cleanContent];
        var boxHeight = Math.max(22, Math.min(lines.length, 6) * 13 + 8);
        y -= boxHeight;
        page.drawRectangle({ x: 36, y: y, width: 540, height: boxHeight, color: rgb(1, 1, 1), borderColor: brandBlue, borderWidth: 0.6 });
        for (var c = 0; c < Math.min(lines.length, 6); c++) {
          page.drawText(lines[c].trim(), { x: 44, y: y + boxHeight - 14 - (c * 12.5), size: 8.5, font: fontReg, color: dark });
        }
        y -= 10;
      }

      var padCompleto = [h.motivo ? ('Motivo: ' + h.motivo) : '', h.padecimiento].filter(Boolean).join('. ');
      drawClinicalSection('RESUMEN DEL CUADRO CLÍNICO Y ANTECEDENTES', padCompleto || 'Sin datos de padecimiento');
      
      var efYLabs = [h.ef ? ('Exploración física: ' + h.ef) : '', h.estudios ? ('Estudios complementarios: ' + h.estudios) : ''].filter(Boolean).join('. ');
      if (efYLabs) {
        drawClinicalSection('EXPLORACIÓN FÍSICA Y ESTUDIOS', efYLabs);
      }

      var dxCompleto = [h.dx, h.cie ? ('(CIE-10: ' + h.cie + ')') : ''].filter(Boolean).join(' ');
      drawClinicalSection('DIAGNÓSTICO(S) CLÍNICO(S)', dxCompleto || 'Diagnóstico en estudio');

      var planCompleto = [h.plan ? ('Plan: ' + h.plan) : '', h.pronostico ? ('Pronóstico: ' + h.pronostico) : ''].filter(Boolean).join('. ');
      if (planCompleto) {
        drawClinicalSection('TRATAMIENTO, INDICACIONES Y PRONÓSTICO', planCompleto);
      }

      // Bloque de firma (solo si hay nombre de médico tratante)
      if (h.medNombre && String(h.medNombre).trim()) {
        var signY = Math.max(76, y - 10);
        page.drawRectangle({ x: 176, y: signY, width: 260, height: 1.2, color: brandBlue });
        page.drawText(safeWinAnsi(h.medNombre).slice(0, 50), { x: 180, y: signY - 12, size: 9.5, font: fontBold, color: dark });
        if (h.medCedula) {
          page.drawText(safeWinAnsi('Cédula Profesional: ' + h.medCedula), { x: 180, y: signY - 23, size: 8, font: fontReg, color: dark });
        }
        if (h.medEsp) {
          page.drawText(safeWinAnsi(h.medEsp).slice(0, 45), { x: 180, y: signY - 33, size: 7.5, font: fontReg, color: muted });
        }
      }

      // Pie de página oficial
      page.drawRectangle({ x: 36, y: 38, width: 540, height: 1.2, color: brandBlue });
      page.drawText(safeWinAnsi(String(h.hospitalName || defaultHospPdfName).toUpperCase()).slice(0, 60), {
        x: 36, y: 26, size: 8, font: fontBold, color: brandBlue
      });
      var cleanAddrFooter = String(h.hospitalAddr || '').replace(/^(?:direcci[oó]n|domicilio)\s*:\s*/i, '').trim();
      var phoneFooter = h.hospitalPhone ? (/^tel\.?\b/i.test(h.hospitalPhone) ? h.hospitalPhone : ('Tel. ' + h.hospitalPhone)) : '';
      var contactFooter = [phoneFooter, cleanAddrFooter].filter(Boolean).join(' · ');
      if (contactFooter) {
        page.drawText(safeWinAnsi(contactFooter).slice(0, 85), { x: 36, y: 15, size: 7, font: fontReg, color: muted });
      }
    }

    return await pdfDoc.save({ updateFieldAppearances: true });
  }

  global.fillUniversalInsurerPdf = fillUniversalInsurerPdf;
  global.resolveHcKeyForExport = function (hcKey, data, asegObj) {
    return buildExportValueHelpers(data || {}, asegObj || null).resolveHcKey(hcKey);
  };
})(typeof window !== 'undefined' ? window : globalThis);
