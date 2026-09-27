import fs from 'fs';
let code = fs.readFileSync('src/types.ts', 'utf-8');

if (!code.includes('MedicationLot')) {
  code = code.replace(
    "import type { AltaMotivo } from './constants/clinicalWorkflow';",
    "import type { AltaMotivo } from './constants/clinicalWorkflow';\nimport type { MedicationLot } from './types/pharmacyLots';"
  );
}

code = code.replace(
  "  lote?: string;",
  "  lote?: string;\n  lotes?: MedicationLot[];"
);
fs.writeFileSync('src/types.ts', code, 'utf-8');
