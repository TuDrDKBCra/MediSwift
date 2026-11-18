import { useCallback, useRef, useState } from 'react';
import { useExclusiveOverlay } from '../../hooks/useExclusiveOverlay';
import { useFocusTrap } from '../../hooks/useFocusTrap';
import { OverlayPortal } from '../ui/OverlayPortal';
import type { Patient } from '../../types';
import type { UserProfile } from '../../types/auth';
import {
  Calculator,
  Bed,
  Printer,
  Shield,
  Pencil,
  Trash2,
  X,
} from '../../constants/icons';
import { Check, Pin, PinOff } from 'lucide-react';
import { ClinicalCalculatorsModal } from '../clinical/ClinicalCalculatorsModal';
import { openPatientWristbandPrint } from '../../utils/wristbandPrint';
import { useBedContext } from '../../contexts/BedContext';
import { HOSPITAL_CLINICAL_AREAS } from '../../types/beds';
import { lightTheme, darkTheme } from '../../theme/hospitalTheme';

interface Props {
  patient: Patient;
  isDark?: boolean;
  profile?: UserProfile | null;
  canEditDemographics?: boolean;
  canDelete?: boolean;
  onEditDemographics?: () => void;
  onDelete?: () => void;
  /** En la nota clínica las calculadoras viven en la cabecera de la hoja, para no duplicarlas. */
  showCalculators?: boolean;
  /** Cajón flotante bajo demanda (abierto desde el banner superior en escritorio y móvil). */
  drawerOpen?: boolean;
  onCloseDrawer?: () => void;
  /** Estado anclado lateral en escritorio (`lg+`). */
  pinned?: boolean;
  onTogglePin?: () => void;
  onCloseTools?: () => void;
}

