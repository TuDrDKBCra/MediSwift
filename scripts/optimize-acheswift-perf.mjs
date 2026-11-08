import fs from 'fs';

const filePath = 'C:/Users/Jose/OneDrive/Desktop/ache-swift/index.html';
let content = fs.readFileSync(filePath, 'utf8');

// Normalize line endings to \n temporarily for easy matching, then we can save cleanly
const isCRLF = content.includes('\r\n');
if (isCRLF) {
  content = content.replace(/\r\n/g, '\n');
}

// 1. Invalidate & Indexing
const oldCacheBlock = `let _cachedHistorial = null;

function invalidateHistorialCache() {
  _cachedHistorial = null;
}`;

const newCacheBlock = `let _cachedHistorial = null;
let _cachedPacientesAgrupados = null;

function defineNonEnum(obj, key, val) {
  try {
    Object.defineProperty(obj, key, {
      value: val,
      writable: true,
      configurable: true,
      enumerable: false
    });
  } catch (e) {
    obj[key] = val;
  }
}

function indexHistorialItem(item) {
  if (!item) return item;
  if (!item._sortKey) {
    defineNonEnum(item, '_sortKey', historialFechaSortKey(item));
  }
  if (!item._normKey) {
    const nom = item.nombre || '';
    const dx = item.dx || (item.data && (item.data.dx || item.data.ne_dx || item.data.ic_diagnostico || item.data.rm_dx)) || '';
    const pk = item.patientKey || '';
    const aseg = item.aseguradora || (item.data && item.data.aseguradora) || '';
    defineNonEnum(item, '_normKey', normBusqueda(nom + ' ' + dx + ' ' + pk + ' ' + aseg));
    defineNonEnum(item, '_normAseg', normBusqueda(aseg));
    defineNonEnum(item, '_normDocTipo', (item.tipo || (item.data && item.data._doc_tipo) || '').toLowerCase());
    defineNonEnum(item, '_fechaSlice', String(item.fecha || (item.data ? (item.data.fecha_hc || item.data.ne_fecha || item.data.ic_fecha_hora) : '') || '').slice(0, 10));
    const rawNom = (nom || 'PACIENTE SIN NOMBRE').trim();
    defineNonEnum(item, '_groupKey', (pk || rawNom).toString().toUpperCase().normalize('NFD').replace(/[\\u0300-\\u036f]/g, ''));
  }
  return item;
}

function invalidateHistorialCache() {
  _cachedHistorial = null;
  _cachedPacientesAgrupados = null;
}`;

if (content.includes(oldCacheBlock)) {
  content = content.replace(oldCacheBlock, newCacheBlock);
  console.log('✓ 1. Cache block updated');
} else {
  console.error('✗ 1. Cache block NOT found');
}

// 1b. getHistorial indexing loop
const oldGetHistorial = `      const arr = JSON.parse(raw);
      if (Array.isArray(arr)) {
        arr._clinicKey = clinicKey;
        _cachedHistorial = arr;
        return _cachedHistorial;
      }`;

const newGetHistorial = `      const arr = JSON.parse(raw);
      if (Array.isArray(arr)) {
        arr._clinicKey = clinicKey;
        for (let i = 0; i < arr.length; i++) {
          indexHistorialItem(arr[i]);
        }
        _cachedHistorial = arr;
        return _cachedHistorial;
      }`;

if (content.includes(oldGetHistorial)) {
  content = content.replace(oldGetHistorial, newGetHistorial);
  console.log('✓ 1b. getHistorial indexing updated');
} else {
  console.error('✗ 1b. getHistorial NOT found');
}

// 2. getPacientesAgrupados caching
const oldAgrupados = `function getPacientesAgrupados() {
  const map = new Map();
  getHistorial().forEach(h => {
    const key = h.patientKey || patientKeyFromNombre(h.nombre);
    if (!key) return;
    if (!map.has(key)) {
      map.set(key, {
        key,
        nombre: h.nombre,
        edad: h.edad || '',
        genero: h.genero || '',
        aseguradora: h.aseguradora || '',
        docs: []
      });
    }
    const p = map.get(key);
    p.docs.push(h);
    if (h.edad) p.edad = h.edad;
    if (h.genero) p.genero = h.genero;
    if (h.aseguradora) p.aseguradora = h.aseguradora;
    // preferir nombre más completo
    if ((h.nombre || '').length > (p.nombre || '').length) p.nombre = h.nombre;
  });
  // ordenar docs por fecha desc
  map.forEach(p => {
    p.docs.sort((a, b) => String(b.fecha || '').localeCompare(String(a.fecha || '')) || (b.id - a.id));
  });
  return Array.from(map.values()).sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));
}`;

