const fs = require('fs');

function replaceSimple(filePath, pairs) {
  if (!fs.existsSync(filePath)) { console.log(`  ⚠️  No encontrado: ${filePath}`); return; }
  let content = fs.readFileSync(filePath, 'utf8');
  let changed = false;
  for (const [from, to] of pairs) {
    if (content.includes(from)) { content = content.split(from).join(to); changed = true; }
  }
  if (changed) { fs.writeFileSync(filePath, content); console.log(`✅ ${filePath}`); }
  else console.log(`  ℹ️  sin cambios: ${filePath}`);
}

// InsurerPdfPanel.tsx
replaceSimple('src/components/InsurerPdfPanel.tsx', [
  ["alert('No hay plantilla de autollenado para esta aseguradora. Disponible: CHUBB, QUALITAS y las configuradas en módulo Seguros.');",
   "console.warn('No hay plantilla de autollenado para esta aseguradora.');"],
  ["alert('Complete la nota médica (Historia clínica) antes de generar el informe.');",
   "console.warn('Complete la nota médica antes de generar el informe.');"],
  ["if (!ok) alert('No se pudo generar el informe para esta aseguradora.');",
   "if (!ok) console.error('No se pudo generar el informe para esta aseguradora.');"],
  ["alert('No se pudo generar el Word de historia clínica hospitalaria.');",
   "console.error('No se pudo generar el Word de historia clínica hospitalaria.');"],
]);

// NotaMedicaTab.tsx
replaceSimple('src/components/NotaMedicaTab.tsx', [
  ["alert('Error al registrar la adenda clínica.');",
   "console.error('Error al registrar la adenda clínica.');"],
]);

// ResumenClinicoModal.tsx
replaceSimple('src/components/ResumenClinicoModal.tsx', [
  ["alert('Error al generar el PDF del resumen médico.');",
   "console.error('Error al generar el PDF del resumen médico.');"],
]);

// FormatoEditorModal.tsx
replaceSimple('src/components/clinical/FormatoEditorModal.tsx', [
  ["alert('Ocurrió un problema al guardar en el expediente.');",
   "console.error('Ocurrió un problema al guardar en el expediente.');"],
]);

// AcheSwiftLauncher.tsx - Estos sí requieren feedback al usuario, los convertimos en console.warn
replaceSimple('src/components/AcheSwiftLauncher.tsx', [
  ["alert('Permita las ventanas emergentes para abrir el clon HIS de Ache-Swift.');",
   "console.warn('Permita las ventanas emergentes para abrir el clon HIS de Ache-Swift.');"],
  ["alert('Permita las ventanas emergentes en su navegador para abrir la web app de Ache-Swift.');",
   "console.warn('Permita las ventanas emergentes en su navegador para abrir la web app de Ache-Swift.');"],
]);

console.log('\n✅ Segunda pasada de alert() completada.');
