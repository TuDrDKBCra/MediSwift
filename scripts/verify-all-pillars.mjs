#!/usr/bin/env node
/**
 * MEDISWIFT HIS — OVERARCHING 4-PILLAR E2E VERIFICATION HARNESS
 * 
 * Orchestrates programmatic verification across all 4 core pillars:
 * 1. Pillar R1: Billing & Insurance AR Engine (CFDI 4.0 Sandbox & Claim State Transition to 'Billed')
 * 2. Pillar R2: Public Patient Kiosk & Queue Tracing (Auth Bypass & Zero Clinical Leakage)
 * 3. Pillar R3: Executive Analytics Dashboard (Mock Firestore Aggregation & Resilience)
 * 4. Pillar R4: Pharmacy Lots, Expiration Tracking & Strict Dispatch Guard
 * 
 * Usage:
 *   node scripts/verify-all-pillars.mjs
 *   node scripts/verify-all-pillars.mjs --pillar=r1
 *   node scripts/verify-all-pillars.mjs --json
 *   node scripts/verify-all-pillars.mjs --verbose
 */

import path from 'path';
import { fileURLToPath } from 'url';
import { spawnSync } from 'child_process';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');

// ANSI color palette
const colors = {
  reset: '\x1b[0m',
  bright: '\x1b[1m',
  dim: '\x1b[2m',
  green: '\x1b[32m',
  red: '\x1b[31m',
  yellow: '\x1b[33m',
  blue: '\x1b[34m',
  magenta: '\x1b[35m',
  cyan: '\x1b[36m',
  white: '\x1b[37m',
  bgBlue: '\x1b[44m',
  bgGreen: '\x1b[42m',
  bgRed: '\x1b[41m',
};

// Parse command line arguments
function parseArgs() {
  const args = process.argv.slice(2);
  const options = {
    pillar: 'all',
    json: false,
    verbose: false,
  };

  for (const arg of args) {
    if (arg.startsWith('--pillar=')) {
      options.pillar = arg.split('=')[1].toLowerCase();
    } else if (arg === '--json') {
      options.json = true;
    } else if (arg === '--verbose' || arg === '-v') {
      options.verbose = true;
    }
  }

  return options;
}

// Print formatted banner
function printBanner() {
  const line = '═'.repeat(78);
  console.log(`\n${colors.cyan}╔${line}╗${colors.reset}`);
  console.log(`${colors.cyan}║${colors.reset}${colors.bright}${colors.white}  MEDISWIFT HOSPITAL INFORMATION SYSTEM — E2E VERIFICATION HARNESS          ${colors.reset}${colors.cyan}║${colors.reset}`);
  console.log(`${colors.cyan}║${colors.reset}${colors.dim}  Administrative & Operational Expansion (R1, R2, R3, R4)                      ${colors.reset}${colors.cyan}║${colors.reset}`);
  console.log(`${colors.cyan}╚${line}╝${colors.reset}\n`);
}

// Format status badge
function formatStatusBadge(status) {
  if (status === 'PASS') {
    return `${colors.green}${colors.bright}[ PASS ]${colors.reset}`;
  }
  return `${colors.red}${colors.bright}[ FAIL ]${colors.reset}`;
}

// Format mode badge
function formatModeBadge(mode) {
  if (mode === 'LIVE') {
    return `${colors.green}[LIVE MODULE]${colors.reset}`;
  }
  return `${colors.yellow}[IN PROGRESS: CONTRACT HARNESS]${colors.reset}`;
}

// Pillar definitions
const PILLARS = [
  {
    key: 'r1',
    code: 'R1',
    title: 'Billing & Insurance AR Engine with CFDI 4.0 Sandbox',
    scriptPath: path.join(__dirname, 'verify-r1-billing.mjs'),
    defaultMode: 'LIVE',
  },
  {
    key: 'r2',
    code: 'R2',
    title: 'Public Patient Kiosk & Real-time Queue Tracing',
    scriptPath: path.join(__dirname, 'verify-r2-kiosk.mjs'),
    defaultMode: 'CONTRACT_HARNESS',
  },
  {
    key: 'r3',
    code: 'R3',
    title: 'Executive Analytics Dashboard & Metrics Aggregation',
    scriptPath: path.join(__dirname, 'verify-r3-analytics.mjs'),
    defaultMode: 'CONTRACT_HARNESS',
  },
  {
    key: 'r4',
    code: 'R4',
    title: 'Pharmacy Lots, Expiration Tracking & Dispatch Guard',
    scriptPath: path.join(__dirname, 'verify-r4-pharmacy.mjs'),
    defaultMode: 'CONTRACT_HARNESS',
  },
];

