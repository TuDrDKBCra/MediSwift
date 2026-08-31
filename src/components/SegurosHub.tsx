import { useMemo, useState } from 'react';
import type { Patient, Theme } from '../types';
import type { ServicePrice } from '../types/settings';
import type { UserProfile } from '../types/auth';
import {
  Wallet,
  Shield,
  DollarSign,
  Users,
  CheckCircle,
  Building2,
} from '../constants/icons';
import { PatientSearchFilters } from './patients/PatientSearchFilters';
import {
  applyPatientFilters,
  uniqueInsurers,
  financeSnapshot,
  formatMoneyMx,
  EMPTY_PATIENT_FILTERS,
  type PatientFilterState,
} from '../utils/patientSearch';
import { FinanzasTab } from './FinanzasTab';
import { HospitalReceiptPanel } from './insurance/HospitalReceiptPanel';
import { InformeAseguradoraTab } from './InformeAseguradoraTab';
import { ServicePricesView } from '../views/ServicePricesView';
import { syncPatientFinanzas } from '../services/billingEngine';

export type SegurosSubTab = 'cobranza' | 'informes' | 'tarifario';

export interface SegurosHubProps {
  theme: Theme;
  patients: Patient[];
  hasPatient?: boolean;
  patient?: Patient | null;
  canManagePrices?: boolean;
  canOpenPatientInforme?: boolean;
  canOpenPatientFinanzas?: boolean;
  onOpenPatientTab?: (tab: 'informe' | 'finanzas' | 'nota' | 'nom004') => void;
  onGoUrgencias?: () => void;
  onSelectPatient: (id: string) => void;
  onSavePatient?: (updatedPatient: Partial<Patient> & { id: string }) => Promise<void> | void;
  servicePrices?: ServicePrice[];
  profile?: UserProfile | null;
  onNotify?: (text: string, type?: 'success' | 'error') => void;
}

/**
 * Módulo Consolidado "Seguros y Finanzas"
 * Integra 3 sub-pestañas operativas:
 * 1. Cobranza y Cuentas de Pacientes (Cuentas, balances, cargos, abonos y live HospitalReceiptPanel).
 * 2. Informes de Aseguradora (Auditoría pre-flight, PDF fill engines CHUBB/Quálitas, bóveda documental).
 * 3. Catálogo de Precios y Tarifario (ServicePricesView oficial por convenio).
 */
