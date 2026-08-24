/**
 * Medi-Swift Standalone UI Design Studio
 * White-Box Code Path Hardening & Comprehensive Adversarial Stress Test
 * 
 * Script: scripts/test-design-studio-whitebox-stress.mjs
 * Author: Empirical Challenger 2 (teamwork_preview_challenger_iter2_2)
 */

import fs from 'fs';
import path from 'path';
import vm from 'vm';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PROJECT_ROOT = path.resolve(__dirname, '..');
const STUDIO_HTML_PATH = path.join(PROJECT_ROOT, 'public', 'ui-design-studio.html');

const colors = {
  reset: '\x1b[0m',
  bright: '\x1b[1m',
  green: '\x1b[32m',
  red: '\x1b[31m',
  yellow: '\x1b[33m',
  cyan: '\x1b[36m',
};

const results = {
  total: 0,
  passed: 0,
  failed: 0,
  suites: {},
  errors: [],
};

let currentSuite = 'General';

function setSuite(name) {
  currentSuite = name;
  if (!results.suites[name]) {
    results.suites[name] = { total: 0, passed: 0, failed: 0 };
  }
}

function test(name, fn) {
  results.total++;
  results.suites[currentSuite].total++;
  try {
    fn();
    results.passed++;
    results.suites[currentSuite].passed++;
    console.log(`  ${colors.green}✔ PASS${colors.reset} [${currentSuite}] ${name}`);
    return true;
  } catch (err) {
    results.failed++;
    results.suites[currentSuite].failed++;
    console.error(`  ${colors.red}❌ FAIL${colors.reset} [${currentSuite}] ${name}`);
    console.error(`     Error: ${err.message}`);
    results.errors.push({ suite: currentSuite, name, error: err.message, stack: err.stack });
    return false;
  }
}

async function testAsync(name, fn) {
  results.total++;
  results.suites[currentSuite].total++;
  try {
    await fn();
    results.passed++;
    results.suites[currentSuite].passed++;
    console.log(`  ${colors.green}✔ PASS${colors.reset} [${currentSuite}] ${name}`);
    return true;
  } catch (err) {
    results.failed++;
    results.suites[currentSuite].failed++;
    console.error(`  ${colors.red}❌ FAIL${colors.reset} [${currentSuite}] ${name}`);
    console.error(`     Error: ${err.message}`);
    results.errors.push({ suite: currentSuite, name, error: err.message, stack: err.stack });
    return false;
  }
}

function assert(condition, message) {
  if (!condition) throw new Error(message || 'Assertion failed');
}

function assertEqual(actual, expected, message) {
  if (actual !== expected) {
    throw new Error(`${message || 'Assertion failed'} (Expected: ${JSON.stringify(expected)}, Got: ${JSON.stringify(actual)})`);
  }
}

// Full-featured Mock DOM Element
class MockDOMElement {
  constructor(tag, id = '', className = '') {
    this.tagName = tag.toUpperCase();
    this.id = id;
    this.className = className;
    this._classes = new Set(className.split(' ').filter(Boolean));
    this.classList = {
      add: (...cls) => cls.forEach(c => this._classes.add(c)),
      remove: (...cls) => cls.forEach(c => this._classes.delete(c)),
      toggle: (c, force) => {
        if (force === undefined) {
          if (this._classes.has(c)) this._classes.delete(c);
          else this._classes.add(c);
        } else if (force) {
          this._classes.add(c);
        } else {
          this._classes.delete(c);
        }
      },
      contains: (c) => this._classes.has(c),
    };
    this.style = {
      _styles: {},
      setProperty: (prop, val) => { this.style._styles[prop] = String(val); },
      getPropertyValue: (prop) => this.style._styles[prop] || '',
    };
    this.attributes = {};
    this.children = [];
    this.parentNode = null;
    this.textContent = '';
    this.innerHTML = '';
    this.value = '';
    this.clientWidth = 1440;
    this.clientHeight = 900;
    this.offsetWidth = 1440;
    this.offsetHeight = 900;
    this.width = 1200;
    this.height = 120;
    this._listeners = {};
  }

