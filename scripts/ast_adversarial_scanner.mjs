import fs from 'fs';
import path from 'path';
import ts from 'typescript';

// ==========================================
// 1. CANARY SELF-TEST
// ==========================================
console.log('=== STEP 1: Running Canary Self-Test ===');

const CANARY_SNIPPET = `
import React from 'react';
export function DummyComponent() {
  const badObj = { label: 'Etiqueta NOM 004' };
  alert('Alerta apego a la nom');
  return (
    <div title="NOM-024 Tooltip" aria-label="NOM_004">
      <span className="p-2">Norma Oficial Mexicana 004</span>
      <p>Texto con NÓM 024 con acento</p>
      <input placeholder="NOM   004 con espacios" />
      <div>{badObj.label}</div>
    </div>
  );
}
`;

const ADVERSARIAL_REGEX = /(?:n[oóò]m[\s\-_.:/]*(?:0*4\b|0*24\b)|n\.o\.m\.?[\s\-_.:/]*(?:0*4\b|0*24\b)|norma[\s\-_]+oficial|apego\s+(?:a\s+)?(?:la\s+)?n[oóò]m|004-ssa3|024-ssa3)/i;

function runDetectionOnSource(fileName, code) {
  const findings = [];
  const sourceFile = ts.createSourceFile(
    fileName,
    code,
    ts.ScriptTarget.Latest,
    true,
    fileName.endsWith('.tsx') ? ts.ScriptKind.TSX : ts.ScriptKind.TS
  );

  function checkString(text, node, type, details = '') {
    if (!text) return;
    if (ADVERSARIAL_REGEX.test(text)) {
      const { line, character } = sourceFile.getLineAndCharacterOfPosition(node.getStart(sourceFile));
      findings.push({
        type,
        line: line + 1,
        col: character + 1,
        text: text.trim(),
        details
      });
    }
  }

  function visit(node) {
    // JSX Text
    if (ts.isJsxText(node)) {
      const text = node.getText(sourceFile).trim();
      if (text) checkString(text, node, 'JSX_TEXT');
    }

    // JSX Attribute
    if (ts.isJsxAttribute(node)) {
      const attrName = node.name.getText(sourceFile);
      if (node.initializer) {
        if (ts.isStringLiteral(node.initializer)) {
          checkString(node.initializer.text, node.initializer, 'JSX_ATTRIBUTE', attrName);
        } else if (ts.isJsxExpression(node.initializer) && node.initializer.expression) {
          if (ts.isStringLiteral(node.initializer.expression)) {
            checkString(node.initializer.expression.text, node.initializer.expression, 'JSX_ATTRIBUTE_EXPR', attrName);
          } else if (ts.isNoSubstitutionTemplateLiteral(node.initializer.expression)) {
            checkString(node.initializer.expression.text, node.initializer.expression, 'JSX_ATTRIBUTE_TEMPLATE', attrName);
          }
        }
      }
    }

    // Call expressions (alert, toast, drawText, etc.)
    if (ts.isCallExpression(node)) {
      const callText = node.expression.getText(sourceFile);
      node.arguments.forEach((arg, idx) => {
        if (ts.isStringLiteral(arg)) {
          checkString(arg.text, arg, 'CALL_ARG', `${callText} [arg ${idx}]`);
        } else if (ts.isNoSubstitutionTemplateLiteral(arg)) {
          checkString(arg.text, arg, 'CALL_ARG_TEMPLATE', `${callText} [arg ${idx}]`);
        } else if (ts.isTemplateExpression(arg)) {
          const raw = arg.getText(sourceFile);
          checkString(raw, arg, 'CALL_ARG_TEMPLATE_EXPR', `${callText} [arg ${idx}]`);
        }
      });
    }

    // Object properties (label, title, badge, subtitle, hint, description, etc.)
    if (ts.isPropertyAssignment(node)) {
      const propName = node.name.getText(sourceFile);
      if (['label', 'title', 'badge', 'subtitle', 'placeholder', 'description', 'hint', 'tooltip', 'header', 'name'].includes(propName)) {
        if (ts.isStringLiteral(node.initializer)) {
          checkString(node.initializer.text, node.initializer, 'UI_OBJECT_PROPERTY', propName);
        } else if (ts.isNoSubstitutionTemplateLiteral(node.initializer)) {
          checkString(node.initializer.text, node.initializer, 'UI_OBJECT_PROPERTY_TEMPLATE', propName);
        }
      }
    }

    // Template literals anywhere
    if (ts.isNoSubstitutionTemplateLiteral(node)) {
      // Ignore imports / require
      const parent = node.parent;
      if (!ts.isImportDeclaration(parent)) {
        checkString(node.text, node, 'TEMPLATE_LITERAL');
      }
    }

    ts.forEachChild(node, visit);
  }

  visit(sourceFile);
  return findings;
}

