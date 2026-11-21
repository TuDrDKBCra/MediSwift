import { useEffect, useMemo, useState } from 'react';
import type { Patient, Theme } from '../types';
import type { ServicePrice } from '../types/settings';
import type { UserProfile } from '../types/auth';
import {
  Wallet,
  Shield,
  Users,
  Building2,
  FileText,
  MODULE_ICONS,
} from '../constants/icons';
import { MODULOS_SEGUROS } from '../constants/catalogs';
import { PatientSearchFilters } from './patients/PatientSearchFilters';
import {
  applyPatientFilters,
  uniqueInsurers,
  financeSnapshot,
  formatMoneyMx,
  EMPTY_PATIENT_FILTERS,
  type PatientFilterState,
} from '../utils/patientSearch';
import { insurerDisplayName, isPlaceholderPatientName } from '../utils/insurerDisplay';
import { resolveSegurosPatient } from '../utils/segurosPatient';
import { FOCUS_RING } from './insurance/engine/focus';
import { FinanzasTab } from './FinanzasTab';
import { HospitalReceiptPanel } from './insurance/HospitalReceiptPanel';
import { InformeAseguradoraTab } from './InformeAseguradoraTab';
import { ServicePricesView } from '../views/ServicePricesView';
import { syncPatientFinanzas } from '../services/billingEngine';
import { isSegurosSubTabAllowed, segurosSubTabsForRole } from '../engine/insurance/access';
import { InsurerEnginePanel } from './insurance/engine/InsurerEnginePanel';