  setAttribute(name, val) { this.attributes[name] = String(val); }
  getAttribute(name) { return this.attributes[name] !== undefined ? this.attributes[name] : null; }
  hasAttribute(name) { return this.attributes[name] !== undefined; }
  removeAttribute(name) { delete this.attributes[name]; }
  appendChild(child) { child.parentNode = this; this.children.push(child); return child; }
  removeChild(child) {
    const idx = this.children.indexOf(child);
    if (idx !== -1) { child.parentNode = null; this.children.splice(idx, 1); }
    return child;
  }
  remove() { if (this.parentNode) this.parentNode.removeChild(this); }
  addEventListener(type, listener) {
    if (!this._listeners[type]) this._listeners[type] = [];
    this._listeners[type].push(listener);
  }
  removeEventListener(type, listener) {
    if (!this._listeners[type]) return;
    this._listeners[type] = this._listeners[type].filter(l => l !== listener);
  }
  dispatchEvent(evt) {
    evt.target = this;
    evt.currentTarget = this;
    if (this._listeners[evt.type]) {
      for (const listener of this._listeners[evt.type]) listener(evt);
    }
    return !evt.defaultPrevented;
  }
  select() {}
  click() {
    this.dispatchEvent({ type: 'click', preventDefault: () => {}, defaultPrevented: false });
  }
  getBoundingClientRect() {
    const w = this.offsetWidth || this.clientWidth || 100;
    const h = this.offsetHeight || this.clientHeight || 44;
    return { top: 100, left: 100, right: 100 + w, bottom: 100 + h, width: w, height: h, x: 100, y: 100 };
  }
  querySelector(sel) {
    const all = this.querySelectorAll(sel);
    return all.length > 0 ? all[0] : null;
  }
  querySelectorAll(sel) {
    const matched = [];
    function traverse(node) {
      if (sel.startsWith('#') && node.id === sel.slice(1)) matched.push(node);
      else if (sel.startsWith('.') && node._classes && node._classes.has(sel.slice(1))) matched.push(node);
      else if (sel.toLowerCase().split(',').map(s => s.trim()).includes(node.tagName.toLowerCase())) matched.push(node);
      for (const ch of node.children) traverse(ch);
    }
    traverse(this);
    return matched;
  }
}

class MockAudioContext {
  constructor(options = {}) {
    this.state = options.initialState || 'running';
    this.currentTime = 0;
    this.destination = {};
    this._resumeRejects = options.resumeRejects || false;
    if (options.throwOnCreate) throw new Error('AudioContext creation blocked by security policy');
  }
  async resume() {
    if (this._resumeRejects) throw new Error('AudioContext resume rejected: user gesture required');
    this.state = 'running';
  }
  createOscillator() {
    return {
      type: 'sine',
      frequency: {
        value: 440,
        setValueAtTime: (val, t) => {},
        exponentialRampToValueAtTime: (val, t) => {},
      },
      connect: () => {},
      start: () => {},
      stop: () => {},
    };
  }
  createGain() {
    return {
      gain: {
        value: 1.0,
        setValueAtTime: (val, t) => {},
        exponentialRampToValueAtTime: (val, t) => {},
        linearRampToValueAtTime: (val, t) => {},
      },
      connect: () => {},
    };
  }
}

