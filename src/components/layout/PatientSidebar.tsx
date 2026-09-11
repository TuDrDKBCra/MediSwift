import type { Patient, Theme } from '../../types';
import { ESTADOS_PACIENTE } from '../../constants/catalogs';
import { STATUS_CONFIG } from '../../constants/patientStatus';
import { prioridadStyles } from '../../theme/hospitalTheme';
import { formatReceptionDateTime } from '../../utils/datetime';
import { X } from '../../constants/icons';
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
  /**
   * overlay (default): drawer absoluto — móvil/tablet.
   * En escritorio (lg+) UrgenciasWorkspace puede montarlo como panel lateral
   * con `overlay={false}` sin aplastar la altura del canvas.
   */
  overlay?: boolean;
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
  overlay = true,
  onSearchChange,
  onStatusFilter,
  onSelect,
  onClose,
}: Props) {
  if (!isOpen) return null;

  const shell = overlay
    ? // Drawer overlay: no participa en el flex del canvas (evita height 0)
      'absolute inset-y-0 left-0 z-40 w-[min(100vw-2.5rem,300px)] sm:w-[300px] border-r flex flex-col his-sidebar shadow-2xl max-h-full'
    : // Panel lateral en flex-row: shrink-0 + min-h-0, nunca flex-col padre
      'relative z-20 w-[280px] xl:w-[300px] border-r flex flex-col shrink-0 his-sidebar h-full min-h-0 max-h-full';

  return (
    <aside className={shell} role="navigation" aria-label="Cola de pacientes">
      <div
        className={`px-3 py-2.5 border-b flex items-center justify-between gap-2 min-h-[44px] shrink-0 ${
          isDark ? 'bg-slate-950 border-slate-700 text-white' : 'bg-slate-900 border-slate-800 text-white'
        }`}
      >
        <span className="text-[10px] font-bold uppercase tracking-widest text-slate-200">
          Cola de urgencias ({patients.length})
        </span>
        {onClose && (
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-lg text-slate-300 hover:text-white hover:bg-white/10 transition flex items-center gap-1 text-xs font-semibold min-h-[40px] min-w-[40px] justify-center"
            aria-label="Cerrar cola de pacientes"
            title="Cerrar cola de pacientes"
          >
            <X className="w-4 h-4" />
            <span className="text-[10px] hidden sm:inline">Cerrar</span>
          </button>
        )}
      </div>

      <div
        className={`p-3 border-b shrink-0 ${
          isDark ? 'bg-slate-900/50 border-slate-700' : 'bg-slate-50 border-slate-200'
        }`}
      >
        <input
          value={searchQuery}
          onChange={(e) => onSearchChange(e.target.value)}
          placeholder="Filtrar cola…"
          className={`w-full px-3 py-2.5 text-sm border rounded-xl focus:ring-2 focus:ring-mdc-teal min-h-[44px] ${theme.input}`}
          aria-label="Buscar paciente por folio o nombre"
        />
        <select
          value={statusFilter}
          onChange={(e) => onStatusFilter(e.target.value)}
          className={`w-full mt-2 px-3 py-2.5 text-sm border rounded-xl min-h-[44px] ${theme.input}`}
          aria-label="Filtrar por estado"
        >
          {ESTADOS_PACIENTE.filter((f) => f !== 'Alta').map((f) => (
            <option key={f} value={f}>
              {f}
            </option>
          ))}
        </select>
      </div>

      <div className="flex-1 overflow-y-auto min-h-0 p-2 overscroll-contain">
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
                onClick={() => onSelect(pat.id)}
                className={`w-full text-left rounded-xl border p-3 transition min-h-[56px] touch-manipulation ${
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
                    <span className="text-[10px] font-bold text-mdc-gold">{hora}</span>
                    <span
                      className={`inline-block px-1.5 py-0.5 text-[10px] rounded-full font-bold ${prioridadStyles[pat.prioridad]}`}
                    >
                      {pat.prioridad[0]}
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
    </aside>
  );
}