export function PatientQuickToolsRail({
  patient,
  isDark = true,
  profile,
  canEditDemographics,
  canDelete,
  onEditDemographics,
  onDelete,
  showCalculators = true,
  drawerOpen = false,
  onCloseDrawer,
  pinned = false,
  onTogglePin,
  onCloseTools,
}: Props) {
  const closeDrawer = useCallback(() => {
    onCloseDrawer?.();
  }, [onCloseDrawer]);

  const toolsPanelRef = useRef<HTMLDivElement>(null);
  useExclusiveOverlay('clinical-tools-drawer', drawerOpen, closeDrawer);
  useFocusTrap(drawerOpen, toolsPanelRef, { onEscape: closeDrawer });

  const [calculatorsOpen, setCalculatorsOpen] = useState(false);
  const [showBedModal, setShowBedModal] = useState(false);
  const { beds, assignPatientToBed, transferPatientBed, unassignPatientFromBed } = useBedContext();
  const currentBed = beds.find((b) => b.patientId === patient.id || b.id === patient.camaId);
  const availableBeds = beds.filter((b) => b.status === 'disponible' || b.id === currentBed?.id);

  const handleAssignBed = async (targetBedId: string) => {
    try {
      if (currentBed && currentBed.id !== targetBedId) {
        await transferPatientBed(currentBed.id, targetBedId, patient, profile?.nombre);
      } else {
        await assignPatientToBed(targetBedId, patient, profile?.nombre);
      }
      setShowBedModal(false);
    } catch (e) {
      console.error('Error assigning bed:', e);
    }
  };

  const handleUnassignBed = async () => {
    if (!currentBed) return;
    try {
      await unassignPatientFromBed(currentBed.id, 'limpieza');
      setShowBedModal(false);
    } catch (e) {
      console.error('Error unassigning bed:', e);
    }
  };

  const renderActionItems = (closeAfterAction: boolean) => {
    const run = (fn: () => void) => {
      if (closeAfterAction) closeDrawer();
      fn();
    };

    const neutralBtnClass = isDark
      ? 'bg-slate-900/70 hover:bg-slate-800 text-slate-200 border-slate-700/70'
      : 'bg-white hover:bg-slate-100 text-slate-800 border-slate-200 shadow-2xs';

    return (
      <>
        <div className="px-1 pt-0.5 text-[10px] font-black uppercase tracking-widest text-teal-500/90">
          Turno y documento
        </div>

        <button
          type="button"
          onClick={() => run(() => setShowBedModal(true))}
          className={`w-full flex items-center gap-2.5 rounded-xl p-2.5 text-xs font-semibold transition border min-h-[42px] touch-manipulation cursor-pointer ${
            currentBed || patient.camaLabel
              ? isDark
                ? 'bg-blue-950/50 hover:bg-blue-900/60 text-blue-300 border-blue-500/40'
                : 'bg-blue-50 hover:bg-blue-100 text-blue-700 border-blue-200 shadow-2xs'
              : isDark
                ? 'bg-amber-950/40 hover:bg-amber-900/50 text-amber-300 border-amber-500/40'
                : 'bg-amber-50 hover:bg-amber-100 text-amber-700 border-amber-200 shadow-2xs'
          }`}
          title="Gestionar cama o habitación"
        >
          <Bed className="w-4 h-4 shrink-0" />
          <span className="truncate">
            {currentBed?.label || patient.camaLabel ? `${currentBed?.label || patient.camaLabel}` : 'Asignar cama'}
          </span>
        </button>

        <button
          type="button"
          onClick={() =>
            run(() => {
              window.dispatchEvent(
                new CustomEvent('mediswift:open-split-insurance', {
                  detail: { patientId: patient.id },
                }),
              );
            })
          }
          className={`w-full flex items-center gap-2.5 rounded-xl p-2.5 text-xs font-semibold transition border min-h-[42px] touch-manipulation cursor-pointer ${neutralBtnClass}`}
          title="Ver o alternar Informe Médico de Aseguradora en vivo"
        >
          <Shield className="w-4 h-4 shrink-0 text-cyan-500" />
          <span className="truncate">Informe Aseg.</span>
        </button>

        <button
          type="button"
          onClick={() => run(() => openPatientWristbandPrint(patient))}
          className={`w-full flex items-center gap-2.5 rounded-xl p-2.5 text-xs font-semibold transition border min-h-[42px] touch-manipulation cursor-pointer ${neutralBtnClass}`}
          title="Imprimir brazalete y carátula del expediente"
        >
          <Printer className="w-4 h-4 shrink-0 text-sky-500" />
          <span className="truncate">Brazalete</span>
        </button>

        {showCalculators && (
          <button
            type="button"
            onClick={() => run(() => setCalculatorsOpen(true))}
            className={`w-full flex items-center gap-2.5 rounded-xl p-2.5 text-xs font-semibold transition border min-h-[42px] touch-manipulation cursor-pointer ${neutralBtnClass}`}
            title="Calculadoras clínicas (TFG, Déficit de agua, Alvarado, CURB-65)"
          >
            <Calculator className="w-4 h-4 shrink-0 text-teal-500" />
            <span className="truncate">Calculadoras</span>
          </button>
        )}

        {(canEditDemographics && onEditDemographics) || (canDelete && onDelete) ? (
          <div className={`pt-2 mt-1 border-t space-y-1.5 ${isDark ? 'border-slate-700/60' : 'border-slate-200'}`}>
            <div className="px-1 text-[10px] font-black uppercase tracking-widest text-slate-500">
              Expediente
            </div>
            {canEditDemographics && onEditDemographics && (
              <button
                type="button"
                onClick={() => run(onEditDemographics)}
                className={`w-full flex items-center gap-2.5 rounded-xl p-2.5 text-xs font-semibold transition border min-h-[42px] touch-manipulation cursor-pointer ${neutralBtnClass}`}
                title="Editar datos demográficos"
              >
                <Pencil className="w-4 h-4 shrink-0 text-teal-500" />
                <span className="truncate">Editar datos</span>
              </button>
            )}
            {canDelete && onDelete && (
              <button
                type="button"
                onClick={() => run(onDelete)}
                className={`w-full flex items-center gap-2.5 rounded-xl p-2.5 text-xs font-semibold transition border min-h-[42px] touch-manipulation cursor-pointer ${
                  isDark
                    ? 'border-rose-900/50 text-rose-300 bg-rose-950/30 hover:bg-rose-900/50'
                    : 'border-rose-200 text-rose-700 bg-rose-50 hover:bg-rose-100'
                }`}
                title="Eliminar paciente del sistema (Solo Admin)"
              >
                <Trash2 className="w-4 h-4 shrink-0 text-rose-500" />
                <span className="truncate">Eliminar</span>
              </button>
            )}
          </div>
        ) : null}
      </>
    );
  };

  return (
    <>
      {/* Cajón bajo demanda (se abre desde "Herramientas" en la barra superior; nunca invade el scrollbar) */}
      <OverlayPortal open={drawerOpen}>
        <div
          className={`fixed inset-0 z-[120] flex justify-end ${pinned ? 'lg:hidden' : ''}`}
          role="dialog"
          aria-modal="true"
          aria-labelledby="tools-sheet-title"
        >
          <button
            type="button"
            className="fixed inset-0 bg-black/40 backdrop-blur-[1px]"
            aria-label="Cerrar herramientas"
            onClick={closeDrawer}
          />
          <div
            ref={toolsPanelRef}
            tabIndex={-1}
            className={`relative z-10 w-72 max-w-[85vw] sm:w-64 h-full max-h-[100dvh] flex flex-col border-l shadow-2xl p-3 pb-[max(1rem,env(safe-area-inset-bottom))] animate-in slide-in-from-right duration-200 ${
              isDark ? 'bg-[#0a1829] border-slate-700 text-slate-200' : 'bg-slate-50 border-slate-200 text-slate-800'
            }`}
          >
            <div className={`flex items-center justify-between gap-2 mb-2.5 pb-2 border-b px-1 shrink-0 ${
              isDark ? 'border-slate-700/70' : 'border-slate-200'
            }`}>
              <span id="tools-sheet-title" className="text-[11px] font-black uppercase tracking-widest text-teal-500 truncate">
                Herramientas
              </span>
              <div className="flex items-center gap-1">
                {onTogglePin && (
                  <button
                    type="button"
                    onClick={onTogglePin}
                    className={`hidden lg:inline-flex p-1.5 rounded-lg transition cursor-pointer ${
                      isDark ? 'text-slate-400 hover:text-white hover:bg-white/10' : 'text-slate-500 hover:text-slate-900 hover:bg-slate-200/70'
                    }`}
                    title="Anclar panel lateral junto al documento"
                    aria-label="Anclar panel lateral"
                  >
                    <Pin className="w-4 h-4" />
                  </button>
                )}
                <button
                  type="button"
                  onClick={closeDrawer}
                  className={`p-1.5 rounded-lg min-h-[36px] min-w-[36px] flex items-center justify-center cursor-pointer transition ${
                    isDark ? 'hover:bg-white/10 text-slate-300' : 'hover:bg-slate-200/70 text-slate-600'
                  }`}
                  aria-label="Cerrar herramientas"
                  title="Cerrar (Esc)"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>
            <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain space-y-2 pr-0.5">
              {renderActionItems(true)}
            </div>
          </div>
        </div>
      </OverlayPortal>

      {/* Panel anclado en escritorio (`lg+`), separado del scrollbar de <main> */}
      {pinned && (
        <aside
          className={`hidden lg:flex flex-col w-60 shrink-0 min-h-0 h-full border-l select-none ${
            isDark ? 'bg-[#0a1829] border-slate-800 text-slate-200' : 'bg-slate-50 border-slate-200 text-slate-800'
          }`}
          aria-label="Herramientas del paciente ancladas"
        >
          <div className={`flex items-center justify-between gap-2 px-3 py-2 border-b min-h-[42px] shrink-0 ${
            isDark ? 'border-slate-700/60' : 'border-slate-200'
          }`}>
            <span className="text-[10px] font-black uppercase tracking-widest text-teal-500 truncate">
              Herramientas
            </span>
            <div className="flex items-center gap-1">
              {onTogglePin && (
                <button
                  type="button"
                  onClick={onTogglePin}
                  className={`p-1.5 rounded-md transition cursor-pointer ${
                    isDark ? 'text-cyan-300 bg-white/10 hover:bg-white/15' : 'text-cyan-700 bg-cyan-50 hover:bg-cyan-100'
                  }`}
                  title="Desanclar (vuelve a cajón bajo demanda)"
                  aria-label="Desanclar panel de herramientas"
                  aria-pressed={true}
                >
                  <PinOff className="w-3.5 h-3.5" />
                </button>
              )}
              <button
                type="button"
                onClick={() => (onCloseTools ? onCloseTools() : onTogglePin?.())}
                className={`p-1.5 rounded-md transition cursor-pointer ${
                  isDark ? 'text-slate-400 hover:text-white hover:bg-white/10' : 'text-slate-500 hover:text-slate-900 hover:bg-slate-200/70'
                }`}
                title="Cerrar panel"
                aria-label="Cerrar panel de herramientas"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain p-2.5 space-y-2">
            {renderActionItems(false)}
          </div>
        </aside>
      )}

      {calculatorsOpen && (
        <ClinicalCalculatorsModal onClose={() => setCalculatorsOpen(false)} patient={patient} theme={isDark ? darkTheme : lightTheme} />
      )}

      {showBedModal && (
        <div className="fixed inset-0 bg-black/60 z-[85] flex items-center justify-center p-4" onClick={() => setShowBedModal(false)} role="dialog" aria-modal="true">
          <div className={`w-full max-w-2xl rounded-2xl p-5 border shadow-2xl space-y-4 max-h-[85vh] flex flex-col ${
              isDark ? 'bg-slate-900 border-slate-700 text-white' : 'bg-white border-slate-300 text-slate-900'
            }`} onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between border-b pb-3 border-slate-200 dark:border-slate-800">
              <div>
                <h3 className="text-base font-black">Gestión de Cama Hospitalaria</h3>
                <p className="text-xs text-slate-400 mt-0.5">Paciente: <span className="font-bold text-teal-300">{patient.nombre}</span></p>
              </div>
              <button type="button" onClick={() => setShowBedModal(false)} className="p-1 rounded-lg hover:bg-slate-800 text-slate-400 hover:text-white"><X className="w-5 h-5" /></button>
            </div>
            <div className="flex-1 overflow-y-auto space-y-3 pr-1">
              <div className="p-3 rounded-xl bg-slate-800/60 border border-slate-700 flex items-center justify-between">
                <div>
                  <span className="text-xs text-slate-400 uppercase font-bold tracking-wider">Cama Actual:</span>
                  <p className="text-sm font-black text-teal-300">{currentBed?.label || patient.camaLabel || 'Sin cama asignada actualmente'}</p>
                </div>
                {currentBed && (
                  <button type="button" onClick={handleUnassignBed} className="px-3 py-1.5 rounded-lg text-xs font-bold bg-amber-500/20 text-amber-300 border border-amber-500/40 hover:bg-amber-500/30 transition">Desocupar Cama</button>
                )}
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {availableBeds.map((bed) => {
                  const areaConfig = HOSPITAL_CLINICAL_AREAS.find((a) => a.id === bed.areaId);
                  const isSelected = currentBed?.id === bed.id;
                  return (
                    <button key={bed.id} type="button" onClick={() => handleAssignBed(bed.id)} className={`p-3 rounded-xl border text-left transition flex flex-col justify-between ${
                        isSelected ? 'border-teal-400 bg-teal-500/20 ring-2 ring-teal-400' : 'border-slate-700 hover:border-slate-500 bg-slate-800/60'
                      }`}>
                      <div className="flex items-start justify-between gap-1">
                        <span className="text-xs font-black font-mono">{bed.code}</span>
                        <span className={`text-[10px] px-1.5 py-0.5 rounded font-bold ${areaConfig?.badgeClass || 'bg-slate-700 text-slate-300'}`}>{areaConfig?.shortName || bed.areaId}</span>
                      </div>
                      <p className="text-xs font-bold mt-1 truncate">{bed.label}</p>
                      <span className="text-[11px] text-slate-400">{bed.room}</span>
                      <div className="mt-2 pt-1 border-t border-slate-700/60 flex items-center justify-between text-[11px]">
                        <span className={isSelected ? 'text-teal-300 font-bold flex items-center gap-1' : 'text-slate-400'}>
                          {isSelected ? <><Check className="w-3.5 h-3.5" /> Asignada</> : 'Seleccionar'}
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
            <div className="border-t pt-3 border-slate-700 flex justify-end">
              <button type="button" onClick={() => setShowBedModal(false)} className="px-4 py-2 rounded-xl text-xs font-bold bg-slate-800 hover:bg-slate-700 text-white transition">Cerrar</button>
            </div>
          </div>
        </div>
      )}

    </>
  );
}
