import { Lock } from 'lucide-react';
import type { Theme } from '../types';
import { useAuth } from '../hooks/useAuth';
import { isOriginLockedToSingleTenant } from '../utils/bootBrandingSync';
import { SuperAdminConsoleView } from './SuperAdminConsoleView';

interface Props {
  theme: Theme;
  isSuperAdmin?: boolean;
  onNotify?: (msg: string, type?: 'success' | 'error' | 'warning') => void;
}

export function CeoMasterConsoleView({ theme, isSuperAdmin: propIsSuperAdmin, onNotify }: Props) {
  const { isSuperAdmin: authIsSuperAdmin } = useAuth();
  const effectiveIsSuperAdmin = propIsSuperAdmin ?? authIsSuperAdmin;

  if (isOriginLockedToSingleTenant()) {
    return (
      <div className={`p-8 text-center max-w-lg mx-auto my-12 rounded-2xl border shadow-xl ${theme.panel}`}>
        <div className="w-16 h-16 mx-auto mb-4 rounded-full bg-sky-100 dark:bg-sky-950/60 flex items-center justify-center text-sky-600">
          <Lock className="w-8 h-8" />
        </div>
        <h2 className="text-xl font-bold text-slate-900 dark:text-white">URL Exclusiva de Institución</h2>
        <p className={`text-sm mt-2 ${theme.muted}`}>
          Este enlace está aislado exclusivamente para esta clínica. Para administrar todas las instituciones de forma centralizada, accede desde el Hub Maestro de MediSwift.
        </p>
      </div>
    );
  }

  if (effectiveIsSuperAdmin) {
    return (
      <SuperAdminConsoleView
        theme={theme}
        isSuperAdmin={true}
        onNotify={onNotify ? (msg, type = 'success') => onNotify(msg, type) : undefined}
      />
    );
  }

  return (
    <div className={`p-8 text-center max-w-lg mx-auto my-12 rounded-2xl border shadow-xl ${theme.panel}`}>
      <div className="w-16 h-16 mx-auto mb-4 rounded-full bg-red-100 dark:bg-red-950/60 flex items-center justify-center text-red-600">
        <Lock className="w-8 h-8" />
      </div>
      <h2 className="text-xl font-bold text-slate-900 dark:text-white">Acceso Restringido</h2>
      <p className={`text-sm mt-2 ${theme.muted}`}>
        Esta sección requiere privilegios confirmados de Super Administrador de la plataforma.
      </p>
    </div>
  );
}
