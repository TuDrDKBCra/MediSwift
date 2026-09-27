import fs from 'fs';
let code = fs.readFileSync('src/types.ts', 'utf-8');
code = code.replace(
  "prioridad: 'Rojo' | 'Amarillo' | 'Verde';",
  "prioridad: 'Rojo' | 'Naranja' | 'Amarillo' | 'Verde' | 'Azul';"
);
fs.writeFileSync('src/types.ts', code, 'utf-8');
