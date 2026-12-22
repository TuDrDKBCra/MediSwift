import type { Patient, Theme } from '../../types';
import { ShieldCheck } from '../../constants/icons';

interface Props {
  patient: Patient;
  theme: Theme;
}

export function InsuranceSiniestrosPanel({ patient, theme }: Props) {
  const finanzas = patient.finanzas || { montoInicial: 0, cargos: [], abonos: [] };
  const montoAutorizado = Number(finanzas.montoInicial) || 0;

  const totalCargos = (finanzas.cargos || []).reduce((sum, c) => sum + (Number(c.monto) || 0), 0);
  const percentUsed = montoAutorizado > 0 ? Math.round((totalCargos / montoAutorizado) * 100) : 0;
  const isOverLimit = montoAutorizado > 0 && totalCargos > montoAutorizado;
  const isNearLimit = montoAutorizado > 0 && percentUsed >= 80 && !isOverLimit;

  return (
    <div className={`p-4 sm:p-5 rounded-2xl border ${theme.panel} ${theme.border} space-y-4`}>
      <div className="flex flex-wrap items-center justify-between gap-2 border-b pb-3 border-slate-200 dark:border-slate-800">
        <div className="flex items-center gap-2">
          <div className="p-2 rounded-xl bg-mdc-blue/15 text-mdc-blue">
            <ShieldCheck className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-sm font-extrabold text-slate-900 dark:text-white">
              Conciliación y Semáforo de Carta Garantía
            </h3>
            <p className={`text-xs ${theme.muted}`}>
              Aseguradora: <span className="font-bold text-mdc-gold">{patient.aseguradora || 'Particular'}</span> · Póliza: {patient.poliza || 'S/N'}
            </p>
          </div>
        </div>

        {/* Badge Semáforo */}
        <span
          className={`inline-flex items-center gap-1.5 text-xs font-black px-3 py-1 rounded-full border shadow-xs ${
            isOverLimit
              ? 'bg-red-500/15 text-red-600 border-red-500/30 animate-pulse'
              : isNearLimit
              ? 'bg-amber-500/15 text-amber-600 border-amber-500/30'
              : 'bg-emerald-500/15 text-emerald-600 border-emerald-500/30'
          }`}
        >
          <span
            className={`w-2 h-2 rounded-full ${
              isOverLimit ? 'bg-red-500' : isNearLimit ? 'bg-amber-500' : 'bg-emerald-500'
            }`}
          />
          {isOverLimit ? 'Límite Excedido (Requiere Ampliación)' : isNearLimit ? 'Alerta 80% Consumido' : 'Cobertura en Rango'}
        </span>
      </div>

      {/* Métricas Principales */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700">
          <span className="text-[10px] font-bold uppercase text-slate-400 block">Carta Garantía Autorizada</span>
          <span className="text-lg font-black text-mdc-blue dark:text-teal-400">
            ${montoAutorizado.toLocaleString('es-MX', { minimumFractionDigits: 2 })}
          </span>
        </div>
        <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700">
          <span className="text-[10px] font-bold uppercase text-slate-400 block">Gastos Hospitalarios Acumulados</span>
          <span className={`text-lg font-black ${isOverLimit ? 'text-red-600' : 'text-slate-900 dark:text-white'}`}>
            ${totalCargos.toLocaleString('es-MX', { minimumFractionDigits: 2 })}
          </span>
        </div>
        <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700">
          <span className="text-[10px] font-bold uppercase text-slate-400 block">Saldo Restante de Carta</span>
          <span className={`text-lg font-black ${montoAutorizado - totalCargos < 0 ? 'text-red-600' : 'text-emerald-600'}`}>
            ${Math.max(0, montoAutorizado - totalCargos).toLocaleString('es-MX', { minimumFractionDigits: 2 })}
          </span>
        </div>
      </div>

      {/* Barra de Consumo */}
      {montoAutorizado > 0 && (
        <div className="space-y-1.5 pt-1">
          <div className="flex justify-between text-xs font-bold">
            <span>Consumo de Carta Garantía</span>
            <span>{percentUsed}%</span>
          </div>
          <div className="w-full bg-slate-200 dark:bg-slate-700 h-3 rounded-full overflow-hidden">
            <div
              className={`h-full transition-[width] duration-500 ${
                isOverLimit ? 'bg-red-600' : isNearLimit ? 'bg-amber-500' : 'bg-emerald-500'
              }`}
              style={{ width: `${Math.min(100, percentUsed)}%` }}
            />
          </div>
        </div>
      )}
    </div>
  );
}
