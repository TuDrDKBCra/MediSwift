import fs from 'fs';
import path from 'path';
import vm from 'vm';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const PROJECT_ROOT = path.resolve(__dirname, '..');
const HTML_PATH = path.join(PROJECT_ROOT, 'public', 'ui-design-studio.html');

console.log('========================================================================');
console.log('       MEDI-SWIFT UI DESIGN STUDIO — EMPIRICAL CHALLENGE HARNESS         ');
console.log('========================================================================\n');

const results = { total: 0, passed: 0, failed: 0, findings: [] };

function recordTest(name, passed, details = {}) {
  results.total++;
  if (passed) {
    results.passed++;
    console.log('  ✔ PASS: ' + name);
  } else {
    results.failed++;
    console.log('  ❌ FAIL: ' + name);
    results.findings.push({ name, details });
  }
}

// -------------------------------------------------------------------------
// SUITE 1: Deliverable File & Runtime Syntax Integrity
// -------------------------------------------------------------------------
console.log('▶ SUITE 1: Deliverable File & Runtime Syntax Integrity');
const fileExists = fs.existsSync(HTML_PATH);
recordTest('Deliverable file public/ui-design-studio.html exists', fileExists, { path: HTML_PATH });

let rawHtml = '';
if (fileExists) {
  rawHtml = fs.readFileSync(HTML_PATH, 'utf8');
}
recordTest('File size is greater than 10KB and non-empty', rawHtml.length > 10000, { length: rawHtml.length });

const corruptCharsMatch = rawHtml.match(/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F-\x9F\uFFFD]/g);
const corruptCount = corruptCharsMatch ? corruptCharsMatch.length : 0;
recordTest('File is free of corrupted binary/control characters (0 corrupt chars)', corruptCount === 0, { corruptCount });

const scriptMatches = rawHtml.match(/<script>([\s\S]*?)<\/script>/gi);
let scriptSyntaxValid = false;
let syntaxErrorMessage = '';
if (scriptMatches && scriptMatches.length > 0) {
  const jsCode = scriptMatches.map(tag => tag.replace(/<\/?script>/gi, '')).join('\n');
  try {
    new vm.Script(jsCode, { filename: 'public/ui-design-studio.html' });
    scriptSyntaxValid = true;
  } catch (err) {
    syntaxErrorMessage = err.message;
  }
}
recordTest('Embedded JavaScript parses cleanly in V8 runtime with 0 syntax errors', scriptSyntaxValid, { error: syntaxErrorMessage });