export type SegurosSubTab = 'cobranza' | 'informes' | 'tarifario' | 'plantillas';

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
  activeSubTab?: SegurosSubTab;
  onSubTabChange?: (tab: SegurosSubTab) => void;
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
  activeSubTab: activeSubTabProp,
  onSubTabChange,
}: SegurosHubProps) {
  const allowedSubTabs = useMemo(
    () => segurosSubTabsForRole(profile?.role, profile?.isSuperAdmin),
    [profile?.role, profile?.isSuperAdmin],
  );
  const [internalSubTab, setInternalSubTab] = useState<SegurosSubTab>('cobranza');
  const rawSubTab = activeSubTabProp ?? internalSubTab;
  const activeSubTab: SegurosSubTab = allowedSubTabs.includes(rawSubTab)
    ? rawSubTab
    : (allowedSubTabs[0] ?? 'cobranza');
  const handleSubTabSelect = (tab: SegurosSubTab) => {
    setInternalSubTab(tab);
    onSubTabChange?.(tab);
  };
  // Valor inicial: el paciente activo de la app. Sin paciente activo queda vacío («Elige un paciente»); nunca el primero de la lista.
  const [selectedPatientId, setSelectedPatientId] = useState<string | null>(patient?.id ?? null);
  useEffect(() => {
    if (patient?.id) setSelectedPatientId(patient.id);
  }, [patient?.id]);

  const [filters, setFilters] = useState<PatientFilterState>({
    ...EMPTY_PATIENT_FILTERS,
    cobro: 'all',
  });
  const [pickerQuery, setPickerQuery] = useState('');

  const insurers = useMemo(() => uniqueInsurers(patients), [patients]);
  const filtered = useMemo(() => applyPatientFilters(patients, filters), [patients, filters]);
  const pendingCount = useMemo(
    () => applyPatientFilters(patients, { ...EMPTY_PATIENT_FILTERS, cobro: 'pendiente' }).length,
    [patients],
  );

  // Paciente actualmente activo o seleccionado dentro del hub (ninguno si nadie lo eligió)
  const activeSelectedPatient = useMemo(
    () => resolveSegurosPatient(patients, selectedPatientId, patient),
    [selectedPatientId, patients, patient],
  );

  const handleSelectPatientLocal = (id: string) => {
    setSelectedPatientId(id || null);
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
    <div className="w-full min-w-0 overflow-x-hidden max-w-7xl mx-auto space-y-4">
      <nav
        aria-label="Vistas de Seguros y Finanzas"
        className={`flex flex-wrap items-center gap-2 p-2 rounded-2xl border ${theme.panel} ${theme.border}`}
      >
        {MODULOS_SEGUROS.filter((st) => allowedSubTabs.includes(st.id)).map((st) => {
          const isActive = activeSubTab === st.id;
          const SubIcon = st.id === 'plantillas' ? FileText : (MODULE_ICONS[st.iconKey] ?? Shield);
          return (
            <button
              key={st.id}
              type="button"
              onClick={() => handleSubTabSelect(st.id)}
              aria-current={isActive ? 'page' : undefined}
              className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-bold transition min-h-[44px] cursor-pointer ${FOCUS_RING} ${
                isActive
                  ? 'bg-sky-600 text-white shadow-sm'
                  : `${theme.text} hover:bg-slate-100 dark:hover:bg-slate-800`
              }`}
            >
              <SubIcon className="w-4 h-4 shrink-0" strokeWidth={isActive ? 2.25 : 1.85} aria-hidden />
              <span>{st.label}</span>
            </button>
          );
        })}
      </nav>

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

              <div className="flex flex-col gap-1 min-w-[260px] w-full sm:w-80">
                <label className={`text-xs font-bold uppercase ${theme.muted}`} htmlFor="seguros-paciente-buscar">
                  Buscar paciente
                </label>
                <input
                  id="seguros-paciente-buscar"
                  type="search"
                  value={pickerQuery}
                  onChange={(e) => setPickerQuery(e.target.value)}
                  placeholder=""
                  className={`w-full p-2 rounded-xl border text-xs font-semibold min-h-[40px] ${theme.input}`}
                />
              </div>
            </div>

            <details className="pt-1">
              <summary className="cursor-pointer text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 hover:text-slate-700">
                Filtros de cuenta ▾
              </summary>
              <div className="pt-2">
                <PatientSearchFilters
                  theme={theme}
                  filters={filters}
                  insurers={insurers}
                  onChange={setFilters}
                  compact
                />
              </div>
            </details>
            <div className="max-h-44 overflow-y-auto border rounded-xl divide-y text-xs">
              {filtered
                .filter((p) => !isPlaceholderPatientName(p.nombre))
                .filter((p) => {
                  const q = pickerQuery.trim().toLowerCase();
                  if (!q) return true;
                  return (
                    p.nombre.toLowerCase().includes(q) ||
                    p.id.toLowerCase().includes(q) ||
                    insurerDisplayName(p.aseguradora).toLowerCase().includes(q)
                  );
                })
                .slice(0, 30)
                .map((p) => {
                  const snap = financeSnapshot(p);
                  const isSelected = activeSelectedPatient?.id === p.id;
                  return (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => handleSelectPatientLocal(p.id)}
                      className={`w-full text-left p-2 flex items-center justify-between cursor-pointer transition ${
                        isSelected ? 'bg-amber-500/15 font-bold' : 'hover:bg-slate-50 dark:hover:bg-slate-800/60'
                      }`}
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="font-mono text-[10px] text-slate-400 shrink-0">{p.id}</span>
                        <span className={`truncate ${theme.text}`}>{p.nombre}</span>
                        <span className={`text-[10px] px-1.5 py-0.5 rounded shrink-0 ${theme.muted} bg-slate-100 dark:bg-slate-800`}>
                          {insurerDisplayName(p.aseguradora)}
                        </span>
                      </div>
                      <span className={`font-mono font-bold shrink-0 ${snap.pending ? 'text-amber-600' : 'text-emerald-600'}`}>
                        {snap.hasAccount ? formatMoneyMx(snap.saldoPorPagar) : 'Sin cuenta'}
                      </span>
                    </button>
                  );
                })}
            </div>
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
                  Autollenado de formatos e informes médicos de aseguradoras y convenios asignados.
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 min-w-[240px] w-full sm:w-auto">
              <label htmlFor="seguros-informe-paciente" className={`text-xs font-bold uppercase ${theme.muted}`}>Paciente:</label>
              <select
                id="seguros-informe-paciente"
                value={activeSelectedPatient?.id || ''}
                onChange={(e) => handleSelectPatientLocal(e.target.value)}
                className={`p-2 rounded-xl border text-xs font-bold min-h-[44px] min-w-0 flex-1 sm:flex-none sm:max-w-md ${theme.input} ${FOCUS_RING}`}
              >
                {!activeSelectedPatient && <option value="">Elige un paciente</option>}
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
              key={activeSelectedPatient.id}
              patient={activeSelectedPatient}
              theme={theme}
              readOnly={!canOpenPatientInforme}
              profile={profile}
              onSavePatient={handleSavePatientInternal}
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

      {/* Sub-Pestaña 4: Motor de mapeo de plantillas de aseguradoras (coordinadora_seguros y administradora; permisos finos con can()) */}
      {activeSubTab === 'plantillas' && (
        isSegurosSubTabAllowed(profile?.role, 'plantillas') ? (
          <div className="space-y-4">
            <InsurerEnginePanel theme={theme} onNotify={onNotify || (() => {})} />
          </div>
        ) : (
          <div role="alert" className={`p-8 text-center rounded-2xl border ${theme.panel} ${theme.border}`}>
            <h3 className={`text-base font-bold ${theme.text}`}>Sin acceso a las plantillas de aseguradoras</h3>
            <p className={`text-xs mt-1 ${theme.muted}`}>Solo la coordinadora de seguros y la administradora pueden verlas.</p>
          </div>
        )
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
