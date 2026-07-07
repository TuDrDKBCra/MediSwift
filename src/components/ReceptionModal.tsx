
import type { FC } from 'react';
import type { Theme, Patient } from '../types';

interface Props {
  onClose: () => void;
  onAddPatient: (patient: Patient) => void;
  theme: Theme;
}

export const ReceptionModal: FC<Props> = ({ onClose, onAddPatient, theme }) => {
    const handleAddPatient = () => {
        const newPatient: Patient = {
            id: new Date().toISOString(),
            nombre: 'Nuevo Paciente',
            fechaIngreso: new Date().toISOString(),
            prioridad: 'Verde',
            estado: 'Espera Triage',
            aseguradora: 'N/A',
            edad: 0,
        };
        onAddPatient(newPatient);
    };

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center">
      <div className={`p-6 rounded-lg border max-w-lg w-full ${theme.panel}`}>
        <h2 className="text-xl font-bold mb-4">Nuevo Ingreso</h2>
        <p>Reception Modal Placeholder</p>
        <button onClick={handleAddPatient} className={`${theme.accent} px-4 py-2 rounded-lg text-sm font-bold text-white mt-4`}>
            Agregar Paciente
        </button>
        <button onClick={onClose} className={`${theme.accent} px-4 py-2 rounded-lg text-sm font-bold text-white mt-4`}>
          Cerrar
        </button>
      </div>
    </div>
  );
};
