import fs from 'fs';
import path from 'path';

const filePath = 'c:/Users/Jose/OneDrive/Desktop/ache-swift/instituciones-manager.js';
let content = fs.readFileSync(filePath, 'utf8');

// 1. Add selectFontInModal and executeNavAction definitions and wire them up in attachModalEventListeners
// Let's find where attachModalEventListeners or the fontBtns event listener is:
const oldFontSnippet = `      // Botones de Familia Tipográfica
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
      });`;

const newFontSnippet = `      // Función para aplicar y demostrar visualmente la tipografía seleccionada
      function selectFontInModal(fontId) {
        if (!fontId) fontId = 'Inter';
        ensureGoogleFontsLoaded();
        var foundFont = FONT_CATALOG.find(function (f) { return f.id === fontId; }) || FONT_CATALOG[0];
        var cssFamily = foundFont.css;

        var fontBtns = modalBackdrop.querySelectorAll('.font-opt-btn');
        fontBtns.forEach(function (b) {
          if (b.getAttribute('data-font') === fontId) {
            b.style.border = '2px solid #0284c7';
            b.style.background = '#e0f2fe';
            b.style.color = '#0369a1';
            b.classList.add('active');
          } else {
            b.style.border = '1px solid #cbd5e1';
            b.style.background = '#fff';
            b.style.color = '#0f172a';
            b.classList.remove('active');
          }
        });

        var activeBadge = document.getElementById('ache_hub_active_font_badge');
        if (activeBadge) activeBadge.textContent = foundFont.name;

        var fontIndicator = document.getElementById('ache_hub_font_indicator');
        if (fontIndicator) fontIndicator.textContent = 'Fuente: ' + foundFont.name + ' (' + foundFont.cat + ')';

        var sampleBox = document.getElementById('ache_hub_sample_box');
        if (sampleBox) {
          sampleBox.style.fontFamily = cssFamily;
        }
        ['ache_hub_sample_sec', 'ache_hub_sample_lbl', 'ache_hub_sample_val', 'ache_hub_sample_chars'].forEach(function (id) {
          var el = document.getElementById(id);
          if (el) el.style.fontFamily = cssFamily;
        });
      }

      // Eventos para selección de fuentes (soporta Click y Touch sin demoras en Tablets)
      var fontBtns = modalBackdrop.querySelectorAll('.font-opt-btn');
      fontBtns.forEach(function (fb) {
        var handled = false;
        function handleFontSelect(e) {
          if (handled) return;
          handled = true;
          setTimeout(function () { handled = false; }, 200);
          var font = fb.getAttribute('data-font');
          selectFontInModal(font);
        }
        fb.addEventListener('click', handleFontSelect);
        fb.addEventListener('touchend', handleFontSelect, { passive: true });
      });

      // Eventos de Navegación a Módulos y Vistas (Tab 4) para Tablets y PC
      var navBtns = modalBackdrop.querySelectorAll('.ache-nav-btn');
      navBtns.forEach(function (btn) {
        var handled = false;
        function handleNavClick(e) {
          if (handled) return;
          handled = true;
          setTimeout(function () { handled = false; }, 300);
          if (e && e.cancelable) e.preventDefault();
          var act = btn.getAttribute('data-nav-act');
          executeNavAction(act);
        }
        btn.addEventListener('click', handleNavClick);
        btn.addEventListener('touchend', handleNavClick, { passive: false });
      });`;

if (!content.includes(oldFontSnippet)) {
  console.error('Could not find oldFontSnippet in instituciones-manager.js!');
  process.exit(1);
}
content = content.replace(oldFontSnippet, newFontSnippet);

// 2. Also update populateModalWithValues to use selectFontInModal
const oldPopulateTypo = `    // Tipografía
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
    if (sampleVal) sampleVal.style.fontSize = (format.valSize || 12.5) + 'px';`;

const newPopulateTypo = `    // Tipografía
    var activeFont = format.fontFamily || 'Inter';
    ensureGoogleFontsLoaded();
    var foundFont = FONT_CATALOG.find(function (f) { return f.id === activeFont; }) || FONT_CATALOG[0];
    var cssFamily = foundFont.css;

    var fontBtns = document.querySelectorAll('#ache_hub_font_options .font-opt-btn');
    fontBtns.forEach(function (btn) {
      if (btn.getAttribute('data-font') === activeFont) {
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

    var activeBadge = document.getElementById('ache_hub_active_font_badge');
    if (activeBadge) activeBadge.textContent = foundFont.name;

    var fontIndicator = document.getElementById('ache_hub_font_indicator');
    if (fontIndicator) fontIndicator.textContent = 'Fuente: ' + foundFont.name + ' (' + foundFont.cat + ')';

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

    // Demostración y muestras en vivo
    var sampleBox = document.getElementById('ache_hub_sample_box');
    if (sampleBox) sampleBox.style.fontFamily = cssFamily;

    var sampleSec = document.getElementById('ache_hub_sample_sec');
    if (sampleSec) {
      sampleSec.style.fontSize = (format.secTitleSize || 12) + 'px';
      sampleSec.style.fontFamily = cssFamily;
    }
    var sampleLbl = document.getElementById('ache_hub_sample_lbl');
    if (sampleLbl) {
      sampleLbl.style.fontSize = (format.lblSize || 9) + 'px';
      sampleLbl.style.fontFamily = cssFamily;
    }
    var sampleVal = document.getElementById('ache_hub_sample_val');
    if (sampleVal) {
      sampleVal.style.fontSize = (format.valSize || 12.5) + 'px';
      sampleVal.style.fontFamily = cssFamily;
    }
    var sampleChars = document.getElementById('ache_hub_sample_chars');
    if (sampleChars) sampleChars.style.fontFamily = cssFamily;`;

