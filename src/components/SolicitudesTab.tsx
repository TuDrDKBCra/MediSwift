import { useState, useEffect } from 'react';

import type { Patient, Theme, Solicitudes } from '../types';
import { TextArea } from './forms';

interface Props {
    patient: Patient;
    onSave: (patient: Partial<Patient> & { id: string }) => void;
    theme: Theme;
}

export const SolicitudesTab = ({ patient, onSave, theme }: Props) => {
    const [solicitudes, setSolicitudes] = useState<Solicitudes>(patient.solicitudes || { lab: '', imaging: '' });

    useEffect(() => {
        setSolicitudes(patient.solicitudes || { lab: '', imaging: '' });
    }, [patient.solicitudes]);

    const handleChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
        const { name, value } = e.target;
        setSolicitudes((prev: Solicitudes) => ({ ...prev, [name]: value }));
    };

    const handleSave = () => {
        onSave({ id: patient.id, solicitudes });
    };

    return (
        <div className="space-y-4">
            <h2 className="text-xl font-bold">Solicitudes Médicas</h2>
            <TextArea
                label="Laboratorio"
                name="lab"
                value={solicitudes.lab || ''}
                onChange={handleChange}
                theme={theme}
            />
            <TextArea
                label="Imagenología"
                name="imaging"
                value={solicitudes.imaging || ''}
                onChange={handleChange}
                theme={theme}
            />
            <button onClick={handleSave} className={`${theme.accent} px-4 py-2 rounded-lg text-sm font-bold text-white`}>
                Guardar Solicitudes
            </button>
        </div>
    );
};