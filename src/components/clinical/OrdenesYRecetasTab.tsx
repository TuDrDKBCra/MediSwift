import React, { useState, useMemo, useEffect } from 'react';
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
import {
  makeClinicalEvent,
  mapTemplateIdToEventType,
  parseCleanStudiesArray,
} from '../../utils/clinicalEvents';
import { actorFromProfile, appendAudit } from '../../utils/auditLog';
import { useAuxiliaryRequests } from '../../hooks/useAuxiliaryRequests';
import { tenantService } from '../../services/tenantService';
import { createTenantStorage } from '../../services/tenantStorage';
import {
  Pill,
  FlaskConical,
  Activity,
  FileText,
  ShieldCheck,
  Check,
} from '../../constants/icons';
import { AlertCircle } from 'lucide-react';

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
  const { createRequest } = useAuxiliaryRequests(patient.id);
  const [activeSubTab, setActiveSubTab] = useState<OrdenSubTab>('receta');
  const readStoredValues = (patientId: string): Record<string, Record<string, string>> => {
    try {
      const tenantStorage = createTenantStorage(tenantService.getActiveTenant().id);
      const stored =
        tenantStorage.getItem(`ordenes_values_${patientId}`) ||
        localStorage.getItem(`mediswift_ordenes_values_${patientId}`);
      return stored ? JSON.parse(stored) : {};
    } catch {
      return {};
    }
  };
  const [formatValues, setFormatValues] = useState<Record<string, Record<string, string>>>(() =>
    readStoredValues(patient.id),
  );
  const [isSavingFormat, setIsSavingFormat] = useState(false);
  const [saveToast, setSaveToast] = useState<string | null>(null);
  const [saveError, setSaveError] = useState<string | null>(null);

  // Reiniciar borradores de formato al cambiar de paciente para evitar fuga cross-paciente
  useEffect(() => {
    setFormatValues(readStoredValues(patient.id));
    setSaveToast(null);
    setSaveError(null);
  }, [patient.id]);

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
    if (!activeTemplate || readOnly) return;
    const tplId = activeTemplate.id;
    setFormatValues((prev) => {
      const nextDoc = { ...(prev[tplId] || {}), [fieldId]: val };
      const next = { ...prev, [tplId]: nextDoc };
      try {
        const tenantStorage = createTenantStorage(tenantService.getActiveTenant().id);
        tenantStorage.setItem(`ordenes_values_${patient.id}`, JSON.stringify(next));
      } catch {
        // ignore storage quota
      }
      return next;
    });
  };

  const handleSaveActiveFormat = async () => {
    if (!activeTemplate || readOnly) return;
    setIsSavingFormat(true);
    setSaveError(null);
    try {
      const tplId = activeTemplate.id;
      const currentVals: Record<string, string> = {
        ...activeTemplate.defaultFields,
        ...(formatValues[tplId] || {}),
        __templateId: tplId,
      };
      const eventType = mapTemplateIdToEventType(tplId);
      const actor = actorFromProfile(profile);
      const patientDisplayName =
        typeof patient.nombreCompleto === 'string' && patient.nombreCompleto.trim()
          ? patient.nombreCompleto
          : patient.nombre;
      const ev = makeClinicalEvent({
        type: eventType,
        title: activeTemplate.title,
        body: JSON.stringify(currentVals),
        createdBy: actor.actorNombre || 'Médico tratante',
      });

      // Preservar eventos previos (incluyendo los marcados con deleted para cumplir Soft Delete NOM-004)
      const existingEvents = Array.isArray(patient.eventosClinicos) ? patient.eventosClinicos : [];
      const updatedEvents = [ev, ...existingEvents];

      const isLabOrder = tplId === 'sol_lab';
      const isImgOrder = tplId === 'sol_imagen';
      const nextSolicitudes = { ...(patient.solicitudes || {}) };
      let createdAuxReqId: string | undefined;

      if (isLabOrder) {
        const rawEstudios = String(currentVals.estudios || '').trim();
        const rawNotas = String(currentVals.indicacionesMuestra || currentVals.observaciones || '').trim();
        nextSolicitudes.lab = rawEstudios;
        if (rawNotas) nextSolicitudes.labNotas = rawNotas;
        const cleanStudies = parseCleanStudiesArray(rawEstudios);
        if (cleanStudies.length > 0) {
          createdAuxReqId = await createRequest({
            patientId: patient.id,
            patientNombre: patientDisplayName,
            type: 'laboratorio',
            studies: cleanStudies,
            priority: currentVals.urgencia?.toLowerCase().includes('urgen') ? 'urgente' : 'rutina',
            requestedBy: actor.actorNombre || 'Médico tratante',
            notes: rawNotas || undefined,
          });
        }
      } else if (isImgOrder) {
        const rawEstudios = String(currentVals.estudios || '').trim();
        const rawNotas = String(
          currentVals.indicacionesPreparacion || currentVals.regionAnatomica || currentVals.observaciones || '',
        ).trim();
        nextSolicitudes.imaging = rawEstudios;
        if (rawNotas) nextSolicitudes.imagingNotas = rawNotas;
        const cleanStudies = parseCleanStudiesArray(rawEstudios);
        if (cleanStudies.length > 0) {
          createdAuxReqId = await createRequest({
            patientId: patient.id,
            patientNombre: patientDisplayName,
            type: 'imagenologia',
            studies: cleanStudies,
            priority: currentVals.urgencia?.toLowerCase().includes('urgen') ? 'urgente' : 'rutina',
            requestedBy: actor.actorNombre || 'Médico tratante',
            notes: rawNotas || undefined,
          });
        }
      }

      if (createdAuxReqId) {
        ev.body = JSON.stringify({ ...currentVals, __templateId: tplId, __auxRequestId: createdAuxReqId });
      }

      const nextBitacora = appendAudit(patient, {
        ...actor,
        action: 'nota',
        detalle: `Emisión de ${activeTemplate.title}`,
      });

      await onSave({
        id: patient.id,
        eventosClinicos: updatedEvents,
        ...(isLabOrder || isImgOrder ? { solicitudes: nextSolicitudes } : {}),
        bitacora: nextBitacora,
      });

      // Abrir vista oficial de impresión
      printOfficialByTemplateId(patient, tplId, currentVals, { profile });

      setSaveToast(`Se guardó ${activeTemplate.title} y se abrió la vista oficial.`);
      setTimeout(() => setSaveToast(null), 4000);
    } catch (err) {
      console.error('Error al guardar formato en OrdenesYRecetasTab:', err);
      setSaveError(
        err instanceof Error
          ? `No se pudo guardar ${activeTemplate.title}: ${err.message}`
          : `No se pudo guardar ${activeTemplate.title}. Intenta nuevamente.`,
      );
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

        {saveError && (
          <div className="flex items-center gap-1.5 px-3 py-1 rounded-lg bg-rose-500/20 text-rose-200 border border-rose-400/40 text-xs font-bold shrink-0">
            <AlertCircle className="w-3.5 h-3.5" />
            <span>{saveError}</span>
          </div>
        )}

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
