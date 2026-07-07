import { useState, useEffect } from 'react';

import type { Patient, Theme } from '../types';
import { TextArea } from './forms';

interface Props {
    patient: Patient;
    onSave: (patient: Partial<Patient> & { id: string }) => void;
    theme: Theme;
}

export const NotaMedicaTab = ({ patient, onSave, theme }: Props) => {
    const [nota, setNota] = useState(patient.notaMedica || '');

    useEffect(() => {
        setNota(patient.notaMedica || '');
    }, [patient.notaMedica]);

    const handleSave = () => {
        onSave({ id: patient.id, notaMedica: nota });
    };

    return (
        <div className="space-y-4">
            <h2 className="text-xl font-bold">Nota Médica</h2>
            <TextArea
                label="Escribe la nota médica"
                name="notaMedica"
                value={nota}
                onChange={(e) => setNota(e.target.value)}
                theme={theme}
            />
            <button onClick={handleSave} className={`${theme.accent} px-4 py-2 rounded-lg text-sm font-bold text-white`}>
                Guardar Nota
            </button>
        </div>
    );
};