const newAgrupados = `function getPacientesAgrupados() {
  const hist = getHistorial();
  if (_cachedPacientesAgrupados && _cachedPacientesAgrupados._histRef === hist) {
    return _cachedPacientesAgrupados;
  }
  const map = new Map();
  hist.forEach(h => {
    const key = h.patientKey || (h._groupKey ? h._groupKey : patientKeyFromNombre(h.nombre));
    if (!key) return;
    if (!map.has(key)) {
      map.set(key, {
        key,
        nombre: h.nombre,
        edad: h.edad || '',
        genero: h.genero || '',
        aseguradora: h.aseguradora || '',
        docs: []
      });
    }
    const p = map.get(key);
    p.docs.push(h);
    if (h.edad) p.edad = h.edad;
    if (h.genero) p.genero = h.genero;
    if (h.aseguradora) p.aseguradora = h.aseguradora;
    // preferir nombre más completo
    if ((h.nombre || '').length > (p.nombre || '').length) p.nombre = h.nombre;
  });
  // ordenar docs por fecha desc
  map.forEach(p => {
    if (p.docs.length > 1) {
      p.docs.sort((a, b) => String(b.fecha || '').localeCompare(String(a.fecha || '')) || (b.id - a.id));
    }
  });
  const res = Array.from(map.values()).sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));
  res._histRef = hist;
  _cachedPacientesAgrupados = res;
  return res;
}`;

if (content.includes(oldAgrupados)) {
  content = content.replace(oldAgrupados, newAgrupados);
  console.log('✓ 2. getPacientesAgrupados updated');
} else {
  console.error('✗ 2. getPacientesAgrupados NOT found');
}

// 3. onHistorialFilterChange debouncing + getHistorialFiltrado and getPacientesAgrupadosFiltrados fast path
const oldFiltersAndGrouping = `function onHistorialFilterChange() {
  const q = document.getElementById('q_filter_hist')?.value || '';
  const aseg = document.getElementById('aseg_filter_hist')?.value || '';
  const docTipo = document.getElementById('tipo_filter_hist')?.value || '';
  const desde = document.getElementById('desde_filter_hist')?.value || '';
  const hasta = document.getElementById('hasta_filter_hist')?.value || '';

  setUiPrefs({
    historialFilters: { q, aseg, docTipo, desde, hasta }
  });
  actualizarHintFiltrosHistorial();
  renderHistorial();
}

/** Quita todos los filtros de búsqueda de pacientes (sin valores por defecto). */
function limpiarFiltrosHistorial() {
  const ids = ['q_filter_hist', 'aseg_filter_hist', 'tipo_filter_hist', 'desde_filter_hist', 'hasta_filter_hist'];
  ids.forEach(id => {
    const el = document.getElementById(id);
    if (!el) return;
    if (el.tagName === 'SELECT') el.selectedIndex = 0;
    else el.value = '';
  });
  setUiPrefs({
    historialFilters: { q: '', aseg: '', docTipo: '', desde: '', hasta: '' }
  });
  actualizarHintFiltrosHistorial();
  renderHistorial();
  toast('Filtros quitados · listado completo en orden cronológico');
}
window.limpiarFiltrosHistorial = limpiarFiltrosHistorial;

function actualizarHintFiltrosHistorial() {
  const hint = document.getElementById('hist_filtros_hint');
  if (!hint) return;
  const f = getUiPrefs().historialFilters || {};
  const activos = [f.q, f.aseg, f.docTipo, f.desde, f.hasta].filter(v => v && String(v).trim()).length;
  if (!activos) {
    hint.textContent = 'Sin filtros · orden cronológico (más reciente primero)';
    hint.style.color = '#64748b';
  } else {
    hint.textContent = activos + ' filtro(s) activo(s) · pulse «Quitar filtros» para ver todos · orden cronológico';
    hint.style.color = '#0369a1';
  }
}

function filtrarHoyHistorial() {
  const hoyStr = localISODate();
  const d = document.getElementById('desde_filter_hist');
  const h = document.getElementById('hasta_filter_hist');
  if (d) d.value = hoyStr;
  if (h) h.value = hoyStr;
  onHistorialFilterChange();
}

function getHistorialFiltrado() {
  let hist = getHistorial().slice();
  // Orden cronológico: fecha (desc) y luego id (desc) — más reciente primero
  hist.sort((a, b) => historialFechaSortKey(b).localeCompare(historialFechaSortKey(a)));

  const f = getUiPrefs().historialFilters || {};
  const qNorm = normBusqueda(f.q || '');

  return hist.filter(item => {
    if (f.aseg && String(f.aseg).trim()) {
      const asegItem = (item.aseguradora || (item.data && item.data.expediente) || '').toLowerCase();
      if (asegItem !== String(f.aseg).toLowerCase()) return false;
    }
    if (f.docTipo) {
      const t = (item.tipo || (item.data && item.data._doc_tipo) || '').toLowerCase();
      if (f.docTipo === 'hc' && !t.includes('hc') && !t.includes('historia')) return false;
      if (f.docTipo === 'evol' && !t.includes('evol')) return false;
      if (f.docTipo === 'interconsulta' && !t.includes('interconsulta')) return false;
      if (f.docTipo === 'resumen' && !t.includes('resumen')) return false;
    }
    const itemFecha = String(item.fecha || (item.data ? (item.data.fecha_hc || item.data.ne_fecha) : '') || '').slice(0, 10);
    if (f.desde && itemFecha && itemFecha < f.desde) return false;
    if (f.hasta && itemFecha && itemFecha > f.hasta) return false;
    if (qNorm) {
      const nom = normBusqueda(item.nombre);
      const dx = normBusqueda(item.dx || (item.data && (item.data.dx || item.data.ne_dx || item.data.ic_diagnostico)));
      const pk = normBusqueda(item.patientKey);
      const aseg = normBusqueda(item.aseguradora);
      if (!nom.includes(qNorm) && !dx.includes(qNorm) && !pk.includes(qNorm) && !aseg.includes(qNorm)) return false;
    }
    return true;
  });
}

function getPacientesAgrupadosFiltrados() {
  const list = getHistorialFiltrado();
  const groups = {};
  list.forEach(item => {
    const rawNom = (item.nombre || 'PACIENTE SIN NOMBRE').trim();
    const key = (item.patientKey || rawNom).toString().toUpperCase().normalize('NFD').replace(/[\\u0300-\\u036f]/g, '');
    if (!groups[key]) {
      groups[key] = {
        key: key,
        nombre: rawNom,
        items: []
      };
    }
    groups[key].items.push(item);
  });

  // Dentro de cada paciente: cronológico (más reciente primero)
  Object.values(groups).forEach(g => {
    g.items.sort((a, b) => historialFechaSortKey(b).localeCompare(historialFechaSortKey(a)));
  });

  const result = Object.values(groups);
  // Pacientes por última atención (cronológico)
  result.sort((a, b) => historialFechaSortKey(b.items[0]).localeCompare(historialFechaSortKey(a.items[0])));
  return result;
}`;

