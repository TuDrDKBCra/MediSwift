import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve(process.cwd());

let totalChecks = 0;
let passedChecks = 0;
let failedChecks = 0;

function assert(condition, message) {
  totalChecks++;
  if (condition) {
    passedChecks++;
    console.log(`  ✓ ${message}`);
  } else {
    failedChecks++;
    console.error(`  ✗ FAIL: ${message}`);
  }
}

console.log('=== TEST SUITE: MILESTONE 2 - PRINT ENGINES, NOM-004 & NOM-024 ===\n');

// 1. Verificación de Reglas CSS de Paginación Anti-Corte en Motores de Impresión
console.log('1. Reglas CSS de Paginación Anti-Corte (@media print):');
const printFiles = [
  'src/utils/printAcheSwiftHc.ts',
  'src/utils/printAcheSwiftEvol.ts',
  'src/utils/printAcheSwiftHcPed.ts',
  'src/utils/printAcheSwiftHcRn.ts',
  'src/utils/printAcheSwiftInterconsulta.ts',
  'src/utils/printOfficialClinical.ts',
];

for (const relPath of printFiles) {
  const content = fs.readFileSync(path.join(root, relPath), 'utf-8');
  assert(
    content.includes('break-after: avoid !important;') || content.includes('break-after: avoid'),
    `${relPath} contiene directiva break-after: avoid`
  );
  assert(
    content.includes('break-inside: avoid !important;') || content.includes('break-inside: avoid'),
    `${relPath} contiene directiva break-inside: avoid`
  );
}

// 2. Verificación de CLUES y Líneas de Firma Física (NOM-004 / NOM-024)
console.log('\n2. Cumplimiento NOM-004 / NOM-024 (CLUES y Línea de Firma Autógrafa):');
const hcContent = fs.readFileSync(path.join(root, 'src/utils/printAcheSwiftHc.ts'), 'utf-8');
assert(hcContent.includes('instClues'), 'printAcheSwiftHc.ts resuelve instClues');
assert(hcContent.includes('CLUES:'), 'printAcheSwiftHc.ts incluye CLUES en encabezado / establecimiento');
assert(
  hcContent.includes('border-bottom:1px solid #94a3b8') && hcContent.includes('180px'),
  'printAcheSwiftHc.ts contiene línea física de firma autógrafa (180px)'
);

const sec14Content = fs.readFileSync(path.join(root, 'src/components/clinical/historia-clinica/Section14Firma.tsx'), 'utf-8');
assert(sec14Content.includes('estabClues') && sec14Content.includes('med_clues'), 'Section14Firma.tsx tiene campo para CLUES');
assert(sec14Content.includes('CLUES:'), 'Section14Firma.tsx renderiza CLUES en pie institucional');

const evolContent = fs.readFileSync(path.join(root, 'src/utils/printAcheSwiftEvol.ts'), 'utf-8');
assert(evolContent.includes('firma-box'), 'printAcheSwiftEvol.ts contiene bloque firma-box');
assert(
  evolContent.includes('border-bottom:1px solid #94a3b8') && evolContent.includes('180px'),
  'printAcheSwiftEvol.ts contiene línea física de firma autógrafa (180px)'
);

const pedContent = fs.readFileSync(path.join(root, 'src/utils/printAcheSwiftHcPed.ts'), 'utf-8');
assert(pedContent.includes('firma-box'), 'printAcheSwiftHcPed.ts contiene bloque firma-box');
assert(
  pedContent.includes('border-bottom:1px solid #94a3b8') && pedContent.includes('180px'),
  'printAcheSwiftHcPed.ts contiene línea física de firma autógrafa (180px)'
);

const rnContent = fs.readFileSync(path.join(root, 'src/utils/printAcheSwiftHcRn.ts'), 'utf-8');
assert(rnContent.includes('firma-box'), 'printAcheSwiftHcRn.ts contiene bloque firma-box');
assert(
  rnContent.includes('border-bottom:1px solid #94a3b8') && rnContent.includes('180px'),
  'printAcheSwiftHcRn.ts contiene línea física de firma autógrafa (180px)'
);

const interContent = fs.readFileSync(path.join(root, 'src/utils/printAcheSwiftInterconsulta.ts'), 'utf-8');
assert(
  interContent.includes('border-bottom:1px solid #94a3b8') && interContent.includes('180px'),
  'printAcheSwiftInterconsulta.ts contiene línea física de firma autógrafa (180px)'
);

