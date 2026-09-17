/**
 * Puente del clon HIS con MediSwift (no pisa el Ache-Swift original).
 */
(function () {
  'use strict';
  var CHANNEL = 'ache_swift_mediswift_bridge';
  var ch = null;
  try {
    if ('BroadcastChannel' in window) ch = new BroadcastChannel(CHANNEL);
  } catch (e) {}

  window.emitAcheHisSync = function (patientData) {
    if (!patientData) return;
    var msg = {
      type: 'ACHE_SWIFT_DATA_SAVED',
      patientId: patientData.folio || patientData.id || '',
      payload: patientData,
      timestamp: Date.now(),
      syncedFrom: 'ache-swift-his'
    };
    try { if (ch) ch.postMessage(msg); } catch (e) {}
    try {
      localStorage.setItem('ache_swift_sync_event', JSON.stringify({
        t: Date.now(),
        folio: msg.patientId,
        source: 'his-clone'
      }));
    } catch (e) {}
  };

  if (ch) {
    ch.onmessage = function (event) {
      var data = event.data;
      if (!data) return;
      if (data.type === 'MEDISWIFT_PATIENT_UPDATED' || data.type === 'SYNC_PATIENT_ENTRY') {
        var payload = data.payload || data;
        if (window.AcheExpedienteHub && typeof window.AcheExpedienteHub.savePatientLocal === 'function') {
          window.AcheExpedienteHub.savePatientLocal(payload);
        }
      }
    };
  }
})();
