const fs = require('fs');
let code = fs.readFileSync('src/constants/catalogs.ts', 'utf8');
code = code.replace(/export const MODULOS_HIS = \[([\s\S]*?)\] as const;/, \xport const MODULOS_HIS = [
  { id: 'hub', label: 'Resumen General', iconKey: 'hub', group: 'clinica' as const, shortcut: '1' },
  { id: 'signos', label: 'Signos vitales', iconKey: 'signos', group: 'clinica' as const, shortcut: '2' },
  { id: 'nota', label: 'Historia clínica', iconKey: 'nota', group: 'clinica' as const, shortcut: '3' },
  { id: 'solicitudes', label: 'Solicitudes', iconKey: 'solicitudes', group: 'clinica' as const, shortcut: '4' },
  { id: 'receta', label: 'Receta', iconKey: 'receta', group: 'clinica' as const, shortcut: '5' },
  { id: 'nom004', label: 'Resumen Clínico', iconKey: 'nom004', group: 'clinica' as const, shortcut: '6' },
] as const;\);
fs.writeFileSync('src/constants/catalogs.ts', code);