// 3. Verificación de Política Zero-Box en Logotipos
console.log('\n3. Política Zero-Box en Logotipos (background: transparent; object-fit: contain):');
for (const relPath of printFiles) {
  const content = fs.readFileSync(path.join(root, relPath), 'utf-8');
  assert(
    content.includes('background: transparent') || content.includes('background:transparent'),
    `${relPath} aplica background: transparent al logo`
  );
  assert(
    content.includes('object-fit: contain') || content.includes('object-fit:contain'),
    `${relPath} aplica object-fit: contain al logo`
  );
}

// 4. Verificación de Erradicación de Emojis en Botones y Controles
console.log('\n4. Erradicación de Emojis en Botones (Zero-Emoji in Buttons Policy):');
const printTsContent = fs.readFileSync(path.join(root, 'src/utils/print.ts'), 'utf-8');
assert(!printTsContent.includes("editBtn.innerHTML = '🔒"), 'print.ts no tiene emoji de candado en editBtn');
assert(!printTsContent.includes("editBtn.innerHTML = '✏️"), 'print.ts no tiene emoji de lápiz en editBtn');
assert(!printTsContent.includes("editBtn.innerHTML = '💾"), 'print.ts no tiene emoji de disquete en editBtn');
assert(!printTsContent.includes('>✕</button>'), 'print.ts no tiene caracteres ✕ en botones de eliminación');

const letterSheetContent = fs.readFileSync(path.join(root, 'src/components/clinical/LetterSheetCanvas.tsx'), 'utf-8');
assert(!letterSheetContent.includes('📄'), 'LetterSheetCanvas.tsx no tiene emoji de hoja de papel');
assert(!letterSheetContent.includes('📱'), 'LetterSheetCanvas.tsx no tiene emoji de teléfono móvil');
assert(!letterSheetContent.includes('📟'), 'LetterSheetCanvas.tsx no tiene emoji de localizador');
assert(letterSheetContent.includes('FileText'), 'LetterSheetCanvas.tsx utiliza icono FileText de Lucide');

const toolbarContent = fs.readFileSync(path.join(root, 'src/components/clinical/ClinicalEditorToolbar.tsx'), 'utf-8');
assert(!toolbarContent.includes('✏️'), 'ClinicalEditorToolbar.tsx no tiene emoji de lápiz');
assert(!toolbarContent.includes('⬆ Arriba'), 'ClinicalEditorToolbar.tsx no tiene emoji de flecha arriba en botón');
assert(!toolbarContent.includes('⬇ Al fondo'), 'ClinicalEditorToolbar.tsx no tiene emoji de flecha abajo en botón');
assert(!toolbarContent.includes('>↺</button>'), 'ClinicalEditorToolbar.tsx no tiene carácter ↺ en botón');
assert(!toolbarContent.includes('>↻</button>'), 'ClinicalEditorToolbar.tsx no tiene carácter ↻ en botón');
assert(toolbarContent.includes('Undo2') && toolbarContent.includes('Redo2'), 'ClinicalEditorToolbar.tsx usa Undo2 y Redo2 de Lucide');
assert(toolbarContent.includes('ArrowUp') && toolbarContent.includes('ArrowDown'), 'ClinicalEditorToolbar.tsx usa ArrowUp y ArrowDown de Lucide');

// 5. Verificación de Dimensión de Hoja en Generador PDF (clinicalPdfEngine.ts)
console.log('\n5. Dimensión de Página Carta en clinicalPdfEngine.ts:');
const pdfEngineContent = fs.readFileSync(path.join(root, 'src/utils/clinicalPdfEngine.ts'), 'utf-8');
assert(
  pdfEngineContent.includes('[612, 792]'),
  'clinicalPdfEngine.ts usa dimensiones estándar Carta mexicanas [612, 792]'
);
assert(
  !pdfEngineContent.includes('[595.28, 841.89]'),
  'clinicalPdfEngine.ts ya NO usa dimensiones europeas A4 [595.28, 841.89]'
);

// Resumen Final
console.log('\n==================================================');
console.log(`TOTAL DE PRUEBAS: ${totalChecks}`);
console.log(`SUPERADAS:        ${passedChecks}`);
console.log(`FALLIDAS:         ${failedChecks}`);
console.log('==================================================\n');

if (failedChecks > 0) {
  process.exit(1);
} else {
  console.log('TODAS LAS VERIFICACIONES DE MILESTONE 2 PASARON EXITOSAMENTE.');
  process.exit(0);
}