export function SegurosHub({
  theme,
  patients,
  patient,
  canOpenPatientInforme = true,
  canOpenPatientFinanzas = true,
  onSelectPatient,
  onSavePatient,
  servicePrices = [],
  profile,
  onNotify,
}: SegurosHubProps) {
  const [activeSubTab, setActiveSubTab] = useState<SegurosSubTab>('cobranza');
  const [selectedPatientId, setSelectedPatientId] = useState<string | null>(
    patient?.id || (patients.length > 0 ? patients[0].id : null)
  );

  const [filters, setFilters] = useState<PatientFilterState>({
    ...EMPTY_PATIENT_FILTERS,
    cobro: 'all',
  });

  const insurers = useMemo(() => uniqueInsurers(patients), [patients]);
  const filtered = useMemo(() => applyPatientFilters(patients, filters), [patients, filters]);
  const pendingCount = useMemo(
    () => applyPatientFilters(patients, { ...EMPTY_PATIENT_FILTERS, cobro: 'pendiente' }).length,
    [patients],
  );

  // Paciente actualmente activo o seleccionado dentro del hub
  const activeSelectedPatient = useMemo(() => {
    if (selectedPatientId) {
      const found = patients.find((p) => p.id === selectedPatientId);
      if (found) return found;
    }
    return patient || (patients.length > 0 ? patients[0] : null);
  }, [selectedPatientId, patients, patient]);

  const handleSelectPatientLocal = (id: string) => {
    setSelectedPatientId(id);
    onSelectPatient(id);
  };

  const handleSavePatientInternal = (updated: Partial<Patient> & { id: string }) => {
    if (onSavePatient) {
      onSavePatient(updated);
    }
  };

  const handleSyncCharges = (p: Patient) => {
    if (!onSavePatient) return;
    const synced = syncPatientFinanzas(p, servicePrices);
    onSavePatient({
      id: p.id,
      finanzas: synced.finanzas,
    });
    if (onNotify) {
      onNotify('Cargos sincronizados con las órdenes médicas del paciente.', 'success');
    }
  };

  return (
    <div className="max-w-7xl mx-auto space-y-4">
      {/* Selector Superior de 3 Sub-Pestañas Integradas */}
      <div className="p-1.5 rounded-2xl bg-slate-200/80 dark:bg-slate-800/90 border border-slate-300 dark:border-slate-700 grid grid-cols-1 sm:grid-cols-3 gap-1.5 shadow-sm">
        <button
          type="button"
          onClick={() => setActiveSubTab('cobranza')}
          className={`py-3 px-4 rounded-xl text-xs font-black uppercase tracking-wider flex items-center justify-center gap-2 transition-all duration-150 ${
            activeSubTab === 'cobranza'
              ? 'bg-amber-600 text-white shadow-md ring-1 ring-amber-400'
              : 'text-slate-700 dark:text-slate-300 hover:bg-white/80 dark:hover:bg-slate-700/80'
          }`}
        >
          <Wallet className="w-4 h-4 shrink-0" />
          <span className="truncate">1. Cobranza y Cuentas</span>
          {activeSubTab === 'cobranza' && <CheckCircle className="w-3.5 h-3.5 ml-auto shrink-0 hidden sm:inline" />}
        </button>

        <button
          type="button"
          onClick={() => setActiveSubTab('informes')}
          className={`py-3 px-4 rounded-xl text-xs font-black uppercase tracking-wider flex items-center justify-center gap-2 transition-all duration-150 ${
            activeSubTab === 'informes'
              ? 'bg-sky-600 text-white shadow-md ring-1 ring-sky-400'
              : 'text-slate-700 dark:text-slate-300 hover:bg-white/80 dark:hover:bg-slate-700/80'
          }`}
        >
          <Shield className="w-4 h-4 shrink-0" />
          <span className="truncate">2. Informes de Aseguradora</span>
          {activeSubTab === 'informes' && <CheckCircle className="w-3.5 h-3.5 ml-auto shrink-0 hidden sm:inline" />}
        </button>

        <button
          type="button"
          onClick={() => setActiveSubTab('tarifario')}
          className={`py-3 px-4 rounded-xl text-xs font-black uppercase tracking-wider flex items-center justify-center gap-2 transition-all duration-150 ${
            activeSubTab === 'tarifario'
              ? 'bg-teal-600 text-white shadow-md ring-1 ring-teal-400'
              : 'text-slate-700 dark:text-slate-300 hover:bg-white/80 dark:hover:bg-slate-700/80'
          }`}
        >
          <DollarSign className="w-4 h-4 shrink-0" />
          <span className="truncate">3. Catálogo y Tarifario</span>
          {activeSubTab === 'tarifario' && <CheckCircle className="w-3.5 h-3.5 ml-auto shrink-0 hidden sm:inline" />}
        </button>
      </div>

      {/* Sub-Pestaña 1: Cobranza y Cuentas de Pacientes con Live HospitalReceiptPanel */}
      {activeSubTab === 'cobranza' && (
        <div className="space-y-4">
          {/* Barra de Selección Rápida de Paciente */}
          <div className={`p-4 rounded-2xl border ${theme.panel} ${theme.border} space-y-3`}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <div className="p-2 rounded-xl bg-amber-500/15 text-amber-600 dark:text-amber-400">
                  <Users className="w-5 h-5" />
                </div>
                <div>
                  <h3 className={`text-sm font-black uppercase tracking-wider ${theme.text}`}>
                    Cuentas Hospitalarias y Cobranza en Tiempo Real
                  </h3>
                  <p className={`text-xs ${theme.muted}`}>
                    {pendingCount} paciente(s) con saldo pendiente de liquidación · {filtered.length} visibles
                  </p>
                </div>
              </div>

              {/* Selector Desplegable de Paciente Activo */}
              <div className="flex items-center gap-2 min-w-[260px]">
                <label className={`text-xs font-bold uppercase ${theme.muted}`}>Paciente:</label>
                <select
                  value={activeSelectedPatient?.id || ''}
                  onChange={(e) => handleSelectPatientLocal(e.target.value)}
                  className={`w-full p-2 rounded-xl border text-xs font-bold ${theme.input}`}
                >
                  {patients.map((p) => {
                    const snap = financeSnapshot(p);
                    return (
                      <option key={p.id} value={p.id}>
                        {p.nombre} ({p.aseguradora || 'Particular'}) {snap.hasAccount ? `— Saldo: ${formatMoneyMx(snap.saldoPorPagar)}` : ''}
                      </option>
                    );
                  })}
                </select>
              </div>
            </div>

            {/* Filtros de Pacientes */}
            <details className="pt-1">
              <summary className="cursor-pointer text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 hover:text-slate-700">
                Filtros de Búsqueda y Estado de Cuenta ▾
              </summary>
              <div className="pt-2">
                <PatientSearchFilters
                  theme={theme}
                  filters={filters}
                  insurers={insurers}
                  onChange={setFilters}
                  compact
                />
                <div className="mt-2 max-h-40 overflow-y-auto border rounded-xl divide-y text-xs">
                  {filtered.slice(0, 30).map((p) => {
                    const snap = financeSnapshot(p);
                    const isSelected = activeSelectedPatient?.id === p.id;
                    return (
                      <div
                        key={p.id}
                        onClick={() => handleSelectPatientLocal(p.id)}
                        className={`p-2 flex items-center justify-between cursor-pointer transition ${
                          isSelected ? 'bg-amber-500/15 font-bold' : 'hover:bg-slate-50 dark:hover:bg-slate-800/60'
                        }`}
                      >
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-[10px] text-slate-400">{p.id}</span>
                          <span className={theme.text}>{p.nombre}</span>
                          <span className={`text-[10px] px-1.5 py-0.5 rounded ${theme.muted} bg-slate-100 dark:bg-slate-800`}>
                            {p.aseguradora || 'Particular'}
                          </span>
                        </div>
                        <div className="flex items-center gap-3">
                          <span className={`font-mono font-bold ${snap.pending ? 'text-amber-600' : 'text-emerald-600'}`}>
                            {snap.hasAccount ? formatMoneyMx(snap.saldoPorPagar) : 'Sin cuenta'}
                          </span>
                          <button
                            type="button"
                            className="text-[10px] px-2 py-0.5 rounded bg-amber-500 text-white font-bold"
                          >
                            Seleccionar
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </details>
          </div>

          {/* Panel Dividido (Split View): Finanzas a la Izquierda + Recibo Membretado a la Derecha */}
          {activeSelectedPatient ? (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
              {/* Columna Izquierda: Editor de Cargos, Abonos y Autorizaciones */}
              <div className="lg:col-span-7 space-y-4">
                <FinanzasTab
                  patient={activeSelectedPatient}
                  onSave={handleSavePatientInternal}
                  theme={theme}
                  readOnly={!canOpenPatientFinanzas}
                  servicePrices={servicePrices}
                />
              </div>

              {/* Columna Derecha: Recibo Membretado en Vivo (HospitalReceiptPanel) */}
              <div className="lg:col-span-5 sticky top-4 space-y-4">
                <HospitalReceiptPanel
                  patient={activeSelectedPatient}
                  theme={theme}
                  finanzas={activeSelectedPatient.finanzas}
                  onSyncCharges={() => handleSyncCharges(activeSelectedPatient)}
                  readOnly={!canOpenPatientFinanzas}
                />
              </div>
            </div>
          ) : (
            <div className={`p-12 text-center rounded-2xl border ${theme.panel} ${theme.border}`}>
              <Wallet className="w-12 h-12 text-slate-400 mx-auto mb-3" />
              <h3 className={`text-base font-bold ${theme.text}`}>No hay paciente seleccionado</h3>
              <p className={`text-xs mt-1 ${theme.muted}`}>
                Seleccione un paciente de la lista superior para visualizar su estado de cuenta y recibo membretado.
              </p>
            </div>
          )}
        </div>
      )}

      {/* Sub-Pestaña 2: Informes de Aseguradora (CHUBB, Quálitas, Validación y Bóveda) */}
      {activeSubTab === 'informes' && (
        <div className="space-y-4">
          {/* Selector de Paciente para Informe */}
          <div className={`p-3.5 rounded-2xl border ${theme.panel} ${theme.border} flex flex-wrap items-center justify-between gap-3`}>
            <div className="flex items-center gap-2">
              <div className="p-2 rounded-xl bg-sky-500/15 text-sky-600 dark:text-sky-400">
                <Building2 className="w-5 h-5" />
              </div>
              <div>
                <h4 className={`text-xs font-black uppercase tracking-wider ${theme.text}`}>
                  Generador de Informes de Compañías de Seguros
                </h4>
                <p className={`text-[11px] ${theme.muted}`}>
                  Autollenado de formatos oficiales de aseguradoras (CHUBB / Quálitas / Personalizados).
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 min-w-[240px]">
              <label className={`text-xs font-bold uppercase ${theme.muted}`}>Paciente:</label>
              <select
                value={activeSelectedPatient?.id || ''}
                onChange={(e) => handleSelectPatientLocal(e.target.value)}
                className={`p-2 rounded-xl border text-xs font-bold ${theme.input}`}
              >
                {patients.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.nombre} — {p.aseguradora || 'Particular'} (Folio: {p.id})
                  </option>
                ))}
              </select>
            </div>
          </div>

          {activeSelectedPatient ? (
            <InformeAseguradoraTab
              patient={activeSelectedPatient}
              theme={theme}
              readOnly={!canOpenPatientInforme}
              profile={profile}
            />
          ) : (
            <div className={`p-12 text-center rounded-2xl border ${theme.panel} ${theme.border}`}>
              <Shield className="w-12 h-12 text-slate-400 mx-auto mb-3" />
              <h3 className={`text-base font-bold ${theme.text}`}>Seleccione un paciente</h3>
              <p className={`text-xs mt-1 ${theme.muted}`}>
                Elija un paciente con póliza o siniestro registrado para generar su informe médico de aseguradora.
              </p>
            </div>
          )}
        </div>
      )}

      {/* Sub-Pestaña 3: Catálogo de Precios y Tarifario */}
      {activeSubTab === 'tarifario' && (
        <div className="space-y-4">
          <ServicePricesView
            theme={theme}
            onNotify={onNotify || (() => {})}
          />
        </div>
      )}
    </div>
  );
}
