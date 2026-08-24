import fs from 'fs';
import vm from 'vm';

// Copy createSyntheticBrowserEnv directly from adversarial test to reproduce
import { fileURLToPath } from 'url';
import path from 'path';

const htmlContent = fs.readFileSync('public/ui-design-studio.html', 'utf8');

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
    console: { log: console.log, warn: console.warn, error: (...args) => { console.error(...args); uncaughtErrors.push(args.join(' ')); }, info: console.info },
    addEventListener: (t, l) => rootDoc.addEventListener(t, l),
    removeEventListener: (t, l) => rootDoc.removeEventListener(t, l),
    dispatchEvent: (evt) => rootDoc.dispatchEvent(evt),
    innerWidth: 1920, innerHeight: 1080,
    _uncaughtErrors: uncaughtErrors,
    _elementsById: elementsById,
  };

  return { window, document, elementsById };
}

const { window } = createSyntheticBrowserEnv();
const scriptMatch = htmlContent.match(/<script>([\s\S]*?)<\/script>/);
const jsCode = scriptMatch[1];
const context = vm.createContext(window);

try {
  vm.runInContext(jsCode, context);
  console.log('Script loaded successfully. context.DesignStudio:', !!context.DesignStudio);
} catch (err) {
  console.error('Error during runInContext:', err);
}
