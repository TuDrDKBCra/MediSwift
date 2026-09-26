import type { Patient, Theme } from '../../types';
import { ESTADOS_PACIENTE } from '../../constants/catalogs';
import { STATUS_CONFIG } from '../../constants/patientStatus';
import { prioridadStyles } from '../../theme/hospitalTheme';
import { formatReceptionDateTime } from '../../utils/datetime';
import { ChevronLeft } from '../../constants/icons';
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
}: Props) {
  const panelRef = useRef<HTMLElement>(null);
  const close = useCallback(() => onClose?.(), [onClose]);
  const [isMobileOverlay, setIsMobileOverlay] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia('(max-width: 767px)');
    const sync = () => setIsMobileOverlay(mq.matches);
    sync();
    mq.addEventListener('change', sync);
    return () => mq.removeEventListener('change', sync);
  }, []);
  const trapActive = isOpen && isMobileOverlay;
  useExclusiveOverlay('patients-queue', trapActive, close);
  useFocusTrap(trapActive, panelRef, { onEscape: close });

  return (
    <aside
      ref={panelRef}
      className={`transition-all duration-200 border-r flex flex-col shrink-0 his-sidebar z-[45] md:z-auto min-h-0 min-w-0
        fixed md:relative inset-y-0 left-0 top-[var(--app-header-offset,3.5rem)] md:top-auto h-[calc(100dvh-var(--app-header-offset,3.5rem))] md:h-full md:max-h-full shadow-2xl md:shadow-none
        ${isOpen
          ? 'translate-x-0 w-[min(100vw-2.5rem,20rem)] sm:w-80'
          : '-translate-x-full w-72 md:hidden md:w-0 md:overflow-hidden md:border-none pointer-events-none'}`}
      role="navigation"
      aria-label="Cola de pacientes"
    >
      <div className={`px-3 py-2.5 border-b flex items-center justify-between gap-2 shrink-0 ${isDark ? 'bg-slate-900 border-slate-700' : 'bg-slate-200 border-slate-300'}`}>
        <span className={`text-[10px] font-bold uppercase tracking-widest ${isDark ? 'text-slate-300' : 'text-slate-700'}`}>
          Cola de urgencias ({patients.length})
        </span>
        {onClose && (
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-lg text-slate-500 hover:text-slate-900 dark:hover:text-white hover:bg-slate-300 dark:hover:bg-slate-700/50 transition flex items-center gap-1 text-xs font-semibold min-h-[44px] min-w-[44px]"
            aria-label="Colapsar panel de pacientes"
            title="Colapsar panel de pacientes"
          >
            <ChevronLeft className="w-4 h-4" />
            <span className="text-[10px] hidden sm:inline">Colapsar</span>
          </button>
        )}
      </div>

      <div className={`p-3 border-b shrink-0 ${isDark ? 'bg-slate-900/50 border-slate-700' : 'bg-slate-50 border-slate-200'}`}>
        <input
          value={searchQuery}
          onChange={(e) => onSearchChange(e.target.value)}
          placeholder="Buscar folio, nombre…"
          className={`w-full px-3 py-2 text-sm border rounded-lg focus:ring-2 focus:ring-mdc-teal min-h-[44px] ${theme.input}`}
          aria-label="Buscar paciente por folio o nombre"
        />

        {/* Chips de filtro de cola legibles */}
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
                className={`px-2 py-1.5 rounded-lg text-xs font-bold transition-all text-center truncate ${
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

      <div className="flex-1 min-h-0 overflow-y-auto overscroll-contain pb-24 md:pb-4">
        {loading && <p className={`text-xs text-center py-6 ${theme.muted}`}>Cargando…</p>}
        {!loading && patients.length === 0 && (
          <p className={`text-xs text-center py-6 ${theme.muted}`}>Sin pacientes</p>
        )}
        <table className="w-full text-sm">
          <thead className={`sticky top-0 text-[10px] uppercase tracking-wide ${isDark ? 'bg-slate-800 text-slate-300' : 'bg-slate-100 text-slate-700'}`}>
            <tr>
              <th className="text-left px-3 py-2 font-bold">Paciente</th>
              <th className="text-center px-1 py-2 font-bold w-12">Hora</th>
              <th className="text-center px-2 py-2 font-bold w-10">T</th>
            </tr>
          </thead>
          <tbody>
            {patients.map((pat) => {
              const { hora } = formatReceptionDateTime(pat.fechaIngreso, pat.horaRecepcion);
              const statusInfo = STATUS_CONFIG[pat.estado];
              return (
                <tr
                  key={pat.id}
                  onClick={() => onSelect(pat.id)}
                  className={`cursor-pointer border-b ${
                    isDark ? 'border-slate-700 hover:bg-slate-800' : 'border-slate-100 hover:bg-blue-50'
                  } ${selectedId === pat.id ? (isDark ? 'bg-slate-700' : 'bg-blue-100') : ''}`}
                >
                  <td className="px-3 py-2.5">
                    <div className={`font-semibold text-sm leading-tight truncate max-w-[160px] ${theme.text}`}>{pat.nombre}</div>
                    <div className="text-[10px] font-mono text-mdc-blue mt-0.5">{displayFolio(pat)}</div>
                    <div className="mt-1">
                      <span className={`inline-block text-[9px] px-1.5 py-0.5 rounded font-bold border ${statusInfo?.badgeClass || 'bg-slate-100 text-slate-700'}`}>
                        {pat.estado}
                      </span>
                    </div>
                  </td>
                  <td className="px-1 py-2.5 text-center">
                    <span className="text-[10px] font-bold text-mdc-gold">{hora}</span>
                  </td>
                  <td className="px-2 py-2.5 text-center">
                    <span className={`inline-block px-1.5 py-0.5 text-[10px] rounded font-bold ${prioridadStyles[pat.prioridad]}`}>
                      {pat.prioridad[0]}
                    </span>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </aside>
  );
}
