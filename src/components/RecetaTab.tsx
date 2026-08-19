import { useState, useEffect, useMemo } from 'react';
import type { Patient, Med, Theme, RecetaItem } from '../types';
import { TextArea } from './forms';
import { HisPanel } from './ui/HisPanel';
import { MedPickerSection } from './pharmacy/MedPickerSection';
import { printRecetaMedica, physicianFromProfile } from '../utils/print';
import { logoUrl } from '../assets/brand';
import type { UserProfile } from '../types/auth';
import type { PharmacyRequestItem } from '../types/pharmacy';
import { Printer, AlertTriangle, Trash2, CheckCircle, Sparkles } from '../constants/icons';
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

  // Alergias del paciente
  const patientAllergies = useMemo(() => {
    const fromNom = patient.historiaClinicaNom004?.alergias || '';
    const fromApp = patient.historiaClinicaNom004?.antecedentesPersonalesPatologicos || '';
    const raw = `${fromNom} ${fromApp}`.toLowerCase();
    return raw;
  }, [patient.historiaClinicaNom004]);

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

  // Chequeo de posibles reacciones alérgicas con lo que se prescribe
  const allergyWarnings = useMemo(() => {
    if (!patientAllergies || patientAllergies.includes('negad') || patientAllergies.includes('ningun')) {
      return [];
    }

    const warnings: string[] = [];
    structuredItems.forEach((item) => {
      const medName = item.medicamento.toLowerCase();
      if (
        (patientAllergies.includes('penicil') && (medName.includes('penicil') || medName.includes('amoxi') || medName.includes('ampici'))) ||
        (patientAllergies.includes('sulfa') && (medName.includes('sulfa') || medName.includes('trime'))) ||
        (patientAllergies.includes('aine') && (medName.includes('ketorol') || medName.includes('ibupro') || medName.includes('diclofe') || medName.includes('naprox') || medName.includes('aspirin')))
      ) {
        warnings.push(`Posible conflicto de alergia para: "${item.medicamento}"`);
      }
    });

    return warnings;
  }, [patientAllergies, structuredItems]);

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

  const handleRemoveItem = (index: number) => {
    if (fieldsLocked) return;
    const removed = structuredItems[index];
    const nextItems = structuredItems.filter((_, i) => i !== index);
    setStructuredItems(nextItems);
    setReceta(recetaToString(nextItems));
    if (removed.medId) {
      setPendingPharmacy((prev) => prev.filter((p) => p.medId !== removed.medId));
    }
  };

  const handleAddQuickPosology = (pos: string) => {
    if (fieldsLocked) return;
    setReceta((prev) => (prev ? `${prev}\n• ${pos}` : `• ${pos}`));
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
      {/* Alerta de Alergias */}
      {allergyWarnings.length > 0 && (
        <div className="p-3.5 rounded-xl bg-red-600/10 border-2 border-red-500 text-red-600 dark:text-red-400 flex items-center gap-3 animate-pulse">
          <AlertTriangle className="w-6 h-6 shrink-0 text-red-500" />
          <div className="text-xs">
            <p className="font-extrabold uppercase tracking-wide">⚠️ ALERTA DE SEGURIDAD FARMACOLÓGICA:</p>
            {allergyWarnings.map((w, idx) => (
              <p key={idx} className="font-semibold">{w}</p>
            ))}
          </div>
        </div>
      )}

      <HisPanel
        title="Receta médica hospitalaria"
        subtitle="Prescripción y solicitud automática a farmacia"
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
                className="his-btn-print flex items-center gap-1.5"
                title="Imprimir receta membretada (2 medias cartas por hoja)"
              >
                <Printer className="w-4 h-4" strokeWidth={1.75} />
                <span>Imprimir Receta</span>
              </button>
            }
          />
        }
      >
        {/* Atajos de posologías frecuentes */}
        {!fieldsLocked && (
          <div className="mb-3 flex flex-wrap items-center gap-1.5 p-2.5 rounded-xl bg-slate-100 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700">
            <span className={`text-xs font-bold ${theme.muted} flex items-center gap-1`}>
              <Sparkles className="w-3.5 h-3.5 text-mdc-teal" /> Posologías rápidas:
            </span>
            {[
              '1 tableta c/8h por 5 días',
              '1 tableta c/12h por 7 días',
              '1 tableta c/24h por 10 días',
              '1 ampolleta IV / IM Dosis Única',
              '1 frasco infusión continua IV',
            ].map((p) => (
              <button
                key={p}
                type="button"
                onClick={() => handleAddQuickPosology(p)}
                className="px-2.5 py-1 rounded-lg text-xs font-semibold bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-600 hover:border-mdc-teal transition shadow-2xs"
              >
                + {p}
              </button>
            ))}
          </div>
        )}

        {/* Buscador y stock rápido */}
        <div className="space-y-3 mb-4">
          <input
            type="search"
            value={stockSearch}
            onChange={(e) => setStockSearch(e.target.value)}
            placeholder="Buscar medicamento disponible en farmacia hospitalaria…"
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
                    {m.nombre} ({m.stock} {m.unidad})
                  </span>
                ))
              )}
            </div>
          )}
        </div>

        {/* Lista de medicamentos estructurados */}
        {structuredItems.length > 0 && (
          <div className="mb-4 space-y-2">
            <label className={`block text-xs font-bold uppercase tracking-wider ${theme.muted}`}>
              Medicamentos en Receta ({structuredItems.length})
            </label>
            <div className="space-y-1.5">
              {structuredItems.map((item, idx) => (
                <div
                  key={idx}
                  className={`p-2.5 rounded-lg border flex items-center justify-between gap-3 text-xs ${theme.panelAlt} ${theme.border}`}
                >
                  <div className="min-w-0 flex-1">
                    <span className="font-bold text-mdc-blue dark:text-mdc-teal">{item.medicamento}</span>
                    <span className={`ml-2 ${theme.muted}`}>— {item.indicacion}</span>
                    {item.cantidad && (
                      <span className="ml-2 font-bold px-1.5 py-0.5 rounded bg-slate-200 dark:bg-slate-800">
                        Cant: {item.cantidad}
                      </span>
                    )}
                  </div>
                  {!fieldsLocked && (
                    <button
                      type="button"
                      onClick={() => handleRemoveItem(idx)}
                      className="p-1 rounded text-red-500 hover:bg-red-500/10 transition"
                      title="Eliminar de la receta"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}

        <TextArea
          label="Texto libre de Prescripción e Indicaciones"
          name="receta"
          value={receta}
          onChange={(e) => setReceta(e.target.value)}
          theme={theme}
          rows={7}
          placeholder="Medicamento, dosis, vía, frecuencia, duración y recomendaciones generales..."
          readOnly={fieldsLocked}
        />

        {pendingPharmacy.length > 0 && !fieldsLocked && (
          <div className="mt-3 p-2.5 rounded-lg bg-teal-500/10 border border-teal-500/30 flex items-center gap-2 text-xs text-mdc-teal font-bold">
            <CheckCircle className="w-4 h-4" />
            <span>
              {pendingPharmacy.length} medicamento(s) se enviarán y descontarán atómicamente de farmacia al guardar.
            </span>
          </div>
        )}
      </HisPanel>

      {!fieldsLocked && (
        <HisPanel title="Catálogo y dosificación de medicamentos" subtitle="Busque, indique posología y agregue a la receta">
          <MedPickerSection medStock={medStock} theme={theme} readOnly={fieldsLocked} onAdd={handleAddMed} />
        </HisPanel>
      )}
    </div>
  );
};