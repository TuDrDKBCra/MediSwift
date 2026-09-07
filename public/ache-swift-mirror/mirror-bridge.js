/**
 * Ache-Swift Mirror Bridge (Zero-Login, Infinite Indexing & Live Sync with MediSwift)
 */
(function() {
  'use strict';

  function enforceZeroLoginAuth() {
    try {
      localStorage.setItem('hc_staff_authenticated', 'true');
      localStorage.setItem('hc_auth_bypassed', 'true');
      localStorage.setItem('hc_security_pin_disabled', 'true');
      localStorage.setItem('hc_session_infinite', 'true');
      sessionStorage.setItem('hc_staff_authenticated', 'true');
      sessionStorage.setItem('hc_auth_bypassed', 'true');
      
      if (!localStorage.getItem('hc_c4_session_v1')) {
        localStorage.setItem('hc_c4_session_v1', JSON.stringify({
          version: 1,
          currentUserId: 'primary',
          updatedAt: new Date().toISOString()
        }));
      }
    } catch(e) {
      console.warn('[AcheMirror] Error setting auth storage', e);
    }
  }

  enforceZeroLoginAuth();
  setInterval(enforceZeroLoginAuth, 2000);

  function removeSecurityGates() {
    const selectors = [
      '#hospital_security_gate_modal',
      '[id*="security_gate"]',
      '[id*="hospital_access_pin"]',
      '.security-gate-backdrop',
      '#pin_lock_modal',
      '#auth_gate_overlay'
    ];
    document.querySelectorAll(selectors.join(',')).forEach(function(el) {
      if (el && el.parentNode) {
        el.parentNode.removeChild(el);
      }
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', removeSecurityGates);
  } else {
    removeSecurityGates();
  }
  
  const obs = new MutationObserver(function() {
    removeSecurityGates();
  });
  obs.observe(document.documentElement, { childList: true, subtree: true });

  const CHANNEL_BRIDGE = 'ache_swift_mediswift_bridge';
  const CHANNEL_LAN = 'hc_medica_ciudad_lan';
  const CHANNEL_LEGACY = 'ache_swift_channel';
  const CHANNEL_MEDISWIFT = 'mediswift_sync_channel';

  let bridgeCh, lanCh, legacyCh, msCh;

  function initChannels() {
    if (typeof BroadcastChannel === 'undefined') return;
    try { bridgeCh = new BroadcastChannel(CHANNEL_BRIDGE); } catch(e) {}
    try { lanCh = new BroadcastChannel(CHANNEL_LAN); } catch(e) {}
    try { legacyCh = new BroadcastChannel(CHANNEL_LEGACY); } catch(e) {}
    try { msCh = new BroadcastChannel(CHANNEL_MEDISWIFT); } catch(e) {}

    const handleMediSwiftMessage = function(event) {
      const data = event.data;
      if (!data) return;
      console.log('[AcheMirror] Mensaje recibido desde MediSwift:', data);

      if (data.type === 'MEDISWIFT_PATIENT_UPDATED' || data.type === 'SYNC_PATIENT_ENTRY') {
        const payload = data.payload || data;
        const folio = data.patientId || data.folio || payload.folio || payload.id;
        
        if (folio && window.AcheExpedienteHub && typeof window.AcheExpedienteHub.savePatientLocal === 'function') {
          window.AcheExpedienteHub.savePatientLocal(payload);
        }
      }
    };

    if (bridgeCh) bridgeCh.onmessage = handleMediSwiftMessage;
    if (lanCh) lanCh.onmessage = handleMediSwiftMessage;
    if (msCh) msCh.onmessage = handleMediSwiftMessage;
  }

  initChannels();

  window.emitAcheMirrorSync = function(patientData) {
    if (!patientData) return;
    const msg = {
      type: 'ACHE_SWIFT_DATA_SAVED',
      patientId: patientData.folio || patientData.id || '',
      payload: patientData,
      timestamp: Date.now(),
      syncedFrom: 'ache-swift-mirror'
    };

    try { if (bridgeCh) bridgeCh.postMessage(msg); } catch(e) {}
    try { if (lanCh) lanCh.postMessage(msg); } catch(e) {}
    try { if (msCh) msCh.postMessage(msg); } catch(e) {}

    try {
      localStorage.setItem('ache_swift_sync_event', JSON.stringify({
        t: Date.now(),
        folio: msg.patientId,
        source: 'mirror'
      }));
    } catch(e) {}
  };

  document.addEventListener('DOMContentLoaded', function() {
    const params = new URLSearchParams(window.location.search);
    const folio = params.get('folio') || params.get('pacienteId') || params.get('id');
    const nombre = params.get('nombre') || params.get('paciente');

    if (folio) {
      console.log('[AcheMirror] Auto-indexando paciente desde URL:', folio, nombre);
      const folioInput = document.getElementById('folio') || document.getElementById('paciente_folio') || document.getElementById('txt_folio');
      if (folioInput && !folioInput.value) {
        folioInput.value = folio;
      }
      const nombreInput = document.getElementById('nombre') || document.getElementById('paciente_nombre') || document.getElementById('txt_nombre');
      if (nombreInput && !nombreInput.value && nombre) {
        nombreInput.value = nombre;
      }
    }
  });

  console.log('[AcheMirror] Mirror de AcheSwift inicializado con éxito. Zero-Login & Live Sync activo.');
})();
