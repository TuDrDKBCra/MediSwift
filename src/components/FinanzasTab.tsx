import { useState, useEffect, useMemo } from 'react';
import type { Patient, Theme, Finanzas } from '../types';
import type { ServicePrice } from '../types/settings';
import { Input } from './forms';
import { SectionLockActions } from './SectionLockActions';
import { useSectionLock } from '../hooks/useSectionLock';
import { hasFinanzasData } from '../utils/sectionData';
import { HisPanel } from './ui/HisPanel';
import { printAccountStatement } from '../utils/print';
import { logoUrl } from '../assets/brand';
import { Printer, Trash2, DollarSign, Wallet, Shield } from '../constants/icons';
import { InsuranceSiniestrosPanel } from './insurance/InsuranceSiniestrosPanel';
import { resolveServicePrice } from '../utils/insurerPriceResolver';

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

export const FinanzasTab = ({
  patient,
  onSave,
  theme,
  readOnly,
  servicePrices = [],
}: Props) => {
  const [finanzas, setFinanzas] = useState<Finanzas>(patient.finanzas || BLANK_FINANZAS);
  const [newCharge, setNewCharge] = useState({ concepto: '', monto: '' });
  const [selectedServiceId, setSelectedServiceId] = useState('');
  const [appliedTariffInfo, setAppliedTariffInfo] = useState<{
    precio: number;
    isCustom: boolean;
    insurerLabel: string;
    basePrice: number;
  } | null>(null);
  const [newPayment, setNewPayment] = useState({ monto: '', concepto: '' });
  const hasData = useMemo(() => hasFinanzasData(patient.finanzas), [patient.finanzas]);
  const lock = useSectionLock(hasData, readOnly, patient.id);
  const fieldsLocked = lock.isLocked;

  const applyServicePrice = (serviceId: string) => {
    setSelectedServiceId(serviceId);
    const svc = servicePrices.find((p) => p.id === serviceId);
    if (svc) {
      const resolved = resolveServicePrice(svc, patient.aseguradora);
      setNewCharge({ concepto: svc.nombre, monto: String(resolved.precio) });
      setAppliedTariffInfo(resolved);
    } else {
      setAppliedTariffInfo(null);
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
    setNewPayment({ monto: '', concepto: '' });
    setSelectedServiceId('');
    lock.cancelEdit();
  };

  const addCharge = () => {
    if (fieldsLocked || !newCharge.concepto || !newCharge.monto) return;
    const val = parseFloat(newCharge.monto);
    if (isNaN(val) || val <= 0) return;
    const updatedFinanzas = {
      ...finanzas,
      cargos: [...finanzas.cargos, { concepto: newCharge.concepto, monto: val }],
    };
    setFinanzas(updatedFinanzas);
    setNewCharge({ concepto: '', monto: '' });
    setSelectedServiceId('');
  };

  const removeCharge = (idx: number) => {
    if (fieldsLocked) return;
    const nextCargos = finanzas.cargos.filter((_, i) => i !== idx);
    setFinanzas({ ...finanzas, cargos: nextCargos });
  };

  const addPayment = () => {
    if (fieldsLocked || !newPayment.monto) return;
    const val = parseFloat(newPayment.monto);
    if (isNaN(val) || val <= 0) return;
    const ref = newPayment.concepto ? `${newPayment.concepto} · ` : '';
    const updatedFinanzas = {
      ...finanzas,
      abonos: [
        ...finanzas.abonos,
        { monto: val, fecha: `${ref}${new Date().toLocaleDateString('es-MX')} ${new Date().toLocaleTimeString('es-MX', { hour: '2-digit', minute: '2-digit' })}` },
      ],
    };
    setFinanzas(updatedFinanzas);
    setNewPayment({ monto: '', concepto: '' });
  };

  const removePayment = (idx: number) => {
    if (fieldsLocked) return;
    const nextAbonos = finanzas.abonos.filter((_, i) => i !== idx);
    setFinanzas({ ...finanzas, abonos: nextAbonos });
  };

  const totals = useMemo(() => {
    const totalCargos = (finanzas.cargos || []).reduce((sum, c) => sum + Number(c.monto || 0), 0);
    const totalAbonos = (finanzas.abonos || []).reduce((sum, a) => sum + Number(a.monto || 0), 0);
    const montoAutorizado = Number(finanzas.montoInicial || 0);
    const saldoRestante = montoAutorizado - totalCargos + totalAbonos;

    return {
      totalCargos,
      totalAbonos,
      montoAutorizado,
      saldoRestante,
    };
  }, [finanzas]);

  return (
    <div className="space-y-4 max-w-5xl">
      {patient.aseguradora && patient.aseguradora !== 'Particular' && (
        <InsuranceSiniestrosPanel patient={patient} theme={theme} />
      )}

      <div
        className={`rounded-xl border-2 border-amber-500/40 bg-amber-500/5 px-4 py-3 ${theme.border}`}
        role="note"
      >
        <p className={`text-sm font-bold ${theme.text}`}>Cobranza y autorizaciones económicas</p>
        <p className={`text-xs mt-1 ${theme.muted}`}>
          Administración de cargos, convenios de aseguradoras, pagos recibidos y cálculo de saldo en tiempo real.
        </p>
      </div>

      <HisPanel
        title="Finanzas, cargos y cobranza"
        subtitle={
          fieldsLocked && hasData
            ? 'Datos guardados — pulse Editar para modificar'
            : `Paciente: ${patient.nombre} · ${patient.aseguradora || 'Particular'}`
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
            extra={
              <button
                type="button"
                onClick={() => printAccountStatement({ ...patient, finanzas }, logoUrl)}
                className="his-btn-print flex items-center gap-1.5"
                title="Imprimir estado de cuenta detallado con membrete"
              >
                <Printer className="w-4 h-4" strokeWidth={1.75} />
                <span>Estado de Cuenta</span>
              </button>
            }
          />
        }
      >
        {/* Datos de Autorización */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
          <Input
            label="Monto Autorizado Inicial ($ MXN)"
            name="montoInicial"
            value={String(finanzas.montoInicial)}
            onChange={(e) =>
              setFinanzas((f) => ({ ...f, montoInicial: parseFloat(e.target.value) || 0 }))
            }
            theme={theme}
            readOnly={fieldsLocked}
          />
          <Input
            label="Número de Autorización / Folio"
            name="numeroAutorizacion"
            value={finanzas.numeroAutorizacion}
            onChange={(e) =>
              setFinanzas((f) => ({ ...f, numeroAutorizacion: e.target.value }))
            }
            theme={theme}
            placeholder="Ej. AUT-89421"
            readOnly={fieldsLocked}
          />
          <div>
            <label className={`block text-xs font-bold uppercase tracking-wider mb-1 ${theme.muted}`}>
              Estado del Trámite
            </label>
            <select
              value={finanzas.estadoTramite}
              onChange={(e) =>
                setFinanzas((f) => ({
                  ...f,
                  estadoTramite: e.target.value as Finanzas['estadoTramite'],
                }))
              }
              disabled={fieldsLocked}
              className={`w-full p-2.5 rounded-lg border text-sm ${theme.input}`}
            >
              <option value="En revisión">En revisión</option>
              <option value="Autorizado">Autorizado</option>
              <option value="Rechazado">Rechazado</option>
              <option value="Finiquitado">Finiquitado</option>
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Columna de Cargos */}
          <div className={`p-4 rounded-xl border col-span-1 lg:col-span-2 ${theme.panelAlt} ${theme.border}`}>
            <div className="flex items-center justify-between mb-3">
              <h4 className={`font-bold text-sm ${theme.text} flex items-center gap-1.5`}>
                <DollarSign className="w-4 h-4 text-mdc-blue" />
                <span>Cargos a la Cuenta ({finanzas.cargos.length})</span>
              </h4>
              <span className="font-mono font-bold text-sm text-mdc-blue">
                Total: ${totals.totalCargos.toFixed(2)}
              </span>
            </div>

            {!fieldsLocked && (
              <div className="space-y-2 mb-4 p-3 rounded-lg bg-slate-100 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700">
                {servicePrices.length > 0 && (
                  <select
                    value={selectedServiceId}
                    onChange={(e) => applyServicePrice(e.target.value)}
                    className={`w-full p-2 rounded-lg border text-xs font-medium ${theme.input}`}
                  >
                    <option value="">— Cargar servicio desde Tarifario Oficial —</option>
                    {servicePrices.map((s) => {
                      const res = resolveServicePrice(s, patient.aseguradora);
                      return (
                        <option key={s.id} value={s.id}>
                          {s.nombre} — ${res.precio.toFixed(2)} {res.isCustom ? `(Convenio ${patient.aseguradora})` : '(Base)'}
                        </option>
                      );
                    })}
                  </select>
                )}

                {appliedTariffInfo && (
                  <div className="flex items-center justify-between px-2.5 py-1.5 rounded-lg bg-teal-500/10 border border-teal-500/30 text-[11px]">
                    <div className="flex items-center gap-1.5">
                      <Shield className="w-3.5 h-3.5 text-teal-600 dark:text-teal-400 shrink-0" />
                      <span className="font-bold text-teal-800 dark:text-teal-200">
                        {appliedTariffInfo.isCustom
                          ? `Tarifa Convenio ${appliedTariffInfo.insurerLabel}`
                          : `Tarifa Base`}
                      </span>
                      {appliedTariffInfo.isCustom && (
                        <span className="text-slate-500 dark:text-slate-400">
                          (Base: ${appliedTariffInfo.basePrice.toFixed(2)} → Convenio: ${appliedTariffInfo.precio.toFixed(2)})
                        </span>
                      )}
                    </div>
                    <span className="font-mono font-black text-teal-700 dark:text-teal-300">
                      ${appliedTariffInfo.precio.toFixed(2)} MXN
                    </span>
                  </div>
                )}

                <div className="flex gap-2">
                  <input
                    type="text"
                    placeholder="Concepto del cargo o estudio..."
                    value={newCharge.concepto}
                    onChange={(e) => setNewCharge({ ...newCharge, concepto: e.target.value })}
                    className={`flex-2 p-2 rounded-lg border text-xs ${theme.input}`}
                  />
                  <input
                    type="number"
                    placeholder="Monto $"
                    value={newCharge.monto}
                    onChange={(e) => setNewCharge({ ...newCharge, monto: e.target.value })}
                    className={`flex-1 p-2 rounded-lg border text-xs ${theme.input}`}
                  />
                  <button
                    type="button"
                    onClick={addCharge}
                    disabled={!newCharge.concepto || !newCharge.monto}
                    className="his-btn-primary px-4 py-2 text-xs font-bold shrink-0"
                  >
                    + Agregar
                  </button>
                </div>
              </div>
            )}

            <div className="space-y-1.5 text-xs max-h-64 overflow-y-auto pr-1">
              {finanzas.cargos.length === 0 ? (
                <p className={`p-4 text-center ${theme.muted}`}>Sin cargos registrados</p>
              ) : (
                finanzas.cargos.map((cargo, i) => (
                  <div
                    key={i}
                    className={`flex items-center justify-between p-2.5 rounded-lg border ${theme.surface} ${theme.border} ${theme.text}`}
                  >
                    <span className="font-semibold">{cargo.concepto}</span>
                    <div className="flex items-center gap-3">
                      <span className="font-mono font-bold">${cargo.monto.toFixed(2)}</span>
                      {!fieldsLocked && (
                        <button
                          type="button"
                          onClick={() => removeCharge(i)}
                          className="text-red-500 hover:text-red-700 p-1"
                          title="Eliminar cargo"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>

          {/* Columna de Balance y Abonos */}
          <div className="space-y-4">
            <div className={`p-4 rounded-xl border ${theme.panelAlt} ${theme.border}`}>
              <h4 className={`font-bold text-xs uppercase tracking-wider mb-2 ${theme.muted}`}>
                Saldo Restante / Por Liquidar
              </h4>
              <div
                className={`text-3xl font-black font-mono ${
                  totals.saldoRestante >= 0 ? 'text-mdc-teal' : 'text-red-500'
                }`}
              >
                ${totals.saldoRestante.toFixed(2)}
              </div>
              <div className="text-[11px] space-y-1 mt-3 pt-3 border-t border-slate-200 dark:border-slate-700">
                <div className="flex justify-between">
                  <span className={theme.muted}>Autorizado inicial:</span>
                  <span className="font-mono font-bold">${totals.montoAutorizado.toFixed(2)}</span>
                </div>
                <div className="flex justify-between">
                  <span className={theme.muted}>Total Cargos:</span>
                  <span className="font-mono font-bold">${totals.totalCargos.toFixed(2)}</span>
                </div>
                <div className="flex justify-between text-emerald-500">
                  <span>Total Abonos:</span>
                  <span className="font-mono font-bold">-${totals.totalAbonos.toFixed(2)}</span>
                </div>
              </div>
            </div>

            {/* Abonos */}
            <div className={`p-4 rounded-xl border ${theme.panelAlt} ${theme.border}`}>
              <div className="flex items-center justify-between mb-3">
                <h4 className={`font-bold text-sm ${theme.text} flex items-center gap-1.5`}>
                  <Wallet className="w-4 h-4 text-emerald-500" />
                  <span>Abonos / Pagos ({finanzas.abonos.length})</span>
                </h4>
              </div>

              {!fieldsLocked && (
                <div className="space-y-2 mb-3">
                  <input
                    type="text"
                    placeholder="Referencia (Ej. Tarjeta terminal 1, Efectivo)..."
                    value={newPayment.concepto}
                    onChange={(e) => setNewPayment({ ...newPayment, concepto: e.target.value })}
                    className={`w-full p-2 rounded-lg border text-xs ${theme.input}`}
                  />
                  <div className="flex gap-2">
                    <input
                      type="number"
                      placeholder="Monto abonado $"
                      value={newPayment.monto}
                      onChange={(e) => setNewPayment({ ...newPayment, monto: e.target.value })}
                      className={`flex-1 p-2 rounded-lg border text-xs ${theme.input}`}
                    />
                    <button
                      type="button"
                      onClick={addPayment}
                      disabled={!newPayment.monto}
                      className="his-btn-primary px-3 py-1.5 text-xs font-bold shrink-0 bg-emerald-600 hover:bg-emerald-500"
                    >
                      + Abonar
                    </button>
                  </div>
                </div>
              )}

              <div className="space-y-1.5 text-xs max-h-48 overflow-y-auto pr-1">
                {finanzas.abonos.length === 0 ? (
                  <p className={`p-3 text-center ${theme.muted}`}>Sin abonos registrados</p>
                ) : (
                  finanzas.abonos.map((abono, i) => (
                    <div
                      key={i}
                      className={`flex items-center justify-between p-2 rounded border ${theme.surface} ${theme.border}`}
                    >
                      <div>
                        <div className="font-bold text-emerald-500 font-mono">
                          -${abono.monto.toFixed(2)}
                        </div>
                        <div className={`text-[10px] ${theme.muted}`}>{abono.fecha}</div>
                      </div>
                      {!fieldsLocked && (
                        <button
                          type="button"
                          onClick={() => removePayment(i)}
                          className="text-red-500 hover:text-red-700 p-1"
                          title="Eliminar abono"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        </div>
      </HisPanel>
    </div>
  );
};