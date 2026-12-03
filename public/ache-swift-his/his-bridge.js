/**
 * Puente del módulo integrado HIS con MediSwift.
 */
(function () {
  'use strict';
  if (window.__acheHisBridgeInstalled) return;
  window.__acheHisBridgeInstalled = true;

  var CHANNEL = 'ache_swift_mediswift_bridge';
  var ch = null;
  var seenInbound = Object.create(null);
  var seenInboundKeys = [];
  var seenOutbound = Object.create(null);
  var seenOutboundKeys = [];
  var MAX_SEEN = 300;
  var DEDUPE_TTL_MS = 3000;

  try {
    if ('BroadcastChannel' in window) ch = new BroadcastChannel(CHANNEL);
  } catch (e) {}

  function getActiveTenantId() {
    try {
      if (typeof window.getAcheClinicContext === 'function') {
        var ctx = window.getAcheClinicContext();
        return (ctx && (ctx.institutionId || ctx.clinicId)) || '';
      }
    } catch (e) {}
    return '';
  }

  function isDuplicateSig(map, keysArr, sig) {
    var now = Date.now();
    var prev = map[sig];
    if (prev && now - prev < DEDUPE_TTL_MS) return true;
    map[sig] = now;
    if (keysArr) {
      keysArr.push(sig);
      if (keysArr.length > MAX_SEEN) {
        var drop = keysArr.splice(0, keysArr.length - Math.floor(MAX_SEEN * 0.75));
        for (var i = 0; i < drop.length; i++) delete map[drop[i]];
      }
    }
    return false;
  }

  window.emitAcheHisSync = function (patientData) {
    if (!patientData) return;
    var pid = String(patientData.folio || patientData.id || '').trim();
    var rev = Number(patientData.rev || 0);
    var tid = String(patientData.tenantId || patientData.institutionId || patientData.clinicId || getActiveTenantId() || '');
    var outSig = tid + '|' + pid + '|' + (rev || Math.floor(Date.now() / 250));
    if (pid && isDuplicateSig(seenOutbound, seenOutboundKeys, outSig)) return;

    var msg = {
      type: 'ACHE_SWIFT_DATA_SAVED',
      patientId: pid,
      tenantId: tid || undefined,
      payload: patientData,
      timestamp: Date.now(),
      rev: rev || undefined,
      syncedFrom: 'ache-swift-his'
    };
    var sentViaChannel = false;
    try {
      if (ch) {
        ch.postMessage(msg);
        sentViaChannel = true;
      }
    } catch (e) {}
    if (!sentViaChannel) {
      try {
        localStorage.setItem('ache_swift_sync_event', JSON.stringify({
          t: Date.now(),
          folio: msg.patientId,
          tenantId: tid || undefined,
          source: 'his-module'
        }));
      } catch (e) {}
    }
  };

  if (ch) {
    ch.onmessage = function (event) {
      var data = event && event.data;
      if (!data || !data.type) return;
      if (data.type !== 'MEDISWIFT_PATIENT_UPDATED' && data.type !== 'SYNC_PATIENT_ENTRY') return;

      // index.html ya escucha MEDISWIFT_PATIENT_UPDATED en 'ache_swift_mediswift_bridge' vía initMediSwiftBridge();
      // evitar duplicar applyIncomingMediSwiftSyncPayload() + AcheHIS.refresh().
      if (data.type === 'MEDISWIFT_PATIENT_UPDATED' && typeof window.applyIncomingMediSwiftSyncPayload === 'function' && typeof window.initMediSwiftBridge === 'function') {
        return;
      }

      var payload = data.payload || data;
      var activeTid = getActiveTenantId();
      var incomingTid = String(data.tenantId || data.institutionId || data.clinicId || (payload && (payload.tenantId || payload.institutionId || payload.clinicId)) || '');
      if (incomingTid && activeTid && incomingTid !== activeTid) return;

      var pid = String(data.patientId || data.folio || (payload && (payload.folio || payload.id)) || '').trim();
      var rev = Number(data.rev || (payload && payload.rev) || 0);
      var ts = Number(data.timestamp || 0);
      var sig = incomingTid + '|' + data.type + '|' + pid + '|' + (rev || ts || Math.floor(Date.now() / 250));
      if (isDuplicateSig(seenInbound, seenInboundKeys, sig)) return;

      if (window.AcheExpedienteHub && typeof window.AcheExpedienteHub.savePatientLocal === 'function') {
        window.AcheExpedienteHub.savePatientLocal(payload);
      }
    };
  }
})();
