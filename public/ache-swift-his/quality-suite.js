/* Ache-Swift · Oferta E — calidad de producto (E2E smoke, a11y, rendimiento)
 * Uso en app: Configuración → Calidad, o Ctrl+K → “Suite de calidad”.
 * API: window.AcheQuality.runFull() | runSmokeE2E() | runA11yAudit() | runPerfAudit()
 */
(function (global) {
  'use strict';

  const RESULTS_KEY = 'hc_quality_last_run_v1';
  const SUITE_VERSION = 'E.2';

  function now() {
    return (typeof performance !== 'undefined' && performance.now) ? performance.now() : Date.now();
  }

  function ok(id, label, detail) {
    return { id: id, label: label, status: 'pass', detail: detail || '' };
  }
  function fail(id, label, detail) {
    return { id: id, label: label, status: 'fail', detail: detail || '' };
  }
  function warn(id, label, detail) {
    return { id: id, label: label, status: 'warn', detail: detail || '' };
  }

  function fnExists(name) {
    return typeof global[name] === 'function';
  }

  function el(id) {
    return document.getElementById(id);
  }

  function sleep(ms) {
    return new Promise(function (r) { setTimeout(r, ms); });
  }

  /** Smoke E2E lógico: funciones + DOM + navegación + P0/P1 consultorio (sin datos clínicos reales). */
  async function runSmokeE2E() {
    const out = [];
    const t0 = now();
    const prevView = global.currentAppView;

    // 0. Versión suite
    out.push(ok('suite_ver', 'Suite Oferta E', 'v' + SUITE_VERSION));

    // 1. Núcleo de funciones del consultorio
    const needFns = [
      'irAMenuPrincipal', 'irADocumentoActivo', 'irARecepcion', 'irAConfiguracion',
      'abrirNuevoDocumento', 'guardarLocal', 'abrirCommandPalette',
      'accionInformeAsegDesdeToolbar', 'renderHistorial', 'getHistorial'
    ];
    needFns.forEach(function (n) {
      if (fnExists(n)) out.push(ok('fn_' + n, 'Función ' + n, 'disponible'));
      else out.push(fail('fn_' + n, 'Función ' + n, 'no definida'));
    });

    // 1b. P0/P1 consulta (consulta-flow.js)
    const p0Fns = [
      'nuevaAtencionMismoPaciente',
      'infoPreviaAtencion',
      'mejorarRedaccionDiscreta',
      'abrirPapelera',
      'purgarPapeleraVencida',
      'openInformePreviewModal',
      'openInformePrintPreview'
    ];
    p0Fns.forEach(function (n) {
      if (fnExists(n)) out.push(ok('p0_' + n, 'P0/P1 · ' + n, 'disponible'));
      else out.push(warn('p0_' + n, 'P0/P1 · ' + n, 'no definida (¿script no cargó?)'));
    });

    // 1b2. C4 perfiles
    if (global.AcheSession && typeof global.AcheSession.saveMySession === 'function') {
      out.push(ok('c4_api', 'C4 perfiles de sesión', 'AcheSession v' + (global.AcheSession.version || '?')));
    } else {
      out.push(warn('c4_api', 'C4 perfiles de sesión', 'session-profile.js no cargó'));
    }
    if (fnExists('getAseguradorasList') && fnExists('eliminarAseguradora')) {
      try {
        const al = global.getAseguradorasList();
        out.push(ok('c4_aseg', 'Aseguradoras vigentes', Array.isArray(al) ? al.length + ' en catálogo' : 'API ok'));
      } catch (e) {
        out.push(warn('c4_aseg', 'Aseguradoras vigentes', String(e && e.message || e)));
      }
    }

    // 1c. Módulos cargados
    try {
      const scripts = Array.from(document.scripts || []).map(function (s) { return s.src || ''; });
      const needScripts = ['quality-suite.js', 'consulta-flow.js', 'session-profile.js', 'resumen-engine.js', 'his-system.js'];
      needScripts.forEach(function (name) {
        const found = scripts.some(function (src) { return src.indexOf(name) !== -1; });
        if (found) out.push(ok('script_' + name, 'Script ' + name, 'en DOM'));
        else out.push(warn('script_' + name, 'Script ' + name, 'no visto en document.scripts'));
      });
    } catch (e) {
      out.push(warn('scripts', 'Scripts módulo', String(e && e.message || e)));
    }

    // 2. Shell UI
    [
      ['historial_panel', 'Panel de pacientes'],
      ['print-area', 'Área de documento'],
      ['cmd_palette_backdrop', 'Paleta de comandos'],
      ['btn_nav_menu', 'Pestaña Pacientes'],
      ['btn_nav_doc', 'Pestaña Historia clínica'],
      ['config_panel', 'Panel Configuración'],
      ['qsuite_backdrop', 'Modal suite calidad'],
      ['papelera_panel', 'Panel papelera'],
      ['informe_preview_modal', 'Modal vista previa informe'],
      ['resumen_dual_panel', 'Panel resumen dual']
    ].forEach(function (pair) {
      if (el(pair[0])) out.push(ok('dom_' + pair[0], pair[1], '#' + pair[0]));
      else out.push(fail('dom_' + pair[0], pair[1], 'faltante'));
    });

    // 3. Flujo de vistas: Pacientes → Documento → Recepción → Config → Pacientes
    const views = [
      { fn: 'irAMenuPrincipal', expect: 'menu', label: 'Vista Pacientes' },
      { fn: 'irADocumentoActivo', expect: 'documento', label: 'Vista Documento' },
      { fn: 'irARecepcion', expect: 'recepcion', label: 'Vista Recepción' },
      { fn: 'irAConfiguracion', expect: 'config', label: 'Vista Configuración' },
      { fn: 'irAMenuPrincipal', expect: 'menu', label: 'Volver a Pacientes' }
    ];
    for (let i = 0; i < views.length; i++) {
      const step = views[i];
      try {
        if (!fnExists(step.fn)) {
          out.push(fail('nav_' + i, step.label, 'sin función'));
          continue;
        }
        global[step.fn]();
        await sleep(40);
        const view = global.currentAppView;
        if (view === step.expect || document.body.classList.contains('app-view-' + step.expect)) {
          out.push(ok('nav_' + i, step.label, 'currentAppView=' + view));
        } else {
          out.push(warn('nav_' + i, step.label, 'esperado ' + step.expect + ', hay ' + view));
        }
      } catch (e) {
        out.push(fail('nav_' + i, step.label, String(e && e.message || e)));
      }
    }

    // 4. Paleta de comandos abre/cierra
    try {
      if (fnExists('abrirCommandPalette') && fnExists('cerrarCommandPalette')) {
        global.abrirCommandPalette();
        await sleep(40);
        const bd = el('cmd_palette_backdrop');
        const open = bd && (bd.classList.contains('show') || getComputedStyle(bd).display !== 'none');
        global.cerrarCommandPalette();
        if (open) out.push(ok('palette', 'Paleta Ctrl+K', 'abre y cierra'));
        else out.push(fail('palette', 'Paleta Ctrl+K', 'no se abrió'));
      } else {
        out.push(fail('palette', 'Paleta Ctrl+K', 'handlers faltantes'));
      }
    } catch (e) {
      out.push(fail('palette', 'Paleta Ctrl+K', String(e && e.message || e)));
    }

    // 5. Historial legible
    try {
      const hist = fnExists('getHistorial') ? global.getHistorial() : [];
      out.push(ok('hist', 'Historial accesible', Array.isArray(hist) ? hist.length + ' expediente(s)' : 'no array'));
    } catch (e) {
      out.push(fail('hist', 'Historial accesible', String(e && e.message || e)));
    }

    // 6. Informe / impresión (sin lanzar impresión real)
    if (fnExists('accionInformeAsegDesdeToolbar') || fnExists('abrirPreviewInforme') || fnExists('generarInformeAseguradora') || fnExists('openInformePreviewModal')) {
      out.push(ok('informe', 'Ruta de informe', 'función presente'));
    } else {
      out.push(warn('informe', 'Ruta de informe', 'no se halló handler principal'));
    }

    // 7. infoPreviaAtencion (API pura, sin mutar)
    try {
      if (fnExists('infoPreviaAtencion')) {
        const info = global.infoPreviaAtencion('__smoke_paciente_inexistente__');
        if (info && typeof info.tienePrevia === 'boolean' && typeof info.texto === 'string') {
          out.push(ok('previa_api', 'Previa atención (API)', info.texto.slice(0, 80)));
        } else {
          out.push(warn('previa_api', 'Previa atención (API)', 'respuesta inesperada'));
        }
      }
    } catch (e) {
      out.push(fail('previa_api', 'Previa atención (API)', String(e && e.message || e)));
    }

    // 8. Papelera: abrir/cerrar sin romper vistas (no fallar hard: CSS/toast pueden variar)
    try {
      if (fnExists('abrirPapelera') && fnExists('irAMenuPrincipal')) {
        global.abrirPapelera();
        await sleep(50);
        const marked = document.body.classList.contains('view-papelera');
        const paper = el('papelera_panel');
        // irAMenuPrincipal ya llama cerrarPapelera vía setAppView
        global.irAMenuPrincipal();
        await sleep(40);
        const closed = !document.body.classList.contains('view-papelera');
        if (marked && closed && paper) {
          out.push(ok('papelera_nav', 'Papelera abre/cierra', 'view-papelera on→off'));
        } else if (paper && fnExists('abrirPapelera')) {
          out.push(warn('papelera_nav', 'Papelera abre/cierra',
            'marcado=' + marked + ' cerrado=' + closed + ' (API ok)'));
        } else {
          out.push(warn('papelera_nav', 'Papelera abre/cierra', 'DOM incompleto'));
        }
      }
    } catch (e) {
      out.push(warn('papelera_nav', 'Papelera abre/cierra', String(e && e.message || e)));
    }

    // 9. Prefill keys en storage (solo lectura)
    try {
      const hasPrefill = !!(global.localStorage && (
        localStorage.getItem('hc_nom004_defaults') ||
        localStorage.getItem('hc_nom004_default_names')
      ));
      out.push(ok('prefill_store', 'Prefill storage', hasPrefill ? 'hay defaults guardados' : 'vacío (normal en PC nueva)'));
    } catch (e) {
      out.push(warn('prefill_store', 'Prefill storage', String(e && e.message || e)));
    }

    // 10. Papelera storage legible
    try {
      const raw = localStorage.getItem('hc_papelera_v1');
      let n = 0;
      if (raw) {
        const parsed = JSON.parse(raw);
        n = Array.isArray(parsed) ? parsed.length : (parsed && parsed.items ? parsed.items.length : 0);
      }
      out.push(ok('papelera_store', 'Papelera storage', n + ' ítem(s)'));
    } catch (e) {
      out.push(warn('papelera_store', 'Papelera storage', String(e && e.message || e)));
    }

    // 11. Modal informe: no debe estar “abierto” por defecto
    try {
      const im = el('informe_preview_modal');
      if (im) {
        const openBad = im.classList.contains('show') && !im.hasAttribute('hidden') && getComputedStyle(im).display !== 'none';
        if (!openBad || im.hasAttribute('hidden')) {
          out.push(ok('informe_modal_idle', 'Modal informe en reposo', 'cerrado / hidden'));
        } else {
          out.push(warn('informe_modal_idle', 'Modal informe en reposo', 'parece abierto sin uso'));
        }
      }
    } catch (e) {}

    // 12. Resumen dual / motor
    if (fnExists('toggleResumenDual') || fnExists('abrirResumenDual') || el('resumen_dual_panel')) {
      out.push(ok('resumen_dual', 'Resumen dual', 'UI o handler presente'));
    } else {
      out.push(warn('resumen_dual', 'Resumen dual', 'no detectado'));
    }

    // 13. Restaurar vista previa del smoke (no dejar al médico en config a medias)
    try {
      if (prevView === 'documento' && fnExists('irADocumentoActivo')) global.irADocumentoActivo();
      else if (prevView === 'recepcion' && fnExists('irARecepcion')) global.irARecepcion();
      else if (prevView === 'config' && fnExists('irAConfiguracion')) global.irAConfiguracion();
      else if (fnExists('irAMenuPrincipal')) global.irAMenuPrincipal();
    } catch (e) {}

    const ms = Math.round(now() - t0);
    out.push(ok('timing_smoke', 'Duración smoke', ms + ' ms'));
    return out;
  }

  /** Auditoría a11y básica (sin dependencias). */
  function runA11yAudit() {
    const out = [];
    const skip = document.querySelector('.skip-link');
    if (skip) out.push(ok('a11y_skip', 'Skip link', 'presente'));
    else out.push(fail('a11y_skip', 'Skip link', 'faltante'));

    const htmlLang = document.documentElement.getAttribute('lang');
    if (htmlLang) out.push(ok('a11y_lang', 'html[lang]', htmlLang));
    else out.push(fail('a11y_lang', 'html[lang]', 'faltante'));

    // Botones sin nombre accesible (solo visibles)
    const buttons = Array.from(document.querySelectorAll('button'));
    let unnamed = 0;
    const samples = [];
    buttons.forEach(function (b) {
      if (b.closest('.no-a11y-scan')) return;
      if (b.offsetParent === null && !b.closest('.qsuite-backdrop.show') && !b.closest('.cmd-palette-backdrop.show')) return;
      const name = (b.getAttribute('aria-label') || b.getAttribute('title') || b.textContent || '').trim();
      if (!name) {
        unnamed++;
        if (samples.length < 3) samples.push(b.id || b.className || b.outerHTML.slice(0, 60));
      }
    });
    if (unnamed === 0) out.push(ok('a11y_btn', 'Botones con nombre', buttons.length + ' revisados'));
    else out.push(warn('a11y_btn', 'Botones sin nombre', unnamed + ' · ej: ' + samples.join(' | ')));

    // Inputs críticos del shell
    const cmdInp = el('cmd_palette_input');
    if (cmdInp && (cmdInp.getAttribute('aria-label') || cmdInp.id)) {
      out.push(ok('a11y_cmd_inp', 'Input paleta etiquetado', 'ok'));
    } else {
      out.push(warn('a11y_cmd_inp', 'Input paleta etiquetado', 'revisar aria-label'));
    }

    // Tablist principal
    const tablist = document.querySelector('.tb-primary-tabs[role="tablist"], [role="tablist"]');
    if (tablist) {
      const tabs = tablist.querySelectorAll('[role="tab"]');
      out.push(ok('a11y_tabs', 'Pestañas ARIA', tabs.length + ' tabs'));
    } else {
      out.push(warn('a11y_tabs', 'Pestañas ARIA', 'sin role=tablist'));
    }

    // Diálogos con aria-modal
    const dialogs = Array.from(document.querySelectorAll('[role="dialog"]'));
    let dialogOk = 0;
    let dialogWarn = 0;
    dialogs.forEach(function (d) {
      const labelled = d.getAttribute('aria-labelledby') || d.getAttribute('aria-label');
      const modal = d.getAttribute('aria-modal') === 'true';
      if (labelled && modal) dialogOk++;
      else dialogWarn++;
    });
    if (dialogs.length === 0) out.push(warn('a11y_dialogs', 'Diálogos ARIA', 'ninguno con role=dialog'));
    else if (dialogWarn === 0) out.push(ok('a11y_dialogs', 'Diálogos ARIA', dialogOk + ' con label + aria-modal'));
    else out.push(warn('a11y_dialogs', 'Diálogos ARIA', dialogOk + ' ok, ' + dialogWarn + ' incompletos de ' + dialogs.length));

    // focus-visible token
    const focusTok = getComputedStyle(document.documentElement).getPropertyValue('--focus').trim();
    if (focusTok) out.push(ok('a11y_focus', 'Token --focus', focusTok));
    else out.push(warn('a11y_focus', 'Token --focus', 'no definido'));

    // reduced motion
    try {
      const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
      out.push(ok('a11y_motion', 'prefers-reduced-motion', mq.matches ? 'usuario prefiere menos movimiento' : 'sin preferencia / normal'));
    } catch (e) {
      out.push(warn('a11y_motion', 'prefers-reduced-motion', 'no consultable'));
    }

    // Imágenes sin alt
    const imgs = Array.from(document.images || []);
    const noAlt = imgs.filter(function (img) {
      return !img.hasAttribute('alt') && !img.getAttribute('aria-hidden');
    }).length;
    if (noAlt === 0) out.push(ok('a11y_img', 'Imágenes con alt', imgs.length + ' img'));
    else out.push(warn('a11y_img', 'Imágenes sin alt', noAlt + ' de ' + imgs.length));

    // Suite modal: Escape documentado (handler en app)
    if (fnExists('cerrarQualitySuite') && el('qsuite_backdrop')) {
      out.push(ok('a11y_qs_esc', 'Suite calidad cerrable', 'cerrarQualitySuite + Esc en app'));
    } else {
      out.push(warn('a11y_qs_esc', 'Suite calidad cerrable', 'handler incompleto'));
    }

    // Landmarks
    const main = document.querySelector('main, [role="main"], #print-area, .app-shell');
    if (main) out.push(ok('a11y_main', 'Landmark principal', main.id || main.className || main.tagName));
    else out.push(warn('a11y_main', 'Landmark principal', 'no claro'));

    return out;
  }

  /** Métricas de rendimiento básicas. */
  function runPerfAudit() {
    const out = [];
    try {
      const nav = performance.getEntriesByType && performance.getEntriesByType('navigation')[0];
      if (nav) {
        const dcl = Math.round(nav.domContentLoadedEventEnd);
        const load = Math.round(nav.loadEventEnd);
        const ttfb = Math.round(nav.responseStart);
        out.push(ok('perf_dom', 'DOMContentLoaded', dcl + ' ms'));
        out.push(ok('perf_load', 'Load event', load + ' ms'));
        out.push(ok('perf_ttfb', 'TTFB', ttfb + ' ms'));
        if (nav.domContentLoadedEventEnd > 5000) {
          out.push(warn('perf_slow_dcl', 'DCL alto', 'considere diferir scripts no críticos'));
        }
        if (nav.loadEventEnd > 10000) {
          out.push(warn('perf_slow_load', 'Load alto', '>10s en este equipo/red'));
        }
      } else {
        out.push(warn('perf_nav', 'Navigation Timing', 'no disponible'));
      }
    } catch (e) {
      out.push(fail('perf_nav', 'Navigation Timing', String(e && e.message || e)));
    }

    try {
      const res = performance.getEntriesByType('resource') || [];
      out.push(ok('perf_res', 'Recursos cargados', res.length + ' entradas'));
      const long = res.filter(function (r) { return r.duration > 800; }).slice(0, 5);
      if (long.length) {
        out.push(warn('perf_long', 'Recursos lentos (>800ms)', long.map(function (r) {
          return (r.name.split('/').pop() || r.name) + ' ' + Math.round(r.duration) + 'ms';
        }).join('; ')));
      }
      // Peso transferido (aprox)
      let transfer = 0;
      res.forEach(function (r) {
        if (r.transferSize) transfer += r.transferSize;
      });
      if (transfer > 0) {
        const mb = (transfer / 1048576).toFixed(2);
        if (transfer > 8 * 1048576) out.push(warn('perf_weight', 'Transfer total aprox', mb + ' MB'));
        else out.push(ok('perf_weight', 'Transfer total aprox', mb + ' MB'));
      }
    } catch (e) {}

    try {
      const paints = performance.getEntriesByType('paint') || [];
      paints.forEach(function (p) {
        out.push(ok('perf_' + p.name, p.name, Math.round(p.startTime) + ' ms'));
      });
    } catch (e) {}

    try {
      if (performance.memory) {
        const m = performance.memory;
        out.push(ok('perf_mem', 'JS heap (aprox)', Math.round(m.usedJSHeapSize / 1048576) + ' / ' + Math.round(m.jsHeapSizeLimit / 1048576) + ' MB'));
      }
    } catch (e) {}

    // Cache / SW
    if ('serviceWorker' in navigator) {
      out.push(ok('perf_sw', 'Service Worker', navigator.serviceWorker.controller ? 'controlando página' : 'registrado o pendiente'));
    } else {
      out.push(warn('perf_sw', 'Service Worker', 'no soportado en este navegador'));
    }

    // Scripts críticos presentes y no bloqueados de forma catastrófica
    try {
      const crit = ['index.html', 'consulta-flow.js', 'quality-suite.js', 'his-system.js', 'resumen-engine.js'];
      const res = performance.getEntriesByType('resource') || [];
      crit.forEach(function (name) {
        const hit = res.find(function (r) { return (r.name || '').indexOf(name) !== -1; });
        if (hit) {
          const d = Math.round(hit.duration || 0);
          if (d > 1500) out.push(warn('perf_script_' + name, name, d + ' ms'));
          else out.push(ok('perf_script_' + name, name, d + ' ms'));
        }
      });
    } catch (e) {}

    return out;
  }

  async function runFull() {
    const t0 = Date.now();
    const smoke = await runSmokeE2E();
    const a11y = runA11yAudit();
    const perf = runPerfAudit();
    const all = smoke.concat(a11y).concat(perf);
    const summary = {
      at: new Date().toISOString(),
      suiteVersion: SUITE_VERSION,
      durationMs: Date.now() - t0,
      pass: all.filter(function (x) { return x.status === 'pass'; }).length,
      warn: all.filter(function (x) { return x.status === 'warn'; }).length,
      fail: all.filter(function (x) { return x.status === 'fail'; }).length,
      results: all
    };
    try {
      localStorage.setItem(RESULTS_KEY, JSON.stringify({
        at: summary.at,
        suiteVersion: summary.suiteVersion,
        pass: summary.pass,
        warn: summary.warn,
        fail: summary.fail,
        durationMs: summary.durationMs
      }));
    } catch (e) {}
    return summary;
  }

  function getLastSummary() {
    try {
      return JSON.parse(localStorage.getItem(RESULTS_KEY) || 'null');
    } catch (e) {
      return null;
    }
  }

  function renderReportHtml(summary) {
    if (!summary) return '<p>Sin resultados aún.</p>';
    const badge = function (s) {
      if (s === 'pass') return '<span style="color:#15803d;font-weight:800;">PASS</span>';
      if (s === 'warn') return '<span style="color:#b45309;font-weight:800;">WARN</span>';
      return '<span style="color:#b91c1c;font-weight:800;">FAIL</span>';
    };
    let html = '<div class="qsuite-summary">';
    html += '<div><b>Pass</b> ' + summary.pass + '</div>';
    html += '<div><b>Warn</b> ' + summary.warn + '</div>';
    html += '<div><b>Fail</b> ' + summary.fail + '</div>';
    html += '<div><b>Tiempo</b> ' + summary.durationMs + ' ms</div>';
    html += '</div>';
    if (summary.suiteVersion) {
      html += '<p style="font-size:11px;color:#64748b;margin:0 0 8px;">Suite v' + escapeHtml(summary.suiteVersion) +
        (summary.at ? ' · ' + escapeHtml(String(summary.at).replace('T', ' ').slice(0, 19)) : '') + '</p>';
    }
    html += '<div class="qsuite-list">';
    (summary.results || []).forEach(function (r) {
      html += '<div class="qsuite-row qsuite-' + r.status + '">';
      html += badge(r.status) + ' <span class="qsuite-label">' + escapeHtml(r.label) + '</span>';
      if (r.detail) html += ' <span class="qsuite-detail">' + escapeHtml(r.detail) + '</span>';
      html += '</div>';
    });
    html += '</div>';
    if (summary.fail === 0) {
      html += '<p style="margin:12px 0 0;font-size:12px;color:#15803d;font-weight:600;">Listo para consultorio: sin fallos críticos en esta corrida.</p>';
    } else {
      html += '<p style="margin:12px 0 0;font-size:12px;color:#b91c1c;font-weight:600;">Hay ' + summary.fail + ' fallo(s). Revise antes de atender con esta build.</p>';
    }
    return html;
  }

  function escapeHtml(s) {
    return String(s || '').replace(/[&<>"']/g, function (c) {
      return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c];
    });
  }

  /**
   * Atrapa el foco dentro de un backdrop modal (Tab cicla; no sale al fondo).
   * Devuelve función cleanup.
   */
  function trapFocus(backdrop) {
    if (!backdrop) return function () {};
    const FOCUSABLE = 'a[href], button:not([disabled]), textarea:not([disabled]), input:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])';
    function list() {
      return Array.from(backdrop.querySelectorAll(FOCUSABLE)).filter(function (n) {
        return n.offsetParent !== null || n === document.activeElement;
      });
    }
    function onKey(ev) {
      if (ev.key !== 'Tab') return;
      const nodes = list();
      if (!nodes.length) return;
      const first = nodes[0];
      const last = nodes[nodes.length - 1];
      if (ev.shiftKey) {
        if (document.activeElement === first || !backdrop.contains(document.activeElement)) {
          ev.preventDefault();
          last.focus();
        }
      } else if (document.activeElement === last) {
        ev.preventDefault();
        first.focus();
      }
    }
    backdrop.addEventListener('keydown', onKey);
    const prev = document.activeElement;
    const nodes = list();
    if (nodes[0]) {
      try { nodes[0].focus(); } catch (e) {}
    }
    return function cleanup() {
      backdrop.removeEventListener('keydown', onKey);
      if (prev && typeof prev.focus === 'function') {
        try { prev.focus(); } catch (e) {}
      }
    };
  }

  global.AcheQuality = {
    version: SUITE_VERSION,
    runSmokeE2E: runSmokeE2E,
    runA11yAudit: runA11yAudit,
    runPerfAudit: runPerfAudit,
    runFull: runFull,
    getLastSummary: getLastSummary,
    renderReportHtml: renderReportHtml,
    trapFocus: trapFocus
  };
})(typeof window !== 'undefined' ? window : globalThis);
