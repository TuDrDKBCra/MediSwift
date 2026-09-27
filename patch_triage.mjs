import fs from 'fs';
let code = fs.readFileSync('src/components/layout/TriageDashboard.tsx', 'utf-8');
code = code.replace(
  "p.estado === 'En valoración'",
  "p.estado === 'Espera Triage'"
);
code = code.replace(
  "Esperando desde {formatReceptionDateTime(patient.fechaIngreso, patient.horaRecepcion)}",
  "Esperando desde {formatReceptionDateTime(patient.fechaIngreso, patient.horaRecepcion).full}"
);
fs.writeFileSync('src/components/layout/TriageDashboard.tsx', code, 'utf-8');
