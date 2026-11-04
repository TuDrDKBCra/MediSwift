import { useState, useCallback } from 'react';
import type { Med, Theme } from '../../types';
import type { PharmacyRequest } from '../../types/pharmacy';
import { REQUEST_AREA_LABELS } from '../../types/pharmacy';
import { ROLE_LABELS } from '../../constants/permissions';
import { evaluateLotStatus, validateMedicationDispatch } from '../../services/pharmacy/inventoryAlertEngine.ts';
import { slugify } from '../../utils/pharmacyId';
import {
  Package,
  CheckCircle,
  ClipboardCheck,
  XCircle,
  AlertTriangle,
  X,
  MessageCircle,
} from '../../constants/icons';
import { ChevronDown, ChevronUp } from 'lucide-react';

interface Props {
  theme: Theme;
  requests: PharmacyRequest[];
  loading?: boolean;
  medStock: Med[];
  readOnly?: boolean;
  onAccept: (request: PharmacyRequest, notes?: string) => Promise<void>;
  onReject?: (request: PharmacyRequest, notes?: string) => Promise<void>;
  onCancel?: (request: PharmacyRequest, notes?: string) => Promise<void>;
  onDispatch: (request: PharmacyRequest, options?: { adminOverride?: boolean }) => Promise<void>;
  userRole?: string;
  collapsible?: boolean;
  defaultCollapsed?: boolean;
}

type FilterTab = 'todas' | 'pendientes' | 'aceptadas' | 'rechazadas';

