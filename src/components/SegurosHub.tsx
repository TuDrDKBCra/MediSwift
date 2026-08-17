import type { Patient, Theme } from '../types';
import { Wallet, Shield, Settings, FileText, ArrowRight } from '../constants/icons';

interface Props {
  theme: Theme;
  hasPatient: boolean;
  patient?: Patient | null;
  canManageFormats: boolean;
  canManagePrices: boolean;
  canOpenPatientInforme: boolean;
  canOpenPatientFinanzas: boolean;
  onOpenPatientTab: (tab: 'informe' | 'finanzas' | 'nota' | 'nom004') => void;
  onGoUrgencias: () => void;
}

/**
 * Landing del módulo Seguros: separa admin, cobranza e informe médico de compañía.
 */
export function SegurosHub({
  theme,
  hasPatient,
  patient,
  canManageFormats,
  canManagePrices,
  canOpenPatientInforme,
  canOpenPatientFinanzas,
  onOpenPatientTab,
  onGoUrgencias,
}: Props) {
  return (
    <div className="max-w-4xl space-y-4">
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
