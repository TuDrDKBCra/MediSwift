/**
 * Ache-Swift · Puente en Tiempo Real hacia Cloudflare Agents SDK (ClinicAgent)
 * Conecta cada institución a su Durable Object aislado `/agents/clinic-agent/{institutionId}`
 * y aplica actualizaciones remotas empujadas desde el Hub Central de MediSwift en 0ms.
 */
(function () {
  'use strict';

  var EDGE_HOST_STORAGE_KEY = 'ms:v2:agents_edge_host';
  var ws = null;
  var connectedCid = null;
  var reconnectTimer = null;
  var reconnectAttempt = 0;

  function resolveEdgeHost() {
    try {
      if (window.__MS_AGENTS_HOST__ && String(window.__MS_AGENTS_HOST__).trim()) {
        return String(window.__MS_AGENTS_HOST__).trim().replace(/\/+$/, '');
      }
      var stored = localStorage.getItem(EDGE_HOST_STORAGE_KEY);
      if (stored && stored.trim()) {
        return stored.trim().replace(/\/+$/, '');
      }
    } catch (e) {}
    return '';
  }

  function getActiveCid() {
    if (typeof window.getAcheLockedTenantId === 'function') {
      var locked = window.getAcheLockedTenantId();
      if (locked) return locked;
    }
    if (typeof window.getAcheClinicContext === 'function') {
      var ctx = window.getAcheClinicContext();
      if (ctx && ctx.institutionId) return ctx.institutionId;
    }
    return 'mediswift-flagship';
  }

  async function resolveFirebaseToken() {
    try {
      if (typeof window.ensureFirebase === 'function') {
        var fb = await window.ensureFirebase();
        if (fb && fb.auth && fb.auth.currentUser && typeof fb.auth.currentUser.getIdToken === 'function') {
          return await fb.auth.currentUser.getIdToken();
        }
      }
    } catch (e) {}
    return '';
  }

  function buildWsUrl(edgeHost, cid) {
    var wsProto = edgeHost.indexOf('http://') === 0 ? 'ws://' : 'wss://';
    var cleanHost = edgeHost.replace(/^https?:\/\//, '').replace(/\/+$/, '');
    // Seguridad: el JWT se envía en el primer frame AUTH tras abrir el socket (nunca en query string).
    return wsProto + cleanHost + '/agents/clinic-agent/' + encodeURIComponent(cid);
  }

  function handleAgentMessage(rawData) {
    if (!rawData) return;
    try {
      var msg = typeof rawData === 'string' ? JSON.parse(rawData) : rawData;
      if (!msg || typeof msg !== 'object') return;

      // 1. Cloudflare Agents SDK state sync frame (`cf_agent_state`) o evento directo `REMOTE_CONFIG_PUSH`
      var state = null;
      if (msg.type === 'cf_agent_state' && msg.state) {
        state = msg.state;
      } else if (msg.type === 'REMOTE_CONFIG_PUSH') {
        state = msg;
      }

      if (state && window.AcheInstituciones && typeof window.AcheInstituciones.applyRemotePush === 'function') {
        var targetCid = state.institutionId || connectedCid || getActiveCid();
        window.AcheInstituciones.applyRemotePush(
          targetCid,
          state.design || null,
          state.operations || null,
          state.rootDoc || (state.status ? { status: state.status } : null)
        );
        if (state.servicePrices && Array.isArray(state.servicePrices)) {
          try {
            localStorage.setItem('ms:v2:' + targetCid + ':service_prices', JSON.stringify(state.servicePrices));
          } catch (eSp) {}
        }
        if (state.catalogs && (Array.isArray(state.catalogs.doctors) || Array.isArray(state.catalogs.medicos) || Array.isArray(state.catalogs.list))) {
          var docsList = state.catalogs.doctors || state.catalogs.medicos || state.catalogs.list;
          if (window.AcheMedicos && typeof window.AcheMedicos.applyCloudList === 'function') {
            window.AcheMedicos.applyCloudList(docsList);
          }
        }
      }

      // 2. Sincronización 1:1 de paciente (PATIENT_SYNC_PUSH)
      if (msg.type === 'PATIENT_SYNC_PUSH' && msg.patient) {
        if (window.AcheExpedienteHub && typeof window.AcheExpedienteHub.savePatientLocal === 'function') {
          window.AcheExpedienteHub.savePatientLocal(msg.patient);
        }
      }

      // 3. Sello NOM-004 de 30 minutos ejecutado por servidor (CLINICAL_NOTE_SEALED)
      if (msg.type === 'CLINICAL_NOTE_SEALED' && msg.noteId) {
        try {
          var sealEv = new CustomEvent('ache:note_sealed', {
            detail: {
              institutionId: msg.institutionId || connectedCid || getActiveCid(),
              noteId: msg.noteId,
              sealedAt: msg.sealedAt || Date.now()
            }
          });
          window.dispatchEvent(sealEv);

          if (window.AcheExpedienteHub && typeof window.AcheExpedienteHub.markNoteSealed === 'function') {
            window.AcheExpedienteHub.markNoteSealed(msg.noteId);
          }
        } catch (eSeal) {}
      }
    } catch (e) {}
  }

  function scheduleReconnect() {
    clearTimeout(reconnectTimer);
    var delay = Math.min(30000, 1500 * Math.pow(1.8, reconnectAttempt));
    reconnectAttempt += 1;
    reconnectTimer = setTimeout(function () {
      connectToActiveClinicAgent();
    }, delay);
  }

  async function connectToActiveClinicAgent() {
    var edgeHost = resolveEdgeHost();
    if (!edgeHost) return;
    var cid = getActiveCid();
    if (!cid) return;

    if (ws && connectedCid === cid && (ws.readyState === WebSocket.OPEN || ws.readyState === WebSocket.CONNECTING)) {
      return;
    }

    disconnect();
    connectedCid = cid;
    var token = await resolveFirebaseToken();
    var wsUrl = buildWsUrl(edgeHost, cid);

    try {
      ws = new WebSocket(wsUrl);
      ws.onopen = function () {
        reconnectAttempt = 0;
        if (token) {
          try {
            ws.send(JSON.stringify({ type: 'AUTH', token: token, institutionId: cid }));
          } catch (eAuth) {}
        }
      };
      ws.onmessage = function (ev) {
        handleAgentMessage(ev.data);
      };
      ws.onclose = function () {
        ws = null;
        if (resolveEdgeHost()) scheduleReconnect();
      };
      ws.onerror = function () {};
    } catch (e) {
      ws = null;
    }
  }

  function disconnect() {
    clearTimeout(reconnectTimer);
    if (ws) {
      try {
        ws.onclose = null;
        ws.close();
      } catch (e) {}
      ws = null;
    }
    connectedCid = null;
  }

  async function callAgentRpc(cid, method, args) {
    var edgeHost = resolveEdgeHost();
    if (!edgeHost) return null;
    var token = await resolveFirebaseToken();
    var headers = { 'Content-Type': 'application/json' };
    if (token) headers['Authorization'] = 'Bearer ' + token;
    try {
      var res = await fetch(edgeHost + '/api/institutions/' + encodeURIComponent(cid) + '/rpc', {
        method: 'POST',
        headers: headers,
        body: JSON.stringify({ method: method, args: args || [] })
      });
      if (!res.ok) return null;
      return await res.json();
    } catch (e) {
      return null;
    }
  }

  window.AcheAgentBridge = {
    connect: connectToActiveClinicAgent,
    disconnect: disconnect,
    getEdgeHost: resolveEdgeHost,
    setEdgeHost: function (url) {
      try {
        if (url && String(url).trim()) {
          localStorage.setItem(EDGE_HOST_STORAGE_KEY, String(url).trim().replace(/\/+$/, ''));
          connectToActiveClinicAgent();
        } else {
          localStorage.removeItem(EDGE_HOST_STORAGE_KEY);
          disconnect();
        }
      } catch (e) {}
    },
    pushConfigUpdate: function (cid, section, patch) {
      return callAgentRpc(cid, 'updateInstitutionConfig', [section, patch]);
    },
    registerNoteForSeal: function (cid, noteId, patientId, docType, payload, author) {
      return callAgentRpc(cid, 'registerClinicalNote', [noteId, patientId, docType, payload, author]);
    },
    getNoteStatus: function (cid, noteId) {
      return callAgentRpc(cid, 'getClinicalNote', [noteId]);
    },
    triggerManualBackup: function (cid) {
      return callAgentRpc(cid || getActiveCid(), 'triggerManualR2Backup', []);
    },
    getStorageUrl: function (cid, folder, filename) {
      var edgeHost = resolveEdgeHost();
      if (!edgeHost) return '';
      var targetCid = cid || getActiveCid();
      return edgeHost + '/api/institutions/' + encodeURIComponent(targetCid) + '/storage/' + encodeURIComponent(folder) + '/' + encodeURIComponent(filename);
    }
  };

  var prevOnSwitch = window.onAcheClinicSessionSwitched;
  window.onAcheClinicSessionSwitched = function (newCid, prevCid) {
    if (typeof prevOnSwitch === 'function') {
      try { prevOnSwitch(newCid, prevCid); } catch (e) {}
    }
    connectToActiveClinicAgent();
  };

  if (document.readyState === 'complete') {
    connectToActiveClinicAgent();
  } else {
    window.addEventListener('load', connectToActiveClinicAgent, { once: true });
  }
})();
