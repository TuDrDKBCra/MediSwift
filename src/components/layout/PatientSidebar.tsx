import type { Patient, Theme } from '../../types';
import { ESTADOS_PACIENTE } from '../../constants/catalogs';
import { STATUS_CONFIG } from '../../constants/patientStatus';
import { formatReceptionDateTime } from '../../utils/datetime';
import { DateValue } from '../ui/DateValue';
import { X } from '../../constants/icons';
import { Pin, PinOff, Users } from 'lucide-react';
import { useRef, useCallback, useEffect, useState } from 'react';
import { useExclusiveOverlay } from '../../hooks/useExclusiveOverlay';
import { useFocusTrap } from '../../hooks/useFocusTrap';
import { displayFolio } from '../../utils/patientFolio';

interface Props {
  theme: Theme;
  patients: Patient[];
  selectedId: string | null;
  searchQuery: string;
  statusFilter: string;
  isOpen: boolean;
  loading: boolean;
  isDark?: boolean;
  hideDesktopStrip?: boolean;
  onSearchChange: (q: string) => void;
  onStatusFilter: (f: string) => void;
  onSelect: (id: string) => void;
  onClose?: () => void;
  onTogglePin?: () => void;
}

const TRIAGE_DOT_CLASSES: Record<Patient['prioridad'], string> = {
  Rojo: 'bg-rose-500/15 text-rose-700 dark:bg-rose-500/20 dark:text-rose-200 border border-rose-500/30',
  Naranja: 'bg-orange-500/15 text-orange-800 dark:bg-orange-500/20 dark:text-orange-200 border border-orange-500/30',
  Amarillo: 'bg-amber-500/15 text-amber-800 dark:bg-amber-500/20 dark:text-amber-200 border border-amber-500/30',
  Verde: 'bg-emerald-500/15 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-200 border border-emerald-500/30',
  Azul: 'bg-sky-500/15 text-sky-700 dark:bg-sky-500/20 dark:text-sky-200 border border-sky-500/30',
};

function getTriageInitialBadge(prioridad?: Patient['prioridad'] | string | null): {
  cls: string;
  text: string;
} {
  if (prioridad && Object.prototype.hasOwnProperty.call(TRIAGE_DOT_CLASSES, prioridad)) {
    const key = prioridad as Patient['prioridad'];
    return { cls: TRIAGE_DOT_CLASSES[key], text: key[0] };
  }
  const clean = typeof prioridad === 'string' ? prioridad.trim() : '';
  return {
    cls: 'bg-[var(--ms-surface-alt)] text-[var(--ms-muted)] border border-[var(--ms-border)]',
    text: clean ? clean[0].toUpperCase() : '?',
  };
}