const newFiltersAndGrouping = `let _histFilterDebounceTimer = null;
function onHistorialFilterChange(immediate) {
  if (immediate) {
    if (_histFilterDebounceTimer) {
      clearTimeout(_histFilterDebounceTimer);
      _histFilterDebounceTimer = null;
    }
    _runHistorialFilterChange();
    return;
  }
  if (_histFilterDebounceTimer) clearTimeout(_histFilterDebounceTimer);
  _histFilterDebounceTimer = setTimeout(() => {
    _histFilterDebounceTimer = null;
    requestAnimationFrame(_runHistorialFilterChange);
  }, 180);
}

function _runHistorialFilterChange() {
  const q = document.getElementById('q_filter_hist')?.value || '';
  const aseg = document.getElementById('aseg_filter_hist')?.value || '';
  const docTipo = document.getElementById('tipo_filter_hist')?.value || '';
  const desde = document.getElementById('desde_filter_hist')?.value || '';
  const hasta = document.getElementById('hasta_filter_hist')?.value || '';

  setUiPrefs({
    historialFilters: { q, aseg, docTipo, desde, hasta }
  });
  actualizarHintFiltrosHistorial();
  window._historialRenderLimit = 35;
  renderHistorial();
}

/** Quita todos los filtros de búsqueda de pacientes (sin valores por defecto). */
function limpiarFiltrosHistorial() {
  const ids = ['q_filter_hist', 'aseg_filter_hist', 'tipo_filter_hist', 'desde_filter_hist', 'hasta_filter_hist'];
  ids.forEach(id => {
    const el = document.getElementById(id);
    if (!el) return;
    if (el.tagName === 'SELECT') el.selectedIndex = 0;
    else el.value = '';
  });
  setUiPrefs({
    historialFilters: { q: '', aseg: '', docTipo: '', desde: '', hasta: '' }
  });
  actualizarHintFiltrosHistorial();
  window._historialRenderLimit = 35;
  renderHistorial();
  toast('Filtros quitados · listado completo en orden cronológico');
}
window.limpiarFiltrosHistorial = limpiarFiltrosHistorial;

function actualizarHintFiltrosHistorial() {
  const hint = document.getElementById('hist_filtros_hint');
  if (!hint) return;
  const f = (typeof getUiPrefs === 'function' ? getUiPrefs().historialFilters : null) || {};
  const activos = [f.q, f.aseg, f.docTipo, f.desde, f.hasta].filter(v => v && String(v).trim()).length;
  if (!activos) {
    hint.textContent = 'Sin filtros · orden cronológico (más reciente primero)';
    hint.style.color = '#64748b';
  } else {
    hint.textContent = activos + ' filtro(s) activo(s) · pulse «Quitar filtros» para ver todos · orden cronológico';
    hint.style.color = '#0369a1';
  }
}

function filtrarHoyHistorial() {
  const hoyStr = localISODate();
  const d = document.getElementById('desde_filter_hist');
  const h = document.getElementById('hasta_filter_hist');
  if (d) d.value = hoyStr;
  if (h) h.value = hoyStr;
  onHistorialFilterChange(true);
}

function getHistorialFiltrado() {
  const hist = getHistorial();
  const f = (typeof getUiPrefs === 'function' ? getUiPrefs().historialFilters : null) || {};
  const qNorm = normBusqueda(f.q || '');
  const hasAseg = Boolean(f.aseg && String(f.aseg).trim());
  const fAsegNorm = hasAseg ? normBusqueda(f.aseg) : '';
  const fDocTipo = (f.docTipo || '').toLowerCase();
  const fDesde = f.desde || '';
  const fHasta = f.hasta || '';

  return hist.filter(item => {
    if (!item) return false;
    if (hasAseg) {
      const asegItem = item._normAseg !== undefined ? item._normAseg : normBusqueda(item.aseguradora || (item.data && item.data.expediente) || '');
      if (asegItem !== fAsegNorm) return false;
    }
    if (fDocTipo) {
      const t = item._normDocTipo !== undefined ? item._normDocTipo : (item.tipo || (item.data && item.data._doc_tipo) || '').toLowerCase();
      if (fDocTipo === 'hc' && !t.includes('hc') && !t.includes('historia')) return false;
      if (fDocTipo === 'evol' && !t.includes('evol')) return false;
      if (fDocTipo === 'interconsulta' && !t.includes('interconsulta')) return false;
      if (fDocTipo === 'resumen' && !t.includes('resumen')) return false;
    }
    const itemFecha = item._fechaSlice !== undefined ? item._fechaSlice : String(item.fecha || (item.data ? (item.data.fecha_hc || item.data.ne_fecha) : '') || '').slice(0, 10);
    if (fDesde && itemFecha && itemFecha < fDesde) return false;
    if (fHasta && itemFecha && itemFecha > fHasta) return false;
    if (qNorm) {
      const normKey = item._normKey !== undefined ? item._normKey : normBusqueda((item.nombre || '') + ' ' + (item.dx || '') + ' ' + (item.patientKey || '') + ' ' + (item.aseguradora || ''));
      if (!normKey.includes(qNorm)) return false;
    }
    return true;
  });
}

function getPacientesAgrupadosFiltrados() {
  const list = getHistorialFiltrado();
  const groups = {};
  for (let i = 0; i < list.length; i++) {
    const item = list[i];
    const key = item._groupKey || (item.patientKey || (item.nombre || 'PACIENTE SIN NOMBRE').trim()).toString().toUpperCase().normalize('NFD').replace(/[\\u0300-\\u036f]/g, '');
    let g = groups[key];
    if (!g) {
      g = groups[key] = {
        key: key,
        nombre: (item.nombre || 'PACIENTE SIN NOMBRE').trim(),
        items: []
      };
    }
    g.items.push(item);
  }

  const result = Object.values(groups);
  for (let i = 0; i < result.length; i++) {
    const g = result[i];
    if (g.items.length > 1) {
      g.items.sort((a, b) => (b._sortKey || historialFechaSortKey(b)).localeCompare(a._sortKey || historialFechaSortKey(a)));
    }
  }

  // Pacientes por última atención (cronológico)
  result.sort((a, b) => {
    const keyB = b.items[0]._sortKey || historialFechaSortKey(b.items[0]);
    const keyA = a.items[0]._sortKey || historialFechaSortKey(a.items[0]);
    return keyB.localeCompare(keyA);
  });
  return result;
}`;

