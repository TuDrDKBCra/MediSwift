import fs from 'fs';
import path from 'path';

const SRC_DIR = path.resolve('src');

// Adversarial regex patterns
const ADVERSARIAL_PATTERNS = [
  { name: 'NOM_004_VARIANTS', regex: /\bN[OÓÒ]M[\s\-_.:/]*0*4\b/i },
  { name: 'NOM_024_VARIANTS', regex: /\bN[OÓÒ]M[\s\-_.:/]*0*24\b/i },
  { name: 'NOM_DOT_ACRONYM_004', regex: /N\.O\.M\.?[\s\-_.:/]*0*4/i },
  { name: 'NOM_DOT_ACRONYM_024', regex: /N\.O\.M\.?[\s\-_.:/]*0*24/i },
  { name: 'NORMA_OFICIAL_004', regex: /norma[\s\-_]+oficial[\s\-_]*(?:mexicana[\s\-_]*)?0*4/i },
  { name: 'NORMA_OFICIAL_024', regex: /norma[\s\-_]+oficial[\s\-_]*(?:mexicana[\s\-_]*)?0*24/i },
  { name: 'NORMA_OFICIAL_GENERIC', regex: /norma[\s\-_]+oficial/i },
  { name: 'APEGO_NOM', regex: /apego\s+(?:a\s+)?(?:la\s+)?n[oóò]m/i },
  { name: 'SSA3_004', regex: /0*4[\s\-_]*ssa3/i },
  { name: 'SSA3_024', regex: /0*24[\s\-_]*ssa3/i },
  { name: 'NOM_COMBINED_004_024', regex: /n[oóò]m[\s\-_.:/]*(?:0*4|0*24)[\s\-_/y,e]*(?:0*4|0*24)/i },
];

function getAllFiles(dir, exts = ['.tsx', '.ts', '.jsx', '.js', '.html']) {
  let files = [];
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  for (const entry of entries) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      files = files.concat(getAllFiles(fullPath, exts));
    } else if (exts.includes(path.extname(entry.name))) {
      files.push(fullPath);
    }
  }
  return files;
}

