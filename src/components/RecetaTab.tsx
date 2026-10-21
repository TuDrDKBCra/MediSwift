import { useState, useEffect, useMemo } from 'react';
import type { Patient, Med, Theme, RecetaItem } from '../types';
import { TextArea } from './forms';
import { HisPanel } from './ui/HisPanel';
import { MedPickerSection } from './pharmacy/MedPickerSection';
import { printRecetaMedica, physicianFromProfile } from '../utils/clinicalPrint';
import { logoUrl } from '../assets/brand';
import type { UserProfile } from '../types/auth';
import type { PharmacyRequestItem } from '../types/pharmacy';
import {
  Printer,
  AlertTriangle,
  Trash2,
  CheckCircle,
  Sparkles,
  Pill,
  BookOpen,
  ExternalLink,
  Send,
  Loader2,
} from '../constants/icons';
import { openClinicalPrintWindow } from '../utils/clinicalPrintViewer';
import { VademecumViewerModal } from './pharmacy/VademecumViewerModal';
import { SectionLockActions } from './SectionLockActions';
import { useSectionLock } from '../hooks/useSectionLock';
import { hasRecetaData } from '../utils/sectionData';
import { HIGH_FREQUENCY_RX_REGIMENS, type RxTemplate } from '../constants/clinicalMacros';
import { PharmacyRequestsPanel } from './pharmacy/PharmacyRequestsPanel';

interface Props {
  patient: Patient;
  onSave: (patient: Partial<Patient> & { id: string }) => void | Promise<void>;
  onPharmacyRequest?: (items: PharmacyRequestItem[]) => Promise<void>;
  onCancelPharmacyRequest?: (req: import('../types/pharmacy').PharmacyRequest) => Promise<void>;
  pharmacyRequests?: import('../types/pharmacy').PharmacyRequest[];
  theme: Theme;
  medStock?: Med[];
  medStockLoading?: boolean;
  readOnly?: boolean;
  profile?: UserProfile | null;
}

