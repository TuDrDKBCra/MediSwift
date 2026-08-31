import { useState, useEffect, useMemo } from 'react';
import type { Patient, Theme, Finanzas, CargoItem } from '../types';
import type { ServicePrice, ServiceCategory } from '../types/settings';
import { SERVICE_CATEGORY_LABELS } from '../types/settings';
import { Input } from './forms';
import { SectionLockActions } from './SectionLockActions';
import { useSectionLock } from '../hooks/useSectionLock';
import { hasFinanzasData } from '../utils/sectionData';
import { HisPanel } from './ui/HisPanel';
import { printAccountStatement } from '../utils/print';
import { logoUrl } from '../assets/brand';
import { Printer, Trash2, DollarSign, Wallet, Shield, RefreshCw, Sparkles, Plus, Search } from '../constants/icons';
import { InsuranceSiniestrosPanel } from './insurance/InsuranceSiniestrosPanel';
import { resolveServicePrice } from '../utils/insurerPriceResolver';
import { DEFAULT_SERVICE_PRICES } from '../constants/services';
import { syncPatientFinanzas, calculateFinanzasTotals } from '../services/billingEngine';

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

const CATEGORY_COLORS: Record<string, { bg: string; text: string; border: string }> = {
  consulta: { bg: 'bg-blue-500/10', text: 'text-blue-700 dark:text-blue-300', border: 'border-blue-500/30' },
  laboratorio: { bg: 'bg-purple-500/10', text: 'text-purple-700 dark:text-purple-300', border: 'border-purple-500/30' },
  imagen: { bg: 'bg-sky-500/10', text: 'text-sky-700 dark:text-sky-300', border: 'border-sky-500/30' },
  procedimiento: { bg: 'bg-amber-500/10', text: 'text-amber-700 dark:text-amber-300', border: 'border-amber-500/30' },
  quirofano: { bg: 'bg-rose-500/10', text: 'text-rose-700 dark:text-rose-300', border: 'border-rose-500/30' },
  hospitalizacion: { bg: 'bg-emerald-500/10', text: 'text-emerald-700 dark:text-emerald-300', border: 'border-emerald-500/30' },
  insumo: { bg: 'bg-indigo-500/10', text: 'text-indigo-700 dark:text-indigo-300', border: 'border-indigo-500/30' },
  farmacia: { bg: 'bg-teal-500/10', text: 'text-teal-700 dark:text-teal-300', border: 'border-teal-500/30' },
  otro: { bg: 'bg-slate-500/10', text: 'text-slate-700 dark:text-slate-300', border: 'border-slate-500/30' },
};