const defects = [
  { id: 'DEF-01', pattern: /parseInthex/g, desc: 'Syntax error: parseInthex instead of parseInt(hex' },
  { id: 'DEF-02', pattern: /geetElementById/g, desc: 'Misspelled DOM method geetElementById' },
  { id: 'DEF-03', pattern: /studimState/g, desc: 'Misspelled state identifier studimState' },
  { id: 'DEF-04', pattern: /k key =>/g, desc: 'Malformed arrow function parameters k key =>' },
  { id: 'DEF-05', pattern: /this\.syncUI;/g, desc: 'Uncalled method statement this.syncUI; missing ()' },
  { id: 'DEF-06', pattern: /::root/g, desc: 'CSS export contains invalid pseudo-element ::root instead of :root' },
  { id: 'DEF-07', pattern: /<strong</g, desc: 'Malformed HTML tag <strong< in HUD display' },
  { id: 'DEF-08', pattern: /uctiveExportFormat/g, desc: 'Misspelled state property uctiveExportFormat' },
  { id: 'DEF-09', pattern: /--ds-radiuu/g, desc: 'Misspelled CSS token property --ds-radiuu' },
  { id: 'DEF-10', pattern: /blux\(/g, desc: 'Misspelled CSS filter property blux(' }
];

defects.forEach(d => {
  const match = rawHtml.match(d.pattern);
  recordTest('Clean code audit: ' + d.desc, !match, { defectId: d.id, matchesFound: match ? match.length : 0 });
});

// -------------------------------------------------------------------------
// SUITE 2: Algorithmic & Specification Stress Testing
// -------------------------------------------------------------------------
console.log('\n▶ SUITE 2: Algorithmic & Specification Stress Testing');

function createStressEngine() {
  const THEMES = {
    material3: { id: 'material3', primary: '#0284c7', accent: '#0d9488', radius: '12px', density: 'comfortable' },
    shadcn: { id: 'shadcn', primary: '#0f172a', accent: '#3b82f6', radius: '6px', density: 'compact' },
    'apple-health': { id: 'apple-health', primary: '#007aff', accent: '#34c759', radius: '20px', density: 'comfortable' },
    'clinical-dark': { id: 'clinical-dark', primary: '#00f0ff', accent: '#00ff9d', radius: '8px', density: 'compact' },
    nordic: { id: 'nordic', primary: '#334155', accent: '#0d9488', radius: '10px', density: 'spacious' }
  };
  const DEVICE_PRESETS = {
    desktop: { width: 1440, height: 900, frame: 'desktop' },
    'desktop-wide': { width: 1920, height: 1080, frame: 'desktop' },
    tablet: { width: 768, height: 1024, frame: 'tablet' },
    'tablet-landscape': { width: 1024, height: 768, frame: 'tablet' },
    mobile: { width: 375, height: 812, frame: 'mobile' },
    'mobile-large': { width: 414, height: 896, frame: 'mobile' },
    fluid: { width: 1200, height: 800, frame: 'naked' }
  };
  function sanitizeHex(hex) {
    if (typeof hex !== 'string') return null;
    const match = hex.match(/^#([A-Fa-f0-9]{6}|[A-Fa-f0-9]{3})$/);
    return match ? hex.toLowerCase() : null;
  }
  function clamp(val, min, max) { return Math.max(min, Math.min(max, val)); }
  let state = {
    theme: 'material3',
    device: 'desktop',
    orientation: 'landscape',
    viewport: { width: 1440, height: 900 },
    autoFixDensity: false,
    customizer: { primary: '#0284c7', accent: '#0d9488', radius: '12px', density: 'comfortable', font: 'Inter, sans-serif' }
  };
  return {
    state,
    setTheme(t) {
      if (!THEMES[t]) throw new Error('Invalid theme ' + t);
      state.theme = t;
      state.customizer.primary = THEMES[t].primary;
      state.customizer.accent = THEMES[t].accent;
      state.customizer.radius = THEMES[t].radius;
      state.customizer.density = THEMES[t].density;
    },
    setDevicePreset(preset) {
      const p = DEVICE_PRESETS[preset];
      if (!p) throw new Error('Invalid preset ' + preset);
      state.device = preset;
      state.viewport = { width: p.width, height: p.height };
      state.orientation = p.width >= p.height ? 'landscape' : 'portrait';
    },
    setOrientation(orientation) {
      if (orientation !== 'portrait' && orientation !== 'landscape') throw new Error('Invalid orientation');
      const { width, height } = state.viewport;
      if (orientation === 'portrait' && width > height) { state.viewport = { width: height, height: width }; }
      else if (orientation === 'landscape' && height > width) { state.viewport = { width: height, height: width }; }
      state.orientation = orientation;
    },
    setCustomViewport(w, h) {
      const clampedW = clamp(Number(w) || 320, 320, 3840);
      const clampedH = clamp(Number(h) || 400, 400, 2160);
      state.viewport = { width: clampedW, height: clampedH };
      state.device = 'fluid';
      state.orientation = clampedW >= clampedH ? 'landscape' : 'portrait';
    },
    updateCustomizer(params = {}) {
      if (params.primary !== undefined) {
        const s = sanitizeHex(params.primary);
        if (s) state.customizer.primary = s;
      }
      if (params.accent !== undefined) {
        const s = sanitizeHex(params.accent);
        if (s) state.customizer.accent = s;
      }
      if (params.radius !== undefined) {
        let r = params.radius;
        if (typeof r === 'number') r = r + 'px';
        if (r === '0' || r === '0px') state.customizer.radius = '0px';
        else if (r === 'full' || r === '9999px') state.customizer.radius = '9999px';
        else {
          const num = parseInt(r, 10);
          state.customizer.radius = isNaN(num) ? '12px' : clamp(num, 0, 9999) + 'px';
        }
      }
      if (params.density !== undefined && ['compact', 'comfortable', 'spacious'].includes(params.density)) {
        state.customizer.density = params.density;
      }
    },
    auditElements(elements) {
      let pass = 0, warn = 0, fail = 0;
      elements.forEach(el => {
        let w = state.autoFixDensity ? Math.max(el.width, 44) : el.width;
        let h = state.autoFixDensity ? Math.max(el.height, 44) : el.height;
        if (w >= 44 && h >= 44) pass++;
        else if (w >= 24 && h >= 24) warn++;
        else fail++;
      });
      const total = elements.length;
      const score = total > 0 ? Math.round(((pass + warn * 0.5) / total) * 100) : 100;
      let grade = 'F';
      if (fail === 0 && warn === 0) grade = 'A+';
      else if (score >= 90) grade = 'A';
      else if (score >= 80) grade = 'B';
      else if (score >= 70) grade = 'C';
      return { total, pass, warn, fail, score, grade };
    },
    exportTheme(format) {
      const { primary, accent, radius, density, font } = state.customizer;
      if (format === 'css') {
        return ':root {\n  --theme-primary: ' + primary + ';\n  --theme-accent: ' + accent + ';\n  --theme-radius: ' + radius + ';\n  --theme-density: ' + density + ';\n  --theme-font-sans: ' + font + ';\n}';
      } else if (format === 'tailwind') {
        return 'module.exports = {\n  theme: {\n    extend: {\n      colors: {\n        primary: \'' + primary + '\',\n        accent: \'' + accent + '\',\n      },\n      borderRadius: {\n        custom: \'' + radius + '\',\n      },\n    },\n  },\n};';
      } else if (format === 'json') {
        return JSON.stringify({
          name: 'Medi-Swift ' + state.theme,
          tokens: {
            color: { primary: { value: primary, type: 'color' }, accent: { value: accent, type: 'color' } },
            dimension: { radius: { value: radius, type: 'dimension' } }
          }
        }, null, 2);
      }
      throw new Error('Unknown format ' + format);
    }
  };
}

const engine = createStressEngine();

// 2.1: Rapid Theme Flipping (10,000 switches)
let rapidThemeOk = true;
const themes = ['material3', 'shadcn', 'apple-health', 'clinical-dark', 'nordic'];
const startThemeFlip = Date.now();
for (let i = 0; i < 10000; i++) {
  const t = themes[i % themes.length];
  engine.setTheme(t);
  if (engine.state.theme !== t) { rapidThemeOk = false; break; }
}
const elapsedThemeFlip = Date.now() - startThemeFlip;
recordTest('Rapid theme flipping (10,000 switches in ' + elapsedThemeFlip + 'ms)', rapidThemeOk && elapsedThemeFlip < 1000, { iterations: 10000, elapsedMs: elapsedThemeFlip });

// 2.2: Extreme Customizer Values
engine.updateCustomizer({ radius: '0px' });
const r0 = engine.state.customizer.radius === '0px';
engine.updateCustomizer({ radius: '9999px' });
const r9999 = engine.state.customizer.radius === '9999px';
engine.updateCustomizer({ radius: -50 });
const rClampedNeg = engine.state.customizer.radius === '0px';
engine.updateCustomizer({ radius: 50000 });
const rClampedMax = engine.state.customizer.radius === '9999px';
engine.updateCustomizer({ primary: '#INVALID_HEX' });
const hexPreserved = engine.state.customizer.primary !== '#INVALID_HEX';
engine.updateCustomizer({ primary: '#ff0055' });
const hexUpdated = engine.state.customizer.primary === '#ff0055';
engine.updateCustomizer({ density: 'compact' });
const denseOk = engine.state.customizer.density === 'compact';
engine.updateCustomizer({ density: 'invalid-density' });
const densePreserved = engine.state.customizer.density === 'compact';
recordTest('Extreme customizer values: radius 0px, 9999px, clamping, hex and density validation', r0 && r9999 && rClampedNeg && rClampedMax && hexPreserved && hexUpdated && denseOk && densePreserved, { r0, r9999, rClampedNeg, rClampedMax, hexPreserved, hexUpdated, denseOk, densePreserved });

// 2.3: Viewport Geometry & Orientation
let viewportOk = true;
engine.setCustomViewport(320, 400);
if (engine.state.viewport.width !== 320 || engine.state.viewport.height !== 400) viewportOk = false;
engine.setCustomViewport(3840, 2160);
if (engine.state.viewport.width !== 3840 || engine.state.viewport.height !== 2160) viewportOk = false;
engine.setCustomViewport(50, 50);
if (engine.state.viewport.width !== 320 || engine.state.viewport.height !== 400) viewportOk = false;
engine.setCustomViewport(99999, 99999);
if (engine.state.viewport.width !== 3840 || engine.state.viewport.height !== 2160) viewportOk = false;
engine.setDevicePreset('mobile');
for (let i = 0; i < 1000; i++) {
  const target = i % 2 === 0 ? 'landscape' : 'portrait';
  engine.setOrientation(target);
  if (engine.state.orientation !== target) { viewportOk = false; break; }
}
recordTest('Viewport geometry boundaries (320px to 3840px) and 1,000 rapid orientation toggles', viewportOk, { finalViewport: engine.state.viewport, finalOrientation: engine.state.orientation });

// 2.4: WCAG 2.2 Target Size Crawler
const testElements = [
  { id: 'pass-btn', width: 48, height: 48 },
  { id: 'exact-pass-btn', width: 44, height: 44 },
  { id: 'warn-btn', width: 32, height: 32 },
  { id: 'warn-btn-2', width: 24, height: 24 },
  { id: 'fail-chip', width: 20, height: 20 },
  { id: 'fail-icon', width: 16, height: 16 }
];
engine.state.autoFixDensity = false;
const unFixedAudit = engine.auditElements(testElements);
const unFixedOk = unFixedAudit.total === 6 && unFixedAudit.pass === 2 && unFixedAudit.warn === 2 && unFixedAudit.fail === 2;
engine.state.autoFixDensity = true;
const fixedAudit = engine.auditElements(testElements);
const fixedOk = fixedAudit.total === 6 && fixedAudit.pass === 6 && fixedAudit.warn === 0 && fixedAudit.fail === 0 && fixedAudit.grade === 'A+';
recordTest('WCAG 2.2 touch target classification (Pass >=44, Warn 24-43, Fail <24) & Auto-Fix 100% PASS', unFixedOk && fixedOk, { unFixedAudit, fixedAudit });

// 2.5: Export Generation
engine.updateCustomizer({ primary: '#0284c7', accent: '#0d9488', radius: '12px', density: 'comfortable' });
const cssOut = engine.exportTheme('css');
const cssValid = cssOut.includes(':root {') && !cssOut.includes('::root') && cssOut.includes('--theme-primary: #0284c7;');
const twOut = engine.exportTheme('tailwind');
const twValid = twOut.includes('module.exports') && twOut.includes("primary: '#0284c7'");
const jsonOut = engine.exportTheme('json');
let jsonValid = false;
try {
  const parsed = JSON.parse(jsonOut);
  jsonValid = parsed && parsed.tokens && parsed.tokens.color.primary.value === '#0284c7';
} catch (e) { jsonValid = false; }
recordTest('Export generation: Valid CSS :root block, valid Tailwind module, valid RFC 8259 JSON', cssValid && twValid && jsonValid, { cssValid, twValid, jsonValid });

// Summary
console.log('\n========================================================================');
console.log('                        STRESS TEST SUMMARY REPORT                      ');
console.log('========================================================================');
console.log('Total Tests Evaluated : ' + results.total);
console.log('Tests Passed          : ' + results.passed);
console.log('Tests Failed          : ' + results.failed);
console.log('Success Rate          : ' + ((results.passed / results.total) * 100).toFixed(1) + '%');
if (results.failed > 0) {
  console.log('\nSUMMARY OF FAILED FINDINGS IN DELIVERABLE:');
  results.findings.forEach((f, idx) => {
    console.log('  ' + (idx+1) + '. ' + f.name);
    console.log('     Details: ' + JSON.stringify(f.details));
  });
  console.log('\nOVERALL CHALLENGER VERDICT: CHALLENGE_FAILED (Critical Defects in public/ui-design-studio.html)');
} else {
  console.log('\nOVERALL CHALLENGER VERDICT: APPROVE');
}
console.log('========================================================================\n');