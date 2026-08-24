/**
 * Medi-Swift Standalone UI Design Studio — Deep Adversarial Stress Harness
 * Executed by Empirical Challenger 1 (teamwork_preview_challenger_iter2_1)
 */

import fs from 'fs';
import path from 'path';
import vm from 'vm';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PROJECT_ROOT = path.resolve(__dirname, '..');
const HTML_PATH = path.join(PROJECT_ROOT, 'public', 'ui-design-studio.html');

console.log('========================================================================');
console.log('  CHALLENGER 1 — DEEP EMPIRICAL STRESS & ADVERSARIAL HARNESS (ITER 2)  ');
console.log('========================================================================\n');

const results = {
  total: 0,
  passed: 0,
  failed: 0,
  failures: []
};

function assert(condition, message, details = {}) {
  results.total++;
  if (condition) {
    results.passed++;
    console.log(`  ✔ [PASS] ${message}`);
    return true;
  } else {
    results.failed++;
    console.error(`  ❌ [FAIL] ${message}`);
    if (Object.keys(details).length > 0) {
      console.error(`     Details:`, JSON.stringify(details));
    }
    results.failures.push({ message, details });
    return false;
  }
}

// -------------------------------------------------------------------------
// Synthetic DOM & Runtime Loader
// -------------------------------------------------------------------------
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
      contains: (c) => this.classList._classes.has(c)
    };
    this.style = {
      setProperty: (prop, val) => { this.style[prop] = String(val); }
    };
    this.attributes = {};
    this.children = [];
    this.parentNode = null;
    this.textContent = '';
    this.innerHTML = '';
    this.value = '';
    this.offsetWidth = 100;
    this.offsetHeight = 44;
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

