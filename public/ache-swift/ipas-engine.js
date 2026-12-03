/**
 * IPAS Engine (Interrogatorio por Aparatos y Sistemas)
 * Ache-Swift / MediSwift Clinical Platform
 *
 * Características:
 * 1. Casillas de síntomas por aparato.
 * 2. Al marcar positivo: genera automáticamente "Refiere [síntoma]" + campo editable para tiempo de evolución + campo libre para detalle.
 * 3. Si no se especifica detalle, queda solo "refiere [síntoma]". Al escribir detalle, se agrega con semántica y orden adecuados.
 * 4. Al no marcar una casilla: se anota en negativo en bloque por aparato: "niega disnea, niega tos".
 * 5. Reordenamiento automático por frecuencia de positivos (el aparato con más casillas sube a la cima).
 * 6. Reordenamiento diferido: no ocurre mientras se edita, únicamente al retirar el focus de la sección completa.
 * 7. Doble nivel de focus: general (congela el orden) y subfocus (mantiene fija la fila en edición).
 */

(function () {
  'use strict';

  var SYSTEMS = [
    {
      id: 'dig',
      name: 'DIGESTIVO',
      detailName: 'dig_det',
      checks: [
        { name: 'dig_dolor', label: 'Dolor' },
        { name: 'dig_naus', label: 'Náuseas' },
        { name: 'dig_vom', label: 'Vómito' },
        { name: 'dig_diar', label: 'Diarrea' },
        { name: 'dig_estr', label: 'Estreñimiento' },
        { name: 'dig_agr', label: 'Agruras' },
        { name: 'dig_dist', label: 'Distensión' },
        { name: 'dig_mel', label: 'Melena' },
        { name: 'dig_hem', label: 'Hematemesis' }
      ]
    },
    {
      id: 'resp',
      name: 'RESPIRATORIO',
      detailName: 'resp_det',
      checks: [
        { name: 'resp_tos', label: 'Tos' },
        { name: 'resp_disn', label: 'Disnea' },
        { name: 'resp_dolor', label: 'Dolor torácico' },
        { name: 'resp_exp', label: 'Expectoración' },
        { name: 'resp_hem', label: 'Hemoptisis' },
        { name: 'resp_sib', label: 'Sibilancias' }
      ]
    },
    {
      id: 'cv',
      name: 'CARDIOVASCULAR',
      detailName: 'cv_det',
      checks: [
        { name: 'cv_palp', label: 'Palpitaciones' },
        { name: 'cv_dolor', label: 'Dolor precordial' },
        { name: 'cv_disn', label: 'Disnea esfuerzo' },
        { name: 'cv_edema', label: 'Edema' },
        { name: 'cv_sinc', label: 'Síncope' },
        { name: 'cv_clau', label: 'Claudicación' }
      ]
    },
    {
      id: 'gu',
      name: 'GENITOURINARIO',
      detailName: 'gu_det',
      checks: [
        { name: 'gu_disu', label: 'Disuria' },
        { name: 'gu_pola', label: 'Polaquiuria' },
        { name: 'gu_hem', label: 'Hematuria' },
        { name: 'gu_sec', label: 'Secreción' },
        { name: 'gu_inc', label: 'Incontinencia' },
        { name: 'gu_lumb', label: 'Dolor lumbar' },
        { name: 'gu_disp', label: 'Dispareunia' }
      ]
    },
    {
      id: 'sn',
      name: 'SISTEMA NERVIOSO',
      detailName: 'sn_det',
      checks: [
        { name: 'sn_cef', label: 'Cefalea' },
        { name: 'sn_mar', label: 'Mareo' },
        { name: 'sn_ver', label: 'Vértigo' },
        { name: 'sn_conv', label: 'Convulsiones' },
        { name: 'sn_par', label: 'Parestesias' },
        { name: 'sn_deb', label: 'Debilidad' },
        { name: 'sn_vis', label: 'Alt. visión/audición/olfato' }
      ]
    },
    {
      id: 'me',
      name: 'MÚSCULO-ESQUELÉTICO',
      detailName: 'me_det',
      checks: [
        { name: 'me_mia', label: 'Mialgias' },
        { name: 'me_art', label: 'Artralgias' },
        { name: 'me_rig', label: 'Rigidez' },
        { name: 'me_lim', label: 'Limitación mov' },
        { name: 'me_con', label: 'Contractura' },
        { name: 'me_dol', label: 'Dolor cervical/dorsal/lumbar' }
      ]
    },
    {
      id: 'en',
      name: 'ENDÓCRINO / METAB.',
      detailName: 'en_det',
      checks: [
        { name: 'en_poliu', label: 'Poliuria' },
        { name: 'en_polid', label: 'Polidipsia' },
        { name: 'en_polif', label: 'Polifagia' },
        { name: 'en_peso', label: 'Pérdida/ganancia peso' },
        { name: 'en_temp', label: 'Intol. calor/frío' }
      ]
    },
    {
      id: 'piel',
      name: 'PIEL Y ANEXOS',
      detailName: 'piel_det',
      checks: [
        { name: 'piel_pru', label: 'Prurito' },
        { name: 'piel_eru', label: 'Erupciones' },
        { name: 'piel_ulc', label: 'Úlceras' },
        { name: 'piel_col', label: 'Cambio coloración' },
        { name: 'piel_cab', label: 'Caída cabello' }
      ]
    },
    {
      id: 'hem',
      name: 'HEMATOLÓGICO',
      detailName: 'hem_det',
      checks: [
        { name: 'hem_sang', label: 'Sangrado fácil' },
        { name: 'hem_equ', label: 'Equimosis' },
        { name: 'hem_pet', label: 'Petequias' },
        { name: 'hem_ade', label: 'Adenopatías' }
      ]
    }
  ];

  function formatSingleSymptom(label, evol, det) {
    var name = label.toLowerCase().trim();
    var cleanEvol = (evol || '').trim();
    var cleanDet = (det || '').trim();

    var text = 'refiere ' + name;

    if (cleanEvol) {
      if (/^de\s+/i.test(cleanEvol) || /^desde\s+/i.test(cleanEvol) || /^hace\s+/i.test(cleanEvol)) {
        if (/evolución/i.test(cleanEvol)) {
          text += ' ' + cleanEvol;
        } else {
          text += ' ' + cleanEvol + ' de evolución';
        }
      } else {
        if (/evolución/i.test(cleanEvol)) {
          text += ' de ' + cleanEvol;
        } else {
          text += ' de ' + cleanEvol + ' de evolución';
        }
      }
    }

    if (cleanDet) {
      if (/^[,\-:]/.test(cleanDet)) {
        text += cleanDet;
      } else {
        text += ', ' + cleanDet;
      }
    }

    return text;
  }

  function buildNarrativeForRow(sys, row) {
    var positiveChecks = [];
    var negativeChecks = [];

    sys.checks.forEach(function (c) {
      var chk = row.querySelector('input[type="checkbox"][name="' + c.name + '"]');
      if (chk && chk.checked) {
        positiveChecks.push(c);
      } else {
        negativeChecks.push(c);
      }
    });

    var parts = [];

    // 1. Positivos
    if (positiveChecks.length > 0) {
      var posPhrases = positiveChecks.map(function (c) {
        var evolEl = row.querySelector('input[name="' + c.name + '_evol"]');
        var detEl = row.querySelector('input[name="' + c.name + '_det"]');
        var evol = evolEl ? evolEl.value : '';
        var det = detEl ? detEl.value : '';
        var sentence = formatSingleSymptom(c.label, evol, det);
        return sentence.charAt(0).toUpperCase() + sentence.slice(1);
      });
      parts.push(posPhrases.map(function (p) { return p.endsWith('.') ? p : (p + '.'); }).join(' '));
    }

    // 2. Negativos en bloque
    if (negativeChecks.length > 0) {
      var negList = negativeChecks.map(function (c) {
        return 'niega ' + c.label.toLowerCase().trim();
      }).join(', ');
      var negSentence = negList.charAt(0).toUpperCase() + negList.slice(1) + '.';
      parts.push(negSentence);
    }

    return parts.join(' ');
  }

  function updatePositivesPanel(sys, row, initialValues) {
    var panel = row.querySelector('.sys-positives-panel');
    if (!panel) return;

    var positiveChecks = [];
    sys.checks.forEach(function (c) {
      var chk = row.querySelector('input[type="checkbox"][name="' + c.name + '"]');
      if (chk && chk.checked) positiveChecks.push(c);
    });

    // Actualizar badge
    var badge = row.querySelector('.sys-badge-pos');
    if (badge) {
      if (positiveChecks.length > 0) {
        badge.textContent = positiveChecks.length + ' positivo' + (positiveChecks.length > 1 ? 's' : '');
        badge.style.display = 'inline-block';
      } else {
        badge.style.display = 'none';
      }
    }

    if (positiveChecks.length === 0) {
      panel.style.display = 'none';
      panel.innerHTML = '';
      return;
    }

    panel.style.display = 'flex';

    // Para cada síntoma positivo, mantener o crear fila
    var existingNames = new Set();
    panel.querySelectorAll('.sys-pos-item').forEach(function (item) {
      var name = item.getAttribute('data-chk-name');
      var stillPos = positiveChecks.some(function (c) { return c.name === name; });
      if (!stillPos) {
        item.remove();
      } else {
        existingNames.add(name);
      }
    });

    positiveChecks.forEach(function (c) {
      var evolVal = initialValues && initialValues[c.name + '_evol'] != null ? String(initialValues[c.name + '_evol']) : '';
      var detVal = initialValues && initialValues[c.name + '_det'] != null ? String(initialValues[c.name + '_det']) : '';
      if (existingNames.has(c.name)) {
        if (initialValues) {
          var exItem = panel.querySelector('.sys-pos-item[data-chk-name="' + c.name + '"]');
          if (exItem) {
            var exEvol = exItem.querySelector('input[name="' + c.name + '_evol"]');
            var exDet = exItem.querySelector('input[name="' + c.name + '_det"]');
            if (exEvol) exEvol.value = evolVal;
            if (exDet) exDet.value = detVal;
          }
        }
        return;
      }

      var div = document.createElement('div');
      div.className = 'sys-pos-item';
      div.setAttribute('data-chk-name', c.name);

      div.innerHTML =
        '<div class="sys-pos-lbl">Refiere ' + c.label.toLowerCase() + '</div>' +
        '<input type="text" name="' + c.name + '_evol" placeholder="" class="sys-input-evol" value="' + evolVal.replace(/&/g, '&amp;').replace(/"/g, '&quot;') + '">' +
        '<input type="text" name="' + c.name + '_det" placeholder="" class="sys-input-det" value="' + detVal.replace(/&/g, '&amp;').replace(/"/g, '&quot;') + '">';

      // Event listeners para actualizar narrativa
      div.querySelectorAll('input').forEach(function (input) {
        input.addEventListener('input', function () {
          var textarea = row.querySelector('textarea[name="' + sys.detailName + '"]');
          if (textarea) {
            textarea.value = buildNarrativeForRow(sys, row);
            if (typeof autoGrowTextarea === 'function') autoGrowTextarea(textarea);
          }
        });
      });

      panel.appendChild(div);
    });
  }

  function reorderIpasRows() {
    var container = document.getElementById('sec-ipas');
    if (!container) return;
    var rowsContainer = container.querySelector('#ipas-rows-container') || container;
    var rows = Array.from(rowsContainer.querySelectorAll('.row-sys[data-sys-id]'));
    if (!rows.length) return;

    var scored = rows.map(function (row, idx) {
      var checkedCount = row.querySelectorAll('input[type="checkbox"]:checked').length;
      return { row: row, count: checkedCount, originalIdx: idx };
    });

    scored.sort(function (a, b) {
      if (b.count !== a.count) return b.count - a.count;
      return a.originalIdx - b.originalIdx;
    });

    var orderChanged = false;
    for (var i = 0; i < scored.length; i++) {
      if (scored[i].row !== rows[i]) {
        orderChanged = true;
        break;
      }
    }
    if (!orderChanged) return;

    var frag = document.createDocumentFragment();
    scored.forEach(function (item) {
      frag.appendChild(item.row);
    });
    rowsContainer.appendChild(frag);
  }

  function initIpasEngine() {
    var container = document.getElementById('sec-ipas');
    if (!container) return;

    var isSectionFocused = false;
    var activeSubfocus = null;
    var blurTimeout = null;

    // Escuchar focusin
    container.addEventListener('focusin', function (e) {
      if (blurTimeout) {
        clearTimeout(blurTimeout);
        blurTimeout = null;
      }
      isSectionFocused = true;
      var row = e.target.closest('.row-sys');
      if (row) {
        var sysId = row.getAttribute('data-sys-id');
        activeSubfocus = sysId;
        container.querySelectorAll('.row-sys').forEach(function (r) {
          r.classList.toggle('subfocus-active', r === row);
        });
        var indicator = document.getElementById('ipas-focus-indicator');
        if (indicator) {
          var sys = SYSTEMS.find(function (s) { return s.id === sysId; });
          indicator.textContent = 'Editando: ' + (sys ? sys.name : sysId);
          indicator.style.display = 'inline-block';
        }
      }
    });

    // Escuchar focusout
    container.addEventListener('focusout', function (e) {
      var related = e.relatedTarget;
      if (container.contains(related)) {
        var row = related ? related.closest('.row-sys') : null;
        if (row) {
          activeSubfocus = row.getAttribute('data-sys-id');
          container.querySelectorAll('.row-sys').forEach(function (r) {
            r.classList.toggle('subfocus-active', r === row);
          });
          var indicator = document.getElementById('ipas-focus-indicator');
          if (indicator) {
            var sys = SYSTEMS.find(function (s) { return s.id === activeSubfocus; });
            indicator.textContent = 'Editando: ' + (sys ? sys.name : activeSubfocus);
          }
        }
        return;
      }

      // Si el foco salió de toda la sección 8
      if (blurTimeout) clearTimeout(blurTimeout);
      blurTimeout = setTimeout(function () {
        if (!container.contains(document.activeElement)) {
          isSectionFocused = false;
          activeSubfocus = null;
          container.querySelectorAll('.row-sys').forEach(function (r) {
            r.classList.remove('subfocus-active');
          });
          var indicator = document.getElementById('ipas-focus-indicator');
          if (indicator) indicator.style.display = 'none';

          // REORDENAMIENTO DIFERIDO POR FRECUENCIA DE CASILLAS
          reorderIpasRows();
        }
      }, 120);
    });

    // Inicializar cada fila de sistema
    SYSTEMS.forEach(function (sys) {
      var row = container.querySelector('.row-sys[data-sys-id="' + sys.id + '"]');
      if (!row) return;

      var checks = row.querySelectorAll('input[type="checkbox"]');
      var textarea = row.querySelector('textarea[name="' + sys.detailName + '"]');

      checks.forEach(function (chk) {
        chk.addEventListener('change', function () {
          updatePositivesPanel(sys, row);
          if (textarea) {
            textarea.value = buildNarrativeForRow(sys, row);
            if (typeof autoGrowTextarea === 'function') autoGrowTextarea(textarea);
          }
        });
      });
    });

    function resetIpas() {
      var rowsContainer = container.querySelector('#ipas-rows-container') || container;
      var currentRows = Array.from(rowsContainer.querySelectorAll('.row-sys[data-sys-id]'));
      var desiredRows = [];
      SYSTEMS.forEach(function (sys) {
        var row = container.querySelector('.row-sys[data-sys-id="' + sys.id + '"]');
        if (!row) return;
        desiredRows.push(row);
        row.classList.remove('subfocus-active');
        row.querySelectorAll('input[type="checkbox"]').forEach(function (chk) { chk.checked = false; });
        var panel = row.querySelector('.sys-positives-panel');
        if (panel) {
          panel.innerHTML = '';
          panel.style.display = 'none';
        }
        var badge = row.querySelector('.sys-badge-pos');
        if (badge) {
          badge.textContent = '';
          badge.style.display = 'none';
        }
      });
      var needsReorder = desiredRows.length === currentRows.length && desiredRows.some(function (r, idx) { return r !== currentRows[idx]; });
      if (needsReorder && rowsContainer) {
        var frag = document.createDocumentFragment();
        desiredRows.forEach(function (row) {
          if (row.parentNode === rowsContainer) frag.appendChild(row);
        });
        rowsContainer.appendChild(frag);
      }
      var indicator = document.getElementById('ipas-focus-indicator');
      if (indicator) indicator.style.display = 'none';
    }

    // Hook a setFormData si existe
    if (typeof window.setFormData === 'function') {
      var originalSetFormData = window.setFormData;
      window.setFormData = function (data) {
        var res = originalSetFormData.apply(this, arguments);
        try {
          SYSTEMS.forEach(function (sys) {
            var row = container.querySelector('.row-sys[data-sys-id="' + sys.id + '"]');
            if (row) updatePositivesPanel(sys, row, data || {});
          });
          reorderIpasRows();
        } catch (e) {
          console.error('[IPAS] Error al sincronizar con setFormData', e);
        }
        return res;
      };
    }

    // Exponer API global
    window.AcheIpas = {
      reorder: reorderIpasRows,
      reset: resetIpas,
      syncAll: function (initialData) {
        SYSTEMS.forEach(function (sys) {
          var row = container.querySelector('.row-sys[data-sys-id="' + sys.id + '"]');
          if (row) updatePositivesPanel(sys, row, initialData || {});
        });
        reorderIpasRows();
      }
    };
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initIpasEngine);
  } else {
    initIpasEngine();
  }
})();
