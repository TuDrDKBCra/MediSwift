import type { Theme } from '../types';
import { Clock } from '../constants/icons';

interface Props {
  theme: Theme;
  secondsLeft: number;
  timeoutMinutes: number;
  onStayLoggedIn: () => void;
  onLogoutNow: () => void;
}

export function InactivityWarningModal({
  theme,
  secondsLeft,
  timeoutMinutes,
  onStayLoggedIn,
  onLogoutNow,
}: Props) {
  return (
    <div className="fixed inset-0 z-[80] flex items-center justify-center bg-black/60 p-4" role="alertdialog" aria-modal="true">
      <div className={`w-full max-w-md rounded-xl border p-6 shadow-2xl ${theme.panel}`}>
        <div className="flex items-center gap-3 mb-4">
          <Clock className="w-8 h-8 text-amber-500 shrink-0" strokeWidth={1.5} />
          <div>
            <h2 className={`text-lg font-bold ${theme.text}`}>Sesión por expirar</h2>
            <p className={`text-sm ${theme.muted}`}>
              Sin actividad durante {timeoutMinutes} minutos — se cerrará la sesión completa
            </p>
          </div>
        </div>

        <p className={`text-sm mb-4 ${theme.text}`}>
          Por seguridad, su sesión se cerrará automáticamente en{' '}
          <strong className="text-amber-600 dark:text-amber-400">{secondsLeft}</strong> segundos.
        </p>

        <div className="flex flex-wrap gap-2 justify-end">
          <button type="button" onClick={onLogoutNow} className="his-btn-secondary text-sm">
            Cerrar sesión ahora
          </button>
          <button type="button" onClick={onStayLoggedIn} className="his-btn-primary text-sm">
            Seguir conectado
          </button>
        </div>
      </div>
    </div>
  );
}