function createDOMSandbox() {
  const elementsById = new Map();
  const rootDoc = new MockDOMElement('html', 'html-root');
  const body = new MockDOMElement('body', 'body-root');
  rootDoc.appendChild(body);

  const document = {
    createElement(tag) { const el = new MockDOMElement(tag); return el; },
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
    execCommand() { return true; },
    body,
    documentElement: rootDoc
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

  const htmlContent = fs.readFileSync(HTML_PATH, 'utf8');
  const scriptMatch = htmlContent.match(/<script>([\s\S]*?)<\/script>/);
  const jsCode = scriptMatch[1];

  let clipboardData = '';
  const window = {
    document,
    navigator: {
      clipboard: {
        writeText: async (t) => { clipboardData = t; return true; },
        readText: async () => clipboardData
      },
      userAgent: 'MediSwift-Stress-Bot/2.0'
    },
    AudioContext: function() {
      return {
        state: 'running',
        resume: async () => {},
        createOscillator: () => ({
          type: 'sine',
          frequency: { setValueAtTime: () => {}, exponentialRampToValueAtTime: () => {}, value: 440 },
          connect: () => {}, start: () => {}, stop: () => {}
        }),
        createGain: () => ({
          gain: { setValueAtTime: () => {}, exponentialRampToValueAtTime: () => {}, linearRampToValueAtTime: () => {}, value: 1.0 },
          connect: () => {}
        }),
        destination: {}
      };
    },
    webkitAudioContext: function() { return this.AudioContext(); },
    requestAnimationFrame: (cb) => setTimeout(cb, 16),
    cancelAnimationFrame: (id) => clearTimeout(id),
    setInterval, clearInterval, setTimeout, clearTimeout,
    Date, Math, JSON, Number, String, parseInt, parseFloat, isNaN, isFinite, Array, Object, Set, Map, RegExp, Error,
    console: { log: () => {}, warn: () => {}, error: () => {}, info: () => {} },
    addEventListener: (t, l) => rootDoc.addEventListener(t, l),
    removeEventListener: (t, l) => rootDoc.removeEventListener(t, l),
    dispatchEvent: (evt) => rootDoc.dispatchEvent(evt),
    innerWidth: 1920, innerHeight: 1080
  };
  window.window = window;

  const context = vm.createContext(window);
  vm.runInContext(jsCode, context);

  return { studio: context.DesignStudio, document, window };
}

// -------------------------------------------------------------------------
// SECTION 1: RAPID THEME FLIPPING & INTEGRITY
// -------------------------------------------------------------------------
console.log('\n▶ 1. Rapid Theme Flipping Stress Test');
{
  const { studio } = createDOMSandbox();
  const themeList = ['material3', 'shadcn', 'apple-health', 'clinical-dark', 'nordic'];
  const start = Date.now();
  let correct = true;
  for (let i = 0; i < 25000; i++) {
    const t = themeList[i % themeList.length];
    studio.setTheme(t);
    if (studio.getTheme() !== t) {
      correct = false;
      break;
    }
  }
  const dur = Date.now() - start;
  assert(correct && dur < 2000, `25,000 rapid theme switches executed in ${dur}ms with 100% state consistency`);

  // Verify all theme configs match exact spec
  const m3 = studio.getThemeConfig('material3');
  assert(m3.primary === '#0284c7' && m3.accent === '#0d9488' && m3.radius === '12px', 'Material 3 theme configuration parameters match design system spec');
  const sh = studio.getThemeConfig('shadcn');
  assert(sh.primary === '#0f172a' && sh.accent === '#3b82f6' && sh.radius === '6px' && sh.density === 'compact', 'Shadcn/Radix UI configuration parameters match design system spec');
  const ah = studio.getThemeConfig('apple-health');
  assert(ah.primary === '#007aff' && ah.accent === '#34c759' && ah.radius === '20px' && ah.frostedGlass === 'blur(20px)', 'Apple Health HIG configuration parameters match design system spec');
  const cd = studio.getThemeConfig('clinical-dark');
  assert(cd.primary === '#00f0ff' && cd.accent === '#00ff9d' && cd.surface === '#000000' && cd.isOled === true, 'Clinical Dark OLED configuration parameters match design system spec');
  const no = studio.getThemeConfig('nordic');
  assert(no.primary === '#334155' && no.accent === '#0d9488' && no.radius === '10px' && no.density === 'spacious', 'Nordic Slate configuration parameters match design system spec');
}

// -------------------------------------------------------------------------
// SECTION 2: EXTREME CUSTOMIZER VALUES & ADVERSARIAL MUTATIONS
// -------------------------------------------------------------------------
console.log('\n▶ 2. Extreme Customizer Values & Adversarial Mutations');
{
  const { studio } = createDOMSandbox();
  
  // Radiuses
  const radiusCases = [
    { in: '0px', exp: '0px' },
    { in: 0, exp: '0px' },
    { in: '0', exp: '0px' },
    { in: '9999px', exp: '9999px' },
    { in: 'full', exp: '9999px' },
    { in: 9999, exp: '9999px' },
    { in: 9999999, exp: '9999px' }, // clamped to 9999px
    { in: -100, exp: '0px' }, // clamped to 0px
    { in: '-50px', exp: '0px' },
    { in: 'invalid-string', exp: '12px' },
    { in: null, exp: '12px' }
  ];
  let radiusAllOk = true;
  for (const rc of radiusCases) {
    studio.updateCustomizer({ radius: rc.in });
    if (studio.getCustomizerState().radius !== rc.exp) {
      radiusAllOk = false;
      console.error('Radius mismatch:', rc, 'got:', studio.getCustomizerState().radius);
    }
  }
  assert(radiusAllOk, 'Extreme radius values (0px, 9999px, negative, huge, invalid strings) clamped and formatted correctly');

  // Hex Colors (Primary / Accent)
  studio.updateCustomizer({ primary: '#10b981', accent: '#6366f1' });
  const badHexes = [
    '#GGG', '#12', '#12345', '#1234567', 'red', 'rgb(0,0,0)', 'rgba(0,0,0,0)',
    '<script>alert(1)</script>', '', '   ', null, undefined, false, 12345
  ];
  let badHexRejected = true;
  for (const bh of badHexes) {
    studio.updateCustomizer({ primary: bh, accent: bh });
    const st = studio.getCustomizerState();
    if (st.primary !== '#10b981' || st.accent !== '#6366f1') {
      badHexRejected = false;
      console.error('Bad hex accepted:', bh, st);
    }
  }
  assert(badHexRejected, 'Corrupt, malformed, and injection hex colors rejected safely without mutating state');

  // Valid 3-char and 6-char hexes
  studio.updateCustomizer({ primary: '#fff', accent: '#00f' });
  const validHex3 = studio.getCustomizerState().primary === '#fff' && studio.getCustomizerState().accent === '#00f';
  studio.updateCustomizer({ primary: '#0284C7', accent: '#0D9488' });
  const validHex6 = studio.getCustomizerState().primary === '#0284c7' && studio.getCustomizerState().accent === '#0d9488';
  assert(validHex3 && validHex6, 'Valid 3-digit and 6-digit hex colors parsed and normalized to lowercase');

  // Densities
  const badDensities = ['micro', 'ultra-dense', 'super-spacious', '', 123, null];
  studio.updateCustomizer({ density: 'compact' });
  let badDensityRejected = true;
  for (const bd of badDensities) {
    studio.updateCustomizer({ density: bd });
    if (studio.getCustomizerState().density !== 'compact') {
      badDensityRejected = false;
    }
  }
  assert(badDensityRejected, 'Invalid layout density strings rejected, retaining active density');
}

// -------------------------------------------------------------------------
// SECTION 3: VIEWPORT GEOMETRY BOUNDARIES & ORIENTATION
// -------------------------------------------------------------------------
console.log('\n▶ 3. Viewport Geometry Boundaries & Orientation');
{
  const { studio } = createDOMSandbox();
  
  // Custom Viewport Clamping (Min: 320x400, Max: 2560x1800)
  studio.setCustomViewport(10, 10);
  assert(studio.getViewportDimensions().width === 320 && studio.getViewportDimensions().height === 400, 'Sub-minimum viewport [10x10] clamped to [320x400]');

  studio.setCustomViewport(3840, 2160);
  assert(studio.getViewportDimensions().width === 2560 && studio.getViewportDimensions().height === 1800, '4K UHD viewport [3840x2160] clamped to [2560x1800]');

  studio.setCustomViewport(1024, 768);
  assert(studio.getViewportDimensions().width === 1024 && studio.getViewportDimensions().height === 768, 'Intermediate viewport [1024x768] preserved exactly');

  // Orientation toggling
  studio.setDevicePreset('mobile'); // 375x812 portrait
  let orientOk = true;
  for (let i = 0; i < 5000; i++) {
    const target = (i % 2 === 0) ? 'landscape' : 'portrait';
    studio.setOrientation(target);
    const dims = studio.getViewportDimensions();
    if (target === 'portrait' && dims.width > dims.height) orientOk = false;
    if (target === 'landscape' && dims.height > dims.width) orientOk = false;
  }
  assert(orientOk, '5,000 rapid orientation toggles maintained width/height dimensional geometry invariants');
}

// -------------------------------------------------------------------------
// SECTION 4: WCAG 2.2 TOUCH-TARGET CRAWLER & AUTO-FIX
// -------------------------------------------------------------------------
console.log('\n▶ 4. WCAG 2.2 Touch-Target Crawler & Auto-Fix Density Engine');
{
  const { studio, document } = createDOMSandbox();
  
  const preview = document.getElementById('preview-sandbox');
  // Inject 20 custom test targets of distinct sizes
  const testDimensions = [
    { w: 60, h: 60, exp: 'pass' },
    { w: 48, h: 48, exp: 'pass' },
    { w: 44, h: 44, exp: 'pass' },
    { w: 43, h: 44, exp: 'warn' },
    { w: 44, h: 43, exp: 'warn' },
    { w: 32, h: 32, exp: 'warn' },
    { w: 24, h: 24, exp: 'warn' },
    { w: 23, h: 24, exp: 'fail' },
    { w: 24, h: 23, exp: 'fail' },
    { w: 16, h: 16, exp: 'fail' },
    { w: 10, h: 10, exp: 'fail' }
  ];

  for (let i = 0; i < testDimensions.length; i++) {
    const td = testDimensions[i];
    const btn = document.createElement('button');
    btn.id = `btn-injected-${i}`;
    btn.offsetWidth = td.w;
    btn.offsetHeight = td.h;
    btn.textContent = `Target ${td.w}x${td.h}`;
    preview.appendChild(btn);
  }

  studio.toggleTouchEnforce(false);
  const scanUnfixed = studio.runA11yAuditScan();
  assert(scanUnfixed.totalElementsScanned >= testDimensions.length, `DOM crawler scanned all dynamically injected nodes (Total: ${scanUnfixed.totalElementsScanned})`);
  assert(scanUnfixed.failCount > 0 && scanUnfixed.warnCount > 0 && scanUnfixed.passCount > 0, `Pre-fix audit accurately categorizes pass, warn, and fail thresholds`);

  // Activate Auto-Fix Density
  studio.toggleTouchEnforce(true);
  const scanFixed = studio.runA11yAuditScan();
  assert(scanFixed.failCount === 0, 'Auto-Fix Touch Density eliminates 100% of failing touch targets (<24px)');
  assert(scanFixed.warnCount === 0, 'Auto-Fix Touch Density expands 100% of warning targets (24-43px) to >=44px');
  assert(scanFixed.grade === 'A+', `Auto-Fix Touch Density elevates overall WCAG 2.2 compliance grade to A+ (Score: ${scanFixed.compliancePercentage}%)`);

  studio.toggleTouchEnforce(false);
}

// -------------------------------------------------------------------------
// SECTION 5: EXPORT FIDELITY & SYNTAX INTEGRITY UNDER MUTATED STATES
// -------------------------------------------------------------------------
console.log('\n▶ 5. Export Fidelity & Syntax Integrity');
{
  const { studio } = createDOMSandbox();
  
  studio.setTheme('nordic');
  studio.updateCustomizer({ primary: '#1e293b', accent: '#14b8a6', radius: '14px', density: 'spacious', font: 'Manrope, sans-serif' });

  // CSS Export
  const css = studio.exportTheme('css');
  assert(css.startsWith(':root {') && !css.includes('::root'), 'CSS export begins with valid :root pseudo-class selector');
  assert(css.includes('--theme-primary: #1e293b;'), 'CSS export includes mutated --theme-primary token');
  assert(css.includes('--theme-accent: #14b8a6;'), 'CSS export includes mutated --theme-accent token');
  assert(css.includes('--theme-radius: 14px;'), 'CSS export includes mutated --theme-radius token');
  assert(css.includes('--his-primary: #1e293b;'), 'CSS export includes Medi-Swift --his-primary alias');

  // Tailwind Export
  const tw = studio.exportTheme('tailwind');
  assert(tw.includes('module.exports = {'), 'Tailwind export contains CommonJS module.exports wrapper');
  assert(tw.includes("'his-primary': '#1e293b'"), 'Tailwind export extends theme with his-primary token');
  assert(tw.includes("'custom': '14px'"), 'Tailwind export contains custom borderRadius token');

  // Verify Tailwind JS evaluates cleanly without syntax errors
  let twEvaluated = false;
  try {
    const sandbox = { module: { exports: {} } };
    vm.runInNewContext(tw, sandbox);
    twEvaluated = sandbox.module.exports.theme.extend.colors['his-primary'] === '#1e293b';
  } catch (e) {
    twEvaluated = false;
  }
  assert(twEvaluated, 'Tailwind configuration exports syntactically valid JavaScript parseable by Node.js runtime');

  // JSON Design Tokens Export
  const jsonStr = studio.exportTheme('json');
  let jsonParsed = null;
  try {
    jsonParsed = JSON.parse(jsonStr);
  } catch (e) {
    jsonParsed = null;
  }
  assert(jsonParsed !== null, 'JSON export conforms to RFC 8259 valid JSON format');
  assert(jsonParsed.color.primary.$value === '#1e293b' && jsonParsed.color.primary.$type === 'color', 'JSON export contains W3C $value and $type specification metadata');
  assert(jsonParsed.borderRadius.base.$value === '14px' && jsonParsed.borderRadius.base.$type === 'dimension', 'JSON export contains W3C borderRadius dimension metadata');
}

// -------------------------------------------------------------------------
// SECTION 6: HOSPITAL SANDBOX COMPONENTS INTEGRITY
// -------------------------------------------------------------------------
console.log('\n▶ 6. Hospital Sandbox Components Under Stress');
{
  const { studio } = createDOMSandbox();

  // Sandbox 1: Vitals
  studio.setActiveSandboxTab('vitals');
  assert(studio.getActiveSandboxComponent() === 'vitals', 'Active sandbox tab switched to vitals');
  studio.setPatientRhythm('tachycardia');
  assert(studio.getVitalMetrics().fc === 145, 'Vital monitor tachycardia sets HR to 145 BPM');
  studio.silenceVitalAlarm(60);
  assert(studio.getVitalMetrics().alarmSilenced === true, 'Vital alarm silence active');

  // Sandbox 2: Medication Dispenser
  studio.setActiveSandboxTab('meds');
  assert(studio.getActiveSandboxComponent() === 'meds', 'Active sandbox tab switched to meds');
  assert(studio.dispenseMedication('paracetamol', '12') === false, 'Medication dispense rejected with short PIN (12)');
  assert(studio.dispenseMedication('paracetamol', '1234') === true, 'Medication dispense succeeds with 4-digit PIN (1234)');
  const meds = studio.getMedications();
  assert(meds.find(m => m.id === 'paracetamol').status === 'Administrado', 'Medication status updated to "Administrado" in medication store');

  // Sandbox 3: Bedside SOAP Editor
  studio.setActiveSandboxTab('soap');
  assert(studio.getActiveSandboxComponent() === 'soap', 'Active sandbox tab switched to soap');
  studio.insertSoapSymptomChip('fiebre');
  studio.updateSoapField('a', 'Infección de vías respiratorias');
  studio.updateSoapEVA(5);
  const saveRes = studio.saveSoapNote();
  assert(saveRes.success === true && typeof saveRes.timestamp === 'string', 'NOM-004 SOAP note saved and signed with ISO timestamp');
  const savedNotes = studio.getSavedSoapNotes();
  assert(savedNotes.length >= 1 && savedNotes[savedNotes.length - 1].eva === 5, 'SOAP note stored in immutable audit trail');

  // Sandbox 4: Shift Roster
  studio.setActiveSandboxTab('roster');
  assert(studio.getActiveSandboxComponent() === 'roster', 'Active sandbox tab switched to roster');
  studio.setRosterArea('emergency');
  const rosterMetrics = studio.getRosterMetrics();
  assert(rosterMetrics.totalStaff === 4 && rosterMetrics.rnCount === 2 && rosterMetrics.ratioStr === '1:4', 'Emergency shift roster ratios calculated accurately (1:4 ratio)');

  // Sandbox 5: Emergency Alert & Code Blue
  studio.setActiveSandboxTab('emergency');
  assert(studio.getActiveSandboxComponent() === 'emergency', 'Active sandbox tab switched to emergency');
  studio.triggerEmergencyCode('code-blue');
  assert(studio.getEmergencyState().activeCode === 'code-blue', 'Code Blue alert triggered and active');
  studio.acknowledgeEmergencyCode();
  assert(studio.getEmergencyState().acknowledged === true, 'Code Blue acknowledged by rapid response team');
  const res = studio.resolveEmergencyCode({ outcome: 'ROSC Obtenido', notes: 'Paciente estabilizado' });
  assert(res === true && studio.getEmergencyState().activeCode === null, 'Code Blue resolved with clinical outcome log');
}

// -------------------------------------------------------------------------
// FINAL SUMMARY
// -------------------------------------------------------------------------
console.log('\n========================================================================');
console.log('              CHALLENGER 1 DEEP STRESS HARNESS SUMMARY                 ');
console.log('========================================================================');
console.log(`Total Assertions Evaluated : ${results.total}`);
console.log(`Assertions Passed          : ${results.passed}`);
console.log(`Assertions Failed          : ${results.failed}`);
console.log(`Success Rate               : ${((results.passed / results.total) * 100).toFixed(1)}%`);

if (results.failed > 0) {
  console.error('\n❌ CHALLENGER 1 VERDICT: CHALLENGE_FAILED');
  process.exit(1);
} else {
  console.log('\n✔ CHALLENGER 1 VERDICT: APPROVE');
  console.log('========================================================================\n');
  process.exit(0);
}
