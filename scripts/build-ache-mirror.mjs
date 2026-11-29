/**
 * Mantiene el módulo integrado public/ache-swift-his y el puente HIS.
 * Snapshot nuevo: node scripts/snapshot-ache-swift-his.mjs
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const cloneDir = path.join(rootDir, 'public', 'ache-swift-his');
const snapshotScript = path.join(rootDir, 'scripts', 'snapshot-ache-swift-his.mjs');

if (fs.existsSync(path.join(rootDir, 'public', 'ache-swift', 'index.html'))) {
  console.log('Actualizando módulo HIS desde public/ache-swift...');
  const { spawnSync } = await import('node:child_process');
  const r = spawnSync(process.execPath, [snapshotScript], { stdio: 'inherit' });
  if (r.status !== 0) process.exit(r.status || 1);
} else if (!fs.existsSync(path.join(cloneDir, 'index.html'))) {
  console.error('No existe public/ache-swift ni public/ache-swift-his');
  process.exit(1);
}

const bridgeJs = `/**
 * Puente del módulo integrado HIS con MediSwift.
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
        source: 'his-module'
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
`;

fs.writeFileSync(path.join(cloneDir, 'his-bridge.js'), bridgeJs, 'utf8');

const htmlPath = path.join(cloneDir, 'index.html');
let html = fs.readFileSync(htmlPath, 'utf8');
if (!html.includes('his-bridge.js')) {
  html = html.replace(
    '</head>',
    `  <script src="./his-bridge.js"></script>\n</head>`,
  );
}
if (!html.includes('Ache-Swift HIS')) {
  html = html.replace(/<title>.*?<\/title>/i, '<title>Ache-Swift HIS · Expediente Clínico</title>');
}
fs.writeFileSync(htmlPath, html, 'utf8');

console.log('Módulo HIS listo:', cloneDir);
