
import type { FC } from 'react';
import type { Theme } from '../types';

interface Props {
  title: string;
  message: string;
  onConfirm: () => void;
  onCancel: () => void;
  theme: Theme;
}

export const ConfirmationModal: FC<Props> = ({ title, message, onConfirm, onCancel, theme }) => {
  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center">
      <div className={`p-6 rounded-lg border max-w-lg w-full ${theme.panel}`}>
        <h2 className="text-xl font-bold mb-4">{title}</h2>
        <p>{message}</p>
        <div className="flex justify-end gap-4 mt-4">
          <button onClick={onCancel} className={`px-4 py-2 rounded-lg text-sm font-bold text-white`}>
            Cancelar
          </button>
          <button onClick={onConfirm} className={`${theme.accent} px-4 py-2 rounded-lg text-sm font-bold text-white`}>
            Confirmar
          </button>
        </div>
      </div>
    </div>
  );
};
