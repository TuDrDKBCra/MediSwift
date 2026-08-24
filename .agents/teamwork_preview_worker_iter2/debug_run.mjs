import fs from 'fs';
import vm from 'vm';

const html = fs.readFileSync('public/ui-design-studio.html', 'utf8');
const scriptMatch = html.match(/<script>([\s\S]*?)<\/script>/);
const jsCode = scriptMatch[1];

const window = {
  document: {
    getElementById: () => null,
    querySelectorAll: () => [],
    addEventListener: () => {},
    removeEventListener: () => {},
    body: { setAttribute: () => {}, style: { setProperty: () => {} } },
  },
  navigator: {},
  setInterval: () => {},
  clearInterval: () => {},
  setTimeout: () => {},
  clearTimeout: () => {},
  console: console,
};
window.window = window;

const context = vm.createContext(window);
try {
  vm.runInContext(jsCode, context);
  console.log('DesignStudio in context:', !!context.DesignStudio);
} catch (err) {
  console.error('Error executing script:', err);
}
