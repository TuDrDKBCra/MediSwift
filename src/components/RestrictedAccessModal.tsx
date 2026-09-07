import { ShieldAlert, X } from 'lucide-react';
import type { Theme } from '../types';
import { ROLE_LABELS } from '../constants/permissions';
import type { UserRole } from '../types/auth';

interface Props {
  theme: Theme;
  role: UserRole;
  onClose: () => void;
  onChangeAccount: () => void;
}

export function RestrictedAccessModal({ theme, role, onClose, onChangeAccount }: Props) {
  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in duration-200">
      <div className={`relative ${theme.panel} w-full max-w-md rounded-2xl shadow-2xl overflow-hidden animate-in zoom-in-95 duration-200`}>
        <div className="p-6 text-center space-y-4">
          <div className="mx-auto w-16 h-16 bg-red-100 dark:bg-red-900/30 rounded-full flex items-center justify-center">
            <ShieldAlert className="w-8 h-8 text-red-600 dark:text-red-500" />
          </div>
          
          <div>
            <h2 className={`text-xl font-black ${theme.text}`}>Acceso Restringido</h2>
            <p className={`mt-2 text-sm ${theme.muted}`}>
              Su rol actual (<strong>{ROLE_LABELS[role]}</strong>) no cuenta con los permisos necesarios para ingresar a este módulo.
            </p>
          </div>

          <div className={`p-3 rounded-lg text-xs text-left ${theme.panelAlt} ${theme.muted} border ${theme.border}`}>
            <strong>Seguridad y Privacidad:</strong> El acceso a la información clínica y administrativa está estrictamente regulado y auditado por seguridad del paciente.
          </div>
        </div>

        <div className={`p-4 border-t ${theme.border} ${theme.panelAlt} flex flex-col-reverse sm:flex-row justify-end gap-3`}>
          <button
            type="button"
            onClick={onClose}
            className={`px-4 py-2 text-sm font-bold rounded-lg border ${theme.border} hover:opacity-80 transition ${theme.text}`}
          >
            Volver
          </button>
          <button
            type="button"
            onClick={onChangeAccount}
            className="px-4 py-2 text-sm font-bold rounded-lg bg-mdc-teal hover:opacity-90 text-white transition"
          >
            Cambiar Cuenta
          </button>
        </div>
        
        <button
          type="button"
          onClick={onClose}
          className={`absolute top-4 right-4 p-2 rounded-full hover:bg-slate-500/10 transition ${theme.muted}`}
        >
          <X className="w-5 h-5" />
        </button>
      </div>
    </div>
  );
}
