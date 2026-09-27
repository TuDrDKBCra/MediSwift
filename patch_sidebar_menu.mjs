import fs from 'fs';
let code = fs.readFileSync('src/components/layout/AppSidebar.tsx', 'utf-8');

if (!code.includes('Menu,')) {
  code = code.replace(
    'ChevronLeft,',
    'ChevronLeft,\n  Menu,'
  );
  fs.writeFileSync('src/components/layout/AppSidebar.tsx', code, 'utf-8');
}
console.log('Sidebar menu icon patched');