function RequestCard({
  req,
  theme,
  medStock,
  readOnly,
  busy,
  userRole,
  onOpenActionModal,
  onDispatch,
}: {
  req: PharmacyRequest;
  theme: Theme;
  medStock: Med[];
  readOnly?: boolean;
  busy: boolean;
  userRole?: string;
  onOpenActionModal: (req: PharmacyRequest, type: 'accept' | 'reject' | 'cancel') => void;
  onDispatch: (r: PharmacyRequest, options?: { adminOverride?: boolean }) => Promise<void>;
}) {
  const status = req.status ?? 'pendiente';
  const isAuthorizedAdmin = ['administradora', 'director', 'admin', 'administrador'].includes(
    String(userRole || '').toLowerCase().trim()
  );

  const effectiveAdminOverride = isAuthorizedAdmin;

  const itemValidations = req.items.map((item) => {
    const wanted = slugify(item.medId || item.medicamento);
    const med =
      medStock.find((m) => m.id === item.medId) ||
      medStock.find((m) => m.id === wanted) ||
      medStock.find((m) => slugify(m.nombre) === slugify(item.medicamento));
    const lotStatus = med ? evaluateLotStatus(med.fechaCaducidad) : null;
    const validation = validateMedicationDispatch(med, item.cantidad);
    return { item, med, lotStatus, validation };
  });

  const hasExpiredLot = itemValidations.some((v) => v.lotStatus?.isExpired);
  const blockedValidation = itemValidations.find((v) => !v.validation.canDispatch);
  const canDispatchAll = itemValidations.every((v) => v.validation.canDispatch);

  return (
    <li className={`p-4 transition ${status === 'rechazada' ? 'bg-red-500/5' : ''}`}>
      <div className="flex flex-wrap items-start justify-between gap-2 mb-2">
        <div>
          <p className={`font-bold text-sm ${theme.text}`}>{req.patientNombre}</p>
          <p className={`text-xs ${theme.muted}`}>Folio {req.patientId}</p>
        </div>
        <div className="flex items-center gap-1.5 flex-wrap">
          <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded bg-mdc-blue/15 text-mdc-blue dark:bg-mdc-teal/20 dark:text-mdc-teal">
            {REQUEST_AREA_LABELS[req.area]}
          </span>
          {status === 'pendiente' && (
            <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded bg-amber-500/20 text-amber-600 dark:text-amber-400">
              Pendiente
            </span>
          )}
          {status === 'aceptada' && (
            <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-600 dark:text-emerald-400">
              Aceptada
            </span>
          )}
          {status === 'rechazada' && (
            <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded bg-red-600/20 text-red-600 dark:text-red-400">
              Rechazada
            </span>
          )}
          {status === 'despachado' && (
            <span className="text-[10px] font-bold uppercase px-2 py-0.5 rounded bg-blue-500/20 text-blue-600 dark:text-blue-400">
              Despachada
            </span>
          )}
        </div>
      </div>

      <p className={`text-xs mb-2 ${theme.muted}`}>
        Solicitó: <strong className={theme.text}>{req.requestedBy}</strong> · {ROLE_LABELS[req.requesterRole]}
        {req.createdAt && (
          <span className="opacity-75">
            {' '}· {new Date(req.createdAt).toLocaleString('es-MX', { hour: '2-digit', minute: '2-digit', day: '2-digit', month: 'short' })}
          </span>
        )}
      </p>

      <ul className={`text-sm space-y-1.5 mb-3 ${theme.text}`}>
        {itemValidations.map(({ item, med, lotStatus }, i) => {
          const stock = med?.stock;
          return (
            <li key={i} className="flex flex-wrap items-center justify-between gap-2 p-1.5 rounded-lg bg-slate-50 dark:bg-slate-800/40">
              <div className="flex items-center gap-1.5 flex-wrap">
                <span className="font-medium">
                  {item.medicamento} — {item.indicacion}
                </span>
                <span className={`text-xs ${theme.muted}`}> (×{item.cantidad})</span>
                {med?.lote && (
                  <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-300">
                    Lote: {med.lote}
                  </span>
                )}
                {lotStatus?.isExpired && (
                  <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-red-600 text-white animate-pulse">
                    LOTE VENCIDO ({Math.abs(lotStatus.daysRemaining)}d)
                  </span>
                )}
                {lotStatus?.isNearExpiration && (
                  <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-amber-500 text-slate-950">
                    Por caducar ({lotStatus.daysRemaining} d)
                  </span>
                )}
                {lotStatus?.isExpiringSoon && !lotStatus?.isNearExpiration && (
                  <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300 border border-amber-300 dark:border-amber-800">
                    Caduca pronto ({lotStatus.daysRemaining} d)
                  </span>
                )}
              </div>
              {stock !== undefined && (
                <span className={`text-xs shrink-0 ${stock < item.cantidad ? 'text-red-500 font-bold' : theme.muted}`}>
                  Stock: {stock}
                </span>
              )}
            </li>
          );
        })}
      </ul>

      {/* Nota u observación registrada */}
      {req.notes && (
        <div
          className={`text-xs p-2.5 rounded-lg mb-3 flex items-start gap-2 border ${
            status === 'rechazada'
              ? 'bg-red-50 dark:bg-red-950/40 border-red-200 dark:border-red-900/60 text-red-700 dark:text-red-300'
              : 'bg-teal-50 dark:bg-teal-950/40 border-teal-200 dark:border-teal-900/60 text-teal-800 dark:text-teal-300'
          }`}
        >
          {status === 'rechazada' ? (
            <AlertTriangle className="w-4 h-4 shrink-0 text-red-500 mt-0.5" />
          ) : (
            <MessageCircle className="w-4 h-4 shrink-0 text-teal-500 mt-0.5" />
          )}
          <div>
            <span className="font-bold">
              {status === 'rechazada' ? 'Motivo de rechazo / negativa:' : 'Nota de farmacia:'}
            </span>{' '}
            <span>{req.notes}</span>
          </div>
        </div>
      )}

      {/* Alerta de Lote Vencido (Advertencia) */}
      {status === 'aceptada' && hasExpiredLot && (
        <div className="text-xs p-3 rounded-lg mb-3 border bg-amber-50 dark:bg-amber-950/40 border-amber-200 dark:border-amber-900/60 text-amber-800 dark:text-amber-300">
          <div className="flex items-start gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0 text-amber-600 mt-0.5" />
            <div>
              <p className="font-bold text-amber-700 dark:text-amber-400">
                Advertencia: Lote Caducado Detectado
              </p>
              <p className="mt-0.5">
                Esta solicitud contiene medicamentos con lote caducado. Se recomienda revisar antes de despachar.
              </p>
            </div>
          </div>
        </div>
      )}

      {!readOnly && (
        <div className="flex flex-wrap items-center gap-2">
          {status === 'pendiente' && (
            <>
              <button
                type="button"
                disabled={busy}
                onClick={() => onOpenActionModal(req, 'accept')}
                className="his-btn-secondary text-xs flex items-center gap-1.5 disabled:opacity-50 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-50 dark:hover:bg-emerald-950/50"
              >
                <ClipboardCheck className="w-4 h-4 text-emerald-600" strokeWidth={2} />
                {busy ? 'Procesando…' : 'Aceptar solicitud'}
              </button>

              <button
                type="button"
                disabled={busy}
                onClick={() => onOpenActionModal(req, 'reject')}
                className="his-btn-secondary text-xs flex items-center gap-1.5 disabled:opacity-50 text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/50 border-red-200 dark:border-red-900/40"
              >
                <XCircle className="w-4 h-4 text-red-500" strokeWidth={2} />
                {busy ? 'Procesando…' : 'Dar negativa / Rechazar'}
              </button>
            </>
          )}

          {status === 'aceptada' && (
            <button
              type="button"
              disabled={busy || (!canDispatchAll && !effectiveAdminOverride)}
              onClick={() => onDispatch(effectiveAdminOverride ? ({ ...req, adminOverride: true } as unknown as PharmacyRequest) : req, { adminOverride: effectiveAdminOverride })}
              className={`text-xs flex items-center gap-1.5 disabled:opacity-50 ${
                effectiveAdminOverride
                  ? 'his-btn-secondary border-amber-500 text-amber-700 dark:text-amber-400 font-bold'
                  : 'his-btn-primary'
              }`}
              title={blockedValidation?.validation.reason}
            >
              <CheckCircle className="w-4 h-4" strokeWidth={1.75} />
              {busy
                ? 'Procesando…'
                : (effectiveAdminOverride && !canDispatchAll)
                  ? 'Despachar con excepción'
                  : !canDispatchAll
                    ? 'Despacho bloqueado'
                    : 'Despachar y actualizar inventario'}
            </button>
          )}
        </div>
      )}

      {status === 'aceptada' && req.acceptedBy && (
        <p className={`text-[10px] mt-2 ${theme.muted}`}>
          Aceptada por <span className="font-semibold">{req.acceptedBy}</span>
          {req.acceptedAt && ` · ${new Date(req.acceptedAt).toLocaleTimeString('es-MX', { hour: '2-digit', minute: '2-digit' })}`}
        </p>
      )}

      {status === 'rechazada' && req.rejectedBy && (
        <p className={`text-[10px] mt-2 text-red-600 dark:text-red-400`}>
          Rechazada por <span className="font-semibold">{req.rejectedBy}</span>
          {req.rejectedAt && ` · ${new Date(req.rejectedAt).toLocaleTimeString('es-MX', { hour: '2-digit', minute: '2-digit' })}`}
        </p>
      )}

      {status === 'despachado' && req.dispatchedBy && (
        <p className={`text-[10px] mt-2 text-blue-600 dark:text-blue-400`}>
          Despachada por <span className="font-semibold">{req.dispatchedBy}</span>
          {req.dispatchedAt && ` · ${new Date(req.dispatchedAt).toLocaleTimeString('es-MX', { hour: '2-digit', minute: '2-digit' })}`}
        </p>
      )}

      {readOnly && status === 'pendiente' && onOpenActionModal && (
        <div className="flex flex-wrap items-center gap-2 mt-2">
          <button
            type="button"
            disabled={busy}
            onClick={() => onOpenActionModal(req, 'cancel')}
            className="his-btn-secondary text-xs flex items-center gap-1.5 disabled:opacity-50 text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/50 border-red-200 dark:border-red-900/40"
          >
            <XCircle className="w-4 h-4 text-red-500" strokeWidth={2} />
            {busy ? 'Procesando…' : 'Cancelar solicitud (Médico)'}
          </button>
        </div>
      )}
    </li>
  );
}