// Execute a single pillar script in isolated subprocess
function executePillarScript(pillarConfig) {
  const startTime = Date.now();
  const proc = spawnSync(
    process.execPath,
    ['--experimental-strip-types', pillarConfig.scriptPath],
    {
      cwd: ROOT_DIR,
      encoding: 'utf-8',
      env: { ...process.env, FORCE_COLOR: '0' },
    }
  );
  const durationMs = Date.now() - startTime;

  const stdout = proc.stdout || '';
  const stderr = proc.stderr || '';
  const exitCode = proc.status ?? (proc.error ? 1 : 0);

  // Parse check lines and mode from output
  const lines = stdout.split(/\r?\n/);
  const checkItems = [];
  let detectedMode = pillarConfig.defaultMode;

  for (const rawLine of lines) {
    const line = rawLine.trim().replace(/\x1b\[[0-9;]*m/g, '');
    if (line.startsWith('Mode:')) {
      const modeStr = line.replace('Mode:', '').trim();
      if (modeStr.includes('LIVE')) detectedMode = 'LIVE';
      else if (modeStr.includes('CONTRACT')) detectedMode = 'CONTRACT_HARNESS';
    }

    // Match check formats:
    // 1) "✔ PASS [TC-01] Name"
    // 2) "✓ [R1.1] Name: Description"
    // 3) "✘ FAIL [TC-02] Name"
    // 4) "✗ [R1.2] Name: Description"
    const passMatch = line.match(/^(?:✔ PASS|✓)\s+\[([^\]]+)\]\s+(.*)$/);
    const failMatch = line.match(/^(?:✘ FAIL|✗)\s+\[([^\]]+)\]\s+(.*)$/);

    if (passMatch) {
      checkItems.push({
        id: passMatch[1],
        description: passMatch[2],
        pass: true,
      });
    } else if (failMatch) {
      checkItems.push({
        id: failMatch[1],
        description: failMatch[2],
        pass: false,
      });
    }
  }

  const passedChecks = checkItems.filter((c) => c.pass).length;
  const failedChecks = checkItems.filter((c) => !c.pass).length;
  const totalChecks = checkItems.length > 0 ? checkItems.length : (exitCode === 0 ? 1 : 1);

  const status = exitCode === 0 && failedChecks === 0 ? 'PASS' : 'FAIL';

  return {
    pillar: pillarConfig.code,
    title: pillarConfig.title,
    script: path.basename(pillarConfig.scriptPath),
    status,
    implementationMode: detectedMode,
    exitCode,
    durationMs,
    totalChecks: checkItems.length > 0 ? totalChecks : (status === 'PASS' ? 1 : 0),
    passedChecks: checkItems.length > 0 ? passedChecks : (status === 'PASS' ? 1 : 0),
    failedChecks: checkItems.length > 0 ? failedChecks : (status === 'FAIL' ? 1 : 0),
    checks: checkItems,
    rawStdout: stdout,
    rawStderr: stderr,
  };
}