export function PatientSidebar({
  theme,
  patients,
  selectedId,
  searchQuery,
  statusFilter,
  isOpen,
  loading,
  hideDesktopStrip = false,
  onSearchChange,
  onStatusFilter,
  onSelect,
  onClose,
  onTogglePin,
}: Props) {
  const panelRef = useRef<HTMLElement>(null);
  const close = useCallback(() => onClose?.(), [onClose]);

  const [isMobileOverlay, setIsMobileOverlay] = useState(false);
  const [canHoverDesktop, setCanHoverDesktop] = useState(true);
  const [isHovered, setIsHovered] = useState(false);
  const hoverLeaveTimer = useRef<number | null>(null);

  useEffect(() => {
    const mqMob = window.matchMedia('(max-width: 767px)');
    const mqHover = window.matchMedia('(hover: hover) and (pointer: fine) and (min-width: 768px)');
    const sync = () => {
      setIsMobileOverlay(mqMob.matches);
      setCanHoverDesktop(mqHover.matches);
    };
    sync();
    mqMob.addEventListener('change', sync);
    mqHover.addEventListener('change', sync);
    return () => {
      mqMob.removeEventListener('change', sync);
      mqHover.removeEventListener('change', sync);
    };
  }, []);

  const overlayActive = isOpen && (isMobileOverlay || hideDesktopStrip);
  useExclusiveOverlay('patients-queue', overlayActive, close);
  useFocusTrap(overlayActive, panelRef, { onEscape: close });

  const handleDesktopEnter = () => {
    if (!canHoverDesktop || isOpen || hideDesktopStrip) return;
    if (hoverLeaveTimer.current) {
      window.clearTimeout(hoverLeaveTimer.current);
      hoverLeaveTimer.current = null;
    }
    setIsHovered(true);
  };

  const handleDesktopLeave = () => {
    if (!canHoverDesktop) return;
    if (hoverLeaveTimer.current) window.clearTimeout(hoverLeaveTimer.current);
    hoverLeaveTimer.current = window.setTimeout(() => {
      const active = document.activeElement;
      if (panelRef.current?.contains(active) && /^(INPUT|SELECT|TEXTAREA)$/.test(active?.tagName || '')) {
        return;
      }
      setIsHovered(false);
    }, 220);
  };

  const showExpandedDesktop = isOpen || isHovered;

  const renderPanelContent = (drawerMode: boolean) => (
    <>
      <div className="px-3 py-2.5 border-b border-[var(--ms-border)] bg-[var(--ms-surface)] flex items-center justify-between gap-2 shrink-0">
        <span className="text-[11px] font-semibold uppercase tracking-wider text-[var(--ms-muted)] truncate">
          Cola ({patients.length})
        </span>
        {drawerMode && onClose ? (
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-xl text-[var(--ms-muted)] hover:text-[var(--ms-text)] hover:bg-[var(--ms-surface-alt)] transition flex items-center justify-center min-h-[44px] min-w-[44px] lg:min-h-[32px] lg:min-w-[32px] cursor-pointer"
            aria-label="Cerrar cola de pacientes"
            title="Cerrar cola de pacientes"
          >
            <X className="w-4 h-4" aria-hidden />
          </button>
        ) : onTogglePin ? (
          <button
            type="button"
            onClick={() => {
              onTogglePin();
              setIsHovered(false);
            }}
            className={`p-1.5 rounded-xl transition cursor-pointer min-h-[44px] min-w-[44px] lg:min-h-[32px] lg:min-w-[32px] flex items-center justify-center border ${
              isOpen
                ? 'bg-[var(--ms-brand-soft)] text-[var(--ms-primary)] dark:bg-sky-500/20 dark:text-sky-200 border-[var(--ms-primary)] dark:border-sky-400/40'
                : 'border-transparent text-[var(--ms-muted)] hover:text-[var(--ms-text)] hover:bg-[var(--ms-surface-alt)]'
            }`}
            title={isOpen ? 'Desanclar cola' : 'Anclar cola'}
            aria-label={isOpen ? 'Desanclar cola de pacientes' : 'Anclar cola de pacientes'}
            aria-pressed={isOpen}
          >
            {isOpen ? <PinOff className="w-3.5 h-3.5" aria-hidden /> : <Pin className="w-3.5 h-3.5" aria-hidden />}
          </button>
        ) : onClose ? (
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-xl text-[var(--ms-muted)] hover:text-[var(--ms-text)] hover:bg-[var(--ms-surface-alt)] transition cursor-pointer min-h-[44px] min-w-[44px] lg:min-h-[32px] lg:min-w-[32px] flex items-center justify-center"
            aria-label="Colapsar cola de pacientes"
            title="Colapsar cola de pacientes"
          >
            <X className="w-4 h-4" aria-hidden />
          </button>
        ) : null}
      </div>

      <div className="p-2.5 border-b border-[var(--ms-border)] bg-[var(--ms-surface)] shrink-0 space-y-2">
        <input
          value={searchQuery}
          onChange={(e) => onSearchChange(e.target.value)}
          placeholder="Buscar nombre o folio…"
          className="w-full px-2.5 py-1.5 text-xs border border-[var(--ms-border)] bg-[var(--ms-bg-canvas)] text-[var(--ms-text)] placeholder:text-[var(--ms-muted)] rounded-xl focus:outline-none focus:ring-2 focus:ring-[var(--ms-primary)] min-h-[44px] lg:min-h-[34px]"
          aria-label="Buscar paciente por folio o nombre"
        />

        <div className="grid grid-cols-2 gap-1">
          {[
            { id: 'Todos', label: 'Todos' },
            { id: 'Urgencias', label: 'Urgencias' },
            { id: 'Hospitalizados', label: 'Hospital' },
            { id: 'Espera consulta', label: 'Espera' },
          ].map((chip) => {
            const isChipActive = statusFilter === chip.id;
            return (
              <button
                key={chip.id}
                type="button"
                onClick={() => onStatusFilter(chip.id)}
                className={`px-2 py-1 rounded-lg text-[11px] font-medium transition text-center truncate cursor-pointer min-h-[44px] lg:min-h-[28px] border ${
                  isChipActive
                    ? 'bg-[var(--ms-primary)] text-[var(--ms-on-primary)] dark:bg-[var(--ms-primary-dark)] dark:text-[var(--ms-on-primary-dark)] border-transparent font-semibold'
                    : 'bg-[var(--ms-bg-canvas)] text-[var(--ms-muted)] hover:text-[var(--ms-text)] hover:bg-[var(--ms-surface-alt)] border-[var(--ms-border)]'
                }`}
              >
                {chip.label}
              </button>
            );
          })}
        </div>

        <select
          value={statusFilter}
          onChange={(e) => onStatusFilter(e.target.value)}
          className="w-full px-2 py-1 text-[11px] border border-[var(--ms-border)] bg-[var(--ms-bg-canvas)] text-[var(--ms-text)] rounded-xl min-h-[44px] lg:min-h-[30px]"
          aria-label="Filtrar por estado específico"
        >
          <option value="Todos">Todos los estados…</option>
          {ESTADOS_PACIENTE.filter((f) => f !== 'Alta' && f !== 'Todos').map((f) => (
            <option key={f} value={f}>{f}</option>
          ))}
        </select>
      </div>

      <div
        className="flex-1 min-h-0 overflow-y-auto overscroll-contain p-2 pb-24 md:pb-4 space-y-1.5"
        aria-busy={loading && patients.length === 0}
      >
        {loading && patients.length === 0 && (
          <div className="space-y-1.5 py-1" role="status" aria-label="Cargando cola de pacientes">
            {[0, 1, 2, 3].map((idx) => (
              <div
                key={idx}
                className="rounded-xl border border-[var(--ms-border)] bg-[var(--ms-surface)] p-2.5 space-y-2 animate-pulse"
              >
                <div className="h-3 w-3/4 rounded bg-[var(--ms-surface-alt)]" />
                <div className="h-2.5 w-1/2 rounded bg-[var(--ms-surface-alt)]" />
              </div>
            ))}
          </div>
        )}
        {!loading && patients.length === 0 && (
          <p className={`text-xs text-center py-6 ${theme.muted}`}>Sin pacientes</p>
        )}
        {patients.map((pat) => {
          const { hora } = formatReceptionDateTime(pat.fechaIngreso, pat.horaRecepcion);
          const statusInfo = Object.prototype.hasOwnProperty.call(STATUS_CONFIG, pat.estado)
            ? STATUS_CONFIG[pat.estado]
            : undefined;
          const triageBadge = getTriageInitialBadge(pat.prioridad);
          const active = selectedId === pat.id;
          return (
            <button
              key={pat.id}
              type="button"
              onClick={() => {
                onSelect(pat.id);
                if (drawerMode) {
                  onClose?.();
                } else {
                  setIsHovered(false);
                }
              }}
              className={`ms-queue-card w-full text-left rounded-xl border p-2.5 transition min-h-[52px] touch-manipulation cursor-pointer ${
                active
                  ? 'border-[var(--ms-primary)] dark:border-[var(--ms-primary-dark)] bg-[var(--ms-brand-soft)] dark:bg-sky-500/15'
                  : 'border-[var(--ms-border)] bg-[var(--ms-surface)] hover:bg-[var(--ms-surface-alt)]'
              }`}
            >
              <div className="flex items-start justify-between gap-1.5">
                <div className="min-w-0">
                  <div className="font-semibold text-xs leading-tight truncate text-[var(--ms-text)]">
                    {pat.nombre}
                  </div>
                  <div className="text-[10.5px] font-mono tabular-nums text-[var(--ms-muted)] mt-0.5 truncate">
                    {displayFolio(pat)}
                  </div>
                </div>
                <div className="flex flex-col items-end gap-1 shrink-0">
                  <span className="text-[10px] tabular-nums text-[var(--ms-muted)]">
                    <DateValue value={hora} />
                  </span>
                  <span
                    className={`inline-flex items-center justify-center px-1.5 py-0.5 text-[10px] font-semibold rounded-full leading-none ${triageBadge.cls}`}
                    title={pat.prioridad || 'Sin triage'}
                  >
                    {triageBadge.text}
                  </span>
                </div>
              </div>
              <div className="mt-1.5 flex items-center gap-1">
                <span
                  className={`inline-block text-[10px] px-1.5 py-0.5 rounded-md font-medium truncate max-w-full border ${
                    statusInfo?.badgeClass ||
                    'bg-[var(--ms-surface-alt)] text-[var(--ms-muted)] border-[var(--ms-border)]'
                  }`}
                >
                  {pat.estado}
                </span>
              </div>
            </button>
          );
        })}
      </div>
    </>
  );

  const isDrawerOpen = isOpen && (isMobileOverlay || hideDesktopStrip);

  return (
    <>
      {/* Móvil (< md) o modo overlay cuando la tira desktop está oculta (ej. en Nota HC) */}
      <aside
        ref={overlayActive ? panelRef : undefined}
        className={`${
          hideDesktopStrip ? '' : 'md:hidden'
        } fixed inset-y-0 left-0 top-[var(--app-header-offset,3.5rem)] h-[calc(100dvh-var(--app-header-offset,3.5rem))] z-[45] border-r border-[var(--ms-border)] bg-[var(--ms-surface)] text-[var(--ms-text)] flex flex-col shadow-2xl transition-colors duration-200 ease-out w-[min(100vw-2.5rem,17.5rem)] sm:w-[230px] ${
          isDrawerOpen
            ? 'translate-x-0 pointer-events-auto visible'
            : '-translate-x-full pointer-events-none invisible'
        }`}
        role="navigation"
        aria-label="Cola de pacientes"
        aria-hidden={!isDrawerOpen}
      >
        {renderPanelContent(true)}
      </aside>

      {/* Escritorio (md+): riel colapsable de 200px sobre --ms-surface */}
      {!hideDesktopStrip && (
        <div
          className={`hidden md:block shrink-0 relative z-[35] min-h-0 self-stretch transition-[width] duration-200 ${
            isOpen ? 'w-[200px]' : 'w-9'
          }`}
          onMouseEnter={handleDesktopEnter}
          onMouseLeave={handleDesktopLeave}
          onFocus={handleDesktopEnter}
          onBlur={(e) => {
            if (!e.currentTarget.contains(e.relatedTarget as Node)) {
              handleDesktopLeave();
            }
          }}
        >
          {!showExpandedDesktop ? (
            <button
              type="button"
              onClick={() => onTogglePin?.()}
              className="w-9 h-full border-r border-[var(--ms-border)] bg-[var(--ms-surface)] text-[var(--ms-muted)] hover:bg-[var(--ms-surface-alt)] hover:text-[var(--ms-text)] flex flex-col items-center justify-center gap-3 py-4 transition cursor-pointer"
              title={`Cola de pacientes (${patients.length}) · Pasa el cursor o haz clic`}
              aria-label={`${patients.length} Cola de pacientes`}
            >
              <Users className="w-4 h-4 shrink-0" aria-hidden />
              <span className="px-1.5 py-0.5 rounded-full bg-[var(--ms-primary)] text-[var(--ms-on-primary)] dark:bg-[var(--ms-primary-dark)] dark:text-[var(--ms-on-primary-dark)] text-[10px] font-semibold leading-none tabular-nums">
                {patients.length}
              </span>
              <span className="text-[10px] font-medium uppercase tracking-widest [writing-mode:vertical-rl] rotate-180 select-none">
                Cola
              </span>
            </button>
          ) : (
            <aside
              ref={!overlayActive ? panelRef : undefined}
              className={`${
                isOpen
                  ? 'relative h-full w-[200px]'
                  : 'absolute inset-y-0 left-0 h-full w-[200px] shadow-xl'
              } border-r border-[var(--ms-border)] bg-[var(--ms-surface)] text-[var(--ms-text)] flex flex-col min-h-0 min-w-0 transition-colors duration-200`}
              role="navigation"
              aria-label="Cola de pacientes"
            >
              {renderPanelContent(false)}
            </aside>
          )}
        </div>
      )}
    </>
  );
}
