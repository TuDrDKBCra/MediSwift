import fs from 'fs';
import path from 'path';

const file = 'c:/Users/Jose/OneDrive/Desktop/ache-swift/index.html';
let content = fs.readFileSync(file, 'utf8');

const routerSnippet = `
  /* ==========================================================================
     ACHE-SWIFT DECLARATIVE ROUTER (Soporte de navegación declarativa y enlaces profundos)
     Cumple con [flutter-setup-declarative-routing]
     ========================================================================== */
  (function initAcheDeclarativeRouter() {
    let isNavigatingFromHash = false;

    function applyRouteFromHash() {
      const hash = window.location.hash || '';
      if (!hash || hash === '#') return;
      isNavigatingFromHash = true;

      try {
        const cleanHash = hash.replace(/^#\\/?/, '');
        const parts = cleanHash.split('/');
        const route = parts[0];
        const param = parts[1];

        switch (route) {
          case 'pacientes':
          case 'menu':
          case 'cola':
            if (typeof irAMenuPrincipal === 'function') irAMenuPrincipal();
            break;
          case 'documento':
          case 'expediente':
          case 'hc':
            if (typeof irADocumentoActivo === 'function') irADocumentoActivo();
            break;
          case 'recepcion':
            if (typeof irARecepcion === 'function') irARecepcion();
            break;
          case 'configuracion':
          case 'config':
            if (typeof irAConfiguracion === 'function') irAConfiguracion();
            break;
          case 'papelera':
            if (typeof abrirPapelera === 'function') abrirPapelera();
            break;
          case 'resumen':
            if (typeof abrirResumenDual === 'function') abrirResumenDual();
            break;
        }

        if (param && typeof onLeftRailTipoDocChange === 'function') {
          const sel = document.getElementById('lr_sel_tipo_doc');
          if (sel) {
            sel.value = param;
            onLeftRailTipoDocChange(param);
          }
        }
      } catch (err) {
        console.warn('[AcheRouter] Error al procesar ruta:', err);
      } finally {
        isNavigatingFromHash = false;
      }
    }

    // Escuchar cambios de historial (navegación atrás / adelante del navegador)
    window.addEventListener('hashchange', applyRouteFromHash);

    // Sincronizar hash al cambiar de vista desde la interfaz
    const originalSetAppView = window.setAppView;
    if (typeof originalSetAppView === 'function') {
      window.setAppView = function(view, opts) {
        const res = originalSetAppView.apply(this, arguments);
        if (res !== false && !isNavigatingFromHash) {
          const targetHash = '#/' + (view === 'menu' ? 'pacientes' : (view === 'documento' ? 'expediente' : view));
          if (window.location.hash !== targetHash) {
            try {
              history.replaceState(null, '', targetHash);
            } catch (e) {
              window.location.hash = targetHash;
            }
          }
        }
        return res;
      };
    }

    // Inicialización al cargar la ventana
    if (document.readyState === 'loading') {
      window.addEventListener('DOMContentLoaded', applyRouteFromHash);
    } else {
      setTimeout(applyRouteFromHash, 160);
    }
  })();
`;

if (!content.includes('initAcheDeclarativeRouter')) {
  content = content.replace('</body>', `${routerSnippet}\n</body>`);
  fs.writeFileSync(file, content, 'utf8');
  console.log('Successfully injected Declarative Router into ache-swift index.html');
} else {
  console.log('Declarative Router already present in ache-swift index.html');
}
