import fs from 'fs';
import path from 'path';

const css = fs.readFileSync(path.join('scripts', 'studio.css'), 'utf8');
const dom = fs.readFileSync(path.join('scripts', 'studio_dom.html'), 'utf8');
const js = fs.readFileSync(path.join('scripts', 'studio_engine.js'), 'utf8');

const fullHtml = `<!DOCTYPE html>
<html lang="es">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Medi-Swift — UI Design Studio & Device Simulator</title>
  <style>
${css}
  </style>
</head>
<body class="studio-body">
${dom}
  <script>
${js}
  </script>
</body>
</html>`;

fs.writeFileSync(path.join('public', 'ui-design-studio.html'), fullHtml, 'utf8');
console.log('Successfully created public/ui-design-studio.html with size:', fullHtml.length, 'bytes');
