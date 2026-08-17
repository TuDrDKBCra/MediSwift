import type { SystemControl } from '../types/comms';
import { AlertTriangle } from '../constants/icons';

interface Props {
  control: SystemControl;
  isNoticePeriod: boolean;
  isSuspended: boolean;
}

function formatDate(iso?: string) {
  if (!iso) return '';
  return new Date(iso).toLocaleString('es-MX', { dateStyle: 'long', timeStyle: 'short' });
}

export function ServiceNoticeBanner({ control, isNoticePeriod, isSuspended }: Props) {
  if (!control.suspensionScheduled) return null;

  if (isSuspended) {
    return (
      <div className="px-4 py-2 bg-red-700 text-white text-sm border-b border-red-900 flex items-center gap-2" role="alert">
        <AlertTriangle className="w-4 h-4 shrink-0" strokeWidth={1.75} />
        <span>
          <strong>Servicio suspendido.</strong> {control.message ?? 'Contacte al proveedor del sistema.'}
        </span>
      </div>
    );
  }

  if (isNoticePeriod) {
    return (
      <div className="px-4 py-2 bg-amber-600 text-white text-sm border-b border-amber-800 flex items-center gap-2" role="alert">
        <AlertTriangle className="w-4 h-4 shrink-0" strokeWidth={1.75} />
        <span>
          <strong>Aviso de suspensión programada</strong> para el {formatDate(control.effectiveAt)}.
          {control.message ? ` Motivo: ${control.message}` : ''}
        </span>
      </div>
    );
  }

  return null;
}

export function SuspensionScreen({ control }: { control: SystemControl }) {
  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-950 text-slate-100 p-6">
      <div className="max-w-md text-center space-y-4">
        <AlertTriangle className="w-16 h-16 text-red-500 mx-auto" strokeWidth={1.25} />
        <h1 className="text-2xl font-bold">Servicio no disponible</h1>
        <p className="text-slate-400">
          El acceso al sistema hospitalario ha sido suspendido temporalmente.
        </p>
        {control.message && (
          <p className="text-sm bg-slate-800 rounded-lg p-4 border border-slate-700">{control.message}</p>
        )}
        <p className="text-xs text-slate-500">
          Suspensión efectiva desde {formatDate(control.effectiveAt)}.
          <br />
          Contacte a administración o al proveedor del software.
        </p>
      </div>
    </div>
  );
}