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
    className="fixed inset-0 bg-mdc-navy/50 flex items-center justify-center z-50 p-4"
    role="alertdialog"
    aria-modal="true"
    aria-labelledby="confirm-title"
  >
    <div className={`p-6 rounded-2xl border max-w-md w-full ${theme.panel}`}>
      <h2 id="confirm-title" className="text-xl font-black text-mdc-navy mb-3">{title}</h2>
      <p className="text-slate-600 leading-relaxed">{message}</p>
      <div className="flex justify-end gap-3 mt-6">
        <button
          onClick={onCancel}
          className="px-5 py-2.5 rounded-lg text-sm font-bold text-slate-600 hover:bg-slate-100 min-h-[44px]"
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