function recetaToString(receta: Patient['receta']): string {
  if (!receta) return '';
  if (typeof receta === 'string') return receta;
  return receta.map((r) => `• ${r.medicamento} — ${r.indicacion}${r.cantidad && r.cantidad > 1 ? ` (Cant: ${r.cantidad})` : ''}`).join('\n');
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
  onCancelPharmacyRequest,
  pharmacyRequests = [],
  theme,
  medStock = [],
  medStockLoading,
  readOnly,
  profile,
}: Props) => {
  const physician = physicianFromProfile(profile);
  const [showVademecum, setShowVademecum] = useState(false);
  const [receta, setReceta] = useState(recetaToString(patient.receta));
  const [structuredItems, setStructuredItems] = useState<RecetaItem[]>(parseRecetaItems(patient.receta));
  const [pendingPharmacy, setPendingPharmacy] = useState<PharmacyRequestItem[]>([]);
  const hasData = useMemo(() => hasRecetaData(patient.receta), [patient.receta]);
  const lock = useSectionLock(hasData, readOnly, patient.id, { preferUnlocked: true });
  const fieldsLocked = lock.isLocked;

  // Alergias del paciente registradas en el expediente
  const patientAllergies = useMemo(() => {
    const fromNom = patient.historiaClinicaNom004?.alergias || '';
    const fromApp = patient.historiaClinicaNom004?.antecedentesPersonalesPatologicos || '';
    return `${fromNom} ${fromApp}`.toLowerCase();
  }, [patient.historiaClinicaNom004]);

  useEffect(() => {
    setReceta(recetaToString(patient.receta));
    setStructuredItems(parseRecetaItems(patient.receta));
    setPendingPharmacy([]);
  }, [patient.id, patient.receta]);

  // Detección automática de posibles reacciones alérgicas con lo que se prescribe
  const allergyWarnings = useMemo(() => {
    if (!patientAllergies || patientAllergies.includes('negad') || patientAllergies.includes('ningun') || patientAllergies.includes('ninguna')) {
      return [];
    }

    const warnings: string[] = [];
    structuredItems.forEach((item) => {
      const medName = item.medicamento.toLowerCase();
      if (
        patientAllergies.includes('penicil') &&
        (medName.includes('penicil') || medName.includes('amoxi') || medName.includes('ampici') || medName.includes('pipera'))
      ) {
        warnings.push(`Alerta de Penicilinas / Betalactámicos: "${item.medicamento}"`);
      } else if (
        patientAllergies.includes('sulfa') &&
        (medName.includes('sulfa') || medName.includes('trime') || medName.includes('bactrim'))
      ) {
        warnings.push(`Alerta de Sulfonamidas: "${item.medicamento}"`);
      } else if (
        patientAllergies.includes('aine') &&
        (medName.includes('ketorol') || medName.includes('ibupro') || medName.includes('diclofe') || medName.includes('naprox') || medName.includes('aspirin') || medName.includes('metamizol') || medName.includes('clonixinato'))
      ) {
        warnings.push(`Alerta de AINEs: "${item.medicamento}"`);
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

  const handleApplyTemplate = (tmpl: RxTemplate) => {
    if (fieldsLocked) return;
    const nextItems = [...structuredItems, ...tmpl.items];
    setStructuredItems(nextItems);
    setReceta(recetaToString(nextItems));
  };

  const [sendingPharmacy, setSendingPharmacy] = useState(false);
  const [pharmacySentSuccess, setPharmacySentSuccess] = useState(false);

  const handleSendToPharmacy = async () => {
    if (!onPharmacyRequest) return;
    // Tomar pendingPharmacy si hay, o transformar structuredItems si están disponibles
    let itemsToSend: PharmacyRequestItem[] = [...pendingPharmacy];
    if (itemsToSend.length === 0 && structuredItems.length > 0) {
      itemsToSend = structuredItems.map((item) => {
        const stockMatch = medStock.find((m) => m.id === item.medId || m.nombre.toLowerCase() === item.medicamento.toLowerCase());
        return {
          medId: item.medId || item.medicamento.toLowerCase().replace(/\s+/g, '-'),
          medicamento: item.medicamento,
          presentacion: stockMatch?.presentacion || 'Unidad estándar',
          indicacion: item.indicacion,
          cantidad: item.cantidad || 1,
        };
      });
    }

    if (itemsToSend.length === 0) return;

    try {
      setSendingPharmacy(true);
      await onPharmacyRequest(itemsToSend);
      setPendingPharmacy([]);
      setPharmacySentSuccess(true);
      setTimeout(() => setPharmacySentSuccess(false), 4000);
    } catch (err) {
      console.error('Error enviando solicitud a farmacia:', err);
    } finally {
      setSendingPharmacy(false);
    }
  };

  const handleSave = async () => {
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
                medId: item.medId || item.medicamento.toLowerCase().replace(/\s+/g, '-'),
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
  };

  const handleCancel = () => {
    setReceta(recetaToString(patient.receta));
    setStructuredItems(parseRecetaItems(patient.receta));
    setPendingPharmacy([]);
    lock.cancelEdit();
  };

  return (
    <div className="space-y-4 max-w-7xl mx-auto w-full">
      {/* Alerta de Alergias destacada */}
      {allergyWarnings.length > 0 && (
        <div className="p-4 rounded-2xl bg-red-600/10 border-2 border-red-500 text-red-600 dark:text-red-400 flex items-start gap-3.5 shadow-md animate-pulse">
          <AlertTriangle className="w-6 h-6 shrink-0 text-red-500 mt-0.5" />
          <div className="text-xs sm:text-sm">
            <p className="font-extrabold uppercase tracking-wide flex items-center gap-1.5">
              ⚠️ ALERTA DE SEGURIDAD FARMACOLÓGICA DEL PACIENTE:
            </p>
            <ul className="mt-1 space-y-0.5 list-disc list-inside font-semibold">
              {allergyWarnings.map((w, idx) => (
                <li key={idx}>{w}</li>
              ))}
            </ul>
          </div>
        </div>
      )}

      {/* Esquemas de Prescripción de Alta Frecuencia 1-Click */}
      {!fieldsLocked && (
        <div className={`p-3.5 rounded-2xl border ${theme.panelAlt} ${theme.border} shadow-xs`}>
          <div className="flex items-center justify-between gap-2 mb-2">
            <span className="text-xs font-black uppercase tracking-wider text-slate-800 dark:text-slate-100 flex items-center gap-1.5">
              <Pill className="w-4 h-4 text-teal-500" />
              Esquemas Terapéuticos Frecuentes (1-Click Prescripción)
            </span>
            <span className="text-[10px] text-slate-500 font-medium">Inserta fármacos y posología estándar</span>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2">
            {HIGH_FREQUENCY_RX_REGIMENS.map((tmpl) => (
              <button
                key={tmpl.id}
                type="button"
                onClick={() => handleApplyTemplate(tmpl)}
                className="p-2.5 min-h-[44px] rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 hover:border-teal-500 hover:shadow-xs text-left transition flex items-center gap-2 group"
              >
                <div className="p-1.5 rounded-lg bg-teal-50 dark:bg-teal-950/50 text-teal-600 dark:text-teal-400 group-hover:scale-110 transition shrink-0">
                  <Sparkles className="w-3.5 h-3.5" />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="text-xs font-bold text-slate-800 dark:text-slate-200 truncate group-hover:text-teal-600 transition">
                    {tmpl.title}
                  </div>
                  <div className="text-[10px] text-slate-500 truncate">
                    {tmpl.items.length} fármaco(s)
                  </div>
                </div>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Disposición ergonómica: 2 columnas en pantallas amplias */}
      <div className={`grid grid-cols-1 ${!fieldsLocked ? 'xl:grid-cols-12' : ''} gap-5 items-start`}>
        {/* Columna Izquierda: Catálogo de Farmacia & Dosificación Rápida */}
        {!fieldsLocked && (
          <div className="xl:col-span-6 space-y-4">
            {medStockLoading && (
              <div className="p-3 rounded-xl bg-teal-500/10 border border-teal-500/20 text-xs text-mdc-teal font-semibold animate-pulse">
                Sincronizando inventario de farmacia en vivo…
              </div>
            )}
            <MedPickerSection
              medStock={medStock}
              theme={theme}
              readOnly={fieldsLocked}
              onAdd={handleAddMed}
              patient={patient}
            />
          </div>
        )}

        {/* Columna Derecha: Hoja de Prescripción Médica y Resumen */}
        <div className={`${!fieldsLocked ? 'xl:col-span-6' : 'w-full'} space-y-4`}>
          <HisPanel
            title="Receta Médica y Prescripción"
            subtitle={`Expediente: ${patient.id} · Paciente: ${patient.nombre}`}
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
                  <div className="flex flex-wrap items-center gap-2">
                    {onPharmacyRequest && (structuredItems.length > 0 || pendingPharmacy.length > 0) && (
                      <button
                        type="button"
                        onClick={handleSendToPharmacy}
                        disabled={sendingPharmacy}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[44px] rounded-xl bg-emerald-600 hover:bg-emerald-700 active:scale-98 text-white font-bold text-xs shadow-xs transition disabled:opacity-60"
                        title="Enviar y descontar de la cola de despacho de Farmacia inmediatamente"
                      >
                        {sendingPharmacy ? (
                          <Loader2 className="w-4 h-4 animate-spin" />
                        ) : (
                          <Send className="w-4 h-4" />
                        )}
                        <span>{sendingPharmacy ? 'Enviando...' : 'Enviar solicitud a Farmacia'}</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => {
                        openClinicalPrintWindow({
                          documentTitle: 'RECETA MÉDICA Y PRESCRIPCIÓN FARMACOLÓGICA',
                          documentSubtitle: 'Dispensación Intrahospitalaria y Ambulatoria',
                          badge: 'RECETA MÉDICA',
                          patient,
                          profile,
                          timestamp: new Date(),
                          sections: [
                            {
                              title: 'INDICACIONES Y MEDICAMENTOS PRESCRITOS',
                              content: receta || 'Sin medicamentos prescritos.',
                              items: structuredItems.map((r, i) => ({
                                label: `${i + 1}. ${r.medicamento}`,
                                value: `${r.indicacion}${r.cantidad && r.cantidad > 1 ? ` (Cantidad: ${r.cantidad})` : ''}`,
                              })),
                            },
                          ],
                        });
                      }}
                      className="his-btn-primary flex items-center gap-1.5 min-h-[44px] bg-gradient-to-r from-teal-600 to-blue-600 font-bold text-xs shadow-xs"
                      title="Abrir receta en nueva ventana con membrete, timestamp y firma digital"
                    >
                      <ExternalLink className="w-4 h-4" />
                      <span>Abrir en Nueva Ventana</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowVademecum(true)}
                      className="inline-flex items-center gap-1.5 px-3 py-2 min-h-[44px] rounded-xl bg-teal-600 hover:bg-teal-700 text-white font-bold text-xs shadow-xs transition"
                      title="Consultar fichas técnicas, dosificación e interacciones"
                    >
                      <BookOpen className="w-4 h-4" />
                      <span>Vademécum</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => printRecetaMedica({ ...patient, receta }, receta, logoUrl, physician)}
                      className="his-btn-print flex items-center gap-1.5 min-h-[44px]"
                      title="Imprimir receta membretada (2 medias cartas por hoja)"
                    >
                      <Printer className="w-4 h-4" strokeWidth={1.75} />
                      <span>Imprimir Receta</span>
                    </button>
                  </div>
                }
              />
            }
          >
            {/* Lista de Medicamentos Estructurados Prescritos */}
            <div className="space-y-3 mb-4">
              <div className="flex items-center justify-between">
                <label className={`text-xs font-extrabold uppercase tracking-wider ${theme.muted} flex items-center gap-1.5`}>
                  <Pill className="w-4 h-4 text-mdc-teal" />
                  Medicamentos en Receta ({structuredItems.length})
                </label>
                {structuredItems.length > 0 && (
                  <span className="text-[11px] font-bold text-teal-700 dark:text-teal-400 bg-teal-500/10 px-2.5 py-1 rounded-full">
                    {structuredItems.length} fármaco(s) listos
                  </span>
                )}
              </div>

              {structuredItems.length === 0 ? (
                <div className={`p-5 rounded-xl border border-dashed text-center ${theme.border} ${theme.panelAlt}`}>
                  <Pill className="w-6 h-6 text-slate-400 mx-auto mb-1.5 opacity-50" />
                  <p className={`text-xs font-semibold ${theme.muted}`}>
                    Aún no ha agregado medicamentos desde el catálogo.
                  </p>
                  {!fieldsLocked && (
                    <p className="text-[11px] text-teal-600 dark:text-teal-400 mt-0.5">
                      Seleccione un fármaco a la izquierda para dosificarlo y añadirlo aquí.
                    </p>
                  )}
                </div>
              ) : (
                <div className="space-y-2">
                  {structuredItems.map((item, idx) => {
                    const isAllergyConflict = allergyWarnings.some((w) =>
                      w.toLowerCase().includes(item.medicamento.toLowerCase())
                    );
                    return (
                      <div
                        key={idx}
                        className={`p-3 rounded-xl border flex items-center justify-between gap-3 text-xs transition shadow-2xs ${
                          isAllergyConflict
                            ? 'bg-red-500/10 border-red-500/50 text-red-700 dark:text-red-300'
                            : `${theme.panelAlt} ${theme.border}`
                        }`}
                      >
                        <div className="min-w-0 flex-1 space-y-0.5">
                          <div className="flex items-center gap-2">
                            <span className="font-extrabold text-sm text-mdc-blue dark:text-mdc-teal">
                              {item.medicamento}
                            </span>
                            {item.cantidad && (
                              <span className="font-bold px-2 py-0.5 rounded-md bg-slate-200 dark:bg-slate-800 text-slate-800 dark:text-slate-200 text-[11px]">
                                Cant: {item.cantidad}
                              </span>
                            )}
                          </div>
                          <p className={`font-medium ${theme.text}`}>
                            👉 {item.indicacion}
                          </p>
                        </div>
                        {!fieldsLocked && (
                          <button
                            type="button"
                            onClick={() => handleRemoveItem(idx)}
                            className="p-2.5 min-h-[44px] min-w-[44px] rounded-xl text-red-500 hover:bg-red-500/15 hover:text-red-600 transition flex items-center justify-center"
                            title="Eliminar de la receta"
                            aria-label={`Eliminar ${item.medicamento} de la receta`}
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Atajos de posologías frecuentes globales */}
            {!fieldsLocked && (
              <div className="mb-3 p-3 rounded-xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200 dark:border-slate-800 space-y-1.5">
                <div className="flex items-center gap-1 text-[11px] font-bold text-slate-500 dark:text-slate-400">
                  <Sparkles className="w-3 h-3 text-mdc-teal" />
                  <span>Insertar texto rápido al final de la receta:</span>
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  {[
                    'Dieta blanda y abundantes líquidos',
                    'Reposo relativo en casa por 48 horas',
                    'Acudir a urgencias en caso de alarma o fiebre persistente',
                    'Cita abierta a urgencias',
                  ].map((p) => (
                    <button
                      key={p}
                      type="button"
                      onClick={() => handleAddQuickPosology(p)}
                      className="px-2 py-1 rounded-lg text-[11px] font-semibold bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 hover:border-mdc-teal text-slate-700 dark:text-slate-200 transition shadow-2xs"
                    >
                      + {p}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Texto de Prescripción e Indicaciones Generales */}
            <TextArea
              label="Texto Completo de Prescripción, Cuidados e Indicaciones"
              name="receta"
              value={receta}
              onChange={(e) => setReceta(e.target.value)}
              theme={theme}
              rows={6}
              placeholder="Medicamento, dosis, vía, frecuencia, duración y recomendaciones generales..."
              readOnly={fieldsLocked}
            />

            {/* Banner de Sincronización con Farmacia */}
            {pharmacySentSuccess && (
              <div className="mt-3 p-3 rounded-xl bg-emerald-500/15 border border-emerald-500/40 flex items-center gap-2.5 text-xs text-emerald-800 dark:text-emerald-300 font-bold shadow-2xs animate-in fade-in">
                <CheckCircle className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                <span>
                  ✓ ¡Solicitud enviada a Farmacia con éxito! Los medicamentos han sido registrados en la cola de despacho.
                </span>
              </div>
            )}

            {pendingPharmacy.length > 0 && !fieldsLocked && (
              <div className="mt-3 p-3 rounded-xl bg-teal-500/10 border border-teal-500/30 flex items-center gap-2.5 text-xs text-teal-800 dark:text-teal-300 font-bold shadow-2xs animate-in fade-in">
                <CheckCircle className="w-4 h-4 text-mdc-teal shrink-0" />
                <span>
                  {pendingPharmacy.length} medicamento(s) se enviarán y descontarán de la farmacia hospitalaria al guardar.
                </span>
              </div>
            )}
          </HisPanel>
        </div>
      </div>

      {pharmacyRequests.length > 0 && onCancelPharmacyRequest && (
        <div className="mt-6">
          <h3 className={`text-sm font-black uppercase mb-3 ${theme.text}`}>Solicitudes de Farmacia</h3>
          <PharmacyRequestsPanel
            theme={theme}
            requests={pharmacyRequests}
            medStock={medStock}
            readOnly={true} // True so the doctor doesn't see 'Accept/Reject' buttons
            onAccept={async () => {}}
            onDispatch={async () => {}}
            onCancel={onCancelPharmacyRequest}
            userRole={profile?.role}
          />
        </div>
      )}

      {showVademecum && (
        <VademecumViewerModal
          theme={theme}
          onClose={() => setShowVademecum(false)}
          onSelectDrug={(drugName) => {
            handleAddQuickPosology(`${drugName} — posología según indicación clínica`);
          }}
        />
      )}
    </div>
  );
};