// Master execution runner
export async function runAllPillarsHarness(options = {}) {
  const overallStartTime = Date.now();
  const selectedPillar = options.pillar || 'all';
  const isJson = options.json || false;
  const isVerbose = options.verbose || false;

  const targetPillars = PILLARS.filter(
    (p) => selectedPillar === 'all' || p.key === selectedPillar || p.code.toLowerCase() === selectedPillar
  );

  const results = [];
  for (const pillar of targetPillars) {
    const res = executePillarScript(pillar);
    results.push(res);
  }

  const overallDurationMs = Date.now() - overallStartTime;
  const totalChecks = results.reduce((acc, r) => acc + r.totalChecks, 0);
  const totalPassed = results.reduce((acc, r) => acc + r.passedChecks, 0);
  const totalFailed = results.reduce((acc, r) => acc + r.failedChecks, 0);
  const allPassed = totalFailed === 0 && results.every((r) => r.status === 'PASS');

  const summaryData = {
    timestamp: new Date().toISOString(),
    overallStatus: allPassed ? 'PASS' : 'FAIL',
    totalChecks,
    totalPassed,
    totalFailed,
    overallDurationMs,
    pillars: results.map((r) => ({
      pillar: r.pillar,
      title: r.title,
      status: r.status,
      implementationMode: r.implementationMode,
      durationMs: r.durationMs,
      passedChecks: r.passedChecks,
      totalChecks: r.totalChecks,
      checks: r.checks,
      error: r.status === 'FAIL' ? r.rawStderr || 'One or more assertions failed' : null,
    })),
  };

  if (isJson) {
    console.log(JSON.stringify(summaryData, null, 2));
    return summaryData;
  }

  // Visual terminal presentation
  printBanner();

  console.log(`${colors.bright}Execution Scope:${colors.reset} ${selectedPillar === 'all' ? 'All 4 Pillars' : `Pillar ${selectedPillar.toUpperCase()}`}`);
  console.log(`${colors.bright}Timestamp:${colors.reset} ${summaryData.timestamp}\n`);

  // Render cards for each pillar
  for (const res of results) {
    const divider = '─'.repeat(76);
    console.log(`${colors.cyan}┌${divider}┐${colors.reset}`);
    console.log(
      `${colors.cyan}│${colors.reset} ${colors.bright}${res.pillar}: ${res.title.padEnd(52)}${colors.reset} ${formatStatusBadge(res.status)} ${colors.cyan}│${colors.reset}`
    );
    console.log(
      `${colors.cyan}│${colors.reset} ${colors.dim}Status:${colors.reset} ${formatModeBadge(res.implementationMode)} | ${colors.dim}Time:${colors.reset} ${res.durationMs}ms | ${colors.dim}Checks:${colors.reset} ${res.passedChecks}/${res.totalChecks} passed ${colors.cyan}│${colors.reset}`
    );
    console.log(`${colors.cyan}├${divider}┤${colors.reset}`);

    if (res.checks.length > 0) {
      for (const check of res.checks) {
        const icon = check.pass ? `${colors.green}✓${colors.reset}` : `${colors.red}✗${colors.reset}`;
        console.log(`${colors.cyan}│${colors.reset}  ${icon} [${check.id}] ${check.description}`);
      }
    } else {
      const icon = res.status === 'PASS' ? `${colors.green}✓${colors.reset}` : `${colors.red}✗${colors.reset}`;
      console.log(`${colors.cyan}│${colors.reset}  ${icon} Executed script: ${res.script}`);
    }

    if (res.status === 'FAIL' && res.rawStderr) {
      console.log(`${colors.cyan}│${colors.reset}  ${colors.red}Stderr: ${res.rawStderr.trim()}${colors.reset}`);
    }

    console.log(`${colors.cyan}└${divider}┘${colors.reset}\n`);
  }

  // Executive Summary Table
  console.log(`${colors.bright}${colors.white}EXECUTIVE SUMMARY${colors.reset}`);
  console.log('═'.repeat(78));
  console.log(
    `${colors.dim}Pillar  Scope                                Mode                     Checks   Status${colors.reset}`
  );
  console.log('─'.repeat(78));

  for (const res of results) {
    const pKey = res.pillar.padEnd(7);
    const pScope = res.title.slice(0, 34).padEnd(36);
    const pMode = (res.implementationMode === 'LIVE' ? 'LIVE MODULE' : 'CONTRACT HARNESS').padEnd(24);
    const pChecks = `${res.passedChecks}/${res.totalChecks}`.padEnd(8);
    const pStatus = res.status === 'PASS' ? `${colors.green}PASS${colors.reset}` : `${colors.red}FAIL${colors.reset}`;
    console.log(`${pKey} ${pScope} ${pMode} ${pChecks} ${pStatus}`);
  }

  console.log('─'.repeat(78));
  const totalChecksStr = `${totalPassed}/${totalChecks}`.padEnd(8);
  const overallBadge = allPassed
    ? `${colors.green}${colors.bright}ALL PASSED${colors.reset}`
    : `${colors.red}${colors.bright}FAILURES DETECTED${colors.reset}`;
  console.log(
    `${colors.bright}TOTAL   All Pillars Combined                 (${overallDurationMs}ms)                 ${totalChecksStr} ${overallBadge}${colors.reset}`
  );
  console.log('═'.repeat(78) + '\n');

  return summaryData;
}

// Standalone CLI execution
if (process.argv[1] && process.argv[1].replace(/\\/g, '/').endsWith('scripts/verify-all-pillars.mjs')) {
  (async () => {
    const options = parseArgs();
    const summary = await runAllPillarsHarness(options);
    process.exit(summary.overallStatus === 'PASS' ? 0 : 1);
  })();
}
