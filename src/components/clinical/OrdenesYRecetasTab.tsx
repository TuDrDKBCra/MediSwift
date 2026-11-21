import React, { useState, useMemo } from 'react';
import type { Patient, Med, Theme } from '../../types';
import type { UserProfile } from '../../types/auth';
import type { PharmacyRequest, PharmacyRequestItem } from '../../types/pharmacy';
import { RecetaTab } from '../RecetaTab';
import { ClinicalFormatFormView } from './ClinicalFormatFormView';
import {
  TEMPLATE_SOL_LAB,
  TEMPLATE_SOL_IMAGEN,
  TEMPLATE_SOL_INTERCONSULTA,
  TEMPLATE_SOL_CONSENTIMIENTO,
  type ClinicalTemplateDef,
} from '../../constants/clinicalTemplates';
import { printOfficialByTemplateId } from '../../utils/clinicalPrint';
import { makeClinicalEvent, mapTemplateIdToEventType } from '../../utils/clinicalEvents';
import {
  Pill,
  FlaskConical,
  Activity,
  FileText,
  ShieldCheck,
  Check,
} from '../../constants/icons';

interface Props {
  patient: Patient;
  onSave: (patient: Partial<Patient> & { id: string }) => void | Promise<void>;
  onPharmacyRequest?: (items: PharmacyRequestItem[]) => Promise<void>;
  onCancelPharmacyRequest?: (req: PharmacyRequest) => Promise<void>;
  pharmacyRequests?: PharmacyRequest[];
  theme: Theme;
  medStock?: Med[];
  medStockLoading?: boolean;
  readOnly?: boolean;
  profile?: UserProfile | null;
}

type OrdenSubTab = 'receta' | 'lab' | 'imagen' | 'interconsulta' | 'consentimiento';

const SUB_TABS: { id: OrdenSubTab; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'receta', label: 'Receta Médica y Farmacia', icon: Pill },
  { id: 'lab', label: 'Solicitud de Laboratorio', icon: FlaskConical },
  { id: 'imagen', label: 'Imagenología y Gabinete', icon: Activity },
  { id: 'interconsulta', label: 'Interconsulta Médica', icon: FileText },
  { id: 'consentimiento', label: 'Consentimiento Informado', icon: ShieldCheck },
];

export function OrdenesYRecetasTab({
  patient,
  onSave,
  onPharmacyRequest,
  onCancelPharmacyRequest,
  pharmacyRequests = [],
  theme,
  medStock = [],
  medStockLoading = false,
  readOnly = false,
  profile,
}: Props) {
  const [activeSubTab, setActiveSubTab] = useState<OrdenSubTab>('receta');
  const [formatValues, setFormatValues] = useState<Record<string, Record<string, string>>>(() => {
    try {
      const stored = localStorage.getItem(`mediswift_ordenes_values_${patient.id}`);
      return stored ? JSON.parse(stored) : {};
    } catch {
      return {};
    }
  });
  const [isSavingFormat, setIsSavingFormat] = useState(false);
  const [saveToast, setSaveToast] = useState<string | null>(null);

  const activeTemplate: ClinicalTemplateDef | null = useMemo(() => {
    switch (activeSubTab) {
      case 'lab':
        return TEMPLATE_SOL_LAB;
      case 'imagen':
        return TEMPLATE_SOL_IMAGEN;
      case 'interconsulta':
        return TEMPLATE_SOL_INTERCONSULTA;
      case 'consentimiento':
        return TEMPLATE_SOL_CONSENTIMIENTO;
      default:
        return null;
    }
  }, [activeSubTab]);

  const handleFormatChange = (fieldId: string, val: string) => {
    if (!activeTemplate) return;
    const tplId = activeTemplate.id;
    setFormatValues((prev) => {
      const nextDoc = { ...(prev[tplId] || {}), [fieldId]: val };
      const next = { ...prev, [tplId]: nextDoc };
      try {
        localStorage.setItem(`mediswift_ordenes_values_${patient.id}`, JSON.stringify(next));
      } catch {}
      return next;
    });
  };

  const handleSaveActiveFormat = async () => {
    if (!activeTemplate) return;
    setIsSavingFormat(true);
    try {
      const tplId = activeTemplate.id;
      const currentVals = { ...activeTemplate.defaultFields, ...(formatValues[tplId] || {}) };
      const eventType = mapTemplateIdToEventType(tplId);
      const ev = makeClinicalEvent({
        type: eventType,
        title: activeTemplate.title,
        body: JSON.stringify(currentVals),
        createdBy: profile?.nombre || 'Médico tratante',
      });

      const existingEvents = (patient.eventosClinicos || []).filter((e) => !e.deleted);
      const updatedEvents = [ev, ...existingEvents];

      await onSave({
        id: patient.id,
        eventosClinicos: updatedEvents,
      });

      // Abrir vista oficial de impresión
      printOfficialByTemplateId(patient, tplId, currentVals, { profile });

      setSaveToast(`Se guardó ${activeTemplate.title} y se abrió la vista oficial.`);
      setTimeout(() => setSaveToast(null), 4000);
    } catch (err) {
      console.error('Error al guardar formato en OrdenesYRecetasTab:', err);
    } finally {
      setIsSavingFormat(false);
    }
  };

  return (
    <div className="w-full h-full flex flex-col min-h-0">
      {/* Sub-navegador de órdenes y recetas */}
      <div className="shrink-0 bg-slate-900/90 border-b border-slate-700/80 px-3 py-2 flex items-center justify-between gap-2 overflow-x-auto no-scrollbar">
        <div className="flex items-center gap-1.5 min-w-max">
          {SUB_TABS.map((tab) => {
            const active = activeSubTab === tab.id;
            const Icon = tab.icon;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveSubTab(tab.id)}
                className={`flex items-center gap-2 px-3 py-1.5 rounded-xl text-xs font-bold transition min-h-[38px] cursor-pointer ${
                  active
                    ? 'bg-blue-600 text-white shadow-sm ring-1 ring-white/30'
                    : 'text-slate-300 hover:text-white hover:bg-slate-800'
                }`}
              >
                <Icon className={`w-4 h-4 ${active ? 'text-white' : 'text-slate-400'}`} />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        {saveToast && (
          <div className="hidden sm:flex items-center gap-1.5 px-3 py-1 rounded-lg bg-emerald-500/20 text-emerald-300 border border-emerald-400/40 text-xs font-bold shrink-0">
            <Check className="w-3.5 h-3.5" />
            <span>{saveToast}</span>
          </div>
        )}
      </div>

      {/* Contenido activo */}
      <div className="flex-1 overflow-y-auto overscroll-contain p-2 sm:p-4">
        {activeSubTab === 'receta' && (
          <RecetaTab
            patient={patient}
            onSave={onSave}
            onPharmacyRequest={onPharmacyRequest}
            onCancelPharmacyRequest={onCancelPharmacyRequest}
            pharmacyRequests={pharmacyRequests}
            theme={theme}
            medStock={medStock}
            medStockLoading={medStockLoading}
            readOnly={readOnly}
            profile={profile}
          />
        )}

        {activeTemplate && (
          <ClinicalFormatFormView
            template={activeTemplate}
            values={formatValues[activeTemplate.id] || activeTemplate.defaultFields}
            patient={patient}
            profile={profile}
            onChange={handleFormatChange}
            onSave={handleSaveActiveFormat}
            readOnly={readOnly}
            isSaving={isSavingFormat}
          />
        )}
      </div>
    </div>
  );
}
