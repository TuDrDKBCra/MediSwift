import type { Patient, Theme } from '../../types';
import { ESTADOS_PACIENTE } from '../../constants/catalogs';
import { STATUS_CONFIG } from '../../constants/patientStatus';
import { prioridadStyles } from '../../theme/hospitalTheme';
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
  onSearchChange: (q: string) => void;
  onStatusFilter: (f: string) => void;
  onSelect: (id: string) => void;
  onClose?: () => void;
  onTogglePin?: () => void;
}

export function PatientSidebar({
  theme,
  patients,
  selectedId,
  searchQuery,
  statusFilter,
  isOpen,
  loading,
  isDark,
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

  const trapActive = isOpen && isMobileOverlay;
  useExclusiveOverlay('patients-queue', trapActive, close);
  useFocusTrap(trapActive, panelRef, { onEscape: close });

  const handleDesktopEnter = () => {
    if (!canHoverDesktop || isOpen) return;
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

  const renderPanelContent = (mobileDrawerMode: boolean) => (
    <>
      <div
        className={`px-3 py-2.5 border-b flex items-center justify-between gap-2 shrink-0 ${
          isDark ? 'bg-slate-900 border-slate-700' : 'bg-slate-200 border-slate-300'
        }`}
      >
        <span className={`text-[10px] font-bold uppercase tracking-widest truncate ${isDark ? 'text-slate-300' : 'text-slate-700'}`}>
          Cola de urgencias ({patients.length})
        </span>
        {mobileDrawerMode && onClose ? (
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-lg text-slate-500 hover:text-slate-900 dark:hover:text-white hover:bg-slate-300 dark:hover:bg-slate-700/50 transition flex items-center gap-1 text-xs font-semibold min-h-[40px] min-w-[40px] justify-center cursor-pointer"
            aria-label="Cerrar panel de pacientes"
            title="Cerrar panel de pacientes"
          >
            <X className="w-4 h-4" />
          </button>
        ) : onTogglePin ? (
          <button
            type="button"
            onClick={() => {
              onTogglePin();
              setIsHovered(false);
            }}
            className={`p-1.5 rounded-lg transition cursor-pointer min-h-[34px] min-w-[34px] flex items-center justify-center ${
              isOpen
                ? 'bg-sky-500/20 text-sky-400 border border-sky-400/40'
                : 'text-slate-500 hover:text-slate-900 dark:hover:text-white hover:bg-slate-300/40 dark:hover:bg-slate-700/50'
            }`}
            title={isOpen ? 'Desanclar cola (modo abatible al pasar el cursor)' : 'Anclar cola fija'}
            aria-label={isOpen ? 'Desanclar cola de pacientes' : 'Anclar cola de pacientes'}
            aria-pressed={isOpen}
          >
            {isOpen ? <PinOff className="w-3.5 h-3.5" /> : <Pin className="w-3.5 h-3.5" />}
          </button>
        ) : onClose ? (
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 dark:hover:text-white hover:bg-slate-300 dark:hover:bg-slate-700/50 transition cursor-pointer"
            aria-label="Colapsar panel de pacientes"
            title="Colapsar panel de pacientes"
          >
            <X className="w-4 h-4" />
          </button>
        ) : null}
      </div>

      <div className={`p-3 border-b shrink-0 ${isDark ? 'bg-slate-900/50 border-slate-700' : 'bg-slate-50 border-slate-200'}`}>
        <input
          value={searchQuery}
          onChange={(e) => onSearchChange(e.target.value)}
          placeholder="Buscar nombre o folio…"
          className={`w-full px-3 py-2 text-sm border rounded-lg focus:ring-2 focus:ring-mdc-teal min-h-[42px] ${theme.input}`}
          aria-label="Buscar paciente por folio o nombre"
        />

        <div className="grid grid-cols-2 gap-1.5 mt-2.5">
          {[
            { id: 'Todos', label: 'Todos' },
            { id: 'Urgencias', label: 'Urgencias' },
            { id: 'Hospitalizados', label: 'Hospitalizados' },
            { id: 'Espera consulta', label: 'Espera consulta' },
          ].map((chip) => {
            const isChipActive = statusFilter === chip.id;
            return (
              <button
                key={chip.id}
                type="button"
                onClick={() => onStatusFilter(chip.id)}
                className={`px-2 py-1.5 rounded-lg text-xs font-bold transition-all text-center truncate cursor-pointer ${
                  isChipActive
                    ? 'bg-blue-600 text-white shadow-xs ring-1 ring-white/30 font-black'
                    : 'bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700 border border-slate-300 dark:border-slate-700'
                }`}
              >
                {chip.label}
              </button>
            );
          })}
        </div>

        <div className="mt-2">
          <select
            value={statusFilter}
            onChange={(e) => onStatusFilter(e.target.value)}
            className={`w-full px-2 py-1.5 text-[11px] border rounded-lg ${theme.input}`}
            aria-label="Filtrar por estado específico"
          >
            <option value="Todos">Filtro detallado…</option>
            {ESTADOS_PACIENTE.filter((f) => f !== 'Alta').map((f) => (
              <option key={f} value={f}>{f}</option>
            ))}
          </select>
        </div>
      </div>

      <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain p-2 pb-24 md:pb-4">
        {loading && <p className={`text-xs text-center py-6 ${theme.muted}`}>Cargando…</p>}
        {!loading && patients.length === 0 && (
          <p className={`text-xs text-center py-6 ${theme.muted}`}>Sin pacientes</p>
        )}
        <div className="space-y-2">
          {patients.map((pat) => {
            const { hora } = formatReceptionDateTime(pat.fechaIngreso, pat.horaRecepcion);
            const statusInfo = STATUS_CONFIG[pat.estado];
            const active = selectedId === pat.id;
            return (
              <button
                key={pat.id}
                type="button"
                onClick={() => {
                  onSelect(pat.id);
                  if (mobileDrawerMode) {
                    onClose?.();
                  } else {
                    setIsHovered(false);
                  }
                }}
                className={`w-full text-left rounded-xl border p-3 transition min-h-[56px] touch-manipulation cursor-pointer ${
                  active
                    ? 'border-sky-400 bg-sky-50 dark:bg-sky-950/40 ring-1 ring-sky-300/60'
                    : isDark
                      ? 'border-slate-700 hover:bg-slate-800 active:bg-slate-700'
                      : 'border-slate-200 hover:bg-blue-50 active:bg-blue-100'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className={`font-extrabold text-sm leading-tight truncate ${theme.text}`}>
                      {pat.nombre}
                    </div>
                    <div className="text-[11px] font-mono text-mdc-blue mt-0.5 font-bold">
                      {displayFolio(pat)}
                    </div>
                  </div>
                  <div className="flex flex-col items-end gap-1 shrink-0">
                    <span className="text-[10px] font-bold text-mdc-gold"><DateValue value={hora} /></span>
                    <span
                      className={`inline-block px-1.5 py-0.5 text-[10px] rounded-full font-bold ${pat.prioridad ? prioridadStyles[pat.prioridad] : 'bg-slate-100 text-slate-500 dark:bg-slate-800 dark:text-slate-400'}`}
                    >
                      {pat.prioridad ? pat.prioridad[0] : '?'}
                    </span>
                  </div>
                </div>
                <div className="mt-1.5 flex items-center gap-1.5">
                  <span
                    className={`inline-block text-[9px] px-1.5 py-0.5 rounded font-bold border ${
                      statusInfo?.badgeClass || 'bg-slate-100 text-slate-700'
                    }`}
                  >
                    {pat.estado}
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </>
  );

  return (
    <>
      {/* Móvil (< md): drawer deslizable fuera del flujo */}
      <aside
        ref={isMobileOverlay ? panelRef : undefined}
        className={`md:hidden fixed inset-y-0 left-0 top-[var(--app-header-offset,3.5rem)] h-[calc(100dvh-var(--app-header-offset,3.5rem))] z-[45] border-r flex flex-col his-sidebar shadow-2xl transition-transform duration-200 ease-out w-[min(100vw-2.5rem,20rem)] sm:w-80 ${
          isOpen ? 'translate-x-0 pointer-events-auto' : '-translate-x-full pointer-events-none'
        }`}
        role="navigation"
        aria-label="Cola de pacientes"
        aria-hidden={!isOpen}
      >
        {renderPanelContent(true)}
      </aside>

      {/* Escritorio (md+): abatible automático; pestaña estrecha (w-9) que abre el panel flotante al pasar el cursor */}
      <div
        className={`hidden md:block shrink-0 relative z-[35] min-h-0 self-stretch transition-[width] duration-200 ${
          isOpen ? 'w-80' : 'w-9'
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
            className={`w-9 h-full border-r flex flex-col items-center justify-center gap-3 py-4 transition cursor-pointer ${
              isDark
                ? 'bg-[#0a1829] border-slate-800 text-slate-300 hover:bg-slate-900 hover:text-cyan-300'
                : 'bg-slate-100 border-slate-300 text-slate-700 hover:bg-slate-200 hover:text-sky-700'
            }`}
            title={`Cola de urgencias (${patients.length}) · Pasa el cursor para desplegar`}
            aria-label={`Desplegar cola de urgencias (${patients.length})`}
          >
            <Users className="w-4 h-4 shrink-0" />
            <span className="px-1 py-0.5 rounded-full bg-blue-600 text-white text-[9px] font-black leading-none">
              {patients.length}
            </span>
            <span className="text-[10px] font-black uppercase tracking-widest [writing-mode:vertical-rl] rotate-180 select-none">
              Cola
            </span>
          </button>
        ) : (
          <aside
            ref={!isMobileOverlay ? panelRef : undefined}
            className={`${isOpen ? 'relative h-full w-80' : 'absolute inset-y-0 left-0 h-full w-80 shadow-2xl'} border-r flex flex-col his-sidebar min-h-0 min-w-0 transition-all duration-200`}
            role="navigation"
            aria-label="Cola de pacientes"
          >
            {renderPanelContent(false)}
          </aside>
        )}
      </div>
    </>
  );
}