const canaryResults = runDetectionOnSource('canary.tsx', CANARY_SNIPPET);
console.log(`Canary detected ${canaryResults.length} violations:`);
canaryResults.forEach(r => console.log(`  - [${r.type}] line ${r.line} (${r.details}): "${r.text}"`));

if (canaryResults.length < 6) {
  console.error('ERROR: Canary self-test failed to detect expected violations!');
  process.exit(1);
} else {
  console.log('✓ Canary self-test PASSED (all synthetic variations detected)\n');
}

// ==========================================
// 2. SCANNING CODEBASE
// ==========================================
console.log('=== STEP 2: Scanning Codebase ===');

function walkDir(dir, filterExt = ['.tsx', '.ts']) {
  let files = [];
  if (!fs.existsSync(dir)) return files;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      files = files.concat(walkDir(full, filterExt));
    } else if (filterExt.includes(path.extname(entry.name))) {
      files.push(full);
    }
  }
  return files;
}

const TARGET_DIRECTORIES = [
  'src/components',
  'src/views',
  'src/constants',
  'src/utils',
  'src/services',
  'src/hooks',
  'src/context'
];

let totalScanned = 0;
const allFindings = [];

for (const targetDir of TARGET_DIRECTORIES) {
  const absDir = path.resolve(targetDir);
  const files = walkDir(absDir);
  console.log(`Scanning ${files.length} files in ${targetDir}...`);
  for (const file of files) {
    totalScanned++;
    const code = fs.readFileSync(file, 'utf8');
    const relFile = path.relative(process.cwd(), file).replace(/\\/g, '/');
    const findings = runDetectionOnSource(relFile, code);
    for (const f of findings) {
      allFindings.push({ file: relFile, ...f });
    }
  }
}

// Also check index.html and public/**/*.html
const htmlFiles = ['index.html', ...walkDir(path.resolve('public'), ['.html'])];
for (const hf of htmlFiles) {
  totalScanned++;
  const code = fs.readFileSync(hf, 'utf8');
  const relFile = path.relative(process.cwd(), hf).replace(/\\/g, '/');
  const lines = code.split(/\r?\n/);
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (ADVERSARIAL_REGEX.test(line)) {
      // ignore comments if purely html comment
      const trimmed = line.trim();
      if (trimmed.startsWith('<!--') && trimmed.endsWith('-->')) continue;
      allFindings.push({
        file: relFile,
        type: 'HTML_LINE',
        line: i + 1,
        col: 1,
        text: trimmed,
        details: 'HTML markup'
      });
    }
  }
}

console.log(`\n=== SCAN RESULTS ===`);
console.log(`Total files audited: ${totalScanned}`);
console.log(`Total user-visible violations found: ${allFindings.length}`);

if (allFindings.length > 0) {
  console.log('\nVIOLATIONS FOUND:');
  for (const f of allFindings) {
    console.log(`❌ ${f.file}:${f.line}:${f.col} [${f.type}] (${f.details})`);
    console.log(`   "${f.text}"`);
  }
} else {
  console.log('✅ ZERO user-visible mentions of NOM 004/024 or related phrases found!');
}
