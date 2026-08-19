import type { PresenceRecord } from '../../types/comms';
import type { Theme } from '../../types';
import { ROLE_LABELS } from '../../constants/permissions';
import { Shield, Stethoscope, Clock, X } from '../../constants/icons';

interface Props {
  peer: PresenceRecord | null;
  theme: Theme;
  onClose: () => void;
}

export function UserProfileModal({ peer, theme, onClose }: Props) {
  if (!peer) return null;

  const isOnline = peer.online || Date.now() - new Date(peer.lastSeen).getTime() < 90000;
  const name = peer.staffNombre ?? peer.accountNombre ?? 'Personal Hospitalario';
  const roleLabel = ROLE_LABELS[peer.role] ?? peer.role;

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-sm flex items-center justify-center p-4 animate-in fade-in duration-200">
      <div
        className={`w-full max-w-sm rounded-2xl border p-6 shadow-2xl space-y-5 ${theme.panel} animate-in zoom-in-95 duration-150 relative`}
        role="dialog"
        aria-modal="true"
        aria-labelledby="peer-profile-title"
      >
        <button
          type="button"
          onClick={onClose}
          className="absolute top-4 right-4 p-1.5 rounded-lg text-slate-400 hover:text-slate-200 hover:bg-slate-800 transition"
          aria-label="Cerrar perfil"
        >
          <X className="w-5 h-5" />
        </button>

        <div className="text-center pt-2">
          <div className="relative inline-block mx-auto mb-3">
            <div className="w-20 h-20 rounded-full bg-gradient-to-tr from-mdc-blue to-teal-500 text-white flex items-center justify-center text-2xl font-black shadow-lg">
              {name.charAt(0).toUpperCase()}
            </div>
            <span
              className={`absolute bottom-0 right-0 w-5 h-5 rounded-full border-2 border-slate-900 ${
                isOnline ? 'bg-emerald-500 shadow-sm shadow-emerald-500/50' : 'bg-slate-500'
              }`}
              title={isOnline ? 'En línea' : 'Desconectado'}
            />
          </div>

          <h2 id="peer-profile-title" className={`text-lg font-black ${theme.text}`}>
            {name}
          </h2>
          <p className="text-xs font-semibold text-mdc-blue dark:text-mdc-teal mt-0.5">
            {roleLabel}
          </p>
        </div>

        <div className="space-y-3 divide-y divide-slate-200 dark:divide-slate-700/60 text-xs">
          <div className="pt-2 flex items-center justify-between">
            <span className={`flex items-center gap-2 ${theme.muted}`}>
              <Shield className="w-4 h-4 text-mdc-teal" /> Rol en el sistema:
            </span>
            <span className="font-bold">{roleLabel}</span>
          </div>

          {peer.area && (
            <div className="pt-2 flex items-center justify-between">
              <span className={`flex items-center gap-2 ${theme.muted}`}>
                <Stethoscope className="w-4 h-4 text-mdc-blue" /> Área asignada:
              </span>
              <span className="font-bold">{peer.area}</span>
            </div>
          )}

          <div className="pt-2 flex items-center justify-between">
            <span className={`flex items-center gap-2 ${theme.muted}`}>
              <Clock className="w-4 h-4 text-amber-500" /> Estado de conexión:
            </span>
            <span
              className={`font-bold inline-flex items-center gap-1 ${
                isOnline ? 'text-emerald-500' : 'text-slate-400'
              }`}
            >
              <span className={`w-2 h-2 rounded-full ${isOnline ? 'bg-emerald-500' : 'bg-slate-400'}`} />
              {isOnline ? 'En línea' : `Última vez: ${new Date(peer.lastSeen).toLocaleTimeString('es-MX', { hour: '2-digit', minute: '2-digit' })}`}
            </span>
          </div>
        </div>

        <div className="pt-3">
          <button
            type="button"
            onClick={onClose}
            className="w-full his-btn-primary py-2.5 rounded-xl text-xs font-bold"
          >
            Aceptar
          </button>
        </div>
      </div>
    </div>
  );
}
