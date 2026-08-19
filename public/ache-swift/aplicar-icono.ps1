# Aplica una opción de ícono al set PWA de Ache-Swift
# Uso:  .\aplicar-icono.ps1 -Opcion H
# Letras: A..R

param(
  [Parameter(Mandatory = $true)]
  [ValidateSet('A','B','C','D','E','F','G','H','I','J','K','L','M','N','O','P','Q','R','S','S2','S3')]
  [string]$Opcion
)

$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $MyInvocation.MyCommand.Path
$optDir = Join-Path $root 'icons\options'
$iconsDir = Join-Path $root 'icons'

$map = @{
  'A' = 'opcion-A-hc-azul.jpg'
  'B' = 'opcion-B-cruz-esmeralda.jpg'
  'C' = 'opcion-C-escudo-estetoscopio.jpg'
  'D' = 'opcion-D-monograma-AS.jpg'
  'E' = 'opcion-E-clipboard.jpg'
  'F' = 'opcion-F-cruz-vector.svg'
  'G' = 'opcion-G-expediente-pulso.svg'
  'H' = 'opcion-H-cruz-teal.svg'
  'I' = 'opcion-I-sello-expediente.jpg'
  'J' = 'opcion-J-caduceo.jpg'
  'K' = 'opcion-K-cruz-coral.jpg'
  'L' = 'opcion-L-carpeta-clinica.jpg'
  'M' = 'opcion-M-cruz-blanca.jpg'
  'N' = 'opcion-N-ecg-corazon.jpg'
  'O' = 'opcion-O-carpeta-cruz.svg'
  'P' = 'opcion-P-cruz-azul-punto.svg'
  'Q' = 'opcion-Q-pulso-oscuro.svg'
  'R' = 'opcion-R-letras-HC.svg'
  'S' = 'opcion-S-esculapio-artdeco.jpg'
  'S2' = 'opcion-S2-esculapio-anillo.jpg'
  'S3' = 'opcion-S3-esculapio-clasico.jpg'
}

$key = $Opcion.ToUpper()
$src = Join-Path $optDir $map[$key]
if (-not (Test-Path $src)) { throw "No existe: $src" }

Write-Host "Aplicando opción $key → $src"

$raster = @'
const { chromium } = require("playwright-core");
const fs = require("fs");
const path = require("path");
const src = process.argv[2];
const iconsDir = process.argv[3];
const root = process.argv[4];
const sizes = [16,32,48,72,96,128,144,152,180,192,256,384,512];
const isSvg = src.toLowerCase().endsWith(".svg");

(async () => {
  const browser = await chromium.launch({
    headless: true,
    executablePath: "C:\\\\Program Files\\\\Google\\\\Chrome\\\\Application\\\\chrome.exe"
  });
  for (const s of sizes) {
    const page = await browser.newPage({ viewport: { width: s, height: s } });
    if (isSvg) {
      let svg = fs.readFileSync(src, "utf8");
      svg = svg.replace("<svg", `<svg width="${s}" height="${s}"`);
      await page.setContent(`<!doctype html><html><body style="margin:0">${svg}</body></html>`);
      await page.locator("svg").screenshot({ path: path.join(iconsDir, `icon-${s}.png`) });
    } else {
      const b64 = fs.readFileSync(src).toString("base64");
      const mime = src.toLowerCase().endsWith(".png") ? "image/png" : "image/jpeg";
      await page.setContent(
        `<!doctype html><html><body style="margin:0;background:#0f172a">` +
        `<img id="i" src="data:${mime};base64,${b64}" style="width:${s}px;height:${s}px;object-fit:cover;display:block"/>` +
        `</body></html>`
      );
      await page.locator("#i").screenshot({ path: path.join(iconsDir, `icon-${s}.png`) });
    }
    await page.close();
    console.log("icon-" + s + ".png");
  }
  await browser.close();
  fs.copyFileSync(path.join(iconsDir, "icon-32.png"), path.join(root, "favicon.png"));
  fs.copyFileSync(path.join(iconsDir, "icon-192.png"), path.join(iconsDir, "icon-192-maskable.png"));
  fs.copyFileSync(path.join(iconsDir, "icon-512.png"), path.join(iconsDir, "icon-512-maskable.png"));
  console.log("OK");
})().catch((e) => { console.error(e); process.exit(1); });
'@

$tmp = Join-Path $env:TEMP 'ache_apply_icon.js'
Set-Content -Path $tmp -Value $raster -Encoding UTF8
node $tmp $src $iconsDir $root
if ($LASTEXITCODE -ne 0) { throw 'Falló la generación de PNG' }

$sw = Join-Path $root 'sw.js'
$swTxt = Get-Content $sw -Raw
$swTxt = $swTxt -replace 'ache-swift-v\d+', ('ache-swift-v' + [DateTimeOffset]::UtcNow.ToUnixTimeSeconds())
Set-Content $sw $swTxt -Encoding UTF8

Write-Host ""
Write-Host "Listo. Ícono $key aplicado."
Write-Host "Para producción: npx firebase-tools deploy --only hosting --project ache-swift"