if (!content.includes(oldPopulateTypo)) {
  console.error('Could not find oldPopulateTypo in instituciones-manager.js!');
  process.exit(1);
}
content = content.replace(oldPopulateTypo, newPopulateTypo);

// 3. Define executeNavAction function and expose closeFormatModal + executeNavAction on window
const navActionCode = `  // Ejecución segura de navegación para botones de Módulos y Sistema (Tab 4)
  function executeNavAction(act) {
    if (!act) return;
    closeFormatModal();

    setTimeout(function () {
      switch (act) {
        case 'view-doc':
          if (typeof window.setAppView === 'function') {
            window.setAppView('documento', { force: true });
          } else if (typeof setAppView === 'function') {
            setAppView('documento', { force: true });
          }
          break;

        case 'view-patients':
          if (typeof window.irAMenuPrincipal === 'function') {
            window.irAMenuPrincipal();
          } else if (typeof window.setAppView === 'function') {
            window.setAppView('menu', { force: true });
          } else if (typeof setAppView === 'function') {
            setAppView('menu', { force: true });
          }
          break;

        case 'view-queue':
          if (typeof window.setAppView === 'function') {
            window.setAppView('recepcion', { force: true });
          } else if (typeof setAppView === 'function') {
            setAppView('recepcion', { force: true });
          }
          break;

        case 'act-patient-hub':
          if (typeof window.verHistorialPacienteActivo === 'function') {
            window.verHistorialPacienteActivo();
          } else if (typeof window.abrirModalPaciente === 'function') {
            window.abrirModalPaciente(null, true);
          } else if (typeof window.toast === 'function') {
            window.toast('Selecciona un paciente en el censo para ver su expediente');
          }
          break;

        case 'act-trash':
          if (typeof window.abrirPapelera === 'function') {
            window.abrirPapelera();
          }
          break;

        case 'act-insurers':
          if (typeof window.abrirGestorAseguradoras === 'function') {
            window.abrirGestorAseguradoras();
          }
          break;

        case 'act-cloud':
          if (typeof window.abrirConfigNube === 'function') {
            window.abrirConfigNube();
          } else if (typeof window.abrirCloudModal === 'function') {
            window.abrirCloudModal();
          }
          break;

        case 'act-themes':
          if (typeof window.abrirCustomizadorTema === 'function') {
            window.abrirCustomizadorTema();
          } else if (typeof window.abrirModalDiseno === 'function') {
            window.abrirModalDiseno();
          }
          break;

        case 'act-shortcuts':
          if (typeof window.abrirAsignarComandos === 'function') {
            window.abrirAsignarComandos();
          } else if (typeof window.abrirModalAtajos === 'function') {
            window.abrirModalAtajos();
          }
          break;

        case 'act-quality':
          if (typeof window.abrirQualitySuite === 'function') {
            window.abrirQualitySuite();
          } else if (typeof window.validarExpedienteNOM === 'function') {
            window.validarExpedienteNOM();
          }
          break;

        default:
          console.warn('[AcheHub] Acción no reconocida:', act);
      }
    }, 60);
  }

  window.executeNavAction = executeNavAction;
  window.closeFormatModal = closeFormatModal;
  window.openFormatModal = openFormatModal;
`;

// Insert navActionCode right after function closeFormatModal
const closeFuncPattern = `  function closeFormatModal() {
    var backdrop = document.getElementById('ache_format_modal_backdrop');
    if (backdrop) {
      backdrop.setAttribute('hidden', '');
      backdrop.classList.remove('show');
      backdrop.style.display = 'none';
    }
  }`;

if (!content.includes(closeFuncPattern)) {
  console.error('Could not find closeFuncPattern in instituciones-manager.js!');
  process.exit(1);
}

content = content.replace(closeFuncPattern, closeFuncPattern + '\n\n' + navActionCode);

// 4. Also add fallback inline onclick on each ache-nav-btn in the Tab 4 HTML template
content = content.replace(/data-nav-act="([^"]+)"/g, 'data-nav-act="$1" onclick="window.executeNavAction && window.executeNavAction(\'$1\')"');

fs.writeFileSync(filePath, content, 'utf8');
console.log('Successfully patched instituciones-manager.js with font demo and navigation logic!');
