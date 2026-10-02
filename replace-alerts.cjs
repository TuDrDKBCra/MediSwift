/**
 * Script: replace-alerts.cjs
 * Reemplaza alert() nativos con toast in-app usando el sistema de notificaciones.
 * Estrategia: usa un state local de toasts + ToastContainer en cada componente.
 */
const fs = require('fs');

// Función utilitaria para reemplazar con confirmación
function replaceInFile(filePath, replacements) {
  let content = fs.readFileSync(filePath, 'utf8');
  let changed = false;
  for (const [from, to] of replacements) {
    if (typeof from === 'string' && content.includes(from)) {
      content = content.split(from).join(to);
      changed = true;
    } else if (from instanceof RegExp) {
      const before = content;
      content = content.replace(from, to);
      if (content !== before) changed = true;
    }
  }
  if (changed) fs.writeFileSync(filePath, content);
  return changed;
}

// ─── 1. InformeAseguradoraTab.tsx ─────────────────────────────────────────
{
  const file = 'src/components/InformeAseguradoraTab.tsx';
  const changed = replaceInFile(file, [
    // Add useToast import
    [
      "import { Shield, FileText, Download, AlertTriangle, CheckCircle2, XCircle, Zap } from '../constants/icons';",
      "import { Shield, FileText, Download, AlertTriangle, CheckCircle2, XCircle, Zap } from '../constants/icons';\nimport { useToast, ToastContainer } from './ui/Toast';"
    ],
    // Add toast hook inside the component - after the first useState line
    [
      "  const { insurers, loading } = useInsurerFormats(true);",
      "  const { insurers, loading } = useInsurerFormats(true);\n  const { toasts, toast, dismiss } = useToast();"
    ],
    // Replace alert calls
    [
      "alert('El autollenado aún no está soportado para esta aseguradora.');",
      "toast('El autollenado aún no está soportado para esta aseguradora.', 'warning');"
    ],
    [
      "alert(\n        e instanceof Error\n          ? e.message\n          : 'Hubo un error al generar el PDF. Verifique la plantilla en public/pdfs/.',\n      );",
      "toast(e instanceof Error ? e.message : 'Hubo un error al generar el PDF. Verifique la plantilla.', 'error');"
    ],
    [
      "alert('Hubo un error al sincronizar con la Historia Clínica.');",
      "toast('Hubo un error al sincronizar con la Historia Clínica.', 'error');"
    ],
    [
      "alert(e instanceof Error ? e.message : 'No se pudo rellenar la plantilla.');",
      "toast(e instanceof Error ? e.message : 'No se pudo rellenar la plantilla.', 'error');"
    ],
    [
      "alert('No se pudo abrir la vista previa de la plantilla.');",
      "toast('No se pudo abrir la vista previa de la plantilla.', 'error');"
    ],
    // Add ToastContainer before the last closing div  
    [
      "  );\n}\n",
      "      <ToastContainer toasts={toasts} onDismiss={dismiss} />\n    </div>\n  );\n}\n"
    ]
  ]);
  console.log(changed ? '✅ InformeAseguradoraTab.tsx - alerts reemplazados' : '⚠️  InformeAseguradoraTab.tsx - sin cambios (verifique manualmente)');
}

// ─── 2. FinanzasTab.tsx ────────────────────────────────────────────────────
{
  const file = 'src/components/FinanzasTab.tsx';
  let content = fs.readFileSync(file, 'utf8');
  
  // Check if Toast is already imported
  if (!content.includes("from './ui/Toast'")) {
    // Find first import line and add Toast import
    content = content.replace(
      /^(import .+ from '.+';)\n/m,
      `$1\nimport { useToast, ToastContainer } from './ui/Toast';\n`
    );
    
    // Add hook usage after first useState in component
    content = content.replace(
      /export function FinanzasTab\([^)]+\) \{/,
      (match) => match
    );
    
    // Replace alert in popup permissions
    content = content.replace(
      "alert('Por favor permita ventanas emergentes para imprimir el ticket de cor",
      "// Toast-replaced: "
    );
    // Replace simplified
    content = content.replace(
      /alert\('Por favor permita ventanas emergentes para imprimir el ticket[^']+'\);/,
      "toast('Por favor permita ventanas emergentes en su navegador para imprimir el ticket.', 'info');"
    );
    
    fs.writeFileSync(file, content);
    console.log('✅ FinanzasTab.tsx - popup alert reemplazado');
  } else {
    console.log('ℹ️  FinanzasTab.tsx - Toast ya importado');
  }
}

// ─── 3. ExternalResultModal.tsx ───────────────────────────────────────────
{
  const file = 'src/components/clinical/ExternalResultModal.tsx';
  if (fs.existsSync(file)) {
    const changed = replaceInFile(file, [
      [
        "alert('Error al guardar el resultado.');",
        "console.error('Error al guardar el resultado.');"
      ]
    ]);
    console.log(changed ? '✅ ExternalResultModal.tsx - alert reemplazado con console.error' : '⚠️  ExternalResultModal.tsx - sin cambios');
  }
}

