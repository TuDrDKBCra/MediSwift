import fs from 'fs';
import path from 'path';

const tabPath = 'c:/Users/Jose/Desktop/Proyectos/MedicaCiudad/src/components/RecetaTab.tsx';
let content = fs.readFileSync(tabPath, 'utf8');

const target = `  const handleSave = async () => {
    const payload: Partial<Patient> & { id: string } = {
      id: patient.id,
      receta: structuredItems.length ? structuredItems : receta,
    };
    await onSave(payload);
    if (onPharmacyRequest && pendingPharmacy.length > 0) {
      await onPharmacyRequest(pendingPharmacy);
      setPendingPharmacy([]);
    }
    lock.lock();
  };`;

const replacement = `  const handleSave = async () => {
    const rxValue = structuredItems.length ? structuredItems : receta;
    const rxText = recetaToString(rxValue);
    const updatedNom004 = patient.historiaClinicaNom004
      ? {
          ...patient.historiaClinicaNom004,
          tratamientoPlan: rxText || patient.historiaClinicaNom004.tratamientoPlan || '',
        }
      : undefined;

    const payload: Partial<Patient> & { id: string } = {
      id: patient.id,
      receta: rxValue,
      ...(updatedNom004 ? { historiaClinicaNom004: updatedNom004 } : {}),
    };
    await onSave(payload);

    // Despacho y descuento inmediato de inventario de farmacia
    if (onPharmacyRequest) {
      const itemsToSend =
        pendingPharmacy.length > 0
          ? pendingPharmacy
          : structuredItems.map((item) => {
              const stockMatch = medStock.find(
                (m) => m.id === item.medId || m.nombre.toLowerCase() === item.medicamento.toLowerCase()
              );
              return {
                medId: item.medId || item.medicamento.toLowerCase().replace(/\\s+/g, '-'),
                medicamento: item.medicamento,
                presentacion: stockMatch?.presentacion || 'Unidad estándar',
                indicacion: item.indicacion,
                cantidad: item.cantidad || 1,
              };
            });
      if (itemsToSend.length > 0) {
        try {
          await onPharmacyRequest(itemsToSend);
          setPendingPharmacy([]);
        } catch (eReq) {
          console.warn('Error en despacho de farmacia:', eReq);
        }
      }
    }
    lock.lock();
  };`;

// Normalizar CRLF
const targetCRLF = target.replace(/\n/g, '\r\n');
const replacementCRLF = replacement.replace(/\n/g, '\r\n');

if (content.includes(targetCRLF)) {
  content = content.replace(targetCRLF, replacementCRLF);
  fs.writeFileSync(tabPath, content, 'utf8');
  console.log('✓ RecetaTab.tsx actualizado (CRLF)');
} else if (content.includes(target)) {
  content = content.replace(target, replacement);
  fs.writeFileSync(tabPath, content, 'utf8');
  console.log('✓ RecetaTab.tsx actualizado (LF)');
} else {
  console.error('Target not found in RecetaTab.tsx');
  process.exit(1);
}
