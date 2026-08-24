import fs from 'fs';
import path from 'path';

const htmlPath = path.resolve('public/ui-design-studio.html');
const content = fs.readFileSync(htmlPath, 'utf8');

console.log('=== HTML DELIVERABLE AUDIT ===');
console.log('File size:', fs.statSync(htmlPath).size, 'bytes');
console.log('Line count:', content.split(/\r?\n/).length);
console.log('BOM detected:', content.charCodeAt(0) === 0xFEFF);

// 1. External URLs check
const urlMatches = content.match(/https?:\/\/[^\s"'`<>)]+/gi) || [];
console.log('\n[1] External URLs found:', urlMatches.length);
urlMatches.forEach(u => console.log('   ->', u));

// 2. External script / style / font / link tags
const scriptSrc = content.match(/<script[^>]+src=[^>]+>/gi) || [];
console.log('\n[2] script src tags: ', scriptSrc.length, scriptSrc);

const linkStyle = content.match(/<link[^>]+rel=["']?stylesheet["']?[^>]*>/gi) || [];
console.log('    link stylesheet tags: ', linkStyle.length, linkStyle);

const fontFace = content.match(/@font-face/gi) || [];
console.log('    @font-face count:', fontFace.length);

const importUrl = content.match(/@import\s+url/gi) || [];
console.log('    @import url count:', importUrl.length);

// 3. Embedded SVGs
const svgCount = (content.match(/<svg[\s\S]*?<\/svg>/gi) || []).length;
console.log('\n[3] Embedded SVG count:', svgCount);

// 4. Web Audio Synthesized Sounds
const hasAudioCtx = /AudioContext|webkitAudioContext/.test(content);
const hasOscillator = /createOscillator/.test(content);
const hasGain = /createGain/.test(content);
console.log('\n[4] Web Audio synthesis:', { hasAudioCtx, hasOscillator, hasGain });

// 5. Themes defined in CSS
console.log('\n[5] Theme definitions in CSS:');
const themes = ['material3', 'shadcn', 'apple-health', 'clinical-dark', 'nordic'];
themes.forEach(th => {
  const hasCssTheme = content.includes(`[data-theme="${th}"]`) || content.includes(`[data-theme='${th}']`);
  console.log(`   Theme '${th}' in CSS:`, hasCssTheme);
});

// 6. Test IDs and Global API
console.log('\n[6] Global API & Key Contracts:');
console.log('   window.DesignStudio definition:', content.includes('window.DesignStudio =') || content.includes('window.DesignStudio='));
const expectedMethods = [
  'setTheme', 'getTheme', 'setDevicePreset', 'setOrientation',
  'toggleA11yAudit', 'toggleTouchEnforce', 'getA11yScorecard',
  'updateCustomizer', 'exportTheme', 'setActiveSandboxTab', 'triggerCodeBlue'
];
expectedMethods.forEach(m => {
  console.log(`   Method DesignStudio.${m}:`, content.includes(`${m}:`) || content.includes(`${m} (`) || content.includes(`${m}(`));
});
