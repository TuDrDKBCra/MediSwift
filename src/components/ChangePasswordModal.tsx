import { useState, type FormEvent } from 'react';
import type { Theme } from '../types';
import { KeyRound } from '../constants/icons';

interface Props {
  theme: Theme;
  onClose: () => void;
  onSubmit: (current: string, next: string) => Promise<void>;
}

export function ChangePasswordModal({ theme, onClose, onSubmit }: Props) {
  const [current, setCurrent] = useState('');
  const [next, setNext] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    if (next !== confirm) {
      setError('La confirmación no coincide con la nueva contraseña.');
      return;
    }
    if (next.length < 6) {
      setError('La nueva contraseña debe tener al menos 6 caracteres.');
      return;
    }
    setSaving(true);
    try {
      await onSubmit(current, next);
      onClose();
    } catch (err: unknown) {
      const code = (err as { code?: string }).code;
      if (code === 'auth/wrong-password' || code === 'auth/invalid-credential') {
        setError('La contraseña actual es incorrecta.');
      } else {
        setError(err instanceof Error ? err.message : 'No se pudo cambiar la contraseña.');
      }
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" role="dialog" aria-modal="true">
      <form onSubmit={handleSubmit} className={`w-full max-w-md rounded-xl border p-5 shadow-xl ${theme.panel}`}>
        <div className="flex items-center gap-2 mb-4">
          <KeyRound className="w-5 h-5 text-mdc-blue" strokeWidth={1.75} />
          <h2 className={`text-lg font-bold ${theme.text}`}>Cambiar contraseña</h2>
        </div>

        <div className="space-y-3">
          <input
            required
            type="password"
            placeholder="Contraseña actual"
            value={current}
            onChange={(e) => setCurrent(e.target.value)}
            className={`w-full px-3 py-2 border rounded min-h-[44px] ${theme.input}`}
            autoComplete="current-password"
          />
          <input
            required
            type="password"
            minLength={6}
            placeholder="Nueva contraseña"
            value={next}
            onChange={(e) => setNext(e.target.value)}
            className={`w-full px-3 py-2 border rounded min-h-[44px] ${theme.input}`}
            autoComplete="new-password"
          />
          <input
            required
            type="password"
            minLength={6}
            placeholder="Confirmar nueva contraseña"
            value={confirm}
            onChange={(e) => setConfirm(e.target.value)}
            className={`w-full px-3 py-2 border rounded min-h-[44px] ${theme.input}`}
            autoComplete="new-password"
          />
        </div>

        {error && (
          <p className="mt-3 text-sm text-red-600" role="alert">{error}</p>
        )}

        <div className="mt-5 flex gap-2 justify-end">
          <button type="button" onClick={onClose} className="his-btn-secondary">
            Cancelar
          </button>
          <button type="submit" disabled={saving} className="his-btn-primary">
            {saving ? 'Guardando…' : 'Actualizar'}
          </button>
        </div>
      </form>
    </div>
  );
}