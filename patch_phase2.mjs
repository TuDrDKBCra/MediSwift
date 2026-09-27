import fs from 'fs';

// 1. HistoriaClinicaSuite.tsx
let hcSuite = fs.readFileSync('src/components/clinical/HistoriaClinicaSuite.tsx', 'utf-8');

// We need to inject logic in `handleSaveActiveFormat` to create an auxiliary request if activeDocumentId === 'sol_lab' || activeDocumentId === 'sol_img'
const importDb = "import { doc, setDoc, serverTimestamp } from 'firebase/firestore';\nimport { db } from '../../lib/firebase';\n";
if (!hcSuite.includes('firebase/firestore')) {
  hcSuite = importDb + hcSuite;
}

const reqCode = `
      // === MediSwift Digital Orders Integration ===
      if (activeDocumentId === 'sol_lab' || activeDocumentId === 'sol_img') {
        const reqId = crypto.randomUUID();
        setDoc(doc(db, 'auxiliary_requests', reqId), {
          patientId: patient.id,
          patientNombre: patient.nombreCompleto || patient.nombre,
          type: activeDocumentId === 'sol_lab' ? 'laboratorio' : 'imagenologia',
          studies: [currentVals.estudios || 'Estudios según solicitud'],
          priority: currentVals.prioridad?.toLowerCase().includes('urgent') ? 'urgente' : 'rutina',
          status: 'pendiente',
          requestedBy: actor.actorNombre,
          requestedAt: new Date().toISOString(),
          updatedAt: serverTimestamp(),
          notes: currentVals.diagnostico || currentVals.indicacionesMuestra || '',
        }).catch(e => console.error('Error creating digital order:', e));
      }
`;
if (!hcSuite.includes('MediSwift Digital Orders Integration')) {
  hcSuite = hcSuite.replace(
    "const updatedEvents = appendClinicalEvent(patient, event);",
    reqCode + "\n      const updatedEvents = appendClinicalEvent(patient, event);"
  );
  fs.writeFileSync('src/components/clinical/HistoriaClinicaSuite.tsx', hcSuite, 'utf-8');
}

// 2. PatientVisitHub.tsx
let patientHub = fs.readFileSync('src/components/PatientVisitHub.tsx', 'utf-8');
if (!patientHub.includes('firebase/firestore')) {
  patientHub = "import { doc, setDoc, serverTimestamp } from 'firebase/firestore';\nimport { db } from '../lib/firebase';\n" + patientHub;
}

const reqCodeHub = `
    // === MediSwift Digital Orders Integration ===
    if (type === 'solicitud_laboratorio' || type === 'solicitud_radiologia') {
      const reqId = crypto.randomUUID();
      setDoc(doc(db, 'auxiliary_requests', reqId), {
        patientId: patient.id,
        patientNombre: patient.nombreCompleto || patient.nombre,
        type: type === 'solicitud_laboratorio' ? 'laboratorio' : 'imagenologia',
        studies: [extra?.body || 'Estudios generales'],
        priority: 'rutina',
        status: 'pendiente',
        requestedBy: actorName,
        requestedAt: new Date().toISOString(),
        updatedAt: serverTimestamp(),
        notes: extra?.body || '',
      }).catch(e => console.error('Error creating digital order:', e));
    }
`;

if (!patientHub.includes('MediSwift Digital Orders Integration')) {
  patientHub = patientHub.replace(
    "const eventos = appendClinicalEvent(patient, event);",
    reqCodeHub + "\n    const eventos = appendClinicalEvent(patient, event);"
  );
  fs.writeFileSync('src/components/PatientVisitHub.tsx', patientHub, 'utf-8');
}

console.log('Phase 2 Complete');
