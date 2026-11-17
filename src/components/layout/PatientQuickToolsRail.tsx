import { useCallback, useEffect, useRef, useState } from 'react';
import { useExclusiveOverlay } from '../../hooks/useExclusiveOverlay';
import { useFocusTrap } from '../../hooks/useFocusTrap';
import { OverlayPortal } from '../ui/OverlayPortal';
import type { Patient } from '../../types';
import type { UserProfile } from '../../types/auth';
import {
  Calculator,
  Bed,
  Menu,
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
  collapsed = true,
  onToggleCollapsed,
}: Props & { collapsed?: boolean; onToggleCollapsed?: () => void }) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const closeMobile = useCallback(() => setMobileOpen(false), []);
  const toolsPanelRef = useRef<HTMLDivElement>(null);
  useExclusiveOverlay('clinical-tools-mobile', mobileOpen, closeMobile);
  useFocusTrap(mobileOpen, toolsPanelRef, { onEscape: closeMobile });

  const [isHovered, setIsHovered] = useState(false);
  const [canHoverDesktop, setCanHoverDesktop] = useState(true);
  const leaveTimerRef = useRef<number | null>(null);

  useEffect(() => {
    const mq = window.matchMedia('(hover: hover) and (pointer: fine) and (min-width: 1024px)');
    const sync = () => setCanHoverDesktop(mq.matches);
    sync();
    mq.addEventListener('change', sync);
    return () => mq.removeEventListener('change', sync);
  }, []);

  const handleHoverEnter = () => {
    if (!canHoverDesktop || !collapsed) return;
    if (leaveTimerRef.current) {
      window.clearTimeout(leaveTimerRef.current);
      leaveTimerRef.current = null;
    }
    setIsHovered(true);
  };

  const handleHoverLeave = () => {
    if (!canHoverDesktop) return;
    if (leaveTimerRef.current) window.clearTimeout(leaveTimerRef.current);
    leaveTimerRef.current = window.setTimeout(() => {
      setIsHovered(false);
    }, 200);
  };

  const toggleCollapsed = () => {
    if (onToggleCollapsed) {
      onToggleCollapsed();
    }
    setIsHovered(false);
  };

  const isPinned = !collapsed;
  const showFullDesktop = isPinned || isHovered;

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

  const railShell = `flex flex-col border-l transition-all duration-200 select-none min-h-0 h-full ${
    isDark ? 'bg-[#0a1829] border-slate-800 text-slate-200' : 'bg-slate-50 border-slate-200 text-slate-800'
  } ${showFullDesktop ? 'w-52 shadow-2xl' : 'w-12'}`;

  return (
    <>
      {/* Phone/tablet: herramientas alcanzables sin robar canvas */}
      <button
        type="button"
        onClick={() => setMobileOpen(true)}
        className="lg:hidden fixed right-3 z-[50] min-h-[48px] min-w-[48px] rounded-full bg-mdc-navy text-white shadow-xl border border-cyan-400/40 flex items-center justify-center touch-manipulation cursor-pointer"
        style={{ bottom: 'calc(4.75rem + env(safe-area-inset-bottom, 0px))' }}
        aria-label="Abrir herramientas del paciente"
        title="Herramientas clínicas"
      >
        <Menu className="w-5 h-5" aria-hidden />
      </button>

      <OverlayPortal open={mobileOpen}>
        <div className="lg:hidden fixed inset-0 z-[120] flex justify-end" role="dialog" aria-modal="true" aria-labelledby="tools-sheet-title">
          <button
            type="button"
            className="fixed inset-0 bg-black/55 backdrop-blur-xs"
            aria-label="Cerrar herramientas"
            onClick={closeMobile}
          />
          <div
            ref={toolsPanelRef}
            tabIndex={-1}
            className={`relative z-10 w-72 max-w-[85vw] h-full max-h-[100dvh] flex flex-col border-l shadow-2xl p-3 pb-[max(1rem,env(safe-area-inset-bottom))] animate-in slide-in-from-right duration-200 ${
              isDark ? 'bg-[#0a1829] border-slate-700 text-slate-200' : 'bg-white border-slate-200 text-slate-800'
            }`}
          >
            <div className="flex items-center justify-between mb-3 pb-2 border-b border-slate-200 dark:border-slate-700/60 px-1 shrink-0">
              <span id="tools-sheet-title" className="text-[11px] font-black uppercase tracking-widest text-teal-500">Herramientas</span>
              <button
                type="button"
                onClick={closeMobile}
                className="p-2 rounded-lg min-h-[44px] min-w-[44px] flex items-center justify-center hover:bg-slate-200/40 dark:hover:bg-white/10 cursor-pointer"
                aria-label="Cerrar"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain space-y-2 pr-0.5">
              <button
                type="button"
                onClick={() => {
                  closeMobile();
                  setShowBedModal(true);
                }}
                className="w-full flex items-center gap-2.5 rounded-xl p-3 text-sm font-semibold border min-h-[48px] touch-manipulation cursor-pointer"
              >
                <Bed className="w-4 h-4 shrink-0" /> Asignar / gestionar cama
              </button>
              <button
                type="button"
                onClick={() => {
                  closeMobile();
                  window.dispatchEvent(
                    new CustomEvent('mediswift:open-split-insurance', {
                      detail: { patientId: patient.id },
                    }),
                  );
                }}
                className="w-full flex items-center gap-2.5 rounded-xl p-3 text-sm font-semibold border min-h-[48px] touch-manipulation cursor-pointer"
              >
                <Shield className="w-4 h-4 shrink-0 text-cyan-500" /> Informe Aseg.
              </button>
              <button
                type="button"
                onClick={() => {
                  closeMobile();
                  openPatientWristbandPrint(patient);
                }}
                className="w-full flex items-center gap-2.5 rounded-xl p-3 text-sm font-semibold border min-h-[48px] touch-manipulation cursor-pointer"
              >
                <Printer className="w-4 h-4 shrink-0" /> Brazalete
              </button>
              {showCalculators && (
                <button
                  type="button"
                  onClick={() => {
                    closeMobile();
                    setCalculatorsOpen(true);
                  }}
                  className="w-full flex items-center gap-2.5 rounded-xl p-3 text-sm font-semibold border min-h-[48px] touch-manipulation cursor-pointer"
                >
                  <Calculator className="w-4 h-4 shrink-0" /> Calculadoras
                </button>
              )}
              {canEditDemographics && onEditDemographics && (
                <button
                  type="button"
                  onClick={() => {
                    closeMobile();
                    onEditDemographics();
                  }}
                  className="w-full flex items-center gap-2.5 rounded-xl p-3 text-sm font-semibold border min-h-[48px] touch-manipulation cursor-pointer"
                >
                  <Pencil className="w-4 h-4 shrink-0" /> Editar datos
                </button>
              )}
              {canDelete && onDelete && (
                <button
                  type="button"
                  onClick={() => {
                    closeMobile();
                    onDelete();
                  }}
                  className="w-full flex items-center gap-2.5 rounded-xl p-3 text-sm font-semibold border border-rose-900/50 text-rose-300 bg-rose-950/40 min-h-[48px] touch-manipulation cursor-pointer"
                >
                  <Trash2 className="w-4 h-4 shrink-0" /> Eliminar
                </button>
              )}
            </div>
          </div>
        </div>
      </OverlayPortal>

    {/* Escritorio (lg+): abatible automático (48px en reposo, desliza flotante al pasar el cursor) */}
    <div
      className={`hidden lg:block shrink-0 relative z-[35] min-h-0 self-stretch transition-[width] duration-200 ${
        isPinned ? 'w-52' : 'w-12'
      }`}
      onMouseEnter={handleHoverEnter}
      onMouseLeave={handleHoverLeave}
      onFocus={handleHoverEnter}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node)) {
          handleHoverLeave();
        }
      }}
    >
    <aside
      className={`${isPinned ? 'h-full' : 'absolute inset-y-0 right-0 h-full'} ${railShell}`}
      aria-label="Herramientas rápidas del paciente"
    >
      <div className="flex items-center justify-between px-2.5 py-2 border-b border-slate-700/50 min-h-[40px] shrink-0">
        {showFullDesktop && (
          <span className="text-[10px] font-black uppercase tracking-widest text-teal-400 truncate">
            Herramientas
          </span>
        )}
        <button
          type="button"
          onClick={toggleCollapsed}
          className={`p-1.5 rounded-md hover:bg-white/10 transition cursor-pointer ${
            isPinned ? 'text-cyan-300 bg-white/10' : 'text-slate-400 hover:text-white'
          } ${!showFullDesktop ? 'mx-auto' : ''}`}
          title={isPinned ? 'Desanclar herramientas (modo abatible al pasar el cursor)' : 'Anclar panel de herramientas fijo'}
          aria-label={isPinned ? 'Desanclar panel de herramientas' : 'Anclar panel de herramientas fijo'}
          aria-pressed={isPinned}
        >
          {isPinned ? <PinOff className="w-4 h-4" /> : <Pin className="w-4 h-4" />}
        </button>
      </div>

      <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain p-1.5 space-y-1.5 no-scrollbar">
        {showFullDesktop && (
          <div className="px-1 pt-0.5 text-[9px] font-black uppercase tracking-widest text-teal-500/80">
            Turno
          </div>
        )}

        <button
          type="button"
          onClick={() => setShowBedModal(true)}
          className={`w-full flex items-center gap-2.5 rounded-xl p-2 text-xs font-semibold transition border cursor-pointer ${
            currentBed || patient.camaLabel
              ? isDark
                ? 'bg-blue-950/40 hover:bg-blue-900/50 text-blue-300 border-blue-500/40'
                : 'bg-blue-50 hover:bg-blue-100 text-blue-700 border-blue-200 shadow-2xs'
              : isDark
                ? 'bg-amber-950/40 hover:bg-amber-900/50 text-amber-300 border-amber-500/40'
                : 'bg-amber-50 hover:bg-amber-100 text-amber-700 border-amber-200 shadow-2xs'
          } ${!showFullDesktop ? 'justify-center' : ''}`}
          title="Gestionar cama o habitación"
        >
          <Bed className="w-4 h-4 shrink-0" />
          {showFullDesktop && (
            <span className="truncate">
              {currentBed?.label || patient.camaLabel ? `${currentBed?.label || patient.camaLabel}` : 'Asignar Cama'}
            </span>
          )}
        </button>

        <button
          type="button"
          onClick={() => {
            window.dispatchEvent(
              new CustomEvent('mediswift:open-split-insurance', {
                detail: { patientId: patient.id },
              }),
            );
          }}
          className={`w-full flex items-center gap-2.5 rounded-xl p-2 text-xs font-semibold transition border cursor-pointer ${
            isDark
              ? 'bg-slate-900/60 hover:bg-slate-800 text-cyan-300 border-cyan-500/30'
              : 'bg-white hover:bg-slate-100 text-cyan-700 border-cyan-200 shadow-2xs'
          } ${!showFullDesktop ? 'justify-center' : ''}`}
          title="Ver o alternar Informe Médico de Aseguradora en vivo"
        >
          <Shield className="w-4 h-4 shrink-0 text-cyan-400" />
          {showFullDesktop && <span className="truncate">Informe Aseg.</span>}
        </button>

        <button
          type="button"
          onClick={() => openPatientWristbandPrint(patient)}
          className={`w-full flex items-center gap-2.5 rounded-xl p-2 text-xs font-semibold transition border cursor-pointer ${
            isDark
              ? 'bg-slate-900/60 hover:bg-slate-800 text-sky-300 border-sky-500/30'
              : 'bg-white hover:bg-slate-100 text-sky-700 border-sky-200 shadow-2xs'
          } ${!showFullDesktop ? 'justify-center' : ''}`}
          title="Imprimir brazalete y carátula del expediente"
        >
          <Printer className="w-4 h-4 shrink-0 text-sky-400" />
          {showFullDesktop && <span className="truncate">Brazalete</span>}
        </button>

        {showCalculators && (
          <button
            type="button"
            onClick={() => setCalculatorsOpen(true)}
            className={`w-full flex items-center gap-2.5 rounded-xl p-2 text-xs font-semibold transition border cursor-pointer ${
              isDark
                ? 'bg-slate-900/60 hover:bg-slate-800 text-teal-300 border-teal-500/30'
                : 'bg-white hover:bg-slate-100 text-teal-700 border-teal-200 shadow-2xs'
            } ${!showFullDesktop ? 'justify-center' : ''}`}
            title="Calculadoras clínicas (TFG, Déficit de agua, Alvarado, CURB-65)"
          >
            <Calculator className="w-4 h-4 shrink-0 text-teal-400" />
            {showFullDesktop && <span className="truncate">Calculadoras</span>}
          </button>
        )}

        <div className="pt-2 border-t border-slate-700/50 space-y-1.5">
          {showFullDesktop && (
            <div className="px-1 text-[9px] font-black uppercase tracking-widest text-slate-500">Admin</div>
          )}
          {canEditDemographics && onEditDemographics && (
            <button type="button" onClick={onEditDemographics} className={`w-full flex items-center gap-2.5 rounded-xl p-2 text-xs font-semibold transition border cursor-pointer ${
                isDark ? 'bg-slate-900/40 hover:bg-slate-800 text-slate-300 border-slate-700/50' : 'bg-white hover:bg-slate-100 text-slate-700 border-slate-200'
              } ${!showFullDesktop ? 'justify-center' : ''}`} title="Editar datos demográficos">
              <Pencil className="w-4 h-4 shrink-0 text-teal-400" />
              {showFullDesktop && <span className="truncate">Editar Datos</span>}
            </button>
          )}
          {canDelete && onDelete && (
            <button type="button" onClick={onDelete} className={`w-full flex items-center gap-2.5 rounded-xl p-2 text-xs font-semibold transition border border-rose-900/50 text-rose-300 bg-rose-950/30 hover:bg-rose-900/50 cursor-pointer ${!showFullDesktop ? 'justify-center' : ''}`} title="Eliminar paciente del sistema (Solo Admin)">
              <Trash2 className="w-4 h-4 shrink-0 text-rose-400" />
              {showFullDesktop && <span className="truncate">Eliminar</span>}
            </button>
          )}
        </div>
      </div>

    </aside>
    </div>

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