export function PharmacyRequestsPanel({
  theme,
  requests,
  loading,
  medStock,
  readOnly,
  onAccept,
  onReject,
  onCancel,
  onDispatch,
  userRole,
  collapsible = false,
  defaultCollapsed = false,
}: Props) {
  const [processingId, setProcessingId] = useState<string | null>(null);

  // Estado colapsable para optimizar espacio en pantalla
  const [collapsed, setCollapsed] = useState<boolean>(() => {
    if (!collapsible) return false;
    const saved = localStorage.getItem('mediswift_pharmacy_reqs_collapsed');
    if (saved !== null) {
      return saved === 'true';
    }
    return defaultCollapsed;
  });

  const toggleCollapsed = () => {
    setCollapsed((prev) => {
      const next = !prev;
      localStorage.setItem('mediswift_pharmacy_reqs_collapsed', String(next));
      return next;
    });
  };

  // Modal para agregar nota al aceptar o dar negativa
  const [actionModal, setActionModal] = useState<{
    type: 'accept' | 'reject' | 'cancel';
    req: PharmacyRequest;
  } | null>(null);
  const [actionNotes, setActionNotes] = useState('');
  const [submittingAction, setSubmittingAction] = useState(false);

  // Pestaña de filtrado guardada en localStorage
  const [filterTab, setFilterTab] = useState<FilterTab>(() => {
    const saved = localStorage.getItem('mediswift_pharmacy_filter_tab') as FilterTab | null;
    if (saved && ['todas', 'pendientes', 'aceptadas', 'rechazadas'].includes(saved)) {
      return saved;
    }
    return 'todas';
  });

  const handleTabSelect = (tab: FilterTab) => {
    setFilterTab(tab);
    localStorage.setItem('mediswift_pharmacy_filter_tab', tab);
  };

  const handleOpenActionModal = useCallback((req: PharmacyRequest, type: 'accept' | 'reject' | 'cancel') => {
    setActionModal({ req, type });
    setActionNotes('');
  }, []);

  const handleCloseActionModal = useCallback(() => {
    if (submittingAction) return;
    setActionModal(null);
    setActionNotes('');
  }, [submittingAction]);

  const handleConfirmAction = useCallback(async () => {
    if (!actionModal) return;
    setSubmittingAction(true);
    setProcessingId(actionModal.req.id);
    const notesTrimmed = actionNotes.trim() || undefined;

    try {
      if (actionModal.type === 'accept') {
        await onAccept(actionModal.req, notesTrimmed);
      } else if (actionModal.type === 'reject') {
        if (onReject) {
          await onReject(actionModal.req, notesTrimmed);
        }
      } else if (actionModal.type === 'cancel') {
        // @ts-ignore
        if (typeof onCancel === 'function') {
          // @ts-ignore
          await onCancel(actionModal.req, notesTrimmed);
        }
      }
      setActionModal(null);
      setActionNotes('');
    } catch (e) {
      console.error('Error al procesar solicitud de farmacia:', e);
    } finally {
      setSubmittingAction(false);
      setProcessingId(null);
    }
  }, [actionModal, actionNotes, onAccept, onReject, onCancel]);

  const handleDispatch = useCallback(
    async (req: PharmacyRequest, options?: { adminOverride?: boolean }) => {
      if (processingId) return;
      setProcessingId(req.id);
      try {
        await onDispatch(req, options);
      } catch (e) {
        console.error(e);
      } finally {
        setProcessingId(null);
      }
    },
    [processingId, onDispatch],
  );

  const pending = requests.filter((r) => (r.status ?? 'pendiente') === 'pendiente');
  const accepted = requests.filter((r) => r.status === 'aceptada');
  const rejected = requests.filter((r) => r.status === 'rechazada');

  const displayedRequests =
    filterTab === 'pendientes'
      ? pending
      : filterTab === 'aceptadas'
        ? accepted
        : filterTab === 'rechazadas'
          ? rejected
          : requests;

  if (loading) {
    return <p className={`text-sm ${theme.muted}`}>Cargando solicitudes…</p>;
  }

  return (
    <>
      <div className={`rounded-xl border ${theme.border} overflow-hidden shadow-2xs transition-all`}>
        {/* Cabecera del Panel (colapsable para optimizar espacio) */}
        <div
          className={`px-4 py-2.5 flex flex-wrap items-center justify-between gap-2.5 ${theme.panelAlt} ${
            collapsible ? 'cursor-pointer hover:bg-slate-100/70 dark:hover:bg-slate-800/60 select-none' : ''
          }`}
          onClick={collapsible ? toggleCollapsed : undefined}
          title={collapsible ? (collapsed ? 'Clic para mostrar solicitudes' : 'Clic para colapsar solicitudes') : undefined}
        >
          <div className="flex items-center gap-2">
            <Package className="w-4 h-4 text-mdc-teal" strokeWidth={1.75} />
            <h3 className={`font-bold text-sm ${theme.text}`}>Solicitudes de medicamentos e insumos</h3>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            {/* Badges de conteo rápido */}
            <div className="flex items-center gap-1.5 flex-wrap">
              {pending.length > 0 && (
                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-red-500 text-white animate-pulse">
                  {pending.length} por aceptar
                </span>
              )}
              {accepted.length > 0 && (
                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-mdc-teal text-white">
                  {accepted.length} por despachar
                </span>
              )}
              {rejected.length > 0 && (
                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-slate-500 text-white">
                  {rejected.length} rechazadas
                </span>
              )}
              {pending.length === 0 && accepted.length === 0 && rejected.length === 0 && (
                <span className={`text-[11px] ${theme.muted}`}>Sin solicitudes pendientes</span>
              )}
            </div>

            {collapsible && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  toggleCollapsed();
                }}
                className="his-btn-secondary text-xs px-2.5 py-1 min-h-0 flex items-center gap-1 font-semibold"
                aria-expanded={!collapsed}
              >
                {collapsed ? (
                  <>
                    <span>Mostrar ({pending.length + accepted.length})</span>
                    <ChevronDown className="w-3.5 h-3.5 text-mdc-teal" />
                  </>
                ) : (
                  <>
                    <span>Ocultar</span>
                    <ChevronUp className="w-3.5 h-3.5" />
                  </>
                )}
              </button>
            )}
          </div>
        </div>

        {/* Contenido expandible (pestañas y lista con scroll compacto max-h-[280px]) */}
        {!collapsed && (
          <div className={`border-t ${theme.border}`}>
            {/* Pestañas de filtrado */}
            <div className={`px-4 py-2 border-b flex items-center gap-1.5 overflow-x-auto text-xs ${theme.border} bg-slate-50 dark:bg-slate-900/40`}>
              <button
                type="button"
                onClick={() => handleTabSelect('todas')}
                className={`px-2.5 py-1 rounded-lg font-bold transition ${
                  filterTab === 'todas'
                    ? 'bg-mdc-blue text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                Todas ({requests.length})
              </button>
              <button
                type="button"
                onClick={() => handleTabSelect('pendientes')}
                className={`px-2.5 py-1 rounded-lg font-bold transition flex items-center gap-1 ${
                  filterTab === 'pendientes'
                    ? 'bg-amber-500 text-slate-950 shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                Por aceptar ({pending.length})
              </button>
              <button
                type="button"
                onClick={() => handleTabSelect('aceptadas')}
                className={`px-2.5 py-1 rounded-lg font-bold transition flex items-center gap-1 ${
                  filterTab === 'aceptadas'
                    ? 'bg-emerald-600 text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                Por despachar ({accepted.length})
              </button>
              <button
                type="button"
                onClick={() => handleTabSelect('rechazadas')}
                className={`px-2.5 py-1 rounded-lg font-bold transition flex items-center gap-1 ${
                  filterTab === 'rechazadas'
                    ? 'bg-red-600 text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                Rechazadas ({rejected.length})
              </button>
            </div>

            {/* Lista de solicitudes con scroll compacto */}
            {displayedRequests.length === 0 ? (
              <p className={`p-5 text-sm text-center ${theme.muted}`}>
                {filterTab === 'todas'
                  ? 'No hay solicitudes de farmacia registradas.'
                  : `No hay solicitudes en la pestaña "${filterTab}".`}
              </p>
            ) : (
              <div className="max-h-[280px] overflow-y-auto">
                <ul className="divide-y divide-slate-200 dark:divide-slate-700">
                  {displayedRequests.map((req) => (
                    <RequestCard
                      key={req.id}
                      req={req}
                      theme={theme}
                      medStock={medStock}
                      readOnly={readOnly}
                      busy={processingId === req.id}
                      userRole={userRole}
                      onOpenActionModal={handleOpenActionModal}
                      onDispatch={handleDispatch}
                    />
                  ))}
                </ul>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Modal de Acción (Aceptar con nota / Dar negativa con motivo) */}
      {actionModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-xs animate-in fade-in duration-150">
          <div
            className={`w-full max-w-lg rounded-2xl border shadow-2xl p-5 ${theme.panel} ${theme.border} space-y-4`}
            role="dialog"
            aria-modal="true"
            aria-labelledby="pharmacy-modal-title"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-2">
                {actionModal.type === 'accept' ? (
                  <div className="p-2 rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400">
                    <ClipboardCheck className="w-5 h-5" />
                  </div>
                ) : (
                  <div className="p-2 rounded-xl bg-red-500/10 text-red-600 dark:text-red-400">
                    <XCircle className="w-5 h-5" />
                  </div>
                )}
                <div>
                  <h4 id="pharmacy-modal-title" className={`font-black text-base ${theme.text}`}>
                    {actionModal.type === 'accept'
                      ? 'Aceptar solicitud de medicamentos'
                      : 'Dar negativa a solicitud médica'}
                  </h4>
                  <p className={`text-xs ${theme.muted}`}>
                    Paciente: <strong className={theme.text}>{actionModal.req.patientNombre}</strong> (Folio {actionModal.req.patientId})
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={handleCloseActionModal}
                disabled={submittingAction}
                className={`p-1 rounded-lg ${theme.muted} hover:${theme.text}`}
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Resumen de insumos requeridos */}
            <div className={`p-3 rounded-xl border text-xs space-y-1.5 ${theme.border} bg-slate-50 dark:bg-slate-900/50`}>
              <p className={`font-bold uppercase text-[10px] ${theme.muted}`}>Medicamentos solicitados:</p>
              <ul className="space-y-1">
                {actionModal.req.items.map((it, idx) => (
                  <li key={idx} className="flex justify-between">
                    <span className={theme.text}>
                      • {it.medicamento} — {it.indicacion}
                    </span>
                    <span className="font-bold text-slate-500 dark:text-slate-400">×{it.cantidad}</span>
                  </li>
                ))}
              </ul>
            </div>

            {/* Input de nota u observación */}
            <div>
              <label className={`block text-xs font-bold mb-1.5 ${theme.text}`}>
                {actionModal.type === 'accept'
                  ? 'Nota u observación de farmacia (opcional):'
                  : 'Motivo de la negativa / rechazo (observación para el médico):'}
              </label>
              <textarea
                value={actionNotes}
                onChange={(e) => setActionNotes(e.target.value)}
                rows={3}
                placeholder={
                  actionModal.type === 'accept'
                    ? 'Ej. Se autoriza entrega de genérico intercambiable; disponible en bodega...'
                    : 'Ej. Medicamento agotado temporalmente en almacén; requiere cambio de principio activo...'
                }
                className={`w-full p-2.5 text-xs rounded-xl border ${theme.input} focus:outline-none focus:ring-2 focus:ring-mdc-teal`}
                autoFocus
              />
            </div>

            {/* Acciones del Modal */}
            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                disabled={submittingAction}
                onClick={handleCloseActionModal}
                className="his-btn-secondary text-xs px-4 py-2"
              >
                Cancelar
              </button>

              <button
                type="button"
                disabled={submittingAction}
                onClick={handleConfirmAction}
                className={`text-xs px-4 py-2 font-bold rounded-xl text-white transition disabled:opacity-50 flex items-center gap-1.5 shadow-sm ${
                  actionModal.type === 'accept'
                    ? 'bg-emerald-600 hover:bg-emerald-700'
                    : 'bg-red-600 hover:bg-red-700'
                }`}
              >
                {submittingAction ? (
                  'Guardando…'
                ) : actionModal.type === 'accept' ? (
                  <>
                    <ClipboardCheck className="w-4 h-4" />
                    Confirmar y Aceptar
                  </>
                ) : (
                  <>
                    <XCircle className="w-4 h-4" />
                    Confirmar Negativa
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}