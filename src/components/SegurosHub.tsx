import { useMemo, useState } from 'react';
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
  const [prevPropPatientId, setPrevPropPatientId] = useState<string | undefined>(patient?.id);
  if (prevPropPatientId !== patient?.id) {
    setPrevPropPatientId(patient?.id);
    if (patient?.id) setSelectedPatientId(patient.id);
  }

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
        style={{
          backgroundColor: 'var(--ms-surface)',
          borderColor: 'var(--ms-border)',
        }}
        className="flex flex-wrap items-center gap-2 p-2 rounded-2xl border"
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
              className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-medium transition min-h-[44px] cursor-pointer ${FOCUS_RING} ${
                isActive
                  ? 'his-btn-primary font-semibold'
                  : 'hover:bg-slate-100 dark:hover:bg-white/10'
              }`}
              style={isActive ? undefined : { color: 'var(--ms-text)' }}
            >
              <SubIcon className="w-4 h-4 shrink-0" strokeWidth={isActive ? 2.1 : 1.75} aria-hidden />
              <span>{st.label}</span>
            </button>
          );
        })}
      </nav>

      {/* Sub-Pestaña 1: Cobranza y Cuentas de Pacientes con Live HospitalReceiptPanel */}
      {activeSubTab === 'cobranza' && (
        <div className="space-y-4">
          {/* Barra de Selección Rápida de Paciente */}
          <div
            style={{
              backgroundColor: 'var(--ms-surface)',
              borderColor: 'var(--ms-border)',
            }}
            className="p-4 sm:p-5 rounded-2xl border space-y-3"
          >
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div
                  style={{ backgroundColor: 'var(--ms-brand-soft)', color: 'var(--ms-primary)' }}
                  className="p-2 rounded-xl shrink-0"
                >
                  <Users className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-semibold tracking-tight" style={{ color: 'var(--ms-text)' }}>
                    Cuentas Hospitalarias y Cobranza
                  </h3>
                  <p className="text-xs tabular-nums" style={{ color: 'var(--ms-muted)' }}>
                    {pendingCount} paciente(s) con saldo pendiente · {filtered.length} visibles
                  </p>
                </div>
              </div>

              <div className="flex flex-col gap-1 min-w-[260px] w-full sm:w-80">
                <label className="text-xs font-medium" style={{ color: 'var(--ms-muted)' }} htmlFor="seguros-paciente-buscar">
                  Buscar paciente
                </label>
                <input
                  id="seguros-paciente-buscar"
                  type="search"
                  value={pickerQuery}
                  onChange={(e) => setPickerQuery(e.target.value)}
                  placeholder="Nombre, folio o aseguradora..."
                  style={{
                    backgroundColor: 'var(--ms-surface-alt)',
                    borderColor: 'var(--ms-border)',
                    color: 'var(--ms-text)',
                  }}
                  className="w-full px-3 py-2 rounded-xl border text-sm font-medium min-h-[44px] focus-visible:outline-none focus-visible:ring-2"
                />
              </div>
            </div>

            <details className="pt-1">
              <summary
                className="cursor-pointer text-xs font-semibold uppercase tracking-wider min-h-[36px] flex items-center"
                style={{ color: 'var(--ms-muted)' }}
              >
                Filtros de cuenta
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
            <div
              style={{ borderColor: 'var(--ms-border)' }}
              className="max-h-48 overflow-y-auto border rounded-xl divide-y divide-slate-200 dark:divide-white/10 text-sm"
            >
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
                      style={
                        isSelected
                          ? { backgroundColor: 'var(--ms-brand-soft)' }
                          : undefined
                      }
                      className={`w-full text-left px-3 py-2.5 min-h-[44px] flex items-center justify-between gap-2 cursor-pointer transition hover:bg-slate-50 dark:hover:bg-white/5 focus-visible:outline-none focus-visible:ring-2 ${
                        isSelected ? 'font-semibold' : ''
                      }`}
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="font-mono text-xs tabular-nums shrink-0" style={{ color: 'var(--ms-muted)' }}>
                          {p.id}
                        </span>
                        <span className="truncate" style={{ color: 'var(--ms-text)' }}>{p.nombre}</span>
                        <span
                          style={{
                            backgroundColor: 'var(--ms-surface-alt)',
                            color: 'var(--ms-muted)',
                            borderColor: 'var(--ms-border)',
                          }}
                          className="text-xs px-2 py-0.5 rounded-md border shrink-0"
                        >
                          {insurerDisplayName(p.aseguradora)}
                        </span>
                      </div>
                      <span className={`font-mono text-xs font-semibold tabular-nums shrink-0 ${snap.pending ? 'text-amber-600 dark:text-amber-400' : 'text-emerald-600 dark:text-emerald-400'}`}>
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
            <div
              style={{
                backgroundColor: 'var(--ms-surface)',
                borderColor: 'var(--ms-border)',
              }}
              className="p-12 text-center rounded-2xl border"
            >
              <Wallet className="w-12 h-12 mx-auto mb-3" style={{ color: 'var(--ms-muted)' }} />
              <h3 className="text-base font-semibold" style={{ color: 'var(--ms-text)' }}>
                No hay paciente seleccionado
              </h3>
              <p className="text-sm mt-1" style={{ color: 'var(--ms-muted)' }}>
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
          <div
            style={{
              backgroundColor: 'var(--ms-surface)',
              borderColor: 'var(--ms-border)',
            }}
            className="p-4 rounded-2xl border flex flex-wrap items-center justify-between gap-3"
          >
            <div className="flex items-center gap-2.5">
              <div
                style={{ backgroundColor: 'var(--ms-brand-soft)', color: 'var(--ms-primary)' }}
                className="p-2 rounded-xl shrink-0"
              >
                <Building2 className="w-5 h-5" />
              </div>
              <div>
                <h4 className="text-sm font-semibold" style={{ color: 'var(--ms-text)' }}>
                  Informes de Compañías de Seguros
                </h4>
                <p className="text-xs" style={{ color: 'var(--ms-muted)' }}>
                  Autollenado de formatos e informes médicos de aseguradoras y convenios asignados.
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 min-w-[240px] w-full sm:w-auto">
              <label htmlFor="seguros-informe-paciente" className="text-xs font-semibold uppercase" style={{ color: 'var(--ms-muted)' }}>
                Paciente:
              </label>
              <select
                id="seguros-informe-paciente"
                value={activeSelectedPatient?.id || ''}
                onChange={(e) => handleSelectPatientLocal(e.target.value)}
                style={{
                  backgroundColor: 'var(--ms-surface-alt)',
                  borderColor: 'var(--ms-border)',
                  color: 'var(--ms-text)',
                }}
                className={`p-2 rounded-xl border text-sm font-medium min-h-[44px] min-w-0 flex-1 sm:flex-none sm:max-w-md ${FOCUS_RING}`}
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
            <div
              style={{
                backgroundColor: 'var(--ms-surface)',
                borderColor: 'var(--ms-border)',
              }}
              className="p-12 text-center rounded-2xl border"
            >
              <Shield className="w-12 h-12 mx-auto mb-3" style={{ color: 'var(--ms-muted)' }} />
              <h3 className="text-base font-semibold" style={{ color: 'var(--ms-text)' }}>
                Seleccione un paciente
              </h3>
              <p className="text-sm mt-1" style={{ color: 'var(--ms-muted)' }}>
                Elija un paciente con póliza o siniestro registrado para generar su informe médico de aseguradora.
              </p>
            </div>
          )}
        </div>
      )}

      {/* Sub-Pestaña 4: Motor de mapeo de plantillas de aseguradoras */}
      {activeSubTab === 'plantillas' && (
        isSegurosSubTabAllowed(profile?.role, 'plantillas') ? (
          <div className="space-y-4">
            <InsurerEnginePanel theme={theme} onNotify={onNotify || (() => {})} />
          </div>
        ) : (
          <div
            role="alert"
            style={{
              backgroundColor: 'var(--ms-surface)',
              borderColor: 'var(--ms-border)',
            }}
            className="p-8 text-center rounded-2xl border"
          >
            <h3 className="text-base font-semibold" style={{ color: 'var(--ms-text)' }}>
              Sin acceso a las plantillas de aseguradoras
            </h3>
            <p className="text-sm mt-1" style={{ color: 'var(--ms-muted)' }}>
              Solo la coordinadora de seguros y la administradora pueden verlas.
            </p>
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
