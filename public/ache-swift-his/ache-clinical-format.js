/**
 * Ache-Swift & MediSwift · Estándar Unificado de Formatos Clínicos Oficiales
 * Fuente única para encabezados centrados de 3 columnas, tabla 3+6 de paciente,
 * cuadrícula 4x2 de signos vitales, higiene de campos, firmas centradas y pie Tel.-primero.
 * Emite atributos canónicos `data-fk` y `data-block` para edición post-llenado (NOM-004 / NOM-024).
 */
(function (global) {
  'use strict';

  var DEFAULT_ACCENT = '#1F4E79';

  var INSURER_OR_JUNK_RE = /^(qualitas|qu[aá]litas|chubb|gnp|axa|mapfre|metlife|allianz|banorte|inbursa|pemex|imss|issste|issstecali|seguros?\s*monterrey|monterrey|bupa|panamerican|zurich|hdi|sura|aba|general\s*de\s*seguros|afirme|atlas|latino|particular|consulta[_\s-]*(privada|externa)|privad[ao]|convenio|aseguradora|ningun[ao]?|otro|urgencias|n\/?a|na|pendiente|sin\s*folio|undefined|null|[-—]+)$/i;
  var INSURER_PREFIX_RE = /^(seguros?\s+.+|aseguradora\s+.+|mutualidad\s+.+)$/i;
  var PLACEHOLDER_DOC_RE = /^(m[eé]dico\s*(tratante|solicitante)?|dr\.?\s*m[eé]dico\s*tratante|q\.?f\.?b\.?\s*responsable(\s*de\s*laboratorio)?|responsable\s*de\s*laboratorio(\s*cl[ií]nico)?|m[eé]dico\s*radi[oó]logo(\s*certificado)?|n\/?a|[-—]+)$/i;
  var PLACEHOLDER_ESP_RE = /^(m[eé]dico\s*(tratante|solicitante)|n\/?a|[-—]+)$/i;
  var PLACEHOLDER_CEDULA_RE = /^(en\s*tr[aá]mite|pendiente|sin\s*c[eé]dula|n\/?a|[-—]+|0+)$/i;

  function esc(v) {
    return String(v == null ? '' : v).replace(/[&<>"']/g, function (c) {
      return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c];
    });
  }

  function trimOrEmpty(v) {
    return String(v == null ? '' : v).trim();
  }

  function dashIfEmpty(v) {
    var t = trimOrEmpty(v);
    return t || '—';
  }

  /**
   * Sanitiza el FOLIO mostrado en documentos clínicos impresos/previsualizados.
   * Rechaza nombres de aseguradoras/modalidades, timestamps ISO, IDs aleatorios de Firestore y timestamps epoch.
   * No afecta el selector [name="expediente"] ni el llenado universal de PDFs de aseguradoras.
   */
  function resolveCleanFolio(rawFolio, candidates) {
    var pool = [];
    var excludeMap = {};

    function addExclude(val) {
      var t = trimOrEmpty(val).toLowerCase();
      if (t) excludeMap[t] = true;
    }

    if (Array.isArray(rawFolio)) {
      pool = pool.concat(rawFolio);
    } else if (rawFolio && typeof rawFolio === 'object') {
      addExclude(rawFolio.aseguradora);
      addExclude(rawFolio.modalidad);
      addExclude(rawFolio.convenio);
      addExclude(rawFolio.tipoAtencion);
      pool.push(
        rawFolio.folioNumero,
        rawFolio.folio,
        rawFolio.folioClinico,
        rawFolio.numeroExpediente,
        rawFolio.expedienteNumero,
        rawFolio.noExpediente,
        rawFolio._clinical_folio,
        rawFolio.hc_folio
      );
    } else {
      pool.push(rawFolio);
    }

    if (Array.isArray(candidates)) {
      candidates.forEach(function (c) {
        if (Array.isArray(c)) pool = pool.concat(c);
        else if (c != null) pool.push(c);
      });
    } else if (candidates && typeof candidates === 'object') {
      addExclude(candidates.aseguradora);
      addExclude(candidates.modalidad);
      if (Array.isArray(candidates.exclude)) candidates.exclude.forEach(addExclude);
      if (Array.isArray(candidates.candidates)) pool = pool.concat(candidates.candidates);
    }

    for (var i = 0; i < pool.length; i++) {
      if (Array.isArray(pool[i])) continue;
      var s = trimOrEmpty(pool[i]);
      if (!s) continue;
      if (excludeMap[s.toLowerCase()]) continue;
      if (INSURER_OR_JUNK_RE.test(s)) continue;
      if (INSURER_PREFIX_RE.test(s)) continue;
      if (/^\d{4}-\d{2}-\d{2}(?:[T\s].*)?$/i.test(s)) continue;
      if (/^1[5-9]\d{11,}$/.test(s)) continue; // epoch ms timestamp (Date.now)
      if (/^[A-Za-z0-9_-]{20,}$/.test(s) && !/^(EXP|HC|MSW|FOL)-/i.test(s)) continue; // Firestore random doc ID
      return s;
    }
    return '—';
  }

  function splitPatientName(patient) {
    var p = patient && typeof patient === 'object' ? patient : {};
    var ap = trimOrEmpty(p.apellido_paterno || p.apellidoPaterno || p.paterno);
    var am = trimOrEmpty(p.apellido_materno || p.apellidoMaterno || p.materno);
    var nom = trimOrEmpty(
      p.nombres ||
      [p.primerNombre, p.segundoNombre].filter(Boolean).join(' ')
    );

    if (ap || am || nom) {
      return {
        apellidoPaterno: ap || '—',
        apellidoMaterno: am || '—',
        nombres: nom || '—'
      };
    }

    var full = trimOrEmpty(p.nombreCompleto || p.nombre || p.name);
    if (!full) {
      return { apellidoPaterno: '—', apellidoMaterno: '—', nombres: '—' };
    }
    var parts = full.split(/\s+/).filter(Boolean);
    if (parts.length === 1) {
      return { apellidoPaterno: '—', apellidoMaterno: '—', nombres: parts[0] };
    }
    if (parts.length === 2) {
      return { apellidoPaterno: parts[1], apellidoMaterno: '—', nombres: parts[0] };
    }
    if (parts.length === 3) {
      return { apellidoPaterno: parts[1], apellidoMaterno: parts[2], nombres: parts[0] };
    }
    return {
      apellidoPaterno: parts[parts.length - 2],
      apellidoMaterno: parts[parts.length - 1],
      nombres: parts.slice(0, parts.length - 2).join(' ')
    };
  }

  /**
   * Formatea una fecha estrictamente como YYYY-MM-DD (sin envolver timestamps ISO).
   */
  function formatDateYYYYMMDD(rawDate, fallbackTimestamp) {
    var candidates = [rawDate, fallbackTimestamp];
    for (var i = 0; i < candidates.length; i++) {
      var val = candidates[i];
      if (val == null || val === '') continue;
      if (typeof val === 'number' && isFinite(val) && val > 100000000000) {
        var dn = new Date(val);
        if (!isNaN(dn.getTime())) {
          return dn.getFullYear() + '-' + String(dn.getMonth() + 1).padStart(2, '0') + '-' + String(dn.getDate()).padStart(2, '0');
        }
      }
      var s = trimOrEmpty(val);
      if (!s || /^[-—]+$/.test(s)) continue;
      if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s;
      var dmy = s.match(/^(\d{2})[\/\-](\d{2})[\/\-](\d{4})$/);
      if (dmy) return dmy[3] + '-' + dmy[2] + '-' + dmy[1];
      var parsed = new Date(s);
      if (!isNaN(parsed.getTime())) {
        return parsed.getFullYear() + '-' + String(parsed.getMonth() + 1).padStart(2, '0') + '-' + String(parsed.getDate()).padStart(2, '0');
      }
      var ymdPrefix = s.match(/^(\d{4}-\d{2}-\d{2})/);
      if (ymdPrefix) return ymdPrefix[1];
    }
    return '—';
  }

  /**
   * Formatea la fecha estrictamente en 8 dígitos DDMMAAAA para autonombrado de archivos.
   * Ej. 2026-11-26 -> 26112026
   */
  function formatDDMMAAAA(rawDate) {
    if (rawDate == null || rawDate === '') {
      var now = new Date();
      return String(now.getDate()).padStart(2, '0') + String(now.getMonth() + 1).padStart(2, '0') + String(now.getFullYear());
    }
    if (typeof rawDate === 'number' && isFinite(rawDate) && rawDate > 100000000000) {
      var dt = new Date(rawDate);
      if (!isNaN(dt.getTime())) {
        return String(dt.getDate()).padStart(2, '0') + String(dt.getMonth() + 1).padStart(2, '0') + String(dt.getFullYear());
      }
    }
    var s = trimOrEmpty(rawDate);
    if (!s || /^[-—]+$/.test(s)) {
      var now2 = new Date();
      return String(now2.getDate()).padStart(2, '0') + String(now2.getMonth() + 1).padStart(2, '0') + String(now2.getFullYear());
    }
    if (/^\d{8}$/.test(s)) return s;
    var ymd = s.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})/);
    if (ymd) {
      return String(ymd[3]).padStart(2, '0') + String(ymd[2]).padStart(2, '0') + ymd[1];
    }
    var dmy = s.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{4})/);
    if (dmy) {
      return String(dmy[1]).padStart(2, '0') + String(dmy[2]).padStart(2, '0') + dmy[3];
    }
    var parsed = new Date(s);
    if (!isNaN(parsed.getTime())) {
      return String(parsed.getDate()).padStart(2, '0') + String(parsed.getMonth() + 1).padStart(2, '0') + String(parsed.getFullYear());
    }
    var nowDef = new Date();
    return String(nowDef.getDate()).padStart(2, '0') + String(nowDef.getMonth() + 1).padStart(2, '0') + String(nowDef.getFullYear());
  }

  /**
   * Sanitiza un fragmento de nombre de archivo conservando acentos y ñ (NOM / Windows seguro).
   * Elimina caracteres inválidos en sistemas de archivos: \ / : * ? " < > |
   */
  function sanitizeFileNamePart(str, fallback) {
    if (str == null) return fallback || '';
    var s = String(str).trim().replace(/\s+/g, '_');
    s = s.replace(/[/\\?%*:|"<>]/g, '');
    s = s.replace(/[^a-zA-Z0-9_áéíóúÁÉÍÓÚñÑüÜ-]/g, '');
    s = s.replace(/_+/g, '_').replace(/^_|_$/g, '');
    return s || fallback || '';
  }

  /**
   * Resuelve el prefijo abreviado normativo según el tipo de documento y subespecialidad.
   */
  function resolveDocTypePrefix(docType, subType) {
    var dt = String(docType || '').toLowerCase().trim();
    var sub = String(subType || '').toLowerCase().trim();

    // Interconsulta
    if (dt === 'interconsulta' || dt === 'sol_interconsulta' || dt === 'interconsulta_medica' || dt.indexOf('interconsulta') !== -1) {
      if (/trauma|ortop|t[ye]o/i.test(sub)) return 'IC-TyO';
      if (/cirug|qu[ií]r/i.test(sub)) return 'IC-Cirugia';
      if (/radio|imagen|gabinete/i.test(sub)) return 'IC-Radiologia';
      if (/uro/i.test(sub)) return 'IC-Urologia';
      if (/gine|obst/i.test(sub)) return 'IC-Gineco';
      if (/oftal/i.test(sub)) return 'IC-Oftalmologia';
      if (/interna/i.test(sub)) return 'IC-MedInterna';
      if (/cardio/i.test(sub)) return 'IC-Cardiologia';
      if (/pediat/i.test(sub)) return 'IC-Pediatria';
      if (/neuro/i.test(sub)) return 'IC-Neurologia';
      if (/urgenc|intensiv|uci|uti/i.test(sub)) return 'IC-Urgencias';
      if (/otorrino|orl/i.test(sub)) return 'IC-ORL';
      if (/anest/i.test(sub)) return 'IC-Anestesia';
      if (sub) {
        var cleanSub = sanitizeFileNamePart(sub).slice(0, 15);
        if (cleanSub) return 'IC-' + cleanSub;
      }
      return 'IC';
    }

    // Historia Clínica
    if (dt === 'hc_ped' || dt === 'nota_hc_ped' || dt === 'historia_clinica_pediatrica' || dt.indexOf('pediat') !== -1) return 'HC-Ped';
    if (dt === 'hc_rn' || dt === 'nota_hc_rn' || dt === 'historia_clinica_rn' || dt.indexOf('recien_nacido') !== -1 || dt === 'rn') return 'HC-RN';
    if (dt === 'hc' || dt === 'nota_hc' || dt === 'historia_clinica' || dt === 'historia_clinica_general' || dt.indexOf('historia') !== -1) return 'HC';

    // Nota de Evolución
    if (dt === 'evol' || dt === 'ne' || dt === 'nota_evolucion' || dt === 'nota_evol' || dt.indexOf('evol') !== -1) return 'NE';

    // Receta Médica
    if (dt === 'receta' || dt === 'rx' || dt === 'nota_receta' || dt === 'receta_medica' || dt.indexOf('receta') !== -1) return 'Rx';

    // Resumen Médico
    if (dt === 'resumen' || dt === 'rm' || dt === 'nota_resumen' || dt === 'resumen_medico' || dt === 'resumen_clinico' || dt.indexOf('resumen') !== -1) return 'RM';

    // Laboratorio
    if (dt === 'sol_lab' || dt === 'solicitud_laboratorio') return 'Sol-Lab';
    if (dt === 'lab' || dt === 'resultado_laboratorio' || dt === 'reporte_laboratorio' || dt.indexOf('laboratorio') !== -1) return 'Lab';

    // Imagenología
    if (dt === 'sol_imagen' || dt === 'sol_img' || dt === 'solicitud_imagenologia') return 'Sol-Img';
    if (dt === 'imagen' || dt === 'img' || dt === 'interpretacion_imagenologia' || dt.indexOf('imagen') !== -1) return 'Img';

    // Consentimiento Informado
    if (dt === 'consent' || dt === 'ci' || dt === 'consentimiento' || dt === 'sol_consentimiento' || dt === 'consentimiento_informado' || dt.indexOf('consent') !== -1) return 'CI';

    // Formatos Hospitalarios Canónicos
    if (dt === 'nota_ingreso' || dt === 'ingreso' || dt.indexOf('ingreso') !== -1) return 'Ing';
    if (dt === 'nota_egreso' || dt === 'egreso' || dt.indexOf('egreso') !== -1 || dt.indexOf('alta') !== -1) return 'Egr';
    if (dt === 'nota_quirurgica' || dt === 'quirurgica' || dt.indexOf('quirurg') !== -1 || dt === 'qx') return 'Qx';
    if (dt === 'sol_indicaciones' || dt === 'indicaciones' || dt.indexOf('indicaciones') !== -1) return 'Ind';
    if (dt === 'sol_enfermeria' || dt === 'enfermeria' || dt.indexOf('enfermer') !== -1) return 'Enf';
    if (dt === 'nota_triage' || dt === 'triage') return 'Triage';

    // Finanzas
    if (dt === 'estado_cuenta' || dt.indexOf('cuenta') !== -1) return 'EdoCuenta';
    if (dt === 'recibo_cobro' || dt === 'recibo' || dt.indexOf('recibo') !== -1) return 'Recibo';

    // Informes de Aseguradora
    if (dt === 'informe' || dt === 'inf' || dt === 'informe_aseguradora' || dt.indexOf('informe') !== -1) return 'Inf';

    // Paquete
    if (dt === 'paquete' || dt.indexOf('paquete') !== -1) return 'Paquete';

    var cleanFallback = sanitizeFileNamePart(docType).slice(0, 10);
    return cleanFallback || 'Doc';
  }

  function isParticularInsurerValue(raw) {
    var s = trimOrEmpty(raw);
    if (!s) return true;
    return /^(consulta[_\s-]*(privada|externa)|particular|privad[ao]|sin[_\s-]*aseguradora|ningun[ao]?|n\/?a|[-—]+)$/i.test(s);
  }

  function normalizeInsurerLookup(raw) {
    return String(raw == null ? '' : raw)
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[_/-]+/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
  }

  function readInsurerCatalogSafe() {
    try {
      if (typeof global.getAseguradorasList === 'function') {
        var fromFn = global.getAseguradorasList();
        if (Array.isArray(fromFn) && fromFn.length) return fromFn;
      }
    } catch (e) {}
    try {
      if (typeof localStorage !== 'undefined') {
        var rawCat = localStorage.getItem('hc_aseguradoras_cat');
        if (rawCat) {
          var parsed = JSON.parse(rawCat);
          if (Array.isArray(parsed) && parsed.length) return parsed;
        }
      }
    } catch (e2) {}
    return [];
  }

  function resolveInsurerDisplayName(rawVal) {
    var raw = trimOrEmpty(rawVal);
    if (!raw) return '';
    var list = readInsurerCatalogSafe();
    if (list.length) {
      var low = raw.toLowerCase();
      var byId = list.find(function (a) {
        return a && a.id && String(a.id).toLowerCase() === low;
      });
      if (byId) return trimOrEmpty(byId.alias || byId.nombre || byId.id) || raw;

      var norm = normalizeInsurerLookup(raw);
      if (norm) {
        var byNorm = list.find(function (a) {
          if (!a) return false;
          if (normalizeInsurerLookup(a.id) === norm) return true;
          if (normalizeInsurerLookup(a.alias) === norm) return true;
          if (normalizeInsurerLookup(a.nombre) === norm) return true;
          if (Array.isArray(a.previousAliases)) {
            return a.previousAliases.some(function (pa) {
              return normalizeInsurerLookup(pa) === norm;
            });
          }
          return false;
        });
        if (byNorm) return trimOrEmpty(byNorm.alias || byNorm.nombre || byNorm.id) || raw;

        if (norm === 'qu litas' || norm === 'qualitas seguros' || norm === 'qualitas salud' || norm === 'aseg qualitas salud') {
          var q = list.find(function (a) { return a && a.id === 'qualitas'; });
          if (q) return trimOrEmpty(q.alias || q.nombre || q.id);
        }
        if (norm === 'pemex' || norm === 'pemex amhi' || norm === 'aseg pemex 8076' || norm === 'aseg pemex 6063') {
          var pm = list.find(function (a) {
            return a && (a.id === 'aseg_pemex_6063' || normalizeInsurerLookup(a.alias || a.nombre).indexOf('pemex') !== -1);
          });
          if (pm) return trimOrEmpty(pm.alias || pm.nombre || pm.id);
        }
        if (norm === 'chubb siam' || norm === 'aseg chubb siam 3975') {
          var cs = list.find(function (a) {
            return a && (a.id === 'aseg_chubb_siam_3975' || normalizeInsurerLookup(a.alias || a.nombre).indexOf('siam') !== -1);
          });
          if (cs) return trimOrEmpty(cs.alias || cs.nombre || cs.id);
        }
      }
    }
    if (isParticularInsurerValue(raw)) return 'Particular';
    return raw;
  }

  function resolveInsurerForFileName(opts) {
    opts = opts || {};
    var d = opts.data && typeof opts.data === 'object' ? opts.data : null;
    var p = opts.patient && typeof opts.patient === 'object' ? opts.patient : null;

    var candidates = [
      opts.aseguradora,
      opts.expediente,
      opts.insurer,
      d && d.expediente,
      d && d.aseguradora,
      d && d.seguro,
      p && p.historiaClinicaNom004 && p.historiaClinicaNom004.acheSwiftData && p.historiaClinicaNom004.acheSwiftData.expediente,
      p && p.acheSwift && p.acheSwift.data && p.acheSwift.data.expediente,
      p && p.aseguradora,
      p && p.expediente
    ];

    if (typeof global.resolveActiveInsurerValue === 'function') {
      try {
        var ctxVal = global.resolveActiveInsurerValue({ data: d, patient: p });
        if (ctxVal) candidates.push(ctxVal);
      } catch (eCtx) {}
    }

    var nonEmpty = [];
    for (var i = 0; i < candidates.length; i++) {
      var s = trimOrEmpty(candidates[i]);
      if (s && !/^[-—]+$/.test(s)) nonEmpty.push(s);
    }

    if (!nonEmpty.length) {
      return resolveInsurerDisplayName('particular') || 'Particular';
    }

    var first = nonEmpty[0];
    if (!isParticularInsurerValue(first)) {
      return resolveInsurerDisplayName(first);
    }

    if (opts.explicitParticular !== true) {
      for (var j = 1; j < nonEmpty.length; j++) {
        if (!isParticularInsurerValue(nonEmpty[j])) {
          return resolveInsurerDisplayName(nonEmpty[j]);
        }
      }
    }

    return resolveInsurerDisplayName('particular') || 'Particular';
  }

  /**
   * Construye el nombre estandarizado para guardado y exportación de documentos:
   * [tipo]_[aseguradora]_[nombre_completo]_[fecha_atencion]
   * Ej. IC-TyO_Qualitas_Juan_Carlos_Pérez_Rodríguez_26112026.pdf
   */
  function buildClinicalFileName(opts) {
    opts = opts || {};
    var prefix = resolveDocTypePrefix(opts.docType, opts.subType || opts.service || opts.servicio);

    var rawAseg = resolveInsurerForFileName(opts);
    var cleanAseg = sanitizeFileNamePart(rawAseg, 'Particular');

    var p = opts.patient || {};
    var rawNom = opts.patientNombre || opts.patientName || opts.nombre || opts.paciente || p.nombre || [p.apellido_paterno || p.apellidoPaterno, p.apellido_materno || p.apellidoMaterno, p.nombres || p.nombre].filter(Boolean).join(' ') || 'Paciente';
    var cleanNom = sanitizeFileNamePart(rawNom, 'Paciente');

    var rawFecha = opts.fecha || opts.fechaAtencion || (opts.patientMeta && opts.patientMeta.fecha) || p.fecha || p.fechaIngreso || opts.createdAt || '';
    var cleanFecha = formatDDMMAAAA(rawFecha);

    var base = prefix + '_' + cleanAseg + '_' + cleanNom + '_' + cleanFecha;
    if (opts.extension) {
      return base + '.' + String(opts.extension).replace(/^\./, '');
    }
    return base;
  }

  function buildClinicalDocTitle(opts) {
    opts = opts || {};
    var copy = Object.assign({}, opts);
    copy.extension = '';
    return buildClinicalFileName(copy);
  }

  /**
   * Formatea la hora estrictamente en formato 24 horas "HH:mm" [00:00 - 23:59].
   */
  function formatHour24(rawTime, rawIsoFallback) {
    function pad2(n) { return String(n).padStart(2, '0'); }
    var pool = [rawTime, rawIsoFallback];
    for (var i = 0; i < pool.length; i++) {
      var val = pool[i];
      if (val == null || val === '') continue;
      if (typeof val === 'number' && isFinite(val) && val > 100000000000) {
        var dn = new Date(val);
        if (!isNaN(dn.getTime())) return pad2(dn.getHours()) + ':' + pad2(dn.getMinutes());
      }
      var s = trimOrEmpty(val);
      if (!s || /^[-—]+$/.test(s)) continue;
      var m24 = s.match(/^([01]\d|2[0-3]):([0-5]\d)(?::[0-5]\d)?$/);
      if (m24) return m24[1] + ':' + m24[2];
      var mAmPm = s.match(/^(\d{1,2}):(\d{2})\s*(a\.?\s*m\.?|p\.?\s*m\.?)$/i);
      if (mAmPm) {
        var hh = parseInt(mAmPm[1], 10);
        var mm = parseInt(mAmPm[2], 10);
        var isPm = /^p/i.test(mAmPm[3]);
        if (hh === 12) hh = isPm ? 12 : 0;
        else if (isPm) hh += 12;
        return pad2(hh) + ':' + pad2(mm);
      }
      if (/^\d{4}-\d{2}-\d{2}[T\s]\d{2}:\d{2}/.test(s)) {
        var isoD = new Date(s);
        if (!isNaN(isoD.getTime())) return pad2(isoD.getHours()) + ':' + pad2(isoD.getMinutes());
      }
    }
    var now = new Date();
    return pad2(now.getHours()) + ':' + pad2(now.getMinutes());
  }

  /**
   * Formatea la hora estrictamente en 12h "hh:mm a.m." / "hh:mm p.m." o "—" si no existe hora real.
   */
  function formatHourAmPm(rawTime, rawIsoFallback) {
    function fromHM(h24, min) {
      if (isNaN(h24) || isNaN(min) || h24 < 0 || h24 > 23 || min < 0 || min > 59) return '';
      var suffix = h24 >= 12 ? 'p.m.' : 'a.m.';
      var h12 = h24 % 12;
      if (h12 === 0) h12 = 12;
      return String(h12).padStart(2, '0') + ':' + String(min).padStart(2, '0') + ' ' + suffix;
    }

    var pool = [rawTime, rawIsoFallback];
    for (var i = 0; i < pool.length; i++) {
      var val = pool[i];
      if (val == null || val === '') continue;
      if (typeof val === 'number' && isFinite(val) && val > 100000000000) {
        var dn = new Date(val);
        if (!isNaN(dn.getTime())) return fromHM(dn.getHours(), dn.getMinutes());
      }
      var s = trimOrEmpty(val);
      if (!s || /^[-—]+$/.test(s)) continue;
      var ampm = s.match(/^(\d{1,2}):(\d{2})\s*(a\.?\s*m\.?|p\.?\s*m\.?)$/i);
      if (ampm) {
        var hh = parseInt(ampm[1], 10);
        var mm = parseInt(ampm[2], 10);
        var isPm = /^p/i.test(ampm[3]);
        if (hh >= 1 && hh <= 12 && mm >= 0 && mm <= 59) {
          return String(hh).padStart(2, '0') + ':' + String(mm).padStart(2, '0') + ' ' + (isPm ? 'p.m.' : 'a.m.');
        }
      }
      if (/^\d{4}-\d{2}-\d{2}[T\s]\d{2}:\d{2}/.test(s)) {
        if (/[zZ]|[+-]\d{2}:?\d{2}$/.test(s)) {
          var isoD = new Date(s);
          if (!isNaN(isoD.getTime())) return fromHM(isoD.getHours(), isoD.getMinutes());
        } else {
          var locMatch = s.match(/(\d{2}):(\d{2})/);
          if (locMatch) return fromHM(parseInt(locMatch[1], 10), parseInt(locMatch[2], 10));
        }
      }
      var hm = s.match(/^(\d{1,2}):(\d{2})(?::\d{2})?$/);
      if (hm) {
        var out = fromHM(parseInt(hm[1], 10), parseInt(hm[2], 10));
        if (out) return out;
      }
    }
    return '—';
  }

  function formatAgeYears(rawAge) {
    var s = trimOrEmpty(rawAge);
    if (!s || /^[-—]+$/.test(s) || /^[-—]\s*años?$/i.test(s) || /^n\/?a$/i.test(s)) return '—';
    var numMatch = s.match(/^(\d+(?:\.\d+)?)\s*(?:a[ñn]os?)?$/i);
    if (numMatch) {
      var n = Number(numMatch[1]);
      return n === 1 ? '1 año' : (numMatch[1] + ' años');
    }
    s = s.replace(/\s*(?:a[ñn]os?\s*)+$/i, '').trim();
    if (/^\d+(\.\d+)?$/.test(s)) {
      return Number(s) === 1 ? '1 año' : (s + ' años');
    }
    return s.indexOf('año') === -1 ? (s + ' años') : s;
  }

  function formatSexLabel(rawSex) {
    var s = trimOrEmpty(rawSex);
    if (!s || /^[-—]+$/.test(s) || /^n\/?a$/i.test(s)) return '—';
    var low = s.toLowerCase();
    if (low === 'm' || low === 'masc' || low === 'masculino' || low === 'hombre') return 'Masculino';
    if (low === 'f' || low === 'fem' || low === 'femenino' || low === 'mujer') return 'Femenino';
    return s.charAt(0).toUpperCase() + s.slice(1);
  }

  function formatVitalValue(rawVal, unit) {
    var s = trimOrEmpty(rawVal);
    if (!s || /^[-—]+$/.test(s) || /^n\/?a$/i.test(s)) return '—';
    if (/^[-—]+\s*[a-z°%²\/]+$/i.test(s)) return '—';
    if (!unit) return s;
    var norm = s.toLowerCase();
    var uLow = unit.toLowerCase();
    if (
      norm.indexOf(uLow) !== -1 ||
      (uLow === 'kg/m²' && (norm.indexOf('kg/m') !== -1 || norm.indexOf('m2') !== -1)) ||
      (uLow === '°c' && (norm.indexOf('°c') !== -1 || /\bc$/.test(norm))) ||
      (uLow === '%' && norm.indexOf('%') !== -1)
    ) {
      return s;
    }
    return unit === '%' ? (s + '%') : (s + ' ' + unit);
  }

  function cleanDoctorMeta(doc, defaultRole) {
    var d = doc && typeof doc === 'object' ? doc : {};
    var nombre = trimOrEmpty(d.nombre || d.med_nombre || d.name);
    if (!nombre || PLACEHOLDER_DOC_RE.test(nombre)) return null;

    var cedula = trimOrEmpty(d.cedula || d.med_cedula);
    if (PLACEHOLDER_CEDULA_RE.test(cedula)) cedula = '';
    cedula = cedula.replace(/^c[eé]d(?:ula)?\.?\s*(?:prof(?:esional)?\.?)?:?\s*/i, '').trim();

    var especialidad = trimOrEmpty(d.especialidad || d.med_caracter || d.caracter);
    if (!especialidad || PLACEHOLDER_ESP_RE.test(especialidad)) especialidad = '';

    var rol = trimOrEmpty(d.rol || d.role);
    if (!rol && defaultRole) rol = trimOrEmpty(defaultRole);
    if (especialidad && rol && especialidad.toLowerCase() === rol.toLowerCase()) {
      rol = '';
    }

    return {
      nombre: nombre,
      cedula: cedula,
      especialidad: especialidad,
      rol: rol
    };
  }

  function resolveFontCss(rawFont) {
    var f = trimOrEmpty(rawFont);
    if (!f) return '"Segoe UI", -apple-system, BlinkMacSystemFont, Roboto, "Helvetica Neue", Arial, sans-serif';
    var low = f.toLowerCase();
    if (low === 'inter' || low === 'plus-jakarta') return "'Inter', system-ui, -apple-system, sans-serif";
    if (low === 'outfit') return "'Outfit', 'Inter', system-ui, sans-serif";
    if (low === 'segoe ui' || low === 'system') return "'Segoe UI', -apple-system, BlinkMacSystemFont, Roboto, Arial, sans-serif";
    if (low === 'arial') return 'Arial, Helvetica, sans-serif';
    if (low === 'times new roman' || low === 'playfair display') return "'Times New Roman', Georgia, serif";
    if (low === 'courier prime' || low === 'roboto mono') return "'Courier New', Courier, monospace";
    return f;
  }

  function buildFooterData(brand) {
    var b = brand && typeof brand === 'object' ? brand : {};
    var isFlagship = Boolean(b.isFlagship);
    var hospitalName = trimOrEmpty(b.hospitalName || b.name || b.institutionName) || (isFlagship ? 'MediSwift Clinical Platform' : '');
    var rawTag = trimOrEmpty(b.hospitalSubtitle || b.tagline || b.subtitle);
    if (/^expediente\s+cl[ií]nico\s+oficial$/i.test(rawTag)) rawTag = '';

    var rawPhone = trimOrEmpty(b.phone || b.hospitalPhone || b.tel);
    var phonePart = '';
    if (rawPhone) {
      phonePart = /^tel\.?\b/i.test(rawPhone) ? rawPhone : ('Tel. ' + rawPhone);
    }

    var rawAddr = trimOrEmpty(b.address || b.hospitalAddress || b.domicilio);
    var cleanAddr = rawAddr.replace(/^(?:direcci[oó]n|domicilio)\s*:\s*/i, '').trim();

    var contactLine = [phonePart, cleanAddr].filter(Boolean).join(' · ');

    return {
      hospitalName: hospitalName,
      tagline: rawTag,
      phonePart: phonePart,
      cleanAddress: cleanAddr,
      contactLine: contactLine
    };
  }

  function buildCss(accentColor, extraCss, brandOpts) {
    var opts = (accentColor && typeof accentColor === 'object') ? accentColor : (brandOpts || {});
    var acc = trimOrEmpty(
      (opts && opts.accentColor) ||
      (typeof accentColor === 'string' ? accentColor : '') ||
      DEFAULT_ACCENT
    ) || DEFAULT_ACCENT;
    var fontCss = resolveFontCss(opts.fontFamily || opts.sheetFontFamily);
    var rawLogoH = Number(opts.logoHeightPx || opts.logoHeight || 64);
    var logoMaxH = isFinite(rawLogoH) && rawLogoH > 0 ? Math.min(Math.max(rawLogoH, 28), 160) : 64;
    var isCompactPage = opts.paperMargin === 'compact' || opts.isCompact;
    var pageMargin = isCompactPage ? '7mm 9mm 9mm 9mm' : '10mm 12mm 12mm 12mm';
    return [
      '@page { size: letter portrait; margin: ' + pageMargin + '; }',
      '* { box-sizing: border-box; }',
      ':root {',
      '  --as-accent: ' + acc + ';',
      '  --blue: ' + acc + ';',
      '  --accent: ' + acc + ';',
      '  --as-accent-soft: #EAF1F7;',
      '  --as-accent-soft: color-mix(in srgb, ' + acc + ' 12%, #ffffff);',
      '  --as-accent-ink: #1a3a5c;',
      '  --as-accent-ink: color-mix(in srgb, ' + acc + ' 85%, #0f172a);',
      '  --as-accent-border: #cbd5e1;',
      '  --as-accent-border: color-mix(in srgb, ' + acc + ' 32%, #cbd5e1);',
      '  --as-sub-bg: #2E75B6;',
      '  --as-sub-bg: color-mix(in srgb, ' + acc + ' 78%, #ffffff);',
      '  --light: var(--as-accent-soft);',
      '  --as-font: ' + fontCss + ';',
      '  --as-logo-max-h: ' + logoMaxH + 'px;',
      '}',
      'html, body { margin: 0; padding: 0; font-family: var(--as-font); color: #0f172a; font-size: 10.5px; line-height: 1.4; background: #f1f5f9; -webkit-print-color-adjust: exact; print-color-adjust: exact; }',
      '.as-doc-shell, .doc-container { max-width: 820px; margin: 12px auto 24px; background: #ffffff; padding: 22px 30px; box-shadow: 0 4px 20px rgba(15,23,42,0.10); border-radius: 4px; position: relative; font-family: var(--as-font); }',
      '.as-header, .header { display: grid; grid-template-columns: minmax(0, max-content) minmax(0, 1fr); align-items: center; gap: 16px; border-bottom: 2px solid var(--as-accent); padding-bottom: 8px; margin-bottom: 10px; }',
      '.as-header.as-header-centered { grid-template-columns: 1fr; justify-items: center; text-align: center; gap: 6px; }',
      '.as-header.as-header-centered .as-header-logo, .as-header.as-header-centered .logo-box { justify-content: center; }',
      '.as-header.as-header-centered .as-header-spacer, .as-header.as-header-centered .header-spacer { display: none; }',
      '.as-header.as-header-classic { border-bottom: 3px double var(--as-accent); }',
      '.as-header-logo, .header .logo-box { display: flex; align-items: center; justify-content: flex-start; min-height: 44px; min-width: 0; max-width: 340px; }',
      '.as-header-logo img, .header .logo-box img { height: var(--as-logo-max-h, 64px); max-height: var(--as-logo-max-h, 64px); max-width: min(340px, 100%, calc(var(--as-logo-max-h, 64px) * 4.2)); width: auto; object-fit: contain; background: transparent; display: block; margin: 0; }',
      '.as-header-center, .header .header-center { text-align: center; min-width: 0; }',
      '.as-header-center h2, .header h2, .ne-title { margin: 0; color: var(--as-accent); font-size: 17px; font-weight: 800; letter-spacing: 0.6px; text-transform: uppercase; line-height: 1.15; text-align: center; }',
      '.as-header-center p, .header p, .header-sub { margin: 3px 0 0; color: #475569; font-size: 10.5px; font-weight: 500; font-style: normal; line-height: 1.3; text-align: center; }',
      '.as-header-spacer, .header .header-spacer { display: none; }',
      '.as-sec, .sec { background: var(--as-accent); color: #ffffff; font-weight: 700; font-size: 9.5px; padding: 4px 8px; margin: 8px 0 0; text-transform: uppercase; letter-spacing: 0.45px; break-after: avoid; page-break-after: avoid; border-radius: 0; }',
      '.as-sub, .sub { background: var(--as-sub-bg); color: #ffffff; font-weight: 700; font-size: 8.5px; padding: 3px 8px; margin-top: 6px; text-transform: uppercase; letter-spacing: 0.35px; break-after: avoid; page-break-after: avoid; }',
      '.as-grid, .grid, .ne-sv-grid { display: grid; gap: 0; border: 1px solid var(--as-accent); border-top: none; background: #ffffff; }',
      '.as-g8, .g8 { grid-template-columns: repeat(8, 1fr); }',
      '.as-g6, .g6 { grid-template-columns: repeat(6, 1fr); }',
      '.as-g4, .g4, .as-sv, .ne-sv-grid { grid-template-columns: repeat(4, 1fr); }',
      '.as-g3, .g3 { grid-template-columns: repeat(3, 1fr); }',
      '.as-g2, .g2 { grid-template-columns: repeat(2, 1fr); }',
      '.as-span-2 { grid-column: span 2; }',
      '.as-span-3 { grid-column: span 3; }',
      '.as-span-full, .field.full { grid-column: 1 / -1; }',
      '.as-field, .field { display: flex; flex-direction: column; border-right: 1px solid var(--as-accent-border); border-bottom: 1px solid var(--as-accent-border); min-width: 0; break-inside: avoid; page-break-inside: avoid; }',
      '.as-grid .as-field.row-end { border-right: none; }',
      '.as-grid .as-field.row-last { border-bottom: none; }',
      '.as-field label, .field label { background: var(--as-accent-soft); color: var(--as-accent-ink); font-weight: 700; font-size: 7.8px; padding: 2.5px 6px; text-transform: uppercase; letter-spacing: 0.35px; border-bottom: 1px solid var(--as-accent-border); line-height: 1.2; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }',
      '.as-field .val, .field .val { padding: 4px 6px; min-height: 20px; font-size: 10px; font-weight: 500; color: #0f172a; line-height: 1.3; word-break: break-word; white-space: pre-wrap; }',
      '.as-field .val.nowrap { white-space: nowrap; }',
      '.as-block-label, .ne-block-label { background: var(--as-sub-bg); color: #ffffff; font-size: 8.5px; font-weight: 700; text-transform: uppercase; padding: 3px 8px; margin-top: 6px; letter-spacing: 0.35px; break-after: avoid; page-break-after: avoid; }',
      '.as-block-body, .ne-block-body { border: 1px solid var(--as-accent); border-top: none; padding: 6px 8px; background: #ffffff; font-size: 10px; line-height: 1.44; color: #0f172a; white-space: pre-wrap; word-break: break-word; }',
      '.as-block-body.prose-justify, .as-block-body .rm-prose p, .as-block-body p.prose { text-align: justify; margin: 0 0 7px; text-indent: 0; line-height: 1.44; font-size: 10px; }',
      '.as-block-body p.prose:last-child, .as-block-body .rm-prose p:last-child { margin-bottom: 0; }',
      '.as-table { width: 100%; border-collapse: collapse; border: 1px solid var(--as-accent); border-top: none; font-size: 9.5px; }',
      '.as-table th { background: var(--as-accent-soft); color: var(--as-accent-ink); font-size: 7.8px; font-weight: 700; text-transform: uppercase; padding: 4px 7px; border-bottom: 1px solid var(--as-accent-border); border-right: 1px solid var(--as-accent-border); text-align: left; letter-spacing: 0.3px; }',
      '.as-table th:last-child, .as-table td:last-child { border-right: none; }',
      '.as-table td { padding: 4.5px 7px; border-bottom: 1px solid #e2e8f0; border-right: 1px solid #e2e8f0; color: #0f172a; vertical-align: top; }',
      '.as-prio { display: flex; gap: 22px; align-items: center; flex-wrap: wrap; background: #f8fafc; border: 1px solid var(--as-accent-border); border-top: none; padding: 7px 10px; font-weight: 700; }',
      '.row-sys { display: flex; border-bottom: 1px solid var(--as-accent-border); font-size: 9.5px; break-inside: avoid; page-break-inside: avoid; }',
      '.row-sys:last-child { border-bottom: none; }',
      '.row-sys .lab { width: 150px; flex-shrink: 0; background: var(--as-accent-soft); color: var(--as-accent-ink); font-weight: 700; padding: 4px 6px; border-right: 1px solid var(--as-accent-border); font-size: 8px; text-transform: uppercase; }',
      '.row-sys .cont { flex: 1; padding: 4px 6px; }',
      '.row-sys .checks { display: flex; flex-wrap: wrap; gap: 6px; margin-bottom: 2px; }',
      '.row-sys .detail { color: #0f172a; font-size: 9.5px; }',
      '.as-firma-container, .firma-box { margin-top: 20px; margin-bottom: 12px; display: flex; justify-content: center; gap: 36px; text-align: center; break-inside: avoid; page-break-inside: avoid; }',
      '.as-firma-box { width: 240px; border-top: 1.5px solid var(--as-accent); padding-top: 5px; text-align: center; }',
      '.as-firma-name { font-size: 10px; font-weight: 700; color: #0f172a; line-height: 1.3; }',
      '.as-firma-meta { font-size: 8.8px; color: #475569; margin-top: 1.5px; line-height: 1.28; }',
      '.as-firma-role { font-size: 7.8px; color: #94a3b8; margin-top: 1.5px; line-height: 1.25; }',
      '.as-footer, .doc-footer-static, .msw-configurable-footer { margin-top: 12px; padding-top: 7px; border-top: 1.5px solid var(--as-accent); text-align: center; break-inside: avoid; page-break-inside: avoid; }',
      '.as-footer-name { font-size: 10px; font-weight: 800; color: var(--as-accent); text-transform: uppercase; letter-spacing: 0.3px; line-height: 1.3; }',
      '.as-footer-tagline { font-size: 9px; font-weight: 700; color: #0f172a; margin-top: 1px; line-height: 1.3; }',
      '.as-footer-contact { font-size: 8px; color: #64748b; margin-top: 2px; line-height: 1.3; }',
      '@media print {',
      '  @page { size: letter portrait; margin: ' + pageMargin + '; }',
      '  html, body { background: #ffffff !important; padding: 0 !important; margin: 0 !important; font-family: var(--as-font) !important; -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }',
      '  .no-print, .print-toolbar-container, .print-alert-box, .bar, button:not(.keep-print) { display: none !important; }',
      '  .as-doc-shell, .doc-container, .as-doc, .hc-sheet, #print-area, .wrap { max-width: 100% !important; width: 100% !important; margin: 0 !important; padding: 0 !important; box-shadow: none !important; border-radius: 0 !important; border: none !important; background: #ffffff !important; }',
      '  .as-header, .header { border-bottom-color: var(--as-accent) !important; }',
      '  .as-header-center h2, .header h2, .ne-title { color: var(--as-accent) !important; }',
      '  .as-header-logo img, .header .logo-box img { height: var(--as-logo-max-h, 64px) !important; max-height: var(--as-logo-max-h, 64px) !important; max-width: min(340px, 100%, calc(var(--as-logo-max-h, 64px) * 4.2)) !important; width: auto !important; }',
      '  .as-sec, .sec { background: var(--as-accent) !important; color: #ffffff !important; break-after: avoid !important; page-break-after: avoid !important; -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }',
      '  .as-sub, .sub, .as-block-label, .ne-block-label { background: var(--as-sub-bg) !important; color: #ffffff !important; break-after: avoid !important; page-break-after: avoid !important; -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }',
      '  .as-field label, .field label, .row-sys .lab, .as-table th { background: var(--as-accent-soft) !important; color: var(--as-accent-ink) !important; -webkit-print-color-adjust: exact !important; print-color-adjust: exact !important; }',
      '  .as-grid, .grid, .ne-sv-grid, table { break-inside: auto !important; page-break-inside: auto !important; border-color: var(--as-accent) !important; }',
      '  .as-field, .field, .row-sys, .as-firma-container, .as-firma-box, .as-signatures, .as-footer, .doc-footer-static, .msw-configurable-footer, tr { break-inside: avoid !important; page-break-inside: avoid !important; }',
      '}',
      '/* Modo Compacto (1 Página opcional, preservando cajas y color del hospital) */',
      'body.tpl-compacto .as-header, .tpl-compacto .as-header, body.tpl-compacto .header { padding-bottom: 4px !important; margin-bottom: 5px !important; }',
      'body.tpl-compacto:not(.logo-size-custom) .as-header img, .tpl-compacto:not(.logo-size-custom) .as-header img, body.tpl-compacto:not(.logo-size-custom) .header .logo-box img { height: calc(var(--as-logo-max-h, 64px) * 0.72) !important; max-height: calc(var(--as-logo-max-h, 64px) * 0.72) !important; }',
      'body.tpl-compacto .as-header h2, .tpl-compacto .as-header h2, body.tpl-compacto .header h2 { font-size: 13px !important; }',
      'body.tpl-compacto .as-sec, .tpl-compacto .as-sec, body.tpl-compacto .sec { font-size: 8pt !important; padding: 2px 5px !important; margin-top: 4px !important; }',
      'body.tpl-compacto .as-field label, .tpl-compacto .as-field label, body.tpl-compacto .field label { font-size: 6.5pt !important; padding: 1.5px 4px !important; }',
      'body.tpl-compacto .as-field .val, .tpl-compacto .val, .tpl-compacto .as-block-body, body.tpl-compacto .ne-block-body { font-size: 8.5pt !important; line-height: 1.25 !important; padding: 2.5px 5px !important; min-height: 15px !important; }',
      'body.tpl-compacto .doc-container, body.tpl-compacto .as-doc-shell, body.tpl-compacto .wrap { padding: 10px 14px !important; }',
      extraCss ? String(extraCss) : ''
    ].join('\n');
  }

  function buildOfficialHeaderHtml(opts) {
    opts = opts || {};
    var brand = opts.brand || opts;
    var footer = buildFooterData(brand);
    var isPreprinted = Boolean(opts.isPreprinted != null ? opts.isPreprinted : (brand && brand.isPreprinted));
    var showLogo = opts.showLogo != null ? Boolean(opts.showLogo) : (brand && brand.showLogo !== false);
    var headerLayout = trimOrEmpty(opts.headerLayout || (brand && brand.headerLayout) || 'modern');
    var clues = trimOrEmpty(opts.clues || (brand && brand.clues) || '');
    var title = trimOrEmpty(opts.title || 'DOCUMENTO CLÍNICO').toUpperCase();
    var subtitleLine = '';
    if (!isPreprinted) {
      subtitleLine = footer.hospitalName + (footer.tagline ? (' — ' + footer.tagline) : '');
      if (clues && subtitleLine.toUpperCase().indexOf('CLUES') === -1) {
        subtitleLine = (subtitleLine ? subtitleLine + ' · ' : '') + 'CLUES: ' + clues;
      }
    }
    var logoUrl = trimOrEmpty(opts.logoUrl || (brand && brand.logoUrl) || '');
    var logoHtml = (!isPreprinted && showLogo && logoUrl)
      ? '<img src="' + esc(logoUrl) + '" alt="' + esc(footer.hospitalName || 'Institución') + '" />'
      : '';
    var layoutCls = headerLayout === 'centered'
      ? ' as-header-centered'
      : (headerLayout === 'classic' ? ' as-header-classic' : '');
    return (
      '<div class="as-header' + layoutCls + '" data-block="header_institucional">' +
      '<div class="as-header-logo">' + logoHtml + '</div>' +
      '<div class="as-header-center">' +
      '<h2>' + esc(title) + '</h2>' +
      (subtitleLine ? '<p>' + esc(subtitleLine) + '</p>' : '') +
      '</div>' +
      '<div class="as-header-spacer"></div>' +
      '</div>'
    );
  }

  function buildPatientIdSectionHtml(patient, meta) {
    var p = patient && typeof patient === 'object' ? patient : {};
    var m = meta && typeof meta === 'object' ? meta : {};
    var nameParts = splitPatientName(p);

    var folio = resolveCleanFolio(
      m.folio != null ? m.folio : (p.folioNumero || p.folio || p.folioClinico || p._clinical_folio),
      {
        aseguradora: p.aseguradora || m.aseguradora,
        modalidad: p.modalidad || m.modalidad,
        candidates: [p.numeroExpediente, p.expedienteNumero, m.folioCandidates]
      }
    );
    var fecha = formatDateYYYYMMDD(
      m.fecha != null ? m.fecha : (p.fecha || p.fecha_hc || p.ne_fecha || p.fechaAtencion || p.fechaIngreso),
      m.fallbackTimestamp || p.createdAt || p.fechaIngreso
    );
    var hora = formatHour24(
      m.hora != null ? m.hora : (p.hora || p.ne_hora || p.horaRecepcion || p.horaAtencion),
      m.horaIsoFallback || m.fecha || p.fechaIngreso || p.createdAt || p.fecha
    );
    var edad = formatAgeYears(m.edad != null ? m.edad : p.edad);
    var sexo = formatSexLabel(m.sexo != null ? m.sexo : (p.sexo || p.genero));
    var cama = dashIfEmpty(
      m.cama != null
        ? m.cama
        : (p.ne_cuarto || p.camaLabel || p.cama || p.habitacion || p.consultorio || p.ubicacion || p.area || p.servicio)
    );

    var sectionTitle = trimOrEmpty(m.sectionTitle) || 'IDENTIFICACIÓN DEL PACIENTE';
    var sectionId = 'identificacion_paciente';

    var editAttr = function (key) {
      return ' class="val editable-clinical-data" data-field-key="' + esc(key) + '" data-fk="' + esc(key) + '"';
    };
    var valAttr = function (key, isNowrap) {
      return ' class="val' + (isNowrap ? ' nowrap' : '') + '" data-fk="' + esc(key) + '"';
    };

    return (
      '<div class="as-sec" data-block="' + esc(sectionId) + '">' + esc(sectionTitle) + '</div>' +
      '<div class="as-grid as-g6" data-block="' + esc(sectionId) + '">' +
      '<div class="as-field as-span-2"><label>APELLIDO PATERNO</label><div' + valAttr('apellido_paterno') + '>' + esc(nameParts.apellidoPaterno) + '</div></div>' +
      '<div class="as-field as-span-2"><label>APELLIDO MATERNO</label><div' + valAttr('apellido_materno') + '>' + esc(nameParts.apellidoMaterno) + '</div></div>' +
      '<div class="as-field as-span-2 row-end"><label>NOMBRE(S)</label><div' + valAttr('nombres') + '>' + esc(nameParts.nombres) + '</div></div>' +
      '<div class="as-field row-last"><label>FOLIO</label><div' + valAttr('folio') + '>' + esc(folio) + '</div></div>' +
      '<div class="as-field row-last"><label>FECHA</label><div' + valAttr('fecha', true) + '>' + esc(fecha) + '</div></div>' +
      '<div class="as-field row-last"><label>HORA</label><div' + valAttr('hora', true) + '>' + esc(hora) + '</div></div>' +
      '<div class="as-field row-last"><label>EDAD</label><div' + valAttr('edad') + '>' + esc(edad) + '</div></div>' +
      '<div class="as-field row-last"><label>SEXO</label><div' + valAttr('sexo') + '>' + esc(sexo) + '</div></div>' +
      '<div class="as-field row-last row-end"><label>CAMA / UBICACIÓN</label><div' + (m.editableFields ? editAttr('cama') : valAttr('cama')) + '>' + esc(cama) + '</div></div>' +
      '</div>'
    );
  }

  function buildVitalsGridHtml(vitals, opts) {
    var v = vitals && typeof vitals === 'object' ? vitals : {};
    var o = opts && typeof opts === 'object' ? opts : {};
    var title = trimOrEmpty(o.title) || 'SIGNOS VITALES Y SOMATOMETRÍA';
    var sectionId = 'signos_vitales';

    var peso = formatVitalValue(v.peso, 'kg');
    var talla = formatVitalValue(v.talla, 'cm');
    var imc = formatVitalValue(v.imc, 'kg/m²');
    var ta = formatVitalValue(v.pa || v.ta, 'mmHg');
    var fc = formatVitalValue(v.fc, 'lpm');
    var fr = formatVitalValue(v.fr, 'rpm');
    var temp = formatVitalValue(v.temp, '°C');
    var spo2 = formatVitalValue(v.sato2 || v.satO2 || v.spo2, '%');

    var cell = function (lbl, val, isEnd, isLast, fieldKey) {
      var fkAttr = fieldKey ? (' data-fk="' + esc(fieldKey) + '"') : '';
      return '<div class="as-field' + (isEnd ? ' row-end' : '') + (isLast ? ' row-last' : '') + '"><label>' + esc(lbl) + '</label><div class="val"' + fkAttr + '>' + esc(val) + '</div></div>';
    };

    return (
      '<div class="as-sec" data-block="' + esc(sectionId) + '">' + esc(title) + '</div>' +
      '<div class="as-grid as-g4" data-block="' + esc(sectionId) + '">' +
      cell('PESO', peso, false, false, 'peso') +
      cell('TALLA', talla, false, false, 'talla') +
      cell('IMC', imc, false, false, 'imc') +
      cell('T/A', ta, true, false, 'pa') +
      cell('FC', fc, false, true, 'fc') +
      cell('FR', fr, false, true, 'fr') +
      cell('TEMP', temp, false, true, 'temp') +
      cell('SPO2', spo2, true, true, 'sato2') +
      '</div>'
    );
  }

  function buildSectionBoxHtml(title, contentHtml, opts) {
    var o = opts && typeof opts === 'object' ? opts : {};
    var rawBlock = o.sectionId || o.blockId || o.id || o.editableKey || title || 'seccion';
    var sectionId = trimOrEmpty(rawBlock).toLowerCase().replace(/[^a-z0-9_-]/g, '_');
    var rawFk = o.fieldKey || o.editableKey || o.fk || sectionId;
    var fk = trimOrEmpty(rawFk);

    var cls = ['as-block-body'];
    if (o.justify) cls.push('prose-justify');
    if (o.editableKey || fk) cls.push('editable-clinical-data');
    var attrs = 'class="' + cls.join(' ') + '"';
    if (o.id) attrs += ' id="' + esc(o.id) + '"';
    if (fk) attrs += ' data-field-key="' + esc(fk) + '" data-fk="' + esc(fk) + '"';
    attrs += ' data-block="' + esc(sectionId) + '"';
    if (o.style) attrs += ' style="' + esc(o.style) + '"';
    return (
      '<div class="as-sec" data-block="' + esc(sectionId) + '">' + esc(title) + '</div>' +
      '<div ' + attrs + '>' + (contentHtml || '—') + '</div>'
    );
  }

  function buildSignaturesHtml(doctors, opts) {
    var list = Array.isArray(doctors) ? doctors : [doctors];
    var o = opts && typeof opts === 'object' ? opts : {};
    var cleanList = [];
    list.forEach(function (item, idx) {
      var defRole = Array.isArray(o.defaultRoles) ? o.defaultRoles[idx] : (o.defaultRole || 'Médico Solicitante / Tratante');
      var c = cleanDoctorMeta(item, defRole);
      if (c) cleanList.push(c);
    });
    if (!cleanList.length) return '';
    return (
      '<div class="as-firma-container" data-block="firmas_medicas">' +
      cleanList.map(function (d, idx) {
        var fkPrefix = 'firma_' + (idx + 1);
        return (
          '<div class="as-firma-box" data-block="firma_box_' + (idx + 1) + '">' +
          '<div class="as-firma-name" data-fk="' + fkPrefix + '_nombre">' + esc(d.nombre) + '</div>' +
          (d.cedula ? '<div class="as-firma-meta" data-fk="' + fkPrefix + '_cedula">Cédula Profesional: ' + esc(d.cedula) + '</div>' : '') +
          (d.especialidad ? '<div class="as-firma-meta" data-fk="' + fkPrefix + '_especialidad">' + esc(d.especialidad) + '</div>' : '') +
          (d.rol ? '<div class="as-firma-role" data-fk="' + fkPrefix + '_rol">' + esc(d.rol) + '</div>' : '') +
          '</div>'
        );
      }).join('') +
      '</div>'
    );
  }

  function buildFooterHtml(brand) {
    var f = buildFooterData(brand);
    if (!f.hospitalName && !f.tagline && !f.contactLine) return '';
    return (
      '<div class="as-footer" data-block="pie_pagina">' +
      (f.hospitalName ? '<div class="as-footer-name">' + esc(f.hospitalName.toUpperCase()) + '</div>' : '') +
      (f.tagline ? '<div class="as-footer-tagline">' + esc(f.tagline) + '</div>' : '') +
      (f.contactLine ? '<div class="as-footer-contact">' + esc(f.contactLine) + '</div>' : '') +
      '</div>'
    );
  }

  function renderOfficialDocumentHtml(spec) {
    spec = spec || {};
    var brand = spec.brand || {};
    var accent = trimOrEmpty(spec.accentColor || brand.accentColor || brand.primaryColor || DEFAULT_ACCENT) || DEFAULT_ACCENT;
    var header = buildOfficialHeaderHtml({
      title: spec.title || 'DOCUMENTO CLÍNICO',
      brand: brand,
      logoUrl: spec.logoUrl != null ? spec.logoUrl : brand.logoUrl,
      headerLayout: spec.headerLayout || brand.headerLayout,
      isPreprinted: spec.isPreprinted != null ? spec.isPreprinted : brand.isPreprinted,
      showLogo: spec.showLogo != null ? spec.showLogo : brand.showLogo,
      clues: spec.clues || brand.clues
    });
    var idSection = spec.omitPatientId ? '' : buildPatientIdSectionHtml(spec.patient || {}, spec.patientMeta || {});
    var vitalsSection = spec.vitals ? buildVitalsGridHtml(spec.vitals, spec.vitalsOpts || {}) : '';
    var bodyHtml = String(spec.bodyHtml || '');
    var signatures = buildSignaturesHtml(spec.doctors || [], spec.signatureOpts || {});
    var footer = buildFooterHtml(brand);
    var toolbar = String(spec.toolbarHtml || '');
    var extraScripts = String(spec.scriptsHtml || '');
    var docTitle = trimOrEmpty(spec.pageTitle || spec.exportFileName || '');
    if (!docTitle && (spec.patient || spec.docType)) {
      docTitle = buildClinicalDocTitle({
        docType: spec.docType,
        subType: spec.subType || spec.servicio,
        aseguradora: (spec.patient && (spec.patient.aseguradora || spec.patient.expediente)) || spec.aseguradora,
        patientName: (spec.patient && (spec.patient.nombre || [spec.patient.apellido_paterno || spec.patient.apellidoPaterno, spec.patient.apellido_materno || spec.patient.apellidoMaterno, spec.patient.nombres || spec.patient.nombre].filter(Boolean).join(' '))) || spec.patientNombre,
        fecha: (spec.patientMeta && spec.patientMeta.fecha) || (spec.patient && (spec.patient.fecha || spec.patient.fechaIngreso)) || spec.fecha,
        fallbackTitle: spec.title || 'Documento Clínico'
      });
    }
    if (!docTitle) {
      docTitle = trimOrEmpty(spec.title || 'Documento Clínico');
    }
    var topMarginMm = Number(spec.topMarginMm != null ? spec.topMarginMm : (brand.topMarginMm || 0));
    var topSpacer = topMarginMm > 0
      ? '<div class="msw-print-top-spacer" style="height:' + topMarginMm + 'mm;width:100%;flex-shrink:0;"></div>'
      : '';
    var showWm = Boolean(spec.showWatermark != null ? spec.showWatermark : brand.showWatermark);
    var wmText = trimOrEmpty(spec.watermarkText || brand.watermarkText || brand.hospitalName || brand.name || '');
    var watermark = showWm && wmText
      ? '<div class="msw-print-watermark" style="position:fixed;top:50%;left:50%;transform:translate(-50%,-50%) rotate(-32deg);font-size:48pt;font-weight:900;text-transform:uppercase;letter-spacing:0.15em;color:' + esc(accent) + ';opacity:0.045;pointer-events:none;user-select:none;white-space:nowrap;z-index:0;">' + esc(wmText) + '</div>'
      : '';
    var brandCssOpts = {
      accentColor: accent,
      fontFamily: spec.fontFamily || brand.fontFamily || brand.sheetFontFamily,
      logoHeightPx: spec.logoHeightPx || brand.logoHeightPx || brand.logoHeight,
      paperMargin: spec.paperMargin || brand.paperMargin,
      isCompact: spec.isCompact || brand.isCompact,
      headerLayout: spec.headerLayout || brand.headerLayout
    };

    if (spec.innerOnly) {
      return watermark + topSpacer + header + idSection + vitalsSection + bodyHtml + signatures + footer;
    }

    return (
      '<!DOCTYPE html><html lang="es"><head><meta charset="UTF-8">' +
      '<title>' + esc(docTitle) + '</title>' +
      '<style>' + buildCss(accent, spec.extraCss, brandCssOpts) + '</style>' +
      '</head><body>' +
      toolbar +
      '<div class="doc-container">' +
      watermark + topSpacer + header + idSection + vitalsSection + bodyHtml + signatures + footer +
      '</div>' +
      extraScripts +
      '</body></html>'
    );
  }

  var api = {
    esc: esc,
    resolveCleanFolio: resolveCleanFolio,
    splitPatientName: splitPatientName,
    formatDateYYYYMMDD: formatDateYYYYMMDD,
    formatDDMMAAAA: formatDDMMAAAA,
    sanitizeFileNamePart: sanitizeFileNamePart,
    isParticularInsurerValue: isParticularInsurerValue,
    resolveInsurerDisplayName: resolveInsurerDisplayName,
    resolveInsurerForFileName: resolveInsurerForFileName,
    resolveDocTypePrefix: resolveDocTypePrefix,
    buildClinicalFileName: buildClinicalFileName,
    buildClinicalDocTitle: buildClinicalDocTitle,
    formatHour24: formatHour24,
    formatHourAmPm: formatHourAmPm,
    formatAgeYears: formatAgeYears,
    formatSexLabel: formatSexLabel,
    formatVitalValue: formatVitalValue,
    cleanDoctorMeta: cleanDoctorMeta,
    buildFooterData: buildFooterData,
    buildCss: buildCss,
    buildOfficialHeaderHtml: buildOfficialHeaderHtml,
    buildPatientIdSectionHtml: buildPatientIdSectionHtml,
    buildVitalsGridHtml: buildVitalsGridHtml,
    buildSectionBoxHtml: buildSectionBoxHtml,
    buildSignaturesHtml: buildSignaturesHtml,
    buildFooterHtml: buildFooterHtml,
    renderOfficialDocumentHtml: renderOfficialDocumentHtml
  };

  global.AcheClinicalFormat = api;
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  }
})(typeof window !== 'undefined' ? window : globalThis);