if (content.includes(oldFiltersAndGrouping)) {
  content = content.replace(oldFiltersAndGrouping, newFiltersAndGrouping);
  console.log('✓ 3. Filters and grouping fast path updated');
} else {
  console.error('✗ 3. Filters and grouping NOT found');
}

// 4. renderHistorial progressive chunking + infinite scroll + row helper
const oldRenderHistorial = `function renderHistorial() {
  const box = document.getElementById('historial_tabla');
  if (!box) return;
  const groups = getPacientesAgrupadosFiltrados();
  if (!groups.length) {
    box.innerHTML = \`
      <div style="text-align:center;padding:40px 20px;background:#f8fafc;border-radius:8px;border:1px dashed #cbd5e1;color:#64748b;">
        <div style="font-weight:700;font-size:14px;color:#334155;margin-bottom:4px;">No se encontraron registros de pacientes</div>
        <div style="font-size:12px;">Sin filtros activos se listan todos en orden cronológico. Use «＋ Nueva HC» en un paciente con previa atención, o «+ Nuevo documento».</div>
      </div>\`;
    updateMultiDeleteButtonState();
    updateMenuPacientesBadge(0);
    return;
  }

  let html = \`
    <div class="hist-table-wrap" style="overflow-x:auto;-webkit-overflow-scrolling:touch;border-radius:10px;border:1px solid #cbd5e1;box-shadow:0 1px 3px rgba(0,0,0,0.05);background:#ffffff;">
      <table class="hist-table-responsive" style="width:100%;min-width:960px;border-collapse:collapse;font-size:12.5px;text-align:left;background:#ffffff;table-layout:auto;">
        <thead>
          <tr style="background:#1F4E79;color:#ffffff;font-size:12px;letter-spacing:0.3px;">
            <th class="hist-th-chk" style="padding:10px 8px;text-align:center;width:40px;min-width:40px;">
              <input type="checkbox" id="chk_hist_master" onclick="toggleSeleccionarTodosHistorial(this)" title="Seleccionar/Deseleccionar todos los pacientes">
            </th>
            <th class="hist-th-fecha" style="padding:10px 12px;font-weight:700;white-space:nowrap;min-width:140px;">Última Atención</th>
            <th class="hist-th-paciente" style="padding:10px 12px;font-weight:700;min-width:220px;">Paciente (Expedientes)</th>
            <th class="hist-th-demog" style="padding:10px 12px;font-weight:700;white-space:nowrap;min-width:110px;">Edad / Sexo</th>
            <th class="hist-th-aseg" style="padding:10px 12px;font-weight:700;min-width:110px;">Aseguradora</th>
            <th class="hist-th-dx" style="padding:10px 12px;font-weight:700;min-width:180px;">Último Diagnóstico</th>
            <th class="hist-th-actions" style="padding:10px 12px;font-weight:700;text-align:center;min-width:220px;white-space:nowrap;">Acciones / Historial</th>
          </tr>
        </thead>
        <tbody>\`;

  groups.forEach((g, idx) => {
    const latest = g.items[0];
    const rawFecha = latest.fecha || (latest.data ? (latest.data.fecha_hc || latest.data.ne_fecha || latest.data.ic_fecha_hora) : '');
    const dateFormatted = formatearFechaEmisionDetallada(rawFecha, latest.id);
    const dxText = latest.dx || (latest.data ? (latest.data.dx || latest.data.ne_dx || latest.data.ic_diagnostico || latest.data.rm_dx) : '—');
    const aseg = latest.aseguradora || (latest.data ? latest.data.aseguradora : '') || 'Particular';
    const rowBg = idx % 2 === 0 ? '#ffffff' : '#f8fafc';
    const allIds = g.items.map(x => x.id).join(',');

    html += \`
      <tr class="hist-row-clickable" tabindex="0" role="button"
        data-hist-row="1"
        data-doc-id="\${escapeHtml(String(latest.id))}"
        data-patient-key="\${escapeHtml(String(g.key || ''))}"
        title="Clic para abrir el expediente del paciente"
        style="background:\${rowBg};border-bottom:1px solid #e2e8f0;transition:background 0.15s ease;">
        <td class="hist-cell-checkbox hist-no-row-open" style="padding:10px 8px;text-align:center;width:40px;min-width:40px;" onclick="event.stopPropagation()">
          <input type="checkbox" class="chk-hist-row" value="\${allIds}" onchange="updateMultiDeleteButtonState()" title="Seleccionar para papelera">
        </td>
        <td class="hist-cell-fecha" style="padding:10px 12px;font-weight:600;color:#0f172a;white-space:nowrap;min-width:140px;">
          \${escapeHtml(dateFormatted)}
        </td>
        <td class="hist-cell-paciente" style="padding:10px 12px;min-width:220px;word-break:normal;overflow-wrap:break-word;">
          <div class="hist-pac-name-row" style="font-weight:800;color:#1e3a8a;font-size:13.5px;display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
            <span class="hist-pac-name">\${escapeHtml(g.nombre)}</span>
            <span class="hist-pac-badge" style="font-weight:700;font-size:10.5px;padding:2px 7px;border-radius:12px;background:#dcfce7;color:#166534;border:1px solid #86efac;white-space:nowrap;" title="Atención(es) previa(s) en esta unidad">
              ✓ Previa · \${g.items.length} doc(s)
            </span>
          </div>
        </td>
        <td class="hist-cell-demog" style="padding:10px 12px;color:#475569;white-space:nowrap;min-width:110px;">
          \${escapeHtml([latest.edad ? latest.edad + ' años' : '', latest.genero].filter(Boolean).join(' · ') || '—')}
        </td>
        <td class="hist-cell-aseg" style="padding:10px 12px;min-width:110px;">
          <span class="hist-aseg-badge" style="font-weight:700;font-size:11px;padding:2px 8px;border-radius:12px;background:#f1f5f9;color:#334155;border:1px solid #cbd5e1;white-space:nowrap;">
            \${escapeHtml(aseg)}
          </span>
        </td>
        <td class="hist-cell-dx" style="padding:10px 12px;min-width:180px;max-width:260px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:#334155;" title="\${escapeHtml(dxText)}">
          \${escapeHtml(dxText)}
        </td>
        <td class="hist-cell-actions hist-no-row-open" style="padding:10px 12px;text-align:center;white-space:nowrap;min-width:220px;">
          <div class="hist-row-actions" style="display:inline-flex;gap:5px;align-items:center;flex-wrap:wrap;justify-content:center;">
            <button type="button" class="btn-ui soft-blue" data-hist-act="open-last" data-doc-id="\${escapeHtml(String(latest.id))}" data-patient-key="\${escapeHtml(String(g.key || ''))}" style="padding:4px 8px;font-size:11px;font-weight:700;" title="Consultar última atención">
              Abrir
            </button>
            <button type="button" class="btn-ui primary" data-hist-act="nueva-hc" data-patient-key="\${escapeHtml(String(g.key || ''))}" style="padding:4px 8px;font-size:11px;font-weight:700;display:inline-flex;align-items:center;gap:4px;" title="Nueva HC con ficha del paciente">
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="12" y1="5" x2="12" y2="19"></line><line x1="5" y1="12" x2="19" y2="12"></line></svg>Nueva HC
            </button>
            <button type="button" class="btn-ui muted" data-hist-act="previa" data-patient-key="\${escapeHtml(String(g.key || ''))}" style="padding:4px 8px;font-size:11px;font-weight:700;" title="Ver todas las atenciones previas">
              Previa (\${g.items.length})
            </button>
            <button type="button" class="btn-ui muted" data-hist-act="papelera" data-patient-key="\${escapeHtml(String(g.key || ''))}" style="padding:4px 7px;font-size:11px;color:#9a3412;display:inline-flex;align-items:center;gap:3px;" title="Enviar a papelera (30 días)">
              <svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" style="width:13px;height:13px;"><path d="M3 6h18M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2M10 11v6M14 11v6"/></svg>
            </button>
          </div>
        </td>
      </tr>\`;
  });

  html += \`</tbody></table></div>\`;
  try {
    box.innerHTML = html;
  } catch (eHtml) {
    console.error('renderHistorial innerHTML', eHtml);
    box.textContent = 'Error al mostrar el listado de pacientes. Use Ctrl+Shift+R o exporte un respaldo.';
    throw eHtml;
  }
  try { updateMenuPacientesBadge(groups.length); } catch (e) {}
  bindHistorialTablaActions(box);
}`;

