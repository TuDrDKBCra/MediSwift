import fs from 'fs';
let code = fs.readFileSync('src/hooks/usePatients.ts', 'utf-8');
code = code.replace(
  "const PRIORITY_ORDER = { Rojo: 1, Amarillo: 2, Verde: 3 } as const;",
  "const PRIORITY_ORDER = { Rojo: 1, Naranja: 2, Amarillo: 3, Verde: 4, Azul: 5 } as const;"
);
fs.writeFileSync('src/hooks/usePatients.ts', code, 'utf-8');
