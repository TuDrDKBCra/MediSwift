import fs from 'fs';
let code = fs.readFileSync('src/components/layout/UrgenciasWorkspace.tsx', 'utf-8');

// Add import
if (!code.includes('TriageDashboard')) {
  code = code.replace(
    "import { UrgenciasCensusPanel } from './UrgenciasCensusPanel';",
    "import { UrgenciasCensusPanel } from './UrgenciasCensusPanel';\nimport { TriageDashboard } from './TriageDashboard';\nimport { createPatientDirectly } from '../../utils/patientLifecycle';"
  );
}

// Modify the !activePatient render block
// From:
// <UrgenciasCensusPanel ... />
// To:
// <TriageDashboard theme={theme} patients={patients} onSelectPatient={onSelectPatient} onCodeRed={() => {...}} />

let replacement = `              <TriageDashboard
                theme={theme}
                patients={patients}
                onSelectPatient={onSelectPatient}
                onCodeRed={async () => {
                  try {
                    // Crea un paciente desconocido instantáneo con prioridad Rojo
                    const newId = await createPatientDirectly({
                      nombre: "Paciente Desconocido (Código Rojo)",
                      estado: "En valoración",
                      prioridad: "Rojo"
                    });
                    if (newId) onSelectPatient(newId);
                  } catch (e) {
                    console.error('Error Code Red', e);
                  }
                }}
              />`;

code = code.replace(/<UrgenciasCensusPanel[\s\S]*?\/>/, replacement);
fs.writeFileSync('src/components/layout/UrgenciasWorkspace.tsx', code, 'utf-8');
