import { useState, useEffect, useMemo } from 'react';
import type { Patient, Theme, Finanzas } from '../types';
import { Input } from './forms';

interface Props {
    patient: Patient;
    onSave: (updatedPatient: Partial<Patient> & { id: string }) => void;
    theme: Theme;
    readOnly?: boolean;
}

const BLANK_FINANZAS: Finanzas = {
    montoInicial: 0,
    numeroAutorizacion: '',
    estadoTramite: 'En revisión',
    cargos: [],
    abonos: [],
};

export const FinanzasTab = ({ patient, onSave, theme, readOnly }: Props) => {
    const [finanzas, setFinanzas] = useState<Finanzas>(patient.finanzas || BLANK_FINANZAS);
    const [newCharge, setNewCharge] = useState({ concepto: '', monto: '' });
    const [newPayment, setNewPayment] = useState({ monto: '' });

    useEffect(() => {
        setFinanzas(patient.finanzas || BLANK_FINANZAS);
    }, [patient.finanzas]);

    const handleSave = () => {
        onSave({ id: patient.id, finanzas });
    };

    const addCharge = () => {
        if (!newCharge.concepto || !newCharge.monto) return;
        const updatedFinanzas = {
            ...finanzas,
            cargos: [...finanzas.cargos, { concepto: newCharge.concepto, monto: parseFloat(newCharge.monto) }]
        };
        setFinanzas(updatedFinanzas);
        onSave({ id: patient.id, finanzas: updatedFinanzas });
        setNewCharge({ concepto: '', monto: '' });
    };

    const addPayment = () => {
        if (!newPayment.monto) return;
        const updatedFinanzas = {
            ...finanzas,
            abonos: [...finanzas.abonos, { monto: parseFloat(newPayment.monto), fecha: new Date().toLocaleString('es-MX') }]
        };
        setFinanzas(updatedFinanzas);
        onSave({ id: patient.id, finanzas: updatedFinanzas });
        setNewPayment({ monto: '' });
    };

    const balance = useMemo(() => {
        const totalCargos = finanzas.cargos.reduce((sum, c) => sum + c.monto, 0);
        const totalAbonos = finanzas.abonos.reduce((sum, a) => sum + a.monto, 0);
        return finanzas.montoInicial - totalCargos + totalAbonos;
    }, [finanzas]);

    return (
        <div className={`p-6 rounded-xl border max-w-6xl ${theme.panel}`}>
            <h3 className="font-black text-xl mb-4 text-mdc-navy">Coordinación de Seguros y Finanzas</h3>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-6">
                <Input label="Monto Autorizado Inicial" name="montoInicial" value={String(finanzas.montoInicial)} onChange={e => setFinanzas(f => ({ ...f, montoInicial: parseFloat(e.target.value) || 0 }))} theme={theme} readOnly={readOnly} />
                <Input label="Número de Autorización" name="numeroAutorizacion" value={finanzas.numeroAutorizacion} onChange={e => setFinanzas(f => ({ ...f, numeroAutorizacion: e.target.value }))} theme={theme} readOnly={readOnly} />
                <div>
                    <label className={`block text-sm font-medium ${theme.muted}`}>Estado del Trámite</label>
                    <select value={finanzas.estadoTramite} onChange={e => setFinanzas(f => ({ ...f, estadoTramite: e.target.value as Finanzas['estadoTramite'] }))} disabled={readOnly} className={`mt-1 block w-full rounded-md border-gray-600 shadow-sm sm:text-sm ${theme.input} p-3`}>
                        <option>En revisión</option>
                        <option>Autorizado</option>
                        <option>Rechazado</option>
                        <option>Finiquitado</option>
                    </select>
                </div>
            </div>
            {!readOnly && (
                <button onClick={handleSave} className={`w-full py-3 mb-6 rounded-lg font-bold ${theme.accent}`}>Guardar Detalles de Autorización</button>
            )}

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                {/* Cargos */}
                <div className={`p-4 rounded-lg bg-slate-50 border border-slate-200 col-span-1 lg:col-span-2`}>
                    <h4 className="font-bold text-slate-300 mb-3">Cargos a la Cuenta</h4>
                    {!readOnly && (
                        <div className="flex gap-2 mb-3">
                            <input type="text" placeholder="Concepto del cargo" value={newCharge.concepto} onChange={e => setNewCharge({ ...newCharge, concepto: e.target.value })} className={`flex-2 p-2 rounded-lg border text-sm ${theme.input}`} />
                            <input type="number" placeholder="Monto" value={newCharge.monto} onChange={e => setNewCharge({ ...newCharge, monto: e.target.value })} className={`flex-1 p-2 rounded-lg border text-sm ${theme.input}`} />
                            <button onClick={addCharge} className={`px-4 rounded-lg font-bold text-sm ${theme.accentGreen}`}>+ Añadir</button>
                        </div>
                    )}
                    <div className="space-y-1 text-sm">
                        {finanzas.cargos.map((cargo, i) => (
                            <div key={i} className="flex justify-between p-2 bg-white border border-slate-100 rounded">
                                <span>{cargo.concepto}</span>
                                <span className="font-mono">${cargo.monto.toFixed(2)}</span>
                            </div>
                        ))}
                    </div>
                </div>

                {/* Balance y Abonos */}
                <div className="space-y-4">
                    <div className={`p-4 rounded-lg bg-slate-50 border border-slate-200`}>
                        <h4 className="font-bold text-slate-600 mb-2">Balance</h4>
                        <div className="text-3xl font-black text-mdc-teal font-mono">${balance.toFixed(2)}</div>
                        <div className="text-xs text-slate-400">Saldo restante</div>
                    </div>
                    <div className={`p-4 rounded-lg bg-slate-50 border border-slate-200`}>
                        <h4 className="font-bold text-slate-600 mb-3">Abonos / Pagos</h4>
                        {!readOnly && (
                            <div className="flex gap-2 mb-3">
                                <input type="number" placeholder="Monto del abono" value={newPayment.monto} onChange={e => setNewPayment({ monto: e.target.value })} className={`flex-1 p-2 rounded-lg border text-sm ${theme.input}`} />
                                <button onClick={addPayment} className={`px-4 rounded-lg font-bold text-sm ${theme.accentGreen}`}>+ Registrar</button>
                            </div>
                        )}
                        <div className="space-y-1 text-sm">
                            {finanzas.abonos.map((abono, i) => (
                                <div key={i} className="flex justify-between p-2 bg-white border border-slate-100 rounded">
                                    <span>Abono ({abono.fecha})</span>
                                    <span className="font-mono text-mdc-teal">${abono.monto.toFixed(2)}</span>
                                </div>
                            ))}
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
};