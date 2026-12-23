/**
 * farmacia-rx-engine.js - MediSwift / AcheSwift
 * Motor unificado de prescripción clínica, catálogo en tiempo real de farmacia,
 * sugerencias adaptativas de posología según presentación y deducción automática de inventario.
 */

(function (global) {
  'use strict';

  var _stockCache = [];
  var _categories = [];
  var _deductedRxIds = {};
  var _initialized = false;
  var _activeTargetField = null; // 'plan' | 'ne_tratamiento'
  var _farmaciaUnsubList = [];
  var _syncTreatmentTimer = null;
  var _saveUndoTimer = null;
  var _recetaDirty = false;
  var _drawerDirty = false;
  var _lastCatalogHash = '';
  var MAX_DEDUCTED_RX_LOG = 200;

  function computeCatalogHash(list) {
    if (!Array.isArray(list) || !list.length) return '0';
    var parts = new Array(list.length);
    for (var i = 0; i < list.length; i++) {
      var m = list[i];
      parts[i] = m.id + ':' + m.stock + ':' + m.nombre + ':' + m.categoria;
    }
    return list.length + '|' + parts.join(',');
  }

  function pruneDeductedRxLog(map) {
    if (!map || typeof map !== 'object') return {};
    var keys = Object.keys(map);
    if (keys.length <= MAX_DEDUCTED_RX_LOG) return map;
    keys.sort(function (a, b) {
      var ta = Date.parse((map[a] && map[a].timestamp) || '') || 0;
      var tb = Date.parse((map[b] && map[b].timestamp) || '') || 0;
      return tb - ta;
    });
    var trimmed = {};
    for (var i = 0; i < MAX_DEDUCTED_RX_LOG; i++) {
      trimmed[keys[i]] = map[keys[i]];
    }
    return trimmed;
  }

  function getFarmaciaCtx() {
    if (typeof global.getAcheClinicContext === 'function') {
      try { return global.getAcheClinicContext(); } catch (e) {}
    }
    return {
      clinicId: 'mediswift-flagship',
      isMedicaCiudad: false,
      isFlagship: true,
      farmaciaMirrorDocId: 'farmacia_stock_mirror_mediswift-flagship',
      lsKey: function (k) { return k + ':mediswift-flagship'; }
    };
  }

  function getMedsCollectionName() {
    var ctx = getFarmaciaCtx();
    if (ctx.isMedicaCiudad) return 'meds';
    if (ctx.isFlagship) return 'mediswift_meds';
    return 'hosp_' + ctx.clinicId + '_meds';
  }

  // Cargar ids de recetas ya descontadas desde localStorage
  function loadDeductedRxLog() {
    try {
      var savedDeductions = localStorage.getItem(getFarmaciaCtx().lsKey('ache_rx_deductions_log'));
      var parsed = savedDeductions ? JSON.parse(savedDeductions) : {};
      var origLen = parsed && typeof parsed === 'object' ? Object.keys(parsed).length : 0;
      _deductedRxIds = pruneDeductedRxLog(parsed);
      if (origLen > MAX_DEDUCTED_RX_LOG) {
        try {
          localStorage.setItem(getFarmaciaCtx().lsKey('ache_rx_deductions_log'), JSON.stringify(_deductedRxIds));
        } catch (ePrune) {}
      }
    } catch (e) {
      _deductedRxIds = {};
    }
  }
  loadDeductedRxLog();

  function cleanupFarmaciaListeners() {
    _farmaciaUnsubList.forEach(function (unsub) {
      try { if (typeof unsub === 'function') unsub(); } catch (e) {}
    });
    _farmaciaUnsubList = [];
  }

  async function subscribeFarmaciaLive() {
    cleanupFarmaciaListeners();
    _lastCatalogHash = '';
    loadDeductedRxLog();
    await loadFallbackCatalog();
    try {
      if (typeof global.ensureFirebase !== 'function') return;
      var fb = await global.ensureFirebase();
      if (!fb || !fb.db || !fb.mods) return;
      var ctx = getFarmaciaCtx();
      var applyItemsList = function (rawItems) {
        if (!Array.isArray(rawItems) || !rawItems.length) return;
        var list = rawItems.map(function (it) { return normalizeMed(it.id || it.codigo, it); });
        list.sort(function (a, b) { return a.nombre.localeCompare(b.nombre); });
        var nextHash = computeCatalogHash(list);
        if (nextHash === _lastCatalogHash) return;
        _lastCatalogHash = nextHash;
        _stockCache = list;
        updateCategoryList();
        try {
          localStorage.setItem(ctx.lsKey('ache_farmacia_catalog'), JSON.stringify(list));
        } catch (errLocal) {}
        renderDrawerCatalog(false);
      };

      var attachMirrorFallback = function () {
        if (attachMirrorFallback._bound) return;
        attachMirrorFallback._bound = true;
        try {
          var mirrorRef = fb.mods.doc(fb.db, 'settings', ctx.farmaciaMirrorDocId);
          var unsubMirror = fb.mods.onSnapshot(mirrorRef, function (snap) {
            var exists = snap && (typeof snap.exists === 'function' ? snap.exists() : snap.exists);
            if (!exists) return;
            var data = snap.data() || {};
            if (Array.isArray(data.items) && data.items.length) {
              applyItemsList(data.items);
            }
          }, function () {});
          _farmaciaUnsubList.push(unsubMirror);

          if (ctx.isMedicaCiudad) {
            var legacyMirrorRef = fb.mods.doc(fb.db, 'settings', 'farmacia_stock_mirror');
            var unsubLegacyMirror = fb.mods.onSnapshot(legacyMirrorRef, function (snap) {
              var exists = snap && (typeof snap.exists === 'function' ? snap.exists() : snap.exists);
              if (!exists) return;
              var data = snap.data() || {};
              if (Array.isArray(data.items) && data.items.length) {
                applyItemsList(data.items);
              }
            }, function () {});
            _farmaciaUnsubList.push(unsubLegacyMirror);
          }
        } catch (errMirror) {}
      };

      // Priorizar colección directa cuando hay usuario autenticado no anónimo; usar mirror solo como fallback
      if (fb.auth && fb.auth.currentUser && !fb.auth.currentUser.isAnonymous) {
        var colRef = fb.mods.collection(fb.db, getMedsCollectionName());
        var unsubMeds = fb.mods.onSnapshot(colRef, function (snap) {
          var list = [];
          snap.forEach(function (docSnap) {
            var d = docSnap.data() || {};
            list.push(normalizeMed(docSnap.id, d));
          });
          if (list.length) {
            list.sort(function (a, b) { return a.nombre.localeCompare(b.nombre); });
            var nextHash = computeCatalogHash(list);
            if (nextHash === _lastCatalogHash) return;
            _lastCatalogHash = nextHash;
            _stockCache = list;
            updateCategoryList();
            try {
              localStorage.setItem(ctx.lsKey('ache_farmacia_catalog'), JSON.stringify(list));
            } catch (errLocal) {}
            renderDrawerCatalog(false);
          } else {
            attachMirrorFallback();
          }
        }, function (snapErr) {
          console.warn('[FarmaciaRxEngine] onSnapshot meds warning:', snapErr);
          attachMirrorFallback();
        });
        _farmaciaUnsubList.push(unsubMeds);
      } else {
        attachMirrorFallback();
      }
    } catch (errFb) {
      console.warn('[FarmaciaRxEngine] No se pudo conectar a Firebase meds:', errFb);
    }
  }

  /* ==========================================================================
     1. INICIALIZACIÓN Y SINCRONIZACIÓN EN TIEMPO REAL CON FIRESTORE
     ========================================================================== */
  async function initFarmaciaEngine() {
    if (_initialized) return;
    _initialized = true;

    await subscribeFarmaciaLive();

    // 3) Inyectar estilos y componentes de interfaz
    injectStyles();
    injectDrawerHtml();
    attachTreatmentHooks();
  }

  function normalizeMed(id, d) {
    var rawStock = d.stock !== undefined ? d.stock : 0;
    var stockNum = typeof rawStock === 'number' ? rawStock : (parseInt(rawStock, 10) || 0);
    return {
      id: String(id || d.id || d.codigo || '').replace(/\//g, '-'),
      codigo: String(d.codigo || id || ''),
      nombre: String(d.nombre || '').trim(),
      presentacion: String(d.presentacion || 'Unidad estándar').trim(),
      categoria: String(d.categoria || 'General').trim(),
      stock: stockNum,
      unidad: String(d.unidad || 'uds').trim(),
      lote: d.lote ? String(d.lote) : '',
      esControlado: !!d.esControlado
    };
  }

  var _defaultInventory = [{"id":"cipro-2mg","codigo":"CIPRO-2MG","nombre":"CEPOKAB CIPROFLOXACINO 2MG/ML","categoria":"Antibióticos","presentacion":"Solución Inyectable","lote":"73C3L0032-N","fechaCaducidad":"2026-11-15","stock":24,"unidad":"Frasco","diasRestantes":128,"estadoSemaforo":"VIGENTE","stockMinimo":10,"alertaStock":"OK","ubicacion":"Anaquel A-01","esControlado":false,"observaciones":"Reposición post-disposición anterior","updatedAt":"2026-07-10T20:43:15.137Z"},{"id":"levo-500","codigo":"LEVO-500","nombre":"SIBOFIX LEVOFLOXACINO 500MG","categoria":"Antibióticos","presentacion":"Tableta","lote":"4E0980-N","fechaCaducidad":"2026-10-20","stock":50,"unidad":"Caja x10","diasRestantes":102,"estadoSemaforo":"VIGENTE","stockMinimo":20,"alertaStock":"OK","ubicacion":"Anaquel A-02","esControlado":false,"updatedAt":"2026-07-10T20:43:15.137Z"},{"id":"meto-10","codigo":"METO-10","nombre":"CIRULAN METOCLOPRAMIDA 10MG","categoria":"Gastrointestinal","presentacion":"Ampolleta","lote":"110453-N","fechaCaducidad":"2027-01-30","stock":40,"unidad":"Caja x6","diasRestantes":204,"estadoSemaforo":"VIGENTE","stockMinimo":12,"alertaStock":"OK","ubicacion":"Anaquel B-03","esControlado":false,"updatedAt":"2026-07-10T20:43:15.137Z"},{"id":"metop-100","codigo":"METOP-100","nombre":"KENAPROL METOPROLOL 100MG","categoria":"Cardiovascular","presentacion":"Tableta","lote":"M00524-N","fechaCaducidad":"2026-12-05","stock":30,"unidad":"Caja x30","diasRestantes":148,"estadoSemaforo":"VIGENTE","stockMinimo":15,"alertaStock":"OK","ubicacion":"Anaquel C-01","esControlado":false,"updatedAt":"2026-07-10T20:43:15.137Z"},{"id":"cefta-1g","codigo":"CEFTA-1G","nombre":"CEFTAZIDIMA 1G SOLUCIÓN","categoria":"Antibióticos","presentacion":"Frasco-Ampolla","lote":"J24N026-N","fechaCaducidad":"2026-09-12","stock":8,"unidad":"Frasco","diasRestantes":64,"estadoSemaforo":"PRÓXIMO","stockMinimo":5,"alertaStock":"OK","ubicacion":"Anaquel A-01","esControlado":false,"observaciones":"Vigilancia estrecha - próximo","updatedAt":"2026-07-10T20:43:15.137Z"},{"id":"hierro-iv","codigo":"HIERRO-IV","nombre":"HIRDEX-TEC HIERRO IV","categoria":"Hematológicos y Hierro","presentacion":"Ampolleta","lote":"423222-N","fechaCaducidad":"2027-03-08","stock":15,"unidad":"Ampolleta","diasRestantes":241,"estadoSemaforo":"VIGENTE","stockMinimo":6,"alertaStock":"OK","ubicacion":"Anaquel D-02","esControlado":false,"updatedAt":"2026-07-10T20:43:15.137Z"},{"id":"cat-24bd","codigo":"CAT-24BD","nombre":"CATÉTER 24 BD INSYTE","categoria":"Material de Curación","presentacion":"Pieza","lote":"1151010-N","fechaCaducidad":"2027-06-01","stock":100,"unidad":"Pieza","diasRestantes":326,"estadoSemaforo":"VIGENTE","stockMinimo":50,"alertaStock":"OK","ubicacion":"Almacén Quirófano","esControlado":false,"observaciones":"Stock alto - material de alto rotación","updatedAt":"2026-07-10T20:43:15.137Z"},{"id":"cloxi-100","codigo":"CLOXI-100","nombre":"CLOXINATO DE LISINA 100MG/2ML","categoria":"Analgésicos y AINES","presentacion":"Ampolleta","lote":"B24A203-N","fechaCaducidad":"2026-08-25","stock":12,"unidad":"Ampolleta","diasRestantes":46,"estadoSemaforo":"PRÓXIMO","stockMinimo":8,"alertaStock":"OK","ubicacion":"Anaquel B-01","esControlado":false,"observaciones":"Caducidad cercana - priorizar","updatedAt":"2026-07-10T20:43:15.137Z"},{"id":"chrom-2-0","codigo":"CHROM-2-0","nombre":"CROMADO CHROMIC 2-0 70CM CT-1","categoria":"Suturas y Material Quirúrgico","presentacion":"Sutura","lote":"AP7799-N","fechaCaducidad":"2026-10-10","stock":20,"unidad":"Pieza","diasRestantes":92,"estadoSemaforo":"VIGENTE","stockMinimo":10,"alertaStock":"OK","ubicacion":"Quirófano-Suturas","esControlado":false,"updatedAt":"2026-07-10T20:43:15.137Z"},{"id":"chrom-1-0","codigo":"CHROM-1-0","nombre":"CROMADO CHROMIC 1-0 70CM CT-1","categoria":"Suturas y Material Quirúrgico","presentacion":"Sutura","lote":"AP4595-N","fechaCaducidad":"2027-02-15","stock":15,"unidad":"Pieza","diasRestantes":220,"estadoSemaforo":"VIGENTE","stockMinimo":8,"alertaStock":"OK","ubicacion":"Quirófano-Suturas","esControlado":false,"updatedAt":"2026-07-10T20:43:15.137Z"},{"id":"mono-0","codigo":"MONO-0","nombre":"MONOCRYL 0 70CM CT-1","categoria":"Suturas y Material Quirúrgico","presentacion":"Sutura","lote":"AP8000-N","fechaCaducidad":"2026-09-30","stock":18,"unidad":"Pieza","diasRestantes":82,"estadoSemaforo":"PRÓXIMO","stockMinimo":10,"alertaStock":"OK","ubicacion":"Quirófano-Suturas","esControlado":false,"observaciones":"Próximo a caducar","updatedAt":"2026-07-10T20:43:15.137Z"},{"id":"prol-5-0","codigo":"PROL-5-0","nombre":"PROLENE 5-0 75CM 2RB-1","categoria":"Suturas y Material Quirúrgico","presentacion":"Sutura","lote":"AP7996-N","fechaCaducidad":"2026-11-20","stock":25,"unidad":"Pieza","diasRestantes":133,"estadoSemaforo":"VIGENTE","stockMinimo":12,"alertaStock":"OK","ubicacion":"Quirófano-Suturas","esControlado":false,"updatedAt":"2026-07-10T20:43:15.137Z"},{"id":"prol-2-0a","codigo":"PROL-2-0A","nombre":"PROLENE 2-0 75CM KS","categoria":"Suturas y Material Quirúrgico","presentacion":"Sutura","lote":"AP5429-N","fechaCaducidad":"2027-01-10","stock":10,"unidad":"Pieza","diasRestantes":184,"estadoSemaforo":"VIGENTE","stockMinimo":6,"alertaStock":"OK","ubicacion":"Quirófano-Suturas","esControlado":false,"updatedAt":"2026-07-10T20:43:15.137Z"},{"id":"prol-2-0b","codigo":"PROL-2-0B","nombre":"PROLENE 2-0 75CM KS","categoria":"Suturas y Material Quirúrgico","presentacion":"Sutura","lote":"AP7427-N","fechaCaducidad":"2026-12-18","stock":12,"unidad":"Pieza","diasRestantes":161,"estadoSemaforo":"VIGENTE","stockMinimo":6,"alertaStock":"OK","ubicacion":"Quirófano-Suturas","esControlado":false,"updatedAt":"2026-07-10T20:43:15.137Z"},{"id":"para-500","codigo":"PARA-500","nombre":"PARACETAMOL 500MG TABLETAS","categoria":"Analgésicos y AINES","presentacion":"Tableta","lote":"PX-784512","fechaCaducidad":"2027-04-30","stock":200,"unidad":"Caja x100","diasRestantes":294,"estadoSemaforo":"VIGENTE","stockMinimo":50,"alertaStock":"OK","ubicacion":"Anaquel B-02","esControlado":false,"observaciones":"Alto consumo - servicio de urgencias","updatedAt":"2026-07-10T20:43:15.137Z"},{"id":"omep-40","codigo":"OMEP-40","nombre":"OMEPRAZOL 40MG IV","categoria":"Gastrointestinal","presentacion":"Frasco-Ampolla","lote":"OM-339921","fechaCaducidad":"2026-08-15","stock":6,"unidad":"Frasco","diasRestantes":36,"estadoSemaforo":"PRÓXIMO","stockMinimo":10,"alertaStock":"BAJO","ubicacion":"Anaquel B-03","esControlado":false,"observaciones":"CRÍTICO - reponer urgente","updatedAt":"2026-07-10T20:43:15.137Z"},{"id":"furo-20","codigo":"FURO-20","nombre":"FUROSEMIDA 20MG/2ML","categoria":"Cardiovascular","presentacion":"Ampolleta","lote":"FU-112233","fechaCaducidad":"2027-05-20","stock":35,"unidad":"Ampolleta","diasRestantes":314,"estadoSemaforo":"VIGENTE","stockMinimo":15,"alertaStock":"OK","ubicacion":"Anaquel C-02","esControlado":false,"updatedAt":"2026-07-10T20:43:15.137Z"},{"id":"midaz-15","codigo":"MIDAZ-15","nombre":"MIDAZOLAM 15MG/3ML","categoria":"Controlados / Psicotrópicos","presentacion":"Ampolleta","lote":"MZ-998877","fechaCaducidad":"2026-10-05","stock":8,"unidad":"Ampolleta","diasRestantes":87,"estadoSemaforo":"PRÓXIMO","stockMinimo":5,"alertaStock":"OK","ubicacion":"Caja Fuerte Controlados","esControlado":true,"observaciones":"Controlado - bitácora especial","updatedAt":"2026-07-10T20:43:15.137Z"},{"id":"morf-10","codigo":"MORF-10","nombre":"MORFINA 10MG/ML","categoria":"Controlados / Psicotrópicos","presentacion":"Ampolleta","lote":"MO-554433","fechaCaducidad":"2026-09-01","stock":4,"unidad":"Ampolleta","diasRestantes":53,"estadoSemaforo":"PRÓXIMO","stockMinimo":3,"alertaStock":"OK","ubicacion":"Caja Fuerte Controlados","esControlado":true,"observaciones":"CRÍTICO - control estricto + caducidad","updatedAt":"2026-07-10T20:43:15.137Z"},{"id":"sol-nacl","codigo":"SOL-NACL","nombre":"CLORURO DE SODIO 0.9% 1000ML","categoria":"Soluciones y Electrolitos","presentacion":"Bolsa","lote":"NS-667788","fechaCaducidad":"2027-07-15","stock":80,"unidad":"Bolsa","diasRestantes":370,"estadoSemaforo":"VIGENTE","stockMinimo":40,"alertaStock":"OK","ubicacion":"Almacén Soluciones","esControlado":false,"updatedAt":"2026-07-10T20:43:15.137Z"},{"id":"sol-gluc","codigo":"SOL-GLUC","nombre":"GLUCOSA 5% 1000ML","categoria":"Soluciones y Electrolitos","presentacion":"Bolsa","lote":"GL-334455","fechaCaducidad":"2027-06-20","stock":60,"unidad":"Bolsa","diasRestantes":345,"estadoSemaforo":"VIGENTE","stockMinimo":30,"alertaStock":"OK","ubicacion":"Almacén Soluciones","esControlado":false,"updatedAt":"2026-07-10T20:43:15.137Z"},{"id":"ketor-30","codigo":"KETOR-30","nombre":"KETOROLACO 30MG/ML","categoria":"Analgésicos y AINES","presentacion":"Ampolleta","lote":"KT-221100","fechaCaducidad":"2026-08-05","stock":10,"unidad":"Ampolleta","diasRestantes":26,"estadoSemaforo":"CRÍTICO","stockMinimo":12,"alertaStock":"BAJO","ubicacion":"Anaquel B-01","esControlado":false,"observaciones":"CRÍTICO - caduca muy pronto","updatedAt":"2026-07-10T20:43:15.137Z"},{"id":"amox-500","codigo":"AMOX-500","nombre":"AMOXICILINA 500MG CÁPSULAS","categoria":"Antibióticos","presentacion":"Cápsula","lote":"AX-889900","fechaCaducidad":"2027-02-28","stock":120,"unidad":"Caja x20","diasRestantes":233,"estadoSemaforo":"VIGENTE","stockMinimo":40,"alertaStock":"OK","ubicacion":"Anaquel A-03","esControlado":false,"updatedAt":"2026-07-10T20:43:15.137Z"},{"id":"enal-10","codigo":"ENAL-10","nombre":"ENALAPRIL 10MG","categoria":"Cardiovascular","presentacion":"Tableta","lote":"EN-445566","fechaCaducidad":"2027-03-15","stock":90,"unidad":"Caja x30","diasRestantes":248,"estadoSemaforo":"VIGENTE","stockMinimo":30,"alertaStock":"OK","ubicacion":"Anaquel C-01","esControlado":false,"updatedAt":"2026-07-10T20:43:15.137Z"},{"id":"suero-hart","codigo":"SUERO-HART","nombre":"HARTMANN 1000ML","categoria":"Soluciones y Electrolitos","presentacion":"Bolsa","lote":"HA-778899","fechaCaducidad":"2027-08-10","stock":45,"unidad":"Bolsa","diasRestantes":396,"estadoSemaforo":"VIGENTE","stockMinimo":25,"alertaStock":"OK","ubicacion":"Almacén Soluciones","esControlado":false,"observaciones":"Recién ingresado","updatedAt":"2026-07-10T20:43:15.137Z"}];

  async function loadFallbackCatalog() {
    // 1. Usar inventario preempaquetado de alta disponibilidad
    if (Array.isArray(_defaultInventory) && _defaultInventory.length) {
      _stockCache = _defaultInventory.map(function (it) { return normalizeMed(it.id, it); });
      updateCategoryList();
    }

    // 2. Caché local más reciente de la clínica activa si existe
    try {
      var localStr = localStorage.getItem(getFarmaciaCtx().lsKey('ache_farmacia_catalog'));
      if (localStr) {
        var parsed = JSON.parse(localStr);
        if (Array.isArray(parsed) && parsed.length) {
          _stockCache = parsed;
          updateCategoryList();
          return;
        }
      }
    } catch (e) {}

    // 3. Intento de fetch remoto si no es file://
    if (typeof location !== 'undefined' && location.protocol !== 'file:') {
      try {
        var res = await fetch('./data/pharmacy-inventory.json');
        if (res.ok) {
          var items = await res.json();
          if (Array.isArray(items)) {
            _stockCache = items.map(function (it) { return normalizeMed(it.id, it); });
            updateCategoryList();
            renderDrawerCatalog();
          }
        }
      } catch (errFetch) {}
    }
  }

  function updateCategoryList() {
    var set = {};
    _stockCache.forEach(function (m) {
      if (m.categoria) set[m.categoria] = true;
    });
    _categories = Object.keys(set).sort();
  }

  /* ==========================================================================
     2. CLASIFICACIÓN (MEDICAMENTO VS INSUMO) Y SUGERENCIAS DE POSOLOGÍA
     ========================================================================== */
  function esInsumo(item) {
    if (!item) return false;
    var cat = (item.categoria || '').toLowerCase();
    var nom = (item.nombre || '').toLowerCase();
    var pres = (item.presentacion || '').toLowerCase();
    var regexInsumo = /(insumo|material|curaci[oó]n|soluci[oó]n fisio|hartmann|dextrosa|agua iny|jeringa|aguja|gasas?|venda|aposito|ap[oó]sito|cat[eé]ter|punzocath|equipo|venopack|normogotero|microgotero|sonda|foley|guantes?|bistur[ií]|cinta|micropore|leucoplast|torunda|cubrebocas|mascarilla|tubo|vacutainer|lanceta|bomba|pa[ñn]al|c[aá]nula|gu[ií]a)/i;
    return regexInsumo.test(cat) || regexInsumo.test(nom) || regexInsumo.test(pres);
  }

  function esMedicamento(item) {
    return !esInsumo(item);
  }

  function getPosologySuggestions(item) {
    if (!item || esInsumo(item)) return [];
    var pres = (item.presentacion || '').toLowerCase();
    var nom = (item.nombre || '').toLowerCase();

    // Gotas
    if (pres.includes('gota') || pres.includes('oft[aá]lm') || pres.includes('[oó]tic') || nom.includes('ofteno') || nom.includes('gotas')) {
      return [
        '2 gotas en cada ojo cada 8 horas por 7 días',
        '1 gota en ojo afectado cada 4 horas por 5 días',
        '3 gotas en oído afectado cada 8 horas por 7 días',
        '15 gotas vía oral cada 8 horas por 5 días',
        '2 gotas en fosa nasal cada 12 horas por 5 días'
      ];
    }

    // Inyectables / Ampolletas / Frasco ámpula
    if (pres.includes('iny') || pres.includes('amp') || pres.includes('soluci[oó]n iny') || pres.includes('[aá]mpula')) {
      return [
        '1 ampolleta intramuscular dosis única',
        '1 ampolleta intravenosa lenta cada 8 horas',
        '1 ampolleta intramuscular cada 24 horas por 3 días',
        '1 frasco ámpula IV diluido en 100 ml solución salina a pasar en 30 minutos',
        '1 ampolleta IM cada 12 horas por 2 días'
      ];
    }

    // Jarabes / Suspensiones / Soluciones orales
    if (pres.includes('jarabe') || pres.includes('suspensi[oó]n') || pres.includes('soluci[oó]n oral') || pres.includes('elixir')) {
      return [
        '5 ml vía oral cada 8 horas por 5 días',
        '10 ml vía oral cada 8 horas por 7 días',
        '7.5 ml vía oral cada 12 horas por 5 días',
        '5 ml vía oral cada 12 horas después de alimentos',
        '15 ml vía oral cada 8 horas por 3 días'
      ];
    }

    // Tópicos / Cremas / Pomadas / Geles
    if (pres.includes('crema') || pres.includes('pomada') || pres.includes('gel') || pres.includes('ung[uü]ento') || pres.includes('d[eé]rmic')) {
      return [
        'Aplicar capa fina sobre la zona afectada cada 12 horas por 7 días',
        'Aplicar en área limpia cada 8 horas por 5 días',
        'Aplicar por las noches en zona afectada previa higiene',
        'Aplicar con masaje suave cada 12 horas por 10 días'
      ];
    }

    // Inhaladores / Aerosoles
    if (pres.includes('aerosol') || pres.includes('inhal') || pres.includes('spray') || pres.includes('disparo')) {
      return [
        '2 disparos vía inhalatoria cada 8 horas con espaciador',
        '1 disparo vía inhalatoria cada 12 horas',
        '2 disparos en cada fosa nasal cada 24 horas por 14 días',
        '1 disparo vía inhalatoria cada 6 horas en caso de crisis'
      ];
    }

    // Por defecto: Tabletas / Cápsulas / Comprimidos
    return [
      '1 tableta vía oral cada 8 horas por 5 días',
      '1 tableta vía oral cada 12 horas por 7 días',
      '1 tableta vía oral cada 24 horas por 30 días',
      '1 cápsula vía oral cada 8 horas con alimentos por 7 días',
      '1 tableta vía oral cada 6 horas en caso de dolor o fiebre',
      '1 tableta vía oral cada 12 horas por 14 días'
    ];
  }

  function formatPrescriptionLine(item, posology, cantidad, externalWarn) {
    var cant = parseInt(cantidad, 10) || 1;
    var extSuffix = externalWarn ? ' [Surtido externo]' : '';
    if (esInsumo(item)) {
      var unidad = item.unidad || 'pza';
      var indicacion = (posology || 'Para uso y curación clínica según indicación').trim();
      return '• ' + item.nombre + ' (' + item.presentacion + ') — ' + cant + ' ' + unidad + ' (' + indicacion + ')' + extSuffix;
    }
    var pos = (posology || 'Tomar según indicación médica').trim();
    var cantStr = cant > 1 ? ' · Cant: ' + cant : '';
    return '• ' + item.nombre + ' (' + item.presentacion + ') — ' + pos + cantStr + extSuffix;
  }

  /* ==========================================================================
     3. DEDUCCIÓN AUTOMÁTICA EN FIRESTORE E IDEMPOTENCIA
     ========================================================================== */
  async function descontarReceta(items, rxId, metadata) {
    if (!rxId) rxId = 'rx_' + Date.now() + '_' + Math.random().toString(36).substr(2, 6);
    if (_deductedRxIds[rxId]) {
      console.log('[FarmaciaRxEngine] Receta ' + rxId + ' ya descontada previamente. Omitiendo duplicado.');
      return { ok: true, alreadyDeducted: true };
    }

    if (!items || !items.length) return { ok: true, count: 0 };

    metadata = metadata || {};
    var patientId = metadata.patientId || (global.selectedPatientKey || '');
    var patientNombre = metadata.patientNombre || (typeof global.nombreCompletoDesdeForm === 'function' ? global.nombreCompletoDesdeForm() : '');
    var medico = (metadata.medico || (document.querySelector('[name="med_nombre"]') && document.querySelector('[name="med_nombre"]').value) || '').trim();

    var deductedCount = 0;
    var outOfStockWarnings = [];

    try {
      if (typeof global.ensureFirebase === 'function') {
        var fb = await global.ensureFirebase();
        if (fb && fb.db && fb.mods) {
          for (var i = 0; i < items.length; i++) {
            var item = items[i];
            var medId = item.medId;
            var cantidad = parseInt(item.cantidad, 10) || 1;

            // Si no tiene medId, buscar en cache
            if (!medId && item.medicamento) {
              var found = _stockCache.find(function (m) {
                return m.nombre.toLowerCase() === item.medicamento.toLowerCase();
              });
              if (found) medId = found.id;
            }

            if (!medId) continue;

            try {
              var docRef = fb.mods.doc(fb.db, getMedsCollectionName(), medId);
              var docSnap = await fb.mods.getDoc(docRef);
              if (docSnap && docSnap.exists && docSnap.exists()) {
                var currentData = docSnap.data() || {};
                var curStock = typeof currentData.stock === 'number' ? currentData.stock : (parseInt(currentData.stock, 10) || 0);
                var newStock = Math.max(0, curStock - cantidad);

                if (curStock < cantidad) {
                  outOfStockWarnings.push(item.medicamento || currentData.nombre || medId);
                }

                await fb.mods.updateDoc(docRef, {
                  stock: newStock,
                  updatedAt: new Date().toISOString()
                });

                deductedCount++;

                // Bitácora de movimiento
                try {
                  var movCol = fb.mods.collection(fb.db, 'med_stock_movements');
                  await fb.mods.setDoc(fb.mods.doc(movCol), {
                    medId: medId,
                    medicamento: currentData.nombre || item.medicamento || '',
                    tipo: 'despacho_receta',
                    cantidad: -cantidad,
                    stockPrevio: curStock,
                    stockNuevo: newStock,
                    timestamp: new Date().toISOString(),
                    patientId: patientId,
                    patientNombre: patientNombre,
                    medico: medico,
                    rxId: rxId
                  });
                } catch (eMov) {
                  console.warn('[FarmaciaRxEngine] No se pudo escribir movimiento:', eMov);
                }
              }
            } catch (errItem) {
              console.warn('[FarmaciaRxEngine] Error descontando item ' + medId + ':', errItem);
            }
          }

          // Registrar solicitud de receta en pharmacy_requests para sincronía en vivo con Farmacia MediSwift
          try {
            var fCtx = getFarmaciaCtx();
            var phColName = fCtx.pharmacyCol || (fCtx.isMedicaCiudad ? 'pharmacy_requests' : (fCtx.isFlagship ? 'mediswift_pharmacy_requests' : ('hosp_' + fCtx.clinicId + '_pharmacy_requests')));
            var phItems = items.map(function (it) {
              return {
                medId: it.medId || '',
                nombre: it.medicamento || '',
                presentacion: it.posologia || '',
                unidad: 'pza',
                cantidad: parseInt(it.cantidad, 10) || 1
              };
            });
            await fb.mods.setDoc(fb.mods.doc(fb.db, phColName, String(rxId)), {
              id: String(rxId),
              tenantId: fCtx.clinicId,
              clinicId: fCtx.clinicId,
              patientId: String(patientId || patientNombre || 'pac'),
              patientNombre: String(patientNombre || 'Paciente'),
              area: 'consulta',
              items: phItems,
              requestedBy: medico ? String(medico) : '',
              requestedByUid: (fb.auth && fb.auth.currentUser && fb.auth.currentUser.uid) || 'ache-swift',
              requesterRole: 'medico',
              status: deductedCount > 0 && outOfStockWarnings.length === 0 ? 'despachado' : 'pendiente',
              dispatchedBy: deductedCount > 0 ? String(medico || 'Consulta Médica') : undefined,
              dispatchedAt: deductedCount > 0 ? new Date().toISOString() : undefined,
              createdAt: new Date().toISOString(),
              sentAt: fb.mods.serverTimestamp ? fb.mods.serverTimestamp() : new Date().toISOString()
            }, { merge: true });
          } catch (ePhReq) {
            console.warn('[FarmaciaRxEngine] No se pudo registrar pharmacy_request:', ePhReq);
          }
        }
      }
    } catch (eGlobal) {
      console.warn('[FarmaciaRxEngine] Falló descontarReceta en Firestore:', eGlobal);
    }

    _deductedRxIds[rxId] = {
      timestamp: new Date().toISOString(),
      patientId: patientId,
      deductedCount: deductedCount
    };
    _deductedRxIds = pruneDeductedRxLog(_deductedRxIds);
    try {
      localStorage.setItem(getFarmaciaCtx().lsKey('ache_rx_deductions_log'), JSON.stringify(_deductedRxIds));
    } catch (eSave) {}

    if (deductedCount > 0) {
      if (typeof global.toast === 'function') {
        global.toast('Farmacia: ' + deductedCount + ' insumo(s) descontados de stock');
      }
    }
    if (outOfStockWarnings.length && typeof global.toast === 'function') {
      global.toast('Stock bajo/insuficiente en: ' + outOfStockWarnings.join(', ') + ' (prescrito para surtido externo)');
    }

    return { ok: true, count: deductedCount, warnings: outOfStockWarnings };
  }

  /* ==========================================================================
     4. PARSEO Y SINCRONIZACIÓN BIDIRECCIONAL (TRATAMIENTO ↔ RECETA)
     ========================================================================== */
  function parseLinesToItems(rawText) {
    if (!rawText) return [];
    var lines = rawText.split('\n');
    var items = [];
    lines.forEach(function (ln) {
      var clean = ln.replace(/^[•\-\*0-9\.\)\s]+/, '').trim();
      if (!clean) return;

      var medPart = clean;
      var posPart = '';
      var cant = 1;
      var isExternal = clean.includes('[Surtido externo]');

      if (clean.includes('—')) {
        var parts = clean.split('—');
        medPart = parts[0].trim();
        posPart = parts.slice(1).join('—').trim();
      } else if (clean.includes(' - ')) {
        var parts2 = clean.split(' - ');
        medPart = parts2[0].trim();
        posPart = parts2.slice(1).join(' - ').trim();
      }

      // Extraer cantidad
      var cantMatch = posPart.match(/Cant(?:idad)?:\s*([0-9]+)/i);
      if (cantMatch) {
        cant = parseInt(cantMatch[1], 10) || 1;
        posPart = posPart.replace(/·?\s*Cant(?:idad)?:\s*[0-9]+/i, '').trim();
      }
      posPart = posPart.replace(/\[Surtido externo\]/g, '').trim();

      // Extraer nombre y presentación
      var nombre = medPart;
      var presentacion = '';
      var presMatch = medPart.match(/^(.*?)\s*\((.*?)\)$/);
      if (presMatch) {
        nombre = presMatch[1].trim();
        presentacion = presMatch[2].trim();
      }

      // Buscar coincidencia en stock
      var matchStock = _stockCache.find(function (m) {
        return m.nombre.toLowerCase() === nombre.toLowerCase();
      });

      items.push({
        medId: matchStock ? matchStock.id : null,
        medicamento: nombre,
        presentacion: presentacion || (matchStock ? matchStock.presentacion : ''),
        indicacion: posPart || 'Según indicación médica',
        cantidad: cant,
        surtidoExterno: isExternal || (matchStock && matchStock.stock <= 0)
      });
    });
    return items;
  }

  function itemsToText(items) {
    if (!items || !items.length) return '';
    return items.map(function (it) {
      var pres = it.presentacion ? ' (' + it.presentacion + ')' : '';
      var cantStr = it.cantidad > 1 ? ' · Cant: ' + it.cantidad : '';
      var extStr = it.surtidoExterno ? ' [Surtido externo]' : '';
      return '• ' + it.medicamento + pres + ' — ' + (it.indicacion || 'Tomar según indicación médica') + cantStr + extStr;
    }).join('\n');
  }

  function isRecetaPanelHidden() {
    var docRx = document.getElementById('doc_receta');
    if (!docRx) return false;
    return docRx.hasAttribute('hidden') || docRx.style.display === 'none';
  }

  function syncTreatmentToReceta(opts) {
    if (opts && opts.skipHidden && isRecetaPanelHidden()) {
      _recetaDirty = true;
      return;
    }
    _recetaDirty = false;
    var raw = getActiveTreatmentText();
    var items = parseLinesToItems(raw);
    renderRecetaRows(items);
  }

  function scheduleSyncTreatmentToReceta() {
    if (isRecetaPanelHidden()) {
      _recetaDirty = true;
      return;
    }
    clearTimeout(_syncTreatmentTimer);
    _syncTreatmentTimer = setTimeout(function () {
      _syncTreatmentTimer = null;
      syncTreatmentToReceta({ skipHidden: true });
    }, 250);
  }

  function scheduleSaveToUndo() {
    clearTimeout(_saveUndoTimer);
    _saveUndoTimer = setTimeout(function () {
      _saveUndoTimer = null;
      if (typeof global.saveToUndo === 'function') global.saveToUndo();
    }, 250);
  }

  function syncRecetaToTreatment() {
    var items = getRecetaItemsFromDom();
    var txt = itemsToText(items);
    setActiveTreatmentText(txt);
  }

  function getActiveTreatmentText() {
    var hcPlan = document.querySelector('#doc_hc [name="plan"]');
    var evPlan = document.querySelector('#doc_evol [name="ne_tratamiento"]');
    if (global.docMode === 'evol' && evPlan) return evPlan.value || '';
    if (hcPlan) return hcPlan.value || '';
    if (evPlan) return evPlan.value || '';
    return '';
  }

  function setActiveTreatmentText(text) {
    var hcPlan = document.querySelector('#doc_hc [name="plan"]');
    var evPlan = document.querySelector('#doc_evol [name="ne_tratamiento"]');
    if (hcPlan) hcPlan.value = text;
    if (evPlan) evPlan.value = text;
    scheduleSaveToUndo();
  }

  /* ==========================================================================
     5. RENDERIZADO DEL LIENZO OFICIAL BLANCO #doc_receta
     ========================================================================== */
  function renderRecetaRows(items) {
    var tbody = document.getElementById('rx_items_tbody');
    var emptyMsg = document.getElementById('rx_items_empty');
    if (!tbody) return;

    if (!tbody._rxDelegated) {
      tbody._rxDelegated = true;
      tbody.addEventListener('input', function (ev) {
        if (ev.target && ev.target.closest && ev.target.closest('[contenteditable], input')) {
          syncRecetaToTreatment();
        }
      });
    }

    if (!items || !items.length) {
      tbody.innerHTML = '';
      if (emptyMsg) emptyMsg.style.display = 'block';
      return;
    }
    if (emptyMsg) emptyMsg.style.display = 'none';

    var html = '';
    items.forEach(function (it, idx) {
      var extBadge = it.surtidoExterno
        ? '<span class="rx-badge-external" title="Stock agotado en farmacia interna">Surtido externo</span>'
        : '<span class="rx-badge-internal">Farmacia interna</span>';

      html += '<tr data-rx-idx="' + idx + '">' +
        '<td class="rx-cell-num">' + (idx + 1) + '</td>' +
        '<td class="rx-cell-med">' +
          '<div class="rx-med-name" contenteditable="true" data-rx-field="medicamento">' + escapeHtml(it.medicamento) + '</div>' +
          '<div class="rx-med-pres" contenteditable="true" data-rx-field="presentacion">' + escapeHtml(it.presentacion || '') + '</div>' +
        '</td>' +
        '<td class="rx-cell-pos">' +
          '<div class="rx-pos-text" contenteditable="true" data-rx-field="indicacion">' + escapeHtml(it.indicacion) + '</div>' +
        '</td>' +
        '<td class="rx-cell-cant">' +
          '<input type="number" min="1" max="99" class="rx-cant-input" data-rx-field="cantidad" value="' + (it.cantidad || 1) + '">' +
        '</td>' +
        '<td class="rx-cell-status">' + extBadge + '</td>' +
        '<td class="rx-cell-actions no-print">' +
          '<button type="button" class="rx-row-del" onclick="AcheFarmacia.removeRecetaItem(' + idx + ')" title="Eliminar medicamento">' +
            '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 6h18M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg>' +
          '</button>' +
        '</td>' +
      '</tr>';
    });

    tbody.innerHTML = html;
  }

  function getRecetaItemsFromDom() {
    var tbody = document.getElementById('rx_items_tbody');
    if (!tbody) return [];
    var rows = tbody.querySelectorAll('tr[data-rx-idx]');
    var items = [];
    rows.forEach(function (tr) {
      var medEl = tr.querySelector('[data-rx-field="medicamento"]');
      var presEl = tr.querySelector('[data-rx-field="presentacion"]');
      var posEl = tr.querySelector('[data-rx-field="indicacion"]');
      var cantEl = tr.querySelector('[data-rx-field="cantidad"]');
      var isExt = tr.querySelector('.rx-badge-external') !== null;

      var med = medEl ? medEl.textContent.trim() : '';
      if (!med) return;

      var pres = presEl ? presEl.textContent.trim() : '';
      var pos = posEl ? posEl.textContent.trim() : '';
      var cant = cantEl ? parseInt(cantEl.value, 10) || 1 : 1;

      var matchStock = _stockCache.find(function (m) {
        return m.nombre.toLowerCase() === med.toLowerCase();
      });

      items.push({
        medId: matchStock ? matchStock.id : null,
        medicamento: med,
        presentacion: pres,
        indicacion: pos,
        cantidad: cant,
        surtidoExterno: isExt || (matchStock && matchStock.stock <= 0)
      });
    });
    return items;
  }

  function removeRecetaItem(idx) {
    var items = getRecetaItemsFromDom();
    if (idx >= 0 && idx < items.length) {
      items.splice(idx, 1);
      renderRecetaRows(items);
      syncRecetaToTreatment();
    }
  }

  /* ==========================================================================
     6. UI: CAJÓN LATERAL #ache_farmacia_drawer Y MODAL DE POSOLOGÍA
     ========================================================================= */
  function injectDrawerHtml() {
    if (document.getElementById('ache_farmacia_drawer')) return;

    var drawer = document.createElement('div');
    drawer.id = 'ache_farmacia_drawer';
    drawer.className = 'ache-farmacia-drawer';
    drawer.setAttribute('role', 'dialog');
    drawer.setAttribute('aria-modal', 'true');
    drawer.setAttribute('aria-label', 'Farmacia e Inventario en Tiempo Real');
    drawer.setAttribute('aria-hidden', 'true');
    drawer.setAttribute('inert', '');
    drawer.innerHTML =
      '<div class="afd-backdrop" onclick="AcheFarmacia.closeDrawer()"></div>' +
      '<div class="afd-content">' +
        '<div class="afd-header">' +
          '<div class="afd-header-title">' +
            '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="m10.5 20.5 10-10a4.95 4.95 0 1 0-7-7l-10 10a4.95 4.95 0 1 0 7 7Z"/><path d="m8.5 8.5 7 7"/></svg>' +
            '<h3>Farmacia e Inventario en Tiempo Real</h3>' +
          '</div>' +
          '<button type="button" class="afd-btn-close" aria-label="Cerrar búsqueda de farmacia" title="Cerrar" onclick="AcheFarmacia.closeDrawer()">' +
            '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>' +
          '</button>' +
        '</div>' +
        '<div class="afd-search-bar">' +
          '<input type="text" id="afd_search_input" aria-label="Buscar medicamento o insumo" placeholder="Buscar medicamento o insumo..." oninput="AcheFarmacia.filterDrawer()">' +
        '</div>' +
        '<div class="afd-categories" id="afd_categories_bar">' +
          // Categorías dinámicas
        '</div>' +
        '<div class="afd-list" id="afd_items_list">' +
          '<div class="afd-loading">Cargando inventario de farmacia…</div>' +
        '</div>' +
      '</div>';
    document.body.appendChild(drawer);

    drawer.addEventListener('click', function (ev) {
      var catBtn = ev.target && ev.target.closest ? ev.target.closest('.afd-cat-pill[data-cat]') : null;
      if (catBtn) {
        filterDrawer(catBtn.getAttribute('data-cat') || 'TODOS');
        return;
      }
      var medBtn = ev.target && ev.target.closest ? ev.target.closest('[data-med-id]') : null;
      if (medBtn) {
        openPosologyModal(medBtn.getAttribute('data-med-id'));
      }
    });

    // Modal de Posología
    var modal = document.createElement('div');
    modal.id = 'ache_posology_modal';
    modal.className = 'ache-posology-modal';
    modal.setAttribute('role', 'dialog');
    modal.setAttribute('aria-modal', 'true');
    modal.setAttribute('aria-labelledby', 'apm_title');
    modal.setAttribute('aria-hidden', 'true');
    modal.setAttribute('inert', '');
    modal.innerHTML =
      '<div class="apm-backdrop" onclick="AcheFarmacia.closePosologyModal()"></div>' +
      '<div class="apm-dialog">' +
        '<div class="apm-header">' +
          '<h3 id="apm_title">Prescribir Medicamento</h3>' +
          '<button type="button" class="apm-btn-close" aria-label="Cerrar prescripción" title="Cerrar" onclick="AcheFarmacia.closePosologyModal()">' +
            '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>' +
          '</button>' +
        '</div>' +
        '<div class="apm-body">' +
          '<div class="apm-med-badge" id="apm_med_badge">' +
            '<span class="apm-code" id="apm_med_code">CIPRO-2MG</span>' +
            '<strong id="apm_med_name">CEPOKAB CIPROFLOXACINO 2MG/ML</strong>' +
            '<span class="apm-pres" id="apm_med_pres">Solución Inyectable</span>' +
            '<span class="apm-stock" id="apm_med_stock">Stock: 24 Frascos</span>' +
          '</div>' +
          '<div id="apm_stock_alert" class="apm-stock-alert" style="display:none;">' +
            '<strong>Stock insuficiente en farmacia:</strong> se prescribirá para surtido externo.' +
          '</div>' +
          '<div id="apm_posology_group">' +
            '<span class="apm-label">Posología sugerida (haga clic para seleccionar o edite libremente):</span>' +
            '<div class="apm-chips" id="apm_posology_chips"></div>' +
            '<label for="apm_posology_text" class="apm-label" style="margin-top:10px;">Instrucciones / Posología final:</label>' +
            '<textarea id="apm_posology_text" rows="2" class="apm-textarea" placeholder=""></textarea>' +
          '</div>' +
          '<div id="apm_supply_group" style="display:none;">' +
            '<label for="apm_supply_text" class="apm-label">Indicación o destino del insumo / material:</label>' +
            '<input type="text" id="apm_supply_text" class="apm-input" value="Para uso y curación clínica según indicación">' +
          '</div>' +
          '<div class="apm-row-grid">' +
            '<div class="apm-field">' +
              '<label for="apm_qty_input" class="apm-label">Cantidad a prescribir / surtir:</label>' +
              '<input type="number" id="apm_qty_input" min="1" max="99" value="1" class="apm-input">' +
            '</div>' +
            '<div class="apm-field" id="apm_route_field">' +
              '<label for="apm_route_select" class="apm-label">Vía de administración:</label>' +
              '<select id="apm_route_select" class="apm-select">' +
                '<option value="Vía oral">Vía oral</option>' +
                '<option value="Intravenosa">Intravenosa (IV)</option>' +
                '<option value="Intramuscular">Intramuscular (IM)</option>' +
                '<option value="Subcutánea">Subcutánea (SC)</option>' +
                '<option value="Tópica">Tópica</option>' +
                '<option value="Oftálmica">Oftálmica</option>' +
                '<option value="Ótica">Ótica</option>' +
                '<option value="Inhalatoria">Inhalatoria</option>' +
                '<option value="Rectal">Rectal</option>' +
                '<option value="Sublingual">Sublingual</option>' +
              '</select>' +
            '</div>' +
          '</div>' +
        '</div>' +
        '<div class="apm-footer">' +
          '<button type="button" class="apm-btn-cancel" onclick="AcheFarmacia.closePosologyModal()">Cerrar</button>' +
          '<button type="button" class="apm-btn-confirm" id="apm_btn_confirm" onclick="AcheFarmacia.confirmAddPrescription()">' +
            '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="20 6 9 17 4 12"/></svg>' +
            '<span>Insertar al Tratamiento y Receta</span>' +
          '</button>' +
        '</div>' +
      '</div>';
    document.body.appendChild(modal);

    if (!window._acheFarmaciaEscBound) {
      window._acheFarmaciaEscBound = true;
      document.addEventListener('keydown', function (ev) {
        if (ev.key !== 'Escape') return;
        var posModal = document.getElementById('ache_posology_modal');
        if (posModal && posModal.classList.contains('open')) {
          ev.stopImmediatePropagation();
          closePosologyModal();
          return;
        }
        var drw = document.getElementById('ache_farmacia_drawer');
        if (drw && drw.classList.contains('open')) {
          ev.stopImmediatePropagation();
          closeDrawer();
        }
      });
    }
  }

  function openDrawer(targetField) {
    _activeTargetField = targetField || 'plan';
    var drawer = document.getElementById('ache_farmacia_drawer');
    if (drawer) {
      drawer.classList.add('open');
      drawer.setAttribute('aria-hidden', 'false');
      drawer.removeAttribute('inert');
      renderDrawerCatalog(true);
      setTimeout(function () {
        var inp = document.getElementById('afd_search_input');
        if (inp) inp.focus();
      }, 100);
    }
  }

  function closeDrawer() {
    var drawer = document.getElementById('ache_farmacia_drawer');
    if (drawer) {
      drawer.classList.remove('open');
      drawer.setAttribute('aria-hidden', 'true');
      drawer.setAttribute('inert', '');
    }
    if (typeof window.exitFarmaciaView === 'function') {
      window.exitFarmaciaView();
    }
  }

  var _currentCategoryFilter = 'TODOS';
  function filterDrawer(category) {
    if (category !== undefined) _currentCategoryFilter = category;
    renderDrawerCatalog(true);
  }

  function renderDrawerCatalog(force) {
    var drawer = document.getElementById('ache_farmacia_drawer');
    if (!force && (!drawer || !drawer.classList.contains('open'))) {
      _drawerDirty = true;
      return;
    }
    var catBar = document.getElementById('afd_categories_bar');
    var listEl = document.getElementById('afd_items_list');
    var searchInp = document.getElementById('afd_search_input');
    if (!listEl) return;
    _drawerDirty = false;

    var query = searchInp ? searchInp.value.toLowerCase().trim() : '';

    // Render categorías con conteo O(N) en una sola pasada
    if (catBar) {
      var countsByCat = Object.create(null);
      for (var i = 0; i < _stockCache.length; i++) {
        var c = _stockCache[i].categoria;
        if (c) countsByCat[c] = (countsByCat[c] || 0) + 1;
      }
      var catHtml = '<button type="button" class="afd-cat-pill ' + (_currentCategoryFilter === 'TODOS' ? 'active' : '') + '" data-cat="TODOS">Todos (' + _stockCache.length + ')</button>';
      _categories.forEach(function (cat) {
        var count = countsByCat[cat] || 0;
        catHtml += '<button type="button" class="afd-cat-pill ' + (_currentCategoryFilter === cat ? 'active' : '') + '" data-cat="' + escapeHtml(cat) + '">' + escapeHtml(cat) + ' (' + count + ')</button>';
      });
      catBar.innerHTML = catHtml;
    }

    // Filtrar items
    var filtered = _stockCache.filter(function (m) {
      if (_currentCategoryFilter !== 'TODOS' && m.categoria !== _currentCategoryFilter) return false;
      if (!query) return true;
      var str = (m.nombre + ' ' + m.codigo + ' ' + m.presentacion + ' ' + m.categoria).toLowerCase();
      return str.includes(query);
    });

    if (!filtered.length) {
      listEl.innerHTML = '<div class="afd-empty">No se encontraron medicamentos o insumos con ese criterio.</div>';
      return;
    }

    var html = '';
    filtered.forEach(function (m) {
      var badgeCls = 'stock-ok';
      var badgeText = m.stock + ' ' + m.unidad;
      if (m.stock <= 0) {
        badgeCls = 'stock-out';
        badgeText = 'Agotado (0)';
      } else if (m.stock <= 10) {
        badgeCls = 'stock-low';
        badgeText = 'Bajo (' + m.stock + ' ' + m.unidad + ')';
      }

      var insumoTag = esInsumo(m) ? '<span class="afd-insumo-tag">Insumo</span>' : '';

      html += '<div class="afd-card">' +
        '<div class="afd-card-top">' +
          '<span class="afd-card-code">' + escapeHtml(m.codigo) + '</span>' +
          insumoTag +
          '<span class="afd-card-stock ' + badgeCls + '">' + badgeText + '</span>' +
        '</div>' +
        '<h4 class="afd-card-name">' + escapeHtml(m.nombre) + '</h4>' +
        '<p class="afd-card-pres">' + escapeHtml(m.presentacion) + '</p>' +
        '<div class="afd-card-footer">' +
          '<span class="afd-card-cat">' + escapeHtml(m.categoria) + '</span>' +
          '<button type="button" class="afd-card-add-btn" data-med-id="' + escapeHtml(m.id) + '">' +
            '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>' +
            '<span>Recetar</span>' +
          '</button>' +
        '</div>' +
      '</div>';
    });

    listEl.innerHTML = html;
  }

  var _currentPrescribingMed = null;
  function openPosologyModal(medId) {
    var med = _stockCache.find(function (m) { return String(m.id) === String(medId); });
    if (!med) return;
    _currentPrescribingMed = med;

    var modal = document.getElementById('ache_posology_modal');
    if (!modal) return;
    modal.setAttribute('aria-hidden', 'false');
    modal.removeAttribute('inert');

    var isIns = esInsumo(med);
    document.getElementById('apm_title').textContent = isIns ? 'Agregar Insumo Clínico' : 'Prescribir Medicamento';
    document.getElementById('apm_med_code').textContent = med.codigo;
    document.getElementById('apm_med_name').textContent = med.nombre;
    document.getElementById('apm_med_pres').textContent = med.presentacion;

    var stockEl = document.getElementById('apm_med_stock');
    var alertEl = document.getElementById('apm_stock_alert');
    stockEl.textContent = 'Stock actual: ' + med.stock + ' ' + med.unidad;

    if (med.stock <= 0) {
      stockEl.style.color = '#dc2626';
      alertEl.style.display = 'block';
    } else {
      stockEl.style.color = med.stock <= 10 ? '#d97706' : '#16a34a';
      alertEl.style.display = 'none';
    }

    var posGroup = document.getElementById('apm_posology_group');
    var supGroup = document.getElementById('apm_supply_group');
    var routeField = document.getElementById('apm_route_field');

    if (isIns) {
      posGroup.style.display = 'none';
      routeField.style.display = 'none';
      supGroup.style.display = 'block';
    } else {
      posGroup.style.display = 'block';
      routeField.style.display = 'block';
      supGroup.style.display = 'none';

      var chipsEl = document.getElementById('apm_posology_chips');
      var suggestions = getPosologySuggestions(med);
      var chipsHtml = '';
      suggestions.forEach(function (sug, sIdx) {
        chipsHtml += '<button type="button" class="apm-chip ' + (sIdx === 0 ? 'selected' : '') + '" onclick="AcheFarmacia.selectPosologyChip(this)">' + escapeHtml(sug) + '</button>';
      });
      chipsEl.innerHTML = chipsHtml;
      document.getElementById('apm_posology_text').value = suggestions.length ? suggestions[0] : '';
    }

    document.getElementById('apm_qty_input').value = 1;
    modal.classList.add('open');
  }

  function selectPosologyChip(btn) {
    var chips = document.querySelectorAll('.apm-chip');
    chips.forEach(function (c) { c.classList.remove('selected'); });
    btn.classList.add('selected');
    document.getElementById('apm_posology_text').value = btn.textContent.trim();
  }

  function closePosologyModal() {
    var modal = document.getElementById('ache_posology_modal');
    if (modal) {
      modal.classList.remove('open');
      modal.setAttribute('aria-hidden', 'true');
      modal.setAttribute('inert', '');
    }
    _currentPrescribingMed = null;
  }

  function confirmAddPrescription() {
    if (!_currentPrescribingMed) return;
    var med = _currentPrescribingMed;
    var isIns = esInsumo(med);
    var qty = parseInt(document.getElementById('apm_qty_input').value, 10) || 1;
    var posology = '';

    if (isIns) {
      posology = document.getElementById('apm_supply_text').value.trim() || 'Para uso y curación clínica';
    } else {
      posology = document.getElementById('apm_posology_text').value.trim() || 'Tomar según indicación médica';
      var routeSel = document.getElementById('apm_route_select');
      var route = routeSel ? routeSel.value.trim() : '';
      if (route && !posology.toLowerCase().includes(route.toLowerCase())) {
        posology += ' · ' + route;
      }
    }

    var line = formatPrescriptionLine(med, posology, qty, med.stock <= 0);

    // 1) Agregar al textarea visible del panel activo
    var targetTa = null;
    var activePanel = document.querySelector('#print-area .doc-panel:not([hidden])');
    if (activePanel) {
      targetTa = activePanel.querySelector('[name="' + _activeTargetField + '"]') ||
        activePanel.querySelector('[name="ne_tratamiento"], [name="plan"], [name="rx_medicamentos"], [name="tratamiento"], textarea');
    }
    if (!targetTa) {
      if (_activeTargetField === 'ne_tratamiento') {
        targetTa = document.querySelector('#doc_evol [name="ne_tratamiento"]');
      } else {
        targetTa = document.querySelector('#doc_hc [name="plan"]');
      }
    }
    if (!targetTa) targetTa = document.querySelector('#print-area [name="plan"], #print-area [name="ne_tratamiento"]');

    if (targetTa) {
      var curr = targetTa.value.trim();
      targetTa.value = curr ? (curr + '\n' + line) : line;
      targetTa.dispatchEvent(new Event('input', { bubbles: true }));
    }

    // 2) Sincronizar hacia lienzo de receta (omite DOM si #doc_receta está oculto)
    syncTreatmentToReceta({ skipHidden: true });

    closePosologyModal();
    closeDrawer();

    if (typeof global.toast === 'function') {
      global.toast(med.nombre + ' agregado al plan y receta');
    }
  }

  /* ==========================================================================
     7. AUTOCOMPLETE RÁPIDO DIRECTO SOBRE LOS CAMPOS DE TRATAMIENTO
     ========================================================================== */
  function attachTreatmentHooks() {
    var targets = [
      { sel: '#doc_hc [name="plan"]', id: 'plan' },
      { sel: '#doc_evol [name="ne_tratamiento"]', id: 'ne_tratamiento' }
    ];

    targets.forEach(function (tgt) {
      var ta = document.querySelector(tgt.sel);
      if (!ta) return;
      var parent = ta.closest('.field') || ta.closest('.ne-block-body') || ta.parentElement;
      if (!parent || parent.querySelector('.ache-rx-bar-quick')) return;

      var bar = document.createElement('div');
      bar.className = 'ache-rx-bar-quick no-print';
      bar.innerHTML =
        '<div class="arb-search-box">' +
          '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>' +
          '<input type="text" class="arb-quick-input" placeholder="" aria-label="Buscar medicamento o insumo en farmacia" data-target="' + tgt.id + '">' +
          '<div class="arb-dropdown" style="display:none;"></div>' +
        '</div>' +
        '<button type="button" class="arb-btn-drawer" onclick="AcheFarmacia.openDrawer(\'' + tgt.id + '\')">' +
          '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="m10.5 20.5 10-10a4.95 4.95 0 1 0-7-7l-10 10a4.95 4.95 0 1 0 7 7Z"/><path d="m8.5 8.5 7 7"/></svg>' +
          '<span>Ver Stock de Farmacia</span>' +
        '</button>';

      parent.insertBefore(bar, ta);

      var inp = bar.querySelector('.arb-quick-input');
      var drop = bar.querySelector('.arb-dropdown');

      inp.addEventListener('input', function () {
        var val = inp.value.toLowerCase().trim();
        if (!val || val.length < 2) {
          drop.style.display = 'none';
          return;
        }

        var matches = _stockCache.filter(function (m) {
          return (m.nombre + ' ' + m.codigo + ' ' + m.presentacion).toLowerCase().includes(val);
        }).slice(0, 8);

        if (!matches.length) {
          drop.innerHTML = '<div class="arb-drop-empty">Sin coincidencias en stock.</div>';
          drop.style.display = 'block';
          return;
        }

        var dropHtml = '';
        matches.forEach(function (m) {
          var stockLabel = m.stock <= 0 ? 'Agotado' : (m.stock + ' ' + m.unidad);
          var stockCls = m.stock <= 0 ? 'stock-out' : (m.stock <= 10 ? 'stock-low' : 'stock-ok');
          dropHtml += '<div class="arb-drop-item" data-med-id="' + m.id + '">' +
            '<div class="arb-item-main">' +
              '<strong>' + escapeHtml(m.nombre) + '</strong>' +
              '<small>' + escapeHtml(m.presentacion) + '</small>' +
            '</div>' +
            '<span class="arb-item-stock ' + stockCls + '">' + stockLabel + '</span>' +
          '</div>';
        });

        drop.innerHTML = dropHtml;
        drop.style.display = 'block';

        drop.querySelectorAll('.arb-drop-item').forEach(function (itemEl) {
          itemEl.addEventListener('click', function () {
            var mId = itemEl.getAttribute('data-med-id');
            inp.value = '';
            drop.style.display = 'none';
            _activeTargetField = tgt.id;
            openPosologyModal(mId);
          });
        });
      });

      // Sincronizar con debounce cuando el médico edita manualmente el textarea
      ta.addEventListener('input', function () {
        scheduleSyncTreatmentToReceta();
      });
    });

    // Cerrar cualquier dropdown abierto al hacer clic fuera (un solo listener global)
    if (!window._acheFarmaciaOutsideClickBound) {
      window._acheFarmaciaOutsideClickBound = true;
      document.addEventListener('click', function (e) {
        document.querySelectorAll('.ache-rx-bar-quick').forEach(function (barEl) {
          if (!barEl.contains(e.target)) {
            var d = barEl.querySelector('.arb-dropdown');
            if (d) d.style.display = 'none';
          }
        });
      });
    }
  }

  /* ==========================================================================
     8. ESTILOS CSS INYECTADOS
     ========================================================================== */
  function injectStyles() {
    if (document.getElementById('ache_farmacia_styles')) return;
    var style = document.createElement('style');
    style.id = 'ache_farmacia_styles';
    style.textContent =
      '.ache-rx-bar-quick { display: flex; align-items: center; justify-content: space-between; gap: 8px; margin-bottom: 6px; background: #f8fafc; border: 1px solid #cbd5e1; border-radius: 6px; padding: 4px 8px; }' +
      '.arb-search-box { position: relative; flex: 1; min-width: 0; }' +
      '.arb-search-box svg { position: absolute; left: 8px; top: 50%; transform: translateY(-50%); color: #64748b; pointer-events: none; }' +
      '.arb-quick-input { width: 100%; border: 1px solid #cbd5e1; border-radius: 4px; padding: 4px 8px 4px 28px; font-size: 11px; background: #fff; color: #1e293b; box-sizing: border-box; }' +
      '.arb-quick-input:focus { outline: 2px solid #1F4E79; outline-offset: 1px; border-color: #1F4E79; box-shadow: 0 0 0 2px rgba(31,78,121,0.15); }' +
      '.arb-dropdown { position: absolute; top: calc(100% + 4px); left: 0; right: 0; max-height: 240px; overflow-y: auto; background: #fff; border: 1px solid #cbd5e1; border-radius: 6px; box-shadow: 0 10px 15px -3px rgba(0,0,0,0.1); z-index: 1050; }' +
      '.arb-drop-item { display: flex; justify-content: space-between; align-items: center; padding: 6px 10px; border-bottom: 1px solid #f1f5f9; cursor: pointer; transition: background 0.15s; }' +
      '.arb-drop-item:hover { background: #f0f7ff; }' +
      '.arb-item-main strong { display: block; font-size: 11px; color: #0f172a; }' +
      '.arb-item-main small { font-size: 10px; color: #64748b; }' +
      '.arb-item-stock { font-size: 10px; font-weight: 700; padding: 2px 6px; border-radius: 4px; }' +
      '.arb-drop-empty { padding: 10px; text-align: center; font-size: 11px; color: #64748b; }' +
      '.arb-btn-drawer { display: inline-flex; align-items: center; gap: 5px; background: #1F4E79; color: #fff; border: none; border-radius: 4px; padding: 5px 10px; font-size: 11px; font-weight: 600; cursor: pointer; white-space: nowrap; transition: background 0.2s; }' +
      '.arb-btn-drawer:hover { background: #163857; }' +

      '/* Drawer Lateral */' +
      '.ache-farmacia-drawer { position: fixed; inset: 0; z-index: 620; pointer-events: none; opacity: 0; visibility: hidden; overflow: hidden; transition: opacity 0.25s ease, visibility 0.25s ease; }' +
      '.ache-farmacia-drawer.open { pointer-events: auto; opacity: 1; visibility: visible; }' +
      '.afd-backdrop { position: absolute; inset: 0; background: rgba(15,23,42,0.45); backdrop-filter: blur(2px); }' +
      '.afd-content { position: absolute; top: 0; right: 0; width: 440px; max-width: 90vw; height: 100%; background: #ffffff; box-shadow: -10px 0 25px rgba(0,0,0,0.15); display: flex; flex-direction: column; transform: translateX(100%); transition: transform 0.25s cubic-bezier(0.16, 1, 0.3, 1); }' +
      '.ache-farmacia-drawer.open .afd-content { transform: translateX(0); }' +
      '.afd-header { display: flex; align-items: center; justify-content: space-between; padding: 14px 18px; border-bottom: 1px solid #e2e8f0; background: #f8fafc; }' +
      '.afd-header-title { display: flex; align-items: center; gap: 8px; color: #1F4E79; }' +
      '.afd-header-title h3 { font-size: 14px; font-weight: 700; margin: 0; }' +
      '.afd-btn-close { background: none; border: none; color: #64748b; cursor: pointer; padding: 4px; border-radius: 4px; }' +
      '.afd-btn-close:hover { background: #e2e8f0; color: #0f172a; }' +
      '.afd-search-bar { padding: 12px 18px 8px; background: #fff; }' +
      '.afd-search-bar input { width: 100%; border: 1.5px solid #cbd5e1; border-radius: 6px; padding: 8px 12px; font-size: 12px; color: #0f172a; box-sizing: border-box; }' +
      '.afd-search-bar input:focus { outline: 2px solid #1F4E79; outline-offset: 1px; border-color: #1F4E79; box-shadow: 0 0 0 2px rgba(31,78,121,0.15); }' +
      '.afd-categories { display: flex; gap: 6px; overflow-x: auto; padding: 4px 18px 10px; border-bottom: 1px solid #f1f5f9; }' +
      '.afd-categories::-webkit-scrollbar { height: 4px; }' +
      '.afd-cat-pill { border: 1px solid #cbd5e1; background: #f8fafc; color: #475569; font-size: 10.5px; font-weight: 600; padding: 3px 8px; border-radius: 12px; white-space: nowrap; cursor: pointer; }' +
      '.afd-cat-pill.active { background: #1F4E79; color: #fff; border-color: #1F4E79; }' +
      '.afd-list { flex: 1; overflow-y: auto; padding: 14px 18px; display: flex; flex-direction: column; gap: 10px; }' +
      '.afd-card { border: 1px solid #e2e8f0; border-radius: 8px; padding: 10px 12px; background: #fff; cursor: pointer; transition: border-color 0.15s ease, box-shadow 0.15s ease, background-color 0.15s ease; box-shadow: 0 1px 3px rgba(0,0,0,0.03); }' +
      '.afd-card:hover { border-color: #1F4E79; box-shadow: 0 4px 6px -1px rgba(0,0,0,0.08); }' +
      '.afd-card-top { display: flex; justify-content: space-between; align-items: center; margin-bottom: 4px; gap: 6px; }' +
      '.afd-card-code { font-family: monospace; font-size: 10px; font-weight: 700; color: #1F4E79; }' +
      '.afd-insumo-tag { font-size: 9.5px; font-weight: 700; background: #e0f2fe; color: #0369a1; padding: 1px 5px; border-radius: 3px; }' +
      '.afd-card-stock { font-size: 10px; font-weight: 700; padding: 2px 6px; border-radius: 4px; }' +
      '.stock-ok { background: #dcfce7; color: #15803d; }' +
      '.stock-low { background: #fef3c7; color: #b45309; }' +
      '.stock-out { background: #fee2e2; color: #b91c1c; }' +
      '.afd-card-name { font-size: 12px; font-weight: 700; color: #0f172a; margin: 0 0 2px; }' +
      '.afd-card-pres { font-size: 11px; color: #64748b; margin: 0 0 8px; }' +
      '.afd-card-footer { display: flex; justify-content: space-between; align-items: center; }' +
      '.afd-card-cat { font-size: 10px; color: #94a3b8; font-weight: 500; }' +
      '.afd-card-add-btn { display: inline-flex; align-items: center; gap: 4px; background: #f0f7ff; color: #1F4E79; border: 1px solid #bfdbfe; border-radius: 4px; padding: 3px 8px; font-size: 11px; font-weight: 600; cursor: pointer; }' +
      '.afd-card:hover .afd-card-add-btn { background: #1F4E79; color: #fff; border-color: #1F4E79; }' +
      '.afd-loading, .afd-empty { text-align: center; padding: 40px 20px; font-size: 12px; color: #64748b; }' +

      '/* Modal Posología */' +
      '.ache-posology-modal { position: fixed; inset: 0; z-index: 1320; display: none; align-items: center; justify-content: center; }' +
      '.ache-posology-modal.open { display: flex; }' +
      '.apm-backdrop { position: absolute; inset: 0; background: rgba(15,23,42,0.6); backdrop-filter: blur(3px); }' +
      '.apm-dialog { position: relative; width: 520px; max-width: 92vw; background: #fff; border-radius: 12px; box-shadow: 0 20px 25px -5px rgba(0,0,0,0.2); overflow: hidden; display: flex; flex-direction: column; animation: apmScale 0.2s ease-out; }' +
      '@keyframes apmScale { from { opacity: 0; transform: scale(0.96); } to { opacity: 1; transform: scale(1); } }' +
      '@media (prefers-reduced-motion: reduce) { .ache-farmacia-drawer, .afd-content, .apm-dialog, .afd-card, .apm-chip, .arb-btn-drawer { transition: none !important; animation: none !important; } }' +
      '.apm-header { display: flex; justify-content: space-between; align-items: center; padding: 14px 20px; background: #f8fafc; border-bottom: 1px solid #e2e8f0; }' +
      '.apm-header h3 { font-size: 14px; font-weight: 700; color: #0f172a; margin: 0; }' +
      '.apm-btn-close { background: none; border: none; color: #64748b; cursor: pointer; padding: 4px; border-radius: 4px; }' +
      '.apm-body { padding: 18px 20px; display: flex; flex-direction: column; gap: 14px; max-height: 75vh; overflow-y: auto; }' +
      '.apm-med-badge { background: #f1f5f9; border-left: 4px solid #1F4E79; padding: 10px 14px; border-radius: 4px; display: flex; flex-direction: column; gap: 2px; }' +
      '.apm-code { font-family: monospace; font-size: 10px; color: #64748b; font-weight: 700; }' +
      '.apm-med-badge strong { font-size: 13px; color: #0f172a; }' +
      '.apm-pres { font-size: 11.5px; color: #475569; }' +
      '.apm-stock { font-size: 11px; font-weight: 700; margin-top: 4px; }' +
      '.apm-stock-alert { background: #fef2f2; border: 1px solid #fecaca; color: #991b1b; padding: 8px 12px; border-radius: 6px; font-size: 11.5px; }' +
      '.apm-label { display: block; font-size: 11px; font-weight: 700; color: #334155; margin-bottom: 4px; }' +
      '.apm-chips { display: flex; flex-direction: column; gap: 6px; }' +
      '.apm-chip { text-align: left; background: #f8fafc; border: 1px solid #cbd5e1; border-radius: 6px; padding: 6px 10px; font-size: 11.5px; color: #1e293b; cursor: pointer; transition: background-color 0.15s ease, border-color 0.15s ease, color 0.15s ease; }' +
      '.apm-chip:hover { background: #f0f7ff; border-color: #93c5fd; }' +
      '.apm-chip.selected { background: #eff6ff; border-color: #1F4E79; color: #1F4E79; font-weight: 600; box-shadow: 0 0 0 1px #1F4E79; }' +
      '.apm-textarea { width: 100%; border: 1.5px solid #cbd5e1; border-radius: 6px; padding: 8px 10px; font-size: 12px; color: #0f172a; box-sizing: border-box; font-family: inherit; }' +
      '.apm-textarea:focus, .apm-input:focus, .apm-select:focus { outline: 2px solid #1F4E79; outline-offset: 1px; border-color: #1F4E79; box-shadow: 0 0 0 2px rgba(31,78,121,0.15); }' +
      '.apm-input, .apm-select { width: 100%; border: 1.5px solid #cbd5e1; border-radius: 6px; padding: 6px 10px; font-size: 12px; color: #0f172a; box-sizing: border-box; }' +
      '.apm-row-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; }' +
      '.apm-footer { display: flex; justify-content: flex-end; gap: 10px; padding: 12px 20px; background: #f8fafc; border-top: 1px solid #e2e8f0; }' +
      '.apm-btn-cancel { background: #fff; border: 1px solid #cbd5e1; border-radius: 6px; padding: 7px 14px; font-size: 12px; font-weight: 600; color: #475569; cursor: pointer; }' +
      '.apm-btn-confirm { display: inline-flex; align-items: center; gap: 6px; background: #1F4E79; border: none; border-radius: 6px; padding: 7px 16px; font-size: 12px; font-weight: 600; color: #fff; cursor: pointer; }' +
      '.apm-btn-confirm:hover { background: #163857; }' +

      '/* Tabla de Prescripción en Receta Oficial */' +
      '.rx-table { width: 100%; border-collapse: collapse; margin-top: 8px; font-size: 10pt; }' +
      '.rx-table th { background: #f1f5f9; color: #1F4E79; font-weight: 700; border-bottom: 2px solid #cbd5e1; padding: 6px 8px; text-align: left; }' +
      '.rx-table td { border-bottom: 1px solid #e2e8f0; padding: 6px 8px; vertical-align: top; }' +
      '.rx-cell-num { width: 28px; text-align: center; font-weight: 700; color: #64748b; }' +
      '.rx-med-name { font-weight: 700; color: #0f172a; }' +
      '.rx-med-pres { font-size: 8.5pt; color: #64748b; }' +
      '.rx-cell-pos { color: #1e293b; }' +
      '.rx-cell-cant { width: 55px; text-align: center; }' +
      '.rx-cant-input { width: 45px; text-align: center; border: 1px solid #cbd5e1; border-radius: 4px; padding: 2px 4px; font-weight: 700; }' +
      '.rx-cell-status { width: 120px; }' +
      '.rx-badge-internal { display: inline-block; font-size: 7.5pt; font-weight: 700; background: #dcfce7; color: #15803d; padding: 2px 5px; border-radius: 3px; }' +
      '.rx-badge-external { display: inline-block; font-size: 7.5pt; font-weight: 700; background: #fee2e2; color: #b91c1c; padding: 2px 5px; border-radius: 3px; }' +
      '.rx-cell-actions { width: 35px; text-align: center; }' +
      '.rx-row-del { background: none; border: none; color: #ef4444; cursor: pointer; padding: 4px; border-radius: 3px; }' +
      '.rx-row-del:hover { background: #fee2e2; }' +
      '.rx-empty-alert { padding: 20px; text-align: center; color: #94a3b8; font-style: italic; background: #f8fafc; border: 1px dashed #cbd5e1; border-radius: 6px; margin-top: 8px; }' +
'@media print { .ache-rx-bar-quick, .arb-search-box, .arb-quick-input, .arb-dropdown, .arb-btn-drawer, .rx-cell-actions, .rx-row-del, .ache-farmacia-drawer, .ache-posology-modal, .no-print { display: none !important; } .rx-cant-input { border: none !important; background: transparent !important; } }';
    document.head.appendChild(style);
  }

  function escapeHtml(str) {
    if (!str) return '';
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  /* ==========================================================================
     9. EXPOSICIÓN GLOBAL
     ========================================================================== */
  global.AcheFarmacia = {
    init: initFarmaciaEngine,
    reloadForActiveClinic: subscribeFarmaciaLive,
    getStock: function () { return _stockCache; },
    getCategories: function () { return _categories; },
    esInsumo: esInsumo,
    esMedicamento: esMedicamento,
    getPosologySuggestions: getPosologySuggestions,
    formatPrescriptionLine: formatPrescriptionLine,
    descontarReceta: descontarReceta,
    syncTreatmentToReceta: syncTreatmentToReceta,
    syncRecetaToTreatment: syncRecetaToTreatment,
    parseLinesToItems: parseLinesToItems,
    itemsToText: itemsToText,
    renderRecetaRows: renderRecetaRows,
    getRecetaItemsFromDom: getRecetaItemsFromDom,
    removeRecetaItem: removeRecetaItem,
    openDrawer: openDrawer,
    closeDrawer: closeDrawer,
    filterDrawer: filterDrawer,
    openPosologyModal: openPosologyModal,
    selectPosologyChip: selectPosologyChip,
    closePosologyModal: closePosologyModal,
    confirmAddPrescription: confirmAddPrescription,
    attachTreatmentHooks: attachTreatmentHooks
  };

  // Inicialización automática al cargar DOM
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initFarmaciaEngine);
  } else {
    initFarmaciaEngine();
  }

})(typeof window !== 'undefined' ? window : globalThis);
