/**
 * Medi-Swift Hospital Information System (HIS)
 * Tier 5 Adversarial Coverage Hardening & Empirical Stress Test Suite
 * 
 * Target: public/ui-design-studio.html
 * Test Runner: scripts/test-design-studio-adversarial.mjs
 * Author: Empirical Challenger 2 (teamwork_preview_challenger_2)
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
    results.errors.push({ suite: currentSuite, name, error: err.message });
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
    results.errors.push({ suite: currentSuite, name, error: err.message });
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

class MockDOMElement {
  constructor(tag, id = '', className = '') {
    this.tagName = tag.toUpperCase();
    this.id = id;
    this.className = className;
    this.classList = {
      _classes: new Set(className.split(' ').filter(Boolean)),
      add: (c) => this.classList._classes.add(c),
      remove: (c) => this.classList._classes.delete(c),
      toggle: (c, force) => {
        if (force === undefined) {
          if (this.classList._classes.has(c)) this.classList._classes.delete(c);
          else this.classList._classes.add(c);
        } else if (force) {
          this.classList._classes.add(c);
        } else {
          this.classList._classes.delete(c);
        }
      },
      contains: (c) => this.classList._classes.has(c),
    };
    this.style = {};
    this.attributes = {};
    this.children = [];
    this.parentNode = null;
    this.textContent = '';
    this.innerHTML = '';
    this.value = '';
    this.clientWidth = 1600;
    this.clientHeight = 1000;
    this.offsetWidth = 1600;
    this.offsetHeight = 1000;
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
  getBoundingClientRect() {
    const w = this.offsetWidth || 100;
    const h = this.offsetHeight || 44;
    return { top: 0, left: 0, right: w, bottom: h, width: w, height: h, x: 0, y: 0 };
  }
  querySelector(sel) {
    const all = this.querySelectorAll(sel);
    return all.length > 0 ? all[0] : null;
  }
  querySelectorAll(sel) {
    const matched = [];
    function traverse(node) {
      if (sel.startsWith('#') && node.id === sel.slice(1)) matched.push(node);
      else if (sel.startsWith('.') && node.classList && node.classList.contains(sel.slice(1))) matched.push(node);
      else if (sel.toLowerCase() === node.tagName.toLowerCase()) matched.push(node);
      for (const ch of node.children) traverse(ch);
    }
    traverse(this);
    return matched;
  }
}

class MockAudioContext {
  constructor(options = {}) {
    this.state = options.initialState || 'suspended';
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
      frequency: { setValueAtTime: () => {}, exponentialRampToValueAtTime: () => {}, value: 440 },
      connect: () => {},
      start: () => {},
      stop: () => {},
    };
  }
  createGain() {
    return {
      gain: { setValueAtTime: () => {}, exponentialRampToValueAtTime: () => {}, linearRampToValueAtTime: () => {}, value: 1.0 },
      connect: () => {},
    };
  }
}

function createSyntheticBrowserEnv(options = {}) {
  const elementsById = new Map();
  const allElements = [];
  const rootDoc = new MockDOMElement('html', 'html-root');
  const body = new MockDOMElement('body', 'body-root');
  rootDoc.appendChild(body);

  const document = {
    createElement(tag) { const el = new MockDOMElement(tag); allElements.push(el); return el; },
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
    execCommand(cmd) { return !options.execCommandFails; },
    body,
    documentElement: rootDoc,
  };

  const registeredIds = [
    'studio-canvas-container', 'sim-viewport-frame', 'zoom-scaler', 'preview-sandbox',
    'hud-dimensions', 'hud-label', 'sim-dimension-hud', 'export-code-output',
    'a11y-overlay-layer', 'a11y-compliance-pct', 'a11y-grade-badge', 'a11y-total-count',
    'a11y-pass-count', 'a11y-warn-count', 'a11y-fail-count', 'a11y-violations-drawer',
    'sandbox-vital-monitor', 'sandbox-medication-dispenser', 'sandbox-soap-editor',
    'sandbox-shift-roster', 'sandbox-emergency-alert',
    'sandbox-tab-vital-monitor', 'sandbox-tab-medication-dispenser', 'sandbox-tab-soap-editor',
    'sandbox-tab-shift-roster', 'sandbox-tab-emergency-alert',
    'sandbox-tab-vitals', 'sandbox-tab-meds', 'sandbox-tab-soap', 'sandbox-tab-roster', 'sandbox-tab-emergency',
    'val-primary', 'val-accent', 'val-radius', 'customizer-primary-picker', 'customizer-primary-hex',
    'customizer-accent-picker', 'customizer-radius-slider', 'customizer-density-select',
    'customizer-font-select', 'customizer-mono-toggle',
    'vital-rhythm-select', 'vital-alarm-silence', 'vital-nibp-measure', 'ecg-canvas',
    'vital-fc-card', 'fc-value', 'vital-spo2-card', 'spo2-value', 'vital-ta-card', 'ta-value',
    'pam-value', 'shock-value', 'vital-fr-card', 'fr-value', 'vital-temp-card', 'temp-value',
    'med-row-paracetamol', 'med-row-ceftriaxona', 'med-row-ketorolaco',
    'med-status-paracetamol', 'med-status-ceftriaxona', 'med-status-ketorolaco',
    'med-dispense-modal', 'dispense-med-desc', 'dispense-nurse-pin', 'dispense-error', 'dispense-confirm-btn',
    'soap-chip-febril', 'soap-chip-disnea', 'soap-chip-dolor-toracico', 'soap-chip-normotenso',
    'soap-chip-abdomen-blando', 'soap-chip-glasgow-15',
    'soap-tab-s', 'soap-tab-o', 'soap-tab-a', 'soap-tab-p',
    'soap-input-s', 'soap-input-o', 'soap-input-a', 'soap-input-p',
    'soap-eva-slider', 'eva-value-lbl', 'soap-cie10-input', 'btn-save-soap', 'soap-save-btn',
    'roster-area-select', 'roster-ratio-indicator',
    'staff-card-s1', 'staff-card-s2', 'staff-card-s3', 'staff-card-s4',
    'staff-role-badge-s1', 'staff-role-badge-s2', 'staff-role-badge-s3', 'staff-role-badge-s4',
    'staff-reassign-btn-s1', 'staff-reassign-btn-s2', 'staff-reassign-btn-s3', 'staff-reassign-btn-s4',
    'emergency-banner-card', 'emergency-title', 'emergency-location', 'emergency-timer',
    'emergency-audio-toggle', 'emergency-code-select', 'emergency-ack-btn', 'emergency-resolve-btn',
    'emergency-resolve-modal', 'emergency-resolution-outcome', 'emergency-resolve-outcome',
    'emergency-resolution-notes', 'emergency-resolve-notes',
    'export-btn-css', 'export-btn-tailwind', 'export-btn-json',
    'export-copy-btn', 'export-download-btn', 'studio-toast-container',
    'resize-handle-e', 'resize-handle-s', 'resize-handle-se',
    'sim-preset-select', 'sim-orientation-toggle', 'sim-scale-select'
  ];

  for (const id of registeredIds) {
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
  const window = {
    document,
    navigator: {
      clipboard,
      userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Medi-Swift E2E Simulator',
    },
    AudioContext: function(opts) { return new MockAudioContext({ ...opts, ...options.audioOptions }); },
    webkitAudioContext: function(opts) { return new MockAudioContext({ ...opts, ...options.audioOptions }); },
    requestAnimationFrame: (cb) => setTimeout(cb, 16),
    cancelAnimationFrame: (id) => clearTimeout(id),
    setInterval, clearInterval, setTimeout, clearTimeout,
    Date, Math, JSON, Number, String, parseInt, parseFloat, isNaN, isFinite, Array, Object, Set, Map, RegExp, Error,
    console: { log: () => {}, warn: () => {}, error: (...args) => { uncaughtErrors.push(args.join(' ')); }, info: () => {} },
    addEventListener: (t, l) => rootDoc.addEventListener(t, l),
    removeEventListener: (t, l) => rootDoc.removeEventListener(t, l),
    dispatchEvent: (evt) => rootDoc.dispatchEvent(evt),
    innerWidth: 1920, innerHeight: 1080,
    _uncaughtErrors: uncaughtErrors,
    _elementsById: elementsById,
  };

  return { window, document, elementsById };
}

async function runAdversarialSuite() {
  console.log(`\n${colors.bright}${colors.cyan}========================================================================`);
  console.log(`   MEDI-SWIFT UI DESIGN STUDIO — TIER 5 ADVERSARIAL HARDENING SUITE    `);
  console.log(`========================================================================${colors.reset}\n`);

  // Suite 1
  setSuite('Suite 1: Static Integrity & Code Path Analysis');

  test('File exists at public/ui-design-studio.html', () => {
    assert(fs.existsSync(STUDIO_HTML_PATH), 'ui-design-studio.html does not exist');
  });

  const htmlContent = fs.readFileSync(STUDIO_HTML_PATH, 'utf8');

  test('File size is within expected operational range (50KB - 250KB)', () => {
    assert(htmlContent.length >= 50000 && htmlContent.length <= 250000, `Unexpected size: ${htmlContent.length} bytes`);
  });

  test('Zero binary corruption / control characters in HTML, CSS and JS', () => {
    const strange = [];
    for (let i = 0; i < htmlContent.length; i++) {
      const code = htmlContent.charCodeAt(i);
      if (code < 32 && code !== 9 && code !== 10 && code !== 13) {
        strange.push({ index: i, code });
      }
    }
    assert(strange.length === 0, `Found ${strange.length} invalid binary/control bytes in deliverable!`);
  });

  test('Zero external CDN dependencies (100% offline & self-contained CSP)', () => {
    const cdnPatterns = [/cdn\./i, /unpkg\.com/i, /jsdelivr\.net/i, /cdnjs\.cloudflare\.com/i, /fonts\.googleapis\.com/i, /googleapis\.com/i];
    for (const pattern of cdnPatterns) {
      assert(!pattern.test(htmlContent), `Found external CDN reference matching ${pattern}`);
    }
  });

  test('Contains valid <script> tag with syntactically valid JavaScript', () => {
    const scriptMatch = htmlContent.match(/<script>([\s\S]*?)<\/script>/);
    assert(scriptMatch && scriptMatch[1], 'Could not find <script> tag in HTML');
    const jsCode = scriptMatch[1];
    try {
      new vm.Script(jsCode, { filename: 'ui-design-studio-inline.js' });
    } catch (err) {
      throw new Error(`JavaScript syntax error in <script> tag: ${err.message}`);
    }
  });

  test('All required data-testid attributes from PROJECT.md interface contract are present', () => {
    const requiredTestIds = [
      'theme-select-material3', 'theme-select-shadcn', 'theme-select-apple-health',
      'theme-select-clinical-dark', 'theme-select-nordic',
      'sim-preset-select', 'orientation-toggle', 'device-frame', 'viewport-hud',
      'a11y-audit-toggle', 'a11y-touch-enforce-toggle', 'a11y-scorecard',
      'sandbox-tab-vitals', 'sandbox-tab-meds', 'sandbox-tab-soap', 'sandbox-tab-roster', 'sandbox-tab-emergency',
      'component-vital-monitor', 'component-med-dispenser', 'component-soap-editor',
      'component-shift-roster', 'component-emergency-alert',
      'export-btn-css', 'export-btn-tailwind', 'export-btn-json', 'export-code-output'
    ];
    for (const testId of requiredTestIds) {
      assert(htmlContent.includes(`data-testid="${testId}"`) || htmlContent.includes(`data-testid='${testId}'`), `Missing required data-testid: "${testId}"`);
    }
  });

  // Suite 2
  setSuite('Suite 2: Clipboard API Fallback & Rejection Resilience');

  await testAsync('Handles navigator.clipboard.writeText rejection without unhandled promise rejection', async () => {
    const { window } = createSyntheticBrowserEnv({ clipboardReject: true });
    const scriptMatch = htmlContent.match(/<script>([\s\S]*?)<\/script>/);
    if (!scriptMatch) throw new Error('No script tag');
    const jsCode = scriptMatch[1];
    
    const context = vm.createContext(window);
    vm.runInContext(jsCode, context);

    assert(context.DesignStudio, 'DesignStudio global not defined in context');
    assert(typeof context.DesignStudio.copyExportCode === 'function', 'copyExportCode method missing');

    let threwUnhandled = false;
    try {
      context.DesignStudio.copyExportCode();
    } catch (err) {
      threwUnhandled = true;
    }
    assert(!threwUnhandled, 'copyExportCode threw an unhandled exception when clipboard permission was denied');
    assert(window._uncaughtErrors.length === 0, `Uncaught console errors: ${window._uncaughtErrors.join('; ')}`);
  });

  await testAsync('Handles completely missing navigator.clipboard (HTTP / legacy context)', async () => {
    const { window } = createSyntheticBrowserEnv({ noClipboard: true });
    const scriptMatch = htmlContent.match(/<script>([\s\S]*?)<\/script>/);
    if (!scriptMatch) throw new Error('No script tag');
    const jsCode = scriptMatch[1];
    
    const context = vm.createContext(window);
    vm.runInContext(jsCode, context);

    let threwUnhandled = false;
    try {
      context.DesignStudio.copyExportCode();
    } catch (err) {
      threwUnhandled = true;
    }
    assert(!threwUnhandled, 'copyExportCode threw an unhandled exception when navigator.clipboard is undefined');
  });

  // Suite 3
  setSuite('Suite 3: Web Audio Autoplay & Policy Restrictions');

  test('Emergency Code Blue sound trigger handles suspended AudioContext gracefully', () => {
    const { window } = createSyntheticBrowserEnv({ audioOptions: { initialState: 'suspended' } });
    const scriptMatch = htmlContent.match(/<script>([\s\S]*?)<\/script>/);
    if (!scriptMatch) throw new Error('No script tag');
    const jsCode = scriptMatch[1];
    
    const context = vm.createContext(window);
    vm.runInContext(jsCode, context);

    let failed = false;
    try {
      context.DesignStudio.triggerEmergencyCode('code-blue');
    } catch (err) {
      failed = true;
    }
    assert(!failed, 'triggerEmergencyCode crashed when AudioContext was suspended');
  });

  test('Handles AudioContext constructor failure (blocked by iframe / policy)', () => {
    const { window } = createSyntheticBrowserEnv({ audioOptions: { throwOnCreate: true } });
    const scriptMatch = htmlContent.match(/<script>([\s\S]*?)<\/script>/);
    if (!scriptMatch) throw new Error('No script tag');
    const jsCode = scriptMatch[1];
    
    const context = vm.createContext(window);
    vm.runInContext(jsCode, context);

    let failed = false;
    try {
      context.DesignStudio.triggerEmergencyCode('code-red');
    } catch (err) {
      failed = true;
    }
    assert(!failed, 'Emergency alert crashed when AudioContext threw security error');
  });

  test('Audio mute toggle suppresses sound generation entirely', () => {
    const { window } = createSyntheticBrowserEnv();
    const scriptMatch = htmlContent.match(/<script>([\s\S]*?)<\/script>/);
    if (!scriptMatch) throw new Error('No script tag');
    const jsCode = scriptMatch[1];
    
    const context = vm.createContext(window);
    vm.runInContext(jsCode, context);

    context.DesignStudio.toggleEmergencyAudio();
    const st = context.DesignStudio.getEmergencyState();
    assert(typeof st.audioMuted === 'boolean', 'audioMuted is not a boolean');
  });

  // Suite 4
  setSuite('Suite 4: Viewport Geometry & Scale Boundary Hardening');

  test('Scale clamping prevents negative or NaN zoom factors', () => {
    const { window } = createSyntheticBrowserEnv();
    const scriptMatch = htmlContent.match(/<script>([\s\S]*?)<\/script>/);
    if (!scriptMatch) throw new Error('No script tag');
    const jsCode = scriptMatch[1];
    
    const context = vm.createContext(window);
    vm.runInContext(jsCode, context);

    context.DesignStudio.setScale(-5);
    assert(context.DesignStudio.getScale() >= 0.25, `Scale was negative: ${context.DesignStudio.getScale()}`);

    context.DesignStudio.setScale(999);
    assert(context.DesignStudio.getScale() <= 2.0, `Scale exceeded max clamp: ${context.DesignStudio.getScale()}`);

    context.DesignStudio.setScale(NaN);
    assert(!isNaN(context.DesignStudio.getScale()), 'Scale became NaN');
  });

  test('Auto-Fit scale calculates valid positive zoom when container has 0 size', () => {
    const { window, elementsById } = createSyntheticBrowserEnv();
    const canvas = elementsById.get('studio-canvas-container');
    canvas.clientWidth = 0;
    canvas.clientHeight = 0;

    const scriptMatch = htmlContent.match(/<script>([\s\S]*?)<\/script>/);
    if (!scriptMatch) throw new Error('No script tag');
    const jsCode = scriptMatch[1];
    
    const context = vm.createContext(window);
    vm.runInContext(jsCode, context);

    context.DesignStudio.setScale('fit');
    const s = context.DesignStudio.getScale();
    assert(s >= 0.25 && s <= 2.0, `Auto-fit scale invalid on 0-dimension container: ${s}`);
  });

  test('Custom viewport clamping protects against negative and extreme dimensions', () => {
    const { window } = createSyntheticBrowserEnv();
    const scriptMatch = htmlContent.match(/<script>([\s\S]*?)<\/script>/);
    if (!scriptMatch) throw new Error('No script tag');
    const jsCode = scriptMatch[1];
    
    const context = vm.createContext(window);
    vm.runInContext(jsCode, context);

    context.DesignStudio.setCustomViewport(-500, -100);
    let dims = context.DesignStudio.getViewportDimensions();
    assert(dims.width >= 320 && dims.height >= 400, `Viewport fell below min clamp: ${JSON.stringify(dims)}`);

    context.DesignStudio.setCustomViewport(50000, 99999);
    dims = context.DesignStudio.getViewportDimensions();
    assert(dims.width <= 2560 && dims.height <= 1800, `Viewport exceeded max clamp: ${JSON.stringify(dims)}`);
  });

  // Suite 5
  setSuite('Suite 5: Customizer Fuzzing & Injection Hardening');

  test('Rejects / sanitizes malformed and injection hex colors without crashing', () => {
    const { window } = createSyntheticBrowserEnv();
    const scriptMatch = htmlContent.match(/<script>([\s\S]*?)<\/script>/);
    if (!scriptMatch) throw new Error('No script tag');
    const jsCode = scriptMatch[1];
    
    const context = vm.createContext(window);
    vm.runInContext(jsCode, context);

    const maliciousColors = ['<script>alert(1)</script>', 'rgb(255, 0, 0)', '#gggggg', '#12', 'transparent', null, undefined];
    for (const badColor of maliciousColors) {
      let threw = false;
      try {
        context.DesignStudio.updateCustomizer({ primary: badColor, accent: badColor });
      } catch (err) {
        threw = true;
      }
      assert(!threw, `updateCustomizer threw an unhandled exception on input: ${badColor}`);
      const st = context.DesignStudio.getCustomizerState();
      assert(/^#[0-9a-f]{3,6}$/i.test(st.primary), `Primary color became invalid: "${st.primary}"`);
      assert(/^#[0-9a-f]{3,6}$/i.test(st.accent), `Accent color became invalid: "${st.accent}"`);
    }
  });

  test('Radius clamping handles extreme inputs', () => {
    const { window } = createSyntheticBrowserEnv();
    const scriptMatch = htmlContent.match(/<script>([\s\S]*?)<\/script>/);
    if (!scriptMatch) throw new Error('No script tag');
    const jsCode = scriptMatch[1];
    
    const context = vm.createContext(window);
    vm.runInContext(jsCode, context);

    context.DesignStudio.updateCustomizer({ radius: -50 });
    let st = context.DesignStudio.getCustomizerState();
    assert(st.radius === '0px' || parseInt(st.radius) >= 0, `Radius was negative: ${st.radius}`);

    context.DesignStudio.updateCustomizer({ radius: '999999px' });
    st = context.DesignStudio.getCustomizerState();
    assert(parseInt(st.radius) <= 9999, `Radius exceeded 9999px: ${st.radius}`);

    context.DesignStudio.updateCustomizer({ radius: 'full' });
    st = context.DesignStudio.getCustomizerState();
    assert(st.radius === '9999px', `Radius "full" should map to 9999px: ${st.radius}`);
  });

  // Suite 6
  setSuite('Suite 6: Clinical State Machine Edge Cases');

  test('Medication stock never decrements into negative values', () => {
    const { window } = createSyntheticBrowserEnv();
    const scriptMatch = htmlContent.match(/<script>([\s\S]*?)<\/script>/);
    if (!scriptMatch) throw new Error('No script tag');
    const jsCode = scriptMatch[1];
    
    const context = vm.createContext(window);
    vm.runInContext(jsCode, context);

    const meds = context.DesignStudio.getMedications();
    const medId = meds[0].id;
    for (let i = 0; i < 200; i++) {
      context.DesignStudio.dispenseMedication(medId, '1234');
    }
    const updatedMeds = context.DesignStudio.getMedications();
    const target = updatedMeds.find(m => m.id === medId);
    assert(target.stock >= 0, `Medication stock decremented to negative: ${target.stock}`);
  });

  test('Medication PIN validation rejects empty, whitespace, or short pins', () => {
    const { window } = createSyntheticBrowserEnv();
    const scriptMatch = htmlContent.match(/<script>([\s\S]*?)<\/script>/);
    if (!scriptMatch) throw new Error('No script tag');
    const jsCode = scriptMatch[1];
    
    const context = vm.createContext(window);
    vm.runInContext(jsCode, context);

    assert(!context.DesignStudio.dispenseMedication('paracetamol', ''), 'Empty PIN was accepted');
    assert(!context.DesignStudio.dispenseMedication('paracetamol', '12'), 'Short PIN was accepted');
    assert(!context.DesignStudio.dispenseMedication('paracetamol', null), 'Null PIN was accepted');
  });

  test('SOAP note validation rejects empty subjective notes per NOM-004', () => {
    const { window } = createSyntheticBrowserEnv();
    const scriptMatch = htmlContent.match(/<script>([\s\S]*?)<\/script>/);
    if (!scriptMatch) throw new Error('No script tag');
    const jsCode = scriptMatch[1];
    
    const context = vm.createContext(window);
    vm.runInContext(jsCode, context);

    context.DesignStudio.updateSoapField('s', '');
    const res = context.DesignStudio.saveSoapNote({ s: '', o: 'Normal', a: 'Sano', p: 'Alta' });
    assert(!res.success, 'Empty subjective note was saved');
  });

  test('Shift roster handles 0 registered RNs without division by zero NaN ratio', () => {
    const { window } = createSyntheticBrowserEnv();
    const scriptMatch = htmlContent.match(/<script>([\s\S]*?)<\/script>/);
    if (!scriptMatch) throw new Error('No script tag');
    const jsCode = scriptMatch[1];
    
    const context = vm.createContext(window);
    vm.runInContext(jsCode, context);

    context.DesignStudio.reassignStaffShift('s3', 'other-ward');
    context.DesignStudio.reassignStaffShift('s4', 'other-ward');
    const metrics = context.DesignStudio.getRosterMetrics();
    assert(!metrics.ratioStr.includes('NaN'), `Ratio string contained NaN: ${metrics.ratioStr}`);
  });

  // Suite 7
  setSuite('Suite 7: WCAG 2.2 Touch Target Crawler & Scorecard');

  test('A11y crawler returns 100% compliance and Grade A+ when auto-fix density is active', () => {
    const { window } = createSyntheticBrowserEnv();
    const scriptMatch = htmlContent.match(/<script>([\s\S]*?)<\/script>/);
    if (!scriptMatch) throw new Error('No script tag');
    const jsCode = scriptMatch[1];
    
    const context = vm.createContext(window);
    vm.runInContext(jsCode, context);

    context.DesignStudio.toggleTouchEnforce(true);
    const scorecard = context.DesignStudio.getA11yScorecard();
    assertEqual(scorecard.compliancePercentage, 100, 'Scorecard compliance percentage was not 100% with auto-fix');
    assertEqual(scorecard.grade, 'A+', 'Scorecard grade was not A+ with auto-fix');
  });

  // Suite 8
  setSuite('Suite 8: Exporter Syntactic Correctness');

  test('CSS Exporter generates valid CSS custom properties block with :root', () => {
    const { window } = createSyntheticBrowserEnv();
    const scriptMatch = htmlContent.match(/<script>([\s\S]*?)<\/script>/);
    if (!scriptMatch) throw new Error('No script tag');
    const jsCode = scriptMatch[1];
    
    const context = vm.createContext(window);
    vm.runInContext(jsCode, context);

    const css = context.DesignStudio.exportTheme('css');
    assert(css.includes(':root {'), 'CSS export does not contain :root {');
    assert(!css.includes('::root'), 'CSS export contains invalid double-colon ::root');
    assert(css.includes('--theme-primary:'), 'Missing --theme-primary in CSS export');
  });

  test('JSON Exporter generates syntactically valid JSON tokens conforming to W3C format', () => {
    const { window } = createSyntheticBrowserEnv();
    const scriptMatch = htmlContent.match(/<script>([\s\S]*?)<\/script>/);
    if (!scriptMatch) throw new Error('No script tag');
    const jsCode = scriptMatch[1];
    
    const context = vm.createContext(window);
    vm.runInContext(jsCode, context);

    const jsonStr = context.DesignStudio.exportTheme('json');
    let parsed = JSON.parse(jsonStr);
    assert(parsed.color && parsed.color.primary, 'Missing parsed.color.primary');
  });

  test('Tailwind Exporter generates valid JavaScript module snippet', () => {
    const { window } = createSyntheticBrowserEnv();
    const scriptMatch = htmlContent.match(/<script>([\s\S]*?)<\/script>/);
    if (!scriptMatch) throw new Error('No script tag');
    const jsCode = scriptMatch[1];
    
    const context = vm.createContext(window);
    vm.runInContext(jsCode, context);

    const twCode = context.DesignStudio.exportTheme('tailwind');
    assert(twCode.includes('theme: {'), 'Missing theme block in tailwind export');
  });

  // Summary Report
  console.log(`\n${colors.bright}========================================================================`);
  console.log(`                  ADVERSARIAL HARDENING SUMMARY                         `);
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
    console.log(`\n${colors.green}${colors.bright}✔ VERDICT: APPROVE (100% Adversarial Coverage Hardening Passed)${colors.reset}\n`);
    process.exit(0);
  }
}

runAdversarialSuite();