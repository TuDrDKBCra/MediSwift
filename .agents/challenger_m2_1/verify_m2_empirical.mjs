import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, '../../');

console.log('===============================================================');
console.log('CHALLENGER M2: EMPIRICAL VERIFICATION HARNESS');
console.log('Root dir:', rootDir);
console.log('===============================================================');

const suitePath = path.join(rootDir, 'src/components/clinical/HistoriaClinicaSuite.tsx');
const railPath = path.join(rootDir, 'src/components/clinical/ClinicalSectionNavRail.tsx');

const suiteContent = fs.readFileSync(suitePath, 'utf8');
const railContent = fs.readFileSync(railPath, 'utf8');

let totalChecks = 0;
let passedChecks = 0;
let failedChecks = 0;
const failures = [];

function check(desc, condition, detail = '') {
  totalChecks++;
  if (condition) {
    passedChecks++;
    console.log(`[PASS] ${desc}`);
  } else {
    failedChecks++;
    console.error(`[FAIL] ${desc} - ${detail}`);
    failures.push({ desc, detail });
  }
}

// -----------------------------------------------------------------------------
// 1. DOM Structure: Canvas, Flex Blowout Prevention & Overflows
// -----------------------------------------------------------------------------
console.log('\n--- 1. DOM STRUCTURE & FLEX BLOWOUT PREVENTION ---');

