import fs from 'fs';
let code = fs.readFileSync('src/components/layout/UrgenciasWorkspace.tsx', 'utf-8');

code = code.replace(
  "import { createPatientDirectly } from '../../utils/patientLifecycle';",
  ""
);

code = code.replace(
  /onCodeRed=\{async \(\) => \{[\s\S]*?\}\}/,
  `onCodeRed={async () => {
    try {
      const p = {
        nombre: "Paciente Desconocido (Código Rojo)",
        estado: "En valoración" as const,
        prioridad: "Rojo" as const
      };
      const res = await onSavePatient(p);
      if (typeof res === 'string') onSelectPatient(res);
    } catch (e) {
      console.error('Error Code Red', e);
    }
  }}`
);
fs.writeFileSync('src/components/layout/UrgenciasWorkspace.tsx', code, 'utf-8');