export const FinanzasTab = ({
  patient,
  onSave,
  theme,
  readOnly,
  servicePrices = [],
}: Props) => {
  const [finanzas, setFinanzas] = useState<Finanzas>(patient.finanzas || BLANK_FINANZAS);
  const [newCharge, setNewCharge] = useState({ concepto: '', monto: '', categoria: 'otro' as ServiceCategory });
  const [selectedServiceId, setSelectedServiceId] = useState('');
  const [tabuladorSearch, setTabuladorSearch] = useState('');
  const [selectedCategoryFilter, setSelectedCategoryFilter] = useState<string>('todos');
  const [syncFeedback, setSyncFeedback] = useState<string | null>(null);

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

  // Pool de servicios consolidado (precios configurados o tarifas oficiales por defecto)
  const availableServices = useMemo(() => {
    return servicePrices.length > 0 ? servicePrices : DEFAULT_SERVICE_PRICES;
  }, [servicePrices]);

  // Filtrado de servicios para el selector
  const filteredServices = useMemo(() => {
    return availableServices.filter((s) => {
      if (!s.activo) return false;
      const matchesCategory = selectedCategoryFilter === 'todos' || s.categoria === selectedCategoryFilter;
      const matchesSearch =
        !tabuladorSearch.trim() ||
        s.nombre.toLowerCase().includes(tabuladorSearch.toLowerCase()) ||
        s.categoria.toLowerCase().includes(tabuladorSearch.toLowerCase());
      return matchesCategory && matchesSearch;
    });
  }, [availableServices, selectedCategoryFilter, tabuladorSearch]);

  const applyServicePrice = (serviceId: string) => {
    setSelectedServiceId(serviceId);
    const svc = availableServices.find((p) => p.id === serviceId);
    if (svc) {
      const resolved = resolveServicePrice(svc, patient.aseguradora);
      setNewCharge({
        concepto: svc.nombre,
        monto: String(resolved.precio),
        categoria: svc.categoria,
      });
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
    setNewCharge({ concepto: '', monto: '', categoria: 'otro' });
    setNewPayment({ monto: '', concepto: '' });
    setSelectedServiceId('');
    setAppliedTariffInfo(null);
    lock.cancelEdit();
  };

  const handleSyncWithClinicalOrders = () => {
    if (fieldsLocked) return;
    const syncedPatient = syncPatientFinanzas(patient, availableServices);
    const updatedFinanzas = syncedPatient.finanzas || BLANK_FINANZAS;
    setFinanzas(updatedFinanzas);
    onSave({ id: patient.id, finanzas: updatedFinanzas });
    setSyncFeedback(`Sincronizados ${updatedFinanzas.cargos.length} cargos según órdenes clínicas`);
    setTimeout(() => setSyncFeedback(null), 4000);
  };

  const addCharge = () => {
    if (fieldsLocked || !newCharge.concepto.trim() || !newCharge.monto) return;
    const cleanStr = String(newCharge.monto).replace(/,/g, '').trim();
    const val = parseFloat(cleanStr);
    if (isNaN(val) || val <= 0) return;

    const cargoItem: CargoItem = {
      id: `manual-${Date.now()}`,
      concepto: newCharge.concepto.trim(),
      monto: val,
      categoria: newCharge.categoria,
      cantidad: 1,
      precioUnitario: val,
      autoGenerated: false,
      sourceType: 'manual',
      fecha: new Date().toISOString(),
    };

    const updatedFinanzas: Finanzas = {
      ...finanzas,
      cargos: [...finanzas.cargos, cargoItem],
    };
    setFinanzas(updatedFinanzas);
    onSave({ id: patient.id, finanzas: updatedFinanzas });
    setNewCharge({ concepto: '', monto: '', categoria: 'otro' });
    setSelectedServiceId('');
    setAppliedTariffInfo(null);
  };

  const removeCharge = (idx: number) => {
    if (fieldsLocked) return;
    const nextCargos = finanzas.cargos.filter((_, i) => i !== idx);
    const updatedFinanzas = { ...finanzas, cargos: nextCargos };
    setFinanzas(updatedFinanzas);
    onSave({ id: patient.id, finanzas: updatedFinanzas });
  };

  const addPayment = () => {
    if (fieldsLocked || !newPayment.monto) return;
    const cleanStr = String(newPayment.monto).replace(/,/g, '').trim();
    const val = parseFloat(cleanStr);
    if (isNaN(val) || val <= 0) return;
    const ref = newPayment.concepto.trim() ? `${newPayment.concepto.trim()} · ` : '';
    const updatedFinanzas: Finanzas = {
      ...finanzas,
      abonos: [
        ...finanzas.abonos,
        {
          monto: val,
          fecha: `${ref}${new Date().toLocaleDateString('es-MX')} ${new Date().toLocaleTimeString('es-MX', { hour: '2-digit', minute: '2-digit' })}`,
        },
      ],
    };
    setFinanzas(updatedFinanzas);
    onSave({ id: patient.id, finanzas: updatedFinanzas });
    setNewPayment({ monto: '', concepto: '' });
  };

  const removePayment = (idx: number) => {
    if (fieldsLocked) return;
    const nextAbonos = finanzas.abonos.filter((_, i) => i !== idx);
    const updatedFinanzas = { ...finanzas, abonos: nextAbonos };
    setFinanzas(updatedFinanzas);
    onSave({ id: patient.id, finanzas: updatedFinanzas });
  };

  const totals = useMemo(() => {
    return calculateFinanzasTotals(finanzas);
  }, [finanzas]);

  const autoChargesCount = useMemo(() => {
    return (finanzas.cargos || []).filter((c) => c.autoGenerated || c.sourceType !== 'manual').length;
  }, [finanzas.cargos]);

  return (
    <div className="space-y-4 max-w-5xl">
      {patient.aseguradora && patient.aseguradora !== 'Particular' && (
        <InsuranceSiniestrosPanel patient={patient} theme={theme} />
      )}

      {/* Header Informativo */}
      <div
        className={`rounded-xl border-2 border-emerald-500/40 bg-emerald-500/5 px-4 py-3 ${theme.border}`}
        role="note"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className={`text-sm font-bold ${theme.text} flex items-center gap-1.5`}>
              <Sparkles className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
              <span>Cobranza, Tarifario Oficial y Cobro Automático en Línea</span>
            </p>
            <p className={`text-xs mt-0.5 ${theme.muted}`}>
              Los estudios de laboratorio, rayos X, interconsultas, procedimientos, insumos de quirófano y RPBI se cargan automáticamente a la cuenta según el tabulador hospitalario.
            </p>
          </div>
          {!fieldsLocked && (
            <button
              type="button"
              onClick={handleSyncWithClinicalOrders}
              className="px-3 py-1.5 rounded-lg text-xs font-bold bg-emerald-600 hover:bg-emerald-500 text-white flex items-center gap-1.5 shadow-sm transition-all"
              title="Re-evaluar y sincronizar cargos según solicitudes médicas y notas"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Sincronizar con Órdenes</span>
            </button>
          )}
        </div>
        {syncFeedback && (
          <div className="mt-2 text-xs font-semibold text-emerald-700 dark:text-emerald-300 animate-pulse">
            ✓ {syncFeedback}
          </div>
        )}
      </div>

      <HisPanel
        title="Finanzas, Cargos y Cobranza Hospitalaria"
        subtitle={
          fieldsLocked && hasData
            ? 'Cuenta bloqueada — pulse Editar para agregar o modificar cargos'
            : `Paciente: ${patient.nombre} · Convenio: ${patient.aseguradora || 'Particular'}`
        }
        actions={
          <SectionLockActions
            isLocked={lock.isLocked}
            canEdit={lock.canEdit}
            editing={lock.editing}
            onEdit={lock.startEdit}
            onCancel={handleCancel}
            onSave={handleSave}
            extra={
              <button
                type="button"
                onClick={() => printAccountStatement(patient, logoUrl)}
                className="px-3 py-1.5 rounded-lg text-xs font-bold bg-slate-200 dark:bg-slate-700 hover:bg-slate-300 dark:hover:bg-slate-600 text-slate-800 dark:text-slate-100 flex items-center gap-1.5 transition-colors"
                title="Imprimir Estado de Cuenta Membretado"
              >
                <Printer className="w-4 h-4 text-mdc-blue" />
                <span className="hidden sm:inline">Imprimir Estado de Cuenta</span>
              </button>
            }
          />
        }
      >
        {/* Parámetros de Autorización Económica */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
          <Input
            label="Monto Autorizado Inicial (Aseguradora/Convenio)"
            name="montoInicial"
            type="number"
            value={String(finanzas.montoInicial || '')}
            onChange={(e) =>
              setFinanzas((f) => ({
                ...f,
                montoInicial: parseFloat(e.target.value) || 0,
              }))
            }
            theme={theme}
            placeholder="0.00"
            readOnly={fieldsLocked}
          />
          <Input
            label="Número de Autorización / Pase"
            name="numeroAutorizacion"
            value={finanzas.numeroAutorizacion || ''}
            onChange={(e) =>
              setFinanzas((f) => ({
                ...f,
                numeroAutorizacion: e.target.value,
              }))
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

        <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-start">
          {/* Columna Principal de Cargos a la Cuenta */}
          <div className={`p-3.5 sm:p-4 rounded-xl border md:col-span-12 xl:col-span-7 space-y-3 min-w-0 overflow-hidden ${theme.panelAlt} ${theme.border}`}>
            <div className="flex flex-wrap items-center justify-between gap-2 pb-1 border-b border-slate-200 dark:border-slate-700">
              <div className="flex items-center gap-2 min-w-0">
                <h4 className={`font-bold text-sm ${theme.text} flex items-center gap-1.5 truncate`}>
                  <DollarSign className="w-4 h-4 text-mdc-blue shrink-0" />
                  <span>Cargos a la Cuenta ({finanzas.cargos.length})</span>
                </h4>
                {autoChargesCount > 0 && (
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-blue-500/15 text-blue-700 dark:text-blue-300 border border-blue-500/30 shrink-0">
                    {autoChargesCount} auto
                  </span>
                )}
              </div>
              <span className="font-mono font-black text-xs sm:text-sm text-mdc-blue ml-auto">
                Total: ${totals.totalCargos.toFixed(2)}
              </span>
            </div>

            {/* Panel de Inserción y Carga desde Tabulador */}
            {!fieldsLocked && (
              <div className="space-y-2.5 p-3 rounded-xl bg-slate-100 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700">
                <div className="flex flex-wrap items-center justify-between gap-1.5">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300 flex items-center gap-1">
                    <Plus className="w-3.5 h-3.5 text-mdc-blue shrink-0" />
                    <span>Cargar desde Tabulador</span>
                  </span>
                  <div className="flex flex-wrap gap-1 py-0.5">
                    {[
                      { id: 'todos', label: 'Todos' },
                      { id: 'consulta', label: 'Consultas' },
                      { id: 'laboratorio', label: 'Lab' },
                      { id: 'imagen', label: 'Rayos X' },
                      { id: 'procedimiento', label: 'Procedimientos' },
                      { id: 'quirofano', label: 'Quirófano' },
                      { id: 'insumo', label: 'Insumos' },
                      { id: 'hospitalizacion', label: 'Cama' },
                    ].map((cat) => (
                      <button
                        key={cat.id}
                        type="button"
                        onClick={() => setSelectedCategoryFilter(cat.id)}
                        className={`px-2 py-0.5 rounded text-[10px] font-bold whitespace-nowrap transition-colors ${
                          selectedCategoryFilter === cat.id
                            ? 'bg-mdc-blue text-white'
                            : 'bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-300 hover:bg-slate-300'
                        }`}
                      >
                        {cat.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <div className="relative min-w-0">
                    <Search className="w-3.5 h-3.5 absolute left-2.5 top-2.5 text-slate-400" />
                    <input
                      type="text"
                      placeholder="Buscar servicio..."
                      value={tabuladorSearch}
                      onChange={(e) => setTabuladorSearch(e.target.value)}
                      className={`w-full pl-8 p-1.5 rounded-lg border text-xs font-medium ${theme.input}`}
                    />
                  </div>
                  <div className="min-w-0">
                    <select
                      value={selectedServiceId}
                      onChange={(e) => applyServicePrice(e.target.value)}
                      className={`w-full p-1.5 rounded-lg border text-xs font-medium ${theme.input}`}
                    >
                      <option value="">— Seleccionar ({filteredServices.length}) —</option>
                      {filteredServices.map((s) => {
                        const res = resolveServicePrice(s, patient.aseguradora);
                        return (
                          <option key={s.id} value={s.id}>
                            [{SERVICE_CATEGORY_LABELS[s.categoria] || s.categoria}] {s.nombre} — ${res.precio.toFixed(2)}
                          </option>
                        );
                      })}
                    </select>
                  </div>
                </div>

                {appliedTariffInfo && (
                  <div className="flex flex-wrap items-center justify-between gap-1 px-2.5 py-1.5 rounded-lg bg-teal-500/10 border border-teal-500/30 text-[11px]">
                    <div className="flex items-center gap-1.5 min-w-0">
                      <Shield className="w-3.5 h-3.5 text-teal-600 dark:text-teal-400 shrink-0" />
                      <span className="font-bold text-teal-800 dark:text-teal-200 truncate">
                        {appliedTariffInfo.isCustom
                          ? `Tarifa Convenio ${appliedTariffInfo.insurerLabel}`
                          : `Tarifa Base`}
                      </span>
                    </div>
                    <span className="font-mono font-black text-teal-700 dark:text-teal-300 shrink-0">
                      ${appliedTariffInfo.precio.toFixed(2)} MXN
                    </span>
                  </div>
                )}

                {/* Formulario de Inserción de Cargo sin desbordamiento */}
                <div className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center pt-1">
                  <div className="sm:col-span-6 min-w-0">
                    <input
                      type="text"
                      placeholder="Concepto del cargo, procedimiento o material..."
                      value={newCharge.concepto}
                      onChange={(e) => setNewCharge({ ...newCharge, concepto: e.target.value })}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' && newCharge.concepto && newCharge.monto) {
                          e.preventDefault();
                          addCharge();
                        }
                      }}
                      className={`w-full p-2 rounded-lg border text-xs ${theme.input}`}
                    />
                  </div>
                  <div className="sm:col-span-3 min-w-0">
                    <input
                      type="number"
                      step="any"
                      placeholder="Monto $"
                      value={newCharge.monto}
                      onChange={(e) => setNewCharge({ ...newCharge, monto: e.target.value })}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' && newCharge.concepto && newCharge.monto) {
                          e.preventDefault();
                          addCharge();
                        }
                      }}
                      className={`w-full p-2 rounded-lg border text-xs ${theme.input}`}
                    />
                  </div>
                  <div className="sm:col-span-3 min-w-0">
                    <button
                      type="button"
                      onClick={addCharge}
                      disabled={!newCharge.concepto.trim() || !newCharge.monto}
                      className="his-btn-primary w-full py-2 px-3 text-xs font-bold flex items-center justify-center gap-1 shadow-xs disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      <Plus className="w-3.5 h-3.5 shrink-0" />
                      <span>Agregar</span>
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* Listado de Cargos con Categorías y Etiquetas */}
            <div className="space-y-1.5 text-xs max-h-80 overflow-y-auto pr-1">
              {finanzas.cargos.length === 0 ? (
                <p className={`p-4 text-center ${theme.muted}`}>Sin cargos registrados a la cuenta</p>
              ) : (
                finanzas.cargos.map((cargo, i) => {
                  const cat = cargo.categoria || (cargo.sourceType as string) || 'otro';
                  const badge = CATEGORY_COLORS[cat] || CATEGORY_COLORS.otro;

                  return (
                    <div
                      key={cargo.id || i}
                      className={`flex items-center justify-between p-2.5 rounded-lg border ${theme.surface} ${theme.border} ${theme.text} hover:border-slate-400 transition-colors`}
                    >
                      <div className="flex items-center gap-2 min-w-0 pr-2">
                        <span className={`px-2 py-0.5 rounded text-[10px] font-bold shrink-0 border ${badge.bg} ${badge.text} ${badge.border}`}>
                          {SERVICE_CATEGORY_LABELS[cat as ServiceCategory] || cat.toUpperCase()}
                        </span>
                        <span className="font-semibold truncate">{cargo.concepto}</span>
                        {cargo.autoGenerated && (
                          <span className="px-1.5 py-0.2 rounded text-[9px] font-bold bg-blue-500/10 text-blue-600 dark:text-blue-400 border border-blue-500/20 shrink-0">
                            Auto
                          </span>
                        )}
                      </div>
                      <div className="flex items-center gap-3 shrink-0">
                        <span className="font-mono font-bold text-slate-900 dark:text-slate-100">
                          ${Number(cargo.monto || 0).toFixed(2)}
                        </span>
                        {!fieldsLocked && (
                          <button
                            type="button"
                            onClick={() => removeCharge(i)}
                            className="text-red-500 hover:text-red-700 p-1 rounded hover:bg-red-500/10 transition-colors"
                            title="Eliminar cargo de la cuenta"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>

          {/* Columna de Balance y Abonos */}
          <div className="md:col-span-12 xl:col-span-5 space-y-4 min-w-0">
            <div className={`p-3.5 sm:p-4 rounded-xl border ${theme.panelAlt} ${theme.border}`}>
              <h4 className={`font-bold text-xs uppercase tracking-wider mb-1.5 ${theme.muted}`}>
                Saldo Restante / Por Liquidar
              </h4>
              <div
                className={`text-2xl sm:text-3xl font-black font-mono ${
                  totals.saldoRestante >= 0 ? 'text-mdc-teal' : 'text-red-500'
                }`}
              >
                ${totals.saldoRestante.toFixed(2)}
              </div>
              <div className="text-[11px] space-y-1 mt-3 pt-3 border-t border-slate-200 dark:border-slate-700">
                <div className="flex justify-between">
                  <span className={theme.muted}>Monto Autorizado:</span>
                  <span className="font-mono font-bold">${totals.montoAutorizado.toFixed(2)}</span>
                </div>
                <div className="flex justify-between">
                  <span className={theme.muted}>Total Cargos:</span>
                  <span className="font-mono font-bold">${totals.totalCargos.toFixed(2)}</span>
                </div>
                <div className="flex justify-between text-emerald-600 dark:text-emerald-400 font-semibold">
                  <span>Total Abonos:</span>
                  <span className="font-mono font-bold">-${totals.totalAbonos.toFixed(2)}</span>
                </div>
              </div>
            </div>

            {/* Abonos y Pagos */}
            <div className={`p-3.5 sm:p-4 rounded-xl border space-y-3 ${theme.panelAlt} ${theme.border}`}>
              <div className="flex items-center justify-between">
                <h4 className={`font-bold text-xs sm:text-sm ${theme.text} flex items-center gap-1.5`}>
                  <Wallet className="w-4 h-4 text-emerald-500 shrink-0" />
                  <span>Abonos / Pagos ({finanzas.abonos.length})</span>
                </h4>
              </div>

              {!fieldsLocked && (
                <div className="space-y-2 p-2.5 rounded-xl bg-slate-100 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700">
                  <input
                    type="text"
                    placeholder="Referencia (Ej. Tarjeta terminal 1, Efectivo)..."
                    value={newPayment.concepto}
                    onChange={(e) => setNewPayment({ ...newPayment, concepto: e.target.value })}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && newPayment.monto) {
                        e.preventDefault();
                        addPayment();
                      }
                    }}
                    className={`w-full p-2 rounded-lg border text-xs ${theme.input}`}
                  />
                  <div className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center">
                    <div className="sm:col-span-7 min-w-0">
                      <input
                        type="number"
                        step="any"
                        placeholder="Monto abonado $"
                        value={newPayment.monto}
                        onChange={(e) => setNewPayment({ ...newPayment, monto: e.target.value })}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' && newPayment.monto) {
                            e.preventDefault();
                            addPayment();
                          }
                        }}
                        className={`w-full p-2 rounded-lg border text-xs ${theme.input}`}
                      />
                    </div>
                    <div className="sm:col-span-5 min-w-0">
                      <button
                        type="button"
                        onClick={addPayment}
                        disabled={!newPayment.monto}
                        className="his-btn-primary w-full py-2 px-2.5 text-xs font-bold flex items-center justify-center gap-1 bg-emerald-600 hover:bg-emerald-500 text-white shadow-xs disabled:opacity-50 disabled:cursor-not-allowed"
                      >
                        <Plus className="w-3.5 h-3.5 shrink-0" />
                        <span>Abonar</span>
                      </button>
                    </div>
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
                      className={`flex items-center justify-between p-2 rounded-lg border ${theme.surface} ${theme.border}`}
                    >
                      <div className="min-w-0 pr-2">
                        <div className="font-bold text-emerald-600 dark:text-emerald-400 font-mono">
                          -${abono.monto.toFixed(2)}
                        </div>
                        <div className={`text-[10px] truncate ${theme.muted}`}>{abono.fecha}</div>
                      </div>
                      {!fieldsLocked && (
                        <button
                          type="button"
                          onClick={() => removePayment(i)}
                          className="text-red-500 hover:text-red-700 p-1 shrink-0 rounded hover:bg-red-500/10 transition"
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