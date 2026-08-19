/**
 * Genera el set completo de iconos PWA desde icons/icon.svg
 * Uso: node scripts/generate-icons.js
 */
const { chromium } = require('playwright-core');
const fs = require('fs');
const path = require('path');

const root = path.resolve(__dirname, '..');
const iconsDir = path.join(root, 'icons');
const svgPath = path.join(iconsDir, 'icon.svg');
const sizes = [16, 32, 48, 72, 96, 128, 144, 152, 180, 192, 256, 384, 512];

const chromeCandidates = [
  process.env.CHROME_PATH,
  'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
  process.env.LOCALAPPDATA && path.join(process.env.LOCALAPPDATA, 'Google\\Chrome\\Application\\chrome.exe')
].filter(Boolean);

async function findChrome() {
  for (const p of chromeCandidates) {
    if (p && fs.existsSync(p)) return p;
  }
  return null;
}

async function main() {
  if (!fs.existsSync(svgPath)) throw new Error('No existe icons/icon.svg');
  let svg = fs.readFileSync(svgPath, 'utf8');
  // Quitar width/height fijos previos si los hubiera en el root
  svg = svg.replace(/<svg([^>]*)>/, (m, attrs) => {
    let a = attrs
      .replace(/\s+width="[^"]*"/g, '')
      .replace(/\s+height="[^"]*"/g, '');
    return `<svg${a} width="512" height="512">`;
  });

  const chrome = await findChrome();
  const browser = await chromium.launch({
    headless: true,
    executablePath: chrome || undefined
  });

  for (const s of sizes) {
    const page = await browser.newPage({
      viewport: { width: s, height: s },
      deviceScaleFactor: 1
    });
    const scaled = svg
      .replace(/width="512"/, `width="${s}"`)
      .replace(/height="512"/, `height="${s}"`);
    await page.setContent(
      `<!doctype html><html><head><style>
        html,body{margin:0;padding:0;width:${s}px;height:${s}px;overflow:hidden;background:transparent}
        svg{display:block;width:${s}px;height:${s}px}
      </style></head><body>${scaled}</body></html>`,
      { waitUntil: 'load' }
    );
    await page.locator('svg').screenshot({
      path: path.join(iconsDir, `icon-${s}.png`),
      omitBackground: false
    });
    await page.close();
    console.log('icon-' + s + '.png');
  }

  // Maskable: icono centrado en ~80% del canvas (zona segura Android)
  for (const s of [192, 512]) {
    const page = await browser.newPage({
      viewport: { width: s, height: s },
      deviceScaleFactor: 1
    });
    const inner = Math.round(s * 0.78);
    const pad = Math.round((s - inner) / 2);
    const scaled = svg
      .replace(/width="512"/, `width="${inner}"`)
      .replace(/height="512"/, `height="${inner}"`);
    await page.setContent(
      `<!doctype html><html><head><style>
        html,body{margin:0;padding:0;width:${s}px;height:${s}px;overflow:hidden;background:#0B1F3A}
        .wrap{padding:${pad}px;box-sizing:border-box;width:${s}px;height:${s}px}
        svg{display:block;width:${inner}px;height:${inner}px;border-radius:${Math.round(inner * 0.21)}px}
      </style></head><body><div class="wrap">${scaled}</div></body></html>`,
      { waitUntil: 'load' }
    );
    await page.screenshot({
      path: path.join(iconsDir, `icon-${s}-maskable.png`),
      omitBackground: false
    });
    await page.close();
    console.log(`icon-${s}-maskable.png`);
  }

  await browser.close();

  // Favicon raíz
  fs.copyFileSync(path.join(iconsDir, 'icon-32.png'), path.join(root, 'favicon.png'));
  // Copia también a favicon.ico no: usamos png. Asegurar shortcut
  console.log('favicon.png OK');
  console.log('DONE');
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
