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
  ChevronRight,
  ChevronLeft,
  Pencil,
  Trash2,
  X,
} from '../../constants/icons';
import { ClinicalCalculatorsModal } from '../clinical/ClinicalCalculatorsModal';
import { FormatoEditorModal } from '../clinical/FormatoEditorModal';
import { Nom024PrintModal } from '../clinical/Nom024PrintModal';
import { ClinicalActionDropdown } from '../clinical/ClinicalActionDropdown';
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
  onClosePatient?: () => void;
  onOpenHistoriaClinica?: (tipo?: string) => void;
  onSelectClinicalFormat?: (formatId: string) => void;
}

export function PatientQuickToolsRail({
  patient,
  isDark = true,
  profile,
  canEditDemographics,
  canDelete,
  onEditDemographics,
  onDelete,
  onClosePatient,
  onOpenHistoriaClinica,
  onSelectClinicalFormat,
}: Props) {
  const [collapsed, setCollapsed] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem('mediswift_tools_rail_collapsed');
      if (saved !== null) return saved === 'true';
      return true; // rail estrecho por defecto en desktop
    } catch {
      return true;
    }
  });
  const [mobileOpen, setMobileOpen] = useState(false);
  const closeMobile = useCallback(() => setMobileOpen(false), []);
  const toolsPanelRef = useRef<HTMLDivElement>(null);
  useExclusiveOverlay('clinical-tools-mobile', mobileOpen, closeMobile);
  useFocusTrap(mobileOpen, toolsPanelRef, { onEscape: closeMobile });

  const toggleCollapsed = () => {
    setCollapsed((prev) => {
      const next = !prev;
      try {
        localStorage.setItem('mediswift_tools_rail_collapsed', String(next));
      } catch {}
      return next;
    });
  };

  const [showCalculators, setShowCalculators] = useState(false);
  const [showBedModal, setShowBedModal] = useState(false);
  const [showFormatEditor, setShowFormatEditor] = useState(false);
  const [formatEditorId, setFormatEditorId] = useState<string>('sol_lab');
  const [showFormatCatalog, setShowFormatCatalog] = useState(false);

  const { beds, assignPatientToBed, transferPatientBed, unassignPatientFromBed } = useBedContext();
  const currentBed = beds.find((b) => b.patientId === patient.id || b.id === patient.camaId);
  const availableBeds = beds.filter((b) => b.status === 'disponible' || b.id === currentBed?.id);

  const openFormatEditor = (id?: string) => {
    if (onSelectClinicalFormat && id) {
      onSelectClinicalFormat(id);
      return;
    }
    if (id && id.startsWith('hc') && onOpenHistoriaClinica) {
      onOpenHistoriaClinica(id);
      return;
    }
    if (id) setFormatEditorId(id);
    setShowFormatEditor(true);
  };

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

  const railShell = `flex flex-col shrink-0 border-l transition-all duration-200 select-none z-10 min-h-0 ${
        isDark ? 'bg-[#0a1829] border-slate-800 text-slate-200' : 'bg-slate-50 border-slate-200 text-slate-800'
      } ${collapsed ? 'w-12' : 'w-44 xl:w-52'}`;

  return (
    <>
      {/* Phone/tablet: herramientas alcanzables sin robar canvas (no Widgets FAB) */}
      <button
        type="button"
        onClick={() => setMobileOpen(true)}
        className="lg:hidden fixed right-3 z-[50] min-h-[48px] min-w-[48px] rounded-full bg-mdc-navy text-white shadow-xl border border-cyan-400/40 flex items-center justify-center touch-manipulation"
        style={{ bottom: 'calc(4.75rem + env(safe-area-inset-bottom, 0px))' }}
        aria-label="Abrir herramientas del paciente"
        title="Herramientas clínicas"
      >
        <Calculator className="w-5 h-5" aria-hidden />
      </button>

      <OverlayPortal open={mobileOpen}>
        <div className="lg:hidden fixed inset-0 z-[75] flex flex-col justify-end" role="dialog" aria-modal="true" aria-labelledby="tools-sheet-title">
          <button
            type="button"
            className="absolute inset-0 bg-black/50"
            aria-label="Cerrar herramientas"
            onClick={closeMobile}
          />
          <div
            ref={toolsPanelRef}
            tabIndex={-1}
            className={`relative z-10 max-h-[min(70vh,calc(100dvh-5rem))] min-h-0 overflow-y-auto overscroll-contain rounded-t-2xl border-t shadow-2xl p-3 pb-[max(1rem,env(safe-area-inset-bottom))] ${
              isDark ? 'bg-[#0a1829] border-slate-700 text-slate-200' : 'bg-white border-slate-200 text-slate-800'
            }`}
          >
            <div className="flex items-center justify-between mb-2 px-1 shrink-0">
              <span id="tools-sheet-title" className="text-[10px] font-black uppercase tracking-widest text-teal-400">Herramientas</span>
              <button
                type="button"
                onClick={closeMobile}
                className="p-2 rounded-lg min-h-[44px] min-w-[44px] flex items-center justify-center hover:bg-white/10"
                aria-label="Cerrar"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="space-y-1.5">
              <ClinicalActionDropdown
                patient={patient}
                profile={profile}
                buttonLabel="Formatos / Imprimir"
                onOpenFormatEditor={(id) => {
                  closeMobile();
                  openFormatEditor(id);
                }}
                onOpenNom024Modal={() => {
                  closeMobile();
                  setShowFormatCatalog(true);
                }}
                className="w-full"
              />
              <button
                type="button"
                onClick={() => {
                  closeMobile();
                  setShowBedModal(true);
                }}
                className="w-full flex items-center gap-2.5 rounded-xl p-3 text-sm font-semibold border min-h-[48px] touch-manipulation"
              >
                <Bed className="w-4 h-4" /> Asignar / gestionar cama
              </button>
              <button
                type="button"
                onClick={() => {
                  closeMobile();
                  openPatientWristbandPrint(patient);
                }}
                className="w-full flex items-center gap-2.5 rounded-xl p-3 text-sm font-semibold border min-h-[48px] touch-manipulation"
              >
                <Printer className="w-4 h-4" /> Brazalete
              </button>
              <button
                type="button"
                onClick={() => {
                  closeMobile();
                  setShowCalculators(true);
                }}
                className="w-full flex items-center gap-2.5 rounded-xl p-3 text-sm font-semibold border min-h-[48px] touch-manipulation"
              >
                <Calculator className="w-4 h-4" /> Calculadoras
              </button>
              {canEditDemographics && onEditDemographics && (
                <button
                  type="button"
                  onClick={() => {
                    closeMobile();
                    onEditDemographics();
                  }}
                  className="w-full flex items-center gap-2.5 rounded-xl p-3 text-sm font-semibold border min-h-[48px]"
                >
                  <Pencil className="w-4 h-4" /> Editar datos
                </button>
              )}
              {onClosePatient && (
                <button
                  type="button"
                  onClick={() => {
                    closeMobile();
                    onClosePatient();
                  }}
                  className="w-full flex items-center gap-2.5 rounded-xl p-3 text-sm font-bold border border-red-500/60 bg-red-950/60 text-white min-h-[48px]"
                >
                  <X className="w-4 h-4" /> Cerrar paciente
                </button>
              )}
            </div>
          </div>
        </div>
      </OverlayPortal>

    <aside
      className={`hidden lg:flex ${railShell}`}
      aria-label="Herramientas rápidas del paciente"
    >
      <div className="flex items-center justify-between px-2.5 py-2 border-b border-slate-700/50 min-h-[40px]">
        {!collapsed && (
          <span className="text-[10px] font-black uppercase tracking-widest text-teal-400 truncate">
            Herramientas
          </span>
        )}
        <button
          type="button"
          onClick={toggleCollapsed}
          className={`p-1 rounded-md hover:bg-white/10 text-slate-400 hover:text-white transition ${collapsed ? 'mx-auto' : ''}`}
          title={collapsed ? 'Expandir panel de herramientas' : 'Colapsar panel de herramientas'}
          aria-label={collapsed ? 'Expandir panel de herramientas' : 'Colapsar panel de herramientas'}
        >
          {collapsed ? <ChevronLeft className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
        </button>
      </div>

      <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain p-1.5 space-y-1.5 no-scrollbar">
        {!collapsed && (
          <div className="px-1 pt-0.5 text-[9px] font-black uppercase tracking-widest text-teal-500/80">
            Turno
          </div>
        )}

        <ClinicalActionDropdown
          patient={patient}
          profile={profile}
          buttonLabel={collapsed ? '' : 'Formatos / Imprimir'}
          onOpenFormatEditor={openFormatEditor}
          onOpenNom024Modal={() => setShowFormatCatalog(true)}
          className="w-full"
        />

        <button
          type="button"
          onClick={() => setShowBedModal(true)}
          className={`w-full flex items-center gap-2.5 rounded-xl p-2 text-xs font-semibold transition border ${
            currentBed || patient.camaLabel
              ? isDark
                ? 'bg-blue-950/40 hover:bg-blue-900/50 text-blue-300 border-blue-500/40'
                : 'bg-blue-50 hover:bg-blue-100 text-blue-700 border-blue-200 shadow-2xs'
              : isDark
                ? 'bg-amber-950/40 hover:bg-amber-900/50 text-amber-300 border-amber-500/40'
                : 'bg-amber-50 hover:bg-amber-100 text-amber-700 border-amber-200 shadow-2xs'
          } ${collapsed ? 'justify-center' : ''}`}
          title="Gestionar cama o habitación"
        >
          <Bed className="w-4 h-4 shrink-0" />
          {!collapsed && (
            <span className="truncate">
              {currentBed?.label || patient.camaLabel ? `${currentBed?.label || patient.camaLabel}` : 'Asignar Cama'}
            </span>
          )}
        </button>

        <button
          type="button"
          onClick={() => openPatientWristbandPrint(patient)}
          className={`w-full flex items-center gap-2.5 rounded-xl p-2 text-xs font-semibold transition border ${
            isDark
              ? 'bg-slate-900/60 hover:bg-slate-800 text-sky-300 border-sky-500/30'
              : 'bg-white hover:bg-slate-100 text-sky-700 border-sky-200 shadow-2xs'
          } ${collapsed ? 'justify-center' : ''}`}
          title="Imprimir brazalete y carátula del expediente"
        >
          <Printer className="w-4 h-4 shrink-0 text-sky-400" />
          {!collapsed && <span className="truncate">Brazalete</span>}
        </button>

        <button
          type="button"
          onClick={() => setShowCalculators(true)}
          className={`w-full flex items-center gap-2.5 rounded-xl p-2 text-xs font-semibold transition border ${
            isDark
              ? 'bg-slate-900/60 hover:bg-slate-800 text-teal-300 border-teal-500/30'
              : 'bg-white hover:bg-slate-100 text-teal-700 border-teal-200 shadow-2xs'
          } ${collapsed ? 'justify-center' : ''}`}
          title="Calculadoras clínicas (TFG, Déficit de agua, Alvarado, CURB-65)"
        >
          <Calculator className="w-4 h-4 shrink-0 text-teal-400" />
          {!collapsed && <span className="truncate">Calculadoras</span>}
        </button>

        <div className="pt-2 border-t border-slate-700/50 space-y-1.5">
          {!collapsed && (
            <div className="px-1 text-[9px] font-black uppercase tracking-widest text-slate-500">Admin</div>
          )}
          {canEditDemographics && onEditDemographics && (
            <button type="button" onClick={onEditDemographics} className={`w-full flex items-center gap-2.5 rounded-xl p-2 text-xs font-semibold transition border ${
                isDark ? 'bg-slate-900/40 hover:bg-slate-800 text-slate-300 border-slate-700/50' : 'bg-white hover:bg-slate-100 text-slate-700 border-slate-200'
              } ${collapsed ? 'justify-center' : ''}`} title="Editar datos demográficos">
              <Pencil className="w-4 h-4 shrink-0 text-teal-400" />
              {!collapsed && <span className="truncate">Editar Datos</span>}
            </button>
          )}
          {canDelete && onDelete && (
            <button type="button" onClick={onDelete} className={`w-full flex items-center gap-2.5 rounded-xl p-2 text-xs font-semibold transition border border-rose-900/50 text-rose-300 bg-rose-950/30 hover:bg-rose-900/50 ${collapsed ? 'justify-center' : ''}`} title="Eliminar paciente del sistema (Solo Admin)">
              <Trash2 className="w-4 h-4 shrink-0 text-rose-400" />
              {!collapsed && <span className="truncate">Eliminar</span>}
            </button>
          )}
          {onClosePatient && (
            <button type="button" onClick={onClosePatient} className={`w-full flex items-center gap-2.5 rounded-xl p-2 text-xs font-bold transition border border-red-500/60 bg-red-950/60 hover:bg-red-900 text-white ${collapsed ? 'justify-center' : ''}`} title="Cerrar expediente del paciente">
              <X className="w-4 h-4 shrink-0 text-red-300" />
              {!collapsed && <span className="truncate">Cerrar Paciente</span>}
            </button>
          )}
        </div>
      </div>

    </aside>

      {showCalculators && (
        <ClinicalCalculatorsModal onClose={() => setShowCalculators(false)} patient={patient} theme={isDark ? darkTheme : lightTheme} />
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
                        <span className={isSelected ? 'text-teal-300 font-bold' : 'text-slate-400'}>{isSelected ? '✓ Asignada' : 'Seleccionar'}</span>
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

      <FormatoEditorModal isOpen={showFormatEditor} onClose={() => setShowFormatEditor(false)} patient={patient} profile={profile} initialFormatId={formatEditorId} />
      <Nom024PrintModal isOpen={showFormatCatalog} onClose={() => setShowFormatCatalog(false)} patient={patient} theme={isDark ? darkTheme : lightTheme} profile={profile} />
    </>
  );
}
