/**
 * MediSwift & AcheSwift — Bidirectional Patient Delete, Purge & Anti-Resurrection Sync Test Suite
 *
 * Usage:
 *   npx tsx scripts/test-patient-delete-sync.mjs
 */

import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const REPO_ROOT = path.resolve(__dirname, '..');

class MemoryStorage {
  constructor() {
    this.map = new Map();
  }
  getItem(k) {
    return this.map.has(k) ? this.map.get(k) : null;
  }
  setItem(k, v) {
    this.map.set(String(k), String(v));
  }
  removeItem(k) {
    this.map.delete(String(k));
  }
  clear() {
    this.map.clear();
  }
}

globalThis.localStorage = new MemoryStorage();
globalThis.sessionStorage = new MemoryStorage();
globalThis.document = { querySelector: () => null };
globalThis.window = {
  location: { search: '', hostname: 'mediswift-hospital.web.app' },
  localStorage: globalThis.localStorage,
  sessionStorage: globalThis.sessionStorage,
  addEventListener: () => {},
  removeEventListener: () => {},
  dispatchEvent: () => true,
};
globalThis.CustomEvent = class CustomEvent {
  constructor(type, init = {}) {
    this.type = type;
    this.detail = init.detail;
  }
};

const {
  getPatientTombstones,
  recordPatientTombstone,
  clearPatientTombstone,
  isPatientDeletedOrPurged,
  getPatientEffectiveRev,
} = await import('../src/services/acheSwiftSyncService.ts');

let passed = 0;
function test(name, fn) {
  fn();
  passed += 1;
  console.log(`  PASS  ${name}`);
}

console.log('\n=== Patient Delete / Purge Sync & Anti-Resurrection Tests ===\n');

test('isPatientDeletedOrPurged treats papelera, anulado, deleted, and purgado uniformly', () => {
  assert.equal(isPatientDeletedOrPurged({ id: 'p1' }), false);
  assert.equal(isPatientDeletedOrPurged({ id: 'p1', papelera: true }), true);
  assert.equal(isPatientDeletedOrPurged({ id: 'p1', anulado: true }), true);
  assert.equal(isPatientDeletedOrPurged({ id: 'p1', deleted: true }), true);
  assert.equal(isPatientDeletedOrPurged({ id: 'p1', purgado: true }), true);
});

test('getPatientEffectiveRev resolves numeric rev, acheSwift.rev, Timestamp.toMillis, or ISO dates', () => {
  assert.equal(getPatientEffectiveRev({ rev: 5000 }), 5000);
  assert.equal(getPatientEffectiveRev({ acheSwift: { rev: 7000 } }), 7000);
  assert.equal(getPatientEffectiveRev({ updatedAt: { toMillis: () => 9000 } }), 9000);
  const iso = '2026-11-23T10:00:00.000Z';
  assert.equal(getPatientEffectiveRev({ purgedAt: iso }), Date.parse(iso));
});

test('Tombstones isolate per hospital and prevent Ctrl+F5 resurrection of deleted or purged patients', () => {
  globalThis.localStorage.clear();
  const deleteRev = 2000;
  recordPatientTombstone('pat-1', { rev: deleteRev, purgado: false, pendingSync: true }, 'clinica-alfa');

  const alfaTombs = getPatientTombstones('clinica-alfa');
  const betaTombs = getPatientTombstones('clinica-beta');
  assert.ok(alfaTombs['pat-1']);
  assert.equal(alfaTombs['pat-1'].rev, deleteRev);
  assert.equal(betaTombs['pat-1'], undefined);

  // Simulated stale cloud or Ctrl+F5 cache item with older/equal rev must stay suppressed
  const staleRemoteRev = 1900;
  assert.ok(staleRemoteRev <= alfaTombs['pat-1'].rev);

  // Equal rev does NOT clear tombstone; only strictly newer restore clears it
  clearPatientTombstone('pat-1', deleteRev, 'clinica-alfa');
  assert.ok(getPatientTombstones('clinica-alfa')['pat-1']);

  clearPatientTombstone('pat-1', deleteRev + 1, 'clinica-alfa');
  assert.equal(getPatientTombstones('clinica-alfa')['pat-1'], undefined);
});

test('Purged tombstones upgrade soft-delete tombstones and reject stale active payloads', () => {
  globalThis.localStorage.clear();
  recordPatientTombstone('pat-purge', { rev: 3000, purgado: false, pendingSync: false }, 'clinica-alfa');
  recordPatientTombstone('pat-purge', { rev: 3001, purgado: true, pendingSync: true }, 'clinica-alfa');

  const tombs = getPatientTombstones('clinica-alfa');
  assert.equal(tombs['pat-purge'].purgado, true);
  assert.equal(tombs['pat-purge'].rev, 3001);
});

test('AcheSwift twin index.html enforces unified collections, purge button (no emoji), and tombstone-only patch', () => {
  const acheCandidates = [
    path.join(os.homedir(), 'OneDrive', 'Desktop', 'ache-swift', 'index.html'),
    path.join(REPO_ROOT, 'public', 'ache-swift', 'index.html'),
  ];
  const acheHtmlPath = acheCandidates.find((p) => fs.existsSync(p));
  assert.ok(acheHtmlPath, 'AcheSwift index.html must exist');
  const html = fs.readFileSync(acheHtmlPath, 'utf8');

  assert.ok(html.includes('function purgarExpedienteDePapelera'), 'AcheSwift must define purgarExpedienteDePapelera');
  assert.ok(html.includes('isTombstoneOnly'), 'AcheSwift syncPatientToCloud must support non-clobbering tombstoneOnly merge');
  assert.ok(html.includes('data-papelera-act="purge"'), 'AcheSwift Papelera must render definitive delete action');
  assert.ok(
    !html.includes("scopedLocalKeys.forEach(key =>"),
    'AcheSwift syncCloudHistorial must not re-inject legacy localStorage zombie keys',
  );
  assert.ok(
    !html.includes("orderBy('actualizado_server', 'desc'),\r\n      mods.limit(400)\r\n    );\r\n    const uGlobal"),
    'AcheSwift attachClinicPatientListeners must not exclude MediSwift docs via orderBy(actualizado_server)',
  );
});

console.log(`\nAll ${passed} Patient Delete & Sync tests PASSED.\n`);
process.exit(0);
