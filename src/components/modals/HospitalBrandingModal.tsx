import { useCallback, useRef } from 'react';
import { useExclusiveOverlay } from '../../hooks/useExclusiveOverlay';
import { useFocusTrap } from '../../hooks/useFocusTrap';
import type { Theme } from '../../types';
import { X, Building2 } from '../../constants/icons';
import { BrandingUploadsSection } from '../settings/BrandingUploadsSection';
import { canEditHospitalBranding } from '../../types/branding';
import type { UserRole } from '../../types/auth';

interface Props {
  isOpen: boolean;
  onClose: () => void;
  theme: Theme;
  isDark: boolean;
  role: UserRole | null | undefined;
}

export function HospitalBrandingModal({ isOpen, onClose, theme, isDark, role }: Props) {
  const dialogPanelRef = useRef<HTMLDivElement>(null);
  const closeBtnRef = useRef<HTMLButtonElement>(null);
  const close = useCallback(() => onClose(), [onClose]);
  useExclusiveOverlay('hospital-branding-modal', isOpen, close);
  useFocusTrap(isOpen, dialogPanelRef, { onEscape: close, initialFocusRef: closeBtnRef });

  if (!isOpen) return null;

  const canEdit = canEditHospitalBranding(role);

  return (
    <div
      className="fixed inset-0 z-50 flex items-stretch sm:items-center justify-center p-0 sm:p-4 bg-black/60 backdrop-blur-sm animate-fade-in"
      role="dialog"
      aria-modal="true"
      aria-labelledby="hospital-branding-title"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        ref={dialogPanelRef}
        tabIndex={-1}
        className={`w-full max-w-3xl h-[100dvh] max-h-[100dvh] sm:h-auto sm:max-h-[92vh] min-h-0 flex flex-col rounded-none sm:rounded-2xl shadow-2xl border ${theme.panel} overflow-hidden`}
      >
        <header className="px-4 sm:px-5 py-3 sm:py-4 border-b border-slate-300 dark:border-slate-600 flex items-center justify-between bg-slate-100 dark:bg-slate-800/90 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-mdc-teal text-white flex items-center justify-center shadow-sm shrink-0">
              <Building2 className="w-5 h-5" strokeWidth={2} />
            </div>
            <div className="min-w-0">
              <h2
                id="hospital-branding-title"
                className="text-base sm:text-lg font-bold text-slate-950 dark:text-white uppercase tracking-wide"
              >
                Marca del hospital
              </h2>
              <p className="text-xs text-slate-600 dark:text-slate-300">
                Aplica a todo el hospital · Logos, íconos y miniaturas institucionales
              </p>
            </div>
          </div>
          <button
            ref={closeBtnRef}
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl text-slate-500 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white hover:bg-slate-200 dark:hover:bg-slate-700 transition min-h-[44px] min-w-[44px] flex items-center justify-center border border-transparent dark:border-slate-600"
            aria-label="Cerrar marca del hospital"
          >
            <X className="w-5 h-5" />
          </button>
        </header>

        <div
          className="flex-1 min-h-0 overflow-y-auto overscroll-contain p-4 sm:p-6"
          data-testid="hospital-branding-modal-body"
        >
          <BrandingUploadsSection
            theme={theme}
            isDark={isDark}
            active={isOpen}
            canEdit={canEdit}
          />
        </div>

        <footer className="px-5 py-3.5 border-t border-slate-300 dark:border-slate-600 bg-slate-100 dark:bg-slate-800 flex items-center justify-end gap-2 shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2.5 rounded-xl bg-mdc-navy hover:bg-mdc-blue text-white text-sm font-bold shadow-md transition min-h-[44px] border border-slate-700/40 dark:border-white/35"
          >
            Cerrar
          </button>
        </footer>
      </div>
    </div>
  );
}