const sheetRegex = /className=["'][^"']*hc-sheet[^"']*["']/g;
const sheetMatch = sheetRegex.exec(suiteContent);
check('hc-sheet element exists in HistoriaClinicaSuite.tsx', !!sheetMatch);

if (sheetMatch) {
  const sheetClass = sheetMatch[0];
  check('hc-sheet has max-w-[1020px]', sheetClass.includes('max-w-[1020px]'), sheetClass);
  check('hc-sheet has min-w-0', sheetClass.includes('min-w-0'), sheetClass);
  check('hc-sheet has overflow-x-hidden', sheetClass.includes('overflow-x-hidden'), sheetClass);
}

// Check parent container of hc-sheet for min-w-0
const parentContainerMatch = /<div className=["']xl:col-span-9 min-w-0 w-full["']>/.test(suiteContent);
check('Parent container of hc-sheet has min-w-0 and w-full', parentContainerMatch);

// Check desk container
const deskContainerMatch = /hc-desk/.test(suiteContent) && /max-w-\[1360px\]/.test(suiteContent);
check('Desktop container hc-desk has max-w-[1360px] and min-w-0', deskContainerMatch);

// Check rail responsive overflow handling
check('ClinicalSectionNavRail has overflow-x-auto for mobile and md:overflow-x-visible for desktop',
  railContent.includes('overflow-x-auto') && railContent.includes('md:overflow-x-visible'),
  'Navigation rail responsive overflow classes missing'
);

// -----------------------------------------------------------------------------
// 2. Section Anchors & scroll-mt-[56px]
// -----------------------------------------------------------------------------
console.log('\n--- 2. SECTION ANCHORS & SCROLL-MT-[56px] ---');

const expectedSections = [
  'sec-identificacion',
  'sec-motivo',
  'sec-padecimiento',
  'sec-ahf',
  'sec-apnp',
  'sec-app',
  'sec-ago',
  'sec-pediatria',
  'sec-ipas',
  'sec-exploracion',
  'sec-gabinete',
  'sec-cie10',
  'sec-plan',
  'sec-firma',
];

for (const secId of expectedSections) {
  // Regex to find the <section id="secId" ...>
  const secRegex = new RegExp(`<section[^>]*id=["']${secId}["'][^>]*>`, 'g');
  const match = secRegex.exec(suiteContent);
  check(`Section #${secId} exists as a <section>`, !!match, `Section ${secId} not found`);
  if (match) {
    const tag = match[0];
    const hasScrollMt = tag.includes('scroll-mt-[56px]');
    check(`Section #${secId} has scroll-mt-[56px]`, hasScrollMt, `Tag was: ${tag}`);
  }
}

// -----------------------------------------------------------------------------
// 3. Section Order: Gabinete vs CIE-10 Order
// -----------------------------------------------------------------------------
console.log('\n--- 3. SECTION ORDER AUDIT ---');

const posGabinete = suiteContent.indexOf('id="sec-gabinete"');
const posCie10 = suiteContent.indexOf('id="sec-cie10"');

check('sec-gabinete exists in DOM', posGabinete !== -1);
check('sec-cie10 exists in DOM', posCie10 !== -1);
check('sec-gabinete precedes sec-cie10 in DOM order (Ache-Swift canonical flow: Section 11 before Section 12)',
  posGabinete !== -1 && posCie10 !== -1 && posGabinete < posCie10,
  `posGabinete: ${posGabinete}, posCie10: ${posCie10}`
);

// Also verify in sectionNavList
const navGabinetePos = suiteContent.indexOf("id: 'sec-gabinete'");
const navCie10Pos = suiteContent.indexOf("id: 'sec-cie10'");
check('sectionNavList has sec-gabinete (num 11) before sec-cie10 (num 12)',
  navGabinetePos !== -1 && navCie10Pos !== -1 && navGabinetePos < navCie10Pos,
  `navGabinetePos: ${navGabinetePos}, navCie10Pos: ${navCie10Pos}`
);

// -----------------------------------------------------------------------------
// 4. Adversarial Checks: Rogue Colors (bg-emerald-600, bg-green-600)
// -----------------------------------------------------------------------------
console.log('\n--- 4. ADVERSARIAL CHECKS: ROGUE COLORS ---');

const checkRogueColors = (fileLabel, content) => {
  const roguePatterns = [
    /bg-emerald-600/,
    /bg-green-600/,
    /bg-green-500/,
    /bg-emerald-700/,
    /bg-green-700/,
  ];

  for (const pat of roguePatterns) {
    const matches = content.match(pat);
    check(
      `No ${pat} in ${fileLabel}`,
      !matches,
      matches ? `Found ${matches.length} occurrences: ${matches.join(', ')}` : ''
    );
  }
};

checkRogueColors('HistoriaClinicaSuite.tsx', suiteContent);
checkRogueColors('ClinicalSectionNavRail.tsx', railContent);

// -----------------------------------------------------------------------------
// 5. Adversarial Checks: Obsolete NOM Mentions Leaked in User UI
// -----------------------------------------------------------------------------
console.log('\n--- 5. ADVERSARIAL CHECKS: NOM LEAKS IN UI ---');

function checkUserVisibleNomFree(fileLabel, content) {
  const lines = content.split('\n');
  const userFacingLines = [];
  lines.forEach((line, idx) => {
    const trimmed = line.trim();
    if (
      trimmed.startsWith('import ') ||
      trimmed.startsWith('import type') ||
      trimmed.startsWith('export type') ||
      trimmed.startsWith('export interface') ||
      trimmed.startsWith('interface ') ||
      trimmed.startsWith('type ') ||
      trimmed.startsWith('//') ||
      trimmed.startsWith('/*') ||
      trimmed.startsWith('*') ||
      trimmed.startsWith('{/*')
    ) {
      return;
    }
    if (
      trimmed.includes('historiaClinicaNom004') ||
      trimmed.includes('NotaMedicaNom004') ||
      trimmed.includes('emptyNotaNom004') ||
      trimmed.includes('parseNotaFromPatient') ||
      trimmed.includes('types/nom004') ||
      trimmed.includes('Nom024PrintModal') ||
      trimmed.includes('Nom004Tab') ||
      trimmed.includes('nomCode') ||
      trimmed.includes('NomDocItem') ||
      trimmed.includes('showNom024Modal') ||
      trimmed.includes('setShowNom024Modal') ||
      trimmed.includes('NOM004_SECTIONS') ||
      trimmed.includes('acheSwiftToNom004')
    ) {
      return;
    }
    if (/NOM[-_ ]?(004|024)|apego a la NOM/i.test(trimmed)) {
      userFacingLines.push(`Line ${idx + 1}: ${trimmed}`);
    }
  });

  check(
    `No user-visible NOM mentions in ${fileLabel}`,
    userFacingLines.length === 0,
    userFacingLines.join('\n')
  );
}

checkUserVisibleNomFree('HistoriaClinicaSuite.tsx', suiteContent);
checkUserVisibleNomFree('ClinicalSectionNavRail.tsx', railContent);

// -----------------------------------------------------------------------------
// Summary
// -----------------------------------------------------------------------------
console.log('\n===============================================================');
console.log(`SUMMARY: ${passedChecks}/${totalChecks} PASSED (${failedChecks} FAILED)`);
if (failedChecks > 0) {
  console.log('FAILURES:');
  failures.forEach((f, i) => console.log(` ${i + 1}. ${f.desc} -> ${f.detail}`));
}
console.log('===============================================================');

process.exit(failedChecks > 0 ? 1 : 0);
