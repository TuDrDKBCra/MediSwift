/* First-paint boot: phone chrome + lazy PDF/icons. Keep this file small. */
(function () {
  'use strict';

  function isPhone() {
    return window.matchMedia('(max-width: 900px)').matches;
  }

  function applyPhoneChrome() {
    var phone = isPhone();
    document.documentElement.classList.toggle('is-phone', phone);
    if (document.body) document.body.classList.toggle('is-phone', phone);
    if (!phone || !document.body) return;
    document.body.classList.add('tools-collapsed');
    document.body.classList.remove('rail-open-phone');
    if (typeof window.setToolsPanelCollapsed === 'function') {
      window.setToolsPanelCollapsed(true, { skipStore: true });
    }
    if (typeof window.setLeftRailCollapsed === 'function') {
      window.setLeftRailCollapsed(false, { silent: true });
    }
  }

  function loadScriptOnce(src, integrity) {
    return new Promise(function (resolve, reject) {
      var file = src.split('?')[0];
      var existing = document.querySelector('script[src="' + src + '"]');
      if (!existing) {
        var nodes = document.getElementsByTagName('script');
        for (var i = 0; i < nodes.length; i++) {
          if (nodes[i].src && nodes[i].src.indexOf(file.replace(/^\.\//, '')) !== -1) {
            existing = nodes[i];
            break;
          }
        }
      }
      if (window.html2pdf && src.indexOf('html2pdf') !== -1) return resolve();
      if (window.PDFLib && src.indexOf('pdf-lib') !== -1) return resolve();
      if (window.lucide && src.indexOf('lucide') !== -1) return resolve();
      var s = document.createElement('script');
      s.src = src;
      s.async = true;
      if (integrity) {
        s.integrity = integrity;
        s.crossOrigin = 'anonymous';
      }
      s.onload = function () { resolve(); };
      s.onerror = function () { reject(new Error('script fail ' + src)); };
      document.head.appendChild(s);
    });
  }

  window.ensurePdfLibs = function ensurePdfLibs() {
    if (window._pdfLibsReady) return window._pdfLibsReady;
    window._pdfLibsReady = Promise.all([
      loadScriptOnce(
        'https://cdnjs.cloudflare.com/ajax/libs/html2pdf.js/0.10.1/html2pdf.bundle.min.js',
        'sha384-Yv5O+t3uE3hunW8uyrbpPW3iw6/5/Y7HitWJBLgqfMoA36NogMmy+8wWZMpn3HWc'
      ),
      loadScriptOnce(
        'https://cdn.jsdelivr.net/npm/pdf-lib@1.17.1/dist/pdf-lib.min.js',
        'sha384-weMABwrltA6jWR8DDe9Jp5blk+tZQh7ugpCsF3JwSA53WZM9/14PjS5LAJNHNjAI'
      )
    ]);
    return window._pdfLibsReady;
  };

  function wrapPdfFns() {
    ['generarPDF', 'generarPdfHcBytes', 'generarInformeAseg', 'generarResumenMedico', 'descargarPdfResumenDesdeEditor', 'generarPaqueteEntrega'].forEach(function (name) {
      var orig = window[name];
      if (typeof orig !== 'function' || orig._pdfWrapped) return;
      var wrapped = function () {
        var args = arguments;
        var ctx = this;
        return window.ensurePdfLibs().then(function () {
          return orig.apply(ctx, args);
        });
      };
      wrapped._pdfWrapped = true;
      window[name] = wrapped;
    });
  }

  function loadLucideIdle() {
    if (!document.querySelector('[data-lucide]')) return;
    loadScriptOnce(
      'https://unpkg.com/lucide@0.469.0/dist/umd/lucide.min.js',
      'sha384-hJnF5AwidE18GSWTAGHv3ByzzvfNZ1Tcx5y1UUV3WkauuMCEzBJBMSwSt/PUPXnM'
    ).then(function () {
      try {
        if (window.lucide && typeof lucide.createIcons === 'function') lucide.createIcons();
      } catch (e) {}
    }).catch(function () {});
  }

  function whenIdle(fn, timeout) {
    if (typeof requestIdleCallback === 'function') {
      requestIdleCallback(fn, { timeout: timeout || 2500 });
    } else {
      setTimeout(fn, 400);
    }
  }

  var _lastResizeW = window.innerWidth;
  function onReady() {
    applyPhoneChrome();
    wrapPdfFns();

    var origToggle = window.toggleLeftRail;
    if (typeof origToggle === 'function' && !origToggle._phoneWrapped) {
      window.toggleLeftRail = function (forceCollapsed) {
        if (isPhone()) {
          var open = document.body.classList.contains('mobile-drawer-open') || document.body.classList.contains('rail-open-phone');
          var nextOpen = typeof forceCollapsed === 'boolean' ? !forceCollapsed : !open;
          if (typeof window.toggleMobileDrawer === 'function') {
            window.toggleMobileDrawer(nextOpen);
          } else {
            document.body.classList.toggle('rail-open-phone', nextOpen);
            document.body.classList.toggle('mobile-drawer-open', nextOpen);
          }
          return;
        }
        return origToggle.apply(this, arguments);
      };
      window.toggleLeftRail._phoneWrapped = true;
    }

    document.addEventListener('click', function (e) {
      if (!isPhone() || !document.body.classList.contains('rail-open-phone')) return;
      if (e.target.closest && e.target.closest('.his-patient-bar, .rail-reopen-fab, #mobile_app_header')) return;
      document.body.classList.remove('rail-open-phone', 'mobile-drawer-open');
    });

    window.addEventListener('resize', function () {
      var w = window.innerWidth;
      if (w === _lastResizeW) return;
      _lastResizeW = w;
      applyPhoneChrome();
    }, { passive: true });
    whenIdle(loadLucideIdle, 3000);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', onReady);
  } else {
    onReady();
  }
})();
