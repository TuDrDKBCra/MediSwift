import fs from 'fs';
let code = fs.readFileSync('src/components/layout/UrgenciasWorkspace.tsx', 'utf-8');
code = code.replace(
  'estado: "En valoración" as const,',
  'estado: "Espera Triage" as const,'
);
fs.writeFileSync('src/components/layout/UrgenciasWorkspace.tsx', code, 'utf-8');