function classifyContext(line, fullText, lineNum) {
  const trimmed = line.trim();
  
  // Comment check
  if (trimmed.startsWith('//') || trimmed.startsWith('/*') || trimmed.startsWith('*') || trimmed.startsWith('{/*')) {
    return { type: 'COMMENT', userVisible: false, reason: 'Source code comment' };
  }
  
  // Import statement
  if (trimmed.startsWith('import ') || trimmed.startsWith('export type ') || trimmed.startsWith('export * from')) {
    return { type: 'IMPORT_EXPORT', userVisible: false, reason: 'Import/export declaration' };
  }
  
  // TypeScript type/interface definition
  if (/^(?:export\s+)?(?:interface|type)\s+[A-Za-z0-9_]+/.test(trimmed)) {
    return { type: 'TYPE_DEFINITION', userVisible: false, reason: 'Type/interface definition' };
  }
  
  // Variable / function declaration (e.g. const nom004ScoreTotal, function acheSwiftToNom004)
  if (/^(?:export\s+)?(?:const|let|var|function)\s+[A-Za-z0-9_]*nom(?:004|024)[A-Za-z0-9_]*/i.test(trimmed)) {
    return { type: 'IDENTIFIER_DECL', userVisible: false, reason: 'Variable or function declaration identifier' };
  }

  // Internal property access or mapping (e.g. p.historiaClinicaNom004, nom004: 'write', id: 'nom004', iconKey: 'nom004')
  if (/(?:historiaClinicaNom004|somatometriaNom004|nom004ScorePromedio|nom004ScoreTotal)/i.test(trimmed)) {
    // If it's pure code property access without a user string
    if (!/(?:['"`].*nom.*['"`]|>.*nom.*<)/i.test(trimmed)) {
      return { type: 'INTERNAL_PROPERTY_ACCESS', userVisible: false, reason: 'Internal property access or calculation' };
    }
  }

  if (/^\s*nom004:\s*['"](?:read|write|admin)['"],?/.test(trimmed) || /^\s*['"]nom004['"],?/.test(trimmed)) {
    return { type: 'RBAC_PERMISSION_OR_ARRAY_KEY', userVisible: false, reason: 'Internal permission token or array key' };
  }

  if (/^\s*id:\s*['"]nom004['"],?/.test(trimmed) || /^\s*iconKey:\s*['"]nom004['"],?/.test(trimmed) || /^\s*nom004:\s*[A-Za-z0-9_]+,?/.test(trimmed)) {
    return { type: 'INTERNAL_CATALOG_ID', userVisible: false, reason: 'Internal catalog id / icon map key' };
  }

  // Check for JSX visible text
  // e.g. <span>...NOM...</span> or >...NOM...<
  if (/>[^<]*nom[^<]*</i.test(trimmed) || />[^<]*norma[^<]*</i.test(trimmed) || />[^<]*apego[^<]*</i.test(trimmed)) {
    return { type: 'JSX_VISIBLE_TEXT', userVisible: true, reason: 'Direct JSX child text rendered in DOM' };
  }

  // Check for user-facing attributes
  const userFacingAttrRegex = /(?:title|placeholder|aria-label|aria-description|label|subtitle|badge|hint|description|header|alt|caption)\s*=\s*['"`{][^'"`}]*nom/i;
  if (userFacingAttrRegex.test(trimmed)) {
    return { type: 'USER_FACING_ATTRIBUTE', userVisible: true, reason: 'JSX user-visible attribute (title, label, placeholder, etc.)' };
  }

  // Check for alert / toast / notify / confirm / window.prompt / message
  if (/(?:alert|confirm|prompt|toast|notify|showError|showSuccess)\s*\([^)]*nom/i.test(trimmed)) {
    return { type: 'USER_NOTIFICATION_CALL', userVisible: true, reason: 'User dialog or notification message' };
  }

  // Check for string literal assigned to user-facing labels
  if (/label:\s*['"`][^'"`]*nom/i.test(trimmed) || /title:\s*['"`][^'"`]*nom/i.test(trimmed) || /badge:\s*['"`][^'"`]*nom/i.test(trimmed)) {
    return { type: 'UI_CONFIG_STRING', userVisible: true, reason: 'UI configuration label/title/badge string literal' };
  }

  // Check for PDF canvas drawing
  if (/drawText\s*\([^)]*nom/i.test(trimmed)) {
    return { type: 'PDF_CANVAS_TEXT', userVisible: true, reason: 'PDF generation canvas text' };
  }

  // String literals containing NOM
  if (/['"`][^'"`]*(?:nom[\s\-_.:/]*0*4|nom[\s\-_.:/]*0*24|norma\s+oficial|apego\s+a)[^'"`]*['"`]/i.test(trimmed)) {
    return { type: 'STRING_LITERAL', userVisible: 'MAYBE', reason: 'String literal with NOM reference - inspect usage' };
  }

  return { type: 'UNCATEGORIZED_CODE', userVisible: false, reason: 'Code identifier or structural code' };
}

function runAudit() {
  const allFiles = getAllFiles(SRC_DIR);
  console.log(`Auditing ${allFiles.length} files under src/...`);

  const findings = [];
  const userVisibleViolations = [];
  const ambiguousFindings = [];

  for (const filePath of allFiles) {
    const relPath = path.relative(process.cwd(), filePath).replace(/\\/g, '/');
    const content = fs.readFileSync(filePath, 'utf8');
    const lines = content.split(/\r?\n/);

    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      for (const pattern of ADVERSARIAL_PATTERNS) {
        if (pattern.regex.test(line)) {
          const classification = classifyContext(line, content, i + 1);
          const finding = {
            file: relPath,
            line: i + 1,
            pattern: pattern.name,
            content: line.trim(),
            classification: classification.type,
            userVisible: classification.userVisible,
            reason: classification.reason
          };
          findings.push(finding);

          if (classification.userVisible === true) {
            userVisibleViolations.push(finding);
          } else if (classification.userVisible === 'MAYBE') {
            ambiguousFindings.push(finding);
          }
          break; // Avoid duplicate finding on same line from different patterns
        }
      }
    }
  }

  console.log(`\n=== AUDIT SUMMARY ===`);
  console.log(`Total pattern matches across src/: ${findings.length}`);
  console.log(`Confirmed User-Visible Violations: ${userVisibleViolations.length}`);
  console.log(`Ambiguous / Needs Inspection: ${ambiguousFindings.length}`);

  if (userVisibleViolations.length > 0) {
    console.log(`\n🚨 CONFIRMED USER-VISIBLE VIOLATIONS:`);
    for (const v of userVisibleViolations) {
      console.log(`  ${v.file}:${v.line} [${v.classification}]`);
      console.log(`    Content: ${v.content}`);
      console.log(`    Reason:  ${v.reason}\n`);
    }
  }

  if (ambiguousFindings.length > 0) {
    console.log(`\n⚠️ AMBIGUOUS STRING LITERALS (NEED MANUAL REVIEW):`);
    for (const a of ambiguousFindings) {
      console.log(`  ${a.file}:${a.line} [${a.classification}]`);
      console.log(`    Content: ${a.content}`);
      console.log(`    Reason:  ${a.reason}\n`);
    }
  }

  return { findings, userVisibleViolations, ambiguousFindings };
}

runAudit();
