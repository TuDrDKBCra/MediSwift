import { useState, useEffect } from 'react';
import type { Patient, Med, Theme } from '../types';
import { TextArea } from './forms';
import { HisPanel } from './ui/HisPanel';
import { PharmacyInventory } from './pharmacy/PharmacyInventory';
import { getStockLevel } from '../utils/stockLevel';

interface Props {
  patient: Patient;
  onSave: (patient: Partial<Patient> & { id: string }) => void;
  theme: Theme;
  medStock?: Med[];
  medStockLoading?: boolean;
  readOnly?: boolean;
}

function recetaToString(receta: Patient['receta']): string {
  if (!receta) return '';
  if (typeof receta === 'string') return receta;
  return receta.map((r) => `• ${r.medicamento} — ${r.indicacion}`).join('\n');
}

export const RecetaTab = ({ patient, onSave, theme, medStock = [], medStockLoading, readOnly }: Props) => {
  const [receta, setReceta] = useState(recetaToString(patient.receta));
  const [showInventory, setShowInventory] = useState(true);

  useEffect(() => {
    setReceta(recetaToString(patient.receta));
  }, [patient.receta]);

  const addFromStock = (med: Med) => {
    if (readOnly || med.stock <= 0) return;
    const stock = getStockLevel(med.stock);
    const line = `• ${med.nombre} (${med.presentacion}) — Según indicación médica [Stock: ${med.stock} ${med.unidad ?? 'uds'} — ${stock.label}]`;
    setReceta((prev) => (prev ? `${prev}\n${line}` : line));
  };

  return (
    <div className="space-y-4 max-w-6xl">
      <HisPanel
        title="Farmacia — Inventario disponible"
        subtitle="Seleccione medicamentos en existencia para la prescripción"
        actions={
          <button
            type="button"
            onClick={() => setShowInventory((v) => !v)}
            className="his-btn-secondary"
          >
            {showInventory ? 'Ocultar inventario' : 'Mostrar inventario'}
          </button>
        }
      >
        {showInventory && (
          <PharmacyInventory
            medStock={medStock}
            loading={medStockLoading}
            theme={theme}
            onSelect={addFromStock}
          />
        )}
      </HisPanel>

      <HisPanel
        title="Receta médica"
        subtitle="Prescripción y dispensación"
        actions={
          !readOnly && (
            <button onClick={() => onSave({ id: patient.id, receta })} className="his-btn-primary">
              Guardar receta
            </button>
          )
        }
      >
        <TextArea
          label="Prescripción"
          name="receta"
          value={receta}
          onChange={(e) => setReceta(e.target.value)}
          theme={theme}
          rows={12}
          placeholder="Medicamento, dosis, vía, frecuencia, duración…"
          readOnly={readOnly}
        />
      </HisPanel>
    </div>
  );
};