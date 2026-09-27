import fs from 'fs';

let patientHub = fs.readFileSync('src/components/PatientVisitHub.tsx', 'utf-8');

if (!patientHub.includes('ExternalResultModal')) {
  patientHub = patientHub.replace(
    "import { useAuxiliaryRequests } from '../hooks/useAuxiliaryRequests';",
    "import { useAuxiliaryRequests } from '../hooks/useAuxiliaryRequests';\nimport { ExternalResultModal } from './clinical/ExternalResultModal';"
  );
  
  patientHub = patientHub.replace(
    "const { requests: labRequests } = useAuxiliaryRequests(patient.id);",
    "const { requests: labRequests } = useAuxiliaryRequests(patient.id);\n  const [showExternalResultModal, setShowExternalResultModal] = useState(false);"
  );

  patientHub = patientHub.replace(
    "alert('Para capturar un resultado externo directamente sin solicitud previa, ve al módulo de Laboratorio en el menú lateral principal.');",
    "setShowExternalResultModal(true);"
  );

  patientHub = patientHub.replace(
    "return (\n    <div className={`rounded-xl border mb-4 overflow-hidden ${theme.panel}`}>\n      {missingHc && (",
    "return (\n    <div className={`rounded-xl border mb-4 overflow-hidden ${theme.panel}`}>\n      {showExternalResultModal && (\n        <ExternalResultModal\n          patientId={patient.id}\n          patientName={patient.nombreCompleto || patient.nombre}\n          actorName={actorName}\n          theme={theme}\n          onClose={() => setShowExternalResultModal(false)}\n          onSuccess={() => setShowExternalResultModal(false)}\n        />\n      )}\n      {missingHc && ("
  );

  fs.writeFileSync('src/components/PatientVisitHub.tsx', patientHub, 'utf-8');
}
console.log('Phase 1.2 Complete');