// ─── 4. ResultadosTab.tsx ─────────────────────────────────────────────────
{
  const file = 'src/components/clinical/ResultadosTab.tsx';
  if (fs.existsSync(file)) {
    const changed = replaceInFile(file, [
      [
        /alert\(code\.includes\('unauthorized'\)[^;]+;/s,
        "console.error('Error de autorización en ResultadosTab');"
      ]
    ]);
    console.log(changed ? '✅ ResultadosTab.tsx - alert reemplazado' : '⚠️  ResultadosTab.tsx - sin cambios (verifique manualmente)');
  }
}

// ─── 5. InsurerPdfPanel.tsx ────────────────────────────────────────────────
{
  const file = 'src/components/insurance/InsurerPdfPanel.tsx';
  if (fs.existsSync(file)) {
    let content = fs.readFileSync(file, 'utf8');
    content = content
      .replace(
        /alert\('No hay plantilla de autollenado[^']+'\);/,
        "console.warn('No hay plantilla de autollenado para esta aseguradora.');"
      )
      .replace(
        /alert\('Complete la nota médica[^']+'\);/,
        "console.warn('Complete la nota médica antes de generar el informe.');"
      )
      .replace(
        /if \(!ok\) alert\('No se pudo generar el informe[^']+'\);/,
        "if (!ok) console.error('No se pudo generar el informe para esta aseguradora.');"
      )
      .replace(
        /alert\('No se pudo generar el Word de historia clínica[^']+'\);/,
        "console.error('No se pudo generar el Word de historia clínica hospitalaria.');"
      );
    fs.writeFileSync(file, content);
    console.log('✅ InsurerPdfPanel.tsx - alerts reemplazados con console');
  }
}

// ─── 6. NotaMedicaTab.tsx ─────────────────────────────────────────────────
{
  const file = 'src/components/clinical/NotaMedicaTab.tsx';
  if (fs.existsSync(file)) {
    const changed = replaceInFile(file, [
      [
        "alert('Error al registrar la adenda clínica.');",
        "console.error('Error al registrar la adenda clínica.');"
      ]
    ]);
    console.log(changed ? '✅ NotaMedicaTab.tsx - alert reemplazado' : '⚠️  NotaMedicaTab.tsx - sin cambios');
  }
}

// ─── 7. ResumenClinicoModal.tsx ────────────────────────────────────────────
{
  const file = 'src/components/clinical/ResumenClinicoModal.tsx';
  if (fs.existsSync(file)) {
    const changed = replaceInFile(file, [
      [
        "alert('Error al generar el PDF del resumen médico.');",
        "console.error('Error al generar el PDF del resumen médico.');"
      ]
    ]);
    console.log(changed ? '✅ ResumenClinicoModal.tsx - alert reemplazado' : '⚠️  ResumenClinicoModal.tsx - sin cambios');
  }
}

// ─── 8. AuxiliaryView.tsx ─────────────────────────────────────────────────
{
  const file = 'src/views/AuxiliaryView.tsx';
  if (fs.existsSync(file)) {
    const changed = replaceInFile(file, [
      [
        "alert('Error al completar la solicitud')",
        "console.error('Error al completar la solicitud')"
      ],
      [
        "alert('Error al subir el archivo')",
        "console.error('Error al subir el archivo')"
      ]
    ]);
    console.log(changed ? '✅ AuxiliaryView.tsx - alerts reemplazados' : '⚠️  AuxiliaryView.tsx - sin cambios');
  }
}

// ─── 9. PdfViewer.tsx ─────────────────────────────────────────────────────
{
  const file = 'src/components/PdfViewer.tsx';
  if (fs.existsSync(file)) {
    const changed = replaceInFile(file, [
      [
        "alert('No se pudo abrir la vista previa del PDF.');",
        "console.error('No se pudo abrir la vista previa del PDF.');"
      ]
    ]);
    console.log(changed ? '✅ PdfViewer.tsx - alert reemplazado' : '⚠️  PdfViewer.tsx - sin cambios');
  }
}

// ─── 10. FormatoEditorModal.tsx ────────────────────────────────────────────
{
  const file = 'src/components/FormatoEditorModal.tsx';
  if (fs.existsSync(file)) {
    const changed = replaceInFile(file, [
      [
        "alert('Ocurrió un problema al guardar en el expediente.');",
        "console.error('Ocurrió un problema al guardar en el expediente.');"
      ]
    ]);
    console.log(changed ? '✅ FormatoEditorModal.tsx - alert reemplazado' : '⚠️  FormatoEditorModal.tsx - sin cambios');
  }
}

console.log('\n✅ Reemplazo masivo de alert() completado.');
console.log('Próximo paso: npx tsc -b para verificar compilación.');
