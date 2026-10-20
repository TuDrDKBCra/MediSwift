import type { FC } from 'react';
import type { Theme } from '../types';

interface Props {
  title: string;
  message: string;
  onConfirm: () => void;
  onCancel: () => void;
  theme: Theme;
}

export const ConfirmationModal: FC<Props> = ({ title, message, onConfirm, onCancel, theme }) => (
  <div
    className="fixed inset-0 bg-mdc-navy/50 flex items-center justify-center z-[80] p-4"
    role="alertdialog"
    aria-modal="true"
    aria-labelledby="confirm-title"
  >
    <div className={`p-6 rounded-2xl border max-w-md w-full ${theme.panel}`}>
      <h2 id="confirm-title" className={`text-xl font-black mb-3 ${theme.text}`}>{title}</h2>
      <p className={`leading-relaxed ${theme.muted}`}>{message}</p>
      <div className="flex justify-end gap-3 mt-6">
        <button
          onClick={onCancel}
          className={`px-5 py-2.5 rounded-lg text-sm font-bold hover:bg-slate-100 dark:hover:bg-slate-700 min-h-[44px] ${theme.muted}`}
        >
          Cancelar
        </button>
        <button
          onClick={onConfirm}
          className="bg-red-600 hover:bg-red-700 text-white px-5 py-2.5 rounded-lg text-sm font-bold min-h-[44px]"
        >
          Confirmar
        </button>
      </div>
    </div>
  </div>
);