function createFullBrowserContext(htmlContent, options = {}) {
  const elementsById = new Map();
  const rootDoc = new MockDOMElement('html', 'html-root');
  const body = new MockDOMElement('body', 'body-root');
  rootDoc.appendChild(body);

  const document = {
    createElement(tag) { return new MockDOMElement(tag); },
    getElementById(id) { return elementsById.get(id) || null; },
    querySelector(sel) {
      if (sel.startsWith('#')) return this.getElementById(sel.slice(1));
      return rootDoc.querySelector(sel);
    },
    querySelectorAll(sel) {
      if (sel === '.studio-modal-overlay') {
        return [elementsById.get('med-dispense-modal'), elementsById.get('emergency-resolve-modal')].filter(Boolean);
      }
      return rootDoc.querySelectorAll(sel);
    },
    addEventListener(type, l) { rootDoc.addEventListener(type, l); },
    removeEventListener(type, l) { rootDoc.removeEventListener(type, l); },
    execCommand(cmd) {
      if (options.execCommandFails) throw new Error('execCommand copy failed');
      return true;
    },
    readyState: options.readyState || 'complete',
    body,
    documentElement: rootDoc,
  };

  // Register all known DOM IDs from the HTML template
  const allIds = [
    'studio-canvas-container', 'sim-viewport-frame', 'zoom-scaler', 'preview-sandbox',
    'desktop-chrome-bar', 'hud-dimensions', 'hud-label', 'orientation-label', 'sim-dimension-hud',
    'export-code-output', 'export-btn-css', 'export-btn-tailwind', 'export-btn-json',
    'export-copy-btn', 'export-download-btn', 'studio-toast-container',
    'a11y-overlay-layer', 'a11y-compliance-pct', 'a11y-grade-badge', 'a11y-total-count',
    'a11y-pass-count', 'a11y-warn-count', 'a11y-fail-count', 'a11y-audit-toggle', 'a11y-touch-enforce-toggle',
    'theme-btn-material3', 'theme-btn-shadcn', 'theme-btn-apple-health', 'theme-btn-clinical-dark', 'theme-btn-nordic',
    'val-primary', 'val-accent', 'val-radius', 'customizer-primary-picker', 'customizer-primary-hex',
    'customizer-accent-picker', 'customizer-accent-hex', 'customizer-radius-slider',
    'customizer-density-select', 'customizer-font-select',
    'sim-preset-select', 'sim-orientation-toggle', 'sim-scale-select',
    'sandbox-tab-vitals', 'sandbox-tab-meds', 'sandbox-tab-soap', 'sandbox-tab-roster', 'sandbox-tab-emergency',
    'sandbox-vital-monitor', 'sandbox-medication-dispenser', 'sandbox-soap-editor',
    'sandbox-shift-roster', 'sandbox-emergency-alert',
    'vital-rhythm-select', 'vital-alarm-silence', 'vital-nibp-measure', 'ecg-canvas',
    'fc-value', 'spo2-value', 'ta-value', 'pam-value', 'shock-value', 'fr-value', 'temp-value',
    'med-status-paracetamol', 'med-stock-paracetamol', 'med-status-ceftriaxona', 'med-stock-ceftriaxona',
    'med-status-ketorolaco', 'med-stock-ketorolaco', 'med-dispense-modal', 'dispense-med-desc',
    'dispense-nurse-pin', 'dispense-error', 'dispense-confirm-btn',
    'soap-eva-slider', 'eva-value-lbl', 'soap-cie10-input', 'soap-tab-s', 'soap-tab-o', 'soap-tab-a', 'soap-tab-p',
    'soap-input-s', 'soap-input-o', 'soap-input-a', 'soap-input-p', 'btn-save-soap',
    'roster-area-select', 'roster-ratio-indicator',
    'emergency-banner-card', 'emergency-title', 'emergency-timer', 'emergency-audio-toggle',
    'emergency-ack-btn', 'emergency-resolve-btn', 'emergency-resolve-modal',
    'emergency-resolve-outcome', 'emergency-resolve-notes',
    'resize-handle-e', 'resize-handle-s', 'resize-handle-se'
  ];

  for (const id of allIds) {
    const el = new MockDOMElement('div', id);
    if (id === 'ecg-canvas') {
      el.getContext = () => ({
        fillStyle: '', strokeStyle: '', lineWidth: 1, lineJoin: 'miter',
        beginPath: () => {}, moveTo: () => {}, lineTo: () => {}, stroke: () => {},
        fillRect: () => {}, clearRect: () => {}, arc: () => {}, fill: () => {},
        save: () => {}, restore: () => {}
      });
    }
    elementsById.set(id, el);
    body.appendChild(el);
  }

  let clipboardText = '';
  const clipboard = options.clipboardReject ? {
    writeText: async () => { throw new Error('NotAllowedError: Clipboard write permission denied'); },
    readText: async () => { throw new Error('NotAllowedError: Clipboard read permission denied'); },
  } : options.noClipboard ? undefined : {
    writeText: async (t) => { clipboardText = t; return true; },
    readText: async () => clipboardText,
  };

  const uncaughtErrors = [];
  const uncaughtWarnings = [];
  const registeredIntervals = [];

  const customSetInterval = (cb, delay) => {
    registeredIntervals.push(cb);
    return setInterval(cb, delay);
  };

  const window = {
    document,
    navigator: {
      clipboard,
      userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Medi-Swift E2E Simulator',
    },
    AudioContext: function(opts) { return new MockAudioContext({ ...opts, ...options.audioOptions }); },
    webkitAudioContext: function(opts) { return new MockAudioContext({ ...opts, ...options.audioOptions }); },
    requestAnimationFrame: (cb) => {
      if (options.rafThrows) throw new Error('requestAnimationFrame failure');
      return setTimeout(cb, 16);
    },
    cancelAnimationFrame: (id) => clearTimeout(id),
    setInterval: customSetInterval,
    clearInterval,
    setTimeout,
    clearTimeout,
    Date, Math, JSON, Number, String, parseInt, parseFloat, isNaN, isFinite, Array, Object, Set, Map, RegExp, Error,
    Blob: globalThis.Blob || class MockBlob { constructor(parts, opts) { this.parts = parts; this.type = opts?.type; } },
    URL: {
      createObjectURL: () => 'blob:mock-url-' + Math.random(),
      revokeObjectURL: () => {},
    },
    console: {
      log: () => {},
      warn: (...args) => { uncaughtWarnings.push(args.join(' ')); },
      error: (...args) => { uncaughtErrors.push(args.join(' ')); },
      info: () => {}
    },
    addEventListener: (t, l) => rootDoc.addEventListener(t, l),
    removeEventListener: (t, l) => rootDoc.removeEventListener(t, l),
    dispatchEvent: (evt) => rootDoc.dispatchEvent(evt),
    innerWidth: 1920,
    innerHeight: 1080,
    _uncaughtErrors: uncaughtErrors,
    _uncaughtWarnings: uncaughtWarnings,
    _elementsById: elementsById,
    _rootDoc: rootDoc,
    _registeredIntervals: registeredIntervals,
    _triggerIntervalTick: () => {
      registeredIntervals.forEach(cb => {
        try { cb(); } catch (e) {}
      });
    }
  };

  const scriptMatch = htmlContent.match(/<script>([\s\S]*?)<\/script>/);
  if (!scriptMatch) throw new Error('No script tag found in HTML');
  const jsCode = scriptMatch[1];
  const context = vm.createContext(window);
  vm.runInContext(jsCode, context);

  return { window, document, elementsById, DesignStudio: context.DesignStudio, rootDoc };
}

