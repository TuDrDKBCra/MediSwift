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

  function buildFooterData(brand) {
    var b = brand && typeof brand === 'object' ? brand : {};
    var hospitalName = trimOrEmpty(b.hospitalName || b.name || b.institutionName) || 'MediSwift Clinical Platform';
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

  function buildCss(accentColor, extraCss) {
    var acc = trimOrEmpty(accentColor) || DEFAULT_ACCENT;
    return [
      '@page { size: letter portrait; margin: 10mm 12mm 12mm 12mm; }',
      '* { box-sizing: border-box; }',
      ':root { --blue: ' + acc + '; --accent: ' + acc + '; --light: #EAF1F7; }',
      'html, body { margin: 0; padding: 0; font-family: "Segoe UI", -apple-system, BlinkMacSystemFont, Roboto, "Helvetica Neue", Arial, sans-serif; color: #0f172a; font-size: 10.5px; line-height: 1.4; background: #f1f5f9; -webkit-print-color-adjust: exact; print-color-adjust: exact; }',
      '.as-doc-shell, .doc-container { max-width: 820px; margin: 12px auto 24px; background: #ffffff; padding: 22px 30px; box-shadow: 0 4px 20px rgba(15,23,42,0.10); border-radius: 4px; }',
      '.as-header { display: grid; grid-template-columns: minmax(135px, 1fr) auto minmax(135px, 1fr); align-items: center; gap: 12px; border-bottom: 2px solid ' + acc + '; padding-bottom: 8px; margin-bottom: 10px; }',
      '.as-header-logo { display: flex; align-items: center; justify-content: flex-start; min-height: 50px; }',
      '.as-header-logo img { max-height: 52px; height: auto; max-width: 185px; width: auto; object-fit: contain; background: transparent; display: block; }',
      '.as-header-center { text-align: center; }',
      '.as-header-center h2 { margin: 0; color: ' + acc + '; font-size: 17px; font-weight: 800; letter-spacing: 0.6px; text-transform: uppercase; line-height: 1.15; }',
      '.as-header-center p { margin: 3px 0 0; color: #475569; font-size: 10.5px; font-weight: 500; font-style: normal; line-height: 1.3; }',
      '.as-header-spacer { min-width: 1px; }',
      '.as-sec { background: ' + acc + '; color: #ffffff; font-weight: 700; font-size: 9.5px; padding: 4px 8px; margin: 8px 0 0; text-transform: uppercase; letter-spacing: 0.45px; break-after: avoid; page-break-after: avoid; border-radius: 0; }',
      '.as-grid { display: grid; gap: 0; border: 1px solid ' + acc + '; border-top: none; background: #ffffff; }',
      '.as-g6 { grid-template-columns: repeat(6, 1fr); }',
      '.as-g4 { grid-template-columns: repeat(4, 1fr); }',
      '.as-g3 { grid-template-columns: repeat(3, 1fr); }',
      '.as-g2 { grid-template-columns: repeat(2, 1fr); }',
      '.as-span-2 { grid-column: span 2; }',
      '.as-span-3 { grid-column: span 3; }',
      '.as-span-full { grid-column: 1 / -1; }',
      '.as-field { display: flex; flex-direction: column; border-right: 1px solid #cbd5e1; border-bottom: 1px solid #cbd5e1; min-width: 0; break-inside: avoid; page-break-inside: avoid; }',
      '.as-grid .as-field.row-end { border-right: none; }',
      '.as-grid .as-field.row-last { border-bottom: none; }',
      '.as-field label { background: #EAF1F7; color: #1a3a5c; font-weight: 700; font-size: 7.8px; padding: 2.5px 6px; text-transform: uppercase; letter-spacing: 0.35px; border-bottom: 1px solid #d5e0ec; line-height: 1.2; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }',
      '.as-field .val { padding: 4px 6px; min-height: 20px; font-size: 10px; font-weight: 500; color: #0f172a; line-height: 1.3; word-break: break-word; }',
      '.as-field .val.nowrap { white-space: nowrap; }',
      '.as-block-body { border: 1px solid ' + acc + '; border-top: none; padding: 6px 8px; background: #ffffff; font-size: 10px; line-height: 1.44; color: #0f172a; white-space: pre-wrap; word-break: break-word; }',
      '.as-block-body.prose-justify, .as-block-body .rm-prose p, .as-block-body p.prose { text-align: justify; margin: 0 0 7px; text-indent: 0; line-height: 1.44; font-size: 10px; }',
      '.as-block-body p.prose:last-child, .as-block-body .rm-prose p:last-child { margin-bottom: 0; }',
      '.as-table { width: 100%; border-collapse: collapse; border: 1px solid ' + acc + '; border-top: none; font-size: 9.5px; }',
      '.as-table th { background: #EAF1F7; color: #1a3a5c; font-size: 7.8px; font-weight: 700; text-transform: uppercase; padding: 4px 7px; border-bottom: 1px solid #cbd5e1; border-right: 1px solid #cbd5e1; text-align: left; letter-spacing: 0.3px; }',
      '.as-table th:last-child, .as-table td:last-child { border-right: none; }',
      '.as-table td { padding: 4.5px 7px; border-bottom: 1px solid #e2e8f0; border-right: 1px solid #e2e8f0; color: #0f172a; vertical-align: top; }',
      '.as-firma-container { margin-top: 20px; margin-bottom: 12px; display: flex; justify-content: center; gap: 36px; text-align: center; break-inside: avoid; page-break-inside: avoid; }',
      '.as-firma-box { width: 240px; border-top: 1.5px solid ' + acc + '; padding-top: 5px; text-align: center; }',
      '.as-firma-name { font-size: 10px; font-weight: 700; color: #0f172a; line-height: 1.3; }',
      '.as-firma-meta { font-size: 8.8px; color: #475569; margin-top: 1.5px; line-height: 1.28; }',
      '.as-firma-role { font-size: 7.8px; color: #94a3b8; margin-top: 1.5px; line-height: 1.25; }',
      '.as-footer { margin-top: 12px; padding-top: 7px; border-top: 1.5px solid ' + acc + '; text-align: center; break-inside: avoid; page-break-inside: avoid; }',
      '.as-footer-name { font-size: 10px; font-weight: 800; color: #0f172a; text-transform: uppercase; letter-spacing: 0.3px; line-height: 1.3; }',
      '.as-footer-tagline { font-size: 9px; font-weight: 700; color: #0f172a; margin-top: 1px; line-height: 1.3; }',
      '.as-footer-contact { font-size: 8px; color: #64748b; margin-top: 2px; line-height: 1.3; }',
      '@media print {',
      '  html, body { background: #ffffff !important; padding: 0 !important; margin: 0 !important; }',
      '  .no-print, .print-toolbar-container, .print-alert-box, .bar { display: none !important; }',
      '  .as-doc-shell, .doc-container { max-width: 100% !important; width: 100% !important; margin: 0 !important; padding: 0 !important; box-shadow: none !important; border-radius: 0 !important; }',
      '  .as-header-logo img { max-height: 48px !important; }',
      '  .as-sec { break-after: avoid !important; page-break-after: avoid !important; }',
      '  .as-field, .as-firma-container, .as-firma-box, .as-signatures, .as-footer, tr { break-inside: avoid !important; page-break-inside: avoid !important; }',
      '}',
      '/* Propuesta 1: Clásico Hospitalario */',
      'body.tpl-clasico .as-sec, .tpl-clasico .as-sec { background: #f1f5f9 !important; color: #0f172a !important; border: 1px solid #cbd5e1 !important; border-left: 4px solid var(--blue, ' + acc + ') !important; padding: 4px 8px !important; margin-top: 10px !important; font-size: 8.5pt !important; font-weight: 800 !important; }',
      'body.tpl-clasico .as-field label, .tpl-clasico .as-field label { background: #f8fafc !important; color: #334155 !important; border-bottom: 1px solid #e2e8f0 !important; font-size: 6.8pt !important; padding: 2px 4px !important; }',
      'body.tpl-clasico .as-field, .tpl-clasico .as-field { border: 1px solid #e2e8f0 !important; background: #ffffff !important; }',
      '/* Propuesta 2: Editorial Clínico (EGM Recomendada) */',
      'body.tpl-editorial .as-sec, .tpl-editorial .as-sec { background: transparent !important; color: #0f172a !important; border: none !important; border-bottom: 1.5pt solid #0f172a !important; padding: 3px 0 !important; margin-top: 10px !important; font-size: 9pt !important; font-weight: 800 !important; text-transform: uppercase !important; letter-spacing: 0.5px !important; }',
      'body.tpl-editorial .as-field label, .tpl-editorial .as-field label { background: transparent !important; color: #64748b !important; border-bottom: 0.5pt solid #cbd5e1 !important; font-weight: 700 !important; font-size: 6.8pt !important; padding: 1px 0 !important; }',
      'body.tpl-editorial .as-field, .tpl-editorial .as-field { border: none !important; border-bottom: 0.5pt solid #e2e8f0 !important; background: transparent !important; padding: 2px 4px !important; }',
      'body.tpl-editorial .as-grid, .tpl-editorial .as-grid { border: none !important; gap: 4px 8px !important; }',
      'body.tpl-editorial .as-block-body, .tpl-editorial .as-block-body { border: none !important; border-bottom: 0.5pt solid #e2e8f0 !important; padding: 6px 0 !important; }',
      '/* Propuesta 3: Ejecutivo Compacto (1 Página) */',
      'body.tpl-compacto .as-header, .tpl-compacto .as-header { padding-bottom: 1mm !important; margin-bottom: 1.5mm !important; }',
      'body.tpl-compacto .as-header img, .tpl-compacto .as-header img { max-height: 12mm !important; }',
      'body.tpl-compacto .as-header h2, .tpl-compacto .as-header h2 { font-size: 10.5pt !important; }',
      'body.tpl-compacto .as-sec, .tpl-compacto .as-sec { background: #1e293b !important; color: #ffffff !important; font-size: 7.5pt !important; padding: 1.5px 4px !important; margin-top: 4px !important; }',
      'body.tpl-compacto .as-field label, .tpl-compacto .as-field label { font-size: 6pt !important; padding: 1px 2px !important; }',
      'body.tpl-compacto .as-field .val, .tpl-compacto .val, .tpl-compacto .as-block-body { font-size: 7.5pt !important; line-height: 1.25 !important; }',
      'body.tpl-compacto .as-grid, .tpl-compacto .as-grid { margin-bottom: 4px !important; }',
      'body.tpl-compacto .doc-container, body.tpl-compacto .as-doc-shell { padding: 10px 14px !important; }',
      extraCss ? String(extraCss) : ''
    ].join('\n');
  }

  function buildOfficialHeaderHtml(opts) {
    opts = opts || {};
    var footer = buildFooterData(opts.brand || opts);
    var title = trimOrEmpty(opts.title || 'DOCUMENTO CLÍNICO').toUpperCase();
    var subtitleLine = footer.hospitalName + (footer.tagline ? (' — ' + footer.tagline) : '');
    var logoUrl = trimOrEmpty(opts.logoUrl || (opts.brand && opts.brand.logoUrl) || '');
    var logoHtml = logoUrl
      ? '<img src="' + esc(logoUrl) + '" alt="' + esc(footer.hospitalName) + '" />'
      : '';
    return (
      '<div class="as-header" data-block="header_institucional">' +
      '<div class="as-header-logo">' + logoHtml + '</div>' +
      '<div class="as-header-center">' +
      '<h2>' + esc(title) + '</h2>' +
      '<p>' + esc(subtitleLine) + '</p>' +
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
    return (
      '<div class="as-footer" data-block="pie_pagina">' +
      '<div class="as-footer-name">' + esc(f.hospitalName.toUpperCase()) + '</div>' +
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
      logoUrl: spec.logoUrl != null ? spec.logoUrl : brand.logoUrl
    });
    var idSection = spec.omitPatientId ? '' : buildPatientIdSectionHtml(spec.patient || {}, spec.patientMeta || {});
    var vitalsSection = spec.vitals ? buildVitalsGridHtml(spec.vitals, spec.vitalsOpts || {}) : '';
    var bodyHtml = String(spec.bodyHtml || '');
    var signatures = buildSignaturesHtml(spec.doctors || [], spec.signatureOpts || {});
    var footer = buildFooterHtml(brand);
    var toolbar = String(spec.toolbarHtml || '');
    var extraScripts = String(spec.scriptsHtml || '');
    var docTitle = trimOrEmpty(spec.pageTitle || spec.title || 'Documento Clínico');

    if (spec.innerOnly) {
      return header + idSection + vitalsSection + bodyHtml + signatures + footer;
    }

    return (
      '<!DOCTYPE html><html lang="es"><head><meta charset="UTF-8">' +
      '<title>' + esc(docTitle) + '</title>' +
      '<style>' + buildCss(accent, spec.extraCss) + '</style>' +
      '</head><body>' +
      toolbar +
      '<div class="doc-container">' +
      header + idSection + vitalsSection + bodyHtml + signatures + footer +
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
