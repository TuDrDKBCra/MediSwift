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
import { formatBirthDate, formatReceptionDateTime } from '../../utils/datetime';
import { ageLabel } from '../../utils/patientAge';
import { displayFolio } from '../../utils/patientFolio';
import { DateValue } from '../ui/DateValue';
import { PatientScanLinks } from '../PatientScanLinks';
import { StaffAssignmentBar } from '../StaffAssignmentBar';

interface Props {
  patient: Patient;
  isDark?: boolean;
  profile?: UserProfile | null;
  canEditDemographics?: boolean;
  canDelete?: boolean;
  onEditDemographics?: () => void;
  onDelete?: () => void;
  onSavePatient?: (patch: Partial<Patient> & { id: string }) => void | Promise<void>;
  /** En la nota clínica las calculadoras viven en el panel/menú del documento. */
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
  isDark = false,
  profile,
  canEditDemographics,
  canDelete,
  onEditDemographics,
  onDelete,
  onSavePatient,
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
  const bedModalRef = useRef<HTMLDivElement>(null);
  const closeBedModal = useCallback(() => setShowBedModal(false), []);
  useExclusiveOverlay('bed-assignment-modal', showBedModal, closeBedModal);
  useFocusTrap(showBedModal, bedModalRef, { onEscape: closeBedModal });

  const { beds, assignPatientToBed, transferPatientBed, unassignPatientFromBed } = useBedContext();
  const currentBed = beds.find((b) => b.patientId === patient.id || b.id === patient.camaId);
  const availableBeds = beds.filter((b) => b.status === 'disponible' || b.id === currentBed?.id);

  const { fecha, hora } = formatReceptionDateTime(patient.fechaIngreso, patient.horaRecepcion);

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

    const neutralBtnClass =
      'bg-[var(--ms-bg-canvas)] hover:bg-[var(--ms-surface-alt)] text-[var(--ms-text)] border-[var(--ms-border)]';

    const demographicRows = [
      { label: 'Folio', value: displayFolio(patient), mono: true },
      { label: 'Edad / Sexo', value: `${ageLabel(patient)} · ${patient.sexo === 'M' ? 'Masc.' : patient.sexo === 'F' ? 'Fem.' : '—'}` },
      { label: 'Nacimiento', value: formatBirthDate(patient.fechaNacimiento), date: true },
      { label: 'Ingreso', value: `${fecha} · ${hora}`, date: true },
      { label: 'Aseguradora', value: patient.aseguradora || 'Particular' },
      ...(patient.poliza ? [{ label: 'Póliza', value: patient.poliza, mono: true }] : []),
      ...(patient.siniestro ? [{ label: 'Siniestro', value: patient.siniestro, mono: true }] : []),
      ...(patient.habitacion || patient.areaId
        ? [{ label: 'Ubicación', value: patient.habitacion || patient.areaId || '—' }]
        : []),
    ];

