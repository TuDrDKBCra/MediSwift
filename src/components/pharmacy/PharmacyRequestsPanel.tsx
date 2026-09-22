import { useState, useCallback } from 'react';
import type { Med, Theme } from '../../types';
import type { PharmacyRequest } from '../../types/pharmacy';
import { REQUEST_AREA_LABELS } from '../../types/pharmacy';
import { ROLE_LABELS } from '../../constants/permissions';
import { Package, CheckCircle, ClipboardCheck } from '../../constants/icons';

interface Props {
  theme: Theme;
  requests: PharmacyRequest[];
  loading?: boolean;
  medStock: Med[];
  readOnly?: boolean;
  onAccept: (request: PharmacyRequest) => Promise<void>;
  onReject?: (request: PharmacyRequest, notes?: string) => Promise<void>;
  onDispatch: (request: PharmacyRequest) => Promise<void>;
}

function RequestCard({
  req,
  theme,
  medStock,
  readOnly,
  busy,
  onAccept,
  onReject,
  onDispatch,
}: {
  req: PharmacyRequest;
  theme: Theme;
  medStock: Med[];
  readOnly?: boolean;
  busy: boolean;
  onAccept: (r: PharmacyRequest) => Promise<void>;
  onReject?: (r: PharmacyRequest) => Promise<void>;
  onDispatch: (r: PharmacyRequest) => Promise<void>;
}) {
  const status = req.status ?? 'pendiente';

  return (
    <li className="p-4">
      <div className="flex flex-wrap items-start justify-between gap-2 mb-2">
        <div>
          <p className={`font-bold text-sm ${theme.text}`}>{req.patientNombre}</p>
          <p className={`text-xs ${theme.muted}`}>Folio {req.patientId}</p>
        </div>
        <span className="text-[10px] font-bold uppercase px-2 py-1 rounded bg-mdc-blue/15 text-mdc-blue dark:bg-mdc-teal/20 dark:text-mdc-teal">
          {REQUEST_AREA_LABELS[req.area]}
        </span>
      </div>
      <p className={`text-xs mb-2 ${theme.muted}`}>
        Solicitó: <strong className={theme.text}>{req.requestedBy}</strong> · {ROLE_LABELS[req.requesterRole]}
      </p>
      <ul className={`text-sm space-y-1 mb-3 ${theme.text}`}>
        {req.items.map((item, i) => {
          const stock = medStock.find((m) => m.id === item.medId)?.stock;
          return (
            <li key={i} className="flex justify-between gap-2">
              <span>
                {item.medicamento} — {item.indicacion}
                <span className={`text-xs ${theme.muted}`}> (×{item.cantidad})</span>
              </span>
              {stock !== undefined && (
                <span className={`text-xs shrink-0 ${stock < item.cantidad ? 'text-red-500 font-bold' : theme.muted}`}>
                  Stock: {stock}
                </span>
              )}
            </li>
          );
        })}
      </ul>
      {!readOnly && (
        <div className="flex flex-wrap gap-2">
          {status === 'pendiente' && (
            <>
              <button
                type="button"
                disabled={busy}
                onClick={() => onAccept(req)}
                className="his-btn-secondary text-xs min-h-[44px] flex items-center gap-1.5 disabled:opacity-50"
              >
                <ClipboardCheck className="w-4 h-4" strokeWidth={1.75} />
                {busy ? 'Procesando…' : 'Aceptar solicitud'}
              </button>
              {onReject && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => onReject(req)}
                  className="his-btn-ghost text-xs min-h-[44px] flex items-center gap-1.5 text-red-600 disabled:opacity-50"
                >
                  {busy ? 'Procesando…' : 'Rechazar'}
                </button>
              )}
            </>
          )}
          {status === 'aceptada' && (
            <button
              type="button"
              disabled={busy}
              onClick={() => onDispatch(req)}
              className="his-btn-primary text-xs flex items-center gap-1.5 disabled:opacity-50"
            >
              <CheckCircle className="w-4 h-4" strokeWidth={1.75} />
              {busy ? 'Procesando…' : 'Despachar y actualizar inventario'}
            </button>
          )}
        </div>
      )}
      {status === 'aceptada' && req.acceptedBy && (
        <p className={`text-[10px] mt-2 ${theme.muted}`}>Aceptada por {req.acceptedBy}</p>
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
  onDispatch,
}: Props) {
  const [processingId, setProcessingId] = useState<string | null>(null);

  const wrapAction = useCallback(
    async (req: PharmacyRequest, action: (r: PharmacyRequest) => Promise<void>) => {
      if (processingId) return;
      setProcessingId(req.id);
      try {
        await action(req);
      } catch (e) {
        console.error(e);
        throw e;
      } finally {
        setProcessingId(null);
      }
    },
    [processingId],
  );

  const handleAccept = useCallback(
    (req: PharmacyRequest) => wrapAction(req, onAccept),
    [wrapAction, onAccept],
  );

  const handleDispatch = useCallback(
    (req: PharmacyRequest) => wrapAction(req, onDispatch),
    [wrapAction, onDispatch],
  );

  const handleReject = useCallback(
    (req: PharmacyRequest) => (onReject ? wrapAction(req, onReject) : Promise.resolve()),
    [wrapAction, onReject],
  );

  const pending = requests.filter((r) => (r.status ?? 'pendiente') === 'pendiente');
  const accepted = requests.filter((r) => r.status === 'aceptada');

  if (loading) {
    return <p className={`text-sm ${theme.muted}`}>Cargando solicitudes…</p>;
  }

  return (
    <div className={`rounded-xl border ${theme.border} overflow-hidden`}>
      <div className={`px-4 py-3 border-b flex items-center justify-between ${theme.border} ${theme.panelAlt}`}>
        <div className="flex items-center gap-2">
          <Package className="w-5 h-5 text-mdc-teal" strokeWidth={1.75} />
          <h3 className={`font-bold text-sm ${theme.text}`}>Solicitudes de medicamentos e insumos</h3>
        </div>
        <div className="flex gap-2">
          {pending.length > 0 && (
            <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-red-500 text-white">
              {pending.length} nuevas
            </span>
          )}
          {accepted.length > 0 && (
            <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-mdc-teal text-white">
              {accepted.length} por despachar
            </span>
          )}
        </div>
      </div>

      {pending.length === 0 && accepted.length === 0 ? (
        <p className={`p-6 text-sm text-center ${theme.muted}`}>No hay solicitudes pendientes.</p>
      ) : (
        <div className="max-h-[520px] overflow-y-auto">
          {pending.length > 0 && (
            <>
              <p className={`px-4 py-2 text-xs font-bold uppercase ${theme.muted} bg-slate-50 dark:bg-slate-900/50`}>
                Por aceptar
              </p>
              <ul className="divide-y divide-slate-200 dark:divide-slate-700">
                {pending.map((req) => (
                  <RequestCard
                    key={req.id}
                    req={req}
                    theme={theme}
                    medStock={medStock}
                    readOnly={readOnly}
                    busy={processingId === req.id}
                    onAccept={handleAccept}
                    onReject={onReject ? handleReject : undefined}
                    onDispatch={handleDispatch}
                  />
                ))}
              </ul>
            </>
          )}
          {accepted.length > 0 && (
            <>
              <p className={`px-4 py-2 text-xs font-bold uppercase ${theme.muted} bg-emerald-50 dark:bg-emerald-950/30`}>
                Aceptadas — listas para despacho
              </p>
              <ul className="divide-y divide-slate-200 dark:divide-slate-700">
                {accepted.map((req) => (
                  <RequestCard
                    key={req.id}
                    req={req}
                    theme={theme}
                    medStock={medStock}
                    readOnly={readOnly}
                    busy={processingId === req.id}
                    onAccept={handleAccept}
                    onReject={onReject ? handleReject : undefined}
                    onDispatch={handleDispatch}
                  />
                ))}
              </ul>
            </>
          )}
        </div>
      )}
    </div>
  );
}