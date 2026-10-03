import { useCallback, useEffect, useId, useRef, useState } from 'react';
import type { Theme } from '../../../types';
import { useFocusTrap } from '../../../hooks/useFocusTrap';

export interface ConfirmRequest {
  title: string;
  message: string;
  confirmLabel: string;
  /** Si se define, se pide un texto obligatorio (p. ej. motivo del rechazo). */
  inputLabel?: string;
  onConfirm: (value: string) => void;
}

interface Props {
  theme: Theme;
  request: ConfirmRequest | null;
  onCancel: () => void;
}

/** Sustituye a confirm()/prompt(): diálogo accesible con trampa de foco, Escape y devolución del foco. */
export function ConfirmDialog({ theme, request, onCancel }: Props) {
  if (!request) return null;
  return <ConfirmDialogBody theme={theme} request={request} onCancel={onCancel} />;
}

function ConfirmDialogBody({ theme, request, onCancel }: { theme: Theme; request: ConfirmRequest; onCancel: () => void }) {
  const ref = useRef<HTMLDivElement>(null);
  const cancelRef = useRef<HTMLButtonElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const titleId = useId();
  const descId = useId();
  const [value, setValue] = useState('');
  // onEscape estable: si cambiara en cada render, el trap se reiniciaría y robaría el foco.
  const cancelLatest = useRef(onCancel);
  useEffect(() => { cancelLatest.current = onCancel; }, [onCancel]);
  const onEscape = useCallback(() => cancelLatest.current(), []);
  useFocusTrap(true, ref, { onEscape, initialFocusRef: request.inputLabel ? inputRef : cancelRef });
  const needsText = Boolean(request.inputLabel);
  const ok = !needsText || value.trim().length > 0;
  return (
    <div className="fixed inset-0 z-[60] bg-black/50 flex items-center justify-center p-4">
      <div
        ref={ref}
        role="alertdialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={descId}
        tabIndex={-1}
        className={`w-full max-w-md max-h-[90dvh] overflow-y-auto rounded-2xl border p-5 space-y-4 ${theme.panel}`}
      >
        <h3 id={titleId} className={`font-bold ${theme.text}`}>{request.title}</h3>
        <p id={descId} className={`text-sm whitespace-pre-line ${theme.text}`}>{request.message}</p>
        {needsText ? (
          <label className={`block text-xs font-bold ${theme.text}`}>
            {request.inputLabel}
            <textarea
              ref={inputRef}
              value={value}
              onChange={(e) => setValue(e.target.value)}
              rows={3}
              className={`mt-1 w-full px-2 py-1.5 rounded border text-sm font-normal ${theme.input}`}
            />
          </label>
        ) : null}
        <div className="flex justify-end gap-2">
          <button ref={cancelRef} type="button" className="his-btn-secondary" onClick={onCancel}>Cancelar</button>
          <button type="button" className="his-btn-primary" disabled={!ok} onClick={() => request.onConfirm(value.trim())}>{request.confirmLabel}</button>
        </div>
      </div>
    </div>
  );
}