    return (
      <div className="space-y-3">
        {/* Ficha demográfica ampliada absorbida desde PatientBanner */}
        <section className="rounded-xl border border-[var(--ms-border)] bg-[var(--ms-bg-canvas)] p-2.5 space-y-2">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-[var(--ms-muted)]">
            Ficha del paciente
          </div>
          <dl className="grid grid-cols-2 gap-x-2 gap-y-1.5 text-xs">
            {demographicRows.map((row) => (
              <div key={row.label} className="min-w-0">
                <dt className="text-[10px] uppercase tracking-wide text-[var(--ms-muted)]">{row.label}</dt>
                <dd
                  className={`font-medium text-[var(--ms-text)] truncate ${
                    row.mono ? 'font-mono text-[11px] tabular-nums' : ''
                  }`}
                  title={row.value}
                >
                  {row.date ? <DateValue value={row.value} /> : row.value}
                </dd>
              </div>
            ))}
          </dl>

          <PatientScanLinks patient={patient} />

          {onSavePatient && (
            <div className="pt-1.5 border-t border-[var(--ms-border)] [&>div>label]:w-full [&>div>label]:flex [&>div>label]:flex-wrap [&>div>label]:items-center [&>div>label]:gap-1.5 [&>div>label>span]:!text-[var(--ms-muted)] [&>div>label>span]:!font-medium [&>div>label>select]:!flex-1 [&>div>label>select]:!min-w-0 [&>div>label>select]:!max-w-full [&>div>label>select]:!bg-[var(--ms-surface)] [&>div>label>select]:!text-[var(--ms-text)] [&>div>label>select]:!border-[var(--ms-border)] [&>div>label>button]:!bg-[var(--ms-surface)] [&>div>label>button]:!text-[var(--ms-text)] [&>div>label>button]:!border-[var(--ms-border)]">
              <StaffAssignmentBar
                patient={patient}
                canEdit={Boolean(profile?.canAssignDoctor) || profile?.role === 'administradora'}
                compact={false}
                onAssign={onSavePatient}
              />
            </div>
          )}
        </section>

        <section className="space-y-1.5">
          <div className="px-1 text-[11px] font-semibold uppercase tracking-wider text-[var(--ms-muted)]">
            Turno y documento
          </div>

          <button
            type="button"
            onClick={() => run(() => setShowBedModal(true))}
            className={`w-full flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-medium transition border min-h-[44px] lg:min-h-[36px] touch-manipulation cursor-pointer ${
              currentBed || patient.camaLabel
                ? 'bg-[var(--ms-brand-soft)] text-[var(--ms-primary)] dark:bg-sky-500/15 dark:text-sky-200 border-[var(--ms-primary)]/30 dark:border-sky-400/30'
                : 'bg-amber-500/10 hover:bg-amber-500/15 text-amber-800 dark:text-amber-200 border-amber-500/30'
            }`}
            title="Gestionar cama o habitación"
          >
            <Bed className="w-4 h-4 shrink-0" aria-hidden />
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
            className={`w-full flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-medium transition border min-h-[44px] lg:min-h-[36px] touch-manipulation cursor-pointer ${neutralBtnClass}`}
            title="Ver o alternar Informe Médico de Aseguradora en vivo"
          >
            <Shield className="w-4 h-4 shrink-0 text-[var(--ms-muted)]" aria-hidden />
            <span className="truncate">Informe Aseguradora</span>
          </button>

          <button
            type="button"
            onClick={() => run(() => openPatientWristbandPrint(patient))}
            className={`w-full flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-medium transition border min-h-[44px] lg:min-h-[36px] touch-manipulation cursor-pointer ${neutralBtnClass}`}
            title="Imprimir brazalete y carátula del expediente"
          >
            <Printer className="w-4 h-4 shrink-0 text-[var(--ms-muted)]" aria-hidden />
            <span className="truncate">Brazalete</span>
          </button>

          {showCalculators && (
            <button
              type="button"
              onClick={() => run(() => setCalculatorsOpen(true))}
              className={`w-full flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-medium transition border min-h-[44px] lg:min-h-[36px] touch-manipulation cursor-pointer ${neutralBtnClass}`}
              title="Calculadoras clínicas (TFG, Déficit de agua, Alvarado, CURB-65)"
            >
              <Calculator className="w-4 h-4 shrink-0 text-[var(--ms-muted)]" aria-hidden />
              <span className="truncate">Calculadoras</span>
            </button>
          )}
        </section>

        {(canEditDemographics && onEditDemographics) || (canDelete && onDelete) ? (
          <section className="pt-2 border-t border-[var(--ms-border)] space-y-1.5">
            <div className="px-1 text-[11px] font-semibold uppercase tracking-wider text-[var(--ms-muted)]">
              Expediente
            </div>
            {canEditDemographics && onEditDemographics && (
              <button
                type="button"
                onClick={() => run(onEditDemographics)}
                className={`w-full flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-medium transition border min-h-[44px] lg:min-h-[36px] touch-manipulation cursor-pointer ${neutralBtnClass}`}
                title="Editar datos demográficos"
              >
                <Pencil className="w-4 h-4 shrink-0 text-[var(--ms-muted)]" aria-hidden />
                <span className="truncate">Editar datos</span>
              </button>
            )}
            {canDelete && onDelete && (
              <button
                type="button"
                onClick={() => run(onDelete)}
                className="w-full flex items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-medium transition border min-h-[44px] lg:min-h-[36px] touch-manipulation cursor-pointer border-rose-500/30 text-rose-700 dark:text-rose-200 bg-rose-500/10 hover:bg-rose-500/18"
                title="Eliminar paciente del sistema (Solo Admin)"
              >
                <Trash2 className="w-4 h-4 shrink-0" aria-hidden />
                <span className="truncate">Eliminar</span>
              </button>
            )}
          </section>
        ) : null}
      </div>
    );
  };

  return (
    <>
      {/* Cajón bajo demanda (abierto desde "Herramientas" en PatientBanner) */}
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
            className="relative z-10 w-80 max-w-[90vw] sm:w-72 h-full max-h-[100dvh] flex flex-col border-l border-[var(--ms-border)] bg-[var(--ms-surface)] text-[var(--ms-text)] shadow-2xl p-3 pb-[max(1rem,env(safe-area-inset-bottom))] animate-in slide-in-from-right duration-200"
          >
            <div className="flex items-center justify-between gap-2 mb-2.5 pb-2 border-b border-[var(--ms-border)] px-1 shrink-0">
              <span id="tools-sheet-title" className="text-xs font-semibold uppercase tracking-wider text-[var(--ms-muted)] truncate">
                Herramientas y ficha
              </span>
              <div className="flex items-center gap-1">
                {onTogglePin && (
                  <button
                    type="button"
                    onClick={onTogglePin}
                    className="hidden lg:inline-flex p-1.5 rounded-xl text-[var(--ms-muted)] hover:text-[var(--ms-text)] hover:bg-[var(--ms-surface-alt)] transition cursor-pointer min-h-[34px] min-w-[34px] items-center justify-center"
                    title="Anclar panel lateral junto al documento"
                    aria-label="Anclar panel lateral"
                  >
                    <Pin className="w-4 h-4" aria-hidden />
                  </button>
                )}
                <button
                  type="button"
                  onClick={closeDrawer}
                  className="p-1.5 rounded-xl min-h-[44px] min-w-[44px] lg:min-h-[34px] lg:min-w-[34px] flex items-center justify-center cursor-pointer transition text-[var(--ms-muted)] hover:text-[var(--ms-text)] hover:bg-[var(--ms-surface-alt)]"
                  aria-label="Cerrar herramientas"
                  title="Cerrar (Esc)"
                >
                  <X className="w-4 h-4" aria-hidden />
                </button>
              </div>
            </div>
            <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain pr-0.5">
              {renderActionItems(true)}
            </div>
          </div>
        </div>
      </OverlayPortal>

      {/* Panel anclado en escritorio (`lg+`) */}
      {pinned && (
        <aside
          className="hidden lg:flex flex-col w-64 shrink-0 min-h-0 h-full border-l border-[var(--ms-border)] bg-[var(--ms-surface)] text-[var(--ms-text)] select-none"
          aria-label="Herramientas del paciente ancladas"
        >
          <div className="flex items-center justify-between gap-2 px-3 py-2 border-b border-[var(--ms-border)] min-h-[42px] shrink-0">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-[var(--ms-muted)] truncate">
              Herramientas y ficha
            </span>
            <div className="flex items-center gap-1">
              {onTogglePin && (
                <button
                  type="button"
                  onClick={onTogglePin}
                  className="p-1.5 rounded-lg transition cursor-pointer bg-[var(--ms-brand-soft)] text-[var(--ms-primary)] dark:bg-sky-500/20 dark:text-sky-200"
                  title="Desanclar (vuelve a cajón bajo demanda)"
                  aria-label="Desanclar panel de herramientas"
                  aria-pressed={true}
                >
                  <PinOff className="w-3.5 h-3.5" aria-hidden />
                </button>
              )}
              <button
                type="button"
                onClick={() => (onCloseTools ? onCloseTools() : onTogglePin?.())}
                className="p-1.5 rounded-lg transition cursor-pointer text-[var(--ms-muted)] hover:text-[var(--ms-text)] hover:bg-[var(--ms-surface-alt)]"
                title="Cerrar panel"
                aria-label="Cerrar panel de herramientas"
              >
                <X className="w-3.5 h-3.5" aria-hidden />
              </button>
            </div>
          </div>

          <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain p-2.5">
            {renderActionItems(false)}
          </div>
        </aside>
      )}

      {calculatorsOpen && (
        <ClinicalCalculatorsModal
          onClose={() => setCalculatorsOpen(false)}
          patient={patient}
          theme={isDark ? darkTheme : lightTheme}
        />
      )}

      <OverlayPortal open={showBedModal}>
        <div
          className="fixed inset-0 bg-black/50 backdrop-blur-[1px] z-[130] flex items-center justify-center p-4"
          onClick={closeBedModal}
          role="dialog"
          aria-modal="true"
          aria-labelledby="bed-modal-title"
        >
          <div
            ref={bedModalRef}
            tabIndex={-1}
            className="w-full max-w-2xl rounded-2xl p-5 border border-[var(--ms-border)] bg-[var(--ms-surface)] text-[var(--ms-text)] shadow-2xl space-y-4 max-h-[85dvh] flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b pb-3 border-[var(--ms-border)]">
              <div className="min-w-0">
                <h3 id="bed-modal-title" className="text-base font-semibold text-[var(--ms-text)]">
                  Gestión de Cama Hospitalaria
                </h3>
                <p className="text-xs text-[var(--ms-muted)] mt-0.5 truncate">
                  Paciente: <span className="font-medium text-[var(--ms-text)]">{patient.nombre}</span>
                </p>
              </div>
              <button
                type="button"
                onClick={closeBedModal}
                className="p-1.5 rounded-xl hover:bg-[var(--ms-surface-alt)] text-[var(--ms-muted)] hover:text-[var(--ms-text)] min-h-[44px] min-w-[44px] lg:min-h-[34px] lg:min-w-[34px] flex items-center justify-center cursor-pointer"
                aria-label="Cerrar gestión de cama"
              >
                <X className="w-4 h-4" aria-hidden />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto space-y-3 pr-1">
              <div className="p-3 rounded-xl bg-[var(--ms-bg-canvas)] border border-[var(--ms-border)] flex flex-wrap items-center justify-between gap-2">
                <div>
                  <span className="text-[11px] text-[var(--ms-muted)] uppercase font-medium tracking-wider">
                    Cama actual
                  </span>
                  <p className="text-sm font-semibold text-[var(--ms-text)]">
                    {currentBed?.label || patient.camaLabel || 'Sin cama asignada actualmente'}
                  </p>
                </div>
                {currentBed && (
                  <button
                    type="button"
                    onClick={handleUnassignBed}
                    className="px-3 py-1.5 rounded-xl text-xs font-medium bg-amber-500/15 text-amber-800 dark:text-amber-200 border border-amber-500/30 hover:bg-amber-500/25 transition min-h-[44px] lg:min-h-[34px] cursor-pointer"
                  >
                    Desocupar cama
                  </button>
                )}
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {availableBeds.map((bed) => {
                  const areaConfig = HOSPITAL_CLINICAL_AREAS.find((a) => a.id === bed.areaId);
                  const isSelected = currentBed?.id === bed.id;
                  return (
                    <button
                      key={bed.id}
                      type="button"
                      onClick={() => handleAssignBed(bed.id)}
                      className={`p-3 rounded-xl border text-left transition flex flex-col justify-between cursor-pointer min-h-[44px] ${
                        isSelected
                          ? 'border-[var(--ms-primary)] dark:border-sky-400 bg-[var(--ms-brand-soft)] dark:bg-sky-500/15'
                          : 'border-[var(--ms-border)] hover:bg-[var(--ms-surface-alt)] bg-[var(--ms-bg-canvas)]'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-1">
                        <span className="text-xs font-semibold font-mono text-[var(--ms-text)]">{bed.code}</span>
                        <span className={`text-[10px] px-1.5 py-0.5 rounded font-medium ${areaConfig?.badgeClass || 'bg-[var(--ms-surface-alt)] text-[var(--ms-muted)]'}`}>
                          {areaConfig?.shortName || bed.areaId}
                        </span>
                      </div>
                      <p className="text-xs font-medium mt-1 truncate text-[var(--ms-text)]">{bed.label}</p>
                      <span className="text-[11px] text-[var(--ms-muted)]">{bed.room}</span>
                      <div className="mt-2 pt-1.5 border-t border-[var(--ms-border)] flex items-center justify-between text-[11px]">
                        <span className={isSelected ? 'text-[var(--ms-primary)] dark:text-sky-300 font-semibold flex items-center gap-1' : 'text-[var(--ms-muted)]'}>
                          {isSelected ? <><Check className="w-3.5 h-3.5" aria-hidden /> Asignada</> : 'Seleccionar'}
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
            <div className="border-t pt-3 border-[var(--ms-border)] flex justify-end">
              <button
                type="button"
                onClick={closeBedModal}
                className="his-btn-secondary !py-1.5 !px-4 !text-xs !min-h-[44px] lg:!min-h-[36px]"
              >
                Cerrar
              </button>
            </div>
          </div>
        </div>
      </OverlayPortal>
    </>
  );
}
