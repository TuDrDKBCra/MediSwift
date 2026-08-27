import { useMemo, useState } from 'react';
import type { Patient, Theme } from '../types';
import { Wallet, Shield, Settings, FileText, ArrowRight } from '../constants/icons';
import { PatientSearchFilters } from './patients/PatientSearchFilters';
import {
  applyPatientFilters,
  uniqueInsurers,
  financeSnapshot,
  formatMoneyMx,
  EMPTY_PATIENT_FILTERS,
  type PatientFilterState,
} from '../utils/patientSearch';

interface Props {
  theme: Theme;
  patients: Patient[];
  hasPatient: boolean;
  patient?: Patient | null;
  canManageFormats: boolean;
  canManagePrices: boolean;
  canOpenPatientInforme: boolean;
  canOpenPatientFinanzas: boolean;
  onOpenPatientTab: (tab: 'informe' | 'finanzas' | 'nota' | 'nom004') => void;
  onGoUrgencias: () => void;
  onSelectPatient: (id: string) => void;
}

/**
 * Landing del módulo Seguros: separa admin, cobranza e informe médico de compañía.
 */
export function SegurosHub({
  theme,
  patients,
  hasPatient,
  patient,
  canManageFormats,
  canManagePrices,
  canOpenPatientInforme,
  canOpenPatientFinanzas,
  onOpenPatientTab,
  onGoUrgencias,
  onSelectPatient,
}: Props) {
  const [filters, setFilters] = useState<PatientFilterState>({
    ...EMPTY_PATIENT_FILTERS,
    cobro: 'pendiente',
  });
  const insurers = useMemo(() => uniqueInsurers(patients), [patients]);
  const filtered = useMemo(() => applyPatientFilters(patients, filters), [patients, filters]);
  const pendingCount = useMemo(
    () => applyPatientFilters(patients, { ...EMPTY_PATIENT_FILTERS, cobro: 'pendiente' }).length,
    [patients],
  );

  const openFinanzas = (id: string) => {
    onSelectPatient(id);
    onGoUrgencias();
    onOpenPatientTab('finanzas');
  };

  return (
    <div className="max-w-5xl space-y-4">
      <div className={`rounded-2xl border p-5 ${theme.panel}`}>
        <h2 className={`text-lg font-black ${theme.text}`}>Módulo Seguros</h2>
        <p className={`text-sm mt-1 ${theme.muted}`}>
          Tres áreas distintas. No se mezclan: la <strong>clínica</strong> se atiende en Urgencias; aquí se
          administran plantillas y, con paciente seleccionado, se trabaja <strong>cobranza</strong> o{' '}
          <strong>informe de aseguradora</strong>.
        </p>
        {hasPatient && patient ? (
          <p className={`text-sm mt-3 font-semibold text-mdc-teal`}>
            Paciente activo: {patient.nombre} · {patient.aseguradora || 'Sin aseguradora'}
          </p>
        ) : (
          <p className={`text-sm mt-3 ${theme.muted}`}>
            Sin paciente seleccionado. Elija uno en Urgencias o Pacientes para cobranza o informe.
          </p>
        )}
      </div>

      <div className="grid sm:grid-cols-2 gap-3">
        <button
          type="button"
          disabled={!hasPatient || !canOpenPatientFinanzas}
          onClick={() => {
            onGoUrgencias();
            onOpenPatientTab('finanzas');
          }}
          className={`text-left rounded-xl border-2 border-amber-500/40 p-4 transition min-h-[120px] disabled:opacity-40 ${theme.panel} hover:border-amber-500`}
        >
          <Wallet className="w-6 h-6 text-amber-600 mb-2" strokeWidth={1.75} />
          <div className={`font-bold ${theme.text}`}>1. Finanzas y cobranza</div>
          <p className={`text-xs mt-1 ${theme.muted}`}>
            Montos autorizados, cargos, abonos y estado del trámite económico.
          </p>
          <span className="inline-flex items-center gap-1 text-xs font-bold text-amber-700 dark:text-amber-300 mt-3">
            Abrir cobranza <ArrowRight className="w-3.5 h-3.5" />
          </span>
        </button>

        <button
          type="button"
          disabled={!hasPatient || !canOpenPatientInforme}
          onClick={() => {
            onGoUrgencias();
            onOpenPatientTab('informe');
          }}
          className={`text-left rounded-xl border-2 border-sky-500/40 p-4 transition min-h-[120px] disabled:opacity-40 ${theme.panel} hover:border-sky-500`}
        >
          <Shield className="w-6 h-6 text-sky-600 mb-2" strokeWidth={1.75} />
          <div className={`font-bold ${theme.text}`}>2. Informe de aseguradora (PDF)</div>
          <p className={`text-xs mt-1 ${theme.muted}`}>
            Autollenado CHUBB / Quálitas. No es la historia clínica del hospital.
          </p>
          <span className="inline-flex items-center gap-1 text-xs font-bold text-sky-700 dark:text-sky-300 mt-3">
            Abrir informe <ArrowRight className="w-3.5 h-3.5" />
          </span>
        </button>

        <button
          type="button"
          disabled={!hasPatient}
          onClick={() => {
            onGoUrgencias();
            onOpenPatientTab('nota');
          }}
          className={`text-left rounded-xl border-2 border-mdc-teal/40 p-4 transition min-h-[120px] disabled:opacity-40 ${theme.panel} hover:border-mdc-teal sm:col-span-2`}
        >
          <FileText className="w-6 h-6 text-mdc-teal mb-2" strokeWidth={1.75} />
          <div className={`font-bold ${theme.text}`}>3. Atención médica e historia clínica</div>
          <p className={`text-xs mt-1 ${theme.muted}`}>
            Nota médica y Word de HC hospitalaria viven en Urgencias (Atención médica), no en este módulo.
          </p>
          <span className="inline-flex items-center gap-1 text-xs font-bold text-mdc-teal mt-3">
            Ir a nota médica <ArrowRight className="w-3.5 h-3.5" />
          </span>
        </button>
      </div>

      <div className={`rounded-2xl border p-4 sm:p-5 ${theme.panel}`}>
        <div className="flex flex-wrap items-baseline justify-between gap-2 mb-3">
          <h3 className={`text-base font-black ${theme.text}`}>Cuentas y aseguradoras</h3>
          <p className={`text-xs ${theme.muted}`}>
            {pendingCount} con saldo pendiente · {filtered.length} visibles
          </p>
        </div>
        <PatientSearchFilters
          theme={theme}
          filters={filters}
          insurers={insurers}
          onChange={setFilters}
          compact
        />
        <div className="mt-3 overflow-x-auto">
          {filtered.length === 0 ? (
            <p className={`text-sm py-6 text-center ${theme.muted}`}>
              Nadie coincide con estos filtros. Pruebe «Todo cobro» o quite la aseguradora.
            </p>
          ) : (
            <table className="w-full text-sm">
              <thead>
                <tr className={`text-left text-[10px] uppercase ${theme.muted} border-b ${theme.border}`}>
                  <th className="py-2 pr-3">Paciente</th>
                  <th className="py-2 pr-3">Aseguradora</th>
                  <th className="py-2 pr-3">Trámite</th>
                  <th className="py-2 pr-3">Saldo</th>
                  <th className="py-2 text-right"> </th>
                </tr>
              </thead>
              <tbody>
                {filtered.slice(0, 80).map((p) => {
                  const snap = financeSnapshot(p);
                  return (
                    <tr key={p.id} className={`border-b ${theme.border}`}>
                      <td className="py-2 pr-3">
                        <button
                          type="button"
                          className="font-bold text-left text-mdc-teal"
                          onClick={() => onSelectPatient(p.id)}
                        >
                          {p.nombre}
                        </button>
                        <span className={`block text-[11px] font-mono ${theme.muted}`}>{p.id}</span>
                      </td>
                      <td className={`py-2 pr-3 text-xs ${theme.muted}`}>{p.aseguradora || 'Particular'}</td>
                      <td className={`py-2 pr-3 text-xs ${theme.muted}`}>{snap.tramite || '—'}</td>
                      <td className="py-2 pr-3 text-xs font-bold">
                        {snap.hasAccount ? (
                          <span className={snap.pending ? 'text-amber-700 dark:text-amber-300' : 'text-emerald-700'}>
                            {formatMoneyMx(snap.saldoPorPagar)}
                          </span>
                        ) : (
                          <span className={theme.muted}>Sin cuenta</span>
                        )}
                      </td>
                      <td className="py-2 text-right">
                        <button
                          type="button"
                          className="text-xs font-bold text-amber-700 dark:text-amber-300"
                          disabled={!canOpenPatientFinanzas}
                          onClick={() => openFinanzas(p.id)}
                        >
                          Cobranza
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>
      </div>

      {(canManageFormats || canManagePrices) && (
        <div className={`rounded-xl border p-4 ${theme.panelAlt}`}>
          <div className="flex items-center gap-2 mb-1">
            <Settings className="w-4 h-4 text-slate-500" strokeWidth={1.75} />
            <span className={`text-sm font-bold ${theme.text}`}>Administración (solo personal autorizado)</span>
          </div>
          <p className={`text-xs ${theme.muted}`}>
            Debajo de esta página: catálogo de plantillas de compañías y tarifas de servicios. No llenan el
            expediente clínico del paciente.
          </p>
        </div>
      )}
    </div>
  );
}
