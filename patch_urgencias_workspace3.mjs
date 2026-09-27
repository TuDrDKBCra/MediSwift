import fs from 'fs';
let code = fs.readFileSync('src/components/layout/UrgenciasWorkspace.tsx', 'utf-8');

if (!code.includes('generatePatientId')) {
  code = code.replace(
    "import { isAnulado } from '../../utils/auditLog';",
    "import { isAnulado } from '../../utils/auditLog';\nimport { generatePatientId } from '../../utils/patientFolio';"
  );
}

// In the fallback case where it might not exist:
if (!code.includes('generatePatientId')) {
  code = "import { generatePatientId } from '../../utils/patientFolio';\n" + code;
}

code = code.replace(
  `const p = {`,
  `const newId = generatePatientId();\n      const p = { id: newId,`
);
fs.writeFileSync('src/components/layout/UrgenciasWorkspace.tsx', code, 'utf-8');
