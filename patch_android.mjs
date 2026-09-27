import fs from 'fs';
let code = fs.readFileSync('src/utils/androidWidgetBridge.ts', 'utf-8');
code = code.replace(
  "const order = { Rojo: 0, Amarillo: 1, Verde: 2 } as const;",
  "const order = { Rojo: 0, Naranja: 1, Amarillo: 2, Verde: 3, Azul: 4 } as const;"
);
fs.writeFileSync('src/utils/androidWidgetBridge.ts', code, 'utf-8');
