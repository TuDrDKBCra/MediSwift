import { useState, useMemo } from 'react';
import type { AttentionHistoryRecord, AttentionPriority } from '../constants/attention';
import { ATTENTION_DOT_CLASS, ATTENTION_PILL_CLASS } from '../constants/attention';
import { Bell, Clock, Search, Trash2, X, CheckCheck, ArrowRight, AlertTriangle } from '../constants/icons';

interface Props {
  open: boolean;
  onClose: () => void;
  history: AttentionHistoryRecord[];
  onOpenItem?: (item: AttentionHistoryRecord) => void;
  onClearHistory: () => void;
}

type FilterTab = 'all' | 'pending' | 'seen' | 'critical';

function formatTimestamp(isoString?: string): string {
  if (!isoString) return '—';
  try {
    const d = new Date(isoString);
    if (isNaN(d.getTime())) return isoString;
    return d.toLocaleString('es-MX', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return isoString;
  }
}

export function NotificationHistoryModal({
  open,
  onClose,
  history,
  onOpenItem,
  onClearHistory,
}: Props) {
  const [filter, setFilter] = useState<FilterTab>('all');
  const [search, setSearch] = useState('');
  const [confirmClear, setConfirmClear] = useState(false);

  const filteredHistory = useMemo(() => {
    return history.filter((item) => {
      // Filtro por pestaña
      if (filter === 'pending' && item.dismissed) return false;
      if (filter === 'seen' && !item.dismissed) return false;
      if (filter === 'critical' && item.priority !== 'critical' && item.priority !== 'high') {
        return false;
      }

      // Filtro por texto de búsqueda
      if (search.trim()) {
        const query = search.toLowerCase();
        const matchTitle = item.title.toLowerCase().includes(query);
        const matchMsg = item.message.toLowerCase().includes(query);
        const matchSec = item.section?.toLowerCase().includes(query);
        if (!matchTitle && !matchMsg && !matchSec) return false;
      }

      return true;
    });
  }, [history, filter, search]);

  if (!open) return null;

  const pendingCount = history.filter((h) => !h.dismissed).length;
  const seenCount = history.filter((h) => h.dismissed).length;
  const urgentCount = history.filter((h) => h.priority === 'critical' || h.priority === 'high').length;

  return (
    <div
      className="fixed inset-0 z-[80] bg-black/70 backdrop-blur-xs flex items-center justify-center p-2 sm:p-4 animate-in fade-in duration-150"
      role="dialog"
      aria-modal="true"
      aria-labelledby="notification-history-title"
    >
      <div className="bg-slate-900 border border-slate-700 text-white rounded-2xl shadow-2xl max-w-2xl w-full flex flex-col max-h-[90vh] overflow-hidden">
        {/* Cabecera */}
        <div className="px-4 sm:px-6 py-4 border-b border-slate-800 flex items-center justify-between shrink-0 bg-slate-950/40">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-xl bg-mdc-teal/20 text-mdc-teal border border-mdc-teal/30">
              <Clock className="w-5 h-5" strokeWidth={2} />
            </div>
            <div>
              <h2 id="notification-history-title" className="text-base sm:text-lg font-bold text-white flex items-center gap-2">
                Histórico de Notificaciones y Avisos
              </h2>
              <p className="text-xs text-slate-400">
                Registro de avisos generados, actividad clínica y triage
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 transition"
            aria-label="Cerrar modal de histórico"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Barra de Filtros y Búsqueda */}
        <div className="px-4 sm:px-6 py-3 border-b border-slate-800 bg-slate-900/60 shrink-0 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            {/* Pestañas de filtro */}
            <div className="flex items-center gap-1 bg-slate-950/80 p-1 rounded-xl border border-slate-800 text-xs">
              <button
                type="button"
                onClick={() => setFilter('all')}
                className={`px-2.5 py-1 rounded-lg font-medium transition ${
                  filter === 'all' ? 'bg-mdc-navy text-white shadow-xs font-bold' : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                Todos ({history.length})
              </button>
              <button
                type="button"
                onClick={() => setFilter('pending')}
                className={`px-2.5 py-1 rounded-lg font-medium transition ${
                  filter === 'pending' ? 'bg-amber-500/20 text-amber-300 font-bold' : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                Pendientes ({pendingCount})
              </button>
              <button
                type="button"
                onClick={() => setFilter('seen')}
                className={`px-2.5 py-1 rounded-lg font-medium transition ${
                  filter === 'seen' ? 'bg-slate-800 text-slate-200 font-bold' : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                Vistos ({seenCount})
              </button>
              <button
                type="button"
                onClick={() => setFilter('critical')}
                className={`px-2.5 py-1 rounded-lg font-medium transition ${
                  filter === 'critical' ? 'bg-red-500/20 text-red-300 font-bold' : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                Urgentes ({urgentCount})
              </button>
            </div>

            {/* Botón vaciar historial */}
            {history.length > 0 && (
              <div>
                {confirmClear ? (
                  <div className="flex items-center gap-1 text-xs">
                    <span className="text-amber-400 font-medium">¿Vaciar?</span>
                    <button
                      type="button"
                      onClick={() => {
                        onClearHistory();
                        setConfirmClear(false);
                      }}
                      className="px-2 py-0.5 rounded bg-red-600 hover:bg-red-700 text-white font-bold"
                    >
                      Sí
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmClear(false)}
                      className="px-2 py-0.5 rounded bg-slate-700 hover:bg-slate-600 text-slate-200"
                    >
                      No
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setConfirmClear(true)}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs text-rose-400 hover:text-rose-300 hover:bg-rose-500/10 border border-rose-500/20 transition"
                    title="Vaciar todo el registro de notificaciones"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Vaciar histórico</span>
                  </button>
                )}
              </div>
            )}
          </div>

          {/* Buscador */}
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar por texto, paciente o sección..."
              className="w-full pl-9 pr-8 py-1.5 text-xs rounded-xl bg-slate-950/70 border border-slate-700 text-white placeholder-slate-500 focus:outline-none focus:border-cyan-400 transition"
            />
            {search && (
              <button
                type="button"
                onClick={() => setSearch('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>

        {/* Lista de Notificaciones */}
        <div className="flex-1 min-h-0 overflow-y-auto p-3 sm:p-5 space-y-2.5">
          {filteredHistory.length === 0 ? (
            <div className="py-12 text-center text-slate-400 space-y-2">
              <Bell className="w-8 h-8 mx-auto text-slate-600" />
              <p className="text-sm font-semibold text-slate-300">
                {history.length === 0
                  ? 'No hay notificaciones registradas en el histórico.'
                  : 'No se encontraron avisos que coincidan con los filtros.'}
              </p>
              <p className="text-xs text-slate-500 max-w-sm mx-auto">
                Los avisos generados por el flujo de triage, historias clínicas y mensajes se guardarán aquí automáticamente.
              </p>
            </div>
          ) : (
            filteredHistory.map((item) => {
              const isUrgent = item.priority === 'critical' || item.priority === 'high';

              return (
                <div
                  key={`${item.id}-${item.fingerprint}-${item.createdAt}`}
                  className={`p-3 sm:p-3.5 rounded-xl border transition flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 ${
                    item.dismissed
                      ? 'bg-slate-950/40 border-slate-800 text-slate-300'
                      : 'bg-slate-800/80 border-slate-700 text-white shadow-xs'
                  }`}
                >
                  <div className="flex items-start gap-3 min-w-0 flex-1">
                    {/* Indicador de prioridad */}
                    <div className="mt-1 shrink-0">
                      <span
                        className={`inline-block w-2.5 h-2.5 rounded-full ring-2 ring-slate-900 ${ATTENTION_DOT_CLASS[item.priority]}`}
                        title={`Prioridad: ${item.priority}`}
                      />
                    </div>

                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-bold text-xs sm:text-sm text-white">
                          {item.title}
                        </span>

                        {/* Etiqueta de estado Visto / Pendiente */}
                        {item.dismissed ? (
                          <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-emerald-400/90 bg-emerald-500/10 px-1.5 py-0.5 rounded-md border border-emerald-500/20">
                            <CheckCheck className="w-3 h-3" />
                            Visto
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-[10px] font-bold text-amber-300 bg-amber-500/15 px-1.5 py-0.5 rounded-md border border-amber-500/30">
                            Pendiente
                          </span>
                        )}

                        {/* Etiqueta de sección si existe */}
                        {item.section && (
                          <span className="text-[10px] font-medium text-cyan-300 bg-cyan-950/60 px-1.5 py-0.5 rounded-md border border-cyan-800/50 uppercase tracking-wider">
                            {item.section}
                          </span>
                        )}
                      </div>

                      <p className="text-xs text-slate-300 leading-relaxed">
                        {item.message}
                      </p>

                      {/* Metadatos de fecha y hora */}
                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[10px] text-slate-400 pt-0.5">
                        <span>
                          <strong className="text-slate-500">Recibido:</strong> {formatTimestamp(item.createdAt)}
                        </span>
                        {item.seenAt && (
                          <span>
                            <strong className="text-slate-500">Atendido:</strong> {formatTimestamp(item.seenAt)}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Acción rápida si permite abrir paciente o sección */}
                  {onOpenItem && (item.patientId || item.section || item.clinicalTab) && (
                    <button
                      type="button"
                      onClick={() => {
                        onOpenItem(item);
                        onClose();
                      }}
                      className="shrink-0 self-end sm:self-center px-3 py-1.5 rounded-lg text-xs font-bold bg-white/10 hover:bg-white/20 text-white flex items-center gap-1.5 transition border border-white/15 min-h-[36px]"
                    >
                      <span>Abrir</span>
                      <ArrowRight className="w-3.5 h-3.5 text-cyan-300" />
                    </button>
                  )}
                </div>
              );
            })
          )}
        </div>

        {/* Pie del modal */}
        <div className="px-4 sm:px-6 py-3 border-t border-slate-800 bg-slate-950/60 flex items-center justify-between text-xs text-slate-400 shrink-0">
          <span>Mostrando {filteredHistory.length} de {history.length} avisos guardados</span>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-white font-bold transition"
          >
            Cerrar
          </button>
        </div>
      </div>
    </div>
  );
}
