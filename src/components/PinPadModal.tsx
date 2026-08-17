import { useState, useCallback } from 'react';
import type { Theme } from '../types';
import { Lock, Delete } from '../constants/icons';

export type PinPadMode = 'setup' | 'verify' | 'unlock';

interface Props {
  theme: Theme;
  mode: PinPadMode;
  staffNombre: string;
  onSubmit: (pin: string) => Promise<void>;
  onCancel?: () => void;
}

export function PinPadModal({ theme, mode, staffNombre, onSubmit, onCancel }: Props) {
  const [pin, setPin] = useState('');
  const [confirmPin, setConfirmPin] = useState('');
  const [step, setStep] = useState<'enter' | 'confirm'>('enter');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const title =
    mode === 'setup'
      ? step === 'enter'
        ? 'Cree su PIN de 4 dígitos'
        : 'Confirme su PIN'
      : mode === 'unlock'
        ? 'Identidad bloqueada'
        : 'Confirme su PIN';

  const subtitle =
    mode === 'setup'
      ? 'Lo usará para desbloquear su perfil tras una pausa breve'
      : mode === 'unlock'
        ? `Ingrese el PIN de ${staffNombre} para continuar`
        : `Ingrese el PIN de ${staffNombre}`;

  const appendDigit = useCallback(
    (d: string) => {
      setError(null);
      if (step === 'enter' && pin.length < 4) setPin((p) => p + d);
      else if (step === 'confirm' && confirmPin.length < 4) setConfirmPin((p) => p + d);
    },
    [step, pin.length, confirmPin.length],
  );

  const backspace = useCallback(() => {
    setError(null);
    if (step === 'confirm') setConfirmPin((p) => p.slice(0, -1));
    else setPin((p) => p.slice(0, -1));
  }, [step]);

  const handleSubmit = async () => {
    if (mode === 'setup') {
      if (step === 'enter') {
        if (pin.length !== 4) {
          setError('Ingrese 4 dígitos');
          return;
        }
        setStep('confirm');
        return;
      }
      if (confirmPin !== pin) {
        setError('Los PIN no coinciden');
        setConfirmPin('');
        return;
      }
    } else if (pin.length !== 4) {
      setError('Ingrese 4 dígitos');
      return;
    }

    setBusy(true);
    setError(null);
    try {
      await onSubmit(mode === 'setup' ? pin : pin);
      setPin('');
      setConfirmPin('');
      setStep('enter');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'PIN incorrecto');
      setPin('');
      setConfirmPin('');
      setStep('enter');
    } finally {
      setBusy(false);
    }
  };

  const dots = step === 'confirm' ? confirmPin : pin;

  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center bg-mdc-navy/75 p-4" role="dialog" aria-modal="true">
      <div className={`w-full max-w-sm rounded-xl border p-6 shadow-2xl ${theme.panel}`}>
        <div className="flex items-center gap-3 mb-4">
          <Lock className="w-7 h-7 text-mdc-teal shrink-0" strokeWidth={1.75} />
          <div>
            <h2 className={`text-lg font-bold ${theme.text}`}>{title}</h2>
            <p className={`text-sm ${theme.muted}`}>{subtitle}</p>
          </div>
        </div>

        <div className="flex justify-center gap-3 mb-4">
          {[0, 1, 2, 3].map((i) => (
            <span
              key={i}
              className={`w-3 h-3 rounded-full border-2 ${
                i < dots.length ? 'bg-mdc-teal border-mdc-teal' : theme.border
              }`}
            />
          ))}
        </div>

        {error && (
          <p className="text-red-500 text-sm text-center mb-3" role="alert">
            {error}
          </p>
        )}

        <div className="grid grid-cols-3 gap-2 mb-4">
          {['1', '2', '3', '4', '5', '6', '7', '8', '9'].map((d) => (
            <button
              key={d}
              type="button"
              disabled={busy}
              onClick={() => appendDigit(d)}
              className={`h-12 rounded-lg font-bold text-lg border ${theme.border} ${theme.panelAlt} hover:opacity-90 disabled:opacity-50`}
            >
              {d}
            </button>
          ))}
          <button
            type="button"
            disabled={busy}
            onClick={onCancel}
            className={`h-12 rounded-lg text-xs font-semibold border ${theme.border} ${theme.muted}`}
          >
            {onCancel ? 'Salir' : ''}
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => appendDigit('0')}
            className={`h-12 rounded-lg font-bold text-lg border ${theme.border} ${theme.panelAlt} hover:opacity-90 disabled:opacity-50`}
          >
            0
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={backspace}
            className={`h-12 rounded-lg flex items-center justify-center border ${theme.border} ${theme.panelAlt}`}
            aria-label="Borrar"
          >
            <Delete className="w-5 h-5" strokeWidth={1.75} />
          </button>
        </div>

        <button
          type="button"
          disabled={busy || (step === 'enter' ? pin.length !== 4 : confirmPin.length !== 4)}
          onClick={handleSubmit}
          className="his-btn-primary w-full disabled:opacity-50"
        >
          {busy ? 'Verificando…' : mode === 'setup' && step === 'enter' ? 'Continuar' : 'Confirmar'}
        </button>
      </div>
    </div>
  );
}