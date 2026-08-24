import { execSync } from 'child_process';
import fs from 'fs';
import path from 'path';

const rootDir = process.cwd();

// 1. Run ESLint JSON
let eslintResults = null;
try {
  const raw = execSync('npx eslint . --format json', { encoding: 'utf8', maxBuffer: 10 * 1024 * 1024, stdio: ['pipe', 'pipe', 'ignore'] });
  eslintResults = JSON.parse(raw);
} catch (err) {
  if (err.stdout) {
    try {
      eslintResults = JSON.parse(err.stdout);
    } catch (parseErr) {
      eslintResults = { error: err.stdout };
    }
  }
}

// 2. Run TypeScript compiler default
let tscOutput = '';
let tscExitCode = 0;
try {
  tscOutput = execSync('npx tsc -b --noEmit', { encoding: 'utf8', stdio: ['pipe', 'pipe', 'pipe'] });
} catch (err) {
  tscExitCode = err.status || 1;
  tscOutput = (err.stdout || '') + '\n' + (err.stderr || '');
}

// 3. Run TypeScript compiler with strict mode
let tscStrictOutput = '';
let tscStrictExitCode = 0;
try {
  tscStrictOutput = execSync('npx tsc --project tsconfig.app.json --noEmit --strict', { encoding: 'utf8', stdio: ['pipe', 'pipe', 'pipe'] });
} catch (err) {
  tscStrictExitCode = err.status || 1;
  tscStrictOutput = (err.stdout || '') + '\n' + (err.stderr || '');
}

// 4. LOC & File Stats
function walk(dir) {
  let results = [];
  const list = fs.readdirSync(dir);
  list.forEach(file => {
    const fullPath = path.join(dir, file);
    const stat = fs.statSync(fullPath);
    if (stat && stat.isDirectory()) {
      if (!['node_modules', '.git', 'dist', '.agents'].includes(file)) {
        results = results.concat(walk(fullPath));
      }
    } else {
      results.push({ fullPath, size: stat.size });
    }
  });
  return results;
}

const allSrcFiles = walk(path.join(rootDir, 'src'));
let totalSrcLoc = 0;
let fileDetails = [];
let anyCount = 0;
let tsIgnoreCount = 0;
let asAnyCount = 0;
let todoCount = 0;

allSrcFiles.forEach(f => {
  if (f.fullPath.endsWith('.ts') || f.fullPath.endsWith('.tsx')) {
    const content = fs.readFileSync(f.fullPath, 'utf8');
    const lines = content.split('\n');
    totalSrcLoc += lines.length;
    
    // Count 'any', '@ts-ignore', 'as any', 'TODO'
    const anyMatches = content.match(/:\s*any\b/g) || [];
    const asAnyMatches = content.match(/as\s+any\b/g) || [];
    const tsIgnoreMatches = content.match(/@ts-(ignore|expect-error|nocheck)/g) || [];
    const todoMatches = content.match(/\b(TODO|FIXME|HACK|BUG)\b/gi) || [];

    anyCount += anyMatches.length;
    asAnyCount += asAnyMatches.length;
    tsIgnoreCount += tsIgnoreMatches.length;
    todoCount += todoMatches.length;

    fileDetails.push({
      relPath: path.relative(rootDir, f.fullPath).replace(/\\/g, '/'),
      lines: lines.length,
      size: f.size,
      anyCount: anyMatches.length,
      asAnyCount: asAnyMatches.length,
      tsIgnoreCount: tsIgnoreMatches.length,
      todoCount: todoMatches.length
    });
  }
});

// Sort by line count descending
fileDetails.sort((a, b) => b.lines - a.lines);

const summary = {
  totalSrcFiles: fileDetails.length,
  totalSrcLoc,
  totalAny: anyCount,
  totalAsAny: asAnyCount,
  totalTsIgnore: tsIgnoreCount,
  totalTodos: todoCount,
  topLargestFiles: fileDetails.slice(0, 15),
  tscDefault: { exitCode: tscExitCode, output: tscOutput.trim() },
  tscStrict: { 
    exitCode: tscStrictExitCode, 
    errorCount: (tscStrictOutput.match(/error TS\d+:/g) || []).length,
    outputSample: tscStrictOutput.slice(0, 4000) 
  },
  eslint: {
    totalFilesChecked: eslintResults ? eslintResults.length : 0,
    totalErrors: eslintResults && Array.isArray(eslintResults) ? eslintResults.reduce((acc, r) => acc + r.errorCount, 0) : null,
    totalWarnings: eslintResults && Array.isArray(eslintResults) ? eslintResults.reduce((acc, r) => acc + r.warningCount, 0) : null,
    filesWithErrors: eslintResults && Array.isArray(eslintResults) ? eslintResults.filter(r => r.errorCount > 0 || r.warningCount > 0).map(r => ({
      file: path.relative(rootDir, r.filePath).replace(/\\/g, '/'),
      errors: r.errorCount,
      warnings: r.warningCount,
      messages: r.messages.map(m => Line : []: )
    })) : []
  }
};

fs.writeFileSync(
  path.join(rootDir, '.agents/explorer_m1_1/audit_summary.json'),
  JSON.stringify(summary, null, 2),
  'utf8'
);

console.log('AUDIT COMPLETED');
console.log('Total files:', summary.totalSrcFiles);
console.log('Total LOC:', summary.totalSrcLoc);
console.log('TSC Default Exit Code:', summary.tscDefault.exitCode);
console.log('TSC Strict Errors:', summary.tscStrict.errorCount);
console.log('ESLint Errors:', summary.eslint.totalErrors, 'Warnings:', summary.eslint.totalWarnings);
