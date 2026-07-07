import { useState, useEffect } from 'react';
import type { FC } from 'react';
import type { Patient, Theme, SignosVitales } from '../types';
import { Input, TextArea } from './forms';

interface Props {
    patient: Patient;
    onSave: (patient: Partial<Patient> & { id: string }) => void;
    theme: Theme;
}

export const SignosVitalesTab: FC<Props> = ({ patient, onSave, theme }) => {
    const [signos, setSignos] = useState<SignosVitales>(patient.signosVitales || {});

    useEffect(() => {
        setSignos(patient.signosVitales || {});
    }, [patient.signosVitales]);

    const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
        const { name, value } = e.target;
        setSignos((prev: SignosVitales) => ({ ...prev, [name]: value }));
    };

    const handleSave = () => {
        onSave({ id: patient.id, signosVitales: signos });
    };

    return (
        <div className="space-y-4">
            <h2 className="text-xl font-bold">Signos Vitales</h2>
            <div className="grid grid-cols-2 gap-4">
                <Input label="T/A" name="ta" value={signos.ta || ''} onChange={handleChange} theme={theme} />
                <Input label="Frec. Cardiaca" name="fc" value={signos.fc || ''} onChange={handleChange} theme={theme} />
                <Input label="Frec. Respiratoria" name="fr" value={signos.fr || ''} onChange={handleChange} theme={theme} />
                <Input label="Temperatura" name="temp" value={signos.temp || ''} onChange={handleChange} theme={theme} />
                <Input label="Glucosa" name="glucosa" value={signos.glucosa || ''} onChange={handleChange} theme={theme} />
                <Input label="Sat O2" name="satO2" value={signos.satO2 || ''} onChange={handleChange} theme={theme} />
            </div>
            <div className="pt-2">
                <TextArea label="Notas de Triage" name="notasTriage" value={signos.notasTriage || ''} onChange={handleChange} theme={theme} />
            </div>
            <button onClick={handleSave} className={`${theme.accent} px-4 py-2 rounded-lg text-sm font-bold text-white`}>
                Guardar Signos
            </button>
        </div>
    );
};