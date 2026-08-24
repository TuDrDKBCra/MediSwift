import fs from 'fs';

const html = fs.readFileSync('public/ui-design-studio.html', 'utf8');
const scriptMatch = html.match(/<script>([\s\S]*?)<\/script>/);
const jsCode = scriptMatch[1];

// Let's execute the script in a safe VM sandbox and inspect the actual DesignStudio object
import vm from 'node:vm';

const mockWindow = {};
const mockDoc = {
  documentElement: { style: { setProperty: () => {} }, setAttribute: () => {} },
  body: { style: { setProperty: () => {} }, classList: { add: () => {}, remove: () => {}, toggle: () => {} } },
  getElementById: (id) => ({
    id,
    style: { setProperty: () => {} },
    classList: { add: () => {}, remove: () => {}, toggle: () => {} },
    addEventListener: () => {},
    getBoundingClientRect: () => ({ top: 0, left: 0, right: 100, bottom: 44, width: 100, height: 44 }),
    setAttribute: () => {},
    getAttribute: () => null,
    appendChild: () => {},
    querySelector: () => null,
    querySelectorAll: () => []
  }),
  querySelector: () => null,
  querySelectorAll: () => [],
  addEventListener: () => {},
  createElement: (tag) => ({
    tagName: tag.toUpperCase(),
    style: { setProperty: () => {} },
    classList: { add: () => {}, remove: () => {}, toggle: () => {} },
    addEventListener: () => {},
    getBoundingClientRect: () => ({ top: 0, left: 0, right: 100, bottom: 44, width: 100, height: 44 }),
    setAttribute: () => {},
    getAttribute: () => null,
    appendChild: () => {}
  }),
  execCommand: () => true
};

const sandbox = {
  window: mockWindow,
  document: mockDoc,
  console: console,
  setTimeout: () => 1,
  setInterval: () => 1,
  clearTimeout: () => {},
  clearInterval: () => {},
  AudioContext: class { createOscillator() { return { type: '', frequency: { setValueAtTime: () => {}, exponentialRampToValueAtTime: () => {} }, connect: () => {}, start: () => {}, stop: () => {} }; } createGain() { return { gain: { setValueAtTime: () => {}, exponentialRampToValueAtTime: () => {}, linearRampToValueAtTime: () => {} }, connect: () => {} }; } resume() {} },
  webkitAudioContext: class {},
  navigator: { clipboard: { writeText: async () => {} } },
  Blob: class {},
  URL: { createObjectURL: () => 'blob:mock', revokeObjectURL: () => {} }
};
sandbox.globalThis = sandbox;
sandbox.window = sandbox;

const context = vm.createContext(sandbox);
vm.runInContext(jsCode, context);

const ds = sandbox.window.DesignStudio || sandbox.DesignStudio;

console.log('=== DESIGNSTUDIO OBJECT METHODS & PROPERTIES ===');
console.log('Type of DesignStudio:', typeof ds);
if (ds) {
  const keys = Object.keys(ds);
  console.log(`Total Keys: ${keys.length}`);
  const methods = keys.filter(k => typeof ds[k] === 'function');
  const properties = keys.filter(k => typeof ds[k] !== 'function');
  console.log(`Methods (${methods.length}):`, methods);
  console.log(`Properties (${properties.length}):`, properties);
}
