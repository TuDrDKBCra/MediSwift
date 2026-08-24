const fs = require('fs');
const path = require('path');

const css = fs.readFileSync('scripts/studio.css', 'utf8');
const dom = fs.readFileSync('scripts/studio_dom.html', 'utf8');
const js = fs.readFileSync('scripts/studio_engine.js', 'utf8');

const head = `!<!DOCTYPE html>
<html lang="es">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Medi-Swift HIS · Standalone UIFW Design Studio</title>
  <meta name="description" content="Standalone Interactive UI Design Studio, Theme Engine, Device Simulator, and WCAG 2.2 Accessibility Target Audit Bench for Medi-Swift HIS-">
  <style>` + css + `
  </style>
</head>
<body>` + dom + `
  <script>` + js + `
  </script>
</body>
</html>`;

const outPath = path.join(__dirname, '..', 'public', 'ui-design-studio.html');
fs.writeFileSync(outPath, head, 'utf8');
console.log('Successfully wrote: ', outPath, 'Size: ', head.length, 'bytes');