const newRenderHistorial = `const HIST_PAGE_SIZE = 35;
const HIST_PAGE_STEP = 30;
if (typeof window._historialRenderLimit === 'undefined') {
  window._historialRenderLimit = HIST_PAGE_SIZE;
}

function renderHistorialRowHtml(g, idx) {
  const latest = g.items[0];
  const rawFecha = latest.fecha || (latest.data ? (latest.data.fecha_hc || latest.data.ne_fecha || latest.data.ic_fecha_hora) : '');
  const dateFormatted = formatearFechaEmisionDetallada(rawFecha, latest.id);
  const dxText = latest.dx || (latest.data ? (latest.data.dx || latest.data.ne_dx || latest.data.ic_diagnostico || latest.data.rm_dx) : '—');
  const aseg = latest.aseguradora || (latest.data ? latest.data.aseguradora : '') || 'Particular';
  const rowBg = idx % 2 === 0 ? '#ffffff' : '#f8fafc';
  const allIds = g.items.map(x => x.id).join(',');

  return \`
    <tr class="hist-row-clickable" tabindex="0" role="button"
      data-hist-row="1"
      data-doc-id="\${escapeHtml(String(latest.id))}"
      data-patient-key="\${escapeHtml(String(g.key || ''))}"
      title="Clic para abrir el expediente del paciente"
      style="background:\${rowBg};border-bottom:1px solid #e2e8f0;">
      <td class="hist-cell-checkbox hist-no-row-open" style="padding:10px 8px;text-align:center;width:40px;min-width:40px;" onclick="event.stopPropagation()">
        <input type="checkbox" class="chk-hist-row" value="\${allIds}" onchange="updateMultiDeleteButtonState()" title="Seleccionar para papelera">
      </td>
      <td class="hist-cell-fecha" style="padding:10px 12px;font-weight:600;color:#0f172a;white-space:nowrap;min-width:140px;">
        \${escapeHtml(dateFormatted)}
      </td>
      <td class="hist-cell-paciente" style="padding:10px 12px;min-width:220px;word-break:normal;overflow-wrap:break-word;">
        <div class="hist-pac-name-row" style="font-weight:800;color:#1e3a8a;font-size:13.5px;display:flex;align-items:center;gap:6px;flex-wrap:wrap;">
          <span class="hist-pac-name">\${escapeHtml(g.nombre)}</span>
          <span class="hist-pac-badge" style="font-weight:700;font-size:10.5px;padding:2px 7px;border-radius:12px;background:#dcfce7;color:#166534;border:1px solid #86efac;white-space:nowrap;" title="Atención(es) previa(s) en esta unidad">
            ✓ Previa · \${g.items.length} doc(s)
          </span>
        </div>
      </td>
      <td class="hist-cell-demog" style="padding:10px 12px;color:#475569;white-space:nowrap;min-width:110px;">
        \${escapeHtml([latest.edad ? latest.edad + ' años' : '', latest.genero].filter(Boolean).join(' · ') || '—')}
      </td>
      <td class="hist-cell-aseg" style="padding:10px 12px;min-width:110px;">
        <span class="hist-aseg-badge" style="font-weight:700;font-size:11px;padding:2px 8px;border-radius:12px;background:#f1f5f9;color:#334155;border:1px solid #cbd5e1;white-space:nowrap;">
          \${escapeHtml(aseg)}
        </span>
      </td>
      <td class="hist-cell-dx" style="padding:10px 12px;min-width:180px;max-width:260px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:#334155;" title="\${escapeHtml(dxText)}">
        \${escapeHtml(dxText)}
      </td>
      <td class="hist-cell-actions hist-no-row-open" style="padding:10px 12px;text-align:center;white-space:nowrap;min-width:220px;">
        <div class="hist-row-actions" style="display:inline-flex;gap:5px;align-items:center;flex-wrap:wrap;justify-content:center;">
          <button type="button" class="btn-ui soft-blue" data-hist-act="open-last" data-doc-id="\${escapeHtml(String(latest.id))}" data-patient-key="\${escapeHtml(String(g.key || ''))}" style="padding:4px 8px;font-size:11px;font-weight:700;" title="Consultar última atención">
            Abrir
          </button>
          <button type="button" class="btn-ui primary" data-hist-act="nueva-hc" data-patient-key="\${escapeHtml(String(g.key || ''))}" style="padding:4px 8px;font-size:11px;font-weight:700;display:inline-flex;align-items:center;gap:4px;" title="Nueva HC con ficha del paciente">
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="12" y1="5" x2="12" y2="19"></line><line x1="5" y1="12" x2="19" y2="12"></line></svg>Nueva HC
          </button>
          <button type="button" class="btn-ui muted" data-hist-act="previa" data-patient-key="\${escapeHtml(String(g.key || ''))}" style="padding:4px 8px;font-size:11px;font-weight:700;" title="Ver todas las atenciones previas">
            Previa (\${g.items.length})
          </button>
          <button type="button" class="btn-ui muted" data-hist-act="papelera" data-patient-key="\${escapeHtml(String(g.key || ''))}" style="padding:4px 7px;font-size:11px;color:#9a3412;display:inline-flex;align-items:center;gap:3px;" title="Enviar a papelera (30 días)">
            <svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" style="width:13px;height:13px;"><path d="M3 6h18M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2M10 11v6M14 11v6"/></svg>
          </button>
        </div>
      </td>
    </tr>\`;
}

function renderHistorial() {
  const box = document.getElementById('historial_tabla');
  if (!box) return;
  if (!document.body.classList.contains('app-view-menu')) {
    // Si no estamos en el menú de pacientes, no gastar CPU renderizando la tabla oculta
    return;
  }
  const groups = getPacientesAgrupadosFiltrados();
  if (!groups.length) {
    box.innerHTML = \`
      <div style="text-align:center;padding:40px 20px;background:#f8fafc;border-radius:8px;border:1px dashed #cbd5e1;color:#64748b;">
        <div style="font-weight:700;font-size:14px;color:#334155;margin-bottom:4px;">No se encontraron registros de pacientes</div>
        <div style="font-size:12px;">Sin filtros activos se listan todos en orden cronológico. Use «＋ Nueva HC» en un paciente con previa atención, o «+ Nuevo documento».</div>
      </div>\`;
    updateMultiDeleteButtonState();
    updateMenuPacientesBadge(0);
    return;
  }

  const f = (typeof getUiPrefs === 'function' ? getUiPrefs().historialFilters : null) || {};
  const hasFilterActive = Boolean(f.q || f.aseg || f.docTipo || f.desde || f.hasta);
  const limit = hasFilterActive ? groups.length : Math.min(groups.length, window._historialRenderLimit || HIST_PAGE_SIZE);
  const visibleGroups = groups.slice(0, limit);

  let rowsHtml = '';
  for (let idx = 0; idx < visibleGroups.length; idx++) {
    rowsHtml += renderHistorialRowHtml(visibleGroups[idx], idx);
  }

  let html = \`
    <div class="hist-table-wrap" style="overflow-x:auto;-webkit-overflow-scrolling:touch;border-radius:10px;border:1px solid #cbd5e1;box-shadow:0 1px 3px rgba(0,0,0,0.05);background:#ffffff;">
      <table class="hist-table-responsive" style="width:100%;min-width:960px;border-collapse:collapse;font-size:12.5px;text-align:left;background:#ffffff;table-layout:auto;">
        <thead>
          <tr style="background:#1F4E79;color:#ffffff;font-size:12px;letter-spacing:0.3px;">
            <th class="hist-th-chk" style="padding:10px 8px;text-align:center;width:40px;min-width:40px;">
              <input type="checkbox" id="chk_hist_master" onclick="toggleSeleccionarTodosHistorial(this)" title="Seleccionar/Deseleccionar todos los pacientes">
            </th>
            <th class="hist-th-fecha" style="padding:10px 12px;font-weight:700;white-space:nowrap;min-width:140px;">Última Atención</th>
            <th class="hist-th-paciente" style="padding:10px 12px;font-weight:700;min-width:220px;">Paciente (Expedientes)</th>
            <th class="hist-th-demog" style="padding:10px 12px;font-weight:700;white-space:nowrap;min-width:110px;">Edad / Sexo</th>
            <th class="hist-th-aseg" style="padding:10px 12px;font-weight:700;min-width:110px;">Aseguradora</th>
            <th class="hist-th-dx" style="padding:10px 12px;font-weight:700;min-width:180px;">Último Diagnóstico</th>
            <th class="hist-th-actions" style="padding:10px 12px;font-weight:700;text-align:center;min-width:220px;white-space:nowrap;">Acciones / Historial</th>
          </tr>
        </thead>
        <tbody>\${rowsHtml}</tbody>
      </table>
    </div>\`;

  if (limit < groups.length) {
    const nextBatchCount = Math.min(HIST_PAGE_STEP, groups.length - limit);
    html += \`
      <div id="hist_load_more_wrap" style="text-align:center;padding:14px;background:#f8fafc;border:1px dashed #cbd5e1;border-radius:10px;margin-top:12px;display:flex;align-items:center;justify-content:center;gap:12px;flex-wrap:wrap;">
        <span style="font-size:12.5px;color:#64748b;font-weight:600;">Mostrando <strong style="color:#0f172a;">\${limit}</strong> de <strong style="color:#0f172a;">\${groups.length}</strong> pacientes</span>
        <button type="button" id="btn_hist_load_more" class="btn-ui primary" onclick="cargarMasPacientesHistorial()" style="padding:6px 16px;font-size:12px;font-weight:700;display:inline-flex;align-items:center;gap:5px;">
          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><polyline points="6 9 12 15 18 9"></polyline></svg>
          Cargar más (+\${nextBatchCount})
        </button>
        <button type="button" class="btn-ui muted" onclick="cargarTodosPacientesHistorial()" style="padding:6px 14px;font-size:12px;font-weight:600;">
          Ver todos (\${groups.length})
        </button>
      </div>\`;
  }

  try {
    box.innerHTML = html;
  } catch (eHtml) {
    console.error('renderHistorial innerHTML', eHtml);
    box.textContent = 'Error al mostrar el listado de pacientes. Use Ctrl+Shift+R o exporte un respaldo.';
    throw eHtml;
  }
  try { updateMenuPacientesBadge(groups.length); } catch (e) {}
  bindHistorialTablaActions(box);

  const loadMoreEl = document.getElementById('hist_load_more_wrap');
  if (loadMoreEl) {
    setupHistorialInfiniteScroll(loadMoreEl);
  }
}

function setupHistorialInfiniteScroll(el) {
  if (!el || !('IntersectionObserver' in window)) return;
  if (el._observerAttached) return;
  el._observerAttached = true;
  const obs = new IntersectionObserver((entries) => {
    for (let i = 0; i < entries.length; i++) {
      if (entries[i].isIntersecting) {
        obs.disconnect();
        cargarMasPacientesHistorial();
        break;
      }
    }
  }, { rootMargin: '300px' });
  obs.observe(el);
}

function cargarMasPacientesHistorial() {
  const groups = getPacientesAgrupadosFiltrados();
  const currentLimit = window._historialRenderLimit || HIST_PAGE_SIZE;
  if (currentLimit >= groups.length) return;
  const newLimit = Math.min(groups.length, currentLimit + HIST_PAGE_STEP);
  window._historialRenderLimit = newLimit;

  const tbody = document.querySelector('#historial_tabla tbody');
  const loadMoreWrap = document.getElementById('hist_load_more_wrap');
  if (tbody) {
    let fragmentHtml = '';
    for (let i = currentLimit; i < newLimit; i++) {
      fragmentHtml += renderHistorialRowHtml(groups[i], i);
    }
    const tempTbody = document.createElement('tbody');
    tempTbody.innerHTML = fragmentHtml;
    const fragment = document.createDocumentFragment();
    while (tempTbody.firstChild) {
      fragment.appendChild(tempTbody.firstChild);
    }
    tbody.appendChild(fragment);

    if (loadMoreWrap) {
      if (newLimit >= groups.length) {
        loadMoreWrap.remove();
      } else {
        const remainingBatch = Math.min(HIST_PAGE_STEP, groups.length - newLimit);
        loadMoreWrap.innerHTML = \`
          <span style="font-size:12.5px;color:#64748b;font-weight:600;">Mostrando <strong style="color:#0f172a;">\${newLimit}</strong> de <strong style="color:#0f172a;">\${groups.length}</strong> pacientes</span>
          <button type="button" id="btn_hist_load_more" class="btn-ui primary" onclick="cargarMasPacientesHistorial()" style="padding:6px 16px;font-size:12px;font-weight:700;display:inline-flex;align-items:center;gap:5px;">
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><polyline points="6 9 12 15 18 9"></polyline></svg>
            Cargar más (+\${remainingBatch})
          </button>
          <button type="button" class="btn-ui muted" onclick="cargarTodosPacientesHistorial()" style="padding:6px 14px;font-size:12px;font-weight:600;">
            Ver todos (\${groups.length})
          </button>
        \`;
        loadMoreWrap._observerAttached = false;
        setupHistorialInfiniteScroll(loadMoreWrap);
      }
    }
  } else {
    renderHistorial();
  }
}

function cargarTodosPacientesHistorial() {
  const groups = getPacientesAgrupadosFiltrados();
  window._historialRenderLimit = groups.length + 10;
  renderHistorial();
}`;