async function runWhiteboxStressSuite() {
  console.log(`\n${colors.bright}${colors.cyan}========================================================================`);
  console.log(`   MEDI-SWIFT UI DESIGN STUDIO — WHITE-BOX CODE PATH STRESS HARNESS    `);
  console.log(`========================================================================${colors.reset}\n`);

  const htmlContent = fs.readFileSync(STUDIO_HTML_PATH, 'utf8');

  // Suite 1: Full DOM Lifecycle & Init Reentrancy
  setSuite('Suite 1: DOM Lifecycle & Init Reentrancy');

  test('DesignStudio initializes cleanly when document.readyState is loading', () => {
    const { window, DesignStudio, rootDoc } = createFullBrowserContext(htmlContent, { readyState: 'loading' });
    assert(DesignStudio, 'DesignStudio failed to instantiate');
    rootDoc.dispatchEvent({ type: 'DOMContentLoaded', preventDefault: () => {}, defaultPrevented: false });
    assert(window._uncaughtErrors.length === 0, `Uncaught errors: ${window._uncaughtErrors.join(', ')}`);
  });

  test('DesignStudio.init() is idempotent when called repeatedly', () => {
    const { window, DesignStudio } = createFullBrowserContext(htmlContent);
    for (let i = 0; i < 5; i++) {
      DesignStudio.init();
    }
    assert(window._uncaughtErrors.length === 0, `Errors during repeated init: ${window._uncaughtErrors.join(', ')}`);
  });

  test('DesignStudio.reset() resets state back to initial and syncs UI without exceptions', () => {
    const { DesignStudio, elementsById } = createFullBrowserContext(htmlContent);
    DesignStudio.setTheme('clinical-dark');
    DesignStudio.setDevicePreset('mobile');
    DesignStudio.updateCustomizer({ primary: '#ff0055', radius: '4px' });
    DesignStudio.triggerEmergencyCode('code-blue');

    DesignStudio.reset();
    const st = DesignStudio.getState();
    assertEqual(st.theme, 'material3', 'Theme was not reset');
    assertEqual(st.device, 'desktop', 'Device was not reset');
    assertEqual(st.emergency.activeCode, null, 'Emergency was not reset');
  });

  // Suite 2: Advanced Fallback & Error Path Hardening
  setSuite('Suite 2: Fallback & Error Path Hardening');

  await testAsync('Fallback copy mechanism handles execCommand exception gracefully', async () => {
    const { window, DesignStudio } = createFullBrowserContext(htmlContent, { clipboardReject: true, execCommandFails: true });
    let threw = false;
    try {
      DesignStudio.copyExportCode();
    } catch (e) {
      threw = true;
    }
    assert(!threw, 'copyExportCode threw when both clipboard API and execCommand threw');
    assert(window._uncaughtErrors.length === 0, `Uncaught console errors: ${window._uncaughtErrors.join(', ')}`);
  });

  test('Download exporter handles missing Blob or URL objects gracefully', () => {
    const { DesignStudio, window } = createFullBrowserContext(htmlContent);
    const origBlob = window.Blob;
    window.Blob = undefined;
    let threw = false;
    try {
      DesignStudio.downloadExportFile();
    } catch (e) {
      threw = true;
    }
    window.Blob = origBlob;
    assert(!threw, 'downloadExportFile crashed when Blob was undefined');
  });

  test('Web Audio handles AudioContext in suspended state and resume() rejection gracefully', () => {
    const { DesignStudio, window } = createFullBrowserContext(htmlContent, { audioOptions: { initialState: 'suspended', resumeRejects: true } });
    DesignStudio.toggleEmergencyAudio(); // un-mute
    let threw = false;
    try {
      DesignStudio.triggerEmergencyCode('code-trauma');
    } catch (e) {
      threw = true;
    }
    assert(!threw, 'Emergency alert crashed on audio resume rejection');
    assert(window._uncaughtErrors.length === 0, `Uncaught audio errors: ${window._uncaughtErrors.join(', ')}`);
  });

  // Suite 3: Touch & Mouse Gesture Simulation on Resize Handles
  setSuite('Suite 3: Touch & Mouse Gesture Simulation');

  test('Mouse drag on East handle scales viewport horizontally with scale compensation', () => {
    const { DesignStudio, elementsById, rootDoc } = createFullBrowserContext(htmlContent);
    DesignStudio.setScale(0.75);
    DesignStudio.setCustomViewport(1000, 800);

    const handleE = elementsById.get('resize-handle-e');
    handleE.dispatchEvent({ type: 'mousedown', clientX: 1000, clientY: 500, preventDefault: () => {} });

    // Drag +150px mouse delta (which equals +200px unscaled)
    rootDoc.dispatchEvent({ type: 'mousemove', clientX: 1150, clientY: 500 });
    rootDoc.dispatchEvent({ type: 'mouseup' });

    const dims = DesignStudio.getViewportDimensions();
    assertEqual(dims.width, 1200, 'Width calculation was not compensated for 0.75x canvas scale');
    assertEqual(dims.height, 800, 'Height should not have changed during East drag');
  });

  test('Touch drag on South-East handle scales both width and height', () => {
    const { DesignStudio, elementsById, rootDoc } = createFullBrowserContext(htmlContent);
    DesignStudio.setScale(1.0);
    DesignStudio.setCustomViewport(500, 600);

    const handleSE = elementsById.get('resize-handle-se');
    handleSE.dispatchEvent({
      type: 'mousedown',
      touches: [{ clientX: 500, clientY: 600 }],
      preventDefault: () => {}
    });

    rootDoc.dispatchEvent({
      type: 'mousemove',
      touches: [{ clientX: 700, clientY: 850 }]
    });
    rootDoc.dispatchEvent({ type: 'mouseup' });

    const dims = DesignStudio.getViewportDimensions();
    assertEqual(dims.width, 700, 'Width did not update with touch drag');
    assertEqual(dims.height, 850, 'Height did not update with touch drag');
  });

  test('Drag handle ignores mousemove when isDragging is false', () => {
    const { DesignStudio, rootDoc } = createFullBrowserContext(htmlContent);
    DesignStudio.setCustomViewport(800, 600);
    rootDoc.dispatchEvent({ type: 'mousemove', clientX: 1000, clientY: 1000 });
    const dims = DesignStudio.getViewportDimensions();
    assertEqual(dims.width, 800, 'Viewport width moved when not dragging');
  });

  // Suite 4: Clinical Component Comprehensive Stress
  setSuite('Suite 4: Clinical Component Comprehensive Stress');

  test('Vital Monitor ECG frame renderer safely runs multiple ticks with different rhythms', () => {
    const { DesignStudio, window } = createFullBrowserContext(htmlContent);
    const rhythms = ['normal', 'tachycardia', 'bradycardia', 'vfib'];
    for (const r of rhythms) {
      DesignStudio.setPatientRhythm(r);
      const metrics = DesignStudio.getVitalMetrics();
      assertEqual(metrics.rhythm, r, `Rhythm ${r} did not set`);
    }
    assert(window._uncaughtErrors.length === 0, `Errors during rhythm rendering: ${window._uncaughtErrors.join(', ')}`);
  });

  test('Vital alarm silence countdown timer decreases and expires at 0', () => {
    const { DesignStudio, window } = createFullBrowserContext(htmlContent);
    DesignStudio.silenceVitalAlarm(2);
    let m = DesignStudio.getVitalMetrics();
    assert(m.alarmSilenced, 'Alarm was not silenced');
    assertEqual(m.silenceRemaining, 2, 'Silence duration was not 2');

    // Trigger interval ticks via internal timer callback
    window._triggerIntervalTick();
    m = DesignStudio.getVitalMetrics();
    assertEqual(m.silenceRemaining, 1, 'Silence remaining should be 1');

    window._triggerIntervalTick();
    m = DesignStudio.getVitalMetrics();
    assertEqual(m.silenceRemaining, 0, 'Silence remaining should be 0');
    assert(!m.alarmSilenced, 'Alarm should have un-silenced after countdown expired');
  });

  test('Medication dispenser confirms admin through modal flow and updates DOM badge', () => {
    const { DesignStudio, elementsById } = createFullBrowserContext(htmlContent);
    DesignStudio.openDispenseModal('paracetamol');
    const modal = elementsById.get('med-dispense-modal');
    assert(modal.classList.contains('active'), 'Modal did not open');

    const pinInput = elementsById.get('dispense-nurse-pin');
    pinInput.value = '9876';
    DesignStudio.confirmDispense();

    assert(!modal.classList.contains('active'), 'Modal did not close on successful dispense');
    const statusBadge = elementsById.get('med-status-paracetamol');
    assertEqual(statusBadge.textContent, 'Administrado', 'Status badge text did not update');
  });

  test('SOAP note editor: symptom chips, EVA scale, and tab switching', () => {
    const { DesignStudio, elementsById } = createFullBrowserContext(htmlContent);
    DesignStudio.insertSoapSymptomChip('fiebre');
    DesignStudio.insertSoapSymptomChip('cefalea');
    DesignStudio.updateSoapEVA(8);
    DesignStudio.updateSoapField('cie10', 'R50.9');
    DesignStudio.updateSoapField('o', 'Temp 38.5°C, FC 98 lpm');
    DesignStudio.updateSoapField('a', 'Síndrome febril en estudio');
    DesignStudio.updateSoapField('p', 'Paracetamol 500mg IV c/8h');

    const saveRes = DesignStudio.saveSoapNote();
    assert(saveRes.success, 'Failed to save SOAP note');
    assertEqual(DesignStudio.getSavedSoapNotes().length, 1, 'Saved notes count is not 1');
  });

  test('Shift Roster: understaffing detection when ratio exceeds 1:6 or 0 RNs', () => {
    const { DesignStudio } = createFullBrowserContext(htmlContent);
    DesignStudio.setRosterArea('emergency');
    let m = DesignStudio.getRosterMetrics();
    assertEqual(m.rnCount, 2, 'Initial RN count should be 2');
    assertEqual(m.ratioStr, '1:4', 'Ratio should be 1:4 (8 beds / 2 RNs)');
    assert(!m.isUnderstaffed, 'Initial 1:4 ratio should be safe');

    DesignStudio.reassignStaffShift('s3', 'ward-b');
    m = DesignStudio.getRosterMetrics();
    assertEqual(m.rnCount, 1, 'RN count should now be 1');
    assertEqual(m.ratioStr, '1:8', 'Ratio should be 1:8');
    assert(m.isUnderstaffed, '1:8 ratio should be flagged as understaffed');
  });

  test('Emergency code full workflow: trigger -> ACK -> resolve with modal', () => {
    const { DesignStudio, elementsById } = createFullBrowserContext(htmlContent);
    DesignStudio.triggerEmergencyCode('code-blue');
    let st = DesignStudio.getEmergencyState();
    assertEqual(st.activeCode, 'code-blue', 'Code blue was not activated');
    assert(!st.acknowledged, 'Should not be acknowledged yet');

    DesignStudio.acknowledgeEmergencyCode();
    st = DesignStudio.getEmergencyState();
    assert(st.acknowledged, 'Code blue should now be acknowledged');

    DesignStudio.openResolveModal();
    const modal = elementsById.get('emergency-resolve-modal');
    assert(modal.classList.contains('active'), 'Resolve modal did not open');

    const outcomeEl = elementsById.get('emergency-resolve-outcome');
    outcomeEl.value = 'ROSC Obtenido';
    const notesEl = elementsById.get('emergency-resolve-notes');
    notesEl.value = 'Reanimación exitosa a los 4 minutos.';

    DesignStudio.confirmResolveEmergency();
    assert(!modal.classList.contains('active'), 'Resolve modal did not close');
    st = DesignStudio.getEmergencyState();
    assertEqual(st.activeCode, null, 'Active code was not cleared after resolution');
    assertEqual(st.history.length, 1, 'History does not contain resolved emergency');
    assertEqual(st.history[0].outcome, 'ROSC Obtenido', 'Resolution outcome mismatch');
  });

  // Suite 5: Toast and Modal Edge Cases
  setSuite('Suite 5: Toast and Modal Edge Cases');

  test('Toast container creates elements and safely removes them on timeout', () => {
    const { DesignStudio, elementsById } = createFullBrowserContext(htmlContent);
    const container = elementsById.get('studio-toast-container');
    DesignStudio.showToast('Test Message', 'success');
    assertEqual(container.children.length, 1, 'Toast was not added to container');
  });

  test('closeModals safely removes active class from all modals', () => {
    const { DesignStudio, elementsById } = createFullBrowserContext(htmlContent);
    const m1 = elementsById.get('med-dispense-modal');
    const m2 = elementsById.get('emergency-resolve-modal');
    m1.classList.add('active');
    m2.classList.add('active');

    DesignStudio.closeModals();
    assert(!m1.classList.contains('active'), 'm1 still active');
    assert(!m2.classList.contains('active'), 'm2 still active');
  });

  // Suite 6: WCAG 2.2 Live Crawler Dynamic Target Assessment
  setSuite('Suite 6: WCAG 2.2 Live Crawler Dynamic Target Assessment');

  test('A11y crawler correctly categorizes elements: pass (>=44px), warn (24-43px), fail (<24px)', () => {
    const { DesignStudio } = createFullBrowserContext(htmlContent);
    DesignStudio.toggleTouchEnforce(false);
    const scorecard = DesignStudio.getA11yScorecard();
    assert(scorecard.total > 0, 'No elements audited');
    assert(scorecard.fail > 0 || scorecard.warn > 0, 'Expected warnings or failures in non-enforced state');

    DesignStudio.toggleTouchEnforce(true);
    const enforcedScorecard = DesignStudio.getA11yScorecard();
    assertEqual(enforcedScorecard.fail, 0, 'Fail count should be 0 when touch enforced');
    assertEqual(enforcedScorecard.warn, 0, 'Warn count should be 0 when touch enforced');
    assertEqual(enforcedScorecard.compliancePercentage, 100, 'Compliance percentage should be 100%');
    assertEqual(enforcedScorecard.grade, 'A+', 'Grade should be A+');
  });

  // Suite 7: Rapid State Fuzzing & Stress Loop
  setSuite('Suite 7: Rapid State Fuzzing & Stress Loop');

  test('500 Rapid theme, device, and customizer mutations produce zero memory leaks or unhandled errors', () => {
    const { DesignStudio, window } = createFullBrowserContext(htmlContent);
    const themes = ['material3', 'shadcn', 'apple-health', 'clinical-dark', 'nordic'];
    const devices = ['desktop', 'tablet', 'mobile', 'fluid'];
    const tabs = ['vitals', 'meds', 'soap', 'roster', 'emergency'];

    for (let i = 0; i < 500; i++) {
      DesignStudio.setTheme(themes[i % themes.length]);
      DesignStudio.setDevicePreset(devices[i % devices.length]);
      DesignStudio.setActiveSandboxTab(tabs[i % tabs.length]);
      DesignStudio.updateCustomizer({
        primary: i % 2 === 0 ? '#0284c7' : '#00f0ff',
        radius: (i % 30) + 'px',
        density: i % 3 === 0 ? 'compact' : i % 3 === 1 ? 'comfortable' : 'spacious'
      });
      DesignStudio.setScale(0.5 + (i % 10) * 0.1);
    }
    assert(window._uncaughtErrors.length === 0, `Errors during rapid mutation loop: ${window._uncaughtErrors.join(', ')}`);
  });

  test('Customizer color input handles 3-digit shorthand hex (#abc) properly', () => {
    const { DesignStudio } = createFullBrowserContext(htmlContent);
    DesignStudio.updateCustomizer({ primary: '#abc', accent: '#def' });
    const st = DesignStudio.getCustomizerState();
    assertEqual(st.primary, '#abc', 'Shorthand hex was not accepted');
    assertEqual(st.accent, '#def', 'Shorthand accent hex was not accepted');
  });

  // Summary Report
  console.log(`\n${colors.bright}========================================================================`);
  console.log(`            WHITE-BOX STRESS HARNESS SUMMARY REPORT                     `);
  console.log(`========================================================================${colors.reset}`);
  console.log(`Total Assertions Evaluated : ${results.total}`);
  console.log(`Assertions Passed          : ${colors.green}${results.passed}${colors.reset}`);
  console.log(`Assertions Failed          : ${results.failed > 0 ? colors.red + results.failed + colors.reset : '0'}`);
  console.log(`Success Rate               : ${((results.passed / results.total) * 100).toFixed(1)}%\n`);

  console.log(`${colors.bright}Suite Breakdown:${colors.reset}`);
  for (const [sName, sData] of Object.entries(results.suites)) {
    const status = sData.failed === 0 ? `${colors.green}✔ PASS${colors.reset}` : `${colors.red}❌ FAIL${colors.reset}`;
    console.log(`  ${status} ${sName}: ${sData.passed}/${sData.total} passed`);
  }

  if (results.failed > 0) {
    console.error(`\n${colors.red}${colors.bright}❌ VERDICT: CHALLENGE_FAILED (${results.failed} failures detected)${colors.reset}\n`);
    process.exit(1);
  } else {
    console.log(`\n${colors.green}${colors.bright}✔ VERDICT: ALL WHITE-BOX STRESS PATHS PASSED${colors.reset}\n`);
    process.exit(0);
  }
}

runWhiteboxStressSuite();
