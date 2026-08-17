import { useState, useEffect, useMemo } from 'react';
import type { Patient, Theme, Finanzas } from '../types';
import type { ServicePrice } from '../types/settings';
import { Input } from './forms';
import { SectionLockActions } from './SectionLockActions';
import { useSectionLock } from '../hooks/useSectionLock';
import { hasFinanzasData } from '../utils/sectionData';
import { HisPanel } from './ui/HisPanel';

interface Props {
    patient: Patient;
    onSave: (updatedPatient: Partial<Patient> & { id: string }) => void;
    theme: Theme;
    readOnly?: boolean;
    servicePrices?: ServicePrice[];
}

const BLANK_FINANZAS: Finanzas = {
    montoInicial: 0,
    numeroAutorizacion: '',
    estadoTramite: 'En revisión',
    cargos: [],
    abonos: [],
};

export const FinanzasTab = ({ patient, onSave, theme, readOnly, servicePrices = [] }: Props) => {
    const [finanzas, setFinanzas] = useState<Finanzas>(patient.finanzas || BLANK_FINANZAS);
    const [newCharge, setNewCharge] = useState({ concepto: '', monto: '' });
    const [selectedServiceId, setSelectedServiceId] = useState('');
    const [newPayment, setNewPayment] = useState({ monto: '' });
    const hasData = useMemo(() => hasFinanzasData(patient.finanzas), [patient.finanzas]);
    const lock = useSectionLock(hasData, readOnly, patient.id);
    const fieldsLocked = lock.isLocked;

    const applyServicePrice = (serviceId: string) => {
        setSelectedServiceId(serviceId);
        const svc = servicePrices.find((p) => p.id === serviceId);
        if (svc) {
            setNewCharge({ concepto: svc.nombre, monto: String(svc.precio) });
        }
    };

    useEffect(() => {
        setFinanzas(patient.finanzas || BLANK_FINANZAS);
    }, [patient.finanzas, patient.id]);

    const handleSave = () => {
        onSave({ id: patient.id, finanzas });
        lock.lock();
    };

    const handleCancel = () => {
        setFinanzas(patient.finanzas || BLANK_FINANZAS);
        setNewCharge({ concepto: '', monto: '' });
        setNewPayment({ monto: '' });
        setSelectedServiceId('');
        lock.cancelEdit();
    };

    const addCharge = () => {
        if (fieldsLocked || !newCharge.concepto || !newCharge.monto) return;
        const updatedFinanzas = {
            ...finanzas,
            cargos: [...finanzas.cargos, { concepto: newCharge.concepto, monto: parseFloat(newCharge.monto) }]
        };
        setFinanzas(updatedFinanzas);
        onSave({ id: patient.id, finanzas: updatedFinanzas });
        setNewCharge({ concepto: '', monto: '' });
    };

    const addPayment = () => {
        if (fieldsLocked || !newPayment.monto) return;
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
        <div className="space-y-4 max-w-5xl">
        <div
          className={`rounded-xl border-2 border-amber-500/40 bg-amber-500/5 px-4 py-3 ${theme.border}`}
          role="note"
        >
          <p className={`text-sm font-bold ${theme.text}`}>Cobranza y autorizaciones económicas</p>
          <p className={`text-xs mt-1 ${theme.muted}`}>
            Aquí se registran montos, número de autorización, cargos y abonos. No es la nota médica ni el
            informe PDF de la aseguradora (esos están en pestañas distintas del menú).
          </p>
        </div>
        <HisPanel
            title="Finanzas y cobranza"
            subtitle={
              fieldsLocked && hasData
                ? 'Datos guardados — pulse Editar para modificar'
                : `Paciente: ${patient.nombre} · ${patient.aseguradora || 'Sin aseguradora'}`
            }
            actions={
                <SectionLockActions
                    isLocked={lock.isLocked}
                    canEdit={lock.canEdit}
                    editing={lock.editing}
                    onEdit={lock.startEdit}
                    onCancel={handleCancel}
                    onSave={handleSave}
                    saveLabel="Guardar cobranza"
                />
            }
        >
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-6">
                <Input label="Monto Autorizado Inicial" name="montoInicial" value={String(finanzas.montoInicial)} onChange={e => setFinanzas(f => ({ ...f, montoInicial: parseFloat(e.target.value) || 0 }))} theme={theme} readOnly={fieldsLocked} />
                <Input label="Número de Autorización" name="numeroAutorizacion" value={finanzas.numeroAutorizacion} onChange={e => setFinanzas(f => ({ ...f, numeroAutorizacion: e.target.value }))} theme={theme} readOnly={fieldsLocked} />
                <div>
                    <label className={`block text-sm font-medium ${theme.muted}`}>Estado del Trámite</label>
                    <select value={finanzas.estadoTramite} onChange={e => setFinanzas(f => ({ ...f, estadoTramite: e.target.value as Finanzas['estadoTramite'] }))} disabled={fieldsLocked} className={`mt-1 block w-full rounded-md border-gray-600 shadow-sm sm:text-sm ${theme.input} p-3`}>
                        <option>En revisión</option>
                        <option>Autorizado</option>
                        <option>Rechazado</option>
                        <option>Finiquitado</option>
                    </select>
                </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                {/* Cargos */}
                <div className={`p-4 rounded-lg border col-span-1 lg:col-span-2 ${theme.panelAlt}`}>
                    <h4 className={`font-bold mb-3 ${theme.text}`}>Cargos a la Cuenta</h4>
                    {!fieldsLocked && (
                        <div className="space-y-2 mb-3">
                            {servicePrices.length > 0 && (
                                <select
                                    value={selectedServiceId}
                                    onChange={(e) => applyServicePrice(e.target.value)}
                                    className={`w-full p-2 rounded-lg border text-sm ${theme.input}`}
                                >
                                    <option value="">— Tarifario del hospital —</option>
                                    {servicePrices.map((s) => (
                                        <option key={s.id} value={s.id}>
                                            {s.nombre} (${s.precio.toFixed(2)})
                                        </option>
                                    ))}
                                </select>
                            )}
                            <div className="flex gap-2">
                                <input type="text" placeholder="Concepto del cargo" value={newCharge.concepto} onChange={e => setNewCharge({ ...newCharge, concepto: e.target.value })} className={`flex-2 p-2 rounded-lg border text-sm ${theme.input}`} />
                                <input type="number" placeholder="Monto" value={newCharge.monto} onChange={e => setNewCharge({ ...newCharge, monto: e.target.value })} className={`flex-1 p-2 rounded-lg border text-sm ${theme.input}`} />
                                <button onClick={() => { addCharge(); setSelectedServiceId(''); }} className={`px-4 rounded-lg font-bold text-sm ${theme.accentGreen}`}>+ Añadir</button>
                            </div>
                        </div>
                    )}
                    <div className="space-y-1 text-sm">
                        {finanzas.cargos.map((cargo, i) => (
                            <div key={i} className={`flex justify-between p-2 rounded border ${theme.surface} ${theme.border} ${theme.text}`}>
                                <span>{cargo.concepto}</span>
                                <span className="font-mono">${cargo.monto.toFixed(2)}</span>
                            </div>
                        ))}
                    </div>
                </div>

                {/* Balance y Abonos */}
                <div className="space-y-4">
                    <div className={`p-4 rounded-lg border ${theme.panelAlt}`}>
                        <h4 className={`font-bold mb-2 ${theme.text}`}>Balance</h4>
                        <div className="text-3xl font-black text-mdc-teal font-mono">${balance.toFixed(2)}</div>
                        <div className={`text-xs ${theme.muted}`}>Saldo restante</div>
                    </div>
                    <div className={`p-4 rounded-lg border ${theme.panelAlt}`}>
                        <h4 className={`font-bold mb-3 ${theme.text}`}>Abonos / Pagos</h4>
                        {!fieldsLocked && (
                            <div className="flex gap-2 mb-3">
                                <input type="number" placeholder="Monto del abono" value={newPayment.monto} onChange={e => setNewPayment({ monto: e.target.value })} className={`flex-1 p-2 rounded-lg border text-sm ${theme.input}`} />
                                <button onClick={addPayment} className={`px-4 rounded-lg font-bold text-sm ${theme.accentGreen}`}>+ Registrar</button>
                            </div>
                        )}
                        <div className="space-y-1 text-sm">
                            {finanzas.abonos.map((abono, i) => (
                                <div key={i} className={`flex justify-between p-2 rounded border ${theme.surface} ${theme.border} ${theme.text}`}>
                                    <span>Abono ({abono.fecha})</span>
                                    <span className="font-mono text-mdc-teal">${abono.monto.toFixed(2)}</span>
                                </div>
                            ))}
                        </div>
                    </div>
                </div>
            </div>
        </HisPanel>
        </div>
    );
};