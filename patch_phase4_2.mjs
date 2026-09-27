import fs from 'fs';
let css = fs.readFileSync('src/index.css', 'utf-8');

if (!css.includes('focus-visible:ring-mdc-teal')) {
  css += `

@layer base {
  button, a, input, select, textarea, [role="button"] {
    @apply focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-mdc-teal focus-visible:ring-offset-1 dark:focus-visible:ring-offset-slate-900;
  }
}
`;
  fs.writeFileSync('src/index.css', css, 'utf-8');
}
console.log('Phase 4.2 Complete');
