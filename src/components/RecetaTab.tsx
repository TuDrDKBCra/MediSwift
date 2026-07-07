import { useState, useEffect } from 'react';

import type { Patient, Med, Theme } from '../types';
import { TextArea } from './forms';

interface Props {
    patient: Patient;
    onSave: (patient: Partial<Patient> & { id: string }) => void;
    theme: Theme;
    medStock?: Med[];
}

export const RecetaTab = ({ patient, onSave, theme }: Props) => {
    const [receta, setReceta] = useState(patient.receta || '');

    useEffect(() => {
        setReceta(patient.receta || '');
    }, [patient.receta]);

    const handleSave = () => {
        onSave({ id: patient.id, receta });
    };

    return (
        <div className="space-y-4">
            <h2 className="text-xl font-bold">Receta Médica</h2>
            <TextArea
                label="Escribe la receta"
                name="receta"
                value={receta}
                onChange={(e) => setReceta(e.target.value)}
                theme={theme}
            />
            <button onClick={handleSave} className={`${theme.accent} px-4 py-2 rounded-lg text-sm font-bold text-white`}>
                Guardar Receta
            </button>
        </div>
    );
};