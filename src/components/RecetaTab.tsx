import { useState, useEffect, useMemo } from 'react';
import type { Patient, Med, Theme, RecetaItem } from '../types';
import { TextArea } from './forms';
import { HisPanel } from './ui/HisPanel';
import { MedPickerSection } from './pharmacy/MedPickerSection';
import { printRecetaMedica, physicianFromProfile } from '../utils/print';
import { logoUrl } from '../assets/brand';
import type { UserProfile } from '../types/auth';
import type { PharmacyRequestItem } from '../types/pharmacy';
import { Printer } from '../constants/icons';
import { SectionLockActions } from './SectionLockActions';
import { useSectionLock } from '../hooks/useSectionLock';
import { hasRecetaData } from '../utils/sectionData';

interface Props {
  patient: Patient;
  onSave: (patient: Partial<Patient> & { id: string }) => void | Promise<void>;
  onPharmacyRequest?: (items: PharmacyRequestItem[]) => Promise<void>;
  theme: Theme;
  medStock?: Med[];
  medStockLoading?: boolean;
  readOnly?: boolean;
  profile?: UserProfile | null;
}

function recetaToString(receta: Patient['receta']): string {
  if (!receta) return '';
  if (typeof receta === 'string') return receta;
  return receta.map((r) => `• ${r.medicamento} — ${r.indicacion}`).join('\n');
}

function parseRecetaItems(receta: Patient['receta']): RecetaItem[] {
  if (!receta) return [];
  if (Array.isArray(receta)) return receta;
  return [];
}

export const RecetaTab = ({
  patient,
  onSave,
  onPharmacyRequest,
  theme,
  medStock = [],
  medStockLoading,
  readOnly,
  profile,
}: Props) => {
  const physician = physicianFromProfile(profile);
  const [receta, setReceta] = useState(recetaToString(patient.receta));
  const [structuredItems, setStructuredItems] = useState<RecetaItem[]>(parseRecetaItems(patient.receta));
  const [pendingPharmacy, setPendingPharmacy] = useState<PharmacyRequestItem[]>([]);
  const [stockSearch, setStockSearch] = useState('');
  const hasData = useMemo(() => hasRecetaData(patient.receta), [patient.receta]);
  const lock = useSectionLock(hasData, readOnly, patient.id);
  const fieldsLocked = lock.isLocked;

  useEffect(() => {
    setReceta(recetaToString(patient.receta));
    setStructuredItems(parseRecetaItems(patient.receta));
    setPendingPharmacy([]);
  }, [patient.id, patient.receta]);

  const quickStock = useMemo(() => {
    const q = stockSearch.toLowerCase().trim();
    return medStock
      .filter((m) => m.stock > 0)
      .filter((m) => !q || m.nombre.toLowerCase().includes(q))
      .slice(0, 16);
  }, [medStock, stockSearch]);

  const handleAddMed = (med: Med, posology: string, cantidad: number) => {
    const line = `• ${med.nombre} (${med.presentacion}) — ${posology}${cantidad > 1 ? ` · Cant: ${cantidad}` : ''}`;
    setReceta((prev) => (prev ? `${prev}\n${line}` : line));
    setStructuredItems((prev) => [
      ...prev,
      { medicamento: med.nombre, indicacion: posology, medId: med.id, cantidad },
    ]);
    setPendingPharmacy((prev) => [
      ...prev,
      {
        medId: med.id,
        medicamento: med.nombre,
        presentacion: med.presentacion,
        indicacion: posology,
        cantidad,
      },
    ]);
  };

  const handleSave = async () => {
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
  };

  const handleCancel = () => {
    setReceta(recetaToString(patient.receta));
    setStructuredItems(parseRecetaItems(patient.receta));
    setPendingPharmacy([]);
    lock.cancelEdit();
  };

  return (
    <div className="space-y-4 max-w-6xl">
      <HisPanel
        title="Receta médica"
        subtitle="Prescripción y dispensación"
        actions={
          <SectionLockActions
            isLocked={lock.isLocked}
            canEdit={lock.canEdit}
            editing={lock.editing}
            onEdit={lock.startEdit}
            onCancel={handleCancel}
            onSave={handleSave}
            saveLabel="Guardar receta"
            extra={
              <button
                type="button"
                onClick={() => printRecetaMedica({ ...patient, receta }, receta, logoUrl, physician)}
                className="his-btn-print"
                title="Imprimir receta (2 medias cartas por hoja)"
              >
                <Printer className="w-4 h-4" strokeWidth={1.75} />
                Imprimir receta
              </button>
            }
          />
        }
      >
        <div className="space-y-3 mb-4">
          <input
            type="search"
            value={stockSearch}
            onChange={(e) => setStockSearch(e.target.value)}
            placeholder="Buscar en stock disponible…"
            className={`w-full px-3 py-2.5 border rounded-lg text-sm ${theme.input}`}
          />
          {medStockLoading ? (
            <p className={`text-xs ${theme.muted}`}>Cargando stock…</p>
          ) : (
            <div className="flex gap-1.5 flex-wrap max-h-24 overflow-y-auto p-2 rounded-lg border border-slate-300 dark:border-slate-600 bg-slate-50 dark:bg-slate-900/50">
              {quickStock.length === 0 ? (
                <span className={`text-xs ${theme.muted}`}>Sin medicamentos en stock</span>
              ) : (
                quickStock.map((m) => (
                  <span
                    key={m.id}
                    title={`${m.presentacion} · ${m.stock} ${m.unidad ?? 'uds'}`}
                    className="text-[11px] font-semibold px-2 py-1 rounded-full bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-600 text-mdc-navy dark:text-slate-100"
                  >
                    {m.nombre}
                  </span>
                ))
              )}
            </div>
          )}
        </div>

        <TextArea
          label="Prescripción"
          name="receta"
          value={receta}
          onChange={(e) => setReceta(e.target.value)}
          theme={theme}
          rows={10}
          placeholder="Medicamento, dosis, vía, frecuencia, duración…"
          readOnly={fieldsLocked}
        />
        {pendingPharmacy.length > 0 && !fieldsLocked && (
          <p className="text-xs text-mdc-teal font-semibold mt-2">
            {pendingPharmacy.length} medicamento(s) se enviarán a farmacia al guardar.
          </p>
        )}
      </HisPanel>

      {!fieldsLocked && (
        <HisPanel title="Selección de medicamentos" subtitle="Busque, indique posología y agregue a la receta">
          <MedPickerSection medStock={medStock} theme={theme} readOnly={fieldsLocked} onAdd={handleAddMed} />
        </HisPanel>
      )}
    </div>
  );
};