if (content.includes(oldRenderHistorial)) {
  content = content.replace(oldRenderHistorial, newRenderHistorial);
  console.log('✓ 4. renderHistorial progressive chunking updated');
} else {
  console.error('✗ 4. renderHistorial NOT found');
}

// 5. Autosave listener guard
const oldAutosaveListener = `  document.addEventListener('input', function (e) {
    if (e.target && (e.target.tagName === 'TEXTAREA' || e.target.tagName === 'INPUT' || e.target.tagName === 'SELECT')) {
      triggerAsyncAutosave();
    }
  }, { passive: true });`;

const newAutosaveListener = `  document.addEventListener('input', function (e) {
    if (typeof currentAppView !== 'undefined' && currentAppView !== 'documento') return;
    if (!e.target || !e.target.closest('#print-area')) return;
    if (e.target && (e.target.tagName === 'TEXTAREA' || e.target.tagName === 'INPUT' || e.target.tagName === 'SELECT')) {
      triggerAsyncAutosave();
    }
  }, { passive: true });`;

if (content.includes(oldAutosaveListener)) {
  content = content.replace(oldAutosaveListener, newAutosaveListener);
  console.log('✓ 5. Autosave listener guard updated');
} else {
  console.error('✗ 5. Autosave listener NOT found');
}

if (isCRLF) {
  content = content.replace(/\n/g, '\r\n');
}

fs.writeFileSync(filePath, content, 'utf8');
console.log('Done optimizing index.html!');
